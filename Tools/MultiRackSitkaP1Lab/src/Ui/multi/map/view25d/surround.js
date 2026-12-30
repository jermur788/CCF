// Countryside surround for the Angled 2.5D Stand View: owner-approved "Round 2 Option 3 — Sheltered valley farmland and
// mixed hedgerows" (Docs/Mockups/2d-scenario1-surround-20261204, task multi-2d-view25d-option3-surround-v1).
//
// PRESENTATION ONLY. Everything here is fixed scenery outside the managed stand: a continuous mixed hedge right round the
// stand, a patchwork of pasture / hay / rushy / barley fields divided by hedges, a hedged farm lane past the south boundary,
// field trees, small copses on the valley sides, a stream with willows, a farmstead, a few cattle and a pale mist that hides
// the edge of the world. None of it is simulated: no trees are added to the stand, nothing is counted, picked, saved or sent
// back, and there is no forestry, ecology or money maths. The hedge "species" (hawthorn, blackthorn, hazel, holly) and the
// field uses are visual conventions only and make no ecological claim.
//
// The plant layout guides two sibling groups: boundary trees and instanced earth-and-stone bank modules.
// The old overlapping plant lumps stay hidden. Cut and cap each open run at the access track and gateways.
//
// Where things go is a pure, deterministic derivation from the displayed areas' footprint: the UNION of their rack polygons
// (the same polygons geometry.js draws), whose outside contour the perimeter hedge, the near-edge ground drop and every
// placement clearance follow. An area's square map extent is only a fallback for an area with no usable polygon. No
// Math.random, no Date, no DOM, no fetch: the same frame always gives the same layout.
//
// Axes match geometry.js: +X = East, scene -Z = North (scene z = -zM), +Y = Up, 1 unit = 1 metre. Layout data is in world
// metres (xM, zM); only the Three.js build converts zM to scene z.
//
// This module imports only the vendored Three.js (never Core, the store, the API or geometry.js).
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial, Object3D, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector2, Vector3, Vector4 } from './vendor/three.module.min.js';

// ---------------------------------------------------------------------------------------------------------------
// Frozen constants (asserted by tests/view25d-slice/test-surround-*.mjs).
// ---------------------------------------------------------------------------------------------------------------

export const SURROUND_DIMENSIONS = Object.freeze({
  // Centre line of the perimeter hedge: the line exactly this far outside the stand union (the outside contour of the
  // displayed rack polygons), so convex corners are rounded joins of this radius and every point is this far out.
  hedgeOffsetM: 2.8,
  hedgeSpacingM: 1.1,
  // Nothing of the surround (hedge, tree crown, lane, building, animal) comes closer than this to the stand union.
  innerClearanceM: 1.0,
  // Largest radius of the unit hedge / crown lump (1 + lumpiness) and the plan radius of the unit broadleaf crown.
  blobMaxRadius: 1.16,
  treePlanRadius: 0.5,
  // Hedgerow standards (trees in the perimeter hedge) stand on the field side of the hedge, never on the south side.
  standardOffsetM: 5.0,
  standardSpacingM: 15,
  // The countryside ground sits below the stand floor: this much on and outside the stand's outside contour (just deeper
  // than the stand's display-only floor relief, so the two never fight), easing to the deeper drop over groundDropRampM
  // inside the stand (hidden there by the stand floor).
  groundDropEdgeM: 0.1,
  groundDropInsideM: 0.4,
  groundDropRampM: 1.5,
  // Farm lane: centre line this far south of the footprint, verge half width.
  laneOffsetM: 7.5,
  laneHalfWidthM: 2.3,
  laneHedgeOffsetM: 3.5,
  // Ground reaches this far beyond the footprint; the closer summer haze (SURROUND_MIST) is complete well before it ends,
  // trimming redundant far-outer rings while keeping the perimeter, access road and ~1-2 surrounding fields crisp and intact.
  reachM: 248,
  textureSize: 512,
});

// Maximum distance of a perimeter tree from the woodland, also used to clear the access road.
const MAX_STANDARD_OFFSET_M = 8.2;

// Woodland entrance (playtest fix, view25d-playtest-fixes-20261205), used only when the caller passes the central rack line
// (deriveSurroundLayout options.entrance): a clean opening in the perimeter hedge exactly where a straight grey crushed-stone
// access road from the farm lane meets the woodland, in line with the central extraction rack. clearWidthM is the clear
// width between the two rounded hedge ends; the gravel road is roadWidthM wide. No gate, pegs or survey line.
export const SURROUND_ENTRANCE = Object.freeze({
  clearWidthM: 5.0,
  roadWidthM: 4.0,
  // Rounded hedge ends: one round plant (equal plan half-axes) on each side, its lump trimmed a little lower.
  endCapScale: 1.15,
  endCapHeightScale: 0.9,
  // Perimeter plants whose plan outline comes within the opening (and this far either side of the hedge line) are removed.
  bandM: 3.5,
  // The road leaves the opening to a contour this far outside the stand union (beyond the hedge lumps and its own half
  // width), then runs to the lane along it or straight down, whichever stays outside the woodland.
  roadContourOffsetM: 7.0,
  gravelMaterial: 'paths-road-gravel',
  gravelPlainMaterial: 'paths-road-gravel-plain',
  gravelPlainColour: 0x8f8e88,
  // Road module texture frame of the approved gravel pack (forest_road_straight_4m): u 0..1 over 5.6 m, v 0.0234..0.7266 per 4 m.
  textureWidthM: 5.6,
  textureModuleM: 4.0,
  textureV: Object.freeze([0.0234375, 0.7265625]),
});

// Woodland entry gate (Demo 1 woodlands with Core's anchors only; the Scenario 1 entrance stays an open gap): two sturdy
// timber hanging posts either side of the track at the hedge line and a pair of galvanised five-bar gate leaves swung open
// outward, away from the track, so the track itself stays clear. Presentation only; sizes are typical field-gate sizes.
export const SURROUND_ENTRY_GATE = Object.freeze({
  postSizeM: 0.2,
  postHeightM: 1.5,
  postSinkM: 0.3,       // posts go this far into the ground, so they never float on a slope
  postOutsideRoadM: 0.2, // post centre this far outside the track edge (inside the hedge opening's eased clear width)
  leafHeightM: 1.1,
  leafClearM: 0.12,     // gap under the bottom rail
  leafGapM: 0.05,       // gap between a leaf and its post
  bars: 5,
  barHeightM: 0.06,
  barDepthM: 0.05,
  openAngleDeg: 100,    // swung past square, away from the track (0 = closed across the track)
  postColour: 0x6a5238,
  galvanisedColour: 0xa9adab,
});

// Cleared extraction racks (Demo 1 woodlands with Core's anchors): one continuous strip of compacted needles and earth with
// two subtle wheel ruts along every corridor in Core's extraction corridor read-out (the same values as
// stage4.extractionCorridors). The strip edges, ends and centre line are read from that read-out; only the presentation
// details below (lift, rut gauge, rut width, colours) are chosen here. No rack position is computed in JavaScript.
export const SURROUND_RACK_STRIP = Object.freeze({
  liftM: 0.09,          // above the stand floor, clear of its display-only micro-relief (about +8 cm at most)
  endEaseM: 1.2,        // over this length each end may rise to meet higher field ground at the stand edge (never sinks)
  endLiftM: 0.02,       // extra lift at the very ends, so a strip end never dips under the floor or the ground at the edge
  rowStepM: 0.5,
  rutHalfGaugeM: 0.85,  // wheel rut centres this far either side of the corridor centre line (forwarder / tractor gauge)
  rutWidthM: 0.36,
  rutDepthM: 0.02,
  trackRutLiftM: 0.012, // rut ribbons on the gravel track sit just above it
  floorColour: 0x6b5a43,
  edgeColour: 0x5d5a3f,  // the strip edges carry a little more needle litter
  rutColour: 0x4b3d2d,
});

// Distance fade, measured on the map outward from the stand's bounding rectangle (the live camera is orthographic, so
// ordinary fog cannot make a horizon; the stand stays completely crisp and clear inside hazeStartM). nearShare of the fade
// happens gently across the first surrounding field (hazeStartM..hazeEndM); outer fields dissolve into warm summer haze by fullM.
export const SURROUND_MIST = Object.freeze({ nearShare: 0.35, hazeStartM: 28, hazeEndM: 95, fullM: 165 });

// Mockup Option 3 colours before softening (Docs/Mockups/.../preview-options.js buildValley) plus two hedge shrubs;
// mist shifted from overcast grey (#d6d8cb) to a luminous pale sunny-day sky-horizon haze (#e9eef0).
export const SURROUND_SOURCE_PALETTE = Object.freeze({
  mist: 0xe9eef0,
  // Grazed Irish grassland: muted olive to blue-green, never lime (2026-12-30).
  pasture0: 0x62763f, pasture1: 0x6e7d45, pasture2: 0x586e3b, pasture3: 0x787f49,
  hay: 0xa39c5c, rushy: 0x606b40, barley: 0xb3a263, rough: 0x7a7750, edge: 0x4c6036,
  // Patches inside a pasture: lush growth, dry thin sward and damp hollows.
  lush: 0x486232, dry: 0x858449, damp: 0x4d5d3c,
  hedgeLow: 0x2f4628, hedgeTop: 0x52703a, hazelTop: 0x6f8a40, blackthornTop: 0x445c37, hollyTop: 0x2c4a2c,
  laneRut: 0x8a7a63, laneMid: 0x66753f, verge: 0x596c3b, water: 0x5e7672, reed: 0x656f45, yard: 0x8c8474,
  bark: 0x5e5348, leafLow: 0x35502c, leafTop: 0x5c7f40, willowLow: 0x4c6238, willowTop: 0x869a5c,
  white: 0xe4dfd0, slate: 0x5c6168, tin: 0x8a4a3a, shed: 0x8a8f8a,
  cowDark: 0x35312e, cowBrown: 0x7a4a32, cowPale: 0xcfc6b0,
});

// Visual hierarchy: every countryside colour is a little greyer and nudged towards the mist, so the stand stays the
// strongest thing on screen (same rule and amounts as the mockup's softener(mist, 0.07, 0.1)).
export const SURROUND_SOFTEN = Object.freeze({ towardsMist: 0.07, desaturate: 0.1 });

const rgbOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const hexOf = (c) => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export function softenColour(hex) {
  let c = rgbOf(hex);
  const grey = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  c = mix3(c, [grey, grey, grey], SURROUND_SOFTEN.desaturate);
  return hexOf(mix3(c, rgbOf(SURROUND_SOURCE_PALETTE.mist), SURROUND_SOFTEN.towardsMist));
}

// The softened palette actually drawn. mist is kept exact: it is also the scene background behind the fade.
export const SURROUND_PALETTE = Object.freeze(Object.fromEntries(Object.entries(SURROUND_SOURCE_PALETTE)
  .map(([k, hex]) => [k, k === 'mist' ? hex : softenColour(hex)])));

// Perimeter hedge shrubs (visual conventions). share: rough proportion of the hedge length.
export const SURROUND_HEDGE_SPECIES = Object.freeze(['hawthorn', 'blackthorn', 'hazel', 'holly']);
const HEDGE_SHARES = [0.45, 0.2, 0.25, 0.1];

// Visual fixed-size specs for countryside hedgerow / field / copse trees (presentation only; never simulated).
// hMin..hMax = fixed mature height range (m); refHeightM / refCrownWidthM match the authored manifest crown width so
// sx = (h / refHeightM) * refCrownWidthM equals the manifest crown plan width in metres (sx * treePlanRadius = p95 radius).
// crownEnvelopeM = conservative drawn plan envelope (max radial vertex distance at refHeightM),
// used for all placement and clearance checks so no drawn twig or foliage card reaches inside innerClearanceM (1.0 m).
export const SURROUND_HEDGEROW_MODELS = Object.freeze({
  'hawthorn-01': Object.freeze({ refHeightM: 5.78, refCrownWidthM: 4.679, crownEnvelopeM: 3.05, hMin: 5.3, hMax: 6.1 }),
  'hawthorn-02': Object.freeze({ refHeightM: 6.27, refCrownWidthM: 5.131, crownEnvelopeM: 3.46, hMin: 5.9, hMax: 6.5 }),
  'hawthorn-03': Object.freeze({ refHeightM: 5.09, refCrownWidthM: 7.09, crownEnvelopeM: 4.47, hMin: 4.7, hMax: 5.4 }),
  oak: Object.freeze({ refHeightM: 20.0, refCrownWidthM: 9.4, crownEnvelopeM: 6.87, hMin: 15.0, hMax: 18.0 }),
  'beech-01': Object.freeze({ refHeightM: 23.0, refCrownWidthM: 8.2, crownEnvelopeM: 4.98, hMin: 16.5, hMax: 19.5 }),
  'beech-02': Object.freeze({ refHeightM: 23.0, refCrownWidthM: 8.2, crownEnvelopeM: 5.19, hMin: 16.5, hMax: 19.5 }),
  'beech-03': Object.freeze({ refHeightM: 23.0, refCrownWidthM: 8.2, crownEnvelopeM: 5.22, hMin: 16.5, hMax: 19.5 }),
});

// ---------------------------------------------------------------------------------------------------------------
// Seeded numbers and smooth noise (copied from the approved mockup's preview-kit.js).
// ---------------------------------------------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(ix, iz, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, seed, octaves) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * freq, z * freq, seed + i * 17);
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return sum / norm;
}
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TWO_PI = Math.PI * 2;
const r3 = (v) => Number(v.toFixed(3));

// ---------------------------------------------------------------------------------------------------------------
// Footprint and pure layout.
// ---------------------------------------------------------------------------------------------------------------

// The managed stand is the UNION of the displayed rack polygons (the same polygons geometry.js draws as the stand floor and
// the MG-07 rack border). An area's square map extent is used only when that area has no usable polygon: the engine pads
// the extent to a square (the larger of width and length plus 2 m, anchored 1 m below both minima), so on a long lane it
// reaches tens of metres past the real edge and must never frame the stand.
const EXTERIOR_PIECE_M = 0.25; // exterior-edge classification step along each polygon edge
const EXTERIOR_PROBE_M = 0.01; // how far outside an edge piece we look for a neighbouring rack

// Signed area (positive = counter-clockwise on the north-up map: x east, z north).
function ringArea(ring) {
  let twice = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) twice += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return twice / 2;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// One counter-clockwise outline ([[xM, zM], ...]) per displayed area: its polygon, or its extent square as a fallback.
function standOutlinesOf(areas) {
  const outlines = [];
  let polygons = 0, extents = 0;
  for (const area of areas || []) {
    if (!area) continue;
    const ring = [];
    if (Array.isArray(area.polygon)) {
      for (const p of area.polygon) {
        if (!p || !Number.isFinite(p.xm) || !Number.isFinite(p.zm)) continue;
        const last = ring[ring.length - 1];
        if (!last || Math.hypot(p.xm - last[0], p.zm - last[1]) > 1e-9) ring.push([p.xm, p.zm]);
      }
      if (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) <= 1e-9) ring.pop();
    }
    if (ring.length >= 3 && Math.abs(ringArea(ring)) > 1e-6) {
      outlines.push(ringArea(ring) < 0 ? ring.reverse() : ring);
      polygons += 1;
      continue;
    }
    const e = area.extent;
    if (e && Number.isFinite(e.minXM) && Number.isFinite(e.minZM) && Number.isFinite(e.sideM) && e.sideM > 0) {
      outlines.push([[e.minXM, e.minZM], [e.minXM + e.sideM, e.minZM], [e.minXM + e.sideM, e.minZM + e.sideM], [e.minXM, e.minZM + e.sideM]]);
      extents += 1;
    }
  }
  return { outlines, polygons, extents };
}

// The outside boundary of the union: every polygon edge piece with no other rack directly outside it (shared edges between
// neighbouring racks drop out). Each segment is [ax, az, bx, bz, nx, nz] with (nx, nz) its outward unit normal.
function exteriorBoundaryOf(outlines) {
  const segments = [];
  outlines.forEach((ring, r) => {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-9) continue;
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len; // right of travel on a counter-clockwise ring = outward
      const pieces = Math.max(1, Math.ceil(len / EXTERIOR_PIECE_M));
      let runStart = -1;
      const flush = (end) => {
        if (runStart < 0) return;
        const t0 = runStart / pieces, t1 = end / pieces;
        segments.push([a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, nx, nz]);
        runStart = -1;
      };
      for (let s = 0; s < pieces; s++) {
        const t = (s + 0.5) / pieces;
        const px = a[0] + (b[0] - a[0]) * t + nx * EXTERIOR_PROBE_M, pz = a[1] + (b[1] - a[1]) * t + nz * EXTERIOR_PROBE_M;
        const covered = outlines.some((other, q) => q !== r && pointInRing(px, pz, other));
        if (covered) flush(s);
        else if (runStart < 0) runStart = s;
      }
      flush(pieces);
    }
  });
  return segments;
}

// The displayed areas' footprint, or null when there is nothing to frame: the stand outlines (union = the managed stand),
// their outside boundary and their bounding rectangle (used only for placing the far scenery: lane, farm, valley, mist).
export function surroundFootprintOf(areas) {
  const { outlines, polygons, extents } = standOutlinesOf(areas);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const ring of outlines) for (const [x, z] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (!(maxX - minX > 0.5 && maxZ - minZ > 0.5)) return null;
  const boundary = exteriorBoundaryOf(outlines);
  const boundaryM = boundary.reduce((t, s) => t + Math.hypot(s[2] - s[0], s[3] - s[1]), 0);
  return Object.freeze({
    source: extents === 0 ? 'polygons' : (polygons === 0 ? 'extent fallback' : 'polygons + extent fallback'),
    outlines: Object.freeze(outlines.map((ring) => Object.freeze(ring.map((p) => Object.freeze(p))))),
    boundary: Object.freeze(boundary.map((s) => Object.freeze(s))),
    boundaryM,
    minXM: minX, maxXM: maxX, minZM: minZ, maxZM: maxZ, cxM: (minX + maxX) / 2, czM: (minZ + maxZ) / 2,
    halfXM: (maxX - minX) / 2, halfZM: (maxZ - minZ) / 2,
  });
}

// Flat copies of the outline edges for the hot distance loops (one per footprint object).
const compiledFootprints = new WeakMap();
function compiledFootprint(fp) {
  let c = compiledFootprints.get(fp);
  if (c) return c;
  const count = fp.outlines.reduce((t, ring) => t + ring.length, 0);
  const edges = new Float64Array(count * 4);
  let k = 0;
  for (const ring of fp.outlines) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    edges[k++] = a[0]; edges[k++] = a[1]; edges[k++] = b[0]; edges[k++] = b[1];
  }
  const boxes = fp.outlines.map((ring) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return [x0, z0, x1, z1];
  });
  c = { edges, count, boxes };
  compiledFootprints.set(fp, c);
  return c;
}

function insideStand(fp, x, z) {
  const { boxes } = compiledFootprint(fp);
  for (let r = 0; r < boxes.length; r++) {
    const b = boxes[r];
    if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && pointInRing(x, z, fp.outlines[r])) return true;
  }
  return false;
}

// Nearest point of the managed stand (the union of the outlines) to a world point: the point itself when it is inside.
export function surroundStandContact(fp, x, z) {
  if (insideStand(fp, x, z)) return { distanceM: 0, xM: x, zM: z };
  const { edges, count } = compiledFootprint(fp);
  let best = Infinity, bx = x, bz = z;
  for (let e = 0; e < count; e++) {
    const o = e * 4, ax = edges[o], az = edges[o + 1], dx = edges[o + 2] - ax, dz = edges[o + 3] - az, l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t, cz = az + dz * t, d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (d2 < best) { best = d2; bx = cx; bz = cz; }
  }
  return { distanceM: Math.sqrt(best), xM: bx, zM: bz };
}

