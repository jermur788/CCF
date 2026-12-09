// Crop Tree inspection inside the live 2.5D stand view (task instand-crop-flyin-v1, 2026-12-08).
//
// This replaces the separate turntable pop-up (its own WebGL canvas and placeholder cone trees). The stand's own camera
// flies onto the selected Crop Tree and the real 3D trees already in the stand are the ones the player inspects:
//   - the Crop Tree and its engine-ranked competitors stay solid (real models, real textures);
//   - living non-competitor trees within the inspection radius (9.5 m, every drawn rack in the shared coordinate frame) turn
//     into see-through copies of the same models - own colours, a lighter see-through middle, a solid outline of their own
//     (strength 25 / 40 / 55 %) - as do other trees in the way;
//   - every one of those trees gets its true engine crown-radius footprint on the floor and a dark stem-contact dot;
//   - cut stumps from earlier thinnings inside the radius stay as they are (solid, no footprint);
//   - everything else (the rest of the stand, the countryside surround) is drawn as it is; only the management marks fade
//     out, and on exit every material, instance and visibility flag is put back exactly as it was.
//
// PRESENTATION ONLY (D-020). Nothing here computes forestry, spacing, competition, growth, shares or money: main.js hands in
// the frozen MapFrame items and the engine competition report, and this module only chooses what to draw and how.
//
// The module has three parts:
//   1. buildTurntableModel() and the other pure helpers (display model, camera framing, flight path, keyboard steps). No DOM,
//      no WebGL; unit-tested in tests/crop-turntable/.
//   2. createMaterialFader(): fades a set of scene groups by their materials and restores them exactly.
//   3. createInspectionLayer(): the solid / ghost tree copies, floor footprints and stem dots, added to the stand scene by
//      adapter.js. Every geometry and material it creates is registered with one resource tracker and released exactly once.
//
// This module imports only the vendored Three.js (no OrbitControls, no renderer, no canvas).
import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineLoop, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector2 } from './vendor/three.module.min.js';

// ---- Display constants ---------------------------------------------------------------------------------------------------

// Which surrounding trees count as "near": those whose engine xM / zM lie within this straight-line distance of the Crop Tree.
// This is presentation geometry (how much of the stand the inspection keeps), not a forestry rule.
export const NEIGHBOUR_RADIUS_M = 9.5;

// See-through strength: the opacity of the middle of the near-neighbour copies (and of trees in the way). Subtle is the
// default so the floor
// footprints stay the main cue. Each see-through tree keeps its own colour and a solid outline (GHOST_EDGE), so it
// reads against the dark forest floor and the trees behind it instead of vanishing into them.
export const GHOST_OPACITY = Object.freeze({ subtle: 0.25, medium: 0.4, firm: 0.55 });
export const GHOST_STRENGTHS = Object.freeze(['subtle', 'medium', 'firm']);
export const DEFAULT_GHOST_STRENGTH = 'subtle';
export const GHOST_LABELS = Object.freeze({ subtle: 'Subtle 25%', medium: 'Medium 40%', firm: 'Firm 55%' });
// The see-through look (addGhostEdge): from `start` to `end` of the way out from a tree's centre line towards its own edge
// (sideways across the view, as a share of its width at that height) its opacity rises to edgeOpacity, so each tree keeps a
// solid outline band in its own colour; the middle is lifted `lift` of the way towards white, a lighter shade of the same colour.
export const GHOST_EDGE = Object.freeze({ start: 0.68, end: 0.92, edgeOpacity: 1, lift: 0.15 });

// The two camera framings. Whole trees fits the tallest tree; Floor close-up fills the view with the floor and lets tall tops
// run off the top edge.
export const VIEW_MODES = Object.freeze({ wholeTrees: 'whole-trees', floorCloseUp: 'floor-close-up' });
export const DEFAULT_VIEW_MODE = VIEW_MODES.wholeTrees;

// Scene statuses the engine uses for a standing living tree (same grouping as the 2D map renderer).
export const LIVING_STATUSES = Object.freeze(['Living', 'PendingFell', 'ApprovedFell']);
const FELLED_STATUS = 'Felled';

export const INSPECTION_DISPLAY = Object.freeze({
  footprintOpacity: Object.freeze({ crop: 0.34, competitor: 0.3, neighbour: 0.2 }),
  footprintLiftM: 0.07, // above the drawn ground, so the disc never sinks into the floor relief
  rimLiftM: 0.09,
  footprintSegments: 48,
  dotHeightM: 0.16,
  dotMinRadiusM: 0.16, // marker size when the stem is thinner than this, or has no recorded diameter
  dotStemFactor: 1.5, // the dot is a little wider than the stem so it shows round a solid trunk
  groundMarginM: 1.5,
  badgeLiftM: 1.6, // same lift as the stand's competitor badges, so whole-tree framing keeps them in view
  // Fallback camera angles (radians off vertical) for framing when no camera angle is given. The inspection itself keeps the
  // angle the player was already looking from: opening, the Whole trees / Floor close-up toggle and closing only move and
  // zoom the camera, never tilt or turn it.
  wholeTreesPolarRad: (62 * Math.PI) / 180,
  floorCloseUpPolarRad: (48 * Math.PI) / 180,
  minPolarRad: 0.2, // about 11 degrees off vertical (keyboard / mouse limit, unless the view opened steeper than this)
  flightMs: 900,
  reframeMs: 380,
  // Longest the open waits, before the camera moves, for the stand's tree textures to finish decoding (then it warms the
  // see-through shaders and flies regardless).
  prepareMaxMs: 1200,
  minReturnMs: 380, // a reverse from very early in the flight still glides, just more briefly
  minHalfHeightM: 2.5, // closest keyboard / wheel zoom (visible half-height in metres)
});

// Colours. Crop Tree gold matches the page's --crop accent; competitors get five distinct warm-to-cool tints by rank; plain
// neighbours stay neutral. Stem-contact dots are dark bark.
export const TURNTABLE_COLOURS = Object.freeze({
  crop: '#f5d57a',
  competitors: Object.freeze(['#e07a5f', '#e9a03b', '#c9c25a', '#5fb3a1', '#86a6dc']),
  neighbour: '#a9c3b0',
  bark: '#2a1f17',
});

// Draw order (renderOrder) for the see-through inspection layers. Three.js draws every transparent object after the opaque
// ones, sorted by renderOrder first. The stand's competitor badges use 45, so they stay on top of all of these.
export const INSPECTION_ORDER = Object.freeze({ footprint: 30, rim: 31, dot: 32, ghostDepth: 33, ghostColour: 34, background: 40 });

// ---- 1. The display model (pure) -----------------------------------------------------------------------------------------

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isLivingItem(item) {
  return LIVING_STATUSES.includes(item.status);
}

// A tree can be drawn with a footprint only with a recorded height and crown radius. Missing is never treated as zero.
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

