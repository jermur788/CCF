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
// Where things go is a pure, deterministic derivation from the displayed areas' footprint (the bounding rectangle of their
// polygons and extents): no Math.random, no Date, no DOM, no fetch. The same frame always gives the same layout.
//
// Axes match geometry.js: +X = East, scene -Z = North (scene z = -zM), +Y = Up, 1 unit = 1 metre. Layout data is in world
// metres (xM, zM); only the Three.js build converts zM to scene z.
//
// This module imports only the vendored Three.js (never Core, the store, the API or geometry.js).
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, Object3D, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector3, Vector4 } from './vendor/three.module.min.js';

// ---------------------------------------------------------------------------------------------------------------
// Frozen constants (asserted by tests/view25d-slice/test-surround-*.mjs).
// ---------------------------------------------------------------------------------------------------------------

export const SURROUND_DIMENSIONS = Object.freeze({
  // Centre line of the perimeter hedge, this far outside the stand footprint rectangle on every side (corners are arcs of
  // this radius centred on the footprint corners, so every point of the line is exactly this far out).
  hedgeOffsetM: 2.8,
  hedgeSpacingM: 1.1,
  // Nothing of the surround (hedge, tree crown, lane, building, animal) comes closer than this to the footprint rectangle.
  innerClearanceM: 1.0,
  // Largest radius of the unit hedge / crown lump (1 + lumpiness) and the plan radius of the unit broadleaf crown.
  blobMaxRadius: 1.16,
  treePlanRadius: 0.5,
  // Hedgerow standards (trees in the perimeter hedge) stand on the field side of the hedge, never on the south side.
  standardOffsetM: 5.0,
  standardSpacingM: 15,
  // The countryside ground sits below the stand floor: this much under the footprint edge (just deeper than the stand's
  // display-only floor relief, so the two never fight) and this much under the footprint interior.
  groundDropEdgeM: 0.1,
  groundDropInsideM: 0.4,
  // Farm lane: centre line this far south of the footprint, verge half width.
  laneOffsetM: 7.5,
  laneHalfWidthM: 2.3,
  laneHedgeOffsetM: 3.5,
  // Ground reaches this far beyond the footprint; the mist (see SURROUND_MIST) is complete well before it ends.
  reachM: 380,
  textureSize: 512,
});

// Distance fade, measured on the map outward from the footprint rectangle (the live camera is orthographic, so ordinary fog
// cannot make a horizon). nearShare of the fade happens between hazeStartM and hazeEndM; the rest by fullM.
export const SURROUND_MIST = Object.freeze({ nearShare: 0.3, hazeStartM: 25, hazeEndM: 150, fullM: 330 });

// Mockup Option 3 colours before softening (Docs/Mockups/.../preview-options.js buildValley) plus two hedge shrubs.
export const SURROUND_SOURCE_PALETTE = Object.freeze({
  mist: 0xd6d8cb,
  pasture0: 0x7b9a52, pasture1: 0x87a058, pasture2: 0x6f8f4c, pasture3: 0x93a65e,
  hay: 0xb4ad63, rushy: 0x6c8049, barley: 0xc4b26c, rough: 0x8a8a5c, edge: 0x56723f,
  hedgeLow: 0x2f4628, hedgeTop: 0x52703a, hazelTop: 0x6f8a40, blackthornTop: 0x445c37, hollyTop: 0x2c4a2c,
  laneRut: 0x93826a, laneMid: 0x78894f, verge: 0x67814a, water: 0x5e7672, reed: 0x74804f, yard: 0x8c8474,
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

// Bounding rectangle (world metres) of the displayed areas' polygons and extents, or null when there is nothing to frame.
export function surroundFootprintOf(areas) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const take = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };
  for (const area of areas || []) {
    if (!area) continue;
    if (Array.isArray(area.polygon)) for (const p of area.polygon) if (p) take(p.xm, p.zm);
    const e = area.extent;
    if (e && Number.isFinite(e.sideM) && e.sideM > 0) {
      take(e.minXM, e.minZM);
      take(e.minXM + e.sideM, e.minZM + e.sideM);
    }
  }
  if (!(maxX - minX > 0.5 && maxZ - minZ > 0.5)) return null;
  return Object.freeze({ minXM: minX, maxXM: maxX, minZM: minZ, maxZM: maxZ, cxM: (minX + maxX) / 2, czM: (minZ + maxZ) / 2,
    halfXM: (maxX - minX) / 2, halfZM: (maxZ - minZ) / 2 });
}