// Distance (metres) from a world point to the managed stand (the union of the displayed rack polygons); 0 on or inside it.
export function distanceOutsideFootprint(fp, x, z) {
  if (insideStand(fp, x, z)) return 0;
  const { edges, count } = compiledFootprint(fp);
  let best = Infinity;
  for (let e = 0; e < count; e++) {
    const o = e * 4, ax = edges[o], az = edges[o + 1], dx = edges[o + 2] - ax, dz = edges[o + 3] - az, l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - dx * t, ez = z - az - dz * t, d2 = ex * ex + ez * ez;
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

// Nearest point of the stand's OUTSIDE boundary: distance, point, outward direction (from that point towards the query
// point, or the edge normal when the point is on or inside the stand) and whether it is a corner (rounded join) point.
export function nearestStandEdge(fp, x, z) {
  let best = Infinity, hit = null;
  for (const s of fp.boundary) {
    const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - s[0]) * dx + (z - s[1]) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = s[0] + dx * t, cz = s[1] + dz * t, d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (d2 < best - 1e-12) { best = d2; hit = { s, t, cx, cz }; }
  }
  if (!hit) return null;
  const d = Math.sqrt(best), inside = insideStand(fp, x, z) && d > 1e-9;
  let nx = hit.s[4], nz = hit.s[5];
  if (!inside && d > 1e-9) { nx = (x - hit.cx) / d; nz = (z - hit.cz) / d; }
  const corner = !inside && (hit.t <= 1e-9 || hit.t >= 1 - 1e-9) && nx * hit.s[4] + nz * hit.s[5] < Math.cos(Math.PI / 180);
  return { distanceM: d, xM: hit.cx, zM: hit.cz, nx, nz, corner, inside };
}

// How far a point lies inside the managed stand, measured to its outside boundary (0 on the boundary or outside).
export function depthInsideFootprint(fp, x, z) {
  if (!insideStand(fp, x, z)) return 0;
  const e = nearestStandEdge(fp, x, z);
  return e ? e.distanceM : 0;
}

// Which side of the stand a point outside it faces ('north' | 'south' | 'east' | 'west' | 'corner'), from the outward
// direction of the nearest outside edge; 'corner' on the rounded joins round convex corners.
export function footprintSideOf(fp, x, z) {
  const e = nearestStandEdge(fp, x, z);
  if (!e) return 'corner';
  if (e.corner) return 'corner';
  if (Math.abs(e.nz) >= Math.abs(e.nx)) return e.nz < 0 ? 'south' : 'north';
  return e.nx > 0 ? 'east' : 'west';
}

// Closed loops (world metres) exactly `offset` metres outside the stand union: the level set of the distance to the union,
// traced on a grid (marching squares), then moved onto the exact offset line. Convex corners therefore become rounded
// joins of radius `offset`, gaps between racks narrower than 2 x offset are bridged, and only OUTER loops are returned
// (never the inside of an enclosed courtyard). Loops are counter-clockwise, largest first.
function offsetContours(fp, offset) {
  const span = Math.max(fp.maxXM - fp.minXM, fp.maxZM - fp.minZM);
  const h = Math.max(0.5, span / 500);
  const pad = offset + 3 * h;
  const x0 = fp.minXM - pad, z0 = fp.minZM - pad;
  const nx = Math.ceil((fp.maxXM - fp.minXM + 2 * pad) / h) + 1, nz = Math.ceil((fp.maxZM - fp.minZM + 2 * pad) / h) + 1;
  const f = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = distanceOutsideFootprint(fp, x0 + i * h, z0 + j * h) - offset;
    f[j * nx + i] = v === 0 ? 1e-12 : v;
  }
  // Grid edge ids: horizontal (i, j)-(i+1, j) = 2n, vertical (i, j)-(i, j+1) = 2n + 1, n = j * nx + i.
  const points = new Map();
  const edgePoint = (id) => {
    let p = points.get(id);
    if (p) return p;
    const n = id >> 1, i = n % nx, j = (n - i) / nx, vertical = id & 1;
    const fa = f[n], fb = vertical ? f[n + nx] : f[n + 1], t = fa / (fa - fb);
    p = vertical ? [x0 + i * h, z0 + (j + t) * h] : [x0 + (i + t) * h, z0 + j * h];
    points.set(id, p);
    return p;
  };
  const segs = [];
  const incident = new Map();
  const link = (a, b) => {
    const s = segs.length;
    segs.push([a, b]);
    for (const id of [a, b]) { const list = incident.get(id); if (list) list.push(s); else incident.set(id, [s]); }
  };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const n = j * nx + i;
    const v0 = f[n], v1 = f[n + 1], v2 = f[n + nx + 1], v3 = f[n + nx]; // SW, SE, NE, NW
    const in0 = v0 < 0, in1 = v1 < 0, in2 = v2 < 0, in3 = v3 < 0;
    if (in0 === in1 && in1 === in2 && in2 === in3) continue;
    const e0 = n * 2, e1 = (n + 1) * 2 + 1, e2 = (n + nx) * 2, e3 = n * 2 + 1; // south, east, north, west
    const cross = [];
    if (in0 !== in1) cross.push(e0);
    if (in1 !== in2) cross.push(e1);
    if (in3 !== in2) cross.push(e2);
    if (in0 !== in3) cross.push(e3);
    if (cross.length === 2) { link(cross[0], cross[1]); continue; }
    // Saddle: the cell centre decides whether the two inside corners connect.
    const centreIn = (v0 + v1 + v2 + v3) / 4 < 0;
    if (in0 === centreIn) { link(e0, e1); link(e2, e3); } else { link(e0, e3); link(e1, e2); }
  }
  const used = new Uint8Array(segs.length);
  const loops = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const start = segs[s0][0];
    const ids = [start];
    let cur = s0, id = segs[s0][1], closed = false;
    for (let guard = 0; guard < segs.length + 1; guard++) {
      if (id === start) { closed = true; break; }
      ids.push(id);
      const list = incident.get(id) || [];
      const nxt = list.find((k) => k !== cur && !used[k]);
      if (nxt === undefined) break;
      used[nxt] = 1;
      id = segs[nxt][0] === id ? segs[nxt][1] : segs[nxt][0];
      cur = nxt;
    }
    if (closed && ids.length >= 3) loops.push(ids.map(edgePoint));
  }
  // Outer loops sit inside an even number of other loops (a courtyard's loop sits inside the outer one).
  const outer = loops.filter((loop) => loops.filter((other) => other !== loop && pointInRing(loop[0][0], loop[0][1], other)).length % 2 === 0)
    .map((loop) => (ringArea(loop) < 0 ? loop.slice().reverse() : loop));
  outer.sort((a, b) => ringArea(b) - ringArea(a) || a[0][0] - b[0][0] || a[0][1] - b[0][1]);
  return { loops: outer.map((loop) => loop.map((p) => projectToOffset(fp, p, offset, h))), gridM: h };
}

// Moves a point (already within a grid cell of it) onto the exact offset line along its outward direction (bisection on
// the distance to the stand). Where that direction does not bracket the line (the sharp inner corner of the offset
// line at a concave stand corner), the direction from the stand centre is tried; failing both the point is kept.
function projectToOffset(fp, p, offset, h) {
  const c = surroundStandContact(fp, p[0], p[1]);
  const dirs = [];
  if (c.distanceM > 1e-9) dirs.push([(p[0] - c.xM) / c.distanceM, (p[1] - c.zM) / c.distanceM]);
  const rx = p[0] - fp.cxM, rz = p[1] - fp.czM, rl = Math.hypot(rx, rz);
  if (rl > 1e-9) dirs.push([rx / rl, rz / rl]);
  for (const [ux, uz] of dirs) {
    const g = (s) => distanceOutsideFootprint(fp, p[0] + ux * s, p[1] + uz * s) - offset;
    let lo = -2 * h, hi = 2 * h;
    if (!(g(lo) < 0 && g(hi) > 0)) continue;
    for (let k = 0; k < 48; k++) { const m = (lo + hi) / 2; if (g(m) < 0) lo = m; else hi = m; }
    const s = (lo + hi) / 2;
    return [p[0] + ux * s, p[1] + uz * s];
  }
  return p.slice();
}

// Closed hedge lines `offset` metres outside the stand union (one per outer loop), each starting at the point nearest the
// middle of the south side and re-spaced to about `step` metres (every point back on the exact offset line).
function contourLines(fp, offset, step) {
  const { loops, gridM } = offsetContours(fp, offset);
  return loops.map((loop) => {
    let k0 = 0, best = Infinity;
    loop.forEach(([x, z], k) => {
      const d = (x - fp.cxM) * (x - fp.cxM) + (z - (fp.minZM - offset)) * (z - (fp.minZM - offset));
      if (d < best - 1e-12) { best = d; k0 = k; }
    });
    const rotated = loop.slice(k0).concat(loop.slice(0, k0));
    return resample(rotated, step, true).map((p) => projectToOffset(fp, p, offset, gridM));
  });
}

function resample(points, step, closed) {
  const src = closed ? points.concat([points[0]]) : points;
  const out = [src[0].slice()];
  let carry = 0;
  for (let i = 1; i < src.length; i++) {
    const ax = src[i - 1][0], az = src[i - 1][1], bx = src[i][0], bz = src[i][1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-9) continue;
    let t = step - carry;
    while (t <= len + 1e-9) { out.push([ax + (bx - ax) * t / len, az + (bz - az) * t / len]); t += step; }
    carry = len - (t - step);
  }
  if (closed) {
    const first = out[0], last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < step * 0.5) out.pop();
  } else {
    const end = src[src.length - 1], last = out[out.length - 1];
    if (Math.hypot(end[0] - last[0], end[1] - last[1]) > step * 0.3) out.push(end.slice());
  }
  return out;
}

// Scene yaw that turns a shape's long (local +Z) axis along the world direction (dx, dzM). Scene z = -zM.
const yawAlong = (dx, dzM) => Math.atan2(dx, -dzM);

function walk(points, closed, visit) {
  const n = points.length;
  points.forEach((p, i) => {
    const a = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    visit(p[0], p[1], yawAlong(b[0] - a[0], b[1] - a[1]), i);
  });
}

function offsetLine(points, offset) {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], len = Math.hypot(tx, tz) || 1;
    // Positive offset = to the left of the direction of travel on the north-up map.
    return [p[0] - (tz / len) * offset, p[1] + (tx / len) * offset];
  });
}

// Plan outline (world metres) of an instanced lump: the ellipse of half-axes sx * radius (across) and sz * radius (along its
// yaw), sampled at n points. Scene yaw turns local +X to world (cos, sin) and local +Z to world (sin, -cos).
export function surroundPlanOutline(item, radius, n = 16) {
  const c = Math.cos(item.yaw), s = Math.sin(item.yaw), out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TWO_PI, across = Math.cos(a) * item.sx * radius, along = Math.sin(a) * item.sz * radius;
    out.push([item.xM + across * c + along * s, item.zM + across * s - along * c]);
  }
  return out;
}

// True when a 3-point centre line has no real bend (the straight drop continues the mouth leg).
function collinear(line) {
  const [a, b, c] = line;
  return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 1e-6 * (1 + Math.hypot(c[0] - a[0], c[1] - a[1]));
}

