// Angled 2.5D Stand View adapter (Three.js WebGL2, SPEC-multi-2d-functional-25d-v1-V1).
// Implements the exact 9-method MapRenderer contract in ../contract.js, consumes frozen MapFrame,
// emits neutral MapIntent (select-tree, juvenile-pick, propose-ground-point, focus-area, camera-change), and imports
// nothing from store.js or api.js. Optional mount option onQuickMark({ action: 'crop', areaId, treeId }) receives a
// stationary right click on the already-selected tree; the page decides and runs the real command. The middle-button Pending
// Fell quick mark was removed (playtest 2026-12-07): the middle button does nothing on the 2.5D canvas.
// Camera (strategy-game style): left-drag pans, right-drag orbits, wheel zooms, WASD / arrow keys glide camera-relative.
import { Color, DirectionalLight, HemisphereLight, MOUSE, Matrix4, OrthographicCamera, PCFShadowMap, Raycaster, Scene, Spherical, Vector2, Vector3, WebGLRenderer } from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DEFAULT_ELEVATION_M, MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, createMapIntent, elevationOf } from '../contract.js';
import { buildHedgerowBankLayer, buildHedgerowTreesLayer, buildStandScene, createSharedPrimitives, mapUVFromWorld, sceneZFromWorldZ, worldZFromSceneZ } from './geometry.js';
import { SURROUND_PALETTE, buildSurroundLayer, createSurroundAssets, deriveSurroundLayout, surroundBaseHeightFromAreaBounds, surroundLayoutKey } from './surround.js';
import { competitorToggleFor } from './competitor-badges.js';

const DEFAULT_POLAR_RAD = (40 * Math.PI) / 180; // ~40 deg off vertical (within 35-45 deg requirement)
const DEFAULT_AZIMUTH_RAD = (22 * Math.PI) / 180;
const MIN_POLAR_RAD = 0.08;
// Overhead snap (T): OrbitControls gimbal-locks at a polar angle of exactly 0, so "straight down" is this tiny angle off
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
// A right press gets a wider click allowance than the left button: a physical right click usually drifts a few pixels, and at
// 5 px real clicks were read as orbit drags and silently did nothing. Travel is the furthest excursion from the press point,
// so a right drag of more than 10 px only orbits and never marks.
export const QUICK_MARK_TRAVEL_PX = 10;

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
      // must not end as a pick. Left allows 5 px, right 10 px.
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

// Soft late-morning sun from the west-south-west so crowns show form and shadows fall east-north-east.
// (Scene axes: +X East, -Z North, +Y Up.) Presentation only.
const SUN_DIRECTION = new Vector3(-0.62, 1.0, 0.38).normalize();
const SHADOW_MAP_SIZE = 2048;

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