// A felled tree's record carries no crown radius or height on purpose: a stump never gets a footprint.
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
// items, and a rack with no items counts as not loaded: any trees it has are not in the inspection. Only counting, no maths.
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
  // Every other living tree with a recorded size goes to `others`: the rest of the stand, drawn as it is unless it stands
  // between the camera and the inspected trees (blockingTreeIds).
  const neighbours = [];
  const stumps = [];
  const others = [];
  const listed = new Set();
  let skippedMissingSize = 0;
  for (const item of items) {
    if (!item || item.treeId === cropTreeId || engineIds.has(item.treeId) || listed.has(item.treeId)) continue;
    listed.add(item.treeId);
    if (!isNumber(item.xM) || !isNumber(item.zM)) continue;
    const distanceM = Math.hypot(item.xM - cropItem.xM, item.zM - cropItem.zM);
    if (distanceM > radiusM) {
      if (isLivingItem(item) && hasDrawableSize(item)) others.push(treeRecord(item));
      continue;
    }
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
    others: Object.freeze(others),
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

// The plain-English note shown next to the counts when some racks' trees are not in the inspection, or null when the context
// is complete (then nothing extra is said).
export function contextCaveat(model) {
  if (!model || model.contextComplete) return null;
  const others = model.racksTotal - model.racksLoaded === 1 ? 'the other rack' : 'the other racks';
  return 'This view has ' + joinLabels(model.loadedRackLabels) + ' loaded only. Trees on ' + others +
    ' are not shown, so bare floor may not be open ground.';
}

// The tree ids the inspection keeps, by how they are drawn. solid: the Crop Tree and the drawn competitors; ghost: the near
// neighbours; stump: cut stumps inside the radius. Built from the model only (pure).
export function inspectionTreeSets(model) {
  const solid = new Set([model.crop.treeId, ...model.competitors.map((c) => c.treeId)]);
  const ghost = new Set(model.neighbours.map((t) => t.treeId));
  const stump = new Set(model.stumps.map((s) => s.treeId));
  return Object.freeze({ solid, ghost, stump });
}

// ---- Which other trees stand in the way (pure; viewing geometry only, no forestry maths) ---------------------------------
// The rest of the stand is drawn as it is, except the trees whose crowns hide the inspected trees or their floor from the
// camera: those fade like the near neighbours. The camera is orthographic, so this depends on the viewing angle only
// (view: { azimuthRad, polarRad }, the stand camera's spherical angles round its target), never on the zoom or the aim.
// Sample points cover the floor disc (rings round the Crop Tree) and the Crop Tree and competitors (stem line and crown
// sides). A tree hides a point when the ray from the point towards the camera passes through its crown, taken as an
// upright cylinder from its recorded crown base (or the ground when none was recorded) to its top with its recorded crown
// radius. options: { sceneZ(zM) -> scene z, groundAt(x, sceneZ) -> ground height }. Returns a Set of model.others tree ids.
export function blockingTreeIds(model, view, options = {}) {
  const out = new Set();
  if (!model || !model.crop || !Array.isArray(model.others) || model.others.length === 0 || !view) return out;
  const sceneZ = typeof options.sceneZ === 'function' ? options.sceneZ : (zM) => -zM;
  const groundAt = typeof options.groundAt === 'function' ? options.groundAt : () => 0;
  const polar = isNumber(view.polarRad) ? clamp(view.polarRad, 0, Math.PI / 2) : INSPECTION_DISPLAY.wholeTreesPolarRad;
  const az = isNumber(view.azimuthRad) ? view.azimuthRad : 0;
  const sp = Math.sin(polar);
  const cp = Math.cos(polar);
  // Towards the camera (three.js Spherical: x = sin(phi) sin(theta), y = cos(phi), z = sin(phi) cos(theta)) and screen-right.
  const hx = sp * Math.sin(az);
  const hz = sp * Math.cos(az);
  const rightX = Math.cos(az);
  const rightZ = -Math.sin(az);

  const points = [];
  const crop = model.crop;
  const cx = crop.xM;
  const cz = sceneZ(crop.zM);
  const R = groundRadiusOf(model);
  points.push([cx, groundAt(cx, cz), cz]);
  // Inner rings only: trees that would hide just the outer edge of the floor (the outermost ring of the way) stay drawn.
  for (const f of [1 / 3, 2 / 3]) {
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      const x = cx + Math.cos(a) * R * f;
      const z = cz + Math.sin(a) * R * f;
      points.push([x, groundAt(x, z), z]);
    }
  }
  for (const t of [crop, ...model.competitors.map((c) => c.tree)]) {
    const x = t.xM;
    const z = sceneZ(t.zM);
    const g = groundAt(x, z);
    for (const f of [0, 0.25, 0.5, 0.75, 1]) points.push([x, g + t.heightM * f, z]);
    const base = isNumber(t.crownBaseM) ? t.crownBaseM : 0;
    const midY = g + (base + t.heightM) / 2;
    const side = t.radiusM * 0.7;
    points.push([x + rightX * side, midY, z + rightZ * side], [x - rightX * side, midY, z - rightZ * side]);
  }

  const a2 = hx * hx + hz * hz;
  for (const t of model.others) {
    const bx = t.xM;
    const bz = sceneZ(t.zM);
    const g = groundAt(bx, bz);
    const yLow = g + (isNumber(t.crownBaseM) ? Math.max(0, t.crownBaseM) : 0);
    const yHigh = g + t.heightM;
    const r2 = t.radiusM * t.radiusM;
    for (const [px, py, pz] of points) {
      if (yHigh <= py) continue; // a crown wholly below the point cannot hide it from above
      const wx = px - bx;
      const wz = pz - bz;
      const c = wx * wx + wz * wz - r2;
      let t1;
      let t2;
      if (a2 < 1e-9) {
        // Straight down: the ray is vertical.
        if (c > 0) continue;
        t1 = 0;
        t2 = Infinity;
      } else {
        const b = 2 * (wx * hx + wz * hz);
        const disc = b * b - 4 * a2 * c;
        if (disc < 0) continue;
        const s = Math.sqrt(disc);
        t1 = (-b - s) / (2 * a2);
        t2 = (-b + s) / (2 * a2);
      }
      if (t2 <= 0) continue; // the crown is behind the point
      const yEnter = py + Math.max(0, t1) * cp;
      const yLeave = t2 === Infinity ? Infinity : py + t2 * cp;
      if (yLeave >= yLow && yEnter <= yHigh) {
        out.add(t.treeId);
        break;
      }
    }
  }
  return out;
}

// ---- Camera framing and flight (pure, deterministic) --------------------------------------------------------------------

function livingTreesOf(model) {
  return [model.crop, ...model.competitors.map((c) => c.tree), ...model.neighbours];
}

// Radius of the floor area to show: far enough to hold every drawn footprint and stump, never smaller than the neighbour radius.
export function groundRadiusOf(model) {
  let furthest = model.neighbourRadiusM;
  for (const t of livingTreesOf(model)) {
    furthest = Math.max(furthest, Math.hypot(t.xM - model.crop.xM, t.zM - model.crop.zM) + t.radiusM);
  }
  for (const s of model.stumps) {
    furthest = Math.max(furthest, Math.hypot(s.xM - model.crop.xM, s.zM - model.crop.zM) + s.stumpDiameterM / 2);
  }
  return furthest + INSPECTION_DISPLAY.groundMarginM;
}