// Woodland entrance: the central rack end nearer the farm lane is joined to the lane by a grey crushed-stone access road. The
// road leaves the woodland straight out along the rack line (so the entrance is in line with the central rack) to a contour
// outside the bank, then reaches the lane by a straight southward drop when that drop
// stays clear of the stand, or by following the contour round the outside first (never crossing the woodland). Where the
// road crosses the perimeter hedge line, every perimeter plant whose plan outline reaches into the opening is removed and one
// round, slightly lower plant closes each side, its nominal outline ending exactly at half the clear width (tidy rounded
// ends). Lane / field hedges and trees in the road corridor are dropped by the caller. Pure; returns { available: false,
// summary } with a reason when no entrance can be placed (no rack line, rack end not on the stand edge, no hedge crossing,
// no outside route).
function deriveEntrance(fp, hedgeLines, perimeter, laneZ, spec, dims) {
  const E = SURROUND_ENTRANCE;
  const none = (reason) => ({ available: false, summary: spec ? Object.freeze({ available: false, reason }) : null });
  if (!spec) return none(null);
  const ok = (p) => p && Number.isFinite(p.xM) && Number.isFinite(p.zM);
  if (!ok(spec.rackStart) || !ok(spec.rackEnd)) return none('no central rack line');
  const ends = [spec.rackStart, spec.rackEnd];
  const laneGap = (p) => p.zM - laneZ(p.xM);
  // The farm road runs south of the stand. A west gateway must keep Core's chosen end
  // even when a bend in that road happens to be closer to the opposite end.
  const end = (spec.westGate || laneGap(ends[1]) < laneGap(ends[0]) - 1e-9) ? ends[1] : ends[0];
  const other = end === ends[0] ? ends[1] : ends[0];
  const len = Math.hypot(end.xM - other.xM, end.zM - other.zM);
  if (!(len > 1e-6)) return none('no central rack line');
  if (distanceOutsideFootprint(fp, end.xM, end.zM) > 0.05 || depthInsideFootprint(fp, end.xM, end.zM) > 0.05) {
    return none('the central rack does not end on the stand edge');
  }
  // Road axis frame at the rack end: d = outward along the rack, n = across (left of d).
  const d = { x: (end.xM - other.xM) / len, z: (end.zM - other.zM) / len };
  const n = { x: -d.z, z: d.x };
  const along = (x, z) => (x - end.xM) * d.x + (z - end.zM) * d.z;
  const acrossOf = (x, z) => (x - end.xM) * n.x + (z - end.zM) * n.z;
  // Hedge line points on the line `across = s`, as along-distances (outward only).
  const lineHits = (s) => {
    const hits = [];
    for (const line of hedgeLines) for (let i = 0; i < line.length; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      const ca = acrossOf(a[0], a[1]) - s, cb = acrossOf(b[0], b[1]) - s;
      if (ca * cb > 0 || ca === cb) continue;
      const t = ca / (ca - cb);
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const al = along(x, z);
      if (al > 0) hits.push({ x, z, along: al, yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) });
    }
    return hits.sort((p, q) => p.along - q.along);
  };
  const cross = lineHits(0)[0];
  if (!cross) return none('the access road does not cross the perimeter hedge');
  const clearWidthSpecM = Number.isFinite(spec.clearWidthM) && spec.clearWidthM > 0 ? spec.clearWidthM : E.clearWidthM;
  const roadWidthSpecM = Number.isFinite(spec.roadWidthM) && spec.roadWidthM > 0 ? spec.roadWidthM : E.roadWidthM;
  const half = clearWidthSpecM / 2;
  const near = (x, z) => Math.abs(acrossOf(x, z)) < half && Math.abs(along(x, z) - cross.along) < E.bandM;
  const removedIndex = new Set(perimeter.filter((p) => surroundPlanOutline(p, dims.blobMaxRadius, 32).some(([x, z]) => near(x, z))));
  const endCaps = [];
  for (const side of [-1, 1]) {
    const r = E.endCapScale * dims.blobMaxRadius;
    const s = side * (half + r);
    const at = lineHits(s).find((h) => Math.abs(h.along - cross.along) < E.bandM) || { x: cross.x + n.x * s, z: cross.z + n.z * s, yaw: cross.yaw };
    const neighbours = [...removedIndex].filter((p) => Math.sign(acrossOf(p.xM, p.zM)) === side);
    const like = neighbours.length ? neighbours.reduce((m, p) => (Math.abs(acrossOf(p.xM, p.zM)) < Math.abs(acrossOf(m.xM, m.zM)) ? p : m)) : perimeter[0];
    const cap = { group: 'perimeter', loop: like ? like.loop : 0, species: like ? like.species : SURROUND_HEDGE_SPECIES[0], side: like ? like.side : 'south',
      xM: at.x, zM: at.z, yaw: at.yaw, sx: E.endCapScale, sy: (like ? like.sy : 1) * E.endCapHeightScale, sz: E.endCapScale, tint: like ? like.tint : 1,
      entranceEnd: side < 0 ? 'right' : 'left' };
    // Move along n until the round lump's NOMINAL outline (radius 1 x scale) ends exactly half the clear width from the road
    // axis. Hedge lumps vary between 1 - lumpiness and 1 + lumpiness of nominal, so the true edge lies within
    // +-lumpiness x scale of it: clear width between clearWidthM (largest bulges) and clearWidthMaxM (smallest).
    const inner = Math.min(...surroundPlanOutline(cap, 1, 64).map(([px, pz]) => Math.abs(acrossOf(px, pz))));
    cap.xM += n.x * side * (half - inner);
    cap.zM += n.z * side * (half - inner);
    endCaps.push(cap);
  }
  const remaining = [...perimeter.filter((p) => !removedIndex.has(p)), ...endCaps];
  const clearSide = (side, radius) => Math.min(...remaining.flatMap((p) => surroundPlanOutline(p, radius, 64)
    .filter(([x, z]) => Math.sign(acrossOf(x, z)) === side && Math.abs(along(x, z) - cross.along) < E.bandM).map(([x, z]) => Math.abs(acrossOf(x, z)))));
  const minRadius = 2 - dims.blobMaxRadius; // smallest lump radius (1 - lumpiness)
  const clearWidthM = clearSide(-1, dims.blobMaxRadius) + clearSide(1, dims.blobMaxRadius);
  const clearWidthNominalM = clearSide(-1, 1) + clearSide(1, 1);
  const clearWidthMaxM = clearSide(-1, minRadius) + clearSide(1, minRadius);
  const stemsInside = remaining.filter((p) => near(p.xM, p.zM)).length;
  // Road centre line from the lane to the rack end (world [xM, zM] points). The mouth leg leaves the rack end along the rack
  // line (through the opening) to the road contour, a line roadContourOffsetM outside the stand union, beyond the hedge.
  // From there the road drops straight south to the lane if that drop stays clear of the stand; otherwise it follows the
  // road contour round the outside of the woodland (shorter way first) to the first point whose drop is clear. So the
  // approach never crosses the stand, whatever the footprint's shape.
  const halfRoad = roadWidthSpecM / 2;
  // A west approach turns south alongside the bank. Leave space for the bank at its
  // outermost tree, including the end overhang, so only the gateway cuts the hedge.
  const turnOffsetM = spec.westGate
    ? MAX_STANDARD_OFFSET_M + HB.planHalfWidthM + HB.overhangM + halfRoad + HB.roadSideMarginM
    : E.roadContourOffsetM;
  const roadLoops = contourLines(fp, turnOffsetM, 1.0);
  const dropClear = (x, z) => {
    const zl = laneZ(x);
    if (!(zl < z)) return true; // already at (or past) the lane
    for (let zz = z; zz > zl; zz -= 0.5) if (distanceOutsideFootprint(fp, x, zz) < halfRoad + 0.5) return false;
    return distanceOutsideFootprint(fp, x, zl) >= halfRoad + 0.5;
  };
  let mouth = null;
  roadLoops.forEach((loop, li) => {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      const ca = acrossOf(a[0], a[1]), cb = acrossOf(b[0], b[1]);
      if (ca * cb > 0 || ca === cb) continue;
      const t = ca / (ca - cb);
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const al = along(x, z);
      if (al > cross.along && (!mouth || al < mouth.along)) mouth = { x, z, along: al, li, i };
    }
  });
  if (!mouth) return none('no outside route for the access road');
  let route = [[mouth.x, mouth.z]];
  if (!dropClear(mouth.x, mouth.z)) {
    const loop = roadLoops[mouth.li], n = loop.length;
    const walk = (dir) => {
      const pts = [];
      let len = 0, prev = [mouth.x, mouth.z];
      for (let k = 0; k < n; k++) {
        const p = loop[((dir > 0 ? mouth.i + 1 + k : mouth.i - k) % n + n) % n];
        len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        pts.push(p);
        prev = p;
        if (dropClear(p[0], p[1])) return { pts, len };
      }
      return null;
    };
    const ways = [walk(1), walk(-1)].filter(Boolean).sort((p, q) => p.len - q.len);
    if (!ways.length) return none('no outside route for the access road');
    route = route.concat(ways[0].pts);
  }
  const last = route[route.length - 1];
  const laneEnd = laneZ(last[0]) < last[1] ? [[last[0], laneZ(last[0])]] : [];
  const line = [...laneEnd, ...route.slice().reverse(), [end.xM, end.zM]];
  const turns = line.length - 2;
  const lengthM = line.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
  return {
    available: true,
    removedIndex,
    endCaps,
    summary: Object.freeze({
      available: true,
      reason: null,
      centre: Object.freeze({ xM: r3(cross.x), zM: r3(cross.z) }),
      axis: Object.freeze({ x: r3(d.x), z: r3(d.z) }),
      alignedWith: spec.alignedWith || 'the central extraction rack (the road leaves the woodland along the rack line)',
      rackEnd: Object.freeze({ xM: r3(end.xM), zM: r3(end.zM) }),
      widthM: clearWidthSpecM,
      // Clear width between the two hedge ends: at the largest lump bulges (conservative), nominal, and at the smallest.
      clearWidthM: r3(clearWidthM),
      clearWidthNominalM: r3(clearWidthNominalM),
      clearWidthMaxM: r3(clearWidthMaxM),
      roundedEnds: true,
      endCaps: endCaps.map((c) => Object.freeze({ end: c.entranceEnd, xM: r3(c.xM), zM: r3(c.zM), radiusM: r3(c.sx * dims.blobMaxRadius) })),
      removedPlants: removedIndex.size,
      stemsInside,
      bandM: E.bandM,
      gate: Boolean(spec.gate),
      surveyLine: false,
      pegs: false,
    }),
    road: Object.freeze({
      surface: 'grey crushed stone',
      material: E.gravelMaterial,
      from: 'farm lane',
      to: 'woodland entrance',
      shape: turns <= 0 ? 'straight' : turns === 1 ? (collinear(line) ? 'straight' : 'L') : 'around',
      line: Object.freeze(line.map((p) => Object.freeze([p[0], p[1]]))),
      lengthM,
      widthM: roadWidthSpecM,
    }),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Multi-size rectangular anchors (packet multi-2d-demo1-builder-unified-woodland-v1). A Demo 1 rectangular woodland carries
// Core's RectangularSurroundAnchors (api/multi/** recipe.surroundAnchors): the outer boundary, the hedgerow setback outline,
// the gateway (rack, centre, width, outward direction) and every rack's two ends, in flat local metres (X east,
// Y north; the same frame as the rack polygons, so Y is this module's zM). With them, the surround no longer guesses:
//   - footprint: Core's outer boundary when every rack is displayed (otherwise the displayed racks, as before);
//   - perimeter hedge line: Core's setback plus SURROUND_ANCHOR_HEDGE_MARGIN_M (2 m + 0.8 m = the frozen 2.8 m), so the hedge
//     and the hedgerow trees grow with the setback for every plot size;
//   - entrance: the gateway rack's own end line (south or west edge), a clear opening of the gateway width
//     plus SURROUND_ANCHOR_GATEWAY_EASE_M and a gravel path exactly the gateway width.
// Presentation only: these numbers are read, never recomputed; without anchors nothing changes.
// ---------------------------------------------------------------------------------------------------------------
export const SURROUND_ANCHOR_HEDGE_MARGIN_M = 0.8;
export const SURROUND_ANCHOR_GATEWAY_EASE_M = 1.0;

const finitePoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

// Core's extraction corridors carried by the anchors (api/multi/** recipe.surroundAnchors.extractionCorridors, the same
// ExtractionCorridorReadouts values as stage4.extractionCorridors), kept only when every edge is a finite number and the
// rectangle is not empty. Returns [] for anchors without corridors.
export function surroundCorridorsFromAnchors(anchors) {
  const list = anchors && Array.isArray(anchors.extractionCorridors) ? anchors.extractionCorridors : [];
  const finite = (c) => ['centreXM', 'westXM', 'eastXM', 'southZM', 'northZM'].every((k) => Number.isFinite(c[k]));
  return list.filter((c) => c && Number.isInteger(c.corridorIndex) && finite(c) && c.eastXM > c.westXM && c.northZM > c.southZM);
}

// Validates the anchors object read from the frame; returns null when anything is missing (the caller then falls back).
export function normaliseSurroundAnchors(anchors) {
  const a = anchors;
  if (!a || typeof a !== 'object') return null;
  if (!(a.widthM > 0) || !(a.lengthM > 0) || !(a.setbackM > 0) || !Array.isArray(a.outerBoundary) || a.outerBoundary.length < 3) return null;
  if (!a.outerBoundary.every(finitePoint) || !Array.isArray(a.rackEnds) || a.rackEnds.length < 1) return null;
  const g = a.gateway;
  if (!g || !finitePoint(g.centre) || !(g.widthM > 0)) return null;
  const rack = a.rackEnds.find((r) => r && r.rackIndex === g.rackIndex);
  if (!rack) return null;
  if (g.outwardDirection === 'West') {
    if (!finitePoint(rack.west) || !finitePoint(rack.east)) return null;
  } else if (!finitePoint(rack.south) || !finitePoint(rack.north)) return null;
  return a;
}

// The surround options derived from Core's anchors for the displayed areas (pure). See the block comment above.
export function surroundOptionsFromAnchors(anchors, areas) {
  const a = normaliseSurroundAnchors(anchors);
  if (!a) return null;
  const g = a.gateway;
  const rack = a.rackEnds.find((r) => r.rackIndex === g.rackIndex);
  const fp = surroundFootprintOf(areas);
  const tol = 0.05;
  const coversBoundary = Boolean(fp) && Math.abs(fp.minXM) <= tol && Math.abs(fp.minZM) <= tol
    && Math.abs(fp.maxXM - a.widthM) <= tol && Math.abs(fp.maxZM - a.lengthM) <= tol;
  const boundaryArea = { areaId: 'core-outer-boundary', polygon: a.outerBoundary.map((p) => ({ xm: p.x, zm: p.y })) };
  // Cleared racks are drawn only where both neighbouring racks are displayed (a strip never hangs over a hidden rack).
  const shownIds = new Set((areas || []).map((area) => area && area.areaId));
  const corridors = surroundCorridorsFromAnchors(a);
  const westGate = g.outwardDirection === 'West';
  const firstId = c => c.southAreaId ?? c.westAreaId;
  const nextId = c => c.northAreaId ?? c.eastAreaId;
  const gateCorridor = Number.isInteger(g.corridorIndex) ? corridors.find((c) => c.corridorIndex === g.corridorIndex) || null : null;
  return Object.freeze({
    footprintAreas: coversBoundary ? [boundaryArea] : areas,
    footprintSource: coversBoundary ? 'engine outer boundary' : 'displayed racks (not every rack is displayed)',
    hedgeOffsetM: a.setbackM + SURROUND_ANCHOR_HEDGE_MARGIN_M,
    // Follow Core's gateway line to the opposite edge.
    entrance: Object.freeze({
      westGate,
      rackStart: Object.freeze(westGate ? { xM: rack.east.x, zM: g.centre.y } : { xM: g.centre.x, zM: rack.north.y }),
      rackEnd: Object.freeze({ xM: g.centre.x, zM: g.centre.y }),
      clearWidthM: g.widthM + SURROUND_ANCHOR_GATEWAY_EASE_M,
      roadWidthM: g.widthM,
      gate: true,
      alignedWith: gateCorridor
        ? 'engine gateway: extraction rack ' + gateCorridor.corridorId + ' between ' + firstId(gateCorridor) + ' and ' + nextId(gateCorridor) + ' (RectangularSurroundAnchors)'
        : 'engine gateway: rack ' + (g.rackIndex + 1) + ' of ' + a.rackEnds.length + ' (RectangularSurroundAnchors)',
    }),
    corridors: Object.freeze(corridors.filter((c) => shownIds.has(firstId(c)) && shownIds.has(nextId(c)))),
    gateCorridor,
    summary: Object.freeze({
      source: a.source || 'engine:RectangularSurroundAnchors',
      widthM: a.widthM, lengthM: a.lengthM, rackCount: a.rackEnds.length, setbackM: a.setbackM,
      gateway: Object.freeze({ rackIndex: g.rackIndex, corridorIndex: gateCorridor ? gateCorridor.corridorIndex : null, xM: g.centre.x, zM: g.centre.y,
        widthM: g.widthM, outward: g.outwardDirection || 'South' }),
    }),
  });
}

// The entry gate at the hedge opening (plain data, world metres): the road axis frame from the entrance summary, two hanging
// posts just outside the track edges on the hedge line, and one leaf per post swung open outward by openAngleDeg.
function deriveEntryGate(entrance, road) {
  const G = SURROUND_ENTRY_GATE;
  const d = entrance.axis; // outward along the track (out of the woodland)
  const n = { x: -d.z, z: d.x }; // across the track
  const postAcrossM = road.widthM / 2 + G.postOutsideRoadM;
  const leafLengthM = postAcrossM - G.postSizeM / 2 - G.leafGapM;
  const angle = (G.openAngleDeg * Math.PI) / 180;
  const posts = [-1, 1].map((side) => Object.freeze({ side, xM: entrance.centre.xM + n.x * side * postAcrossM, zM: entrance.centre.zM + n.z * side * postAcrossM }));
  const leaves = posts.map((post) => {
    // Closed, a leaf points from its post across the track (towards the other post); open, it turns outward past square.
    const dirX = -n.x * post.side * Math.cos(angle) + d.x * Math.sin(angle);
    const dirZ = -n.z * post.side * Math.cos(angle) + d.z * Math.sin(angle);
    const hingeM = G.postSizeM / 2 + G.leafGapM;
    return Object.freeze({ side: post.side, hingeXM: post.xM + dirX * hingeM, hingeZM: post.zM + dirZ * hingeM, dirX, dirZ, lengthM: leafLengthM });
  });
  return Object.freeze({
    xM: entrance.centre.xM, zM: entrance.centre.zM, axis: entrance.axis, roadWidthM: road.widthM,
    posts: Object.freeze(posts), leaves: Object.freeze(leaves), openAngleDeg: G.openAngleDeg,
    look: 'wooden hanging posts, galvanised five-bar leaves swung open outward',
  });
}

// One cleared rack strip, read straight from a Core corridor record (no rack geometry is computed here).
function rackStripOf(c, gateCorridor) {
  return Object.freeze({
    ...c,
    entrance: Boolean(gateCorridor && gateCorridor.corridorIndex === c.corridorIndex),
    surface: 'compacted needles and earth with wheel ruts',
  });
}

// True when a plan outline point comes within the access road corridor (half width + margin) of any road leg.
function roadCorridorHit(road, x, z, margin) {
  const half = road.widthM / 2 + margin;
  for (let i = 0; i < road.line.length - 1; i++) {
    const a = road.line[i], b = road.line[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / l2) : 0;
    if (Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < half) return true;
  }
  return false;
}

// Pure, deterministic layout of the whole surround (plain data, world metres). areas: the displayed MapFrame areas (read
// only; never modified). Returns { available: false, reason } when there is no footprint. options.entrance (optional):
// { rackStart: { xM, zM }, rackEnd: { xM, zM } }, the central extraction rack line between the plots (a presentation
// derivation the caller already drew); with it the perimeter hedge gets one entrance and an outside gravel access road.
export function deriveSurroundLayout(areas, dims = SURROUND_DIMENSIONS, options = {}) {
  // options.anchors: Core's RectangularSurroundAnchors (Demo 1 rectangular woodlands); see surroundOptionsFromAnchors.
  const anchored = options && options.anchors ? surroundOptionsFromAnchors(options.anchors, areas) : null;
  if (anchored) {
    dims = Object.freeze({ ...dims, hedgeOffsetM: anchored.hedgeOffsetM });
    options = { ...options, entrance: anchored.entrance };
    areas = anchored.footprintAreas;
  }
  const fp = surroundFootprintOf(areas);
  const base = {
    option: 'round-2-option-3-sheltered-valley-farmland',
    derivation: 'presentation only: fixed scenery round the union of the displayed rack polygons (extent squares only for an '
      + 'area without a polygon); no simulated trees, no stand statistics, no forestry / ecology / financial calculation',
    displayOnly: true,
    presentationOnly: true,
  };
  if (!fp) return Object.freeze({ ...base, available: false, reason: 'no displayed area with a usable polygon or extent' });

  const { cxM, czM } = fp;
  const halfX = fp.halfXM, halfZ = fp.halfZM;
  const outside = (x, z) => distanceOutsideFootprint(fp, x, z);
  const clearOfStand = (x, z, radius) => outside(x, z) - radius >= dims.innerClearanceM - 1e-9;
  const reach = dims.reachM;

  // Farm lane past the south boundary; its far ends bend north (east) and south (west) up and down the valley sides.
  const laneZ = (x) => fp.minZM - dims.laneOffsetM + 62 * sstep(halfX + 35, halfX + 250, x - cxM) - 40 * sstep(halfX + 40, halfX + 260, cxM - x);
  // Stream along the valley floor, south of the lane.
  const streamZ = (x) => fp.minZM - 64 - 14 * Math.sin((x - cxM) / 70) - 6 * Math.sin((x - cxM) / 23 + 1);
  const farm = { xM: cxM + halfX + 130, zM: 0, yaw: 0.25 };
  farm.zM = laneZ(farm.xM) + 17;

  const rnd = mulberry32(3100);
  const planMeta = new Map(); // lane / field hedge plant -> bank plan metadata (kept out of the layout data)
  const hedges = []; // every hedge plant: { group, species, xM, zM, yaw, sx, sy, sz, tint, side? }
  const trees = [];  // every non-hedge tree: { kind, xM, zM, h, sx, yaw, tint }

  // 1. Perimeter hedge: one continuous line of overlapping shrubs right round the stand's outside contour (no gate, no
  //    gap, no survey line and no corner pegs), one closed line per separate stand. Species change in short runs along
  //    the line; the camera-facing south side is kept lower so it never hides the stand at the default view.
  const hedgeLines = contourLines(fp, dims.hedgeOffsetM, dims.hedgeSpacingM);
  const southFacing = (side, x, z) => side === 'south' || (side === 'corner' && nearestStandEdge(fp, x, z).nz < 0);
  // A plant whose lump would reach into the clearance band (only possible at the sharp inner corner of the line beside a
  // concave stand corner) is made a little smaller until it fits; its place in the line is kept so the hedge stays closed.
  const fitsClear = (p) => surroundPlanOutline(p, dims.blobMaxRadius, 32).every(([x, z]) => outside(x, z) >= dims.innerClearanceM + 0.01);
  const perimeter = [];
  let plantIndex = 0;
  hedgeLines.forEach((line, loop) => walk(line, true, (x, z, yaw) => {
    const i = plantIndex++;
    const side = footprintSideOf(fp, x, z);
    const southSide = southFacing(side, x, z);
    // Species change in short runs of four plants (about 4.4 m), in roughly the HEDGE_SHARES proportions.
    const pick = hash2(Math.floor(i / 4), 1, 308);
    let species = SURROUND_HEDGE_SPECIES[SURROUND_HEDGE_SPECIES.length - 1];
    for (let k = 0, acc = 0; k < HEDGE_SHARES.length; k++) {
      acc += HEDGE_SHARES[k];
      if (pick < acc) { species = SURROUND_HEDGE_SPECIES[k]; break; }
    }
    const jx = (rnd() - 0.5) * 0.3, jz = (rnd() - 0.5) * 0.3;
    const plant = { group: 'perimeter', loop, species, side, xM: x + jx, zM: z + jz, yaw,
      sx: 1.0 + rnd() * 0.25, sy: southSide ? 0.85 + rnd() * 0.25 : 1.15 + rnd() * 0.4, sz: 1.3 + rnd() * 0.4, tint: 0.86 + rnd() * 0.28 };
    for (let k = 0; k < 16 && !fitsClear(plant); k++) { plant.sx *= 0.92; plant.sz *= 0.92; }
    perimeter.push(plant);
  }));
  // Woodland entrance (only with options.entrance): cut the perimeter hedge where the access road crosses it.
  const entrance = deriveEntrance(fp, hedgeLines, perimeter, laneZ, options.entrance, dims);
  if (entrance.available) {
    const keep = perimeter.filter((p) => !entrance.removedIndex.has(p));
    perimeter.length = 0;
    perimeter.push(...keep, ...entrance.endCaps);
  }
  hedges.push(...perimeter);
  // Demo 1 entry gate, cleared extraction racks and the wheel ruts that carry the track onto the gateway's cleared rack.
  const entryGate = anchored && entrance.available ? deriveEntryGate(entrance.summary, entrance.road) : null;
  const rackStrips = anchored ? anchored.corridors.map((c) => rackStripOf(c, anchored.gateCorridor)) : [];
  const trackRuts = entryGate && anchored.gateCorridor && rackStrips.some((r) => r.entrance)
    ? Object.freeze({ offsetsM: Object.freeze([-SURROUND_RACK_STRIP.rutHalfGaugeM, SURROUND_RACK_STRIP.rutHalfGaugeM]), widthM: SURROUND_RACK_STRIP.rutWidthM,
      runsOnto: anchored.gateCorridor.corridorId })
    : null;
  const onRoad = entrance.available ? (x, z, margin) => roadCorridorHit(entrance.road, x, z, margin) : () => false;

  // Fixed-size hedgerow / field / copse tree record (presentation only; no simulation fields).
  // Clearance uses the conservative drawn radial envelope (crownEnvelopeM * h / refHeightM) plus a small explicit
  // safety margin so no twig or leaf card ever enters innerClearanceM (1.0 m); sx stays the manifest crown width.
  const ENVELOPE_SAFETY_MARGIN_M = 0.15;
  const BEECH_MODELS = ['beech-01', 'beech-02', 'beech-03'];
  const hawthorns = ['hawthorn-01', 'hawthorn-02', 'hawthorn-03'];
  const pickHawthorn = (k, salt) => hawthorns[Math.floor(hash2(k, salt, 317) * hawthorns.length)];
  const pickBeech = (k, salt) => BEECH_MODELS[Math.floor(hash2(k, salt, 319) * BEECH_MODELS.length) % BEECH_MODELS.length];
  const pickHedgerowModel = (k, salt, hawthornShare, oakShare) => {
    const r = hash2(k, salt, 323);
    if (r < hawthornShare) return pickHawthorn(k, salt + 1);
    if (r < hawthornShare + oakShare) return 'oak';
    return pickBeech(k, salt + 2);
  };
  const crownEnvelopeRadius = (model, h) => {
    const spec = SURROUND_HEDGEROW_MODELS[model];
    return spec ? spec.crownEnvelopeM * (h / spec.refHeightM) : 0;
  };
  const treeClearRadius = (t) => (t.kind === 'willow'
    ? t.sx * dims.treePlanRadius
    : Math.max(t.sx * dims.treePlanRadius, crownEnvelopeRadius(t.model, t.h)));
  const makeTree = (kind, model, x, z, tintLo = 0.88, tintSpan = 0.2) => {
    const spec = SURROUND_HEDGEROW_MODELS[model];
    const h = spec.hMin + rnd() * (spec.hMax - spec.hMin);
    const sx = (h / spec.refHeightM) * spec.refCrownWidthM;
    return { kind, model, xM: x, zM: z, h: r3(h), sx: r3(sx), yaw: rnd() * TWO_PI, tint: tintLo + rnd() * tintSpan };
  };
  const standardFits = (px, pz, envR, sx) => {
    const d = outside(px, pz);
    if (d - envR < dims.innerClearanceM - 1e-9 || d - sx * dims.treePlanRadius < dims.innerClearanceM - 1e-9) return false;
    if (d > MAX_STANDARD_OFFSET_M) return false;
    const s = footprintSideOf(fp, px, pz);
    if (southFacing(s, px, pz) || pz < fp.minZM) return false;
    if (Math.abs(pz - laneZ(px)) < dims.laneHalfWidthM + 1.2 || Math.abs(pz - streamZ(px)) < 3.6) return false;
    if (Math.abs(px - farm.xM) < 22 && Math.abs(pz - farm.zM) < 16) return false;
    if (onRoad(px, pz, 1.5)) return false;
    return true;
  };
  const placeStandard = (model, x, z, hInit, yaw, tint) => {
    const spec = SURROUND_HEDGEROW_MODELS[model];
    const heights = [hInit];
    if (hInit > spec.hMin + 0.05) heights.push((hInit + spec.hMin) / 2, spec.hMin);
    for (const hCand of heights) {
      const h = r3(hCand);
      const sx = r3((h / spec.refHeightM) * spec.refCrownWidthM);
      const envR = crownEnvelopeRadius(model, h);
      // Allow the spreading form to follow the bank through a bend without losing clearance.
      const need = envR + dims.innerClearanceM + ENVELOPE_SAFETY_MARGIN_M + (model === 'hawthorn-03' ? 0.5 : 0);
      let px = x, pz = z;
      for (let step = 0; step < 3; step++) {
        const cur = outside(px, pz);
        if (cur >= need) break;
        const edge = nearestStandEdge(fp, px, pz);
        if (!edge) break;
        px += edge.nx * (need - cur);
        pz += edge.nz * (need - cur);
      }
      if (standardFits(px, pz, envR, sx)) return { kind: 'standard', model, xM: px, zM: pz, h, sx, yaw, tint };
    }
    return null;
  };

  // Hedgerow standards on the field side of the perimeter hedge (not the south side), crowns kept clear of the stand.
  // Spring Hawthorn (A, B and gnarled C) is the primary gnarled hedgerow backbone, interspersed with mature sessile oak and beech.
  const PERIMETER_PATTERN = ['hawthorn-01', 'hawthorn-02', 'oak', 'hawthorn-03', 'hawthorn-01', 'beech', 'hawthorn-02', 'hawthorn-03'];
  let standardIndex = 0;
  let placedStandards = 0;
  for (const line of contourLines(fp, dims.standardOffsetM, 11)) for (const [x, z] of line) {
    const i = standardIndex++;
    const side = footprintSideOf(fp, x, z);
    if (southFacing(side, x, z) || z < fp.minZM || hash2(i, 2, 311) < 0.2) continue;
    const slot = PERIMETER_PATTERN[placedStandards % PERIMETER_PATTERN.length];
    const model = slot === 'beech' ? pickBeech(placedStandards, 11) : slot;
    placedStandards += 1;
    const spec = SURROUND_HEDGEROW_MODELS[model];
    const hInit = spec.hMin + rnd() * (spec.hMax - spec.hMin);
    const yaw = rnd() * TWO_PI;
    const tint = 0.88 + rnd() * 0.2;
    const placed = placeStandard(model, x, z, hInit, yaw, tint);
    if (placed) trees.push(placed);
  }

  // 2. Farm lane and its hedges.
  const lane = [];
  for (let x = cxM - reach; x <= cxM + reach + 1e-9; x += 3) lane.push([x, laneZ(x)]);
  // These sampling extents drive the seeded scenery sequence. Keep them independent of the
  // shader horizon so a mist adjustment cannot move existing boundary trees or field gateways.
  const laneHedgeReach = Math.min(reach - 35, 195);
  for (const sideOffset of [dims.laneHedgeOffsetM, -dims.laneHedgeOffsetM]) {
    const north = sideOffset > 0; // the lane runs west -> east, so left of travel is north
    walk(resample(offsetLine(lane, sideOffset), 1.7, false), false, (x, z, yaw, i) => {
      if (Math.hypot(x - cxM, z - czM) > laneHedgeReach) return;
      if (north && Math.abs(x - cxM) < halfX + dims.hedgeOffsetM + 5) return; // the perimeter hedge already stands here
      if (north && Math.abs(x - farm.xM) < 7) return;                          // farm entrance
      if (hash2(Math.floor(i / 3), north ? 1 : 2, 308) < 0.03) return;          // the odd field gateway
      const plant = { group: 'lane', species: hash2(i, 3, 312) < 0.3 ? 'hazel' : 'hawthorn', xM: x + (rnd() - 0.5) * 0.4, zM: z + (rnd() - 0.5) * 0.4, yaw,
        sx: 0.9 + rnd() * 0.3, sy: 1.0 + rnd() * 0.45, sz: 1.5 + rnd() * 0.5, tint: 0.84 + rnd() * 0.3 };
      hedges.push(plant);
      // Earth-and-stone bank plan (not part of the layout data): the planned (unjittered) line point and order.
      const meta = { kind: 'lane', side: north ? 1 : -1, seq: i, x, z, tree: null };
      planMeta.set(plant, meta);
      if (hash2(i, 5, 308) < 0.065) {
        // Directly south of the stand, keep lane trees as low hawthorn so tall oak/beech crowns never hide the stand.
        const inFrontOfStand = Math.abs(x - cxM) < halfX + 10;
        const model = inFrontOfStand ? pickHawthorn(i, north ? 21 : 23) : pickHedgerowModel(i, north ? 31 : 33, 0.65, 0.2);
        const t = makeTree('field', model, x, z);
        if (clearOfStand(t.xM, t.zM, treeClearRadius(t))) { trees.push(t); meta.tree = t; }
      }
    });
  }

  // 3. Field pattern: each point belongs to its nearest seed (irregular fields with straight-ish edges); a field hedge
  //    stands wherever two neighbouring lattice points belong to different fields.
  const GRID = 84;
  const seedCache = new Map(); // field seed per lattice cell (pure function of the cell, cached for speed)
  const seedOf = (gx, gz) => {
    const key = gx * 1000 + gz;
    let seed = seedCache.get(key);
    if (!seed) {
      seed = { id: key, x: gx * GRID + (hash2(gx, gz, 301) - 0.5) * 56, z: gz * GRID + (hash2(gx, gz, 302) - 0.5) * 56 };
      seedCache.set(key, seed);
    }
    return seed;
  };
  const nearestSeed = (x, z, out) => {
    const lx = x - cxM, lz = z - czM;
    const wx = lx + 16 * (fbm(lx / 60, lz / 60, 303, 2) - 0.5), wz = lz + 16 * (fbm(lx / 60, lz / 60, 304, 2) - 0.5);
    const gx0 = Math.round(wx / GRID), gz0 = Math.round(wz / GRID);
    let best = Infinity, pick = null;
    for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) {
      const seed = seedOf(gx, gz);
      const d = (seed.x - wx) * (seed.x - wx) + (seed.z - wz) * (seed.z - wz);
      if (d < best) { best = d; pick = seed; }
    }
    out.id = pick.id; out.x = pick.x + cxM; out.z = pick.z + czM;
    return out;
  };
  const hedgeFree = (x, z) => outside(x, z) < dims.hedgeOffsetM + 6 || Math.abs(z - laneZ(x)) < 5.6 || Math.abs(z - streamZ(x)) < 3.6
    || (Math.abs(x - farm.xM) < 22 && Math.abs(z - farm.zM) < 16);
  const scratchSeed = { id: 0, x: 0, z: 0 };
  // Trim outer field-hedge rings buried past the summer haze horizon (SURROUND_MIST.fullM) while keeping ~1-2 fields crisp.
  const STEP = 3.5, fieldReach = Math.min(reach - 55, 183.5), here = { id: 0, x: 0, z: 0 }, there = { id: 0, x: 0, z: 0 };
  for (let lz = -fieldReach; lz < fieldReach; lz += STEP) for (let lx = -fieldReach; lx < fieldReach; lx += STEP) {
    if (Math.hypot(lx, lz) > fieldReach) continue;
    const x = cxM + lx, z = czM + lz;
    nearestSeed(x, z, here);
    for (const s of [[STEP, 0], [0, STEP]]) {
      nearestSeed(x + s[0], z + s[1], there);
      if (there.id === here.id) continue;
      const ex = x + s[0] / 2 + (rnd() - 0.5) * 0.8, ez = z + s[1] / 2 + (rnd() - 0.5) * 0.8;
      if (hedgeFree(ex, ez) || hash2(Math.round(ex / 6), Math.round(ez / 6), 309) < 0.03) continue;
      // The boundary between two fields runs at right angles to the line joining their seeds.
      const yaw = yawAlong(-(there.z - here.z), there.x - here.x);
      const plant = { group: 'field', species: fbm(ex / 30, ez / 30, 307, 2) > 0.55 ? 'hazel' : 'hawthorn', xM: ex, zM: ez, yaw,
        sx: 0.95 + rnd() * 0.4, sy: 0.85 + rnd() * 0.5, sz: 2.4 + rnd() * 0.5, tint: 0.84 + rnd() * 0.3 };
      hedges.push(plant);
      // Earth-and-stone bank plan (not part of the layout data): which pair of fields this boundary point divides.
      const lowFirst = here.id < there.id;
      const meta = { kind: 'field', pair: lowFirst ? here.id + ':' + there.id : there.id + ':' + here.id, x: ex, z: ez,
        ax: lowFirst ? here.x : there.x, az: lowFirst ? here.z : there.z, bx: lowFirst ? there.x : here.x, bz: lowFirst ? there.z : here.z, tree: null };
      planMeta.set(plant, meta);
      if (rnd() < 0.045) {
        const model = pickHedgerowModel(trees.length, 41, 0.66, 0.19);
        const t = makeTree('field', model, ex, ez);
        if (clearOfStand(t.xM, t.zM, treeClearRadius(t))) { trees.push(t); meta.tree = t; }
      }
    }
  }
  const fieldLook = (id) => {
    const pick = hash2(id, 1, 305), tone = 0.94 + hash2(id, 2, 305) * 0.12, angle = hash2(id, 3, 305) * Math.PI;
    if (pick < 0.16) return { use: 'hay', tone, stripes: 0.06, angle };
    if (pick < 0.3) return { use: 'rushy', tone, stripes: 0, angle };
    if (pick < 0.41) return { use: 'barley', tone, stripes: 0.05, angle };
    return { use: 'pasture' + Math.floor(hash2(id, 4, 305) * 4), tone, stripes: 0, angle };
  };

  // 4. Solitary field trees, copses on the valley sides (where the ground has risen) and willows along the stream.
  const scatterTrees = (count, minR, maxR, accept, add) => {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 40; tries++) {
      const r = minR + (maxR - minR) * Math.sqrt(rnd()), a = rnd() * TWO_PI;
      const x = cxM + Math.cos(a) * r, z = czM + Math.sin(a) * r;
      if (accept(x, z) && add(x, z) !== false) placed += 1;
    }
  };
  const visibleTreeReach = Math.min(reach - 55, 175);
  scatterTrees(14, 45, visibleTreeReach, (x, z) => !hedgeFree(x, z), (x, z) => {
    const model = pickHedgerowModel(trees.length, 53, 0.22, 0.44);
    const t = makeTree('field', model, x, z);
    if (!clearOfStand(t.xM, t.zM, treeClearRadius(t))) return false;
    trees.push(t);
    return true;
  });
  const valleySide = (x, z) => sstep(50, 260, z - fp.maxZM) + sstep(110, 280, fp.minZM - z) > 0.25;
  scatterTrees(4, 115, visibleTreeReach, valleySide, (cx, cz) => {
    for (let i = 0; i < 10; i++) {
      const a = rnd() * TWO_PI, r = Math.sqrt(rnd()) * 18;
      const model = pickHedgerowModel(trees.length, 67, 0.26, 0.4);
      const t = makeTree('copse', model, cx + Math.cos(a) * r, cz + Math.sin(a) * r);
      if (clearOfStand(t.xM, t.zM, treeClearRadius(t))) trees.push(t);
    }
  });
  for (let x = cxM - (reach - 50); x < cxM + reach - 50; x += 7 + rnd() * 6) {
    const z = streamZ(x) + (rnd() < 0.5 ? -2.4 : 2.4), h = 4 + rnd() * 3.5;
    trees.push({ kind: 'willow', model: 'willow', xM: x, zM: z, h, sx: h * (1.0 + rnd() * 0.3), yaw: rnd() * TWO_PI, tint: 0.88 + rnd() * 0.24 });
  }
  // Crown width, then the stand-clearance rule for every tree (conservative drawn envelope never enters innerClearanceM).
  for (const t of trees) if (!t.sx) t.sx = t.h * (0.95 + rnd() * 0.3);
  // The access road (with an entrance) is kept clear: no tree trunk on it, no lane / field hedge plant over it.
  const keptTrees = [];
  for (const t of trees) {
    const dist = outside(t.xM, t.zM);
    if (dist - treeClearRadius(t) < dims.innerClearanceM - 1e-9) continue;
    if (Math.hypot(t.xM - cxM, t.zM - czM) >= reach - 10) continue;
    const roadMargin = t.model.startsWith('hawthorn-') ? treeClearRadius(t) : 1.5;
    if (onRoad(t.xM, t.zM, roadMargin)) continue;
    t.distM = r3(dist);
    keptTrees.push(t);
  }
  // Lane and field hedges that would reach into the clearance band are dropped; the perimeter line is built far enough out
  // that none of its plants ever does (asserted by the tests), so it is never thinned.
  const keptHedges = hedges.filter((p) => p.group === 'perimeter'
    || (surroundPlanOutline(p, dims.blobMaxRadius).every(([x, z]) => outside(x, z) >= dims.innerClearanceM)
      && !surroundPlanOutline(p, dims.blobMaxRadius).some(([x, z]) => onRoad(x, z, 0.3))));
  // Earth-and-stone banks along the perimeter (through the standards), the lane and the field boundaries.
  const hedgerowBanks = deriveHedgerowBanks({ fp, dims, hedgeLines, keptHedges, keptTrees, planMeta,
    road: entrance.available ? entrance.road : null, westApproach: anchored?.entrance.westGate, treeClearRadius, standardFits });

  // 5. A few cattle in the field east of the wood, and the farmstead up the lane.
  const cattle = [];
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TWO_PI, r = 2 + Math.sqrt(rnd()) * 11;
    const x = fp.maxXM + 29 + Math.cos(a) * r, z = czM - 3 + Math.sin(a) * r * 1.3;
    cattle.push({ coat: ['dark', 'brown', 'pale'][i % 3], xM: x, zM: z, yaw: rnd() * TWO_PI, s: 0.95 + rnd() * 0.15, tint: 0.92 + rnd() * 0.14 });
  }

  const sides = { north: 0, south: 0, east: 0, west: 0, corner: 0 };
  for (const p of perimeter) sides[p.side] += 1;
  const speciesCount = Object.fromEntries(SURROUND_HEDGE_SPECIES.map((s) => [s, perimeter.filter((p) => p.species === s).length]));
  return Object.freeze({
    ...base,
    available: true,
    reason: null,
    footprint: fp,
    dims,
    extent: Object.freeze({ minXM: cxM - reach, maxXM: cxM + reach, minZM: czM - reach, maxZM: czM + reach }),
    // Core's anchors when they drove this layout (null otherwise): the source, plot, setback and gateway it followed.
    anchors: anchored ? Object.freeze({ ...anchored.summary, footprint: anchored.footprintSource, hedgeOffsetM: dims.hedgeOffsetM,
      entranceAligned: Boolean(entrance.available) }) : null,
    perimeter: Object.freeze({ offsetM: dims.hedgeOffsetM, line: hedgeLines[0], lines: hedgeLines, loops: hedgeLines.length,
      follows: 'outside contour of the union of the displayed rack polygons', plants: perimeter.length, sides: Object.freeze(sides),
      species: Object.freeze(speciesCount), continuous: !entrance.available, gate: Boolean(entryGate), surveyLine: false, cornerPegs: false,
      entrance: entrance.summary }),
    // Woodland entry gate at the hedge opening (Demo 1 anchors only; null otherwise).
    entryGate,
    // Cleared extraction racks, one per displayed corridor of Core's read-out ([] without anchors or corridors).
    rackStrips: Object.freeze(rackStrips),
    // Wheel ruts along the access track when it runs onto a cleared rack (null otherwise).
    trackRuts,
    // Outside grey crushed-stone access road from the farm lane to the woodland entrance (null without an entrance).
    accessRoad: entrance.available ? entrance.road : null,
    hedges: keptHedges,
    trees: keptTrees,
    // Where the earth-and-stone kit modules go (drawn by geometry.js buildHedgerowBankLayer; presentation only).
    hedgerowBanks,
    lane: Object.freeze({ line: lane, halfWidthM: dims.laneHalfWidthM }),
    stream: resample(Array.from({ length: Math.ceil((2 * reach) / 4) + 1 }, (_, i) => cxM - reach + i * 4).map((x) => [x, streamZ(x)]), 4, false),
    farm: Object.freeze(farm),
    cattle,
    // Functions used by the ground painter (pure, deterministic; not data).
    fieldAt: (x, z) => nearestSeed(x, z, scratchSeed).id,
    fieldLook,
    laneZ,
    streamZ,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Earth-and-Stone Pass 2: 6 m woodland and field modules with 2.5 m tapered ends.
// Pure data in world metres; geometry.js draws it in the sibling 'surround-hedgerow-banks' group. Presentation only.
//
//   - Woodland perimeter: one closed bank per outer loop. Its centre line starts from the planned perimeter hedge line
//     (hedgeOffsetM outside the stand) and is moved out, along the outward direction from the stand, so that it passes
//     EXACTLY through every hedgerow standard (hawthorn / sessile oak / beech): their trunks sprout straight out of the
//     bank and the trees themselves are not moved. Alternate full_a and full_b on all sides of the woodland.
//   - Farm lane and field boundaries: field_low banks along the planned lane hedge lines and along the field boundaries
//     (lattice hedge points grouped per pair of neighbouring fields and smoothed), each bent locally through its own lane /
//     field hedgerow trees.
//   - A bank is cut where the access road passes (woodland entrance) and wherever the plan has a gap (field gateways); every
//     open run ends in stone_hedge_endcap (never a flat cut), unless it runs into another bank (a hedge junction).
//   - Modules follow the centre line as straight chords (scaled 0.55-1.25 along their length on curves and short runs), with
//     deterministic full_a / full_b alternation, occasional gappy stretches and 180-degree flips.
// ---------------------------------------------------------------------------------------------------------------

export const SURROUND_HEDGEBANK = Object.freeze({
  moduleLengthM: 6.0,
  endcapLengthM: 2.5,
  // Outer limits of the Pass 2 cards in local metres. The end-cap nose has no overhang.
  planHalfWidthM: 1.88,
  overhangM: 0.70,
  capBackM: 0.60,
  minScale: 0.55,
  maxScale: 1.25,
  // Below this span between the cap joints use just the tapered ends, within their scale limits.
  stubSpanM: 1.8,
  capMinScale: 0.6,
  capMaxScale: 1.75,
  // A module chord never strays more than this from the centre line (so curves never pull a bank towards the stand).
  sagM: 0.2,
  // Perimeter points whose outward direction points this much south (or more) anchor the bank near the planned line.
  southFacingNz: -0.5,
  // Banks (and end-cap noses) stop this far from the access-road centre line (road half width 2.0 m + 0.8 m); where a
  // bank runs alongside the road, it also stops where either side (planHalfWidthM out) comes within the road half width
  // + roadSideMarginM.
  roadCutHalfM: 2.8,
  roadSideMarginM: 0.2,
  // Banks are planned (and drawn) only up to this distance from the stand: beyond it the closer summer haze is already
  // well past halfway and rising towards fullM (SURROUND_MIST). Runs are cut there and end in end-caps like any other gap.
  reachM: 135,
  // A hedge-junction end counts as buried only within this of the neighbour's centre line (its earth bank is about
  // 0.97 m wide each side); and on an end-cap only along its full-width first capFullWidthM (not the tapered nose).
  bankBuryM: 0.3,
  // The planner accepts a landing only this much inside bankBuryM (rounding / re-lay margin).
  buryMarginM: 0.02,
  capFullWidthM: 1.5,
  // A run whose end-cap or end module would still touch the stand clearance or the road is shortened from that end in
  // steps of trimStepM (at most trimMaxM) and re-laid, so every open end keeps its end-cap (nothing is silently dropped).
  trimStepM: 0.5,
  trimMaxM: 8,
  // An open run end within this distance of another bank joins it (hedge junction, no end-cap).
  junctionM: 4.0,
  gappyShare: Object.freeze({ lane: 0.1, field: 0.1 }),
  // A boundary tree counts as sprouting from the bank when its trunk is within this of a module centre line (the kit keeps
  // |Y| < 0.30 m free of shrub cards for trunks).
  sproutBandM: 0.15,
});

const HB = SURROUND_HEDGEBANK;

// The planner cuts runs at reachM. Keep every planned instance on LOD0, even if its centre
// falls beyond the cut. Use finite thresholds so diagnostics survive JSON serialization.
export const BANK_DRAW_OPTIONS = Object.freeze({ lodDistancesM: Object.freeze([Number.MAX_VALUE, Number.MAX_VALUE]) });

function polyLengths(pts, closed) {
  const n = pts.length, m = closed ? n : n - 1, S = [0];
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return S;
}

function polyPointAt(pts, S, closed, s) {
  const L = S[S.length - 1];
  s = closed ? ((s % L) + L) % L : Math.min(L, Math.max(0, s));
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S[mid] <= s) lo = mid; else hi = mid; }
  const a = pts[lo % pts.length], b = pts[(lo + 1) % pts.length], seg = S[lo + 1] - S[lo];
  const t = seg > 1e-12 ? (s - S[lo]) / seg : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Largest perpendicular distance of the centre line between arc positions s0 and s1 from the straight chord joining them.
function chordSag(pts, S, closed, s0, s1, step) {
  const a = polyPointAt(pts, S, closed, s0), b = polyPointAt(pts, S, closed, s1);
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 1e-9) return Infinity;
  let worst = 0;
  for (let s = s0 + step; s < s1; s += step) {
    const p = polyPointAt(pts, S, closed, s);
    worst = Math.max(worst, Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / len);
  }
  return worst;
}

