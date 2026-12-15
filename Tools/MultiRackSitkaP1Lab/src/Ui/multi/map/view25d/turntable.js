// Crop Tree inspection inside the live 2.5D stand view (task instand-crop-flyin-v1, 2026-12-08).
//
// This replaces the separate turntable pop-up (its own WebGL canvas and placeholder cone trees). The stand's own camera
// flies onto the selected living tree and the real 3D trees already in the stand are the ones the player inspects:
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
import { gapMarkers, previewMarks } from './inspection-preview.js';
import { AdditiveBlending, BufferGeometry, Color, CylinderGeometry, DepthFormat, DepthTexture, DirectionalLight, DoubleSide, Float32BufferAttribute, GLSL3, Group, HalfFloatType, HemisphereLight, InstancedMesh, Line, LineBasicMaterial, LineDashedMaterial, LineLoop, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, NoBlending, PlaneGeometry, Quaternion, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget } from './vendor/three.module.min.js';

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
// Settings: Stand Inspection contrast (0-100 %, saved by the page; store.js INSPECT_CONTRAST). Owner decision (2026-12-13):
// the slider moves the see-through background trees' opacity by whole points, the same for the middle and the outline:
//   offset = (contrast - 50) / 100;  middle = 0.25 - offset;  outline = 0.88 - offset;  each kept within 0..1.
// 50 % is exactly the GHOST_OPACITY / GHOST_EDGE look before the setting existed (middle 0.25, outline 0.88). The default,
// 60 %, is 10 points lower: middle 0.15, outline 0.78. 0 % is the least fade (middle 0.75, outline 1); 100 % the most
// (middle 0, outline 0.38: only the outlines and floor footprints remain beside the solid Crop Tree and competitors).
export function ghostOpacityOffsetOf(contrastPercent) {
  const c = Number(contrastPercent);
  if (!Number.isFinite(c)) return 0.1;
  return Number(((Math.min(100, Math.max(0, c)) - 50) / 100).toFixed(4));
}
// Trees that are only in the way (beyond the near-neighbour ring) are a touch fainter than the near neighbours, so the
// neighbourhood reads as the subject: their middle and outline opacity are multiplied by these (a subtle difference).
export const FAR_GHOST_FACTOR = Object.freeze({ interior: 0.8, edge: 0.9 });
// Preview Fell: a competitor ticked for felling fades much further (about 8 % middle, 30 % outline at the 25 % strength), so it
// reads as gone while its stump, freed crown ring and "felled · light opened" tag carry the preview.
export const FELLED_GHOST_FACTOR = Object.freeze({ interior: 0.32, edge: 0.34 });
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
  selected: Object.freeze({ rim: '#ffffff', fill: '#ffffff', fillOpacity: 0.12 }),
  ordinary: Object.freeze({ rim: '#ffffff', fill: '#ffffff', fillOpacity: 0.12 }),
});
// context: { cropTreeId, competitorRanks: Map(treeId -> engine rank) }. Crop beats habitat beats competitor beats ordinary.
export function baseRingRoleOf(tree, context = {}) {
  if (!tree) return Object.freeze({ role: 'ordinary' });
  if (tree.isCrop === true) return Object.freeze({ role: 'crop' });
  if (tree.isHabitat === true) return Object.freeze({ role: 'habitat' });
  if (tree.treeId === context.cropTreeId) return Object.freeze({ role: 'selected' });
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

// Scene statuses the engine uses for a standing living tree.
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
  // Fallback camera angles when the player opens inspection from overhead or no viewing angle is supplied.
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
// Inspect Stand clarity (2026-12-10) adds: the floor light map under everything (light), the subtle true-position marks
// (trueMark), the rival-to-Crop floor lines (link, with the rims), the preview-felled stumps (stump, with the stem dots), the
// strength-tinted lower trunks (sleeve, after the see-through trees) and the sun shafts (shaft, last of the inspection layer).
export const INSPECTION_ORDER = Object.freeze({ light: 28, trueMark: 29, footprint: 30, rim: 31, link: 31, dot: 32, stump: 32, ghostDepth: 33,
  ghostColour: 34, sleeve: 35, shaft: 39, background: 40 });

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
    speciesId: item.speciesId ?? null,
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
// engine report. The subject needs a living stem with a recorded size and position. Only a matching report supplies ranks.
export function buildTurntableModel(frameData, cropTreeId, options = {}) {
  if (!frameData || !cropTreeId || !(Array.isArray(frameData.racks) || Array.isArray(frameData.items))) return null;
  const context = rackContextOf(frameData);
  const items = context.items;
  const competition = frameData.competition;
  const topFive = competition?.targetTreeId === cropTreeId && Array.isArray(competition.topFive) ? competition.topFive : [];
  const radiusM = isNumber(options.neighbourRadiusM) ? options.neighbourRadiusM : NEIGHBOUR_RADIUS_M;

  // First occurrence wins (main.js lists the selected rack first).
  const itemsById = new Map();
  for (const item of items) if (item && item.treeId && !itemsById.has(item.treeId)) itemsById.set(item.treeId, item);
  const cropItem = itemsById.get(cropTreeId);
  if (!cropItem || !isLivingItem(cropItem) || !hasDrawableSize(cropItem)) return null;
  if (!isNumber(cropItem.xM) || !isNumber(cropItem.zM)) return null;

  // Competitors: exactly the engine's topFive order, numbered by index. An entry without a drawable tree is listed as not
  // drawn and the others keep their engine numbers (no renumbering, sorting or re-ranking).
  const engineIds = new Set();
  const competitors = [];
  const competitorsNotDrawn = [];
  topFive.forEach((entry, index) => {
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

// A planting inspection has a ground pivot. No tree is selected or assigned a competition rank.
export function buildGapModel(frame, centre, radiusM, stumps = false) {
  const areas = frame.visibleAreas?.length ? frame.visibleAreas : [frame.activeArea];
  const neighbours = [], others = [], seen = new Set();
  for (const area of areas) for (const item of area?.items || []) {
    if (!item.treeId || seen.has(item.treeId) || !isLivingItem(item) || !hasDrawableSize(item) ||
        !isNumber(item.xM) || !isNumber(item.zM)) continue;
    seen.add(item.treeId);
    const inside = Math.hypot(item.xM - centre.xM, item.zM - centre.zM) <= radiusM;
    (inside ? neighbours : others).push(treeRecord(item));
  }
  return { gap: centre, crop: null, competitors: [], neighbours, others, stumps: [], ringTrees: [],
    neighbourRadiusM: radiusM, cutNeighbours: stumps };
}

// The tree ids the inspection keeps, by how they are drawn. solid: the Crop Tree, the drawn competitors and any other
// already-selected Crop Tree nearby (so it stays unmistakable); ghost: the other near neighbours, plus any competitor the
// player has ticked for felling (proposedIds: Preview Fell, drawn as a very faint see-through copy over its stump, as it
// would be once felled); felled: just those ticked competitors; stump: cut stumps inside the radius. Built from the model
// only (pure).
export function inspectionTreeSets(model, proposedIds) {
  if (model.gap) return {
    solid: new Set(model.cutNeighbours ? [] : model.neighbours.map(t => t.treeId)),
    ghost: new Set(), felled: new Set(), stump: new Set(),
  };
  const proposed = proposedIds instanceof Set ? proposedIds : new Set(proposedIds || []);
  const ticked = model.competitors.map((c) => c.treeId).filter((id) => proposed.has(id));
  const otherCrops = model.neighbours.filter((t) => t.isCrop === true).map((t) => t.treeId);
  const solid = new Set([model.crop.treeId, ...model.competitors.map((c) => c.treeId).filter((id) => !proposed.has(id)), ...otherCrops]);
  const ghost = new Set([...model.neighbours.filter((t) => t.isCrop !== true).map((t) => t.treeId), ...ticked]);
  const felled = new Set(ticked);
  const stump = new Set(model.stumps.map((s) => s.treeId));
  return Object.freeze({ solid, ghost, felled, stump });
}

// ---- 1b. Inspect Stand clarity and floor light (pure; task inspect-stand-clarity-light, 2026-12-10) ----------------------
// PRESENTATION ONLY (D-020), like the rest of this module. Every number shown comes from the engine payload the page already
// hands over: tree positions, DBH, height, crown radius and crown base, the Crop / Habitat flags, the engine candidate lists,
// the ranked 1-5 competitors with their crowding shares, and the engine's 2.5 m forest-floor light cells. Nothing here
// computes light, shade, growth, competition or spacing. The few thresholds below only choose how something is drawn.

// Patch blow-up: inside the inspection the trees round the Crop Tree are drawn spread out, so dense spruce separates and stem
// thickness and crown height read by eye. Trees within the core are drawn exactly `open` times further from the Crop Tree
// (1.6x by default; the core ends where the drawn distance reaches coreShare of the 9.5 m inspection radius). From there the
// spread eases back along a straight line so the drawn distance meets the true distance exactly at the radius: one
// continuous, always-increasing mapping, so no inspected tree crosses, swaps with or lands on a tree just outside the
// inspection (those, the racks and the rest of the stand stay exactly where they are). Directions from the Crop Tree never
// change, and every moved tree keeps a faint mark and tether at its true position. `true` (1.0x) shows true positions.
// Since the inspection HUD cleanup (2026-12-11) the page has no spread control: every inspection opens at `open`.
export const PATCH_BLOW_UP = Object.freeze({ open: 1.6, true: 1, coreShare: 0.75 });
export const DEFAULT_BLOW_UP = PATCH_BLOW_UP.open;

// Rival strength bands for the display, read from the engine's crowding share (percent of the Crop Tree's crowding): Strong
// from 10 %, Moderate from 5 %, Low below. When the engine sent no share, the engine rank alone decides (1 Strong, 2-3
// Moderate, 4-5 Low). Strength is shown on the tinted bare lower trunk and the ring dial on the tag.
export const RIVAL_STRENGTH_BANDS = Object.freeze({ strongFromPercent: 10, moderateFromPercent: 5 });
export const RIVAL_STRENGTHS = Object.freeze(['Strong', 'Moderate', 'Low']);
export const RIVAL_CODING = Object.freeze({
  Strong: Object.freeze({ colour: '#e2603e', dialTurn: 1, linkOpacity: 0.72, linkDashed: false }),
  Moderate: Object.freeze({ colour: '#e9a83b', dialTurn: 0.5, linkOpacity: 0.5, linkDashed: true }),
  Low: Object.freeze({ colour: '#86c3cc', dialTurn: 0.25, linkOpacity: 0.32, linkDashed: false }),
});

// Colours of the clarity marks. Selected Crop Trees keep the page's gold. Potential (engine candidate) trees match the stand
// view's candidate rings: bright and solid on the floor (Wave 2, 2026-12-11), hollow, with quiet dashed chips; large trees
// stay muted and dashed so they never pull the eye from the Crop Tree and its rivals.
export const INSPECT_COLOURS = Object.freeze({
  crop: '#f5d57a',
  habitat: '#6fbf73',
  potentialCrop: '#ffc23d',
  potentialHabitat: '#7be89a',
  large: '#c5d6cc',
  barkDisc: '#6b5240',
  felled: '#e8742a',
  stumpTop: '#cbb48c',
  freed: '#ffe1b9',
  opened: '#fff1d6',
  trueMark: '#eef3e6',
  shaft: '#ffe4be',
});

// The key uses the same floor-ring styles as createInspectionLayer. Consumers can show every descriptor or filter by key.
export const STAND_INSPECTION_RING_LEGEND = Object.freeze([
  { key: 'selected', label: 'Selected tree', colour: BASE_RING_STYLES.selected.rim },
  { key: 'crop', label: 'Crop Tree', colour: BASE_RING_STYLES.crop.rim },
  { key: 'habitat', label: 'Habitat Tree', colour: BASE_RING_STYLES.habitat.rim },
  ...BASE_RING_STYLES.competitor.rims.map((colour, i) => ({ key: 'competitor-' + (i + 1), label: 'Rival ' + (i + 1), colour })),
  { key: 'potentialCrop', label: 'Crop candidate', colour: INSPECT_COLOURS.potentialCrop },
  { key: 'potentialHabitat', label: 'Habitat candidate', colour: INSPECT_COLOURS.potentialHabitat },
  { key: 'large', label: 'Large neighbour', colour: INSPECT_COLOURS.large, dashed: true },
  { key: 'freed', label: 'Fell preview', colour: INSPECT_COLOURS.freed, dashed: true },
].map(Object.freeze));

// Floor Light & Sun Shafts: Off / Light Map / Light + Sun Shafts. The light map drapes the engine's own light cells (their
// light index from the engine, colour and opacity from the page's light ramp) under the inspected patch; the sun shafts stand
// on the brightest of those cells and on the gap a preview-felled rival would open. The page puts the cells in every drawn
// rack (area.inspectLightCells) whatever overlay it shows; a frame without them draws no light. The choice itself lives in
// the page's Overlays menu (main.js, "Stand inspection: floor light"), not in a panel over the inspected trees.
export const LIGHT_MODES = Object.freeze(['off', 'map', 'shafts']);
export const LIGHT_MODE_LABELS = Object.freeze({ off: 'Off', map: 'Light Map', shafts: 'Light + Sun Shafts' });
export const DEFAULT_LIGHT_MODE = 'map';
export const SUN_SHAFTS = Object.freeze({ count: 6, lengthM: 18, cellRadiusShare: 0.45, opacity: 0.12, felledOpacity: 0.22, minRadiusM: 0.6 });
// Towards the sun, in scene axes: the stand's own late-morning sun (adapter.js SUN_DIRECTION and the see-through pass above).
export const SUN_TOWARDS = Object.freeze({ x: -0.62, y: 1.0, z: 0.38 });
export const LIGHT_DISPLAY = Object.freeze({ liftM: 0.05, openedLiftM: 0.075 });

// Tags: Hover (default; only the tree under the pointer, plus every preview-felled rival) or Ranked (T: the Crop Tree and its
// 1-5 ranked competitors, never every tree round it). In both modes any other tree shows its tag only while the pointer is
// on its floor disc / stump (see inspectOverlayMarkup), and the tag goes the moment the pointer leaves. Sizes are estimates
// in CSS pixels for an 11 px system font, so the layout is the same in Node tests and in the browser.
export const TAG_MODES = Object.freeze(['hover', 'ranked']);
// Roles whose tags Ranked mode shows without hovering: the inspected Crop Tree and its ranked competitors only.
export const RANKED_TAG_ROLES = Object.freeze(['focal', 'rival']);
export const DEFAULT_TAG_MODE = 'hover';
export const TAG_LAYOUT = Object.freeze({ pillHeightPx: 22, chipHeightPx: 18, charPx: 6.6, padPx: 14, dialPx: 20, gapPx: 4, edgePx: 10,
  belowStemPx: 8, bottomBarPx: 56, searchRings: 10 });
const CIRCLED_RANKS = Object.freeze(['①', '②', '③', '④', '⑤']);

// The role each tree plays in the Inspect Stand. context: { cropTreeId, competitorRanks: Map(treeId -> engine rank),
// cropCandidateIds: Set, habitatCandidateIds: Set (the engine candidate lists in the frame), focalDbhCm }.
// focal (the inspected Crop Tree) > rival (engine-ranked 1-5) > crop (another selected Crop Tree) > habitat > potentialCrop >
// potentialHabitat > large (a notably large neighbour: recorded DBH at least LARGE_NEIGHBOUR_DBH_FACTOR x the Crop Tree's) >
// ordinary. The factor only decides which neighbours get a quiet marker; it is not a forestry rule.
export const LARGE_NEIGHBOUR_DBH_FACTOR = 1.1;
export const INSPECT_ROLES = Object.freeze(['focal', 'rival', 'crop', 'habitat', 'potentialCrop', 'potentialHabitat', 'large', 'ordinary']);
export function inspectRoleOf(tree, context = {}) {
  if (!tree) return 'ordinary';
  if (tree.treeId === context.cropTreeId) return 'focal';
  if (context.competitorRanks instanceof Map && context.competitorRanks.has(tree.treeId)) return 'rival';
  if (tree.isCrop === true) return 'crop';
  if (tree.isHabitat === true) return 'habitat';
  if (context.cropCandidateIds instanceof Set && context.cropCandidateIds.has(tree.treeId)) return 'potentialCrop';
  if (context.habitatCandidateIds instanceof Set && context.habitatCandidateIds.has(tree.treeId)) return 'potentialHabitat';
  if (isNumber(tree.dbhCm) && isNumber(context.focalDbhCm) && tree.dbhCm >= context.focalDbhCm * LARGE_NEIGHBOUR_DBH_FACTOR) return 'large';
  return 'ordinary';
}

// 'Strong' | 'Moderate' | 'Low' for a competitor record ({ rank, sharePercent? }) - see RIVAL_STRENGTH_BANDS.
export function rivalStrengthOf(competitor) {
  if (!competitor) return 'Low';
  const B = RIVAL_STRENGTH_BANDS;
  if (isNumber(competitor.sharePercent)) {
    if (competitor.sharePercent >= B.strongFromPercent) return 'Strong';
    if (competitor.sharePercent >= B.moderateFromPercent) return 'Moderate';
    return 'Low';
  }
  const rank = Number(competitor.rank);
  if (rank <= 1) return 'Strong';
  if (rank <= 3) return 'Moderate';
  return 'Low';
}

// The candidate glyph for a tree on the engine candidate lists: hollow diamond (Crop candidate) or hollow hexagon (Habitat).
export function candidateGlyphOf(treeId, context = {}) {
  if (context.cropCandidateIds instanceof Set && context.cropCandidateIds.has(treeId)) return '◇';
  if (context.habitatCandidateIds instanceof Set && context.habitatCandidateIds.has(treeId)) return '⬡';
  return '';
}

// The radial blow-up for a model: { factor, innerM (end of the core, true metres), radiusM (the inspection radius, where the
// drawn distance meets the true distance again) }.
export function blowUpEdgesOf(model, factor) {
  const f = isNumber(factor) && factor >= 1 ? factor : 1;
  const radiusM = model && isNumber(model.neighbourRadiusM) ? model.neighbourRadiusM : NEIGHBOUR_RADIUS_M;
  const innerM = (PATCH_BLOW_UP.coreShare * radiusM) / f;
  return Object.freeze({ factor: f, innerM, radiusM });
}

// Drawn distance from the Crop Tree for a tree dM metres away: dM x factor in the core; from the end of the core to the
// radius a straight line from the core's drawn end back to the radius itself; at and beyond the radius (and at 1.0x) the
// true distance. Continuous and always increasing, so trees never swap places, inside or across the inspection edge.
export function blownUpDistanceM(dM, edges) {
  if (!edges || !(edges.factor > 1) || !(dM > 0) || dM >= edges.radiusM) return dM;
  if (dM <= edges.innerM) return dM * edges.factor;
  const coreEndM = edges.factor * edges.innerM;
  return coreEndM + ((dM - edges.innerM) * (edges.radiusM - coreEndM)) / (edges.radiusM - edges.innerM);
}

// Drawn place { xM, zM } of the point (xM, zM): same direction from the Crop Tree, blown-up distance.
export function blowUpPoint(xM, zM, crop, edges) {
  const dx = xM - crop.xM;
  const dz = zM - crop.zM;
  const d = Math.hypot(dx, dz);
  if (!(d > 1e-9)) return { xM, zM };
  const k = blownUpDistanceM(d, edges) / d;
  return { xM: crop.xM + dx * k, zM: crop.zM + dz * k };
}

// Drawn places of every tree the inspection draws itself (Crop Tree, competitors, near neighbours, stumps): Map treeId ->
// { xM, zM, trueXM, trueZM, movedM }. The other trees of the stand are never moved.
export function blowUpPlacements(model, factor) {
  const out = new Map();
  if (!model || !model.crop) return out;
  const edges = blowUpEdgesOf(model, factor);
  const add = (t) => {
    if (!t || !isNumber(t.xM) || !isNumber(t.zM)) return;
    const p = blowUpPoint(t.xM, t.zM, model.crop, edges);
    out.set(t.treeId, Object.freeze({ xM: p.xM, zM: p.zM, trueXM: t.xM, trueZM: t.zM, movedM: Math.hypot(p.xM - t.xM, p.zM - t.zM) }));
  };
  add(model.crop);
  for (const c of model.competitors) add(c.tree);
  for (const t of model.neighbours) add(t);
  for (const s of model.stumps) add(s);
  return out;
}

function cmText(dbhCm) {
  return isNumber(dbhCm) ? Math.round(dbhCm) + 'cm' : '–cm';
}

// Short species word for the plain-tree chip: "Sitka" for Sitka spruce, otherwise the last word ("Oak", "Beech", "Birch").
function shortSpeciesOf(speciesLabel) {
  const s = typeof speciesLabel === 'string' ? speciesLabel.trim() : '';
  if (s === '') return 'Tree';
  if (/sitka/i.test(s)) return 'Sitka';
  const last = s.split(/\s+/).pop();
  return last.charAt(0).toUpperCase() + last.slice(1);
}

// The tag for one tree. info: { role, rank, sharePercent, felled, overtops, dbhCm, speciesLabel, candidate, selected }.
// Returns { kind: 'pill' | 'chip', text (the full tag, e.g. "① 17% · ▲ · 45cm ◇"), body (the text after the ring dial for a
// pill), colour, dashed, w, h }. A rival gets a ring-dial micro-pill; every other tree a compact DBH chip.
export function tagSpecOf(info) {
  const T = TAG_LAYOUT;
  if (info.role === 'rival') {
    const rank = Math.max(1, Math.min(5, Number(info.rank) || 1));
    const dial = CIRCLED_RANKS[rank - 1];
    let body;
    if (info.felled) {
      body = 'felled · light opened';
    } else {
      const parts = [];
      if (isNumber(info.sharePercent)) parts.push(Math.round(info.sharePercent) + '%');
      if (info.overtops) parts.push('▲');
      const glyph = info.selected || info.candidate; // a selected Crop / Habitat Tree first, else its candidate glyph
      parts.push(cmText(info.dbhCm) + (glyph ? ' ' + glyph : ''));
      body = parts.join(' · ');
    }
    const w = Math.ceil(T.padPx + T.dialPx + [...body].length * T.charPx);
    return Object.freeze({ kind: 'pill', text: dial + ' ' + body, body, rank, felled: Boolean(info.felled),
      colour: info.felled ? INSPECT_COLOURS.felled : TURNTABLE_COLOURS.competitors[rank - 1], dashed: false, w, h: T.pillHeightPx });
  }
  let glyph = '○';
  let label = shortSpeciesOf(info.speciesLabel) + ' ' + cmText(info.dbhCm);
  let colour = '#c9d6c9';
  let dashed = false;
  if (info.role === 'crop' || (info.role === 'focal' && info.selected === '◆')) {
    glyph = '◆'; label = cmText(info.dbhCm); colour = INSPECT_COLOURS.crop;
  } else if (info.role === 'habitat' || (info.role === 'focal' && info.selected === '⬢')) {
    glyph = '⬢'; label = cmText(info.dbhCm); colour = INSPECT_COLOURS.habitat;
  }
  else if (info.role === 'potentialCrop') { glyph = '◇'; label = cmText(info.dbhCm); colour = INSPECT_COLOURS.potentialCrop; dashed = true; }
  else if (info.role === 'potentialHabitat') { glyph = '⬡'; label = cmText(info.dbhCm); colour = INSPECT_COLOURS.potentialHabitat; dashed = true; }
  const text = glyph + ' ' + label;
  const w = Math.ceil(T.padPx + [...text].length * T.charPx);
  return Object.freeze({ kind: 'chip', text, body: text, rank: null, felled: false, colour, dashed, w, h: T.chipHeightPx });
}

// Which tag goes first when the tags are laid out (lower first): the tree under the pointer, then the Crop Tree, its rivals by
// rank, selected Crop / Habitat Trees, potential trees, then the rest.
export function tagPriorityOf(role, rank, hovered) {
  if (hovered) return -1;
  if (role === 'focal') return 0;
  if (role === 'rival') return 1 + (Number(rank) || 5) / 10;
  if (role === 'crop' || role === 'habitat') return 2;
  if (role === 'potentialCrop' || role === 'potentialHabitat') return 3;
  return 4;
}

// True when two boxes ({ left, top, w, h }) overlap, with `gap` pixels of clearance.
export function boxesOverlap(a, b, gap = 0) {
  return a.left < b.left + b.w + gap && b.left < a.left + a.w + gap && a.top < b.top + b.h + gap && b.top < a.top + a.h + gap;
}

// Candidate offsets for one tag, nearest first: a grid of half-tag-width steps across and tag-height steps up and down.
// Kept per tag size, because the overlay lays the tags out again on every drawn frame.
const tagOffsetCache = new Map();
function tagOffsetsOf(w, h) {
  const key = w + '|' + h;
  const cached = tagOffsetCache.get(key);
  if (cached) return cached;
  const T = TAG_LAYOUT;
  const stepX = w / 2 + T.gapPx;
  const stepY = h + T.gapPx;
  const out = [];
  for (let j = -T.searchRings; j <= T.searchRings; j += 1) {
    for (let i = -T.searchRings; i <= T.searchRings; i += 1) out.push([i * stepX, j * stepY]);
  }
  out.sort((a, b) => (Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])) || (a[1] - b[1]) || (a[0] - b[0]));
  if (tagOffsetCache.size > 200) tagOffsetCache.clear();
  tagOffsetCache.set(key, out);
  return out;
}

// De-overlapped tag boxes. tags: [{ id, x, y (the stem foot on screen, px), w, h, priority }]; viewport: { width, height,
// top, bottom, left, right (px kept free at each edge: the inspection bar, the bottom bar, the tools rail, the side panel) };
// reserved: boxes no tag may cover (the hover readout). Each tag starts from its stem foot brought inside the free area (so a
// stem below or beside the view starts at the nearest edge), tries the nearest spots round it, then the nearest free spot on
// a grid of rows across the whole free area. Every tag is shown: only when the free area is genuinely full is a tag stacked
// at its start spot (crowded: true) rather than dropped. Same input, same output.
export function layoutTags(tags, viewport, reserved = []) {
  const T = TAG_LAYOUT;
  const v = viewport || {};
  const inset = (value) => (isNumber(value) ? Math.max(0, value) : 0);
  const width = isNumber(v.width) ? v.width : 1280;
  const height = isNumber(v.height) ? v.height : 720;
  const area = {
    minX: inset(v.left) + T.edgePx,
    maxX: width - inset(v.right) - T.edgePx,
    minY: inset(v.top) + T.edgePx,
    maxY: height - (isNumber(v.bottom) ? Math.max(T.edgePx, v.bottom) : T.bottomBarPx),
  };
  const order = (tags || []).map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.priority - b.t.priority) || (a.t.y - b.t.y) || (a.t.x - b.t.x) || (a.i - b.i));
  const placed = (reserved || []).filter((b) => b && isNumber(b.left) && isNumber(b.top) && isNumber(b.w) && isNumber(b.h))
    .map((b) => ({ left: b.left, top: b.top, w: b.w, h: b.h }));
  const out = new Array((tags || []).length);
  for (const { t, i } of order) {
    const anchorLeft = t.x - t.w / 2;
    const anchorTop = t.y + T.belowStemPx;
    const fits = area.maxX - area.minX >= t.w && area.maxY - area.minY >= t.h;
    const startLeft = fits ? clamp(anchorLeft, area.minX, area.maxX - t.w) : area.minX;
    const startTop = fits ? clamp(anchorTop, area.minY, area.maxY - t.h) : area.minY;
    let best = null;
    if (fits) {
      for (const [dx, dy] of tagOffsetsOf(t.w, t.h)) {
        const box = { left: clamp(startLeft + dx, area.minX, area.maxX - t.w), top: clamp(startTop + dy, area.minY, area.maxY - t.h), w: t.w, h: t.h };
        if (!placed.some((p) => boxesOverlap(p, box, T.gapPx))) { best = box; break; }
      }
      if (!best) best = nearestFreeOnGrid(t, startLeft, startTop, area, placed);
    }
    const crowded = !best;
    if (!best) best = { left: startLeft, top: startTop, w: t.w, h: t.h };
    placed.push(best);
    out[i] = Object.freeze({ ...t, shown: true, crowded, left: best.left, top: best.top,
      moved: Math.hypot(best.left - anchorLeft, best.top - anchorTop) > 8 });
  }
  return out;
}

