// Walking path, gravel forest road and gravel patches for the Angled 2.5D Stand View (task multi-2d-view25d-paths-road-v1).
//
// Presentation only (D-020). This module draws a ground / corridor layer from the approved owner workshop pack
// "Walking Path & Gravel Forest Road" (Paths-And-Road-20261204), converted OFFLINE by view25d/assets/pack-paths.py into the
// generated block at the end of this file and the pathroad pack.
//
// Where the corridors go is a PRESENTATION DERIVATION from authoritative frame geometry, the same way geometry.js
// rackCorridorOf derives the extraction-rack strip from Rack 1 / Rack 2: the road is centred on the longest boundary edge two
// displayed areas share, the walking path lies inside the longest outer edge of the first of those areas, and a 4 m module is
// drawn only where no standing trunk touches its footprint. It is NOT a route plan, pathfinder, fetch-cost, access or
// load-bearing calculation; the engine has none of that in the frame and nothing here is read by Core, picked or written back.
// Every input is a MapFrame value (area order, polygon vertices, stem positions / DBH / status, ground elevations via the
// caller's height function). No Math.random, no Date, no DOM measurement: the same frame always gives the same vertices.
//
import { cachedImage, loadPack, meshViews, packFailure, textureUri, uriLength } from './packs.js';
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, Vector2 } from './vendor/three.module.min.js';

// Pack facts (asserted against the decoded payload by tests/view25d-slice/test-paths-road-assets.mjs).
export const PATHS_ROAD_DIMENSIONS = Object.freeze({
  road: Object.freeze({ widthM: 5.6, moduleLengthM: 4, model: 'forest_road_straight_4m', bend: 'forest_road_bend_30deg' }),
  path: Object.freeze({ widthM: 3.6, moduleLengthM: 4, model: 'walking_path_straight_4m', bend: 'walking_path_bend_30deg' }),
  patch: Object.freeze({ lengthM: 1.638, widthM: 1.039, model: 'road_gravel_patch_01' }),
});
// Two edges / points closer than this (metres) are the same boundary.
export const PATHS_ROAD_EDGE_TOLERANCE_M = 0.01;
// A gravel patch sits this far (centre, along the corridor) inside each end of a drawn run, so its 1.64 m length stays inside
// the end module; it is centred across the corridor (zero lateral offset).
export const PATHS_ROAD_PATCH_END_INSET_M = 1.0;
// The relief skin is omitted under each drawn run's footprint inset by this much on every side. The outer 0.18 m of every
// piece is its skirt (sloping to -25 mm below the floor at the corridor edge): the skin is kept over that band so the buried
// skirt edge and the open module ends stay covered by floor instead of opening a slot onto the hidden pick ground.
export const PATHS_ROAD_SKIN_INSET_M = 0.2;
// Stand-in trunk radius when a stem records no DBH (same 0.15 m as geometry.js stemOf).
const DEFAULT_STEM_RADIUS_M = 0.15;
// Terrain gradient for normals: central difference over +/- 0.25 m (half a relief-skin cell) so the tilt stays smooth across the
// skin's 0.5 m triangles instead of showing their facets.
const GRADIENT_STEP_M = 0.25;

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : 0;
}

// ---------------------------------------------------------------------------------------------------------------
// Payload decode (pure, cached per page) and per-mount GPU resources.
// ---------------------------------------------------------------------------------------------------------------

let decodedPathsRoadPayload = null;

// Decodes the generated PATHS-ROAD block once per page: CPU typed arrays shared by every mount.
export function decodePathsRoadPayload() {
  if (decodedPathsRoadPayload) return decodedPathsRoadPayload;
  const t0 = nowMs();
  const meta = PATHROAD_PAYLOAD_META;
  const { views, binaryBytes } = meshViews(meta, PATHROAD_PAYLOAD_MESH);
  const dequantise = (viewIndex, lo, hi, comps) => {
    const q = views[viewIndex];
    const len = q.length;
    const out = new Float32Array(len);
    if (comps === 3) {
      const l0 = lo[0], l1 = lo[1], l2 = lo[2];
      const s0 = (hi[0] - l0) / 65535, s1 = (hi[1] - l1) / 65535, s2 = (hi[2] - l2) / 65535;
      for (let i = 0; i < len; i += 3) {
        out[i] = l0 + q[i] * s0;
        out[i + 1] = l1 + q[i + 1] * s1;
        out[i + 2] = l2 + q[i + 2] * s2;
      }
    } else if (comps === 2) {
      const l0 = lo[0], l1 = lo[1];
      const s0 = (hi[0] - l0) / 65535, s1 = (hi[1] - l1) / 65535;
      for (let i = 0; i < len; i += 2) {
        out[i] = l0 + q[i] * s0;
        out[i + 1] = l1 + q[i + 1] * s1;
      }
    } else {
      for (let i = 0; i < len; i++) {
        const c = i % comps;
        out[i] = lo[c] + (q[i] / 65535) * (hi[c] - lo[c]);
      }
    }
    return out;
  };
  const models = {};
  for (const [key, m] of Object.entries(meta.models)) {
    models[key] = Object.freeze({
      key,
      material: m.material,
      source: m.source,
      sourceSha256: m.sourceSha256,
      triangles: m.triangles,
      vertexCount: m.vertexCount,
      indexCount: m.indexCount,
      position: dequantise(m.position, m.positionMin, m.positionMax, 3),
      uv: dequantise(m.uv, m.uvMin, m.uvMax, 2),
      normal: views[m.normal],
      index: views[m.index],
      sizeM: Object.freeze(m.sizeM.slice()),
      bboxGltf: Object.freeze({ min: Object.freeze(m.bboxGltf.min.slice()), max: Object.freeze(m.bboxGltf.max.slice()) }),
      corridorWidthM: m.corridorWidthM === undefined ? null : m.corridorWidthM,
      lengthM: m.lengthM === undefined ? null : m.lengthM,
      bendDeg: m.bendDeg === undefined ? null : m.bendDeg,
      surfaceWidthM: m.surfaceWidthM ? Object.freeze({ ...m.surfaceWidthM }) : null,
      surfaceAboveFloorMinM: m.surfaceAboveFloorMinM === undefined ? null : m.surfaceAboveFloorMinM,
      skirtEdgeM: m.skirtEdgeM,
      snapPoints: m.snapPoints ? Object.freeze(m.snapPoints) : null,
      footprintM: m.footprintM ? Object.freeze(m.footprintM.slice()) : null,
      peakM: m.peakM === undefined ? null : m.peakM,
    });
  }
  decodedPathsRoadPayload = Object.freeze({
    format: meta.format,
    source: Object.freeze({ ...meta.source }),
    materials: Object.freeze(meta.materials),
    ormPacking: meta.ormPacking,
    models: Object.freeze(models),
    binaryBytes,
    textureKeys: Object.freeze(Object.keys(PATHROAD_PAYLOAD_TEXTURES).sort()),
    textureMeta: Object.freeze(Object.fromEntries(Object.entries(PATHROAD_PAYLOAD_TEXTURES).map(([k, t]) => [k, Object.freeze({ ...t.meta, uriBytes: uriLength(t.file) })]))),
    decodeMs: Number((nowMs() - t0).toFixed(3)),
  });
  return decodedPathsRoadPayload;
}

export function loadPathsRoadPack() {
  return loadPack('pathroad', PATHROAD_PAYLOAD_TEXTURES, decodePathsRoadPayload);
}

export function pathsRoadTextureUri(key) {
  const t = PATHROAD_PAYLOAD_TEXTURES[key];
  return t ? textureUri(t.file) : null;
}

const pathsRoadImageCache = new Map();

function loadPathsRoadImage(key) {
  return cachedImage(pathsRoadImageCache, key, PATHROAD_PAYLOAD_TEXTURES[key].file);
}

function unavailablePathsRoadAssets(message) {
  const { state, error } = packFailure('pathroad') || { state: 'unavailable', error: message };
  return Object.freeze({
    available: false,
    state,
    ready: false,
    error,
    textured: false,
    models: Object.freeze({}),
    materials: Object.freeze({}),
    whenReady: Promise.resolve(false),
    disposed: false,
    diagnostics() { return { available: false, state, error, displayOnly: true }; },
    dispose() {},
  });
}