// Distance (metres) from a world point to the footprint rectangle; 0 on or inside it.
export function distanceOutsideFootprint(fp, xM, zM) {
  const dx = Math.max(fp.minXM - xM, 0, xM - fp.maxXM);
  const dz = Math.max(fp.minZM - zM, 0, zM - fp.maxZM);
  return Math.hypot(dx, dz);
}

// Which side of the footprint a point outside it lies on ('north' | 'south' | 'east' | 'west' | 'corner').
export function footprintSideOf(fp, xM, zM) {
  const inX = xM >= fp.minXM && xM <= fp.maxXM, inZ = zM >= fp.minZM && zM <= fp.maxZM;
  if (inX && zM < fp.minZM) return 'south';
  if (inX && zM > fp.maxZM) return 'north';
  if (inZ && xM > fp.maxXM) return 'east';
  if (inZ && xM < fp.minXM) return 'west';
  return 'corner';
}

// Closed rounded-rectangle line `offset` metres outside the footprint (counter-clockwise on the north-up map, starting at the
// middle of the south side), re-spaced to about `step` metres.
function ringLine(fp, offset, step) {
  const pts = [];
  const arc = (cx, cz, a0) => {
    for (let i = 1; i < 12; i++) {
      const a = (a0 + 90 * i / 12) * Math.PI / 180;
      pts.push([cx + offset * Math.cos(a), cz + offset * Math.sin(a)]);
    }
  };
  pts.push([fp.cxM, fp.minZM - offset], [fp.maxXM, fp.minZM - offset]);
  arc(fp.maxXM, fp.minZM, -90);
  pts.push([fp.maxXM + offset, fp.minZM], [fp.maxXM + offset, fp.maxZM]);
  arc(fp.maxXM, fp.maxZM, 0);
  pts.push([fp.maxXM, fp.maxZM + offset], [fp.minXM, fp.maxZM + offset]);
  arc(fp.minXM, fp.maxZM, 90);
  pts.push([fp.minXM - offset, fp.maxZM], [fp.minXM - offset, fp.minZM]);
  arc(fp.minXM, fp.minZM, 180);
  pts.push([fp.minXM, fp.minZM - offset]);
  return resample(pts, step, true);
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

// Pure, deterministic layout of the whole surround (plain data, world metres). areas: the displayed MapFrame areas (read
// only; never modified). Returns { available: false, reason } when there is no footprint.
export function deriveSurroundLayout(areas, dims = SURROUND_DIMENSIONS) {
  const fp = surroundFootprintOf(areas);
  const base = {
    option: 'round-2-option-3-sheltered-valley-farmland',
    derivation: 'presentation only: fixed scenery derived from the displayed areas\' footprint rectangle; no simulated trees, '
      + 'no stand statistics, no forestry / ecology / financial calculation',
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
  const hedges = []; // every hedge plant: { group, species, xM, zM, yaw, sx, sy, sz, tint, side? }
  const trees = [];  // every non-hedge tree: { kind, xM, zM, h, sx, yaw, tint }

  // 1. Perimeter hedge: one continuous line of overlapping shrubs right round the stand (no gate, no gap, no survey line
  //    and no corner pegs). Species change in short runs along the line; the camera-facing south side is kept lower so it
  //    never hides the stand at the default view.
  const ring = ringLine(fp, dims.hedgeOffsetM, dims.hedgeSpacingM);
  const perimeter = [];
  walk(ring, true, (x, z, yaw, i) => {
    const side = footprintSideOf(fp, x, z);
    const southSide = side === 'south' || (side === 'corner' && z < fp.minZM);
    // Species change in short runs of four plants (about 4.4 m), in roughly the HEDGE_SHARES proportions.
    const pick = hash2(Math.floor(i / 4), 1, 308);
    let species = SURROUND_HEDGE_SPECIES[SURROUND_HEDGE_SPECIES.length - 1];
    for (let k = 0, acc = 0; k < HEDGE_SHARES.length; k++) {
      acc += HEDGE_SHARES[k];
      if (pick < acc) { species = SURROUND_HEDGE_SPECIES[k]; break; }
    }
    const jx = (rnd() - 0.5) * 0.3, jz = (rnd() - 0.5) * 0.3;
    perimeter.push({ group: 'perimeter', species, side, xM: x + jx, zM: z + jz, yaw,
      sx: 1.0 + rnd() * 0.25, sy: southSide ? 0.85 + rnd() * 0.25 : 1.15 + rnd() * 0.4, sz: 1.3 + rnd() * 0.4, tint: 0.86 + rnd() * 0.28 });
  });
  hedges.push(...perimeter);

  // Hedgerow standards on the field side of the hedge (not the south side), crowns kept clear of the stand footprint.
  const standardLine = ringLine(fp, dims.standardOffsetM, dims.standardSpacingM);
  standardLine.forEach(([x, z], i) => {
    const side = footprintSideOf(fp, x, z);
    if (side === 'south' || (side === 'corner' && z < fp.minZM) || hash2(i, 2, 311) < 0.25) return;
    const h = 6 + rnd() * 2.5;
    const sx = Math.min(h * (0.95 + rnd() * 0.2), (dims.standardOffsetM - dims.innerClearanceM - 0.2) / dims.treePlanRadius);
    trees.push({ kind: 'standard', xM: x, zM: z, h, sx, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 });
  });

  // 2. Farm lane and its hedges.
  const lane = [];
  for (let x = cxM - reach; x <= cxM + reach + 1e-9; x += 3) lane.push([x, laneZ(x)]);
  for (const sideOffset of [dims.laneHedgeOffsetM, -dims.laneHedgeOffsetM]) {
    const north = sideOffset > 0; // the lane runs west -> east, so left of travel is north
    walk(resample(offsetLine(lane, sideOffset), 1.7, false), false, (x, z, yaw, i) => {
      if (Math.hypot(x - cxM, z - czM) > reach - 35) return;
      if (north && Math.abs(x - cxM) < halfX + dims.hedgeOffsetM + 5) return; // the perimeter hedge already stands here
      if (north && Math.abs(x - farm.xM) < 7) return;                          // farm entrance
      if (hash2(Math.floor(i / 3), north ? 1 : 2, 308) < 0.03) return;          // the odd field gateway
      hedges.push({ group: 'lane', species: hash2(i, 3, 312) < 0.3 ? 'hazel' : 'hawthorn', xM: x + (rnd() - 0.5) * 0.4, zM: z + (rnd() - 0.5) * 0.4, yaw,
        sx: 0.9 + rnd() * 0.3, sy: 1.0 + rnd() * 0.45, sz: 1.5 + rnd() * 0.5, tint: 0.84 + rnd() * 0.3 });
      if (hash2(i, 5, 308) < 0.04) trees.push({ kind: 'field', xM: x, zM: z, h: 6 + rnd() * 4.5, sx: 0, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 });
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
  const STEP = 3.5, fieldReach = reach - 60, here = { id: 0, x: 0, z: 0 }, there = { id: 0, x: 0, z: 0 };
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
      hedges.push({ group: 'field', species: fbm(ex / 30, ez / 30, 307, 2) > 0.55 ? 'hazel' : 'hawthorn', xM: ex, zM: ez, yaw,
        sx: 0.95 + rnd() * 0.4, sy: 0.85 + rnd() * 0.5, sz: 2.4 + rnd() * 0.5, tint: 0.84 + rnd() * 0.3 });
      if (rnd() < 0.03) trees.push({ kind: 'field', xM: ex, zM: ez, h: 6.5 + rnd() * 5, sx: 0, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 });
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
      if (accept(x, z)) { add(x, z); placed += 1; }
    }
  };
  scatterTrees(20, 45, 300, (x, z) => !hedgeFree(x, z), (x, z) => trees.push({ kind: 'field', xM: x, zM: z, h: 7 + rnd() * 5, sx: 0, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 }));
  const valleySide = (x, z) => sstep(60, 400, z - fp.maxZM) + sstep(140, 400, fp.minZM - z) > 0.3;
  scatterTrees(7, 190, reach - 20, valleySide, (cx, cz) => {
    for (let i = 0; i < 16; i++) {
      const a = rnd() * TWO_PI, r = Math.sqrt(rnd()) * 20;
      trees.push({ kind: 'copse', xM: cx + Math.cos(a) * r, zM: cz + Math.sin(a) * r, h: 8 + rnd() * 5, sx: 0, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 });
    }
  });
  for (let x = cxM - (reach - 50); x < cxM + reach - 50; x += 7 + rnd() * 6) {
    const z = streamZ(x) + (rnd() < 0.5 ? -2.4 : 2.4), h = 4 + rnd() * 3.5;
    trees.push({ kind: 'willow', xM: x, zM: z, h, sx: h * (1.0 + rnd() * 0.3), yaw: rnd() * TWO_PI, tint: 0.88 + rnd() * 0.24 });
  }
  // Crown width, then the stand-clearance rule for every tree (crowns never reach the stand or its inner clearance band).
  for (const t of trees) if (!t.sx) t.sx = t.h * (0.95 + rnd() * 0.3);
  const keptTrees = trees.filter((t) => clearOfStand(t.xM, t.zM, t.sx * dims.treePlanRadius) && Math.hypot(t.xM - cxM, t.zM - czM) < reach - 10);
  // Lane and field hedges that would reach into the clearance band are dropped; the perimeter line is built far enough out
  // that none of its plants ever does (asserted by the tests), so it is never thinned.
  const keptHedges = hedges.filter((p) => p.group === 'perimeter'
    || surroundPlanOutline(p, dims.blobMaxRadius).every(([x, z]) => outside(x, z) >= dims.innerClearanceM));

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
    perimeter: Object.freeze({ offsetM: dims.hedgeOffsetM, line: ring, plants: perimeter.length, sides: Object.freeze(sides),
      species: Object.freeze(speciesCount), continuous: true, gate: false, surveyLine: false, cornerPegs: false }),
    hedges: keptHedges,
    trees: keptTrees,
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
// sampler }): the point is clamped into the nearest area rectangle and that area's elevation sampler read there.
export function surroundBaseHeightFromAreaBounds(areaBounds) {
  const list = [...(areaBounds && typeof areaBounds.values === 'function' ? areaBounds.values() : areaBounds || [])]
    .filter((b) => b && b.sampler && typeof b.sampler.sampleY === 'function');
  if (list.length === 0) return () => 0;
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

// Rebuild key: the surround only changes when the footprint or the stand edge heights change (not on every scene rebuild).
export function surroundLayoutKey(areas, baseHeightAt) {
  const fp = surroundFootprintOf(areas);
  if (!fp) return 'none';
  const h = typeof baseHeightAt === 'function' ? baseHeightAt : () => 0;
  const probes = [[fp.minXM, fp.minZM], [fp.maxXM, fp.minZM], [fp.maxXM, fp.maxZM], [fp.minXM, fp.maxZM], [fp.cxM, fp.czM]];
  return [fp.minXM, fp.maxXM, fp.minZM, fp.maxZM].map(r3).join(',') + '|' + probes.map(([x, z]) => r3(h(x, z))).join(',');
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

// Mist fade by map distance outside the footprint rectangle, applied after Three's own colour output so it meets the scene
// background (the same mist colour) exactly. The ground variant also adds a fine world-space grain so the painted map still
// has texture when zoomed in. Uniform objects are shared by every surround material of one asset set.
function withMist(material, uniforms, ground) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSurroundMistColor = uniforms.color;
    shader.uniforms.uSurroundMistRange = uniforms.range;
    shader.uniforms.uSurroundMistBox = uniforms.box;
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
      'float surroundHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float surroundNoise(vec2 p) {',
      '  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(surroundHash(i), surroundHash(i + vec2(1.0, 0.0)), u.x), mix(surroundHash(i + vec2(0.0, 1.0)), surroundHash(i + vec2(1.0, 1.0)), u.x), u.y);',
      '}',
    ].join('\n') + '\n' + shader.fragmentShader;
    if (ground) {
      fragment = fragment.replace('#include <map_fragment>', [
        '#include <map_fragment>',
        'float surroundGrain = surroundNoise(vSurroundWorld.xz * 1.9) * 0.6 + surroundNoise(vSurroundWorld.xz * 0.41 + 17.0) * 0.4;',
        'diffuseColor.rgb *= 0.88 + 0.24 * surroundGrain;',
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
  material.customProgramCacheKey = () => (ground ? 'ccf-surround-mist-ground' : 'ccf-surround-mist');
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
  };
  const hedgeTops = { hawthorn: 'hedgeTop', blackthorn: 'blackthornTop', hazel: 'hazelTop', holly: 'hollyTop' };
  const geometries = {};
  SURROUND_HEDGE_SPECIES.forEach((species, k) => {
    geometries['hedge-' + species + '-near'] = blobGeometry(81 + k * 2, 1, 0.16, P('hedgeLow'), P(hedgeTops[species]));
    geometries['hedge-' + species + '-far'] = blobGeometry(82 + k * 2, 0, 0.14, P('hedgeLow'), P(hedgeTops[species]));
  });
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
  const lane = withMist(new MeshLambertMaterial({ color: 0xffffff, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), uniforms, false);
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
      return { geometries: Object.values(geometries), materials: Object.values(materials), textures: [] };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of Object.values(geometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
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

// Ground grid coordinates along one axis: 3 m near the stand, 12 m further out, always with the footprint edges exactly.
function axisCoords(extMin, extMax, lo, hi) {
  const vals = [extMin, extMax, lo, hi];
  for (let v = extMin; v < extMax; v += 12) vals.push(v);
  for (let v = lo - 60; v <= hi + 60; v += 3) vals.push(v);
  vals.sort((a, b) => a - b);
  const keep = (v) => v === lo || v === hi;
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
  const fieldColour = (id) => {
    let look = looks.get(id);
    if (!look) { look = layout.fieldLook(id); look.c = scale3(P(look.use), look.tone); looks.set(id, look); }
    return look;
  };
  const C = Object.fromEntries(['rough', 'reed', 'water', 'verge', 'yard', 'edge'].map((k) => [k, P(k)]));
  const blend = (c, k, t) => { const q = C[k]; c[0] += (q[0] - c[0]) * t; c[1] += (q[1] - c[1]) * t; c[2] += (q[2] - c[2]) * t; };
  const c = [0, 0, 0];
  const colourAt = (x, z) => {
    const look = fieldColour(layout.fieldAt(x, z));
    let k = 0.93 + 0.14 * fbm(x / 22, z / 22, 306, 2);
    if (look.stripes) k *= 1 + look.stripes * Math.sin((x * Math.cos(look.angle) + z * Math.sin(look.angle)) * TWO_PI / 3.4);
    c[0] = look.c[0] * k; c[1] = look.c[1] * k; c[2] = look.c[2] * k;
    const rel = reliefAt(x, z);
    if (rel > 20) blend(c, 'rough', sstep(20, 36, rel) * 0.5);
    const ds = Math.abs(z - layout.streamZ(x));
    if (ds < 20) { blend(c, 'reed', Math.exp(-(ds / 6) * (ds / 6)) * 0.6); blend(c, 'water', sstep(1.6, 0.9, ds) * 0.95); }
    const dl = Math.abs(z - layout.laneZ(x));
    if (dl < 14) blend(c, 'verge', Math.exp(-(dl / 4.2) * (dl / 4.2)) * 0.8);
    if (Math.abs(x - layout.farm.xM) < 11 && Math.abs(z - layout.farm.zM) < 8) blend(c, 'yard', 0.8);
    // Rough grass verge right round the hedge and under the footprint (hidden there by the stand floor).
    const dFp = distanceOutsideFootprint(fp, x, z);
    if (dFp < 7) blend(c, 'edge', 1 - sstep(1.5, 7, dFp));
    return c;
  };
  const put = (i, j, col) => {
    const o = (j * size + i) * 4;
    data[o] = Math.max(0, Math.min(255, Math.round(col[0])));
    data[o + 1] = Math.max(0, Math.min(255, Math.round(col[1])));
    data[o + 2] = Math.max(0, Math.min(255, Math.round(col[2])));
    data[o + 3] = 255;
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
  for (const h of layout.hedges) shadow(h.xM, h.zM, h.sx * 0.9, h.sy * 1.6, 0.14);
  for (const t of layout.trees) shadow(t.xM, t.zM, t.h * 0.42, t.h, 0.2);
  return data;
}

// Builds the surround for one layout. assets: createSurroundAssets(). options.baseHeightAt(xM, zM): stand edge height
// (default 0), read at the point clamped into the footprint rectangle. Returns { rootGroup, group, summary, resources,
// dispose }; dispose() is idempotent and releases the per-layer geometry, material, texture and instanced meshes exactly
// once (the shared assets are released by assets.dispose()).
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
  const edgeHeight = (x, z) => baseAt(Math.min(fp.maxXM, Math.max(fp.minXM, x)), Math.min(fp.maxZM, Math.max(fp.minZM, z)));
  const strictlyInside = (x, z) => x > fp.minXM && x < fp.maxXM && z > fp.minZM && z < fp.maxZM;
  // Countryside ground height: stand edge height minus the drop, plus the valley relief further out.
  const groundAt = (x, z) => edgeHeight(x, z) - (strictlyInside(x, z) ? dims.groundDropInsideM : dims.groundDropEdgeM) + surroundReliefAt(layout, x, z);
  assets.uniforms.box.value.set(fp.minXM, -fp.maxZM, fp.maxXM, -fp.minZM);

  // Ground: one grid (3 m near the stand, 12 m further out) with one painted map.
  const xs = axisCoords(ext.minXM, ext.maxXM, fp.minXM, fp.maxXM);
  const zs = axisCoords(ext.minZM, ext.maxZM, fp.minZM, fp.maxZM);
  const nx = xs.length, nz = zs.length, span = ext.maxXM - ext.minXM;
  const position = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), index = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = j * nx + i, x = xs[i], z = zs[j];
    position[v * 3] = x; position[v * 3 + 1] = groundAt(x, z); position[v * 3 + 2] = -z;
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
  const groundMat = withMist(new MeshLambertMaterial({ color: 0xffffff, map: groundMap }), assets.uniforms, true);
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

  const add = (mesh) => { if (mesh) { instancedMeshes.push(mesh); rootGroup.add(mesh); } };
  const placeSized = (dummy, it, y) => {
    dummy.position.set(it.xM, y, -it.zM);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.set(it.sx, it.sy, it.sz);
  };

  // Hedges: perimeter shrubs always in the rounder "near" shape; other hedges near / far by distance from the stand.
  const hedgeLists = {};
  for (const h of layout.hedges) {
    const near = h.group === 'perimeter' || distanceOutsideFootprint(fp, h.xM, h.zM) < 50;
    const key = 'hedge-' + h.species + (near ? '-near' : '-far');
    (hedgeLists[key] || (hedgeLists[key] = [])).push(h);
  }
  for (const key of Object.keys(hedgeLists).sort()) {
    add(instanced(assets.geometries[key], assets.materials.matte, hedgeLists[key], (d, it) => placeSized(d, it, groundAt(it.xM, it.zM) - 0.3), 'surround-' + key));
  }

  // Trees: near ones split between two crown shapes, distant ones in the low-detail shape, willows by the stream.
  const treeLists = { 'tree-near-a': [], 'tree-near-b': [], 'tree-far': [], willow: [] };
  layout.trees.forEach((t, i) => {
    if (t.kind === 'willow') treeLists.willow.push(t);
    else if (distanceOutsideFootprint(fp, t.xM, t.zM) > 130) treeLists['tree-far'].push(t);
    else treeLists[hash2(i, 7, 313) < 0.5 ? 'tree-near-a' : 'tree-near-b'].push(t);
  });
  for (const key of Object.keys(treeLists)) {
    add(instanced(assets.geometries[key], assets.materials.matte, treeLists[key], (d, t) => {
      d.position.set(t.xM, groundAt(t.xM, t.zM) - 0.1, -t.zM);
      d.rotation.set(0, t.yaw, 0);
      d.scale.set(t.sx, t.h, t.sx);
    }, 'surround-' + key));
  }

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
    footprint: Object.freeze({ minXM: r3(fp.minXM), maxXM: r3(fp.maxXM), minZM: r3(fp.minZM), maxZM: r3(fp.maxZM) }),
    perimeterHedge: Object.freeze({ plants: perimeterPlants.length, sides: layout.perimeter.sides, species: layout.perimeter.species,
      offsetM: dims.hedgeOffsetM, continuous: true, gate: false, surveyLine: false, cornerPegs: false }),
    hedgePlants: layout.hedges.length,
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
  return { rootGroup, group: rootGroup, summary, resources, dispose, get disposed() { return disposed; }, groundAt };
}