// The free spot nearest (startLeft, startTop) on rows one tag high across the free area, in 8 px steps along each row.
function nearestFreeOnGrid(t, startLeft, startTop, area, placed) {
  const T = TAG_LAYOUT;
  let best = null;
  let bestD = Infinity;
  for (let top = area.minY; top <= area.maxY - t.h; top += t.h + T.gapPx) {
    const row = placed.filter((p) => p.top < top + t.h + T.gapPx && top < p.top + p.h + T.gapPx);
    for (let left = area.minX; left <= area.maxX - t.w; left += 8) {
      const d = Math.hypot(left - startLeft, top - startTop);
      if (d >= bestD) continue;
      const box = { left, top, w: t.w, h: t.h };
      if (!row.some((p) => boxesOverlap(p, box, T.gapPx))) { best = box; bestD = d; }
    }
  }
  return best;
}

// Number of pairs of shown tags that overlap (0 after layoutTags).
export function overlappingTagPairs(placed) {
  const shown = (placed || []).filter((t) => t && t.shown);
  let n = 0;
  for (let i = 0; i < shown.length; i += 1) for (let j = i + 1; j < shown.length; j += 1) if (boxesOverlap(shown[i], shown[j])) n += 1;
  return n;
}

// Hit-test helpers in view pixels.
function distanceToSegment(x, y, x0, y0, x1, y1) {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy;
  const s = len2 > 0 ? clamp(((x - x0) * vx + (y - y0) * vy) / len2, 0, 1) : 0;
  return Math.hypot(x - (x0 + vx * s), y - (y0 + vy * s));
}
function pointInPolygon(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distanceToPolygon(poly, x, y) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) d = Math.min(d, distanceToSegment(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]));
  return d;
}

