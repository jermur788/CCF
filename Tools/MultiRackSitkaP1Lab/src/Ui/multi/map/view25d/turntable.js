// Crop Tree turntable inspection, Style E "Grounded Ghosts" (task crop-turntable-style-e, 2026-12-08).
//
// PRESENTATION ONLY (D-020). The player walks around one selected Crop Tree, its ranked competitors 1-5 and the living trees
// near it, to judge crown overlap and open ground. Nothing here computes forestry, competition, growth, shares or money:
// main.js hands in the frozen MapFrame items and the engine competition report, and this module only chooses what to draw
// and how. Style E (from the Round 3 turntable mockup: the floor footprints of Style D plus faint height context):
//   - every living tree has its true crown-radius footprint disc on the floor, with a crisp rim;
//   - a dark living-bark dot marks where each stem meets the ground (stumps are pale, so the two never read alike);
//   - a faint see-through silhouette rises from each dot to show how tall that tree is (Ghost strength 10 / 16 / 22 %);
//   - trees felled in an earlier thinning are pale cut stumps only, with no footprint and no silhouette;
//   - numbered badges 1-5 float above the competitors, in exactly the order the engine sent.
//
// The module has two halves:
//   1. buildTurntableModel(): plain frozen display records (pure, no DOM, unit-tested in tests/crop-turntable/).
//   2. openTurntable(): a small Three.js scene in its own canvas. Every geometry, material, texture, the renderer, the
//      camera controls, the listeners and the animation frame are registered with one resource tracker, so closing the
//      view releases each of them exactly once (a second dispose does nothing) and a failed open releases what it made.
//
// This module imports only the vendored Three.js and OrbitControls. main.js loads it lazily, so a 2D session never loads WebGL.
import { BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Float32BufferAttribute, HemisphereLight, LineBasicMaterial, LineLoop, LinearFilter, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, SRGBColorSpace, Scene, Sprite, SpriteMaterial, Vector3, WebGLRenderer } from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

// ---- Display constants ---------------------------------------------------------------------------------------------------

// Which surrounding trees to draw: those whose engine xM / zM lie within this straight-line distance of the Crop Tree. This is
// presentation geometry (how much of the stand fits on the turntable), not a forestry rule. 9.5 m matches the mockup disc.
export const NEIGHBOUR_RADIUS_M = 9.5;

// Ghost strength: the opacity of the neighbour silhouettes. Subtle is the default so the floor footprints stay the main cue.
export const GHOST_OPACITY = Object.freeze({ subtle: 0.10, medium: 0.16, firm: 0.22 });
export const GHOST_STRENGTHS = Object.freeze(['subtle', 'medium', 'firm']);
export const DEFAULT_GHOST_STRENGTH = 'subtle';
export const GHOST_LABELS = Object.freeze({ subtle: 'Subtle 10%', medium: 'Medium 16%', firm: 'Firm 22%' });

// The two camera framings. Whole trees fits the tallest tree; Floor close-up fills the stage with the floor and lets tall
// tops run off the top edge.
export const VIEW_MODES = Object.freeze({ wholeTrees: 'whole-trees', floorCloseUp: 'floor-close-up' });
export const DEFAULT_VIEW_MODE = VIEW_MODES.wholeTrees;

// Scene statuses the engine uses for a standing living tree (same grouping as the 2D map renderer).
export const LIVING_STATUSES = Object.freeze(['Living', 'PendingFell', 'ApprovedFell']);
const FELLED_STATUS = 'Felled';

export const TURNTABLE_DISPLAY = Object.freeze({
  // The Crop Tree and its competitors are drawn firmer than the neighbour ghosts so the main six stay easy to pick out.
  focusSilhouetteOpacity: 0.5,
  footprintOpacity: Object.freeze({ crop: 0.34, competitor: 0.3, neighbour: 0.2 }),
  footprintY: 0.03, // just above the ground plane
  rimY: 0.045,
  dotHeightM: 0.12,
  dotMinRadiusM: 0.12, // marker size when the stem is thinner than this, or has no recorded diameter
  stumpHeightM: 0.4, // how far a cut stump stands above the floor (display only)
  stemMinWidthM: 0.12,
  groundMarginM: 1.5,
  badgeLiftM: 1.2,
  badgeSizePx: 28,
  badgeTilePx: 96,
  minPolarRad: 0.2, // about 11 degrees off vertical
  maxPolarRad: 1.4, // about 80 degrees off vertical: the camera stays above the floor
  initialAzimuthRad: (20 * Math.PI) / 180, // start a little east of due south, looking north
});

// Colours. Crop Tree gold matches the page's --crop accent; competitors get five distinct warm-to-cool tints by rank; plain
// neighbours stay neutral. Living-bark dots are dark, felled stumps pale and weathered.
export const TURNTABLE_COLOURS = Object.freeze({
  background: '#18241f',
  ground: '#4f5747',
  crop: '#f5d57a',
  competitors: Object.freeze(['#e07a5f', '#e9a03b', '#c9c25a', '#5fb3a1', '#86a6dc']),
  neighbour: '#a9c3b0',
  neighbourGhost: '#d6e6da',
  bark: '#2a1f17',
  stumpSide: '#9e917a',
  stumpCutFace: '#ddd0ad',
  stumpRing: '#8c7856',
  badgeFill: '#10202f',
  badgeRim: '#f1e2b6',
  badgeText: '#ffffff',
});

// Draw order (renderOrder) for the see-through layers: footprint -> silhouette -> dot -> badge. Three.js draws every
// transparent object after the opaque ones, sorted by renderOrder first, so these numbers fix the layering.
const ORDER = Object.freeze({ ground: 0, footprint: 1, rim: 2, silhouette: 3, dot: 4, badge: 5 });