// Per-mount GPU resources: one BufferGeometry per model, one path and one road material (MeshStandardMaterial, the pack ORM
// as roughness map, metalness 0, roughness 1) and six textures (flipY false, glTF UV convention). Without an Image decoder
// (Node tests) the materials stay untextured and the assets are ready at once, exactly like geometry.js createAssetPrimitives.
// dispose() is idempotent and releases geometry, materials and textures exactly once. A decode failure returns an
// 'unavailable' stub: the layer is then simply absent and nothing else in the view is affected.
export function createPathsRoadAssets() {
  let data;
  try {
    data = decodePathsRoadPayload();
  } catch (err) {
    return unavailablePathsRoadAssets('paths-road payload decode failed: ' + String(err && err.message ? err.message : err));
  }
  const canDecodeImages = typeof Image === 'function' && typeof document !== 'undefined';
  const textures = {};
  if (canDecodeImages) {
    for (const key of data.textureKeys) {
      const meta = data.textureMeta[key];
      const tex = new Texture();
      tex.name = 'paths-road:' + key;
      tex.flipY = false;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.anisotropy = 4;
      tex.colorSpace = meta.colorSpace === 'srgb' ? SRGBColorSpace : NoColorSpace;
      textures[key] = tex;
    }
  }
  const materials = {};
  for (const [key, m] of Object.entries(data.materials)) {
    const mat = new MeshStandardMaterial({
      color: 0xffffff,
      map: textures[m.albedo] || null,
      normalMap: textures[m.normal] || null,
      roughnessMap: textures[m.orm] || null, // ORM: G = roughness (R / B ignored), metallicFactor 0, roughnessFactor 1
      roughness: 1,
      metalness: 0,
    });
    // Green sign: the pack's normal maps are glTF / OpenGL (+Y = image up). The payload drops TANGENT, so the vendored three
    // r180 shader builds the tangent frame with getTangentFrame(), whose B column follows +dP/dv in the sampled UVs (glTF UVs,
    // V down, because flipY is false); then mapN.xy *= normalScale. In every GLB the authored glTF bitangent (the map's +Y)
    // points along -dP/dv instead (all 8,220 triangle corners; test-paths-road-assets.mjs section 3b), so green is negated
    // here. This is not a DirectX conversion. If tangents are ever added to these geometries, this must go back to (1, 1).
    mat.normalScale = new Vector2(1, -1);
    mat.name = 'paths-road-' + key;
    materials[key] = mat;
  }
  const models = {};
  for (const [key, m] of Object.entries(data.models)) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(m.position, 3));
    geo.setAttribute('normal', new BufferAttribute(m.normal, 3, true));
    geo.setAttribute('uv', new BufferAttribute(m.uv, 2));
    geo.setIndex(new BufferAttribute(m.index, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    geo.name = 'paths-road-model-' + key;
    models[key] = Object.freeze({ key, data: m, geometry: geo, material: materials[m.material] });
  }

  let disposed = false;
  let state = canDecodeImages ? 'pending' : 'ready';
  let error = null;
  let whenReady = Promise.resolve(true);
  if (canDecodeImages) {
    const entries = data.textureKeys.map((key) => loadPathsRoadImage(key));
    const attach = () => {
      for (const key of data.textureKeys) {
        textures[key].image = pathsRoadImageCache.get(key).image;
        textures[key].needsUpdate = true;
      }
      state = 'ready';
    };
    if (entries.every((e) => e.image)) {
      attach();
    } else {
      whenReady = Promise.all(entries.map((e) => e.promise)).then(() => {
        if (disposed) return false;
        attach();
        return true;
      }, (err) => {
        if (disposed) return false;
        state = 'failed';
        error = String(err && err.message ? err.message : err);
        return false;
      });
    }
  }

  const api = {
    available: true,
    get state() { return disposed ? 'disposed' : state; },
    // Drawn only once its textures are attached (or at once without an image decoder).
    get ready() { return !disposed && state === 'ready'; },
    get error() { return error; },
    get disposed() { return disposed; },
    textured: canDecodeImages,
    models: Object.freeze(models),
    materials: Object.freeze(materials),
    textures: Object.freeze(textures),
    whenReady,
    diagnostics() {
      return {
        available: true,
        state: api.state,
        error,
        textured: canDecodeImages,
        displayOnly: true,
        format: data.format,
        source: data.source,
        binaryBytes: data.binaryBytes,
        decodeMs: data.decodeMs,
        models: Object.values(data.models).map((m) => ({ key: m.key, triangles: m.triangles, material: m.material, sizeM: m.sizeM })),
        textures: data.textureKeys.map((k) => ({ key: k, ...data.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
        materials: Object.values(materials).map((m) => m.name),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const m of Object.values(models)) m.geometry.dispose();
      for (const m of Object.values(materials)) m.dispose();
      for (const t of Object.values(textures)) t.dispose();
    },
  };
  return api;
}

// ---------------------------------------------------------------------------------------------------------------
// Pure layout derivation (no Three.js objects; unit-testable without WebGL).
// ---------------------------------------------------------------------------------------------------------------

// Inclusive trunk-vs-rectangle rule, identical to geometry.js circleTouchesRectXZ (touching counts as blocking). Duplicated
// only because this module may not import geometry.js; the layout test proves both agree.
export function trunkTouchesRect(x, z, r, minX, maxX, minZ, maxZ) {
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return dx * dx + dz * dz <= r * r;
}

function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.zm > z) !== (b.zm > z) && x < ((b.xm - a.xm) * (z - a.zm)) / (b.zm - a.zm) + a.xm) inside = !inside;
  }
  return inside;
}

function polygonOf(area) {
  const p = area && Array.isArray(area.polygon) ? area.polygon.filter((v) => v && Number.isFinite(v.xm) && Number.isFinite(v.zm)) : [];
  if (p.length > 3 && Math.hypot(p[0].xm - p[p.length - 1].xm, p[0].zm - p[p.length - 1].zm) < 1e-9) p.pop();
  return p.length >= 3 ? p : null;
}

function signedArea(polygon) {
  let twice = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) twice += (polygon[j].xm * polygon[i].zm) - (polygon[i].xm * polygon[j].zm);
  return twice / 2;
}

const near = (a, b) => Math.hypot(a.xm - b.xm, a.zm - b.zm) <= PATHS_ROAD_EDGE_TOLERANCE_M;

function edgesOf(polygon) {
  return polygon.map((a, i) => ({ index: i, a, b: polygon[(i + 1) % polygon.length], lengthM: Math.hypot(polygon[(i + 1) % polygon.length].xm - a.xm, polygon[(i + 1) % polygon.length].zm - a.zm) }));
}

// Logical boundary segments of a polygon for CHOOSING the road pair and the path edge (repair 5): contiguous edges that run on
// one straight line (every intermediate vertex within PATHS_ROAD_EDGE_TOLERANCE_M of the line through the run's two ends, and
// no reversal) are one segment, so a seam split by extra vertices on one side still matches the unsplit neighbour edge. Each
// segment keeps the index of its first polygon edge (segments are listed in that order) and its raw edge indices. Footprint
// containment (regionOfPolygons) still uses the raw edges.
export function coalescedEdgesOf(polygon) {
  const raw = edgesOf(polygon);
  const n = raw.length;
  const tol = PATHS_ROAD_EDGE_TOLERANCE_M;
  // Do edges from..to (inclusive, cyclic, to - from < n) form one straight run?
  const straight = (from, count) => {
    const a = raw[from % n].a, b = raw[(from + count - 1) % n].b;
    const len = Math.hypot(b.xm - a.xm, b.zm - a.zm);
    if (len <= tol) return false;
    const tx = (b.xm - a.xm) / len, tz = (b.zm - a.zm) / len;
    let prev = 0;
    for (let k = 1; k < count; k++) {
      const v = raw[(from + k) % n].a;
      const along = (v.xm - a.xm) * tx + (v.zm - a.zm) * tz;
      const off = Math.abs((v.xm - a.xm) * tz - (v.zm - a.zm) * tx);
      if (off > tol || along <= prev + 1e-9 || along >= len - 1e-9) return false;
      prev = along;
    }
    return true;
  };
  // Start at a corner: a vertex where the incoming and outgoing edges are not one straight run.
  let start = -1;
  for (let i = 0; i < n && start < 0; i++) if (!straight((i - 1 + n) % n, 2)) start = i;
  if (start < 0) return raw.map((e) => ({ ...e, edges: [e.index] }));
  const out = [];
  let i = 0;
  while (i < n) {
    let count = 1;
    while (i + count < n && straight(start + i, count + 1)) count += 1;
    const first = raw[(start + i) % n], last = raw[(start + i + count - 1) % n];
    out.push({ index: first.index, a: first.a, b: last.b, lengthM: Math.hypot(last.b.xm - first.a.xm, last.b.zm - first.a.zm),
      edges: Array.from({ length: count }, (_, k) => (start + i + k) % n) });
    i += count;
  }
  return out.sort((p, q) => p.index - q.index);
}

function sameEdge(e, f) {
  return (near(e.a, f.a) && near(e.b, f.b)) || (near(e.a, f.b) && near(e.b, f.a));
}

// Canonical direction of an edge so the layout never depends on winding: from the southern end (smaller zM) to the northern;
// an east-west edge runs west to east. Returns start point, unit tangent t and the across direction n = (t.z, -t.x), which is
// where a piece's local +X goes (local -Z goes along t: A-entry upstream, B-exit downstream).
function edgeFrame(edge) {
  const swap = edge.b.zm < edge.a.zm - 1e-9 || (Math.abs(edge.b.zm - edge.a.zm) <= 1e-9 && edge.b.xm < edge.a.xm);
  const a = swap ? edge.b : edge.a;
  const b = swap ? edge.a : edge.b;
  const len = Math.hypot(b.xm - a.xm, b.zm - a.zm);
  const t = { x: (b.xm - a.xm) / len, z: (b.zm - a.zm) / len };
  return { start: { xM: a.xm, zM: a.zm }, end: { xM: b.xm, zM: b.zm }, lengthM: len, t, n: { x: t.z, z: -t.x } };
}