// Framing for the stand's orthographic camera: { targetY (metres above the Crop Tree's ground), polarRad, halfHeightM (the
// visible half-height the zoom must give), minHalfHeightM, maxHalfHeightM }. aspect = viewport width / height.
// Whole trees: aim at mid-height and show the floor disc plus the tallest tree and its badge from any side. With the camera
// polarRad off vertical, a tree of height h covers h * sin(polar) on screen and the floor disc 2R * cos(polar), so the union
// spans 2R cos + top sin, centred top/2 above the ground. Floor close-up: aim just above the floor with the disc filling the
// view, so tall tops run off the top edge. cameraPolarRad (optional) is the angle the camera keeps; without it the fallback
// angle for the view mode is used.
export function inspectionFraming(model, viewMode, aspect, cameraPolarRad) {
  const D = INSPECTION_DISPLAY;
  const R = groundRadiusOf(model);
  const a = isNumber(aspect) && aspect > 0.3 ? aspect : 1.6;
  const closeUp = viewMode === VIEW_MODES.floorCloseUp;
  const polarRad = isNumber(cameraPolarRad) && cameraPolarRad >= 0 && cameraPolarRad < Math.PI / 2
    ? cameraPolarRad
    : closeUp ? D.floorCloseUpPolarRad : D.wholeTreesPolarRad;
  let targetY;
  let halfHeightM;
  if (closeUp) {
    targetY = 0.6;
    halfHeightM = Math.max(R * Math.cos(polarRad), R / a) * 0.92;
  } else {
    const tallestM = Math.max(...livingTreesOf(model).map((t) => t.heightM));
    const topM = tallestM + D.badgeLiftM + 1;
    targetY = topM / 2;
    halfHeightM = Math.max((topM * Math.sin(polarRad) + 2 * R * Math.cos(polarRad)) / 2, R / a) * 1.06;
  }
  return Object.freeze({
    targetY,
    polarRad,
    halfHeightM,
    minHalfHeightM: D.minHalfHeightM,
    maxHalfHeightM: halfHeightM * 2.5,
  });
}

// Smooth start and finish for the single eased flight.
export function easeInOutCubic(t) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// Shortest way round from angle a to angle b (radians), so the camera never spins the long way.
export function shortestAngleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One camera pose along the flight. Poses: { x, y, z (the orbit target), zoom, polarRad, azimuthRad }. t is already eased.
// Zoom moves geometrically (equal ratios per step), which reads as a steady glide in rather than a lurch at the end.
export function flightPose(from, to, t) {
  const k = Math.min(1, Math.max(0, t));
  const zoom = from.zoom > 0 && to.zoom > 0 ? from.zoom * Math.pow(to.zoom / from.zoom, k) : from.zoom + (to.zoom - from.zoom) * k;
  return Object.freeze({
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    z: from.z + (to.z - from.z) * k,
    zoom,
    polarRad: from.polarRad + (to.polarRad - from.polarRad) * k,
    azimuthRad: from.azimuthRad + shortestAngleDelta(from.azimuthRad, to.azimuthRad) * k,
  });
}

// How long the reverse flight takes from `progress` (0 = at the saved stand view, 1 = fully in): proportional, never shorter
// than minReturnMs, and 0 when motion is reduced.
export function returnDurationMs(progress, reducedMotion) {
  if (reducedMotion) return 0;
  const p = Math.min(1, Math.max(0, Number(progress) || 0));
  return Math.max(INSPECTION_DISPLAY.minReturnMs, INSPECTION_DISPLAY.flightMs * p);
}

// ---- Keyboard camera (pure) ----------------------------------------------------------------------------------------------

// Keyboard path for the same orbit and zoom the mouse gives (the page sends these keys only while the inspection is open):
// Left / Right walk around the Crop Tree, Up / Down look from higher or lower, + (or =) zooms in and - zooms out.
export const CAMERA_KEY_STEPS = Object.freeze({
  azimuthRad: (15 * Math.PI) / 180,
  polarRad: (5 * Math.PI) / 180,
  zoomFactor: 0.85, // visible-size multiplier for one "zoom in" press
});

// Returns { azimuthRad, polarRad, zoomFactor } for a KeyboardEvent.key, or null for any other key. Increasing the azimuth moves
// the camera to its right around the tree, so Right arrow walks right; a smaller polar angle is a higher camera, so Up arrow
// looks from higher.
// modifiers (a KeyboardEvent or { ctrlKey, metaKey, altKey }): any Ctrl, Meta or Alt chord returns null on purpose, so the page
// leaves it to the browser - Ctrl/Cmd with + / = / - is browser zoom and Alt+arrows is history navigation, and the inspection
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

// The most a keyboard glide's goal may run ahead of the camera. It stays well under half a turn, so the eased glide (which
// takes the short way round) always moves in the direction of the key, however fast the key repeats.
export const MAX_KEY_GOAL_AHEAD_RAD = Math.PI / 2;

// Azimuth goal for one more key step while a glide may still be under way: the turn still to go (currentRad -> pendingGoalRad,
// or none) plus this step, capped at MAX_KEY_GOAL_AHEAD_RAD either way. A step against the turn still to go drops that turn,
// so the opposite arrow always turns the camera its own way from where it is now. Pure.
export function keyGlideAzimuth(currentRad, pendingGoalRad, stepRad) {
  let remaining = Number.isFinite(pendingGoalRad) ? shortestAngleDelta(currentRad, pendingGoalRad) : 0;
  if (remaining * stepRad < 0) remaining = 0;
  return currentRad + clamp(remaining + stepRad, -MAX_KEY_GOAL_AHEAD_RAD, MAX_KEY_GOAL_AHEAD_RAD);
}

// view: { azimuthRad, polarRad, halfHeightM } around the target (halfHeightM = visible half-height; smaller is closer);
// limits: { minPolarRad, maxPolarRad, minHalfHeightM, maxHalfHeightM } (the same clamps the mouse controls use, so the camera
// never goes below the floor). Returns the next view.
export function applyCameraStep(view, step, limits) {
  return Object.freeze({
    azimuthRad: view.azimuthRad + step.azimuthRad,
    polarRad: clamp(view.polarRad + step.polarRad, limits.minPolarRad, limits.maxPolarRad),
    halfHeightM: clamp(view.halfHeightM * step.zoomFactor, limits.minHalfHeightM, limits.maxHalfHeightM),
  });
}

// ---- Resource tracker ----------------------------------------------------------------------------------------------------