// Distance from a point to a polyline ([[x, z], ...], open).
function distanceToPolyline(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / l2) : 0;
    best = Math.min(best, Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)));
  }
  return best;
}

// Corners of a module's conservative plan rectangle (world metres): along -/+ (half length + overhang) and across
// -/+ planHalfWidthM, about its origin. For the end-cap the span is 0..2.5 (cards reach 0.60 m back into the neighbour).
export function hedgebankPlanCorners(m) {
  const cap = m.module === 'endcap';
  const a0 = cap ? -HB.capBackM * m.sx : -(HB.moduleLengthM / 2 + HB.overhangM) * m.sx;
  const a1 = cap ? HB.endcapLengthM * m.sx : (HB.moduleLengthM / 2 + HB.overhangM) * m.sx;
  const w = HB.planHalfWidthM, out = [];
  for (const along of [a0, (a0 + a1) / 2, a1]) for (const across of [-w, 0, w]) {
    out.push([m.xM + m.dirX * along - m.dirZ * across, m.zM + m.dirZ * along + m.dirX * across]);
  }
  return out;
}

function deriveHedgerowBanks(ctx) {
  const { fp, dims, hedgeLines, keptHedges, keptTrees, planMeta, road } = ctx;
  const outside = (x, z) => distanceOutsideFootprint(fp, x, z);
  const roadDist = road ? (x, z) => distanceToPolyline(road.line, x, z) : () => Infinity;
  const onRoadCut = (x, z) => roadDist(x, z) < HB.roadCutHalfM;
  const keptTreeSet = new Set(keptTrees);
  const runs = [];

  // ---- 1. Woodland perimeter: planned line moved out through every hedgerow standard ----------
  // Keep the engine's entrance and hedge lines intact. Only the wider bank needs extra clearance for
  // its crown, including room for the overhanging cards across a bend.
  const bankOffset = Math.max(dims.hedgeOffsetM, dims.innerClearanceM + HB.planHalfWidthM + HB.overhangM);
  const standards = keptTrees.filter((t) => t.kind === 'standard');
  hedgeLines.forEach((line, loop) => {
    const n = line.length;
    if (n < 3) return;
    const base = line.map(([x, z]) => {
      const e = nearestStandEdge(fp, x, z);
      const d = e ? Math.max(e.distanceM, 1e-6) : dims.hedgeOffsetM;
      const ux = e ? (x - e.xM) / d : 0, uz = e ? (z - e.zM) / d : -1;
      return { x, z, cx: e ? e.xM : x, cz: e ? e.zM : z, ux, uz, south: uz <= HB.southFacingNz };
    });
    // Anchors: index -> { offset, tree }. South-facing points keep the bank offset; each standard pins its nearest point.
    const anchorOffset = new Array(n).fill(null);
    const anchorTree = new Array(n).fill(null);
    base.forEach((b, k) => { if (b.south) anchorOffset[k] = bankOffset; });
    for (const t of standards) {
      const dT = outside(t.xM, t.zM);
      let bestK = -1, best = Infinity;
      base.forEach((b, k) => {
        const qx = b.cx + b.ux * dT, qz = b.cz + b.uz * dT, d = Math.hypot(qx - t.xM, qz - t.zM);
        if (d < best) { best = d; bestK = k; }
      });
      if (bestK < 0 || best > 2.5 || anchorTree[bestK]) continue;
      anchorOffset[bestK] = dT;
      anchorTree[bestK] = t;
    }
    const anchors = [];
    for (let k = 0; k < n; k++) if (anchorOffset[k] !== null) anchors.push(k);
    const offsetAt = new Array(n);
    if (!anchors.length) {
      offsetAt.fill(bankOffset);
    } else {
      for (let k = 0; k < n; k++) {
        if (anchorOffset[k] !== null) { offsetAt[k] = anchorOffset[k]; continue; }
        // Previous and next anchor round the closed loop; smooth (cosine) blend between their offsets.
        let p = k, q = k, dp = 0, dq = 0;
        do { p = (p - 1 + n) % n; dp += 1; } while (anchorOffset[p] === null);
        do { q = (q + 1) % n; dq += 1; } while (anchorOffset[q] === null);
        const t = dp / (dp + dq), w = 0.5 - 0.5 * Math.cos(Math.PI * t);
        offsetAt[k] = Math.max(bankOffset, anchorOffset[p] * (1 - w) + anchorOffset[q] * w);
      }
    }
    // Centre line: each planned point moved out along its outward direction; standards are exact vertices. Points that end
    // up nearer the stand than intended (the crossing legs at a concave stand corner) are dropped.
    const pts = [], fixed = [];
    base.forEach((b, k) => {
      const t = anchorTree[k];
      const p = t ? [t.xM, t.zM] : [b.cx + b.ux * offsetAt[k], b.cz + b.uz * offsetAt[k]];
      if (!t && outside(p[0], p[1]) < offsetAt[k] - 0.05) return;
      pts.push(p);
      fixed.push(t);
    });
    if (pts.length < 3) return;
    runs.push({ group: 'perimeter', loop, closed: true, pts, fixed });
  });

  // ---- 2. Farm lane runs: consecutive kept lane plants on each side; points on the planned line (unjittered) ----------
  const laneBySide = new Map();
  const fieldByPair = new Map();
  for (const h of keptHedges) {
    const m = planMeta.get(h);
    if (!m) continue;
    if (m.kind === 'lane') {
      if (!laneBySide.has(m.side)) laneBySide.set(m.side, []);
      laneBySide.get(m.side).push(m);
    } else if (m.kind === 'field') {
      if (!fieldByPair.has(m.pair)) fieldByPair.set(m.pair, []);
      fieldByPair.get(m.pair).push(m);
    }
  }
  for (const side of [...laneBySide.keys()].sort((a, b) => a - b)) {
    const list = laneBySide.get(side).sort((a, b) => a.seq - b.seq);
    let cur = [];
    const flush = () => {
      if (cur.length >= 2) {
        runs.push({ group: 'lane', closed: false, pts: cur.map((m) => [m.x, m.z]),
          fixed: cur.map((m) => (m.tree && keptTreeSet.has(m.tree) ? m.tree : null)) });
      }
      cur = [];
    };
    for (const m of list) {
      if (cur.length && m.seq !== cur[cur.length - 1].seq + 1) flush();
      cur.push(m);
    }
    flush();
  }

  // ---- 3. Field boundary runs: lattice hedge points of each field pair, ordered along the boundary, split at gaps, then
  //         smoothed; the line is bent locally (and pinned) through each kept field hedgerow tree --------------------------
  for (const pair of [...fieldByPair.keys()].sort()) {
    const list = fieldByPair.get(pair);
    const m0 = list[0];
    const vx = m0.bx - m0.ax, vz = m0.bz - m0.az, vl = Math.hypot(vx, vz) || 1;
    const nvx = vx / vl, nvz = vz / vl;          // across the boundary (seed to seed)
    const tux = -nvz, tuz = nvx;                  // along the boundary
    const items = list.map((m) => ({ m, t: m.x * tux + m.z * tuz, s: m.x * nvx + m.z * nvz })).sort((a, b) => a.t - b.t || a.s - b.s);
    let group = [];
    const flush = () => {
      if (group.length >= 2 && group[group.length - 1].t - group[0].t >= 3.0) {
        const t0 = group[0].t, t1 = group[group.length - 1].t;
        const steps = Math.max(1, Math.ceil(t1 - t0));
        const sAt = (t) => {
          let wsum = 0, ssum = 0;
          for (const it of group) { const w = Math.exp(-((it.t - t) * (it.t - t)) / 18); wsum += w; ssum += w * it.s; }
          return ssum / wsum;
        };
        const ts = Array.from({ length: steps + 1 }, (_, i) => t0 + ((t1 - t0) * i) / steps);
        const ss = ts.map(sAt);
        const trees = group.filter((it) => it.m.tree && keptTreeSet.has(it.m.tree));
        for (const it of trees) {
          const tt = it.t, delta = it.s - sAt(tt);
          for (let i = 0; i < ts.length; i++) ss[i] += delta * Math.exp(-((ts[i] - tt) * (ts[i] - tt)) / 6.25);
        }
        // Exact tree vertices replace the nearest resampled point (the bump above makes the neighbours agree).
        const pts = ts.map((t, i) => [t * tux + ss[i] * nvx, t * tuz + ss[i] * nvz]);
        const fixed = new Array(pts.length).fill(null);
        for (const it of trees) {
          let k = 0;
          for (let i = 1; i < ts.length; i++) if (Math.abs(ts[i] - it.t) < Math.abs(ts[k] - it.t)) k = i;
          if (fixed[k]) continue;
          pts[k] = [it.m.tree.xM, it.m.tree.zM];
          fixed[k] = it.m.tree;
        }
        runs.push({ group: 'field', closed: false, pts, fixed });
      } else {
        // A short remnant between gateways can still carry a boundary tree. Keep its two tapered
        // ends on the field tangent instead of leaving the tree stranded between longer runs.
        for (const { m } of group) {
          if (!m.tree || !keptTreeSet.has(m.tree)) continue;
          const half = HB.capMinScale * HB.endcapLengthM;
          const pts = [-half, 0, half].map(d => [m.x + d * tux, m.z + d * tuz]);
          runs.push({ group: 'field', closed: false, pts, fixed: [null, m.tree, null], ends: ['cap', 'cap'] });
        }
      }
      group = [];
    };
    for (const it of items) {
      if (group.length && it.t - group[group.length - 1].t > 6.0) flush();
      group.push(it);
    }
    flush();
  }

  // ---- 4. Road and reach cuts: split runs where the bank would reach the access road (its centre line within
  //         roadCutHalfM of the road centre line, or either bank side within the road corridor where the bank runs
  //         alongside it) or where it lies beyond the drawing reach (reachM from the stand; the far mist) -----------------
  const roadClearM = road ? road.widthM / 2 + HB.roadSideMarginM : 0;
  const badAt = (x, z, nx, nz) => outside(x, z) > HB.reachM || onRoadCut(x, z) ||
    (road && (roadDist(x + nx * HB.planHalfWidthM, z + nz * HB.planHalfWidthM) < roadClearM ||
      roadDist(x - nx * HB.planHalfWidthM, z - nz * HB.planHalfWidthM) < roadClearM));
  const normalsOf = (pts, closed) => pts.map((p, i) => {
    const n = pts.length;
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
    return [-tz / tl, tx / tl];
  });
  const cutRuns = [];
  for (const run of runs) {
    const { pts, fixed } = run;
    const n = pts.length;
    const nrm = normalsOf(pts, run.closed);
    const bad = pts.map(([x, z], i) => badAt(x, z, nrm[i][0], nrm[i][1]));
    if (!bad.some(Boolean)) { cutRuns.push(run); continue; }
    if (bad.every(Boolean)) continue;
    // Walk from the first good point after a bad one (closed) or from the start (open); emit maximal good stretches.
    const order = [];
    if (run.closed) {
      let k0 = bad.findIndex((b, i) => b && !bad[(i + 1) % n]);
      for (let i = 1; i <= n; i++) order.push((k0 + i) % n);
    } else {
      for (let i = 0; i < n; i++) order.push(i);
    }
    let cur = null;
    const edgePoint = (gi, bi) => {
      // Last good point on the segment from good gi to bad bi (bisection on the same cut test).
      let lo = 0, hi = 1;
      const g = pts[gi], b = pts[bi], [nx, nz] = nrm[gi];
      for (let it = 0; it < 32; it++) {
        const mid = (lo + hi) / 2, x = g[0] + (b[0] - g[0]) * mid, z = g[1] + (b[1] - g[1]) * mid;
        if (badAt(x, z, nx, nz)) hi = mid; else lo = mid;
      }
      return [g[0] + (b[0] - g[0]) * lo, g[1] + (b[1] - g[1]) * lo];
    };
    for (let j = 0; j < order.length; j++) {
      const i = order[j];
      if (!bad[i]) {
        if (!cur) {
          cur = { ...run, closed: false, pts: [], fixed: [], ends: ['cap', 'cap'] };
          const prev = run.closed ? (i - 1 + n) % n : i - 1;
          if (prev >= 0 && bad[prev]) { cur.pts.push(edgePoint(i, prev)); cur.fixed.push(null); }
          else if (!run.closed && i === 0) cur.ends[0] = null;
        }
        cur.pts.push(pts[i]); cur.fixed.push(fixed[i]);
      }
      const next = run.closed ? order[(j + 1) % order.length] : order[j + 1];
      const endsHere = !bad[i] && (next === undefined || bad[next] || (run.closed && j === order.length - 1));
      if (endsHere && cur) {
        if (next !== undefined && bad[next]) { cur.pts.push(edgePoint(i, next)); cur.fixed.push(null); }
        else if (!run.closed) cur.ends[1] = null;
        if (cur.pts.length >= 2) cutRuns.push(cur);
        cur = null;
      }
    }
  }

  // At a custom west entrance, leave a proper field gateway instead of a short island
  // of bank beside the gravel. Do this before joins so neighbouring ends still get caps.
  if (ctx.westApproach && road) {
    for (let i = cutRuns.length - 1; i >= 0; i--) {
      const run = cutRuns[i];
      if (run.group !== 'field' || polyLengths(run.pts, false).at(-1) >= 2 * HB.moduleLengthM ||
          !run.pts.some(([x, z]) => roadDist(x, z) < road.widthM / 2 + HB.moduleLengthM)) continue;
      cutRuns.splice(i, 1);
      for (const tree of run.fixed) {
        if (tree && keptTreeSet.delete(tree)) keptTrees.splice(keptTrees.indexOf(tree), 1);
      }
    }
  }

  // ---- 5. Open run ends: join a neighbouring bank (junction) or end in an end-cap -------------------------------------
  const finalRuns = cutRuns.map((r, id) => ({ ...r, id, ends: r.closed ? ['closed', 'closed'] : (r.ends ? r.ends.slice() : [null, null]) }));
  const GRID = 4;
  const cells = new Map();
  finalRuns.forEach((r) => r.pts.forEach(([x, z], i) => {
    const key = Math.floor(x / GRID) + ',' + Math.floor(z / GRID);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([r.id, i, x, z]);
  }));
  const nearestOther = (runId, x, z) => {
    let best = null, bd = HB.junctionM;
    const gx = Math.floor(x / GRID), gz = Math.floor(z / GRID);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const [rid, i, px, pz] of cells.get((gx + dx) + ',' + (gz + dz)) || []) {
        if (rid === runId) continue;
        const d = Math.hypot(px - x, pz - z);
        if (d < bd - 1e-12 || (Math.abs(d - bd) <= 1e-12 && best && (rid < best[0] || (rid === best[0] && i < best[1])))) { bd = d; best = [rid, i, px, pz]; }
      }
    }
    return best;
  };
  for (const r of finalRuns) {
    if (r.closed) continue;
    for (const end of [0, 1]) {
      if (r.ends[end] === 'cap') continue; // a road cut always ends in an end-cap
      const p = end === 0 ? r.pts[0] : r.pts[r.pts.length - 1];
      const hit = nearestOther(r.id, p[0], p[1]);
      const ok = hit && Math.hypot(hit[2] - p[0], hit[3] - p[1]) > 1e-6 &&
        [0.25, 0.5, 0.75, 1].every((t) => {
          const x = p[0] + (hit[2] - p[0]) * t, z = p[1] + (hit[3] - p[1]) * t;
          return !onRoadCut(x, z) && outside(x, z) >= dims.innerClearanceM + HB.planHalfWidthM + HB.sagM;
        });
      if (ok) {
        r.ends[end] = 'junction';
        if (end === 0) { r.pts.unshift([hit[2], hit[3]]); r.fixed.unshift(null); }
        else { r.pts.push([hit[2], hit[3]]); r.fixed.push(null); }
      } else {
        r.ends[end] = 'cap';
      }
    }
  }

  // ---- 6. Modules along each run --------------------------------------------------------------------------------------
  const modules = [];
  let skippedShortRuns = 0, droppedModules = 0, trimmedRuns = 0;
  const typeFor = (run, k) => {
    if (run.group === 'perimeter') return k % 2 === 0 ? 'full_a' : 'full_b';
    return hash2(run.id, k, 333) < HB.gappyShare[run.group] ? 'gappy' : 'field_low';
  };
  const planOk = (m) => hedgebankPlanCorners(m).every(([x, z]) => outside(x, z) >= dims.innerClearanceM - 1e-9 && roadDist(x, z) >= (road ? road.widthM / 2 : 0));
  const pushModule = (m) => {
    if (!planOk(m)) { droppedModules += 1; return false; }
    m.distM = r3(outside(m.xM, m.zM));
    modules.push(m);
    return true;
  };

  // Lays one run (or a trimmed version of it) and returns its modules; joints[] name the shared chord ends ('run:cut').
  const layRun = (run, pts, fixed, ends) => {
    const closed = run.closed;
    const S = polyLengths(pts, closed);
    const L = S[S.length - 1];
    const capA = !closed && ends[0] === 'cap', capB = !closed && ends[1] === 'cap';
    // If a trunk would fall just inside a taper or its neighbouring short chord, put the joint at
    // the trunk instead. The cap nose stays at the gateway and the tree keeps its original position.
    const fixedS = S.filter((_, i) => fixed[i]);
    const capLength = (start) => {
      const d = start ? fixedS[0] : L - fixedS[fixedS.length - 1];
      return d >= HB.endcapLengthM * HB.capMinScale && d <= HB.endcapLengthM * HB.capMaxScale ? d : HB.endcapLengthM;
    };
    let span0 = capA ? capLength(true) : 0, span1 = capB ? L - capLength(false) : L;
    // Do not turn a longer run into a stub whose caps would have to stretch beyond their noses.
    if (span1 - span0 < HB.stubSpanM && L > (Number(capA) + Number(capB)) * HB.capMaxScale * HB.endcapLengthM) {
      span0 = capA ? HB.endcapLengthM : 0;
      span1 = capB ? L - HB.endcapLengthM : L;
    }
    const runModules = [];
    if (!closed && span1 - span0 < HB.stubSpanM) {
      // Short stub (no room for even a shortened 6 m module): end-caps only, stretched or shrunk so each nose lands on its
      // run end: two back to back when both ends are caps, one reaching back to the junction otherwise.
      if (L < 3.0 - 1e-9) return { mods: null, L };
      // A single cap starts exactly at the junction end (so its full-width base sits in the neighbouring bank).
      const both = capA && capB;
      const middle = fixedS.find(d => Math.min(d, L - d) >= HB.capMinScale * HB.endcapLengthM &&
        Math.max(d, L - d) <= HB.capMaxScale * HB.endcapLengthM) ?? L / 2;
      for (const [want, sEnd, sOrigin, tag] of [[capA, 0, both ? middle : L, 'start'], [capB, L, both ? middle : 0, 'end']]) {
        if (!want) continue;
        const o = polyPointAt(pts, S, false, sOrigin), e = polyPointAt(pts, S, false, sEnd), dl = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1;
        runModules.push({ module: 'endcap', group: run.group, run: run.id, cap: tag, xM: o[0], zM: o[1],
          dirX: (e[0] - o[0]) / dl, dirZ: (e[1] - o[1]) / dl, sx: Math.min(HB.capMaxScale, dl / HB.endcapLengthM), flip: false,
          joints: [both ? run.id + ':mid' : null, null], arcS: sEnd === 0 ? 0 : L });
      }
    } else {
      // Fixed breakpoints: the span ends and every pinned tree vertex not too close to another breakpoint.
      const breaks = closed ? [] : [span0, span1];
      for (const s of fixedS) {
        // A pinned tree becomes a breakpoint (the chord passes exactly through its trunk) unless that would leave a piece
        // shorter than the minimum cap (1.5 m) next to it.
        const gap = HB.capMinScale * HB.endcapLengthM;
        if (!closed && (s < span0 + gap || s > span1 - gap)) continue;
        if (breaks.some((b) => Math.abs(b - s) < gap) || (closed && breaks.length && L - (s - breaks[0]) < gap)) continue;
        breaks.push(s);
      }
      breaks.sort((a, b) => a - b);
      if (closed && !breaks.length) breaks.push(0);
      // Local module length: the longest chord (6.0 m down to 3.3 m) centred on s whose sag stays within sagM.
      const lenAt = (s) => {
        for (let len = HB.moduleLengthM; len >= HB.minScale * HB.moduleLengthM - 1e-9; len -= 0.45) {
          if (chordSag(pts, S, closed, s - len / 2, s + len / 2, 0.5) <= HB.sagM) return len;
        }
        return HB.minScale * HB.moduleLengthM;
      };
      const segs = [];
      for (let i = 0; i < breaks.length - (closed ? 0 : 1); i++) {
        const a = breaks[i], b = closed ? (i + 1 < breaks.length ? breaks[i + 1] : breaks[0] + L) : breaks[i + 1];
        segs.push([a, b]);
      }
      const cuts = [];
      for (const [a, b] of segs) {
        const len = b - a;
        if (len <= 1e-6) continue;
        const samples = Math.max(2, Math.ceil(len / 0.5));
        const cum = [0];
        for (let j = 0; j < samples; j++) cum.push(cum[j] + (len / samples) / lenAt(a + (len * (j + 0.5)) / samples));
        const W = cum[samples];
        const lo = Math.ceil(len / (HB.maxScale * HB.moduleLengthM) - 1e-9), hi = Math.max(1, Math.floor(len / (HB.minScale * HB.moduleLengthM) + 1e-9));
        const N = Math.max(1, Math.min(hi, Math.max(lo, Math.round(W))));
        cuts.push(a);
        for (let q = 1; q < N; q++) {
          const target = (W * q) / N;
          let j = 0;
          while (j < samples - 1 && cum[j + 1] < target) j++;
          const f = (target - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
          cuts.push(a + (len * (j + f)) / samples);
        }
      }
      if (!closed) cuts.push(span1);
      else cuts.push(cuts[0] + L);
      const chords = [];
      for (let i = 0; i < cuts.length - 1; i++) {
        const p0 = polyPointAt(pts, S, closed, cuts[i]), p1 = polyPointAt(pts, S, closed, cuts[i + 1]);
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (len < 1e-6) continue;
        chords.push({ p0, p1, len, dx: (p1[0] - p0[0]) / len, dz: (p1[1] - p0[1]) / len, s: (cuts[i] + cuts[i + 1]) / 2,
          j0: run.id + ':' + i, j1: run.id + ':' + (closed && i + 1 === cuts.length - 1 ? 0 : i + 1) });
      }
      chords.forEach((c, k) => {
        const flip = hash2(run.id, k, 337) < 0.5;
        const type = typeFor(run, k);
        runModules.push({ module: type, group: run.group, run: run.id, xM: (c.p0[0] + c.p1[0]) / 2, zM: (c.p0[1] + c.p1[1]) / 2,
          dirX: flip ? -c.dx : c.dx, dirZ: flip ? -c.dz : c.dz, sx: c.len / HB.moduleLengthM, flip,
          joints: flip ? [c.j1, c.j0] : [c.j0, c.j1], arcS: c.s });
      });
      // End-caps: origin at the span end, +X towards the run end (nose on it).
      for (const [want, sOrigin, sEnd, tag] of [[capA, span0, 0, 'start'], [capB, span1, L, 'end']]) {
        if (!want) continue;
        const o = polyPointAt(pts, S, false, sOrigin), e = polyPointAt(pts, S, false, sEnd), dl = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1;
        runModules.push({ module: 'endcap', group: run.group, run: run.id, cap: tag, xM: o[0], zM: o[1], dirX: (e[0] - o[0]) / dl,
          dirZ: (e[1] - o[1]) / dl, sx: dl / HB.endcapLengthM, flip: false,
          joints: [run.id + ':' + (tag === 'start' ? 0 : cuts.length - 1), null], arcS: tag === 'start' ? 0 : L });
      }
    }
    for (const m of runModules) m.yaw = Math.atan2(m.dirZ, m.dirX);
    return { mods: runModules, L };
  };

  // Sub-polyline between arc positions a and b (open), keeping pinned vertices strictly inside.
  const subRun = (pts, fixed, a, b) => {
    const S = polyLengths(pts, false);
    const out = [polyPointAt(pts, S, false, a)], f = [null];
    for (let i = 0; i < pts.length; i++) {
      if (S[i] > a + 1e-9 && S[i] < b - 1e-9) { out.push(pts[i]); f.push(fixed[i]); }
    }
    out.push(polyPointAt(pts, S, false, b)); f.push(null);
    return { pts: out, fixed: f };
  };

  // Lays one run from its current line and ends and records the result on the run. An end-cap or end module that would
  // still touch the stand clearance or the road shortens the run from that end (re-laid, so the open end keeps its
  // end-cap). A module in the MIDDLE of the run that cannot be placed splits the run there into two runs, each ending in
  // an end-cap at the gap, instead of leaving a gap with flat ends; the second part is appended to finalRuns and laid in
  // turn. Nothing is ever silently dropped.
  let nextRunId = finalRuns.length;
  let splitRuns = 0;
  const openOf = (run) => {
    // A closed loop as one open polyline starting (and ending) at its first vertex.
    if (!run.closed) return { pts: run.pts, fixed: run.fixed };
    return { pts: run.pts.concat([run.pts[0]]), fixed: run.fixed.concat([run.fixed[0]]) };
  };
  const layOne = (run) => {
    let pts = run.pts, fixed = run.fixed;
    const ends = run.ends.slice();
    let laid = layRun(run, pts, fixed, ends);
    let trimmed = 0;
    for (let guard = 0; laid.mods && guard < 64; guard++) {
      const bad = laid.mods.filter((m) => !planOk(m));
      if (!bad.length) break;
      const L0 = laid.L;
      const endZone = HB.moduleLengthM + HB.endcapLengthM;
      const interior = bad.find((m) => run.closed || (m.arcS > endZone && m.arcS < L0 - endZone));
      if (interior || trimmed >= HB.trimMaxM) {
        // Split around the unplaceable module (its chord length plus the card overhang each side).
        const m = interior || bad[0];
        const half = (m.module === 'endcap' ? HB.endcapLengthM : HB.moduleLengthM / 2) * m.sx + HB.overhangM;
        let a = m.arcS - half, b = m.arcS + half;
        if (run.closed) {
          // Re-open the loop at the gap: one open run from b round to a + L, both ends capped.
          const o = openOf(run), S = polyLengths(o.pts, false), Lc = S[S.length - 1];
          const doubled = { pts: o.pts.concat(o.pts.slice(1)), fixed: o.fixed.concat(o.fixed.slice(1)) };
          const aa = ((a % Lc) + Lc) % Lc, bb = aa + 2 * half;
          const part = subRun(doubled.pts, doubled.fixed, bb, aa + Lc);
          run.closed = false;
          run.pts = part.pts; run.fixed = part.fixed; run.ends = ['cap', 'cap'];
          splitRuns += 1;
          return layOne(run);
        }
        a = Math.max(0, a); b = Math.min(L0, b);
        const first = a >= 3.0 ? subRun(pts, fixed, 0, a) : null;
        const second = L0 - b >= 3.0 ? subRun(pts, fixed, b, L0) : null;
        splitRuns += 1;
        if (second) {
          finalRuns.push({ ...run, id: nextRunId++, closed: false, pts: second.pts, fixed: second.fixed,
            ends: ['cap', ends[1]], laid: null, skipped: false });
        }
        if (!first) { run.skipped = true; run.laid = []; run.lengthM = 0; run.pts = pts; run.ends = ends; return; }
        ({ pts, fixed } = first);
        ends[1] = 'cap';
        laid = layRun(run, pts, fixed, ends);
        continue;
      }
      const atStart = bad.some((x) => x.arcS < L0 / 2), atEnd = bad.some((x) => x.arcS >= L0 / 2);
      const cut = subRun(pts, fixed, atStart ? HB.trimStepM : 0, atEnd ? L0 - HB.trimStepM : L0);
      ({ pts, fixed } = cut);
      if (atStart) ends[0] = 'cap';
      if (atEnd) ends[1] = 'cap';
      trimmed += HB.trimStepM;
      laid = layRun(run, pts, fixed, ends);
    }
    run.skipped = !laid.mods; // a stub under 3 m: no bank at all
    run.trimmed = trimmed > 0;
    run.pts = pts; run.fixed = fixed; run.ends = ends;
    run.laid = laid.mods || [];
    run.lengthM = laid.mods ? laid.L : 0;
  };
  for (let i = 0; i < finalRuns.length; i++) layOne(finalRuns[i]);
  // A junction end must run into the EARTH BANK of another drawn bank: its end point within bankBuryM of the centre line
  // of a laid 6 m module (or of an end-cap's full-width part, not its tapered nose) of another run. An end that lands
  // within junctionM but off that band is snapped onto the nearest such centre line and the run re-laid; an end whose
  // target vanished (skipped, shortened or split away) becomes an end-cap. Repeated until nothing changes.
  const landingOn = (m, x, z) => {
    const rx = x - m.xM, rz = z - m.zM, along = rx * m.dirX + rz * m.dirZ, across = -rx * m.dirZ + rz * m.dirX;
    const cap = m.module === 'endcap';
    const a0 = cap ? 0 : -(HB.moduleLengthM / 2) * m.sx, a1 = cap ? HB.capFullWidthM * m.sx : (HB.moduleLengthM / 2) * m.sx;
    if (along < a0 - 0.01 || along > a1 + 0.01) return null;
    const t = Math.min(a1, Math.max(a0, along));
    return { lateral: Math.abs(across), x: m.xM + m.dirX * t, z: m.zM + m.dirZ * t };
  };
  let junctionsCapped = 0, junctionsSnapped = 0;
  const snapCount = new Map();
  for (let pass = 0; pass < 12; pass++) {
    const grid = new Map();
    for (const r of finalRuns) if (!r.skipped) for (const m of r.laid) {
      const key = Math.floor(m.xM / 8) + ',' + Math.floor(m.zM / 8);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(m);
    }
    const bestLanding = (runId, x, z) => {
      let best = null;
      const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const m of grid.get((gx + dx) + ',' + (gz + dz)) || []) {
        if (m.run === runId) continue;
        const l = landingOn(m, x, z);
        if (l && (!best || l.lateral < best.lateral - 1e-12)) best = l;
      }
      return best;
    };
    const relay = new Set();
    for (const r of finalRuns) {
      if (r.skipped || r.closed) continue;
      for (const end of [0, 1]) {
        if (r.ends[end] !== 'junction') continue;
        const p = end === 0 ? r.pts[0] : r.pts[r.pts.length - 1];
        const land = bestLanding(r.id, p[0], p[1]);
        if (land && land.lateral <= HB.bankBuryM - HB.buryMarginM) continue;
        const key = r.id + ':' + end;
        const tries = snapCount.get(key) || 0;
        if (land && land.lateral <= HB.junctionM && tries < 2 && !onRoadCut(land.x, land.z)) {
          // Snap the end onto the neighbour's centre line and lay the run again: one short extra segment, or (when the landing
          // point lies back towards the run, which would fold the line) the end vertex itself moves there.
          snapCount.set(key, tries + 1);
          const ei = end === 0 ? 0 : r.pts.length - 1, qi = end === 0 ? 1 : r.pts.length - 2;
          const q = r.pts[qi];
          if (r.pts.length >= 3 && !r.fixed[ei] && Math.hypot(land.x - q[0], land.z - q[1]) < Math.hypot(p[0] - q[0], p[1] - q[1])) {
            r.pts = r.pts.slice();
            r.pts[ei] = [land.x, land.z];
          } else if (end === 0) { r.pts = [[land.x, land.z]].concat(r.pts); r.fixed = [null].concat(r.fixed); }
          else { r.pts = r.pts.concat([[land.x, land.z]]); r.fixed = r.fixed.concat([null]); }
          junctionsSnapped += 1;
        } else {
          r.ends[end] = 'cap';
          junctionsCapped += 1;
        }
        relay.add(r);
      }
    }
    if (!relay.size) break;
    for (const r of relay) layOne(r);
    for (let i = 0; i < finalRuns.length; i++) if (!finalRuns[i].laid && !finalRuns[i].skipped) layOne(finalRuns[i]);
  }
  // Anything still labelled a junction after the passes that does not land becomes an end-cap; repeated until stable
  // (each end can only turn from junction to cap once, so this ends).
  for (let guard = 0; guard < 64; guard++) {
    let any = false;
    for (let i = 0; i < finalRuns.length; i++) {
      const r = finalRuns[i];
      if (r.laid === null && !r.skipped) layOne(r);
      if (r.skipped || r.closed) continue;
      let changed = false;
      for (const end of [0, 1]) {
        if (r.ends[end] !== 'junction') continue;
        const p = end === 0 ? r.pts[0] : r.pts[r.pts.length - 1];
        const ok = finalRuns.some((o) => o !== r && !o.skipped && o.laid && o.laid.some((m) => (() => { const l = landingOn(m, p[0], p[1]); return l && l.lateral <= HB.bankBuryM - HB.buryMarginM; })()));
        if (!ok) { r.ends[end] = 'cap'; junctionsCapped += 1; changed = true; }
      }
      if (changed) { layOne(r); any = true; }
    }
    if (!any) break;
  }
  for (const run of finalRuns) {
    if (run.skipped) { skippedShortRuns += 1; continue; }
    if (run.trimmed) trimmedRuns += 1;
    for (const m of run.laid) {
      pushModule(m);
    }
  }

  // ---- 7. Boundary trees: which trunks sit on a module centre line ----------------------------------------------------
  // Boundary trees within the planned reach (beyond it there is no bank to stand in).
  const boundaryTrees = new Set(standards);
  for (const m of planMeta.values()) if (m.tree && keptTreeSet.has(m.tree)) boundaryTrees.add(m.tree);
  // Spring stems use the clear sections of the Pass 2 atlas meshes. Distances are local
  // metres before length scaling. Stay behind the cap nose and out of the gappy rubble.
  // The negative end of full_b has a top stone closer to the joint than full_a.
  // Check scattered field trees too. A field tree can land on a bank from another run.
  for (const t of keptTrees) {
    if (!t.model.startsWith('hawthorn-')) continue;
    const radius = ctx.treeClearRadius(t);
    let best = Infinity, seat;
    for (const m of modules) {
      if (m.filler || m.module === 'gappy' || (t.kind === 'standard' && m.group !== 'perimeter')) continue;
      if (Math.abs(t.xM - m.xM) > 6 || Math.abs(t.zM - m.zM) > 6) continue;
      const along = ((t.xM - m.xM) * m.dirX + (t.zM - m.zM) * m.dirZ) / m.sx;
      const cap = m.module === 'endcap';
      let x = 2.45;
      if (cap) x = 0.6;
      else if (m.module === 'field_low') x = Math.max(-2, Math.min(2, along));
      else if (along < 0) x = m.module === 'full_a' ? -2.45 : -1.95;
      const px = m.xM + x * m.sx * m.dirX, pz = m.zM + x * m.sx * m.dirZ;
      const shift = Math.hypot(px - t.xM, pz - t.zM);
      if (shift >= best || shift > (cap ? 3.6 : 1.6)) continue;
      if (outside(px, pz) < dims.innerClearanceM + radius || (road && roadCorridorHit(road, px, pz, radius))) continue;
      if (t.kind === 'standard' && !ctx.standardFits(px, pz, radius, t.sx)) continue;
      best = shift;
      seat = { xM: px, zM: pz, distM: r3(outside(px, pz)) };
    }
    if (seat) Object.assign(t, seat);
  }
  // (A tree just beyond reach - endcap length still counts when it stands on a drawn bank: see onBank below.)
  const farBoundary = new Set([...boundaryTrees].filter((t) => outside(t.xM, t.zM) > HB.reachM - HB.endcapLengthM));
  for (const t of farBoundary) boundaryTrees.delete(t);
  const byCell = new Map();
  modules.forEach((m, i) => {
    const key = Math.floor(m.xM / 8) + ',' + Math.floor(m.zM / 8);
    if (!byCell.has(key)) byCell.set(key, []);
    byCell.get(key).push(i);
  });
  let onBank = 0, worstSprout = 0;
  const lateralOf = (m, x, z) => {
    const rx = x - m.xM, rz = z - m.zM, along = rx * m.dirX + rz * m.dirZ, across = -rx * m.dirZ + rz * m.dirX;
    const a0 = m.module === 'endcap' ? 0 : -(HB.moduleLengthM / 2) * m.sx, a1 = m.module === 'endcap' ? HB.endcapLengthM * m.sx : (HB.moduleLengthM / 2) * m.sx;
    return along >= a0 - 0.01 && along <= a1 + 0.01 ? Math.abs(across) : Infinity;
  };
  const trunkOffset = (t) => {
    const gx = Math.floor(t.xM / 8), gz = Math.floor(t.zM / 8);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const i of byCell.get((gx + dx) + ',' + (gz + dz)) || []) {
      best = Math.min(best, lateralOf(modules[i], t.xM, t.zM));
    }
    return best;
  };
  let boundaryCount = boundaryTrees.size;
  for (const t of boundaryTrees) {
    const best = trunkOffset(t);
    if (best <= HB.sproutBandM) { onBank += 1; worstSprout = Math.max(worstSprout, best); }
  }
  for (const t of farBoundary) {
    const best = trunkOffset(t);
    if (best <= HB.sproutBandM) { boundaryCount += 1; onBank += 1; worstSprout = Math.max(worstSprout, best); }
  }

  const count = (key) => modules.reduce((o, m) => { o[m[key]] = (o[m[key]] || 0) + 1; return o; }, {});
  const keptRuns = finalRuns.filter((r) => !r.skipped);
  const ends = keptRuns.reduce((o, r) => { for (const e of r.ends) o[e] = (o[e] || 0) + 1; return o; }, {});
  const summary = Object.freeze({
    kit: 'Earth-Stone-Hedgerow-Banks-20261213',
    runs: keptRuns.length,
    closedRuns: keptRuns.filter((r) => r.closed).length,
    runEnds: Object.freeze(ends),
    modules: modules.length,
    byModule: Object.freeze(count('module')),
    byGroup: Object.freeze(count('group')),
    endcaps: modules.filter((m) => m.module === 'endcap').length,
    droppedModules,
    skippedShortRuns,
    trimmedRuns,
    junctionsCapped,
    junctionsSnapped,
    splitRuns,
    reachM: HB.reachM,
    lengthM: r3(keptRuns.reduce((t, r) => t + (r.lengthM || 0), 0)),
    boundaryTrees: boundaryCount,
    boundaryTreesOnBank: onBank,
    worstTrunkOffsetM: r3(worstSprout),
    entranceCut: Boolean(road),
  });
  return Object.freeze({
    runs: Object.freeze(keptRuns.map((r) => Object.freeze({ id: r.id, group: r.group, closed: r.closed, ends: Object.freeze(r.ends.slice()),
      lengthM: r3(r.lengthM || 0), line: Object.freeze(r.pts.map((p) => Object.freeze([r3(p[0]), r3(p[1])]))) }))),
    modules: Object.freeze(modules.map((m) => Object.freeze({ ...m }))),
    summary,
  });
}