export function getActiveView25dDiagnostics() {
  return activeInstance ? activeInstance.getDiagnostics() : null;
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
  // Realistic countryside hedgerow trees (Hawthorn Pass 2 + shared oak/beech), drawn in a sibling scene group
  // ('surround-hedgerow-trees') so 'surround' stays texture-isolated; rebuilt per stand footprint and disposed on switch/destroy.
  let hedgerowTreesBuild = null;
  // Hedgerow Foundation banks (sod bank + shrub kit modules from the surround layout's hedgerowBanks plan), drawn in the
  // sibling scene group 'surround-hedgerow-banks'; rebuilt per stand footprint and disposed on switch/destroy.
  let hedgerowBanksBuild = null;
  let surroundKey = null;
  let surroundExtentScene = null; // the drawn surround's extent in scene X / Z (pan limit), or null
  let deps = null;
  let lastFrame = null;
  let lastSceneKey = null;
  let legendExpanded = false;
  let baseHalfHeight = 28;
  let hasInitialCameraFit = false;
  let pendingFocusAreaId = null;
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
  let assetRebuilds = 0;
  let packRebuilds = 0; // workshop deadwood / regen pack settlements (separate from the CORE / pine assetRebuilds)
  let lodRebuckets = 0;
  let lodOverride = null; // test hook only (forceAssetLod)
  const viewProjection = new Matrix4();
  let lastOverlay = null;
  let lastOverlayMs = 0;
  // MG-04: one reusable hover pill (species-first short label), owned by this renderer and removed with it.
  let hoverEl = null;
  let hoverPending = null;
  let hoverRaf = 0;
  let hoverInfo = { visible: false, text: '', areaId: null, treeId: null, lastHideReason: 'init', rect: null, apexPx: null };
  let hoverPick = null; // the frame record the pill currently names
  // A camera snap (T) keeps the tree that was hovered when it started: the pill follows that crown while the camera tilts and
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
  // MG-06: display-only crown opacity (opaque by default; reset on every mount).
  let crownOpacityReduced = false;
  let onCrownToggle = null;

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
    if (!controls || !currentBuild) return;
    const prevX = controls.target.x;
    const prevY = controls.target.y;
    const prevZ = controls.target.z;
    const { x: nx, z: nz } = clampToPanLimits(prevX, prevZ, cameraPanLimits(currentBuild.bounds, surroundExtentScene));
    // frameWorldPoint may aim at a point above the ground (e.g. canopy level); keep that height for its own update.
    const ny = honourFramedTargetY ? prevY : sampleTargetGroundY(nx, nz);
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

  // Asset LOD from projected crown size. Orthographic: pixels per metre depend on zoom and viewport height only, so orbit
  // and pan never change a tree's LOD except when it moves on/off screen. Hysteresis lives in geometry.js.
  function updateAssetLod() {
    if (!currentBuild || typeof currentBuild.updateLod !== 'function' || !camera || lodOverride !== null) return;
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

  function drawNow() {
    if (!mounted || !renderer || !scene || !camera) return;
    const t0 = performance.now();
    updateAssetLod();
    updateOverlayPlacement();
    renderer.render(scene, camera);
    lastRenderMs = performance.now() - t0;
    renderCount += 1;
    updateHudReadouts();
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
    camera.zoom = 1.0;
    camera.near = -Math.max(400, dist * 2);
    camera.far = Math.max(1600, dist * 6);
    updateFrustum();
    controls.update();
  }

  function sceneCacheKey(frame) {
    if (!frame) return '';
    const sel = frame.selection || {};
    const areaIds = (frame.visibleAreas || []).map((a) => a.areaId).join(',');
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
      frame.tutorialRingWhileSelecting ? 'tut-ring' : '',
      compKey,
      frame.sceneRevision,
      // Felling brash freshness compares engine deathYears with the frame's ecological year.
      Number.isFinite(frame.ecologicalYear) ? frame.ecologicalYear : '',
      frame.areaId || '',
      areaIds,
      sel.kind || '',
      sel.areaId || '',
      sel.id || '',
      draftKey,
      plantKey,
      spotKey,
      frame.mapMode || '',
      // Asset readiness: the first build after the embedded textures finish decoding switches procedural -> asset. Scots
      // pine has its own readiness group (hidden while pending/failed), so its state is part of the key too.
      // CORE pending hides the asset species (no procedural flash); CORE failure draws them procedurally, so all three differ.
      primitives && primitives.assets ? (primitives.assets.ready ? 'assets' : primitives.assets.failed ? 'core-failed' : 'core-pending') : 'procedural',
      primitives && primitives.assets && primitives.assets.pineState ? 'pine-' + primitives.assets.pineState : '',
      // Sitka Pass 3 (SITKA3) texture group: Sitka is hidden while pending, Pass 3 once ready, pass 1 after a failure.
      primitives && primitives.assets && primitives.assets.sitka3State ? 's3-' + primitives.assets.sitka3State : '',
      // Workshop deadwood / regen packs: each has its own texture readiness group (drawn once 'ready').
      primitives && primitives.assets && primitives.assets.deadwoodPack ? 'dw-' + primitives.assets.deadwoodPack.state : '',
      primitives && primitives.assets && primitives.assets.regenPack ? 'rg-' + primitives.assets.regenPack.state : '',
      // Walking path / gravel road layer: drawn once its own textures are ready (independent of CORE and pine).
      primitives && primitives.pathsRoad ? 'paths-' + primitives.pathsRoad.state : '',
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

  function rebuildSceneIfNeeded(frame, force) {
    if (!scene || !primitives || !frame) return;
    const key = sceneCacheKey(frame);
    if (!force && key === lastSceneKey && currentBuild) return;
    lastSceneKey = key;
    hoverHold = null;
    hideHover('invalidated'); // the hovered record may no longer exist after a rebuild
    refreshCursorSoon(); // the tree under a still pointer may have changed (or gone)

    if (currentBuild) {
      scene.remove(currentBuild.rootGroup);
      currentBuild.dispose();
      currentBuild = null;
    }

    currentBuild = buildStandScene(frame, primitives);
    scene.add(currentBuild.rootGroup);
    updateSurround(frame);
    fitSunToBounds(currentBuild.bounds);
    if (renderer) renderer.shadowMap.needsUpdate = true;

    if (pendingFocusAreaId && currentBuild.areaBounds.has(pendingFocusAreaId)) {
      frameBounds(currentBuild.areaBounds.get(pendingFocusAreaId), false);
      pendingFocusAreaId = null;
      hasInitialCameraFit = true;
    } else if (!hasInitialCameraFit) {
      frameBounds(currentBuild.bounds, true);
      hasInitialCameraFit = true;
    }
  }

  function disposeHedgerowTrees() {
    if (hedgerowTreesBuild) {
      if (scene) scene.remove(hedgerowTreesBuild.rootGroup);
      hedgerowTreesBuild.dispose();
      hedgerowTreesBuild = null;
    }
  }

  function updateHedgerowTrees() {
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
    const built = buildHedgerowBankLayer(surroundLayout, surroundBuild.groundAt, hedgebank);
    if (built && built.summary && built.summary.drawn) {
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
    const entrance = surroundEntranceOf(currentBuild);
    const pathsRoad = primitives && primitives.pathsRoad;
    const gravelTextures = pathsRoad && pathsRoad.ready && pathsRoad.textures && pathsRoad.textures['ccf-road-albedo']
      ? { map: pathsRoad.textures['ccf-road-albedo'], normalMap: pathsRoad.textures['ccf-road-normal'] || null, roughnessMap: pathsRoad.textures['ccf-road-orm'] || null }
      : null;
    const key = surroundLayoutKey(areas, baseHeightAt) + '|entrance:' + (entrance ? [entrance.rackStart.xM, entrance.rackStart.zM, entrance.rackEnd.xM, entrance.rackEnd.zM].join(',') : 'none') +
      '|gravel:' + (gravelTextures ? 'textured' : 'plain');
    if (surroundBuild && key === surroundKey) return;
    disposeSurround();
    surroundKey = key;
    const layout = deriveSurroundLayout(areas, undefined, { entrance });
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
    if (!mounted || !canvasEl || !camera || !currentBuild) return null;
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
        const pick = lookup && hit.instanceId !== undefined ? lookup[hit.instanceId] : null;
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
      apexPx: [Math.round(apex.x), Math.round(apex.y)] };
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
    return mounted && Boolean(lastPointer) && !presses.active && Boolean(lastFrame) && lastFrame.mapMode === 'tree';
  }

  function runCursor() {
    cursorRaf = 0;
    setTreeCursor(treeCursorAllowed() && Boolean(treePickAt(lastPointer.x, lastPointer.y)));
  }

  function refreshCursorSoon() {
    if (!treeCursorAllowed()) { setTreeCursor(false); return; }
    if (!cursorRaf && typeof requestAnimationFrame === 'function') cursorRaf = requestAnimationFrame(runCursor);
  }

  function runHover() {
    hoverRaf = 0;
    const p = hoverPending;
    hoverPending = null;
    if (!p || !mounted || hoverHold) return;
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
    crownOpacityReduced = primitives.setCrownOpacity(Boolean(reduced));
    const btn = byId('view25d-crown-opacity');
    if (btn) btn.setAttribute('aria-pressed', String(crownOpacityReduced));
    drawNow();
    return crownOpacityReduced;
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
    const request = Object.freeze({ action, areaId: sel.areaId, treeId: sel.id });
    outcome('dispatched', request);
    deps.onQuickMark(request);
    return 'dispatched';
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
      canZoomIn: zoom < MAX_ZOOM - 0.05,
      canZoomOut: zoom > MIN_ZOOM + 0.05,
      canPanNorth: true,
      canPanSouth: true,
      canPanWest: true,
      canPanEast: true,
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

  // Smoothly tilt between the angled default and straight overhead, keeping the target, azimuth, distance and zoom.
  // The animation runs on requestAnimationFrame, but its end state never depends on frame cadence: a large software-rendered
  // canvas (e.g. SwiftShader at 1920x1080) can take longer than the whole animation per frame, or frames can stop entirely
  // (hidden tab). A completion timer at the animation's duration therefore applies the final angle and ends the snap if the
  // frames have not done so by then; whichever finishes first wins and cancels the other.
  function snapOverhead(on) {
    if (!camera || !controls) return;
    overhead = Boolean(on);
    cancelSnap();
    const from = polarNow().phi;
    const to = overhead ? OVERHEAD_POLAR_RAD : DEFAULT_POLAR_RAD;
    // Widen the orbit limit first so the controls never clamp the animation; narrow it again once back at 40 degrees.
    controls.minPolarAngle = OVERHEAD_POLAR_RAD;
    // Keep the hovered tree (if any) for the whole snap; a hover pick queued before the snap must not replace it.
    if (!hoverHold && hoverInfo.visible && hoverPick && lastPointer) hoverHold = { pick: hoverPick, x: lastPointer.x, y: lastPointer.y };
    hoverPending = null;
    snapInfo = { snaps: snapInfo.snaps + 1, lastFromDeg: Number(((from * 180) / Math.PI).toFixed(2)),
      lastToDeg: Number(((to * 180) / Math.PI).toFixed(2)), animating: true };
    const started = performance.now();
    const generation = mountGeneration;
    const alive = () => mounted && generation === mountGeneration && camera && controls;
    const finish = () => {
      cancelSnap();
      if (!alive()) return;
      setPolar(to);
      if (!overhead) controls.minPolarAngle = MIN_POLAR_RAD;
      snapInfo = { ...snapInfo, animating: false };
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
    const dx = cmd.xM - controls.target.x;
    const dy = y - controls.target.y;
    const dz = sceneZFromWorldZ(cmd.zM) - controls.target.z;
    controls.target.set(controls.target.x + dx, controls.target.y + dy, controls.target.z + dz);
    camera.position.set(camera.position.x + dx, camera.position.y + dy, camera.position.z + dz);
    controls.update();
  }

  function setCamera(command) {
    if (!mounted || !camera || !controls) return getCameraState();
    const cmd = command && typeof command === 'object' ? command : { kind: MAP_CAMERA_COMMANDS.SYNC };

    if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) {
      if (currentBuild) frameBounds(currentBuild.bounds, true);
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      const step = Number(cmd.step) || 0;
      const factor = step > 0 ? 1.25 : step < 0 ? 1 / 1.25 : 1;
      camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
      camera.updateProjectionMatrix();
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
      snapOverhead(Boolean(cmd.on));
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

  function mount(container, mountDeps) {
    if (mountDeps && typeof mountDeps === 'object') {
      deps = mountDeps;
      if (mountDeps.initialFrame) {
        lastFrame = mountDeps.initialFrame;
        legendExpanded = Boolean(mountDeps.initialFrame.legendExpanded);
      }
    }
    if (mounted) return;
    containerEl = container || byId('view25d-host');
    if (!containerEl) throw new Error('2.5D host container missing');

    canvasEl = document.createElement('canvas');
    canvasEl.className = 'view25d-canvas';
    canvasEl.setAttribute('aria-label', 'Angled 2.5D stand view canvas');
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

    // A brighter sun (2.45) separates lit branch tiers from nearby shaded crowns.
    // Sky/ground light (1.10) and cool fill (0.22) retain detail in the shade.
    const hemi = new HemisphereLight(0xdfeaf2, 0x3b3424, 1.10);
    scene.add(hemi);
    sun = new DirectionalLight(0xfff0d6, 2.45);
    sun.position.copy(SUN_DIRECTION).multiplyScalar(200);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 2.5;
    scene.add(sun);
    scene.add(sun.target);
    const fill = new DirectionalLight(0x9db8d8, 0.22);
    fill.position.set(55, 40, -45);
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
    primitives = createSharedPrimitives();
    surroundAssets = createSurroundAssets();
    surroundKey = null;
    const assetGeneration = mountGeneration;
    const mountPrimitives = primitives;
    // Textures decode asynchronously in two independent groups (repair 2): CORE (V2 trees + ground) and Scots pine.
    // Meanwhile every asset species (V2 and Scots pine) is hidden with invisible pick proxies, so no procedural tree flashes
    // before the realistic models. Each group triggers its own rebuild
    // from the LATEST frame (lastFrame is updated by every render()), so a slow or stalled pine never delays the V2 +
    // ground switch: CORE ready -> rebuild V2 + ground; pine settled (ready, failed or unavailable) -> rebuild that adds or
    // keeps hiding pine. Every callback is dropped once this mount has gone away; a rebuild only happens when the scene
    // key (which includes both readiness states) changed, so there is no rebuild loop.
    const mountAssets = primitives.assets;
    const mountLive = () => assetGeneration === mountGeneration && mounted && primitives === mountPrimitives && !mountPrimitives.disposed;
    const settledNow = () => (mountAssets.settled === undefined ? mountAssets.ready : mountAssets.settled);
    // readyAfterMountMs: set once every group has settled and at least one drew from supplied assets (diagnostics).
    const markSettled = () => {
      if (assetsReadyAfterMs === null && settledNow() && (mountAssets.ready || mountAssets.pineState === 'ready')) {
        assetsReadyAfterMs = Number((performance.now() - mountStartedMs).toFixed(3));
      }
    };
    const rebuildForReadiness = () => {
      assetRebuilds += 1;
      if (lastFrame) {
        rebuildSceneIfNeeded(lastFrame, false);
        drawNow();
      }
    };
    // The path / road layer has its own texture group: when it settles, rebuild from the latest frame (the scene key carries its
    // state, so this adds the layer once, or keeps it absent after a texture failure).
    const mountPathsRoad = primitives.pathsRoad;
    if (mountPathsRoad && mountPathsRoad.state === 'pending') {
      mountPathsRoad.whenReady.then(() => {
        if (!mountLive() || !lastFrame) return;
        // Not counted in assetRebuilds (that counter tracks the tree / ground texture groups only).
        rebuildSceneIfNeeded(lastFrame, false);
        drawNow();
      });
    }
    // Realistic countryside hedgerow trees (Hawthorn Pass 2 + shared oak/beech): settle independently after CORE; when ready,
    // swap the stylised broadleaf fallback off and mount the sibling 'surround-hedgerow-trees' group without rebuilding the stand.
    const mountHedgerow = primitives.hedgerow;
    if (mountHedgerow && mountHedgerow.state === 'pending' && mountHedgerow.whenReady) {
      mountHedgerow.whenReady.then(() => {
        if (!mountLive()) return;
        updateHedgerowTrees();
        drawNow();
      });
    }
    // Hedgerow Foundation banks: settle independently (after CORE); when ready, mount the sibling 'surround-hedgerow-banks'
    // group without rebuilding the stand or the surround.
    const mountHedgebank = primitives.hedgebank;
    if (mountHedgebank && mountHedgebank.state === 'pending' && mountHedgebank.whenReady) {
      mountHedgebank.whenReady.then(() => {
        if (!mountLive()) return;
        updateHedgerowBanks();
        drawNow();
      });
    }
    if (mountAssets && mountAssets.ready && settledNow()) {
      assetsReadyAfterMs = Number((performance.now() - mountStartedMs).toFixed(3));
    } else if (mountAssets && mountAssets.whenCoreReady && mountAssets.whenPineReady) {
      if (!mountAssets.ready && !mountAssets.failed) {
        mountAssets.whenCoreReady.then((ok) => {
          if (!mountLive()) return;
          // Ready -> the realistic models; failure -> the procedural safety net for Sitka / oak / beech (they were hidden
          // while pending). Either way exactly one rebuild: the scene key carries the CORE state.
          rebuildForReadiness();
          markSettled();
        });
      }
      if (mountAssets.pineState === 'pending') {
        mountAssets.whenPineReady.then(() => {
          if (!mountLive()) return;
          rebuildForReadiness(); // ready -> pine drawn from assets; failed -> stays hidden with its recorded state
          markSettled();
        });
      }
      if (mountAssets.sitka3State === 'pending' && mountAssets.whenSitka3Ready) {
        mountAssets.whenSitka3Ready.then(() => {
          if (!mountLive()) return;
          // Ready -> Sitka Pass 3; failed -> the TREES pass-1 Sitka (CORE and every other species unaffected). While CORE is
          // pending its own rebuild picks the SITKA3 state up; if CORE failed Sitka is procedural either way. Rebuild only when
          // the scene key actually changed (both groups may settle in the same tick).
          if (mountAssets.ready && lastFrame && sceneCacheKey(lastFrame) !== lastSceneKey) rebuildForReadiness();
          markSettled();
        });
      }
      markSettled();
    } else if (mountAssets && mountAssets.whenReady) {
      // Asset objects without per-group signals (failed payload stub): one settle promise, as before.
      mountAssets.whenReady.then((ok) => {
        if (!ok || !mountLive()) return;
        assetsReadyAfterMs = Number((performance.now() - mountStartedMs).toFixed(3));
        rebuildForReadiness();
      });
    }

    // Workshop packs settle independently of CORE / pine; each settlement rebuilds from the latest frame (counted
    // separately from assetRebuilds), and only if this mount is still live. A failed pack keeps the existing render path.
    for (const pack of [mountAssets && mountAssets.deadwoodPack, mountAssets && mountAssets.regenPack]) {
      if (!pack || pack.state !== 'pending' || !pack.whenReady) continue;
      pack.whenReady.then(() => {
        if (!mountLive()) return;
        packRebuilds += 1;
        if (lastFrame) {
          rebuildSceneIfNeeded(lastFrame, false);
          drawNow();
        }
      });
    }

    onControlsChange = () => {
      clampControlsTarget();
      // During a T snap the held tree's pill follows its crown; any other camera move hides the pill (anchored to a crown
      // that just moved on screen) and ends the hold.
      if (hoverHold && snapInfo.animating) showHoverFor(hoverHold.pick);
      else { hoverHold = null; hideHover('camera'); }
      if (presses.active) setTreeCursor(false); // pan / orbit drag in progress: the stylesheet's grabbing cursor
      else refreshCursorSoon(); // wheel zoom or a programmatic move under a still pointer
      if (!skipChangeDraw) drawNow();
    };
    controls.addEventListener('change', onControlsChange);

    onPointerDown = (event) => {
      pointerOverCanvas = true;
      if (event.button === 1) return; // the middle button does nothing on the 2.5D canvas (no dolly, no quick mark)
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
      hoverPending = { x: event.clientX, y: event.clientY };
      if (!hoverRaf) hoverRaf = requestAnimationFrame(runHover);
    };
    onPointerLeave = () => {
      pointerOverCanvas = false;
      hoverPending = null;
      hoverHold = null;
      lastPointer = null;
      hideHover('exit');
      setTreeCursor(false);
      // Leaving an unfocused canvas ends the key scope: stop any glide now. A focused canvas keeps gliding.
      if (!(canvasEl && document.activeElement === canvasEl)) stopKeyPan();
    };
    // The canvas owns right and middle clicks: no browser context menu and no middle-button autoscroll over the 2.5D view
    // (OrbitControls already swallows contextmenu while enabled; this keeps it true regardless). Elsewhere on the page the
    // browser behaves normally because these listeners sit on the canvas only.
    onContextMenu = (event) => { event.preventDefault(); };
    onMouseDownAux = (event) => { if (event.button === 1) event.preventDefault(); };
    onAuxClick = (event) => { if (event.button === 1) event.preventDefault(); };
    // The wheel over the canvas never scrolls the page: OrbitControls zooms when idle but returns before preventDefault while
    // a pan / orbit drag is held, so this capture listener always prevents the default. While the middle button is held
    // (it is the wheel, and pressing it often rolls a notch) the notch is also stopped before OrbitControls sees it, so a
    // middle press does nothing at all: no zoom, no dolly, no quick mark.
    onWheelDuringPress = (event) => { event.preventDefault(); if ((event.buttons & 4) !== 0) event.stopImmediatePropagation(); };
    canvasEl.addEventListener('contextmenu', onContextMenu);
    canvasEl.addEventListener('mousedown', onMouseDownAux);
    canvasEl.addEventListener('auxclick', onAuxClick);
    canvasEl.addEventListener('wheel', onWheelDuringPress, { passive: false, capture: true });
    // The canvas can take keyboard focus (clicking it focuses it), so WASD / arrows also work without hovering it.
    canvasEl.tabIndex = 0;

    // ---- WASD / arrow keys: smooth camera-relative panning -----------------------------------------------------------
    // Window capture phase, so the keys are claimed before the page's own shortcuts (the global `w` = Work Plan) when, and
    // only when, cameraKeyAllowed says the 2.5D view owns them. Otherwise the event is left completely untouched.
    onKeyDown = (event) => {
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
    onPointerUp = (event) => {
      const press = presses.up(event);
      if (press.kind === 'none') return;
      lastPointer = { x: event.clientX, y: event.clientY };
      refreshCursorSoon(); // also after a 'released' chord, so the cursor does not stay on grab
      if (press.kind === 'released') return;
      if (press.button !== 0) {
        tryQuickMark(press.button, press.travelPx);
        return;
      }
      if (press.kind === 'drag') return;
      const hit = hitTestClientPoint(event.clientX, event.clientY);
      if (!hit) return;
      const mapMode = lastFrame ? lastFrame.mapMode : 'tree';
      // Playtest fix: a click on a badged competitor of the selected reference toggles its checked state through the same
      // 'rank-toggle' path as the Competitors panel and the 2D rank pills; the reference stays selected.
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
    onPointerCancel = () => { presses.cancel(); setTreeCursor(false); };
    onContextLost = (event) => {
      event.preventDefault();
      webglErrors += 1;
      if (deps && typeof deps.onContextLost === 'function') deps.onContextLost();
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointercancel', onPointerCancel);
    canvasEl.addEventListener('webglcontextlost', onContextLost, false);

    mounted = true;
    hasInitialCameraFit = false;
    activeInstance = api;

    updateFrustum();
    if (lastFrame) {
      rebuildSceneIfNeeded(lastFrame, true);
      drawNow();
    }
  }

  function render(frame) {
    if (frame) {
      lastFrame = frame;
      legendExpanded = Boolean(frame.legendExpanded);
      if (frame.mapMode !== 'tree') hoverHold = null;
      if (frame.mapMode !== 'tree' && hoverInfo.visible) hideHover('mode');
      if (frame.mapMode !== 'tree') setTreeCursor(false);
    }
    if (!mounted || !lastFrame) return;
    updateFrustum();
    rebuildSceneIfNeeded(lastFrame, false);
    drawNow();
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

  function focusArea(areaId, options) {
    if (!areaId || !lastFrame) return false;
    const targetArea = (lastFrame.visibleAreas || []).find((a) => a.areaId === areaId) || null;
    const known = Boolean(targetArea || (Array.isArray(lastFrame.knownAreaIds) && lastFrame.knownAreaIds.includes(areaId)));
    if (!known) return false;
    if (targetArea) {
      lastFrame = Object.freeze({ ...lastFrame, areaId, activeArea: targetArea });
      if (mounted) {
        rebuildSceneIfNeeded(lastFrame, false);
        const ab = currentBuild ? currentBuild.areaBounds.get(areaId) : null;
        if (ab) {
          frameBounds(ab, false);
          pendingFocusAreaId = null;
        }
        if (!options || options.redraw !== false) drawNow();
      }
    } else {
      pendingFocusAreaId = areaId;
    }
    return true;
  }

  function setLegendExpanded(expanded, moveFocus) {
    legendExpanded = Boolean(expanded);
    const panel = byId('legend-panel');
    const toggle = byId('legend-toggle');
    const hideBtn = byId('legend-hide');
    if (panel) panel.hidden = !legendExpanded;
    if (toggle) toggle.setAttribute('aria-expanded', String(legendExpanded));
    if (hideBtn) hideBtn.setAttribute('aria-expanded', String(legendExpanded));
    if (moveFocus) {
      const target = legendExpanded ? hideBtn : toggle;
      if (target && !target.hidden) target.focus();
    }
    const list = byId('legend');
    return list ? list.children.length : 0;
  }

  function destroy() {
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
      if (onMouseDownAux) canvasEl.removeEventListener('mousedown', onMouseDownAux);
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
    hoverPending = null;
    hoverHold = null;
    hoverPick = null;
    hideHover('destroyed');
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
    lastSceneKey = null;
    presses.cancel();
    onPointerDown = null;
    onPointerUp = null;
    onPointerCancel = null;
    onContextLost = null;
    onControlsChange = null;
    mounted = false;
    hasInitialCameraFit = false;
    pendingFocusAreaId = null;
    lodOverride = null;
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
      renderInfo: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null,
      camera: camera && controls ? {
        type: camera.type,
        zoom: Number(camera.zoom.toFixed(3)),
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
      overlay: lastOverlay ? { ...lastOverlay, placeMs: Number(lastOverlayMs.toFixed(3)) } : null,
      hover: { ...hoverInfo, held: Boolean(hoverHold), domNodes: containerEl ? containerEl.querySelectorAll('.view25d-hover').length : 0 },
      // Selection polish: the canvas cursor actually applied (computed style) and the last right / middle click outcome.
      cursor: canvasEl ? { onTree: cursorOnTree, inline: canvasEl.style.cursor, computed: getComputedStyle(canvasEl).cursor, heldButton: presses.active ? presses.active.button : null } : null,
      quickMark: { ...quickMarkInfo, lastRequest: quickMarkInfo.lastRequest ? { ...quickMarkInfo.lastRequest } : null,
        actions: { ...QUICK_MARK_ACTIONS }, middleButton: 'none (fell quick mark removed)' },
      // Strategy-game camera controls: button mapping, keyboard glide evidence and the current pan limits (scene X / Z).
      controls: controls ? {
        mouseButtons: { ...controls.mouseButtons },
        keyPan: { ...keyPanInfo, held: [...heldPanKeys], pointerOver: pointerOverCanvas,
          canvasFocused: Boolean(canvasEl && document.activeElement === canvasEl) },
        panLimits: currentBuild ? cameraPanLimits(currentBuild.bounds, surroundExtentScene) : null,
      } : null,
      // Last click on a badged competitor that toggled its checked state (rank-toggle intent) instead of selecting it.
      competitorToggle: lastCompetitorToggle ? { ...lastCompetitorToggle } : null,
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
      // Hedgerow Foundation banks (sibling 'surround-hedgerow-banks' group; presentation only) and their shared primitives.
      hedgerowBanks: hedgerowBanksBuild ? hedgerowBanksBuild.summary : {
        drawn: false,
        state: primitives && primitives.hedgebank ? primitives.hedgebank.state : 'unavailable',
        error: primitives && primitives.hedgebank ? primitives.hedgebank.error : null,
        displayOnly: true,
        presentationOnly: true,
        simulatedTrees: 0,
      },
      hedgebank: primitives && primitives.hedgebank && typeof primitives.hedgebank.diagnostics === 'function'
        ? primitives.hedgebank.diagnostics() : null,
      // The leaf-card alpha-to-coverage needs a multisampled (antialiased) drawing buffer: what the WebGL context reports.
      antialias: renderer && typeof renderer.getContext === 'function' && renderer.getContext() && typeof renderer.getContext().getContextAttributes === 'function'
        ? Boolean((renderer.getContext().getContextAttributes() || {}).antialias) : null,
      assets: primitives && primitives.assets && typeof primitives.assets.diagnostics === 'function' ? {
        ...primitives.assets.diagnostics(),
        readyAfterMountMs: assetsReadyAfterMs,
        assetRebuilds,
        lodRebuckets,
        lod: currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.stats() : null,
        packRebuilds,
      } : null,
      // Workshop deadwood / regen packs: per-category counts, fallbacks, placement samples and snag LOD (read-only).
      workshop: currentBuild && typeof currentBuild.workshopDiagnostics === 'function' ? currentBuild.workshopDiagnostics() : null,
      shadows: renderer && sun ? {
        enabled: renderer.shadowMap.enabled,
        mapSize: sun.shadow.mapSize.x,
        groundTexture: Boolean(primitives && primitives.groundTexture),
        groundTextureSource: primitives ? primitives.groundTextureSource : null,
      } : null,
      // Test hook: LOD of one asset tree in the current build (null for procedural / unknown trees).
      assetLodOf(treeId) {
        return currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.lodOf(treeId) : null;
      },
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
      // Test hook: pin every asset tree to one LOD (0/1/2) until called with null; renders once.
      forceAssetLod(lod) {
        if (!currentBuild || !currentBuild.assetLayer) return null;
        lodOverride = lod === null || lod === undefined ? null : Math.max(0, Math.min(3, lod | 0)); // 3 = tiny-tree LOD (Sitka Pass 3)
        if (lodOverride !== null) currentBuild.assetLayer.setUniformLod(lodOverride);
        drawNow();
        return currentBuild.assetLayer.stats().lodCounts;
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

  const api = Object.freeze({
    mount,
    render,
    setSelection,
    focusArea,
    destroy,
    hitTestClientPoint,
    setCamera,
    getCameraState,
    setLegendExpanded,
    getDiagnostics,
  });

  return api;
}