// Registers everything that must be released when the inspection closes. add(label, resource) accepts an object with
// dispose() or a release function, and returns the resource. disposeAll() releases each entry exactly once, newest first, and
// a second call does nothing. Anything added after disposeAll() is released at once, so a late callback cannot leak.
export function createResourceTracker() {
  const entries = [];
  const seen = new Set();
  const releasedLabels = [];
  let failedReleases = 0;
  let disposed = false;

  function releaseFunctionOf(label, resource) {
    if (typeof resource === 'function') return resource;
    if (resource && typeof resource.dispose === 'function') return () => resource.dispose();
    throw new TypeError('Inspection resource "' + label + '" has no dispose()');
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

// ---- 2. Material fader ---------------------------------------------------------------------------------------------------

function materialsOf(obj) {
  if (!obj || !obj.material) return [];
  return Array.isArray(obj.material) ? obj.material.filter(Boolean) : [obj.material];
}

// Fades every drawn object under `roots` (Three.js objects or null) by its materials, and puts every touched property back
// exactly on restore(). options.keep(obj) -> true leaves an object (and every material it uses) alone: the forest floor, the
// racks and the competitor badges stay as they are. Objects that are already hidden (pick proxies, empty LOD batches) are left
// alone too, and are never shown by restore().
// options.floorOf(obj) -> the faintest an object may become (0..1, default 0). The rest of the stand stays faintly in view
// behind the inspection at a set floor while markers go to 0. A material shared by objects with
// different floors takes the lowest.
// setAmount(a): 1 = as before, 0 = as faint as allowed. Each material's opacity becomes its own opacity x (floor + (1 - floor)
// x a); while below full it is transparent, and a positive alphaTest scales with it (a leaf cut-out compares opacity x texture
// alpha, so an unscaled threshold would make the foliage vanish). An object whose materials all reach 0 is hidden, so it costs
// nothing. A fading object must never hide what the inspection draws behind it:
//   - with options.renderOrder, faded objects are drawn after the inspection layer (that render order) while below full and
//     keep writing depth, so each faint tree shows as one even layer instead of a pile of see-through leaf cards;
//   - without it, they stop writing depth while below full.
// Each object's own render order is put back by restore().
// setCastShadows(on): off stops the faded objects casting shadows (a barely visible tree must not leave a dark shadow on the
// floor); on puts each object's own setting back.
// The stand shares materials between many objects, so each material is recorded and restored once.
export function createMaterialFader(roots, options = {}) {
  const keep = typeof options.keep === 'function' ? options.keep : () => false;
  const floorOf = typeof options.floorOf === 'function' ? options.floorOf : () => 0;
  const fadeOrder = Number.isFinite(options.renderOrder) ? options.renderOrder : null;
  const kept = new Set();
  const candidates = [];
  for (const root of roots || []) {
    if (!root || typeof root.traverse !== 'function') continue;
    root.traverse((obj) => {
      const mats = materialsOf(obj);
      if (mats.length === 0) return;
      if (keep(obj)) {
        for (const m of mats) kept.add(m);
        return;
      }
      if (obj.visible) candidates.push(obj);
    });
  }
  const objects = [];
  const materials = new Map();
  for (const obj of candidates) {
    const mats = materialsOf(obj).filter((m) => !kept.has(m));
    if (mats.length === 0) continue; // every material it uses is also on a kept object
    const raw = Number(floorOf(obj));
    const floor = Number.isFinite(raw) ? Math.min(0.99, Math.max(0, raw)) : 0;
    objects.push({ obj, visible: obj.visible, castShadow: obj.castShadow, renderOrder: obj.renderOrder, mats });
    for (const m of mats) {
      const s = materials.get(m);
      if (s) s.floor = Math.min(s.floor, floor);
      else materials.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, alphaTest: m.alphaTest, floor });
    }
  }
  let amount = 1;
  let casting = true;
  let restored = false;

  function setAmount(next) {
    if (restored) return amount;
    const a = Math.min(1, Math.max(0, Number(next)));
    if (!Number.isFinite(a)) return amount;
    amount = a;
    for (const [m, s] of materials) {
      const k = s.floor + (1 - s.floor) * a;
      const transparent = s.transparent || k < 1;
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.needsUpdate = true;
      }
      m.opacity = s.opacity * k;
      m.depthWrite = k < 1 && fadeOrder === null ? false : s.depthWrite;
      // Keep a positive threshold positive, so the cut-out shader variant never changes mid-fade.
      if (s.alphaTest > 0) m.alphaTest = Math.max(1e-3, s.alphaTest * k);
    }
    for (const e of objects) {
      e.obj.visible = e.visible && (a > 0 || e.mats.some((m) => materials.get(m).floor > 0));
      if (fadeOrder !== null) e.obj.renderOrder = a < 1 ? fadeOrder : e.renderOrder;
    }
    return amount;
  }

  function setCastShadows(on) {
    if (restored) return casting;
    casting = Boolean(on);
    for (const e of objects) e.obj.castShadow = casting ? e.castShadow : false;
    return casting;
  }

  function restore() {
    if (restored) return false;
    restored = true;
    for (const [m, s] of materials) {
      if (m.transparent !== s.transparent) m.needsUpdate = true;
      m.transparent = s.transparent;
      m.opacity = s.opacity;
      m.depthWrite = s.depthWrite;
      m.alphaTest = s.alphaTest;
    }
    for (const e of objects) {
      e.obj.visible = e.visible;
      e.obj.castShadow = e.castShadow;
      e.obj.renderOrder = e.renderOrder;
    }
    amount = 1;
    casting = true;
    return true;
  }

  return {
    setAmount,
    setCastShadows,
    restore,
    get amount() { return amount; },
    get casting() { return casting; },
    get restored() { return restored; },
    stats() {
      let faint = 0;
      for (const s of materials.values()) if (s.floor > 0) faint += 1;
      return { objects: objects.length, materials: materials.size, faintMaterials: faint, keptMaterials: kept.size, amount, casting, restored };
    },
  };
}

// ---- 3. The inspection layer (added to the stand scene) ------------------------------------------------------------------

// A disc of radius r round (x, z) whose vertices sit on the drawn ground (groundAt), so the footprint follows the floor relief.
// Two rings (r / 2 and r) round a centre vertex.
// Hides the stand's own copies of chosen trees while the inspection draws them, and puts every one back exactly on restore().
// options: { standBatches (the stand's pickable tree batches), assetLayer (the stand's asset tree layer, or null) }.
// Asset trees are left out of their LOD batches by the asset layer itself (setHidden); every other drawn tree batch with a
// per-instance lookup (procedural trees, stumps) gets a zero matrix for each hidden instance, its own matrix copied back on
// restore. Pick proxies are never drawn and LOD batches belong to the asset layer, so neither is touched.
export function createStandTreeHider(options = {}) {
  const assetLayer = options.assetLayer && typeof options.assetLayer.setHidden === 'function' ? options.assetLayer : null;
  const batches = [];
  for (const mesh of options.standBatches || []) {
    if (!mesh || !mesh.isInstancedMesh || !mesh.visible || !mesh.userData || !Array.isArray(mesh.userData.lookup)) continue;
    if (mesh.userData.lod !== undefined || mesh.userData.role === 'pick-proxy') continue;
    batches.push({ mesh, saved: null });
  }
  let hiddenCount = 0;
  let restored = false;

  function setHidden(ids) {
    if (restored) return 0;
    const hide = ids instanceof Set ? ids : new Set(ids || []);
    if (assetLayer) assetLayer.setHidden(hide);
    let n = 0;
    for (const b of batches) {
      const attr = b.mesh.instanceMatrix;
      if (!b.saved) b.saved = attr.array.slice();
      let changed = false;
      for (let i = 0; i < b.mesh.count; i += 1) {
        const pick = b.mesh.userData.lookup[i];
        const off = i * 16;
        if (pick && hide.has(pick.treeId)) {
          n += 1;
          if (attr.array[off + 15] !== 0 || attr.array[off] !== 0) {
            attr.array.fill(0, off, off + 16);
            changed = true;
          }
        } else if (attr.array[off + 15] === 0 && b.saved[off + 15] !== 0) {
          attr.array.set(b.saved.subarray(off, off + 16), off);
          changed = true;
        }
      }
      if (changed) {
        attr.needsUpdate = true;
        b.mesh.boundingSphere = null;
        b.mesh.boundingBox = null;
      }
    }
    hiddenCount = n;
    return n;
  }

  function restore() {
    if (restored) return false;
    restored = true;
    if (assetLayer) assetLayer.setHidden(null);
    for (const b of batches) {
      if (!b.saved) continue;
      b.mesh.instanceMatrix.array.set(b.saved);
      b.mesh.instanceMatrix.needsUpdate = true;
      b.mesh.boundingSphere = null;
      b.mesh.boundingBox = null;
    }
    hiddenCount = 0;
    return true;
  }

  return {
    setHidden,
    restore,
    get restored() { return restored; },
    stats() { return { batches: batches.length, hiddenInstances: hiddenCount, assetLayer: Boolean(assetLayer), restored }; },
  };
}