// Every standing stem the frame exposes in the given areas (the road passes its pair, the path its own area): living /
// planned items, standing snags, planted saplings and natural recruits. Felled stumps are driven over and never block; naturally dead trees lying down do not stand. Radius from
// recorded DBH (dbhCm / 200), otherwise the 0.15 m stand-in.
export function standingStemsOf(areas) {
  const out = [];
  const uvWorld = (area, u, v) => ({ xM: area.extent.minXM + u, zM: area.extent.minZM + area.extent.sideM - v });
  for (const area of areas || []) {
    for (const item of (Array.isArray(area.items) ? area.items : [])) {
      if (!item || item.status === 'Felled' || (item.status === 'NaturalDead' && item.standsAsSnag === false)) continue;
      const w = Number.isFinite(item.xM) && Number.isFinite(item.zM) ? { xM: item.xM, zM: item.zM } : (area.extent ? uvWorld(area, item.u, item.v) : null);
      if (!w || !Number.isFinite(w.xM) || !Number.isFinite(w.zM)) continue;
      out.push({ id: item.treeId, kind: 'tree', areaId: area.areaId, xM: w.xM, zM: w.zM, r: Number.isFinite(item.dbhCm) && item.dbhCm > 0 ? item.dbhCm / 200 : DEFAULT_STEM_RADIUS_M });
    }
    const smalls = [
      ...(Array.isArray(area.planted) ? area.planted : []).map((p) => ({ id: p.juvenileId, kind: 'planted', p })),
      ...(Array.isArray(area.pineRecruits) ? area.pineRecruits : []).map((p) => ({ id: p.recruitId, kind: 'recruit', p })),
      ...(Array.isArray(area.nativeRecruits) ? area.nativeRecruits : []).map((p) => ({ id: p.recruitId, kind: 'recruit', p })),
    ];
    for (const s of smalls) {
      if (!area.extent || !Number.isFinite(s.p.u) || !Number.isFinite(s.p.v)) continue;
      const w = uvWorld(area, s.p.u, s.p.v);
      out.push({ id: s.id, kind: s.kind, areaId: area.areaId, xM: w.xM, zM: w.zM, r: DEFAULT_STEM_RADIUS_M });
    }
  }
  return out;
}

// Oriented rectangle helpers. A rect is { cx, cz, t, n, halfAlong, halfAcross } in world metres.
export function rectCorners(rect) {
  const out = [];
  for (const [sa, sx] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
    out.push({ xM: rect.cx + sa * rect.halfAlong * rect.t.x + sx * rect.halfAcross * rect.n.x, zM: rect.cz + sa * rect.halfAlong * rect.t.z + sx * rect.halfAcross * rect.n.z });
  }
  return out;
}

export function pointInRect(rect, x, zM) {
  const dx = x - rect.cx, dz = zM - rect.cz;
  return Math.abs(dx * rect.t.x + dz * rect.t.z) <= rect.halfAlong + 1e-9 && Math.abs(dx * rect.n.x + dz * rect.n.z) <= rect.halfAcross + 1e-9;
}

// True when two oriented rectangles overlap with positive area (separating-axis test; sharing only an edge does not count).
export function rectsOverlap(a, b) {
  const ca = rectCorners(a), cb = rectCorners(b);
  for (const axis of [a.t, a.n, b.t, b.n]) {
    const proj = (cs) => cs.map((c) => c.xM * axis.x + c.zM * axis.z);
    const pa = proj(ca), pb = proj(cb);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}

// ---- Footprint containment: is a whole module rectangle inside the allowed region? -----------------------------------
// The region is one area polygon (walking path) or the union of the road's pair of areas. A rectangle is inside when
//   (1) its four corners, four edge mid-points and centre are inside or on the region, and
//   (2) no boundary edge of any polygon passes through the rectangle's OPEN interior, except where that part of the edge is
//       an exact internal seam of the union: covered by collinear edges of ANOTHER polygon of the set whose interior lies on
//       the opposite side, within SEAM_EPS_M (1e-6 m). Two faces of a gap, however narrow, are never a seam.
// (2) keeps the interior on one side of every real boundary and (1) says which side, so this proves full containment,
// including at concave notches and across near-but-separate neighbours. A boundary edge that only touches the rectangle (runs
// along a side or meets a corner) is allowed, so a corridor laid against an area edge still passes. Distances below
// CONTAIN_EPS_M count as touching. PATHS_ROAD_EDGE_TOLERANCE_M (1 cm) is used only to CHOOSE the road pair and its edge.
const CONTAIN_EPS_M = 1e-6;
const SEAM_EPS_M = 1e-6;

function pointOnSegment(x, z, a, b) {
  const dx = b.xm - a.xm, dz = b.zm - a.zm;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.xm) * dx + (z - a.zm) * dz) / len2)) : 0;
  return Math.hypot(a.xm + t * dx - x, a.zm + t * dz - z) <= CONTAIN_EPS_M;
}

function pointInOrOnPolygon(x, z, polygon) {
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) if (pointOnSegment(x, z, polygon[j], polygon[i])) return true;
  return pointInPolygon(x, z, polygon);
}

// Parameter interval [t0, t1] (0..1 along a -> b) of segment a-b ({xm, zm} points) inside the OPEN interior of rect, or null.
// Liang-Barsky clipping in the rect's own (along, across) frame against the rect shrunk by CONTAIN_EPS_M, so running along a
// side or touching a corner is not entry.
export function segmentInteriorInterval(a, b, rect) {
  const local = (p) => {
    const dx = p.xm - rect.cx, dz = p.zm - rect.cz;
    return [dx * rect.t.x + dz * rect.t.z, dx * rect.n.x + dz * rect.n.z];
  };
  const p = local(a), q = local(b);
  const limits = [rect.halfAlong - CONTAIN_EPS_M, rect.halfAcross - CONTAIN_EPS_M];
  let t0 = 0, t1 = 1;
  for (let axis = 0; axis < 2; axis++) {
    const start = p[axis], d = q[axis] - p[axis], lim = limits[axis];
    if (Math.abs(d) < 1e-15) {
      if (start < -lim || start > lim) return null;
      continue;
    }
    const ta = (-lim - start) / d, tb = (lim - start) / d;
    t0 = Math.max(t0, Math.min(ta, tb));
    t1 = Math.min(t1, Math.max(ta, tb));
    if (t0 >= t1) return null;
  }
  return t1 - t0 > 1e-12 ? [t0, t1] : null;
}

// True when segment a-b passes through the open interior of rect.
export function segmentEntersRectInterior(a, b, rect) {
  return segmentInteriorInterval(a, b, rect) !== null;
}

// The allowed region of one or more polygons. Every polygon edge is a potential blocker. For each edge, seamCover lists the
// parameter intervals (0..1 along the edge) covered by a collinear edge of ANOTHER polygon of the set (both of its endpoints
// within SEAM_EPS_M of this edge's line) whose interior lies on the opposite side: those parts are internal to the union.
export function regionOfPolygons(polygons) {
  const sides = polygons.map((poly) => (signedArea(poly) > 0 ? 1 : -1));
  const edgeLists = polygons.map(edgesOf);
  const boundary = [];
  edgeLists.forEach((edges, k) => {
    for (const e of edges) {
      const ux = (e.b.xm - e.a.xm) / e.lengthM, uz = (e.b.zm - e.a.zm) / e.lengthM;
      // Interior normal: left of a -> b on a counter-clockwise (xm, zm) loop.
      const inK = { x: -uz * sides[k], z: ux * sides[k] };
      const cover = [];
      edgeLists.forEach((others, j) => {
        if (j === k || e.lengthM <= 0) return;
        for (const f of others) {
          const off = (p) => Math.abs((p.xm - e.a.xm) * uz - (p.zm - e.a.zm) * ux); // distance from e's line
          if (off(f.a) > SEAM_EPS_M || off(f.b) > SEAM_EPS_M || f.lengthM <= 0) continue;
          const fx = (f.b.xm - f.a.xm) / f.lengthM, fz = (f.b.zm - f.a.zm) / f.lengthM;
          const inJ = { x: -fz * sides[j], z: fx * sides[j] };
          if (inK.x * inJ.x + inK.z * inJ.z >= 0) continue; // same side: an overlap, not a seam
          const s = (p) => ((p.xm - e.a.xm) * ux + (p.zm - e.a.zm) * uz) / e.lengthM;
          const lo = Math.max(0, Math.min(s(f.a), s(f.b))), hi = Math.min(1, Math.max(s(f.a), s(f.b)));
          if (hi > lo) cover.push([lo, hi]);
        }
      });
      cover.sort((p, q) => p[0] - q[0]);
      const merged = [];
      for (const c of cover) {
        const last = merged[merged.length - 1];
        if (last && c[0] <= last[1] + SEAM_EPS_M / e.lengthM) last[1] = Math.max(last[1], c[1]);
        else merged.push(c.slice());
      }
      boundary.push({ a: e.a, b: e.b, polygon: k, edgeIndex: e.index, lengthM: e.lengthM, seamCover: merged });
    }
  });
  return { polygons, boundary };
}

// True when the parameter interval [t0, t1] of a boundary edge lies within its exact-seam cover.
function intervalIsSeam(edge, t0, t1) {
  const tol = SEAM_EPS_M / edge.lengthM;
  return edge.seamCover.some(([lo, hi]) => lo <= t0 + tol && hi >= t1 - tol);
}