// ---- Which drawn surface is under the pointer (camera-ray geometry only; Repair 2, 2026-12-10) ----
// The stand camera is orthographic, so project(x, y, z) -> { x, y, depth } is a straight-line (affine) map from scene metres
// to view pixels and depth. viewOf reads that map off project once per overlay frame (one point and a step of 1 m along each
// axis) and inverts it, so a pointer pixel turns back into the camera's line of sight through it. Returns null when project
// gives no depth: picking then falls back to each target's recorded crown-middle depth.
function viewOf(project, x0, y0, z0) {
  const o = [isNumber(x0) ? x0 : 0, isNumber(y0) ? y0 : 0, isNumber(z0) ? z0 : 0];
  const at = (dx, dy, dz) => {
    const p = project(o[0] + dx, o[1] + dy, o[2] + dz) || {};
    return [p.x, p.y, p.depth];
  };
  const s0 = at(0, 0, 0);
  const cols = [at(1, 0, 0), at(0, 1, 0), at(0, 0, 1)].map((s) => [s[0] - s0[0], s[1] - s0[1], s[2] - s0[2]]);
  if (!s0.every(isNumber) || !cols.every((c) => c.every(isNumber))) return null;
  // m[row][col]: how far screen x / screen y / depth (rows) move per metre of scene x / y / z (columns).
  const m = [0, 1, 2].map((r) => [cols[0][r], cols[1][r], cols[2][r]]);
  const det = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  if (!(Math.abs(det) > 1e-12)) return null;
  const inv = [
    [m[1][1] * m[2][2] - m[1][2] * m[2][1], m[0][2] * m[2][1] - m[0][1] * m[2][2], m[0][1] * m[1][2] - m[0][2] * m[1][1]],
    [m[1][2] * m[2][0] - m[1][0] * m[2][2], m[0][0] * m[2][2] - m[0][2] * m[2][0], m[0][2] * m[1][0] - m[0][0] * m[1][2]],
    [m[1][0] * m[2][1] - m[1][1] * m[2][0], m[0][1] * m[2][0] - m[0][0] * m[2][1], m[0][0] * m[1][1] - m[0][1] * m[1][0]],
  ].map((row) => row.map((v) => v / det));
  return Object.freeze({ origin: o, screen0: s0, inv });
}
// The line of sight through view pixel (x, y): p (the scene point there at depth 0), u (unit direction away from the camera)
// and k (depth gained per metre along u). A point p + s * u has depth s * k, so a smaller s is nearer the camera.
function sightLineAt(view, x, y) {
  const toScene = (sx, sy, sd) => [0, 1, 2].map((r) => view.inv[r][0] * sx + view.inv[r][1] * sy + view.inv[r][2] * sd);
  const off = toScene(x - view.screen0[0], y - view.screen0[1], -view.screen0[2]);
  const v = toScene(0, 0, 1); // metres moved for one unit of depth
  const len = Math.hypot(v[0], v[1], v[2]);
  return { p: [view.origin[0] + off[0], view.origin[1] + off[1], view.origin[2] + off[2]], u: [v[0] / len, v[1] / len, v[2] / len], k: 1 / len };
}
// Where the line of sight first meets each kind of drawn solid (s along the line; a smaller s is nearer the camera), or null
// when it misses. Exact ray geometry on the shapes as drawn (Repair 3, 2026-12-10): no bounding approximation decides order
// (the analytic cone / ellipsoid / cylinder tests are cheap and need no bound; triangle sets use only enclosing balls).
//   - enterTriangles: triangles (the drawn crown mesh, or the convex hull of sample points), Moller-Trumbore, either side.
//   - enterEllipsoid: a recorded-size broadleaf crown; enterUprightFrustum: a recorded-size conifer cone and the stem
//     cylinder (both upright solids whose radius changes in a straight line with height, closed at both ends).
// The line runs both ways, so the first point met is simply the smallest s of all crossings.
const TRIANGLE_EDGE_SLACK = 1e-9; // closes hairline seams between neighbouring triangles
// Triangles first .. last - 1 of verts / index (index null: three vertices per triangle in order), line o + t * d.
function enterTriangles(o, d, verts, index, first, last) {
  let best = Infinity;
  for (let k = 3 * first; k < 3 * last; k += 3) {
    const ia = 3 * (index ? index[k] : k);
    const ib = 3 * (index ? index[k + 1] : k + 1);
    const ic = 3 * (index ? index[k + 2] : k + 2);
    const ax = verts[ia];
    const ay = verts[ia + 1];
    const az = verts[ia + 2];
    const e1x = verts[ib] - ax;
    const e1y = verts[ib + 1] - ay;
    const e1z = verts[ib + 2] - az;
    const e2x = verts[ic] - ax;
    const e2y = verts[ic + 1] - ay;
    const e2z = verts[ic + 2] - az;
    const hx = d[1] * e2z - d[2] * e2y;
    const hy = d[2] * e2x - d[0] * e2z;
    const hz = d[0] * e2y - d[1] * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (det === 0) continue; // the line runs along the triangle's plane
    const f = 1 / det;
    const sx = o[0] - ax;
    const sy = o[1] - ay;
    const sz = o[2] - az;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < -TRIANGLE_EDGE_SLACK || u > 1 + TRIANGLE_EDGE_SLACK) continue;
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
    if (v < -TRIANGLE_EDGE_SLACK || u + v > 1 + TRIANGLE_EDGE_SLACK) continue;
    const t = f * (e2x * qx + e2y * qy + e2z * qz);
    if (t < best) best = t;
  }
  return best < Infinity ? best : null;
}
// Cheap pre-filter: false when the line (o + t * d) passes outside the ball (centre cx, cy, cz, radius r).
function lineNearBall(o, d, cx, cy, cz, r) {
  const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  if (!(dd > 0)) return false;
  const wx = cx - o[0];
  const wy = cy - o[1];
  const wz = cz - o[2];
  const t = (wx * d[0] + wy * d[1] + wz * d[2]) / dd;
  const gx = wx - t * d[0];
  const gy = wy - t * d[1];
  const gz = wz - t * d[2];
  const reach = r * (1 + 1e-9) + 1e-9;
  return gx * gx + gy * gy + gz * gz <= reach * reach;
}
// A ball holding every vertex in verts ([x, y, z, ...]): centre of their bounding box, radius to the farthest vertex. Every
// triangle lies inside it (a ball is convex), so a line that misses it misses every triangle: a strictly conservative bound.
function ballOfAll(verts) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < verts.length; i += 3) for (let a = 0; a < 3; a += 1) { lo[a] = Math.min(lo[a], verts[i + a]); hi[a] = Math.max(hi[a], verts[i + a]); }
  const c = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2);
  let r2 = 0;
  for (let i = 0; i + 2 < verts.length; i += 3) r2 = Math.max(r2, (verts[i] - c[0]) ** 2 + (verts[i + 1] - c[1]) ** 2 + (verts[i + 2] - c[2]) ** 2);
  return [c[0], c[1], c[2], Math.sqrt(r2)];
}
// Triangle data with a bounding ball round ALL of its vertices (ball) and round every run of CHUNK_TRIANGLES triangles (a
// drawn crown is thousands of triangles; only the runs whose ball the line of sight passes through are tested one by one).
// Every ball encloses all the vertices it stands for, so the culling never drops a triangle the line really meets.
const CHUNK_TRIANGLES = 32;
function triangleDataOf(verts, index) {
  const count = index ? Math.floor(index.length / 3) : Math.floor(verts.length / 9);
  const chunks = Math.ceil(count / CHUNK_TRIANGLES);
  const balls = new Float64Array(chunks * 4); // x, y, z, radius per run
  for (let c = 0; c < chunks; c += 1) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const last = Math.min(count, (c + 1) * CHUNK_TRIANGLES);
    const each = (fn) => {
      for (let k = 3 * c * CHUNK_TRIANGLES; k < 3 * last; k += 1) fn(3 * (index ? index[k] : k));
    };
    each((i) => { for (let a = 0; a < 3; a += 1) { lo[a] = Math.min(lo[a], verts[i + a]); hi[a] = Math.max(hi[a], verts[i + a]); } });
    const centre = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2);
    let radius = 0;
    each((i) => { radius = Math.max(radius, Math.hypot(verts[i] - centre[0], verts[i + 1] - centre[1], verts[i + 2] - centre[2])); });
    balls.set([centre[0], centre[1], centre[2], radius], c * 4);
  }
  return { verts, index, count, balls, ball: ballOfAll(verts) };
}
function enterTriangleData(o, d, data) {
  let best = null;
  const all = data.ball;
  if (!lineNearBall(o, d, all[0], all[1], all[2], all[3])) return null;
  const b = data.balls;
  for (let c = 0; 4 * c < b.length; c += 1) {
    if (!lineNearBall(o, d, b[4 * c], b[4 * c + 1], b[4 * c + 2], b[4 * c + 3])) continue;
    const s = enterTriangles(o, d, data.verts, data.index, c * CHUNK_TRIANGLES, Math.min(data.count, (c + 1) * CHUNK_TRIANGLES));
    if (s !== null && (best === null || s < best)) best = s;
  }
  return best;
}
// The smaller root of a s^2 + b s + c = 0 that passes keep(s), or null (a nearly 0: the straight-line case).
function firstRoot(a, b, c, keep) {
  const roots = [];
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) roots.push(-c / b);
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const q = Math.sqrt(disc);
      roots.push((-b - q) / (2 * a), (-b + q) / (2 * a));
    }
  }
  let best = null;
  for (const s of roots) if (keep(s) && (best === null || s < best)) best = s;
  return best;
}
function enterEllipsoid(line, c, radii) {
  if (!radii.every((r) => r > 0)) return null;
  const p = [0, 1, 2].map((i) => (line.p[i] - c[i]) / radii[i]);
  const u = [0, 1, 2].map((i) => line.u[i] / radii[i]);
  const a = u[0] * u[0] + u[1] * u[1] + u[2] * u[2];
  const b = 2 * (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]);
  const cc = p[0] * p[0] + p[1] * p[1] + p[2] * p[2] - 1;
  return firstRoot(a, b, cc, () => true);
}
// An upright solid round the vertical axis through (x, z): radius r0 at height y0 rising or falling in a straight line to r1
// at height y1 (r1 = 0: a cone; r1 = r0: a cylinder), closed by flat discs at both ends.
function enterUprightFrustum(line, x, z, y0, r0, y1, r1) {
  if (!(y1 > y0) || !(r0 >= 0) || !(r1 >= 0) || !(r0 > 0 || r1 > 0)) return null;
  const px = line.p[0] - x;
  const pz = line.p[2] - z;
  const [ux, uy, uz] = line.u;
  const slope = (r1 - r0) / (y1 - y0);
  const rad0 = r0 + slope * (line.p[1] - y0); // the radius at the line's height, at s = 0 ...
  const rad1 = slope * uy; //                     ... changing by this much per metre along the line
  const inHeight = (s) => {
    const y = line.p[1] + s * uy;
    return y >= y0 - 1e-9 && y <= y1 + 1e-9;
  };
  let best = firstRoot(ux * ux + uz * uz - rad1 * rad1, 2 * (px * ux + pz * uz - rad0 * rad1), px * px + pz * pz - rad0 * rad0,
    (s) => inHeight(s) && rad0 + rad1 * s >= 0);
  if (Math.abs(uy) > 1e-12) {
    for (const [yc, rc] of [[y0, r0], [y1, r1]]) {
      if (!(rc > 0)) continue;
      const s = (yc - line.p[1]) / uy;
      if (Math.hypot(px + s * ux, pz + s * uz) <= rc + 1e-9 && (best === null || s < best)) best = s;
    }
  }
  return best;
}

