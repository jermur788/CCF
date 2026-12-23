// Custom woodland terrain display (presentation only, D-020). The engine computes every elevation, the contour interval, the
// contour lines and the label heights (SitkaP1.Core.Terrain.TerrainDisplay, sent as view.terrain); this module only reads
// that record and draws it. The one calculation here is the display interpolation of the engine's own grid (the same
// node-based bilinear rule and edge clamping as TerrainElevationGrid.GetElevationM), used to place the ground mesh and the
// decorative items between the engine's per-tree heights. Nothing here feeds back into the simulation.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, LinearFilter, Mesh, MeshBasicMaterial, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from './vendor/three.module.min.js';

// Contour look (Mist & Ink): minor lines a subtle translucent warm slate, major lines a little wider and clearer.
export const TERRAIN_CONTOUR_STYLE = Object.freeze({
  minor: Object.freeze({ colorHex: 0xd9ccb4, opacity: 0.34, widthM: 0.14, liftM: 0.035 }),
  major: Object.freeze({ colorHex: 0xf1e6cf, opacity: 0.72, widthM: 0.3, liftM: 0.04 }),
  // Draped samples along each line: the ribbon follows the drawn ground between the engine's simplified points.
  sampleStepM: 0.5,
  // Labels stand a little above the ground so the floor's small display relief never cuts them.
  labelLiftM: 0.25,
  // Label height on screen in CSS pixels (the map's orthographic camera: the sprite is resized from the view's pixels per
  // metre on every camera change), so labels stay the same readable size at every zoom.
  labelScreenPx: 22,
  // Draw order: after the ground and the light / moisture tints, before every management mark (spot soil 4, rings 7, rack
  // borders 8, X marks 9) and every overhead marker (31+).
  renderOrder: 2.5,
  labelRenderOrder: 2.6,
  // Screen-space label placement (placeLabels): the clear gap kept around every shown label and rack badge, the extra room
  // a hidden label needs before it comes back (so labels do not flicker in and out while the camera moves), and the margin
  // a label keeps from the view edge (a label cut by the edge is hidden instead).
  labelGapPx: 3,
  labelReturnPx: 6,
  labelEdgePx: 2,
});

const FLAT_DISABLED_TITLE = 'Flat ground — no contours to display';
export const TERRAIN_CONTOURS_FLAT_TITLE = FLAT_DISABLED_TITLE;

// The frame's terrain record, or null when it is missing or malformed (then the view draws flat ground, as before).
export function terrainOfFrame(frame) {
  const t = frame && frame.terrain;
  if (!t || typeof t !== 'object') return null;
  const cols = t.cols, rows = t.rows, cell = t.cellSizeM;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || rows < 2) return null;
  if (!Number.isFinite(cell) || cell <= 0 || !Number.isFinite(t.originXM) || !Number.isFinite(t.originZM)) return null;
  if (!Array.isArray(t.elevationsMm) || t.elevationsMm.length !== cols * rows) return null;
  return t;
}

// Same rule as TerrainElevationGrid.LocateAxis: the cell holding v and the fraction across it, clamped at the grid edge.
function locateAxis(v, origin, cell, nodes) {
  const lastCell = nodes - 2;
  if (v <= origin) return [0, 0];
  if (v >= origin + (nodes - 1) * cell) return [lastCell, 1];
  let index = Math.min(lastCell, Math.max(0, Math.floor((v - origin) / cell)));
  while (index > 0 && origin + index * cell > v) index -= 1;
  while (index < lastCell && origin + (index + 1) * cell <= v) index += 1;
  const start = origin + index * cell;
  const end = origin + (index + 1) * cell;
  return [index, Math.min(1, Math.max(0, (v - start) / (end - start)))];
}

function bilinear(v00, v10, v01, v11, tx, tz) {
  const south = tx === 0 ? v00 : tx === 1 ? v10 : v00 + (v10 - v00) * tx;
  const north = tx === 0 ? v01 : tx === 1 ? v11 : v01 + (v11 - v01) * tx;
  return tz === 0 ? south : tz === 1 ? north : south + (north - south) * tz;
}