// ---- 1. The display model (pure) -----------------------------------------------------------------------------------------

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isLivingItem(item) {
  return LIVING_STATUSES.includes(item.status);
}

// A tree can be drawn in 3D only with a recorded height and crown radius. Missing is never treated as zero.
function hasDrawableSize(item) {
  return isNumber(item.heightM) && isNumber(item.radiusM);
}

// The tree fields the view shows, copied unchanged from the frame item.
function treeRecord(item) {
  return Object.freeze({
    treeId: item.treeId,
    label: item.label ?? null,
    speciesLabel: item.speciesLabel ?? null,
    xM: item.xM,
    zM: item.zM,
    elevationM: item.elevationM ?? null,
    heightM: item.heightM ?? null,
    dbhCm: item.dbhCm ?? null,
    radiusM: item.radiusM ?? null,
    crownBaseM: item.crownBaseM ?? null,
    status: item.status ?? null,
  });
}

// Stump width for a felled tree: its recorded stem diameter (metres), or its recorded DBH converted from cm to m (a unit
// change only). Null when neither was recorded, so no stump size is invented.
function stumpDiameterM(item) {
  if (isNumber(item.stemDiameterM) && item.stemDiameterM > 0) return item.stemDiameterM;
  if (isNumber(item.dbhCm) && item.dbhCm > 0) return item.dbhCm / 100;
  return null;
}

// A felled tree's record carries no crown radius or height on purpose: a stump never gets a footprint or a silhouette.
function stumpRecord(item, diameterM) {
  return Object.freeze({
    treeId: item.treeId,
    label: item.label ?? null,
    speciesLabel: item.speciesLabel ?? null,
    xM: item.xM,
    zM: item.zM,
    elevationM: item.elevationM ?? null,
    dbhCm: item.dbhCm ?? null,
    status: item.status,
    stumpDiameterM: diameterM,
  });
}

function competitorRecord(entry, index, item) {
  const record = { rank: index + 1, treeId: entry.treeId, tree: treeRecord(item) };
  // Shares and blocked reasons are passed through only when the engine sent them; an absent share stays absent.
  if (isNumber(entry.sharePercent)) record.sharePercent = entry.sharePercent;
  if (typeof entry.blockedReason === 'string' && entry.blockedReason !== '') record.blockedReason = entry.blockedReason;
  return Object.freeze(record);
}

// Which racks fed the view. frameData.racks is [{ areaId, label, items }] for every rack of the woodland, selected rack first.
// A rack whose detail the page has not loaded (single-rack view asks the server for the visible rack only) comes with no
// items, and a rack with no items counts as not loaded: any trees it has are not on the turntable. Only counting, no maths.
// A plain frameData.items list (no racks) is taken as one rack that is the whole woodland.
function rackContextOf(frameData) {
  if (!Array.isArray(frameData.racks)) {
    return { items: frameData.items, racks: Object.freeze([]), racksTotal: 1, racksLoaded: 1, loadedRackLabels: Object.freeze([]) };
  }
  const items = [];
  const racks = [];
  for (const rack of frameData.racks) {
    if (!rack) continue;
    const rackItems = Array.isArray(rack.items) ? rack.items : [];
    racks.push(Object.freeze({ areaId: rack.areaId ?? null, label: rack.label ?? null, loaded: rackItems.length > 0 }));
    items.push(...rackItems);
  }
  const loaded = racks.filter((r) => r.loaded);
  return { items, racks: Object.freeze(racks), racksTotal: racks.length, racksLoaded: loaded.length,
    loadedRackLabels: Object.freeze(loaded.map((r) => r.label || r.areaId)) };
}

