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
import { BufferGeometry, Color, CylinderGeometry, DepthFormat, DepthTexture, DirectionalLight, Float32BufferAttribute, GLSL3, Group, HalfFloatType, HemisphereLight, InstancedMesh, LineBasicMaterial, LineLoop, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, NoBlending, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, WebGLRenderTarget } from './vendor/three.module.min.js';

// ---- Display constants ---------------------------------------------------------------------------------------------------

// Which surrounding trees count as "near": those whose engine xM / zM lie within this straight-line distance of the Crop Tree.
// This is presentation geometry (how much of the stand the inspection keeps), not a forestry rule.
export const NEIGHBOUR_RADIUS_M = 9.5;

// See-through strength: the opacity of the middle of the near-neighbour copies (and of trees in the way). Subtle is the
// default so the floor
// footprints stay the main cue. Each see-through tree keeps its own colour and a solid outline (GHOST_EDGE), so it
// reads against the dark forest floor and the trees behind it instead of vanishing into them.
// One strength only (owner decision): the 25 % look. The table shape is kept so a strength can be added back without a rewrite.
export const GHOST_OPACITY = Object.freeze({ subtle: 0.25 });
export const GHOST_STRENGTHS = Object.freeze(['subtle']);
export const DEFAULT_GHOST_STRENGTH = 'subtle';
export const GHOST_LABELS = Object.freeze({ subtle: 'See-through 25%' });
// Trees that are only in the way (beyond the near-neighbour ring) are a touch fainter than the near neighbours, so the
// neighbourhood reads as the subject: their middle and outline opacity are multiplied by these (a subtle difference).
export const FAR_GHOST_FACTOR = Object.freeze({ interior: 0.8, edge: 0.9 });
// Stem peek: inside a see-through tree's own crown, its trunk shows through as a faint bark-coloured line.
export const STEM_PEEK = Object.freeze({ colour: '#7a5b45', mix: 0.55, alpha: 0.42 });
// Longest pixel ratio the offscreen see-through pass renders at (4K / HiDPI screens): the outline stays crisp, the fragment
// cost drops 2-4x.
export const GHOST_MAX_PIXEL_RATIO = 1.5;

// Floor rings (trunk-base circles) in the inspection, coloured by the role the page already gave each tree. Resolve a role
// with baseRingRoleOf(tree, context) and a style with baseRingStyleOf(role); a later overlay (for example a light guide or
// another tree state) adds a role here and a rule in its resolver, without touching the ring drawing.
export const BASE_RING_STYLES = Object.freeze({
  crop: Object.freeze({ rim: '#f5d57a', fill: '#f5d57a', fillOpacity: 0.34 }), // the page's --crop gold
  habitat: Object.freeze({ rim: '#6fbf73', fill: '#3f9b54', fillOpacity: 0.3 }), // the simulator's habitat greens
  competitor: Object.freeze({ rims: Object.freeze(['#e07a5f', '#e9a03b', '#c9c25a', '#5fb3a1', '#86a6dc']), fillOpacity: 0.3 }),
  ordinary: Object.freeze({ rim: '#ffffff', fill: '#ffffff', fillOpacity: 0.12 }), // unselected trees: clean white
});
// context: { cropTreeId, competitorRanks: Map(treeId -> engine rank) }. Crop beats habitat beats competitor beats ordinary.
export function baseRingRoleOf(tree, context = {}) {
  if (!tree) return Object.freeze({ role: 'ordinary' });
  if (tree.treeId === context.cropTreeId || tree.isCrop === true) return Object.freeze({ role: 'crop' });
  if (tree.isHabitat === true) return Object.freeze({ role: 'habitat' });
  const rank = context.competitorRanks instanceof Map ? context.competitorRanks.get(tree.treeId) : undefined;
  if (Number.isInteger(rank) && rank > 0) return Object.freeze({ role: 'competitor', rank });
  return Object.freeze({ role: 'ordinary' });
}
// -> { key, rim, fill, fillOpacity } for a role from baseRingRoleOf.
export function baseRingStyleOf(roleInfo) {
  const role = roleInfo && BASE_RING_STYLES[roleInfo.role] ? roleInfo.role : 'ordinary';
  const s = BASE_RING_STYLES[role];
  if (role === 'competitor') {
    const i = (Math.max(1, roleInfo.rank) - 1) % s.rims.length;
    return Object.freeze({ key: 'competitor-' + (i + 1), rim: s.rims[i], fill: s.rims[i], fillOpacity: s.fillOpacity });
  }
  return Object.freeze({ key: role, rim: s.rim, fill: s.fill, fillOpacity: s.fillOpacity });
}
// The see-through silhouette look (per-tree offscreen ID + depth + lit-colour pass):
// - each tree's crown and trunk get their own unique per-instance ID, so overlapping see-through trees draw separate
//   individual contours (never a shared border round the group);
// - crown outlines use a neighborhood context filter (contextRadiusPx / outsideThreshold) so internal 1-2 px gaps between
//   needle cards never speckle while the outer crown contour (sides, top apex, skirt, and overlap boundaries) stays crisp;
// - trunks get a dedicated bark-coloured edge pass so thin stems remain legible at every zoom;
// - the interior keeps each tree's own hue (chroma-preserving brightness lift rather than linear white washout), and shadowed
//   outlines lift proportionally in the tree's own hue up to edgeMinLuma so dark conifers read over dark background forest.
export const GHOST_EDGE = Object.freeze({
  crownRadiusPx: 1.85,
  trunkRadiusPx: 1.5,
  contextRadiusPx: 4.5,
  outsideThreshold: 0.30,
  edgeOpacity: Object.freeze({ subtle: 0.88 }),
  interiorBrightness: 1.55,
  edgeMinLuma: 0.095,
  edgeMaxBoost: 4.5,
});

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
    // Roles the page already decided (frame flags), used only to colour the floor rings.
    isCrop: item.isCrop === true,
    isHabitat: item.isHabitat === true,
  });
}