// Height of the countryside relative to the stand edge (metres): flat near the stand, rising to the valley sides (north
// higher than south), a slight dip along the stream. Visual relief only.
export function surroundReliefAt(layout, xM, zM) {
  const fp = layout.footprint;
  const lx = xM - fp.cxM, lz = zM - fp.czM;
  const north = 30 * sstep(60, 400, zM - fp.maxZM) * (0.6 + 0.7 * fbm(lx / 200, lz / 200, 31, 3));
  const south = 22 * sstep(140, 400, fp.minZM - zM) * (0.6 + 0.7 * fbm(lx / 180, lz / 180, 32, 3));
  const swell = 6 * (fbm(lx / 120, lz / 120, 33, 3) - 0.5);
  const dip = -1.7 * Math.exp(-Math.pow((zM - layout.streamZ(xM)) / 11, 2));
  return sstep(30, 120, distanceOutsideFootprint(fp, xM, zM)) * (north + south + swell + dip);
}

// Base (stand edge) height for the surround from geometry.js areaBounds values ({ minX, maxX, minZ, maxZ in scene metres,
// sampler }, keyed by areaId). With the displayed areas, the point is moved onto the nearest rack polygon and THAT rack's
// elevation sampler read there; without them (or with no polygon) it is clamped into the nearest area rectangle.
export function surroundBaseHeightFromAreaBounds(areaBounds, areas) {
  const list = [...(areaBounds && typeof areaBounds.values === 'function' ? areaBounds.values() : areaBounds || [])]
    .filter((b) => b && b.sampler && typeof b.sampler.sampleY === 'function');
  if (list.length === 0) return () => 0;
  const shaped = [];
  if (areaBounds && typeof areaBounds.get === 'function') {
    for (const area of areas || []) {
      const b = area ? areaBounds.get(area.areaId) : null;
      if (!b || !b.sampler || typeof b.sampler.sampleY !== 'function') continue;
      const fp = surroundFootprintOf([{ polygon: area.polygon }]);
      if (fp) shaped.push({ fp, b });
    }
  }
  if (shaped.length > 0) {
    return (xM, zM) => {
      let best = null, bestD = Infinity;
      for (const s of shaped) {
        const c = surroundStandContact(s.fp, xM, zM);
        if (c.distanceM < bestD - 1e-12) { bestD = c.distanceM; best = { s, c }; }
      }
      const y = best.s.b.sampler.sampleY(best.c.xM, best.c.zM);
      return Number.isFinite(y) ? y : 0;
    };
  }
  return (xM, zM) => {
    let best = null, bestD = Infinity, bx = xM, bz = zM;
    for (const b of list) {
      const minZM = -b.maxZ, maxZM = -b.minZ; // scene z -> world zM
      const cx = Math.min(b.maxX, Math.max(b.minX, xM)), cz = Math.min(maxZM, Math.max(minZM, zM));
      const d = Math.hypot(cx - xM, cz - zM);
      if (d < bestD) { bestD = d; best = b; bx = cx; bz = cz; }
    }
    const y = best.sampler.sampleY(bx, bz);
    return Number.isFinite(y) ? y : 0;
  };
}