// frameData: { racks: [{ areaId, label, items }] (or a plain items list), competition: { targetTreeId, topFive: [{ treeId,
// sharePercent? }] } }, built by main.js from the frozen MapFrame items of every loaded rack (the selected rack first) and the
// engine report. Returns null when there is nothing honest to show: the tree is not a living Crop Tree with a recorded size,
// or the competition report is not for this tree. Never invents competitors.
export function buildTurntableModel(frameData, cropTreeId, options = {}) {
  if (!frameData || !cropTreeId || !(Array.isArray(frameData.racks) || Array.isArray(frameData.items))) return null;
  const context = rackContextOf(frameData);
  const items = context.items;
  const competition = frameData.competition;
  if (!competition || competition.targetTreeId !== cropTreeId || !Array.isArray(competition.topFive)) return null;
  const radiusM = isNumber(options.neighbourRadiusM) ? options.neighbourRadiusM : NEIGHBOUR_RADIUS_M;

  // First occurrence wins (main.js lists the selected rack first).
  const itemsById = new Map();
  for (const item of items) if (item && item.treeId && !itemsById.has(item.treeId)) itemsById.set(item.treeId, item);
  const cropItem = itemsById.get(cropTreeId);
  if (!cropItem || !cropItem.isCrop || !isLivingItem(cropItem) || !hasDrawableSize(cropItem)) return null;
  if (!isNumber(cropItem.xM) || !isNumber(cropItem.zM)) return null;

  // Competitors: exactly the engine's topFive order, numbered by index. An entry without a drawable tree is listed as not
  // drawn and the others keep their engine numbers (no renumbering, sorting or re-ranking).
  const engineIds = new Set();
  const competitors = [];
  const competitorsNotDrawn = [];
  competition.topFive.forEach((entry, index) => {
    const treeId = entry && entry.treeId;
    if (!treeId) return;
    engineIds.add(treeId);
    const item = itemsById.get(treeId);
    let reason = null;
    if (!item || treeId === cropTreeId) reason = 'not-in-rack';
    else if (!isLivingItem(item)) reason = 'not-living';
    else if (!hasDrawableSize(item) || !isNumber(item.xM) || !isNumber(item.zM)) reason = 'no-recorded-size';
    if (reason) {
      // Not drawn, but still listed with its engine rank and, when the engine sent one, its engine share.
      const record = { rank: index + 1, treeId, label: item && item.label ? item.label : null, reason };
      if (isNumber(entry.sharePercent)) record.sharePercent = entry.sharePercent;
      if (typeof entry.blockedReason === 'string' && entry.blockedReason !== '') record.blockedReason = entry.blockedReason;
      competitorsNotDrawn.push(Object.freeze(record));
      return;
    }
    competitors.push(competitorRecord(entry, index, item));
  });

  // Near neighbours and old stumps: frame items within the display radius of the Crop Tree, in frame order. The Crop Tree and
  // every engine-listed competitor are excluded, so nothing is counted twice.
  const neighbours = [];
  const stumps = [];
  const listed = new Set();
  let skippedMissingSize = 0;
  for (const item of items) {
    if (!item || item.treeId === cropTreeId || engineIds.has(item.treeId) || listed.has(item.treeId)) continue;
    listed.add(item.treeId);
    if (!isNumber(item.xM) || !isNumber(item.zM)) continue;
    const distanceM = Math.hypot(item.xM - cropItem.xM, item.zM - cropItem.zM);
    if (distanceM > radiusM) continue;
    if (isLivingItem(item)) {
      if (!hasDrawableSize(item)) { skippedMissingSize += 1; continue; }
      neighbours.push(treeRecord(item));
    } else if (item.status === FELLED_STATUS) {
      const diameterM = stumpDiameterM(item);
      if (diameterM === null) { skippedMissingSize += 1; continue; }
      stumps.push(stumpRecord(item, diameterM));
    }
    // Other dead trees (standing snags, fallen stems) are not part of this inspection view.
  }

  return Object.freeze({
    crop: treeRecord(cropItem),
    competitors: Object.freeze(competitors),
    competitorsNotDrawn: Object.freeze(competitorsNotDrawn),
    neighbours: Object.freeze(neighbours),
    stumps: Object.freeze(stumps),
    neighbourRadiusM: radiusM,
    // Completeness of the surrounding context: every rack of the woodland contributed trees, or only some did.
    racks: context.racks,
    racksTotal: context.racksTotal,
    racksLoaded: context.racksLoaded,
    loadedRackLabels: context.loadedRackLabels,
    contextComplete: context.racksLoaded === context.racksTotal,
    counts: Object.freeze({
      competitors: competitors.length,
      competitorsNotDrawn: competitorsNotDrawn.length,
      neighbours: neighbours.length,
      stumps: stumps.length,
      skippedMissingSize,
    }),
  });
}

function joinLabels(labels) {
  if (labels.length <= 1) return labels.join('');
  return labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1];
}

// The plain-English note the overlay shows next to the counts when some racks' trees are not on the turntable, or null when
// the context is complete (then nothing extra is said).
export function contextCaveat(model) {
  if (!model || model.contextComplete) return null;
  const others = model.racksTotal - model.racksLoaded === 1 ? 'the other rack' : 'the other racks';
  return 'This view has ' + joinLabels(model.loadedRackLabels) + ' loaded only. Trees on ' + others +
    ' are not shown, so bare floor may not be open ground.';
}

// ---- Camera framing (pure, deterministic) --------------------------------------------------------------------------------

function livingTreesOf(model) {
  return [model.crop, ...model.competitors.map((c) => c.tree), ...model.neighbours];
}

// Radius of the floor disc: far enough to hold every drawn footprint and stump, never smaller than the neighbour radius.
export function groundRadiusOf(model) {
  let furthest = model.neighbourRadiusM;
  for (const t of livingTreesOf(model)) {
    furthest = Math.max(furthest, Math.hypot(t.xM - model.crop.xM, t.zM - model.crop.zM) + t.radiusM);
  }
  for (const s of model.stumps) {
    furthest = Math.max(furthest, Math.hypot(s.xM - model.crop.xM, s.zM - model.crop.zM) + s.stumpDiameterM / 2);
  }
  return furthest + TURNTABLE_DISPLAY.groundMarginM;
}

// { targetY, fovDeg, distanceM, polarRad, minDistanceM, maxDistanceM } for a view mode.
// Whole trees: aim at mid-height and stand back until a sphere around the floor disc and the tallest tree (with its badge)
// fits the lens from any side, so no top or badge is cut off. Floor close-up: aim at the floor with a narrower lens so the
// floor disc fills the stage and tall tops run off the top edge.
export function cameraFraming(model, viewMode) {
  const groundRadius = groundRadiusOf(model);
  const tallestM = Math.max(...livingTreesOf(model).map((t) => t.heightM));
  const closeUp = viewMode === VIEW_MODES.floorCloseUp;
  const fovDeg = closeUp ? 30 : 40;
  const halfFov = (fovDeg * Math.PI) / 360;
  const sceneTopM = tallestM + TURNTABLE_DISPLAY.badgeLiftM + 1;
  const targetY = closeUp ? 0.6 : sceneTopM / 2;
  const distanceM = closeUp
    ? (groundRadius * 0.92) / Math.tan(halfFov)
    : (Math.hypot(groundRadius, sceneTopM / 2) / Math.sin(halfFov)) * 1.02;
  return Object.freeze({
    targetY,
    fovDeg,
    distanceM,
    polarRad: closeUp ? (50 * Math.PI) / 180 : (64 * Math.PI) / 180,
    minDistanceM: 3,
    maxDistanceM: distanceM * 2.5,
  });
}

// ---- Keyboard camera (pure) ----------------------------------------------------------------------------------------------

