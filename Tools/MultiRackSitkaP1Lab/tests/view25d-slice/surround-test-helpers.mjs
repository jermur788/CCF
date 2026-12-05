// Shared, INDEPENDENT geometry for the Option 3 surround tests (U15 / U16). Nothing here imports surround.js: distances are
// measured against the displayed rack polygons themselves, so a surround that framed anything else (for example the
// engine's padded square map extent) fails these checks.

export const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));

// A rack shaped as the engine sends it: the metre polygon plus the engine's square map extent (the larger of width and
// length plus 2 m, anchored 1 m below both minima; MultiAreaContinuation.InfoOf).
export function engineArea(id, pts, items = []) {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minZ = Math.min(...zs);
  const side = Math.max(Math.max(...xs) - minX, Math.max(...zs) - minZ) + 2;
  return { areaId: id, extent: { minXM: minX - 1, minZM: minZ - 1, sideM: side }, polygon: P(pts), groundElevations: [], planted: [], items };
}
export const engineLane = (id, x0, z0, w, l, items = []) => engineArea(id, [[x0, z0], [x0 + w, z0], [x0 + w, z0 + l], [x0, z0 + l]], items);

export const ringsOf = (areas) => areas.map((a) => a.polygon.map((p) => [p.xm, p.zm]));

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
export const insideUnion = (rings, x, z) => rings.some((r) => inRing(x, z, r));

// Distance from a point to the union of the rack polygons (0 inside).
export function unionDistance(rings, x, z) {
  if (insideUnion(rings, x, z)) return 0;
  let best = Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    best = Math.min(best, segDist(x, z, a[0], a[1], b[0], b[1]));
  }
  return best;
}

// Points every `step` metres along the union's OUTSIDE boundary (edge pieces with no other rack directly outside them),
// with their outward normals.
export function exteriorSamples(rings, step = 0.25) {
  const out = [];
  rings.forEach((r, k) => {
    let twice = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) twice += r[j][0] * r[i][1] - r[i][0] * r[j][1];
    const sign = twice > 0 ? 1 : -1;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = sign * (b[1] - a[1]) / len, nz = -sign * (b[0] - a[0]) / len;
      const n = Math.max(1, Math.round(len / step));
      for (let s = 0; s < n; s++) {
        const t = (s + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        if (rings.some((o, q) => q !== k && inRing(x + nx * 0.02, z + nz * 0.02, o))) continue;
        out.push({ x, z, nx, nz, len: len / n });
      }
    }
  });
  return out;
}

// Depth of a point inside the union, measured to the outside boundary samples (accurate to about half a sample step).
export function unionDepth(rings, samples, x, z) {
  if (!insideUnion(rings, x, z)) return 0;
  let best = Infinity;
  for (const s of samples) best = Math.min(best, Math.hypot(x - s.x, z - s.z));
  return best;
}

// Points exactly on the line `offset` metres outside the union, found independently: every crossing of that level on a
// fine grid, refined by bisection. Covers straight runs, rounded joins and inner corners alike.
export function offsetCurveSamples(rings, offset, step = 0.25) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of rings) for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = offset + 1;
  x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
  const g = (x, z) => unionDistance(rings, x, z) - offset;
  const f = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) f[j * nx + i] = g(x0 + i * step, z0 + j * step);
  const out = [];
  const refine = (ax, az, bx, bz) => {
    let lo = 0, hi = 1;
    const ga = g(ax, az);
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if ((g(ax + (bx - ax) * m, az + (bz - az) * m) < 0) === (ga < 0)) lo = m; else hi = m; }
    const t = (lo + hi) / 2;
    out.push([ax + (bx - ax) * t, az + (bz - az) * t]);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = f[j * nx + i], x = x0 + i * step, z = z0 + j * step;
    if (i + 1 < nx && (v < 0) !== (f[j * nx + i + 1] < 0)) refine(x, z, x + step, z);
    if (j + 1 < nz && (v < 0) !== (f[(j + 1) * nx + i] < 0)) refine(x, z, x, z + step);
  }
  return out;
}

// Is (x, z) inside an instanced lump's smallest plan ellipse (half-axes sx * minR across, sz * minR along its yaw)?
export function insidePlant(h, x, z, minR) {
  const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.xM, dz = z - h.zM;
  const across = dx * c + dz * s, along = dx * s - dz * c;
  return (across / (h.sx * minR)) ** 2 + (along / (h.sz * minR)) ** 2 <= 1;
}

// Height of the DRAWN ground at (x, z): the structured ground grid's own triangles, read from its index buffer.
export function drawnGroundHeight(geometry) {
  const pos = geometry.attributes.position, index = geometry.index.array;
  const xs = [...new Set(Array.from({ length: pos.count }, (_, i) => pos.getX(i)))].sort((a, b) => a - b);
  const zs = [...new Set(Array.from({ length: pos.count }, (_, i) => -pos.getZ(i)))].sort((a, b) => a - b);
  const nx = xs.length;
  const cell = (arr, v) => { let i = 0; while (i < arr.length - 2 && arr[i + 1] <= v) i += 1; return i; };
  return (x, z) => {
    const i = cell(xs, x), j = cell(zs, z), base = (j * (nx - 1) + i) * 6;
    for (const t of [0, 3]) {
      const v = [index[base + t], index[base + t + 1], index[base + t + 2]].map((k) => [pos.getX(k), -pos.getZ(k), pos.getY(k)]);
      const [a, b, c] = v;
      const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / det;
      const l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / det;
      const l3 = 1 - l1 - l2;
      if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * a[2] + l2 * b[2] + l3 * c[2];
    }
    return NaN;
  };
}