// The see-through look of a ghost (near neighbours and trees in the way): each tree keeps its own colours, its middle turns a
// lighter shade and see-through (the ghost strength), and a band along its own left and right edges as seen from the camera -
// trunk sides and crown sides alike - stays solid in its own colour, so every tree keeps a clear outline of its own, even where
// trees overlap. The band comes from the tree's shape, not its leaf cards: for each point, its sideways distance from the
// tree's own centre line (across the view) over the tree's width at that height (radialProfileOf, measured once from the
// model). Straight down it becomes a ring round each crown. Added after any shader change the material already has.
// edge: { start, end, opacity, lift } uniform objects (the strength changes without a new shader); profile: radialProfileOf().
export const GHOST_PROFILE_BINS = 12;
export const GHOST_PROFILE_PERCENTILE = 0.8;
const GHOST_EDGE_VERTEX = [
  '#include <project_vertex>',
  '{',
  '  vec3 ghostCam = ( vec4( 0.0, 0.0, 1.0, 0.0 ) * viewMatrix ).xyz;',
  '  mat3 ghostM = mat3( modelMatrix );',
  '  #ifdef USE_INSTANCING',
  '    ghostM = ghostM * mat3( instanceMatrix );',
  '  #endif',
  '  vec2 ghostDir = ( transpose( ghostM ) * ghostCam ).xz;',
  '  float ghostLen = length( ghostDir );',
  '  vec2 ghostOff = position.xz - uGhostCentre;',
  '  float ghostT = clamp( ( position.y - uGhostYMin ) / max( uGhostYMax - uGhostYMin, 1e-5 ), 0.0, 1.0 ) * float( GHOST_BINS - 1 );',
  '  int ghostI = int( floor( ghostT ) );',
  '  int ghostJ = min( ghostI + 1, GHOST_BINS - 1 );',
  '  float ghostR = max( mix( uGhostProfile[ ghostI ], uGhostProfile[ ghostJ ], fract( ghostT ) ), 1e-5 );',
  '  vGhostSide = ghostLen > 0.05 ? abs( dot( ghostOff, vec2( -ghostDir.y, ghostDir.x ) / ghostLen ) ) / ghostR : length( ghostOff ) / ghostR;',
  '}',
].join('\n');
const GHOST_EDGE_FRAGMENT = [
  '{',
  '  float ghostEdge = smoothstep( uGhostEdgeStart, uGhostEdgeEnd, vGhostSide );',
  '  outgoingLight = mix( outgoingLight, vec3( 1.0 ) - ( vec3( 1.0 ) - outgoingLight ) * ( 1.0 - uGhostLift ), 1.0 - ghostEdge );',
  '  diffuseColor.a = ( diffuseColor.a / max( opacity, 1e-4 ) ) * mix( opacity, uGhostEdgeOpacity, ghostEdge );',
  '}',
  '#include <opaque_fragment>',
].join('\n');
// Width profile of a model: { centre: [x, z], yMin, yMax, radii: Float32Array(GHOST_PROFILE_BINS) } - how far out the model
// reaches (from its own centre line) in each height band of its local space; empty bands borrow their neighbours'.
export function radialProfileOf(geometry) {
  const pos = geometry && typeof geometry.getAttribute === 'function' ? geometry.getAttribute('position') : null;
  const radii = new Float32Array(GHOST_PROFILE_BINS);
  if (!pos || pos.count === 0) return { centre: [0, 0], yMin: 0, yMax: 1, radii: radii.fill(1) };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  // The centre line is the model's own origin (tree models stand on their trunk) when it lies well inside the model, else the
  // middle of its extent.
  const inside = (v, lo, hi) => v > lo + (hi - lo) * 0.25 && v < hi - (hi - lo) * 0.25;
  const onOrigin = inside(0, minX, maxX) && inside(0, minZ, maxZ);
  const cx = onOrigin ? 0 : (minX + maxX) / 2;
  const cz = onOrigin ? 0 : (minZ + maxZ) / 2;
  const span = Math.max(maxY - minY, 1e-6);
  // The width at each height is where most of the model ends (the 80th percentile of its points' distances from the centre
  // line), not its single widest point: leaf cards reach well past the needles drawn on them.
  const seen = new Uint8Array(GHOST_PROFILE_BINS);
  const byBin = Array.from({ length: GHOST_PROFILE_BINS }, () => []);
  for (let i = 0; i < pos.count; i += 1) {
    const b = Math.min(GHOST_PROFILE_BINS - 1, Math.max(0, Math.round(((pos.getY(i) - minY) / span) * (GHOST_PROFILE_BINS - 1))));
    byBin[b].push(Math.hypot(pos.getX(i) - cx, pos.getZ(i) - cz));
    seen[b] = 1;
  }
  for (let b = 0; b < GHOST_PROFILE_BINS; b += 1) {
    const rs = byBin[b].sort((p, q) => p - q);
    if (rs.length) radii[b] = rs[Math.min(rs.length - 1, Math.floor(rs.length * GHOST_PROFILE_PERCENTILE))];
  }
  const widest = Math.max(...radii, 1e-6);
  for (let b = 0; b < GHOST_PROFILE_BINS; b += 1) {
    if (seen[b]) continue;
    let lo = b - 1;
    while (lo >= 0 && !seen[lo]) lo -= 1;
    let hi = b + 1;
    while (hi < GHOST_PROFILE_BINS && !seen[hi]) hi += 1;
    radii[b] = Math.max(lo >= 0 ? radii[lo] : 0, hi < GHOST_PROFILE_BINS ? radii[hi] : 0);
  }
  for (let b = 0; b < GHOST_PROFILE_BINS; b += 1) radii[b] = Math.max(radii[b], widest * 0.02);
  return { centre: [cx, cz], yMin: minY, yMax: maxY, radii };
}
export function addGhostEdge(material, edge, profile) {
  if (!material || !material.isMaterial || !profile) return false;
  const base = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey;
  const shape = {
    centre: { value: new Vector2(profile.centre[0], profile.centre[1]) },
    yMin: { value: profile.yMin },
    yMax: { value: profile.yMax },
    radii: { value: Array.from(profile.radii) },
  };
  material.onBeforeCompile = (shader, renderer) => {
    if (typeof base === 'function') base.call(material, shader, renderer);
    if (!shader.fragmentShader.includes('#include <opaque_fragment>') || !shader.vertexShader.includes('#include <project_vertex>')) return;
    shader.uniforms.uGhostEdgeStart = edge.start;
    shader.uniforms.uGhostEdgeEnd = edge.end;
    shader.uniforms.uGhostEdgeOpacity = edge.opacity;
    shader.uniforms.uGhostLift = edge.lift;
    shader.uniforms.uGhostCentre = shape.centre;
    shader.uniforms.uGhostYMin = shape.yMin;
    shader.uniforms.uGhostYMax = shape.yMax;
    shader.uniforms.uGhostProfile = shape.radii;
    shader.vertexShader = '#define GHOST_BINS ' + GHOST_PROFILE_BINS + '\nuniform vec2 uGhostCentre;\nuniform float uGhostYMin;\nuniform float uGhostYMax;\n'
      + 'uniform float uGhostProfile[ GHOST_BINS ];\nvarying float vGhostSide;\n'
      + shader.vertexShader.replace('#include <project_vertex>', GHOST_EDGE_VERTEX);
    shader.fragmentShader = 'uniform float uGhostEdgeStart;\nuniform float uGhostEdgeEnd;\nuniform float uGhostEdgeOpacity;\nuniform float uGhostLift;\n'
      + 'varying float vGhostSide;\n'
      + shader.fragmentShader.replace('#include <opaque_fragment>', GHOST_EDGE_FRAGMENT);
  };
  material.customProgramCacheKey = () => (typeof baseKey === 'function' ? String(baseKey.call(material)) : '') + '|ccf-ghost-edge-2';
  material.needsUpdate = true;
  return true;
}