export function rectInsideRegion(rect, region) {
  const c = rectCorners(rect);
  const probes = [...c, ...c.map((p, i) => ({ xM: (p.xM + c[(i + 1) % 4].xM) / 2, zM: (p.zM + c[(i + 1) % 4].zM) / 2 })), { xM: rect.cx, zM: rect.cz }];
  if (!probes.every((p) => region.polygons.some((poly) => pointInOrOnPolygon(p.xM, p.zM, poly)))) return false;
  for (const edge of region.boundary) {
    const span = segmentInteriorInterval(edge.a, edge.b, rect);
    if (span && !intervalIsSeam(edge, span[0], span[1])) return false;
  }
  return true;
}

// 4 m straight modules along one edge frame, centred on the edge (slack split evenly at both ends), offset across by acrossM.
function corridorModules(kind, frame, widthM, moduleM, acrossM) {
  const count = Math.floor(frame.lengthM / moduleM + 1e-6);
  const s0 = (frame.lengthM - count * moduleM) / 2;
  const modules = [];
  for (let k = 0; k < count; k++) {
    const sMid = s0 + k * moduleM + moduleM / 2;
    const cx = frame.start.xM + frame.t.x * sMid + frame.n.x * acrossM;
    const cz = frame.start.zM + frame.t.z * sMid + frame.n.z * acrossM;
    modules.push({ kind, index: k, s0M: sMid - moduleM / 2, s1M: sMid + moduleM / 2,
      rect: { cx, cz, t: frame.t, n: frame.n, halfAlong: moduleM / 2, halfAcross: widthM / 2 },
      clear: false, skip: null, blockingIds: [], blockingCount: 0 });
  }
  return modules;
}

// Gates each module, first reason wins: 'trunk' (a standing stem of the given scope touches the footprint), 'outside-area'
// (the footprint is not wholly inside the region), then each avoid entry in order ({ rects, reason }: 'road-overlap',
// 'strip-overlap'), positive-area overlap only.
function gateModules(modules, stems, region, avoid) {
  for (const m of modules) {
    const r = m.rect;
    const blocking = stems.filter((s) => {
      const dx = s.xM - r.cx, dz = s.zM - r.cz;
      const along = dx * r.t.x + dz * r.t.z, across = dx * r.n.x + dz * r.n.z;
      return trunkTouchesRect(across, along, s.r, -r.halfAcross, r.halfAcross, -r.halfAlong, r.halfAlong);
    });
    m.blockingCount = blocking.length;
    m.blockingIds = blocking.slice(0, 6).map((s) => s.id);
    m.skip = null;
    if (blocking.length > 0) m.skip = 'trunk';
    else if (!rectInsideRegion(r, region)) m.skip = 'outside-area';
    else {
      const hit = avoid.find((a) => a.rects.some((o) => rectsOverlap(o, r)));
      if (hit) m.skip = hit.reason;
    }
    m.clear = m.skip === null;
  }
}

function skipCounts(modules) {
  const out = {};
  for (const m of modules) if (m.skip) out[m.kind + ':' + m.skip] = (out[m.kind + ':' + m.skip] || 0) + 1;
  return out;
}

function runsOf(modules) {
  const runs = [];
  let cur = null;
  for (const m of modules) {
    if (m.clear && cur && m.index === cur.last + 1) { cur.last = m.index; cur.count += 1; continue; }
    if (m.clear) { cur = { first: m.index, last: m.index, count: 1 }; runs.push(cur); } else cur = null;
  }
  return runs;
}

function runRect(corridor, run) {
  const a = corridor.modules[run.first].rect, b = corridor.modules[run.last].rect;
  return { cx: (a.cx + b.cx) / 2, cz: (a.cz + b.cz) / 2, t: a.t, n: a.n, halfAlong: (run.count * corridor.moduleLengthM) / 2, halfAcross: a.halfAcross };
}

const round3 = (v) => Number(v.toFixed(3));
const ptOut = (p) => ({ xM: round3(p.xM), zM: round3(p.zM) });

// Pure layout of the road, the walking path and the gravel patches for the displayed areas (frame.visibleAreas order).
// dims defaults to the pack dimensions. options.stripRectsFor(roadRects), when given, returns the rack-strip footprints that
// stay drawn once the road's clear modules replace the strip under them; walking-path modules overlapping those are skipped
// ('strip-overlap': the road keeps priority on its corridor, the path yields to the strip). Returns plain data; geometry is
// built by buildPathsRoadLayer. A module is 'eligible' here (clear of every gate); whether it is DRAWN depends on the
// assets (see buildStandScene's pathsRoad.drawnOutput).
export function derivePathsRoadLayout(areas, dims = PATHS_ROAD_DIMENSIONS, options = {}) {
  const shown = (areas || []).map((area) => ({ area, polygon: polygonOf(area) })).filter((a) => a.polygon);
  const out = {
    derivation: 'presentation only: corridors derived from displayed area polygons and standing stems (geometry.js rackCorridorOf '
      + 'pattern); not a route plan, pathfinder, fetch-cost or load-bearing calculation',
    displayOnly: true,
    stemsConsidered: { road: 0, path: 0, scope: 'road: standing stems of its pair of areas; path: standing stems of its own area' },
    road: { available: false, reason: null, areaIds: null, edge: null, widthM: dims.road.widthM, moduleLengthM: dims.road.moduleLengthM,
      modules: [], eligibleModules: 0, runs: [] },
    path: { available: false, reason: null, areaId: null, edge: null, inward: null, widthM: dims.path.widthM, moduleLengthM: dims.path.moduleLengthM,
      candidates: [], modules: [], eligibleModules: 0, runs: [], stripRectsAvoided: 0 },
    patches: [],
    bendsPlaced: 0,
  };
  if (shown.length === 0) {
    out.road.reason = 'no displayed area';
    out.path.reason = 'no displayed area';
    return out;
  }
  // Logical (coalesced) boundary segments: a shared seam split by extra collinear vertices on either side is still one edge.
  const edges = shown.map((s) => coalescedEdgesOf(s.polygon));
  // 1. Road: the first pair (display order) sharing an edge; its longest shared edge (earliest edge of the first area on a tie).
  let pair = null;
  for (let i = 0; i < shown.length && !pair; i++) {
    for (let j = i + 1; j < shown.length && !pair; j++) {
      const shared = edges[i].filter((e) => edges[j].some((f) => sameEdge(e, f)));
      if (shared.length) pair = { i, j, edge: shared.reduce((best, e) => (e.lengthM > best.lengthM + 1e-9 ? e : best), shared[0]) };
    }
  }
  const firstIdx = pair ? pair.i : 0;
  if (!pair) {
    out.road.reason = shown.length < 2 ? 'only one displayed area: no shared boundary edge' : 'no two displayed areas share a boundary edge';
  } else {
    const frame = edgeFrame(pair.edge);
    const A = shown[pair.i], B = shown[pair.j];
    out.road.areaIds = [A.area.areaId, B.area.areaId];
    out.road.edge = { start: ptOut(frame.start), end: ptOut(frame.end), lengthM: round3(frame.lengthM), tangent: { x: round3(frame.t.x), z: round3(frame.t.z) }, polygonEdgeIndex: pair.edge.index };
    out.road.modules = corridorModules('road', frame, dims.road.widthM, dims.road.moduleLengthM, 0);
    const roadStems = standingStemsOf([A.area, B.area]);
    out.stemsConsidered.road = roadStems.length;
    gateModules(out.road.modules, roadStems, regionOfPolygons([A.polygon, B.polygon]), []);
    out.road.eligibleModules = out.road.modules.filter((m) => m.clear).length;
    out.road.runs = runsOf(out.road.modules);
    out.road.available = out.road.eligibleModules > 0;
    if (out.road.modules.length === 0) out.road.reason = 'shared edge is shorter than one ' + dims.road.moduleLengthM + ' m module';
    else if (!out.road.available) out.road.reason = 'every ' + dims.road.widthM + ' m x ' + dims.road.moduleLengthM + ' m road module is blocked';
  }
  // 2. Walking path: inside the first area, along its longest outer edge (not shared with any displayed area); next-longest on
  //    full blockage. Ties keep polygon edge order.
  const first = shown[firstIdx];
  out.path.areaId = first.area.areaId;
  const inwardSign = signedArea(first.polygon) > 0 ? 1 : -1; // interior lies left of each edge on a counter-clockwise (xm, zm) loop
  const outer = edges[firstIdx].filter((e) => !shown.some((s, k) => k !== firstIdx && edges[k].some((f) => sameEdge(e, f))))
    .map((e) => ({ e, order: e.index })).sort((p, q) => (q.e.lengthM - p.e.lengthM) || (p.order - q.order));
  const roadRects = out.road.modules.filter((m) => m.clear).map((m) => m.rect);
  const stripRects = typeof options.stripRectsFor === 'function' ? options.stripRectsFor(roadRects) || [] : [];
  out.path.stripRectsAvoided = stripRects.length;
  const pathStems = standingStemsOf([first.area]);
  out.stemsConsidered.path = pathStems.length;
  const pathRegion = regionOfPolygons([first.polygon]);
  const pathAvoid = [{ rects: roadRects, reason: 'road-overlap' }, { rects: stripRects, reason: 'strip-overlap' }];
  for (const { e } of outer) {
    const frame = edgeFrame(e);
    // Left normal of the ORIGINAL edge direction (a -> b) is (-dz, dx); flip for clockwise loops. Then express it on n.
    const ex = (e.b.xm - e.a.xm) / e.lengthM, ez = (e.b.zm - e.a.zm) / e.lengthM;
    const inward = { x: -ez * inwardSign, z: ex * inwardSign };
    const acrossSign = inward.x * frame.n.x + inward.z * frame.n.z >= 0 ? 1 : -1;
    const modules = corridorModules('path', frame, dims.path.widthM, dims.path.moduleLengthM, acrossSign * dims.path.widthM / 2);
    gateModules(modules, pathStems, pathRegion, pathAvoid);
    const eligible = modules.filter((m) => m.clear).length;
    // Every candidate keeps its own skip causes, so a fully rejected edge still says why.
    out.path.candidates.push({ polygonEdgeIndex: e.index, lengthM: round3(e.lengthM), modules: modules.length, eligibleModules: eligible,
      skipReasons: skipCounts(modules), chosen: false });
    if (eligible > 0) {
      out.path.candidates[out.path.candidates.length - 1].chosen = true;
      Object.assign(out.path, { available: true, modules, eligibleModules: eligible, runs: runsOf(modules), inward: { x: round3(inward.x), z: round3(inward.z) },
        edge: { start: ptOut(frame.start), end: ptOut(frame.end), lengthM: round3(frame.lengthM), tangent: { x: round3(frame.t.x), z: round3(frame.t.z) }, polygonEdgeIndex: e.index } });
      break;
    }
  }
  if (!out.path.available) {
    out.path.reason = outer.length === 0 ? 'the first area has no outer boundary edge' : 'every outer edge of the first area is fully blocked (or shorter than one module)';
  }
  // 3. Gravel patches: one at each end of every drawn run of >= 2 modules, centred across, PATCH_END_INSET inside the run end,
  //    long axis along the corridor; a pure function of the drawn modules.
  for (const corridor of [out.road, out.path]) {
    corridor.runs.forEach((run, runIndex) => {
      if (run.count < 2) return;
      for (const end of ['A', 'B']) {
        const host = corridor.modules[end === 'A' ? run.first : run.last];
        const r = host.rect;
        const sign = end === 'A' ? -1 : 1;
        const along = sign * (r.halfAlong - PATHS_ROAD_PATCH_END_INSET_M);
        out.patches.push({ corridor: corridor === out.road ? 'road' : 'path', run: runIndex, end, hostModule: host.index,
          rect: { cx: r.cx + r.t.x * along, cz: r.cz + r.t.z * along, t: r.t, n: r.n, halfAlong: dims.patch.lengthM / 2, halfAcross: dims.patch.widthM / 2 } });
      }
    });
  }
  return out;
}