// Display sampler over the engine grid: { isFlat: false, minY, maxY, normal, sampleY(xM, zM), normalAt(xM, zM) }. Heights are
// the engine's own (whole millimetres); the normal follows the engine gradient rule (central differences at the nodes,
// blended bilinearly) and is in scene space (X = xM, Y up, Z = -zM).
export function createTerrainGridSampler(terrain, bounds) {
  const t = terrain;
  const cols = t.cols, rows = t.rows, cell = t.cellSizeM, ox = t.originXM, oz = t.originZM;
  const h = new Float64Array(cols * rows);
  for (let i = 0; i < h.length; i++) h[i] = Number(t.elevationsMm[i]) / 1000;
  const nodeGradient = (c, r) => {
    const dzdx = c === 0 ? (h[r * cols + 1] - h[r * cols]) / cell
      : c === cols - 1 ? (h[r * cols + c] - h[r * cols + c - 1]) / cell
        : (h[r * cols + c + 1] - h[r * cols + c - 1]) / (2 * cell);
    const dzdz = r === 0 ? (h[cols + c] - h[c]) / cell
      : r === rows - 1 ? (h[r * cols + c] - h[(r - 1) * cols + c]) / cell
        : (h[(r + 1) * cols + c] - h[(r - 1) * cols + c]) / (2 * cell);
    return [dzdx, dzdz];
  };
  const sampleY = (xM, zM) => {
    if (!Number.isFinite(xM) || !Number.isFinite(zM)) return 0;
    const [c, tx] = locateAxis(xM, ox, cell, cols);
    const [r, tz] = locateAxis(zM, oz, cell, rows);
    return bilinear(h[r * cols + c], h[r * cols + c + 1], h[(r + 1) * cols + c], h[(r + 1) * cols + c + 1], tx, tz);
  };
  const normalAt = (xM, zM) => {
    if (!Number.isFinite(xM) || !Number.isFinite(zM)) return new Vector3(0, 1, 0);
    const [c, tx] = locateAxis(xM, ox, cell, cols);
    const [r, tz] = locateAxis(zM, oz, cell, rows);
    const g00 = nodeGradient(c, r), g10 = nodeGradient(c + 1, r), g01 = nodeGradient(c, r + 1), g11 = nodeGradient(c + 1, r + 1);
    const gx = bilinear(g00[0], g10[0], g01[0], g11[0], tx, tz);
    const gz = bilinear(g00[1], g10[1], g01[1], g11[1], tx, tz);
    // Y(X, Z) with Z = -zM: dY/dX = gx, dY/dZ = -gz, so the upward normal is (-gx, 1, gz).
    return new Vector3(-gx, 1, gz).normalize();
  };
  // Height range over the nodes inside the given world bounds (one grid cell of margin), else the whole grid.
  let minY = Infinity, maxY = -Infinity;
  for (let r = 0; r < rows; r++) {
    const z = oz + r * cell;
    if (bounds && (z < bounds.minZM - cell || z > bounds.maxZM + cell)) continue;
    for (let c = 0; c < cols; c++) {
      const x = ox + c * cell;
      if (bounds && (x < bounds.minXM - cell || x > bounds.maxXM + cell)) continue;
      const y = h[r * cols + c];
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minY)) { minY = Number(t.minM) || 0; maxY = Number(t.maxM) || 0; }
  const cx = bounds ? (bounds.minXM + bounds.maxXM) / 2 : ox + ((cols - 1) * cell) / 2;
  const cz = bounds ? (bounds.minZM + bounds.maxZM) / 2 : oz + ((rows - 1) * cell) / 2;
  return { isFlat: false, terrain: true, minY, maxY, normal: normalAt(cx, cz), sampleY, normalAt };
}