function conformedDiscGeometry(x, z, r, groundAt, lift, segments) {
  const pos = [x, groundAt(x, z) + lift, z];
  for (const ringR of [r * 0.5, r]) {
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      const px = x + Math.cos(a) * ringR;
      const pz = z + Math.sin(a) * ringR;
      pos.push(px, groundAt(px, pz) + lift, pz);
    }
  }
  const index = [];
  const inner = (i) => 1 + (i % segments);
  const outer = (i) => 1 + segments + (i % segments);
  for (let i = 0; i < segments; i += 1) {
    index.push(0, inner(i + 1), inner(i));
    index.push(inner(i), inner(i + 1), outer(i + 1));
    index.push(inner(i), outer(i + 1), outer(i));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The rim of that disc, as a line loop on the ground: a crisp 1-pixel outline whatever the zoom.
function conformedRimGeometry(x, z, r, groundAt, lift, segments) {
  const pos = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    pos.push(px, groundAt(px, pz) + lift, pz);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

// options:
//   model         buildTurntableModel() result
//   groundAt      (sceneX, sceneZ) -> drawn ground height (scene Y)
//   sceneZ        (worldZM) -> scene Z (the stand's axis flip)
//   assetRecords  the stand's asset tree records ({ treeId, speciesId, variant, trunkMatrix, crownMatrix, barkColor,
//                 foliageColor }), or []
//   modelFor      (speciesId, variant, lod) -> { primitives: [{ geometry, material, node, role }] } or null
//   standBatches  the stand's other drawn tree batches (InstancedMesh with userData.lookup[i].treeId), e.g. procedural trees
//                 and stumps; LOD-bucketed batches (userData.lod set) are skipped, their trees come from assetRecords
//   ghostStrength 'subtle' | 'medium' | 'firm'
//   tracker       optional resource tracker (tests)
// Geometry of the real trees is shared with the stand, never copied; materials are cloned (the clones share the stand's
// textures), so the stand's own materials can fade while these stay solid. Returns { group, setProgress, setGhostStrength,
// stats, dispose }.
export function createInspectionLayer(options) {
  const { model } = options || {};
  if (!model || !model.crop) throw new Error('Inspection model missing');
  const groundAt = typeof options.groundAt === 'function' ? options.groundAt : () => 0;
  const sceneZ = typeof options.sceneZ === 'function' ? options.sceneZ : (zM) => -zM;
  const modelFor = typeof options.modelFor === 'function' ? options.modelFor : () => null;
  const tracker = options.tracker || createResourceTracker();
  const track = (label, resource) => tracker.add(label, resource);
  const D = INSPECTION_DISPLAY;
  const sets = inspectionTreeSets(model);
  let ghostStrength = GHOST_OPACITY[options.ghostStrength] ? options.ghostStrength : DEFAULT_GHOST_STRENGTH;
  let progress = 0;

  const group = new Group();
  group.name = 'crop-inspection';
  // Released last (registered first): detach whatever is still attached, so a disposed layer leaves an empty group behind.
  track('group', () => {
    group.removeFromParent();
    group.clear();
  });

  // ---- Materials (clones share the stand's textures; disposing a clone never disposes a texture) ----
  // Material.clone() does not carry a shader hook, so a hooked material keeps its look by sharing the original's hook.
  function cloneOf(original) {
    const m = original.clone();
    if (typeof original.onBeforeCompile === 'function') m.onBeforeCompile = original.onBeforeCompile;
    if (typeof original.customProgramCacheKey === 'function') m.customProgramCacheKey = original.customProgramCacheKey;
    return m;
  }
  const solidClones = new Map();
  const ghostPairs = new Map(); // original material -> geometry -> { depth, colour, edge, baseAlphaTest }
  function solidMaterial(original) {
    let m = solidClones.get(original);
    if (!m) {
      m = track('material:solid:' + (original.name || original.type), cloneOf(original));
      m.name = 'inspection-solid:' + (original.name || original.type);
      solidClones.set(original, m);
    }
    return m;
  }
  // A see-through silhouette of a detailed model needs two passes, or every overlapping leaf card would add its own layer of
  // haze: first a depth-only pass (no colour, writes depth, keeps the leaf cut-out), then the colour pass at the ghost opacity,
  // which then draws only the front-most surface of each silhouette. Both stay in the sorted pass after the floor marks.
  // One depth / colour pair per stand material and model (geometry): the see-through outline follows each model's own width.
  const profiles = new Map(); // geometry -> radialProfileOf(geometry)
  function ghostMaterials(original, geometry) {
    let byGeometry = ghostPairs.get(original);
    if (!byGeometry) {
      byGeometry = new Map();
      ghostPairs.set(original, byGeometry);
    }
    let pair = byGeometry.get(geometry);
    if (!pair) {
      const label = original.name || original.type;
      const depth = track('material:ghost-depth:' + label, cloneOf(original));
      depth.name = 'inspection-ghost-depth:' + label;
      depth.colorWrite = false;
      depth.depthWrite = true;
      depth.transparent = true;
      depth.opacity = 1;
      const colour = track('material:ghost-colour:' + label, cloneOf(original));
      colour.name = 'inspection-ghost-colour:' + label;
      colour.transparent = true;
      colour.depthWrite = false;
      if (!profiles.has(geometry)) profiles.set(geometry, radialProfileOf(geometry));
      const edge = { start: { value: GHOST_EDGE.start }, end: { value: GHOST_EDGE.end }, opacity: { value: 1 }, lift: { value: 0 } };
      addGhostEdge(colour, edge, profiles.get(geometry));
      pair = { depth, colour, edge, baseAlphaTest: original.alphaTest || 0 };
      byGeometry.set(geometry, pair);
    }
    return pair;
  }

  // ---- Real tree copies ----
  const counts = { solidTrees: 0, ghostTrees: 0, stumps: 0, solidBatches: 0, ghostBatches: 0, fadedBatches: 0, footprints: 0, dots: 0 };
  const solidMeshes = [];
  const ghostDepthMeshes = [];
  const ghostColourMeshes = [];
  const drawnTreeIds = new Set();

  // InstancedMesh.dispose() only drops the instance buffers; the shared geometry and the clone materials are released on
  // their own (geometry: never, it belongs to the stand; materials: by the tracker).
  function addBatch(geometry, material, matrices, colours, kind) {
    const mesh = track('mesh:' + kind, new InstancedMesh(geometry, material, matrices.length));
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    if (colours) colours.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {}; // never picked: the inspection only looks
    group.add(mesh);
    return mesh;
  }

  function addTreeBatches(geometry, original, matrices, colours, category, receiveShadow) {
    if (matrices.length === 0) return;
    if (category === 'ghost') {
      const pair = ghostMaterials(original, geometry);
      const depthMesh = addBatch(geometry, pair.depth, matrices, colours, 'ghost-depth');
      depthMesh.renderOrder = INSPECTION_ORDER.ghostDepth;
      depthMesh.castShadow = false;
      depthMesh.receiveShadow = false;
      // The colour pass reads the same instance data as the depth pass (one buffer, two draws).
      const colourMesh = new InstancedMesh(geometry, pair.colour, matrices.length);
      colourMesh.instanceMatrix = depthMesh.instanceMatrix;
      colourMesh.instanceColor = depthMesh.instanceColor;
      colourMesh.frustumCulled = false;
      colourMesh.raycast = () => {};
      colourMesh.renderOrder = INSPECTION_ORDER.ghostColour;
      colourMesh.castShadow = false;
      colourMesh.receiveShadow = receiveShadow;
      track('mesh:ghost-colour', colourMesh);
      group.add(colourMesh);
      ghostDepthMeshes.push(depthMesh);
      ghostColourMeshes.push(colourMesh);
      counts.ghostBatches += 1;
    } else {
      const mesh = addBatch(geometry, solidMaterial(original), matrices, colours, category);
      mesh.castShadow = true;
      mesh.receiveShadow = receiveShadow;
      solidMeshes.push(mesh);
      counts.solidBatches += 1;
    }
  }

  // Faded copies of the other stand trees: one ghost batch pair per source with room for every candidate, of which only the
  // trees currently in the way (setFaded) are written, packed at the front.
  const fadedEntries = [];
  const fadeableIds = new Set();
  let fadedIds = new Set();
  function addFadedBatches(geometry, original, matrices, colours, ids, receiveShadow) {
    if (matrices.length === 0) return;
    const pair = ghostMaterials(original, geometry);
    const depthMesh = addBatch(geometry, pair.depth, matrices, colours, 'faded-depth');
    depthMesh.renderOrder = INSPECTION_ORDER.ghostDepth;
    depthMesh.castShadow = false;
    depthMesh.receiveShadow = false;
    const colourMesh = new InstancedMesh(geometry, pair.colour, matrices.length);
    colourMesh.instanceMatrix = depthMesh.instanceMatrix;
    colourMesh.instanceColor = depthMesh.instanceColor;
    colourMesh.frustumCulled = false;
    colourMesh.raycast = () => {};
    colourMesh.renderOrder = INSPECTION_ORDER.ghostColour;
    colourMesh.castShadow = false;
    colourMesh.receiveShadow = receiveShadow;
    track('mesh:faded-colour', colourMesh);
    group.add(colourMesh);
    depthMesh.count = 0;
    colourMesh.count = 0;
    depthMesh.visible = false;
    colourMesh.visible = false;
    fadedEntries.push({ depthMesh, colourMesh, ids, matrices, colours });
    for (const id of ids) fadeableIds.add(id);
    counts.fadedBatches += 1;
  }

  const otherIds = new Set((model.others || []).map((t) => t.treeId));
  const categoryOf = (treeId) => (sets.solid.has(treeId) ? 'solid' : sets.ghost.has(treeId) ? 'ghost' : sets.stump.has(treeId) ? 'stump'
    : otherIds.has(treeId) ? 'faded' : null);

  // (a) Asset trees from the stand's records: solid trees at the most detailed LOD, ghosts and faded trees at the middle one.
  const assetGroups = new Map();
  for (const rec of options.assetRecords || []) {
    const category = rec && categoryOf(rec.treeId);
    if (category !== 'solid' && category !== 'ghost' && category !== 'faded') continue;
    const lod = category === 'solid' ? 0 : 1;
    const key = category + '|' + rec.speciesId + '|' + rec.variant + '|' + lod;
    let g = assetGroups.get(key);
    if (!g) {
      g = { category, speciesId: rec.speciesId, variant: rec.variant, lod, records: [] };
      assetGroups.set(key, g);
    }
    g.records.push(rec);
  }
  const tmpMatrix = new Matrix4();
  for (const g of assetGroups.values()) {
    const assetModel = modelFor(g.speciesId, g.variant, g.lod) || modelFor(g.speciesId, g.variant, 0);
    if (!assetModel || !Array.isArray(assetModel.primitives)) continue;
    for (const p of assetModel.primitives) {
      const matrices = g.records.map((r) => new Matrix4().fromArray(p.node === 'Trunk' ? r.trunkMatrix : r.crownMatrix));
      const colours = g.records.map((r) => {
        const c = p.role === 'foliage' ? r.foliageColor : r.barkColor;
        return new Color(c[0], c[1], c[2]);
      });
      if (g.category === 'faded') addFadedBatches(p.geometry, p.material, matrices, colours, g.records.map((r) => r.treeId), p.role !== 'foliage');
      else addTreeBatches(p.geometry, p.material, matrices, colours, g.category, p.role !== 'foliage');
    }
    if (g.category === 'faded') continue;
    for (const r of g.records) drawnTreeIds.add(r.treeId);
    if (g.category === 'solid') counts.solidTrees += g.records.length;
    else counts.ghostTrees += g.records.length;
  }

  // (b) Every other drawn tree batch of the stand (procedural trees, stumps): copy the instances of the kept trees.
  const batchTrees = { solid: new Set(), ghost: new Set(), stump: new Set() };
  for (const src of options.standBatches || []) {
    if (!src || !src.isInstancedMesh || !src.visible || !src.userData || !Array.isArray(src.userData.lookup)) continue;
    if (src.userData.lod !== undefined || src.userData.role === 'pick-proxy') continue;
    const buckets = { solid: { m: [], c: [] }, ghost: { m: [], c: [] }, stump: { m: [], c: [] }, faded: { m: [], c: [], ids: [] } };
    for (let i = 0; i < src.count; i += 1) {
      const pick = src.userData.lookup[i];
      const category = pick && categoryOf(pick.treeId);
      if (!category) continue;
      src.getMatrixAt(i, tmpMatrix);
      buckets[category].m.push(tmpMatrix.clone());
      if (src.instanceColor) {
        const c = new Color();
        src.getColorAt(i, c);
        buckets[category].c.push(c);
      }
      if (category === 'faded') buckets.faded.ids.push(pick.treeId);
      else batchTrees[category].add(pick.treeId);
    }
    for (const category of ['solid', 'ghost', 'stump']) {
      const b = buckets[category];
      addTreeBatches(src.geometry, src.material, b.m, src.instanceColor ? b.c : null, category === 'ghost' ? 'ghost' : 'solid', src.receiveShadow);
    }
    const f = buckets.faded;
    addFadedBatches(src.geometry, src.material, f.m, src.instanceColor ? f.c : null, f.ids, src.receiveShadow);
  }
  for (const id of batchTrees.solid) if (!drawnTreeIds.has(id)) { drawnTreeIds.add(id); counts.solidTrees += 1; }
  for (const id of batchTrees.ghost) if (!drawnTreeIds.has(id)) { drawnTreeIds.add(id); counts.ghostTrees += 1; }
  counts.stumps = batchTrees.stump.size;

  // ---- Floor footprints, rims and stem-contact dots ----
  const fadeIn = []; // [material, full opacity]: scaled by the flight progress
  function floorMaterial(label, colour, opacity) {
    // depthWrite off: overlapping footprints blend (overlap reads darker) instead of hiding one another; polygonOffset keeps
    // them from flickering against the ground they lie on.
    const m = track('material:' + label, new MeshBasicMaterial({ color: new Color(colour), transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'inspection-' + label;
    fadeIn.push([m, opacity]);
    return m;
  }
  function rimMaterial(label, colour) {
    const m = track('material:' + label, new LineBasicMaterial({ color: new Color(colour), transparent: true, opacity: 0, depthWrite: false }));
    m.name = 'inspection-' + label;
    fadeIn.push([m, 0.95]);
    return m;
  }
  const O = D.footprintOpacity;
  const fills = {
    crop: floorMaterial('footprint-crop', TURNTABLE_COLOURS.crop, O.crop),
    neighbour: floorMaterial('footprint-neighbour', TURNTABLE_COLOURS.neighbour, O.neighbour),
    competitor: TURNTABLE_COLOURS.competitors.map((c, i) => floorMaterial('footprint-rank-' + (i + 1), c, O.competitor)),
  };
  const rims = {
    crop: rimMaterial('rim-crop', TURNTABLE_COLOURS.crop),
    neighbour: rimMaterial('rim-neighbour', TURNTABLE_COLOURS.neighbour),
    competitor: TURNTABLE_COLOURS.competitors.map((c, i) => rimMaterial('rim-rank-' + (i + 1), c)),
  };
  // The dot is marked transparent (fully opaque at the end) so it can fade in and joins the sorted pass after the footprints.
  const barkMaterial = track('material:bark-dot', new MeshLambertMaterial({ color: new Color(TURNTABLE_COLOURS.bark), transparent: true, opacity: 0 }));
  barkMaterial.name = 'inspection-bark-dot';
  fadeIn.push([barkMaterial, 1]);
  const dotGeometry = track('geometry:dot', new CylinderGeometry(1, 1, 1, 20));
  dotGeometry.translate(0, 0.5, 0);

  function addFloorMarks(tree, fill, rim) {
    const x = tree.xM;
    const z = sceneZ(tree.zM);
    const disc = new Mesh(track('geometry:footprint', conformedDiscGeometry(x, z, tree.radiusM, groundAt, D.footprintLiftM, D.footprintSegments)), fill);
    disc.renderOrder = INSPECTION_ORDER.footprint;
    disc.raycast = () => {};
    const ring = new LineLoop(track('geometry:rim', conformedRimGeometry(x, z, tree.radiusM, groundAt, D.rimLiftM, D.footprintSegments * 2)), rim);
    ring.renderOrder = INSPECTION_ORDER.rim;
    ring.raycast = () => {};
    const r = Math.max(D.dotMinRadiusM, isNumber(tree.dbhCm) ? (tree.dbhCm / 200) * D.dotStemFactor : 0);
    const dot = new Mesh(dotGeometry, barkMaterial);
    dot.scale.set(r, D.dotHeightM, r);
    dot.position.set(x, groundAt(x, z) - 0.02, z);
    dot.renderOrder = INSPECTION_ORDER.dot;
    dot.raycast = () => {};
    group.add(disc, ring, dot);
    counts.footprints += 1;
    counts.dots += 1;
  }
  // Neighbours first, then competitors by rank, then the Crop Tree on top (later draws blend over earlier ones).
  for (const tree of model.neighbours) addFloorMarks(tree, fills.neighbour, rims.neighbour);
  for (const c of model.competitors) {
    const i = (c.rank - 1) % TURNTABLE_COLOURS.competitors.length;
    addFloorMarks(c.tree, fills.competitor[i], rims.competitor[i]);
  }
  addFloorMarks(model.crop, fills.crop, rims.crop);

  // The stand's own copies of every tree this layer draws are hidden while it is attached (adapter), so at progress 0 the
  // ghosts are fully opaque (the stand as it was) and fade to the ghost strength as the camera arrives.
  function applyGhostOpacity() {
    const opacity = GHOST_OPACITY[ghostStrength] * progress + (1 - progress); // exactly the ghost strength once arrived
    for (const pair of [...ghostPairs.values()].flatMap((m) => [...m.values()])) {
      pair.colour.opacity = opacity;
      // A leaf cut-out compares opacity x texture alpha with alphaTest, so the threshold scales with the opacity (as the stand's
      // own crown transparency aid does) and the leaf shapes stay the same.
      if (pair.baseAlphaTest > 0) pair.colour.alphaTest = Math.max(1e-4, pair.baseAlphaTest * opacity);
      // Outline solid in the tree's own colour; the middle a lighter shade, both coming in with the flight.
      pair.edge.opacity.value = GHOST_EDGE.edgeOpacity * progress + (1 - progress);
      pair.edge.lift.value = GHOST_EDGE.lift * progress;
    }
  }

  // Shows faded copies of exactly the given other trees (those in the way), packed at the front of each batch. Returns the
  // ids now drawn faded (trees this layer has no copy of are left out, so the stand keeps drawing them).
  const tmpColour = new Color();
  function setFaded(ids) {
    if (tracker.disposed) return new Set();
    const wanted = ids instanceof Set ? ids : new Set(ids || []);
    const shown = new Set();
    for (const e of fadedEntries) {
      let n = 0;
      for (let i = 0; i < e.ids.length; i += 1) {
        if (!wanted.has(e.ids[i])) continue;
        e.depthMesh.setMatrixAt(n, e.matrices[i]);
        if (e.colours) e.depthMesh.setColorAt(n, tmpColour.copy(e.colours[i]));
        shown.add(e.ids[i]);
        n += 1;
      }
      e.depthMesh.count = n;
      e.colourMesh.count = n;
      e.depthMesh.visible = n > 0;
      e.colourMesh.visible = n > 0;
      e.depthMesh.instanceMatrix.needsUpdate = true;
      if (e.depthMesh.instanceColor) e.depthMesh.instanceColor.needsUpdate = true;
    }
    fadedIds = shown;
    return new Set(shown);
  }

  // progress: 0 = the stand as it was (nothing of this layer shows except the solid trees, which match the stand), 1 = fully in.
  function setProgress(p) {
    if (tracker.disposed) return progress;
    const next = Math.min(1, Math.max(0, Number(p)));
    if (!Number.isFinite(next)) return progress;
    progress = next;
    for (const [m, full] of fadeIn) m.opacity = full * progress;
    applyGhostOpacity();
    return progress;
  }

  setProgress(0);

  return {
    group,
    setProgress,
    get progress() { return progress; },
    get ghostStrength() { return ghostStrength; },
    setGhostStrength(name) {
      if (tracker.disposed || !GHOST_OPACITY[name]) return false;
      ghostStrength = name;
      applyGhostOpacity();
      return true;
    },
    setFaded,
    // Every tree id this layer draws a copy of (solid, ghost, stump, and the other trees currently faded): the stand hides
    // its own copies of exactly these.
    coveredTreeIds() {
      return new Set([...drawnTreeIds, ...batchTrees.stump, ...fadedIds]);
    },
    get disposed() { return tracker.disposed; },
    stats() {
      return { ...counts, fadedTrees: fadedIds.size, fadeableTrees: fadeableIds.size, ghostStrength, progress, liveResources: tracker.size, disposed: tracker.disposed,
        released: tracker.releasedLabels().length, failedReleases: tracker.failedReleases };
    },
    dispose() {
      return tracker.disposeAll();
    },
  };
}