// Footprints where the display-only relief skin must be omitted: every drawn run (and patch) inset by PATHS_ROAD_SKIN_INSET_M.
export function pathsRoadSkinHoles(layout) {
  if (!layout) return [];
  const holes = [];
  for (const corridor of [layout.road, layout.path]) {
    for (const run of corridor.runs) {
      const r = runRect(corridor, run);
      holes.push({ ...r, halfAlong: r.halfAlong - PATHS_ROAD_SKIN_INSET_M, halfAcross: r.halfAcross - PATHS_ROAD_SKIN_INSET_M, source: corridor === layout.road ? 'road' : 'path' });
    }
  }
  for (const p of layout.patches) holes.push({ ...p.rect, halfAlong: p.rect.halfAlong - PATHS_ROAD_SKIN_INSET_M, halfAcross: p.rect.halfAcross - PATHS_ROAD_SKIN_INSET_M, source: 'patch' });
  return holes.filter((h) => h.halfAlong > 0 && h.halfAcross > 0);
}

// Grid breakpoints (world x and zM) for axis-aligned holes, so a skin grid can follow hole edges exactly.
export function pathsRoadSkinBreaks(holes) {
  const xs = [], zs = [];
  for (const h of holes) {
    if (Math.abs(h.t.x) > 1e-9 && Math.abs(h.t.z) > 1e-9) continue;
    for (const c of rectCorners(h)) { xs.push(c.xM); zs.push(c.zM); }
  }
  return { xs: [...new Set(xs)], zs: [...new Set(zs)] };
}

// Every eligible road and path module footprint (scatter exclusion and tests).
export function pathsRoadDrawnRects(layout) {
  if (!layout) return [];
  return [...layout.road.modules, ...layout.path.modules].filter((m) => m.clear).map((m) => ({ ...m.rect, kind: m.kind, index: m.index }));
}

// ---- Rack strip fallback: replaced only where a drawn ROAD module covers it, by exact rectangle ---------------------------

// A strip piece narrower or shorter than this (metres) is not drawn; its area is reported as droppedSliverAreaM2.
const STRIP_PIECE_MIN_M = 1e-3;

function axisAligned(rect) {
  return (Math.abs(rect.t.x) < 1e-9 || Math.abs(rect.t.z) < 1e-9);
}

// World (x, zM) bounds of an oriented rect.
function rectBoundsXZ(rect) {
  const c = rectCorners(rect);
  return { x0: Math.min(...c.map((p) => p.xM)), x1: Math.max(...c.map((p) => p.xM)), z0: Math.min(...c.map((p) => p.zM)), z1: Math.max(...c.map((p) => p.zM)) };
}

// Axis-aligned rectangle difference: piece minus cut, as up to four pieces (full-width south and north first, so a road along
// the strip leaves long full-width pieces; then west and east remnants beside the cut). Returns { kept, removed } where
// removed is the intersection (null when they share no positive area).
function subtractRect(piece, cut) {
  const ix0 = Math.max(piece.x0M, cut.x0), ix1 = Math.min(piece.x1M, cut.x1);
  const iz0 = Math.max(piece.z0M, cut.z0), iz1 = Math.min(piece.z1M, cut.z1);
  if (ix1 - ix0 <= 1e-9 || iz1 - iz0 <= 1e-9) return { kept: [piece], removed: null };
  const kept = [];
  const add = (x0M, x1M, z0M, z1M) => { if (x1M - x0M > 1e-9 && z1M - z0M > 1e-9) kept.push({ module: piece.module, x0M, x1M, z0M, z1M }); };
  add(piece.x0M, piece.x1M, piece.z0M, iz0); // south (smaller zM), full piece width
  add(piece.x0M, piece.x1M, iz1, piece.z1M); // north
  add(piece.x0M, ix0, iz0, iz1); // west of the cut
  add(ix1, piece.x1M, iz0, iz1); // east of the cut
  return { kept, removed: { module: piece.module, x0M: ix0, x1M: ix1, z0M: iz0, z1M: iz1 } };
}

const areaOf = (r) => (r.x1M - r.x0M) * (r.z1M - r.z0M);
const rectOut = (r) => ({ module: r.module, x0M: round3(r.x0M), x1M: round3(r.x1M), z0M: round3(r.z0M), z1M: round3(r.z1M), areaM2: round3(areaOf(r)) });

// Plans which rack-strip pieces stay drawn once the DRAWN road modules (roadRects) take over the strip under them.
// corridor is geometry.js rackCorridorOf output (north-south strip on centreXM, widthM wide, modules { index, z0M, z1M,
// lengthM, clear }). Each clear module is the axis-aligned rectangle [centre - w/2, centre + w/2] x [z0M, z1M]; every road
// rect is subtracted from it exactly (parallel, transverse and partial-width crossings alike), so only the area a road module
// really covers is removed. An oblique road rect (possible only when the road follows a non-axis-aligned edge of another
// pair) is subtracted by its axis-aligned bounds where it truly overlaps the piece (conservative: the strip never runs under
// gravel); those removals are flagged approximation 'aabb'. Pieces keep exact boundaries (no grid snap); geometry.js builds
// each with rackPieceGeometryData. Pure. Areas: eligibleAreaM2 = keptAreaM2 + replacedAreaM2 + droppedSliverAreaM2.
export function stripPiecesAfterRoad(corridor, roadRects) {
  const out = { eligibleModules: [], pieces: [], replaced: [], eligibleAreaM2: 0, keptAreaM2: 0, replacedAreaM2: 0, droppedSliverAreaM2: 0, approximatedCuts: 0 };
  if (!corridor || !corridor.available) return out;
  const x0 = corridor.centreXM - corridor.widthM / 2, x1 = corridor.centreXM + corridor.widthM / 2;
  const cuts = (roadRects || []).map((r) => ({ rect: r, exact: axisAligned(r), ...rectBoundsXZ(r) }));
  let eligible = 0, kept = 0, replaced = 0, dropped = 0;
  for (const m of corridor.modules) {
    if (!m.clear) continue;
    out.eligibleModules.push(m.index);
    const base = { module: m.index, x0M: x0, x1M: x1, z0M: m.z0M, z1M: m.z1M };
    eligible += areaOf(base);
    let pieces = [base];
    for (const cut of cuts) {
      const next = [];
      for (const piece of pieces) {
        if (!cut.exact) {
          const pr = { cx: (piece.x0M + piece.x1M) / 2, cz: (piece.z0M + piece.z1M) / 2, t: { x: 0, z: 1 }, n: { x: 1, z: 0 }, halfAlong: (piece.z1M - piece.z0M) / 2, halfAcross: (piece.x1M - piece.x0M) / 2 };
          if (!rectsOverlap(cut.rect, pr)) { next.push(piece); continue; }
        }
        const d = subtractRect(piece, cut);
        next.push(...d.kept);
        if (d.removed) {
          replaced += areaOf(d.removed);
          out.replaced.push({ ...rectOut(d.removed), approximation: cut.exact ? 'exact' : 'aabb' });
          if (!cut.exact) out.approximatedCuts += 1;
        }
      }
      pieces = next;
    }
    pieces.sort((p, q) => (p.z0M - q.z0M) || (p.x0M - q.x0M));
    const whole = pieces.length === 1 && pieces[0] === base;
    let part = 0;
    for (const piece of pieces) {
      if (piece.x1M - piece.x0M < STRIP_PIECE_MIN_M || piece.z1M - piece.z0M < STRIP_PIECE_MIN_M) { dropped += areaOf(piece); continue; }
      kept += areaOf(piece);
      out.pieces.push({ label: whole ? String(m.index) : m.index + '.' + part, module: m.index, part: whole ? null : part,
        x0M: piece.x0M, x1M: piece.x1M, z0M: piece.z0M, z1M: piece.z1M, widthM: piece.x1M - piece.x0M, lengthM: piece.z1M - piece.z0M });
      if (!whole) part += 1;
    }
  }
  Object.assign(out, { eligibleAreaM2: round3(eligible), keptAreaM2: round3(kept), replacedAreaM2: round3(replaced), droppedSliverAreaM2: round3(dropped) });
  return out;
}