// Rebuild key: the surround only changes when the stand outlines or the stand heights change (not on every scene rebuild).
// Heights are probed at every outside-boundary vertex and on a 6 x 6 grid over the stand (each grid point moved onto the
// stand), so a same-footprint change to a non-planar floor is seen as well as a tilt.
export function surroundLayoutKey(areas, baseHeightAt) {
  const fp = surroundFootprintOf(areas);
  if (!fp) return 'none';
  const h = typeof baseHeightAt === 'function' ? baseHeightAt : () => 0;
  const shape = fp.outlines.map((ring) => ring.map(([x, z]) => r3(x) + ' ' + r3(z)).join(';')).join('/');
  const probes = [];
  for (const s of fp.boundary) probes.push([s[0], s[1]], [s[2], s[3]]);
  const G = 6;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const c = surroundStandContact(fp, fp.minXM + (fp.maxXM - fp.minXM) * (i + 0.5) / G, fp.minZM + (fp.maxZM - fp.minZM) * (j + 0.5) / G);
    probes.push([c.xM, c.zM]);
  }
  return shape + '|' + probes.map(([x, z]) => r3(h(x, z))).join(',');
}

// ---------------------------------------------------------------------------------------------------------------
// GPU resources: shared shapes and materials (per mount) and the per-footprint layer.
// ---------------------------------------------------------------------------------------------------------------

// Vertex colours are linear numbers for Three.js lighting; converts one 0..255 sRGB channel.
const toLinear = (v) => { const c = Math.max(0, Math.min(255, v)) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const P = (key) => rgbOf(SURROUND_PALETTE[key]);

function colourGeometry(geometry, colourAt) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const pos = g.attributes.position, out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = colourAt(pos.getX(i), pos.getY(i), pos.getZ(i));
    out[i * 3] = toLinear(c[0]); out[i * 3 + 1] = toLinear(c[1]); out[i * 3 + 2] = toLinear(c[2]);
  }
  g.setAttribute('color', new BufferAttribute(out, 3));
  g.deleteAttribute('uv');
  return g;
}

function mergeGeometries(list, name) {
  let count = 0;
  for (const g of list) count += g.attributes.position.count;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
  let offset = 0;
  for (const g of list) {
    position.set(g.attributes.position.array, offset);
    normal.set(g.attributes.normal.array, offset);
    color.set(g.attributes.color.array, offset);
    offset += g.attributes.position.count * 3;
    g.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new BufferAttribute(position, 3));
  merged.setAttribute('normal', new BufferAttribute(normal, 3));
  merged.setAttribute('color', new BufferAttribute(color, 3));
  merged.name = name;
  return merged;
}

// A lumpy ball sitting on the ground (base just under y = 0), radius about 1, coloured bottom -> top.
function blobGeometry(seed, detail, lumpiness, bottom, top) {
  const g = new IcosahedronGeometry(1, detail);
  const pos = g.attributes.position, nor = g.attributes.normal, v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    const bump = 1 + (hash2(Math.round(v.x * 97 + v.y * 311), Math.round(v.z * 157 - v.y * 71), seed) - 0.5) * 2 * lumpiness;
    pos.setXYZ(i, v.x * bump, v.y * bump + 0.72, v.z * bump);
  }
  return colourGeometry(g, (x, y) => mix3(bottom, top, clamp01(y / 1.7)));
}

// A round broadleaf tree: short trunk and three overlapping lumps, 1 unit tall, plan radius <= 0.5 units.
function broadleafGeometry(seed, detail, bark, bottom, top, name) {
  const trunk = new CylinderGeometry(0.035, 0.055, 0.42, 5, 1, true);
  trunk.translate(0, 0.21, 0);
  const parts = [colourGeometry(trunk, () => bark)];
  [[0, 0.36, 0, 0.33], [0.2, 0.32, 0.1, 0.25], [-0.19, 0.33, -0.08, 0.26]].forEach((b, i) => {
    const ball = blobGeometry(seed + i, detail, 0.16, bottom, top);
    ball.scale(b[3], b[3] * 0.92, b[3]);
    ball.translate(b[0], b[1], b[2]);
    parts.push(ball);
  });
  return mergeGeometries(parts, name);
}

function boxGeometry(w, h, d, colour, x, y, z) {
  const g = new BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colourGeometry(g, () => colour);
}

// A plain building: walls and a pitched roof with its ridge along X, on y = 0, centred on (0, 0).
function buildingGeometry(w, d, wallH, roofH, wall, roof, name) {
  const hw = w / 2 + 0.25, hd = d / 2 + 0.25, topY = wallH + roofH, dark = scale3(roof, 0.86);
  const tris = [
    [[-hw, wallH, hd], [hw, wallH, hd], [hw, topY, 0], roof], [[-hw, wallH, hd], [hw, topY, 0], [-hw, topY, 0], roof],
    [[hw, wallH, -hd], [-hw, wallH, -hd], [-hw, topY, 0], dark], [[hw, wallH, -hd], [-hw, topY, 0], [hw, topY, 0], dark],
    [[hw, wallH, hd], [hw, wallH, -hd], [hw, topY, 0], wall], [[-hw, wallH, -hd], [-hw, wallH, hd], [-hw, topY, 0], wall],
  ];
  const position = [], color = [];
  for (const t of tris) for (let k = 0; k < 3; k++) { position.push(...t[k]); color.push(toLinear(t[3][0]), toLinear(t[3][1]), toLinear(t[3][2])); }
  const roofGeo = new BufferGeometry();
  roofGeo.setAttribute('position', new Float32BufferAttribute(position, 3));
  roofGeo.setAttribute('color', new Float32BufferAttribute(color, 3));
  roofGeo.computeVertexNormals();
  return mergeGeometries([boxGeometry(w, wallH, d, wall, 0, wallH / 2, 0), roofGeo], name);
}

function cowGeometry(seed, coat, name) {
  const body = blobGeometry(seed, 1, 0.07, scale3(coat, 0.8), coat);
  body.scale(1.05, 0.6, 0.46);
  body.translate(0, 0.45, 0);
  const head = blobGeometry(seed + 1, 0, 0.05, scale3(coat, 0.8), scale3(coat, 0.8));
  head.scale(0.26, 0.24, 0.2);
  head.translate(1.1, 0.75, 0);
  return mergeGeometries([body, head], name);
}

// The sward: one small seamless picture of grass, made here in code (nothing to download). Red = light and dark (blades,
// tufts and clumps), green = soft patches, blue = dry stalks. Red and green average exactly half, so seen from far away the
// picture fades to nothing and the painted map alone is left; its mipmaps keep the grass from shimmering.
export const SURROUND_SWARD = Object.freeze({ size: 512, tileM: 6.1, broadTileM: 23.7, blades: 30000 });
export function paintSward() {
  const n = SURROUND_SWARD.size, rnd = mulberry32(7302);
  // Adds smooth noise with `cells` random values along a side; it wraps, so the picture has no seam.
  const addNoise = (out, cells, amount) => {
    const lattice = Float32Array.from({ length: cells * cells }, () => rnd() - 0.5), k = cells / n;
    for (let y = 0; y < n; y++) {
      const fy = y * k, j = Math.floor(fy), v = fy - j, sv = v * v * (3 - 2 * v), j0 = j * cells, j1 = ((j + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const fx = x * k, i = Math.floor(fx), u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % cells;
        const a = lattice[j0 + i], b = lattice[j0 + i1], c = lattice[j1 + i], d = lattice[j1 + i1];
        out[y * n + x] += amount * (a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv);
      }
    }
  };
  const light = new Float32Array(n * n), patch = new Float32Array(n * n), dry = new Float32Array(n * n), clump = new Float32Array(n * n);
  addNoise(clump, 14, 0.7); addNoise(clump, 31, 0.6); addNoise(clump, 67, 0.45);
  addNoise(patch, 5, 1); addNoise(patch, 11, 0.6); addNoise(patch, 23, 0.4);
  // Blades: short strokes that lean one way in a clump; later strokes lie on top. Raised clumps carry lighter tips.
  for (let b = 0; b < SURROUND_SWARD.blades; b++) {
    const x = rnd() * n, y = rnd() * n, at = (y | 0) * n + (x | 0);
    const angle = clump[at] * 5 + (rnd() - 0.5) * 2.4, length = 5 + rnd() * 11, tone = clump[at] * 0.9 + (rnd() - 0.5) * 0.9, stalk = rnd() < 0.09 ? 1 : 0;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let t = 0; t < length; t++) {
      const o = ((Math.floor(y + dy * t) + n) % n) * n + ((Math.floor(x + dx * t) + n) % n);
      light[o] = tone + (t / length) * 0.35 - 0.17;
      dry[o] = stalk;
    }
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const lightMean = mean(light), patchMean = mean(patch), data = new Uint8Array(n * n * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = byte(0.5 + (light[i] - lightMean) * 0.42);
    data[i * 4 + 1] = byte(0.5 + (patch[i] - patchMean) * 0.6);
    data[i * 4 + 2] = byte(dry[i]);
    data[i * 4 + 3] = 255;
  }
  return data;
}

// Mist fade by map distance outside the stand's bounding rectangle, applied after Three's own colour output so it meets the scene
// background (the same mist colour) exactly. The ground variant also lays the sward over the painted map: once at blade size,
// once turned and much larger, so the two never line up again and no tile shows. The map's alpha says how rough the field is.
// On the lane only the green strips get the sward; earth stays as it is.
// Uniform objects are shared by every surround material of one asset set.
function withMist(material, uniforms, ground) { // ground: 'field', 'lane' or false
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSurroundMistColor = uniforms.color;
    shader.uniforms.uSurroundMistRange = uniforms.range;
    shader.uniforms.uSurroundMistBox = uniforms.box;
    if (ground) shader.uniforms.uSurroundSward = uniforms.sward;
    shader.vertexShader = 'varying vec3 vSurroundWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', [
      '#include <project_vertex>',
      'vec4 surroundWorld = vec4(transformed, 1.0);',
      '#ifdef USE_INSTANCING',
      '  surroundWorld = instanceMatrix * surroundWorld;',
      '#endif',
      'vSurroundWorld = (modelMatrix * surroundWorld).xyz;',
    ].join('\n'));
    let fragment = [
      'varying vec3 vSurroundWorld;',
      'uniform vec3 uSurroundMistColor;',
      'uniform vec4 uSurroundMistRange;',
      'uniform vec4 uSurroundMistBox;',
      ground ? 'uniform sampler2D uSurroundSward;' : '',
    ].join('\n') + '\n' + shader.fragmentShader;
    if (ground) {
      const at = ground === 'field' ? '#include <map_fragment>' : '#include <color_fragment>';
      fragment = fragment.replace(at, [
        at,
        `vec3 swardFine = texture2D(uSurroundSward, vSurroundWorld.xz * ${(1 / SURROUND_SWARD.tileM).toFixed(5)}).rgb;`,
        `vec3 swardBroad = texture2D(uSurroundSward, mat2(0.829, 0.559, -0.559, 0.829) * vSurroundWorld.xz * ${(1 / SURROUND_SWARD.broadTileM).toFixed(5)}).rgb;`,
        ground === 'field' ? 'float swardRough = sampledDiffuseColor.a; float swardShare = 1.0;'
          : 'float swardRough = 0.7; float swardShare = smoothstep(0.0, 0.03, vColor.g - vColor.r);',
        'float swardLight = swardShare * ((swardFine.r - 0.5) * (0.35 + 1.45 * swardRough) + (swardBroad.r - 0.5) * (0.1 + 0.85 * swardRough) + (swardBroad.g - 0.5) * 0.45);',
        'diffuseColor.rgb *= max(0.25, 1.0 + swardLight);',
        // Dry stalks and thin patches lean to straw, thick ones to deep green.
        'float swardDry = swardShare * ((swardBroad.g + swardFine.g - 1.0) * 0.5 + swardFine.b * 0.5);',
        'diffuseColor.rgb *= vec3(1.0 + 0.30 * swardDry, 1.0 + 0.06 * swardDry, 1.0 - 0.22 * swardDry);',
      ].join('\n'));
    }
    shader.fragmentShader = fragment.replace('#include <fog_fragment>', [
      '#include <fog_fragment>',
      'vec2 surroundQ = max(uSurroundMistBox.xy - vSurroundWorld.xz, vSurroundWorld.xz - uSurroundMistBox.zw);',
      'float surroundDist = length(max(surroundQ, vec2(0.0)));',
      'float surroundMist = uSurroundMistRange.x * smoothstep(uSurroundMistRange.y, uSurroundMistRange.z, surroundDist)',
      '  + (1.0 - uSurroundMistRange.x) * smoothstep(uSurroundMistRange.z * 0.9, uSurroundMistRange.w, surroundDist);',
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, uSurroundMistColor, surroundMist);',
    ].join('\n'));
  };
  material.customProgramCacheKey = () => (ground ? 'ccf-surround-mist-' + ground : 'ccf-surround-mist');
  return material;
}