// Triangle data, built once and kept while the geometry / sample array lives (the per-click work is then only the ray).
// A drawn mesh: its own positions (decoded once) and index, in the mesh's own space.
const meshDataCache = new WeakMap();
function meshDataOf(geometry) {
  if (meshDataCache.has(geometry)) return meshDataCache.get(geometry);
  let data = null;
  const pos = geometry && typeof geometry.getAttribute === 'function' ? geometry.getAttribute('position') : null;
  if (pos && pos.count >= 3) {
    const verts = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      verts[3 * i] = pos.getX(i);
      verts[3 * i + 1] = pos.getY(i);
      verts[3 * i + 2] = pos.getZ(i);
    }
    const idx = typeof geometry.getIndex === 'function' ? geometry.getIndex() : null;
    let index = null;
    if (idx) {
      index = new Uint32Array(idx.count);
      for (let i = 0; i < idx.count; i += 1) index[i] = idx.getX(i);
    }
    data = triangleDataOf(verts, index);
  }
  meshDataCache.set(geometry, data);
  return data;
}
// A drawn crown mesh: every part ({ geometry, matrix }: a crown primitive and its drawn instance matrix). The line of sight is
// carried into each part's own space (the inverse matrix; straight lines stay straight and s keeps its meaning), so the
// triangles are tested as the renderer draws them without copying them. The bounding balls live in the geometry's own space
// too (built from its full position attribute), so they stay enclosing whatever the matrix (moved, stretched, blown up) and
// nothing has to be rebuilt when a matrix changes: the current matrix is inverted on every query.
const partInverse = new Matrix4();
function enterMeshParts(line, parts) {
  let best = null;
  for (const part of parts) {
    const data = part && part.matrix ? meshDataOf(part.geometry) : null;
    if (!data || !(Math.abs(part.matrix.determinant()) > 1e-12)) continue;
    const e = partInverse.copy(part.matrix).invert().elements;
    const toLocal = (q) => [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]];
    const o = toLocal(line.p);
    const ahead = toLocal([line.p[0] + line.u[0], line.p[1] + line.u[1], line.p[2] + line.u[2]]);
    const d = [ahead[0] - o[0], ahead[1] - o[1], ahead[2] - o[2]];
    const s = enterTriangleData(o, d, data);
    if (s !== null && (best === null || s < best)) best = s;
  }
  return best;
}
// Sample points only (no mesh given; e.g. a hand-made item): the convex hull of the points, the one solid whose outline from
// every camera angle is exactly the drawn rim (the rim is the 2D convex hull of the same points).
const hullCache = new WeakMap();
function hullDataOf(points) {
  if (hullCache.has(points)) return hullCache.get(points);
  const verts = convexHullTriangles(points);
  const data = verts ? triangleDataOf(verts, null) : null;
  hullCache.set(points, data);
  return data;
}
// The convex hull of points ([x, y, z, ...]) as triangles ([ax, ay, az, bx, ...]), or null when the points are flat. The usual
// incremental method: start from four points far apart, then add each point lying outside the hull by removing every face it
// can see and joining it to the edge of that hole (the horizon). Faces are kept facing away from a point inside the hull.
function convexHullTriangles(points) {
  const pts = [];
  for (let i = 0; i + 2 < points.length; i += 3) if (isNumber(points[i]) && isNumber(points[i + 1]) && isNumber(points[i + 2])) pts.push([points[i], points[i + 1], points[i + 2]]);
  if (pts.length < 4) return null;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const farthest = (score) => {
    let at = -1;
    let most = -Infinity;
    pts.forEach((p, i) => { const v = score(p); if (v > most) { most = v; at = i; } });
    return [at, most];
  };
  const [i0] = farthest((p) => -p[0]);
  const [i1, span] = farthest((p) => len(sub(p, pts[i0])));
  const eps = span * 1e-9;
  if (!(span > 0)) return null;
  const axis = sub(pts[i1], pts[i0]);
  const [i2, off] = farthest((p) => len(cross(sub(p, pts[i0]), axis)) / span);
  if (!(off > eps)) return null;
  const n0 = cross(axis, sub(pts[i2], pts[i0]));
  const [i3, lift] = farthest((p) => Math.abs(dot(n0, sub(p, pts[i0]))) / len(n0));
  if (!(lift > eps)) return null;
  const inside = [0, 1, 2].map((k) => (pts[i0][k] + pts[i1][k] + pts[i2][k] + pts[i3][k]) / 4);
  let faces = [];
  const addFace = (a, b, c) => {
    let n = cross(sub(pts[b], pts[a]), sub(pts[c], pts[a]));
    const l = len(n);
    if (!(l > 0)) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    if (dot(n, sub(inside, pts[a])) > 0) faces.push({ a, b: c, c: b, n: [-n[0], -n[1], -n[2]], d: -dot(n, pts[a]) });
    else faces.push({ a, b, c, n, d: dot(n, pts[a]) });
  };
  addFace(i0, i1, i2);
  addFace(i0, i1, i3);
  addFace(i0, i2, i3);
  addFace(i1, i2, i3);
  const used = new Set([i0, i1, i2, i3]);
  pts.forEach((p, i) => {
    if (used.has(i)) return;
    const seen = faces.filter((f) => dot(f.n, p) - f.d > eps);
    if (seen.length === 0) return; // inside (or on) the hull so far
    // The horizon: edges that belong to exactly one face the point can see.
    const edges = new Map();
    for (const f of seen) {
      for (const [u, v] of [[f.a, f.b], [f.b, f.c], [f.c, f.a]]) {
        const key = u < v ? u + ',' + v : v + ',' + u;
        const e = edges.get(key);
        if (e) e.count += 1;
        else edges.set(key, { u, v, count: 1 });
      }
    }
    const seenSet = new Set(seen);
    faces = faces.filter((f) => !seenSet.has(f));
    for (const e of edges.values()) if (e.count === 1) addFace(e.u, e.v, i);
  });
  const verts = new Float64Array(faces.length * 9);
  faces.forEach((f, k) => [f.a, f.b, f.c].forEach((idx, j) => { verts.set(pts[idx], k * 9 + j * 3); }));
  return verts;
}
// Where the line of sight enters one drawn solid (crownShapeOf / stemShapeOf), or null when it misses it.
function enterShape(line, sh) {
  if (sh.kind === 'mesh') return enterMeshParts(line, sh.parts);
  if (sh.kind === 'hull') {
    const data = hullDataOf(sh.points);
    return data ? enterTriangleData(line.p, line.u, data) : null;
  }
  if (sh.kind === 'ellipsoid') return enterEllipsoid(line, sh.centre, sh.radii);
  if (sh.kind === 'frustum') return enterUprightFrustum(line, sh.x, sh.z, sh.y0, sh.r0, sh.y1, sh.r1);
  return null;
}
// Where the line of sight passes closest to an axis segment [a, b] (s along the line). Used when a hit lies in the pointer
// slack just outside the drawn solid (the rim slack, or the stem band wider than a thin stem): the depth of the tree's own
// axis there.
function closestToAxis(line, a, b) {
  const w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const r = [line.p[0] - a[0], line.p[1] - a[1], line.p[2] - a[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const uw = dot(line.u, w);
  const ww = dot(w, w);
  const denom = ww - uw * uw; // line.u is a unit vector
  let t = ww > 1e-12 && denom > 1e-12 ? (dot(w, r) - uw * dot(line.u, r)) / denom : 0.5;
  t = clamp(t, 0, 1);
  return dot([a[0] + t * w[0] - line.p[0], a[1] + t * w[1] - line.p[1], a[2] + t * w[2] - line.p[2]], line.u);
}
// Where the pointer meets one hit target: { depth, exact }, or null when it does not meet it at all. exact: the camera's line
// of sight through the pointer really meets the drawn crown and / or stem solid (depth AT that surface; the nearer of the two).
// The exact test is tried for every target with a view, wherever the pointer is on screen (Repair 4, 2026-12-10): the drawn
// rim is only a sample of the crown's vertices (inscribed, not enclosing), so it never decides whether a crown is tested; the
// strictly enclosing bounding balls inside enterShape keep this cheap. Otherwise, when the pointer is only on the drawn
// outline or stem band on screen (touch: their pointer slack, or a gap in a drawn crown mesh), the depth where the line passes
// the tree's own axis is used, and any target the line really meets is preferred (see nearestTreeAt).
function surfaceHitOf(t, x, y, touch) {
  if (!t.view) return touch.inCrown || touch.onStem ? { depth: isNumber(t.depth) ? t.depth : 0, exact: true } : null; // hand-made: recorded depth
  const line = t.perspectiveLine ? t.perspectiveLine(x, y) : sightLineAt(t.view, x, y);
  let met = Infinity;
  for (const sh of [t.crownShape, t.stemShape]) {
    const s = sh ? enterShape(line, sh) : null;
    if (s !== null && Number.isFinite(s) && (!t.perspectiveLine || s > 0)) met = Math.min(met, s);
  }
  if (Number.isFinite(met)) return { depth: met * line.k, exact: true };
  if (!touch.inCrown && !touch.onStem) return null;
  let beside = Infinity;
  for (const [hit, sh] of [[touch.inCrown, t.crownShape], [touch.onStem, t.stemShape]]) {
    if (hit && sh) beside = Math.min(beside, closestToAxis(line, sh.axis[0], sh.axis[1]));
  }
  return { depth: Number.isFinite(beside) ? beside * line.k : isNumber(t.depth) ? t.depth : 0, exact: false };
}

// The tree drawn under the pointer. targets: [{ treeId, solid, hull ([[x, y], ...]: the crown silhouette exactly as the rim
// is drawn), stem ({ x0, y0, x1, y1, halfPx }: the bare stem below the crown), depth (of the crown middle; smaller is nearer
// the camera), cx, cy (the crown middle), and from inspectOverlayMarkup: view, crownShape, stemShape }] in view pixels. The
// camera's line of sight through the pointer is met exactly against every target's crown (crownShapeOf: its drawn
// triangles, the convex hull of all its points, or the recorded-size cone / ellipsoid) and stem cylinder; of the trees it
// really meets, the one whose surface AT THE POINTER is nearest the camera wins (then the one whose crown middle is closest).
// A big crown in front therefore wins over a small crown whose middle happens to be nearer, and the drawn rim (a sample of
// the crown) never stops a real crown triangle from being tested. A tree is also touched inside its drawn crown silhouette
// (HIT_SLOP_PX of slack) or on its stem band; a tree the line really meets wins over one the pointer only touches (or a gap
// between leaf cards); with none really met, the nearest touched tree by its axis depth. The exact tests run only here (on
// click / hover, never per frame); enclosing bounding balls skip crowns the line passes by. Targets without view use depth.
// options.solidOnly: only trees drawn solid (the Crop Tree, rivals, selected Crop Trees) count, so a see-through neighbour
// never takes a click meant for the rival behind it. Returns the treeId or null.
export const HIT_SLOP_PX = 3;
export function nearestTreeAt(targets, x, y, options = {}) {
  for (const t of targets || []) {
    if (t.badge && Math.abs(x - t.badge.x) <= t.badge.w / 2 + 2 && Math.abs(y - t.badge.y) <= t.badge.h / 2 + 2) return t.treeId;
  }
  let best = null;
  for (const t of targets || []) {
    if (options.solidOnly && !t.solid) continue;
    const hull = Array.isArray(t.hull) && t.hull.length >= 3 ? t.hull : null;
    const s = t.stem;
    const touch = { inCrown: Boolean(hull && (pointInPolygon(hull, x, y) || distanceToPolygon(hull, x, y) <= HIT_SLOP_PX)),
      onStem: Boolean(s && distanceToSegment(x, y, s.x0, s.y0, s.x1, s.y1) <= s.halfPx) };
    const hit = surfaceHitOf(t, x, y, touch);
    if (!hit) continue;
    const { depth, exact } = hit;
    const centre = Math.hypot(x - (isNumber(t.cx) ? t.cx : x), y - (isNumber(t.cy) ? t.cy : y));
    const better = !best || (exact && !best.exact) || (exact === best.exact &&
      (depth < best.depth - 1e-9 || (Math.abs(depth - best.depth) <= 1e-9 && centre < best.centre)));
    if (better) best = { id: t.treeId, depth, exact, centre };
  }
  return best ? best.id : null;
}

// The engine floor-light cells under the inspected patch: every drawn rack's light cells (frame.visibleAreas, else
// frame.activeArea) whose centre lies within the inspection radius of the Crop Tree. The page puts them in each drawn rack as
// area.inspectLightCells whatever overlay it shows (a frame without that field: the Light overlay's own overlayCells). A cell
// needs its engine light index, the page's colour and opacity for it and its ground polygon; anything else is skipped.
export function lightCellsFor(frame, model) {
  const out = [];
  if (!frame || !model || !model.crop) return Object.freeze(out);
  const areas = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : frame.activeArea ? [frame.activeArea] : [];
  const seen = new Set();
  for (const area of areas) {
    const list = area && (Array.isArray(area.inspectLightCells) ? area.inspectLightCells : Array.isArray(area.overlayCells) ? area.overlayCells : null);
    if (!list) continue;
    for (const cell of list) {
      if (!cell || !isNumber(cell.lightIndex) || typeof cell.colour !== 'string' || !Array.isArray(cell.polygon) || cell.polygon.length < 3) continue;
      const opacity = Number(cell.opacity);
      if (!(opacity > 0 && opacity <= 1)) continue;
      if (!cell.polygon.every((p) => p && isNumber(p.xm) && isNumber(p.zm))) continue;
      const centreXM = cell.polygon.reduce((s, p) => s + p.xm, 0) / cell.polygon.length;
      const centreZM = cell.polygon.reduce((s, p) => s + p.zm, 0) / cell.polygon.length;
      if (Math.hypot(centreXM - model.crop.xM, centreZM - model.crop.zM) > model.neighbourRadiusM) continue;
      const key = (area.areaId ?? '') + ':' + cell.column + ':' + cell.row;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(Object.freeze({ key, areaId: area.areaId ?? null, column: cell.column, row: cell.row, lightIndex: cell.lightIndex,
        colour: cell.colour, opacity, polygon: cell.polygon, centreXM, centreZM }));
    }
  }
  return Object.freeze(out);
}

// The `count` brightest cells by engine light index (ties by cell key), brightest first.
export function brightestCells(cells, count) {
  return (cells || []).slice().sort((a, b) => (b.lightIndex - a.lightIndex) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).slice(0, Math.max(0, count));
}

// The cells whose centre lies under a tree's crown (within its recorded crown radius of its true stem position).
export function cellsUnderCrown(cells, tree) {
  if (!tree || !isNumber(tree.xM) || !isNumber(tree.zM) || !isNumber(tree.radiusM)) return [];
  return (cells || []).filter((c) => Math.hypot(c.centreXM - tree.xM, c.centreZM - tree.zM) <= tree.radiusM);
}

// { min, max, cells } of the engine light index over some cells, or null when there are none (shown as a range, never averaged).
export function lightRangeOf(cells) {
  if (!cells || cells.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const c of cells) { min = Math.min(min, c.lightIndex); max = Math.max(max, c.lightIndex); }
  return Object.freeze({ min, max, cells: cells.length });
}

// Crop rings follow the map overlay. The inspection also reads each drawn rack's Habitat candidates for its ring key.
// The input key lets the adapter refresh the layer at its current camera pose when an overlay or a candidate read changes.
export function inspectStandInputsOf(frame, model) {
  const lightCells = lightCellsFor(frame, model);
  const areas = frame && Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : frame && frame.activeArea ? [frame.activeArea] : [];
  const idsOf = (kind) => {
    const out = new Set();
    const add = (list) => { if (Array.isArray(list)) for (const c of list) if (c && c.treeId) out.add(c.treeId); };
    add(frame && frame.candidateHalos ? frame.candidateHalos[kind] : null);
    if (kind === 'habitat') {
      for (const area of areas) add(area && area.inspectCandidates ? area.inspectCandidates.habitat : null);
    }
    return out;
  };
  const cropIds = idsOf('crop');
  const habitatIds = idsOf('habitat');
  const key = lightCells.length + ':' + lightCells.reduce((s, c) => s + c.lightIndex, 0).toFixed(6) + '|' + [...cropIds].sort().join(',') + '|' +
    [...habitatIds].sort().join(',');
  return Object.freeze({ lightCells, cropIds, habitatIds, key });
}

// What a key does inside the Inspect Stand (the page itself keeps Esc, Tab, 1-5 and the camera keys): 'toggle-tags' for a
// plain T outside a text field, otherwise null. Only consulted while the inspection is open, so no page shortcut changes.
export function inspectStandKeyAction(event, typing = false) {
  if (!event || typing || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return null;
  return event.key === 't' || event.key === 'T' ? 'toggle-tags' : null;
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
  if (!model || !(model.crop || model.gap) || !Array.isArray(model.others) || model.others.length === 0 || !view) return out;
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
  const crop = model.crop || model.gap;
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
  if (!model.gap) for (const t of [crop, ...model.competitors.map((c) => c.tree)]) {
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
  if (model.gap) return model.neighbourRadiusM;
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
  const closeUp = model.gap || viewMode === VIEW_MODES.floorCloseUp;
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
  '#include <morphtarget_pars_vertex>',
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
  '  // Alpha 1 = near neighbour, 0.75 = a tree that is only in the way, 0.6 = a preview-felled competitor (all > 0.5, so all',
  '  // count as a tree). uIsFar: 0 near, 1 in the way, 2 preview-felled.',
  '  vGhostId = vec4( lo, hi, uIsTrunk, uIsFar > 1.5 ? 0.6 : ( uIsFar > 0.5 ? 0.75 : 1.0 ) );',
  '  #include <morphinstance_vertex>',
  '  #include <begin_vertex>',
  '  #include <morphtarget_vertex>',
  '  vec4 mvPosition = vec4( transformed, 1.0 );',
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

// isFelled: a competitor ticked for Preview Fell (drawn much fainter than a near neighbour, so its stump and freed crown space read).
export function createGhostIdMaterial(original, idBase, isTrunk, isFar = false, isFelled = false) {
  const hasAlphaMap = Boolean(original && original.map && original.alphaTest > 0);
  const defines = hasAlphaMap ? { USE_ALPHA_MAP: '' } : {};
  const m = new ShaderMaterial({
    glslVersion: GLSL3,
    defines,
    uniforms: {
      uIdBase: { value: idBase },
      uIsTrunk: { value: isTrunk ? 1.0 : 0.0 },
      uIsFar: { value: isFelled ? 2.0 : isFar ? 1.0 : 0.0 },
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
  'uniform int uOutline;',
  'uniform bool uBareWood;',
  'uniform vec3 uIceColor;',
  'uniform float uCrownRadiusPx;',
  'uniform float uTrunkRadiusPx;',
  'uniform float uContextRadiusPx;',
  'uniform float uOutsideThreshold;',
  'uniform float uInteriorBrightness;',
  'uniform float uEdgeMinLuma;',
  'uniform float uEdgeMaxBoost;',
  'uniform float uFarInterior;',
  'uniform float uFarEdge;',
  'uniform float uFelledInterior;',
  'uniform float uFelledEdge;',
  'uniform sampler2D uTrunkTex;',
  'uniform float uHasTrunkTex;',
  'uniform vec3 uStemColor;',
  'uniform float uStemMix;',
  'uniform float uStemAlpha;',
  'layout(location = 0) out vec4 fragColor;',
  '',
  '// A tree that is only in the way (ID alpha 0.75) is a touch fainter than a near neighbour (ID alpha 1); a preview-felled',
  '// competitor (ID alpha 0.6) is fainter still, so its stump and the freed crown space read through it.',
  'float farOf( vec4 id ) { return id.a > 0.68 && id.a < 0.9 ? 1.0 : 0.0; }',
  'float felledOf( vec4 id ) { return id.a > 0.5 && id.a <= 0.68 ? 1.0 : 0.0; }',
  'float interiorFactorOf( vec4 id ) { return mix( mix( 1.0, uFarInterior, farOf( id ) ), uFelledInterior, felledOf( id ) ); }',
  'float edgeFactorOf( vec4 id ) { return mix( mix( 1.0, uFarEdge, farOf( id ) ), uFelledEdge, felledOf( id ) ); }',
  'float midAlphaOf( vec4 id ) { return mix( 1.0, uGhostOpacity * interiorFactorOf( id ), uProgress ); }',
  'float edgeAlphaOf( vec4 id ) { return mix( 1.0, uEdgeOpacity * edgeFactorOf( id ), uProgress ); }',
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
  '  if (uOutline == 1) return isTrunk ? vec3(0.99,0.78,0.43) : vec3(1.0,0.91,0.71);',
  '  if (uOutline == 2) return isTrunk ? vec3(1.0,0.87,0.55) : vec3(0.008,0.014,0.029);',
  '  if (uOutline == 3) return isTrunk ? vec3(0.85,0.97,1.0) : vec3(0.28,0.78,1.0);',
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
  '  if (uOutline == 2) return vec3(0.7,0.83,0.90);',
  '  if (uOutline == 3) return mix(vec3(0.10,0.19,0.32),vec3(0.56,0.78,0.89),lumaOf(linCol));',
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
  '  // The leaf contour would widen fine twigs into blocks. Tint just the wood,',
  '  // including branches stored in the trunk mesh.',
  '  if ( uBareWood ) {',
  '    if ( !hasC ) discard;',
  '    vec3 bark = texture( uColorTex, vUv ).rgb;',
  '    vec3 tint = mix( bark, uIceColor, uProgress );',
  '    gl_FragDepth = depC;',
  '    fragColor = linearToOutputTexel( vec4( tint, edgeAlphaOf( idC ) ) );',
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
  '      outAlpha = mix( outAlpha, max( outAlpha, uStemAlpha * interiorFactorOf( idC ) ), s );',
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
      uOutline: { value: 0 },
      uBareWood: { value: false },
      uIceColor: { value: new Color('#8fe3ff') },
      uCrownRadiusPx: { value: GHOST_EDGE.crownRadiusPx },
      uTrunkRadiusPx: { value: GHOST_EDGE.trunkRadiusPx },
      uContextRadiusPx: { value: GHOST_EDGE.contextRadiusPx },
      uOutsideThreshold: { value: GHOST_EDGE.outsideThreshold },
      uInteriorBrightness: { value: GHOST_EDGE.interiorBrightness },
      uEdgeMinLuma: { value: GHOST_EDGE.edgeMinLuma },
      uEdgeMaxBoost: { value: GHOST_EDGE.edgeMaxBoost },
      uFarInterior: { value: FAR_GHOST_FACTOR.interior },
      uFarEdge: { value: FAR_GHOST_FACTOR.edge },
      uFelledInterior: { value: FELLED_GHOST_FACTOR.interior },
      uFelledEdge: { value: FELLED_GHOST_FACTOR.edge },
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
//   modelFor      (speciesId, variant) -> the tree's single (LOD0) model { primitives: [{ geometry, material, node, role }] } or null
//   standBatches  the stand's other drawn tree batches (InstancedMesh with userData.lookup[i].treeId), e.g. procedural trees
//                 and stumps; the asset-tree batches (userData.lod set, always 0) are skipped, their trees come from assetRecords
//   ghostStrength 'subtle' | 'medium' | 'firm'
//   tracker       optional resource tracker (tests)
// Geometry of the real trees is shared with the stand, never copied; materials are cloned (the clones share the stand's
// textures), so the stand's own materials stay untouched. Returns { group, ghostScene, ghostIdScene, renderOffscreen,
// warmShaders, setProgress, setGhostStrength, setFaded, coveredTreeIds, stats, dispose }.
export function createInspectionLayer(options) {
  const { model } = options || {};
  if (!model || !(model.crop || model.gap)) throw new Error('Inspection model missing');
  const groundAt = typeof options.groundAt === 'function' ? options.groundAt : () => 0;
  const sceneZ = typeof options.sceneZ === 'function' ? options.sceneZ : (zM) => -zM;
  const modelFor = typeof options.modelFor === 'function' ? options.modelFor : () => null;
  const tracker = options.tracker || createResourceTracker();
  const track = (label, resource) => tracker.add(label, resource);
  const D = INSPECTION_DISPLAY;
  const proposedIds = options.proposedIds instanceof Set ? options.proposedIds : new Set(options.proposedIds || []);
  const sets = inspectionTreeSets(model, proposedIds);
  const preview = options.preview;
  const mode = preview?.mode;
  // A designated neighbour still has its badge, but no longer blocks the pocket with a solid crown.
  if (preview && !model.gap) for (const t of model.neighbours) {
    sets.solid.delete(t.treeId);
    sets.ghost.add(t.treeId);
  }
  const study = preview?.study;
  if (study) {
    sets.ghost.delete(study.treeId);
    if (study.field === 'without') sets.solid.delete(study.treeId);
    else sets.solid.add(study.treeId);
  }
  const bareWood = mode === 'E' || Boolean(study);
  const stumpView = bareWood || mode === 'D';
  const drawnBases = new Map();
  if (preview) for (const rec of options.assetRecords || []) {
    if (rec.dims) drawnBases.set(rec.treeId, rec.dims.crownBaseM);
  }
  let ghostStrength = GHOST_OPACITY[options.ghostStrength] ? options.ghostStrength : DEFAULT_GHOST_STRENGTH;
  // Settings: Stand Inspection contrast as an opacity offset in points (ghostOpacityOffsetOf); 0 = the strength's own look.
  let ghostOffset = Number.isFinite(options.ghostOffset) ? options.ghostOffset : 0;
  let progress = 0;

  // Inspect Stand clarity (2026-12-10). blowUp: the patch blow-up factor (1 = true positions, the default for a bare layer;
  // the stand view opens at DEFAULT_BLOW_UP). The trees this layer draws are moved to their blown-up places; the stand's own
  // copies of them are hidden as before, so nothing is drawn twice.
  const blowUp = isNumber(options.blowUp) && options.blowUp >= 1 ? options.blowUp : 1;
  const blowUpEdges = blowUpEdgesOf(model, blowUp);
  const placements = blowUpPlacements(model, blowUp);
  const roleContext = Object.freeze({
    cropTreeId: model.crop?.treeId,
    competitorRanks: new Map(model.competitors.map((c) => [c.treeId, c.rank])),
    cropCandidateIds: options.cropCandidateIds instanceof Set ? options.cropCandidateIds : new Set(),
    habitatCandidateIds: options.habitatCandidateIds instanceof Set ? options.habitatCandidateIds : new Set(),
    focalDbhCm: model.crop?.dbhCm,
  });
  const lightCells = Array.isArray(options.lightCells) ? options.lightCells : [];
  let lightMode = LIGHT_MODES.includes(options.lightMode) ? options.lightMode : DEFAULT_LIGHT_MODE;
  // Where a tree is drawn: its blown-up place when this layer moves it, else its true place.
  function placeOf(tree) {
    const p = placements.get(tree.treeId);
    return p ? { xM: p.xM, zM: p.zM } : { xM: tree.xM, zM: tree.zM };
  }
  // Scene-space shift of each moved tree (its ground height follows the drawn ground at the new place).
  const shifts = new Map();
  for (const [treeId, p] of placements) {
    if (!(p.movedM > 1e-6)) continue;
    const x0 = p.trueXM;
    const z0 = sceneZ(p.trueZM);
    const x1 = p.xM;
    const z1 = sceneZ(p.zM);
    shifts.set(treeId, Object.freeze({ dx: x1 - x0, dy: groundAt(x1, z1) - groundAt(x0, z0), dz: z1 - z0 }));
  }
  // Moves an instance matrix by its tree's shift (a translation in front of the matrix adds to its translation column).
  function shifted(matrix, treeId) {
    const s = shifts.get(treeId);
    if (s) {
      matrix.elements[12] += s.dx;
      matrix.elements[13] += s.dy;
      matrix.elements[14] += s.dz;
    }
    return matrix;
  }

  // Crown silhouettes for the screen overlay: sample points of each inspected asset tree's drawn crown (its own crown
  // geometry through its shifted crown matrix), so a rim follows the real crown form (stretch, lean, the Sitka Pass 7 shape)
  // from any camera angle. Trees drawn from the stand's own batches use their recorded crown size instead.
  const crownSamples = new Map(); // treeId -> [x, y, z, x, y, z, ...] in scene coordinates
  // And for exact click / hover picking, the drawn crown itself: each crown primitive with the instance matrix it is drawn
  // with (references only; the triangles are read on the first pick, never copied per frame).
  const crownParts = new Map(); // treeId -> [{ geometry, matrix }]
  function addCrownPart(treeId, geometry, matrix, leaf = false) {
    if (!crownParts.has(treeId)) crownParts.set(treeId, []);
    crownParts.get(treeId).push(Object.freeze({ geometry, matrix, leaf }));
  }
  const sampleVec = new Vector3();
  function addCrownSamples(treeId, geometry, matrix) {
    const pos = geometry && typeof geometry.getAttribute === 'function' ? geometry.getAttribute('position') : null;
    if (!pos || !(pos.count > 0)) return;
    if (!crownSamples.has(treeId)) crownSamples.set(treeId, []);
    const list = crownSamples.get(treeId);
    const step = Math.max(1, Math.ceil(pos.count / 240));
    for (let i = 0; i < pos.count; i += step) {
      sampleVec.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      list.push(sampleVec.x, sampleVec.y, sampleVec.z);
    }
  }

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
      if (preview && m.emissive && m.map) {
        m.emissiveMap = m.map;
        m.emissive.setScalar(0.18);
      }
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
  const counts = { solidTrees: 0, ghostTrees: 0, stumps: 0, solidBatches: 0, ghostBatches: 0, fadedBatches: 0, footprints: 0, outerRings: 0, dots: 0,
    cropCandidateRings: 0 };
  const solidMeshes = [];
  // Only the foliage between the low camera and the ground pivot is removed. Instance matrices
  // are local copies, so the stand, tree dimensions and light readings remain untouched.
  const gapLeaves = [];
  const hiddenLeaf = new Matrix4().makeScale(0, 0, 0);
  function clearGapSightline(azimuth) {
    if (!gapLeaves.length) return false;
    const dx = Math.sin(azimuth), dz = Math.cos(azimuth);
    let changed = false;
    for (const { mesh, matrices, hidden } of gapLeaves) {
      matrices.forEach((matrix, i) => {
        const x = matrix.elements[12] - model.gap.xM;
        const z = matrix.elements[14] - sceneZ(model.gap.zM);
        const along = x * dx + z * dz;
        const hide = along > 0 && along < 14 && Math.abs(x * dz - z * dx) < 4.5;
        if (hide === hidden[i]) return;
        hidden[i] = hide;
        mesh.setMatrixAt(i, hide ? hiddenLeaf : matrix);
        mesh.instanceMatrix.needsUpdate = true;
        changed = true;
      });
    }
    return changed;
  }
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

  // Keep the colour, outline and trunk-only passes on the same stem joint as the stand.
  // Each InstancedMesh owns and disposes its own Three.js morph texture.
  function copyStemFits(meshes, stems) {
    for (const mesh of meshes) {
      stems.forEach((fit, i) => mesh.setMorphAt(i, fit));
      mesh.morphTexture.needsUpdate = true;
    }
  }

  // category: 'solid', 'ghost' or 'felled' (a preview-felled competitor: a ghost with the fainter felled flag).
  function addTreeBatches(geometry, original, matrices, colours, category, receiveShadow, idBase, isTrunk, stems) {
    if (matrices.length === 0) return;
    if (category === 'ghost' || category === 'felled') {
      const colourMat = ghostColorMaterial(original);
      const colourMesh = addBatch(ghostScene, geometry, colourMat, matrices, colours, 'ghost-colour');
      colourMesh.castShadow = false;
      colourMesh.receiveShadow = false;
      // The ID pass reads the exact same geometry and instanceMatrix buffer (zero geometry mutation, one buffer).
      const idMat = track('material:ghost-id:' + (original.name || original.type), createGhostIdMaterial(original, idBase, isTrunk, false, category === 'felled'));
      const idMesh = new InstancedMesh(geometry, idMat, matrices.length);
      idMesh.instanceMatrix = colourMesh.instanceMatrix;
      idMesh.frustumCulled = false;
      idMesh.raycast = () => {};
      idMesh.castShadow = false;
      idMesh.receiveShadow = false;
      track('mesh:ghost-id', idMesh);
      ghostIdScene.add(idMesh);
      const peek = addTrunkPeek(geometry, idMesh, isTrunk);
      if (stems) copyStemFits([colourMesh, idMesh, peek], stems);
      ghostColorMeshes.push(colourMesh);
      ghostIdMeshes.push(idMesh);
      counts.ghostBatches += 1;
    } else {
      const material = solidMaterial(original);
      const mesh = addBatch(group, geometry, material, matrices, colours, category);
      if (stems) copyStemFits([mesh], stems);
      mesh.castShadow = true;
      mesh.receiveShadow = receiveShadow;
      solidMeshes.push(mesh);
      counts.solidBatches += 1;
      return mesh;
    }
  }

  // Faded copies of the other stand trees: one ghost batch pair per source with room for every candidate, of which only the
  // trees currently in the way (setFaded) are written, packed at the front.
  const fadedEntries = [];
  const fadeableIds = new Set();
  let fadedIds = new Set();
  function addFadedBatches(geometry, original, matrices, colours, ids, idBase, isTrunk, stems) {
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
    if (stems) copyStemFits([colourMesh, idMesh, trunkMesh], stems);
    colourMesh.count = 0;
    idMesh.count = 0;
    colourMesh.visible = false;
    idMesh.visible = false;
    if (trunkMesh) { trunkMesh.count = 0; trunkMesh.visible = false; }
    fadedEntries.push({ colourMesh, idMesh, trunkMesh, ids, matrices, colours, stems });
    for (const id of ids) fadeableIds.add(id);
    counts.fadedBatches += 1;
  }

  const otherIds = new Set((model.others || []).map((t) => t.treeId));
  // Both preview views replace neighbours with solid cuts and hide blockers without drawing ghost copies.
  if (study?.field === 'without') drawnTreeIds.add(study.treeId);
  if (stumpView) {
    for (const tree of model.neighbours) drawnTreeIds.add(tree.treeId);
    for (const id of otherIds) fadeableIds.add(id);
  }
  const categoryOf = (treeId) => (sets.felled.has(treeId) ? 'felled' : sets.solid.has(treeId) ? 'solid' : !stumpView && sets.ghost.has(treeId) ? 'ghost'
    : sets.stump.has(treeId) ? 'stump' : !stumpView && otherIds.has(treeId) ? 'faded' : null);

  // (a) Asset trees from the stand's records: solid, ghost and faded trees all use the one model each stand tree has (the
  // close-up LOD0 model; the stand view no longer ships mid / far tree models).
  const assetGroups = new Map();
  for (const rec of options.assetRecords || []) {
    const category = rec && categoryOf(rec.treeId);
    if (category !== 'solid' && category !== 'ghost' && category !== 'felled' && category !== 'faded') continue;
    // Keep the selected crown in its own batch even if a neighbour shares its asset.
    const showCrown = study?.field === 'space' && study.treeId === rec.treeId;
    const key = category + '|' + rec.speciesId + '|' + rec.variant + (showCrown ? '|crown' : '');
    let g = assetGroups.get(key);
    if (!g) {
      g = { category, showCrown, speciesId: rec.speciesId, variant: rec.variant, records: [] };
      assetGroups.set(key, g);
    }
    g.records.push(rec);
  }
  const tmpMatrix = new Matrix4();
  for (const g of assetGroups.values()) {
    const assetModel = modelFor(g.speciesId, g.variant);
    if (!assetModel || !Array.isArray(assetModel.primitives)) continue;
    // Beech has one wood mesh. Include its upper forks in exact branch picking.
    const branchesInTrunk = bareWood && !assetModel.primitives.some(p => p.node !== 'Trunk' && p.role !== 'foliage');
    // One base ID per group so all primitives (Trunk, Crown branches, Crown foliage) of the same tree share one tree ID.
    let idBase = 0;
    if (g.category === 'ghost' || g.category === 'felled' || g.category === 'faded') {
      idBase = nextGhostTreeId;
      nextGhostTreeId += g.records.length;
    }
    for (const p of assetModel.primitives) {
      // Keep trunk and branch meshes across solid, ghost, draft and blocking trees.
      if (bareWood && !g.showCrown && p.role === 'foliage') continue;
      const matrices = g.records.map((r) => shifted(new Matrix4().fromArray(p.node === 'Trunk' ? r.trunkMatrix : r.crownMatrix), r.treeId));
      if (!model.gap && bareWood && g.category === 'solid' && (p.node !== 'Trunk' || branchesInTrunk)) {
        g.records.forEach((r, k) => addCrownPart(r.treeId, p.geometry, matrices[k]));
      } else if (!model.gap && !bareWood && p.node !== 'Trunk' && g.category !== 'faded') {
        g.records.forEach((r, k) => {
          addCrownSamples(r.treeId, p.geometry, matrices[k]);
          addCrownPart(r.treeId, p.geometry, matrices[k], p.role === 'foliage');
        });
      }
      const colours = g.records.map((r) => {
        if (g.showCrown && p.role === 'foliage') return new Color('#ffe388');
        const c = p.role === 'foliage' ? r.foliageColor : r.barkColor;
        return new Color(c[0], c[1], c[2]);
      });
      const isTrunk = p.node === 'Trunk';
      const stems = isTrunk && g.records[0].stemMorph ? g.records.map((r) => r.stemMorph) : null;
      const geometry = p.geometry;
      if (g.category === 'faded') addFadedBatches(geometry, p.material, matrices, colours, g.records.map((r) => r.treeId), idBase, isTrunk, stems);
      else {
        const mesh = addTreeBatches(geometry, p.material, matrices, colours, g.category, p.role !== 'foliage', idBase, isTrunk, stems);
        if (model.gap && mode === 'D' && p.role === 'foliage' && g.category === 'solid') {
          gapLeaves.push({ mesh, matrices, hidden: [] });
        }
      }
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
    const isCrown = typeof src.name === 'string' && /^crown[:\-]/i.test(src.name);
    if (bareWood && isCrown) continue;
    const buckets = { solid: { m: [], c: [] }, ghost: { m: [], c: [] }, felled: { m: [], c: [] }, stump: { m: [], c: [] }, faded: { m: [], c: [], ids: [] } };
    for (let i = 0; i < src.count; i += 1) {
      const pick = src.userData.lookup[i];
      const category = pick && categoryOf(pick.treeId);
      if (!category) continue;
      src.getMatrixAt(i, tmpMatrix);
      // Trees in the way (faded) are never moved; the inspected trees go to their blown-up places.
      const matrix = category === 'faded' ? tmpMatrix.clone() : shifted(tmpMatrix.clone(), pick.treeId);
      buckets[category].m.push(matrix);
      if (isCrown && (category === 'solid' || category === 'ghost' || category === 'felled')) addCrownPart(pick.treeId, src.geometry, matrix);
      if (src.instanceColor) {
        const c = new Color();
        src.getColorAt(i, c);
        buckets[category].c.push(c);
      }
      if (category === 'faded') buckets.faded.ids.push(pick.treeId);
      else batchTrees[category === 'felled' ? 'ghost' : category].add(pick.treeId);
    }
    for (const category of ['solid', 'ghost', 'felled', 'stump']) {
      const b = buckets[category];
      let idBase = 0;
      if ((category === 'ghost' || category === 'felled') && b.m.length > 0) {
        idBase = nextGhostTreeId;
        nextGhostTreeId += b.m.length;
      }
      addTreeBatches(src.geometry, src.material, b.m, src.instanceColor ? b.c : null, category === 'stump' ? 'solid' : category, src.receiveShadow, idBase, isTrunk);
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
  compositeMaterial.uniforms.uBareWood.value = bareWood;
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
  function rimMaterial(label, colour, opacity = 0.95) {
    const m = track('material:' + label, new LineBasicMaterial({ color: new Color(colour), transparent: true, opacity: 0, depthWrite: false }));
    m.name = 'inspection-' + label;
    fadeIn.push([m, opacity]);
    return m;
  }
  // A dashed line material (the line's geometry needs computeLineDistances()); dash and gap in metres.
  function dashedMaterial(label, colour, opacity, dashM = 0.35, gapM = 0.25) {
    const m = track('material:' + label, new LineDashedMaterial({ color: new Color(colour), dashSize: dashM, gapSize: gapM, transparent: true,
      opacity: 0, depthWrite: false }));
    m.name = 'inspection-' + label;
    fadeIn.push([m, opacity]);
    return m;
  }
  // Floor looks for the clarity roles: potential Crop / Habitat trees (engine candidates) get a bright solid rim with no fill
  // (Wave 2: the same solid unfilled ring as the stand view); large trees a muted dashed rim with a faint fill; ordinary
  // neighbours a grounded bark disc (twice the recorded stem diameter across, with a thin white rim), so the floor and the
  // light map stay clear. One material pair per look, shared by every mark of that look.
  const lookMaterials = new Map();
  function lookMaterialsFor(key) {
    let pair = lookMaterials.get(key);
    if (pair) return pair;
    if (key === 'bark-disc') {
      pair = { fill: floorMaterial('footprint-bark-disc', INSPECT_COLOURS.barkDisc, 0.6), rim: ringMaterialsFor(null).rim };
    } else if (key === 'potentialCrop' || key === 'potentialHabitat') {
      pair = { fill: floorMaterial('footprint-' + key, INSPECT_COLOURS[key], 0), rim: rimMaterial('rim-' + key, INSPECT_COLOURS[key], 1), dashed: false };
    } else {
      const colour = INSPECT_COLOURS[key];
      pair = { fill: floorMaterial('footprint-' + key, colour, 0.06), rim: dashedMaterial('rim-' + key, colour, 0.8), dashed: true };
    }
    lookMaterials.set(key, pair);
    return pair;
  }
  function barkDiscRadiusM(tree) {
    return Math.max(0.3, isNumber(tree.dbhCm) ? tree.dbhCm / 100 : 0);
  }
  // Floor rings coloured by role (baseRingRoleOf / baseRingStyleOf): one fill + rim material pair per style, shared by every
  // ring of that style. options.ringRoleOf(tree, context) may replace the role rule (a later overlay plugs in here).
  const ringRoleOf = typeof options.ringRoleOf === 'function' ? options.ringRoleOf : baseRingRoleOf;
  const ringContext = Object.freeze({
    cropTreeId: model.crop?.treeId,
    competitorRanks: new Map(model.competitors.map((c) => [c.treeId, c.rank])),
  });
  const ringMaterials = new Map(); // style key -> { fill, rim }
  const ringKeys = new Set();
  function ringMaterialsFor(tree) {
    const style = baseRingStyleOf(tree ? ringRoleOf(tree, ringContext) : null);
    if (tree) ringKeys.add(style.key);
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
  // The marks sit at the tree's drawn place (its blown-up place inside the inspection). Crop, Habitat and competitor trees
  // keep their role-coloured crown footprint; potential trees a bright solid ring, large trees a quiet dashed one; ordinary trees a bark disc.
  function addFloorMarks(tree, outer = false) {
    const role = tree.treeId === model.crop.treeId
      ? inspectRoleOf(tree, { ...roleContext, cropTreeId: null, focalDbhCm: null })
      : inspectRoleOf(tree, roleContext);
    const look = role === 'ordinary' && tree.treeId !== model.crop.treeId ? 'bark-disc' : role === 'potentialCrop' || role === 'potentialHabitat' || role === 'large' ? role : null;
    if (look && look !== 'bark-disc') ringKeys.add(look);
    if (look === 'potentialCrop' && tree.treeId !== model.crop.treeId) counts.cropCandidateRings += 1;
    const { fill, rim, dashed } = look ? lookMaterialsFor(look) : ringMaterialsFor(tree);
    const markR = look === 'bark-disc' ? barkDiscRadiusM(tree) : tree.radiusM;
    const at = placeOf(tree);
    const x = at.xM;
    const z = sceneZ(at.zM);
    const disc = new Mesh(track('geometry:footprint', conformedDiscGeometry(x, z, markR, groundAt, D.footprintLiftM, D.footprintSegments)), fill);
    disc.renderOrder = INSPECTION_ORDER.footprint;
    disc.raycast = () => {};
    const ring = new LineLoop(track('geometry:rim', conformedRimGeometry(x, z, markR, groundAt, D.rimLiftM, D.footprintSegments * 2)), rim);
    if (dashed) ring.computeLineDistances();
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
    ...(model.crop ? [{ tree: model.crop, outer: false }] : []),
  ].map((e, i) => {
    const role = ringRoleOf(e.tree, ringContext);
    return { ...e, i, order: ROLE_ORDER[role.role] ?? 0, rank: role.rank || 0 };
  });
  ringEntries.sort((a, b) => (a.order - b.order) || (b.rank - a.rank) || (a.i - b.i));
  // The comparison projects its rings above the foliage so every crossing stays visible.
  if (!preview) for (const e of ringEntries) addFloorMarks(e.tree, e.outer);

  // ---- Inspect Stand clarity marks (2026-12-10) ----
  const clarity = { sleeves: 0, sleevesSkipped: 0, links: 0, trueMarks: 0, previewFelled: 0, lightCells: 0, openedLightCells: 0, shafts: 0 };
  // One upright unit cylinder (base at 0, top at 1) shared by the trunk sleeves and the preview stumps.
  const unitCylinder = track('geometry:clarity-cylinder', new CylinderGeometry(1, 1, 1, 18));
  unitCylinder.translate(0, 0.5, 0);
  // Display only. Keep the cut faces in the opaque scene, separate from draft felling.
  let tallCuts;
  let stumpHeightM = 1;
  const groundCuts = new Group();
  if (stumpView && (!model.gap || model.cutNeighbours) && model.neighbours.length) {
    const cut = track('material:neighbour-cut', new MeshBasicMaterial({ color: '#ffda94' }));
    const bark = track('material:neighbour-bark', new MeshLambertMaterial({ color: '#805437' }));
    const matrices = [];
    for (const tree of model.neighbours) {
      if (tree.treeId === study?.treeId) continue;
      const diameter = stumpDiameterM(tree);
      if (!diameter) continue;
      const r = diameter / 2;
      const at = placeOf(tree);
      const x = at.xM, z = sceneZ(at.zM);
      // Lift just clear of the terrain to avoid flicker on slopes.
      const face = track('geometry:neighbour-cut', conformedDiscGeometry(x, z, r, groundAt, 0.025, 18));
      const disc = new Mesh(face, cut);
      disc.raycast = () => {};
      groundCuts.add(disc);
      matrices.push(new Matrix4().makeScale(r, 1.1, r).setPosition(x, groundAt(x, z) - 0.1, z));
    }
    groundCuts.name = 'ground-stumps';
    group.add(groundCuts);
    if (matrices.length) {
      tallCuts = addBatch(group, unitCylinder, [bark, cut, bark], matrices, null, 'neighbour-stumps');
      tallCuts.name = 'raised-stumps';
    }
  }
  function fadingMaterial(label, MaterialType, params, fullOpacity) {
    const m = track('material:' + label, new MaterialType({ ...params, transparent: true, opacity: 0 }));
    m.name = 'inspection-' + label;
    fadeIn.push([m, fullOpacity]);
    return m;
  }
  function addLine(points, material, renderOrder, loop = false) {
    const g = track('geometry:clarity-line', new BufferGeometry());
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    const line = loop ? new LineLoop(g, material) : new Line(g, material);
    if (material.isLineDashedMaterial) line.computeLineDistances();
    line.renderOrder = renderOrder;
    line.raycast = () => {};
    group.add(line);
    return line;
  }
  // A ground-hugging line from (x0, z0) to (x1, z1) in scene coordinates, lifted `lift` metres above the drawn ground.
  function groundLinePoints(x0, z0, x1, z1, lift, steps = 16) {
    const pts = [];
    for (let i = 0; i <= steps; i += 1) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const z = z0 + ((z1 - z0) * i) / steps;
      pts.push(x, groundAt(x, z) + lift, z);
    }
    return pts;
  }

  // (a) True positions: a faint small ring at each moved tree's true stem place and a thin tether to where it is drawn.
  const trueRingMaterial = rimMaterial('true-position', INSPECT_COLOURS.trueMark, 0.55);
  const trueTetherMaterial = rimMaterial('true-tether', INSPECT_COLOURS.trueMark, 0.3);
  for (const [treeId, p] of placements) {
    if (treeId === model.crop.treeId || !(p.movedM > 0.05)) continue;
    const tx = p.trueXM;
    const tz = sceneZ(p.trueZM);
    const ring = new LineLoop(track('geometry:true-ring', conformedRimGeometry(tx, tz, 0.22, groundAt, D.rimLiftM, 20)), trueRingMaterial);
    ring.renderOrder = INSPECTION_ORDER.trueMark;
    ring.raycast = () => {};
    group.add(ring);
    addLine(groundLinePoints(tx, tz, p.xM, sceneZ(p.zM), D.rimLiftM, 8), trueTetherMaterial, INSPECTION_ORDER.trueMark);
    clarity.trueMarks += 1;
  }

  // (b) Rivals: strength-tinted bare lower trunk (ground to the recorded crown base) and a subtle floor line to the Crop Tree;
  // a preview-felled rival instead gets a stump, a dashed freed-crown ring and a faint warm disc where its crown was.
  const strengthMaterials = new Map();
  function strengthMaterialsFor(strength) {
    let pair = strengthMaterials.get(strength);
    if (!pair) {
      const c = RIVAL_CODING[strength];
      const key = strength.toLowerCase();
      pair = {
        sleeve: fadingMaterial('sleeve-' + key, MeshLambertMaterial, { color: new Color(c.colour) }, 1),
        link: c.linkDashed ? dashedMaterial('link-' + key, c.colour, c.linkOpacity, 0.5, 0.35) : rimMaterial('link-' + key, c.colour, c.linkOpacity),
      };
      strengthMaterials.set(strength, pair);
    }
    return pair;
  }
  const stumpMaterial = fadingMaterial('preview-stump', MeshLambertMaterial, { color: new Color(INSPECT_COLOURS.stumpTop) }, 1);
  const freedRimMaterial = dashedMaterial('freed-crown', INSPECT_COLOURS.freed, 0.9, 0.4, 0.3);
  const freedFillMaterial = floorMaterial('freed-crown-fill', INSPECT_COLOURS.freed, 0.12);
  const cropAt = placeOf(model.crop || model.gap);
  const cropSceneZ = sceneZ(cropAt.zM);
  if (!study) for (const c of model.competitors) {
    const t = c.tree;
    const at = placeOf(t);
    const x = at.xM;
    const z = sceneZ(at.zM);
    const g = groundAt(x, z);
    if (sets.felled.has(c.treeId)) {
      const r = Math.max(0.1, isNumber(t.dbhCm) ? t.dbhCm / 200 : 0.15);
      const stump = new Mesh(unitCylinder, stumpMaterial);
      stump.scale.set(r, 0.45, r);
      stump.position.set(x, g - 0.02, z);
      stump.renderOrder = INSPECTION_ORDER.stump;
      stump.raycast = () => {};
      const freed = new LineLoop(track('geometry:freed-crown', conformedRimGeometry(x, z, t.radiusM, groundAt, D.rimLiftM + 0.03, D.footprintSegments * 2)), freedRimMaterial);
      freed.computeLineDistances();
      freed.renderOrder = INSPECTION_ORDER.rim;
      freed.raycast = () => {};
      const fill = new Mesh(track('geometry:freed-crown-fill', conformedDiscGeometry(x, z, t.radiusM, groundAt, D.footprintLiftM + 0.01, D.footprintSegments)), freedFillMaterial);
      fill.renderOrder = INSPECTION_ORDER.rim;
      fill.raycast = () => {};
      if (preview) group.add(stump); else group.add(stump, freed, fill);
      ringKeys.add('freed');
      clarity.previewFelled += 1;
      continue;
    }
    const mats = strengthMaterialsFor(rivalStrengthOf(c));
    if (isNumber(t.crownBaseM) && t.crownBaseM > 0) {
      const r = Math.max(0.1, (isNumber(t.dbhCm) ? t.dbhCm / 200 : 0.1) * 1.18);
      const sleeve = new Mesh(unitCylinder, mats.sleeve);
      sleeve.scale.set(r, t.crownBaseM, r);
      sleeve.position.set(x, g - 0.02, z);
      sleeve.renderOrder = INSPECTION_ORDER.sleeve;
      sleeve.raycast = () => {};
      group.add(sleeve);
      clarity.sleeves += 1;
    } else {
      clarity.sleevesSkipped += 1; // no recorded crown base: no bare-trunk height is invented
    }
    addLine(groundLinePoints(x, z, cropAt.xM, cropSceneZ, D.rimLiftM + 0.02), mats.link, INSPECTION_ORDER.link);
    clarity.links += 1;
  }

  // (c) Floor light map: the engine's light cells draped on the drawn ground under the patch, each in the page's own colour
  // and opacity for its light index. The cells move with the blow-up by the same continuous spread as the trees (corners
  // beyond the radius stay put), so each tree keeps standing on its own cell.
  function lightPointOf(xm, zm) {
    return blowUpPoint(xm, zm, model.crop, blowUpEdges);
  }
  function cellPointsOf(cell, lift) {
    return cell.polygon.map((p) => {
      const q = lightPointOf(p.xm, p.zm);
      const sz = sceneZ(q.zM);
      return [q.xM, groundAt(q.xM, sz) + lift, sz];
    });
  }
  // One lookup per triangle lets a floor click select exactly the cell that was drawn.
  const studyFaces = [];
  const lightGroup = new Group();
  lightGroup.name = 'inspection-light';
  const shaftGroup = new Group();
  shaftGroup.name = 'inspection-sun-shafts';
  group.add(lightGroup, shaftGroup);
  if (lightCells.length > 0) {
    const pos = [];
    const col = [];
    const tmp = new Color();
    for (const cell of lightCells) {
      const pts = cellPointsOf(cell, LIGHT_DISPLAY.liftM);
      tmp.set(cell.colour);
      for (let i = 1; i < pts.length - 1; i += 1) {
        if (study) studyFaces.push(cell);
        for (const p of [pts[0], pts[i], pts[i + 1]]) {
          pos.push(p[0], p[1], p[2]);
          col.push(tmp.r, tmp.g, tmp.b, cell.opacity);
        }
      }
      clarity.lightCells += 1;
    }
    const lg = track('geometry:light-map', new BufferGeometry());
    lg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    lg.setAttribute('color', new Float32BufferAttribute(col, 4));
    const lm = fadingMaterial('light-map', MeshBasicMaterial, { vertexColors: true, depthWrite: false, side: DoubleSide, polygonOffset: true,
      polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, 1);
    const lightMesh = new Mesh(lg, lm);
    lightMesh.name = 'inspection-light-map';
    lightMesh.renderOrder = INSPECTION_ORDER.light;
    if (!study) lightMesh.raycast = () => {};
    lightGroup.add(lightMesh);
  }
  if (!study && lightCells.length > 0) {
    // Opened-light cue (presentation preview only): the engine cells under a preview-felled rival's crown are outlined.
    const openedMaterial = rimMaterial('opened-light', INSPECT_COLOURS.opened, 0.95);
    for (const c of model.competitors) {
      if (!sets.felled.has(c.treeId)) continue;
      for (const cell of cellsUnderCrown(lightCells, c.tree)) {
        const outline = new LineLoop(track('geometry:opened-light', new BufferGeometry()), openedMaterial);
        outline.geometry.setAttribute('position', new Float32BufferAttribute(cellPointsOf(cell, LIGHT_DISPLAY.openedLiftM).flat(), 3));
        outline.renderOrder = INSPECTION_ORDER.rim;
        outline.raycast = () => {};
        lightGroup.add(outline);
        clarity.openedLightCells += 1;
      }
    }

    // (d) Sun shafts: soft beams leaning towards the stand's sun, standing on the brightest engine cells of the patch (beam
    // strength = the cell's engine light index) and, brighter, on the gap each preview-felled rival would open.
    const shaftGeometry = track('geometry:sun-shaft', new CylinderGeometry(1, 1, 1, 18, 1, true));
    shaftGeometry.translate(0, 0.5, 0);
    const sp = shaftGeometry.getAttribute('position');
    const fadeUp = [];
    for (let i = 0; i < sp.count; i += 1) fadeUp.push(1, 1, 1, 1 - sp.getY(i)); // brightest at the floor, gone at the top
    shaftGeometry.setAttribute('color', new Float32BufferAttribute(fadeUp, 4));
    const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(SUN_TOWARDS.x, SUN_TOWARDS.y, SUN_TOWARDS.z).normalize());
    function addShaft(xM, zM, radiusM, opacity, label) {
      const m = fadingMaterial('sun-shaft-' + label, MeshBasicMaterial, { color: new Color(INSPECT_COLOURS.shaft), vertexColors: true,
        depthWrite: false, side: DoubleSide, blending: AdditiveBlending }, opacity);
      const shaft = new Mesh(shaftGeometry, m);
      const z = sceneZ(zM);
      shaft.position.set(xM, groundAt(xM, z), z);
      shaft.quaternion.copy(tilt);
      shaft.scale.set(radiusM, SUN_SHAFTS.lengthM, radiusM);
      shaft.renderOrder = INSPECTION_ORDER.shaft;
      shaft.raycast = () => {};
      shaftGroup.add(shaft);
      clarity.shafts += 1;
    }
    for (const cell of brightestCells(lightCells, SUN_SHAFTS.count)) {
      const centre = lightPointOf(cell.centreXM, cell.centreZM);
      const reach = Math.max(...cell.polygon.map((p) => Math.hypot(p.xm - cell.centreXM, p.zm - cell.centreZM)));
      const spread = Math.hypot(centre.xM - model.crop.xM, centre.zM - model.crop.zM) / Math.max(1e-6, Math.hypot(cell.centreXM - model.crop.xM, cell.centreZM - model.crop.zM));
      const radiusM = Math.max(SUN_SHAFTS.minRadiusM, reach * SUN_SHAFTS.cellRadiusShare * (Number.isFinite(spread) && spread > 0 ? spread : 1));
      addShaft(centre.xM, centre.zM, radiusM, SUN_SHAFTS.opacity * Math.min(1, Math.max(0, cell.lightIndex)), 'cell');
    }
    for (const c of model.competitors) {
      if (!sets.felled.has(c.treeId)) continue;
      const at = placeOf(c.tree);
      addShaft(at.xM, at.zM, Math.max(SUN_SHAFTS.minRadiusM, c.tree.radiusM * 0.6), SUN_SHAFTS.felledOpacity, 'felled');
    }
  }

  function syncLight() {
    lightGroup.visible = (study || lightMode !== 'off') && lightCells.length > 0;
    shaftGroup.visible = !study && lightMode === 'shafts' && lightCells.length > 0;
  }
  syncLight();

  // ---- What the screen overlay needs (pure data, scene coordinates of the drawn places) ----
  const conifer = (t) => /spruce|pine|larch|fir\b|cedar|hemlock/i.test(String(t.speciesId || '') + ' ' + String(t.speciesLabel || ''));
  const overlayList = [];
  function addOverlayItem(tree, role, outer, extra = {}) {
    const at = placeOf(tree);
    const x = at.xM;
    const z = sceneZ(at.zM);
    overlayList.push(Object.freeze({
      treeId: tree.treeId, label: tree.label, speciesLabel: tree.speciesLabel, role, outer,
      x, y: groundAt(x, z), z, heightM: tree.heightM, crownBaseM: tree.crownBaseM ?? drawnBases.get(tree.treeId), radiusM: tree.radiusM, dbhCm: tree.dbhCm,
      modelJoint: tree.crownBaseM == null && drawnBases.has(tree.treeId),
      floor: preview ? Array.from({ length: 48 }, (_, i) => {
        const a = i * Math.PI / 24;
        const u = x + tree.radiusM * Math.cos(a), v = z + tree.radiusM * Math.sin(a);
        return [u, groundAt(u, v) + D.rimLiftM, v];
      }) : null,
      conifer: conifer(tree), candidate: candidateGlyphOf(tree.treeId, roleContext),
      // A selected Crop / Habitat Tree keeps its identity whatever its role here (a selected Crop Tree can be ranked 1-5).
      selected: tree.isCrop === true ? '◆' : tree.isHabitat === true ? '⬢' : '',
      crownPoints: crownSamples.has(tree.treeId) ? Object.freeze(crownSamples.get(tree.treeId).slice()) : null,
      crownMesh: crownParts.has(tree.treeId) ? Object.freeze(crownParts.get(tree.treeId).slice()) : null,
      lightRange: lightRangeOf(cellsUnderCrown(lightCells, tree)),
      rank: null, strength: null, sharePercent: null, felled: false, overtopM: null, ...extra,
    }));
  }
  if (model.crop) addOverlayItem(model.crop, 'focal', false);
  for (const c of model.competitors) {
    addOverlayItem(c.tree, 'rival', false, { rank: c.rank, strength: rivalStrengthOf(c), sharePercent: isNumber(c.sharePercent) ? c.sharePercent : null,
      felled: sets.felled.has(c.treeId), overtopM: c.tree.heightM - model.crop.heightM });
  }
  for (const t of model.neighbours) addOverlayItem(t, inspectRoleOf(t, roleContext), false);
  for (const t of model.ringTrees || []) {
    const role = inspectRoleOf(t, roleContext);
    if (role === 'crop' || role === 'habitat' || (preview && candidateGlyphOf(t.treeId, roleContext))) addOverlayItem(t, role, true); // selected trees just beyond: marker only
  }
  Object.freeze(overlayList);

  // The stand's own copies of every tree this layer draws are hidden while it is attached (adapter), so at progress 0 the
  // see-through copies are fully opaque (the stand as it was) and fade to the chosen strength with the inspection.
  function applyGhostOpacity() {
    const clamp01 = (v) => Math.min(1, Math.max(0, Number(v.toFixed(4))));
    const target = clamp01(GHOST_OPACITY[ghostStrength] * (preview ? 0.66 : 1) - ghostOffset);
    const opacity = target * progress + (1 - progress); // exactly the ghost strength once arrived
    compositeMaterial.opacity = opacity;
    compositeMaterial.uniforms.uProgress.value = progress;
    compositeMaterial.uniforms.uGhostOpacity.value = target;
    compositeMaterial.uniforms.uEdgeOpacity.value = clamp01((preview ? 0.39 : GHOST_EDGE.edgeOpacity[ghostStrength]) - ghostOffset);
  }

  // Shows faded copies of exactly the given other trees (those in the way), packed at the front of each batch. Returns the
  // ids now drawn faded (trees this layer has no copy of are left out, so the stand keeps drawing them).
  const tmpColour = new Color();
  function setFaded(ids) {
    if (tracker.disposed) return new Set();
    const wanted = ids instanceof Set ? ids : new Set(ids || []);
    const shown = new Set();
    if (stumpView) for (const id of wanted) if (fadeableIds.has(id)) shown.add(id);
    for (const e of fadedEntries) {
      let n = 0;
      const stems = e.stems ? [] : null;
      for (let i = 0; i < e.ids.length; i += 1) {
        if (!wanted.has(e.ids[i])) continue;
        e.colourMesh.setMatrixAt(n, e.matrices[i]);
        if (e.colours) e.colourMesh.setColorAt(n, tmpColour.copy(e.colours[i]));
        if (stems) stems.push(e.stems[i]);
        shown.add(e.ids[i]);
        n += 1;
      }
      if (stems && n) copyStemFits([e.colourMesh, e.idMesh, e.trunkMesh], stems);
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

  function updatePreview(settings) {
    if (!settings) return;
    const u = compositeMaterial.uniforms;
    if (stumpView) {
      const stumps = settings.showStumps !== false;
      const height = settings.stumpHeightM ?? 1;
      groundCuts.visible = stumps && height === 0;
      if (tallCuts) {
        tallCuts.visible = stumps && height > 0;
        if (tallCuts.visible && height !== stumpHeightM) {
          // Scale only the vertical axis of each upright cylinder. Its base stays 10 cm below terrain.
          for (let i = 0; i < tallCuts.count; i++) {
            tallCuts.getMatrixAt(i, tmpMatrix);
            tmpMatrix.elements[5] = height + 0.1;
            tallCuts.setMatrixAt(i, tmpMatrix);
          }
          tallCuts.instanceMatrix.needsUpdate = true;
          stumpHeightM = height;
        }
      }
      u.uFarEdge.value = 0.32;
    }
    if (bareWood) return;
    // Keep the existing ivory treatment for draft-felled rivals in Under Canopy.
    u.uOutline.value = 1;
    u.uOutsideThreshold.value = 0.9;
    u.uCrownRadiusPx.value = 0.75;
    u.uTrunkRadiusPx.value = 1.0;
    u.uStemColor.value.set('#f2e3bf');
    u.uStemMix.value = 0.9;
    u.uStemAlpha.value = 0.46;
  }
  updatePreview(preview);
  syncCompositeVisibility();
  setProgress(0);

  return {
    group,
    ghostScene,
    ghostIdScene,
    ghostTrunkScene,
    renderOffscreen,
    updatePreview,
    clearGapSightline,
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
    get ghostOffset() { return ghostOffset; },
    // The see-through opacities in use once arrived (display diagnostics for the page checks).
    get ghostOpacity() {
      return Object.freeze({ interior: compositeMaterial.uniforms.uGhostOpacity.value, edge: compositeMaterial.uniforms.uEdgeOpacity.value });
    },
    // Settings: a new Stand Inspection contrast while the inspection is open (live, no rebuild).
    setGhostOffset(offset) {
      if (tracker.disposed || !Number.isFinite(offset)) return false;
      ghostOffset = offset;
      applyGhostOpacity();
      return true;
    },
    setFaded,
    // Every tree id this layer draws a copy of (solid, ghost, stump, and the other trees currently faded): the stand hides
    // its own copies of exactly these.
    coveredTreeIds() {
      return new Set([...drawnTreeIds, ...batchTrees.stump, ...fadedIds]);
    },
    // Inspect Stand clarity: the blow-up in use, the scene shift of a moved tree ({ dx, dy, dz } or null), the light mode
    // (Off / Light Map / Light + Sun Shafts), and the per-tree data the screen overlay draws from.
    get blowUp() { return blowUp; },
    shiftOf(treeId) { return shifts.get(treeId) || null; },
    get lightMode() { return lightMode; },
    get lightAvailable() { return lightCells.length > 0; },
    studyCellAt(raycaster) {
      if (!studyFaces.length) return null;
      const hit = raycaster.intersectObject(lightGroup, true)[0];
      return hit ? studyFaces[hit.faceIndex] : null;
    },
    setLightMode(mode) {
      if (tracker.disposed || !LIGHT_MODES.includes(mode)) return false;
      lightMode = mode;
      syncLight();
      return true;
    },
    ringKeys: Object.freeze([...ringKeys]),
    overlayItems() { return overlayList; },
    get disposed() { return tracker.disposed; },
    stats() {
      return { ...counts, fadedTrees: fadedIds.size, fadeableTrees: fadeableIds.size, ghostStrength, progress, liveResources: tracker.size, disposed: tracker.disposed,
        released: tracker.releasedLabels().length, failedReleases: tracker.failedReleases,
        clarity: { ...clarity, blowUp, movedTrees: shifts.size, lightMode, lightVisible: lightGroup.visible, shaftsVisible: shaftGroup.visible,
          felledPreview: [...sets.felled] } };
    },
    dispose() {
      colorRT = null;
      idRT = null;
      trunkRT = null;
      return tracker.disposeAll();
    },
  };
}

// ---- 4. The Inspect Stand screen overlay and its controls (2026-12-10) ---------------------------------------------------
// The crown rims, crown markers, overtopping callouts, tags and the hover readout are one SVG layer over the stand canvas,
// rebuilt from the layer's overlayItems() for every drawn frame (a few dozen shapes). Only SVG presentation attributes are
// used (stroke, fill, dash), never style attributes or style sheets, so the page's Content-Security-Policy (style-src
// 'self') is kept; the controls reuse the page's own inspection-bar classes.

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function px(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}

// Crown silhouettes on screen. The crown is a solid in the scene: the drawn crown's own sample points (asset trees) or, from
// the recorded size, a cone (conifers: apex at the recorded height over a ring at the crown base) or an ellipsoid
// (broadleaves: from crown base to height, crown radius across). Its outline from any camera angle is the convex hull of
// those points in the view, so a rim stays a crown outline overhead (a ring) as well as from the side.
const SILHOUETTE_RING = 16;
function crownSolidPoints(it) {
  if (Array.isArray(it.crownPoints) && it.crownPoints.length >= 9) return it.crownPoints;
  const pts = [];
  if (!isNumber(it.heightM) || !isNumber(it.radiusM)) return pts;
  const top = it.y + it.heightM;
  const base = it.y + clamp(isNumber(it.crownBaseM) ? it.crownBaseM : 0, 0, it.heightM);
  const r = Math.max(0.05, it.radiusM);
  const ring = (y, rr) => {
    for (let i = 0; i < SILHOUETTE_RING; i += 1) {
      const a = (i / SILHOUETTE_RING) * Math.PI * 2;
      pts.push(it.x + Math.cos(a) * rr, y, it.z + Math.sin(a) * rr);
    }
  };
  if (it.conifer) {
    pts.push(it.x, top, it.z);
    ring(base, r);
    ring(Math.max(it.y, base - 0.2 * r), 0.6 * r); // the rounded underside of the lowest whorl
  } else {
    const mid = (top + base) / 2;
    const half = Math.max(0.05, (top - base) / 2);
    pts.push(it.x, top, it.z, it.x, base, it.z);
    for (const lat of [-60, -30, 0, 30, 60]) {
      const a = (lat * Math.PI) / 180;
      ring(mid + Math.sin(a) * half, Math.cos(a) * r);
    }
  }
  return pts;
}
function convexHull(points) {
  const p = points.slice().sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return half(p).concat(half(p.slice().reverse()));
}
// { hull ([[x, y], ...] in view pixels), depth (of the crown middle), cx, cy } for one overlay item.
export function crownSilhouetteOf(it, project) {
  const pts = crownSolidPoints(it);
  const screen = [];
  for (let i = 0; i + 2 < pts.length; i += 3) {
    const p = project(pts[i], pts[i + 1], pts[i + 2]);
    screen.push([p.x, p.y]);
  }
  const hull = convexHull(screen);
  const midY = it.y + ((isNumber(it.crownBaseM) ? it.crownBaseM : 0) + (isNumber(it.heightM) ? it.heightM : 0)) / 2;
  const mid = project(it.x, midY, it.z);
  return { hull, depth: isNumber(mid.depth) ? mid.depth : 0, cx: mid.x, cy: mid.y };
}
// What picking (nearestTreeAt) meets the pointer's line of sight against, in scene metres, or null. Every shape has a kind
// and an axis ([[x, y, z], [x, y, z]]: bottom and top of its middle line, used only for the pointer slack):
//   - 'mesh' { parts }: the drawn crown's own triangles (it.crownMesh from the inspection layer: [{ geometry, matrix }], each
//     crown primitive with the instance matrix it is drawn with; asset crowns and the stand's procedural crowns);
//   - 'hull' { points }: only sample points given (it.crownPoints, no mesh): their convex hull, whose outline is the rim;
//   - from the recorded size, the solid the rim outlines: a conifer is a cone from the crown base up to its top ('frustum'
//     narrowing to 0), a broadleaf an 'ellipsoid' from crown base to top with the crown radius across.
export function crownShapeOf(it) {
  const points = Array.isArray(it.crownPoints) && it.crownPoints.length >= 9 ? it.crownPoints : null;
  const parts = Array.isArray(it.crownMesh) ? it.crownMesh.filter((p) => p && p.geometry && p.matrix) : [];
  const sized = isNumber(it.heightM) && isNumber(it.radiusM) && isNumber(it.x) && isNumber(it.y) && isNumber(it.z);
  const top = sized ? it.y + it.heightM : 0;
  const base = sized ? it.y + clamp(isNumber(it.crownBaseM) ? it.crownBaseM : 0, 0, it.heightM) : 0;
  let axis = sized ? [[it.x, base, it.z], [it.x, top, it.z]] : null;
  if (points) axis = axisOfPoints(points) || axis;
  if (!axis) return null;
  if (parts.length > 0) return Object.freeze({ kind: 'mesh', parts, axis });
  if (points) return Object.freeze({ kind: 'hull', points, axis });
  if (!sized) return null;
  const r = Math.max(0.05, it.radiusM);
  if (it.conifer) return top > base ? Object.freeze({ kind: 'frustum', x: it.x, z: it.z, y0: base, r0: r, y1: top, r1: 0, axis }) : null;
  return Object.freeze({ kind: 'ellipsoid', centre: [it.x, (top + base) / 2, it.z], radii: [r, Math.max(0.05, (top - base) / 2), r], axis });
}
// The middle line of a set of sample points: their mean x / z, from the lowest to the highest point.
function axisOfPoints(points) {
  let yLo = Infinity;
  let yHi = -Infinity;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i + 2 < points.length; i += 3) {
    yLo = Math.min(yLo, points[i + 1]);
    yHi = Math.max(yHi, points[i + 1]);
    sx += points[i];
    sz += points[i + 2];
  }
  const n = Math.floor(points.length / 3);
  if (!isNumber(yLo) || !isNumber(yHi) || !isNumber(sx) || !isNumber(sz)) return null;
  return [[sx / n, yLo, sz / n], [sx / n, yHi, sz / n]];
}
// The bare stem: an upright cylinder of the recorded DBH from the ground to the crown base.
function stemShapeOf(it) {
  const top = isNumber(it.crownBaseM) ? it.crownBaseM : 0;
  if (!(top > 0) || !isNumber(it.x) || !isNumber(it.y) || !isNumber(it.z)) return null;
  const r = Math.max(0.05, (isNumber(it.dbhCm) ? it.dbhCm : 30) / 200);
  return Object.freeze({ kind: 'frustum', x: it.x, z: it.z, y0: it.y, r0: r, y1: it.y + top, r1: r, axis: [[it.x, it.y, it.z], [it.x, it.y + top, it.z]] });
}
// Trees the inspection draws solid; only these can take a Preview Fell click (see nearestTreeAt).
const SOLID_ROLES = new Set(['focal', 'rival', 'crop']);

// Crown-top markers. Selected Crop Trees always show a solid gold diamond (larger for the inspected one) and Habitat Trees a
// green hexagon; potential trees a small hollow muted glyph. Ordinary and large trees have none (their floor mark is enough).
function markerOf(role) {
  if (role === 'focal') return { kind: 'crop', size: 7.5, fill: INSPECT_COLOURS.crop, stroke: '#1a1507', opacity: 1 };
  if (role === 'crop') return { kind: 'crop', size: 6, fill: INSPECT_COLOURS.crop, stroke: '#1a1507', opacity: 1 };
  if (role === 'habitat') return { kind: 'habitat', size: 6, fill: INSPECT_COLOURS.habitat, stroke: '#0e2214', opacity: 1 };
  if (role === 'potentialCrop') return { kind: 'potentialCrop', size: 4.5, fill: 'none', stroke: INSPECT_COLOURS.potentialCrop, opacity: 0.7 };
  if (role === 'potentialHabitat') return { kind: 'potentialHabitat', size: 4.5, fill: 'none', stroke: INSPECT_COLOURS.potentialHabitat, opacity: 0.7 };
  return null;
}
function markerShape(mk, x, y) {
  const s = mk.size;
  let pts;
  if (mk.kind === 'crop' || mk.kind === 'potentialCrop') {
    pts = [[x, y - s], [x + s, y], [x, y + s], [x - s, y]];
  } else {
    pts = [];
    for (let i = 0; i < 6; i += 1) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      pts.push([x + Math.cos(a) * s, y + Math.sin(a) * s]);
    }
  }
  const points = pts.map(([a, b]) => px(a) + ',' + px(b)).join(' ');
  return '<polygon points="' + points + '" fill="' + mk.fill + '" stroke="' + mk.stroke + '" stroke-width="1.6" opacity="' + mk.opacity +
    '" data-marker="' + mk.kind + '"/>';
}

const ROLE_WORDS = Object.freeze({
  focal: 'Inspected tree', crop: 'Selected Crop Tree', habitat: 'Selected Habitat Tree',
  potentialCrop: 'Potential Crop Tree (engine candidate)', potentialHabitat: 'Potential Habitat Tree (engine candidate)',
  large: 'Large neighbour', ordinary: 'Neighbour',
});

// The hover readout lines for one overlay item (recorded values only; the light is the range of the engine cell values).
export function inspectReadoutLines(item, lightAvailable) {
  if (!item) return [];
  const fixed1 = (v) => (isNumber(v) ? v.toFixed(1) : '–');
  const selectedWord = item.selected === '◆' ? ' · ' + ROLE_WORDS.crop : item.selected === '⬢' ? ' · ' + ROLE_WORDS.habitat : '';
  const role = item.role === 'rival' ? 'Rival ' + item.rank + ' · ' + item.strength + selectedWord :
    item.role === 'focal' ? ROLE_WORDS.focal + selectedWord : ROLE_WORDS[item.role] || 'Tree';
  const lines = [(item.label || item.treeId) + (item.speciesLabel ? ' · ' + item.speciesLabel : '') + ' · ' + role];
  lines.push('DBH ' + (isNumber(item.dbhCm) ? Math.round(item.dbhCm) : '–') + ' cm · height ' + fixed1(item.heightM) + ' m · crown radius ' +
    fixed1(item.radiusM) + (item.modelJoint ? ' m · model joint ' : ' m · crown base ') + fixed1(item.crownBaseM) + ' m');
  if (item.role === 'rival') {
    if (item.felled) {
      lines.push('Preview Fell: in the Fell draft only. Nothing is cut and time does not move.');
    } else {
      const share = isNumber(item.sharePercent) ? 'Crowding share ' + Math.round(item.sharePercent) + '% (' + item.strength + ')' : 'Rank ' + item.rank + ' (' + item.strength + ')';
      const dh = isNumber(item.overtopM) ? (item.overtopM > 0 ? '+' + item.overtopM.toFixed(1) + ' m taller than' : Math.abs(item.overtopM).toFixed(1) + ' m below')
        + ' the inspected tree' : '';
      lines.push(share + (dh ? ' · ' + dh : ''));
    }
  }
  if (item.lightRange) {
    const r = item.lightRange;
    lines.push('Floor light under the crown: ' + r.min.toFixed(2) + (r.max > r.min ? '–' + r.max.toFixed(2) : '') + ' (engine light index, ' +
      r.cells + (r.cells === 1 ? ' cell' : ' cells') + ')');
  } else if (!lightAvailable) {
    lines.push('Floor light: no engine light cells in this view');
  }
  return lines;
}

function pillMarkup(t, spec, strength, hovered) {
  const h = spec.h;
  const stroke = hovered ? '#ffffff' : spec.colour;
  const coding = RIVAL_CODING[strength] || RIVAL_CODING.Low;
  const out = ['<g data-tag="' + escapeXml(t.id) + '" data-kind="pill">'];
  out.push('<rect x="' + px(t.left) + '" y="' + px(t.top) + '" width="' + spec.w + '" height="' + h + '" rx="' + h / 2 + '" fill="' +
    (spec.felled ? '#42200e' : '#0d1916') + '" fill-opacity="0.94" stroke="' + stroke + '" stroke-width="' + (hovered ? 2 : strength === 'Strong' ? 1.6 : 1.1) + '"/>');
  // Ring dial round the rank: full ring Strong, half Moderate, quarter Low (a felled rival: dashed green ring).
  const cx = t.left + 11;
  const cy = t.top + h / 2;
  const r = 7;
  out.push('<circle cx="' + px(cx) + '" cy="' + px(cy) + '" r="' + r + '" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2.4"/>');
  if (spec.felled) {
    out.push('<circle cx="' + px(cx) + '" cy="' + px(cy) + '" r="' + r + '" fill="none" stroke="' + INSPECT_COLOURS.habitat + '" stroke-width="2" stroke-dasharray="3 2.5"/>');
  } else if (coding.dialTurn >= 1) {
    out.push('<circle cx="' + px(cx) + '" cy="' + px(cy) + '" r="' + r + '" fill="none" stroke="' + spec.colour + '" stroke-width="2.8" data-dial="1"/>');
  } else {
    const a = -Math.PI / 2 + coding.dialTurn * Math.PI * 2;
    out.push('<path d="M' + px(cx) + ' ' + px(cy - r) + ' A' + r + ' ' + r + ' 0 0 1 ' + px(cx + Math.cos(a) * r) + ' ' + px(cy + Math.sin(a) * r) +
      '" fill="none" stroke="' + spec.colour + '" stroke-width="2.8" stroke-linecap="round" data-dial="' + coding.dialTurn + '"/>');
  }
  out.push('<text x="' + px(cx) + '" y="' + px(cy + 3.5) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff" font-family="system-ui, sans-serif">' +
    spec.rank + '</text>');
  out.push('<text x="' + px(t.left + TAG_LAYOUT.dialPx + 5) + '" y="' + px(cy + 4) + '" font-size="11" font-weight="700" fill="' + (spec.felled ? '#ffd0b0' : '#eef3e6') +
    '" font-family="system-ui, sans-serif">' + escapeXml(spec.body) + '</text></g>');
  return out.join('');
}

function chipMarkup(t, spec, hovered) {
  const h = spec.h;
  return '<g data-tag="' + escapeXml(t.id) + '" data-kind="chip"><rect x="' + px(t.left) + '" y="' + px(t.top) + '" width="' + spec.w + '" height="' + h + '" rx="' +
    h / 2 + '" fill="#0d1916" fill-opacity="0.88" stroke="' + (hovered ? '#ffffff' : spec.colour) + '" stroke-width="' + (hovered ? 1.8 : 1) + '"' +
    (spec.dashed && !hovered ? ' stroke-dasharray="3 2.5"' : '') + '/><text x="' + px(t.left + spec.w / 2) + '" y="' + px(t.top + h / 2 + 3.8) +
    '" text-anchor="middle" font-size="10.5" font-weight="600" fill="' + spec.colour + '" font-family="system-ui, sans-serif">' + escapeXml(spec.text) + '</text></g>';
}

// Whether one overlay item gets its tag this frame. Ranked mode: the Crop Tree and its ranked 1-5 competitors only. Both
// modes: the hovered tree, and every preview-felled rival (so a ticked rival never loses its label). Any other tree, however
// many stand round the Crop Tree, is tagged only while it is hovered.
export function tagShownFor(item, tagMode, hovered) {
  if (!item) return false;
  if (hovered) return true;
  if (item.role === 'rival' && item.felled) return true;
  return tagMode === 'ranked' && RANKED_TAG_ROLES.includes(item.role);
}

// Floor disc radius (metres) a neighbour is hovered on: its bark disc (twice the recorded stem diameter across, at least
// 0.3 m: the same rule as the drawn ordinary-tree disc) for an ordinary tree, its drawn crown footprint for the quiet
// potential / large / selected trees (whose floor mark is that footprint).
export function hoverDiscRadiusM(item) {
  if (item && item.role !== 'ordinary' && isNumber(item.radiusM) && item.radiusM > 0) return item.radiusM;
  return Math.max(0.3, item && isNumber(item.dbhCm) ? item.dbhCm / 100 : 0);
}

const HOVER_DISC_POINTS = 24;
// A neighbour's hover / pick target: only its floor disc, projected to view pixels (no crown, no stem shape), with the depth
// of the disc centre (normalised device z when the projection gives one, else the far plane), so any solid crown nearer the
// camera under the pointer still wins.
function floorDiscTargetOf(it, project) {
  const r = hoverDiscRadiusM(it);
  const y = it.y + INSPECTION_DISPLAY.footprintLiftM;
  const hull = [];
  for (let i = 0; i < HOVER_DISC_POINTS; i += 1) {
    const a = (i / HOVER_DISC_POINTS) * Math.PI * 2;
    const p = project(it.x + Math.cos(a) * r, y, it.z + Math.sin(a) * r);
    hull.push([p.x, p.y]);
  }
  const c = project(it.x, y, it.z);
  return Object.freeze({ treeId: it.treeId, role: it.role, rank: it.rank, solid: SOLID_ROLES.has(it.role), hull: Object.freeze(hull),
    depth: isNumber(c.depth) ? c.depth : 1, cx: c.x, cy: c.y, stem: null, view: null, crownShape: null, stemShape: null, floorDisc: true });
}

// Everything the overlay draws for one frame, as SVG markup plus what was drawn (for tests and diagnostics).
// input: { items (layer.overlayItems()), project(x, y, z) -> { x, y } (view pixels), pxPerM (orthographic pixels per metre),
// viewport { width, height, top, bottom, left }, tagMode ('hover' | 'ranked'), hoverId, lightAvailable }.
// Returns { markup, tags (laid out), targets (hover / click areas), rims, callouts, markers, readout, readoutBox }.
export function inspectOverlayMarkup(input = {}) {
  const items = Array.isArray(input.items) ? input.items : [];
  const project = typeof input.project === 'function' ? input.project : () => ({ x: 0, y: 0 });
  const pxPerM = isNumber(input.pxPerM) && input.pxPerM > 0 ? input.pxPerM : 10;
  const viewport = input.viewport || { width: 1280, height: 720, top: 0, bottom: TAG_LAYOUT.bottomBarPx };
  const tagMode = TAG_MODES.includes(input.tagMode) ? input.tagMode : DEFAULT_TAG_MODE;
  const hoverId = input.hoverId || null;
  const svg = { pool: [], markers: [], callouts: [], leaders: [], tags: [], readout: [] };
  const callouts = [];
  const markers = [];
  const targets = [];
  const tagInputs = [];
  // The hovered tree's readout is laid out first, so no tag is placed under it.
  const hoveredItem = items.find((it) => it.treeId === hoverId && !it.outer) || null;
  const readout = hoveredItem ? inspectReadoutLines(hoveredItem, Boolean(input.lightAvailable)) : [];
  const readoutBox = readout.length > 0 ? { left: (isNumber(viewport.left) ? viewport.left : 0) + 12, top: (isNumber(viewport.top) ? viewport.top : 0) + 12,
    w: Math.ceil(20 + Math.max(...readout.map((l) => [...l].length)) * 6.1), h: 12 + readout.length * 16 } : null;
  // The camera's line-of-sight map for this frame, read once near the trees (shared by every click / hover target).
  const view = items.length > 0 ? viewOf(project, items[0].x, items[0].y, items[0].z) : null;
  const preview = input.preview;
  const silhouettes = new Map();
  const stems = preview?.mode === 'E' || Boolean(preview?.study);
  if (!stems) for (const t of items) {
    if (!preview || t.role === 'focal' || t.role === 'rival') silhouettes.set(t.treeId, crownSilhouetteOf(t, project));
  }
  // Place the badges first in the preview. Hovering a badge must never move it out from under the pointer.
  const reserved = preview ? (input.controlBox ? [input.controlBox] : []) : readoutBox ? [readoutBox] : [];
  if (input.studyBox) reserved.push(input.studyBox);
  const marks = preview ? previewMarks(input, layoutTags, TURNTABLE_COLOURS.competitors, reserved) : null;
  if (preview?.gap) return {
    markup: marks.markup + gapMarkers(input), tags: [], targets, rims: [], callouts, markers, readout, readoutBox,
  };
  if (marks) {
    svg.markers.push(marks.markup);
    reserved.push(...marks.placed);
    if (readoutBox) {
      const x = viewport.width - (viewport.right || 0) - 12 - readoutBox.w / 2;
      const [spot] = layoutTags([{ ...readoutBox, x, y: viewport.top, priority: 0 }], viewport, reserved);
      readoutBox.left = spot.left;
      readoutBox.top = spot.top;
      reserved.push(readoutBox);
    }
  }
  for (const it of items) {
    const base = project(it.x, it.y, it.z);
    const top = project(it.x, it.y + it.heightM, it.z);
    const sil = silhouettes.get(it.treeId);
    if (preview?.study && it.treeId === preview.study.treeId && preview.study.field === 'without') {
      targets.push({ treeId: it.treeId, badge: marks.badges.get(it.treeId) });
      continue;
    }
    if (!it.outer && SOLID_ROLES.has(it.role) && !(preview && it.role === 'crop')) {
      // Trees drawn solid (the Crop Tree, its rivals, other selected Crop Trees): the crown and stem actually drawn under the
      // pointer (exact ray test), so a solid crown in front always keeps the click from a rival behind it.
      const low = project(it.x, it.y + (it.crownBaseM || 0), it.z);
      if (stems && it.felled) {
        targets.push({ treeId: it.treeId, role: it.role, rank: it.rank, solid: true, badge: marks.badges.get(it.treeId) });
        continue;
      }
      // Gaps between bare branches must remain clickable. Never use a solid
      // crown envelope when only wood is visible.
      const pick = stems ? { ...it, crownMesh: it.crownMesh?.filter(p => !p.leaf) } : it;
      const noCrown = stems && !pick.crownMesh?.length;
      const halfPx = Math.max(5, (isNumber(it.dbhCm) ? it.dbhCm / 200 : 0.15) * pxPerM + 3);
      targets.push(Object.freeze({ treeId: it.treeId, role: it.role, rank: it.rank, solid: SOLID_ROLES.has(it.role), hull: sil?.hull, depth: sil?.depth ?? base.depth,
        cx: sil?.cx ?? base.x, cy: sil?.cy ?? base.y, stem: Object.freeze({ x0: base.x, y0: base.y, x1: low.x, y1: low.y, halfPx }),
        view, crownShape: noCrown ? null : crownShapeOf(pick), stemShape: stemShapeOf(it),
        badge: marks?.badges.get(it.treeId), perspectiveLine: input.perspectiveLine }));
    } else if (!it.outer) {
      // Every see-through neighbour is hovered only on its floor disc / stump (never its crown), so its tag shows while the
      // pointer is on that disc and goes the moment it leaves.
      if (!input.perspectiveLine || base.depth < 1) {
        if (preview?.study) {
          const tip = project(it.x, it.y + (preview.showStumps ? preview.stumpHeightM : 0), it.z);
          targets.push({ treeId: it.treeId, depth: base.depth, badge: marks.badges.get(it.treeId),
            stem: { x0: base.x, y0: base.y, x1: tip.x, y1: tip.y, halfPx: 7 } });
          continue;
        }
        const disc = floorDiscTargetOf(it, project);
        targets.push(preview ? { ...disc, solid: false } : disc);
      }
    }
    if (!preview && it.role === 'rival' && !it.felled && isNumber(it.overtopM) && it.overtopM > 0) {
      const b = project(it.x, it.y + it.heightM + INSPECTION_DISPLAY.badgeLiftM, it.z);
      const text = '▲ +' + it.overtopM.toFixed(1) + 'm';
      svg.callouts.push('<text x="' + px(b.x + 18) + '" y="' + px(b.y + 4) + '" font-size="11" font-weight="700" fill="#ffe0b5" stroke="#10171a" stroke-width="3" ' +
        'paint-order="stroke" font-family="system-ui, sans-serif" data-callout="' + escapeXml(it.treeId) + '">' + text + '</text>');
      callouts.push(Object.freeze({ treeId: it.treeId, text }));
    }
    // Crown-top marker. A ranked selected Crop / Habitat Tree keeps its gold / green marker, beside its rank badge.
    let markerRole = it.role;
    if (it.role === 'rival' || it.role === 'focal') {
      if (it.selected === '⬢') markerRole = 'habitat';
      else if (it.selected === '◆') markerRole = it.role === 'focal' ? 'focal' : 'crop';
      else markerRole = null;
    }
    const mk = preview ? null : markerOf(markerRole);
    if (mk) {
      svg.markers.push(markerShape(mk, it.role === 'rival' ? top.x - 16 : top.x, top.y - 10));
      markers.push(Object.freeze({ treeId: it.treeId, kind: mk.kind, opacity: mk.opacity }));
    }
    const hovered = it.treeId === hoverId;
    if (!it.outer && tagShownFor(it, tagMode, hovered)) {
      const spec = tagSpecOf({ role: it.role, rank: it.rank, sharePercent: it.sharePercent, felled: it.felled, dbhCm: it.dbhCm,
        overtops: isNumber(it.overtopM) && it.overtopM > 0, speciesLabel: it.speciesLabel, candidate: it.candidate, selected: it.selected });
      tagInputs.push({ id: it.treeId, x: base.x, y: base.y, w: spec.w, h: spec.h, priority: tagPriorityOf(it.role, it.rank, hovered), spec, strength: it.strength, hovered });
    }
  }
  const placed = layoutTags(tagInputs, viewport, reserved);
  for (const t of placed) {
    if (t.moved) {
      const ty = t.top > t.y ? t.top : t.top + t.h;
      svg.leaders.push('<line x1="' + px(t.x) + '" y1="' + px(t.y) + '" x2="' + px(t.left + t.w / 2) + '" y2="' + px(ty) + '" stroke="#eef3e6" stroke-opacity="0.4" stroke-width="1"/>');
    }
    svg.tags.push(t.spec.kind === 'pill' ? pillMarkup(t, t.spec, t.strength, t.hovered) : chipMarkup(t, t.spec, t.hovered));
  }
  // The tree under the pointer: its crown footprint on the floor (where its crown stands over the ground) and the readout.
  if (hoveredItem) {
    const pts = [];
    for (let i = 0; i < 32; i += 1) {
      const a = (i / 32) * Math.PI * 2;
      const p = project(hoveredItem.x + Math.cos(a) * hoveredItem.radiusM, hoveredItem.y + 0.05, hoveredItem.z + Math.sin(a) * hoveredItem.radiusM);
      pts.push(px(p.x) + ',' + px(p.y));
    }
    if (!preview) svg.pool.push('<polygon points="' + pts.join(' ') + '" fill="#0c101c" fill-opacity="0.32" data-pool="' +
      escapeXml(hoveredItem.treeId) + '"/>');
    const { left, top, w, h } = readoutBox;
    svg.readout.push('<g data-readout=""><rect x="' + left + '" y="' + top + '" width="' + w + '" height="' + h + '" rx="8" fill="#0d1916" fill-opacity="0.9" stroke="#eef3e6" stroke-opacity="0.35"/>');
    readout.forEach((line, i) => {
      svg.readout.push('<text x="' + (left + 10) + '" y="' + (top + 20 + i * 16) + '" font-size="11" font-weight="' + (i === 0 ? 700 : 500) + '" fill="#eef3e6" font-family="system-ui, sans-serif">' +
        escapeXml(line) + '</text>');
    });
    svg.readout.push('</g>');
  }
  const markup = [...svg.pool, ...svg.markers, ...svg.callouts, ...svg.leaders, ...svg.tags, ...svg.readout].join('');
  return Object.freeze({ markup, tags: placed, targets: Object.freeze(targets), callouts: Object.freeze(callouts),
    markers: Object.freeze(markers), readout: Object.freeze(readout), readoutBox });
}

// The Inspect Stand overlay: only the SVG layer over the stand canvas (markers, callouts, tags, hover readout). Since
// the inspection HUD cleanup (2026-12-11) it adds NO controls or notes to the page: the large floating panel of Floor light /
// Tags / Spread / Crop top buttons and its long key note covered the Crop Tree and its rivals, so it is gone. What is left on
// the page is the compact "Inspecting ..." pill with its Close button (multi.html); tags are toggled with T, the floor light is
// chosen in the Overlays menu, and the spread is fixed at PATCH_BLOW_UP.open.
// options: { host (the stand view container), state: { lightMode, lightAvailable, tagMode, blowUp } }. Without a DOM
// (Node) it draws nothing but still lays the overlay out, so update() can be tested. dispose() removes everything it added.
export function createInspectStandOverlay(options = {}) {
  const host = options.host && typeof options.host.insertAdjacentHTML === 'function' ? options.host : null;
  let svg = null;
  if (host) {
    host.insertAdjacentHTML('beforeend', '<svg data-inspect-stand="overlay" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"></svg>');
    svg = host.lastElementChild || null;
    if (svg && svg.style) {
      svg.style.position = 'absolute';
      svg.style.left = '0';
      svg.style.top = '0';
      svg.style.width = '100%';
      svg.style.height = '100%';
      svg.style.pointerEvents = 'none';
      svg.style.overflow = 'hidden';
    }
  }
  let last = null;
  let state = {};

  // The inspection's display state ({ lightMode, lightAvailable, tagMode, blowUp }), kept for diagnostics only:
  // there are no page controls to update any more.
  function sync(next) {
    state = { ...state, ...(next || {}) };
    return state;
  }
  sync(options.state);

  return {
    get drawing() { return Boolean(svg); },
    sync,
    // Redraws the overlay for this frame (input as inspectOverlayMarkup, plus opacity 0..1: the inspection's fly-in progress,
    // so the marks fade in and out with the inspection) and returns what was drawn.
    update(input) {
      last = inspectOverlayMarkup(input);
      if (svg) {
        const v = input && input.viewport ? input.viewport : null;
        if (v && typeof svg.setAttribute === 'function') svg.setAttribute('viewBox', '0 0 ' + Math.max(1, Math.round(v.width)) + ' ' + Math.max(1, Math.round(v.height)));
        if (svg.style && input && isNumber(input.opacity)) svg.style.opacity = String(clamp(input.opacity, 0, 1));
        svg.innerHTML = last.markup;
      }
      return last;
    },
    dispose() {
      if (svg && typeof svg.remove === 'function') svg.remove();
      svg = null;
      last = null;
    },
  };
}

// Moves the stand's ranked competitor badges (kept on top during the inspection) to their rivals' blown-up places, and puts
// every badge back exactly on restore(). mesh: the stand's 'competitor-badges' InstancedMesh (userData.treeIds), or null;
// shiftOf(treeId) -> { dx, dy, dz } or null (createInspectionLayer().shiftOf).
export function createBadgeShifter(mesh, shiftOf) {
  const usable = Boolean(mesh && mesh.isInstancedMesh && mesh.instanceMatrix && mesh.userData && Array.isArray(mesh.userData.treeIds)
    && typeof shiftOf === 'function');
  const saved = usable ? mesh.instanceMatrix.array.slice() : null;
  let moved = 0;
  if (usable) {
    const arr = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i += 1) {
      const s = shiftOf(mesh.userData.treeIds[i]);
      if (!s) continue;
      arr[i * 16 + 12] += s.dx;
      arr[i * 16 + 13] += s.dy;
      arr[i * 16 + 14] += s.dz;
      moved += 1;
    }
    if (moved > 0) mesh.instanceMatrix.needsUpdate = true;
  }
  let restored = false;
  return {
    get moved() { return moved; },
    get restored() { return restored; },
    restore() {
      if (restored) return false;
      restored = true;
      if (usable && moved > 0) {
        mesh.instanceMatrix.array.set(saved);
        mesh.instanceMatrix.needsUpdate = true;
      }
      return true;
    },
  };
}