// Footprint rect of one planned strip piece (for the path's 'strip-overlap' gate and tests).
export function stripPieceRect(piece) {
  return { cx: (piece.x0M + piece.x1M) / 2, cz: (piece.z0M + piece.z1M) / 2, t: { x: 0, z: 1 }, n: { x: 1, z: 0 }, halfAlong: (piece.z1M - piece.z0M) / 2, halfAcross: (piece.x1M - piece.x0M) / 2 };
}

// ---------------------------------------------------------------------------------------------------------------
// Terrain-conforming geometry.
// ---------------------------------------------------------------------------------------------------------------

// Local -> world placement: local +X goes along u (world xz unit vector), local +Z along w = (u.z, -u.x), which keeps the
// transform a proper rotation about +Y in the right-handed scene (xM -> +X, zM -> -Z): North-up, never mirrored.
function placement(cx, cz, u) {
  return { cx, cz, u, w: { x: u.z, z: -u.x } };
}

function toWorld(pl, lx, lz) {
  return { xM: pl.cx + lx * pl.u.x + lz * pl.w.x, zM: pl.cz + lx * pl.u.z + lz * pl.w.z };
}

function toLocal(pl, xM, zM) {
  const dx = xM - pl.cx, dz = zM - pl.cz;
  return { lx: dx * pl.u.x + dz * pl.u.z, lz: dx * pl.w.x + dz * pl.w.z };
}

// Module placement: local +X = across n, local -Z = along t (A-entry at local z +2 is upstream).
export function modulePlacement(rect) {
  return placement(rect.cx, rect.cz, rect.n);
}

// Patch placement: its long local X axis along the corridor tangent.
export function patchPlacement(rect) {
  return placement(rect.cx, rect.cz, rect.t);
}

export function moduleLocalToWorld(rect, lx, lz) {
  return toWorld(modulePlacement(rect), lx, lz);
}

// The model triangle under local (x, z) in plan whose surface is highest there: { a, b, c } vertex indices, barycentric
// weights { l1, l2, l3 } and the local height y. null outside the model.
export function modelSurfaceHit(model, lx, lz) {
  const p = model.position, idx = model.index;
  let best = null;
  for (let t = 0; t < idx.length; t += 3) {
    const ia = idx[t], ib = idx[t + 1], ic = idx[t + 2];
    const a = ia * 3, b = ib * 3, c = ic * 3;
    const x1 = p[a], z1 = p[a + 2], x2 = p[b], z2 = p[b + 2], x3 = p[c], z3 = p[c + 2];
    const det = (z2 - z3) * (x1 - x3) + (x3 - x2) * (z1 - z3);
    if (Math.abs(det) < 1e-12) continue;
    const l1 = ((z2 - z3) * (lx - x3) + (x3 - x2) * (lz - z3)) / det;
    const l2 = ((z3 - z1) * (lx - x3) + (x1 - x3) * (lz - z3)) / det;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-7 || l2 < -1e-7 || l3 < -1e-7) continue;
    const y = l1 * p[a + 1] + l2 * p[b + 1] + l3 * p[c + 1];
    if (best === null || y > best.y) best = { a: ia, b: ib, c: ic, l1, l2, l3, y };
  }
  return best;
}

// Height of a model's own surface (local metres above its floor) at local (x, z); null outside the model.
export function modelSurfaceLocalY(model, lx, lz) {
  const hit = modelSurfaceHit(model, lx, lz);
  return hit ? hit.y : null;
}

// Appends one placed model to merged arrays and returns its piece record (vertex / index ranges in the merged mesh). Each
// vertex: world y = base + localY, where base is terrainAt(x, zM) (the ground the viewer sees) or, for a patch, baseAt(world)
// (the drawn surface of its host piece). Normals are rotated with the placement and tilted by the terrain gradient
// (heightfield displacement), UVs copied. out.ground records each vertex's base and out.offsets its local height.
function appendPlaced(out, model, pl, terrainAt, baseAt) {
  const base = out.positions.length / 3;
  const indexStart = out.index.length;
  const n = model.vertexCount;
  const p = model.position, nr = model.normal, uv = model.uv;
  for (let i = 0; i < n; i++) {
    const lx = p[i * 3], ly = p[i * 3 + 1], lz = p[i * 3 + 2];
    const w = toWorld(pl, lx, lz);
    const ground = baseAt ? baseAt(w) : terrainAt(w.xM, w.zM);
    const y = ground + ly;
    out.positions.push(w.xM, y, w.zM === 0 ? 0 : -w.zM);
    out.offsets.push(ly);
    out.ground.push(ground);
    // Rotate the normal (local -> scene) ...
    const nx = nr[i * 3] / 127, ny = nr[i * 3 + 1] / 127, nz = nr[i * 3 + 2] / 127;
    const wx = nx * pl.u.x + nz * pl.w.x;
    const wzWorld = nx * pl.u.z + nz * pl.w.z;
    const sx = wx, sz = -wzWorld;
    // ... then tilt it by the terrain gradient in scene space (dh/dX, dh/dZscene = -dh/dzM).
    const hx = (terrainAt(w.xM + GRADIENT_STEP_M, w.zM) - terrainAt(w.xM - GRADIENT_STEP_M, w.zM)) / (2 * GRADIENT_STEP_M);
    const hz = -(terrainAt(w.xM, w.zM + GRADIENT_STEP_M) - terrainAt(w.xM, w.zM - GRADIENT_STEP_M)) / (2 * GRADIENT_STEP_M);
    const yy = Math.max(0.2, ny);
    let ox = sx / yy - hx, oy = 1, oz = sz / yy - hz;
    const len = Math.hypot(ox, oy, oz) || 1;
    out.normals.push(ox / len, oy / len, oz / len);
    out.uvs.push(uv[i * 2], uv[i * 2 + 1]);
  }
  for (let t = 0; t < model.index.length; t++) out.index.push(base + model.index[t]);
  out.triangles += model.indexCount / 3;
  return { model: model.key, vertexStart: base, vertexCount: n, indexStart, indexCount: model.index.length };
}