// Even samples along a polyline (flat [x, z, x, z, ...]), keeping every original vertex so corners stay exact.
function densify(flat, stepM) {
  const out = [];
  const n = Math.floor(flat.length / 2);
  for (let i = 0; i < n; i++) {
    const x0 = flat[2 * i], z0 = flat[2 * i + 1];
    out.push([x0, z0]);
    if (i === n - 1) break;
    const x1 = flat[2 * i + 2], z1 = flat[2 * i + 3];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.floor(len / stepM);
    for (let k = 1; k < steps; k++) out.push([x0 + ((x1 - x0) * k) / steps, z0 + ((z1 - z0) * k) / steps]);
  }
  return out;
}

// One flat ribbon per contour line, draped on heightAt(xM, zM) (the drawn ground) and lifted by liftM.
function pushRibbon(out, pts, halfW, liftM, heightAt) {
  const n = pts.length;
  if (n < 2) return;
  const closed = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6;
  const base = out.positions.length / 3;
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? pts[i - 1] : (closed ? pts[n - 2] : pts[i]);
    const next = i < n - 1 ? pts[i + 1] : (closed ? pts[1] : pts[i]);
    let tx = next[0] - prev[0], tz = next[1] - prev[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    const nx = -tz, nz = tx; // horizontal perpendicular in world (x, zM)
    for (const s of [-1, 1]) {
      const x = pts[i][0] + s * nx * halfW, z = pts[i][1] + s * nz * halfW;
      out.positions.push(x, heightAt(x, z) + liftM, -z);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const a = base + 2 * i, b = a + 1, c = a + 2, d = a + 3;
    out.index.push(a, c, b, b, c, d);
  }
}

function ribbonMesh(out, style, name) {
  if (out.index.length === 0) return null;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(out.positions, 3));
  geo.setIndex(new BufferAttribute(out.positions.length / 3 > 65535 ? new Uint32Array(out.index) : new Uint16Array(out.index), 1));
  geo.computeBoundingSphere();
  const mat = new MeshBasicMaterial({
    color: style.colorHex, transparent: true, opacity: style.opacity, depthTest: true, depthWrite: false, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  mat.name = name;
  const mesh = new Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = TERRAIN_CONTOUR_STYLE.renderOrder;
  mesh.frustumCulled = false;
  mesh.raycast = () => {}; // display only: never a pick target
  mesh.userData = { role: 'terrain-contours', displayOnly: true };
  return mesh;
}

// A crisp label sprite ("+5 m"): light text with a dark ink outline, drawn at twice the screen size it is shown at.
function labelSprite(text, createCanvas) {
  const canvas = createCanvas ? createCanvas() : (typeof document !== 'undefined' ? document.createElement('canvas') : null);
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const px = 44;
  const font = `600 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  let ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + px * 0.8);
  const hgt = Math.ceil(px * 1.5);
  canvas.width = w;
  canvas.height = hgt;
  ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = px * 0.2;
  ctx.strokeStyle = 'rgba(24, 30, 32, 0.85)';
  ctx.strokeText(text, w / 2, hgt / 2);
  ctx.fillStyle = '#f4ecdc';
  ctx.fillText(text, w / 2, hgt / 2);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
  mat.name = 'terrain-contour-label';
  const sprite = new Sprite(mat);
  sprite.scale.set(w / hgt, 1, 1); // resized to TERRAIN_CONTOUR_STYLE.labelScreenPx by setLabelPxPerM
  sprite.center.set(0.5, 0); // stands on its point, so the ground in front never cuts its lower half
  sprite.renderOrder = TERRAIN_CONTOUR_STYLE.labelRenderOrder;
  sprite.raycast = () => {};
  sprite.userData = { role: 'terrain-contour-label', displayOnly: true, text, screenRect: null };
  return { sprite, texture: tex, material: mat, aspect: w / hgt };
}

// The contour layer for one build: minor and major ribbons plus the engine's labels, draped on heightAt (the drawn ground).
// Returns { group, dispose, diagnostics }. The caller decides visibility (the Contours toggle) through group.visible.
export function buildTerrainContourLayer(terrain, heightAt, options) {
  const opts = options || {};
  const keepAt = typeof opts.keepAt === 'function' ? opts.keepAt : () => true;
  const group = new Group();
  group.name = 'terrain-contours';
  group.userData = { role: 'terrain-contours', displayOnly: true };
  const owned = { geometries: [], materials: [], textures: [] };
  const style = TERRAIN_CONTOUR_STYLE;
  const minorOut = { positions: [], index: [] };
  const majorOut = { positions: [], index: [] };
  let samples = 0, minorLines = 0, majorLines = 0;
  for (const line of (terrain.contours || [])) {
    if (!line || !Array.isArray(line.points) || line.points.length < 4) continue;
    const pts = densify(line.points, style.sampleStepM);
    const s = line.isMajor ? style.major : style.minor;
    // Only over the racks this view shows (the engine already clipped the lines to the whole woodland).
    const runs = [];
    let run = [];
    for (const p of pts) {
      if (keepAt(p[0], p[1])) run.push(p);
      else { if (run.length >= 2) runs.push(run); run = []; }
    }
    if (run.length >= 2) runs.push(run);
    if (runs.length === 0) continue;
    for (const r of runs) {
      samples += r.length;
      pushRibbon(line.isMajor ? majorOut : minorOut, r, s.widthM / 2, s.liftM, heightAt);
    }
    if (line.isMajor) majorLines += 1; else minorLines += 1;
  }
  for (const [out, s, name] of [[minorOut, style.minor, 'terrain-contours-minor'], [majorOut, style.major, 'terrain-contours-major']]) {
    const mesh = ribbonMesh(out, s, name);
    if (!mesh) continue;
    owned.geometries.push(mesh.geometry);
    owned.materials.push(mesh.material);
    group.add(mesh);
  }
  const labels = [];
  const sprites = [];
  for (const l of (terrain.labels || [])) {
    // The engine's label position ({ xm, zm } in the view payload, like tree positions).
    const lx = l ? l.xm : NaN, lz = l ? l.zm : NaN;
    if (!Number.isFinite(lx) || !Number.isFinite(lz) || typeof l.text !== 'string') continue;
    if (!keepAt(lx, lz)) continue;
    const made = labelSprite(l.text, opts.createCanvas);
    if (!made) continue;
    const groundY = heightAt(lx, lz);
    const y = groundY + style.labelLiftM;
    made.sprite.position.set(lx, y, -lz);
    owned.textures.push(made.texture);
    owned.materials.push(made.material);
    group.add(made.sprite);
    sprites.push({ ...made, xM: lx, zM: lz, groundY });
    labels.push({ text: l.text, xM: lx, zM: lz, elevationM: l.elevationM, groundY: Number(groundY.toFixed(3)) });
  }
  const diagnostics = Object.freeze({
    preset: terrain.preset || null,
    reliefM: terrain.reliefM,
    contourIntervalM: terrain.contourIntervalM,
    majorIntervalM: terrain.majorIntervalM,
    minorLines,
    majorLines,
    samples,
    labels: Object.freeze(labels),
    minorStyle: style.minor,
    majorStyle: style.major,
    renderOrder: style.renderOrder,
  });
  // Keeps every label TERRAIN_CONTOUR_STYLE.labelScreenPx tall on screen at the current zoom (pxPerM: screen pixels per metre).
  let labelHeightM = null;
  function setLabelPxPerM(pxPerM) {
    if (!(pxPerM > 0)) return;
    const h = style.labelScreenPx / pxPerM;
    if (labelHeightM !== null && Math.abs(h - labelHeightM) < 1e-9) return;
    labelHeightM = h;
    for (const sp of sprites) {
      sp.sprite.scale.set(h * sp.aspect, h, 1);
      // Seen from above the label lies flat over the slope: it is lifted clear of the highest drawn ground under the circle
      // it can cover (any camera heading), so the hillside never cuts it. Crowns above still hide it.
      const r = Math.hypot((h * sp.aspect) / 2, h);
      let top = sp.groundY;
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        for (const f of [0.5, 1]) top = Math.max(top, heightAt(sp.xM + Math.cos(a) * r * f, sp.zM + Math.sin(a) * r * f));
      }
      sp.sprite.position.y = top + style.labelLiftM;
    }
  }
  // Screen-space decluttering, run after the rack badges are placed on every camera change (display only). view: the
  // overlay pass's { viewProjection, viewportWidthPx, viewportHeightPx }; blockers: the CSS-pixel rectangles
  // { l, t, r, b } of the badges shown this frame, which always win. A label is shown only when its whole rectangle is
  // inside the view and clear of every badge and every label already placed; labels that were shown last time are placed
  // first and need only the normal gap, while a hidden label needs labelReturnPx more room before it returns. Each sprite's
  // userData.screenRect records where it is drawn ([l, t, r, b]), or null while it is hidden. The group's own visibility
  // (the Contours toggle) still decides whether anything is drawn at all.
  let lastPlacement = null;
  function placeLabels(view, blockers) {
    if (!view || !view.viewProjection || sprites.length === 0) return lastPlacement;
    const W = Math.max(1, view.viewportWidthPx), H = Math.max(1, view.viewportHeightPx);
    const e = view.viewProjection.elements;
    const gap = style.labelGapPx, back = style.labelReturnPx, edge = style.labelEdgePx;
    const hPx = style.labelScreenPx;
    const items = sprites.map((sp, i) => {
      const p = sp.sprite.position;
      const w = e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15];
      const nx = (e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) / w;
      const ny = (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) / w;
      const nz = (e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]) / w;
      const sx = (nx + 1) * 0.5 * W, sy = (1 - ny) * 0.5 * H;
      const half = (hPx * sp.aspect) / 2;
      // The sprite stands on its point (center 0.5, 0): it rises hPx above the projected anchor.
      return { i, sp, rect: { l: sx - half, r: sx + half, t: sy - hPx, b: sy }, inDepth: Math.abs(nz) <= 1, was: sp.sprite.userData.screenRect !== null && sp.sprite.userData.screenRect !== undefined };
    });
    items.sort((a, b) => (Number(b.was) - Number(a.was)) || (a.i - b.i));
    const placed = (blockers || []).filter((r) => r && Number.isFinite(r.l)).map((r) => ({ ...r }));
    const clash = (a, b, m) => a.l < b.r + m && a.r > b.l - m && a.t < b.b + m && a.b > b.t - m;
    const summary = { total: sprites.length, shown: 0, overlap: 0, offscreen: 0, blockers: placed.length };
    for (const it of items) {
      const rc = it.rect;
      const margin = it.was ? gap : gap + back;
      let show = it.inDepth && rc.l >= edge && rc.t >= edge && rc.r <= W - edge && rc.b <= H - edge;
      if (!show) summary.offscreen += 1;
      else if (placed.some((p) => clash(rc, p, margin))) { show = false; summary.overlap += 1; }
      it.sp.sprite.visible = show;
      it.sp.sprite.userData.screenRect = show ? [rc.l, rc.t, rc.r, rc.b].map((v) => Number(v.toFixed(1))) : null;
      if (show) { placed.push(rc); summary.shown += 1; }
    }
    lastPlacement = Object.freeze(summary);
    return lastPlacement;
  }
  function dispose() {
    for (const g of owned.geometries) g.dispose();
    for (const m of owned.materials) m.dispose();
    for (const t of owned.textures) t.dispose();
    group.clear();
  }
  return { group, dispose, diagnostics, setLabelPxPerM, placeLabels, labelPlacement: () => lastPlacement, labelHeightM: () => labelHeightM };
}