// Keyboard path for the same orbit and zoom the mouse gives (the page sends these keys only while the overlay is open):
// Left / Right walk around the Crop Tree, Up / Down look from higher or lower, + (or =) zooms in and - zooms out.
export const CAMERA_KEY_STEPS = Object.freeze({
  azimuthRad: (15 * Math.PI) / 180,
  polarRad: (5 * Math.PI) / 180,
  zoomFactor: 0.85, // distance multiplier for one "zoom in" press
});

// Returns { azimuthRad, polarRad, zoomFactor } for a KeyboardEvent.key, or null for any other key. Increasing the azimuth moves
// the camera to its right around the tree, so Right arrow walks right; a smaller polar angle is a higher camera, so Up arrow
// looks from higher.
// modifiers (a KeyboardEvent or { ctrlKey, metaKey, altKey }): any Ctrl, Meta or Alt chord returns null on purpose, so the page
// leaves it to the browser - Ctrl/Cmd with + / = / - is browser zoom and Alt+arrows is history navigation, and the turntable
// must never hijack them. Shift is allowed, because + needs Shift on many keyboards.
export function cameraKeyStep(key, modifiers = {}) {
  if (modifiers && (modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey)) return null;
  const S = CAMERA_KEY_STEPS;
  switch (key) {
    case 'ArrowLeft': return Object.freeze({ azimuthRad: -S.azimuthRad, polarRad: 0, zoomFactor: 1 });
    case 'ArrowRight': return Object.freeze({ azimuthRad: S.azimuthRad, polarRad: 0, zoomFactor: 1 });
    case 'ArrowUp': return Object.freeze({ azimuthRad: 0, polarRad: -S.polarRad, zoomFactor: 1 });
    case 'ArrowDown': return Object.freeze({ azimuthRad: 0, polarRad: S.polarRad, zoomFactor: 1 });
    case '+':
    case '=': return Object.freeze({ azimuthRad: 0, polarRad: 0, zoomFactor: S.zoomFactor });
    case '-': return Object.freeze({ azimuthRad: 0, polarRad: 0, zoomFactor: 1 / S.zoomFactor });
    default: return null;
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// view: { azimuthRad, polarRad, distanceM } around the target; limits: { minPolarRad, maxPolarRad, minDistanceM, maxDistanceM }
// (the same clamps the mouse controls use, so the camera never goes below the floor). Returns the next view.
export function applyCameraStep(view, step, limits) {
  return Object.freeze({
    azimuthRad: view.azimuthRad + step.azimuthRad,
    polarRad: clamp(view.polarRad + step.polarRad, limits.minPolarRad, limits.maxPolarRad),
    distanceM: clamp(view.distanceM * step.zoomFactor, limits.minDistanceM, limits.maxDistanceM),
  });
}

// ---- Resource tracker ----------------------------------------------------------------------------------------------------

// Registers everything that must be released when the view closes. add(label, resource) accepts an object with dispose() or
// a release function, and returns the resource. disposeAll() releases each entry exactly once, newest first (listeners and
// the animation frame go before the renderer), and a second call does nothing. Anything added after disposeAll() is released
// at once, so a late callback cannot leak.
export function createResourceTracker() {
  const entries = [];
  const seen = new Set();
  const releasedLabels = [];
  let failedReleases = 0;
  let disposed = false;

  function releaseFunctionOf(label, resource) {
    if (typeof resource === 'function') return resource;
    if (resource && typeof resource.dispose === 'function') return () => resource.dispose();
    throw new TypeError('Turntable resource "' + label + '" has no dispose()');
  }

  function runRelease(label, release) {
    try {
      release();
    } catch {
      failedReleases += 1; // keep releasing the rest
    }
    releasedLabels.push(label);
  }

  return {
    add(label, resource) {
      if (resource === null || resource === undefined) return resource;
      const release = releaseFunctionOf(label, resource);
      if (disposed) {
        runRelease(label, release);
        return resource;
      }
      if (seen.has(resource)) return resource; // registered once, released once
      seen.add(resource);
      entries.push({ label, release });
      return resource;
    },
    disposeAll() {
      if (disposed) return 0;
      disposed = true;
      let count = 0;
      while (entries.length > 0) {
        const entry = entries.pop();
        runRelease(entry.label, entry.release);
        count += 1;
      }
      seen.clear();
      return count;
    },
    get disposed() { return disposed; },
    get size() { return entries.length; },
    releasedLabels() { return releasedLabels.slice(); },
    get failedReleases() { return failedReleases; },
  };
}

// ---- 2. The live view ----------------------------------------------------------------------------------------------------

function defaultCreateCanvas(host) {
  const doc = host && host.ownerDocument ? host.ownerDocument : (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('No document to create the turntable canvas');
  return doc.createElement('canvas');
}

// A unit circle (radius 1) lying flat on the floor, as a line loop: scaled by a crown radius it draws a crisp 1-pixel rim
// whatever the zoom (a ring mesh would get thicker as it grows).
function unitFloorCircle(segments) {
  const points = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    points.push(Math.cos(a), 0, Math.sin(a));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  return geometry;
}

// Shared shapes, each made once and scaled per tree.
function createSharedGeometry(track, groundRadius) {
  const ground = track('geometry:ground', new CircleGeometry(groundRadius, 96));
  ground.rotateX(-Math.PI / 2);
  const footprint = track('geometry:footprint', new CircleGeometry(1, 64));
  footprint.rotateX(-Math.PI / 2);
  const rim = track('geometry:rim', unitFloorCircle(96));
  // Low-poly conifer crown: a cone of radius 1 and height 1 with its base at y = 0 (scaled by crown radius and length). It is
  // open at the bottom: a closed base would add one more see-through layer per tree and band the ghost haze.
  const crown = track('geometry:crown', new ConeGeometry(1, 1, 10, 1, true));
  crown.translate(0, 0.5, 0);
  const stem = track('geometry:stem', new CylinderGeometry(0.5, 0.5, 1, 8));
  stem.translate(0, 0.5, 0);
  const dot = track('geometry:dot', new CylinderGeometry(1, 1, 1, 20));
  dot.translate(0, 0.5, 0);
  // Cylinder groups: 0 = side, 1 = top (the cut face), 2 = bottom. The stump flares slightly towards the ground.
  const stump = track('geometry:stump', new CylinderGeometry(1, 1.15, 1, 16));
  stump.translate(0, 0.5, 0);
  return { ground, footprint, rim, crown, stem, dot, stump };
}

function footprintFill(track, name, colour, opacity) {
  // depthWrite off: overlapping footprints blend into each other (overlap reads darker) instead of hiding one another.
  // polygonOffset keeps them from flickering against the ground plane they lie on.
  return track('material:' + name, new MeshBasicMaterial({ color: new Color(colour), transparent: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}

function footprintRim(track, name, colour) {
  // Transparent (at 95 %) only so the rim is drawn in the same sorted pass, after the fills, and is never dimmed by them.
  return track('material:' + name, new LineBasicMaterial({ color: new Color(colour), transparent: true, opacity: 0.95, depthWrite: false }));
}

function createMaterials(track, ghostStrength) {
  const C = TURNTABLE_COLOURS;
  const O = TURNTABLE_DISPLAY.footprintOpacity;
  const competitorFill = C.competitors.map((c, i) => footprintFill(track, 'footprint-rank-' + (i + 1), c, O.competitor));
  const competitorRim = C.competitors.map((c, i) => footprintRim(track, 'rim-rank-' + (i + 1), c));
  const competitorSilhouette = C.competitors.map((c, i) => track('material:silhouette-rank-' + (i + 1), new MeshLambertMaterial({
    color: new Color(c), transparent: true, opacity: TURNTABLE_DISPLAY.focusSilhouetteOpacity, depthWrite: false, flatShading: true })));
  return {
    ground: track('material:ground', new MeshLambertMaterial({ color: new Color(C.ground) })),
    cropFill: footprintFill(track, 'footprint-crop', C.crop, O.crop),
    cropRim: footprintRim(track, 'rim-crop', C.crop),
    neighbourFill: footprintFill(track, 'footprint-neighbour', C.neighbour, O.neighbour),
    neighbourRim: footprintRim(track, 'rim-neighbour', C.neighbour),
    competitorFill,
    competitorRim,
    // Silhouettes never write depth: a see-through tree must not hide the footprints, dots or other silhouettes behind it.
    cropSilhouette: track('material:silhouette-crop', new MeshLambertMaterial({ color: new Color(C.crop), transparent: true,
      opacity: TURNTABLE_DISPLAY.focusSilhouetteOpacity, depthWrite: false, flatShading: true })),
    competitorSilhouette,
    ghost: track('material:silhouette-ghost', new MeshBasicMaterial({ color: new Color(C.neighbourGhost), transparent: true,
      opacity: GHOST_OPACITY[ghostStrength], depthWrite: false })),
    // The bark dot is marked transparent (fully opaque) only so it joins the sorted pass and is drawn after the silhouettes:
    // a ghost passing in front can then never wash it out, and the stem's contact with the floor stays crisp.
    bark: track('material:bark', new MeshLambertMaterial({ color: new Color(C.bark), transparent: true, opacity: 1 })),
    stumpSide: track('material:stump-side', new MeshLambertMaterial({ color: new Color(C.stumpSide) })),
    stumpCutFace: track('material:stump-cut-face', new MeshLambertMaterial({ color: new Color(C.stumpCutFace) })),
    stumpRing: track('material:stump-ring', new LineBasicMaterial({ color: new Color(C.stumpRing) })),
  };
}

// Scene position of a tree: metres east and south of the Crop Tree on one flat base plane (scene +z points south, as in the
// 2.5D stand view, so the turntable is never mirrored). Elevation is not used: footprints compare like the 2D map.
function scenePosition(tree, crop) {
  return { x: tree.xM - crop.xM, z: -(tree.zM - crop.zM) };
}

function addFootprint(scene, shapes, fill, rim, tree, crop) {
  const p = scenePosition(tree, crop);
  const disc = new Mesh(shapes.footprint, fill);
  disc.scale.set(tree.radiusM, 1, tree.radiusM);
  disc.position.set(p.x, TURNTABLE_DISPLAY.footprintY, p.z);
  disc.renderOrder = ORDER.footprint;
  const ring = new LineLoop(shapes.rim, rim);
  ring.scale.set(tree.radiusM, 1, tree.radiusM);
  ring.position.set(p.x, TURNTABLE_DISPLAY.rimY, p.z);
  ring.renderOrder = ORDER.rim;
  scene.add(disc, ring);
}

// The silhouette: a cone crown from the recorded crown base (or from the floor when no crown base was recorded) to the
// recorded height, plus a thin stem below the crown when there is one.
function addSilhouette(scene, shapes, material, tree, crop) {
  const p = scenePosition(tree, crop);
  const base = isNumber(tree.crownBaseM) && tree.crownBaseM > 0 && tree.crownBaseM < tree.heightM ? tree.crownBaseM : 0;
  const crown = new Mesh(shapes.crown, material);
  crown.scale.set(tree.radiusM, tree.heightM - base, tree.radiusM);
  crown.position.set(p.x, base, p.z);
  crown.renderOrder = ORDER.silhouette;
  scene.add(crown);
  if (base > 0) {
    const width = Math.max(TURNTABLE_DISPLAY.stemMinWidthM, isNumber(tree.dbhCm) ? tree.dbhCm / 100 : 0);
    const stem = new Mesh(shapes.stem, material);
    stem.scale.set(width, base, width);
    stem.position.set(p.x, 0, p.z);
    stem.renderOrder = ORDER.silhouette;
    scene.add(stem);
  }
}

function addBarkDot(scene, shapes, material, tree, crop) {
  const p = scenePosition(tree, crop);
  const r = Math.max(TURNTABLE_DISPLAY.dotMinRadiusM, isNumber(tree.dbhCm) ? tree.dbhCm / 200 : 0);
  const dot = new Mesh(shapes.dot, material);
  dot.scale.set(r, TURNTABLE_DISPLAY.dotHeightM, r);
  dot.position.set(p.x, 0, p.z);
  dot.renderOrder = ORDER.dot;
  scene.add(dot);
}

// A pale weathered stump with a lighter cut face and one growth ring: no footprint, no silhouette.
function addStump(scene, shapes, materials, stump, crop) {
  const p = scenePosition(stump, crop);
  const r = stump.stumpDiameterM / 2;
  const h = TURNTABLE_DISPLAY.stumpHeightM;
  const body = new Mesh(shapes.stump, [materials.stumpSide, materials.stumpCutFace, materials.stumpSide]);
  body.scale.set(r, h, r);
  body.position.set(p.x, 0, p.z);
  const ring = new LineLoop(shapes.rim, materials.stumpRing);
  ring.scale.set(r * 0.55, 1, r * 0.55);
  ring.position.set(p.x, h + 0.005, p.z);
  scene.add(body, ring);
}

// One round badge texture ("C" for the Crop Tree, 1-5 for competitors), drawn larger than shown so it stays crisp.
function badgeTexture(track, createCanvas, host, text, rimColour) {
  const S = TURNTABLE_DISPLAY.badgeTilePx;
  const canvas = createCanvas(host);
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const C = TURNTABLE_COLOURS;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 5, 0, Math.PI * 2);
  ctx.fillStyle = C.badgeFill;
  ctx.fill();
  ctx.lineWidth = S * 0.09;
  ctx.strokeStyle = rimColour;
  ctx.stroke();
  ctx.fillStyle = C.badgeText;
  ctx.font = '800 ' + Math.round(S * 0.52) + 'px system-ui, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, S / 2, S / 2 + S * 0.03);
  const texture = track('texture:badge-' + text, new CanvasTexture(canvas));
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

// Badges keep a constant on-screen size (sizeAttenuation off), ignore depth so no crown can hide a number, and are never
// pickable (raycast is a no-op; the turntable has no picking at all).
function addBadge(scene, track, createCanvas, host, text, rimColour, tree, crop) {
  const texture = badgeTexture(track, createCanvas, host, text, rimColour);
  if (!texture) return null;
  const material = track('material:badge-' + text, new SpriteMaterial({ map: texture, transparent: true, depthTest: false,
    depthWrite: false, sizeAttenuation: false }));
  const sprite = new Sprite(material);
  const p = scenePosition(tree, crop);
  sprite.position.set(p.x, tree.heightM + TURNTABLE_DISPLAY.badgeLiftM, p.z);
  sprite.renderOrder = ORDER.badge;
  sprite.raycast = () => {};
  scene.add(sprite);
  return sprite;
}

function buildScene(scene, track, createCanvas, host, model, ghostStrength) {
  const crop = model.crop;
  const shapes = createSharedGeometry(track, groundRadiusOf(model));
  const materials = createMaterials(track, ghostStrength);

  const ground = new Mesh(shapes.ground, materials.ground);
  ground.renderOrder = ORDER.ground;
  scene.add(ground);

  // Neighbours first (neutral footprints and ghosts), then competitors by rank, then the Crop Tree on top.
  for (const tree of model.neighbours) {
    addFootprint(scene, shapes, materials.neighbourFill, materials.neighbourRim, tree, crop);
    addSilhouette(scene, shapes, materials.ghost, tree, crop);
    addBarkDot(scene, shapes, materials.bark, tree, crop);
  }
  const badges = [];
  for (const c of model.competitors) {
    const tint = (c.rank - 1) % TURNTABLE_COLOURS.competitors.length;
    addFootprint(scene, shapes, materials.competitorFill[tint], materials.competitorRim[tint], c.tree, crop);
    addSilhouette(scene, shapes, materials.competitorSilhouette[tint], c.tree, crop);
    addBarkDot(scene, shapes, materials.bark, c.tree, crop);
    badges.push(addBadge(scene, track, createCanvas, host, String(c.rank), TURNTABLE_COLOURS.badgeRim, c.tree, crop));
  }
  addFootprint(scene, shapes, materials.cropFill, materials.cropRim, crop, crop);
  addSilhouette(scene, shapes, materials.cropSilhouette, crop, crop);
  addBarkDot(scene, shapes, materials.bark, crop, crop);
  badges.push(addBadge(scene, track, createCanvas, host, 'C', TURNTABLE_COLOURS.crop, crop, crop));
  for (const stump of model.stumps) addStump(scene, shapes, materials, stump, crop);

  return { materials, badges: badges.filter(Boolean) };
}

function addLights(scene) {
  scene.add(new HemisphereLight(0xe4eee6, 0x3b3424, 1.4));
  const sun = new DirectionalLight(0xfff0d6, 1.6);
  sun.position.set(-30, 50, 25);
  scene.add(sun);
}

// Asks the browser to drop a WebGL context now instead of whenever the canvas happens to be garbage-collected. Guarded,
// because a stub or an already-lost context may not offer the extension. Returns true when loss was requested.
export function releaseWebGLContext(gl) {
  try {
    const extension = gl && typeof gl.getExtension === 'function' ? gl.getExtension('WEBGL_lose_context') : null;
    if (extension && typeof extension.loseContext === 'function') {
      extension.loseContext();
      return true;
    }
  } catch {
    // the context may already be gone
  }
  return false;
}

// Builds the renderer on an already-acquired context. If construction throws there is no renderer to dispose, so nothing in
// the tracker could hand the context back: release it here, then rethrow (the caller's tracker still removes the canvas).
function createRenderer(canvas, gl) {
  try {
    return new WebGLRenderer({ canvas, context: gl, antialias: true });
  } catch (error) {
    releaseWebGLContext(gl);
    throw error;
  }
}

// Camera controls for the turntable, registered with the tracker so closing releases every listener they add.
//
// Why there are two tracker entries: the vendored OrbitControls (Three.js r180, not edited here) listens on the canvas's root
// node - the document - for keydown in the capture phase, and when Control goes down it also adds a capture keyup listener
// there. Its disconnect() removes the keydown listener but not that keyup listener, and the keyup handler later finds the
// root through the canvas: once the canvas has left the page that "root" is the canvas itself, so the removal misses and the
// document would keep a stale listener (one more on every close made while Control was held). So the turntable removes the
// keyup listener itself, from the root captured while the canvas was on the page. The tracker releases newest first, so on
// close the order is: 'controls:control-key' (keyup off the document; harmless if Control was never pressed), then 'controls'
// (dispose -> disconnect: pointer, wheel, context menu and the document keydown), and 'host-canvas' (registered before the
// controls) detaches the canvas last.
export function createTurntableControls(camera, canvas, track) {
  const controls = track('controls', new OrbitControls(camera, canvas));
  const keyRoot = canvas.getRootNode();
  track('controls:control-key', () => {
    keyRoot.removeEventListener('keyup', controls._interceptControlUp, { capture: true });
    controls._controlActive = false;
  });
  controls.enablePan = false; // the turntable always turns around the Crop Tree
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enableDamping = false;
  controls.minPolarAngle = TURNTABLE_DISPLAY.minPolarRad;
  controls.maxPolarAngle = TURNTABLE_DISPLAY.maxPolarRad;
  return controls;
}

// Opens the turntable in `host` (an empty element with a size). Options: model (from buildTurntableModel), onClose({ reason })
// called once when the view closes itself or is closed, ghostStrength, viewMode, createCanvas(host) and tracker (tests).
// Throws when WebGL2 is unavailable or the renderer cannot be built; whatever was created before the failure (including an
// acquired WebGL context) is released first.
// Returns { setGhostStrength, setViewMode, stepCamera, close, dispose, stats } plus read-only ghostStrength / viewMode / disposed.
export function openTurntable(options = {}) {
  const { host, model } = options;
  if (!host) throw new Error('Turntable host element missing');
  if (!model || !model.crop) throw new Error('Turntable model missing');
  const tracker = options.tracker || createResourceTracker();
  try {
    return mountTurntable(options, tracker);
  } catch (error) {
    tracker.disposeAll();
    throw error;
  }
}

function mountTurntable(options, tracker) {
  const { host, model, onClose } = options;
  const createCanvas = typeof options.createCanvas === 'function' ? options.createCanvas : defaultCreateCanvas;
  const track = (label, resource) => tracker.add(label, resource);
  let ghostStrength = GHOST_OPACITY[options.ghostStrength] ? options.ghostStrength : DEFAULT_GHOST_STRENGTH;
  let viewMode = Object.values(VIEW_MODES).includes(options.viewMode) ? options.viewMode : DEFAULT_VIEW_MODE;
  let closed = false;
  let contextLost = false;

  // Canvas first, so a failure below still removes it from the page.
  const canvas = createCanvas(host);
  canvas.className = 'turntable-canvas';
  canvas.setAttribute('aria-label', 'Crop Tree turntable: drag or use the arrow keys to walk around; scroll, plus or minus to zoom');
  host.replaceChildren(canvas);
  track('host-canvas', () => canvas.remove());

  const gl = typeof canvas.getContext === 'function' ? canvas.getContext('webgl2', { antialias: true, alpha: false }) : null;
  if (!gl) {
    const error = new Error('WebGL2 unavailable');
    error.code = 'webgl2-unavailable';
    throw error;
  }

  const renderer = createRenderer(canvas, gl);
  // dispose() frees Three.js's GPU objects; forceContextLoss() then hands the WebGL context back to the browser, so opening
  // the turntable again and again never piles up live contexts. A context that is already lost is not lost twice.
  track('renderer', () => {
    renderer.dispose();
    if (!contextLost) renderer.forceContextLoss();
  });
  renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2));
  renderer.setClearColor(new Color(TURNTABLE_COLOURS.background), 1);

  const scene = new Scene();
  scene.background = new Color(TURNTABLE_COLOURS.background);
  addLights(scene);
  const built = buildScene(scene, track, createCanvas, host, model, ghostStrength);

  const camera = new PerspectiveCamera(42, 1, 0.1, 500);
  const controls = createTurntableControls(camera, canvas, track);

  let needsDraw = true;
  let lastWidth = 0;
  let lastHeight = 0;
  const onControlsChange = () => { needsDraw = true; };
  controls.addEventListener('change', onControlsChange);
  track('listener:controls-change', () => controls.removeEventListener('change', onControlsChange));

  // Badge sprites without size attenuation are scaled in view units; this keeps them badgeSizePx tall on screen.
  function updateBadgeScale() {
    const viewportHeight = Math.max(1, lastHeight);
    const s = (TURNTABLE_DISPLAY.badgeSizePx / viewportHeight) * 2 * Math.tan((camera.fov * Math.PI) / 360);
    for (const badge of built.badges) badge.scale.set(s, s, 1);
  }

  // No badge may hide another's number. Each time the view is drawn, project the badges to screen pixels in drawing order and
  // lift any badge that would overlap one already placed by whole badge heights (Sprite.center moves the sprite relative to
  // its anchor, so the badge stays tied to its tree).
  const projected = new Vector3();
  const offset = new Vector3(); // camera position relative to the target, reused by stepCamera
  function separateBadges() {
    const step = TURNTABLE_DISPLAY.badgeSizePx + 3;
    const placed = [];
    for (const badge of built.badges) {
      projected.copy(badge.position).project(camera);
      const x = (projected.x * 0.5 + 0.5) * lastWidth;
      const y = (-projected.y * 0.5 + 0.5) * lastHeight;
      let level = 0;
      const overlaps = (lift) => placed.some((p) => Math.abs(p.x - x) < step && Math.abs(p.y - (y - lift)) < step);
      while (level < built.badges.length && overlaps(level * step)) level += 1;
      badge.center.set(0.5, 0.5 - (level * step) / TURNTABLE_DISPLAY.badgeSizePx);
      placed.push({ x, y: y - level * step });
    }
  }

  // The first framing starts a little east of due south; switching view mode later keeps the side the player has walked to.
  let framed = false;
  function applyViewMode(mode) {
    const f = cameraFraming(model, mode);
    const az = framed
      ? Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z)
      : TURNTABLE_DISPLAY.initialAzimuthRad;
    framed = true;
    camera.fov = f.fovDeg;
    camera.updateProjectionMatrix();
    controls.target.set(0, f.targetY, 0);
    const horizontal = f.distanceM * Math.sin(f.polarRad);
    camera.position.set(horizontal * Math.sin(az), f.targetY + f.distanceM * Math.cos(f.polarRad), horizontal * Math.cos(az));
    controls.minDistance = f.minDistanceM;
    controls.maxDistance = f.maxDistanceM;
    controls.update();
    updateBadgeScale();
    needsDraw = true;
  }

  function resizeIfNeeded() {
    const width = Math.max(1, Math.floor(host.clientWidth || 0));
    const height = Math.max(1, Math.floor(host.clientHeight || 0));
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    renderer.setSize(width, height, false); // the stylesheet sizes the canvas; only the drawing buffer changes here
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateBadgeScale();
    needsDraw = true;
  }

  // One animation-frame loop; it draws only when the camera moved, the size changed or a setting changed.
  let frameId = 0;
  function tick() {
    frameId = requestAnimationFrame(tick);
    resizeIfNeeded();
    if (!needsDraw) return;
    needsDraw = false;
    separateBadges();
    renderer.render(scene, camera);
  }
  track('animation-frame', () => {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  });

  const onContextLost = (event) => {
    event.preventDefault();
    contextLost = true;
    handle.close('context-lost');
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  track('listener:webglcontextlost', () => canvas.removeEventListener('webglcontextlost', onContextLost, false));

  const handle = {
    get ghostStrength() { return ghostStrength; },
    get viewMode() { return viewMode; },
    get disposed() { return tracker.disposed; },
    setGhostStrength(name) {
      if (tracker.disposed || !GHOST_OPACITY[name]) return false;
      ghostStrength = name;
      built.materials.ghost.opacity = GHOST_OPACITY[name];
      needsDraw = true;
      return true;
    },
    setViewMode(mode) {
      if (tracker.disposed || !Object.values(VIEW_MODES).includes(mode)) return false;
      viewMode = mode;
      applyViewMode(mode);
      return true;
    },
    // Keyboard orbit / zoom (see cameraKeyStep; Ctrl / Meta / Alt chords are left to the browser). Returns true when the key
    // moved the camera; focus is not touched.
    stepCamera(key, modifiers) {
      if (tracker.disposed) return false;
      const step = cameraKeyStep(key, modifiers);
      if (!step) return false;
      offset.copy(camera.position).sub(controls.target);
      const distanceM = offset.length();
      const view = { azimuthRad: Math.atan2(offset.x, offset.z), polarRad: Math.acos(clamp(offset.y / distanceM, -1, 1)), distanceM };
      const next = applyCameraStep(view, step, { minPolarRad: TURNTABLE_DISPLAY.minPolarRad, maxPolarRad: TURNTABLE_DISPLAY.maxPolarRad,
        minDistanceM: controls.minDistance, maxDistanceM: controls.maxDistance });
      const horizontal = next.distanceM * Math.sin(next.polarRad);
      camera.position.set(controls.target.x + horizontal * Math.sin(next.azimuthRad), controls.target.y + next.distanceM * Math.cos(next.polarRad),
        controls.target.z + horizontal * Math.cos(next.azimuthRad));
      controls.update();
      needsDraw = true;
      return true;
    },
    // Releases everything, then tells the page once (reason: 'closed', 'context-lost', 'page-unload' ...).
    close(reason = 'closed') {
      if (closed) return;
      closed = true;
      tracker.disposeAll();
      if (typeof onClose === 'function') onClose({ reason });
    },
    // Releases everything without calling onClose. Safe to call any number of times.
    dispose() {
      closed = true;
      tracker.disposeAll();
    },
    stats() {
      return { counts: model.counts, ghostStrength, viewMode, disposed: tracker.disposed, liveResources: tracker.size,
        released: tracker.releasedLabels().length, failedReleases: tracker.failedReleases };
    },
  };

  resizeIfNeeded();
  applyViewMode(viewMode);
  frameId = requestAnimationFrame(tick);
  return handle;
}