function mergedMesh(out, material, role, dynamicGeometries, extraUserData) {
  if (out.index.length === 0) return null;
  const vertexCount = out.positions.length / 3;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(out.positions, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(out.normals, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(out.uvs, 2));
  geo.setIndex(new BufferAttribute(vertexCount > 65535 ? new Uint32Array(out.index) : new Uint16Array(out.index), 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.name = role;
  if (dynamicGeometries) dynamicGeometries.push(geo);
  const mesh = new Mesh(geo, material);
  mesh.name = role;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.raycast = () => {}; // display only: never picked, picks land on the engine-elevation ground
  mesh.userData = { role, displayOnly: true, ...extraUserData };
  return mesh;
}

// Builds the merged, terrain-conforming meshes of a layout, one mesh per MATERIAL: 'paths-road:road' (road material: every
// road piece, then every gravel patch) and 'paths-road:path' (path material: every path piece). terrainAt(xM, zM, areaId)
// must return the ground the viewer sees (the drawn floor triangles). A patch does not sample the terrain for its height: it
// sits on the already-conformed host piece, interpolating the host's drawn vertex heights over the host triangle under it
// (the same triangle and weights in host-local plan, which a rigid placement preserves). Every per-build geometry is pushed
// to dynamicGeometries (the caller disposes it on rebuild / unmount); the shared materials belong to the assets. Returns
// { meshes, diag, buffers } (buffers.road / buffers.path: positions, per-vertex base height and local offset, and pieces).
export function buildPathsRoadLayer(layout, assets, terrainAt, dynamicGeometries) {
  const dims = PATHS_ROAD_DIMENSIONS;
  const roadModel = assets.models[dims.road.model].data;
  const pathModel = assets.models[dims.path.model].data;
  const patchModel = assets.models[dims.patch.model].data;
  const fresh = () => ({ positions: [], normals: [], uvs: [], index: [], offsets: [], ground: [], triangles: 0, pieces: [] });
  const buf = { road: fresh(), path: fresh() };
  const roadAreas = layout.road.areaIds || [];
  const hostPieces = new Map();
  const triangles = { road: 0, path: 0, patch: 0, total: 0 };
  for (const [kind, corridor, model, areaId] of [['road', layout.road, roadModel, roadAreas[0]], ['path', layout.path, pathModel, layout.path.areaId]]) {
    for (const m of corridor.modules) {
      if (!m.clear) continue;
      const piece = appendPlaced(buf[kind], model, modulePlacement(m.rect), (x, z) => terrainAt(x, z, areaId));
      Object.assign(piece, { kind, module: m.index });
      buf[kind].pieces.push(piece);
      hostPieces.set(kind + ':' + m.index, piece);
      triangles[kind] += model.indexCount / 3;
    }
  }
  const patchDiag = [];
  for (const pt of layout.patches) {
    const host = hostPieces.get(pt.corridor + ':' + pt.hostModule);
    const hostBuf = buf[pt.corridor];
    const hostModel = pt.corridor === 'road' ? roadModel : pathModel;
    const hostPl = modulePlacement((pt.corridor === 'road' ? layout.road : layout.path).modules[pt.hostModule].rect);
    const areaId = pt.corridor === 'road' ? roadAreas[0] : layout.path.areaId;
    const hostY = (i) => hostBuf.positions[(host.vertexStart + i) * 3 + 1];
    let hostMisses = 0;
    const piece = appendPlaced(buf.road, patchModel, patchPlacement(pt.rect), (x, z) => terrainAt(x, z, areaId), (w) => {
      const hl = toLocal(hostPl, w.xM, w.zM);
      const hit = modelSurfaceHit(hostModel, hl.lx, hl.lz);
      if (!hit) { hostMisses += 1; return terrainAt(w.xM, w.zM, areaId); }
      return hit.l1 * hostY(hit.a) + hit.l2 * hostY(hit.b) + hit.l3 * hostY(hit.c);
    });
    Object.assign(piece, { kind: 'patch', corridor: pt.corridor, hostModule: pt.hostModule, end: pt.end, run: pt.run });
    buf.road.pieces.push(piece);
    triangles.patch += patchModel.indexCount / 3;
    patchDiag.push({ corridor: pt.corridor, run: pt.run, end: pt.end, hostModule: pt.hostModule, mesh: 'paths-road:road',
      centre: { xM: round3(pt.rect.cx), zM: round3(pt.rect.cz) }, halfAlong: round3(pt.rect.halfAlong), halfAcross: round3(pt.rect.halfAcross),
      triangles: patchModel.indexCount / 3, hostMisses });
  }
  triangles.total = triangles.road + triangles.path + triangles.patch;
  const pieceOut = (p) => ({ ...p });
  const meshes = [
    mergedMesh(buf.road, assets.models[dims.road.model].material, 'paths-road:road', dynamicGeometries,
      { material: 'road', includes: ['road', 'patch'], pieces: buf.road.pieces.map(pieceOut) }),
    mergedMesh(buf.path, assets.models[dims.path.model].material, 'paths-road:path', dynamicGeometries,
      { material: 'path', includes: ['path'], pieces: buf.path.pieces.map(pieceOut) }),
  ].filter(Boolean);
  const diag = {
    modules: { road: buf.road.pieces.filter((p) => p.kind === 'road').length, path: buf.path.pieces.length },
    patches: patchDiag.length,
    patchRects: patchDiag,
    triangles,
    meshes: meshes.map((m) => ({ name: m.name, role: m.userData.role, material: m.material.name, includes: m.userData.includes,
      triangles: m.geometry.index.count / 3, pickable: false, castShadow: false, receiveShadow: true })),
  };
  return { meshes, diag, buffers: buf };
}

// Diagnostics summary of a layout (plain data; module rectangles reduced to centres). Everything here is LAYOUT eligibility:
// what the gates allow. Drawn output (modules / meshes / triangles actually built) is reported by buildStandScene.
export function pathsRoadLayoutSummary(layout) {
  const moduleOut = (m) => ({ index: m.index, clear: m.clear, skip: m.skip, centre: { xM: round3(m.rect.cx), zM: round3(m.rect.cz) }, blockingIds: m.blockingIds, blockingCount: m.blockingCount });
  const skipReasons = skipCounts([...layout.road.modules, ...layout.path.modules]);
  // Causes of every path candidate edge that was rejected outright (no eligible module), summed.
  const rejectedCandidateSkipReasons = {};
  for (const c of layout.path.candidates) {
    if (c.chosen) continue;
    for (const [k, v] of Object.entries(c.skipReasons || {})) rejectedCandidateSkipReasons[k] = (rejectedCandidateSkipReasons[k] || 0) + v;
  }
  return {
    derivation: layout.derivation,
    corridorCount: (layout.road.available ? 1 : 0) + (layout.path.available ? 1 : 0),
    stemsConsidered: layout.stemsConsidered,
    road: { available: layout.road.available, reason: layout.road.reason, areaIds: layout.road.areaIds, edge: layout.road.edge, widthM: layout.road.widthM,
      moduleTotal: layout.road.modules.length, eligibleModules: layout.road.eligibleModules, runs: layout.road.runs, modules: layout.road.modules.map(moduleOut) },
    path: { available: layout.path.available, reason: layout.path.reason, areaId: layout.path.areaId, edge: layout.path.edge, inward: layout.path.inward, widthM: layout.path.widthM,
      candidates: layout.path.candidates, moduleTotal: layout.path.modules.length, eligibleModules: layout.path.eligibleModules, runs: layout.path.runs,
      stripRectsAvoided: layout.path.stripRectsAvoided, modules: layout.path.modules.map(moduleOut) },
    moduleTotals: { road: layout.road.modules.length, path: layout.path.modules.length },
    layoutEligible: { road: layout.road.eligibleModules, path: layout.path.eligibleModules, patches: layout.patches.length },
    skipReasons,
    rejectedCandidateSkipReasons,
    patches: layout.patches.map((p) => ({ corridor: p.corridor, end: p.end, hostModule: p.hostModule, centre: { xM: round3(p.rect.cx), zM: round3(p.rect.cz) } })),
    bendsPlaced: layout.bendsPlaced,
    bendsNote: 'bend pieces are decoded and tested but not placed: the view exposes no authoritative curved corridor',
  };
}

// ==== BEGIN GENERATED PATHS-ROAD PAYLOAD (view25d/assets/pack-paths.py; regenerate, never edit by hand) ==== //
// Offline conversion of the Walking Path & Gravel Forest Road pack (manifest sha256 b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22).
// Vertex data: positions/uvs uint16 quantised against per-mesh min/max, normals int8, indices uint16.
const PATHROAD_PAYLOAD_META = {"format":"ccf-view25d-paths-road/1","materials":{"path":{"albedo":"ccf-path-albedo","glbMaterial":"M_CCF_PathVerge","normal":"ccf-path-normal","orm":"ccf-path-orm","textureSet":"ccf_path_*"},"road":{"albedo":"ccf-road-albedo","glbMaterial":"M_CCF_RoadGravel","normal":"ccf-road-normal","orm":"ccf-road-orm","textureSet":"ccf_road_*"}},"models":{"forest_road_bend_30deg":{"bboxGltf":{"max":[2.799999952316284,0.07174567878246307,2.701925277709961],"min":[-2.964899778366089,-0.02500000037252903,-2.701925277709961]},"bendDeg":30.0,"corridorWidthM":5.6,"index":9,"indexCount":2112,"lengthM":null,"material":"road","normal":11,"position":10,"positionMax":[2.799999952316284,0.07174567878246307,2.701925277709961],"positionMin":[-2.964899778366089,-0.02500000037252903,-2.701925277709961],"sizeM":[5.765,5.404,0.097],"skirtEdgeM":-0.025,"snapPoints":{"A_entry":{"outward":[-0.2588,0.0,0.9659],"position":[-0.2603,0.0,1.9772],"rowVertices":23},"B_exit":{"outward":[-0.2588,0.0,-0.9659],"position":[-0.2603,0.0,-1.9772],"rowVertices":23}},"source":"glb/forest_road_bend_30deg.glb","sourceSha256":"16c02b29a273e4a625769e3ab4ecc57224f2125152c7bc0d0c126eb0414ea224","surfaceAboveFloorMinM":0.0059,"surfaceWidthM":{"at_ends":3.5,"inside":{"ends":3.5,"max":3.592,"min":3.412}},"triangles":704,"uv":8,"uvMax":[1.0,0.7265625],"uvMin":[0.0,0.0234375],"vertexCount":391},"forest_road_straight_4m":{"bboxGltf":{"max":[2.799999952316284,0.07320960611104965,2.0],"min":[-2.799999952316284,-0.02500000037252903,-2.0]},"bendDeg":0.0,"corridorWidthM":5.6,"index":9,"indexCount":2112,"lengthM":4.0,"material":"road","normal":7,"position":6,"positionMax":[2.799999952316284,0.07320960611104965,2.0],"positionMin":[-2.799999952316284,-0.02500000037252903,-2.0],"sizeM":[5.6,4.0,0.098],"skirtEdgeM":-0.025,"snapPoints":{"A_entry":{"outward":[0.0,0.0,1.0],"position":[0.0,0.0,2.0],"rowVertices":23},"B_exit":{"outward":[-0.0,0.0,-1.0],"position":[0.0,0.0,-2.0],"rowVertices":23}},"source":"glb/forest_road_straight_4m.glb","sourceSha256":"f12205841f78ece857b918417db15f97a394763ea8c80f6355ff3bac962e2a87","surfaceAboveFloorMinM":0.0056,"surfaceWidthM":{"at_ends":3.5,"inside":{"ends":3.5,"max":3.591,"min":3.401}},"triangles":704,"uv":8,"uvMax":[1.0,0.7265625],"uvMin":[0.0,0.0234375],"vertexCount":391},"road_gravel_patch_01":{"bboxGltf":{"max":[0.826240062713623,0.02842739224433899,0.5239042639732361],"min":[-0.8116753101348877,-0.019999999552965164,-0.515255868434906]},"footprintM":[1.638,1.039],"index":15,"indexCount":540,"material":"road","normal":13,"peakM":0.0284,"position":12,"positionMax":[0.826240062713623,0.02842739224433899,0.5239042639732361],"positionMin":[-0.8116753101348877,-0.019999999552965164,-0.515255868434906],"sizeM":[1.638,1.039,0.048],"skirtEdgeM":-0.02,"source":"glb/road_gravel_patch_01.glb","sourceSha256":"f9d1ac1ed1729ec498e6d4ff9aee761ef3cbb7a662a17f107b194377a3cb6674","triangles":180,"uv":14,"uvMax":[0.3751687705516815,0.9875575304031372],"uvMin":[0.023272883147001266,0.7643004655838013],"vertexCount":101},"walking_path_bend_30deg":{"bboxGltf":{"max":[1.7999999523162842,0.02485162578523159,2.443106174468994],"min":[-1.9989739656448364,-0.02500000037252903,-2.443106174468994]},"bendDeg":30.0,"corridorWidthM":3.6,"index":3,"indexCount":1728,"lengthM":null,"material":"path","normal":5,"position":4,"positionMax":[1.7999999523162842,0.02485162578523159,2.443106174468994],"positionMin":[-1.9989739656448364,-0.02500000037252903,-2.443106174468994],"sizeM":[3.799,4.886,0.05],"skirtEdgeM":-0.025,"snapPoints":{"A_entry":{"outward":[-0.2588,0.0,0.9659],"position":[-0.2603,0.0,1.9772],"rowVertices":19},"B_exit":{"outward":[-0.2588,0.0,-0.9659],"position":[-0.2603,0.0,-1.9772],"rowVertices":19}},"source":"glb/walking_path_bend_30deg.glb","sourceSha256":"43bc8b83728b4c06c065c12ab4f8fa7a27476a7265d2ec3d58188b0da691c369","surfaceAboveFloorMinM":0.0049,"surfaceWidthM":{"at_ends":1.3,"inside":{"ends":1.3,"max":1.438,"min":1.247}},"triangles":576,"uv":2,"uvMax":[1.0,0.96875],"uvMin":[0.0,0.03125],"vertexCount":323},"walking_path_straight_4m":{"bboxGltf":{"max":[1.7999999523162842,0.02469249628484249,2.0],"min":[-1.7999999523162842,-0.02500000037252903,-2.0]},"bendDeg":0.0,"corridorWidthM":3.6,"index":3,"indexCount":1728,"lengthM":4.0,"material":"path","normal":1,"position":0,"positionMax":[1.7999999523162842,0.02469249628484249,2.0],"positionMin":[-1.7999999523162842,-0.02500000037252903,-2.0],"sizeM":[3.6,4.0,0.05],"skirtEdgeM":-0.025,"snapPoints":{"A_entry":{"outward":[0.0,0.0,1.0],"position":[0.0,0.0,2.0],"rowVertices":19},"B_exit":{"outward":[-0.0,0.0,-1.0],"position":[0.0,0.0,-2.0],"rowVertices":19}},"source":"glb/walking_path_straight_4m.glb","sourceSha256":"2c9764780f46b6cec24e0cd24d84a52dc8b32b84af062aa869719e26a14d4914","surfaceAboveFloorMinM":0.0045,"surfaceWidthM":{"at_ends":1.3,"inside":{"ends":1.3,"max":1.461,"min":1.292}},"triangles":576,"uv":2,"uvMax":[1.0,0.96875],"uvMin":[0.0,0.03125],"vertexCount":323}},"ormPacking":"R 255, G roughness (0.80-0.96), B 255 ignored (metallicFactor 0, roughnessFactor 1)","source":{"files":{"asset-manifest.json":"b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22","glb/forest_road_bend_30deg.glb":"16c02b29a273e4a625769e3ab4ecc57224f2125152c7bc0d0c126eb0414ea224","glb/forest_road_straight_4m.glb":"f12205841f78ece857b918417db15f97a394763ea8c80f6355ff3bac962e2a87","glb/road_gravel_patch_01.glb":"f9d1ac1ed1729ec498e6d4ff9aee761ef3cbb7a662a17f107b194377a3cb6674","glb/walking_path_bend_30deg.glb":"43bc8b83728b4c06c065c12ab4f8fa7a27476a7265d2ec3d58188b0da691c369","glb/walking_path_straight_4m.glb":"2c9764780f46b6cec24e0cd24d84a52dc8b32b84af062aa869719e26a14d4914","textures/ccf_path_albedo.jpg":"35660ae7680af805bf3073e56b6242e5f71e20e56e25fdecb9d737f2da95f7a4","textures/ccf_path_normal.jpg":"5d317c6d3e17042d82291e8832eb35f0ee30a0d31780f6f7a16863387a1ffe62","textures/ccf_path_orm.png":"1575c3e67b500e331de87fe6244b27337662ec66869b4e61ec5a3eb362e7e031","textures/ccf_path_preview.jpg":"1438684e5f658f3d45cdef0a55d9909a6a2707d6e3df89528c4749466dc49373","textures/ccf_road_albedo.jpg":"299a98c0e491a194768831f9899f4ba17e77da5645f25a251167966f77bfbe70","textures/ccf_road_normal.jpg":"3c286fc9767b573c6b6bc10cdee67fbabfd9f8532e1a7668ed6a6e176fb8a59a","textures/ccf_road_orm.png":"fe1f5c43098827d10bf08794e47bb03a34df7355b56f20b91ecb92d5b864b72d","textures/ccf_road_preview.jpg":"e78d095ade7936569ea224c3b56223aa5b89bb7c6dc80303ea0fec26ad34ae48"},"manifestBytes":10936,"manifestSha256":"b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22","pack":"Paths-And-Road-20261204/exports","sha256SumsSha256":"1640daa9022ae07a9eb3212f135d380d57a74d8f4815fec26774e32afd55a8b0"},"views":[["u16",0,1938],["i8",1940,969],["u16",2912,1292],["u16",4204,3456],["u16",7660,1938],["i8",9600,969],["u16",10572,2346],["i8",12920,1173],["u16",14096,1564],["u16",15660,4224],["u16",19884,2346],["i8",22232,1173],["u16",23408,606],["i8",24016,303],["u16",24320,404],["u16",24724,1080]]};
const PATHROAD_PAYLOAD_MESH = {"pathroad": [0, 25804]};
const PATHROAD_PAYLOAD_TEXTURES = {
  "ccf-path-albedo": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"material":"path","mime":"image/jpeg","role":"color","sha256":"35660ae7680af805bf3073e56b6242e5f71e20e56e25fdecb9d737f2da95f7a4","width":1024}, file: {"pack": "pathroad", "offset": 25804, "bytes": 533051, "mime": "image/jpeg"} },
  "ccf-path-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"material":"path","mime":"image/jpeg","role":"normal","sha256":"5d317c6d3e17042d82291e8832eb35f0ee30a0d31780f6f7a16863387a1ffe62","width":1024}, file: {"pack": "pathroad", "offset": 558855, "bytes": 1532062, "mime": "image/jpeg"} },
  "ccf-path-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"material":"path","mime":"image/png","role":"orm","sha256":"1575c3e67b500e331de87fe6244b27337662ec66869b4e61ec5a3eb362e7e031","width":1024}, file: {"pack": "pathroad", "offset": 2090917, "bytes": 804949, "mime": "image/png"} },
  "ccf-road-albedo": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"material":"road","mime":"image/jpeg","role":"color","sha256":"299a98c0e491a194768831f9899f4ba17e77da5645f25a251167966f77bfbe70","width":1024}, file: {"pack": "pathroad", "offset": 2895866, "bytes": 497693, "mime": "image/jpeg"} },
  "ccf-road-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"material":"road","mime":"image/jpeg","role":"normal","sha256":"3c286fc9767b573c6b6bc10cdee67fbabfd9f8532e1a7668ed6a6e176fb8a59a","width":1024}, file: {"pack": "pathroad", "offset": 3393559, "bytes": 1363414, "mime": "image/jpeg"} },
  "ccf-road-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"material":"road","mime":"image/png","role":"orm","sha256":"fe1f5c43098827d10bf08794e47bb03a34df7355b56f20b91ecb92d5b864b72d","width":1024}, file: {"pack": "pathroad", "offset": 4756973, "bytes": 778317, "mime": "image/png"} },
};
// ==== END GENERATED PATHS-ROAD PAYLOAD ==== //