// Shared per-mount resources: unit shapes and the matte mist material. dispose() is idempotent and releases every geometry
// and material exactly once.
export function createSurroundAssets() {
  const mistRgb = rgbOf(SURROUND_PALETTE.mist);
  const uniforms = {
    color: { value: new Vector3(mistRgb[0] / 255, mistRgb[1] / 255, mistRgb[2] / 255) },
    range: { value: new Vector4(SURROUND_MIST.nearShare, SURROUND_MIST.hazeStartM, SURROUND_MIST.hazeEndM, SURROUND_MIST.fullM) },
    box: { value: new Vector4(0, 0, 0, 0) }, // footprint in scene x / z: (minX, minZ, maxX, maxZ)
    sward: { value: null },
  };
  const sward = new DataTexture(paintSward(), SURROUND_SWARD.size, SURROUND_SWARD.size, RGBAFormat, UnsignedByteType);
  sward.wrapS = sward.wrapT = RepeatWrapping;
  sward.magFilter = LinearFilter;
  sward.minFilter = LinearMipmapLinearFilter;
  sward.generateMipmaps = true;
  sward.anisotropy = 4;
  sward.name = 'surround-sward';
  sward.needsUpdate = true;
  uniforms.sward.value = sward;
  // No hedge lump shapes: hedgerows are drawn only as individual trees and shrubs (see the file header).
  const geometries = {};
  geometries['tree-near-a'] = broadleafGeometry(91, 1, P('bark'), P('leafLow'), P('leafTop'), 'surround-tree-near-a');
  geometries['tree-near-b'] = broadleafGeometry(95, 1, P('bark'), scale3(P('leafLow'), 0.92), mix3(P('leafTop'), P('hazelTop'), 0.6), 'surround-tree-near-b');
  geometries['tree-far'] = broadleafGeometry(93, 0, P('bark'), P('leafLow'), P('leafTop'), 'surround-tree-far');
  geometries.willow = broadleafGeometry(97, 0, P('bark'), P('willowLow'), P('willowTop'), 'surround-willow');
  geometries.house = buildingGeometry(9, 5.5, 2.8, 1.8, P('white'), P('slate'), 'surround-house');
  geometries.barn = buildingGeometry(14, 8, 4, 2.2, P('shed'), P('tin'), 'surround-barn');
  geometries.shed = buildingGeometry(7, 4.5, 2.4, 1.2, P('white'), P('tin'), 'surround-shed');
  geometries['cow-dark'] = cowGeometry(101, P('cowDark'), 'surround-cow-dark');
  geometries['cow-brown'] = cowGeometry(103, P('cowBrown'), 'surround-cow-brown');
  geometries['cow-pale'] = cowGeometry(105, P('cowPale'), 'surround-cow-pale');
  for (const [k, g] of Object.entries(geometries)) if (!g.name) g.name = 'surround-' + k;

  const matte = withMist(new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), uniforms, false);
  matte.name = 'surround-matte';
  // The lane ribbon lies on the countryside ground; a small polygon offset keeps it in front without lifting it far.
  const lane = withMist(new MeshLambertMaterial({ color: 0xffffff, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), uniforms, 'lane');
  lane.name = 'surround-lane';
  const materials = { matte, lane };

  let disposed = false;
  return {
    geometries,
    materials,
    uniforms,
    get disposed() { return disposed; },
    // Every GPU resource this asset set owns (tests use it to prove exactly-once disposal).
    resources() {
      return { geometries: Object.values(geometries), materials: Object.values(materials), textures: [sward] };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of Object.values(geometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      sward.dispose();
    },
  };
}

const noRaycast = () => {};

function tagObject(obj, role) {
  obj.userData = { role: 'surround', part: role, presentationOnly: true, displayOnly: true, pickable: false };
  obj.raycast = noRaycast; // never intercepts picking (the adapter only raycasts its own pick lists anyway)
  obj.castShadow = false;
  return obj;
}

function instanced(geometry, material, items, place, name) {
  if (items.length === 0) return null;
  const mesh = new InstancedMesh(geometry, material, items.length);
  const dummy = new Object3D(), colour = new Color();
  dummy.rotation.order = 'YXZ';
  items.forEach((it, i) => {
    place(dummy, it);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, colour.setRGB(it.tint, it.tint, it.tint));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  return tagObject(mesh, name);
}

// Ground grid coordinates along one axis: 3 m near the stand, 12 m further out, always including every stand outline
// vertex coordinate (so straight rack edges along the axes are grid lines and their drop is exact).
function axisCoords(extMin, extMax, lo, hi, exact) {
  const keepSet = new Set(exact);
  const vals = [extMin, extMax, ...keepSet];
  for (let v = extMin; v < extMax; v += 12) vals.push(v);
  for (let v = lo - 60; v <= hi + 60; v += 3) vals.push(v);
  vals.sort((a, b) => a - b);
  const keep = (v) => keepSet.has(v);
  const out = [];
  for (const v of vals) {
    if (v < extMin || v > extMax) continue;
    const last = out[out.length - 1];
    if (out.length && v - last < 0.75) {
      if (keep(v) && !keep(last)) out[out.length - 1] = v;
      continue;
    }
    out.push(v);
  }
  return out;
}

// Paints the ground map (sRGB bytes, row 0 = south edge of the extent) from the layout. Pure CPU work.
function paintGround(layout, size) {
  const { extent, footprint: fp } = layout;
  const span = extent.maxXM - extent.minXM, px = span / size;
  const data = new Uint8Array(size * size * 4);
  const looks = new Map();
  // The valley relief only tints the high ground, so it is sampled on a coarse 65 x 65 grid and interpolated.
  const RN = 65, rstep = span / (RN - 1), reliefGrid = new Float32Array(RN * RN);
  for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) reliefGrid[j * RN + i] = surroundReliefAt(layout, extent.minXM + i * rstep, extent.minZM + j * rstep);
  const reliefAt = (x, z) => {
    const fx = Math.min(RN - 1.000001, Math.max(0, (x - extent.minXM) / rstep)), fz = Math.min(RN - 1.000001, Math.max(0, (z - extent.minZM) / rstep));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * RN + i;
    return (reliefGrid[o] * (1 - u) + reliefGrid[o + 1] * u) * (1 - v) + (reliefGrid[o + RN] * (1 - u) + reliefGrid[o + RN + 1] * u) * v;
  };
  const approach = layout.anchors?.gateway.outward === 'West' ? layout.accessRoad : null;
  const fieldColour = (id) => {
    let look = looks.get(id);
    if (!look) { look = layout.fieldLook(id); look.c = scale3(P(look.use), look.tone); looks.set(id, look); }
    return look;
  };
  const C = Object.fromEntries(['rough', 'reed', 'water', 'verge', 'yard', 'edge', 'lush', 'dry', 'damp'].map((k) => [k, P(k)]));
  const blend = (c, k, t) => { const q = C[k]; c[0] += (q[0] - c[0]) * t; c[1] += (q[1] - c[1]) * t; c[2] += (q[2] - c[2]) * t; };
  const c = [0, 0, 0, 0]; // colour, then how rough the sward is (0 mown or bare .. 1 rushes; see withMist)
  const colourAt = (x, z) => {
    const look = fieldColour(layout.fieldAt(x, z));
    const wide = fbm(x / 22, z / 22, 306, 2), near = vnoise(x / 7.3, z / 7.3, 311);
    let k = 0.93 + 0.14 * wide;
    // Crop rows wander a little and fade in and out, so they never read as a printed pattern.
    if (look.stripes) k *= 1 + look.stripes * (0.4 + 0.9 * near) * Math.sin((x * Math.cos(look.angle) + z * Math.sin(look.angle) + 2.6 * wide) * TWO_PI / 3.4);
    c[0] = look.c[0] * k; c[1] = look.c[1] * k; c[2] = look.c[2] * k;
    c[3] = look.use === 'rushy' ? 0.95 : look.stripes ? 0.22 : 0.55;
    if (!look.stripes) {
      // Grazing leaves lush and thin patches of every size, and the lower ground stays damp. All of it follows the noise, not a grid.
      const small = vnoise(x / 2.9, z / 2.9, 313), mottle = 0.5 * wide + 0.3 * near + 0.2 * small;
      blend(c, 'lush', sstep(0.52, 0.72, mottle) * 0.65);
      blend(c, 'dry', sstep(0.48, 0.28, mottle) * 0.4);
      blend(c, 'damp', sstep(0.6, 0.85, near) * sstep(0.55, 0.35, wide) * 0.5);
      c[3] += 0.3 * (small - 0.5);
    }
    const rel = reliefAt(x, z);
    if (rel > 20) blend(c, 'rough', sstep(20, 36, rel) * 0.5);
    const ds = Math.abs(z - layout.streamZ(x));
    if (ds < 20) { blend(c, 'reed', Math.exp(-(ds / 6) * (ds / 6)) * 0.6); blend(c, 'water', sstep(1.6, 0.9, ds) * 0.95); if (ds < 1.6) c[3] = 0; }
    const dl = Math.abs(z - layout.laneZ(x));
    if (dl < 14) blend(c, 'verge', Math.exp(-(dl / 4.2) * (dl / 4.2)) * 0.8);
    if (Math.abs(x - layout.farm.xM) < 11 && Math.abs(z - layout.farm.zM) < 8) { blend(c, 'yard', 0.8); c[3] = 0.1; }
    // Rough grass verge right round the hedge and under the footprint (hidden there by the stand floor).
    const dFp = distanceOutsideFootprint(fp, x, z);
    if (dFp < 7) { const t = 1 - sstep(1.5, 7, dFp + 2.4 * (near - 0.5)); blend(c, 'edge', t * 0.85); c[3] += (0.85 - c[3]) * t; }
    // Mask crop stripes under both legs and the bend. Extend the verge beyond the
    // gravel by a texel so filtering at the edges cannot bring the field back through.
    if (approach && x < fp.minXM + approach.widthM) {
      const edge = distanceToPolyline(approach.line, x, z) - approach.widthM / 2;
      if (edge < px + 1.5) blend(c, 'verge', 1 - sstep(px, px + 1.5, edge));
    }
    return c;
  };
  const put = (i, j, col) => {
    const o = (j * size + i) * 4;
    data[o] = Math.max(0, Math.min(255, Math.round(col[0])));
    data[o + 1] = Math.max(0, Math.min(255, Math.round(col[1])));
    data[o + 2] = Math.max(0, Math.min(255, Math.round(col[2])));
    data[o + 3] = Math.max(0, Math.min(255, Math.round(col[3] * 255)));
  };
  // Full resolution within 120 m of the stand; further out (where the mist is already gathering) one sample per 2 x 2 block.
  for (let j = 0; j < size; j += 2) for (let i = 0; i < size; i += 2) {
    const bx = extent.minXM + (i + 1) * px, bz = extent.minZM + (j + 1) * px;
    if (distanceOutsideFootprint(fp, bx, bz) > 120) {
      colourAt(bx, bz);
      put(i, j, c); put(i + 1, j, c); put(i, j + 1, c); put(i + 1, j + 1, c);
      continue;
    }
    for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) {
      put(i + di, j + dj, colourAt(extent.minXM + (i + di + 0.5) * px, extent.minZM + (j + dj + 0.5) * px));
    }
  }
  // Soft painted shadows under hedges and trees (backdrop objects cast no real-time shadows). The sun shines from the
  // west-south-west, so shadows fall east-north-east.
  const shadow = (x, z, radius, height, strength) => {
    const reach = height * 0.55, sx = x + 0.62 * reach, sz = z + 0.38 * reach, r = radius + reach * 0.4;
    const i0 = Math.max(0, Math.floor((sx - r - extent.minXM) / px)), i1 = Math.min(size - 1, Math.ceil((sx + r - extent.minXM) / px));
    const j0 = Math.max(0, Math.floor((sz - r - extent.minZM) / px)), j1 = Math.min(size - 1, Math.ceil((sz + r - extent.minZM) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = extent.minXM + (i + 0.5) * px - sx, dz = extent.minZM + (j + 0.5) * px - sz;
      const k = 1 - strength * (1 - sstep(r * 0.4, r, Math.hypot(dx, dz)));
      const o = (j * size + i) * 4;
      data[o] = Math.round(data[o] * k); data[o + 1] = Math.round(data[o + 1] * k); data[o + 2] = Math.round(data[o + 2] * k);
    }
  };
  // Planned hedge plants are not drawn, so they paint no shadow either (a line of them painted a dark ribbon on the grass).
  for (const t of layout.trees) shadow(t.xM, t.zM, t.h * 0.42, t.h, 0.2);
  return data;
}

// Builds the surround for one layout. assets: createSurroundAssets(). options.baseHeightAt(xM, zM): stand floor height
// (default 0), read at the nearest point of the stand union. Returns { rootGroup, group, summary, resources, dispose,
// groundAt }; groundAt(xM, zM) is the height of the drawn ground triangles. dispose() is idempotent and releases the
// per-layer geometry, material, texture and instanced meshes exactly once (the shared assets: assets.dispose()).
// Access road ribbon along the whole centre line (lane -> entrance) as ONE strip: five lines across (slight 3 cm crown),
// a row every 0.5 m and a doubled row at every 4 m of length so the approved road texture is used exactly as on its 4 m
// modules (u over 5.6 m, v 0.0234..0.7266 per module); mitred rows at the bends. Gravel never enters the woodland: any
// vertex that would lie inside the stand union (the mouth row against an oblique boundary) is pulled back along the road
// to the stand boundary, so the road mouth follows the woodland edge while the road stays aligned with the rack.
function buildAccessRoad(road, groundAt, gravelTextures, rootGroup, ownGeometries, ownMaterials, fp) {
  const E = SURROUND_ENTRANCE;
  const across = [-1, -0.5, 0, 0.5, 1].map((t) => t * road.widthM / 2);
  const line = road.line;
  const segs = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > 1e-9) segs.push({ a, b, len, tx: (b[0] - a[0]) / len, tz: (b[1] - a[1]) / len });
  }
  // Centre-line rows: { x, z, s (metres from the lane), v, nx, nz (across, mitred at bends), tx, tz (back-pull direction) }.
  const rows = [];
  let s0 = 0;
  segs.forEach((g, gi) => {
    const steps = Math.max(1, Math.ceil(g.len / 0.5));
    for (let k = gi === 0 ? 0 : 1; k <= steps; k++) {
      const f = k / steps, s = s0 + g.len * f;
      let nx = -g.tz, nz = g.tx, scale = 1;
      if (k === steps && gi < segs.length - 1) {
        const h = segs[gi + 1];
        const mx = g.tx + h.tx, mz = g.tz + h.tz, ml = Math.hypot(mx, mz) || 1;
        nx = -mz / ml; nz = mx / ml;
        scale = 1 / Math.max(0.5, nx * -g.tz + nz * g.tx);
      }
      const row = { x: g.a[0] + (g.b[0] - g.a[0]) * f, z: g.a[1] + (g.b[1] - g.a[1]) * f, s, nx: nx * scale, nz: nz * scale, tx: g.tx, tz: g.tz };
      const mod = Math.floor(s / E.textureModuleM + 1e-9), local = s - mod * E.textureModuleM;
      if (local < 1e-9 && mod > 0) rows.push({ ...row, v: E.textureV[1] });
      rows.push({ ...row, v: E.textureV[0] + (local / E.textureModuleM) * (E.textureV[1] - E.textureV[0]) });
    }
    s0 += g.len;
  });
  const pos = [], uv = [], idx = [];
  let pulled = 0;
  for (const r of rows) {
    for (const o of across) {
      let x = r.x + r.nx * o, z = r.z + r.nz * o;
      if (fp && depthInsideFootprint(fp, x, z) > 0) {
        // Pull back along the road (towards the lane) to the stand boundary (bisection on the back distance).
        let lo = 0, hi = road.widthM * 2;
        while (depthInsideFootprint(fp, x - r.tx * hi, z - r.tz * hi) > 0 && hi < 64) hi *= 2;
        for (let it = 0; it < 40; it++) {
          const mid = (lo + hi) / 2;
          if (depthInsideFootprint(fp, x - r.tx * mid, z - r.tz * mid) > 0) lo = mid; else hi = mid;
        }
        x -= r.tx * hi; z -= r.tz * hi;
        pulled += 1;
      }
      const crown = 0.03 * (1 - (o / (road.widthM / 2)) ** 2);
      pos.push(x, groundAt(x, z) + 0.035 + crown, -z);
      uv.push(0.5 + o / E.textureWidthM, r.v);
    }
  }
  for (let j = 0; j < rows.length - 1; j++) {
    if (rows[j + 1].s - rows[j].s < 1e-9) continue; // doubled module-boundary row: no zero-length quad
    for (let i = 0; i < across.length - 1; i++) {
      const p = j * across.length + i, q = p + 1, c = p + across.length, e = c + 1;
      // Upward-facing winding (across runs to the left of travel; scene z = -zM).
      idx.push(p, e, q, p, c, e);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.name = 'surround-access-road';
  ownGeometries.push(geo);
  const textured = Boolean(gravelTextures && gravelTextures.map);
  const material = textured
    ? new MeshStandardMaterial({ color: 0xffffff, map: gravelTextures.map, normalMap: gravelTextures.normalMap || null, roughnessMap: gravelTextures.roughnessMap || null,
      roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    : new MeshLambertMaterial({ color: E.gravelPlainColour, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  // Same tangent-frame convention as the gravel pack material (paths-road.js): green negated for these UVs (flipY false).
  if (textured) material.normalScale = new Vector2(1, -1);
  material.name = textured ? E.gravelMaterial : E.gravelPlainMaterial;
  ownMaterials.push(material);
  const mesh = tagObject(new Mesh(geo, material), 'access-road');
  mesh.name = 'surround-access-road';
  mesh.receiveShadow = true;
  rootGroup.add(mesh);
  return Object.freeze({ drawn: true, surface: road.surface, shape: road.shape, material: material.name, textured, widthM: road.widthM,
    lengthM: r3(road.lengthM), line: road.line.map(([x, z]) => [r3(x), r3(z)]), triangles: idx.length / 3, mouthVerticesClipped: pulled });
}

// One box of the gate, coloured, tilted in its own vertical plane (tilt, radians about its depth axis), turned to yaw about
// the vertical and centred at (x, y, scene z = -zM).
function gateBox(w, h, d, colour, x, y, zM, yaw = 0, tilt = 0) {
  const g = new BoxGeometry(w, h, d);
  if (tilt) g.rotateZ(tilt);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, -zM);
  return colourGeometry(g, () => colour);
}

// The entry gate as one vertex-coloured geometry: two timber posts set into the ground and two galvanised five-bar leaves
// (rails, end stiles and a diagonal brace), each standing on the drawn ground at its own hinge.
function buildEntryGate(gate, groundAt, material, rootGroup, ownGeometries) {
  const G = SURROUND_ENTRY_GATE;
  const wood = rgbOf(G.postColour), steel = rgbOf(G.galvanisedColour);
  const parts = [];
  for (const post of gate.posts) {
    const height = G.postHeightM + G.postSinkM;
    parts.push(gateBox(G.postSizeM, height, G.postSizeM, wood, post.xM, groundAt(post.xM, post.zM) - G.postSinkM + height / 2, post.zM));
  }
  for (const leaf of gate.leaves) {
    const L = leaf.lengthM, H = G.leafHeightM;
    // A box's length runs along local X; this yaw turns local X onto the leaf direction (scene z = -zM).
    const yaw = Math.atan2(leaf.dirZ, leaf.dirX);
    const at = (t) => ({ x: leaf.hingeXM + leaf.dirX * t, zM: leaf.hingeZM + leaf.dirZ * t });
    const bottom = groundAt(leaf.hingeXM, leaf.hingeZM) + G.leafClearM;
    const mid = at(L / 2);
    for (let k = 0; k < G.bars; k++) {
      const y = bottom + G.barHeightM / 2 + (k * (H - G.barHeightM)) / (G.bars - 1);
      parts.push(gateBox(L, G.barHeightM, G.barDepthM, steel, mid.x, y, mid.zM, yaw));
    }
    for (const t of [G.barDepthM / 2, L - G.barDepthM / 2]) {
      const p = at(t);
      parts.push(gateBox(G.barDepthM, H, G.barDepthM, steel, p.x, bottom + H / 2, p.zM, yaw));
    }
    parts.push(gateBox(Math.hypot(L, H), G.barHeightM, G.barDepthM, steel, mid.x, bottom + H / 2, mid.zM, yaw, Math.atan2(H, L)));
  }
  const geo = mergeGeometries(parts, 'surround-entry-gate');
  geo.computeBoundingSphere();
  ownGeometries.push(geo);
  const mesh = tagObject(new Mesh(geo, material), 'entry-gate');
  mesh.name = 'surround-entry-gate';
  rootGroup.add(mesh);
  return Object.freeze({ drawn: true, posts: gate.posts.length, leaves: gate.leaves.length, xM: r3(gate.xM), zM: r3(gate.zM),
    openAngleDeg: gate.openAngleDeg, look: gate.look, triangles: geo.attributes.position.count / 3 });
}

// Across profile of a cleared rack: [position, height offset, colour] across the narrow axis. The edges and centre
// line are Core's; the two ruts sit rutHalfGaugeM either side of Core's centre line when the strip is wide enough.
function rackStripProfile(low, c, high) {
  const R = SURROUND_RACK_STRIP;
  const floor = rgbOf(R.floorColour), edge = rgbOf(R.edgeColour), rut = rgbOf(R.rutColour);
  const g = R.rutHalfGaugeM, w = R.rutWidthM / 2;
  if (!(low < c - g - w && c + g + w < high)) return [[low, 0, edge], [c, 0, floor], [high, 0, edge]];
  return [[low, 0, edge], [c - g - w, 0, floor], [c - g, -R.rutDepthM, rut], [c - g + w, 0, floor], [c, 0, floor],
    [c + g - w, 0, floor], [c + g, -R.rutDepthM, rut], [c + g + w, 0, floor], [high, 0, edge]];
}

// Every cleared rack as one vertex-coloured geometry on the stand floor (baseAt). Each strip spans Core's full
// extent at liftM above the floor. Over its last endEaseM at each end it eases towards the drawn field ground at the
// stand edge (where the access track runs on into the gateway's cleared rack), but only upwards: it never sinks below the
// floor lift, and the very ends get endLiftM more, so a strip end never dips under the stand floor or the terrain.
function buildRackStrips(strips, baseAt, groundAt, material, rootGroup, ownGeometries) {
  const R = SURROUND_RACK_STRIP;
  const pos = [], col = [], idx = [];
  for (const strip of strips) {
    const eastWest = Number.isFinite(strip.centreZM);
    const start = eastWest ? strip.westXM : strip.southZM;
    const end = eastWest ? strip.eastXM : strip.northZM;
    // Reverse the cross-section for rows travelling east so the same triangles still face up.
    const profile = eastWest ? rackStripProfile(strip.southZM, strip.centreZM, strip.northZM).reverse()
      : rackStripProfile(strip.westXM, strip.centreXM, strip.eastXM);
    const rows = Math.max(1, Math.ceil((end - start) / R.rowStepM));
    const first = pos.length / 3;
    for (let j = 0; j <= rows; j++) {
      const along = j === rows ? end : start + j * R.rowStepM;
      const ease = sstep(0, R.endEaseM, Math.min(along - start, end - along));
      for (const [across, dy, colour] of profile) {
        const x = eastWest ? along : across, z = eastWest ? across : along;
        const onFloor = baseAt(x, z) + R.liftM, atEdge = groundAt(x, z) + 0.035; // 0.035: the access track's own lift
        const shade = 1 + (fbm(x / 1.7, z / 1.7, 911, 2) - 0.5) * 0.2;
        const eased = atEdge + (onFloor - atEdge) * ease;
        pos.push(x, Math.max(eased, onFloor) + R.endLiftM * (1 - ease) + dy, -z);
        col.push(toLinear(colour[0] * shade), toLinear(colour[1] * shade), toLinear(colour[2] * shade));
      }
    }
    const k = profile.length;
    for (let j = 0; j < rows; j++) for (let i = 0; i < k - 1; i++) {
      const a = first + j * k + i, b = a + 1, c = a + k, d = c + 1;
      idx.push(a, b, d, a, d, c); // upward-facing (x east, scene z = -zM)
    }
  }
  if (idx.length === 0) return Object.freeze({ drawn: false, strips: 0, corridors: [], triangles: 0 });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.name = 'surround-rack-strips';
  ownGeometries.push(geo);
  const mesh = tagObject(new Mesh(geo, material), 'rack-strips');
  mesh.name = 'surround-rack-strips';
  mesh.receiveShadow = true;
  rootGroup.add(mesh);
  return Object.freeze({ drawn: true, strips: strips.length, corridors: strips.map((r) => r.corridorId), surface: strips[0].surface,
    entranceCorridor: (strips.find((r) => r.entrance) || {}).corridorId || null, triangles: idx.length / 3 });
}

// Two earth wheel ruts along the gravel access track (lane to gateway), at the same offsets from the track centre line as
// the ruts of the cleared rack it runs onto, so they carry straight on through the gate.
function buildTrackRuts(ruts, road, groundAt, material, rootGroup, ownGeometries) {
  const R = SURROUND_RACK_STRIP;
  const rut = rgbOf(R.rutColour);
  const line = resample(road.line.map(([x, z]) => [x, z]), R.rowStepM, false);
  line[line.length - 1] = road.line[road.line.length - 1].slice(); // end exactly where the cleared rack's ruts begin
  const half = road.widthM / 2, w = ruts.widthM / 2;
  const pos = [], col = [], idx = [];
  for (const offset of ruts.offsetsM) {
    const first = pos.length / 3;
    line.forEach((p, s) => {
      const a = line[Math.max(0, s - 1)], b = line[Math.min(line.length - 1, s + 1)];
      const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, tz = (b[1] - a[1]) / tl;
      for (const o of [offset - w, offset, offset + w]) {
        const x = p[0] - tz * o, z = p[1] + tx * o;
        const crown = 0.03 * (1 - (o / half) ** 2); // the track's own crown (buildAccessRoad)
        const shade = 1 + (fbm(x / 1.7, z / 1.7, 913, 2) - 0.5) * 0.2;
        pos.push(x, groundAt(x, z) + 0.035 + crown + R.trackRutLiftM, -z);
        col.push(toLinear(rut[0] * shade), toLinear(rut[1] * shade), toLinear(rut[2] * shade));
      }
    });
    for (let s = 0; s < line.length - 1; s++) for (let i = 0; i < 2; i++) {
      const a = first + s * 3 + i, b = a + 1, c = a + 3, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.name = 'surround-track-ruts';
  ownGeometries.push(geo);
  const mesh = tagObject(new Mesh(geo, material), 'track-ruts');
  mesh.name = 'surround-track-ruts';
  mesh.receiveShadow = true;
  rootGroup.add(mesh);
  return Object.freeze({ drawn: true, ruts: ruts.offsetsM.length, offsetsM: ruts.offsetsM, runsOnto: ruts.runsOnto, triangles: idx.length / 3 });
}

export function buildSurroundLayer(layout, assets, options = {}) {
  const rootGroup = new Group();
  rootGroup.name = 'surround';
  tagObject(rootGroup, 'root');
  const ownGeometries = [];
  const ownMaterials = [];
  const ownTextures = [];
  const instancedMeshes = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const m of instancedMeshes) m.dispose();
    for (const g of ownGeometries) g.dispose();
    for (const m of ownMaterials) m.dispose();
    for (const t of ownTextures) t.dispose();
    rootGroup.clear();
  };
  const resources = () => ({ geometries: ownGeometries.slice(), materials: ownMaterials.slice(), textures: ownTextures.slice(), instancedMeshes: instancedMeshes.slice() });
  if (!layout || !layout.available || !assets || assets.disposed) {
    const summary = Object.freeze({ available: false, drawn: false, reason: layout && layout.reason ? layout.reason : 'surround assets unavailable',
      displayOnly: true, presentationOnly: true });
    return { rootGroup, group: rootGroup, summary, resources, dispose, get disposed() { return disposed; } };
  }

  const fp = layout.footprint, dims = layout.dims, ext = layout.extent;
  const baseAt = typeof options.baseHeightAt === 'function' ? options.baseHeightAt : () => 0;
  // Stand floor height at the nearest point of the stand union (the point itself inside the stand).
  const edgeHeight = (x, z) => { const c = surroundStandContact(fp, x, z); return baseAt(c.xM, c.zM); };
  // Drop below the stand floor: the edge drop on and outside the outside contour, easing to the deeper drop inside.
  const dropAt = (x, z) => dims.groundDropEdgeM
    + (dims.groundDropInsideM - dims.groundDropEdgeM) * sstep(0, dims.groundDropRampM, depthInsideFootprint(fp, x, z));
  // Countryside ground height at a grid vertex: stand floor height minus the drop, plus the valley relief further out.
  const vertexHeight = (x, z) => edgeHeight(x, z) - dropAt(x, z) + surroundReliefAt(layout, x, z);
  assets.uniforms.box.value.set(fp.minXM, -fp.maxZM, fp.maxXM, -fp.minZM);

  // Ground: one grid (3 m near the stand, 12 m further out) with one painted map.
  const xs = axisCoords(ext.minXM, ext.maxXM, fp.minXM, fp.maxXM, fp.outlines.flatMap((ring) => ring.map((p) => p[0])));
  const zs = axisCoords(ext.minZM, ext.maxZM, fp.minZM, fp.maxZM, fp.outlines.flatMap((ring) => ring.map((p) => p[1])));
  const nx = xs.length, nz = zs.length, span = ext.maxXM - ext.minXM;
  const position = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), index = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = j * nx + i, x = xs[i], z = zs[j];
    position[v * 3] = x; position[v * 3 + 1] = vertexHeight(x, z); position[v * 3 + 2] = -z;
    uv[v * 2] = (x - ext.minXM) / span; uv[v * 2 + 1] = (z - ext.minZM) / span;
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; // a = south-west, b = south-east, c = north-west, d = north-east
    index.push(a, b, d, a, d, c);
  }
  const groundGeo = new BufferGeometry();
  groundGeo.setAttribute('position', new BufferAttribute(position, 3));
  groundGeo.setAttribute('uv', new BufferAttribute(uv, 2));
  groundGeo.setIndex(index);
  groundGeo.computeVertexNormals();
  groundGeo.computeBoundingSphere();
  groundGeo.name = 'surround-ground';
  ownGeometries.push(groundGeo);
  // Height of the DRAWN ground triangles (a = south-west, b = south-east, c = north-west, d = north-east; triangles a-b-d
  // and a-d-c). The lane, hedges, trees, cattle and farm are placed on this, never on the smooth height function, so
  // nothing sinks into the coarse far-field triangles.
  const cellOf = (arr, v) => {
    let lo = 0, hi = arr.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; }
    return lo;
  };
  const groundAt = (x, z) => {
    const i = cellOf(xs, x), j = cellOf(zs, z);
    const u = clamp01((x - xs[i]) / (xs[i + 1] - xs[i])), w = clamp01((z - zs[j]) / (zs[j + 1] - zs[j]));
    const a = j * nx + i, y = (k) => position[k * 3 + 1];
    const ya = y(a), yb = y(a + 1), yc = y(a + nx), yd = y(a + nx + 1);
    return u >= w ? ya + (yb - ya) * u + (yd - yb) * w : ya + (yc - ya) * w + (yd - yc) * u;
  };

  const size = dims.textureSize;
  const groundMap = new DataTexture(paintGround(layout, size), size, size, RGBAFormat, UnsignedByteType);
  groundMap.colorSpace = SRGBColorSpace;
  groundMap.magFilter = LinearFilter;
  groundMap.minFilter = LinearMipmapLinearFilter;
  groundMap.generateMipmaps = true;
  groundMap.anisotropy = 4;
  groundMap.flipY = false;
  groundMap.name = 'surround-ground-map';
  groundMap.needsUpdate = true;
  ownTextures.push(groundMap);
  const groundMat = withMist(new MeshLambertMaterial({ color: 0xffffff, map: groundMap }), assets.uniforms, 'field');
  groundMat.name = 'surround-ground';
  ownMaterials.push(groundMat);
  const ground = tagObject(new Mesh(groundGeo, groundMat), 'ground');
  ground.name = 'surround-ground';
  ground.receiveShadow = true; // the stand's own tree shadows may fall on the nearby fields
  rootGroup.add(ground);

  // Farm lane ribbon (verge / ruts / grass crown), following the ground.
  const profile = [[-2.3, 0.02, 'verge'], [-1.5, 0.06, 'laneRut'], [-0.6, 0.06, 'laneRut'], [-0.4, 0.1, 'laneMid'],
    [0.4, 0.1, 'laneMid'], [0.6, 0.06, 'laneRut'], [1.5, 0.06, 'laneRut'], [2.3, 0.02, 'verge']];
  const lanePath = resample(layout.lane.line, 2.5, false);
  const lanePos = new Float32Array(lanePath.length * profile.length * 3), laneCol = new Float32Array(lanePath.length * profile.length * 3), laneIdx = [];
  lanePath.forEach((p, s) => {
    const a = lanePath[Math.max(0, s - 1)], b = lanePath[Math.min(lanePath.length - 1, s + 1)];
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, tz = (b[1] - a[1]) / tl;
    profile.forEach(([o, h, key], k) => {
      const x = p[0] - tz * o, z = p[1] + tx * o, shade = 1 + (fbm(x / 2.3, z / 2.3, 909, 2) - 0.5) * 0.24, c = P(key);
      const n = (s * profile.length + k) * 3;
      lanePos[n] = x; lanePos[n + 1] = groundAt(x, z) + h; lanePos[n + 2] = -z;
      laneCol[n] = toLinear(c[0] * shade); laneCol[n + 1] = toLinear(c[1] * shade); laneCol[n + 2] = toLinear(c[2] * shade);
    });
  });
  for (let s = 0; s < lanePath.length - 1; s++) for (let k = 0; k < profile.length - 1; k++) {
    const a = s * profile.length + k, b = a + 1, c = (s + 1) * profile.length + k + 1, d = (s + 1) * profile.length + k;
    laneIdx.push(a, c, b, a, d, c);
  }
  const laneGeo = new BufferGeometry();
  laneGeo.setAttribute('position', new BufferAttribute(lanePos, 3));
  laneGeo.setAttribute('color', new BufferAttribute(laneCol, 3));
  laneGeo.setIndex(laneIdx);
  laneGeo.computeVertexNormals();
  laneGeo.computeBoundingSphere();
  laneGeo.name = 'surround-lane';
  ownGeometries.push(laneGeo);
  const laneMesh = tagObject(new Mesh(laneGeo, assets.materials.lane), 'lane');
  laneMesh.name = 'surround-lane';
  rootGroup.add(laneMesh);

  // Outside access road (only with an entrance): grey crushed stone from the lane centre to the woodland edge, through the
  // hedge opening, on the drawn ground. Textured with the approved gravel road maps when options.gravelTextures is given
  // (shared textures owned by the path / road assets; this layer owns only its material), otherwise plain stone grey.
  let accessRoad = null;
  if (layout.accessRoad) accessRoad = buildAccessRoad(layout.accessRoad, groundAt, options.gravelTextures || null, rootGroup, ownGeometries, ownMaterials, fp);
  // Demo 1 only (Core's anchors): the entry gate, the wheel ruts on the track and the cleared extraction racks. They use the
  // shared matte and lane materials, so each adds one geometry owned by this layer and no material.
  const entryGate = layout.entryGate ? buildEntryGate(layout.entryGate, groundAt, assets.materials.matte, rootGroup, ownGeometries) : null;
  const trackRuts = layout.trackRuts && layout.accessRoad
    ? buildTrackRuts(layout.trackRuts, layout.accessRoad, groundAt, assets.materials.lane, rootGroup, ownGeometries) : null;
  const rackStrips = layout.rackStrips && layout.rackStrips.length
    ? buildRackStrips(layout.rackStrips, baseAt, groundAt, assets.materials.lane, rootGroup, ownGeometries) : null;

  const add = (mesh) => { if (mesh) { instancedMeshes.push(mesh); rootGroup.add(mesh); } };
  const placeSized = (dummy, it, y) => {
    dummy.position.set(it.xM, y, -it.zM);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.sx, it.sy, it.sz);
  };

  // Hedges: the planned hedge plants (layout.hedges) are deliberately NOT drawn. Overlapping lumps along a line read as one
  // smooth green tube or mound with the hedgerow trees standing in it; hedgerows now show only as the individual trees and
  // shrubs below and in the sibling 'surround-hedgerow-trees' group.

  // Trees: near ones split between two crown shapes, distant ones in the low-detail shape, willows by the stream.
  // The three broadleaf meshes serve as the fallback while realistic hedgerow tree textures are pending or failed;
  // adapter.js hides them via setBroadleafVisible(false) once the sibling 'surround-hedgerow-trees' group is drawn.
  // Stream willows always remain drawn here.
  const treeLists = { 'tree-near-a': [], 'tree-near-b': [], 'tree-far': [], willow: [] };
  layout.trees.forEach((t, i) => {
    if (t.kind === 'willow') treeLists.willow.push(t);
    else if (distanceOutsideFootprint(fp, t.xM, t.zM) > 100) treeLists['tree-far'].push(t);
    else treeLists[hash2(i, 7, 313) < 0.5 ? 'tree-near-a' : 'tree-near-b'].push(t);
  });
  const broadleafMeshes = [];
  for (const key of Object.keys(treeLists)) {
    const mesh = instanced(assets.geometries[key], assets.materials.matte, treeLists[key], (d, t) => {
      d.position.set(t.xM, groundAt(t.xM, t.zM) - 0.1, -t.zM);
      d.rotation.set(0, t.yaw, 0);
      d.scale.set(t.sx, t.h, t.sx);
    }, 'surround-' + key);
    add(mesh);
    if (mesh && key !== 'willow') broadleafMeshes.push(mesh);
  }
  const setBroadleafVisible = (visible) => {
    const show = Boolean(visible);
    for (const m of broadleafMeshes) m.visible = show;
  };

  // Farmstead and cattle.
  const farm = layout.farm, farmY = groundAt(farm.xM, farm.zM);
  const farmItems = { house: [[0, 0, 0]], barn: [[-13, -7, Math.PI / 2]], shed: [[9, -9, 0]] };
  for (const [key, list] of Object.entries(farmItems)) {
    const items = list.map(([lx, lz, rot]) => {
      // Local offsets are on the scene grid (lz positive = south), turned with the farm yaw.
      const c = Math.cos(-farm.yaw), s = Math.sin(-farm.yaw);
      const sxs = lx * c + lz * s, szs = -lx * s + lz * c;
      return { xM: farm.xM + sxs, zM: farm.zM - szs, yaw: -farm.yaw + rot, sx: 1, sy: 1, sz: 1, tint: 1 };
    });
    add(instanced(assets.geometries[key], assets.materials.matte, items, (d, it) => placeSized(d, it, farmY), 'surround-farm-' + key));
  }
  for (const coat of ['dark', 'brown', 'pale']) {
    const herd = layout.cattle.filter((c) => c.coat === coat).map((c) => ({ ...c, sx: c.s, sy: c.s, sz: c.s }));
    add(instanced(assets.geometries['cow-' + coat], assets.materials.matte, herd, (d, it) => placeSized(d, it, groundAt(it.xM, it.zM)), 'surround-cow-' + coat));
  }

  let triangles = 0, drawCalls = 0;
  rootGroup.traverse((o) => {
    if (!o.isMesh) return;
    drawCalls += 1;
    const g = o.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    triangles += n * (o.isInstancedMesh ? o.count : 1);
  });
  const perimeterPlants = layout.hedges.filter((h) => h.group === 'perimeter');
  const summary = Object.freeze({
    available: true,
    drawn: true,
    option: layout.option,
    displayOnly: true,
    presentationOnly: true,
    footprint: Object.freeze({ minXM: r3(fp.minXM), maxXM: r3(fp.maxXM), minZM: r3(fp.minZM), maxZM: r3(fp.maxZM),
      source: fp.source, outlines: fp.outlines.length, outsideBoundaryM: r3(fp.boundaryM) }),
    perimeterHedge: Object.freeze({ plants: perimeterPlants.length, sides: layout.perimeter.sides, species: layout.perimeter.species,
      offsetM: dims.hedgeOffsetM, loops: layout.perimeter.loops, follows: layout.perimeter.follows,
      continuous: layout.perimeter.continuous, gate: Boolean(entryGate), surveyLine: false, cornerPegs: false, entrance: layout.perimeter.entrance,
      // The hedge line is planned (plants, entrance) but drawn only as individual hedgerow trees and shrubs.
      drawnAs: 'individual trees and shrubs' }),
    accessRoad,
    entryGate,
    trackRuts,
    rackStrips,
    hedgePlants: layout.hedges.length,
    hedgeLumpsDrawn: 0,
    trees: layout.trees.length,
    cattle: layout.cattle.length,
    groundVertices: nx * nz,
    groundTextureSize: size,
    groundDropM: Object.freeze({ edge: dims.groundDropEdgeM, inside: dims.groundDropInsideM }),
    mist: SURROUND_MIST,
    triangles,
    drawCalls,
    simulatedTrees: 0,
  });
  return { rootGroup, group: rootGroup, summary, resources, dispose, get disposed() { return disposed; }, groundAt, setBroadleafVisible, layout };
}