// How far out the coloured floor rings reach: the see-through radius plus BASE_RING_EXTRA_TREES typical tree-to-tree gaps
// (the median distance from each tree near the Crop Tree to its nearest neighbour, clamped). Presentation geometry only.
export const BASE_RING_EXTRA_TREES = 3;
const RING_SPACING_LIMITS_M = Object.freeze({ min: 1.5, max: 6, fallback: 3 });
export function typicalSpacingOf(points, centre, withinM) {
  const near = points.filter((p) => Math.hypot(p.xM - centre.xM, p.zM - centre.zM) <= withinM);
  const gaps = [];
  for (const p of near) {
    let best = Infinity;
    for (const q of points) {
      if (q === p) continue;
      const d = Math.hypot(q.xM - p.xM, q.zM - p.zM);
      if (d > 1e-6 && d < best) best = d;
    }
    if (Number.isFinite(best)) gaps.push(best);
  }
  if (gaps.length === 0) return RING_SPACING_LIMITS_M.fallback;
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  return clamp(median, RING_SPACING_LIMITS_M.min, RING_SPACING_LIMITS_M.max);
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

  // Floor rings reach a few trees beyond the see-through ring, so every trunk base round the inspected trees shows its role.
  const living = [cropItem, ...competitors.map((c) => c.tree), ...neighbours, ...others];
  const ringSpacingM = typicalSpacingOf(living, cropItem, radiusM);
  const ringReachM = radiusM + BASE_RING_EXTRA_TREES * ringSpacingM;
  const ringTrees = others.filter((t) => Math.hypot(t.xM - cropItem.xM, t.zM - cropItem.zM) <= ringReachM);

  return Object.freeze({
    crop: treeRecord(cropItem),
    competitors: Object.freeze(competitors),
    competitorsNotDrawn: Object.freeze(competitorsNotDrawn),
    neighbours: Object.freeze(neighbours),
    stumps: Object.freeze(stumps),
    others: Object.freeze(others),
    ringTrees: Object.freeze(ringTrees),
    ringSpacingM,
    ringReachM,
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
// neighbours, plus any competitor the player has ticked for felling (proposedIds: drawn see-through, as it would be once
// felled); stump: cut stumps inside the radius. Built from the model only (pure).
export function inspectionTreeSets(model, proposedIds) {
  const proposed = proposedIds instanceof Set ? proposedIds : new Set(proposedIds || []);
  const ticked = model.competitors.map((c) => c.treeId).filter((id) => proposed.has(id));
  const solid = new Set([model.crop.treeId, ...model.competitors.map((c) => c.treeId).filter((id) => !proposed.has(id))]);
  const ghost = new Set([...model.neighbours.map((t) => t.treeId), ...ticked]);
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

// ---- Per-tree silhouette shaders for see-through trees (near neighbours and trees in the way) ----------------------------
// Every see-through tree is rendered into two offscreen targets matching the stand camera:
//   1. colorRT (+ depthTexture): lit own-colour RGB using the stand's exact materials (opaque, depth-buffered, so internal
//      leaf cards never pile up into double haze) plus exact clip-space depth;
//   2. idRT (NearestFilter): unique per-instance ID (R, G) and a trunk flag (B = 1 for trunk, 0 for crown) using
//      gl_InstanceID + uIdBase — zero mutation of the stand's shared BufferGeometry.
// One fullscreen composite quad in the main scene (renderOrder = ghostColour, depthTest = true, depthWrite = false) sets
// gl_FragDepth from colorRT's depthTexture so solid trees (Crop Tree, competitors, distant stand) occlude see-through trees
// and their outlines cleanly, while every individual see-through tree (and its trunk) gets a crisp own-colour contour that
// separates overlapping trees without merging them into a shared border and without needle-card pinhole speckle.
const GHOST_ID_VERTEX = [
  '#ifdef USE_ALPHA_MAP',
  '  out vec2 vMapUv;',
  '#endif',
  'flat out vec4 vGhostId;',
  'uniform float uIdBase;',
  'uniform float uIsTrunk;',
  'uniform float uIsFar;',
  'void main() {',
  '  #ifdef USE_ALPHA_MAP',
  '    vMapUv = uv;',
  '  #endif',
  '  int code = int( uIdBase + 0.5 ) + gl_InstanceID;',
  '  float lo = float( code & 255 ) / 255.0;',
  '  float hi = float( ( code >> 8 ) & 255 ) / 255.0;',
  '  // Alpha 1 = near neighbour, 0.75 = a tree that is only in the way (both > 0.5, so both count as a tree).',
  '  vGhostId = vec4( lo, hi, uIsTrunk, uIsFar > 0.5 ? 0.75 : 1.0 );',
  '  vec4 mvPosition = vec4( position, 1.0 );',
  '  #ifdef USE_INSTANCING',
  '    mvPosition = instanceMatrix * mvPosition;',
  '  #endif',
  '  gl_Position = projectionMatrix * modelViewMatrix * mvPosition;',
  '}',
].join('\n');

const GHOST_ID_FRAGMENT = [
  '#ifdef USE_ALPHA_MAP',
  '  in vec2 vMapUv;',
  '  uniform sampler2D uMap;',
  '  uniform float uAlphaTest;',
  '#endif',
  'flat in vec4 vGhostId;',
  'layout(location = 0) out vec4 fragColor;',
  'void main() {',
  '  #ifdef USE_ALPHA_MAP',
  '    if ( texture( uMap, vMapUv ).a < uAlphaTest ) discard;',
  '  #endif',
  '  fragColor = vGhostId;',
  '}',
].join('\n');

export function createGhostIdMaterial(original, idBase, isTrunk, isFar = false) {
  const hasAlphaMap = Boolean(original && original.map && original.alphaTest > 0);
  const defines = hasAlphaMap ? { USE_ALPHA_MAP: '' } : {};
  const m = new ShaderMaterial({
    glslVersion: GLSL3,
    defines,
    uniforms: {
      uIdBase: { value: idBase },
      uIsTrunk: { value: isTrunk ? 1.0 : 0.0 },
      uIsFar: { value: isFar ? 1.0 : 0.0 },
      uMap: { value: hasAlphaMap ? original.map : null },
      uAlphaTest: { value: hasAlphaMap ? original.alphaTest : 0.0 },
    },
    vertexShader: GHOST_ID_VERTEX,
    fragmentShader: GHOST_ID_FRAGMENT,
    side: original ? original.side : 0,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    blending: NoBlending,
  });
  m.name = 'inspection-ghost-id:' + (original && (original.name || original.type) ? (original.name || original.type) : 'mesh');
  return m;
}

const GHOST_COMPOSITE_VERTEX = [
  'out vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = vec4( position.xy, 0.0, 1.0 );',
  '}',
].join('\n');

const GHOST_COMPOSITE_FRAGMENT = [
  'in vec2 vUv;',
  'uniform sampler2D uColorTex;',
  'uniform sampler2D uIdTex;',
  'uniform sampler2D uDepthTex;',
  'uniform vec2 uTexelCss;',
  'uniform float uProgress;',
  'uniform float uGhostOpacity;',
  'uniform float uEdgeOpacity;',
  'uniform float uCrownRadiusPx;',
  'uniform float uTrunkRadiusPx;',
  'uniform float uContextRadiusPx;',
  'uniform float uOutsideThreshold;',
  'uniform float uInteriorBrightness;',
  'uniform float uEdgeMinLuma;',
  'uniform float uEdgeMaxBoost;',
  'uniform float uFarInterior;',
  'uniform float uFarEdge;',
  'uniform sampler2D uTrunkTex;',
  'uniform float uHasTrunkTex;',
  'uniform vec3 uStemColor;',
  'uniform float uStemMix;',
  'uniform float uStemAlpha;',
  'layout(location = 0) out vec4 fragColor;',
  '',
  '// A tree that is only in the way (ID alpha 0.75) is a touch fainter than a near neighbour (ID alpha 1).',
  'float farOf( vec4 id ) { return id.a > 0.5 && id.a < 0.9 ? 1.0 : 0.0; }',
  'float midAlphaOf( vec4 id ) { return mix( 1.0, uGhostOpacity * mix( 1.0, uFarInterior, farOf( id ) ), uProgress ); }',
  'float edgeAlphaOf( vec4 id ) { return mix( 1.0, uEdgeOpacity * mix( 1.0, uFarEdge, farOf( id ) ), uProgress ); }',
  '',
  'const vec2 DIRS8[8] = vec2[8](',
  '  vec2( 1.0, 0.0 ), vec2( 0.7071, 0.7071 ), vec2( 0.0, 1.0 ), vec2( -0.7071, 0.7071 ),',
  '  vec2( -1.0, 0.0 ), vec2( -0.7071, -0.7071 ), vec2( 0.0, -1.0 ), vec2( 0.7071, -0.7071 )',
  ');',
  '',
  'bool sameTree( vec4 a, vec4 b ) {',
  '  return a.a > 0.5 && b.a > 0.5 && abs( a.r - b.r ) < 0.002 && abs( a.g - b.g ) < 0.002;',
  '}',
  'bool samePart( vec4 a, vec4 b ) {',
  '  return sameTree( a, b ) && abs( a.b - b.b ) < 0.25;',
  '}',
  'float lumaOf( vec3 c ) {',
  '  return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );',
  '}',
  '// Keep every tree in its exact own hue while lifting dark shadowed pixels enough to read over dark background forest.',
  'vec3 ownOutlineColor( vec3 linCol, bool isTrunk ) {',
  '  float l = lumaOf( linCol );',
  '  float minL = isTrunk ? uEdgeMinLuma * 0.75 : uEdgeMinLuma;',
  '  float scale = l < minL ? min( uEdgeMaxBoost, minL / max( l, 0.003 ) ) : 1.15;',
  '  vec3 boosted = linCol * scale;',
  '  // Subtle chroma preservation so sunlit outlines stay rich rather than blowing out to white.',
  '  float bl = lumaOf( boosted );',
  '  vec3 rich = mix( vec3( bl ), boosted, 1.18 );',
  '  return clamp( rich, vec3( 0.0 ), vec3( 0.88 ) );',
  '}',
  '// Lighter shade of the tree own colour for the translucent middle (multiplies linear RGB so dark conifers stay green, not grey).',
  'vec3 ownInteriorColor( vec3 linCol ) {',
  '  vec3 lit = linCol * uInteriorBrightness;',
  '  return clamp( lit + linCol * 0.12, vec3( 0.0 ), vec3( 0.92 ) );',
  '}',
  '// Fraction of neighborhood pixels around uv that do NOT belong to tree `refId` (filters out 1-2 px internal needle gaps).',
  'float outsideFraction( vec2 uv, vec4 refId ) {',
  '  float outCount = 0.0;',
  '  vec2 r1 = uTexelCss * uContextRadiusPx;',
  '  vec2 r2 = uTexelCss * ( uContextRadiusPx * 1.65 );',
  '  for ( int i = 0; i < 8; i++ ) {',
  '    vec4 s1 = texture( uIdTex, uv + DIRS8[i] * r1 );',
  '    if ( !sameTree( s1, refId ) ) outCount += 1.0;',
  '  }',
  '  for ( int i = 0; i < 4; i++ ) {',
  '    vec4 s2 = texture( uIdTex, uv + DIRS8[i * 2 + 1] * r2 );',
  '    if ( !sameTree( s2, refId ) ) outCount += 1.0;',
  '  }',
  '  return outCount / 12.0;',
  '}',
  '',
  'void main() {',
  '  vec4 idC = texture( uIdTex, vUv );',
  '  bool hasC = idC.a > 0.5;',
  '  float depC = hasC ? texture( uDepthTex, vUv ).r : 1.0;',
  '',
  '  // At progress 0, see-through copies match the stand trees pixel-for-pixel.',
  '  if ( uProgress <= 0.001 ) {',
  '    if ( !hasC ) discard;',
  '    gl_FragDepth = depC;',
  '    fragColor = linearToOutputTexel( vec4( texture( uColorTex, vUv ).rgb, 1.0 ) );',
  '    return;',
  '  }',
  '',
  '  // Fast inner ring scan: detects immediate tree / trunk boundaries and early-outs on empty background.',
  '  vec2 stepCrown = uTexelCss * uCrownRadiusPx;',
  '  vec2 stepTrunk = uTexelCss * uTrunkRadiusPx;',
  '  bool anyNear = hasC;',
  '  bool centerTrunk = hasC && idC.b > 0.5;',
  '  bool centerNearDiffTree = false;',
  '  bool centerNearDiffPart = false;',
  '',
  '  bool foundOuterTrunk = false;',
  '  float bestOuterTrunkDep = 1.0;',
  '  vec3 bestOuterTrunkCol = vec3( 0.0 );',
  '  vec4 bestOuterTrunkId = vec4( 0.0 );',
  '',
  '  bool foundOuterCrown = false;',
  '  float bestOuterCrownDep = 1.0;',
  '  vec4 bestOuterCrownId = vec4( 0.0 );',
  '  vec3 bestOuterCrownCol = vec3( 0.0 );',
  '',
  '  for ( int i = 0; i < 8; i++ ) {',
  '    vec2 uvC = vUv + DIRS8[i] * stepCrown;',
  '    vec4 idN = texture( uIdTex, uvC );',
  '    if ( idN.a > 0.5 ) {',
  '      anyNear = true;',
  '      float depN = texture( uDepthTex, uvC ).r;',
  '      if ( !sameTree( idN, idC ) ) {',
  '        centerNearDiffTree = true;',
  '        if ( idN.b < 0.5 && ( !hasC || depN < depC - 0.00002 ) && depN < bestOuterCrownDep ) {',
  '          foundOuterCrown = true;',
  '          bestOuterCrownDep = depN;',
  '          bestOuterCrownId = idN;',
  '          bestOuterCrownCol = texture( uColorTex, uvC ).rgb;',
  '        }',
  '      }',
  '    } else if ( hasC ) {',
  '      centerNearDiffTree = true;',
  '    }',
  '',
  '    vec2 uvT = vUv + DIRS8[i] * stepTrunk;',
  '    vec4 idT = texture( uIdTex, uvT );',
  '    if ( idT.a > 0.5 ) {',
  '      anyNear = true;',
  '      if ( !samePart( idT, idC ) ) centerNearDiffPart = true;',
  '      if ( !centerTrunk && idT.b > 0.5 ) {',
  '        float depT = texture( uDepthTex, uvT ).r;',
  '        if ( ( !hasC || depT < depC + 0.0004 ) && depT < bestOuterTrunkDep ) {',
  '          foundOuterTrunk = true;',
  '          bestOuterTrunkDep = depT;',
  '          bestOuterTrunkCol = texture( uColorTex, uvT ).rgb;',
  '          bestOuterTrunkId = idT;',
  '        }',
  '      }',
  '    } else if ( hasC ) {',
  '      centerNearDiffPart = true;',
  '    }',
  '  }',
  '',
  '  if ( !anyNear ) discard;',
  '',
  '  // Pick the brightest colour sample of the winning outer crown among immediate neighbors so shadowed creases stay legible.',
  '  if ( foundOuterCrown ) {',
  '    float bestL = lumaOf( bestOuterCrownCol );',
  '    for ( int i = 0; i < 8; i++ ) {',
  '      vec2 uvC = vUv + DIRS8[i] * stepCrown;',
  '      vec4 idN = texture( uIdTex, uvC );',
  '      if ( sameTree( idN, bestOuterCrownId ) && idN.b < 0.5 ) {',
  '        vec3 cN = texture( uColorTex, uvC ).rgb;',
  '        float lN = lumaOf( cN );',
  '        if ( lN > bestL ) { bestL = lN; bestOuterCrownCol = cN; }',
  '      }',
  '    }',
  '  }',
  '',
  '  float midAlpha = midAlphaOf( idC );',
  '  float edgeAlpha = edgeAlphaOf( idC );',
  '',
  '  // 1. Trunk outer contour (closest visible trunk edge wins so thin stems stay crisp and never wash out).',
  '  if ( foundOuterTrunk && ( !foundOuterCrown || bestOuterTrunkDep <= bestOuterCrownDep + 0.0004 ) ) {',
  '    vec3 eCol = ownOutlineColor( bestOuterTrunkCol, true );',
  '    float trunkEdgeAlpha = edgeAlphaOf( bestOuterTrunkId );',
  '    gl_FragDepth = max( 0.0, bestOuterTrunkDep - 0.00001 );',
  '    if ( hasC ) {',
  '      vec3 cCol = texture( uColorTex, vUv ).rgb;',
  '      vec3 midCol = mix( cCol, ownInteriorColor( cCol ), uProgress );',
  '      vec3 col = mix( midCol, eCol, uProgress );',
  '      fragColor = linearToOutputTexel( vec4( col, mix( midAlpha, trunkEdgeAlpha, uProgress ) ) );',
  '    } else {',
  '      fragColor = linearToOutputTexel( vec4( eCol, trunkEdgeAlpha * uProgress ) );',
  '    }',
  '    return;',
  '  }',
  '',
  '  // 2. Crown outer contour (filtered by context ring so 1-2 px internal needle pinholes never get outlined).',
  '  float outerCrownMask = 0.0;',
  '  if ( foundOuterCrown ) {',
  '    float outFrac = outsideFraction( vUv, bestOuterCrownId );',
  '    outerCrownMask = smoothstep( uOutsideThreshold, uOutsideThreshold + 0.22, outFrac );',
  '  }',
  '',
  '  if ( outerCrownMask > 0.01 ) {',
  '    vec3 eCol = ownOutlineColor( bestOuterCrownCol, false );',
  '    float crownEdgeAlpha = edgeAlphaOf( bestOuterCrownId );',
  '    gl_FragDepth = max( 0.0, bestOuterCrownDep - 0.00001 );',
  '    if ( hasC ) {',
  '      vec3 cCol = texture( uColorTex, vUv ).rgb;',
  '      vec3 midCol = mix( cCol, ownInteriorColor( cCol ), uProgress );',
  '      float k = outerCrownMask * uProgress;',
  '      fragColor = linearToOutputTexel( vec4( mix( midCol, eCol, k ), mix( midAlpha, crownEdgeAlpha, k ) ) );',
  '    } else {',
  '      float a = crownEdgeAlpha * outerCrownMask * uProgress;',
  '      if ( a <= 0.004 ) discard;',
  '      fragColor = linearToOutputTexel( vec4( eCol, a ) );',
  '    }',
  '    return;',
  '  }',
  '',
  '  // 3. Center ghost pixel (interior or inner edge of trunk / crown).',
  '  if ( !hasC ) discard;',
  '  vec3 colC = texture( uColorTex, vUv ).rgb;',
  '  vec3 midCol = mix( colC, ownInteriorColor( colC ), uProgress );',
  '  float innerMask = 0.0;',
  '  if ( centerTrunk ) {',
  '    innerMask = centerNearDiffPart ? 1.0 : 0.0;',
  '  } else if ( centerNearDiffTree ) {',
  '    float outFrac = outsideFraction( vUv, idC );',
  '    innerMask = smoothstep( uOutsideThreshold, uOutsideThreshold + 0.22, outFrac );',
  '  }',
  '  vec3 edgeCol = ownOutlineColor( colC, centerTrunk );',
  '  float k = innerMask * uProgress;',
  '  vec3 outCol = mix( midCol, edgeCol, k );',
  '  float outAlpha = mix( midAlpha, edgeAlpha, k );',
  '  // Stem peek: inside its own crown, the trunk of a see-through tree shows through as a faint bark line.',
  '  if ( !centerTrunk && uHasTrunkTex > 0.5 ) {',
  '    vec4 tId = texture( uTrunkTex, vUv );',
  '    if ( tId.b > 0.5 && sameTree( tId, idC ) ) {',
  '      float s = uProgress * ( 1.0 - k );',
  '      outCol = mix( outCol, uStemColor, uStemMix * s );',
  '      outAlpha = mix( outAlpha, max( outAlpha, uStemAlpha * mix( 1.0, uFarInterior, farOf( idC ) ) ), s );',
  '    }',
  '  }',
  '  gl_FragDepth = depC;',
  '  fragColor = linearToOutputTexel( vec4( outCol, outAlpha ) );',
  '}',
].join('\n');

export function createGhostCompositeMaterial() {
  const m = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: {
      uColorTex: { value: null },
      uIdTex: { value: null },
      uDepthTex: { value: null },
      uTexelCss: { value: new Vector2(1 / 1600, 1 / 900) },
      uProgress: { value: 0 },
      uGhostOpacity: { value: GHOST_OPACITY[DEFAULT_GHOST_STRENGTH] },
      uEdgeOpacity: { value: GHOST_EDGE.edgeOpacity[DEFAULT_GHOST_STRENGTH] },
      uCrownRadiusPx: { value: GHOST_EDGE.crownRadiusPx },
      uTrunkRadiusPx: { value: GHOST_EDGE.trunkRadiusPx },
      uContextRadiusPx: { value: GHOST_EDGE.contextRadiusPx },
      uOutsideThreshold: { value: GHOST_EDGE.outsideThreshold },
      uInteriorBrightness: { value: GHOST_EDGE.interiorBrightness },
      uEdgeMinLuma: { value: GHOST_EDGE.edgeMinLuma },
      uEdgeMaxBoost: { value: GHOST_EDGE.edgeMaxBoost },
      uFarInterior: { value: FAR_GHOST_FACTOR.interior },
      uFarEdge: { value: FAR_GHOST_FACTOR.edge },
      uTrunkTex: { value: null },
      uHasTrunkTex: { value: 0 },
      uStemColor: { value: new Color(STEM_PEEK.colour) },
      uStemMix: { value: STEM_PEEK.mix },
      uStemAlpha: { value: STEM_PEEK.alpha },
    },
    vertexShader: GHOST_COMPOSITE_VERTEX,
    fragmentShader: GHOST_COMPOSITE_FRAGMENT,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  m.name = 'inspection-ghost-composite';
  return m;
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
// textures), so the stand's own materials stay untouched. Returns { group, ghostScene, ghostIdScene, renderOffscreen,
// warmShaders, setProgress, setGhostStrength, setFaded, coveredTreeIds, stats, dispose }.
export function createInspectionLayer(options) {
  const { model } = options || {};
  if (!model || !model.crop) throw new Error('Inspection model missing');
  const groundAt = typeof options.groundAt === 'function' ? options.groundAt : () => 0;
  const sceneZ = typeof options.sceneZ === 'function' ? options.sceneZ : (zM) => -zM;
  const modelFor = typeof options.modelFor === 'function' ? options.modelFor : () => null;
  const tracker = options.tracker || createResourceTracker();
  const track = (label, resource) => tracker.add(label, resource);
  const D = INSPECTION_DISPLAY;
  const proposedIds = options.proposedIds instanceof Set ? options.proposedIds : new Set(options.proposedIds || []);
  const sets = inspectionTreeSets(model, proposedIds);
  let ghostStrength = GHOST_OPACITY[options.ghostStrength] ? options.ghostStrength : DEFAULT_GHOST_STRENGTH;
  let progress = 0;

  const group = new Group();
  group.name = 'crop-inspection';
  // Offscreen scenes for the see-through trees (lit colour + depth, and per-tree ID + trunk flag).
  const ghostScene = new Scene();
  ghostScene.name = 'crop-inspection-ghost-color';
  const ghostIdScene = new Scene();
  ghostIdScene.name = 'crop-inspection-ghost-id';
  // Trunks of the see-through trees on their own (not hidden by their crowns), for the stem peek.
  const ghostTrunkScene = new Scene();
  ghostTrunkScene.name = 'crop-inspection-ghost-trunk';
  // Match the stand's late-morning sun / sky / cool-fill lighting so see-through trees keep their exact stand colours.
  const ghostHemi = track('light:ghost-hemi', new HemisphereLight(0xdfeaf2, 0x3b3424, 1.10));
  const ghostSun = track('light:ghost-sun', new DirectionalLight(0xfff0d6, 2.45));
  ghostSun.position.set(-0.62, 1.0, 0.38).normalize().multiplyScalar(200);
  const ghostFill = track('light:ghost-fill', new DirectionalLight(0x9db8d8, 0.22));
  ghostFill.position.set(55, 40, -45);
  ghostScene.add(ghostHemi, ghostSun, ghostFill);

  // Released last (registered first): detach whatever is still attached, so a disposed layer leaves empty groups behind.
  track('group', () => {
    group.removeFromParent();
    group.clear();
    ghostScene.clear();
    ghostIdScene.clear();
    ghostTrunkScene.clear();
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
  const ghostColorClones = new Map();
  function solidMaterial(original) {
    let m = solidClones.get(original);
    if (!m) {
      m = track('material:solid:' + (original.name || original.type), cloneOf(original));
      m.name = 'inspection-solid:' + (original.name || original.type);
      solidClones.set(original, m);
    }
    return m;
  }
  function ghostColorMaterial(original) {
    let m = ghostColorClones.get(original);
    if (!m) {
      m = track('material:ghost-colour:' + (original.name || original.type), cloneOf(original));
      m.name = 'inspection-ghost-colour:' + (original.name || original.type);
      m.transparent = false;
      m.opacity = 1;
      m.depthWrite = true;
      m.depthTest = true;
      ghostColorClones.set(original, m);
    }
    return m;
  }

  // ---- Real tree copies ----
  const counts = { solidTrees: 0, ghostTrees: 0, stumps: 0, solidBatches: 0, ghostBatches: 0, fadedBatches: 0, footprints: 0, outerRings: 0, dots: 0 };
  const solidMeshes = [];
  const ghostColorMeshes = [];
  const ghostIdMeshes = [];
  const drawnTreeIds = new Set();
  let nextGhostTreeId = 1;

  // InstancedMesh.dispose() only drops the instance buffers; the shared geometry and the clone materials are released on
  // their own (geometry: never, it belongs to the stand; materials: by the tracker).
  function addBatch(parent, geometry, material, matrices, colours, kind) {
    const mesh = track('mesh:' + kind, new InstancedMesh(geometry, material, matrices.length));
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    if (colours) colours.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {}; // never picked: the inspection only looks
    parent.add(mesh);
    return mesh;
  }

  // A trunk ID copy in the trunk-only scene, sharing the ID mesh's material and instance buffer (no extra data).
  const ghostTrunkMeshes = [];
  function addTrunkPeek(geometry, idMesh, isTrunk) {
    if (!isTrunk) return null;
    const m = new InstancedMesh(geometry, idMesh.material, idMesh.count);
    m.instanceMatrix = idMesh.instanceMatrix;
    m.frustumCulled = false;
    m.raycast = () => {};
    m.castShadow = false;
    m.receiveShadow = false;
    track('mesh:ghost-trunk', m);
    ghostTrunkScene.add(m);
    ghostTrunkMeshes.push(m);
    return m;
  }

  function addTreeBatches(geometry, original, matrices, colours, category, receiveShadow, idBase, isTrunk) {
    if (matrices.length === 0) return;
    if (category === 'ghost') {
      const colourMat = ghostColorMaterial(original);
      const colourMesh = addBatch(ghostScene, geometry, colourMat, matrices, colours, 'ghost-colour');
      colourMesh.castShadow = false;
      colourMesh.receiveShadow = false;
      // The ID pass reads the exact same geometry and instanceMatrix buffer (zero geometry mutation, one buffer).
      const idMat = track('material:ghost-id:' + (original.name || original.type), createGhostIdMaterial(original, idBase, isTrunk));
      const idMesh = new InstancedMesh(geometry, idMat, matrices.length);
      idMesh.instanceMatrix = colourMesh.instanceMatrix;
      idMesh.frustumCulled = false;
      idMesh.raycast = () => {};
      idMesh.castShadow = false;
      idMesh.receiveShadow = false;
      track('mesh:ghost-id', idMesh);
      ghostIdScene.add(idMesh);
      addTrunkPeek(geometry, idMesh, isTrunk);
      ghostColorMeshes.push(colourMesh);
      ghostIdMeshes.push(idMesh);
      counts.ghostBatches += 1;
    } else {
      const mesh = addBatch(group, geometry, solidMaterial(original), matrices, colours, category);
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
  function addFadedBatches(geometry, original, matrices, colours, ids, idBase, isTrunk) {
    if (matrices.length === 0) return;
    const colourMat = ghostColorMaterial(original);
    const colourMesh = addBatch(ghostScene, geometry, colourMat, matrices, colours, 'faded-colour');
    colourMesh.castShadow = false;
    colourMesh.receiveShadow = false;
    const idMat = track('material:faded-id:' + (original.name || original.type), createGhostIdMaterial(original, idBase, isTrunk, true));
    const idMesh = new InstancedMesh(geometry, idMat, matrices.length);
    idMesh.instanceMatrix = colourMesh.instanceMatrix;
    idMesh.frustumCulled = false;
    idMesh.raycast = () => {};
    idMesh.castShadow = false;
    idMesh.receiveShadow = false;
    track('mesh:faded-id', idMesh);
    ghostIdScene.add(idMesh);
    const trunkMesh = addTrunkPeek(geometry, idMesh, isTrunk);
    colourMesh.count = 0;
    idMesh.count = 0;
    colourMesh.visible = false;
    idMesh.visible = false;
    if (trunkMesh) { trunkMesh.count = 0; trunkMesh.visible = false; }
    fadedEntries.push({ colourMesh, idMesh, trunkMesh, ids, matrices, colours });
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
    // One base ID per group so all primitives (Trunk, Crown branches, Crown foliage) of the same tree share one tree ID.
    let idBase = 0;
    if (g.category === 'ghost' || g.category === 'faded') {
      idBase = nextGhostTreeId;
      nextGhostTreeId += g.records.length;
    }
    for (const p of assetModel.primitives) {
      const matrices = g.records.map((r) => new Matrix4().fromArray(p.node === 'Trunk' ? r.trunkMatrix : r.crownMatrix));
      const colours = g.records.map((r) => {
        const c = p.role === 'foliage' ? r.foliageColor : r.barkColor;
        return new Color(c[0], c[1], c[2]);
      });
      const isTrunk = p.node === 'Trunk';
      if (g.category === 'faded') addFadedBatches(p.geometry, p.material, matrices, colours, g.records.map((r) => r.treeId), idBase, isTrunk);
      else addTreeBatches(p.geometry, p.material, matrices, colours, g.category, p.role !== 'foliage', idBase, isTrunk);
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
    const isTrunk = typeof src.name === 'string' && /^trunk[:\-]/i.test(src.name);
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
      let idBase = 0;
      if (category === 'ghost' && b.m.length > 0) {
        idBase = nextGhostTreeId;
        nextGhostTreeId += b.m.length;
      }
      addTreeBatches(src.geometry, src.material, b.m, src.instanceColor ? b.c : null, category === 'ghost' ? 'ghost' : 'solid', src.receiveShadow, idBase, isTrunk);
    }
    const f = buckets.faded;
    if (f.m.length > 0) {
      const idBase = nextGhostTreeId;
      nextGhostTreeId += f.m.length;
      addFadedBatches(src.geometry, src.material, f.m, src.instanceColor ? f.c : null, f.ids, idBase, isTrunk);
    }
  }
  for (const id of batchTrees.solid) if (!drawnTreeIds.has(id)) { drawnTreeIds.add(id); counts.solidTrees += 1; }
  for (const id of batchTrees.ghost) if (!drawnTreeIds.has(id)) { drawnTreeIds.add(id); counts.ghostTrees += 1; }
  counts.stumps = batchTrees.stump.size;

  // ---- Fullscreen composite quad for the offscreen per-tree silhouette pass ----
  const compositeGeometry = track('geometry:ghost-composite', new PlaneGeometry(2, 2));
  const compositeMaterial = track('material:ghost-composite', createGhostCompositeMaterial());
  const compositeMesh = new Mesh(compositeGeometry, compositeMaterial);
  compositeMesh.name = 'inspection-ghost-composite';
  compositeMesh.renderOrder = INSPECTION_ORDER.ghostColour;
  compositeMesh.frustumCulled = false;
  compositeMesh.raycast = () => {};
  compositeMesh.castShadow = false;
  compositeMesh.receiveShadow = false;
  group.add(compositeMesh);

  let colorRT = null;
  let idRT = null;
  let trunkRT = null;
  const rtSize = new Vector2();
  let lastRtScale = 1;
  const savedClearColor = new Color();

  function hasVisibleGhosts() {
    for (const m of ghostColorMeshes) if (m.visible && m.count > 0) return true;
    for (const e of fadedEntries) if (e.colourMesh.visible && e.colourMesh.count > 0) return true;
    return false;
  }

  function ensureRenderTargets(renderer, width, height) {
    if (colorRT && idRT && trunkRT) {
      if (colorRT.width !== width || colorRT.height !== height) {
        colorRT.setSize(width, height);
        idRT.setSize(width, height);
        trunkRT.setSize(width, height);
      }
      return;
    }
    const supportsHalfFloat = Boolean(renderer && renderer.extensions
      && (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float')));
    const depthTex = track('texture:ghost-depth', new DepthTexture(width, height, UnsignedIntType));
    depthTex.format = DepthFormat;
    depthTex.minFilter = NearestFilter;
    depthTex.magFilter = NearestFilter;
    colorRT = track('rt:ghost-color', new WebGLRenderTarget(width, height, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      type: supportsHalfFloat ? HalfFloatType : UnsignedByteType,
      depthBuffer: true,
      depthTexture: depthTex,
    }));
    idRT = track('rt:ghost-id', new WebGLRenderTarget(width, height, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      type: UnsignedByteType,
      depthBuffer: true,
    }));
    compositeMaterial.uniforms.uColorTex.value = colorRT.texture;
    trunkRT = track('rt:ghost-trunk', new WebGLRenderTarget(width, height, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      type: UnsignedByteType,
      depthBuffer: true,
    }));
    compositeMaterial.uniforms.uIdTex.value = idRT.texture;
    compositeMaterial.uniforms.uTrunkTex.value = trunkRT.texture;
    compositeMaterial.uniforms.uHasTrunkTex.value = 1;
    compositeMaterial.uniforms.uDepthTex.value = depthTex;
  }

  function syncCompositeVisibility() {
    compositeMesh.visible = hasVisibleGhosts();
  }

  // Renders the see-through trees into colorRT (+ depthTexture) and idRT before the main scene pass. Safe no-op in Node
  // tests whose stub renderer has no setRenderTarget.
  function renderOffscreen(renderer, camera) {
    if (tracker.disposed) return false;
    const any = hasVisibleGhosts();
    compositeMesh.visible = any;
    if (!any || !renderer || !camera || typeof renderer.setRenderTarget !== 'function' || typeof renderer.getDrawingBufferSize !== 'function') return false;
    renderer.getDrawingBufferSize(rtSize);
    const w = Math.max(1, Math.floor(rtSize.x));
    const h = Math.max(1, Math.floor(rtSize.y));
    const dpr = typeof renderer.getPixelRatio === 'function' ? Math.max(1, renderer.getPixelRatio()) : 1;
    // The offscreen pass renders at no more than GHOST_MAX_PIXEL_RATIO (4K / HiDPI: 2-4x fewer fragments); the composite
    // samples it by screen position, so only its resolution changes. uTexelCss stays one CSS pixel.
    const rtScale = Math.min(1, GHOST_MAX_PIXEL_RATIO / dpr);
    ensureRenderTargets(renderer, Math.max(1, Math.round(w * rtScale)), Math.max(1, Math.round(h * rtScale)));
    lastRtScale = rtScale;
    compositeMaterial.uniforms.uTexelCss.value.set(dpr / w, dpr / h);

    const prevTarget = typeof renderer.getRenderTarget === 'function' ? renderer.getRenderTarget() : null;
    const prevAutoClear = renderer.autoClear;
    const prevShadow = renderer.shadowMap ? renderer.shadowMap.enabled : false;
    if (typeof renderer.getClearColor === 'function') renderer.getClearColor(savedClearColor);
    const prevClearAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 1;
    try {
      renderer.autoClear = true;
      if (renderer.shadowMap) renderer.shadowMap.enabled = false;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(colorRT);
      renderer.clear(true, true, false);
      renderer.render(ghostScene, camera);
      renderer.setRenderTarget(idRT);
      renderer.clear(true, true, false);
      renderer.render(ghostIdScene, camera);
      renderer.setRenderTarget(trunkRT);
      renderer.clear(true, true, false);
      renderer.render(ghostTrunkScene, camera);
    } finally {
      renderer.setRenderTarget(prevTarget);
      if (typeof renderer.setClearColor === 'function') renderer.setClearColor(savedClearColor, prevClearAlpha);
      renderer.autoClear = prevAutoClear;
      if (renderer.shadowMap) renderer.shadowMap.enabled = prevShadow;
    }
    return true;
  }

  function warmShaders(renderer, camera) {
    if (tracker.disposed || !renderer || !camera || typeof renderer.compile !== 'function') return;
    try {
      renderer.compile(ghostScene, camera);
      renderer.compile(ghostIdScene, camera);
      renderer.compile(ghostTrunkScene, camera);
    } catch {
      // a failed warm-up only means the first frame compiles normally
    }
  }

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
  // Floor rings coloured by role (baseRingRoleOf / baseRingStyleOf): one fill + rim material pair per style, shared by every
  // ring of that style. options.ringRoleOf(tree, context) may replace the role rule (a later overlay plugs in here).
  const ringRoleOf = typeof options.ringRoleOf === 'function' ? options.ringRoleOf : baseRingRoleOf;
  const ringContext = Object.freeze({
    cropTreeId: model.crop.treeId,
    competitorRanks: new Map(model.competitors.map((c) => [c.treeId, c.rank])),
  });
  const ringMaterials = new Map(); // style key -> { fill, rim }
  function ringMaterialsFor(tree) {
    const style = baseRingStyleOf(ringRoleOf(tree, ringContext));
    let pair = ringMaterials.get(style.key);
    if (!pair) {
      pair = {
        fill: floorMaterial('footprint-' + style.key, style.fill, style.fillOpacity),
        rim: rimMaterial('rim-' + style.key, style.rim),
      };
      ringMaterials.set(style.key, pair);
    }
    return pair;
  }
  // The dot is marked transparent (fully opaque at the end) so it can fade in and joins the sorted pass after the footprints.
  const barkMaterial = track('material:bark-dot', new MeshLambertMaterial({ color: new Color(TURNTABLE_COLOURS.bark), transparent: true, opacity: 0 }));
  barkMaterial.name = 'inspection-bark-dot';
  fadeIn.push([barkMaterial, 1]);
  const dotGeometry = track('geometry:dot', new CylinderGeometry(1, 1, 1, 20));
  dotGeometry.translate(0, 0.5, 0);

  // outer: a ring beyond the see-through ring (counted separately; the tree itself is drawn by the stand as usual).
  function addFloorMarks(tree, outer = false) {
    const { fill, rim } = ringMaterialsFor(tree);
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
    if (outer) counts.outerRings += 1;
    else counts.footprints += 1;
    counts.dots += 1;
  }
  // Drawn in role order so the important rings blend on top: ordinary, habitat, competitors by rank, crop trees last.
  const ROLE_ORDER = { ordinary: 0, habitat: 1, competitor: 2, crop: 3 };
  const ringEntries = [
    ...(model.ringTrees || []).map((tree) => ({ tree, outer: true })),
    ...model.neighbours.map((tree) => ({ tree, outer: false })),
    ...model.competitors.map((c) => ({ tree: c.tree, outer: false })),
    { tree: model.crop, outer: false },
  ].map((e, i) => {
    const role = ringRoleOf(e.tree, ringContext);
    return { ...e, i, order: ROLE_ORDER[role.role] ?? 0, rank: role.rank || 0 };
  });
  ringEntries.sort((a, b) => (a.order - b.order) || (b.rank - a.rank) || (a.i - b.i));
  for (const e of ringEntries) addFloorMarks(e.tree, e.outer);

  // The stand's own copies of every tree this layer draws are hidden while it is attached (adapter), so at progress 0 the
  // see-through copies are fully opaque (the stand as it was) and fade to the chosen strength with the inspection.
  function applyGhostOpacity() {
    const target = GHOST_OPACITY[ghostStrength];
    const opacity = target * progress + (1 - progress); // exactly the ghost strength once arrived
    compositeMaterial.opacity = opacity;
    compositeMaterial.uniforms.uProgress.value = progress;
    compositeMaterial.uniforms.uGhostOpacity.value = target;
    compositeMaterial.uniforms.uEdgeOpacity.value = GHOST_EDGE.edgeOpacity[ghostStrength];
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
        e.colourMesh.setMatrixAt(n, e.matrices[i]);
        if (e.colours) e.colourMesh.setColorAt(n, tmpColour.copy(e.colours[i]));
        shown.add(e.ids[i]);
        n += 1;
      }
      e.colourMesh.count = n;
      e.idMesh.count = n;
      e.colourMesh.visible = n > 0;
      e.idMesh.visible = n > 0;
      if (e.trunkMesh) { e.trunkMesh.count = n; e.trunkMesh.visible = n > 0; }
      e.colourMesh.instanceMatrix.needsUpdate = true;
      if (e.colourMesh.instanceColor) e.colourMesh.instanceColor.needsUpdate = true;
    }
    fadedIds = shown;
    syncCompositeVisibility();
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

  syncCompositeVisibility();
  setProgress(0);

  return {
    group,
    ghostScene,
    ghostIdScene,
    ghostTrunkScene,
    renderOffscreen,
    get offscreenScale() { return lastRtScale; },
    warmShaders,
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
      colorRT = null;
      idRT = null;
      trunkRT = null;
      return tracker.disposeAll();
    },
  };
}
