// 2.5D stand geometry & silvicultural markers (SPEC-multi-2d-functional-25d-v1-V1, asset pass v2, realistic assets v3).
// Presentation authority (D-020): zero forestry, ecology, spacing, canopy, light or economy math; zero store imports;
// zero simulation RNG. Every position and size (xM, zM, elevationM, DBH, height, crown radius, crown base, species,
// life state) comes strictly from authoritative MapFrame records. The only extra input is a display-only visual hash
// of the tree ID, used for crown shape, orientation and foliage tone. Living asset trees keep their engine ground
// anchor and local height and crown base. Their slightly elliptical crowns preserve the engine footprint area.
// Nothing flows back to Core.
//
// Realistic assets v3: Sitka spruce, sessile oak and European beech (living trees, stumps, snags, fallen logs) are drawn
// from geometry and textures converted OFFLINE from CCF_Woodland_Asset_Pack_V2 by view25d/assets/pack-assets.py and
// indexed by the generated metadata at the end of this file. Playtest fixes
// (view25d-playtest-fixes-20261205): the LIVING trees of these three species now come from the owner-approved realistic
// workshop models (generated TREES block, view25d/assets/pack-trees.py), which replace the V2 living models in place. The procedural crowns
// and trunks remain for other species and as hidden pick proxies. Established trees prefer the rack-walk display forms
// when available. Oak and beech forms share Pass 5 textures and use a fitted crown proxy plus pickable wood.
// Sessile oak Pass 5 uses the open-grown form at exposed rack boundaries and woodland elsewhere, including hedgerows.
// European beech Pass 5 (view25d-beech-pass5-20261214): the TREES beech models are the Pass 5 woodland (interior) and
// exposed open-grown forms, one full-quality model each (unparented Trunk + Crown), drawn at every zoom level; beeches whose crown
// reaches an exposed rack boundary draw the open-grown form by the same rule as oak, and the countryside hedgerow beeches draw the
// woodland form (see "European beech Pass 5").
// Sitka spruce Pass 7 draws the interior, edge and open forms at tier 0. Edge trees face +X out of the rack.
// TREES loads separately so V2 deadwood and the ground never wait on the living trees.
//
// Workshop packs (view25d-deadwood-regen-v1): fresh stumps, felling brash, snags (LOD0/LOD1) and fallen logs (generated
// DEADWOOD block, assets/pack-deadwood.py) and saplings, natural seedling clusters, tree shelters and undergrowth patches
// (generated REGEN block, assets/pack-regen.py). Each pack has its own texture readiness group and replaces the older
// V2 / procedural drawing of its categories only once ready; every position, size, state and decay stage still comes from
// the MapFrame (see "Workshop packs" below for the presentation rules).
import { cachedImage, dequantise as dequantisePacked, hasPack, loadPack, meshViews, packFailure, uriLength } from './packs.js';
import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, FrontSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineDashedMaterial, LineLoop, LineSegments, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, NoColorSpace, Object3D, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, ShaderMaterial, Texture, Vector2, Vector3, Vector4 } from './vendor/three.module.min.js';
import { DEFAULT_ELEVATION_M, elevationOf } from '../contract.js';
import { competitorBadgeRecords, createCompetitorBadgeLayer, createCompetitorBadgeMaterial } from './competitor-badges.js';
import { OPEN_OAK_MAX_CROWN_STRETCH, TREE_LOD, createTreeManifest, isDroppedTier, treeModelKey, treeTransforms } from './tree-manifest.js';
import { createStandOverlays } from './overlays/registry.js';
import { buildTerrainContourLayer, createTerrainGridSampler, terrainOfFrame } from './terrain.js';
import { PATHS_ROAD_SKIN_INSET_M, buildPathsRoadLayer, createPathsRoadAssets, loadPathsRoadPack, derivePathsRoadLayout, pathsRoadDrawnRects, pathsRoadLayoutSummary, pathsRoadSkinBreaks, pathsRoadSkinHoles, pointInRect, stripPieceRect, stripPiecesAfterRoad } from './paths-road.js';

export { OPEN_OAK_MAX_CROWN_STRETCH };

const UP = new Vector3(0, 1, 0);
const TWO_PI = Math.PI * 2;

// Species presentation styles. crownHex / trunkHex are the headline foliage and bark tones (also used for saplings
// and diagnostics); the crown builders bake richer per-vertex shading around them. Fallback crown-base ratios are
// simplified presentation abstractions used only when Core does not supply crownBaseM.
const STYLE_SITKA = Object.freeze({
  speciesId: 'sitka-spruce', form: 'conifer', crownKind: 'sitka', trunkKind: 'spruce',
  crownHex: 0x2b5a43, trunkHex: 0x735446, crownBaseRatio: 0.30,
});
const STYLE_PINE = Object.freeze({
  speciesId: 'scots-pine', form: 'conifer', crownKind: 'pine', trunkKind: 'spruce',
  crownHex: 0x3d6a3c, trunkHex: 0x9a5f36, crownBaseRatio: 0.45,
});
const STYLE_OAK = Object.freeze({
  speciesId: 'sessile-oak', form: 'broadleaf', crownKind: 'oak', trunkKind: 'oak',
  crownHex: 0x5a752d, trunkHex: 0x5f554a, crownBaseRatio: 0.38,
});
const STYLE_BEECH = Object.freeze({
  speciesId: 'beech', form: 'broadleaf', crownKind: 'beech', trunkKind: 'beech',
  crownHex: 0x86b53c, trunkHex: 0x8e8e86, crownBaseRatio: 0.34,
});
const STYLE_BIRCH = Object.freeze({
  speciesId: 'downy-birch', form: 'broadleaf', crownKind: 'birch', trunkKind: 'birch',
  crownHex: 0x7ea652, trunkHex: 0xd6d0c2, crownBaseRatio: 0.40,
});
const STYLE_ALDER = Object.freeze({
  speciesId: 'common-alder', form: 'broadleaf', crownKind: 'alder', trunkKind: 'spruce',
  crownHex: 0x3e6a42, trunkHex: 0x5a4d3c, crownBaseRatio: 0.36,
});

// Keyed by the MapFrame speciesId (kebab-case) plus the Core enum spellings so either form resolves.
export const SPECIES_STYLE = Object.freeze({
  'sitka-spruce': STYLE_SITKA,
  'scots-pine': STYLE_PINE,
  'sessile-oak': STYLE_OAK,
  beech: STYLE_BEECH,
  'downy-birch': STYLE_BIRCH,
  'common-alder': STYLE_ALDER,
  SitkaSpruce: STYLE_SITKA,
  ScotsPine: STYLE_PINE,
  SessileOak: STYLE_OAK,
  EuropeanBeech: STYLE_BEECH,
  'european-beech': STYLE_BEECH,
  DownyBirch: STYLE_BIRCH,
  CommonAlder: STYLE_ALDER,
});

const DEFAULT_SPECIES_STYLE = STYLE_SITKA;

// Decay stage tint steps for standing snags & fallen logs (Fresh -> Very advanced decay).
const SNAG_DECAY_HEX = Object.freeze([0x9c907d, 0x8c8273, 0x7a7368, 0x67635c, 0x565450]);
const LOG_DECAY_HEX = Object.freeze([0x8b6b45, 0x7d6242, 0x6d583f, 0x5d4e3c, 0x4f463b]);

export function styleForSpecies(speciesId) {
  return SPECIES_STYLE[speciesId] || DEFAULT_SPECIES_STYLE;
}

// Right-handed Three.js scene mapping (FR-7):
// Engine xM (East) -> Three.js +X; Engine zM (North) -> Three.js -Z; Engine elevationM (Up) -> Three.js +Y.
// Negating zM prevents north-south reflection relative to the 2D overhead map in right-handed Three.js.
export function sceneZFromWorldZ(zM) {
  return zM === 0 ? 0 : -zM;
}

export function worldZFromSceneZ(sceneZ) {
  return sceneZ === 0 ? 0 : -sceneZ;
}

// Map compass bearing (deg clockwise from North -Z toward East +X) to Three.js Y-axis yaw (rad)
// for a log whose narrow tip lies along +X (East) and wide butt along -X (West) via unitLog.rotateZ(-PI/2),
// In Three.js (+X East, +Y Up, -Z North), rotateY(yaw) sends (+1, 0, 0) -> (cos yaw, 0, -sin yaw).
// With yaw = (90 - B) deg, the narrow tip lands at (sin B, 0, -cos B) and the butt opposite.
// When windBearing is not finite, return 0 for an east–west log.
export function fallenLogYawRad(windBearing) {
  return Number.isFinite(windBearing) ? ((90 - windBearing) * Math.PI) / 180 : 0;
}

export function worldXZFromMap(area, u, v) {
  return {
    xM: area.extent.minXM + u,
    zM: area.extent.minZM + area.extent.sideM - v,
  };
}

export function mapUVFromWorld(area, xM, zM) {
  return {
    u: xM - area.extent.minXM,
    v: area.extent.minZM + area.extent.sideM - zM,
  };
}

export function sceneXZFromMap(area, u, v) {
  const world = worldXZFromMap(area, u, v);
  return { x: world.xM, z: sceneZFromWorldZ(world.zM) };
}

export function mapUVFromScene(area, sceneX, sceneZ) {
  return mapUVFromWorld(area, sceneX, worldZFromSceneZ(sceneZ));
}

// Build a deterministic elevation + normal sampler strictly from the rack's authoritative groundElevations.
// When all elevations are 0.0 (flat production default), returns constant flat plane immediately.
export function createAreaElevationSampler(area) {
  const cells = area && Array.isArray(area.groundElevations) ? area.groundElevations : [];
  let minY = Infinity;
  let maxY = -Infinity;
  const pts = [];
  for (const c of cells) {
    if (!c) continue;
    const y = elevationOf(c);
    const x = Number.isFinite(c.xM) ? c.xM : (area.extent.minXM + c.centreU);
    const z = Number.isFinite(c.zM) ? c.zM : (area.extent.minZM + area.extent.sideM - c.centreV);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    pts.push({ x, y, z });
  }
  // A tree's elevationM is the authoritative ground elevation at its base (same engine elevation profile as the cells).
  // When every ground cell reads 0 m but tree bases do not (the multi-rack lane read omits cell elevations under
  // CCF_TEST_SYNTHETIC_SLOPE), the cells' zeros are absent values, not flat ground: fit the plane through the tree bases
  // instead so the floor, markers and trees agree. Flat production stands (all zeros) are unaffected.
  const cellsAllZero = pts.length === 0 || (Math.abs(minY) < 1e-9 && Math.abs(maxY) < 1e-9);
  if (cellsAllZero) {
    const bases = [];
    for (const it of (area && Array.isArray(area.items) ? area.items : [])) {
      if (!it || !Number.isFinite(it.xM) || !Number.isFinite(it.zM)) continue;
      const y = elevationOf(it);
      if (Math.abs(y) > 1e-9) bases.push({ x: it.xM, y, z: it.zM });
    }
    if (bases.length >= 3) {
      pts.length = 0;
      minY = Infinity;
      maxY = -Infinity;
      for (const b of bases) {
        pts.push(b);
        if (b.y < minY) minY = b.y;
        if (b.y > maxY) maxY = b.y;
      }
    }
  }
  if (pts.length === 0 || (Math.abs(minY) < 1e-9 && Math.abs(maxY) < 1e-9)) {
    return {
      isFlat: true,
      minY: DEFAULT_ELEVATION_M,
      maxY: DEFAULT_ELEVATION_M,
      normal: new Vector3(0, 1, 0),
      sampleY: () => DEFAULT_ELEVATION_M,
    };
  }

  // Fit planar gradient (y = a + bx*x + bz*z) across authoritative cell samples via 3x3 normal equations.
  let n = 0;
  let sx = 0, sz = 0, sy = 0;
  let sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0;
  for (const p of pts) {
    n += 1;
    sx += p.x; sz += p.z; sy += p.y;
    sxx += p.x * p.x; szz += p.z * p.z; sxz += p.x * p.z;
    sxy += p.x * p.y; szy += p.z * p.y;
  }
  const mx = sx / n;
  const mz = sz / n;
  const my = sy / n;
  const cxx = sxx - n * mx * mx;
  const czz = szz - n * mz * mz;
  const cxz = sxz - n * mx * mz;
  const cxy = sxy - n * mx * my;
  const czy = szy - n * mz * my;
  const det = cxx * czz - cxz * cxz;

  let bx = 0;
  let bz = 0;
  let validPlane = false;
  if (Math.abs(det) > 1e-9) {
    bx = (cxy * czz - czy * cxz) / det;
    bz = (cxx * czy - cxz * cxy) / det;
    if (Number.isFinite(bx) && Number.isFinite(bz)) {
      // Check max residual to ensure the planar fit accurately matches the authoritative samples.
      let maxErr = 0;
      for (const p of pts) {
        const pred = my + bx * (p.x - mx) + bz * (p.z - mz);
        const err = Math.abs(pred - p.y);
        if (err > maxErr) maxErr = err;
      }
      validPlane = maxErr < 0.05;
    }
  }

  // In Three.js scene space (X = xM, Z = -zM), Y(X, Z) = const + bx*X - bz*Z,
  // so upward surface normal is T_Z x T_X = (-bx, 1, +bz).
  const normal = validPlane
    ? new Vector3(-bx, 1, bz).normalize()
    : new Vector3(0, 1, 0);

  return {
    isFlat: false,
    minY,
    maxY,
    normal,
    sampleY(xM, zM) {
      if (validPlane) return my + bx * (xM - mx) + bz * (zM - mz);
      let bestY = DEFAULT_ELEVATION_M;
      let bestD2 = Infinity;
      for (const p of pts) {
        const dx = xM - p.x;
        const dz = zM - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestY = p.y;
        }
      }
      return bestY;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Display-only deterministic helpers (no simulation meaning).
// ---------------------------------------------------------------------------------------------------------------

// FNV-1a 32-bit hash of a tree / deadwood ID for deterministic display variation.
export function visualHash(text) {
  const s = String(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function hashUnit(a, b, c, seed) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Independent ID-only samples keep this stable across selection, growth and LOD changes.
export function crownDisplayVariation(treeId) {
  if (treeId == null) return { value: 1, hue: 0, leanAxisRad: 0, leanRad: 0, scaleX: 1, scaleZ: 1 };
  const id = visualHash(treeId);
  const stretch = (hashUnit(id, 0, 0, 57) * 2 - 1) * 0.05;
  // Taking the reciprocal on the shorter axis keeps both axes within 5% and preserves their product.
  const scaleX = stretch < 0 ? 1 / (1 - stretch) : 1 + stretch;
  return {
    value: 0.88 + 0.24 * hashUnit(id, 0, 0, 53),
    hue: 0.04 * (hashUnit(id, 0, 0, 54) * 2 - 1),
    leanAxisRad: TWO_PI * hashUnit(id, 0, 0, 55),
    leanRad: (Math.PI / 90) * (hashUnit(id, 0, 0, 56) * 2 - 1),
    scaleX,
    scaleZ: 1 / scaleX,
  };
}

function smoothstep01(t) {
  return t * t * (3 - 2 * t);
}

// Continuous 3D value noise in [0, 1]. Continuity matters: duplicated vertices of a non-indexed mesh sit at
// (almost) the same position, so they receive (almost) the same displacement and no cracks open up.
function valueNoise3(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smoothstep01(x - ix), fy = smoothstep01(y - iy), fz = smoothstep01(z - iz);
  let acc = 0;
  for (let dz = 0; dz <= 1; dz++) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
        acc += w * hashUnit(ix + dx, iy + dy, iz + dz, seed);
      }
    }
  }
  return acc;
}

function fbm3(x, y, z, seed) {
  return valueNoise3(x, y, z, seed) * 0.65 + valueNoise3(x * 2.13, y * 2.13, z * 2.13, seed + 7) * 0.35;
}

function linearColor(hex) {
  return new Color(hex);
}

function lerpColorInto(out, a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  out.r = a.r + (b.r - a.r) * k;
  out.g = a.g + (b.g - a.g) * k;
  out.b = a.b + (b.b - a.b) * k;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Small geometry toolkit: parts are transformed/displaced in unit space, coloured per vertex, then merged.
// ---------------------------------------------------------------------------------------------------------------

const _tmpColor = new Color();

// Converts a part to non-indexed triangles, computes normals and bakes per-vertex colours from colorFn.
// flat: faceted face normals. keepNormals: keep the primitive's own rounded normals (icosphere radial normals).
function finishPart(geo, colorFn, flat, keepNormals) {
  let g = geo;
  if (flat && g.index) {
    g = geo.toNonIndexed();
    geo.dispose();
  }
  g.deleteAttribute('uv');
  if (!keepNormals || !g.getAttribute('normal')) g.computeVertexNormals();
  if (g.index) {
    const ni = g.toNonIndexed();
    g.dispose();
    g = ni;
  }
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    _tmpColor.setRGB(1, 1, 1);
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getX(i), nrm.getY(i), nrm.getZ(i), _tmpColor, i);
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }
  const part = { position: pos.array.slice(), normal: nrm.array.slice(), color: colors, smooth: Boolean(keepNormals) };
  g.dispose();
  return part;
}

function mergeParts(parts, name, recomputeNormals) {
  let n = 0;
  for (const p of parts) n += p.position.length;
  const pos = new Float32Array(n);
  const nor = new Float32Array(n);
  const col = new Float32Array(n);
  // One flag per VERTEX (n counts floats, 3 per vertex): 1 where the vertex belongs to a smooth-shaded part.
  const vertexSmoothFlags = new Uint8Array(n / 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.position, o);
    nor.set(p.normal, o);
    col.set(p.color, o);
    if (p.smooth) vertexSmoothFlags.fill(1, o / 3, (o + p.position.length) / 3);
    o += p.position.length;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  if (recomputeNormals) geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.name = name;
  geo.userData.vertexSmoothFlags = vertexSmoothFlags;
  return geo;
}

// Rescales a merged crown so it fills the authoritative envelope exactly: max horizontal radius 1 and the vertical
// span mapped to [yMin, yMax] (conifer [0, 1] from crown base to tip; broadleaf [-1, 1] around the crown centre).
// Faceted parts get fresh face normals; smooth parts keep their rounded normals, corrected for the rescale.
function normalizeEnvelope(geo, yMin, yMax) {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const vertexFlags = geo.userData.vertexSmoothFlags || null;
  let maxR = 0, lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    maxR = Math.max(maxR, Math.hypot(pos.getX(i), pos.getZ(i)));
    lo = Math.min(lo, pos.getY(i));
    hi = Math.max(hi, pos.getY(i));
  }
  const sR = maxR > 1e-6 ? 1 / maxR : 1;
  const span = hi - lo > 1e-6 ? hi - lo : 1;
  const sY = (yMax - yMin) / span;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * sR, yMin + (pos.getY(i) - lo) * sY, pos.getZ(i) * sR);
  }
  pos.needsUpdate = true;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), nv = new Vector3();
  // t is the index of the triangle's first VERTEX; parts hold whole triangles, so its flag covers all three vertices.
  for (let t = 0; t < pos.count; t += 3) {
    if (vertexFlags && vertexFlags[t]) {
      for (let k = t; k < t + 3; k++) {
        nv.set(nrm.getX(k) / sR, nrm.getY(k) / sY, nrm.getZ(k) / sR).normalize();
        nrm.setXYZ(k, nv.x, nv.y, nv.z);
      }
    } else {
      a.fromBufferAttribute(pos, t);
      b.fromBufferAttribute(pos, t + 1).sub(a);
      c.fromBufferAttribute(pos, t + 2).sub(a);
      nv.crossVectors(b, c).normalize();
      for (let k = t; k < t + 3; k++) nrm.setXYZ(k, nv.x, nv.y, nv.z);
    }
  }
  nrm.needsUpdate = true;
  delete geo.userData.vertexSmoothFlags;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Lumpy foliage cluster: icosphere displaced along its own radius by fractal value noise. yScale flattens the whole
// cluster (beech shelves, oak lobes); squashBelow flattens only its underside. Radial normals are kept consistent
// with the flattening for smooth-shaded use.
function lumpyBlob(cx, cy, cz, radius, detail, amp, freq, seed, squashBelow, yScale = 1) {
  const geo = new IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const nv = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = fbm3(x * freq + 11.3, y * freq + 5.1, z * freq + 2.7, seed) - 0.5;
    const s = 1 + amp * 2 * n;
    let sy = yScale;
    if (y < 0) sy *= squashBelow;
    pos.setXYZ(i, cx + x * s, cy + y * s * sy, cz + z * s);
    if (nrm) {
      nv.set(nrm.getX(i), nrm.getY(i) / sy, nrm.getZ(i)).normalize();
      nrm.setXYZ(i, nv.x, nv.y, nv.z);
    }
  }
  pos.needsUpdate = true;
  if (nrm) nrm.needsUpdate = true;
  return geo;
}

// Tapered cylinder between two points (bottom radius rA at a, top radius rB at b).
function limbBetween(ax, ay, az, bx, by, bz, rA, rB, segments) {
  const dir = new Vector3(bx - ax, by - ay, bz - az);
  const len = Math.max(1e-4, dir.length());
  dir.divideScalar(len);
  const geo = new CylinderGeometry(rB, rA, len, segments, 1, false);
  geo.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir));
  geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return geo;
}

// ---------------------------------------------------------------------------------------------------------------
// Crown builders. Conifer envelope: y in [0, 1] from crown base to tip, radius <= 1. Broadleaf envelope: y in
// [-1, 1] around the crown centre, radius <= 1. Instances scale them by authoritative crown radius / crown depth.
// ---------------------------------------------------------------------------------------------------------------

const SITKA_PALETTE = Object.freeze({
  under: 0x142a21, inner: 0x1d3c31, mid: 0x2b5a43, tipBlue: 0x5a8f82, tipGreen: 0x4f8752,
});

// Sitka spruce: stacked, irregular, slightly drooping whorl skirts with uneven branch spokes and a thin leader.
export function buildSitkaCrownGeometry(variant) {
  const seed = 101 + variant * 17;
  const P = {
    under: linearColor(SITKA_PALETTE.under),
    inner: linearColor(SITKA_PALETTE.inner),
    mid: linearColor(SITKA_PALETTE.mid),
    tipBlue: linearColor(SITKA_PALETTE.tipBlue),
    tipGreen: linearColor(SITKA_PALETTE.tipGreen),
  };
  const parts = [];
  const tiers = 7 + (variant % 2);
  const radial = 9;
  for (let i = 0; i < tiers; i++) {
    const t0 = 0.05 + (i / tiers) * 0.78;
    const tierH = 0.25 + 0.06 * hashUnit(i, variant, 1, seed);
    const envelope = Math.pow(Math.max(0.02, 1 - t0 / 0.97), 0.9);
    const R = Math.max(0.10, envelope * (0.90 + 0.10 * hashUnit(i, variant, 2, seed)));
    const geo = new ConeGeometry(1, 1, radial, 2, false);
    const pos = geo.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const r = Math.hypot(x, z);
      const tLocal = y + 0.5; // 0 at the skirt rim, 1 at the apex
      if (r < 1e-6) {
        // Base-cap centre is pulled up into the skirt so the underside reads as a hollow whorl, not a flat disc.
        const yy = tLocal < 0.01 ? t0 + tierH * 0.42 : t0 + tierH;
        pos.setXYZ(k, 0, yy, 0);
        continue;
      }
      const column = Math.round(((Math.atan2(z, x) + TWO_PI) % TWO_PI) / (TWO_PI / radial)) % radial;
      const branch = 0.74 + 0.26 * hashUnit(column, i, variant, seed);
      const rimWeight = 1 - tLocal;
      const lenFactor = 1 + (branch - 1) * rimWeight;
      const newR = Math.pow(Math.max(0, 1 - tLocal), 0.78) * R * lenFactor;
      const droop = 0.11 * R * rimWeight * rimWeight * (0.7 + 0.6 * hashUnit(column, i, 3, seed));
      const ux = x / r, uz = z / r;
      pos.setXYZ(k, ux * newR, t0 + tLocal * tierH - droop, uz * newR);
    }
    pos.needsUpdate = true;
    geo.rotateY(hashUnit(i, variant, 4, seed) * TWO_PI);
    const tierShade = 0.82 + 0.18 * (i / Math.max(1, tiers - 1));
    parts.push(finishPart(geo, (x, y, z, nx, ny, nz, out) => {
      const rr = Math.min(1, Math.hypot(x, z) / R);
      lerpColorInto(out, P.inner, P.mid, rr * 1.2);
      const tipBlend = Math.max(0, (rr - 0.62) / 0.38);
      const tip = fbm3(x * 9, y * 9, z * 9, seed + i) > 0.5 ? P.tipBlue : P.tipGreen;
      lerpColorInto(out, out, tip, tipBlend * 0.85);
      if (ny < -0.25) lerpColorInto(out, out, P.under, 0.7);
      const fleck = 0.86 + 0.28 * valueNoise3(x * 23, y * 23, z * 23, seed + 3);
      out.multiplyScalar(tierShade * fleck);
    }, true));
  }
  // Leader shoot.
  const leader = new ConeGeometry(0.05, 0.2, 5, 1, false);
  leader.translate(0, 0.9, 0);
  parts.push(finishPart(leader, (x, y, z, nx, ny, nz, out) => out.copy(P.tipGreen).multiplyScalar(0.9), true));
  return normalizeEnvelope(mergeParts(parts, 'crown-sitka-v' + variant, false), 0, 1);
}

// Broadleaf crowns are authored in a design space whose half-height is BROADLEAF_DESIGN_ASPECT crown radii, i.e. in
// roughly the proportions of a 40-year closed-stand broadleaf (crown depth about 2.4x the crown diameter). Parts look
// round in that space, so after normalizeEnvelope maps the span to [-1, 1] and the instance stretches it back to the
// authoritative crown depth, lobes and cushions keep natural proportions instead of turning into tall pods. Exact
// envelope fidelity (radius = crownRadiusM, span = crownBaseM..heightM) is still enforced by normalizeEnvelope.
const BROADLEAF_DESIGN_ASPECT = 2.4;

const OAK_PALETTE = Object.freeze({
  clusters: Object.freeze([0x56702a, 0x4a6326, 0x627630, 0x6b7a2f]),
  shade: 0x283916, light: 0x95a04a, limb: 0x473c31,
});

// Sessile oak: broad, irregular, rather flat-topped crown of separated, lobed foliage clusters spread across the upper
// crown and out along long lateral limbs, over a short trunk that forks into 3-4 sturdy, kinked primaries. Gaps between
// clusters show the limbs; there is no single tall central mass. Faceted shading keeps the rough, broken oak texture.
export function buildOakCrownGeometry(variant) {
  const A = BROADLEAF_DESIGN_ASPECT;
  const seed = 301 + variant * 31;
  const shade = linearColor(OAK_PALETTE.shade);
  const light = linearColor(OAK_PALETTE.light);
  const limb = linearColor(OAK_PALETTE.limb);
  const parts = [];
  const h = (a, b) => hashUnit(a, variant, b, seed);
  const spin = h(1, 2) * TWO_PI;
  const limbColor = (k) => (x, y, z, nx, ny, nz, out) => out.copy(limb).multiplyScalar(0.74 + 0.32 * valueNoise3(x * 14, y * 5, z * 14, seed + k));

  // Fork: the trunk continues a short way into the crown, then splits into kinked primaries reaching out and up.
  const fork = { x: (h(2, 3) - 0.5) * 0.10, y: -A + 0.62, z: (h(2, 4) - 0.5) * 0.10 };
  parts.push(finishPart(limbBetween(0, -A - 0.05, 0, fork.x, fork.y, fork.z, 0.13, 0.11, 7), limbColor(0), false));
  const primaries = 3 + (variant % 2);
  const ends = [];
  for (let p = 0; p < primaries; p++) {
    const a = spin + (p / primaries) * TWO_PI + (h(p, 5) - 0.5) * 0.6;
    const reach = 0.58 + 0.16 * h(p, 6);
    const end = { x: Math.cos(a) * reach, y: -1.05 + 0.75 * h(p, 7), z: Math.sin(a) * reach };
    // A sideways kink half-way gives a crooked oak limb instead of a straight V-stick.
    const kinkA = a + (h(p, 8) - 0.5) * 1.1;
    const mid = { x: fork.x + Math.cos(kinkA) * reach * 0.45, y: fork.y + (end.y - fork.y) * 0.42, z: fork.z + Math.sin(kinkA) * reach * 0.45 };
    parts.push(finishPart(limbBetween(fork.x, fork.y, fork.z, mid.x, mid.y, mid.z, 0.095, 0.075, 6), limbColor(p + 1), false));
    parts.push(finishPart(limbBetween(mid.x, mid.y, mid.z, end.x, end.y, end.z, 0.075, 0.05, 6), limbColor(p + 11), false));
    ends.push(end);
  }

  // Foliage clusters: a broad upper canopy (flat-ish top ring + mid ring) and a few low lateral clusters at limb tips.
  const clusters = [];
  const topRing = 5 + (variant % 2);
  for (let k = 0; k < topRing; k++) {
    const a = spin + 0.3 + (k / topRing) * TWO_PI + (h(k, 9) - 0.5) * 0.8;
    const d = 0.36 + 0.34 * h(k, 10);
    clusters.push({ x: Math.cos(a) * d, y: A - 0.62 + (h(k, 11) - 0.5) * 0.45, z: Math.sin(a) * d, r: 0.36 + 0.12 * h(k, 12) });
  }
  const midRing = 5;
  for (let k = 0; k < midRing; k++) {
    const a = spin + 1.1 + (k / midRing) * TWO_PI + (h(k, 13) - 0.5) * 0.9;
    const d = 0.52 + 0.26 * h(k, 14);
    clusters.push({ x: Math.cos(a) * d, y: 0.35 + (h(k, 15) - 0.5) * 0.9, z: Math.sin(a) * d, r: 0.32 + 0.12 * h(k, 16) });
  }
  ends.forEach((e, p) => {
    if (p % 2 === 1 && p !== ends.length - 1) return; // not every primary ends in a low cluster: keeps limbs visible
    clusters.push({ x: e.x * 1.12, y: e.y + 0.18, z: e.z * 1.12, r: 0.30 + 0.08 * h(p, 17) });
  });
  clusters.push({ x: (h(3, 18) - 0.5) * 0.3, y: A - 0.42, z: (h(3, 19) - 0.5) * 0.3, r: 0.34 });

  // Secondary limbs from the nearest primary tip up to the underside of each higher cluster.
  for (const c of clusters) {
    let best = ends[0];
    let bestD = Infinity;
    for (const e of ends) {
      const d = Math.hypot(c.x - e.x, c.z - e.z) + Math.abs(c.y - e.y) * 0.3;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (c.y - best.y < 0.15) continue;
    parts.push(finishPart(limbBetween(best.x, best.y, best.z, c.x * 0.85, c.y - c.r * 0.4, c.z * 0.85, 0.05, 0.024, 5), limbColor(31), false));
  }

  clusters.forEach((c, idx) => {
    const base = linearColor(OAK_PALETTE.clusters[(idx + variant) % OAK_PALETTE.clusters.length]);
    const geo = lumpyBlob(c.x, c.y, c.z, c.r, 1, 0.30, 3.6, seed + idx * 13, 0.6, 0.72);
    parts.push(finishPart(geo, (x, y, z, nx, ny, nz, out) => {
      const dy = (y - c.y) / (c.r * 0.72);
      out.copy(base);
      if (dy > 0.15) lerpColorInto(out, out, light, (dy - 0.15) * 0.6);
      if (dy < -0.1) lerpColorInto(out, out, shade, Math.min(1, (-dy - 0.1) * 1.2));
      out.multiplyScalar(0.74 + 0.44 * fbm3(x * 8, y * 8, z * 8, seed + idx));
    }, true));
  });
  return normalizeEnvelope(mergeParts(parts, 'crown-oak-v' + variant, false), -1, 1);
}

const BEECH_PALETTE = Object.freeze({
  shade: 0x557f28, base: 0x86b53c, light: 0xbce26a, branch: 0x85847c,
});

// European beech: one cohesive, dense, rounded dome made of stacked flattened cushion layers of varying width (widest
// in the middle / upper middle, a rounded cap on top) around a continuous inner core, over fine ascending branches,
// in fresh luminous green. Smooth (rounded) shading separates it from the rough, faceted oak.
export function buildBeechCrownGeometry(variant) {
  const A = BROADLEAF_DESIGN_ASPECT;
  const seed = 501 + variant * 23;
  const shade = linearColor(BEECH_PALETTE.shade);
  const base = linearColor(BEECH_PALETTE.base);
  const light = linearColor(BEECH_PALETTE.light);
  const branch = linearColor(BEECH_PALETTE.branch);
  const parts = [];
  const h = (a, b) => hashUnit(a, variant, b, seed);
  const spin = h(2, 3) * TWO_PI;

  // Fine ascending branches (mostly hidden; visible below the lowest cushion layer).
  const nBranch = 6;
  for (let k = 0; k < nBranch; k++) {
    const a = spin + (k / nBranch) * TWO_PI;
    const mx = Math.cos(a) * 0.28, mz = Math.sin(a) * 0.28;
    parts.push(finishPart(limbBetween(0, -A, 0, mx, -A + 0.95, mz, 0.045, 0.024, 5),
      (x, y, z, nx, ny, nz, out) => out.copy(branch), false));
    parts.push(finishPart(limbBetween(mx, -A + 0.95, mz, mx * 1.9, -A + 1.75, mz * 1.9, 0.024, 0.011, 4),
      (x, y, z, nx, ny, nz, out) => out.copy(branch).multiplyScalar(0.92), false));
  }

  const blobs = [];
  // Continuous inner core so the layers read as one crown rather than a stack of separate plates.
  blobs.push({ x: 0, y: 0.15, z: 0, r: 0.55, detail: 1, yScale: (A * 0.72) / 0.55, layer: 0.5, amp: 0.07 });
  const layers = 5 + (variant === 2 ? 1 : 0);
  const yLow = -A + 0.8;
  const yHigh = A - 0.55;
  const step = (yHigh - yLow) / (layers - 1);
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    // Width profile: narrower lowest shelf, widest in the middle / upper middle, tapering into the cap.
    const w = 0.58 + 0.42 * Math.max(0, 1 - Math.pow((t - 0.58) / 0.62, 2)) + (h(i, 4) - 0.5) * 0.08;
    const y = yLow + t * (yHigh - yLow) + (h(i, 5) - 0.5) * 0.1;
    // Each layer is one wide, flattened, softly lumpy disc whose thickness slightly exceeds the layer spacing, so
    // neighbouring shelves overlap into one crown while their darker undersides still show the layering.
    const thick = step * 0.72;
    // Discs are nudged off-centre so the stack reads as an irregular dome rather than concentric rings.
    const off = 0.10 * w;
    const offA = spin + i * 1.7 + h(i, 11) * 2.0;
    blobs.push({ x: Math.cos(offA) * off, y, z: Math.sin(offA) * off, r: 0.86 * w, detail: 2, yScale: thick / (0.86 * w), layer: t, amp: 0.12 });
    // Two or three smaller offset cushions break the disc rim so the edge is irregular rather than a perfect plate.
    const extra = 2 + ((i + variant) % 2);
    const turn = spin + i * 2.39996; // golden-angle offset per layer so the cushions do not line up in columns
    for (let k = 0; k < extra; k++) {
      const a = turn + (k / extra) * TWO_PI + (h(i * 7 + k, 6) - 0.5) * 0.7;
      const d = 0.55 * w;
      const r = 0.42 * w;
      blobs.push({ x: Math.cos(a) * d, y: y + (h(i * 7 + k, 8) - 0.2) * step * 0.35, z: Math.sin(a) * d, r, detail: 1, yScale: (thick * 0.8) / r, layer: t, amp: 0.08 });
    }
  }
  // Rounded cap.
  blobs.push({ x: (h(9, 9) - 0.5) * 0.12, y: A - 0.4, z: (h(9, 10) - 0.5) * 0.12, r: 0.52, detail: 2, yScale: 0.7, layer: 1, amp: 0.08 });

  blobs.forEach((b, idx) => {
    const geo = lumpyBlob(b.x, b.y, b.z, b.r, b.detail, b.amp, 2.4, seed + idx * 7, 0.55, b.yScale);
    const layerLift = 0.90 + 0.12 * b.layer;
    parts.push(finishPart(geo, (x, y, z, nx, ny, nz, out) => {
      const dy = (y - b.y) / (b.r * b.yScale);
      out.copy(base);
      if (dy > 0) lerpColorInto(out, out, light, dy * 0.7);
      // Softly darker undersides on each shelf let the layering read at an angle without hard bands.
      if (dy < -0.15) lerpColorInto(out, out, shade, Math.min(0.7, (-dy - 0.15) * 1.0));
      out.multiplyScalar(layerLift * (0.94 + 0.12 * fbm3(x * 5, y * 2, z * 5, seed + idx)));
    }, false, true));
  });
  return normalizeEnvelope(mergeParts(parts, 'crown-beech-v' + variant, false), -1, 1);
}

// Fallback crowns (Scots pine, Downy birch, Common alder): simple, recognisable clustered silhouettes.
function buildClusterCrown(name, seed, clusterSpecs, palette, amp, yMin, yMax) {
  const shade = linearColor(palette.shade);
  const base = linearColor(palette.base);
  const light = linearColor(palette.light);
  const parts = [];
  clusterSpecs.forEach((c, idx) => {
    const geo = lumpyBlob(c.x, c.y, c.z, c.r, 1, amp, 3.0, seed + idx * 5, c.squash || 0.7);
    parts.push(finishPart(geo, (x, y, z, nx, ny, nz, out) => {
      const dy = (y - c.y) / c.r;
      out.copy(base);
      if (dy > 0.05) lerpColorInto(out, out, light, dy * 0.6);
      if (dy < -0.2) lerpColorInto(out, out, shade, Math.min(1, -dy));
      out.multiplyScalar(0.85 + 0.3 * fbm3(x * 7, y * 7, z * 7, seed + idx));
    }, true));
  });
  return normalizeEnvelope(mergeParts(parts, name, false), yMin, yMax);
}

export function buildPineCrownGeometry() {
  // Flat-topped clumpy crown concentrated in the upper part of the crown depth.
  const specs = [
    { x: 0, y: 0.78, z: 0, r: 0.42, squash: 0.5 },
    { x: 0.45, y: 0.62, z: 0.1, r: 0.34, squash: 0.5 },
    { x: -0.35, y: 0.55, z: 0.3, r: 0.32, squash: 0.5 },
    { x: -0.1, y: 0.45, z: -0.42, r: 0.30, squash: 0.5 },
    { x: 0.25, y: 0.30, z: -0.15, r: 0.26, squash: 0.5 },
  ];
  return buildClusterCrown('crown-pine-v0', 701, specs, { shade: 0x223d26, base: 0x3d6a3c, light: 0x6b9258 }, 0.22, 0, 1);
}

export function buildBirchCrownGeometry() {
  // Narrow, airy, open ovoid.
  const specs = [
    { x: 0, y: 0.45, z: 0, r: 0.42 },
    { x: 0.3, y: 0.05, z: 0.1, r: 0.40 },
    { x: -0.28, y: -0.10, z: -0.12, r: 0.38 },
    { x: 0.05, y: -0.45, z: 0.3, r: 0.34 },
    { x: -0.12, y: -0.35, z: -0.32, r: 0.30 },
  ];
  return buildClusterCrown('crown-birch-v0', 801, specs, { shade: 0x50733a, base: 0x7ea652, light: 0xa8cd78 }, 0.26, -1, 1);
}

export function buildAlderCrownGeometry() {
  // Dark, ovoid-conical crown narrowing to the top.
  const specs = [
    { x: 0, y: -0.55, z: 0, r: 0.55 },
    { x: 0.1, y: -0.05, z: 0.05, r: 0.50 },
    { x: -0.05, y: 0.40, z: -0.05, r: 0.40 },
    { x: 0, y: 0.75, z: 0, r: 0.26 },
    { x: 0.42, y: -0.30, z: -0.2, r: 0.32 },
  ];
  return buildClusterCrown('crown-alder-v0', 901, specs, { shade: 0x24402a, base: 0x3e6a42, light: 0x628f5f }, 0.2, -1, 1);
}

// Crown kinds: builder, number of shape variants, and envelope convention.
const CROWN_KINDS = Object.freeze({
  sitka: Object.freeze({ builder: buildSitkaCrownGeometry, variants: 3, form: 'conifer' }),
  pine: Object.freeze({ builder: buildPineCrownGeometry, variants: 1, form: 'conifer' }),
  oak: Object.freeze({ builder: buildOakCrownGeometry, variants: 3, form: 'broadleaf' }),
  beech: Object.freeze({ builder: buildBeechCrownGeometry, variants: 3, form: 'broadleaf' }),
  birch: Object.freeze({ builder: buildBirchCrownGeometry, variants: 1, form: 'broadleaf' }),
  alder: Object.freeze({ builder: buildAlderCrownGeometry, variants: 1, form: 'broadleaf' }),
});

// ---------------------------------------------------------------------------------------------------------------
// Trunk / deadwood builders (unit trunk: base y=0, top y=1, base radius ~0.5; colours are shading multipliers
// around 1.0 that combine with the per-instance bark tone).
// ---------------------------------------------------------------------------------------------------------------

function displaceTrunk(geo, radiusFn) {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-6) continue;
    const a = Math.atan2(z, x);
    const res = radiusFn(a, y, r);
    pos.setXYZ(i, (x / r) * res.r + (res.dx || 0), y, (z / r) * res.r + (res.dz || 0));
  }
  pos.needsUpdate = true;
  return geo;
}

export function buildSpruceTrunkGeometry() {
  const geo = new CylinderGeometry(0.34, 0.5, 1, 8, 4);
  geo.translate(0, 0.5, 0);
  displaceTrunk(geo, (a, y, r) => ({ r: r * (y < 0.12 ? 1 + 0.32 * Math.pow(1 - y / 0.12, 2) : 1) }));
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const plates = 0.80 + 0.26 * valueNoise3(a * 2.6, y * 16, 0, 41);
    out.setRGB(plates * 1.03, plates, plates * 0.97);
    if (y < 0.05) out.multiplyScalar(0.8);
  }, false)], 'trunk-spruce', false);
}

export function buildOakTrunkGeometry() {
  const geo = new CylinderGeometry(0.36, 0.52, 1, 10, 6);
  geo.translate(0, 0.5, 0);
  displaceTrunk(geo, (a, y, r) => {
    const gnarl = 1 + 0.16 * (fbm3(Math.cos(a) * 1.4, y * 3.5, Math.sin(a) * 1.4, 61) - 0.5) * 2;
    const furrow = 1 - 0.07 * (0.5 + 0.5 * Math.sin(a * 7 + y * 3));
    const flare = y < 0.16 ? 1 + 0.48 * Math.pow(1 - y / 0.16, 2) * (0.65 + 0.35 * Math.cos(a * 5)) : 1;
    return { r: r * gnarl * furrow * flare, dx: 0.10 * Math.sin(y * 2.4 + 0.6), dz: 0.06 * Math.sin(y * 3.1) };
  });
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const furrow = 0.5 + 0.5 * Math.sin(a * 7 + y * 3);
    const v = 0.68 + 0.34 * (1 - furrow) + 0.12 * (valueNoise3(a * 3, y * 20, 0, 63) - 0.5);
    out.setRGB(v, v * 0.98, v * 0.94);
  }, false)], 'trunk-oak', false);
}

export function buildBeechTrunkGeometry() {
  const geo = new CylinderGeometry(0.40, 0.48, 1, 12, 3);
  geo.translate(0, 0.5, 0);
  displaceTrunk(geo, (a, y, r) => ({ r: r * (y < 0.1 ? 1 + 0.38 * Math.pow(1 - y / 0.1, 2) * (0.6 + 0.4 * Math.cos(a * 4)) : 1) }));
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const v = 0.94 + 0.12 * (valueNoise3(a * 2, y * 8, 0, 81) - 0.5);
    out.setRGB(v, v, v * 1.02);
  }, false)], 'trunk-beech', false);
}

export function buildBirchTrunkGeometry() {
  const geo = new CylinderGeometry(0.40, 0.48, 1, 10, 8);
  geo.translate(0, 0.5, 0);
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const band = valueNoise3(a * 3, y * 34, 0, 91) > 0.74 ? 0.42 : 1.0;
    const base = y < 0.08 ? 0.55 : 1.0;
    out.setScalar(band * base);
  }, false)], 'trunk-birch', false);
}

const TRUNK_KINDS = Object.freeze({
  spruce: buildSpruceTrunkGeometry,
  oak: buildOakTrunkGeometry,
  beech: buildBeechTrunkGeometry,
  birch: buildBirchTrunkGeometry,
});

// Standing snag: tapered, weathered, cracked stem with a jagged broken top (bare branches are separate instances).
export function buildSnagGeometry() {
  const radial = 8;
  const geo = new CylinderGeometry(0.22, 0.48, 1, radial, 6);
  geo.translate(0, 0.5, 0);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    let ny = y;
    let nr = r;
    if (r > 1e-6) {
      const a = Math.atan2(z, x);
      nr = r * (1 + 0.10 * (valueNoise3(Math.cos(a) * 2, y * 6, Math.sin(a) * 2, 31) - 0.5) * 2);
      if (y < 0.1) nr *= 1 + 0.3 * Math.pow(1 - y / 0.1, 2);
      if (y > 0.99) {
        const column = Math.round(((a + TWO_PI) % TWO_PI) / (TWO_PI / radial)) % radial;
        ny = 1 - 0.09 * hashUnit(column, 1, 2, 33);
      }
      pos.setXYZ(i, (x / r) * nr, ny, (z / r) * nr);
    } else if (y > 0.99) {
      pos.setXYZ(i, 0, 0.94, 0);
    }
  }
  pos.needsUpdate = true;
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const crack = valueNoise3(a * 4, y * 3, 0, 35) > 0.7 ? 0.6 : 1.0;
    const v = (0.86 + 0.2 * valueNoise3(a * 2, y * 18, 0, 37)) * crack;
    out.setScalar(ny > 0.6 ? v * 1.25 : v);
  }, true)], 'snag', false);
}

// Cut stump body: bark ring with furrows and a small root flare.
export function buildStumpBodyGeometry() {
  const geo = new CylinderGeometry(0.47, 0.56, 1, 12, 2);
  geo.translate(0, 0.5, 0);
  displaceTrunk(geo, (a, y, r) => ({
    r: r * (1 - 0.05 * (0.5 + 0.5 * Math.sin(a * 9))) * (y < 0.3 ? 1 + 0.25 * Math.pow(1 - y / 0.3, 2) * (0.6 + 0.4 * Math.cos(a * 5)) : 1),
  }));
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    const a = Math.atan2(z, x);
    const v = 0.72 + 0.3 * (0.5 - 0.5 * Math.sin(a * 9));
    out.setScalar(v);
  }, false)], 'stump-body', false);
}

// Cut stump top: pale heartwood disc with growth rings, darker pith, a couple of radial checks and a thin bark rim.
export function buildStumpCapGeometry() {
  const segs = 18;
  const rings = [0, 0.08, 0.2, 0.32, 0.45, 0.58, 0.70, 0.80, 0.88, 0.94, 1.0];
  const ringHex = [0x8f6c44, 0xcfac76, 0xd9b985, 0xc8a36d, 0xdcbd88, 0xcaa670, 0xdfc290, 0xe6d2a2, 0xd8bf8c, 0x6c513a, 0x4f3c2b];
  const pos = [];
  const col = [];
  const cA = new Color();
  const check1 = 0.7, check2 = 3.6;
  const ringColor = (ri, a) => {
    cA.copy(linearColor(ringHex[ri]));
    const da = Math.min(Math.abs(a - check1), Math.abs(a - check2));
    if (ri > 0 && ri < rings.length - 2 && da < 0.09) cA.multiplyScalar(0.7);
    return [cA.r, cA.g, cA.b];
  };
  const R = 0.46, H = 0.04;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * TWO_PI, a1 = ((s + 1) / segs) * TWO_PI;
      const r0 = rings[ri] * R, r1 = rings[ri + 1] * R;
      const p00 = [Math.cos(a0) * r0, H, Math.sin(a0) * r0];
      const p01 = [Math.cos(a1) * r0, H, Math.sin(a1) * r0];
      const p10 = [Math.cos(a0) * r1, H, Math.sin(a0) * r1];
      const p11 = [Math.cos(a1) * r1, H, Math.sin(a1) * r1];
      const c0a = ringColor(ri, a0), c0b = ringColor(ri, a1), c1a = ringColor(ri + 1, a0), c1b = ringColor(ri + 1, a1);
      // Counter-clockwise when viewed from +Y so the cap faces up.
      pos.push(...p00, ...p11, ...p10, ...p00, ...p01, ...p11);
      col.push(...c0a, ...c1b, ...c1a, ...c0a, ...c0b, ...c1b);
    }
  }
  // Thin side band so the cap edge never shows a gap against the bark ring.
  const side = new CylinderGeometry(R, R, H, segs, 1, true);
  side.translate(0, H / 2, 0);
  const sidePart = finishPart(side, (x, y, z, nx, ny, nz, out) => out.copy(linearColor(0x4f3c2b)), false);
  const geo = new BufferGeometry();
  const allPos = new Float32Array(pos.length + sidePart.position.length);
  allPos.set(pos, 0);
  allPos.set(sidePart.position, pos.length);
  const allCol = new Float32Array(col.length + sidePart.color.length);
  allCol.set(col, 0);
  allCol.set(sidePart.color, col.length);
  geo.setAttribute('position', new Float32BufferAttribute(allPos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(allCol, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.name = 'stump-cap';
  return geo;
}

// Fallen log along X: narrow tip at +X (East), wide butt at -X (West) - preserved for the bearing contract.
// Weathering: slight irregular swelling, mossy upper surface, darker cracks, pale exposed wood on the ends.
export function buildLogGeometry() {
  const geo = new CylinderGeometry(0.86, 1.0, 1, 9, 6);
  geo.rotateZ(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(y, z);
    if (r < 1e-6) continue;
    const s = 1 + 0.035 * (valueNoise3(x * 6, y * 2, z * 2, 71) - 0.5) * 2;
    pos.setXYZ(i, x, y * s, z * s);
  }
  pos.needsUpdate = true;
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => {
    if (Math.abs(nx) > 0.7) {
      out.setRGB(1.55, 1.42, 1.2); // exposed end grain
      return;
    }
    const crack = valueNoise3(x * 9, y * 1.5, z * 1.5, 73) > 0.72 ? 0.62 : 1.0;
    const v = (0.82 + 0.26 * valueNoise3(x * 14, y * 3, z * 3, 75)) * crack;
    out.setScalar(v);
    const moss = ny > 0.35 ? Math.max(0, valueNoise3(x * 5, y * 3, z * 3, 77) - 0.42) * 2.2 : 0;
    if (moss > 0) {
      out.r *= 1 - 0.35 * Math.min(1, moss);
      out.g *= 1 + 0.25 * Math.min(1, moss);
      out.b *= 1 - 0.45 * Math.min(1, moss);
    }
  }, false)], 'log', false);
}

// Unit tapered branch along +Y from y=0 (radius 1) to y=1 (radius 0.45): bare snag branches and log stubs.
function buildBranchGeometry() {
  const geo = new CylinderGeometry(0.45, 1, 1, 5, 1);
  geo.translate(0, 0.5, 0);
  return mergeParts([finishPart(geo, (x, y, z, nx, ny, nz, out) => out.setScalar(0.85 + 0.2 * y), false)], 'branch', false);
}

// Soft contact shadow disc (RGBA vertex colours): darker under the stem, fading to nothing at the rim.
function buildContactShadowGeometry() {
  const segs = 20;
  const rings = [0, 0.35, 0.7, 1.0];
  const alpha = [0.42, 0.30, 0.12, 0.0];
  const pos = [];
  const col = [];
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * TWO_PI, a1 = ((s + 1) / segs) * TWO_PI;
      const r0 = rings[ri], r1 = rings[ri + 1];
      const p00 = [Math.cos(a0) * r0, 0, Math.sin(a0) * r0];
      const p01 = [Math.cos(a1) * r0, 0, Math.sin(a1) * r0];
      const p10 = [Math.cos(a0) * r1, 0, Math.sin(a0) * r1];
      const p11 = [Math.cos(a1) * r1, 0, Math.sin(a1) * r1];
      const c0 = [0.02, 0.03, 0.01, alpha[ri]];
      const c1 = [0.02, 0.03, 0.01, alpha[ri + 1]];
      pos.push(...p00, ...p11, ...p10, ...p00, ...p01, ...p11);
      col.push(...c0, ...c1, ...c1, ...c0, ...c0, ...c1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 4));
  geo.computeVertexNormals();
  geo.name = 'contact-shadow';
  return geo;
}

// Mark lines (rings and selection frames). Every ring on the stand is one thin line:
// - its centre line sits exactly on the radius it is given (a tree's engine crown radius, or a real measurement such as the
//   0.564 m Spot Clear circle), so the ring is as large as the thing it stands for;
// - its thickness is a fixed number of screen pixels, the same for a sapling and a veteran, at every zoom and in both views.
// The unit geometry therefore holds only the centre line. The vertex shader (thinLineMaterial) widens it in screen space.
export const RING_STROKE_PX = 2;
// Several marks can share one tree. The first is drawn exactly on the crown edge and each further one this many pixels inside
// the one before, so no ring is ever drawn larger than the crown. On a crown only a few pixels across the steps shrink with it
// (RING_STEP_FULL_PX: the on-screen radius from which the full step is used) and stop before they reach the stem.
export const RING_STEP_PX = 4;
export const RING_STEP_FULL_PX = 12;
const RING_SEGMENTS = 96;

// lines: [{ points: [[x, z], ...], dirs: [[dx, dz], ...], stepPx }] on the XZ plane. aLine = direction x, direction z, side
// (-1 / +1); aLineStep = extra pixels inside the radius (only the second line of the double Crop Tree ring uses it).
function lineGeometry(lines, name) {
  const positions = [], aLine = [], aLineStep = [];
  for (const { points, dirs, stepPx = 0 } of lines) {
    for (let i = 0; i + 1 < points.length; i++) {
      for (const [k, side] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) {
        positions.push(points[k][0], 0, points[k][1]);
        aLine.push(dirs[k][0], dirs[k][1], side);
        aLineStep.push(stepPx);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('aLine', new Float32BufferAttribute(aLine, 3));
  geo.setAttribute('aLineStep', new Float32BufferAttribute(aLineStep, 1));
  geo.computeBoundingSphere();
  geo.name = name;
  return geo;
}

// The unit circle as `arcs` equal arcs, each drawn over `fill` of its share (1 arc at fill 1 = a solid ring).
function circleLines(arcs, fill, stepPx = 0) {
  const sub = Math.max(2, Math.ceil((RING_SEGMENTS * fill) / arcs));
  return Array.from({ length: arcs }, (_, i) => {
    const angles = Array.from({ length: sub + 1 }, (__, k) => ((i + (fill * k) / sub) / arcs) * TWO_PI);
    return { points: angles.map((a) => [Math.cos(a), Math.sin(a)]), dirs: angles.map((a) => [-Math.sin(a), Math.cos(a)]), stepPx };
  });
}

// Turns a flat material into a mark-line material. viewportPx is the mount's shared uniform (CSS pixels, set by placeOverlay).
// Each instance's step inside the radius travels in its matrix as 1 + pixels on the unused y scale (composeGroundMarker).
// Call it on the finished material: Material.clone() does not carry onBeforeCompile over.
function thinLineMaterial(material, viewportPx) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLineViewportPx = viewportPx;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLine;
attribute float aLineStep;
uniform vec2 uLineViewportPx;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  mat4 lineMatrix = projectionMatrix * modelViewMatrix;
  float stepPx = aLineStep;
  #ifdef USE_INSTANCING
    lineMatrix = lineMatrix * instanceMatrix;
    stepPx += instanceMatrix[1][1] - 1.0;
  #endif
  vec2 halfPx = 0.5 * uLineViewportPx;
  vec2 along = (lineMatrix * vec4(aLine.x, 0.0, aLine.y, 0.0)).xy * halfPx;
  vec2 across = normalize(vec2(-along.y, along.x) + vec2(1e-9, 0.0));
  float reachPx = dot(across, (lineMatrix * vec4(position, 0.0)).xy * halfPx);
  if (reachPx < 0.0) { across = -across; reachPx = -reachPx; }
  stepPx = min(stepPx * min(1.0, reachPx / ${RING_STEP_FULL_PX.toFixed(1)}), 0.75 * reachPx);
  gl_Position.xy += across * (0.5 * ${RING_STROKE_PX.toFixed(1)} * aLine.z - stepPx) / halfPx * gl_Position.w;
}`);
  };
  material.customProgramCacheKey = () => 'ccf-thin-line';
  material.userData.lineWidthPx = RING_STROKE_PX;
  return material;
}

// Procedural forest-floor texture (grass, moss, needle/leaf litter, twigs) drawn on an offscreen canvas at runtime.
// Tileable: every stroke near an edge is repeated on the opposite edge. Returns null outside a browser.
export function createForestFloorTexture() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let s = 0x2f6b3a1d;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const wrapped = (x, y, r, draw) => {
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const px = x + dx, py = y + dy;
        if (px + r >= 0 && px - r <= size && py + r >= 0 && py - r <= size) draw(px, py);
      }
    }
  };

  ctx.fillStyle = '#3d4a2a';
  ctx.fillRect(0, 0, size, size);

  // Large soft patches: moss cushions, litter drifts, darker damp hollows.
  const patchColors = ['rgba(78,104,46,0.30)', 'rgba(96,78,48,0.30)', 'rgba(40,52,30,0.30)', 'rgba(88,112,52,0.24)'];
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size, y = rnd() * size, r = 28 + rnd() * 70;
    const c = pick(patchColors);
    wrapped(x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  // Mid-scale blobs: moss, leaf litter, bare soil.
  const blobColors = ['#4a6a2e', '#55743a', '#3f5a28', '#6a5636', '#5b4930', '#77643f', '#33402a', '#5f7a36'];
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * size, y = rnd() * size, r = 1.2 + rnd() * 3.8;
    ctx.globalAlpha = 0.35 + rnd() * 0.5;
    ctx.fillStyle = pick(blobColors);
    wrapped(x, y, r * 1.6, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r * (0.8 + rnd() * 0.8), r, rnd() * Math.PI, 0, TWO_PI);
      ctx.fill();
    });
  }
  // Needles and twigs.
  const twigColors = ['#7a5f3c', '#5e4a30', '#8b7149', '#4a3b27'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * size, y = rnd() * size, len = 3 + rnd() * 8, a = rnd() * Math.PI;
    ctx.globalAlpha = 0.45 + rnd() * 0.4;
    ctx.strokeStyle = pick(twigColors);
    ctx.lineWidth = rnd() < 0.85 ? 0.8 : 1.6;
    wrapped(x, y, len, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      ctx.stroke();
    });
  }
  // Grass tufts.
  const grassColors = ['#6f8b3c', '#7f9a46', '#5d7a31', '#8aa452'];
  for (let i = 0; i < 700; i++) {
    const x = rnd() * size, y = rnd() * size;
    ctx.strokeStyle = pick(grassColors);
    ctx.globalAlpha = 0.5 + rnd() * 0.4;
    ctx.lineWidth = 0.9;
    const blades = 3 + Math.floor(rnd() * 4);
    wrapped(x, y, 8, (px, py) => {
      for (let b = 0; b < blades; b++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * 1.3;
        const len = 3 + rnd() * 5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
        ctx.stroke();
      }
    });
  }
  // Light specks (dry leaves, sun flecks).
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * size, y = rnd() * size;
    ctx.globalAlpha = 0.25 + rnd() * 0.4;
    ctx.fillStyle = rnd() < 0.5 ? '#a08a5a' : '#9db46a';
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;

  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.name = 'forest-floor';
  return tex;
}

// ---------------------------------------------------------------------------------------------------------------
// Management graphics toolkit (spec multi-2d-view25d-management-graphics-v1, MG-01..MG-13).
// Presentation only (D-020): every centre, radius, list and state is read from the MapFrame. JS adds projection,
// tessellation, presentation alpha and screen placement of symbols; it never decides spacing, competition, expiry,
// eligibility or money. The constants below are display choices, not gameplay parameters.
// ---------------------------------------------------------------------------------------------------------------

export const MG_COLOURS = Object.freeze({
  cropGold: 0xf5d57a, // MG-01 soft gold (same tone as the 2D spacing ring and Crop Tree ring)
  pendingAmber: 0xedc774, // MG-05 pending Work Plan
  approvedBlue: 0x88c5e8, // MG-05 approved Work Plan
  bracketWhite: 0xffffff, // MG-04 inspected tree
  neutral: 0xdfe6ea, // MG-03 unselected competitor
  draftOrange: 0xf2ad76, // local Fell draft (not yet in the plan)
  previewBlue: 0x91c6fa, // Plant / Spot Clear placement preview
  candidateAmber: 0xffc23d, // "Show Crop Candidates" ring (bright amber/gold, warmer than the retained Crop gold; Wave 2 brighter)
  habitatGreen: 0x5fe08a, // the designated Habitat Tree's double ring and H (bright: the old forest green was lost on dark crowns)
  candidateHabitatGreen: 0x7be89a, // "Show Habitat Candidates" dashed ring (bright green, readable over dark crowns; Wave 2)
});
// Extend Treatment preview rings (read-only engine proposal on the target racks; display choices only). Each hue is kept
// apart from every Work Plan, Crop / Habitat mark and candidate colour above: cyan for a proposed Crop Tree, violet for a
// proposed Habitat Tree and coral red for a proposed felling. multi.css uses the same three colours for the panel key.
export const EXTEND_PREVIEW_COLOURS = Object.freeze({
  crop: 0x2fd3e6,
  habitat: 0xb47cff,
  removal: 0xff5c4d,
});
// MG-01: stroke strengths for ordinary and selected Crop Trees. A thin line needs more strength than the old wide band (0.46).
export const CROP_RING_SOFT_OPACITY = 0.98;
export const CROP_RING_SELECTED_OPACITY = 1.0;
// MG-02: the teaching ring radius (spec A-05). Guidance only: the lower end of the owner's 10-12 m rule of thumb, never an
// eligibility test. The stand view no longer draws this ring (Wave 2, 2026-12-11); the value stays for diagnostics/tests.
export const CROP_SPACING_RING_M = 10;
// MG-07: ruler tick spacing in engine world metres (minor 5 m, labelled major 10 m), as in the 2D ruler.
export const RULER_STEP_M = 5;
// MG-06: presentation alpha of crowns while "Reduce crown opacity" is on (inspection aid, not a gameplay value).
export const CROWN_INSPECT_OPACITY = 0.36;
// Canopy-height marks (owner Option 1, CCF-2D-25D-CANOPY-20261202): every tree-level management mark floats this far above
// its tree's authoritative crown apex, groundY + heightM (the drawn crowns, procedural and asset, end exactly there), so
// opaque crowns never hide it. SPACING_RING_CLEARANCE_M was the 10 m spacing ring's lift (ring removed in Wave 2; kept in the
// canopy diagnostics). Presentation offsets only; no tree, sapling or simulation value changes.
export const OVERHEAD_CLEARANCE_M = 0.5;
export const SPACING_RING_CLEARANCE_M = 0.65;
// Competitor connector arcs: polyline samples per link (the arc clears every living crown apex it passes over), and the
// small arch added on top of the local crown envelope so a link over level canopy still reads as an arc.
const LINK_ARC_SAMPLES = 24;
export const LINK_ARC_RISE_M = 0.6;
// Selection shading tiers (CCF-2D-25D-SELECTION-20261202). Display-only instance-colour multipliers for standing living
// crowns and trunks: the clicked (focal) tree is lifted well above its base shade as soon as it is selected, Crop Tree or
// not; the engine-listed competitors of the current competition reading get a softer warm-muted tint that steps down from
// the focal tree; every other tree in the active rack keeps the existing 0.52 dim while a reading is shown (1.0 otherwise).
// The luminance order focal > competitor > other also holds in greyscale. No tree, plan or simulation value changes.
export const SELECTION_FOCAL_SHADE = 2.0;
export const SELECTION_COMPETITOR_SHADE = 0.78;
export const SELECTION_COMPETITOR_WARMTH = Object.freeze([1.0, 0.9, 0.7]);
export const SELECTION_OTHER_DIM = 0.52;

// Upper concave hull of the points (xs[i], ys[i]) (xs ascending), evaluated back at every xs[i]. The result is >= ys[i] at
// every sample, concave (arch-shaped) and never higher than max(ys): a bounded envelope for the competitor arcs.
export function upperConcaveHull(xs, ys) {
  const hull = [];
  for (let i = 0; i < xs.length; i++) {
    // Drop the last hull point while it lies on or below the chord from the one before it to the new point.
    while (hull.length >= 2) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      const cross = (xs[b] - xs[a]) * (ys[i] - ys[a]) - (ys[b] - ys[a]) * (xs[i] - xs[a]);
      if (cross >= 0) hull.pop();
      else break;
    }
    hull.push(i);
  }
  const out = new Array(xs.length);
  for (let k = 0; k + 1 < hull.length; k++) {
    const a = hull[k], b = hull[k + 1];
    for (let i = a; i <= b; i++) out[i] = b === a ? ys[a] : ys[a] + (ys[b] - ys[a]) * ((xs[i] - xs[a]) / (xs[b] - xs[a]));
  }
  if (hull.length === 1) out[0] = ys[0];
  return out;
}
// MG-10: drawn size of a tree shelter tube (presentation; the engine supplies position and active/expired state only).
const SHELTER_TUBE_RADIUS_M = 0.1;
const SHELTER_TUBE_HEIGHT_M = 1.2;
const SHELTER_BROKEN_HEIGHT_M = 0.72;

// Vertical ground projection for a flat unit marker drawn in the XZ plane: horizontal footprint is exact (a 10 m radius stays
// 10 m in map metres), height follows the rack's authoritative ground fit. gx / gz are the ground plane's dY/dX and dY/dZ in
// scene space, read from the sampler normal; they are 0 on flat racks.
export function groundShearOf(sampler) {
  const n = sampler && sampler.normal ? sampler.normal : UP;
  const ny = Math.abs(n.y) > 1e-6 ? n.y : 1;
  return { gx: -n.x / ny, gz: -n.z / ny };
}

// M = T(x, y, z) * Shear(gx, gz) * S(r, 1 + insetPx, r). Flat marks have no height, so the y scale never moves a vertex; the
// mark-line shader reads the line's step inside the radius (screen pixels) from it.
export function composeGroundMarker(m, x, y, z, r, shear, insetPx = 0) {
  const sh = shear || { gx: 0, gz: 0 };
  m.set(
    r, 0, 0, x,
    sh.gx * r, 1 + insetPx, sh.gz * r, y,
    0, 0, r, z,
    0, 0, 0, 1);
  return m;
}

function geometryFromPositions(positions, name) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.name = name;
  return geo;
}

// MG-04 white corner brackets around the unit square [-1, 1]: four L shapes, arm 0.42.
function buildUnitBracketsGeometry() {
  const lines = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      lines.push({ points: [[sx, sz], [sx * 0.58, sz]], dirs: [[1, 0], [1, 0]] }, { points: [[sx, sz], [sx, sz * 0.58]], dirs: [[0, 1], [0, 1]] });
    }
  }
  return lineGeometry(lines, 'mg-brackets');
}

// MG-10 expired-shelter ground X: two crossing bars across the unit disc.
function buildUnitXGeometry() {
  const w = 0.14;
  const positions = [];
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const c = Math.cos(a), s = Math.sin(a);
    const px = -s * w, pz = c * w; // perpendicular half-width
    const ax = -c, az = -s, bx = c, bz = s;
    positions.push(ax + px, 0, az + pz, bx + px, 0, bz + pz, bx - px, 0, bz - pz, ax + px, 0, az + pz, bx - px, 0, bz - pz, ax - px, 0, az - pz);
  }
  return geometryFromPositions(positions, 'mg-x');
}

// MG-09 Spot Clear bare-ground disk (RGBA): opaque soil out to 0.9 r, softening to the exact supplied radius.
function buildUnitSoilDiskGeometry() {
  const segs = 36;
  const rings = [0, 0.6, 0.9, 1.0];
  const alpha = [0.94, 0.92, 0.85, 0.6];
  // Dark raked soil at the centre, slightly paler towards the rim (sRGB hex converted to the linear working space).
  const soil = [0x3f2f20, 0x44331f, 0x4f3c27, 0x5b4630].map((hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; });
  const pos = [];
  const col = [];
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * TWO_PI, a1 = ((s + 1) / segs) * TWO_PI;
      const r0 = rings[ri], r1 = rings[ri + 1];
      const c0 = [...soil[ri], alpha[ri]];
      const c1 = [...soil[ri + 1], alpha[ri + 1]];
      pos.push(Math.cos(a0) * r0, 0, Math.sin(a0) * r0, Math.cos(a1) * r1, 0, Math.sin(a1) * r1, Math.cos(a0) * r1, 0, Math.sin(a0) * r1,
        Math.cos(a0) * r0, 0, Math.sin(a0) * r0, Math.cos(a1) * r0, 0, Math.sin(a1) * r0, Math.cos(a1) * r1, 0, Math.sin(a1) * r1);
      col.push(...c0, ...c1, ...c1, ...c0, ...c0, ...c1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 4));
  geo.computeVertexNormals();
  geo.name = 'mg-soil-disk';
  return geo;
}

// MG-10 shelter tube (open cylinder, base y = 0, top y = 1) and the broken, weathered version with a jagged torn top.
function buildUnitTubeGeometry(broken) {
  const geo = new CylinderGeometry(1, 1, 1, 14, broken ? 3 : 1, true);
  geo.translate(0, 0.5, 0);
  if (broken) {
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < 0.99) continue;
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const k = Math.round(((a + TWO_PI) % TWO_PI) / (TWO_PI / 14)) % 14;
      pos.setY(i, 1 - 0.42 * hashUnit(k, 3, 7, 41)); // torn rim (display hash only)
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  geo.name = broken ? 'mg-tube-broken' : 'mg-tube';
  return geo;
}

// Billboard symbols (MG-01 C, MG-05 Fell/Prune state pills, MG-07 ruler labels, MG-10 expired shelter tag): one shared canvas atlas per mount, drawn at
// 2x for crisp text. Symbols are screen-facing and keep a constant CSS-pixel size at every zoom and viewport.
const BADGE_ATLAS_SIZE = 1024;
const BADGE_SCALE = 2;
const BADGE_FONT = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function drawClockGlyph(ctx, cx, cy, r, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5 * BADGE_SCALE;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TWO_PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.62);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.5, cy + r * 0.22);
  ctx.stroke();
}

function drawCheckGlyph(ctx, cx, cy, r, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.1 * BADGE_SCALE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.85, cy + r * 0.05);
  ctx.lineTo(cx - r * 0.2, cy + r * 0.68);
  ctx.lineTo(cx + r * 0.9, cy - r * 0.62);
  ctx.stroke();
}

function drawPlusGlyph(ctx, cx, cy, r, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2 * BADGE_SCALE;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.75, cy);
  ctx.lineTo(cx + r * 0.75, cy);
  ctx.moveTo(cx, cy - r * 0.75);
  ctx.lineTo(cx, cy + r * 0.75);
  ctx.stroke();
}

// Tile recipes. Keys: 'crop', 'habitat', 'fell:pending|approved|draft', 'prune:pending|approved', 'ruler:<text>', 'shelter:expired'.
function badgeTileSpec(key) {
  if (key === 'crop') return { kind: 'crop', letter: 'C', rim: '#f5d57a', w: 22, h: 22 };
  if (key === 'habitat') return { kind: 'crop', letter: 'H', rim: '#5fe08a', w: 22, h: 22 };
  if (key === 'shelter:expired') return { kind: 'shelter', word: 'Expired', w: 24 + Math.ceil(7 * 7.2) + 8, h: 20 };
  if (key.startsWith('ruler:')) {
    const text = key.slice(6);
    return { kind: 'ruler', text, w: Math.ceil(text.length * 6.4 + 10), h: 15 };
  }
  const [action, state] = key.split(':');
  const word = action === 'prune' ? 'Prune' : 'Fell';
  return { kind: 'state', action, state, word, w: 24 + Math.ceil(word.length * 7.2) + 8, h: 20 };
}

function drawBadgeTile(ctx, x, y, spec) {
  const S = BADGE_SCALE;
  const w = spec.w * S, h = spec.h * S;
  ctx.save();
  ctx.translate(x, y);
  if (spec.kind === 'crop') {
    // Dark disc, soft-gold rim and a white C: the 2D Crop Tree symbol (#ccf-crop-ring) in compact form. A designated Habitat
    // Tree has the same disc with a green rim and an H.
    ctx.fillStyle = 'rgba(16, 22, 18, 0.92)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 1.5 * S, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = spec.rim;
    ctx.lineWidth = 2 * S;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + 13 * S + 'px ' + BADGE_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.letter, w / 2, h / 2 + 0.5 * S);
  } else if (spec.kind === 'ruler') {
    ctx.fillStyle = 'rgba(8, 16, 26, 0.80)';
    ctx.beginPath();
    ctx.roundRect(0.5 * S, 0.5 * S, w - S, h - S, 3 * S);
    ctx.fill();
    ctx.fillStyle = '#e3ebf1';
    ctx.font = '600 ' + 10.5 * S + 'px ' + BADGE_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.text, w / 2, h / 2 + 0.5 * S);
  } else if (spec.kind === 'shelter') {
    // MG-10 expired tree shelter: square-cornered tag (work-plan pills are rounded) with a bold white X; shape and the
    // word carry the state, so it reads without colour.
    ctx.fillStyle = 'rgba(22, 22, 22, 0.94)';
    ctx.beginPath();
    ctx.roundRect(1 * S, 1 * S, w - 2 * S, h - 2 * S, 2 * S);
    ctx.fill();
    ctx.strokeStyle = '#d6d1c8';
    ctx.lineWidth = 1.6 * S;
    ctx.stroke();
    const gx = 12 * S, gy = h / 2, gr = 4.6 * S;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx - gr, gy - gr);
    ctx.lineTo(gx + gr, gy + gr);
    ctx.moveTo(gx + gr, gy - gr);
    ctx.lineTo(gx - gr, gy + gr);
    ctx.stroke();
    ctx.fillStyle = '#f2f0ea';
    ctx.font = '650 ' + 11.5 * S + 'px ' + BADGE_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.word, 21 * S, h / 2 + 0.5 * S);
  } else {
    // State pill: dark body, border and glyph carry the state without colour (dashed + clock = pending, solid + check =
    // approved, dotted + plus = local draft); the word names the action (Fell / Prune).
    const colour = spec.state === 'approved' ? '#88c5e8' : spec.state === 'draft' ? '#f2ad76' : '#edc774';
    ctx.fillStyle = 'rgba(10, 18, 28, 0.92)';
    ctx.beginPath();
    ctx.roundRect(1 * S, 1 * S, w - 2 * S, h - 2 * S, (h - 2 * S) / 2);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.6 * S;
    ctx.setLineDash(spec.state === 'pending' ? [3.5 * S, 2.5 * S] : spec.state === 'draft' ? [1.2 * S, 2.2 * S] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    const gx = 12 * S, gy = h / 2, gr = 5.4 * S;
    if (spec.state === 'approved') drawCheckGlyph(ctx, gx, gy, gr, colour);
    else if (spec.state === 'draft') drawPlusGlyph(ctx, gx, gy, gr, colour);
    else drawClockGlyph(ctx, gx, gy, gr, colour);
    ctx.fillStyle = '#f4ecd2';
    ctx.font = '650 ' + 11.5 * S + 'px ' + BADGE_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.word, 21 * S, h / 2 + 0.5 * S);
  }
  ctx.restore();
}

// Shelf-packed atlas; tiles are drawn on first use and kept for the mount. Returns null outside a browser (Node tests).
export function createBadgeAtlas() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = BADGE_ATLAS_SIZE;
  canvas.height = BADGE_ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.roundRect !== 'function') return null;
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace; // drawn sRGB values are written straight to the sRGB canvas by the billboard shader
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.name = 'mg-badge-atlas';
  const tiles = new Map();
  let cx = 0, cy = 0, rowH = 0;
  let full = false;
  return {
    texture: tex,
    tiles,
    tile(key) {
      let t = tiles.get(key);
      if (t) return t;
      if (full) return null;
      const spec = badgeTileSpec(key);
      const pw = spec.w * BADGE_SCALE + 4, ph = spec.h * BADGE_SCALE + 4;
      if (cx + pw > BADGE_ATLAS_SIZE) { cx = 0; cy += rowH; rowH = 0; }
      if (cy + ph > BADGE_ATLAS_SIZE) { full = true; return null; }
      drawBadgeTile(ctx, cx + 2, cy + 2, spec);
      const S = BADGE_ATLAS_SIZE;
      t = Object.freeze({
        key, w: spec.w, h: spec.h,
        u0: (cx + 2) / S, u1: (cx + 2 + spec.w * BADGE_SCALE) / S,
        // CanvasTexture uploads with flipY: canvas row y maps to v = 1 - y / S.
        v0: 1 - (cy + 2 + spec.h * BADGE_SCALE) / S, v1: 1 - (cy + 2) / S,
      });
      tiles.set(key, t);
      cx += pw;
      rowH = Math.max(rowH, ph);
      tex.needsUpdate = true;
      return t;
    },
    dispose() { tex.dispose(); tiles.clear(); },
  };
}

// Screen-facing, constant-pixel-size billboards: one instanced quad per symbol, anchored at a world point and shifted by a
// per-instance pixel offset that the CPU placement pass (placeBillboards) chooses each frame. Visibility is decided whole
// on the CPU (never half a badge cut by a trunk): a tree symbol is shown only where no other tree's authoritative crown
// envelope lies between it and the camera (MG-06: occluded badges are not exposed), so the quad itself is drawn on top.
const BILLBOARD_VERTEX = `
attribute vec4 aTile;
attribute vec2 aSizePx;
attribute vec3 aOffsetPx; // x, y (CSS px, y up), visible (0/1)
uniform vec2 uViewportPx;
varying vec2 vUv;
varying float vVisible;
void main() {
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 px = position.xy * aSizePx + aOffsetPx.xy;
  clip.xy += px * 2.0 / uViewportPx * clip.w;
  gl_Position = clip;
  vUv = vec2(mix(aTile.x, aTile.z, uv.x), mix(aTile.y, aTile.w, uv.y));
  vVisible = aOffsetPx.z;
}`;
const BILLBOARD_FRAGMENT = `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vVisible;
void main() {
  if (vVisible < 0.5) discard;
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.03) discard;
  gl_FragColor = c;
}`;

export function createBillboardMaterial(atlas) {
  const mat = new ShaderMaterial({
    uniforms: {
      uMap: { value: atlas ? atlas.texture : null },
      uViewportPx: { value: new Vector2(1280, 720) },
    },
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: BILLBOARD_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  mat.name = 'mg-billboard';
  return mat;
}

// MG-08 undergrowth patterns (bramble: dark thorny cross-stems; bracken: pale feathered fronds), tileable, white-on-clear
// strokes tinted by the material so the engine-supplied cover drives only the alpha. Returns null outside a browser.
function createUndergrowthPatternTexture(kind) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.lineCap = 'round';
  // Faint base fill so the supplied cover reads as a tinted patch; the strokes carry the pattern difference.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(0, 0, size, size);
  const wrap = (draw) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy); };
  if (kind === 'bramble') {
    // Arching diagonal stems with short thorn ticks, crossing at two angles (reads as a tangle, not a stripe).
    ctx.strokeStyle = '#ffffff';
    for (const [a, n] of [[0.62, 5], [-0.48, 4]]) {
      for (let i = 0; i < n; i++) {
        const off = (i + 0.5) * (size / n);
        wrap((dx, dy) => {
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          const x0 = -size * 0.2 + dx, y0 = off + dy;
          const x1 = size * 1.2 + dx, y1 = off + dy + Math.tan(a) * size * 1.4;
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - 10, x1, y1);
          ctx.stroke();
          ctx.lineWidth = 1.8;
          for (let k = 0; k < 9; k++) {
            const t = k / 9;
            const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - 10 * 4 * t * (1 - t);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 4, y - 5);
            ctx.stroke();
          }
        });
      }
    }
  } else {
    // Bracken: upright feathered fronds (central rachis + paired pinnae), lighter and more open than bramble.
    ctx.strokeStyle = '#ffffff';
    const fronds = [[22, 18], [74, 10], [48, 70], [104, 64], [10, 92]];
    for (const [fx, fy] of fronds) {
      wrap((dx, dy) => {
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx + dx, fy + dy + 40);
        ctx.lineTo(fx + dx + 6, fy + dy);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 7; k++) {
          const t = k / 7;
          const x = fx + dx + 6 * t, y = fy + dy + 40 - 40 * t;
          const len = 13 * (1 - t * 0.7);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - len, y - len * 0.45);
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y - len * 0.45);
          ctx.stroke();
        }
      });
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = 'mg-undergrowth-' + kind;
  return tex;
}

// MG-08 supplied moisture tints. Unknown classes are not drawn (never guessed).
const MOISTURE_TINTS = Object.freeze({
  StagnantPoorBog: [0x7d6038, 0.40],
  WetMovingAlluvial: [0x397ca0, 0.32],
  SeasonallyWetAerated: [0x4f8f86, 0.28],
  FreshMoistMineral: [0x5f8f55, 0.15],
  DryFreeDraining: [0xa08a4d, 0.24],
});
const MOISTURE_ZONE_TINTS = Object.freeze({
  DryFreeDraining: [0xc9a35a, 0.14],
  FreshMoistMineral: [0x3f8f8a, 0.14],
  WetMovingAlluvial: [0x2f6f9c, 0.18],
});

function meanVertexColorHex(geo) {
  const col = geo.getAttribute('color');
  if (!col) return null;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < col.count; i++) {
    r += col.getX(i);
    g += col.getY(i);
    b += col.getZ(i);
  }
  const c = new Color(r / col.count, g / col.count, b / col.count);
  return '#' + c.getHexString();
}

// The same keys as `specs`, each value built by build(spec, key) on its first read. `made` holds the values built so far.
function lazyTable(specs, build) {
  const table = {};
  const made = {};
  for (const [key, spec] of Object.entries(specs)) {
    Object.defineProperty(table, key, { enumerable: true, get: () => (made[key] ??= build(spec, key)) });
  }
  return { table, made };
}

// The same world coordinates feed both the flat floor and the detailed terrain skin.
// Keep their lighting, shadows and the moss shader. Only their surface colour changes.
function groundBackdrop() {
  const originals = new Map();
  const uniforms = {
    backdropMap: { value: null }, backdropAlpha: { value: 0 },
    backdropRect: { value: new Vector4() }, backdropTop: { value: new Vector4() }, backdropBottom: { value: new Vector4() },
  };
  function attach(key, material) {
    if (!uniforms.backdropMap.value || !/^ground(?:-relief)?:/.test(key) || originals.has(material)) return;
    const { onBeforeCompile, customProgramCacheKey } = material;
    const cacheKey = material.customProgramCacheKey();
    originals.set(material, { onBeforeCompile, customProgramCacheKey });
    material.customProgramCacheKey = () => cacheKey + '-backdrop';
    material.onBeforeCompile = function (shader, renderer) {
      onBeforeCompile.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = 'varying vec2 standMetres;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nstandMetres = vec2(position.x, -position.z);');
      shader.fragmentShader = `
        varying vec2 standMetres;
        uniform vec4 backdropRect, backdropTop, backdropBottom;
        uniform sampler2D backdropMap;
        uniform float backdropAlpha;
      ` + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 st = (standMetres - backdropRect.xy) / backdropRect.zw;
        vec2 topUv = mix(backdropTop.xy, backdropTop.zw, st.x);
        vec2 bottomUv = mix(backdropBottom.xy, backdropBottom.zw, st.x);
        vec4 photo = texture2D(backdropMap, mix(bottomUv, topUv, st.y));
        if (all(greaterThanEqual(st, vec2(0.0))) && all(lessThanEqual(st, vec2(1.0)))) {
          diffuseColor.rgb = mix(diffuseColor.rgb, photo.rgb, photo.a * backdropAlpha);
        }
      `);
    };
    material.needsUpdate = true;
  }
  function set(snapshot, opacity, materials) {
    const current = uniforms.backdropMap;
    uniforms.backdropAlpha.value = opacity;
    if (snapshot && current.value?.image === snapshot.image) return;
    current.value?.dispose();
    current.value = null;
    if (!snapshot) {
      for (const [material, original] of originals) {
        Object.assign(material, original);
        material.needsUpdate = true;
      }
      originals.clear();
      return;
    }
    const { image, corners: [nw, ne, se, sw], bounds: b } = snapshot;
    current.value = new CanvasTexture(image);
    current.value.colorSpace = SRGBColorSpace;
    uniforms.backdropRect.value.set(b.minXM, b.minZM, b.maxXM - b.minXM, b.maxZM - b.minZM);
    uniforms.backdropTop.value.set(...nw, ...ne);
    uniforms.backdropBottom.value.set(...sw, ...se);
    for (const [key, material] of materials) attach(key, material);
  }
  return { set, attach };
}

// Shared unit geometries + materials owned by the renderer for its mount lifetime.
export function createSharedPrimitives() {
  // The procedural crowns take the longest of these shapes to build. A stand uses only a few kinds (most of them just as pick
  // proxies), so each kind is built when a stand first needs it.
  const { table: crownGeometries, made: madeCrowns } = lazyTable(CROWN_KINDS, (spec) =>
    Array.from({ length: spec.variants }, (_, v) => spec.builder(v)));
  const { table: crownCatalog } = lazyTable(CROWN_KINDS, (spec, kind) => {
    const variants = crownGeometries[kind];
    return Object.freeze({
      kind,
      form: spec.form,
      builder: spec.builder.name,
      variants: variants.length,
      trianglesPerVariant: variants.map((g) => g.getAttribute('position').count / 3),
      meanColorHex: meanVertexColorHex(variants[0]),
    });
  });
  const trunkGeometries = {};
  const trunkCatalog = {};
  for (const [kind, builder] of Object.entries(TRUNK_KINDS)) {
    trunkGeometries[kind] = builder();
    trunkCatalog[kind] = Object.freeze({ kind, builder: builder.name, triangles: trunkGeometries[kind].getAttribute('position').count / 3 });
  }

  const unitSapling = new ConeGeometry(0.75, 1, 7, 1);
  unitSapling.translate(0, 0.5, 0);

  const unitCollar = new CylinderGeometry(1.18, 1.18, 0.42, 14, 1, true);
  unitCollar.translate(0, 0.21, 0);

  const geometries = {
    unitFormCrown: new IcosahedronGeometry(1, 2),
    unitSnag: buildSnagGeometry(),
    unitStumpBody: buildStumpBodyGeometry(),
    unitStumpCap: buildStumpCapGeometry(),
    unitLog: buildLogGeometry(),
    unitBranch: buildBranchGeometry(),
    unitSapling,
    // Mark lines: solid, dashed (12 arcs) and dotted (20 short arcs, distinct from the dashed ring in greyscale) rings.
    unitRing: lineGeometry(circleLines(1, 1), 'mg-ring'),
    unitDashedRing: lineGeometry(circleLines(12, 0.58), 'mg-dashed-ring'),
    unitDottedRing: lineGeometry(circleLines(20, 0.4), 'mg-dotted-ring'),
    unitCollar,
    unitContactShadow: buildContactShadowGeometry(),
    unitCandidateRing: lineGeometry(circleLines(1, 1), 'mg-candidate-ring'),
    // MG-01 retained Crop Tree: a double ring (as in the Map Key), so it never reads as the single amber Crop candidate ring.
    unitCropRing: lineGeometry([...circleLines(1, 1), ...circleLines(1, 1, RING_STEP_PX)], 'mg-crop-ring'),
    // Management graphics (MG-01..MG-10): shared unit shapes, instanced per build.
    unitRemovalRing: lineGeometry(circleLines(1, 1), 'mg-removal-ring'),
    unitBrackets: buildUnitBracketsGeometry(),
    unitX: buildUnitXGeometry(),
    unitSoilDisk: buildUnitSoilDiskGeometry(),
    unitTube: buildUnitTubeGeometry(false),
    unitBrokenTube: buildUnitTubeGeometry(true),
    unitStake: (() => { const g = new CylinderGeometry(1, 1, 1, 6, 1); g.translate(0, 0.5, 0); g.name = 'mg-stake'; return g; })(),
  };

  // Realistic asset resources (geometry decoded synchronously; textures may still be decoding in the browser).
  const assets = createAssetPrimitives();
  // Countryside surround hedgerow tree primitives (Spring Hawthorn + shared oak/beech geometries & textures). Optional:
  // a decode or texture failure only disables realistic hedgerow trees (surround keeps its stylised broadleaf fallback).
  let hedgerow = createHedgerowPrimitives(assets);
  // Hedgerow Foundation bank primitives (sod bank + shrub kit, generated HEDGEBANK block). Optional and independent: a decode
  // or texture failure only leaves the banks undrawn (stand, surround and hedgerow trees unaffected).
  let hedgebank = createHedgebankPrimitives(assets);
  // Walking path / gravel forest road pack (paths-road.js): its own payload, materials, textures and readiness. A decode
  // failure only makes the layer absent ('unavailable'); trees, ground and the rack strip are unaffected.
  let pathsRoad = createPathsRoadAssets();
  // The procedural canvas floor is only drawn when the supplied forest-floor texture is not available (yet).
  let proceduralGroundTexture = null;

  const crownMaterials = {};
  for (const kind of Object.keys(CROWN_KINDS)) {
    crownMaterials[kind] = new MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    crownMaterials[kind].name = 'crown-' + kind;
  }
  const trunkMaterials = {};
  for (const kind of Object.keys(TRUNK_KINDS)) {
    trunkMaterials[kind] = new MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    trunkMaterials[kind].name = 'trunk-' + kind;
  }

  const materials = {
    snag: new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    stumpBody: new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    stumpCap: new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    log: new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    branch: new MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    sapling: new MeshLambertMaterial({ color: 0xffffff }),
    contactShadow: new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false }),
    // MG-01 ring stroke strength: soft when unselected, 1.0 selected (two materials so each batch keeps one draw call).
    cropRingSoft: new MeshBasicMaterial({ color: MG_COLOURS.cropGold, transparent: true, opacity: CROP_RING_SOFT_OPACITY, depthWrite: false, side: DoubleSide }),
    cropRingSelected: new MeshBasicMaterial({ color: MG_COLOURS.cropGold, transparent: true, opacity: CROP_RING_SELECTED_OPACITY, depthWrite: false, side: DoubleSide }),
    // Ground rings sit in the ordered transparent pass (render order 7) so a see-through crown never tints them out of order.
    markerSolid: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, depthWrite: false }),
    markerDashed: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, depthWrite: false }),
    markerDotted: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, opacity: 0.7, depthWrite: false }),
    brackets: new MeshBasicMaterial({ color: MG_COLOURS.bracketWhite, side: DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
    xMark: new MeshBasicMaterial({ color: 0x1e2124, side: DoubleSide, transparent: true, opacity: 0.88, depthWrite: false }),
    soilDisk: new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }),
    soilRim: new MeshBasicMaterial({ color: 0xcdb98e, transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide }),
    // MG-10: active tube pale, see-through and upright; expired tube opaque weathered grey-beige, fallen and torn. It is kept
    // light so it still stands out from the ground under see-through crowns; state is told by shape (upright vs fallen, the
    // ground X and the "X Expired" symbol), not by tube colour.
    shelterActive: new MeshLambertMaterial({ color: 0xdcefe8, transparent: true, opacity: 0.6, depthWrite: false, side: DoubleSide }),
    shelterExpired: new MeshLambertMaterial({ color: 0xbdb5a6, side: DoubleSide }),
    stake: new MeshLambertMaterial({ color: 0x6b5034 }),
    collar: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
    // Candidate filters (engine Crop / Habitat candidates) and the retained Habitat Tree ring. Display only.
    // The thin suggestions blend into the stand. Retained trees keep a bold double stroke and badge.
    candidateCropHalo: new MeshBasicMaterial({ color: MG_COLOURS.candidateAmber, transparent: true, opacity: 0.58, depthWrite: false, side: DoubleSide }),
    candidateHabitatHalo: new MeshBasicMaterial({ color: MG_COLOURS.candidateHabitatGreen, transparent: true, opacity: 0.58, depthWrite: false, side: DoubleSide }),
    habitatRing: new MeshBasicMaterial({ color: MG_COLOURS.habitatGreen, transparent: true, opacity: 0.95, depthWrite: false, side: DoubleSide }),
  };
  for (const [name, m] of Object.entries(materials)) if (!m.name) m.name = name;
  // Canopy-height variants of the tree-level marks: same look, floated above the crowns in the ordered transparent pass
  // below the badges. They stay depth-tested (no depth writes) so solid terrain and nearer crowns still hide them: a mark
  // never draws through a hillside or onto a foreground tree in another rack. Their clearance above the crown apex keeps
  // them readable over their own and neighbouring crowns at the default view.
  const overhead = (m, name) => {
    const c = m.clone();
    c.depthTest = true;
    c.depthWrite = false;
    c.name = name;
    return c;
  };
  materials.cropRingSoftTop = overhead(materials.cropRingSoft, 'mg-overhead-crop-ring-soft');
  materials.cropRingSelectedTop = overhead(materials.cropRingSelected, 'mg-overhead-crop-ring-selected');
  materials.markerSolidTop = overhead(materials.markerSolid, 'mg-overhead-marker-solid');
  materials.markerDashedTop = overhead(materials.markerDashed, 'mg-overhead-marker-dashed');
  materials.markerDottedTop = overhead(materials.markerDotted, 'mg-overhead-marker-dotted');
  materials.bracketsTop = overhead(materials.brackets, 'mg-overhead-brackets');
  materials.candidateCropHaloTop = overhead(materials.candidateCropHalo, 'mg-overhead-candidate-crop-halo');
  materials.candidateHabitatHaloTop = overhead(materials.candidateHabitatHalo, 'mg-overhead-candidate-habitat-halo');
  materials.habitatRingTop = overhead(materials.habitatRing, 'mg-overhead-habitat-ring');
  // Extend Treatment preview: three shared canopy-height materials created once with the primitives (never per tree or per
  // preview), drawn on the shared unit candidate-ring geometry. Same depth rules as the other overhead marks.
  const extendRing = (hex, name) => {
    const m = new MeshBasicMaterial({ color: hex, transparent: true, opacity: 1, depthWrite: false, depthTest: true, side: DoubleSide });
    m.name = name;
    return m;
  };
  materials.extendCropRingTop = extendRing(EXTEND_PREVIEW_COLOURS.crop, 'mg-overhead-extend-crop-ring');
  materials.extendHabitatRingTop = extendRing(EXTEND_PREVIEW_COLOURS.habitat, 'mg-overhead-extend-habitat-ring');
  materials.extendRemovalRingTop = extendRing(EXTEND_PREVIEW_COLOURS.removal, 'mg-overhead-extend-removal-ring');
  // Scenario 2 Habitat lens: bone-white dashed ring over each standing snag (overlays/snag-marker-overlay.js).
  materials.snagMarkerTop = extendRing(0xe8e0cf, 'mg-overhead-snag-marker');
  // Everything drawn with a ring or bracket geometry shares the constant-width line shader and one viewport uniform.
  const lineViewportPx = { value: new Vector2(1280, 720) };
  for (const key of ['cropRingSoft', 'cropRingSelected', 'markerSolid', 'markerDashed', 'markerDotted', 'brackets', 'soilRim', 'candidateCropHalo',
    'candidateHabitatHalo', 'habitatRing']) {
    thinLineMaterial(materials[key], lineViewportPx);
    if (materials[key + 'Top']) thinLineMaterial(materials[key + 'Top'], lineViewportPx);
  }
  for (const key of ['extendCropRingTop', 'extendHabitatRingTop', 'extendRemovalRingTop', 'snagMarkerTop']) thinLineMaterial(materials[key], lineViewportPx);

  // MG-01 / MG-05 / MG-07 billboards and MG-08 undergrowth patterns (browser only; null in Node tests).
  const badgeAtlas = createBadgeAtlas();
  materials.badge = createBillboardMaterial(badgeAtlas);
  // Central rack earth while the ground pack textures are not available: a plain earthy colour, never grey gravel.
  materials.rackEarthPlain = new MeshLambertMaterial({ color: RACK_EARTH_PLAIN_COLOUR });
  materials.rackEarthPlain.name = RACK_EARTH_PLAIN_MATERIAL_NAME;
  const undergrowthTextures = { bramble: createUndergrowthPatternTexture('bramble'), bracken: createUndergrowthPatternTexture('bracken') };
  materials.bramble = new MeshBasicMaterial({ color: 0xb06a86, map: undergrowthTextures.bramble, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, name: 'mg-bramble' });
  materials.bracken = new MeshBasicMaterial({ color: 0xd2dc78, map: undergrowthTextures.bracken, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, name: 'mg-bracken' });
  materials.moisture = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, name: 'mg-moisture' });
  // Regeneration lens light cells: the engine-supplied colour and opacity ride in the vertex colours (RGBA), exactly as the
  // Light-cell fill and opacity. White base colour so nothing is tinted twice.
  materials.light = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, name: 'mg-light' });

  // MG-06 display-only crown opacity. Touches only the drawn crown materials (procedural crowns of fallback species and the
  // supplied-asset foliage of every LOD); geometry, pick proxies (never drawn), trunks, ecology and saves are untouched.
  // Default opaque. The asset foliage cut-out threshold scales with the opacity so the leaf-card coverage stays identical.
  let crownOpacityReduced = false;
  const setCrownOpacity = (reduced) => {
    crownOpacityReduced = Boolean(reduced);
    const opacity = crownOpacityReduced ? CROWN_INSPECT_OPACITY : 1;
    for (const m of Object.values(crownMaterials)) {
      m.transparent = crownOpacityReduced;
      m.opacity = opacity;
      m.depthWrite = !crownOpacityReduced;
      m.needsUpdate = true;
    }
    for (const m of (assets.foliageMaterials || [])) {
      const baseAlphaTest = Number.isFinite(m.userData && m.userData.baseAlphaTest) ? m.userData.baseAlphaTest : ASSET_FOLIAGE_ALPHA_TEST;
      m.transparent = crownOpacityReduced;
      m.opacity = opacity;
      m.alphaTest = baseAlphaTest * opacity;
      m.depthWrite = !crownOpacityReduced;
      m.needsUpdate = true;
    }
    return crownOpacityReduced;
  };

  // Wave 2 Repair 2 (F-08): materials the stand build used to create and dispose on every rebuild (forest floor, relief skin,
  // rack border and grid, the MG line marks, the ranked competitor badges). Disposing a material releases its WebGL program
  // once no other material uses it, so the next draw recompiled and relinked the shader, stalling the page in synchronous
  // getProgramInfoLog / getShaderInfoLog. They are now made once per mount, keyed by everything that shapes them (colour,
  // opacity, textures, focus), reused by every build and disposed only with the mount below.
  const sceneMaterials = new Map();
  const backdrop = groundBackdrop();
  let competitorBadgeMaterial = null;

  let disposed = false;
  return {
    geometries,
    crownGeometries,
    trunkGeometries,
    materials,
    lineViewportPx, // CSS size of the canvas for the mark-line shader (placeOverlay keeps it current)
    crownMaterials,
    trunkMaterials,
    assets,
    get hedgerow() { return hedgerow; },
    get hedgebank() { return hedgebank; },
    get pathsRoad() { return pathsRoad; },
    restoreLayer(name) {
      if (name === 'hedgerow') hedgerow = createHedgerowPrimitives(assets);
      if (name === 'hedgebank') hedgebank = createHedgebankPrimitives(assets);
      if (name === 'pathroad') pathsRoad = createPathsRoadAssets();
    },
    // Supplied forest-floor composite once decoded; otherwise the procedural canvas floor (created on first use).
    get groundTexture() {
      if (assets.ready && assets.groundTexture) return assets.groundTexture;
      if (disposed) return null;
      if (!proceduralGroundTexture) proceduralGroundTexture = createForestFloorTexture();
      return proceduralGroundTexture;
    },
    get groundTextureSource() {
      if (assets.ready && assets.groundTexture) return 'asset:forest-floor';
      return proceduralGroundTexture ? 'procedural-canvas' : null;
    },
    // Procedural catalogs: for the three asset species these geometries are pick proxies only (never drawn).
    crownCatalog: Object.freeze(crownCatalog),
    trunkCatalog: Object.freeze(trunkCatalog),
    badgeAtlas,
    setCrownOpacity,
    get crownOpacityReduced() {
      return crownOpacityReduced;
    },
    get disposed() {
      return disposed;
    },
    // The mount's material for a key, made by create() the first time it is asked for (see sceneMaterials above). Never
    // dispose what this returns: the mount does, once. After teardown it returns null and creates nothing (like groundTexture
    // and competitorBadgeMaterial), so a late call cannot leave a material that nothing would ever release.
    sceneMaterial(key, create) {
      if (disposed) return null;
      let m = sceneMaterials.get(key);
      if (!m) {
        m = create();
        sceneMaterials.set(key, m);
        backdrop.attach(key, m);
      }
      return m;
    },
    setBackdrop(snapshot, opacity) {
      backdrop.set(snapshot, opacity, sceneMaterials);
    },
    // The mount's competitor badge material; each badge layer points its atlas uniform at its own texture.
    get competitorBadgeMaterial() {
      if (!competitorBadgeMaterial && !disposed) competitorBadgeMaterial = createCompetitorBadgeMaterial();
      return competitorBadgeMaterial;
    },
    // Read-only counts for diagnostics and tests.
    sceneMaterialStats() {
      return { count: sceneMaterials.size, keys: [...sceneMaterials.keys()], competitorBadge: Boolean(competitorBadgeMaterial) };
    },
    dispose() {
      if (disposed) return; // shared resources are released exactly once
      disposed = true;
      backdrop.set(null, 0);
      for (const m of sceneMaterials.values()) m.dispose();
      sceneMaterials.clear();
      if (competitorBadgeMaterial) competitorBadgeMaterial.dispose();
      competitorBadgeMaterial = null;
      for (const g of Object.values(geometries)) g.dispose();
      for (const list of Object.values(madeCrowns)) for (const g of list) g.dispose();
      for (const g of Object.values(trunkGeometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      for (const m of Object.values(crownMaterials)) m.dispose();
      for (const m of Object.values(trunkMaterials)) m.dispose();
      if (proceduralGroundTexture) proceduralGroundTexture.dispose();
      proceduralGroundTexture = null;
      if (badgeAtlas) badgeAtlas.dispose();
      for (const t of Object.values(undergrowthTextures)) if (t) t.dispose();
      hedgerow.dispose(); // hawthorn geometries/textures + hedgerow materials, exactly once (before shared assets)
      hedgebank.dispose(); // bank kit geometries, the 2 shared bank materials and 3 textures, exactly once
      assets.dispose();
      pathsRoad.dispose(); // path / road geometries, materials and textures, exactly once
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Realistic asset runtime (offline-converted CCF_Woodland_Asset_Pack_V2 + the Pass 3 Scots pine; payloads generated at the
// end of this file).
// ---------------------------------------------------------------------------------------------------------------

// Species rendered from the supplied assets. Every other species keeps its procedural fallback. Scots pine comes from the
// separate generated PINE block (approved Pass 3 workshop model, view25d/assets/pack-pine.py); the other three from V2.
export const ASSET_SPECIES = Object.freeze(['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine']);
const ASSET_SPECIES_SET = new Set(ASSET_SPECIES);
const V2_ASSET_SPECIES = Object.freeze(['sitka-spruce', 'sessile-oak', 'beech']);
const V2_ASSET_SPECIES_SET = new Set(V2_ASSET_SPECIES);
const PINE_SPECIES_ID = 'scots-pine';
const SITKA_SPECIES_ID = 'sitka-spruce';
const OAK_SPECIES_ID = 'sessile-oak';
const BEECH_SPECIES_ID = 'beech';
// Stable visual variants picked from the display hash (the same index as the procedural crown variant). These labels are
// art variants only: they never express dominance or suppression and no biological class is inferred from them. For the
// Sitka spruce Pass 7 models each label selects one growth-form model (TREES block): mature = interior,
// dominant = edge, suppressed = open-grown.
export const ASSET_TREE_VARIANTS = Object.freeze(['mature', 'dominant', 'suppressed']);
// Default for assets without an authored cutoff. TREES uses the GLB thresholds (oak 0.50, Sitka and beech 0.45).
export const ASSET_FOLIAGE_ALPHA_TEST = 0.45;
// Existing decay stages (0 = fresh .. 4 = very advanced) shade textured deadwood instead of the old flat tint colours.
const ASSET_DECAY_SHADE = Object.freeze([1.0, 0.92, 0.84, 0.76, 0.68]);

// One model per stand tree (task inspect-cleanup-and-closeup-trees-only, 2026-12-11). Every living asset tree in the stand
// view (Sitka spruce, sessile oak, beech, Scots pine, and the V2 living fallback of the first three) is drawn with its close-up
// LOD0 model at every zoom: there are no mid / far (LOD1 / LOD2) stand tree models and no level-of-detail switching. The
// realistic TREES block ships LOD0 only (pack-trees.py); the V2 ASSET and PINE blocks still carry LOD1 / LOD2 bytes (their
// pinned source archives are not available to repack them), but createAssetPrimitives never builds a living-tree model whose
// lod is not ASSET_TREE_LOD, so none of those can be loaded or swapped in. Trade-off owned by the owner's request: the old
// LOD policy capped LOD0 at 48 trees because all-LOD0 frames were the slowest (43-52 ms on an Intel UHD 630, R2 fixtures).
// The tier, the model keys and the dropped-tier test come from the tree manifest (tree-manifest.js).
export const ASSET_TREE_LOD = TREE_LOD;
// The model key of a stand tree's single model.
export function assetTreeModelKey(speciesId, variant) {
  return treeModelKey(speciesId, variant);
}

// The realistic TREES species registry (tree-manifest.js): per species the measured reference dimensions of every growth form,
// the art variant -> form map and the single drawn tier, all read from the generated TREES metadata. Built on first use (the
// generated block is declared at the end of this file).
let treesManifest = null;
export function treeManifest() {
  if (!treesManifest) treesManifest = createTreeManifest(TREES_PAYLOAD_META);
  return treesManifest;
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : 0;
}

let decodedAssetPayload = null;
let decodedPinePayload = null;
let decodedTreesPayload = null;
let decodedSpecies = null;
let decodedHedgerowPayload = null;

// Decodes the generated payload once per page (CPU-side typed arrays shared by every mount; GPU objects are per mount).
export function decodeAssetPayload() {
  if (decodedAssetPayload) return decodedAssetPayload;
  decodedAssetPayload = decodeModelPayload(ASSET_PAYLOAD_META, ASSET_PAYLOAD_MESH, ASSET_PAYLOAD_TEXTURES);
  return decodedAssetPayload;
}

// Scots pine (generated PINE block): nine living-tree models (three seeds x LOD 0/1/2) and six 1k textures. Decoded once per
// page like the V2 payload but independently of it, so a pine problem never blocks the other species.
export function decodePinePayload() {
  if (decodedPinePayload) return decodedPinePayload;
  decodedPinePayload = decodeModelPayload(PINE_PAYLOAD_META, PINE_PAYLOAD_MESH, PINE_PAYLOAD_TEXTURES);
  return decodedPinePayload;
}

// Realistic Sitka spruce (Pass 7: interior / edge / open-grown forms) / sessile oak / European beech (generated TREES block,
// view25d/assets/pack-trees.py): the owner-approved workshop models that replace the V2 living-tree models of these species
// in place (same model keys). Decoded once per page like the other blocks; a decode failure keeps the V2 living models
// (createAssetPrimitives). Its textures are loaded under their own cache keys (treesTextureCacheKey), never in place of the
// V2 textures of the same key names.
export function decodeTreesPayload() {
  const species = Object.keys(TREES_PAYLOAD_MESH).filter(hasPack).join(',');
  if (decodedTreesPayload && decodedSpecies === species) return decodedTreesPayload;
  const textures = Object.fromEntries(Object.entries(TREES_PAYLOAD_TEXTURES).filter(([, t]) => hasPack(t.file.pack)));
  decodedTreesPayload = decodeModelPayload(TREES_PAYLOAD_META, TREES_PAYLOAD_MESH, textures);
  decodedSpecies = species;
  return decodedTreesPayload;
}

// Realistic Spring Hawthorn hedgerow trees (generated HEDGEROW block, view25d/assets/pack-hedgerow.py): presentation-only
// countryside surround models (three variants at LOD0 + one shared 1k texture set). Never enters ASSET_SPECIES.
export function decodeHedgerowPayload() {
  if (decodedHedgerowPayload) return decodedHedgerowPayload;
  decodedHedgerowPayload = decodeModelPayload(HEDGEROW_PAYLOAD_META, HEDGEROW_PAYLOAD_MESH, HEDGEROW_PAYLOAD_TEXTURES);
  return decodedHedgerowPayload;
}

let decodedSitkaFormsPayload = null;

// The eight owner-approved Sitka spruce display forms (generated SITKAFORMS block, view25d/assets/pack-sitka-forms.py): one
// LOD0 model per form and one shared bark / needle texture set. A separate optional pack: the TREES block (Pass 7) stays byte-
// identical and remains the fallback when this pack is missing or fails.
export function decodeSitkaFormsPayload() {
  if (decodedSitkaFormsPayload) return decodedSitkaFormsPayload;
  decodedSitkaFormsPayload = decodeModelPayload(SITKAFORMS_PAYLOAD_META, SITKAFORMS_PAYLOAD_MESH, SITKAFORMS_PAYLOAD_TEXTURES);
  return decodedSitkaFormsPayload;
}

// Display forms share all four maps with each species' Pass 5 pack, already needed by the hedges.
const broadleafPack = species => species === OAK_SPECIES_ID ? 'oakforms' : species === BEECH_SPECIES_ID ? 'beechforms' : null;
const broadleafMeta = name => name === 'oakforms' ? OAKFORMS_PAYLOAD_META : BEECHFORMS_PAYLOAD_META;
const broadleafMesh = name => name === 'oakforms' ? OAKFORMS_PAYLOAD_MESH : BEECHFORMS_PAYLOAD_MESH;
const decodedBroadleaves = new Map();
function decodeBroadleafForms(name) {
  if (!decodedBroadleaves.has(name)) {
    decodedBroadleaves.set(name, decodeModelPayload(broadleafMeta(name), broadleafMesh(name), {}));
  }
  return decodedBroadleaves.get(name);
}

export const BASE_STAND_PACKS = Object.freeze(['sessile-oak', 'beech', 'hedgerow', 'hedgebank', 'ground', 'asset', 'pathroad']);

export function standPacks(frame) {
  const names = new Set(BASE_STAND_PACKS);
  const areas = frame.visibleAreas?.length ? frame.visibleAreas : [frame.activeArea].filter(Boolean);
  for (const area of areas) {
    for (const item of area.items || []) {
      if (item.status === 'Felled' || item.status === 'NaturalDead') names.add('deadwood');
      else {
        const species = canonicalSpeciesId(item.speciesId);
        if (species === SITKA_SPECIES_ID) {
          // Living Sitka draws the display forms. The Pass 7 pack (19 MB) is only their stand-in, so it is asked for once the
          // forms have failed; the forms stay wanted, so their retries go on.
          names.add('sitkaforms');
          if (packFailure('sitkaforms')) names.add(species);
        }
        if (species === PINE_SPECIES_ID) names.add('pine');
        const forms = broadleafPack(species);
        if (forms && !String(item.treeId).startsWith('PL-')) names.add(forms);
      }
    }
    if (area.deadwoodLogs?.length) names.add('deadwood');
    if (area.planted?.length || area.pineRecruits?.length || area.nativeRecruits?.length || area.shelters?.length ||
        (frame.overlay === 'undergrowth' && area.overlayCells?.length)) names.add('regen');
  }
  return names;
}

export function prepareStandPack(name) {
  if (name === 'oakforms' || name === 'beechforms') {
    return loadPack(name, {}, () => decodeBroadleafForms(name), broadleafMesh(name)[name][1]);
  }
  const packs = {
    asset: [ASSET_PAYLOAD_TEXTURES, decodeAssetPayload],
    ground: [GROUND_PAYLOAD_TEXTURES, decodeGroundPayload],
    pine: [PINE_PAYLOAD_TEXTURES, decodePinePayload],
    hedgerow: [HEDGEROW_PAYLOAD_TEXTURES, decodeHedgerowPayload],
    hedgebank: [HEDGEBANK_PAYLOAD_TEXTURES, decodeHedgebankPayload],
    deadwood: [DEADWOOD_PAYLOAD_TEXTURES, decodeDeadwoodPayload],
    regen: [REGEN_PAYLOAD_TEXTURES, decodeRegenPayload],
    sitkaforms: [SITKAFORMS_PAYLOAD_TEXTURES, decodeSitkaFormsPayload],
  };
  if (name === 'pathroad') return loadPathsRoadPack();
  // The tree species share one view table. createAssetPrimitives unpacks it once all requested species are ready.
  if (TREES_PAYLOAD_MESH[name]) return loadPack(name, TREES_PAYLOAD_TEXTURES);
  return loadPack(name, ...packs[name]);
}

// Shared decoder for the tree payload blocks. Primitives may carry an optional uint16-quantised COLOR_0 tint (pine and the
// realistic TREES species) and the name of the runtime material they use (TREES only: one runtime material per name). Sitka
// Pass 7 models carry their growth form (interior / edge / open).
function decodeModelPayload(meta, ranges, textureTable) {
  const t0 = nowMs();
  const { views, binaryBytes } = meshViews(meta, ranges);
  const dequantised = new Map();
  const dequantise = (viewIndex, lo, hi, comps) => {
    const key = viewIndex + ':' + lo.join(',') + ':' + hi.join(',');
    let out = dequantised.get(key);
    if (!out) {
      out = dequantisePacked(views[viewIndex], lo, hi, comps);
      dequantised.set(key, out);
    }
    return out;
  };
  const models = {};
  for (const [key, m] of Object.entries(meta.models)) {
    if (meta === TREES_PAYLOAD_META && !hasPack(m.speciesId)) continue;
    models[key] = Object.freeze({
      key,
      kind: m.kind,
      speciesId: m.speciesId,
      variant: m.variant || null,
      lod: Number.isInteger(m.lod) ? m.lod : null,
      growthForm: m.growthForm || null,
      impostor: Boolean(m.impostor),
      source: m.source,
      sourceSha256: m.sourceSha256,
      reference: Object.freeze({ ...m.reference }),
      stemJointM: m.stemJointM,
      triangles: m.triangles,
      primitives: Object.freeze(m.primitives.map((p) => Object.freeze({
        node: p.node,
        texture: p.texture,
        material: p.material || null,
        impostor: Boolean(p.impostor),
        alpha: p.alpha,
        doubleSided: p.doubleSided,
        normalScale: p.normalScale,
        vertexCount: p.vertexCount,
        indexCount: p.indexCount,
        position: dequantise(p.position, p.positionMin, p.positionMax, 3),
        uv: dequantise(p.uv, p.uvMin, p.uvMax, 2),
        normal: views[p.normal],
        index: views[p.index],
        color: Number.isInteger(p.color) ? dequantise(p.color, p.colorMin, p.colorMax, 3) : null,
        geometryKey: [p.position, p.positionMin.join(','), p.positionMax.join(','), p.uv, p.uvMin.join(','), p.uvMax.join(','), p.normal, p.index]
          .concat(Number.isInteger(p.color) ? ['c' + p.color, p.colorMin.join(','), p.colorMax.join(',')] : []).join('|'),
      }))),
    });
  }
  return Object.freeze({
    format: meta.format,
    source: Object.freeze({ ...meta.source }),
    models: Object.freeze(models),
    binaryBytes,
    textureKeys: Object.freeze(Object.keys(textureTable).sort()),
    textureMeta: Object.freeze(Object.fromEntries(Object.entries(textureTable).map(([k, t]) => [k, Object.freeze({ ...t.meta, uriBytes: uriLength(t.file) })]))),
    decodeMs: Number((nowMs() - t0).toFixed(3)),
  });
}

// Embedded texture entry ({ meta, file }) for any generated block's texture key, or null when the key is unknown. The TREES
// block's textures are NOT resolved here: several share a key name with a V2 texture (<species>-bark / -bark-normal /
// -foliage), and the V2 materials (deadwood fallbacks, V2 living fallback) must keep sampling the V2 images, decoded in the
// CORE group without waiting for the TREES images. The TREES textures load through treesTextureCacheKey instead.
function embeddedTextureEntry(key) {
  return ASSET_PAYLOAD_TEXTURES[key] || PINE_PAYLOAD_TEXTURES[key] || GROUND_PAYLOAD_TEXTURES[key] ||
    HEDGEROW_PAYLOAD_TEXTURES[key] || DEADWOOD_PAYLOAD_TEXTURES[key] || REGEN_PAYLOAD_TEXTURES[key] ||
    HEDGEBANK_PAYLOAD_TEXTURES[key] || null;
}

// Page-level image cache key of a TREES texture (its own namespace: a decoded TREES image is never paired with a V2 texture of
// the same key name, and vice versa).
function treesTextureCacheKey(key) {
  return 'trees:' + key;
}

// Texture metadata for any embedded tree / ground texture key (null when the key is unknown).
function embeddedTextureMeta(key) {
  const t = embeddedTextureEntry(key);
  return t ? t.meta : null;
}

let decodedGroundPayload = null;

// Sitka floor + extraction rack pack (generated GROUND block, view25d/assets/pack-ground.py): two ground tiles, five scatter
// props, the rack strip mesh and its overlay maps, and the two 16-bit micro-relief heightmaps. Decoded once per page like the
// tree payload and independent of it, so a ground problem never blocks the trees.
export function decodeGroundPayload() {
  if (decodedGroundPayload) return decodedGroundPayload;
  const t0 = nowMs();
  const meta = GROUND_PAYLOAD_META;
  const { views, binaryBytes } = meshViews(meta, GROUND_PAYLOAD_MESH);
  const dequantise = (viewIndex, lo, hi, comps) => dequantisePacked(views[viewIndex], lo, hi, comps);
  const mesh = (p) => ({
    vertexCount: p.vertexCount,
    position: dequantise(p.position, p.positionMin, p.positionMax, 3),
    uv: dequantise(p.uv, p.uvMin, p.uvMax, 2),
    normal: views[p.normal],
    index: views[p.index],
  });
  const heightmap = (r) => ({ width: r.width, height: r.height, samples: views[r.view], hMinM: r.hMinM, hMaxM: r.hMaxM });
  const props = {};
  for (const [key, p] of Object.entries(meta.scatter.props)) {
    props[key] = Object.freeze({ key, densityPerM2: p.densityPerM2, triangles: p.triangles, footprintRadiusM: p.footprintRadiusM,
      dimensionsM: Object.freeze({ ...p.dimensionsM }), ...mesh(p) });
  }
  const r = meta.rack;
  decodedGroundPayload = Object.freeze({
    format: meta.format,
    source: Object.freeze({ ...meta.source }),
    groundTextureKey: meta.ground.texture,
    mossTextureKey: meta.ground.mossTexture,
    groundTileM: meta.ground.tileM,
    scatterTextureKey: meta.scatter.texture,
    scatterAlphaCutoff: meta.scatter.alphaCutoff,
    props: Object.freeze(props),
    relief: Object.freeze({ ...heightmap(meta.relief), tileM: meta.relief.tileM, peakToPeakM: meta.relief.peakToPeakM, tone: meta.relief.reliefTone }),
    rack: Object.freeze({
      ...mesh(r.geometry), triangles: r.triangles, widthM: r.widthM, lengthM: r.lengthM, rutCentresM: r.rutCentresM, gaugeM: r.gaugeM,
      rutWidthM: r.rutWidthM, corridorClearanceM: r.corridorClearanceM, edgeVertexSpacingM: r.edgeVertexSpacingM,
      interiorRowSpacingM: r.interiorRowSpacingM, textureRepeatM: r.textureRepeatM, textures: Object.freeze({ ...r.textures }),
      relief: Object.freeze({ ...heightmap(r.relief), coversM: r.relief.coversM }),
    }),
    binaryBytes,
    textureKeys: Object.freeze(Object.keys(GROUND_PAYLOAD_TEXTURES).sort()),
    textureMeta: Object.freeze(Object.fromEntries(Object.entries(GROUND_PAYLOAD_TEXTURES).map(([k, t]) => [k, Object.freeze({ ...t.meta, uriBytes: uriLength(t.file) })]))),
    decodeMs: Number((nowMs() - t0).toFixed(3)),
  });
  return decodedGroundPayload;
}

// Bilinear sample of a decoded uint16 heightmap, in metres. u runs west -> east (column 0 = west), v north -> south (row 0 =
// north), both in [0, 1); wrap repeats the tile, otherwise the edge texels are held.
export function sampleHeightmapM(map, u, v, wrap) {
  const w = map.width, h = map.height;
  const fx = u * w - 0.5, fy = v * h - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const ix = (i) => (wrap ? ((i % w) + w) % w : Math.min(w - 1, Math.max(0, i)));
  const iy = (i) => (wrap ? ((i % h) + h) % h : Math.min(h - 1, Math.max(0, i)));
  const s = map.samples;
  const a = s[iy(y0) * w + ix(x0)], b = s[iy(y0) * w + ix(x0 + 1)], c = s[iy(y0 + 1) * w + ix(x0)], d = s[iy(y0 + 1) * w + ix(x0 + 1)];
  const q = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  return map.hMinM + (q / 65535) * (map.hMaxM - map.hMinM);
}

const assetImageCache = new Map();

function loadAssetImage(key, file) {
  return cachedImage(assetImageCache, key, file || embeddedTextureEntry(key).file);
}

function configureAssetTexture(tex, key, meta) {
  tex.name = 'asset:' + key;
  tex.flipY = false; // glTF UV convention
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = meta.colorSpace === 'srgb' ? SRGBColorSpace : NoColorSpace;
}

function failedAssetPrimitives(message, packs) {
  // The workshop deadwood / regen packs are independent of the V2 payload: a V2 decode failure keeps them usable.
  const deadwoodPack = packs ? packs.deadwood : null;
  const regenPack = packs ? packs.regen : null;
  return Object.freeze({
    deadwoodPack,
    regenPack,
    ready: false,
    failed: true,
    error: message,
    textured: false,
    models: Object.freeze({}),
    whenReady: Promise.resolve(false),
    whenCoreReady: Promise.resolve(false),
    whenPineReady: Promise.resolve(false),
    whenTreesReady: Promise.resolve(false),
    groundTexture: null,
    settled: true,
    pineState: 'unavailable',
    treesState: 'unavailable',
    species: Object.freeze([]),
    hasSpecies() { return false; },
    speciesReady() { return false; },
    sitkaDrawSource() { return 'procedural'; },
    diagnostics() {
      return { ready: false, failed: true, error: message, pine: { state: 'unavailable', error: message },
        trees: { state: 'unavailable', error: message, sitka: { draws: 'procedural' } },
        deadwoodPack: deadwoodPack ? deadwoodPack.diagnostics() : null, regenPack: regenPack ? regenPack.diagnostics() : null };
    },
    dispose() {
      if (deadwoodPack) deadwoodPack.dispose();
      if (regenPack) regenPack.dispose();
    },
  });
}

// Linear workshop multipliers for Sitka Pass 7, oak Pass 5 and beech Pass 5 under the sunny daylight rig.
export const TREES_DAYLIGHT_BALANCE = Object.freeze({
  'sitka-spruce-foliage': Object.freeze([1.30, 1.46, 1.56]),
  'sitka-spruce-bark': Object.freeze([1.18, 1.18, 1.16]),
  'sessile-oak-foliage': Object.freeze([2.55, 2.95, 2.25]),
  'sessile-oak-branch': Object.freeze([2.10, 2.10, 2.00]),
  'sessile-oak-bark': Object.freeze([1.10, 1.10, 1.08]),
  'beech-foliage': Object.freeze([0.88, 0.90, 0.92]),
});

// All instance batches in a mount share geometry and material resources. Dispose them once per mount.
export function createAssetPrimitives() {
  const canDecodeImages = typeof Image === 'function' && typeof document !== 'undefined';
  // Workshop packs (generated DEADWOOD / REGEN blocks): each has its own decode, GPU resources and texture readiness
  // group, so a problem in one pack only disables that pack (its categories keep their existing render path).
  function workshopPack(name) {
    return name === 'deadwood'
      ? createWorkshopPack(name, decodeDeadwoodPayload, () => DEADWOOD_PAYLOAD_META, canDecodeImages)
      : createWorkshopPack(name, decodeRegenPayload, () => REGEN_PAYLOAD_META, canDecodeImages);
  }
  const packs = {};
  for (const name of ['deadwood', 'regen']) {
    packs[name] = hasPack(name) ? workshopPack(name) : unavailableWorkshopPack(name, null);
  }
  const pendingPacks = new Set();
  let data;
  try {
    data = decodeAssetPayload();
  } catch (err) {
    return failedAssetPrimitives('asset payload decode failed: ' + String(err && err.message ? err.message : err), packs);
  }
  // Sitka floor + extraction rack pack: optional. A decode failure only disables it; trees and the V2 floor still draw.
  let groundData = null;
  let groundError = null;
  try {
    groundData = decodeGroundPayload();
  } catch (err) {
    groundError = 'ground payload decode failed: ' + String(err && err.message ? err.message : err);
  }
  // Scots pine block: optional in the same way. A decode failure only makes pine unavailable (pineState 'unavailable',
  // hasSpecies false): standing pines are then hidden with their invisible pick proxies, never drawn procedurally.
  let pineData = null;
  let pineError = null;
  try {
    if (hasPack('pine')) pineData = decodePinePayload();
  } catch (err) {
    pineError = 'pine payload decode failed: ' + String(err && err.message ? err.message : err);
  }
  // Realistic living trees replace the V2 models of the same keys. Their textures
  // have separate cache keys so the V2 deadwood keeps its original bark.
  let treesData = null;
  let treesError = null;
  try {
    treesData = decodeTreesPayload();
  } catch (err) {
    treesError = 'trees payload decode failed: ' + String(err && err.message ? err.message : err);
  }
  // The eight Sitka display forms (SITKAFORMS block): optional. Missing or failed, living Sitka keeps the Pass 7 models.
  let formsData = null;
  let formsError = null;
  try {
    if (hasPack('sitkaforms')) formsData = decodeSitkaFormsPayload();
  } catch (err) {
    formsError = 'sitka forms payload decode failed: ' + String(err && err.message ? err.message : err);
  }
  // TREES texture key -> the other block's key it shares (never loaded under its own key).
  const treesShared = treesData
    ? Object.fromEntries(treesData.textureKeys.filter((k) => treesData.textureMeta[k].sharedWith).map((k) => [k, treesData.textureMeta[k].sharedWith]))
    : {};
  const treesOwnKeys = treesData ? treesData.textureKeys.filter((k) => !treesShared[k]) : [];
  const textures = {}; // CORE (V2 + ground) and PINE textures by key
  const treesTextures = {}; // TREES textures by key (their own Texture objects; images under treesTextureCacheKey)
  const formsTextures = {}; // SITKAFORMS textures by key (images under 'sitkaforms:' + key)
  function makeTextures(payload, keys, table) {
    if (!canDecodeImages) return;
    for (const key of keys) {
      const tex = new Texture();
      configureAssetTexture(tex, key, payload.textureMeta[key]);
      if (table === treesTextures) tex.name = 'asset:trees:' + key;
      table[key] = tex;
    }
  }
  makeTextures(data, data.textureKeys, textures);
  if (pineData) makeTextures(pineData, pineData.textureKeys, textures);
  if (groundData) makeTextures(groundData, groundData.textureKeys, textures);
  makeTextures(treesData, treesOwnKeys, treesTextures);
  if (formsData) makeTextures(formsData, formsData.textureKeys, formsTextures);
  const ground = groundData ? createGroundAssets(groundData, textures) : null;

  // V2 materials of the three TREES species (CORE textures only): the per-species bark without vertex colours used by the V2
  // deadwood fallbacks (stump / snag / log) and by the V2 living fallback, and the V2 foliage of that fallback. Alpha cut-out
  // foliage: opaque pass with depth write, no blending, so cards sort correctly and never show rectangular backgrounds;
  // double-sided because the cards are single quads.
  const barkMaterials = {};
  const v2FoliageMaterials = {};
  for (const sp of V2_ASSET_SPECIES) {
    const bark = new MeshLambertMaterial({ color: 0xffffff, map: textures[sp + '-bark'] || null, normalMap: textures[sp + '-bark-normal'] || null });
    bark.normalScale = new Vector2(0.7, 0.7);
    bark.name = 'asset-' + sp + '-bark';
    // The V2 texture keys this material samples (the V2 deadwood readiness groups gate on exactly these).
    bark.userData.textureKeys = [sp + '-bark', sp + '-bark-normal'].filter((k) => data.textureKeys.includes(k));
    barkMaterials[sp] = bark;
    const foliage = new MeshLambertMaterial({
      color: 0xffffff,
      map: textures[sp + '-foliage'] || null,
      alphaTest: ASSET_FOLIAGE_ALPHA_TEST,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      side: DoubleSide,
    });
    // Without a TREES block this is the species' only foliage and keeps its old name.
    foliage.name = 'asset-' + sp + (treesData ? '-v2-foliage' : '-foliage');
    v2FoliageMaterials[sp] = foliage;
  }
  const cutEndMaterial = new MeshLambertMaterial({ color: 0xffffff, map: textures['cut-end'] || null });
  cutEndMaterial.name = 'asset-cut-end';
  cutEndMaterial.userData.textureKeys = data.textureKeys.includes('cut-end') ? ['cut-end'] : [];

  // Materials whose normal map is a texture of another readiness group (the realistic Sitka bark normal shared with Scots pine):
  // [material, texture key], attached when that group is ready (never sampled before its image exists).
  const deferredNormals = [];
  // Realistic TREES materials, one per runtime material key, shared by every model, LOD, growth form and art variant. The GLB
  // baseColorFactors are already folded into the COLOR_0 tint offline (pack-trees.py), then the daylight multipliers below adjust the material colour.
  //   bark-like (OPAQUE): <texture> map + normal map at the GLB normal scale + COLOR_0 tint. Sitka / beech: one per species
  //     (asset-<species>-realistic-bark). Oak: asset-sessile-oak-realistic-bark (trunk) and asset-sessile-oak-realistic-branch
  //     (crown boughs), both on the sessile-oak-bark maps.
  //   cut-outs (MASK): alphaTest from GLB alphaCutoff (0.45 for Sitka / beech, 0.50 for oak; fallback ASSET_FOLIAGE_ALPHA_TEST),
  //     double-sided, COLOR_0 tint (vertexColors: true), plus the foliage normal map (<species>-foliage-normal) at GLB normal scale.
  const treesMaterials = {};
  const treesFoliageMaterials = {};
  const treesImpostorMaterials = [];
  const manifest = treeManifest();
  function addTreeMaterials() {
    for (const [key, p] of Object.entries(TREES_PAYLOAD_META.materials)) {
      const texKey = p.texture || key;
      if (treesMaterials[key] || !treesData.textureKeys.includes(texKey)) continue;
      const cutout = p.alpha === 'MASK' || p.impostor === true;
      const alphaCutoff = Number.isFinite(p.alphaCutoff) ? p.alphaCutoff : ASSET_FOLIAGE_ALPHA_TEST;
      const sp = manifest.species.find((s) => key.startsWith(s + '-'));
      const m = cutout
        ? new MeshLambertMaterial({ color: 0xffffff, map: treesTextures[texKey] || null, alphaTest: alphaCutoff, transparent: false,
          depthWrite: true, depthTest: true, side: DoubleSide, vertexColors: true })
        : new MeshLambertMaterial({ color: 0xffffff, map: treesTextures[texKey] || null, vertexColors: true });
      const balance = TREES_DAYLIGHT_BALANCE[key];
      if (balance) m.color.setRGB(balance[0], balance[1], balance[2]);
      m.userData.baseAlphaTest = cutout ? alphaCutoff : 0;
      if (!cutout) {
        const normalKey = texKey + '-normal';
        if (treesShared[normalKey]) deferredNormals.push([m, treesShared[normalKey]]);
        else m.normalMap = treesTextures[normalKey] || null;
        m.normalScale = new Vector2(p.normalScale, p.normalScale);
      } else if (Number.isFinite(p.normalScale)) {
        // Leaf / needle atlas normal map sampled at the GLB normal scale (Sitka Pass 7, oak Pass 5, beech Pass 5).
        m.normalMap = treesTextures[texKey + '-normal'] || null;
        m.normalScale = new Vector2(p.normalScale, p.normalScale);
      }
      m.name = key.endsWith('-foliage') ? 'asset-' + sp + '-foliage'
        : key.endsWith('-bark') ? 'asset-' + sp + '-realistic-bark'
          : key.endsWith('-branch') ? 'asset-' + sp + '-realistic-branch' : 'asset-' + key;
      m.userData.glbMaterials = p.glbMaterials.slice();
      m.userData.textureKey = texKey;
      treesMaterials[key] = m;
      if (key.endsWith('-foliage')) treesFoliageMaterials[sp] = m;
      else if (cutout) treesImpostorMaterials.push(m);
    }
  }

  if (treesData) addTreeMaterials();

  // Bark material per texture key. The V2 species keep their single per-species bark material under <species>-bark. Scots
  // pine has two-tone bark: the lower plated trunk (scots-pine-bark) and ONE material shared by the upper trunk and the crown
  // branches (scots-pine-bark-upper). Pine materials multiply the GLB COLOR_0 tint (vertexColors) with the per-instance
  // colour, use the GLB normal scales (1.4 lower, 1.0 upper, 0.8 foliage) and the foliage normal map; one of each per mount.
  const barkMaterialsByTexture = {};
  for (const sp of V2_ASSET_SPECIES) barkMaterialsByTexture[sp + '-bark'] = barkMaterials[sp];
  const pineMaterials = [];
  let pineFoliage = null;
  function addPineMaterials() {
    const params = PINE_PAYLOAD_META.materials;
    for (const key of ['scots-pine-bark', 'scots-pine-bark-upper']) {
      const m = new MeshLambertMaterial({ color: 0xffffff, map: textures[key] || null, normalMap: textures[key + '-normal'] || null, vertexColors: true });
      m.normalScale = new Vector2(params[key].normalScale, params[key].normalScale);
      m.name = 'asset-' + key;
      barkMaterialsByTexture[key] = m;
      pineMaterials.push(m);
    }
    pineFoliage = new MeshLambertMaterial({
      color: 0xffffff,
      map: textures['scots-pine-foliage'] || null,
      normalMap: textures['scots-pine-foliage-normal'] || null,
      alphaTest: ASSET_FOLIAGE_ALPHA_TEST, // equals the GLB MASK cutoff (0.45)
      transparent: false,
      depthWrite: true,
      depthTest: true,
      side: DoubleSide,
      vertexColors: true,
    });
    pineFoliage.normalScale = new Vector2(params['scots-pine-foliage'].normalScale, params['scots-pine-foliage'].normalScale);
    pineFoliage.name = 'asset-' + PINE_SPECIES_ID + '-foliage';
  }
  if (pineData) addPineMaterials();
  // Display materials are shared by all forms of each species. Sitka uses bark (stem), deadwood (dead lower
  // whorls), fracture (broken top / habitat wound; no colour map), branch (crown boughs) and the needle cut-out (MASK at the
  // packed alphaCutoff, double-sided). Every one multiplies the packed COLOR_0 tint (vertexColors) and the per-instance colour.
  // Draw-call budget: packed materials that differ ONLY in their colour factor (branch and deadwood: same bark map, bark normal,
  // normal scale and sidedness) share one draw material, and a form draws their primitives as one batch. Each packed colour
  // factor is multiplied into that primitive's vertex colours (COLOR_0 x factor), so the shaded result is the same as two
  // materials; every draw material keeps colour factor 1 x the daylight balance.
  const formsMaterials = {};
  const formsDrawMaterialKey = {}; // packed material key -> draw material key
  const broadleafMaterials = {};
  const broadleafGeometries = new Map();
  const broadleafModels = {};
  const broadleafReady = new Set();
  let formsFoliage = null;
  function addFormsMaterials(meta = SITKAFORMS_PAYLOAD_META, maps = formsTextures, target = formsMaterials) {
    const groups = new Map();
    for (const [key, p] of Object.entries(meta.materials)) {
      const same = JSON.stringify([p.map, p.normal, p.normalScale, p.alpha, p.alphaCutoff, p.doubleSided]);
      if (!groups.has(same)) groups.set(same, []);
      groups.get(same).push(key);
    }
    for (const keys of groups.values()) {
      const p = meta.materials[keys[0]];
      const drawKey = keys[0] + keys.slice(1).map((k) => '+' + k.replace(/^sitkaforms-/, '')).join('');
      const cutout = p.alpha === 'MASK';
      const m = new MeshLambertMaterial({ color: 0xffffff, map: (p.map && maps[p.map]) || null,
        normalMap: (p.normal && maps[p.normal]) || null, vertexColors: true,
        ...(cutout ? { alphaTest: p.alphaCutoff, transparent: false, depthWrite: true, depthTest: true } : {}),
        side: p.doubleSided ? DoubleSide : FrontSide });
      m.normalScale = new Vector2(p.normalScale, p.normalScale);
      const balance = meta.species === SITKA_SPECIES_ID
        ? SITKA_FORMS_DAYLIGHT_BALANCE[cutout ? 'foliage' : 'wood']
        : TREES_DAYLIGHT_BALANCE[p.map] || [1, 1, 1];
      m.color.setRGB(balance[0], balance[1], balance[2]);
      m.userData.baseAlphaTest = cutout ? p.alphaCutoff : 0;
      m.userData.textureKey = p.map || null;
      m.name = 'asset-' + meta.species + '-' + drawKey;
      target[drawKey] = m;
      for (const k of keys) formsDrawMaterialKey[k] = drawKey;
      if (cutout && target === formsMaterials) formsFoliage = m;
    }
  }
  if (formsData) addFormsMaterials();
  // MG-06 crown-opacity list: every alpha cut-out crown material a living asset tree can draw with (realistic and V2-fallback
  // foliage, any impostor material, and pine foliage).
  const crownCutoutMaterials = () => [...Object.values(treesFoliageMaterials), ...treesImpostorMaterials, ...Object.values(v2FoliageMaterials),
    ...(pineFoliage ? [pineFoliage] : []), ...(formsFoliage ? [formsFoliage] : []),
    ...Object.values(broadleafMaterials).filter(m => m.userData.baseAlphaTest > 0)];
  const allMaterials = () => [...Object.values(barkMaterials), ...Object.values(v2FoliageMaterials), ...Object.values(treesMaterials),
    ...pineMaterials, ...(pineFoliage ? [pineFoliage] : []), cutEndMaterial, ...Object.values(formsMaterials), ...Object.values(broadleafMaterials)];

  const geometryCache = new Map();
  const geometryFor = (p) => {
    let geo = geometryCache.get(p.geometryKey);
    if (!geo) {
      geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(p.position, 3));
      geo.setAttribute('normal', new BufferAttribute(p.normal, 3, true));
      geo.setAttribute('uv', new BufferAttribute(p.uv, 2));
      if (p.color) geo.setAttribute('color', new BufferAttribute(p.color, 3)); // pine COLOR_0 tint (linear RGB)
      geo.setIndex(new BufferAttribute(p.index, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.name = 'asset-geometry-' + geometryCache.size;
      geometryCache.set(p.geometryKey, geo);
    }
    return geo;
  };
  const materialFor = (model, p, fromTrees) => {
    if (fromTrees && p.material && treesMaterials[p.material]) return treesMaterials[p.material];
    if (p.texture === 'cut-end') return cutEndMaterial;
    if (p.texture.endsWith('-foliage')) return model.speciesId === PINE_SPECIES_ID ? pineFoliage : v2FoliageMaterials[model.speciesId];
    return barkMaterialsByTexture[p.texture] || barkMaterials[model.speciesId];
  };
  const runtimeModel = (key, model, fromTrees) => Object.freeze({
    key,
    kind: model.kind,
    speciesId: model.speciesId,
    variant: model.variant,
    lod: model.lod,
    // Growth form of the active art variant. Older payload formats may also carry an impostor flag.
    growthForm: model.growthForm || null,
    impostor: Boolean(model.impostor),
    source: model.source,
    sourceSha256: model.sourceSha256 || null,
    reference: model.reference,
    stemJointM: model.stemJointM,
    triangles: model.triangles,
    primitives: Object.freeze(model.primitives.map((p, i) => Object.freeze({
      index: i,
      node: p.node,
      texture: p.texture,
      impostor: Boolean(p.impostor),
      role: p.texture === 'cut-end' ? 'cut-end' : (p.texture.endsWith('-foliage') || p.impostor ? 'foliage' : 'bark'),
      geometry: geometryFor(p),
      material: materialFor(model, p, fromTrees),
      triangles: p.indexCount / 3,
    }))),
  });
  // V2 models (living fallback + deadwood + Scots pine); the realistic TREES living models live in their own table and are served
  // for their keys while the TREES group is usable (not failed).
  // Living stand trees keep only their single LOD0 model (isDroppedTier): a LOD1 / LOD2 entry still present in the V2 or
  // PINE bytes never gets a geometry, material or table entry, so it can never be drawn or swapped in.
  const models = {};
  for (const [key, model] of Object.entries(data.models)) if (!isDroppedTier(model)) models[key] = runtimeModel(key, model, false);
  const treesModels = {};
  const treesSpecies = new Set();
  function addModels(payload, table) {
    const realistic = table === treesModels;
    for (const [key, source] of Object.entries(payload.models)) {
      if (table[key] || isDroppedTier(source)) continue;
      const model = runtimeModel(key, source, realistic);
      table[key] = model;
      if (realistic) treesSpecies.add(model.speciesId);
      if (realistic && model.stemJointM > 0) {
        const trunk = model.primitives.find((p) => p.node === 'Trunk');
        prepareStemJoint(trunk.geometry, model.stemJointM);
      }
    }
  }
  if (pineData) addModels(pineData, models);
  if (treesData) addModels(treesData, treesModels);
  // Display form models (key species:form:<Form>, variant form:<Form>). Their geometries live in their own cache:
  // the payload view indices of different blocks overlap. Every draw geometry carries the one FitStem morph target.
  const formsGeometries = new Map();
  const formsModels = {};
  // One geometry per draw material of a form: its packed primitives in pack order, each vertex colour times that primitive's
  // packed colour factor (see formsDrawMaterialKey), indices offset into the joined vertex range.
  function formsDrawGeometry(parts, meta, cache) {
    const geometryKey = meta.species + ':' + parts.map((p) => p.geometryKey).join('+');
    let geometry = cache.get(geometryKey);
    if (geometry) return geometry;
    const vertices = parts.reduce((n, p) => n + p.position.length / 3, 0);
    const indices = parts.reduce((n, p) => n + p.index.length, 0);
    const position = new Float32Array(vertices * 3);
    const normal = new Int8Array(vertices * 3);
    const uv = new Float32Array(vertices * 2);
    const color = new Float32Array(vertices * 3);
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let v = 0, i = 0;
    for (const p of parts) {
      const factor = meta.materials[p.material].colorFactor;
      position.set(p.position, v * 3);
      normal.set(p.normal, v * 3);
      uv.set(p.uv, v * 2);
      for (let k = 0; k < p.color.length; k++) color[v * 3 + k] = p.color[k] * factor[k % 3];
      for (let k = 0; k < p.index.length; k++) index[i + k] = p.index[k] + v;
      v += p.position.length / 3;
      i += p.index.length;
    }
    geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 3, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('color', new BufferAttribute(color, 3));
    geometry.setIndex(new BufferAttribute(index, 1));
    addSitkaFormStemFit(geometry);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.name = (meta.species === SITKA_SPECIES_ID ? 'sitka' : meta.species) + '-form-geometry-' + cache.size;
    cache.set(geometryKey, geometry);
    return geometry;
  }
  function addFormsModels(payload = formsData, meta = SITKAFORMS_PAYLOAD_META, target = formsModels,
                          materials = formsMaterials, cache = formsGeometries) {
    for (const [key, model] of Object.entries(payload.models)) {
      const draws = new Map(); // draw material key -> packed primitives, in pack order
      for (const p of model.primitives) {
        const drawKey = formsDrawMaterialKey[p.material];
        if (!draws.has(drawKey)) draws.set(drawKey, []);
        draws.get(drawKey).push(p);
      }
      target[key] = Object.freeze({
        key,
        kind: model.kind,
        speciesId: model.speciesId,
        variant: model.variant,
        lod: model.lod,
        growthForm: model.growthForm,
        impostor: false,
        source: model.source,
        sourceSha256: model.sourceSha256 || null,
        reference: model.reference,
        stemJointM: 0,
        triangles: model.triangles,
        // Unity fit data of this form (source height / radius, stem diameter profile).
        fit: meta.fit[model.growthForm],
        // Trunk and crown share one matrix in a form (Unity Fit), so a joined bark-role batch may span both nodes.
        primitives: Object.freeze([...draws].map(([drawKey, parts], i) => {
          const material = materials[drawKey];
          return Object.freeze({ index: i, node: parts[0].node, texture: parts[0].texture || parts[0].material, impostor: false,
            role: material.userData.baseAlphaTest ? 'foliage' : 'bark', geometry: formsDrawGeometry(parts, meta, cache), material,
            triangles: parts.reduce((n, p) => n + p.indexCount / 3, 0) });
        })),
      });
    }
  }
  if (formsData) addFormsModels();
  function installBroadleaf(name) {
    const meta = broadleafMeta(name);
    if (!treesSpecies.has(meta.species) || broadleafReady.has(name)) return;
    const payload = decodeBroadleafForms(name);
    addFormsMaterials(meta, treesTextures, broadleafMaterials);
    addFormsModels(payload, meta, broadleafModels, broadleafMaterials, broadleafGeometries);
    broadleafReady.add(name);
  }
  for (const name of ['oakforms', 'beechforms']) {
    if (!hasPack(name)) continue;
    try { installBroadleaf(name); }
    catch (error) { console.warn('Using Pass 5 for ' + name, error); }
  }
  // V2 deadwood texture keys per V2 species (B1): exactly the textures its stump / snag / fallen-log materials sample (that
  // species' V2 bark + V2 bark normal and the shared cut end). Never a ground image and never another species' bark.
  const deadwoodTextureKeys = {};
  for (const sp of V2_ASSET_SPECIES) {
    const keys = new Set();
    for (const kind of ['stump-fresh', 'snag', 'fallen-log']) {
      const model = models[sp + ':' + kind];
      if (!model) continue;
      for (const p of model.primitives) for (const k of (p.material.userData.textureKeys || [p.texture])) keys.add(k);
    }
    deadwoodTextureKeys[sp] = Object.freeze([...keys].sort());
  }

  // Three independent texture readiness groups:
  //   CORE  = the V2 textures (always the V2 block's own images) + ground textures: `ready` / `failed` / `error`. The V2
  //           deadwood fallbacks, the V2 living fallback and the supplied ground need only these, so they never wait for TREES.
  //   TREES = the realistic Sitka (Pass 7) / oak / beech textures: `treesState` 'pending' | 'ready' | 'failed' | 'unavailable'
  //           (payload decode failed). While 'pending' those living trees are hidden; 'ready' draws the realistic models;
  //           'failed' / 'unavailable' the V2 living models (once CORE is ready).
  //   PINE  = the six Scots pine textures. `pineState` 'pending' | 'ready' | 'failed' | 'unavailable'. Until pine is 'ready' the
  //           stand hides pine (invisible pick proxies only); it is never drawn with the generic procedural cone.
  // No group failure blocks another. `whenCoreReady` / `whenTreesReady` / `whenPineReady` settle independently (true = that
  // group's textures attached, false = failed or disposed). The adapter prepares required packs before building.
  // `whenReady` resolves once ALL have settled (true if CORE or pine became ready; diagnostics).
  let disposed = false;
  let ready = !canDecodeImages; // Node/headless without an Image decoder: geometry only, untextured materials.
  let failed = false;
  let error = null;
  let readyAtMs = null;
  let pineState = !pineData ? (packFailure('pine')?.state || 'unavailable') : (canDecodeImages ? 'pending' : 'ready');
  let pineTextureError = packFailure('pine')?.error || null;
  let treesState = !treesData ? 'unavailable' : (canDecodeImages ? 'pending' : 'ready');
  // SITKAFORMS texture group: 'pending' | 'ready' | 'failed' | 'unavailable'. Living Sitka draws the forms only once 'ready'.
  let formsState = !formsData ? (packFailure('sitkaforms')?.state || 'unavailable') : (canDecodeImages ? 'pending' : 'ready');
  let formsTextureError = packFailure('sitkaforms')?.error || formsError;
  let treesTextureError = null;
  let treesReadyAtMs = null;
  let coreSettled = !canDecodeImages;
  let pineSettled = !canDecodeImages || !pineData;
  let treesSettled = !canDecodeImages || !treesData;
  const startedMs = nowMs();
  const coreKeys = [...data.textureKeys, ...(groundData ? groundData.textureKeys : [])];
  // Which table / cache namespace a group's keys use: CORE and PINE images under their texture key, TREES under its own.
  const treesSource = { table: treesTextures, cacheKey: treesTextureCacheKey, file: (key) => TREES_PAYLOAD_TEXTURES[key].file };
  const plainSource = { table: textures, cacheKey: (key) => key, file: () => undefined };
  const formsSource = { table: formsTextures, cacheKey: (key) => 'sitkaforms:' + key, file: (key) => SITKAFORMS_PAYLOAD_TEXTURES[key].file };
  const attachImages = (keys, src) => {
    for (const key of keys) {
      const entry = assetImageCache.get(src.cacheKey(key));
      if (src.table[key].image === entry.image) continue; // already attached by another group sharing this image
      src.table[key].image = entry.image;
      src.table[key].needsUpdate = true;
    }
  };
  // Loads one group. Never rejects: resolves true once its textures are attached, false on a decode failure or after
  // disposal (a stale decode never touches released textures). Images already decoded by an earlier mount attach at once.
  const loadGroup = (keys, src, onReady, onFail) => {
    const entries = keys.map((key) => loadAssetImage(src.cacheKey(key), src.file(key)));
    if (entries.every((e) => e.image)) {
      attachImages(keys, src);
      onReady();
      return Promise.resolve(true);
    }
    return Promise.all(entries.map((e) => e.promise)).then(() => {
      if (disposed) return false;
      attachImages(keys, src);
      onReady();
      return true;
    }, (err) => {
      if (disposed) return false;
      onFail(String(err && err.message ? err.message : err));
      return false;
    });
  };
  const attachDeferredNormals = () => {
    for (const [material, key] of deferredNormals) {
      if (!textures[key] || disposed) continue;
      material.normalMap = textures[key];
      material.needsUpdate = true;
    }
  };
  let coreWhen = Promise.resolve(true);
  let pineWhen = Promise.resolve(Boolean(pineData));
  let treesWhen = Promise.resolve(Boolean(treesData));
  let formsWhen = Promise.resolve(Boolean(formsData));
  // V2 deadwood texture groups (B1), one per V2 species over deadwoodTextureKeys: a subset of CORE sharing its decoded images
  // (one decode per key), but settling on their own, so a slow, stalled or failed ground image (or another species' bark) never
  // holds or downgrades that species' V2 stumps, snags and fallen logs. State: 'pending' | 'ready' | 'failed' | 'none' (no V2
  // deadwood models). The stand hides V2 deadwood (pick proxies only) while 'pending' and draws it procedurally only on 'failed'.
  const deadwoodStates = {};
  const deadwoodErrors = {};
  const deadwoodWhens = {};
  for (const sp of V2_ASSET_SPECIES) {
    const keys = deadwoodTextureKeys[sp];
    deadwoodErrors[sp] = null;
    if (keys.length === 0) {
      deadwoodStates[sp] = 'none';
      deadwoodWhens[sp] = Promise.resolve(false);
    } else if (!canDecodeImages) {
      deadwoodStates[sp] = 'ready';
      deadwoodWhens[sp] = Promise.resolve(true);
    } else {
      deadwoodStates[sp] = 'pending';
      deadwoodWhens[sp] = loadGroup(keys, plainSource,
        () => { deadwoodStates[sp] = 'ready'; },
        (msg) => { deadwoodStates[sp] = 'failed'; deadwoodErrors[sp] = msg; });
    }
  }
  const deadwoodSettled = () => Object.values(deadwoodStates).every((s) => s !== 'pending');
  if (canDecodeImages) {
    coreWhen = loadGroup(coreKeys, plainSource,
      () => { ready = true; readyAtMs = nowMs(); coreSettled = true; },
      (msg) => { failed = true; error = msg; coreSettled = true; });
    if (pineData) {
      pineWhen = loadGroup(pineData.textureKeys, plainSource,
        () => { pineState = 'ready'; pineSettled = true; attachDeferredNormals(); },
        (msg) => { pineState = 'failed'; pineTextureError = msg; pineSettled = true; });
    }
    if (treesData) {
      treesWhen = loadGroup(treesOwnKeys, treesSource,
        () => { treesState = 'ready'; treesReadyAtMs = nowMs(); treesSettled = true; },
        (msg) => { treesState = 'failed'; treesTextureError = msg; treesSettled = true; });
    }
    if (formsData) {
      formsWhen = loadGroup(formsData.textureKeys, formsSource,
        () => { formsState = 'ready'; },
        (msg) => { formsState = 'failed'; formsTextureError = msg; });
    }
  }
  const whenReady = Promise.all([coreWhen, pineWhen, treesWhen, formsWhen, ...Object.values(deadwoodWhens)]).then(([coreOk, pineOk]) => !disposed && (coreOk || pineOk));

  // Living trees of the TREES species draw the realistic models while the TREES group is usable, else the V2 models. Each
  // species / art variant has exactly one model (LOD0); there is no level-of-detail argument.
  const treesUsable = () => Boolean(treesData) && treesState !== 'failed';
  const modelFor = (speciesId, variant) => {
    const key = assetTreeModelKey(speciesId, variant);
    if (typeof variant === 'string' && variant.startsWith(SITKA_FORM_VARIANT_PREFIX)) {
      if (broadleafPack(speciesId)) return treesState === 'ready' ? broadleafModels[speciesId + ':' + variant] || null : null;
      return speciesId === SITKA_SPECIES_ID && formsState === 'ready' ? formsModels[speciesId + ':' + variant] || null : null;
    }
    if (treesSpecies.has(speciesId) && treesUsable() && treesModels[key]) return treesModels[key];
    return models[key] || null;
  };
  // Asset species whose every art variant resolves; createAssetTreeLayer needs all of them. Scots pine is absent here only
  // if its payload failed to decode, in which case the stand hides pine (pick proxies only).
  const completeSpecies = new Set(ASSET_SPECIES.filter((sp) => ASSET_TREE_VARIANTS.every((v) => modelFor(sp, v))));
  // What the living trees of one asset species draw in a stand built now:
  //   'forms'      the single-tier rack-walk models,
  //   'trees'      the realistic TREES models (TREES group ready; CORE not needed),
  //   'v2'         the V2 living models (TREES unavailable or failed, CORE ready),
  //   'pine'       the Scots pine models (pine group ready),
  //   'hidden'     invisible pick proxies only while a group they wait for is pending (no fallback flash),
  //   'procedural' the procedural safety net (no usable textures: CORE failed and TREES failed / unavailable),
  //   'none'       disposed, or a species without supplied assets.
  const livingDrawSource = (speciesId) => {
    const usable = !disposed && completeSpecies.has(speciesId);
    // Sitka: the eight display forms once their pack is ready, whatever its stand-in pack (Pass 7, below) is doing: that one is
    // also read in idle time, while the forms are on show.
    if (usable && speciesId === SITKA_SPECIES_ID && formsState === 'ready') return 'forms';
    if (pendingPacks.has(speciesId)) return 'hidden';
    if (!usable) return 'none';
    if (speciesId === PINE_SPECIES_ID) return pineState === 'ready' ? 'pine' : 'hidden';
    if (speciesId === SITKA_SPECIES_ID && (pendingPacks.has('sitkaforms') || formsState === 'pending')) return 'hidden';
    const pack = broadleafPack(speciesId);
    if (pack && pendingPacks.has(pack)) return 'hidden';
    if (treesSpecies.has(speciesId) && treesState === 'ready') return broadleafReady.has(pack) ? 'forms' : 'trees';
    if (treesSpecies.has(speciesId) && treesState === 'pending') return 'hidden';
    if (ready && !failed) return 'v2';
    return failed ? 'procedural' : 'hidden';
  };
  // Sitka spruce in particular (diagnostics): the packed pass from the tree manifest ('pass7') | 'v2-fallback' | 'hidden' |
  // 'procedural' | 'none'.
  const sitkaDrawSource = () => {
    const s = livingDrawSource(SITKA_SPECIES_ID);
    if (s === 'forms') return 'sitka-forms';
    return s === 'trees' ? (manifest.passLabel(SITKA_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  };
  // Sessile oak in particular (diagnostics): the packed pass from the tree manifest ('pass5') | 'v2-fallback' | 'hidden' |
  // 'procedural' | 'none'.
  const oakDrawSource = () => {
    const s = livingDrawSource(OAK_SPECIES_ID);
    return s === 'trees' ? (manifest.passLabel(OAK_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  };
  // European beech in particular (diagnostics): the packed pass from the tree manifest ('pass5') | 'v2-fallback' | 'hidden' |
  // 'procedural' | 'none'.
  const beechDrawSource = () => {
    const s = livingDrawSource(BEECH_SPECIES_ID);
    return s === 'trees' ? (manifest.passLabel(BEECH_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  };
  // The Sitka display forms pack: state, bytes, the per-form model (source FBX, pin, triangles, materials) and its textures.
  const sitkaFormsDiagnostics = () => (formsData ? {
    state: api.sitkaFormsState,
    error: formsTextureError,
    format: formsData.format,
    source: formsData.source,
    binaryBytes: formsData.binaryBytes,
    decodeMs: formsData.decodeMs,
    forms: Object.fromEntries(Object.values(formsModels).map((m) => [m.growthForm, { key: m.key, variant: m.variant, source: m.source,
      sourceSha256: m.sourceSha256, triangles: m.triangles, reference: { ...m.reference }, materials: m.primitives.map((p) => p.material.name) }])),
    uniqueGeometries: formsGeometries.size,
    materials: Object.values(formsMaterials).map((m) => m.name),
    textures: formsData.textureKeys.map((k) => ({ key: k, ...formsData.textureMeta[k], decoded: Boolean(formsTextures[k] && formsTextures[k].image) })),
  } : { state: api.sitkaFormsState, error: formsTextureError });
  const textureDecoded = (key) => {
    if (treesShared[key]) return Boolean(textures[treesShared[key]] && textures[treesShared[key]].image);
    return Boolean(treesTextures[key] && treesTextures[key].image);
  };

  const api = {
    get ready() { return ready && !failed && !disposed; },
    get failed() { return failed; },
    get error() { return error; },
    // True once every readiness group has settled (ready or failed); the adapter waits on whenReady until then.
    get settled() { return (coreSettled && pineSettled && treesSettled && formsState !== 'pending' && deadwoodSettled()) || disposed; },
    get pineState() { return pendingPacks.has('pine') ? 'pending' : pineState; },
    get treesState() { return treesState; },
    get broadleafFormsKey() { return [...broadleafReady].join(','); },
    get sitkaFormsState() { return pendingPacks.has('sitkaforms') ? 'pending' : formsState; },
    // Whether the supplied models of one species may be drawn now (livingDrawSource 'forms' / 'trees' / 'v2' / 'pine').
    speciesReady(speciesId) {
      const s = livingDrawSource(speciesId);
      return s === 'forms' || s === 'trees' || s === 'v2' || s === 'pine';
    },
    livingDrawSource,
    sitkaDrawSource,
    textured: canDecodeImages,
    pendingPacks,
    // These packs can arrive after the first frame. Keep the mount's existing GPU objects and
    // publish a group only after all of its new textures have been prepared.
    async addPack(name, upload) {
      if (name === 'regen' || name === 'deadwood') {
        if (packs[name].ready) return;
        const pack = workshopPack(name);
        try {
          if (!pack.ready) throw new Error(pack.error || 'Incomplete ' + name);
          await upload(pack.textures);
          pack.loadedAfterMount = true;
          if (!disposed) packs[name] = pack;
        } finally {
          if (packs[name] !== pack) pack.dispose();
        }
        return;
      }

      if (name === 'oakforms' || name === 'beechforms') {
        installBroadleaf(name);
        api.foliageMaterials = Object.freeze(crownCutoutMaterials());
        return;
      }
      if (name === 'sitkaforms') {
        if (formsData) return;
        const payload = decodeSitkaFormsPayload();
        makeTextures(payload, payload.textureKeys, formsTextures);
        for (const key of payload.textureKeys) loadAssetImage(formsSource.cacheKey(key), formsSource.file(key));
        attachImages(payload.textureKeys, formsSource);
        await upload(payload.textureKeys.map(key => formsTextures[key]));
        if (disposed) return;
        formsData = payload;
        addFormsMaterials();
        addFormsModels();
        formsState = 'ready';
        formsTextureError = null;
        api.foliageMaterials = Object.freeze(crownCutoutMaterials());
        return;
      }
      const pine = name === 'pine';
      if (pine ? pineData : treesSpecies.has(name)) return;
      const payload = pine ? decodePinePayload() : decodeTreesPayload();
      const src = pine ? plainSource : treesSource;
      const keys = payload.textureKeys.filter(key => !src.table[key]);
      makeTextures(payload, keys, src.table);
      for (const key of keys) loadAssetImage(src.cacheKey(key), src.file(key));
      attachImages(keys, src);
      await upload(keys.map(key => src.table[key]));
      if (disposed) return;
      if (pine) {
        pineData = payload;
        addPineMaterials();
        addModels(payload, models);
        completeSpecies.add(PINE_SPECIES_ID);
        pineState = 'ready';
        pineTextureError = null;
        api.whenPineReady = Promise.resolve(true);
        attachDeferredNormals();
      } else {
        treesData = payload;
        addTreeMaterials();
        addModels(payload, treesModels);
      }
      api.models = Object.freeze({ ...models });
      api.treesModels = Object.freeze({ ...treesModels });
      api.foliageMaterials = Object.freeze(crownCutoutMaterials());
      api.species = Object.freeze([...completeSpecies]);
    },
    models: Object.freeze({ ...models }),
    treesModels: Object.freeze({ ...treesModels }),
    // MG-06: every alpha cut-out crown material of the living asset trees (crown opacity inspection aid only).
    foliageMaterials: Object.freeze(crownCutoutMaterials()),
    whenReady,
    // Per-group readiness: CORE = V2 + ground textures, TREES = realistic Sitka / oak / beech textures, PINE = Scots pine.
    whenCoreReady: coreWhen,
    whenTreesReady: treesWhen,
    whenPineReady: pineWhen,
    whenSitkaFormsReady: formsWhen,
    get groundTexture() { return textures['forest-floor'] || null; },
    // Sitka floor + extraction rack pack (null when absent): ground tiles, scatter props, relief maps and rack strip.
    ground: ground ? ground.api : null,
    // Workshop packs: stumps / brash / snags / fallen logs, and saplings / seedlings / shelters / undergrowth. Each has its
    // own state ('pending' | 'ready' | 'failed' | 'unavailable') and whenReady; neither affects `ready` / `settled`.
    get deadwoodPack() { return packs.deadwood; },
    get regenPack() { return packs.regen; },
    modelFor,
    // V2 deadwood fallbacks (stump-fresh / snag / fallen-log of the three V2 species): drawn once that species' own V2 deadwood
    // texture group is ready (deadwoodTextureState), independent of CORE's ground images.
    deadwoodFor(speciesId, kind) {
      return models[speciesId + ':' + kind] || null;
    },
    // V2 deadwood texture group of one V2 species: 'pending' | 'ready' | 'failed' | 'none' (not a V2 species, or disposed).
    deadwoodTextureState(speciesId) {
      if (disposed || !Object.prototype.hasOwnProperty.call(deadwoodStates, speciesId)) return 'none';
      return deadwoodStates[speciesId];
    },
    get deadwoodTextureStates() { return { ...deadwoodStates }; },
    // The texture keys each V2 species' deadwood group waits for, and its settle promise (true = attached, false = failed).
    deadwoodTextureKeys: Object.freeze({ ...deadwoodTextureKeys }),
    whenDeadwoodTexturesReady: Object.freeze({ ...deadwoodWhens }),
    // Asset species with every variant x LOD available (the V2 species always; Scots pine unless its block failed).
    species: Object.freeze([...completeSpecies]),
    hasSpecies(speciesId) {
      return completeSpecies.has(speciesId);
    },
    diagnostics() {
      // Per-tree triangles of the single model each species / art variant draws now (modelFor: the realistic TREES models
      // unless that group failed).
      const triangles = {};
      for (const sp of ASSET_SPECIES) {
        triangles[sp] = {};
        for (const v of ASSET_TREE_VARIANTS) triangles[sp][v] = modelFor(sp, v) ? modelFor(sp, v).triangles : null;
      }
      // Per-species manifest entries (null without a TREES block or without that species' block).
      const entryOf = (sp) => {
        const e = treesData ? manifest.entryFor(sp) : null;
        return e && e.blockKey ? e : null;
      };
      const sitkaMeta = entryOf(SITKA_SPECIES_ID);
      const oakMeta = entryOf(OAK_SPECIES_ID);
      const beechMeta = entryOf(BEECH_SPECIES_ID);
      // The one (LOD0) model of a TREES growth form: source GLB, pin, triangles, materials.
      const formModel = (sp, variant) => {
        const m = treesModels[assetTreeModelKey(sp, variant)] || null;
        return m ? { lod: m.lod, source: m.source, sourceSha256: m.sourceSha256, triangles: m.triangles, impostor: m.impostor,
          materials: m.primitives.map((p) => p.material.name) } : null;
      };
      return {
        ready: api.ready,
        failed,
        error,
        textured: canDecodeImages,
        format: data.format,
        source: data.source,
        binaryBytes: data.binaryBytes,
        decodeMs: data.decodeMs,
        textureReadyMs: readyAtMs === null ? null : Number((readyAtMs - startedMs).toFixed(3)),
        // Distinct model keys (the realistic TREES living models share the V2 living keys they replace).
        models: new Set([...Object.keys(models), ...Object.keys(treesModels)]).size,
        uniqueGeometries: geometryCache.size,
        // CORE textures (always the V2 block's own images) with their decode state.
        textures: data.textureKeys.map((k) => ({ key: k, ...data.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
        trianglesPerTree: triangles,
        materials: allMaterials().map((m) => m.name),
        foliageAlphaTest: ASSET_FOLIAGE_ALPHA_TEST,
        // Every stand tree draws its single LOD0 model; no LOD rules exist.
        treeLod: ASSET_TREE_LOD,
        species: [...completeSpecies],
        // What the living trees of each asset species draw now (see livingDrawSource).
        livingDrawSource: Object.fromEntries(ASSET_SPECIES.map((sp) => [sp, livingDrawSource(sp)])),
        // Realistic Sitka spruce (Pass 7) / sessile oak / beech living trees (TREES block; own 'trees' texture group).
        trees: treesData ? {
          state: treesState,
          error: treesTextureError,
          format: treesData.format,
          source: treesData.source,
          binaryBytes: treesData.binaryBytes,
          decodeMs: treesData.decodeMs,
          textureReadyMs: treesReadyAtMs === null ? null : Number((treesReadyAtMs - startedMs).toFixed(3)),
          species: manifest.species.slice(),
          models: Object.keys(treesModels).length,
          textures: treesData.textureKeys.map((k) => ({ key: k, ...treesData.textureMeta[k], decoded: textureDecoded(k) })),
          materials: Object.values(treesMaterials).map((m) => ({ name: m.name, texture: m.userData.textureKey, alphaTest: m.alphaTest,
            doubleSided: m.side === DoubleSide, vertexColors: m.vertexColors, normalScale: m.alphaTest > 0 ? null : m.normalScale.x })),
          sharedNormals: deferredNormals.map(([m, key]) => ({ material: m.name, texture: key, attached: Boolean(m.normalMap) })),
          // Sitka spruce Pass 7: what living Sitka draws now, the art variant -> growth form map, every form's LOD models
          // (source GLB, pin, triangles, impostor) and the state of each Sitka texture.
          sitka: {
            draws: sitkaDrawSource(),
            pass: sitkaMeta ? sitkaMeta.pass : null,
            formOfVariant: sitkaMeta ? { ...sitkaMeta.formOfVariant } : null,
            edgeOpenSide: sitkaMeta ? sitkaMeta.edgeOpenSide : null,
            forms: sitkaMeta ? Object.fromEntries(Object.entries(sitkaMeta.forms).map(([form, f]) => [form, {
              variant: f.variant,
              reference: { ...f.reference },
              model: formModel(SITKA_SPECIES_ID, f.variant),
            }])) : null,
            textures: treesData.textureKeys.filter((k) => k.startsWith(SITKA_SPECIES_ID + '-')).map((k) => ({ key: k, decoded: textureDecoded(k),
              group: treesShared[k] ? 'pine' : 'trees' })),
            v2FallbackTriangles: ASSET_TREE_VARIANTS.map((v) => (models[assetTreeModelKey(SITKA_SPECIES_ID, v)] ? models[assetTreeModelKey(SITKA_SPECIES_ID, v)].triangles : null)),
            displayForms: sitkaFormsDiagnostics(),
          },
          // Sessile oak (Pass 5): what living oak draws now, the variant key -> growth form map (the art variants draw the
          // interior form; the open-grown variant comes from the tree manifest), every form's LOD0 model and the state of each
          // oak texture (bark, bark normal, leaf atlas, leaf atlas normal).
          oak: {
            draws: oakDrawSource(),
            pass: oakMeta ? oakMeta.pass : null,
            revision: oakMeta ? oakMeta.revision : null,
            formOfVariant: oakMeta ? { ...oakMeta.formOfVariant } : null,
            openVariant: oakMeta ? manifest.variantForForm(OAK_SPECIES_ID, 'open') : null,
            openEdgeMinM: OAK_OPEN_EDGE_MIN_M,
            forms: oakMeta ? Object.fromEntries(Object.entries(oakMeta.forms).map(([form, f]) => [form, {
              variant: f.variant, reference: { ...f.reference }, model: formModel(OAK_SPECIES_ID, f.variant) }])) : null,
            textures: treesData.textureKeys.filter((k) => k.startsWith(OAK_SPECIES_ID + '-')).map((k) => ({ key: k, decoded: textureDecoded(k), group: 'trees' })),
          },
          // European beech Pass 5: what living beech draws now, the variant key -> growth form map (the art variants draw the
          // woodland form; the open-grown variant comes from the tree manifest), every form's one model (source GLB, pin, triangles,
          // materials) and reference, and the state of each beech texture (bark, bark normal, leaf, leaf normal).
          beech: {
            draws: beechDrawSource(),
            pass: beechMeta ? beechMeta.pass : null,
            revision: beechMeta ? beechMeta.revision : null,
            formOfVariant: beechMeta ? { ...beechMeta.formOfVariant } : null,
            openVariant: beechMeta ? manifest.variantForForm(BEECH_SPECIES_ID, 'open') : null,
            openEdgeMinM: OAK_OPEN_EDGE_MIN_M,
            forms: beechMeta ? Object.fromEntries(Object.entries(beechMeta.forms).map(([form, f]) => [form, {
              variant: f.variant, reference: { ...f.reference }, model: formModel(BEECH_SPECIES_ID, f.variant) }])) : null,
            textures: treesData.textureKeys.filter((k) => k.startsWith(BEECH_SPECIES_ID + '-')).map((k) => ({ key: k, decoded: textureDecoded(k), group: 'trees' })),
          },
        } : { state: 'unavailable', error: treesError, sitka: { draws: sitkaDrawSource(), displayForms: sitkaFormsDiagnostics() }, oak: { draws: oakDrawSource() }, beech: { draws: beechDrawSource() } },
        pine: pineData ? {
          format: pineData.format,
          source: pineData.source,
          binaryBytes: pineData.binaryBytes,
          decodeMs: pineData.decodeMs,
          textures: pineData.textureKeys.map((k) => ({ key: k, ...pineData.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
          materials: [...pineMaterials, pineFoliage].map((m) => m.name),
          state: pineState,
          error: pineTextureError,
        } : { state: api.pineState, error: packFailure('pine')?.error || pineTextureError || pineError },
        ground: groundData ? {
          format: groundData.format,
          source: groundData.source,
          binaryBytes: groundData.binaryBytes,
          decodeMs: groundData.decodeMs,
          tileM: groundData.groundTileM,
          textures: groundData.textureKeys.map((k) => ({ key: k, ...groundData.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
          props: Object.values(groundData.props).map((p) => ({ key: p.key, triangles: p.triangles, densityPerM2: p.densityPerM2, dimensionsM: p.dimensionsM })),
          relief: { width: groundData.relief.width, height: groundData.relief.height, tileM: groundData.relief.tileM, peakToPeakM: groundData.relief.peakToPeakM },
          rack: { triangles: groundData.rack.triangles, widthM: groundData.rack.widthM, lengthM: groundData.rack.lengthM, gaugeM: groundData.rack.gaugeM,
            relief: { width: groundData.rack.relief.width, height: groundData.rack.relief.height } },
        } : { error: groundError },
        // V2 deadwood texture groups per V2 species (B1): state, decode error and the exact keys each waits for.
        v2Deadwood: Object.fromEntries(V2_ASSET_SPECIES.map((sp) => [sp, { state: deadwoodStates[sp], error: deadwoodErrors[sp],
          textures: deadwoodTextureKeys[sp].slice() }])),
        deadwoodPack: packs.deadwood.diagnostics(),
        regenPack: packs.regen.diagnostics(),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of geometryCache.values()) g.dispose();
      geometryCache.clear();
      for (const m of allMaterials()) m.dispose();
      if (ground) ground.dispose();
      for (const t of Object.values(textures)) t.dispose();
      for (const t of Object.values(treesTextures)) t.dispose();
      for (const g of formsGeometries.values()) g.dispose();
      formsGeometries.clear();
      for (const g of broadleafGeometries.values()) g.dispose();
      broadleafGeometries.clear();
      for (const t of Object.values(formsTextures)) t.dispose();
      packs.deadwood.dispose();
      packs.regen.dispose();
    },
  };
  return api;
}

// ---------------------------------------------------------------------------------------------------------------
// Countryside surround hedgerow trees (Spring Hawthorn + shared realistic sessile oak and European beech).
// PRESENTATION ONLY: fixed mature sizes from the surround layout records, zero simulation/picking/save impact.
// Drawn in a sibling scene group ('surround-hedgerow-trees') owned by adapter.js so 'surround' stays texture-isolated.
// ---------------------------------------------------------------------------------------------------------------

// Matches SURROUND_MIST / SURROUND_PALETTE.mist (#e9eef0) so far hedgerow trees and banks fade cleanly into the warm summer haze.
export const HEDGEROW_MIST = Object.freeze({
  colorHex: 0xe9eef0,
  nearShare: 0.35,
  hazeStartM: 28,
  hazeEndM: 95,
  fullM: 185,
});

// Hedgerow oak uses Pass 5 woodland. Its wood and foliage both fit the layout envelope (6.87 m at 20 m height).
// All three hedgerow beeches use the Pass 5 woodland form. Its Trunk contains the branches, so wood and sprays
// share the horizontal fit to the layout envelope (4.98, 5.19 or 5.22 m at 23 m). Height and ground contact stay fixed.
// Since the stand trees became LOD0-only (2026-12-11) the shared oak / beech hedgerow trees draw that LOD0 model, so the oak carries
// the layout's envelope too (6.87 / 20, the countryside surround module's SURROUND_HEDGEROW_MODELS.oak) and hedgerowCrownFitXZ
// narrows it the same way whenever a repacked oak model would reach beyond it.
export const HEDGEROW_MODEL_MAP = Object.freeze({
  'hawthorn-01': Object.freeze({ speciesId: 'hawthorn', variant: 'a' }),
  'hawthorn-02': Object.freeze({ speciesId: 'hawthorn', variant: 'b' }),
  'hawthorn-03': Object.freeze({ speciesId: 'hawthorn', variant: 'gnarled_c' }),
  oak: Object.freeze({ speciesId: 'sessile-oak', variant: 'mature', crownEnvelopeRatio: 6.87 / 20 }),
  'beech-01': Object.freeze({ speciesId: 'beech', variant: 'mature', crownEnvelopeRatio: 4.98 / 23 }),
  'beech-02': Object.freeze({ speciesId: 'beech', variant: 'dominant', crownEnvelopeRatio: 5.19 / 23 }),
  'beech-03': Object.freeze({ speciesId: 'beech', variant: 'suppressed', crownEnvelopeRatio: 5.22 / 23 }),
});

// Horizontal crown factor (<= 1, floored to 1e-4 so the drawn reach never exceeds the envelope) that keeps a shared hedgerow model's
// drawn plan reach (max radial vertex distance over the given models - now the single LOD0 model - per metre of its reference
// height) inside the layout's crownEnvelopeRatio; 1 for a model without one or already inside it. Presentation only.
export function hedgerowCrownFitXZ(spec, lodModels) {
  if (!spec || !(spec.crownEnvelopeRatio > 0)) return 1;
  let ratio = 0;
  for (const m of lodModels) {
    if (!m || !(m.reference && m.reference.heightM > 0)) continue;
    for (const p of m.primitives) {
      const pos = p.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) ratio = Math.max(ratio, Math.hypot(pos.getX(i), pos.getZ(i)) / m.reference.heightM);
    }
  }
  if (!(ratio > spec.crownEnvelopeRatio)) return 1;
  return Math.floor((spec.crownEnvelopeRatio / ratio) * 1e4) / 1e4;
}

function applyHedgerowMist(material, uniforms, tag) {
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
    shader.fragmentShader = [
      'varying vec3 vSurroundWorld;',
      'uniform vec3 uSurroundMistColor;',
      'uniform vec4 uSurroundMistRange;',
      'uniform vec4 uSurroundMistBox;',
    ].join('\n') + '\n' + shader.fragmentShader.replace('#include <fog_fragment>', [
      '#include <fog_fragment>',
      'vec2 surroundQ = max(uSurroundMistBox.xy - vSurroundWorld.xz, vSurroundWorld.xz - uSurroundMistBox.zw);',
      'float surroundDist = length(max(surroundQ, vec2(0.0)));',
      'float surroundMist = uSurroundMistRange.x * smoothstep(uSurroundMistRange.y, uSurroundMistRange.z, surroundDist)',
      '  + (1.0 - uSurroundMistRange.x) * smoothstep(uSurroundMistRange.z * 0.9, uSurroundMistRange.w, surroundDist);',
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, uSurroundMistColor, surroundMist);',
    ].join('\n'));
  };
  material.customProgramCacheKey = () => 'ccf-hedgerow-mist-' + tag;
  return material;
}

function unavailableHedgerowPrimitives(message) {
  const { state, error } = packFailure('hedgerow') || { state: 'unavailable', error: message };
  return Object.freeze({
    state,
    ready: false,
    error,
    whenReady: Promise.resolve(false),
    modelFor() { return null; },
    setMistBox() {},
    resources() { return { geometries: [], materials: [], textures: [] }; },
    diagnostics() {
      return { state, ready: false, error, models: [], textures: [], materials: [] };
    },
    dispose() {},
    disposed: false,
  });
}

// Per-mount GPU resources for realistic countryside hedgerow trees:
//   - Spring Hawthorn (three variants at LOD0): geometries, 1 shared bark material, 1 shared foliage material, and
//     1 shared 1k texture set (bark and blossom/leaf cutout) owned and disposed once here.
//   - Sessile oak + European beech: reuses the existing BufferGeometries and 1k textures already owned by `assets`
//     (zero texture or geometry duplication), wrapped in per-species mist-faded hedgerow materials owned here so
//     stand crown-opacity toggles never affect countryside hedgerows.
// Deferred image loading: waits for CORE readiness (and, while the realistic oak / beech come from the TREES block, for the TREES
// texture group that holds their textures) before starting the 2 hawthorn Image decodes so cold mount CORE readiness counts stay
// untouched; if CORE, TREES or hawthorn fails, the surround keeps its stylised broadleaf fallback.
export function createHedgerowPrimitives(assets) {
  const canDecodeImages = typeof Image === 'function' && typeof document !== 'undefined';
  let data;
  try {
    data = decodeHedgerowPayload();
  } catch (err) {
    return unavailableHedgerowPrimitives('hedgerow payload decode failed: ' + String(err && err.message ? err.message : err));
  }
  const hasOak = Boolean(assets && typeof assets.hasSpecies === 'function' && assets.hasSpecies('sessile-oak'));
  const hasBeech = Boolean(assets && typeof assets.hasSpecies === 'function' && assets.hasSpecies('beech'));
  if (!hasOak || !hasBeech) {
    return unavailableHedgerowPrimitives('shared sessile-oak / beech models unavailable');
  }

  const mistHex = HEDGEROW_MIST.colorHex;
  const uniforms = {
    color: { value: new Vector3(((mistHex >> 16) & 255) / 255, ((mistHex >> 8) & 255) / 255, (mistHex & 255) / 255) },
    range: { value: new Vector4(HEDGEROW_MIST.nearShare, HEDGEROW_MIST.hazeStartM, HEDGEROW_MIST.hazeEndM, HEDGEROW_MIST.fullM) },
    box: { value: new Vector4(0, 0, 0, 0) },
  };

  // Owned hawthorn textures (1 shared 1k set across all three variants).
  const textures = {};
  if (canDecodeImages) {
    for (const key of data.textureKeys) {
      const tex = new Texture();
      configureAssetTexture(tex, key, data.textureMeta[key]);
      textures[key] = tex;
    }
  }

  // Owned materials: one bark + one foliage per species (hawthorn, sessile-oak, beech).
  const hawthornBark = applyHedgerowMist(new MeshLambertMaterial({
    color: 0xffffff,
    map: textures['hawthorn-bark'] || null,
    vertexColors: true,
  }), uniforms, 'bark-vc');
  hawthornBark.name = 'hedgerow-hawthorn-bark';

  const hawthornFoliage = applyHedgerowMist(new MeshLambertMaterial({
    color: 0xffffff,
    map: textures['hawthorn-foliage'] || null,
    alphaToCoverage: true,
    alphaTest: ASSET_FOLIAGE_ALPHA_TEST,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    side: DoubleSide,
    vertexColors: true,
  }), uniforms, 'foliage-vc');
  hawthornFoliage.name = 'hedgerow-hawthorn-foliage';

  const cloneSpeciesMaterials = (speciesId) => {
    const sample = assets.modelFor(speciesId, 'mature');
    const barkSrc = sample && sample.primitives.find((p) => p.role === 'bark');
    const foliageSrc = sample && sample.primitives.find((p) => p.role === 'foliage');
    const bMat = barkSrc ? barkSrc.material : null;
    const fMat = foliageSrc ? foliageSrc.material : null;
    const vcBark = Boolean(bMat && bMat.vertexColors);
    const vcFoliage = Boolean(fMat && fMat.vertexColors);
    const bark = applyHedgerowMist(new MeshLambertMaterial({
      color: bMat ? bMat.color.clone() : 0xffffff,
      map: bMat ? bMat.map : null,
      normalMap: bMat ? bMat.normalMap : null,
      vertexColors: vcBark,
    }), uniforms, vcBark ? 'bark-vc' : 'bark');
    if (bMat && bMat.normalScale) bark.normalScale = bMat.normalScale.clone();
    bark.name = 'hedgerow-' + speciesId + '-bark';

    const foliage = applyHedgerowMist(new MeshLambertMaterial({
      color: fMat ? fMat.color.clone() : 0xffffff,
      map: fMat ? fMat.map : null,
      alphaTest: fMat && Number.isFinite(fMat.alphaTest) && fMat.alphaTest > 0 ? fMat.alphaTest : ASSET_FOLIAGE_ALPHA_TEST,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      side: DoubleSide,
      vertexColors: vcFoliage,
    }), uniforms, vcFoliage ? 'foliage-vc' : 'foliage');
    foliage.name = 'hedgerow-' + speciesId + '-foliage';
    return { bark, foliage, impostor: null };
  };
  // An impostor primitive of a realistic TREES model (none in the LOD0-only block; kept for a block that carries one): its own
  // owned hedgerow material sampling the impostor texture (never the leaf atlas), double-sided, COLOR_0 tint. Created once, the
  // first time a hedgerow model meets an impostor primitive.
  const impostorMaterialFor = (speciesId, src) => {
    const mats = speciesMaterials[speciesId];
    if (!mats.impostor) {
      mats.impostor = applyHedgerowMist(new MeshLambertMaterial({
        color: 0xffffff,
        map: src ? src.map : null,
        alphaTest: ASSET_FOLIAGE_ALPHA_TEST,
        transparent: false,
        depthWrite: true,
        depthTest: true,
        side: DoubleSide,
        vertexColors: Boolean(src && src.vertexColors),
      }), uniforms, src && src.vertexColors ? 'foliage-vc' : 'foliage');
      mats.impostor.name = 'hedgerow-' + speciesId + '-impostor';
      ownedMaterials.push(mats.impostor);
    }
    return mats.impostor;
  };

  const oakMats = cloneSpeciesMaterials('sessile-oak');
  const beechMats = cloneSpeciesMaterials('beech');
  const ownedMaterials = [hawthornBark, hawthornFoliage, oakMats.bark, oakMats.foliage, beechMats.bark, beechMats.foliage];
  const speciesMaterials = {
    hawthorn: { bark: hawthornBark, foliage: hawthornFoliage },
    'sessile-oak': oakMats,
    beech: beechMats,
  };

  // Owned hawthorn BufferGeometries (deduped by geometryKey).
  const geometryCache = new Map();
  const geometryFor = (p) => {
    let geo = geometryCache.get(p.geometryKey);
    if (!geo) {
      geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(p.position, 3));
      geo.setAttribute('normal', new BufferAttribute(p.normal, 3, true));
      geo.setAttribute('uv', new BufferAttribute(p.uv, 2));
      if (p.color) geo.setAttribute('color', new BufferAttribute(p.color, 3));
      geo.setIndex(new BufferAttribute(p.index, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.name = 'hedgerow-geometry-' + geometryCache.size;
      geometryCache.set(p.geometryKey, geo);
    }
    return geo;
  };

  // Each hedgerow model has one interactive slot at every distance.
  const lod = ASSET_TREE_LOD;
  const models = {};
  for (const [modelId, spec] of Object.entries(HEDGEROW_MODEL_MAP)) {
    const mats = speciesMaterials[spec.speciesId];
    const hawthorn = spec.speciesId === 'hawthorn';
    // Shared oak / beech hedgerow crown factor (see HEDGEROW_MODEL_MAP), from the single LOD0 model they draw.
    const crownFitXZ = hawthorn ? 1 : hedgerowCrownFitXZ(spec, [assets.modelFor(spec.speciesId, spec.variant)]);
    const slotKey = modelId + ':' + lod;
    if (hawthorn) {
      const raw = data.models['hawthorn:' + spec.variant + ':' + lod];
      if (!raw) continue;
      models[slotKey] = Object.freeze({
        key: slotKey,
        modelId,
        speciesId: 'hawthorn',
        variant: spec.variant,
        lod,
        source: raw.source,
        reference: raw.reference,
        triangles: raw.triangles,
        primitives: Object.freeze(raw.primitives.map((p, i) => Object.freeze({
          index: i,
          node: p.node,
          texture: p.texture,
          role: p.texture.endsWith('-foliage') ? 'foliage' : 'bark',
          geometry: geometryFor(p),
          material: p.texture.endsWith('-foliage') ? mats.foliage : mats.bark,
          triangles: p.indexCount / 3,
        }))),
      });
    } else {
      const shared = assets.modelFor(spec.speciesId, spec.variant);
      if (!shared) continue;
      models[slotKey] = Object.freeze({
        key: slotKey,
        modelId,
        speciesId: spec.speciesId,
        variant: spec.variant,
        lod,
        source: shared.source,
        reference: shared.reference,
        triangles: shared.triangles,
        crownFitXZ,
        primitives: Object.freeze(shared.primitives.map((p, i) => Object.freeze({
          index: i,
          node: p.node,
          texture: p.texture,
          role: p.role,
          geometry: p.geometry, // shared from assets (never disposed by hedgerow)
          // An impostor primitive (none in the LOD0-only block) samples its own texture, never the leaf atlas.
          impostor: Boolean(p.impostor),
          material: p.impostor ? impostorMaterialFor(spec.speciesId, p.material) : p.role === 'foliage' ? mats.foliage : mats.bark,
          triangles: p.triangles,
        }))),
      });
    }
  }

  let disposed = false;
  let state = canDecodeImages ? 'pending' : 'ready';
  let error = null;
  let readyMs = null;
  const startedMs = nowMs();

  const attachHawthornTextures = () => {
    for (const key of data.textureKeys) {
      textures[key].image = assetImageCache.get(key).image;
      textures[key].needsUpdate = true;
    }
    state = 'ready';
    readyMs = nowMs();
    return true;
  };

  let whenReady = Promise.resolve(true);
  if (canDecodeImages) {
    const startHawthornDecode = () => {
      if (disposed) return Promise.resolve(false);
      const entries = data.textureKeys.map((key) => loadAssetImage(key));
      if (entries.every((e) => e.image)) return Promise.resolve(attachHawthornTextures());
      return Promise.all(entries.map((e) => e.promise)).then(
        () => (disposed ? false : attachHawthornTextures()),
        (err) => {
          if (disposed) return false;
          state = 'failed';
          error = String(err && err.message ? err.message : err);
          return false;
        },
      );
    };
    // The cloned oak / beech materials sample the realistic TREES textures unless that block is unavailable or failed (then the
    // V2 living models' CORE textures); wait for the group that holds them as well as for CORE.
    const treesGroup = assets.treesState === 'pending' || assets.treesState === 'ready';
    if (assets.ready && (!treesGroup || assets.treesState === 'ready')) {
      // CORE (and TREES) already ready synchronously (e.g., remount with cached images): attach/start at once.
      const allCached = data.textureKeys.every((key) => {
        const e = assetImageCache.get(key);
        return Boolean(e && e.image);
      });
      whenReady = allCached ? Promise.resolve(attachHawthornTextures()) : startHawthornDecode();
    } else {
      const corePromise = assets.whenCoreReady || assets.whenReady || Promise.resolve(false);
      const treesPromise = treesGroup && assets.whenTreesReady ? assets.whenTreesReady : Promise.resolve(true);
      whenReady = Promise.all([corePromise, treesPromise]).then(([coreOk, treesOk]) => {
        if (disposed) return false;
        if (!coreOk || !treesOk) {
          state = 'failed';
          error = (coreOk ? 'TREES' : 'CORE') + ' textures unavailable for shared oak / beech hedgerow trees';
          return false;
        }
        return startHawthornDecode();
      });
    }
  }

  return {
    get state() { return disposed ? 'disposed' : state; },
    get ready() { return state === 'ready' && !disposed; },
    get error() { return error; },
    whenReady,
    models: Object.freeze(models),
    modelFor(modelId) {
      return models[modelId + ':' + ASSET_TREE_LOD] || null;
    },
    setMistBox(minX, minZ, maxX, maxZ) { uniforms.box.value.set(minX, minZ, maxX, maxZ); },
    resources() {
      return {
        geometries: [...geometryCache.values()],
        materials: ownedMaterials.slice(),
        textures: Object.values(textures),
      };
    },
    diagnostics() {
      return {
        state: disposed ? 'disposed' : state,
        ready: state === 'ready' && !disposed,
        error,
        format: data.format,
        source: data.source,
        binaryBytes: data.binaryBytes,
        decodeMs: data.decodeMs,
        textureReadyMs: readyMs === null ? null : Number((readyMs - startedMs).toFixed(3)),
        models: Object.values(models).map((m) => ({ key: m.key, speciesId: m.speciesId, variant: m.variant, lod: m.lod, triangles: m.triangles, source: m.source,
          crownFitXZ: m.crownFitXZ === undefined ? 1 : m.crownFitXZ })),
        uniqueHawthornGeometries: geometryCache.size,
        textures: data.textureKeys.map((k) => ({ key: k, ...data.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
        materials: ownedMaterials.map((m) => ({ name: m.name, alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage, doubleSided: m.side === DoubleSide, vertexColors: m.vertexColors })),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of geometryCache.values()) g.dispose();
      geometryCache.clear();
      for (const m of ownedMaterials) m.dispose();
      for (const t of Object.values(textures)) t.dispose();
    },
    get disposed() { return disposed; },
  };
}

const noHedgerowRaycast = () => {};

// Builds the per-footprint instanced hedgerow tree group ('surround-hedgerow-trees'), sibling to 'surround'.
// Non-pickable, presentationOnly / displayOnly, castShadow false, zero simulated trees.
// Spring Hawthorn starts at ground level. Oak and beech retain their authored 5 cm burial.
// dispose() is idempotent and releases ONLY the per-layer InstancedMesh instances (never shared geometries/materials/textures).
export function buildHedgerowTreesLayer(layout, groundAt, hedgerow) {
  const rootGroup = new Group();
  rootGroup.name = 'surround-hedgerow-trees';
  rootGroup.userData = { role: 'surround', part: 'hedgerow-trees', presentationOnly: true, displayOnly: true, pickable: false };
  rootGroup.raycast = noHedgerowRaycast;
  rootGroup.castShadow = false;
  const instancedMeshes = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const m of instancedMeshes) m.dispose();
    instancedMeshes.length = 0;
    rootGroup.clear();
  };
  const resources = () => ({ geometries: [], materials: [], textures: [], instancedMeshes: instancedMeshes.slice() });

  if (!layout || !layout.available || !hedgerow || !hedgerow.ready || typeof groundAt !== 'function') {
    const summary = Object.freeze({
      drawn: false,
      fallback: true,
      displayOnly: true,
      presentationOnly: true,
      simulatedTrees: 0,
      trees: 0,
      drawCalls: 0,
      triangles: 0,
      lodCounts: Object.freeze({ 0: 0 }),
      bySpecies: Object.freeze({ hawthorn: 0, 'sessile-oak': 0, beech: 0 }),
      byModel: Object.freeze({}),
    });
    return { rootGroup, summary, resources, dispose, get disposed() { return disposed; } };
  }

  const fp = layout.footprint;
  hedgerow.setMistBox(fp.minXM, -fp.maxZM, fp.maxXM, -fp.minZM);

  const buckets = new Map();
  const lodCounts = { 0: 0 };
  const bySpecies = { hawthorn: 0, 'sessile-oak': 0, beech: 0 };
  const byModel = {};
  let totalTrees = 0;

  for (const t of layout.trees || []) {
    if (!t || t.kind === 'willow') continue;
    const modelId = t.model && HEDGEROW_MODEL_MAP[t.model] ? t.model : 'hawthorn-01';
    const model = hedgerow.modelFor(modelId);
    if (!model) continue;
    const lod = model.lod;
    const bKey = modelId + ':' + lod;
    let bucket = buckets.get(bKey);
    if (!bucket) {
      bucket = { modelId, lod, model, items: [] };
      buckets.set(bKey, bucket);
    }
    bucket.items.push(t);
    lodCounts[lod] += 1;
    bySpecies[model.speciesId] = (bySpecies[model.speciesId] || 0) + 1;
    byModel[modelId] = (byModel[modelId] || 0) + 1;
    totalTrees += 1;
  }

  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  const colour = new Color();
  let triangles = 0;

  for (const bKey of [...buckets.keys()].sort()) {
    const { modelId, lod, model, items } = buckets.get(bKey);
    const refH = model.reference && model.reference.heightM > 0 ? model.reference.heightM : 6.2;
    // Hedgerow beech crowns are narrowed horizontally to the layout clearance envelope (crownFitXZ; 1 for every other model).
    const fit = Number.isFinite(model.crownFitXZ) ? model.crownFitXZ : 1;
    const matrices = new Array(items.length);
    const crownMatrices = new Array(items.length);
    const tints = new Float32Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const t = items[i];
      const s = t.h / refH;
      const y = groundAt(t.xM, t.zM);
      dummy.position.set(t.xM, y, -t.zM);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      matrices[i] = dummy.matrix.clone();
      if (fit !== 1) {
        dummy.scale.set(s * fit, s, s * fit);
        dummy.updateMatrix();
        crownMatrices[i] = dummy.matrix.clone();
      } else crownMatrices[i] = matrices[i];
      tints[i] = Math.min(1.08, Math.max(0.86, Number.isFinite(t.tint) ? t.tint : 1));
    }
    for (const prim of model.primitives) {
      const mesh = new InstancedMesh(prim.geometry, prim.material, items.length);
      // Hedgerows scale the whole oak uniformly, so its native stem joint already matches.
      if (prim.geometry.morphAttributes.position) {
        const neutral = { morphTargetInfluences: [0, 0, 0] };
        for (let i = 0; i < items.length; i++) mesh.setMorphAt(i, neutral);
        mesh.morphTexture.needsUpdate = true;
      }
      const fitWood = model.speciesId === BEECH_SPECIES_ID && prim.node === 'Trunk';
      const transforms = prim.node === 'Crown' || fitWood ? crownMatrices : matrices;
      for (let i = 0; i < items.length; i++) {
        mesh.setMatrixAt(i, transforms[i]);
        const c = tints[i];
        mesh.setColorAt(i, colour.setRGB(c, c, c));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = 'surround-hedgerow-' + modelId + '-lod' + lod + '-' + prim.node.toLowerCase() + '-' + prim.role;
      mesh.userData = {
        role: 'surround',
        part: 'hedgerow-tree',
        model: modelId,
        species: model.speciesId,
        lod,
        node: prim.node,
        primitiveRole: prim.role,
        presentationOnly: true,
        displayOnly: true,
        pickable: false,
      };
      mesh.raycast = noHedgerowRaycast;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      instancedMeshes.push(mesh);
      rootGroup.add(mesh);
      triangles += prim.triangles * items.length;
    }
  }

  const summary = Object.freeze({
    drawn: instancedMeshes.length > 0,
    fallback: instancedMeshes.length === 0,
    displayOnly: true,
    presentationOnly: true,
    simulatedTrees: 0,
    trees: totalTrees,
    drawCalls: instancedMeshes.length,
    triangles,
    lodCounts: Object.freeze({ ...lodCounts }),
    bySpecies: Object.freeze({ ...bySpecies }),
    byModel: Object.freeze({ ...byModel }),
  });
  return { rootGroup, summary, resources, dispose, get disposed() { return disposed; } };
}

// ---------------------------------------------------------------------------------------------------------------
// Hedgerow Foundation banks (generated HEDGEBANK block, view25d/assets/pack-hedgebank.py; task multi-2d-hedgerow-foundation-v1):
// the owner-approved modular sod bank + shrub kit (full_a, full_b, field_low, gappy 6 m modules and the 2.5 m endcap, each at
// LOD0/1/2) laid along the surround layout's hedgerowBanks plan (the countryside surround module). PRESENTATION ONLY: zero simulation, picking
// or save impact. Drawn in the sibling scene group 'surround-hedgerow-banks' owned by adapter.js (beside
// 'surround-hedgerow-trees', so the hedgerow trees group and 'surround' stay texture-isolated).
// ---------------------------------------------------------------------------------------------------------------

let decodedHedgebankPayload = null;

// Fifteen kit models + one shared 1k texture set (bank albedo, bank normal, foliage cutout). Decoded once per page.
export function decodeHedgebankPayload() {
  if (decodedHedgebankPayload) return decodedHedgebankPayload;
  decodedHedgebankPayload = decodeModelPayload(HEDGEBANK_PAYLOAD_META, HEDGEBANK_PAYLOAD_MESH, HEDGEBANK_PAYLOAD_TEXTURES);
  return decodedHedgebankPayload;
}

export const HEDGEBANK_MODULES = Object.freeze(['full_a', 'full_b', 'field_low', 'gappy', 'endcap']);
// Static LOD by distance of a module from the stand union (like the hedgerow trees): LOD0 up to the first value (the
// woodland perimeter hedgebank, where hedgerow trees sprout from it), LOD1 up to the second (the lane and the nearest field
// hedges), LOD2 beyond. Budget: on the two-rack synthetic stand this keeps the banks to roughly the triangle count of the
// stand itself (measured in the build handoff).
export const HEDGEBANK_LOD_DISTANCES_M = Object.freeze([10, 40]);

function unavailableHedgebankPrimitives(message) {
  const { state, error } = packFailure('hedgebank') || { state: 'unavailable', error: message };
  return Object.freeze({
    state,
    ready: false,
    error,
    whenReady: Promise.resolve(false),
    models: Object.freeze({}),
    modelFor() { return null; },
    setMistBox() {},
    resources() { return { geometries: [], materials: [], textures: [] }; },
    diagnostics() { return { state, ready: false, error, models: [], textures: [], materials: [] }; },
    dispose() {},
    disposed: false,
  });
}

// Per-mount GPU resources for the Hedgerow Foundation banks: deduplicated BufferGeometries, ONE shared bank material (sod
// bank + shrub stems / stakes: map + normal map + COLOR_0 tint, opaque, single-sided, matte Lambert) and ONE shared foliage
// material (cutout map, alphaTest 0.45, alphaToCoverage, double-sided, COLOR_0 rim-to-core tint) for every module and LOD,
// and the 3 shared 1k textures, owned and disposed once here. Image decoding starts only after CORE has settled (so cold
// mount CORE readiness is untouched); a decode or image failure only leaves the banks undrawn (state 'unavailable' /
// 'failed'), never the stand, the surround or the hedgerow trees.
export function createHedgebankPrimitives(assets) {
  const canDecodeImages = typeof Image === 'function' && typeof document !== 'undefined';
  let data;
  try {
    data = decodeHedgebankPayload();
  } catch (err) {
    return unavailableHedgebankPrimitives('hedgebank payload decode failed: ' + String(err && err.message ? err.message : err));
  }

  const mistHex = HEDGEROW_MIST.colorHex;
  const uniforms = {
    color: { value: new Vector3(((mistHex >> 16) & 255) / 255, ((mistHex >> 8) & 255) / 255, (mistHex & 255) / 255) },
    range: { value: new Vector4(HEDGEROW_MIST.nearShare, HEDGEROW_MIST.hazeStartM, HEDGEROW_MIST.hazeEndM, HEDGEROW_MIST.fullM) },
    box: { value: new Vector4(0, 0, 0, 0) },
  };

  const textures = {};
  if (canDecodeImages) {
    for (const key of data.textureKeys) {
      const tex = new Texture();
      configureAssetTexture(tex, key, data.textureMeta[key]);
      textures[key] = tex;
    }
  }
  const bankMeta = HEDGEBANK_PAYLOAD_META.materials['hedgebank-bank'];
  const foliageMeta = HEDGEBANK_PAYLOAD_META.materials['hedgebank-foliage'];
  const bankMaterial = applyHedgerowMist(new MeshLambertMaterial({
    color: 0xffffff,
    map: textures['hedgebank-bank'] || null,
    normalMap: textures['hedgebank-bank-normal'] || null,
    vertexColors: true,
    side: FrontSide,
  }), uniforms, 'hedgebank-bank');
  bankMaterial.normalScale = new Vector2(bankMeta.normalScale, bankMeta.normalScale);
  bankMaterial.name = 'hedgebank-bank';
  const foliageMaterial = applyHedgerowMist(new MeshLambertMaterial({
    color: 0xffffff,
    map: textures['hedgebank-foliage'] || null,
    alphaTest: foliageMeta.alphaCutoff,
    // Owner engine requirement (Hedgerow Foundation report section 0): alpha-to-coverage on the antialiased (MSAA) WebGL
    // context the 2.5D view creates, so distant leaf cards keep their coverage instead of thinning out or shimmering.
    alphaToCoverage: true,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    side: DoubleSide,
    vertexColors: true,
  }), uniforms, 'hedgebank-foliage-a2c');
  foliageMaterial.name = 'hedgebank-foliage';
  const ownedMaterials = [bankMaterial, foliageMaterial];

  const geometryCache = new Map();
  const geometryFor = (p) => {
    let geo = geometryCache.get(p.geometryKey);
    if (!geo) {
      geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(p.position, 3));
      geo.setAttribute('normal', new BufferAttribute(p.normal, 3, true));
      geo.setAttribute('uv', new BufferAttribute(p.uv, 2));
      geo.setAttribute('color', new BufferAttribute(p.color, 3));
      geo.setIndex(new BufferAttribute(p.index, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.name = 'hedgebank-geometry-' + geometryCache.size;
      geometryCache.set(p.geometryKey, geo);
    }
    return geo;
  };

  const models = {};
  for (const [key, raw] of Object.entries(data.models)) {
    models[key] = Object.freeze({
      key,
      module: raw.variant,
      lod: raw.lod,
      source: raw.source,
      reference: raw.reference,
      triangles: raw.triangles,
      primitives: Object.freeze(raw.primitives.map((p, i) => Object.freeze({
        index: i,
        node: p.node,
        texture: p.texture,
        role: p.texture === 'hedgebank-foliage' ? 'foliage' : 'bank',
        geometry: geometryFor(p),
        material: p.texture === 'hedgebank-foliage' ? foliageMaterial : bankMaterial,
        triangles: p.indexCount / 3,
      }))),
    });
  }

  let disposed = false;
  let state = canDecodeImages ? 'pending' : 'ready';
  let error = null;
  let readyMs = null;
  const startedMs = nowMs();
  const attachTextures = () => {
    for (const key of data.textureKeys) {
      textures[key].image = assetImageCache.get(key).image;
      textures[key].needsUpdate = true;
    }
    state = 'ready';
    readyMs = nowMs();
    return true;
  };
  let whenReady = Promise.resolve(true);
  if (canDecodeImages) {
    const startDecode = () => {
      if (disposed) return Promise.resolve(false);
      const entries = data.textureKeys.map((key) => loadAssetImage(key));
      if (entries.every((e) => e.image)) return Promise.resolve(attachTextures());
      return Promise.all(entries.map((e) => e.promise)).then(
        () => (disposed ? false : attachTextures()),
        (err) => {
          if (disposed) return false;
          state = 'failed';
          error = 'hedgebank textures: ' + String(err && err.message ? err.message : err);
          return false;
        },
      );
    };
    const cached = data.textureKeys.every((key) => { const e = assetImageCache.get(key); return Boolean(e && e.image); });
    if (cached) {
      whenReady = Promise.resolve(attachTextures());
    } else {
      // The banks need no CORE texture, but wait until CORE has settled (ready or failed) before decoding their images.
      const corePromise = assets && (assets.whenCoreReady || assets.whenReady) ? (assets.whenCoreReady || assets.whenReady) : Promise.resolve(true);
      whenReady = assets && assets.ready ? startDecode() : corePromise.then(startDecode, startDecode);
    }
  }

  return {
    get state() { return disposed ? 'disposed' : state; },
    get ready() { return state === 'ready' && !disposed; },
    get error() { return error; },
    whenReady,
    models: Object.freeze(models),
    modelFor(module, lod) { return models[module + ':' + lod] || null; },
    setMistBox(minX, minZ, maxX, maxZ) { uniforms.box.value.set(minX, minZ, maxX, maxZ); },
    resources() {
      return { geometries: [...geometryCache.values()], materials: ownedMaterials.slice(), textures: Object.values(textures) };
    },
    diagnostics() {
      return {
        state: disposed ? 'disposed' : state,
        ready: state === 'ready' && !disposed,
        error,
        format: data.format,
        source: data.source,
        binaryBytes: data.binaryBytes,
        decodeMs: data.decodeMs,
        textureReadyMs: readyMs === null ? null : Number((readyMs - startedMs).toFixed(3)),
        lodDistancesM: HEDGEBANK_LOD_DISTANCES_M.slice(),
        models: Object.values(models).map((m) => ({ key: m.key, module: m.module, lod: m.lod, triangles: m.triangles, source: m.source })),
        uniqueGeometries: geometryCache.size,
        textures: data.textureKeys.map((k) => ({ key: k, ...data.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
        materials: ownedMaterials.map((m) => ({ name: m.name, alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage, transparent: m.transparent,
          doubleSided: m.side === DoubleSide, vertexColors: m.vertexColors, normalMap: Boolean(m.normalMap) || m === bankMaterial })),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of geometryCache.values()) g.dispose();
      geometryCache.clear();
      for (const m of ownedMaterials) m.dispose();
      for (const t of Object.values(textures)) t.dispose();
    },
    get disposed() { return disposed; },
  };
}

// Sampled offsets (metres along the module +X, across to its right) where the drawn ground is read for one module: its
// length ends, quarter points and centre, each at the centre line and both bank feet.
function hedgebankSamples(record) {
  const cap = record.module === 'endcap';
  const a0 = cap ? 0 : -3 * record.sx, a1 = cap ? 2.5 * record.sx : 3 * record.sx;
  const out = [];
  for (const f of [0, 0.25, 0.5, 0.75, 1]) for (const w of [-0.9, 0, 0.9]) out.push([a0 + (a1 - a0) * f, w]);
  return out;
}

// Builds the per-footprint instanced bank group ('surround-hedgerow-banks'), sibling to 'surround' and
// 'surround-hedgerow-trees'. One InstancedMesh per (module, LOD, primitive); non-pickable, presentationOnly / displayOnly,
// castShadow false. The plan already stops at its reach (the far mist), cut and capped there, so every planned module is
// drawn (options.maxDistanceM can only drop more, for tests). Ground contact: each module is a vertical shear of the kit
// mesh (stems stay upright) whose centre line runs straight between its two end heights and whose across slope follows the
// drawn ground; where two modules share a joint ('run:cut' in module.joints) both use the SAME joint height, so a run has
// no height step at any joint. Each joint is lowered just enough that no sampled bank-foot point of either neighbour
// floats; the authored 10 cm skirt hides the rest. dispose() is idempotent and releases ONLY the per-layer InstancedMeshes (never the shared geometries,
// materials or textures owned by createHedgebankPrimitives).
export function buildHedgerowBankLayer(layout, groundAt, bank, options = {}) {
  const rootGroup = new Group();
  rootGroup.name = 'surround-hedgerow-banks';
  rootGroup.userData = { role: 'surround', part: 'hedgerow-banks', presentationOnly: true, displayOnly: true, pickable: false };
  rootGroup.raycast = noHedgerowRaycast;
  rootGroup.castShadow = false;
  const instancedMeshes = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const m of instancedMeshes) m.dispose();
    instancedMeshes.length = 0;
    rootGroup.clear();
  };
  const resources = () => ({ geometries: [], materials: [], textures: [], instancedMeshes: instancedMeshes.slice() });
  const lodDistancesM = Array.isArray(options.lodDistancesM) ? options.lodDistancesM.slice(0, 2) : HEDGEBANK_LOD_DISTANCES_M.slice();
  const maxDistanceM = Number.isFinite(options.maxDistanceM) ? options.maxDistanceM : Infinity;
  const plan = layout && layout.available ? layout.hedgerowBanks : null;
  if (!plan || !bank || !bank.ready || typeof groundAt !== 'function') {
    const summary = Object.freeze({
      drawn: false, fallback: true, displayOnly: true, presentationOnly: true, simulatedTrees: 0, modules: 0, drawCalls: 0,
      triangles: 0, lodDistancesM, reachM: plan ? plan.summary.reachM : null, lodCounts: Object.freeze({ 0: 0, 1: 0, 2: 0 }), byModule: Object.freeze({}),
    });
    return { rootGroup, summary, resources, dispose, get disposed() { return disposed; } };
  }

  const fp = layout.footprint;
  bank.setMistBox(fp.minXM, -fp.maxZM, fp.maxXM, -fp.minZM);
  const buckets = new Map();
  const lodCounts = { 0: 0, 1: 0, 2: 0 };
  const byModule = {};
  let culled = 0;
  for (const rec of plan.modules) {
    const dist = Number.isFinite(rec.distM) ? rec.distM : 0;
    if (dist > maxDistanceM) { culled += 1; continue; }
    const lod = dist <= lodDistancesM[0] ? 0 : dist <= lodDistancesM[1] ? 1 : 2;
    const model = bank.modelFor(rec.module, lod);
    if (!model) continue;
    const key = rec.module + ':' + lod;
    let bucket = buckets.get(key);
    if (!bucket) { bucket = { module: rec.module, lod, model, items: [] }; buckets.set(key, bucket); }
    bucket.items.push(rec);
    lodCounts[lod] += 1;
    byModule[rec.module] = (byModule[rec.module] || 0) + 1;
  }

  // Ground fit, pass 1: per drawn module, the drawn ground at its two ends and at 15 bank-foot samples, the across slope
  // (least squares about the straight centre line between the end heights) and how far that plane would float.
  const fits = new Map();
  for (const bucket of buckets.values()) for (const r of bucket.items) {
    const ax = r.dirX, az = r.dirZ;          // world unit vector of local +X
    const rx = az, rz = -ax;                  // world unit vector of local +Z (right of travel)
    const cap = r.module === 'endcap';
    const a0 = cap ? 0 : -3 * r.sx, a1 = cap ? 2.5 * r.sx : 3 * r.sx;
    const g0 = groundAt(r.xM + ax * a0, r.zM + az * a0), g1 = groundAt(r.xM + ax * a1, r.zM + az * a1);
    const samples = hedgebankSamples(r);
    const ground = samples.map(([a, w]) => groundAt(r.xM + ax * a + rx * w, r.zM + az * a + rz * w));
    const lineAt = (a) => g0 + ((g1 - g0) * (a - a0)) / (a1 - a0);
    let sww = 0, swd = 0;
    samples.forEach(([a, w], k) => { sww += w * w; swd += w * (ground[k] - lineAt(a)); });
    const gAcross = sww > 1e-9 ? swd / sww : 0;
    let rise = 0;
    samples.forEach(([a, w], k) => { rise = Math.max(rise, lineAt(a) + gAcross * w - ground[k]); });
    fits.set(r, { ax, az, rx, rz, a0, a1, g0, g1, gAcross, rise, samples, ground });
  }
  // Pass 2: one drop per shared joint = the largest rise of the drawn modules meeting there (unshared ends keep their own).
  const jointDrop = new Map();
  for (const [r, f] of fits) for (const j of r.joints || []) if (j) jointDrop.set(j, Math.max(jointDrop.get(j) || 0, f.rise));
  const jointGround = new Map();
  for (const [r, f] of fits) {
    const js = r.joints || [];
    if (js[0] && !jointGround.has(js[0])) jointGround.set(js[0], f.g0);
    if (js[1] && !jointGround.has(js[1])) jointGround.set(js[1], f.g1);
  }

  const matrix = new Matrix4();
  const colour = new Color();
  let triangles = 0, floatMaxM = -Infinity, buryMaxM = 0, placed = 0;
  for (const key of [...buckets.keys()].sort()) {
    const { module, lod, model, items } = buckets.get(key);
    const matrices = new Array(items.length);
    const tints = new Float32Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const r = items[i];
      const f = fits.get(r);
      const js = r.joints || [];
      // End heights: a shared joint uses the one ground height and drop agreed for it; an unshared end its own.
      const y0e = js[0] ? jointGround.get(js[0]) - jointDrop.get(js[0]) : f.g0 - f.rise;
      const y1e = js[1] ? jointGround.get(js[1]) - jointDrop.get(js[1]) : f.g1 - f.rise;
      const gAlong = (y1e - y0e) / (f.a1 - f.a0);
      const yOrigin = y0e - gAlong * f.a0;
      f.samples.forEach(([a, w], k) => {
        const d = yOrigin + gAlong * a + f.gAcross * w - f.ground[k];
        floatMaxM = Math.max(floatMaxM, d);
        buryMaxM = Math.max(buryMaxM, -d);
      });
      // Columns: local X (scaled by sx, sheared by the along slope), local Y (up), local Z (sheared by the across slope).
      // Scene axes: x = east, y = up, z = -north (scene z = -zM).
      const sx = r.sx;
      matrix.set(
        f.ax * sx, 0, f.rx, r.xM,
        gAlong * sx, 1, f.gAcross, yOrigin,
        -f.az * sx, 0, -f.rz, -r.zM,
        0, 0, 0, 1,
      );
      matrices[i] = matrix.clone();
      const h = Math.sin(r.xM * 12.9898 + r.zM * 78.233) * 43758.5453;
      tints[i] = 0.94 + 0.1 * (h - Math.floor(h));
      placed += 1;
    }
    for (const prim of model.primitives) {
      const mesh = new InstancedMesh(prim.geometry, prim.material, items.length);
      for (let i = 0; i < items.length; i++) {
        mesh.setMatrixAt(i, matrices[i]);
        mesh.setColorAt(i, colour.setRGB(tints[i], tints[i], tints[i]));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = 'surround-hedgebank-' + module + '-lod' + lod + '-' + prim.node.toLowerCase() + '-' + prim.role;
      mesh.userData = { role: 'surround', part: 'hedgerow-bank', module, lod, node: prim.node, primitiveRole: prim.role,
        presentationOnly: true, displayOnly: true, pickable: false };
      mesh.raycast = noHedgerowRaycast;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      instancedMeshes.push(mesh);
      rootGroup.add(mesh);
      triangles += prim.triangles * items.length;
    }
  }

  const summary = Object.freeze({
    drawn: instancedMeshes.length > 0,
    fallback: instancedMeshes.length === 0,
    displayOnly: true,
    presentationOnly: true,
    simulatedTrees: 0,
    modules: placed,
    plannedModules: plan.modules.length,
    culledByOption: culled,
    drawCalls: instancedMeshes.length,
    triangles,
    lodDistancesM,
    reachM: plan.summary.reachM,
    lodCounts: Object.freeze({ ...lodCounts }),
    byModule: Object.freeze({ ...byModule }),
    groundContact: Object.freeze({ floatMaxM: Number((placed ? floatMaxM : 0).toFixed(4)), buryMaxM: Number(buryMaxM.toFixed(4)), skirtDepthM: 0.1 }),
    alphaToCoverage: true,
    plan: plan.summary,
  });
  return { rootGroup, summary, resources, dispose, get disposed() { return disposed; } };
}

// ---------------------------------------------------------------------------------------------------------------
// Workshop packs: the locked Deadwood-Stumps-Brash-20261204 and Regen-Shelters-Undergrowth-20261204 owner workshops,
// converted offline by view25d/assets/pack-deadwood.py and pack-regen.py into the generated DEADWOOD / REGEN blocks at the
// end of this file. Presentation only: every position, size, state and decay stage comes from the MapFrame; nothing here
// computes growth, decay, regeneration, shelter life or cover. The only extra input is the display hash of an engine ID.
// ---------------------------------------------------------------------------------------------------------------

let decodedDeadwoodPayload = null;
let decodedRegenPayload = null;

// Ten deadwood models (fresh stumps, brash patches, snags LOD0/LOD1, early / weathered logs) + two texture sets.
export function decodeDeadwoodPayload() {
  if (decodedDeadwoodPayload) return decodedDeadwoodPayload;
  decodedDeadwoodPayload = decodeModelPayload(DEADWOOD_PAYLOAD_META, DEADWOOD_PAYLOAD_MESH, DEADWOOD_PAYLOAD_TEXTURES);
  return decodedDeadwoodPayload;
}

// Ten regeneration models (saplings, seedling clusters, tree shelters, undergrowth patches) + two texture sets.
export function decodeRegenPayload() {
  if (decodedRegenPayload) return decodedRegenPayload;
  decodedRegenPayload = decodeModelPayload(REGEN_PAYLOAD_META, REGEN_PAYLOAD_MESH, REGEN_PAYLOAD_TEXTURES);
  return decodedRegenPayload;
}

// Species groups the workshop deadwood assets apply to (manifest appliesTo). Any other species (downy birch, common alder,
// unknown) keeps its existing stump / snag path and gets no brash.
export const WORKSHOP_DEADWOOD_GROUP = Object.freeze({
  'sitka-spruce': 'conifer', 'scots-pine': 'conifer', 'sessile-oak': 'broadleaf', beech: 'broadleaf',
});
// Planted-juvenile species with a sapling asset. Any other species keeps the procedural sapling marker.
export const WORKSHOP_SAPLING_MODEL = Object.freeze({
  'sitka-spruce': 'sapling-sitka', 'scots-pine': 'sapling-pine', 'sessile-oak': 'sapling-oak', beech: 'sapling-beech',
});
// Presentation constants (display calibration, not ecology):
//   stumpCutHeightM   the existing 0.48 m cut-height convention of the procedural / V2 stumps, kept so stumps read at the
//                     same size as before; the asset's 0.05 m buried skirt scales with it and stays below ground.
//   brash*            one mat beside each FRESHLY Felled conifer stem, 1.2-1.8 m from the stump, never centred within 1.0 m
//                     of a standing stem, uniform scale 0.8-1.2 (manifest), variant 01 / 02 by display hash only.
//   brashFreshYears   freshness window for brash: the engine deathYear of the Felled tree must be within this many years of
//                     the frame's ecologicalYear (current or previous year). A missing deathYear or ecologicalYear draws no
//                     brash. This only decides which recorded fellings read as fresh; no decay or ageing is simulated.
//   snagLod*          projected snag height in pixels; LOD0 above 260 px, back to LOD1 below 220 px (hysteresis).
//   seedlingScale*    uniform scale = recruit heightM / cluster model height, clamped so tiny or tall recruits stay legible.
//   undergrowthScale* uniform 0.85-1.15 (manifest) from the supplied cell opacity (0.2-0.95) only.
export const WORKSHOP_RULES = Object.freeze({
  stumpCutHeightM: 0.48,
  brashDistanceM: Object.freeze([1.2, 1.8]),
  brashStemClearM: 1.0,
  brashScale: Object.freeze([0.8, 1.2]),
  brashCandidates: 6,
  brashFreshYears: 1,
  snagLod0EnterPx: 260,
  snagLod0ExitPx: 220,
  snagOffscreenLod: 1,
  saplingModelHeightM: 1.5,
  seedlingScaleClamp: Object.freeze([0.5, 2.0]),
  undergrowthScale: Object.freeze([0.85, 1.15]),
  undergrowthOpacityRange: Object.freeze([0.2, 0.95]),
  undergrowthPairOffsetM: 0.45,
});

// Per-model material overrides (display only). The active tree shelter is drawn translucent so the planted sapling, which
// is always instanced as exported, reads through the tube (owner decision: no sheltered duplicate meshes; branch hiding
// inside shelters belongs to the engine / shader). The expired shelter keeps the opaque shared material.
export const WORKSHOP_MODEL_MATERIAL_OVERRIDES = Object.freeze({
  'tree-shelter-active': Object.freeze({ transparent: true, opacity: 0.55, depthWrite: false }),
});

// Brash freshness from the engine's recorded felling year only. True when the Felled tree's deathYear and the frame's
// ecologicalYear are both finite and deathYear >= ecologicalYear - WORKSHOP_RULES.brashFreshYears; otherwise false.
export function workshopBrashIsFresh(deathYear, ecologicalYear) {
  if (!Number.isFinite(deathYear) || !Number.isFinite(ecologicalYear)) return false;
  return deathYear >= ecologicalYear - WORKSHOP_RULES.brashFreshYears;
}

function unavailableWorkshopPack(name, message) {
  return Object.freeze({
    name,
    state: 'unavailable',
    ready: false,
    error: message,
    whenReady: Promise.resolve(false),
    models: Object.freeze({}),
    modelFor() { return null; },
    diagnostics() { return { name, state: 'unavailable', error: message }; },
    dispose() {},
  });
}

// Per-mount GPU resources of one workshop pack: one BufferGeometry per unique primitive, one MeshStandardMaterial per
// texture set (glTF metallic-roughness semantics: map, OpenGL normal map, roughness from the ORM green channel, metalness 0;
// MASK materials use alphaTest at the GLB cutoff with depth write and no blending), one Texture per embedded image.
// Its textures load as one readiness group; the stand draws the pack only once it is 'ready'. Disposed exactly once.
export function createWorkshopPack(name, decode, metaOf, canDecodeImages) {
  let data;
  let meta;
  try {
    data = decode();
    meta = metaOf();
  } catch (err) {
    return unavailableWorkshopPack(name, name + ' payload decode failed: ' + String(err && err.message ? err.message : err));
  }
  const textures = {};
  if (canDecodeImages) {
    for (const key of data.textureKeys) {
      const tex = new Texture();
      configureAssetTexture(tex, key, data.textureMeta[key]);
      textures[key] = tex;
    }
  }
  const materialsBySet = {};
  for (const [glbName, m] of Object.entries(meta.materials)) {
    const keys = meta.textureSets[m.textureSet];
    const mask = m.alpha === 'MASK';
    const mat = new MeshStandardMaterial({
      color: 0xffffff,
      map: textures[keys.albedo] || null,
      normalMap: textures[keys.normal] || null,
      roughnessMap: textures[keys.orm] || null,
      roughness: 1,
      metalness: 0,
      alphaTest: mask ? m.alphaCutoff : 0,
      transparent: false,
      depthWrite: true,
      side: m.doubleSided ? DoubleSide : FrontSide,
    });
    mat.name = 'workshop-' + name + ':' + glbName;
    materialsBySet[m.textureSet] = mat;
  }
  // Per-model material overrides (WORKSHOP_MODEL_MATERIAL_OVERRIDES): one clone of the texture-set material per overridden
  // model and set, sharing its textures. The shared per-set materials stay unchanged for every other model.
  const modelMaterialList = [];
  const modelMaterialCache = new Map();
  const materialForPrimitive = (modelKey, textureSet) => {
    const override = WORKSHOP_MODEL_MATERIAL_OVERRIDES[modelKey];
    const base = materialsBySet[textureSet];
    if (!override || !base) return base;
    const cacheKey = modelKey + '\u0000' + textureSet;
    let mat = modelMaterialCache.get(cacheKey);
    if (!mat) {
      mat = base.clone(); // same maps, alphaTest, side and roughness / metalness
      mat.transparent = override.transparent;
      mat.opacity = override.opacity;
      mat.depthWrite = override.depthWrite;
      mat.name = base.name + ':' + modelKey;
      modelMaterialCache.set(cacheKey, mat);
      modelMaterialList.push(mat);
    }
    return mat;
  };
  const geometryCache = new Map();
  const geometryFor = (p) => {
    let geo = geometryCache.get(p.geometryKey);
    if (!geo) {
      geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(p.position, 3));
      geo.setAttribute('normal', new BufferAttribute(p.normal, 3, true));
      geo.setAttribute('uv', new BufferAttribute(p.uv, 2));
      geo.setIndex(new BufferAttribute(p.index, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.name = 'workshop-' + name + '-geometry-' + geometryCache.size;
      geometryCache.set(p.geometryKey, geo);
    }
    return geo;
  };
  const models = {};
  for (const [key, model] of Object.entries(data.models)) {
    models[key] = Object.freeze({
      key,
      kind: model.kind,
      group: model.speciesId,
      lod: model.lod,
      reference: model.reference,
      triangles: model.triangles,
      primitives: Object.freeze(model.primitives.map((p, i) => Object.freeze({
        index: i,
        node: p.node,
        texture: p.texture,
        role: p.alpha === 'MASK' ? 'cutout' : 'opaque',
        geometry: geometryFor(p),
        material: materialForPrimitive(key, p.texture),
        triangles: p.indexCount / 3,
      }))),
    });
  }
  let disposed = false;
  let state = canDecodeImages ? 'pending' : 'ready'; // Node/headless: geometry only, untextured materials
  let error = null;
  let readyMs = null;
  const startedMs = nowMs();
  let whenReady = Promise.resolve(true);
  if (canDecodeImages) {
    const entries = data.textureKeys.map((key) => loadAssetImage(key));
    const attach = () => {
      for (const key of data.textureKeys) {
        textures[key].image = assetImageCache.get(key).image;
        textures[key].needsUpdate = true;
      }
      state = 'ready';
      readyMs = nowMs();
      return true;
    };
    whenReady = entries.every((e) => e.image)
      ? Promise.resolve(attach())
      : Promise.all(entries.map((e) => e.promise)).then(() => (disposed ? false : attach()), (err) => {
        if (disposed) return false;
        state = 'failed';
        error = String(err && err.message ? err.message : err);
        return false;
      });
  }
  const materials = () => Object.values(materialsBySet);
  const modelMaterials = () => modelMaterialList.slice();
  return {
    name,
    get state() { return disposed ? 'disposed' : state; },
    get ready() { return state === 'ready' && !disposed; },
    get error() { return error; },
    whenReady,
    models: Object.freeze(models),
    modelFor(key) { return models[key] || null; },
    materials,
    modelMaterials,
    textures: Object.values(textures),
    diagnostics() {
      return {
        name,
        state: disposed ? 'disposed' : state,
        error,
        format: data.format,
        source: data.source,
        binaryBytes: data.binaryBytes,
        decodeMs: data.decodeMs,
        textureReadyMs: readyMs === null ? null : Number((readyMs - startedMs).toFixed(3)),
        models: Object.values(models).map((m) => ({ key: m.key, kind: m.kind, group: m.group, lod: m.lod, triangles: m.triangles, reference: m.reference })),
        uniqueGeometries: geometryCache.size,
        textures: data.textureKeys.map((k) => ({ key: k, ...data.textureMeta[k], decoded: Boolean(textures[k] && textures[k].image) })),
        materials: materials().map((m) => ({ name: m.name, alphaTest: m.alphaTest, doubleSided: m.side === DoubleSide, transparent: m.transparent })),
        modelMaterials: modelMaterials().map((m) => ({ name: m.name, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity,
          depthWrite: m.depthWrite })),
        rules: WORKSHOP_RULES,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of geometryCache.values()) g.dispose();
      geometryCache.clear();
      for (const m of materials()) m.dispose();
      for (const m of modelMaterialList) m.dispose();
      for (const t of Object.values(textures)) t.dispose();
    },
  };
}

// Stump transform (workshop fresh stump): stem centre at the engine ground point; X/Z scale = stem diameter / reference
// diameterM, Y scale = WORKSHOP_RULES.stumpCutHeightM / reference heightM. The 0.05 m skirt below glTF Y = 0 scales with Y,
// so the lowest point stays below ground and the stump never floats.
export function workshopStumpScale(ref, stemDiameterM) {
  const sXZ = stemDiameterM / ref.diameterM;
  return [sXZ, WORKSHOP_RULES.stumpCutHeightM / ref.heightM, sXZ];
}

// Furthest horizontal distance of a model's vertices from its stem axis (model metres), measured once per model.
const modelReach = new WeakMap();
function modelReachM(model) {
  let reach = modelReach.get(model);
  if (reach === undefined) {
    reach = 0;
    for (const { geometry } of model.primitives) {
      const pos = geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) reach = Math.max(reach, Math.hypot(pos.getX(i), pos.getZ(i)));
    }
    modelReach.set(model, reach);
  }
  return reach;
}

// Snag transform: X/Z scale = engine dbhCm / reference dbhCm, Y scale = engine heightM / reference heightM; base at ground.
export function workshopSnagScale(ref, dbhCm, heightM) {
  const sXZ = dbhCm / ref.dbhCm;
  return [sXZ, heightM / ref.heightM, sXZ];
}

// Fallen-log model from the engine decay stage only: 0-1 early, 2-4 weathered, anything else (no recorded lifecycle, -1, or
// a stage outside 0-4) null, so the log keeps its existing render path. Stage 5 (complete breakdown) never reaches this:
// the stand scene omits it before choosing a model.
export function workshopLogModelKey(decayStageIndex) {
  if (!Number.isInteger(decayStageIndex) || decayStageIndex < 0 || decayStageIndex > 4) return null;
  return decayStageIndex <= 1 ? 'fallen-log-early' : 'fallen-log-weathered';
}

// Log transform: X scale = length / reference lengthM (6 m), Y/Z = diameter / reference diameterM. The origin is the log
// centre on the ground contact line and already encodes the authored sunk seating (0.02 m early, 0.05 m weathered), so the
// log is placed at the engine ground point with no lift.
export function workshopLogScale(ref, lengthM, diameterM) {
  const sD = diameterM / ref.diameterM;
  return [lengthM / ref.lengthM, sD, sD];
}

// Deterministic brash mat beside one Felled conifer stem, from the engine tree ID and stem position only. Tries a few hashed
// angles; a candidate must lie inside the rack polygon and keep WORKSHOP_RULES.brashStemClearM from every standing stem.
// Returns null when no candidate fits (no mat is drawn). No age, decay or browning is computed: the variant (01 fresher
// look, 02 browning look, both as authored) is a pure display-hash choice.
export function workshopBrashPlacement(treeId, xM, zM, polygon, standingStems) {
  const R = WORKSHOP_RULES;
  const h = visualHash(String(treeId) + ':brash');
  for (let k = 0; k < R.brashCandidates; k++) {
    const angle = (hashUnit(h, k, 1, 29) + k / R.brashCandidates) * TWO_PI;
    const dist = R.brashDistanceM[0] + (R.brashDistanceM[1] - R.brashDistanceM[0]) * hashUnit(h, k, 2, 29);
    const x = xM + Math.cos(angle) * dist;
    const z = zM + Math.sin(angle) * dist;
    if (Array.isArray(polygon) && polygon.length >= 3 && !pointInPolygonXZ(x, z, polygon)) continue;
    let clear = true;
    for (const [sx, sz, sr] of standingStems) {
      if (Math.hypot(x - sx, z - sz) < R.brashStemClearM + sr) { clear = false; break; }
    }
    if (!clear) continue;
    return {
      xM: x, zM: z,
      yaw: hashUnit(h, k, 3, 29) * TWO_PI,
      scale: R.brashScale[0] + (R.brashScale[1] - R.brashScale[0]) * hashUnit(h, k, 4, 29),
      modelKey: (h >>> 3) % 2 === 0 ? 'brash-patch-conifer-01' : 'brash-patch-conifer-02',
      candidate: k,
      distanceM: dist,
    };
  }
  return null;
}

// Seedling cluster scale from the recruit's engine height (clamped display legibility, see WORKSHOP_RULES).
export function workshopSeedlingScale(ref, heightM) {
  const [lo, hi] = WORKSHOP_RULES.seedlingScaleClamp;
  return Math.min(hi, Math.max(lo, heightM / ref.modelHeightM));
}

// Undergrowth patch scale from the supplied cell opacity only (0.2 -> 0.85, 0.95 -> 1.15, clamped).
export function workshopUndergrowthScale(opacity) {
  const [o0, o1] = WORKSHOP_RULES.undergrowthOpacityRange;
  const [s0, s1] = WORKSHOP_RULES.undergrowthScale;
  const t = Math.min(1, Math.max(0, (opacity - o0) / (o1 - o0)));
  return s0 + (s1 - s0) * t;
}

// Snag LOD layer: per snag model (conifer / broadleaf) one InstancedMesh per LOD, capacity = every snag of that model, so a
// LOD change only rewrites instance data. Both LOD meshes are tree pick targets with lookups kept aligned to their
// instances. LOD from projected snag height (orthographic: heightM x pixels per metre) with hysteresis; off-screen snags
// and the pre-camera default use LOD1.
function createWorkshopSnagLayer(records, pack, rootGroup, meshCatalog) {
  const groups = new Map();
  records.forEach((rec, i) => {
    let g = groups.get(rec.modelBase);
    if (!g) { g = { modelBase: rec.modelBase, members: [], buckets: [] }; groups.set(rec.modelBase, g); }
    g.members.push(i);
  });
  const meshes = [];
  for (const g of groups.values()) {
    const cap = g.members.length;
    for (const lod of [0, 1]) {
      const model = pack.modelFor(g.modelBase + ':lod' + lod);
      const matrix = new InstancedBufferAttribute(new Float32Array(cap * 16), 16);
      const color = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      const bucket = { lod, model, count: 0, matrix, color, meshes: [], lookup: [] };
      for (const p of model.primitives) {
        const mesh = new InstancedMesh(p.geometry, p.material, cap);
        mesh.instanceMatrix = matrix;
        mesh.instanceColor = color;
        mesh.count = 0;
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = 'workshop-snag:' + g.modelBase + ':lod' + lod + ':p' + p.index;
        mesh.userData = { role: 'asset', hitKind: 'tree', lookup: bucket.lookup, workshop: 'snag', lod, trianglesPerInstance: p.triangles };
        rootGroup.add(mesh);
        meshCatalog.push({ name: mesh.name, count: cap, material: p.material.name, role: 'asset', lod });
        bucket.meshes.push(mesh);
        meshes.push(mesh);
      }
      g.buckets.push(bucket);
    }
  }
  const lods = new Int8Array(records.length).fill(-1);
  let updates = 0;
  function write() {
    for (const g of groups.values()) {
      for (const b of g.buckets) { b.count = 0; b.lookup.length = 0; }
      for (const idx of g.members) {
        const rec = records[idx];
        const b = g.buckets[lods[idx]];
        b.lookup.push(rec.pick);
        b.matrix.array.set(rec.matrix, b.count * 16);
        b.color.array.set([rec.shade, rec.shade, rec.shade], b.count * 3);
        b.count += 1;
      }
      for (const b of g.buckets) {
        for (const attr of [b.matrix, b.color]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, Math.max(1, b.count) * attr.itemSize);
          attr.needsUpdate = true;
        }
        for (const mesh of b.meshes) {
          mesh.count = b.count;
          mesh.visible = b.count > 0;
          mesh.boundingSphere = null;
          mesh.boundingBox = null;
        }
      }
    }
    updates += 1;
  }
  function apply(next) {
    let changed = false;
    for (let i = 0; i < records.length; i++) if (lods[i] !== next[i]) { changed = true; break; }
    if (!changed) return false;
    lods.set(next);
    write();
    return true;
  }
  const R = WORKSHOP_RULES;
  function updateLod(view) {
    if (!records.length || !view || !(view.pxPerM > 0)) return false;
    const e = view.viewProjection.elements;
    const next = new Int8Array(records.length);
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const px = rec.heightM * view.pxPerM;
      const w = e[3] * rec.cx + e[7] * rec.cy + e[11] * rec.cz + e[15];
      const nx = (e[0] * rec.cx + e[4] * rec.cy + e[8] * rec.cz + e[12]) / w;
      const ny = (e[1] * rec.cx + e[5] * rec.cy + e[9] * rec.cz + e[13]) / w;
      const margin = (rec.heightM * view.pxPerM) / Math.max(1, Math.min(view.viewportWidthPx, view.viewportHeightPx));
      const onScreen = Math.abs(nx) <= 1 + margin && Math.abs(ny) <= 1 + margin;
      if (!onScreen) next[i] = R.snagOffscreenLod;
      else if (px >= R.snagLod0EnterPx || (lods[i] === 0 && px >= R.snagLod0ExitPx)) next[i] = 0;
      else next[i] = 1;
    }
    return apply(next);
  }
  function setUniformLod(lod) {
    return apply(new Int8Array(records.length).fill(lod === 0 ? 0 : 1));
  }
  function updateColors() {
    for (const g of groups.values()) {
      const writeIdx = g.buckets.map(() => 0);
      for (const idx of g.members) {
        const rec = records[idx];
        const lod = lods[idx];
        if (lod < 0) continue;
        const b = g.buckets[lod];
        const n = writeIdx[lod]++;
        b.color.array.set([rec.shade, rec.shade, rec.shade], n * 3);
      }
      for (const b of g.buckets) {
        b.color.clearUpdateRanges();
        b.color.addUpdateRange(0, Math.max(1, b.count) * b.color.itemSize);
        b.color.needsUpdate = true;
      }
    }
  }
  setUniformLod(1);
  function stats() {
    const lodCounts = [0, 0];
    // Per snag model: instances at LOD0 / LOD1 (a LOD whose count is 0 has drawn nothing, so its geometry is not on the GPU).
    const byModel = {};
    for (const g of groups.values()) {
      byModel[g.modelBase] = [0, 0];
      for (const b of g.buckets) { lodCounts[b.lod] += b.count; byModel[g.modelBase][b.lod] += b.count; }
    }
    return { snags: records.length, lodCounts, byModel, batchMeshes: meshes.length, updates,
      rules: { lod0EnterPx: R.snagLod0EnterPx, lod0ExitPx: R.snagLod0ExitPx, offscreenLod: R.snagOffscreenLod } };
  }
  function lodOf(treeId) {
    for (let i = 0; i < records.length; i++) if (records[i].pick.treeId === treeId) return lods[i];
    return null;
  }
  return { updateLod, setUniformLod, updateColors, stats, lodOf, meshes, records };
}

// Exact living-tree transform for the supplied assets (manifest reference dimensions h, d, r, b; authoritative H, D, R, B).
// Trunk and crown are scaled independently, never uniformly: trunk [D/d, H/h, D/d]; crown [sx, sy, sx] with
// sy = (H - B) / (h - b), lifted by B - b * sy in local tree space so the crown spans exactly B..H.
// Optional options.maxCrownStretch harmonises open-grown oak crown proportions (Option (a), display layer only).
// The maths lives in tree-manifest.js (treeTransforms); ref is the drawn model's own reference (manifest data).
export function assetTreeTransforms(ref, H, D, R, B, options) {
  return treeTransforms(ref, H, D, R, B, options);
}

// ---- Sitka spruce display forms (presentation only) ------------------------------------------------------------------------
// Current frames carry the physical form. Only legacy frames need the packed designation/hash rules.
export const SITKA_FORM_VARIANT_PREFIX = 'form:';

// WoodlandSpruce.Variation: 32-bit FNV-1a over the UTF-16 code units, then a final xorshift-multiply mix (unsigned 32-bit).
export function sitkaFormVariation(id) {
  let v = visualHash(id === undefined || id === null ? '' : id);
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d) >>> 0;
  return (v ^ (v >>> 15)) >>> 0;
}

// The form name of one living Sitka (RackSitkaForms.Pick).
export function pickSitkaForm(treeId, habitatTree, cropTree, sitkaVisualForm) {
  if (sitkaVisualForm != null) return sitkaVisualForm;
  const sel = SITKAFORMS_PAYLOAD_META.selection;
  if (habitatTree) return sel.habitat;
  if (cropTree) return sel.crop;
  const byHash = sel.variantForms[String(visualHash(treeId) % 3)];
  if (byHash) return byHash;
  let bucket = sitkaFormVariation(String(treeId) + sel.formSalt) % 100;
  for (const [form, share] of sel.interiorShares) {
    if (bucket < share) return form;
    bucket -= share;
  }
  return sel.interiorFallback;
}

// RackBroadleafForms.Pick. MapFrame exposes designations but no quality or defect traits.
// The unmarked shares are visual variety only. The short Wolf fallback wraps to Crop A.
export function pickBroadleafForm(item) {
  const species = canonicalSpeciesId(item.speciesId);
  const oak = species === OAK_SPECIES_ID;
  if ((!oak && species !== BEECH_SPECIES_ID) || String(item.treeId).startsWith('PL-')) return null;
  const hash = sitkaFormVariation(item.treeId + '/form');
  const other = (hash & 0x10000) !== 0;
  if (item.isHabitat) return other ? 'habitat_broken' : oak ? 'habitat_cavity' : 'habitat_rot_fungi';
  if (item.isCrop) return other ? 'crop_b' : 'crop_a';
  const bucket = hash % 100;
  if (bucket < 30) return 'crop_a';
  if (bucket < 55) return 'crop_b';
  if (bucket < 72) return 'forked';
  if (bucket < 88) return 'swept';
  return item.heightM >= (oak ? 8.5 : 5) ? 'wolf' : 'crop_a';
}

// Key of living trees whose shadow-casting 3D asset form depends on Crop/Habitat marks (oak/beech broadleaf forms, plus
// legacy Sitka frames without sitkaVisualForm). Empty when no active form depends on marks, so pure Sitka/pine/birch/alder
// marks keep 0 full rebuilds and 0 shadow passes while oak/beech broadleaf form changes still rebuild shadows accurately.
export function broadleafFormKey(frame, primitives) {
  const assets = primitives && primitives.assets;
  if (!frame || !assets || typeof assets.livingDrawSource !== 'function') return '';
  const oakForms = assets.livingDrawSource(OAK_SPECIES_ID) === 'forms';
  const beechForms = assets.livingDrawSource(BEECH_SPECIES_ID) === 'forms';
  const sitkaForms = assets.livingDrawSource(SITKA_SPECIES_ID) === 'forms';
  if (!oakForms && !beechForms && !sitkaForms) return '';
  const areas = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0
    ? frame.visibleAreas
    : (frame.activeArea ? [frame.activeArea] : []);
  const parts = [];
  for (const area of areas) {
    for (const item of (area.items || [])) {
      if (item.status === 'Felled' || item.status === 'NaturalDead') continue;
      const sid = canonicalSpeciesId(item.speciesId);
      if ((sid === OAK_SPECIES_ID && oakForms) || (sid === BEECH_SPECIES_ID && beechForms)) {
        const form = pickBroadleafForm(item);
        if (form) parts.push(area.areaId + ':' + item.treeId + ':' + form);
      } else if (sid === SITKA_SPECIES_ID && sitkaForms && item.sitkaVisualForm == null) {
        parts.push(area.areaId + ':' + item.treeId + ':' + pickSitkaForm(item.treeId, item.isHabitat, item.isCrop, null));
      }
    }
  }
  return parts.join(',');
}

// Unity yaw of a form (degrees about +Y): ((Variation(id) >> 8) & 255) / 255 of a turn, as RackSitkaForms.Create.
export function sitkaFormUnityYawDeg(treeId) {
  return (((sitkaFormVariation(treeId) >>> 8) & 255) / 255) * 360;
}

// The same yaw in this scene. Unity imports the FBX with X mirrored and places the stand at world (xM, yM, zM), while this
// scene draws the raw model axes at (xM, y, -zM): a Unity yaw theta is the three.js yaw (pi - theta) about +Y here.
export function sitkaFormYawRad(treeId) {
  return Math.PI - (sitkaFormUnityYawDeg(treeId) * Math.PI) / 180;
}

// The form's stem diameter (m) at a model height (m): piecewise linear between the packed keys, clamped at the end keys
// (the Unity AnimationCurve built with linear tangents by ImportSitkaVariations).
function sitkaFormStemDiameterM(profile, yM) {
  if (yM <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [x1, d1] = profile[i];
    if (yM <= x1) {
      const [x0, d0] = profile[i - 1];
      return d0 + ((yM - x0) / (x1 - x0)) * (d1 - d0);
    }
  }
  return profile[profile.length - 1][1];
}

// WoodlandSpruce.Fit: one matrix for Trunk and Crown, scaled (crown, height, crown) about the soil pivot, with
// height = H / sourceHeight and crown = max(0.001, R / sourceRadius). The engine crown base is not used (as in Unity). The
// stem keeps the engine DBH at 1.3 m: fit = (dbh / stemDiameter(1.3 / height)) / crown, applied by the shader's FitStem
// (xz *= lerp(fit, 1, smoothstep(0.35, 1.15, |xz|))), here one relative morph target with influence 1 - fit.
export function sitkaFormFit(fit, heightM, dbhCm, crownRadiusM) {
  const heightScale = heightM / fit.sourceHeightM;
  const crownScale = Math.max(0.001, crownRadiusM / fit.sourceRadiusM);
  const profileM = sitkaFormStemDiameterM(fit.stemProfile, 1.3 / heightScale);
  const stemScale = profileM > 0 ? (dbhCm * 0.01) / profileM : crownScale;
  const stemFit = stemScale / crownScale;
  return { heightScale, crownScale, stemScale, stemFit, influence: 1 - stemFit };
}

// FitStem as a relative morph target: offset = (-x (1 - b), 0, -z (1 - b)), b = smoothstep(0.35, 1.15, |xz|) in model metres.
function addSitkaFormStemFit(geometry) {
  const position = geometry.getAttribute('position').array;
  const offsets = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i];
    const z = position[i + 2];
    if (x * x + z * z > 1.33) continue; // past 1.15 m the offset is 0: most of a crown, so skip the slower exact distance
    const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.35) / 0.8));
    const keep = 1 - t * t * (3 - 2 * t);
    offsets[i] = -x * keep;
    offsets[i + 2] = -z * keep;
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new BufferAttribute(offsets, 3)];
}

// Linear daylight multipliers of the form materials under the stand's sunny rig (on top of the packed glTF colour factors).
export const SITKA_FORMS_DAYLIGHT_BALANCE = Object.freeze({
  foliage: Object.freeze([1.30, 1.46, 1.56]),
  wood: Object.freeze([1.18, 1.18, 1.16]),
});

// ---- Sitka spruce Pass 7 growth forms (presentation only) ------------------------------------------------------------------
// The TREES block maps each art variant to one approved growth-form model (mature = interior, dominant = edge, suppressed =
// open-grown); the art variant itself comes from the tree ID's display hash exactly as for every other asset species, and the
// engine heightM / dbhCm / crownBaseM / radiusM still scale every form (assetTreeTransforms). Nothing here is an ecological
// class and nothing flows back to the engine. The edge form carries its open (light) side on glTF +X: the display layer yaws
// every edge-form tree so +X points out of its rack, along the outward normal of the nearest rack boundary edge (toward open
// ground, the neighbouring rack or the extraction rack between racks), plus a subtle deterministic variation of at most this
// angle either way, so neighbouring edge trees never face in lock-step. Interior and open-grown trees keep their display yaw.
export const SITKA_EDGE_YAW_JITTER_RAD = (15 * Math.PI) / 180;

// Nearest boundary edge of a rack polygon ([{ xm, zm }], either winding) to a world point: distance (m) and the unit outward
// normal in world (xM, zM). null for a missing or degenerate polygon.
export function nearestRackEdge(polygon, xM, zM) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  let best = null;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    const dx = b.xm - a.xm, dz = b.zm - a.zm;
    const len2 = dx * dx + dz * dz;
    if (!(len2 > 1e-9)) continue;
    const t = Math.max(0, Math.min(1, ((xM - a.xm) * dx + (zM - a.zm) * dz) / len2));
    const cx = a.xm + t * dx, cz = a.zm + t * dz;
    const dist = Math.hypot(xM - cx, zM - cz);
    if (best && dist >= best.distM) continue;
    const len = Math.sqrt(len2);
    let nx = dz / len, nz = -dx / len;
    // Outward = the side of the edge that lies outside the polygon (robust to either winding).
    if (pointInPolygonXZ(cx + nx * 0.05, cz + nz * 0.05, polygon)) { nx = -nx; nz = -nz; }
    best = { distM: dist, nx, nz };
  }
  return best;
}

// Display yaw of one edge-form Sitka tree: { yaw, outwardYaw, jitterRad, distanceM, normal: [nx, nz] }, or null without a usable
// rack polygon (the tree then keeps its display yaw). Three.js rotateY(yaw) sends the model's +X to world (cos yaw, sin yaw) in
// (xM, zM) (scene z = -world z), so yaw = atan2(nz, nx) points +X along the outward normal before the variation is added.
export function sitkaEdgeFacing(polygon, xM, zM, displayHash) {
  const edge = nearestRackEdge(polygon, xM, zM);
  if (!edge) return null;
  const outwardYaw = Math.atan2(edge.nz, edge.nx);
  const jitterRad = (hashUnit(displayHash | 0, 0, 0, 61) * 2 - 1) * SITKA_EDGE_YAW_JITTER_RAD;
  return { yaw: outwardYaw + jitterRad, outwardYaw, jitterRad, distanceM: edge.distM, normal: [edge.nx, edge.nz] };
}

// ---- Sessile oak growth forms (presentation only) --------------------------------------------------------------------------
// The TREES block carries two oak forms (Pass 5, one LOD0 model each): the three art variants (display hash) all draw the interior /
// woodland-grown form, and the extra variant key the tree manifest reports for the 'open' form (OAK_OPEN_VARIANT, 'open') draws
// the open-grown / edge form. A living oak draws the open form when
// its engine crown reaches an EXPOSED boundary of its rack: the distance from the stem to the nearest exposed boundary portion
// (rackExposedEdges) is at most max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM). A boundary portion is exposed when the ground just
// beyond it (OAK_EDGE_PROBE_M outward) lies in no other shown rack, i.e. the stand perimeter toward open ground. A boundary shared
// with an adjoining rack lies inside continuous woodland, so oaks beside it keep the interior form (the 4 m extraction rack strip
// drawn over the Rack 1 / Rack 2 boundary does not open the canopy either). Such an edge oak has the light-side spread the open
// form shows. The countryside hedgerow oaks draw the interior
// form (HEDGEROW_MODEL_MAP: the surround clearance envelope fits it, not the open form). The open form keeps the display yaw. Engine heightM / dbhCm / crownBaseM /
// radiusM still scale both forms (assetTreeTransforms); nothing is an ecological class and nothing flows back to the engine.
export const OAK_OPEN_VARIANT = 'open';
export const OAK_OPEN_EDGE_MIN_M = 3;

// Exposure test resolution: each boundary edge is classified in cells of at most OAK_EDGE_SAMPLE_M, each by one probe point
// OAK_EDGE_PROBE_M outside the cell centre.
export const OAK_EDGE_SAMPLE_M = 0.5;
export const OAK_EDGE_PROBE_M = 0.5;

// Exposed portions of a rack polygon's boundary ([{ ax, az, bx, bz, nx, nz }] in world metres, (nx, nz) = the unit outward normal):
// the boundary cells whose outward probe point lies in none of neighbourPolygons (the other shown racks). probesM (optional,
// default [OAK_EDGE_PROBE_M]) lists the outward probe distances: a cell is exposed only when EVERY probe misses every neighbour.
// null for a missing or degenerate polygon; [] when every boundary cell is shared. Pure; presentation only.
export function rackExposedEdges(polygon, neighbourPolygons, probesM) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  const others = (Array.isArray(neighbourPolygons) ? neighbourPolygons : []).filter((q) => Array.isArray(q) && q.length >= 3 && q !== polygon);
  const probes = Array.isArray(probesM) && probesM.length > 0 ? probesM : [OAK_EDGE_PROBE_M];
  const out = [];
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    const dx = b.xm - a.xm, dz = b.zm - a.zm;
    const len = Math.hypot(dx, dz);
    if (!(len > 1e-6)) continue;
    let nx = dz / len, nz = -dx / len;
    // Outward = the side of the edge that lies outside the polygon (robust to either winding), as in nearestRackEdge.
    if (pointInPolygonXZ((a.xm + b.xm) / 2 + nx * 0.05, (a.zm + b.zm) / 2 + nz * 0.05, polygon)) { nx = -nx; nz = -nz; }
    const cells = Math.max(1, Math.ceil(len / OAK_EDGE_SAMPLE_M));
    let runStart = -1;
    for (let c = 0; c <= cells; c++) {
      let exposed = false;
      if (c < cells) {
        const t = (c + 0.5) / cells;
        exposed = probes.every((d) => {
          const px = a.xm + t * dx + nx * d, pz = a.zm + t * dz + nz * d;
          return !others.some((q) => pointInPolygonXZ(px, pz, q));
        });
      }
      if (exposed && runStart < 0) runStart = c;
      else if (!exposed && runStart >= 0) {
        const t0 = runStart / cells, t1 = c / cells;
        out.push({ ax: a.xm + t0 * dx, az: a.zm + t0 * dz, bx: a.xm + t1 * dx, bz: a.zm + t1 * dz, nx, nz });
        runStart = -1;
      }
    }
  }
  return out;
}

// { form: 'open' | 'interior', distanceM, bandM } of one living oak. exposedEdges: rackExposedEdges(polygon, other shown racks);
// omitted = every boundary edge counts as exposed. Interior with bandM null without a usable rack polygon, and interior with
// distanceM null when the rack has no exposed boundary.
export function oakGrowthFormAt(polygon, xM, zM, crownRadiusM, exposedEdges) {
  const edges = exposedEdges === undefined ? rackExposedEdges(polygon, []) : exposedEdges;
  if (!Array.isArray(edges)) return { form: 'interior', distanceM: null, bandM: null };
  const bandM = Math.max(OAK_OPEN_EDGE_MIN_M, Number.isFinite(crownRadiusM) ? crownRadiusM : 0);
  let distM = Infinity;
  for (const e of edges) {
    const dx = e.bx - e.ax, dz = e.bz - e.az;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 1e-12 ? Math.max(0, Math.min(1, ((xM - e.ax) * dx + (zM - e.az) * dz) / len2)) : 0;
    distM = Math.min(distM, Math.hypot(xM - (e.ax + t * dx), zM - (e.az + t * dz)));
  }
  if (!Number.isFinite(distM)) return { form: 'interior', distanceM: null, bandM };
  return { form: distM <= bandM ? 'open' : 'interior', distanceM: distM, bandM };
}

// ---- European beech Pass 5 (presentation only) -------------------------------------------------------------------------
// The TREES block carries the two beech Pass 5 forms (view25d-beech-pass5-20261214), one full-quality model each: the
// three art variants (display hash) draw the woodland (interior) form, and the variant key the tree manifest reports for the 'open'
// form draws the exposed open-grown form. A living beech draws the open-grown form by EXACTLY the oak rule above (oakGrowthFormAt with
// the rack's rackExposedEdges): only when its engine crown reaches a TRUE exposed outer boundary of its rack. Interior beeches, beeches
// beside a boundary shared with an adjoining shown rack and the internal rack boundaries keep the woodland form. The countryside
// hedgerow beeches draw the woodland form (HEDGEROW_MODEL_MAP). Neither form has a preferred side, so both keep the display yaw.
// Engine heightM / dbhCm / crownBaseM / radiusM scale both forms against their measured references (assetTreeTransforms); nothing is
// an ecological class and nothing flows back to the engine.

// Species whose opaque asset bark batches are also tree pick targets. The Scots pine Pass 3 branches reach beyond the
// procedural pine crown proxy, so a ray could hit visible bark and miss every proxy (review finding 1). Pine bark batches
// (lower trunk, upper trunk, crown branches; never the alpha-tested foliage cards) therefore carry a lookup kept aligned
// with their instances. Open-grown sessile oak widened under Option (a) likewise contributes its rendered opaque crown-wood
// batch (Crown bark / boughs, never alpha-tested foliage cards and never an invisible widened ellipsoid) so rays on visible
// oak boughs pick the oak while rays passing through gaps in the crown reach neighbouring trees or ground behind it. The
// remaining V2 / interior species keep picking through their proxies only, exactly as before.
const PICKABLE_ASSET_BARK_SPECIES = new Set([PINE_SPECIES_ID]);

// Oak P5 and Sitka P7 split a continuous stem at a ring shared by Trunk and Crown. The ring can be well
// above the lowest foliage. Keep the two engine-driven matrices, and fit the lower stem to the transformed
// ring using three relative morph targets on the shared trunk geometry. The top third blends to the crown
// width on each axis. Stretch the stem vertically from soil level, leaving its buried foot alone.
function prepareStemJoint(geometry, joint) {
  if (geometry.morphAttributes.position) return; // woodland art variants share geometry
  const pos = geometry.getAttribute('position');
  const offsets = [0, 1, 2].map(() => new BufferAttribute(new Float32Array(pos.count * 3), 3));
  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i));
    const blend = Math.min(1, Math.max(0, 3 * y / joint - 2));
    offsets[0].setX(i, pos.getX(i) * blend);
    offsets[1].setY(i, y);
    offsets[2].setZ(i, pos.getZ(i) * blend);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = offsets;
}

// Instance batches for the asset living trees: one InstancedMesh per species / variant / primitive of the tree's single (LOD0)
// model, all sharing the primitives' geometry + materials. There is no level-of-detail switching (ASSET_TREE_LOD): the
// instance data is written once, and again only when the in-stand inspection hides or shows trees (setHidden).
function createAssetTreeLayer(records, assets, rootGroup, meshCatalog) {
  const groups = new Map();
  // groupOf[i] = the group drawing record i (tierOf / diagnostics).
  const groupOf = new Array(records.length);
  // Art variants that resolve to the same source model (the realistic sessile oak interior form and the beech woodland form, each
  // aliased to all three variants) share one group, so an aliased variant costs no extra draw calls; the oak and beech open-grown
  // forms are one more group each. Each Sitka Pass 7 art variant is its own growth form, so it gets its own group. Groups of one
  // species share that species' runtime materials and textures.
  const signatureOf = (speciesId, variant) => {
    const m = assets.modelFor(speciesId, variant);
    return m ? (m.source || m.key) : '';
  };
  records.forEach((rec, i) => {
    const key = rec.speciesId + ':' + signatureOf(rec.speciesId, rec.variant);
    let g = groups.get(key);
    if (!g) {
      g = { speciesId: rec.speciesId, variant: rec.variant, variants: [], members: [], bucket: null };
      groups.set(key, g);
    }
    if (!g.variants.includes(rec.variant)) g.variants.push(rec.variant);
    g.members.push(i);
    groupOf[i] = g;
  });
  const meshes = [];
  const pickMeshes = [];
  for (const g of groups.values()) {
    const cap = g.members.length;
    const model = assets.modelFor(g.speciesId, g.variant);
    const trunkMatrix = new InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    const crownMatrix = new InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    const barkColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    const foliageColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    // lookup[i] = pick record of the tree drawn at instance i (rewritten with the instances by setHidden).
    // morphMeshes: the batches that own the per-instance stem-fit influences (the Pass 7 / oak shared trunk; the first
    // primitive of a Sitka display form). The other primitives of a form carry the same single FitStem target with the same
    // per-tree influence, so they share that batch's morph texture (one per form, like the shared instance matrices).
    const bucket = { lod: ASSET_TREE_LOD, model, count: 0, trunkMatrix, crownMatrix, barkColor, foliageColor, meshes: [], lookup: [], pickMeshes: [], morphMeshes: [] };
    for (const p of model.primitives) {
      const mesh = new InstancedMesh(p.geometry, p.material, cap);
      mesh.instanceMatrix = p.node === 'Trunk' ? trunkMatrix : crownMatrix;
      const targets = p.geometry.morphAttributes.position ? p.geometry.morphAttributes.position.length : 0;
      const owner = model.fit ? bucket.morphMeshes[0] : null;
      if (targets > 0 && owner && owner.geometry.morphAttributes.position.length === targets) {
        mesh.morphTexture = owner.morphTexture;
      } else if (targets > 0) {
        bucket.morphMeshes.push(mesh);
        // Three allocates this texture using mesh.count, before inspection can hide any trees.
        mesh.setMorphAt(0, { morphTargetInfluences: new Array(targets).fill(0) });
      }
      mesh.instanceColor = p.role === 'foliage' ? foliageColor : barkColor;
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = p.role !== 'foliage';
      mesh.name = 'asset-tree:' + g.speciesId + ':' + g.variant + ':lod' + ASSET_TREE_LOD + ':p' + p.index + ':' + p.node + '/' + p.texture;
      // userData.lod marks an asset-tree batch (always ASSET_TREE_LOD; the in-stand inspection skips these batches by it).
      // growthForm / source: the drawn tier (Sitka Pass 7 / oak / beech forms; null for the other species).
      mesh.userData = { role: 'asset', speciesId: g.speciesId, variant: g.variant, lod: ASSET_TREE_LOD, node: p.node, primitiveRole: p.role,
        trianglesPerInstance: p.triangles, growthForm: model.growthForm || null, impostor: Boolean(p.impostor), source: model.source || null };
      // Display forms: their wood (stem, dead whorls, fracture, crown boughs) is a pick target too, since a form's
      // drawn crown follows the Unity fit rather than the engine crown base the pick proxy uses.
      const pickableAssetBark = p.role === 'bark' && (
        PICKABLE_ASSET_BARK_SPECIES.has(g.speciesId) ||
        (g.speciesId === OAK_SPECIES_ID && model.growthForm === 'open' && p.node === 'Crown') ||
        Boolean(model.fit)
      );
      if (pickableAssetBark) {
        // Same hit contract as the procedural tree batches: userData.hitKind 'tree' + lookup[hit.instanceId].
        mesh.userData.hitKind = 'tree';
        mesh.userData.lookup = bucket.lookup;
        bucket.pickMeshes.push(mesh);
        pickMeshes.push(mesh);
      }
      rootGroup.add(mesh);
      meshCatalog.push({ name: mesh.name, count: cap, material: p.material.name, role: 'asset', lod: ASSET_TREE_LOD });
      bucket.meshes.push(mesh);
      meshes.push(mesh);
    }
    g.bucket = bucket;
  }

  let updates = 0;
  // Tree ids left out of every batch while the in-stand inspection draws its own copies of them (setHidden); null = none.
  let hidden = null;

  function writeBuckets() {
    for (const g of groups.values()) {
      const b = g.bucket;
      b.count = 0;
      b.lookup.length = 0;
      for (const idx of g.members) {
        const rec = records[idx];
        if (hidden && hidden.has(rec.treeId)) continue;
        const n = b.count;
        b.lookup.push(rec.pick);
        if (rec.stemMorph) for (const mesh of b.morphMeshes) mesh.setMorphAt(n, rec.stemMorph);
        b.trunkMatrix.array.set(rec.trunkMatrix, n * 16);
        b.crownMatrix.array.set(rec.crownMatrix, n * 16);
        b.barkColor.array.set(rec.barkColor, n * 3);
        b.foliageColor.array.set(rec.foliageColor, n * 3);
        b.count = n + 1;
      }
      for (const mesh of b.morphMeshes) mesh.morphTexture.needsUpdate = true;
      for (const attr of [b.trunkMatrix, b.crownMatrix, b.barkColor, b.foliageColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, Math.max(1, b.count) * attr.itemSize);
        attr.needsUpdate = true;
      }
      for (const mesh of b.meshes) {
        mesh.count = b.count;
        mesh.visible = b.count > 0;
      }
      // InstancedMesh.raycast caches its instance bounding volume: recompute it lazily after the instances change.
      for (const mesh of b.pickMeshes) {
        mesh.boundingSphere = null;
        mesh.boundingBox = null;
      }
    }
    updates += 1;
  }

  // Every tree is drawn with its one model from the start (also the Node-test state).
  writeBuckets();

  function stats() {
    let drawnTrees = 0;
    let triangles = 0;
    let drawnBatches = 0;
    for (const g of groups.values()) {
      const b = g.bucket;
      drawnTrees += b.count;
      triangles += b.count * b.model.triangles;
      if (b.count > 0) drawnBatches += b.meshes.length;
    }
    // Per species: asset trees, visible (drawn) batches and bark batches that are pick targets (diagnostics / Edge driver).
    const bySpecies = {};
    for (const g of groups.values()) {
      const s = bySpecies[g.speciesId] || (bySpecies[g.speciesId] = { trees: 0, drawnBatches: 0, pickBatches: 0, variants: [] });
      s.trees += g.members.length;
      for (const v of g.variants) if (!s.variants.includes(v)) s.variants.push(v);
      if (g.bucket.count > 0) s.drawnBatches += g.bucket.meshes.filter((m) => m.visible).length;
      s.pickBatches += g.bucket.pickMeshes.length;
    }
    // The tiers actually drawn now: one entry per group with instances (species, art variants, growth form, the single LOD0
    // tier, source GLB, trees). Sitka spruce, sessile oak and beech also get a per-form tree count.
    const tiers = [];
    const sitka = { byForm: {}, trees: 0 };
    const oak = { byForm: {}, trees: 0 };
    const beech = { byForm: {}, trees: 0 };
    for (const g of groups.values()) {
      const b = g.bucket;
      if (b.count === 0) continue;
      tiers.push({ speciesId: g.speciesId, variants: g.variants.slice(), growthForm: b.model.growthForm || null, lod: b.lod,
        source: b.model.source || null, sourceSha256: b.model.sourceSha256 || null, impostor: Boolean(b.model.impostor),
        trees: b.count, trianglesPerTree: b.model.triangles });
      const perForm = g.speciesId === SITKA_SPECIES_ID ? sitka : g.speciesId === OAK_SPECIES_ID ? oak : g.speciesId === BEECH_SPECIES_ID ? beech : null;
      if (!perForm) continue;
      const form = b.model.growthForm || 'v2-fallback';
      perForm.byForm[form] = (perForm.byForm[form] || 0) + b.count;
      perForm.trees += b.count;
    }
    return {
      trees: records.length,
      treeLod: ASSET_TREE_LOD,
      drawnTrees,
      triangles,
      drawnBatches,
      bySpecies,
      tiers,
      sitka,
      oak,
      beech,
      batchMeshes: meshes.length,
      hidden: hidden ? hidden.size : 0,
      updates,
    };
  }

  // The tier one tree is drawn with (null for an unknown tree): species, art variant, growth form, the single LOD0 tier, source
  // GLB (and its pin), and whether the in-stand inspection currently draws the tree instead.
  function tierOf(treeId) {
    for (let i = 0; i < records.length; i++) {
      if (records[i].treeId !== treeId) continue;
      const model = groupOf[i].bucket.model;
      return Object.freeze({ speciesId: records[i].speciesId, variant: records[i].variant, growthForm: model.growthForm || null,
        lod: ASSET_TREE_LOD, source: model.source || null, sourceSha256: model.sourceSha256 || null,
        impostor: Boolean(model.impostor), hiddenForInspection: Boolean(hidden && hidden.has(treeId)) });
    }
    return null;
  }

  // ids: a Set of tree ids to leave out of the batches (the in-stand inspection draws them itself), or null to draw every
  // tree again. Only rewrites instance data.
  function setHidden(ids) {
    const next = ids && ids.size > 0 ? new Set(ids) : null;
    if (!next && !hidden) return false;
    hidden = next;
    writeBuckets();
    return true;
  }

  function updateColors() {
    for (const g of groups.values()) {
      const b = g.bucket;
      let n = 0;
      for (const idx of g.members) {
        const rec = records[idx];
        if (hidden && hidden.has(rec.treeId)) continue;
        b.barkColor.array.set(rec.barkColor, n * 3);
        b.foliageColor.array.set(rec.foliageColor, n * 3);
        n += 1;
      }
      for (const attr of [b.barkColor, b.foliageColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, Math.max(1, n) * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }

  return { setHidden, updateColors, stats, tierOf, meshes, pickMeshes, records };
}


function pushPolygonTriangles(positions, vertices, sampleY) {
  if (!Array.isArray(vertices) || vertices.length < 3) return;
  const v0 = vertices[0];
  const x0 = v0.xm;
  const z0 = v0.zm;
  const sz0 = sceneZFromWorldZ(z0);
  const y0 = Number.isFinite(v0.elevationM) ? v0.elevationM : sampleY(x0, z0);
  for (let i = 1; i < vertices.length - 1; i++) {
    const v1 = vertices[i];
    const v2 = vertices[i + 1];
    const x1 = v1.xm, z1 = v1.zm;
    const x2 = v2.xm, z2 = v2.zm;
    const sz1 = sceneZFromWorldZ(z1);
    const sz2 = sceneZFromWorldZ(z2);
    const y1 = Number.isFinite(v1.elevationM) ? v1.elevationM : sampleY(x1, z1);
    const y2 = Number.isFinite(v2.elevationM) ? v2.elevationM : sampleY(x2, z2);
    // Ensure upward-facing winding (+Y normal) in right-handed Three.js.
    const crossY = (x1 - x0) * (sz2 - sz0) - (sz1 - sz0) * (x2 - x0);
    if (crossY <= 0) {
      positions.push(x0, y0, sz0, x1, y1, sz1, x2, y2, sz2);
    } else {
      positions.push(x0, y0, sz0, x2, y2, sz2, x1, y1, sz1);
    }
  }
}

// Custom woodland terrain: each ground cell is split this many times per side, so the drawn floor (straight triangle edges)
// stays within about a millimetre of the engine's curved ground; the stem-base diagnostic below measures the result.
export const TERRAIN_GROUND_SUBDIVISIONS = 4;

// pushPolygonTriangles with every fan triangle split into n x n smaller triangles, each corner at the sampled height.
function pushPolygonTrianglesSubdivided(positions, vertices, sampleY, n) {
  if (!Array.isArray(vertices) || vertices.length < 3) return;
  const v0 = vertices[0];
  for (let i = 1; i < vertices.length - 1; i++) {
    const a = v0, b = vertices[i], c = vertices[i + 1];
    const crossY = (b.xm - a.xm) * (sceneZFromWorldZ(c.zm) - sceneZFromWorldZ(a.zm)) - (sceneZFromWorldZ(b.zm) - sceneZFromWorldZ(a.zm)) * (c.xm - a.xm);
    // Point at barycentric grid step (j, k): a + (b - a) * j / n + (c - a) * k / n.
    const at = (j, k) => {
      const x = a.xm + ((b.xm - a.xm) * j) / n + ((c.xm - a.xm) * k) / n;
      const z = a.zm + ((b.zm - a.zm) * j) / n + ((c.zm - a.zm) * k) / n;
      return [x, sampleY(x, z), sceneZFromWorldZ(z)];
    };
    const tri = (p, q, r) => {
      if (crossY <= 0) positions.push(...p, ...q, ...r);
      else positions.push(...p, ...r, ...q);
    };
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n - j; k++) {
        tri(at(j, k), at(j + 1, k), at(j, k + 1));
        if (k < n - j - 1) tri(at(j + 1, k), at(j + 1, k + 1), at(j, k + 1));
      }
    }
  }
}

// World-space bounds of an engine polygon ({ xm, zm } vertices), or null.
function polygonBoundsXZ(polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) return null;
  let minXM = Infinity, maxXM = -Infinity, minZM = Infinity, maxZM = -Infinity;
  for (const v of polygon) {
    if (!v || !Number.isFinite(v.xm) || !Number.isFinite(v.zm)) continue;
    minXM = Math.min(minXM, v.xm); maxXM = Math.max(maxXM, v.xm);
    minZM = Math.min(minZM, v.zm); maxZM = Math.max(maxZM, v.zm);
  }
  return Number.isFinite(minXM) ? { minXM, maxXM, minZM, maxZM } : null;
}

// Height query over a drawn, non-indexed triangle list in scene coordinates (the positions pushPolygonTriangles builds): the
// barycentric interpolation of the triangle containing world (x, zM) in plan, from the same vertex positions the GPU draws.
// Returns null off every triangle. Triangles are bucketed on a cellM grid so a query only tests the few that can contain it.
export function createTriangleHeightQuery(positions, cellM = 2) {
  const triCount = Math.floor(positions.length / 9);
  const buckets = new Map();
  const keyOf = (i, j) => i + ',' + j;
  for (let t = 0; t < triCount; t++) {
    const o = t * 9;
    const xs = [positions[o], positions[o + 3], positions[o + 6]];
    const zs = [worldZFromSceneZ(positions[o + 2]), worldZFromSceneZ(positions[o + 5]), worldZFromSceneZ(positions[o + 8])];
    for (let i = Math.floor(Math.min(...xs) / cellM); i <= Math.floor(Math.max(...xs) / cellM); i++) {
      for (let j = Math.floor(Math.min(...zs) / cellM); j <= Math.floor(Math.max(...zs) / cellM); j++) {
        const k = keyOf(i, j);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(t);
      }
    }
  }
  return (x, zM) => {
    const list = buckets.get(keyOf(Math.floor(x / cellM), Math.floor(zM / cellM)));
    if (!list) return null;
    for (const t of list) {
      const o = t * 9;
      const x1 = positions[o], z1 = worldZFromSceneZ(positions[o + 2]);
      const x2 = positions[o + 3], z2 = worldZFromSceneZ(positions[o + 5]);
      const x3 = positions[o + 6], z3 = worldZFromSceneZ(positions[o + 8]);
      const det = (z2 - z3) * (x1 - x3) + (x3 - x2) * (z1 - z3);
      if (Math.abs(det) < 1e-12) continue;
      const l1 = ((z2 - z3) * (x - x3) + (x3 - x2) * (zM - z3)) / det;
      const l2 = ((z3 - z1) * (x - x3) + (x1 - x3) * (zM - z3)) / det;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      return l1 * positions[o + 1] + l2 * positions[o + 4] + l3 * positions[o + 7];
    }
    return null;
  };
}

// Forest-floor UVs (one texture tile per GROUND_TILE_M metres) and low-frequency tone variation per vertex.
// MG-08: the variation is restrained decorative texture (moss / needle-litter tone), deliberately too weak to read as a
// soil-moisture state; supplied moisture classes are drawn separately and only where the payload provides them.
const GROUND_TILE_M = 8;
function groundAttributes(positions, tileM = GROUND_TILE_M) {
  const n = positions.length / 3;
  const uvs = new Float32Array(n * 2);
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], z = positions[i * 3 + 2];
    uvs[i * 2] = x / tileM;
    uvs[i * 2 + 1] = z / tileM;
    const moss = fbm3(x / 11, 0, z / 11, 211);
    const tone = valueNoise3(x / 5, 0, z / 5, 223);
    const v = 0.93 + 0.10 * tone;
    colors[i * 3] = v * (1.03 - 0.10 * moss);
    colors[i * 3 + 1] = v * (0.97 + 0.08 * moss);
    colors[i * 3 + 2] = v * (0.97 - 0.06 * moss);
  }
  return { uvs, colors };
}

// ---- Sitka floor, display-only micro-relief and the extraction rack (owner floor pack; presentation only) ----------------
// A rack shows the Sitka needle floor, its relief and scatter when at least this share of its standing stems are Sitka spruce.
// Other racks keep the V2 composite floor. This is a display rule, not an ecological calculation; nothing feeds back to Core.
export const SITKA_FLOOR_MIN_SHARE = 0.75;
// Display amplitude of the pack's micro-relief (1.0 = the authored 29 cm peak to peak). Half keeps the stand view subtle
// (about -7 / +8 cm). Presentation calibration, not a terrain value: the engine elevations stay authoritative.
export const GROUND_RELIEF_SCALE = 0.5;
// Relief skin vertex spacing (the pack's recommended 0.5 m mesh).
export const GROUND_RELIEF_GRID_M = 0.5;
// Around every stem (beyond its radius) the relief fades from zero at the first distance to full at the second, so the shown
// ground meets each trunk exactly at its engine base height and never lifts above or drops below it there.
export const GROUND_RELIEF_STEM_FADE_M = Object.freeze([0.1, 0.8]);
// The fade above is a continuous function, but the skin is drawn as triangles that interpolate between their vertices, so a
// triangle under a trunk could still show a few millimetres of relief at the stem centre. Every vertex of every skin quad that
// reaches within (stem radius + this pad) of a stem centre is therefore set exactly to the engine height: the drawn surface
// under each trunk is the engine surface.
export const GROUND_RELIEF_STEM_PIN_PAD_M = 0.01;
// Scatter props keep this much bare ground around every stem, beyond the prop's footprint.
const FLOOR_SCATTER_STEM_CLEAR_M = 0.3;
const FLOOR_SCATTER_CELL_M = 4;
const FLOOR_SCATTER_MAX_PER_PROP = 400;
// Rack strip modules start on the 2.5 m rows where the strip's edge (0.5 m) and interior (1.25 m) vertices coincide.
const RACK_MODULE_STEP_M = 2.5;

// Share of a rack's standing stems (not felled, not naturally dead) that are Sitka spruce; 0 for an empty rack.
export function sitkaFloorShare(area) {
  let standing = 0;
  let sitka = 0;
  for (const item of (area && Array.isArray(area.items) ? area.items : [])) {
    if (item.status === 'Felled' || item.status === 'NaturalDead') continue;
    standing += 1;
    if (canonicalSpeciesId(item.speciesId) === 'sitka-spruce') sitka += 1;
  }
  return standing > 0 ? sitka / standing : 0;
}

function hashString32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function polygonAreaXZ(polygon) {
  let twice = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    twice += (polygon[j].xm + polygon[i].xm) * (polygon[j].zm - polygon[i].zm);
  }
  return Math.abs(twice) / 2;
}

const rampM = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// World position and stem radius of an item (radius from the recorded DBH; 0.15 m when none is recorded).
function stemOf(area, item) {
  const world = Number.isFinite(item.xM) && Number.isFinite(item.zM) ? { xM: item.xM, zM: item.zM } : worldXZFromMap(area, item.u, item.v);
  return { xM: world.xM, zM: world.zM, r: Number.isFinite(item.dbhCm) && item.dbhCm > 0 ? item.dbhCm / 200 : 0.15, treeId: item.treeId, item };
}

// Spatial hash of every stem (any status, every rack shown) for the relief fade and the scatter clearance.
export function createStemIndex(areas) {
  const cells = new Map();
  const key = (ix, iz) => ix + ',' + iz;
  for (const area of areas || []) {
    for (const item of (Array.isArray(area.items) ? area.items : [])) {
      const s = stemOf(area, item);
      const k = key(Math.floor(s.xM / FLOOR_SCATTER_CELL_M), Math.floor(s.zM / FLOOR_SCATTER_CELL_M));
      let list = cells.get(k);
      if (!list) { list = []; cells.set(k, list); }
      list.push([s.xM, s.zM, s.r]);
    }
  }
  const near = (x, z, fn) => {
    const ix = Math.floor(x / FLOOR_SCATTER_CELL_M), iz = Math.floor(z / FLOOR_SCATTER_CELL_M);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const list = cells.get(key(ix + dx, iz + dz));
      if (list) for (const s of list) if (fn(s) === false) return false;
    }
    return true;
  };
  return {
    // 0 at a stem (within radius + fade start), 1 beyond radius + fade end.
    fadeAt(x, z) {
      let f = 1;
      near(x, z, ([sx, sz, sr]) => { f = Math.min(f, rampM(sr + GROUND_RELIEF_STEM_FADE_M[0], sr + GROUND_RELIEF_STEM_FADE_M[1], Math.hypot(x - sx, z - sz))); });
      return f;
    },
    clear(x, z, reach) {
      return near(x, z, ([sx, sz, sr]) => (Math.hypot(x - sx, z - sz) < reach + sr ? false : undefined));
    },
    stems() { return [...cells.values()].flat(); },
  };
}

// Axis-aligned rectangle of a rack polygon ({ minX, maxX, minZ, maxZ } in world metres), or null for any other shape.
export function axisAlignedRectXZ(polygon) {
  if (!Array.isArray(polygon) || polygon.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const a = polygon[i], b = polygon[(i + 1) % 4];
    if (Math.abs(a.xm - b.xm) > 1e-6 && Math.abs(a.zm - b.zm) > 1e-6) return null;
  }
  const xs = polygon.map((p) => p.xm), zs = polygon.map((p) => p.zm);
  const r = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  return r.maxX - r.minX > 1e-6 && r.maxZ - r.minZ > 1e-6 ? r : null;
}

// The extraction rack corridor between Rack 1 and Rack 2 (the first two racks of the woodland), derived from the view only:
// their shared north-south edge is the centreline, the strip (4.0 m, ruts 2.0 m apart along Z) runs over their common length
// in modules of up to one 20 m strip, and a module is drawn only where no standing trunk (living, planned or a standing snag;
// stumps of felled trees are cut low and are driven over) touches the module's ACTUAL drawn footprint: the full strip width
// (4.0 m, so 2.0 m either side of the centreline) over the module's own Z extent, sides and ends, trunk surface against the
// rectangle, touching counts as blocking. The pack's 3.5-4.0 m corridor clearance is kept as information; the gate is never
// narrower than the drawn strip, so no drawn module ever overlaps a standing trunk. Engine reference for the inclusive inside
// rule: Year0RackLayoutGenerator.IsInsideUnplantedRack. Pure; positions in world metres.
export function rackCorridorOf(areas, knownAreaIds, rack) {
  const out = { available: false, reason: null, rack1: null, rack2: null, westAreaId: null, eastAreaId: null, centreXM: null, zMinM: null, zMaxM: null,
    widthM: rack ? rack.widthM : null, corridorClearanceM: rack ? rack.corridorClearanceM.slice() : null,
    gateHalfWidthM: rack ? Math.max(rack.widthM, rack.corridorClearanceM[0]) / 2 : null, gaugeM: rack ? rack.gaugeM : null,
    rutCentresM: rack ? rack.rutCentresM : null, nearestTrunkSurfaceM: null, modules: [], drawnModules: 0 };
  if (!rack) { out.reason = 'no rack strip asset'; return out; }
  const ids = Array.isArray(knownAreaIds) ? knownAreaIds.slice(0, 2) : [];
  const a1 = ids.length === 2 ? (areas || []).find((a) => a.areaId === ids[0]) : null;
  const a2 = ids.length === 2 ? (areas || []).find((a) => a.areaId === ids[1]) : null;
  out.rack1 = ids[0] || null;
  out.rack2 = ids[1] || null;
  if (!a1 || !a2) { out.reason = 'Rack 1 and Rack 2 are not both shown'; return out; }
  const r1 = axisAlignedRectXZ(a1.polygon), r2 = axisAlignedRectXZ(a2.polygon);
  if (!r1 || !r2) { out.reason = 'Rack 1 and Rack 2 are not axis-aligned rectangles'; return out; }
  let cx = null;
  if (Math.abs(r1.maxX - r2.minX) < 1e-6) cx = r1.maxX;
  else if (Math.abs(r2.maxX - r1.minX) < 1e-6) cx = r1.minX;
  const zMin = Math.max(r1.minZ, r2.minZ), zMax = Math.min(r1.maxZ, r2.maxZ);
  if (cx === null || zMax - zMin < RACK_MODULE_STEP_M) { out.reason = 'Rack 1 and Rack 2 share no north-south edge'; return out; }
  // West / east come from the geometry, never from the order of knownAreaIds (repair 6, F-R4-1).
  const rack1West = Math.abs(r1.maxX - cx) < 1e-6;
  Object.assign(out, { available: true, centreXM: cx, zMinM: zMin, zMaxM: zMax,
    westAreaId: rack1West ? a1.areaId : a2.areaId, eastAreaId: rack1West ? a2.areaId : a1.areaId });
  const trunks = [];
  for (const area of [a1, a2]) {
    for (const item of (Array.isArray(area.items) ? area.items : [])) {
      if (item.status === 'Felled' || (item.status === 'NaturalDead' && item.standsAsSnag === false)) continue;
      trunks.push(stemOf(area, item));
    }
  }
  let nearest = Infinity;
  for (const s of trunks) nearest = Math.min(nearest, Math.abs(s.xM - cx) - s.r);
  out.nearestTrunkSurfaceM = Number.isFinite(nearest) ? Number(nearest.toFixed(3)) : null;
  for (let z0 = zMin, k = 0; z0 + RACK_MODULE_STEP_M <= zMax + 1e-6; k++) {
    const len = Math.min(rack.lengthM, Math.floor((zMax - z0) / RACK_MODULE_STEP_M + 1e-6) * RACK_MODULE_STEP_M);
    const z1 = z0 + len;
    const blocking = trunks.filter((s) => circleTouchesRectXZ(s.xM, s.zM, s.r, cx - out.gateHalfWidthM, cx + out.gateHalfWidthM, z0, z1));
    out.modules.push({ index: k, z0M: z0, z1M: z1, lengthM: len, clear: blocking.length === 0,
      blockingTreeIds: blocking.slice(0, 6).map((s) => s.treeId), blockingCount: blocking.length });
    z0 = z1;
  }
  out.drawnModules = out.modules.filter((m) => m.clear).length;
  if (out.drawnModules === 0) out.reason = 'no module of the ' + out.widthM.toFixed(1) + ' m rack strip is free of standing trunks (sides and ends)';
  return out;
}

// True when a trunk circle (centre x, z, radius r) touches or overlaps the axis-aligned rectangle [minX, maxX] x [minZ, maxZ]
// (world metres). Touching counts, the conservative choice for "never draw a track through a trunk".
export function circleTouchesRectXZ(x, z, r, minX, maxX, minZ, maxZ) {
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return dx * dx + dz * dz <= r * r;
}

// True when (x, z) lies inside a drawn module of the corridor within halfWidth + margin of the centreline (inclusive), the
// same inside rule as Year0RackLayoutGenerator.IsInsideUnplantedRack.
export function isInsideRackCorridor(corridor, x, z, halfWidthM, marginM) {
  if (!corridor || !corridor.available) return false;
  const eps = 1e-6;
  return corridor.modules.some((m) => m.clear && z >= m.z0M - eps && z <= m.z1M + eps &&
    Math.abs(x - corridor.centreXM) <= halfWidthM + marginM + eps);
}

// Floor micro-relief (metres, unscaled) at a world point. The 20 m tile is centred on the corridor centreline and starts at the
// corridor's south end so the rack relief (which equals the floor relief along its long edges) lines up with it.
export function floorReliefAtM(relief, x, zM, phase) {
  const u = (x - phase.x) / relief.tileM;
  const v = (sceneZFromWorldZ(zM) - phase.sceneZ) / relief.tileM;
  return sampleHeightmapM(relief, u - Math.floor(u), v - Math.floor(v), true);
}

// Display-only relief skin of one rectangular rack: a regular grid (breakpoints at the rack edges, the corridor edges and the
// module ends, at most gridM apart) whose height is heightAt(x, zM); quads whose centre isHole() are left out (the rack strip
// fills them). pins ([[x, z, r], ...] stem centres and radii) sets every vertex of every quad that reaches within r + pinPadM of
// a stem centre to the engine height, so the drawn triangles under a trunk carry no relief at all. Returns scene-space
// positions, the displacement of every vertex, an index list and the grid lines (for reliefSkinSurfaceAt).
// conform (task multi-2d-view25d-paths-road-v1, repair 5): [{ axis, at, side, chain, ranges }] strip outline lines whose
// native vertex chain the skin must follow: axis 'x' is the vertical line x = at (side -1: the skin lies west, +1: east), axis
// 'z' the horizontal line zM = at (side -1: south, +1: north). Between consecutive chain points (sorted, all skin grid lines)
// inside one of the ranges, the one row / column of drawn cells beside the line is re-triangulated so the line carries only
// the chain points (absorbed lists the runs; reliefSkinSurfaceAt follows the new triangles). Where the skin's own edge ends
// inside a range (the two racks' skins meet the strip there), that corner is an extra chain point of this skin and is listed
// in tVertices: it lies on a strip edge without being a strip vertex, so the scene snaps its height onto that edge.
export function buildReliefSkin(rect, heightAt, engineY, isHole, breaksX, breaksZ, gridM, pins, pinPadM = GROUND_RELIEF_STEM_PIN_PAD_M, conform = null) {
  const axis = (lo, hi, extra) => {
    // Breakpoints closer than 1e-6 m are one line (no sliver cells; repair 5 relies on every cell being wider than that).
    const cuts = [];
    for (const v of [lo, hi, ...extra.filter((e) => e > lo + 1e-6 && e < hi - 1e-6)].sort((a, b) => a - b)) {
      if (cuts.length === 0 || v - cuts[cuts.length - 1] > 1e-6) cuts.push(v);
    }
    const out = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const n = Math.max(1, Math.ceil((cuts[i + 1] - cuts[i]) / gridM - 1e-9));
      for (let k = 0; k < n; k++) out.push(cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / n);
    }
    out.push(hi);
    return out;
  };
  const xs = axis(rect.minX, rect.maxX, breaksX);
  const zs = axis(rect.minZ, rect.maxZ, breaksZ);
  const nx = xs.length, nz = zs.length;
  const positions = new Float32Array(nx * nz * 3);
  const relief = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const o = j * nx + i;
      const y = heightAt(xs[i], zs[j]);
      positions[o * 3] = xs[i];
      positions[o * 3 + 1] = y;
      positions[o * 3 + 2] = sceneZFromWorldZ(zs[j]);
      relief[o] = y - engineY(xs[i], zs[j]);
    }
  }
  // Cells [lo, hi] of a sorted grid axis whose span reaches [a, b].
  const cellRange = (axisV, a, b) => {
    let lo = -1, hi = -1;
    for (let k = 0; k < axisV.length - 1; k++) {
      if (axisV[k + 1] >= a && axisV[k] <= b) { if (lo < 0) lo = k; hi = k; }
    }
    return lo < 0 ? null : [lo, hi];
  };
  let pinnedVertices = 0;
  const pinned = new Uint8Array(nx * nz); // 1 on every vertex a stem pin set to the engine height (repair 6: never moved later)
  for (const [px, pz, pr] of (pins || [])) {
    const reach = pr + pinPadM;
    const ci = cellRange(xs, px - reach, px + reach), cj = cellRange(zs, pz - reach, pz + reach);
    if (!ci || !cj) continue;
    for (let j = cj[0]; j <= cj[1] + 1; j++) {
      for (let i = ci[0]; i <= ci[1] + 1; i++) {
        const o = j * nx + i;
        if (relief[o] !== 0) pinnedVertices += 1; // vertices the continuous fade had left displaced
        positions[o * 3 + 1] = engineY(xs[i], zs[j]);
        relief[o] = 0;
        pinned[o] = 1;
      }
    }
  }
  const index = [];
  const drawn = new Uint8Array((nx - 1) * (nz - 1)); // 1 where the quad (cell i, j) is drawn
  let holes = 0;
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      if (isHole((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) { holes += 1; continue; }
      drawn[j * (nx - 1) + i] = 1;
    }
  }
  // Conformed runs: cell key -> the run's triangle list (vertex triples), replacing those cells' regular quads.
  const conformed = new Map();
  const absorbed = [];
  const tVertices = [];
  const at = (axisV, v) => axisV.findIndex((g) => Math.abs(g - v) <= 1e-6);
  for (const line of conform || []) {
    // A vertical line (axis 'x', constant x = at) runs along zs; a horizontal one (axis 'z', constant zM = at) along xs.
    const vertical = line.axis === 'x';
    const along = vertical ? zs : xs, across = vertical ? xs : zs;
    const kLine = at(across, line.at);
    const kCell = line.side < 0 ? kLine - 1 : kLine;
    const kOuter = line.side < 0 ? kLine - 1 : kLine + 1;
    if (kLine < 0 || kCell < 0 || kCell >= across.length - 1) continue;
    const vid = (kAcross, kAlong) => (vertical ? kAlong * nx + kAcross : kAcross * nx + kAlong);
    const cellKey = (kAlong) => (vertical ? kAlong * (nx - 1) + kCell : kCell * (nx - 1) + kAlong);
    // This skin's own edge inside a range (where the other rack's skin takes over) is a chain point of this skin only.
    const inRange = (v) => line.ranges.some(([lo, hi]) => v > lo + 1e-6 && v < hi - 1e-6);
    const ownEnds = [along[0], along[along.length - 1]].filter((v) => inRange(v) && !line.chain.some((c) => Math.abs(c - v) <= 1e-6));
    for (const v of ownEnds) {
      const k = at(along, v);
      const cell = k === 0 ? 0 : k - 1;
      if (drawn[cellKey(cell)]) tVertices.push({ vertex: vid(kLine, k), x: vertical ? line.at : v, zM: vertical ? v : line.at, axis: line.axis });
    }
    const chain = [...line.chain, ...ownEnds].sort((a, b) => a - b);
    for (let k = 0; k < chain.length - 1; k++) {
      const c0 = chain[k], c1 = chain[k + 1];
      if (!line.ranges.some(([lo, hi]) => c0 >= lo - 1e-6 && c1 <= hi + 1e-6)) continue;
      const j0 = at(along, c0), j1 = at(along, c1);
      if (j0 < 0 || j1 < 0 || j1 <= j0) continue;
      let allDrawn = true;
      for (let j = j0; j < j1; j++) if (!drawn[cellKey(j)]) allDrawn = false;
      if (!allDrawn) continue;
      if (j1 - j0 === 1) { absorbed.push({ axis: line.axis, at: across[kLine], side: line.side, lo: c0, hi: c1, removed: 0 }); continue; } // already conforms
      // Zip the two-point inner chain against the outer line's grid points (fan from the first point to the run's middle,
      // then from the second), every triangle wound like the regular quads (negative in (x, zM)).
      const I0 = vid(kLine, j0), I1 = vid(kLine, j1);
      const outer = [];
      for (let j = j0; j <= j1; j++) outer.push(vid(kOuter, j));
      const mid = (c0 + c1) / 2;
      const tris = [];
      const push = (a, b, c) => {
        const ax = positions[a * 3], az = -positions[a * 3 + 2], bx = positions[b * 3], bz = -positions[b * 3 + 2], cxv = positions[c * 3], cz = -positions[c * 3 + 2];
        const cross = (bx - ax) * (cz - az) - (cxv - ax) * (bz - az);
        tris.push(cross < 0 ? [a, b, c] : [a, c, b]);
      };
      let switched = false;
      for (let m = 0; m < outer.length - 1; m++) {
        if (!switched && along[j0 + m] >= mid - 1e-9) { push(I0, outer[m], I1); switched = true; }
        push(switched ? I1 : I0, outer[m], outer[m + 1]);
      }
      if (!switched) push(I0, outer[outer.length - 1], I1);
      for (let j = j0; j < j1; j++) conformed.set(cellKey(j), tris);
      absorbed.push({ axis: line.axis, at: across[kLine], side: line.side, lo: c0, hi: c1, removed: j1 - j0 - 1 });
    }
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      if (!drawn[j * (nx - 1) + i] || conformed.has(j * (nx - 1) + i)) continue;
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  for (const tris of new Set(conformed.values())) for (const t of tris) index.push(t[0], t[1], t[2]);
  return { positions, relief, index, drawn, conformed, absorbed, tVertices, vertexCount: nx * nz, triangles: index.length / 3, holeQuads: holes, xs, zs, nx, nz, pinnedVertices, pinned };
}

// Index k of the sorted grid axis cell strictly containing v (axisV[k] < v < axisV[k + 1]), or -1 (outside or on a line).
function skinCellOf(axisV, v) {
  let lo = 0, hi = axisV.length - 1;
  if (!(v > axisV[0] && v < axisV[hi])) return -1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (axisV[mid] < v) lo = mid; else hi = mid; }
  return v > axisV[lo] && v < axisV[lo + 1] ? lo : -1;
}

// True when the relief skin draws the quad strictly containing world point (x, zM) (repair 5 seam plan).
export function reliefSkinDrawnAt(skin, x, zM) {
  const i = skinCellOf(skin.xs, x), j = skinCellOf(skin.zs, zM);
  return i >= 0 && j >= 0 && skin.drawn[j * (skin.nx - 1) + i] === 1;
}

// Vertex index of the skin grid vertex within tol of world (x, zM), else -1.
function skinVertexIndex(skin, x, zM, tol = 1e-6) {
  const find = (axisV, v) => {
    let lo = 0, hi = axisV.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (axisV[mid] < v) lo = mid; else hi = mid; }
    for (const k of [lo, hi]) if (Math.abs(axisV[k] - v) <= tol) return k;
    return -1;
  };
  const i = find(skin.xs, x), j = find(skin.zs, zM);
  return i < 0 || j < 0 ? -1 : j * skin.nx + i;
}

// The stored (float32) height of the skin vertex at world (x, zM) when a grid vertex lies within tol of it, else null.
export function reliefSkinVertexY(skin, x, zM, tol = 1e-6) {
  const k = skinVertexIndex(skin, x, zM, tol);
  return k < 0 ? null : skin.positions[k * 3 + 1];
}

// Height of the DRAWN relief skin at a world point: the same linear interpolation over the same two triangles per quad
// (a, c, b) and (b, c, d) that the GPU and a raycast use, read from the actual Float32 vertex positions. Null outside the grid.
export function reliefSkinSurfaceAt(skin, x, zM) {
  const { xs, zs, nx, positions } = skin;
  if (x < xs[0] - 1e-9 || x > xs[xs.length - 1] + 1e-9 || zM < zs[0] - 1e-9 || zM > zs[zs.length - 1] + 1e-9) return null;
  const cell = (axisV, v) => {
    let k = 0;
    while (k < axisV.length - 2 && v > axisV[k + 1]) k++;
    return k;
  };
  const i = cell(xs, x), j = cell(zs, zM);
  // After addStemSupportVertices every drawn cell lists the triangles actually drawn over it (split ones included); a cell
  // with no list is a hole and keeps the grid's own split below. Without support vertices, a conformed run lists its own.
  const run = skin.cellTris ? skin.cellTris.get(j * (nx - 1) + i) : (skin.conformed ? skin.conformed.get(j * (nx - 1) + i) : null);
  if (run && run.length > 0) {
    // A conformed run beside a strip long edge: barycentric over the run's own triangles (the ones actually drawn).
    let best = null, bestW = -Infinity;
    for (const [a, b, c] of run) {
      const ax = positions[a * 3], az = -positions[a * 3 + 2], bx = positions[b * 3], bz = -positions[b * 3 + 2], qx = positions[c * 3], qz = -positions[c * 3 + 2];
      const det = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz);
      const wa = ((bz - qz) * (x - qx) + (qx - bx) * (zM - qz)) / det;
      const wb = ((qz - az) * (x - qx) + (ax - qx) * (zM - qz)) / det;
      const wc = 1 - wa - wb;
      const w = Math.min(wa, wb, wc);
      if (w > bestW) { bestW = w; best = wa * positions[a * 3 + 1] + wb * positions[b * 3 + 1] + wc * positions[c * 3 + 1]; }
    }
    if (bestW >= -1e-6) return best; // else (on the cell's edge beside a hole, float noise) the grid's own split below
  }
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]);
  const v = (zM - zs[j]) / (zs[j + 1] - zs[j]);
  const yAt = (ii, jj) => positions[(jj * nx + ii) * 3 + 1];
  const ya = yAt(i, j), yb = yAt(i + 1, j), yc = yAt(i, j + 1), yd = yAt(i + 1, j + 1);
  return u + v <= 1 ? ya + u * (yb - ya) + v * (yc - ya) : yd + (1 - u) * (yc - yd) + (1 - v) * (yb - yd);
}

// Stem support vertices (task multi-2d-view25d-paths-road-v1, repair 7, F-R5-1): every stem centre [x, z, r] that lies on a
// drawn triangle of the skin becomes a vertex of the final tessellation at the engine height, so the drawn surface passes
// through the engine ground under every trunk whatever later moves the grid vertices around it (the strip seam step only
// ever moves grid vertices on the strip outline; a support vertex is never one of them). The triangle holding the centre is
// split in three (or, with the centre on an edge, both triangles sharing that edge in two), keeping the winding; regular
// quads and conformed fans alike, since the split works on the drawn index list. Grid vertices keep their indices (the
// support vertices are appended after nx * nz), so the strip outline, the conformed chains and the seam plan are unchanged.
// skip(x, zM) leaves a centre out (under the rack strip or a path / road hole: the skin is not the drawn floor there).
// Mutates skin: positions / relief / pinned grow, index / triangles are rebuilt, cellTris (cell key -> drawn triangles)
// lets reliefSkinSurfaceAt follow the split triangles, supportVertices counts the added vertices, supportOnVertex the
// centres that already were a vertex (set to the engine height).
export function addStemSupportVertices(skin, stems, engineY, skip = null) {
  const { xs, zs, nx } = skin;
  const base = skin.vertexCount;
  const extra = []; // x, y, sceneZ of each appended vertex
  const px = (v) => (v < base ? skin.positions[v * 3] : extra[(v - base) * 3]);
  const pz = (v) => -(v < base ? skin.positions[v * 3 + 2] : extra[(v - base) * 3 + 2]);
  const setPy = (v, y) => { if (v < base) skin.positions[v * 3 + 1] = y; else extra[(v - base) * 3 + 1] = y; };
  const cellOf = (axisV, v) => { let lo = 0, hi = axisV.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (axisV[mid] < v) lo = mid; else hi = mid; } return lo; };
  const cellsOfBox = (x0, x1, z0, z1) => {
    const out = [];
    const i0 = cellOf(xs, x0), i1 = cellOf(xs, x1), j0 = cellOf(zs, z0), j1 = cellOf(zs, z1);
    // Drawn cells only: a conformed fan's bounding box can reach a hole cell it does not cover.
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (skin.drawn[j * (nx - 1) + i]) out.push(j * (nx - 1) + i);
    return out;
  };
  const tris = [];
  const cellTris = new Map();
  const addTri = (t, cells) => {
    t.cells = cells;
    tris.push(t);
    for (const k of cells) { let list = cellTris.get(k); if (!list) { list = []; cellTris.set(k, list); } list.push(t); }
  };
  for (let n = 0; n < skin.index.length; n += 3) {
    const t = [skin.index[n], skin.index[n + 1], skin.index[n + 2]];
    const X = t.map(px), Z = t.map(pz);
    addTri(t, cellsOfBox(Math.min(...X) + 1e-9, Math.max(...X) - 1e-9, Math.min(...Z) + 1e-9, Math.max(...Z) - 1e-9));
  }
  const bary = (t, x, zM) => {
    const [a, b, c] = t;
    const ax = px(a), az = pz(a), bx = px(b), bz = pz(b), qx = px(c), qz = pz(c);
    const det = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz);
    if (Math.abs(det) < 1e-14) return null;
    const wa = ((bz - qz) * (x - qx) + (qx - bx) * (zM - qz)) / det;
    const wb = ((qz - az) * (x - qx) + (ax - qx) * (zM - qz)) / det;
    return [wa, wb, 1 - wa - wb];
  };
  const W0 = 1e-9; // a barycentric weight this small puts the centre on the opposite edge
  let added = 0, onVertex = 0;
  const seen = new Set();
  for (const [sx, sz] of stems || []) {
    if (sx < xs[0] || sx > xs[xs.length - 1] || sz < zs[0] || sz > zs[zs.length - 1]) continue;
    if (skip && skip(sx, sz)) continue;
    const key = sx + ',' + sz;
    if (seen.has(key)) continue; // two stems on one centre: one vertex
    seen.add(key);
    const cand = new Set();
    for (const k of cellsOfBox(sx - 1e-7, sx + 1e-7, sz - 1e-7, sz + 1e-7)) for (const t of cellTris.get(k) || []) cand.add(t);
    let best = null, bestW = null, bestMin = -Infinity;
    for (const t of cand) {
      const w = bary(t, sx, sz);
      if (w && Math.min(...w) > bestMin) { bestMin = Math.min(...w); best = t; bestW = w; }
    }
    if (!best || bestMin < -W0) continue; // the centre is on no drawn triangle
    const y = engineY(sx, sz);
    const zero = [0, 1, 2].filter((q) => Math.abs(bestW[q]) <= W0);
    if (zero.length >= 2) { // the centre is already a vertex
      setPy(best[[0, 1, 2].find((q) => !zero.includes(q))], y);
      onVertex += 1;
      continue;
    }
    const p = base + extra.length / 3;
    extra.push(sx, y, sceneZFromWorldZ(sz));
    added += 1;
    // Split t = [u, v, w] (its own cyclic order) at p on edge (u, v): [u, p, w] and [p, v, w] keep the winding.
    const splitEdge = (t, u, v) => {
      const w = t.find((q) => q !== u && q !== v);
      const ou = t.indexOf(u), ov = t.indexOf(v);
      const [a, b] = (ou + 1) % 3 === ov ? [u, v] : [v, u];
      t[0] = a; t[1] = p; t[2] = w;
      addTri([p, b, w], t.cells);
    };
    if (zero.length === 1) {
      const u = best[(zero[0] + 1) % 3], v = best[(zero[0] + 2) % 3];
      const other = [...cand].find((t) => t !== best && t.includes(u) && t.includes(v));
      splitEdge(best, u, v);
      if (other) splitEdge(other, u, v);
    } else {
      const [a, b, c] = best;
      best[0] = a; best[1] = b; best[2] = p;
      addTri([b, c, p], best.cells);
      addTri([c, a, p], best.cells);
    }
  }
  if (added === 0 && onVertex === 0) {
    Object.assign(skin, { cellTris, supportVertices: 0, supportOnVertex: 0 });
    return skin;
  }
  const count = base + extra.length / 3;
  const positions = new Float32Array(count * 3);
  positions.set(skin.positions);
  positions.set(extra, base * 3);
  const relief = new Float32Array(count);
  relief.set(skin.relief);
  const pinned = new Uint8Array(count);
  pinned.set(skin.pinned);
  pinned.fill(1, base);
  const index = [];
  for (const t of tris) index.push(t[0], t[1], t[2]);
  Object.assign(skin, { positions, relief, pinned, index, triangles: index.length / 3, vertexCount: count, cellTris, supportVertices: added, supportOnVertex: onVertex });
  return skin;
}

// World-metre XZ bounds of the vertices an index list actually uses (scene-space positions; z converted back to world zM).
export function meshRectXZ(positions, index) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const i of index) {
    const x = positions[i * 3], zM = worldZFromSceneZ(positions[i * 3 + 2]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (zM < minZ) minZ = zM;
    if (zM > maxZ) maxZ = zM;
  }
  return { minX, maxX, minZ, maxZ };
}

// Scene-space geometry of one rack strip module. GLB local x (across, -2..2 m) and z (along, -10..10 m) map to world x = cx + x
// and scene z = moduleSouth - 10 + z; a module shorter than 20 m keeps the strip's southern part (rows on the 2.5 m grid).
// Long-edge vertices take the skin's own height so the two meet without a crack; the rest take the rack micro-relief.
export function rackModuleGeometryData(rack, cx, module, edgeHeightAt, interiorHeightAt) {
  const half = rack.widthM / 2;
  const sSouth = sceneZFromWorldZ(module.z0M);
  const keepFrom = rack.lengthM / 2 - module.lengthM - 1e-3;
  const n = rack.position.length / 3;
  const positions = new Float32Array(n * 3);
  const local = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    let xl = rack.position[i * 3];
    let zg = rack.position[i * 3 + 2];
    const edge = Math.abs(Math.abs(xl) - half) < 0.01;
    // Undo the uint16 quantisation on the designed grid (edge rows every 0.5 m, interior rows every 1.25 m).
    const step = edge ? rack.edgeVertexSpacingM : rack.interiorRowSpacingM;
    const zs = Math.round((zg + rack.lengthM / 2) / step) * step - rack.lengthM / 2;
    if (Math.abs(zs - zg) < 0.01) zg = zs;
    if (edge) xl = Math.sign(xl) * half;
    const x = cx + xl;
    const sceneZ = sSouth - rack.lengthM / 2 + zg;
    const zM = worldZFromSceneZ(sceneZ);
    positions[i * 3] = x;
    positions[i * 3 + 1] = edge ? edgeHeightAt(x, zM) : interiorHeightAt(x, zM, xl, zg);
    positions[i * 3 + 2] = sceneZ;
    local[i * 2] = xl;
    local[i * 2 + 1] = zg;
  }
  const index = [];
  for (let t = 0; t < rack.index.length; t += 3) {
    const a = rack.index[t], b = rack.index[t + 1], c = rack.index[t + 2];
    if (local[a * 2 + 1] >= keepFrom && local[b * 2 + 1] >= keepFrom && local[c * 2 + 1] >= keepFrom) index.push(a, b, c);
  }
  return { positions, local, index, triangles: index.length / 3 };
}

// The strip GLB as a cross-section: its ten vertex columns (local x; the two long edges snapped to +-width/2), each with its
// rows (local z on the designed grid: edge columns every edgeVertexSpacingM, interior columns every interiorRowSpacingM) and
// the payload UV of every row. Cached per decoded rack.
const rackColumnsCache = new WeakMap();
function rackColumnsOf(rack) {
  let cols = rackColumnsCache.get(rack);
  if (cols) return cols;
  const half = rack.widthM / 2;
  const n = rack.position.length / 3;
  const byKey = new Map();
  for (let i = 0; i < n; i++) {
    let xl = rack.position[i * 3];
    let zg = rack.position[i * 3 + 2];
    const edge = Math.abs(Math.abs(xl) - half) < 0.01;
    const step = edge ? rack.edgeVertexSpacingM : rack.interiorRowSpacingM;
    const zs = Math.round((zg + rack.lengthM / 2) / step) * step - rack.lengthM / 2;
    if (Math.abs(zs - zg) < 0.01) zg = zs;
    if (edge) xl = Math.sign(xl) * half;
    const key = xl.toFixed(4);
    if (!byKey.has(key)) byKey.set(key, { xl, edge, step, rows: [] });
    byKey.get(key).rows.push({ zg, u: rack.uv[i * 2], v: rack.uv[i * 2 + 1] });
  }
  cols = [...byKey.values()].sort((a, b) => a.xl - b.xl);
  for (const c of cols) c.rows.sort((a, b) => a.zg - b.zg);
  rackColumnsCache.set(rack, cols);
  return cols;
}

// Payload UV of a column at local z: the row's own value on a row, linear between its two neighbouring rows otherwise.
function rackColumnUvAt(col, zg) {
  const rows = col.rows;
  if (zg <= rows[0].zg) return [rows[0].u, rows[0].v];
  for (let k = 0; k < rows.length - 1; k++) {
    const a = rows[k], b = rows[k + 1];
    if (zg === a.zg) return [a.u, a.v];
    if (zg <= b.zg) {
      if (zg === b.zg) return [b.u, b.v];
      const f = (zg - a.zg) / (b.zg - a.zg);
      return [a.u + f * (b.u - a.u), a.v + f * (b.v - a.v)];
    }
  }
  const last = rows[rows.length - 1];
  return [last.u, last.v];
}

// Native layout of an axis-aligned piece [x0M, x1M] x [z0M, z1M] of one rack strip module: its columns (the GLB's ten-column
// cross-section clipped to the piece, plus exact boundary columns where it is cut) and every column's rows, south to north
// (local zg descending). The piece keeps the module's own frame (local z = lengthM / 2 - (zM - module.z0M), as in
// rackModuleGeometryData). No row or column is added except the piece's own boundaries (grid lines within 1 mm of a boundary
// are dropped to avoid slivers; a boundary within 1e-6 m of a grid line IS that line). Shared by rackPieceGeometryData and
// the scene's seam plan (stripPieceNatives), so both see the same samples.
function rackPieceLayout(rack, cx, module, piece) {
  const cols = rackColumnsOf(rack);
  const halfLen = rack.lengthM / 2;
  const xlLo = piece.x0M - cx, xlHi = piece.x1M - cx;
  const zgHi = halfLen - (piece.z0M - module.z0M); // south boundary
  const zgLo = halfLen - (piece.z1M - module.z0M); // north boundary
  const SNAP = 1e-6, SLIVER = 1e-3;
  const boundaryColumn = (xl) => {
    const hit = cols.find((c) => Math.abs(c.xl - xl) <= SNAP);
    return hit ? { ...hit, cut: false } : { xl, edge: false, step: rack.interiorRowSpacingM, rows: null, cut: true };
  };
  const pieceCols = [boundaryColumn(xlLo), ...cols.filter((c) => c.xl > xlLo + SLIVER && c.xl < xlHi - SLIVER).map((c) => ({ ...c, cut: false })), boundaryColumn(xlHi)];
  const gridRows = (step) => {
    const out = [];
    for (let k = 0; -halfLen + k * step <= halfLen + 1e-9; k++) out.push(-halfLen + k * step);
    return out;
  };
  const snapToGrid = (zg, grid) => { const g = grid.find((v) => Math.abs(v - zg) <= SNAP); return g === undefined ? zg : g; };
  for (const col of pieceCols) {
    const grid = col.rows ? col.rows.map((r) => r.zg) : gridRows(col.step);
    const inner = grid.filter((v) => v > zgLo + SLIVER && v < zgHi - SLIVER);
    col.zgs = [snapToGrid(zgHi, grid), ...inner.sort((a, b) => b - a), snapToGrid(zgLo, grid)]; // south to north (zg descending)
  }
  return { cols, pieceCols, halfLen, zgHi, zgLo };
}

// World-space native boundary samples of a strip piece (task multi-2d-view25d-paths-road-v1, repair 5): the x of every column
// (each column ends on the south and north boundary rows) and the zM of every row of the west and east boundary columns.
export function stripPieceNatives(rack, cx, module, piece) {
  const { pieceCols, halfLen } = rackPieceLayout(rack, cx, module, piece);
  const zOf = (zg) => module.z0M + halfLen - zg;
  return {
    xs: pieceCols.map((c) => cx + c.xl),
    westZs: pieceCols[0].zgs.map(zOf).reverse(),
    eastZs: pieceCols[pieceCols.length - 1].zgs.map(zOf).reverse(),
  };
}

// Scene-space geometry of an arbitrary axis-aligned piece [x0M, x1M] x [z0M, z1M] of one rack strip module (task
// multi-2d-view25d-paths-road-v1, repair 4: the gravel road removes exactly the strip area it covers), on the native layout
// of rackPieceLayout. Heights: long-edge columns take edgeHeightAt (the skin's own height), every other vertex
// interiorHeightAt(x, zM, xl, zg); UVs are the payload's per row, linear between rows / columns at cut lines. Neighbouring
// columns are zipped south to north exactly like the GLB (tie: edge bands advance the west column, interior bands the east),
// so a full 20 m piece reproduces rackModuleGeometryData's vertices and its 336 triangles.
// seam (optional, repair 5) makes the piece's outline share its neighbours' vertex chain exactly:
// - westZs / eastZs: extra world zM samples inserted as rows of the west / east boundary column;
// - southXs / northXs: extra world x samples on the south / north boundary row, inserted by splitting the one zipper triangle
//   that holds that band's boundary edge into a fan from its opposite vertex (no other triangle changes);
// - boundaryHeightAt(x, zM, xl, zg): height of any boundary vertex (outline), or null to keep the native height.
// Without seam (or with empty lists and a null-returning boundaryHeightAt) the output is the native piece exactly. Returns
// { positions, uv, local, index, triangles, vertexCount }.
export function rackPieceGeometryData(rack, cx, module, piece, edgeHeightAt, interiorHeightAt, seam = null) {
  const { cols, pieceCols, halfLen } = rackPieceLayout(rack, cx, module, piece);
  const sSouth = sceneZFromWorldZ(module.z0M);
  const SNAP = 1e-6;
  const zgOf = (zM) => halfLen - (zM - module.z0M);
  const extraIn = (list, lo, hi) => (list || []).filter((v) => v > lo + SNAP && v < hi - SNAP);
  // Extra rows on the two boundary columns (world zM -> local zg), skipping any within SNAP of an existing row.
  const addRows = (col, zMs) => {
    const extra = zMs.map(zgOf).filter((zg) => zg < col.zgs[0] - SNAP && zg > col.zgs[col.zgs.length - 1] + SNAP && !col.zgs.some((r) => Math.abs(r - zg) <= SNAP));
    if (extra.length) col.zgs = [...new Set([...col.zgs, ...extra])].sort((a, b) => b - a);
  };
  if (seam) {
    addRows(pieceCols[0], seam.westZs || []);
    addRows(pieceCols[pieceCols.length - 1], seam.eastZs || []);
  }
  const uvOf = (col, zg) => {
    if (!col.cut) return rackColumnUvAt(col, zg);
    let w = cols[0], e = cols[cols.length - 1];
    for (let k = 0; k < cols.length - 1; k++) if (cols[k].xl <= col.xl && cols[k + 1].xl >= col.xl) { w = cols[k]; e = cols[k + 1]; break; }
    const a = rackColumnUvAt(w, zg), b = rackColumnUvAt(e, zg);
    const f = e.xl === w.xl ? 0 : (col.xl - w.xl) / (e.xl - w.xl);
    return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
  };
  const positions = [], uv = [], local = [];
  const addVertex = (col, zg, boundary, xWorld) => {
    const x = xWorld === undefined ? cx + col.xl : xWorld;
    const sceneZ = sSouth - halfLen + zg;
    const zM = worldZFromSceneZ(sceneZ);
    const native = () => (col.edge ? edgeHeightAt(x, zM) : interiorHeightAt(x, zM, col.xl, zg));
    const over = boundary && seam && seam.boundaryHeightAt ? seam.boundaryHeightAt(x, zM, col.xl, zg) : null;
    const id = positions.length / 3;
    positions.push(x, over === null || over === undefined ? native() : over, sceneZ);
    const [u, v] = uvOf(col, zg);
    uv.push(u, v);
    local.push(col.xl, zg);
    return id;
  };
  const last = pieceCols.length - 1;
  const colVerts = pieceCols.map((col, c) => col.zgs.map((zg, r) => ({ id: addVertex(col, zg, c === 0 || c === last || r === 0 || r === col.zgs.length - 1), zg })));
  // Extra vertices on a boundary row between two columns, ordered west to east.
  const rowExtras = (xs, xa, xb, zg) => extraIn(xs, xa, xb).sort((p, q) => p - q).map((x) => addVertex({ xl: x - cx, edge: false, cut: true }, zg, true, x));
  const index = [];
  // Emit triangle (p, q, o); if p -> q (or a rotation) is the band's south / north boundary edge with extra vertices, emit a fan
  // from o over the chain instead (same orientation).
  const emit = (tri, southPair, northPair, southChain, northChain) => {
    for (const [pair, chain] of [[southPair, southChain], [northPair, northChain]]) {
      if (!chain.length) continue;
      for (let k = 0; k < 3; k++) {
        const p = tri[k], q = tri[(k + 1) % 3], o = tri[(k + 2) % 3];
        let seq = null;
        if (p === pair[0] && q === pair[1]) seq = [p, ...chain, q];
        else if (p === pair[1] && q === pair[0]) seq = [p, ...chain.slice().reverse(), q];
        if (!seq) continue;
        for (let m = 0; m < seq.length - 1; m++) index.push(seq[m], seq[m + 1], o);
        return;
      }
    }
    index.push(tri[0], tri[1], tri[2]);
  };
  for (let c = 0; c < last; c++) {
    const L = colVerts[c], R = colVerts[c + 1];
    const xa = cx + pieceCols[c].xl, xb = cx + pieceCols[c + 1].xl;
    const southChain = seam ? rowExtras(seam.southXs, xa, xb, L[0].zg) : [];
    const northChain = seam ? rowExtras(seam.northXs, xa, xb, L[L.length - 1].zg) : [];
    const southPair = [L[0].id, R[0].id], northPair = [L[L.length - 1].id, R[R.length - 1].id];
    const edgeBand = pieceCols[c].edge || pieceCols[c + 1].edge;
    let i = 0, j = 0;
    while (i < L.length - 1 || j < R.length - 1) {
      let advanceWest;
      if (i === L.length - 1) advanceWest = false;
      else if (j === R.length - 1) advanceWest = true;
      else if (L[i + 1].zg > R[j + 1].zg + 1e-9) advanceWest = true;
      else if (R[j + 1].zg > L[i + 1].zg + 1e-9) advanceWest = false;
      else advanceWest = edgeBand;
      const tri = advanceWest ? [L[i].id, R[j].id, L[i + 1].id] : [L[i].id, R[j].id, R[j + 1].id];
      emit(tri, southPair, northPair, southChain, northChain);
      if (advanceWest) i += 1; else j += 1;
    }
  }
  return { positions: new Float32Array(positions), uv: new Float32Array(uv), local: new Float32Array(local), index, triangles: index.length / 3, vertexCount: positions.length / 3 };
}

// Deterministic decorative scatter for one rack: the same rack always gets the same props in the same places (seeded by
// rack id and prop), inside the rack polygon, clear of every stem and outside the drawn rack strip. Densities are the floor
// pack's visual calibration, not measured or simulated values. Returns { [propKey]: [{ x, y, z, yaw, s, xM, zM }] }.
export function floorScatterRecords(area, heightAt, props, stems, excluded) {
  const out = {};
  const polygon = area && Array.isArray(area.polygon) && area.polygon.length >= 3 ? area.polygon : null;
  if (!polygon || !props) return out;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const v of polygon) {
    minX = Math.min(minX, v.xm); maxX = Math.max(maxX, v.xm);
    minZ = Math.min(minZ, v.zm); maxZ = Math.max(maxZ, v.zm);
  }
  const areaM2 = polygonAreaXZ(polygon);
  const index = stems || createStemIndex([area]);
  for (const key of Object.keys(props).sort()) {
    const prop = props[key];
    const rnd = seededRandom(hashString32(String(area.areaId) + '|' + key));
    const target = Math.min(FLOOR_SCATTER_MAX_PER_PROP, Math.round(prop.densityPerM2 * areaM2));
    const reach = prop.footprintRadiusM + FLOOR_SCATTER_STEM_CLEAR_M;
    const recs = [];
    for (let attempts = target * 4; recs.length < target && attempts > 0; attempts--) {
      const xM = minX + rnd() * (maxX - minX);
      const zM = minZ + rnd() * (maxZ - minZ);
      const yaw = rnd() * TWO_PI;
      const s = 0.85 + rnd() * 0.3;
      if (!pointInPolygonXZ(xM, zM, polygon) || !index.clear(xM, zM, reach * s) || (excluded && excluded(xM, zM, reach * s))) continue;
      recs.push({ x: xM, y: heightAt(xM, zM), z: sceneZFromWorldZ(zM), yaw, s, xM, zM });
    }
    out[key] = recs;
  }
  return out;
}

// Ground relief skin material: the Sitka needle litter, blended towards the needle-moss tile by a per-vertex weight (a slow
// presentation noise, so moss patches do not repeat with the 4 m tile). Shader change only adds the blend after the map.
function groundSkinMaterial(map, mossMap, isFocused) {
  const m = new MeshLambertMaterial({ color: isFocused ? 0xffffff : 0xa9b0a6, map, vertexColors: true, side: DoubleSide });
  m.name = 'ground-relief';
  if (map && mossMap) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.mossMap = { value: mossMap };
      shader.vertexShader = 'attribute float mossMix;\nvarying float vMossMix;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvMossMix = mossMix;');
      shader.fragmentShader = 'uniform sampler2D mossMap;\nvarying float vMossMix;\n' +
        shader.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\n#ifdef USE_MAP\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, diffuse * texture2D( mossMap, vMapUv ).rgb, vMossMix );\n#endif');
    };
    m.customProgramCacheKey = () => 'ccf-ground-moss';
  }
  return m;
}

// Per-mount GPU objects of the ground pack: scatter atlas material and prop geometries, and the rack strip material.
function createGroundAssets(data, textures) {
  const scatterMaterial = new MeshLambertMaterial({
    color: 0xffffff, map: textures[data.scatterTextureKey] || null, alphaTest: data.scatterAlphaCutoff, transparent: false, depthWrite: true, side: DoubleSide,
  });
  scatterMaterial.name = 'floor-scatter';
  const props = {};
  for (const [key, p] of Object.entries(data.props)) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(p.position, 3));
    geo.setAttribute('normal', new BufferAttribute(p.normal, 3, true));
    geo.setAttribute('uv', new BufferAttribute(p.uv, 2));
    geo.setIndex(new BufferAttribute(p.index, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    geo.name = 'floor-scatter-' + key;
    props[key] = Object.freeze({ key, geometry: geo, material: scatterMaterial, densityPerM2: p.densityPerM2, footprintRadiusM: p.footprintRadiusM, triangles: p.triangles });
  }
  // The rack strip is OPAQUE (glTF alphaMode OPAQUE): under alpha 0 its albedo is the floor litter, aligned with the 4 m ground
  // tile when the centreline sits on a tile edge, so it needs no blending.
  const rackMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    map: textures[data.rack.textures.albedo] || null,
    normalMap: textures[data.rack.textures.normal] || null,
    roughnessMap: textures[data.rack.textures.roughness] || null,
    roughness: 1,
    metalness: 0,
    side: DoubleSide,
  });
  rackMaterial.name = 'rack-strip';
  // Playtest fix (view25d-playtest-fixes-20261205): the central extraction rack corridor between the two plots is drawn with
  // the same approved earthy rack overlay (damp humus / compressed needle litter, two wheel ruts at the 2 m gauge) instead of
  // grey gravel. Its own material so diagnostics tell it apart from the outside gravel road ('paths-road-gravel').
  const rackEarthMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    map: textures[data.rack.textures.albedo] || null,
    normalMap: textures[data.rack.textures.normal] || null,
    roughnessMap: textures[data.rack.textures.roughness] || null,
    roughness: 1,
    metalness: 0,
  });
  rackEarthMaterial.name = RACK_EARTH_MATERIAL_NAME;
  return {
    api: Object.freeze({
      tileM: data.groundTileM,
      get litterTexture() { return textures[data.groundTextureKey] || null; },
      get mossTexture() { return textures[data.mossTextureKey] || null; },
      props: Object.freeze(props),
      relief: data.relief,
      rack: data.rack,
      rackMaterial,
      rackEarthMaterial,
    }),
    dispose() {
      for (const p of Object.values(props)) p.geometry.dispose();
      scatterMaterial.dispose();
      rackMaterial.dispose();
      rackEarthMaterial.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Central extraction rack surface (playtest fix): earth, needle litter, wheel ruts and brash, never gravel.
// ---------------------------------------------------------------------------------------------------------------

export const RACK_EARTH_MATERIAL_NAME = 'paths-rack-earth';
// Plain earthy colour used only while the ground pack textures are not available (never grey).
export const RACK_EARTH_PLAIN_MATERIAL_NAME = 'paths-rack-earth-plain';
export const RACK_EARTH_PLAIN_COLOUR = 0x5b4a36;
// Brash feathering: dead-branch pieces on both sides of the rack, from just outside the drawn rack surface outwards; the
// chance of a piece falls linearly to zero at the outer edge of the band, so the brash thins into the forest floor.
export const RACK_BRASH = Object.freeze({ prop: 'sitka_branch_dead_a', innerM: 2.9, outerM: 4.6, perMetrePerSide: 1.1, yawSpreadRad: 0.65 });

// Rack overlay UV frame of the ground pack strip, fitted from its own vertices (u = u0 + du * local x, v = v0 + dv * local
// z), cached per decoded rack. The strip is a regular grid, so the fit is exact.
const rackUvFrameCache = new WeakMap();
export function rackUvFrame(rack) {
  let f = rackUvFrameCache.get(rack);
  if (f) return f;
  const n = rack.position.length / 3;
  const fit = (coord, uvc) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) {
      const x = rack.position[i * 3 + coord], y = rack.uv[i * 2 + uvc];
      sx += x; sy += y; sxx += x * x; sxy += x * y;
    }
    const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return [(sy - slope * sx) / n, slope];
  };
  const [u0, du] = fit(0, 0);
  const [v0, dv] = fit(2, 1);
  f = Object.freeze({ u0, du, v0, dv });
  rackUvFrameCache.set(rack, f);
  return f;
}

// UV of a world point on the central rack corridor in the rack overlay frame. When the corridor is the north-south Rack 1 /
// Rack 2 strip (centreXM, modules from zMinM), the mapping is the strip's own (same local x, same glTF z per 20 m module,
// which is a whole number of texture repeats), so ruts and litter run on continuously into retained strip pieces.
// Otherwise the road edge frame is used: across = rack local x, along the edge = -glTF z.
export function rackEarthUv(rack, frame, x, zM) {
  const f = rackUvFrame(rack);
  let xl, zg;
  if (frame.centreXM !== undefined) {
    xl = x - frame.centreXM;
    zg = frame.zMinM - zM + rack.lengthM / 2;
  } else {
    const dx = x - frame.start.xM, dz = zM - frame.start.zM;
    xl = dx * frame.n.x + dz * frame.n.z;
    zg = -(dx * frame.t.x + dz * frame.t.z);
  }
  return [f.u0 + f.du * xl, f.v0 + f.dv * zg];
}

// Re-textures the mesh the paths-road layer draws with its gravel material (the shared-edge corridor's modules and every end
// patch, including the walking path's) as rack earth, so no grey gravel is drawn inside the woodland. The geometry, seams and
// ground contact stay exactly as built; only the material and UVs change. Returns a diagnostics record.
function applyRackEarthSurface(mesh, roadLayout, corridor, groundAssets, plainMaterial) {
  const rack = groundAssets ? groundAssets.rack : null;
  mesh.material = rack ? groundAssets.rackEarthMaterial : plainMaterial;
  let uvFrame = 'plain-colour';
  if (rack) {
    const e = roadLayout.edge;
    const ns = Boolean(e) && Math.abs(e.tangent.x) < 1e-9;
    const stripLocked = Boolean(corridor && corridor.available && ns && Math.abs(e.start.xM - corridor.centreXM) < 1e-6);
    // No shared-edge corridor (only walking-path patches): a plain north-aligned world frame.
    const frame = stripLocked ? { centreXM: corridor.centreXM, zMinM: corridor.zMinM }
      : e ? { start: e.start, t: { x: e.tangent.x, z: e.tangent.z }, n: { x: -e.tangent.z, z: e.tangent.x } }
        : { start: { xM: 0, zM: 0 }, t: { x: 0, z: 1 }, n: { x: -1, z: 0 } };
    const pos = mesh.geometry.getAttribute('position');
    const uv = mesh.geometry.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const [u, v] = rackEarthUv(rack, frame, pos.getX(i), worldZFromSceneZ(pos.getZ(i)));
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    uvFrame = stripLocked ? 'rack-strip' : e ? 'road-edge' : 'world';
  }
  mesh.userData.surface = 'rack-earth';
  mesh.userData.gravel = false;
  return { surface: 'rack-earth', gravel: false, material: mesh.material.name, uvFrame, mesh: mesh.name,
    textures: rack ? { ...rack.textures } : null, triangles: mesh.geometry.index.count / 3 };
}

// Brash records along both sides of the central rack (deterministic from the road edge; stems and other corridors avoided).
// Only beside the DRAWN (clear) rack modules: a trunk-blocked stretch of the rack is uncut, so it gets no brash.
// heightAt(x, zM) must return the drawn floor. Records use the floor-scatter shape { x, y, z, yaw, s, xM, zM }.
export function rackBrashRecords(roadLayout, heightAt, stems, excluded, prop) {
  const out = [];
  if (!roadLayout || !roadLayout.available || !roadLayout.edge || !prop) return out;
  // Along-edge intervals of the drawn modules (same edge frame as the layout: s measured from edge.start along the tangent).
  const drawn = (roadLayout.modules || []).filter((m) => m.clear).map((m) => [m.s0M, m.s1M]);
  const onDrawnRun = (s) => drawn.some(([a, b]) => s >= a - 1e-9 && s <= b + 1e-9);
  if (drawn.length === 0) return out;
  const e = roadLayout.edge;
  const t = { x: e.tangent.x, z: e.tangent.z };
  const n = { x: -t.z, z: t.x };
  const rnd = seededRandom(hashString32('rack-brash|' + e.start.xM + ',' + e.start.zM + '|' + e.end.xM + ',' + e.end.zM));
  const B = RACK_BRASH;
  const baseYaw = Math.atan2(-t.z, t.x); // yaw that lays the prop's long (x) axis along the rack
  for (const side of [-1, 1]) {
    const drawnLength = drawn.reduce((t, [a, b]) => t + (b - a), 0);
    const target = Math.round(drawnLength * B.perMetrePerSide);
    for (let k = 0, attempts = target * 4; k < target && attempts > 0; attempts--) {
      // Position along the edge, sampled over the drawn runs only.
      let s = rnd() * drawnLength;
      for (const [a, b] of drawn) { if (s <= b - a) { s += a; break; } s -= b - a; }
      const w = rnd();
      const d = B.innerM + w * (B.outerM - B.innerM);
      const keep = rnd() < 1 - w; // linear thinning towards the forest floor
      const yaw = baseYaw + (rnd() - 0.5) * 2 * B.yawSpreadRad;
      const scale = 0.8 + rnd() * 0.45;
      if (!keep || !onDrawnRun(s)) continue;
      const xM = e.start.xM + t.x * s + n.x * side * d;
      const zM = e.start.zM + t.z * s + n.z * side * d;
      const reach = prop.footprintRadiusM * scale;
      if ((stems && !stems.clear(xM, zM, reach + FLOOR_SCATTER_STEM_CLEAR_M)) || (excluded && excluded(xM, zM, reach))) continue;
      const y = heightAt(xM, zM);
      if (!Number.isFinite(y)) continue;
      out.push({ x: xM, y, z: sceneZFromWorldZ(zM), yaw, s: scale, xM, zM, side, distanceM: d, alongM: s });
      k += 1;
    }
  }
  return out;
}

// Regeneration lens light cells sit just above the supplied moisture tints (0.018 / 0.020 m) and below the clear-cell
// outlines (0.04 m), so the light patches read over soil moisture with no z-fighting.
export const LIGHT_OVERLAY_LIFT_M = 0.031;
const LIGHT_COLOUR_RE = /^#[0-9a-fA-F]{6}$/;

// RGBA (linear vertex colour + the supplied opacity) for one engine light cell, or null when its colour / opacity is not a
// readable '#rrggbb' / number in (0, 1]. The values are the payload's own; nothing is remapped.
export function lightCellRgba(cell) {
  if (!cell || typeof cell.colour !== 'string' || !LIGHT_COLOUR_RE.test(cell.colour)) return null;
  const opacity = Number(cell.opacity);
  if (!(opacity > 0 && opacity <= 1)) return null;
  const c = new Color(cell.colour);
  return [c.r, c.g, c.b, opacity];
}

// Draped ground polygon for overlays (MG-08 cells and zones, MG-09 clear cells): fan triangles with each vertex at its own
// authoritative elevation (or the rack ground fit), lifted by `lift` metres, RGBA vertex colour and world-metre UVs.
function pushDrapedPolygon(out, vertices, sampleY, lift, rgba, uvTileM) {
  if (!Array.isArray(vertices) || vertices.length < 3) return;
  const pt = (v) => {
    const y = (Number.isFinite(v.elevationM) ? v.elevationM : sampleY(v.xm, v.zm)) + lift;
    return [v.xm, y, sceneZFromWorldZ(v.zm)];
  };
  const p0 = pt(vertices[0]);
  for (let i = 1; i < vertices.length - 1; i++) {
    const p1 = pt(vertices[i]);
    const p2 = pt(vertices[i + 1]);
    for (const p of [p0, p1, p2]) {
      out.positions.push(p[0], p[1], p[2]);
      out.colors.push(rgba[0], rgba[1], rgba[2], rgba[3]);
      if (uvTileM) out.uvs.push(p[0] / uvTileM, p[2] / uvTileM);
    }
  }
}

function drapedMesh(out, material, name, renderOrder, dynamicGeometries) {
  if (out.positions.length < 9) return null;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(out.positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(out.colors, 4));
  if (out.uvs.length) geo.setAttribute('uv', new Float32BufferAttribute(out.uvs, 2));
  geo.computeBoundingSphere();
  dynamicGeometries.push(geo);
  const mesh = new Mesh(geo, material);
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  return mesh;
}

// Rectangle (engine metres) clipped to [minX, maxX] x [minZ, maxZ] and split into <= step m pieces so it follows the ground.
function rectPieces(x0, x1, z0, z1, step) {
  const pieces = [];
  const nx = Math.max(1, Math.ceil((x1 - x0) / step));
  const nz = Math.max(1, Math.ceil((z1 - z0) / step));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const ax = x0 + ((x1 - x0) * i) / nx, bx = x0 + ((x1 - x0) * (i + 1)) / nx;
      const az = z0 + ((z1 - z0) * j) / nz, bz = z0 + ((z1 - z0) * (j + 1)) / nz;
      pieces.push([{ xm: ax, zm: az }, { xm: bx, zm: az }, { xm: bx, zm: bz }, { xm: ax, zm: bz }]);
    }
  }
  return pieces;
}

// MG-01/04/05/07 screen-space symbol placement. Each record has a world anchor (its tree's ground point), a tile, and the
// tree's horizontal footprint radius. Candidates sit beside the projected footprint (right, left, below-right, below,
// below-left), never above it (that is the crown). A candidate is rejected when it leaves the viewport, overlaps an already
// placed symbol, covers another marked tree's anchor, or sits nearer another marked tree than its own (no false
// attribution); a symbol with no free candidate is suppressed and its ground ring and the inspector remain the fallback.
// Fixed records (ruler labels) are placed first at their own anchor. Writes aOffsetPx; returns the placement summary.
//
// Occlusion (whole symbol, never half): the ground point under a candidate's centre and the tree's own anchor are tested
// against every other standing tree's crown envelope from the frame (vertical cylinder of 0.8 x crown radius from the crown
// base to 0.8 of the crown depth: a deliberately conservative stand-in for the drawn crown). A symbol whose point lies behind
// a crown is not shown. While "Reduce crown opacity" is on, crowns are see-through and do not hide symbols.
function rayHitsCrown(px, py, pz, d, oc) {
  // Ray P + t d (t > 0) against the vertical cylinder around (oc.x, oc.z), radius oc.r, between heights oc.y0 and oc.y1.
  const dx = px - oc.x, dz = pz - oc.z;
  const a = d.x * d.x + d.z * d.z;
  const b = 2 * (dx * d.x + dz * d.z);
  const c = dx * dx + dz * dz - oc.r * oc.r;
  let t0, t1;
  if (a < 1e-9) {
    if (c > 0) return false;
    t0 = 0; t1 = Infinity;
  } else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return false;
    const sq = Math.sqrt(disc);
    t0 = (-b - sq) / (2 * a);
    t1 = (-b + sq) / (2 * a);
  }
  if (d.y > 1e-6) {
    t0 = Math.max(t0, (oc.y0 - py) / d.y);
    t1 = Math.min(t1, (oc.y1 - py) / d.y);
  } else if (py < oc.y0 || py > oc.y1) {
    return false;
  }
  return t1 > Math.max(t0, 0.05);
}

function pointOccluded(px, py, pz, ownKey, occluders, d) {
  for (const oc of occluders) {
    if (oc.key === ownKey) continue;
    if (rayHitsCrown(px, py, pz, d, oc)) return true;
  }
  return false;
}

function placeBillboards(layer, view) {
  const { records, offset, occluders } = layer;
  // Camera axes in scene space (orthographic: one view direction for the whole screen).
  const dir = view.cameraDir || null;
  const right = view.cameraRight || null;
  const up = view.cameraUp || null;
  const testOcclusion = Boolean(dir && right && up && !view.crownsSeeThrough && occluders && occluders.length);
  const pxPerM = Math.max(1e-4, view.pxPerM);
  // Ground point (at the anchor height) under a screen offset (dx right, dy down, CSS px) from the anchor.
  const groundUnder = (r, dx, dy) => {
    const qx = r.x + (right.x * dx - up.x * dy) / pxPerM;
    const qy = r.y + (right.y * dx - up.y * dy) / pxPerM;
    const qz = r.z + (right.z * dx - up.z * dy) / pxPerM;
    const t = dir.y > 1e-6 ? (qy - r.y) / dir.y : 0;
    return [qx - dir.x * t, r.y, qz - dir.z * t];
  };
  let occludedCount = 0;
  const W = Math.max(1, view.viewportWidthPx), H = Math.max(1, view.viewportHeightPx);
  const e = view.viewProjection.elements;
  const cosPolar = Number.isFinite(view.cosPolar) ? Math.max(0.15, view.cosPolar) : 0.77;
  const n = records.length;
  const sx = new Float32Array(n), sy = new Float32Array(n);
  const onScreen = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = records[i];
    const w = e[3] * r.x + e[7] * r.y + e[11] * r.z + e[15];
    const nx = (e[0] * r.x + e[4] * r.y + e[8] * r.z + e[12]) / w;
    const ny = (e[1] * r.x + e[5] * r.y + e[9] * r.z + e[13]) / w;
    sx[i] = (nx + 1) * 0.5 * W;
    sy[i] = (1 - ny) * 0.5 * H;
    onScreen[i] = Math.abs(nx) <= 1.02 && Math.abs(ny) <= 1.02 ? 1 : 0;
  }
  // Distinct marked-tree anchors (several symbols of one tree share an anchor key).
  const anchorKeys = [];
  const anchorIdx = new Map();
  for (let i = 0; i < n; i++) {
    const r = records[i];
    if (r.fixed || !onScreen[i] || anchorIdx.has(r.anchorKey)) continue;
    anchorIdx.set(r.anchorKey, i);
    anchorKeys.push(r.anchorKey);
  }
  const placed = [];
  const order = [...records.keys()].sort((a, b) => (records[b].priority - records[a].priority) || (a - b));
  const summary = { total: n, placed: 0, suppressed: 0, offscreen: 0, occluded: 0, occlusionTested: testOcclusion, items: [] };
  const overlaps = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const inside = (rc) => rc.l >= 2 && rc.t >= 2 && rc.r <= W - 2 && rc.b <= H - 2;
  for (const i of order) {
    const r = records[i];
    let chosen = null;
    let hidden = false;
    // Whole-symbol occlusion applies to canopy-height symbols too: one floats above its own crown, so only a taller crown
    // between it and the camera (another tree, often in a nearer rack) can hide it, and then the whole symbol is hidden.
    const occlusionApplies = testOcclusion && !r.fixed;
    if (onScreen[i] && occlusionApplies && pointOccluded(r.x, r.y, r.z, r.anchorKey, occluders, dir)) hidden = true;
    if (onScreen[i] && !hidden) {
      const fx = r.footprintM * view.pxPerM;
      const fy = fx * cosPolar;
      const gap = 4;
      const cands = r.fixed
        ? [[0, 0]]
        : [[fx + gap + r.w / 2, 0], [-(fx + gap + r.w / 2), 0], [fx * 0.72 + r.w / 2, fy + gap + r.h / 2],
          [0, fy + gap + r.h / 2], [-(fx * 0.72 + r.w / 2), fy + gap + r.h / 2]];
      for (const [dx, dy] of cands) {
        const cx = sx[i] + dx, cy = sy[i] + dy;
        const rc = { l: cx - r.w / 2, r: cx + r.w / 2, t: cy - r.h / 2, b: cy + r.h / 2 };
        if (!inside(rc) || placed.some((p) => overlaps(rc, p))) continue;
        if (!r.fixed) {
          const own = Math.hypot(cx - sx[i], cy - sy[i]);
          let ambiguous = false;
          for (const k of anchorKeys) {
            if (k === r.anchorKey) continue;
            const j = anchorIdx.get(k);
            const ax = sx[j], ay = sy[j];
            if ((ax >= rc.l - 2 && ax <= rc.r + 2 && ay >= rc.t - 2 && ay <= rc.b + 2) || Math.hypot(cx - ax, cy - ay) < own) { ambiguous = true; break; }
          }
          if (ambiguous) continue;
          if (occlusionApplies) {
            const g = groundUnder(r, dx, dy);
            if (pointOccluded(g[0], g[1], g[2], r.anchorKey, occluders, dir)) continue;
          }
        }
        chosen = { dx, dy, rc };
        break;
      }
    }
    const o = i * 3;
    if (chosen) {
      offset.array[o] = chosen.dx;
      offset.array[o + 1] = -chosen.dy; // shader space: y up
      offset.array[o + 2] = 1;
      placed.push(chosen.rc);
      summary.placed += 1;
    } else {
      offset.array[o] = 0;
      offset.array[o + 1] = 0;
      offset.array[o + 2] = 0;
      if (!onScreen[i]) summary.offscreen += 1;
      else if (hidden) { summary.occluded += 1; occludedCount += 1; } else summary.suppressed += 1;
    }
    summary.items.push({ tile: r.tile, areaId: r.areaId, treeId: r.treeId, shelterId: r.shelterId, kind: r.kind, visible: Boolean(chosen), onScreen: Boolean(onScreen[i]), occluded: hidden,
      overhead: Boolean(r.overhead), anchorY: Number(r.y.toFixed(3)),
      anchorPx: [Number(sx[i].toFixed(1)), Number(sy[i].toFixed(1))],
      rect: chosen ? [Number(chosen.rc.l.toFixed(1)), Number(chosen.rc.t.toFixed(1)), Number(chosen.rc.r.toFixed(1)), Number(chosen.rc.b.toFixed(1))] : null });
  }
  offset.needsUpdate = true;
  return summary;
}

function createBillboardLayer(records, occluders, primitives, rootGroup, meshCatalog, dynamicGeometries) {
  const atlas = primitives.badgeAtlas;
  const usable = atlas ? records.filter((r) => atlas.tile(r.tile)) : [];
  if (usable.length === 0) return null;
  const n = usable.length;
  const geo = new PlaneGeometry(1, 1);
  geo.name = 'mg-billboards';
  const tile = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const size = new InstancedBufferAttribute(new Float32Array(n * 2), 2);
  const offset = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
  offset.setUsage(DynamicDrawUsage);
  const recs = [];
  usable.forEach((r, i) => {
    const t = atlas.tile(r.tile);
    tile.array.set([t.u0, t.v0, t.u1, t.v1], i * 4);
    size.array.set([t.w, t.h], i * 2);
    recs.push({ ...r, w: t.w, h: t.h });
  });
  geo.setAttribute('aTile', tile);
  geo.setAttribute('aSizePx', size);
  geo.setAttribute('aOffsetPx', offset);
  dynamicGeometries.push(geo);
  const mesh = new InstancedMesh(geo, primitives.materials.badge, n);
  const m = new Matrix4();
  recs.forEach((r, i) => mesh.setMatrixAt(i, m.makeTranslation(r.x, r.y, r.z)));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  mesh.name = 'mg-billboards';
  mesh.userData = { role: 'management-billboards' };
  rootGroup.add(mesh);
  meshCatalog.push({ name: mesh.name, count: n, material: primitives.materials.badge.name, role: 'management' });
  const layer = { records: recs, offset, mesh, occluders, last: null };
  return {
    mesh,
    count: n,
    place(view) {
      layer.last = placeBillboards(layer, view);
      const u = primitives.materials.badge.uniforms.uViewportPx.value;
      u.set(Math.max(1, view.viewportWidthPx), Math.max(1, view.viewportHeightPx));
      return layer.last;
    },
    stats() { return layer.last; },
  };
}

function pointInPolygonXZ(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.zm > z) !== (b.zm > z) && x < ((b.xm - a.xm) * (z - a.zm)) / (b.zm - a.zm) + a.xm) {
      inside = !inside;
    }
  }
  return inside;
}

function makeInstanced(geometry, material, records, applyTransform, lookupOut) {
  if (!records || records.length === 0) return null;
  const mesh = new InstancedMesh(geometry, material, records.length);
  const mat = new Matrix4();
  const color = new Color();
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    applyTransform(rec, mat, color);
    mesh.setMatrixAt(i, mat);
    if (rec.colorHex !== undefined || rec.tint !== undefined) {
      if (rec.tint !== undefined) color.setRGB(rec.tint[0], rec.tint[1], rec.tint[2]);
      else color.setHex(rec.colorHex);
      // dimFactor < 1 dims a tree; > 1 is the focal selection lift (SELECTION_FOCAL_SHADE).
      if (rec.dimFactor !== undefined && rec.dimFactor !== 1) {
        color.multiplyScalar(rec.dimFactor);
      }
      mesh.setColorAt(i, color);
    }
    if (lookupOut) lookupOut.push(rec.pick);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  if (typeof mesh.computeBoundingBox === 'function') mesh.computeBoundingBox();
  if (typeof mesh.computeBoundingSphere === 'function') mesh.computeBoundingSphere();
  return mesh;
}

function canonicalSpeciesId(speciesId) {
  const st = SPECIES_STYLE[speciesId];
  return st ? st.speciesId : (speciesId ? String(speciesId) : 'unknown');
}

// Strip-only part of the repair 5 seam plan: on every interval two pieces share, each piece's outline gains the other's
// native samples (column x on a row, boundary-column rows on a column, corners included), so the two chains are identical.
export function stripNeighbourSeams(pieces, natives) {
  const EPS = 1e-6;
  const within = (v, lo, hi) => v >= lo - EPS && v <= hi + EPS;
  return pieces.map((p, n) => {
    const out = { southXs: [], northXs: [], westZs: [], eastZs: [] };
    pieces.forEach((q, m) => {
      if (m === n) return;
      const x0 = Math.max(p.x0M, q.x0M), x1 = Math.min(p.x1M, q.x1M), z0 = Math.max(p.z0M, q.z0M), z1 = Math.min(p.z1M, q.z1M);
      if (x1 - x0 > EPS) {
        const xs = natives[m].xs.filter((x) => within(x, x0, x1));
        if (Math.abs(q.z1M - p.z0M) <= EPS) out.southXs.push(...xs);
        if (Math.abs(q.z0M - p.z1M) <= EPS) out.northXs.push(...xs);
      }
      if (z1 - z0 > EPS) {
        if (Math.abs(q.x1M - p.x0M) <= EPS) out.westZs.push(...natives[m].eastZs.filter((z) => within(z, z0, z1)));
        if (Math.abs(q.x0M - p.x1M) <= EPS) out.eastZs.push(...natives[m].westZs.filter((z) => within(z, z0, z1)));
      }
    });
    return out;
  });
}

// Height of the built strip outline at a point on a piece's row (axis 'z') or column (axis 'x'): linear between the two
// outline vertices around it, from the stored float32 positions; null when no piece outline holds the point.
function stripOutlineHeightAt(builtPieces, x, zM, axis) {
  for (const { piece, data } of builtPieces) {
    const onRow = axis === 'z' && (Math.abs(zM - piece.z0M) <= 1e-6 || Math.abs(zM - piece.z1M) <= 1e-6) && x > piece.x0M && x < piece.x1M;
    const onCol = axis === 'x' && (Math.abs(x - piece.x0M) <= 1e-6 || Math.abs(x - piece.x1M) <= 1e-6) && zM > piece.z0M && zM < piece.z1M;
    if (!onRow && !onCol) continue;
    const pts = [];
    for (let i = 0; i < data.vertexCount; i++) {
      const vx = data.positions[i * 3], vz = worldZFromSceneZ(data.positions[i * 3 + 2]);
      if (onRow && Math.abs(vz - zM) <= 1e-5) pts.push([vx, data.positions[i * 3 + 1]]);
      if (onCol && Math.abs(vx - x) <= 1e-5) pts.push([vz, data.positions[i * 3 + 1]]);
    }
    pts.sort((a, b) => a[0] - b[0]);
    const s = onRow ? x : zM;
    for (let k = 0; k < pts.length - 1; k++) {
      if (pts[k][0] <= s && pts[k + 1][0] >= s) {
        const f = pts[k + 1][0] === pts[k][0] ? 0 : (s - pts[k][0]) / (pts[k + 1][0] - pts[k][0]);
        return pts[k][1] + f * (pts[k + 1][1] - pts[k][1]);
      }
    }
  }
  return null;
}

// Seam plan for the rack strip pieces (task multi-2d-view25d-paths-road-v1, repair 5). Policy: the skin hole is exactly the
// strip footprint (no inset), and along every plan boundary a strip piece shares, both sides use one vertex chain. Both skins
// are built with grid lines through every native strip outline sample, then:
// - strip long edge / relief skin: the skin re-triangulates its one column of cells beside the edge onto the strip's native
//   rows (buildReliefSkin conform), so a whole module keeps the GLB's 336-triangle topology;
// - any other strip outline / relief skin (cut faces, an open module end): on every skin grid cell along the piece outline
//   whose outside quad is drawn, the piece outline gains every skin grid point, so the two chains are identical;
// - every strip outline vertex that touches a drawn skin quad takes that skin vertex's stored height (skinY);
// - strip piece / strip piece: each piece's outline gains the other's native samples on the shared interval (column x on a
//   row, boundary-column rows on a column) and its corners, so the two chains are identical; heights come from the same
//   function on both sides.
// Repair 6: skinWest / skinEast are the corridor racks' skins resolved by geometry (corridor.westAreaId / eastAreaId), and
// otherSkins every other drawn relief skin (a third rack can border a strip end). Each skin contributes its OWN grid points
// on the cells it draws beside the outline (rack interiors are disjoint), so no ID order or centre-line filter is involved.
// Returns { pieces: [{ southXs, northXs, westZs, eastZs }], skins, skinAdjacent(x, zM), skinY(x, zM), beside(skin, x, zM) }.
export function stripSeamPlan(pieces, natives, neighbourSeams, corridor, skinWest, skinEast, otherSkins = []) {
  const EPS = 1e-6, PROBE = 1e-7; // skin cells are always wider than EPS (buildReliefSkin merges closer breakpoints)
  const cx = corridor.centreXM;
  const skins = [skinWest, skinEast, ...otherSkins].filter(Boolean);
  const beside = (skin, x, zM) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => reliefSkinDrawnAt(skin, x + a * PROBE, zM + b * PROBE));
  // Skin rows the skin itself removed from a strip long edge (buildReliefSkin conform): the strip keeps its native chain there.
  const absorbedOn = (skin, axis, at, v) => (skin.absorbed || []).some((r) => r.axis === axis && Math.abs(r.at - at) <= EPS && v > r.lo && v < r.hi);
  const merge = (values) => {
    const out = [];
    for (const v of values.slice().sort((a, b) => a - b)) if (out.length === 0 || v - out[out.length - 1] > EPS) out.push(v);
    return out;
  };
  const within = (v, lo, hi) => v >= lo - EPS && v <= hi + EPS;
  // Grid points of [lo, hi] bounding a cell of `skin` that the skin draws on the probe side of the outline.
  const skinSide = (lo, hi, axisKey, probe) => {
    const out = [];
    for (const skin of skins) {
      const pts = skin[axisKey].filter((v) => within(v, lo, hi));
      for (let k = 0; k < pts.length - 1; k++) if (probe(skin, (pts[k] + pts[k + 1]) / 2)) out.push(pts[k], pts[k + 1]);
    }
    return out;
  };
  // Skin grid points on drawn-skin cells of the outline, except where that skin conformed to the strip's chain.
  const planned = pieces.map((p, n) => {
    const nb = neighbourSeams[n];
    const southXs = skinSide(p.x0M, p.x1M, 'xs', (s, x) => reliefSkinDrawnAt(s, x, p.z0M - PROBE) && !absorbedOn(s, 'z', p.z0M, x));
    const northXs = skinSide(p.x0M, p.x1M, 'xs', (s, x) => reliefSkinDrawnAt(s, x, p.z1M + PROBE) && !absorbedOn(s, 'z', p.z1M, x));
    const westZs = skinSide(p.z0M, p.z1M, 'zs', (s, zM) => reliefSkinDrawnAt(s, p.x0M - PROBE, zM) && !absorbedOn(s, 'x', p.x0M, zM));
    const eastZs = skinSide(p.z0M, p.z1M, 'zs', (s, zM) => reliefSkinDrawnAt(s, p.x1M + PROBE, zM) && !absorbedOn(s, 'x', p.x1M, zM));
    return { southXs: merge([...southXs, ...nb.southXs]), northXs: merge([...northXs, ...nb.northXs]), westZs: merge([...westZs, ...nb.westZs]), eastZs: merge([...eastZs, ...nb.eastZs]) };
  });
  const skinAdjacent = (x, zM) => skins.some((s) => beside(s, x, zM));
  // The skin drawn beside the point wins; where several are drawn beside it, the west rack's skin west of the centre line,
  // else the east rack's, then any other skin (the scene then sets every other skin drawn beside the vertex to its height).
  const skinY = (x, zM) => {
    const order = (x < cx ? [skinWest, skinEast] : [skinEast, skinWest]).concat(otherSkins).filter(Boolean);
    for (const s of [...order.filter((sk) => beside(sk, x, zM)), ...order]) {
      const y = reliefSkinVertexY(s, x, zM);
      if (y !== null) return y;
    }
    return null;
  };
  return { pieces: planned, skins, skinAdjacent, skinY, beside };
}

export function buildStandScene(frame, primitives) {
  const rootGroup = new Group();
  const dynamicGeometries = [];
  const dynamicMaterials = [];
  // Wave 2 Repair 2 (F-08): ground, border, grid and line materials come from the mount (primitives.sceneMaterial) and are
  // never disposed with this build, so their compiled programs survive a rebuild. A primitives object without the cache
  // (a bare test stub) gets per-build materials that this build disposes, as before.
  const sceneMaterial = (key, create) => {
    const shared = primitives && typeof primitives.sceneMaterial === 'function' ? primitives.sceneMaterial(key, create) : null;
    if (shared) return shared;
    // No mount cache (a bare test stub) or a mount already torn down: a per-build material this build disposes.
    const m = create();
    dynamicMaterials.push(m);
    return m;
  };
  const textureKey = (t) => (t ? t.uuid : 'none');
  const pickableTreeMeshes = [];
  const pickableGroundMeshes = [];
  const plantedPickStems = [];
  const areaBounds = new Map();
  const areaSamplers = new Map();
  const areaFocusTargets = new Map();
  const staticTreeMeta = new Map();
  const staticPlantedMeta = new Map();
  const staticAreaRulers = new Map();
  const proceduralColorBatches = [];
  const assetSnagMeshes = [];
  // Custom woodland terrain from the engine (null on flat ground: everything below then runs exactly as before).
  const terrain = terrainOfFrame(frame);

  const areas = frame && Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0
    ? frame.visibleAreas
    : (frame && frame.activeArea ? [frame.activeArea] : []);
  // Exposed boundary portions per rack (oak / beech growth form), computed once per rack that has a living oak or beech to place.
  const rackExposedEdgeCache = new Map();
  const rackExposedEdgesOf = (area) => {
    if (!rackExposedEdgeCache.has(area)) rackExposedEdgeCache.set(area, rackExposedEdges(area.polygon, areas.filter((o) => o !== area).map((o) => o.polygon)));
    return rackExposedEdgeCache.get(area);
  };

  // Sitka floor + extraction rack pack (presentation only): surface per rack, display-only relief skin, scatter and rack strip.
  // Picking, hit-testing and every coordinate keep using the engine elevations (the flat pick ground below stays in place).
  const groundAssets = primitives && primitives.assets && primitives.assets.ready && primitives.assets.ground ? primitives.assets.ground : null;
  const stemIndex = createStemIndex(areas);
  const reliefRack = (area) => Boolean(groundAssets) && sitkaFloorShare(area) >= SITKA_FLOOR_MIN_SHARE && Boolean(axisAlignedRectXZ(area.polygon));
  const corridorRaw = groundAssets ? rackCorridorOf(areas, frame && frame.knownAreaIds, groundAssets.rack) : null;
  // The strip replaces the relief skin under it, so it is drawn only when Rack 1 and Rack 2 both carry the Sitka relief skin.
  const corridor = corridorRaw && corridorRaw.available && corridorRaw.drawnModules > 0 &&
    !areas.filter((a) => a.areaId === corridorRaw.rack1 || a.areaId === corridorRaw.rack2).every(reliefRack)
    ? { ...corridorRaw, modules: corridorRaw.modules.map((m) => ({ ...m, clear: false })), drawnModules: 0, reason: 'Rack 1 and Rack 2 do not both show the Sitka floor' }
    : corridorRaw;
  // Walking path / gravel road layer (paths-road.js; presentation derivation from the area polygons and standing stems, never a
  // route). Laid out whenever its payload decoded; drawn once its textures are ready. Only a DRAWN ROAD module takes over the
  // rack strip, and only over the exact rectangle it covers (stripPiecesAfterRoad): the strip stays drawn across blocked road
  // modules and beside a partial-width crossing, and a walking path never removes strip (its modules over a retained strip
  // piece are skipped as 'strip-overlap'). The relief skin is omitted under every drawn run (inset PATHS_ROAD_SKIN_INSET_M)
  // so the skin cannot poke through the gravel.
  const pathsRoadAssets = primitives && primitives.pathsRoad && primitives.pathsRoad.available ? primitives.pathsRoad : null;
  const stripPlanFor = (roadRects) => stripPiecesAfterRoad(corridor, roadRects);
  const pathsRoadLayout = pathsRoadAssets
    ? derivePathsRoadLayout(areas, undefined, { stripRectsFor: (roadRects) => stripPlanFor(roadRects).pieces.map(stripPieceRect) })
    : null;
  const pathsRoadDraw = Boolean(pathsRoadLayout && pathsRoadAssets.ready);
  const pathsRoadRects = pathsRoadDraw ? pathsRoadDrawnRects(pathsRoadLayout) : [];
  const pathsRoadHoles = pathsRoadDraw ? pathsRoadSkinHoles(pathsRoadLayout) : [];
  const pathsRoadBreaks = pathsRoadSkinBreaks(pathsRoadHoles);
  const inPathsRoadHole = (x, zM) => pathsRoadHoles.some((h) => pointInRect(h, x, zM));
  const nearPathsRoad = (x, zM, pad) => pathsRoadRects.some((r) => pointInRect({ ...r, halfAlong: r.halfAlong + pad, halfAcross: r.halfAcross + pad }, x, zM));
  // Strip pieces to draw: whole clear modules minus the exact rectangles the drawn road modules cover (every clear road
  // module is drawn when pathsRoadDraw). stripPieces holds axis-aligned piece records ({ label, module, part, x0M, x1M, z0M,
  // z1M }), each drawn as one mesh by rackPieceGeometryData.
  const stripPlan = stripPlanFor(pathsRoadDraw ? pathsRoadLayout.road.modules.filter((m) => m.clear).map((m) => m.rect) : []);
  const stripPieces = stripPlan.pieces;
  // Native boundary samples of every piece (column x, boundary-column rows): the relief skin gets a grid line through each, so
  // every strip outline vertex is also a skin grid vertex (repair 5 seam plan, see stripSeamPlan).
  const stripNatives = stripPieces.map((p) => stripPieceNatives(groundAssets.rack, corridor.centreXM, corridor.modules.find((q) => q.index === p.module), p));
  const areaSkins = new Map();
  // Outline lines whose native strip chain the skin conforms to (buildReliefSkin conform, repair 5): both corridor long edges
  // (chain: the touching pieces' native edge rows) and the south / north rows of every WHOLE module (chain: its column x plus
  // any neighbouring piece's corner / columns), so a whole module keeps the GLB's 336-triangle topology. Cut pieces' rows and
  // cut faces instead absorb the skin's grid points (stripSeamPlan).
  const neighbourSeams = stripNeighbourSeams(stripPieces, stripNatives);
  const sortedUnique = (values) => [...new Set(values)].sort((a, b) => a - b);
  const stripConformLines = !corridor || !corridor.available ? [] : [
    ...[[-1, corridor.centreXM - corridor.widthM / 2, 'westZs', 'x0M'], [1, corridor.centreXM + corridor.widthM / 2, 'eastZs', 'x1M']].map(([side, x, zsKey, xKey]) => {
      const touching = stripPieces.map((p, n) => [p, stripNatives[n], neighbourSeams[n]]).filter(([p]) => Math.abs(p[xKey] - x) <= 1e-6);
      return { axis: 'x', at: x, side, chain: sortedUnique(touching.flatMap(([, nat, nb]) => [...nat[zsKey], ...nb[zsKey]])), ranges: touching.map(([p]) => [p.z0M, p.z1M]) };
    }).filter((l) => l.ranges.length > 0),
    ...stripPieces.flatMap((p, n) => (p.part !== null ? [] : [
      { axis: 'z', at: p.z0M, side: -1, chain: sortedUnique([...stripNatives[n].xs, ...neighbourSeams[n].southXs]), ranges: [[p.x0M, p.x1M]] },
      { axis: 'z', at: p.z1M, side: 1, chain: sortedUnique([...stripNatives[n].xs, ...neighbourSeams[n].northXs]), ranges: [[p.x0M, p.x1M]] },
    ])),
  ];
  // Repair 6 (F-R4-2): the seam step after the strip is built may move a skin vertex only where the skin's own rectangle edge
  // meets a strip piece outline (a snapped corner, or a vertex another skin is also drawn beside). No stem pin may hold such a
  // vertex, or the trunk would lose its engine-height contact in the final mesh: between a stem's pin box (radius + pad) and
  // every such point that a pinned quad could reach (quads are at most gridM wide), the skin gets one extra grid line half-way
  // across the wider of the two axis gaps. The pinned quads under the trunk then end on that line and are never moved.
  const pinSeparationBreaks = (rect, pins) => {
    const out = { xs: [], zs: [] };
    const on = (v, lo, hi) => v >= lo - 1e-6 && v <= hi + 1e-6;
    const movable = [];
    for (const p of stripPieces) {
      for (const x of [rect.minX, rect.maxX]) for (const z of [p.z0M, p.z1M]) if (on(x, p.x0M, p.x1M) && on(z, rect.minZ, rect.maxZ)) movable.push([x, z]);
      for (const z of [rect.minZ, rect.maxZ]) for (const x of [p.x0M, p.x1M]) if (on(z, p.z0M, p.z1M) && on(x, rect.minX, rect.maxX)) movable.push([x, z]);
    }
    for (const [px, pz, pr] of pins) {
      const reach = pr + GROUND_RELIEF_STEM_PIN_PAD_M;
      for (const [qx, qz] of movable) {
        const gx = Math.abs(qx - px) - reach, gz = Math.abs(qz - pz) - reach; // gap from the pin box to the point, per axis
        if (gx > GROUND_RELIEF_GRID_M || gz > GROUND_RELIEF_GRID_M) continue; // no quad reaching the pin box holds the point
        if (Math.max(gx, gz) <= 2e-3) continue; // no room for a line (trunk within 2 mm of the pad): counted as a pin conflict if moved
        if (gx >= gz) out.xs.push(px + Math.sign(qx - px) * (reach + gx / 2));
        else out.zs.push(pz + Math.sign(qz - pz) * (reach + gz / 2));
      }
    }
    return out;
  };
  const reliefPhase = {
    x: corridor && corridor.available ? corridor.centreXM - groundAssets.relief.tileM / 2 : 0,
    sceneZ: corridor && corridor.available ? sceneZFromWorldZ(corridor.zMinM) : 0,
  };
  const inStrip = (x, zM, pad = 0) => stripPieces.some((p) => zM >= p.z0M - pad && zM <= p.z1M + pad && x >= p.x0M - pad && x <= p.x1M + pad);
  const reliefHeightAt = (sampler) => (x, zM) => sampler.sampleY(x, zM) +
    GROUND_RELIEF_SCALE * floorReliefAtM(groundAssets.relief, x, zM, reliefPhase) * stemIndex.fadeAt(x, zM);
  const areaHeightAt = new Map();
  // Per area, the height of the floor triangles actually drawn (relief skin, or the plain ground mesh), null off them. The
  // path / road layer conforms to this, never to the fitted elevation plane.
  const areaDrawnSurface = new Map();
  // Tracks replace parts of the floor, including the shared rack edge. Include their drawn
  // triangles in the border height query without adding them to the picking meshes.
  const trackTriangles = [];
  const traceBorders = [];
  function includeTrackSurface({ positions, index }) {
    for (const i of index) trackTriangles.push(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]);
  }
  const groundScatter = new Map();
  // Repair 6 (F-R4-2): stem-contact diagnostics and floor scatter read the FINISHED skins, after the strip seam step.
  const afterSeamJobs = [];
  const groundDiag = {
    available: Boolean(groundAssets), minSitkaShare: SITKA_FLOOR_MIN_SHARE, reliefScale: GROUND_RELIEF_SCALE, reliefGridM: GROUND_RELIEF_GRID_M,
    stemFadeM: GROUND_RELIEF_STEM_FADE_M,
    displayOnly: 'relief skin, scatter and rack strip are never picked; picking, tree bases and coordinates use the engine elevations',
    calibration: 'scatter densities and the relief amplitude are visual calibration (not measured, not simulated)',
    areas: [], scatter: {}, scatterTriangles: 0, corridor: null, rackStrip: { modules: 0, triangles: 0, meshRects: [], seamSnappedCorners: 0, seamJunctionsMatched: 0, seamSnapMaxDeltaM: 0, seamStemPinConflicts: 0 },
  };

  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let maxTreeTopY = -Infinity;

  // 1. Shared ground surfaces & rack dividers (1:1 right-handed xM->+X, elevationM->+Y, zM->-Z).
  for (const area of areas) {
    // Custom woodland terrain: the engine grid (display interpolation of the engine's own nodes); otherwise the rack's cells.
    const sampler = terrain ? createTerrainGridSampler(terrain, polygonBoundsXZ(area.polygon)) : createAreaElevationSampler(area);
    areaSamplers.set(area.areaId, sampler);

    const positions = [];
    const cells = Array.isArray(area.groundElevations) ? area.groundElevations : [];
    let builtFromCells = false;
    // On terrain each cell is drawn finer (TERRAIN_GROUND_SUBDIVISIONS per side) so the drawn floor follows the engine's
    // curved ground closely under every trunk; flat and synthetic-slope racks keep the one-fan-per-cell floor.
    const pushGround = terrain
      ? (vertices) => pushPolygonTrianglesSubdivided(positions, vertices, sampler.sampleY, TERRAIN_GROUND_SUBDIVISIONS)
      : (vertices) => pushPolygonTriangles(positions, vertices, sampler.sampleY);
    for (const cell of cells) {
      if (cell && Array.isArray(cell.polygon) && cell.polygon.length >= 3) {
        pushGround(cell.polygon);
        builtFromCells = true;
      }
    }
    if (!builtFromCells && Array.isArray(area.polygon) && area.polygon.length >= 3) {
      pushGround(area.polygon);
    }

    let aMinX = Infinity, aMaxX = -Infinity, eMinZ = Infinity, eMaxZ = -Infinity;
    let aMinY = Infinity, aMaxY = -Infinity;
    for (const v of (area.polygon || [])) {
      const y = sampler.sampleY(v.xm, v.zm);
      if (v.xm < aMinX) aMinX = v.xm;
      if (v.xm > aMaxX) aMaxX = v.xm;
      if (v.zm < eMinZ) eMinZ = v.zm;
      if (v.zm > eMaxZ) eMaxZ = v.zm;
      if (y < aMinY) aMinY = y;
      if (y > aMaxY) aMaxY = y;
    }
    if (!Number.isFinite(aMinX)) {
      aMinX = area.extent.minXM;
      aMaxX = area.extent.minXM + area.extent.sideM;
      eMinZ = area.extent.minZM;
      eMaxZ = area.extent.minZM + area.extent.sideM;
      aMinY = sampler.minY;
      aMaxY = sampler.maxY;
    }
    const aMinZ = sceneZFromWorldZ(eMaxZ);
    const aMaxZ = sceneZFromWorldZ(eMinZ);
    if (aMinX < minX) minX = aMinX;
    if (aMaxX > maxX) maxX = aMaxX;
    if (aMinZ < minZ) minZ = aMinZ;
    if (aMaxZ > maxZ) maxZ = aMaxZ;
    if (aMinY < minY) minY = aMinY;
    if (aMaxY > maxY) maxY = aMaxY;

    const cx = (aMinX + aMaxX) / 2;
    const cz = (aMinZ + aMaxZ) / 2;
    areaBounds.set(area.areaId, {
      minX: aMinX, maxX: aMaxX, minZ: aMinZ, maxZ: aMaxZ,
      minY: aMinY, maxY: aMaxY,
      cx, cz, cy: sampler.sampleY(cx, worldZFromSceneZ(cz)),
      spanX: Math.max(1, aMaxX - aMinX),
      spanZ: Math.max(1, aMaxZ - aMinZ),
      sampler,
    });

    const isFocused = frame && area.areaId === frame.areaId;
    if (positions.length >= 9) {
      const sitkaShare = sitkaFloorShare(area);
      const sitkaFloor = Boolean(groundAssets) && sitkaShare >= SITKA_FLOOR_MIN_SHARE;
      const tileM = sitkaFloor ? groundAssets.tileM : GROUND_TILE_M;
      const groundGeo = new BufferGeometry();
      groundGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
      const ga = groundAttributes(positions, tileM);
      groundGeo.setAttribute('uv', new Float32BufferAttribute(ga.uvs, 2));
      groundGeo.setAttribute('color', new Float32BufferAttribute(ga.colors, 3));
      groundGeo.computeVertexNormals();
      groundGeo.computeBoundingBox();
      groundGeo.computeBoundingSphere();
      dynamicGeometries.push(groundGeo);

      // Forest floor: Sitka needle litter on Sitka-dominated racks, otherwise the V2 composite (or the procedural canvas),
      // x macro tone variation; neighbouring racks are slightly dimmed.
      const groundMap = (sitkaFloor ? groundAssets.litterTexture : null) || primitives.groundTexture || null;
      const groundMat = sceneMaterial(`ground:${isFocused ? 'focused' : 'neighbour'}:${textureKey(groundMap)}`, () => {
        const m = new MeshLambertMaterial({
          color: isFocused ? 0xffffff : 0xa9b0a6,
          map: groundMap,
          vertexColors: true,
          side: DoubleSide,
        });
        if (!groundMap) m.color.multiply(new Color(0x4a5a34));
        return m;
      });

      const groundMesh = new Mesh(groundGeo, groundMat);
      groundMesh.receiveShadow = true;
      groundMesh.userData = { hitKind: 'ground', areaId: area.areaId, area };
      rootGroup.add(groundMesh);
      pickableGroundMeshes.push(groundMesh);
      const focusTarget = { groundMesh, groundMap, skinMesh: null, skinMossTexture: null, borderLine: null };
      areaFocusTargets.set(area.areaId, focusTarget);

      const diag = { areaId: area.areaId, sitkaShare: Number(sitkaShare.toFixed(3)), tileM, textured: Boolean(groundMap), relief: false,
        surface: sitkaFloor ? 'sitka-floor' : (primitives.groundTexture ? 'forest-floor' : 'procedural') };
      const rect = sitkaFloor ? axisAlignedRectXZ(area.polygon) : null;
      let heightAt = rect ? reliefHeightAt(sampler) : (x, zM) => sampler.sampleY(x, zM);
      // The plain ground mesh is the drawn floor unless the relief skin below replaces it.
      if (!rect) areaDrawnSurface.set(area.areaId, createTriangleHeightQuery(positions));
      if (rect) {
        // Display-only relief skin over the engine ground (the pick ground above stays exactly at the engine elevations).
        // Skin grid lines run through every strip piece's columns and through every row of its west / east boundary columns
        // (repair 5), so every native strip outline vertex is a skin grid vertex; stripSeamPlan then adds the skin's own extra
        // grid points (path / road hole edges, the 0.5 m subdivision) to the strip outline.
        const breaksX = (corridor && corridor.available ? [corridor.centreXM - corridor.widthM / 2, corridor.centreXM + corridor.widthM / 2] : [])
          .concat(stripNatives.flatMap((n) => n.xs), pathsRoadBreaks.xs);
        const breaksZ = stripNatives.flatMap((n) => [...n.westZs, ...n.eastZs]).concat(pathsRoadBreaks.zs);
        const engineY = (x, zM) => sampler.sampleY(x, zM);
        // Every stem whose trunk reaches this rack's grid (a neighbour rack's edge stems included) pins the quads under it.
        const pinReach = (r) => r + GROUND_RELIEF_STEM_PIN_PAD_M;
        const pins = stemIndex.stems().filter(([x, z, r]) => x >= rect.minX - pinReach(r) && x <= rect.maxX + pinReach(r) &&
          z >= rect.minZ - pinReach(r) && z <= rect.maxZ + pinReach(r));
        const pinBreaks = pinSeparationBreaks(rect, pins);
        const skin = buildReliefSkin(rect, heightAt, engineY, (x, zM) => inStrip(x, zM) || inPathsRoadHole(x, zM), breaksX.concat(pinBreaks.xs),
          breaksZ.concat(pinBreaks.zs), GROUND_RELIEF_GRID_M, pins, GROUND_RELIEF_STEM_PIN_PAD_M, stripConformLines);
        skin.pinSeparationLines = pinBreaks.xs.length + pinBreaks.zs.length;
        // Repair 7 (F-R5-1): stem contact by construction. Every stem centre on a drawn skin triangle is a vertex at the engine
        // height, so the finished mesh passes through the engine ground under every trunk even where the seam step later moves
        // a pinned grid vertex (inside the 2 mm guard, where pinSeparationBreaks has no room for a line) or a conformed fan
        // spans the pin box. The separation lines stay as a quality aid for the ground around the trunk.
        addStemSupportVertices(skin, pins, engineY, (x, zM) => inStrip(x, zM) || inPathsRoadHole(x, zM));
        areaSkins.set(area.areaId, skin);
        // From here on the rack's displayed height is the drawn triangle surface itself (scatter, strip edges and diagnostics).
        const continuousAt = heightAt;
        heightAt = (x, zM) => { const y = reliefSkinSurfaceAt(skin, x, zM); return y === null ? continuousAt(x, zM) : y; };
        const sa = groundAttributes(skin.positions, tileM);
        // The pack's relief tone (hollows damp humus brown, rises warm ginger) from the displayed relief, and the moss weight.
        const tone = groundAssets.relief.tone;
        const moss = new Float32Array(skin.vertexCount);
        for (let i = 0; i < skin.vertexCount; i++) {
          const t = Math.max(-1, Math.min(1, skin.relief[i] / tone.scale_m));
          const mul = t < 0 ? tone.dark_mul_linear : tone.warm_mul_linear;
          for (let c = 0; c < 3; c++) sa.colors[i * 3 + c] *= 1 + (mul[c] - 1) * Math.abs(t);
          moss[i] = 0.85 * rampM(0.56, 0.70, fbm3(skin.positions[i * 3] / 9, 0, skin.positions[i * 3 + 2] / 9, 401));
        }
        const skinGeo = new BufferGeometry();
        skinGeo.setAttribute('position', new Float32BufferAttribute(skin.positions, 3));
        skinGeo.setAttribute('uv', new Float32BufferAttribute(sa.uvs, 2));
        skinGeo.setAttribute('color', new Float32BufferAttribute(sa.colors, 3));
        skinGeo.setAttribute('mossMix', new Float32BufferAttribute(moss, 1));
        skinGeo.setIndex(new BufferAttribute(skin.vertexCount > 65535 ? new Uint32Array(skin.index) : new Uint16Array(skin.index), 1));
        skinGeo.computeVertexNormals();
        skinGeo.computeBoundingBox();
        skinGeo.computeBoundingSphere();
        skinGeo.name = 'ground-relief-' + area.areaId;
        dynamicGeometries.push(skinGeo);
        skin.geometry = skinGeo; // repair 5: strip-edge corners (skin.tVertices) are snapped once the strip is built
        const skinMat = sceneMaterial(`ground-relief:${isFocused ? 'focused' : 'neighbour'}:${textureKey(groundMap)}:${textureKey(groundAssets.mossTexture)}`,
          () => groundSkinMaterial(groundMap, groundAssets.mossTexture, isFocused));
        const skinMesh = new Mesh(skinGeo, skinMat);
        skinMesh.name = 'ground-relief:' + area.areaId;
        skinMesh.receiveShadow = true;
        skinMesh.raycast = () => {}; // display only: picks land on the engine-elevation ground
        skinMesh.userData = { role: 'ground-relief', areaId: area.areaId, gridVertices: skin.nx * skin.nz };
        rootGroup.add(skinMesh);
        focusTarget.skinMesh = skinMesh;
        focusTarget.skinMossTexture = groundAssets.mossTexture;
        groundMesh.visible = false; // still the pick surface (the raycaster ignores visibility), no longer drawn
        Object.assign(diag, { relief: true, reliefVertices: skin.vertexCount, reliefTriangles: skin.triangles, holeQuads: skin.holeQuads,
          pinnedVertices: skin.pinnedVertices, pinSeparationLines: skin.pinSeparationLines, stemSupportVertices: skin.supportVertices,
          stemSupportOnVertex: skin.supportOnVertex });
        // Stem-base diagnostic on the FINAL drawn mesh (after the strip seam step): the interpolated triangle surface at every
        // stem centre of this rack (any status) against the engine height. Stems under a drawn strip module (felled stumps
        // only) sit on the strip, not the skin. The displacement maximum is read from the final vertices too.
        afterSeamJobs.push(() => {
          let maxAbs = 0;
          for (let i = 0; i < skin.vertexCount; i++) {
            maxAbs = Math.max(maxAbs, Math.abs(skin.positions[i * 3 + 1] - engineY(skin.positions[i * 3], worldZFromSceneZ(skin.positions[i * 3 + 2]))));
          }
          let stemOffset = 0, stemChecked = 0, stemUnderStrip = 0, stemOverTol = 0, rimOffset = 0, rimSamples = 0;
          for (const item of (area.items || [])) {
            const s = stemOf(area, item);
            if (inStrip(s.xM, s.zM)) { stemUnderStrip += 1; continue; }
            const y = reliefSkinSurfaceAt(skin, s.xM, s.zM);
            if (y === null) continue;
            stemChecked += 1;
            const d = Math.abs(y - sampler.sampleY(s.xM, s.zM));
            stemOffset = Math.max(stemOffset, d);
            if (d > 1e-6) stemOverTol += 1;
            // Repair 7: the trunk rim (8 points at the stem radius on drawn skin cells). The centre is a support vertex; the
            // rim follows the grid vertices around it, which the seam step may have moved, so this reads the finished mesh.
            for (let k = 0; k < 8; k++) {
              const rx = s.xM + s.r * Math.cos((k * Math.PI) / 4), rz = s.zM + s.r * Math.sin((k * Math.PI) / 4);
              const onDrawn = [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => reliefSkinDrawnAt(skin, rx + a * 1e-7, rz + b * 1e-7));
              if (inStrip(rx, rz) || inPathsRoadHole(rx, rz) || !onDrawn) continue;
              rimSamples += 1;
              rimOffset = Math.max(rimOffset, Math.abs(reliefSkinSurfaceAt(skin, rx, rz) - sampler.sampleY(rx, rz)));
            }
          }
          Object.assign(diag, { maxAbsDisplacementM: Number(maxAbs.toFixed(4)), stemBaseMaxOffsetM: stemOffset,
            stemBaseChecked: stemChecked, stemBaseUnderStrip: stemUnderStrip, stemBaseOverTolerance: stemOverTol,
            stemBaseMeasure: 'drawn triangle surface at the stem centre', stemRimMaxOffsetM: rimOffset, stemRimSamples: rimSamples });
        });
        areaHeightAt.set(area.areaId, heightAt);
        areaDrawnSurface.set(area.areaId, (x, zM) => reliefSkinSurfaceAt(skin, x, zM));
      }
      groundDiag.areas.push(diag);
      if (sitkaFloor) {
        // Scatter heights come from the finished skin (heightAt reads the skin's final vertices), so it runs after the seam step.
        const scatterHeightAt = heightAt;
        afterSeamJobs.push(() => {
          const recs = floorScatterRecords(area, scatterHeightAt, groundAssets.props, stemIndex, (x, zM, reach) => inStrip(x, zM, reach) || nearPathsRoad(x, zM, reach));
          for (const [key, list] of Object.entries(recs)) {
            if (!groundScatter.has(key)) groundScatter.set(key, []);
            groundScatter.get(key).push(...list);
          }
        });
      }
    }

    // MG-07 true rack border: the engine polygon itself (no inset, gap or shift), lifted slightly above the ground; subtle,
    // a little brighter for the active rack.
    if (Array.isArray(area.polygon) && area.polygon.length >= 3) {
      const borderGeo = new BufferGeometry();
      traceBorders.push((trackHeightAt) => {
        // Trace the finished surface after the seams and tracks are drawn. LineLoop closes the last edge.
        const floorHeightAt = areaDrawnSurface.get(area.areaId);
        const borderPts = [];
        for (let i = 0; i < area.polygon.length; i++) {
          const a = area.polygon[i], b = area.polygon[(i + 1) % area.polygon.length];
          const steps = Math.ceil(Math.hypot(b.xm - a.xm, b.zm - a.zm) / GROUND_RELIEF_GRID_M);
          for (let j = 0; j < steps; j++) {
            const x = a.xm + (b.xm - a.xm) * (j / steps);
            const z = a.zm + (b.zm - a.zm) * (j / steps);
            const y = trackHeightAt(x, z) ?? floorHeightAt?.(x, z) ?? sampler.sampleY(x, z);
            borderPts.push(x, y + 0.05, sceneZFromWorldZ(z));
          }
        }
        borderGeo.setAttribute('position', new Float32BufferAttribute(borderPts, 3));
      });
      dynamicGeometries.push(borderGeo);
      const borderMat = sceneMaterial(isFocused ? 'rack-border:focused' : 'rack-border:neighbour', () => {
        const m = new LineBasicMaterial({ color: isFocused ? 0xe6eef4 : 0xa9bccb, transparent: true, opacity: isFocused ? 0.7 : 0.38, depthTest: true, depthWrite: false });
        m.name = isFocused ? 'mg-rack-border-active' : 'mg-rack-border';
        return m;
      });
      const borderLine = new LineLoop(borderGeo, borderMat);
      borderLine.name = 'rack-border:' + area.areaId;
      borderLine.renderOrder = 8;
      rootGroup.add(borderLine);
      const ft = areaFocusTargets.get(area.areaId);
      if (ft) ft.borderLine = borderLine;
      else areaFocusTargets.set(area.areaId, { groundMesh: null, groundMap: null, skinMesh: null, skinMossTexture: null, borderLine });

      // Subtle 10 m metric grid inside the rack surface so metric scale reads cleanly across racks.
      const gridPts = [];
      const step = 10;
      const gx0 = Math.ceil(aMinX / step) * step;
      const gz0 = Math.ceil(eMinZ / step) * step;
      for (let gx = gx0; gx < aMaxX; gx += step) {
        const samples = 12;
        for (let i = 0; i < samples; i++) {
          const zA = eMinZ + ((eMaxZ - eMinZ) * i) / samples;
          const zB = eMinZ + ((eMaxZ - eMinZ) * (i + 1)) / samples;
          const zM = (zA + zB) * 0.5;
          if (pointInPolygonXZ(gx, zM, area.polygon)) {
            gridPts.push(
              gx, sampler.sampleY(gx, zA) + 0.025, sceneZFromWorldZ(zA),
              gx, sampler.sampleY(gx, zB) + 0.025, sceneZFromWorldZ(zB)
            );
          }
        }
      }
      for (let gz = gz0; gz < eMaxZ; gz += step) {
        const samples = 12;
        const sz = sceneZFromWorldZ(gz);
        for (let i = 0; i < samples; i++) {
          const xA = aMinX + ((aMaxX - aMinX) * i) / samples;
          const xB = aMinX + ((aMaxX - aMinX) * (i + 1)) / samples;
          const xM = (xA + xB) * 0.5;
          if (pointInPolygonXZ(xM, gz, area.polygon)) {
            gridPts.push(xA, sampler.sampleY(xA, gz) + 0.025, sz, xB, sampler.sampleY(xB, gz) + 0.025, sz);
          }
        }
      }
      if (gridPts.length >= 6) {
        const gridGeo = new BufferGeometry();
        gridGeo.setAttribute('position', new Float32BufferAttribute(gridPts, 3));
        dynamicGeometries.push(gridGeo);
        const gridMat = sceneMaterial('rack-grid', () => new LineBasicMaterial({ color: 0xd8e6c4, transparent: true, opacity: 0.14, depthWrite: false }));
        rootGroup.add(new LineSegments(gridGeo, gridMat));
      }
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0; maxX = 40; minZ = -40; maxZ = 0; minY = 0; maxY = 0;
  }

  // 2. Collect procedural trees, snags, stumps, fallen logs, planted saplings, and silvicultural markers.
  const trunkGroups = new Map(); // trunkKind -> records
  const crownGroups = new Map(); // crownKind:variant -> records
  const speciesSummary = new Map();
  let livingCount = 0;
  let coniferCount = 0;
  let broadleafCount = 0;
  const snags = [];
  const branches = [];
  const stumpBodies = [];
  const stumpCaps = [];
  const logs = [];
  const saplings = [];
  const contactShadows = [];
  const staticSpotSolidRings = [];
  const staticSpotDashedRings = [];
  const staticBillboards = [];
  const collars = []; // trunk collars retired by MG-01..MG-05 (kept for the diagnostics count, always 0)
  // Read-only positions of deadwood features (diagnostics / screenshot framing only).
  const deadwoodPositions = { stumps: [], snags: [], logs: [] };
  // Supplied-asset records (Sitka spruce, sessile oak, European beech, Scots pine) once the embedded assets are ready.
  // `assets` is the V2 + ground (CORE) readiness: the V2 deadwood fallbacks and the supplied ground need only CORE. Living trees
  // follow their own group: the realistic Sitka / oak / beech the TREES group (V2 living fallback on CORE if TREES failed or is
  // unavailable), Scots pine the PINE group (review finding 2).
  const assetApi = primitives && primitives.assets ? primitives.assets : null;
  const assets = assetApi && assetApi.ready ? assetApi : null;
  const pineReady = Boolean(assetApi && typeof assetApi.speciesReady === 'function' && assetApi.speciesReady(PINE_SPECIES_ID));
  const pineAssetState = assetApi && assetApi.pineState ? assetApi.pineState : 'unavailable';
  const treesState = assetApi && assetApi.treesState ? assetApi.treesState : 'unavailable';
  // CORE readiness: 'pending' while the V2 + ground textures are still decoding, 'ready', 'failed' (a texture decode error) or
  // 'none' (no asset API at all, e.g. Node tests with plain shared primitives).
  const coreState = !assetApi ? 'none' : assetApi.ready ? 'ready' : assetApi.failed ? 'failed' : 'pending';
  // What the living trees of one asset species draw ('trees' | 'v2' | 'pine' | 'hidden' | 'procedural' | 'none'; see
  // createAssetPrimitives livingDrawSource). Asset objects without it follow the CORE-only rule.
  const livingSourceOf = (sid) => {
    if (assetApi && typeof assetApi.livingDrawSource === 'function') return assetApi.livingDrawSource(sid);
    if (!assetApi || !ASSET_SPECIES_SET.has(sid)) return 'none';
    if (sid === PINE_SPECIES_ID) return pineReady ? 'pine' : 'hidden';
    return coreState === 'ready' ? 'v2' : coreState === 'pending' ? 'hidden' : 'procedural';
  };
  const usesAssets = (speciesId) => {
    const sid = canonicalSpeciesId(speciesId);
    if (!ASSET_SPECIES_SET.has(sid)) return false;
    const s = livingSourceOf(sid);
    return s === 'forms' || s === 'trees' || s === 'v2' || s === 'pine';
  };
  const treeAssets = assetApi && ASSET_SPECIES.some((sp) => usesAssets(sp)) ? assetApi : null;
  // Scots pine is supplied-asset only: while its assets are pending, failed or unavailable a standing pine is hidden (its
  // invisible pick proxies stay, so it can still be picked), never drawn with the generic procedural pine cone.
  // No fallback flash (playtest 2026-12-07): while the texture group a realistic Sitka / oak / beech tree waits for is genuinely
  // pending (TREES, or CORE for the V2 fallback), it is hidden like Scots pine (invisible pick proxies only) instead of drawing
  // a procedural tree that is replaced a moment later. Only a real failure (CORE failed and TREES failed / unavailable) restores
  // their procedural trees as the safety net. Non-asset species are never hidden.
  const hiddenUntilAssets = (speciesId) => {
    const sid = canonicalSpeciesId(speciesId);
    if (!ASSET_SPECIES_SET.has(sid)) return false;
    if (sid === PINE_SPECIES_ID) return !pineReady;
    return livingSourceOf(sid) === 'hidden';
  };
  // Deadwood assets exist only for the V2 species; Scots pine stumps / snags / logs keep the procedural path. Each V2 species'
  // stumps, snags and logs depend only on its own V2 deadwood texture group (its V2 bark, bark normal and the cut end; B1), never
  // on the ground images in CORE or on TREES: while that group is 'pending' they are hidden (stumps / snags keep invisible pick
  // proxies), never drawn as procedural stand-ins that are replaced a moment later; once it is 'ready' they draw from the V2
  // asset pack; only a genuine decode failure of those textures ('failed') draws them procedurally. The workshop DEADWOOD pack
  // still takes precedence once ready. Asset objects without per-species groups keep the CORE rule.
  const waitingForRegen = assetApi?.pendingPacks?.has('regen');
  const v2DeadwoodStateOf = (speciesId) => {
    if (assetApi?.pendingPacks?.has('deadwood')) return 'pending';
    const sid = canonicalSpeciesId(speciesId);
    if (!assetApi || !V2_ASSET_SPECIES_SET.has(sid)) return 'none';
    if (typeof assetApi.deadwoodTextureState === 'function') return assetApi.deadwoodTextureState(sid);
    return assetApi.ready ? 'ready' : 'unavailable';
  };
  const usesDeadwoodAsset = (speciesId, kind) => {
    const sid = canonicalSpeciesId(speciesId);
    return v2DeadwoodStateOf(sid) === 'ready' && typeof assetApi.deadwoodFor === 'function' && Boolean(assetApi.deadwoodFor(sid, kind));
  };
  const deadwoodHidden = (speciesId) => v2DeadwoodStateOf(speciesId) === 'pending';
  const stumpProxies = [];
  const snagProxies = [];
  let hiddenLogs = 0;
  // Living Sitka by growth form, with sampled edge facings.
  const sitkaBuild = { forms: { interior: 0, edge: 0, open: 0 }, edgeFacing: [], edgeWithoutPolygon: 0, displayForms: {}, displaySample: [] };
  // Sessile oak build diagnostics: living oaks per growth form (realistic TREES models only), a sample of open-form oaks with their
  // rack-boundary distance, and oaks without a rack polygon (interior).
  const oakBuild = { forms: { interior: 0, open: 0 }, openSample: [], withoutPolygon: 0,
    openEdgeMinM: OAK_OPEN_EDGE_MIN_M };
  // European beech Pass 5 build diagnostics: living beeches per growth form (realistic TREES models only), each form's drawn model
  // (source GLB, pin, triangles; null until a beech draws it), a sample of open-form beeches with their rack-boundary distance, and
  // beeches without a rack polygon (woodland form).
  const beechBuild = { trees: 0, forms: { interior: 0, open: 0 }, models: { interior: null, open: null }, openSample: [], withoutPolygon: 0 };
  // Metadata of the texture a living asset species draws with (diagnostics): the TREES entry while the realistic models draw.
  const drawnTextureMeta = (sid, key) => (livingSourceOf(sid) === 'trees' && TREES_PAYLOAD_TEXTURES[key] && TREES_PAYLOAD_TEXTURES[key].file
    ? TREES_PAYLOAD_TEXTURES[key].meta : embeddedTextureMeta(key));
  // Workshop packs (each with its own readiness): drawn only once ready; until then, or if a pack failed, its categories
  // keep the existing V2-asset / procedural path. No pack state ever changes an engine position, size or state.
  const deadwoodPack = assetApi && assetApi.deadwoodPack && assetApi.deadwoodPack.ready ? assetApi.deadwoodPack : null;
  const regenPack = assetApi && assetApi.regenPack && assetApi.regenPack.ready ? assetApi.regenPack : null;
  const workshopGroupOf = (speciesId) => (deadwoodPack ? WORKSHOP_DEADWOOD_GROUP[canonicalSpeciesId(speciesId)] || null : null);
  const wsStumps = [];
  const wsBrash = [];
  const wsSnags = [];
  const wsLogs = [];
  const wsSaplings = [];
  const wsSeedlings = [];
  const wsShelters = [];
  const wsUndergrowth = [];
  const workshop = {
    deadwood: {
      state: assetApi && assetApi.deadwoodPack ? assetApi.deadwoodPack.state : 'unavailable',
      stumps: { conifer: 0, broadleaf: 0 }, stumpFallback: 0,
      // brashSkipped: fresh felling but no placement fits; brashHistorical: felling outside the freshness window, or no
      // recorded deathYear / ecologicalYear (no mat drawn either way).
      brash: { 'brash-patch-conifer-01': 0, 'brash-patch-conifer-02': 0 }, brashSkipped: 0, brashHistorical: 0,
      snags: { conifer: 0, broadleaf: 0 }, snagFallback: 0,
      // logStage5Omitted: complete-breakdown logs (decay stage 5) are never drawn, with or without the pack.
      logs: { early: 0, weathered: 0 }, logFallback: 0, logStage5Omitted: 0,
    },
    regen: {
      state: assetApi && assetApi.regenPack ? assetApi.regenPack.state : 'unavailable',
      // saplingsInsideActiveShelter counts saplings that are drawn AND stand in an active shelter (the tube is translucent).
      saplings: {}, saplingsInsideActiveShelter: 0, saplingFallback: 0,
      seedlings: { conifer: 0, broadleaf: 0 }, seedlingFallback: 0, seedlingScaleClamped: 0,
      shelters: { active: 0, expired: 0 },
      undergrowth: { bramble: 0, bracken: 0 },
    },
    // Read-only placement samples (engine ID, the record it came from and the transform used), capped per category.
    samples: { stumps: [], brash: [], brashOmitted: [], snags: [], logs: [], logsOmitted: [], saplings: [], seedlings: [], shelters: [], undergrowth: [] },
  };
  const frameEcologicalYear = frame && Number.isFinite(frame.ecologicalYear) ? frame.ecologicalYear : null;
  const sample = (list, entry) => { if (list.length < 400) list.push(entry); };
  const round4 = (v) => Number(v.toFixed(4));
  const assetTrees = [];
  const assetStumps = [];
  const assetSnags = [];
  const assetLogs = [];
  const assetMatrix = new Matrix4();
  const assetPos = new Vector3();
  const assetQuat = new Quaternion();
  const assetScale = new Vector3();
  const assetLeanAxis = new Vector3();
  const assetLean = new Quaternion();
  const assetCrownOffset = new Vector3();

  const pushGroup = (map, key, rec) => {
    let list = map.get(key);
    if (!list) { list = []; map.set(key, list); }
    list.push(rec);
  };

  const focusIds = frame && frame.competition
    ? new Set([frame.competition.targetTreeId, ...(frame.competition.topFive || []).map((n) => n.treeId)])
    : null;
  // Selection shading: the engine's competitor list only (the reading's target is the focal tree, shaded by selection).
  const competitorShadeIds = frame && frame.competition ? new Set((frame.competition.topFive || []).map((n) => n.treeId)) : null;
  const sel = frame && frame.selection ? frame.selection : null;
  const branchDir = new Vector3();

  // Management graphics collections (MG-01..MG-10) and their read-only diagnostics.
  const activeAreaId = frame ? frame.areaId : null;
  // Overlay plug-ins (overlays/registry.js; e.g. the Extend Treatment preview rings) for this build, and the tree anchors they
  // draw on: every drawn standing living tree with its canopy mark level and mark radius.
  const overlays = createStandOverlays();
  // Every standing living tree's authoritative crown apex (groundY + heightM): the canopy the overhead marks must clear.
  const livingTops = [];
  const staticMg = {
    canopyMissingHeight: [],
    undergrowth: { bramble: 0, bracken: 0, cells: [] },
    moisture: { customCells: 0, zones: 0 },
    clearCells: [],
    light: { overlay: frame && frame.overlay === 'light', cells: 0, skipped: 0, liftM: LIGHT_OVERLAY_LIFT_M, sample: null },
    spot: { patches: [], orders: [], seedlingConflicts: [] },
    shelters: [],
    recruits: 0,
    planted: 0,
  };
  let mg = {
    crop: [], workRings: [], brackets: null, spacingRing: null, competitorLinks: [], competitors: [], ruler: null,
    selectionShade: { focal: null, competitors: [], dimmedOthers: 0, focalShade: SELECTION_FOCAL_SHADE, competitorShade: SELECTION_COMPETITOR_SHADE,
      competitorWarmth: SELECTION_COMPETITOR_WARMTH, otherDim: SELECTION_OTHER_DIM },
    canopy: { clearanceM: OVERHEAD_CLEARANCE_M, spacingRingClearanceM: SPACING_RING_CLEARANCE_M, missingHeight: staticMg.canopyMissingHeight },
    undergrowth: staticMg.undergrowth, moisture: staticMg.moisture, clearCells: staticMg.clearCells,
    light: staticMg.light, spot: { ...staticMg.spot, draft: null }, shelters: staticMg.shelters,
    recruits: 0, planted: 0, candidates: { crop: [], habitat: [] }, habitat: [],
    extendPreview: { crop: [], habitat: [], removal: [] },
  };
  const computeLivingShading = (item, aid, focusAreaId, isSel, focusSet, compSet, baseTint) => {
    const dim = focusSet && aid === focusAreaId && !focusSet.has(item.treeId) ? SELECTION_OTHER_DIM : 1.0;
    let t = baseTint;
    // Pending / approved fell: shift crown shade while keeping the species form identifiable.
    if (item.status === 'PendingFell') t = [1.32, 1.08, 0.52];
    else if (item.status === 'ApprovedFell') t = [0.70, 0.92, 1.35];
    // Selection tiers (see SELECTION_FOCAL_SHADE): focal lift, warm-muted competitor, or the unchanged base / dim shade.
    const shadeTier = isSel ? 'focal'
      : compSet && aid === focusAreaId && compSet.has(item.treeId) ? 'competitor' : 'other';
    const crownShade = shadeTier === 'focal' ? SELECTION_FOCAL_SHADE : shadeTier === 'competitor' ? SELECTION_COMPETITOR_SHADE : dim;
    if (shadeTier === 'competitor') t = [t[0] * SELECTION_COMPETITOR_WARMTH[0], t[1] * SELECTION_COMPETITOR_WARMTH[1], t[2] * SELECTION_COMPETITOR_WARMTH[2]];
    return {
      shadeTier,
      crownShade,
      tint: t,
      barkColor: [crownShade, crownShade, crownShade],
      foliageColor: [t[0] * crownShade, t[1] * crownShade, t[2] * crownShade],
    };
  };
  const shelterTubes = [];
  const brokenTubes = [];
  const stakes = [];
  const xMarks = [];
  const soilDisks = [];
  const soilRims = [];
  const clearPendingPts = [];
  const clearApprovedPts = [];
  const moistureOut = { positions: [], colors: [], uvs: [] };
  const lightOut = { positions: [], colors: [], uvs: [] };
  const brambleOut = { positions: [], colors: [], uvs: [] };
  const brackenOut = { positions: [], colors: [], uvs: [] };
  const occluders = []; // standing crown envelopes for whole-symbol occlusion (presentation only)
  const areaShears = new Map();
  for (const [aid, sampler] of areaSamplers) areaShears.set(aid, groundShearOf(sampler));

  for (const area of areas) {
    const aid = area.areaId;
    const sampler = areaSamplers.get(aid);
    const slopeQuat = new Quaternion().setFromUnitVectors(UP, sampler ? sampler.normal : UP);
    // On terrain the ground tilts from place to place: grounded props and marks follow the local engine slope; elsewhere the
    // rack's one fitted plane (slopeQuat / areaShears) as before.
    const slopeQuatAt = sampler && sampler.normalAt
      ? (x, zM) => new Quaternion().setFromUnitVectors(UP, sampler.normalAt(x, zM))
      : () => slopeQuat;
    // Display height for grounded workshop props (brash, saplings, seedlings, shelters, undergrowth): the drawn relief
    // skin where this rack has one, otherwise the engine ground.
    const displayHeightAt = areaHeightAt.get(aid) || ((x, zM) => (sampler ? sampler.sampleY(x, zM) : DEFAULT_ELEVATION_M));
    // Standing stems of this rack (living, marked, or standing snags): brash mats keep clear of them.
    const standingStems = [];
    if (deadwoodPack) {
      for (const it of (area.items || [])) {
        if (it.status === 'Felled' || (it.status === 'NaturalDead' && !it.standsAsSnag)) continue;
        const s = stemOf(area, it);
        standingStems.push([s.xM, s.zM, s.r]);
      }
    }

    for (const item of (area.items || [])) {
      const world = Number.isFinite(item.xM) && Number.isFinite(item.zM)
        ? { xM: item.xM, zM: item.zM }
        : worldXZFromMap(area, item.u, item.v);
      const sceneZ = sceneZFromWorldZ(world.zM);
      const groundY = Number.isFinite(item.elevationM) && item.elevationM !== 0
        ? item.elevationM
        : (sampler ? sampler.sampleY(world.xM, world.zM) : elevationOf(item));
      const dbhCm = Number.isFinite(item.dbhCm) && item.dbhCm > 0 ? item.dbhCm : 18;
      const dbhM = Math.max(0.08, dbhCm / 100);
      const heightM = Number.isFinite(item.heightM) && item.heightM > 0 ? item.heightM : 14;
      const crownRadiusM = Number.isFinite(item.radiusM) && item.radiusM > 0 ? item.radiusM : 1.5;
      const spStyle = styleForSpecies(item.speciesId);
      const vh = visualHash(item.treeId !== undefined && item.treeId !== null ? item.treeId : `${aid}:${world.xM}:${world.zM}`);
      // Workshop snag: drawn at the engine height (the asset models its own snapped top), so its pick top is groundY + H.
      const wsSnagGroup = item.status === 'NaturalDead' && item.standsAsSnag ? workshopGroupOf(item.speciesId) : null;

      const pick = Object.freeze({
        areaId: aid,
        treeId: item.treeId,
        u: item.u,
        v: item.v,
        xM: world.xM,
        zM: world.zM,
        elevationM: groundY,
        // MG-04 hover pill: the frame's pre-formatted short label and species name (never the raw engine ID), plus the drawn
        // top and crown radius so the pill can sit beside the crown instead of over its tip.
        label: typeof item.label === 'string' ? item.label : null,
        speciesLabel: typeof item.speciesLabel === 'string' ? item.speciesLabel : null,
        // Drawn top: a stump, a standing snag (existing 0.78 x H convention), a fallen dead tree (nothing stands; its log
        // lies on the ground, so ground level like a stump) or the living crown apex.
        topY: groundY + (item.status === 'Felled' ? 0.5
          : item.status === 'NaturalDead' ? (item.standsAsSnag ? (wsSnagGroup ? heightM : Math.max(1.8, heightM * 0.78)) : 0.5)
          : heightM),
        crownRadiusM: item.status === 'Felled' ? Math.max(0.3, dbhM) : crownRadiusM,
      });

      const isSelected = Boolean(sel && sel.kind === 'tree' && sel.areaId === aid && sel.id === item.treeId);
      const dimFactor = focusIds && aid === frame.areaId && !focusIds.has(item.treeId) ? SELECTION_OTHER_DIM : 1.0;

      let livingTint = null; // a standing living tree's own crown tint, kept for in-place colour updates
      let snagReachM = 0; // horizontal spread of the drawn snag (0 = its model is not drawn yet)
      if (item.status === 'Felled') {
        const stumpH = 0.48;
        const stumpDia = Math.max(0.18, dbhM * 1.25);
        const stumpYaw = (vh % 360) * (Math.PI / 180);
        const wsGroup = workshopGroupOf(item.speciesId);
        if (wsGroup) {
          // Workshop fresh stump (Felled items expose no stump age / decay, so every stump uses the fresh asset). Stem
          // diameter = the recorded DBH (stemDiameterM, else dbhCm / 100); cut height = the existing 0.48 m convention.
          const modelKey = 'stump-' + wsGroup + '-fresh';
          const ref = deadwoodPack.modelFor(modelKey).reference;
          const stemD = Number.isFinite(item.stemDiameterM) && item.stemDiameterM > 0 ? item.stemDiameterM : dbhCm / 100;
          const sc = workshopStumpScale(ref, stemD);
          assetPos.set(world.xM, groundY, sceneZ);
          assetQuat.setFromAxisAngle(UP, stumpYaw);
          assetScale.fromArray(sc);
          wsStumps.push({ modelKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1, pick });
          workshop.deadwood.stumps[wsGroup] += 1;
          sample(workshop.samples.stumps, { areaId: aid, treeId: item.treeId, speciesId: canonicalSpeciesId(item.speciesId), modelKey,
            xM: world.xM, zM: world.zM, groundY, stemDiameterM: stemD, scale: sc.map(round4),
            lowestY: round4(groundY - ref.buriedSkirtM * sc[1]), cutTopY: round4(groundY + WORKSHOP_RULES.stumpCutHeightM) });
          // Felling brash (conifer only: the pack has conifer mats), only for a fresh felling: the engine deathYear within
          // the freshness window of the frame's ecologicalYear. Placement from the engine tree ID / stem only.
          const deathYear = Number.isFinite(item.deathYear) ? item.deathYear : null;
          const brashFresh = workshopBrashIsFresh(deathYear, frameEcologicalYear);
          if (wsGroup === 'conifer' && !brashFresh) {
            workshop.deadwood.brashHistorical += 1;
            sample(workshop.samples.brashOmitted, { areaId: aid, treeId: item.treeId, deathYear, frameYear: frameEcologicalYear,
              reason: deathYear === null ? 'no-death-year' : frameEcologicalYear === null ? 'no-ecological-year' : 'historical' });
          }
          if (wsGroup === 'conifer' && brashFresh) {
            const b = workshopBrashPlacement(item.treeId, world.xM, world.zM, area.polygon, standingStems);
            if (b) {
              const by = displayHeightAt(b.xM, b.zM);
              assetPos.set(b.xM, by, sceneZFromWorldZ(b.zM));
              assetQuat.copy(slopeQuatAt(b.xM, b.zM)).multiply(new Quaternion().setFromAxisAngle(UP, b.yaw));
              assetScale.setScalar(b.scale);
              wsBrash.push({ modelKey: b.modelKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
              workshop.deadwood.brash[b.modelKey] += 1;
              sample(workshop.samples.brash, { areaId: aid, treeId: item.treeId, deathYear, modelKey: b.modelKey, stumpXM: world.xM, stumpZM: world.zM,
                xM: round4(b.xM), zM: round4(b.zM), groundY: round4(by), distanceM: round4(b.distanceM), scale: round4(b.scale), yaw: round4(b.yaw) });
            } else {
              workshop.deadwood.brashSkipped += 1;
            }
          }
        } else if (usesDeadwoodAsset(item.speciesId, 'stump-fresh')) {
          // Fresh-stump asset (Felled items expose no stump decay signal). Same footprint as the procedural stump: cut
          // face diameter 0.92 x stumpDia (the old cap) and cut height stumpH.
          const ref = assetApi.deadwoodFor(canonicalSpeciesId(item.speciesId), 'stump-fresh').reference;
          const sXZ = (0.92 * stumpDia) / ref.cutDiameterM;
          assetPos.set(world.xM, groundY, sceneZ);
          assetQuat.setFromAxisAngle(UP, stumpYaw);
          assetScale.set(sXZ, stumpH / ref.cutHeightM, sXZ);
          assetStumps.push({ speciesId: canonicalSpeciesId(item.speciesId), matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1, pick });
        } else if (deadwoodHidden(item.speciesId)) {
          // Its V2 deadwood textures are still decoding: invisible pick proxy only (no procedural flash, no contact shadow).
          stumpProxies.push({ x: world.xM, y: groundY, z: sceneZ, d: stumpDia, h: stumpH, yaw: stumpYaw, pick });
        } else {
          stumpBodies.push({ x: world.xM, y: groundY, z: sceneZ, d: stumpDia, h: stumpH, yaw: stumpYaw, colorHex: spStyle.trunkHex, pick });
          stumpCaps.push({ x: world.xM, y: groundY + stumpH, z: sceneZ, d: stumpDia, yaw: stumpYaw, pick });
        }
        deadwoodPositions.stumps.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
        if (wsGroup || !deadwoodHidden(item.speciesId)) {
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.5, stumpDia * 1.4), quat: slopeQuatAt(world.xM, world.zM) });
        }
        if (!wsGroup) workshop.deadwood.stumpFallback += 1;
      } else if (item.status === 'NaturalDead') {
        if (item.standsAsSnag && !wsSnagGroup) workshop.deadwood.snagFallback += 1;
        if (wsSnagGroup) {
          // Workshop snag: X/Z by engine DBH / reference DBH, Y by engine height / reference height, base at the engine
          // ground; the existing decay stage stays a display shade only. LOD0 / LOD1 by projected height (snag layer).
          const stage = item.decayStageIndex >= 0 ? Math.min(ASSET_DECAY_SHADE.length - 1, item.decayStageIndex) : 0;
          const modelBase = 'snag-' + wsSnagGroup + '-01';
          const ref = deadwoodPack.modelFor(modelBase + ':lod0').reference;
          const sc = workshopSnagScale(ref, dbhCm, heightM);
          assetPos.set(world.xM, groundY, sceneZ);
          assetQuat.setFromAxisAngle(UP, (vh % 360) * (Math.PI / 180));
          assetScale.fromArray(sc);
          snagReachM = modelReachM(deadwoodPack.modelFor(modelBase + ':lod0')) * sc[0];
          const matrix = new Float32Array(16);
          assetMatrix.compose(assetPos, assetQuat, assetScale).toArray(matrix);
          wsSnags.push({ modelBase, matrix, baseShade: ASSET_DECAY_SHADE[stage], shade: ASSET_DECAY_SHADE[stage] * dimFactor, pick, heightM, cx: world.xM, cy: groundY + heightM * 0.5, cz: sceneZ });
          workshop.deadwood.snags[wsSnagGroup] += 1;
          sample(workshop.samples.snags, { areaId: aid, treeId: item.treeId, speciesId: canonicalSpeciesId(item.speciesId), modelBase,
            xM: world.xM, zM: world.zM, groundY, dbhCm, heightM, decayStageIndex: item.decayStageIndex, shade: round4(ASSET_DECAY_SHADE[stage]),
            scale: sc.map(round4), topY: round4(groundY + heightM) });
          deadwoodPositions.snags.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.8, dbhM * 3.3), quat: slopeQuatAt(world.xM, world.zM) });
          maxTreeTopY = Math.max(maxTreeTopY, groundY + heightM);
        } else if (item.standsAsSnag && usesDeadwoodAsset(item.speciesId, 'snag')) {
          // Snag asset: authoritative DBH (existing 0.12 m presentation minimum) at the asset's 1.3 m DBH ring, existing
          // snag height convention, existing decay stage as a shade step. The asset models its own bare branches.
          const stage = item.decayStageIndex >= 0 ? Math.min(ASSET_DECAY_SHADE.length - 1, item.decayStageIndex) : 0;
          const snagH = Math.max(1.8, heightM * 0.78);
          const snagD = Math.max(0.12, dbhM * 1.1) / 1.1;
          const ref = assetApi.deadwoodFor(canonicalSpeciesId(item.speciesId), 'snag').reference;
          const sXZ = snagD / ref.dbhM;
          snagReachM = modelReachM(assetApi.deadwoodFor(canonicalSpeciesId(item.speciesId), 'snag')) * sXZ;
          assetPos.set(world.xM, groundY, sceneZ);
          assetQuat.setFromAxisAngle(UP, (vh % 360) * (Math.PI / 180));
          assetScale.set(sXZ, snagH / ref.heightM, sXZ);
          assetSnags.push({ speciesId: canonicalSpeciesId(item.speciesId), matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), baseShade: ASSET_DECAY_SHADE[stage], shade: ASSET_DECAY_SHADE[stage] * dimFactor, pick });
          deadwoodPositions.snags.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.8, snagD * 3.3), quat: slopeQuatAt(world.xM, world.zM) });
          maxTreeTopY = Math.max(maxTreeTopY, groundY + snagH);
        } else if (item.standsAsSnag && deadwoodHidden(item.speciesId)) {
          // Its V2 deadwood textures are still decoding: invisible pick proxy at the procedural snag size (no flash).
          const snagH = Math.max(1.8, heightM * 0.78);
          const snagD = Math.max(0.12, dbhM * 1.1);
          snagProxies.push({ x: world.xM, y: groundY, z: sceneZ, d: snagD, h: snagH, yaw: (vh % 360) * (Math.PI / 180), pick });
          deadwoodPositions.snags.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
          maxTreeTopY = Math.max(maxTreeTopY, groundY + snagH);
        } else if (item.standsAsSnag) {
          const stage = item.decayStageIndex >= 0 ? Math.min(SNAG_DECAY_HEX.length - 1, item.decayStageIndex) : 0;
          const snagH = Math.max(1.8, heightM * 0.78);
          const snagD = Math.max(0.12, dbhM * 1.1);
          deadwoodPositions.snags.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
          snags.push({
            x: world.xM,
            y: groundY,
            z: sceneZ,
            d: snagD,
            h: snagH,
            yaw: (vh % 360) * (Math.PI / 180),
            colorHex: SNAG_DECAY_HEX[stage],
            dimFactor,
            pick,
          });
          // Bare dead branches (fewer as decay advances); display-only placement from the visual hash.
          const nBranches = Math.max(0, 5 - stage) + (vh % 2);
          for (let k = 0; k < nBranches; k++) {
            const hA = hashUnit(vh, k, 1, 17), hB = hashUnit(vh, k, 2, 17), hC = hashUnit(vh, k, 3, 17);
            const a = hA * TWO_PI;
            const elev = (20 + 40 * hB) * (Math.PI / 180);
            const len = Math.min(2.4, Math.max(0.5, snagH * (0.08 + 0.10 * hC)));
            branchDir.set(Math.cos(a) * Math.cos(elev), Math.sin(elev), -Math.sin(a) * Math.cos(elev));
            snagReachM = Math.max(snagReachM, len * Math.cos(elev));
            branches.push({
              x: world.xM,
              y: groundY + snagH * (0.42 + 0.48 * hashUnit(vh, k, 4, 17)),
              z: sceneZ,
              quat: new Quaternion().setFromUnitVectors(UP, branchDir),
              rad: Math.max(0.025, snagD * 0.14),
              len,
              colorHex: SNAG_DECAY_HEX[stage],
            });
          }
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.8, snagD * 3), quat: slopeQuatAt(world.xM, world.zM) });
          maxTreeTopY = Math.max(maxTreeTopY, groundY + snagH);
        }
      } else {
        // Living, PendingFell, or ApprovedFell (still standing until Execute).
        const crownBaseM = Number.isFinite(item.crownBaseM) && item.crownBaseM > 0
          ? Math.min(item.crownBaseM, heightM * 0.85)
          : heightM * spStyle.crownBaseRatio;
        const crownHeightM = Math.max(1.0, heightM - crownBaseM);
        const trunkTopM = spStyle.form === 'conifer'
          ? crownBaseM + crownHeightM * 0.35
          : crownBaseM + crownHeightM * 0.28;

        const sid = canonicalSpeciesId(item.speciesId);
        const assetTree = usesAssets(sid);
        const isSitka = sid === STYLE_SITKA.speciesId;
        const variation = isSitka || assetTree ? crownDisplayVariation(item.treeId) : null;

        // Display-only crown variation: Sitka uses independent value and opposing red/blue shifts.
        // Other species retain their existing foliage tints.
        const kindSpec = CROWN_KINDS[spStyle.crownKind];
        const variant = vh % kindSpec.variants;
        const yaw = ((vh >>> 8) % 3600) * (TWO_PI / 3600);
        const jitter = 0.92 + ((vh >>> 20) % 1000) / 1000 * 0.16;
        const hueJ = (((vh >>> 4) % 100) / 100 - 0.5) * 0.08;
        const value = isSitka ? variation.value : jitter;
        const hue = isSitka ? variation.hue : hueJ;
        const baseTint = [value * (1 - hue), value, value * (1 + hue)];
        livingTint = baseTint;
        const shading = computeLivingShading(item, aid, activeAreaId, isSelected, focusIds, competitorShadeIds, baseTint);
        const { crownShade, tint } = shading;

        livingCount += 1;
        // Asset species: the procedural trunk/crown below become invisible pick proxies, and the visible tree is the
        // supplied asset with trunk and crown scaled independently from authoritative H/D/R/B. For open-grown sessile
        // oak under Option (a), carry the widened drawn crown radius into hover/display bounds (hover placement, shadow,
        // occlusion) while picking widened boughs directly against the rendered opaque crown-wood mesh and keeping
        // crown:oak:*:pick-proxy, oakGrowthFormAt and all simulation / management dims on engine R.
        const hiddenTree = !assetTree && hiddenUntilAssets(item.speciesId);
        const proxySuffix = assetTree || hiddenTree ? ':pick-proxy' : '';
        // Art variant of the asset model. The V2 species reuse the procedural crown variant (3 shapes -> 3 art variants).
        // The procedural pine crown has a single shape, so that index would pin every pine to one seed; Scots pine instead
        // picks its seed (mature / dominant / suppressed art labels; not ecological classes) from the same stable display hash.
        const assetVariantIndex = assetTree && sid === PINE_SPECIES_ID
          ? vh % ASSET_TREE_VARIANTS.length
          : variant % ASSET_TREE_VARIANTS.length;
        let drawnCrownRadiusM = crownRadiusM;
        let assetBuild = null;
        if (assetTree) {
          let assetVariant = ASSET_TREE_VARIANTS[assetVariantIndex];
          // Sessile oak and European beech: a tree whose crown reaches an exposed boundary of its rack draws the open-grown form (only
          // while the realistic TREES models are in use: the V2 living fallback has a single shape per species). The variant that
          // draws the open-grown form comes from the tree manifest ('open' for the oak Pass 5 and beech Pass 5 blocks).
          const displayForm = livingSourceOf(sid) !== 'forms' ? null : sid === SITKA_SPECIES_ID
            ? pickSitkaForm(item.treeId, item.isHabitat, item.isCrop, item.sitkaVisualForm) : pickBroadleafForm(item);
          const exposedFormSpecies = !displayForm && (sid === OAK_SPECIES_ID || sid === BEECH_SPECIES_ID);
          const openVariant = exposedFormSpecies ? treeManifest().variantForForm(sid, 'open') : null;
          const exposedForm = openVariant && treeAssets.modelFor(sid, openVariant)
            ? oakGrowthFormAt(area.polygon, world.xM, world.zM, crownRadiusM, rackExposedEdgesOf(area)) : null;
          if (exposedForm && exposedForm.form === 'open') assetVariant = openVariant;
          if (displayForm) assetVariant = SITKA_FORM_VARIANT_PREFIX + displayForm;
          const oakForm = sid === OAK_SPECIES_ID ? exposedForm : null;
          const beechForm = sid === BEECH_SPECIES_ID ? exposedForm : null;
          const model0 = treeAssets.modelFor(sid, assetVariant); // the tree's single (LOD0) model
          const ref = model0.reference;
          // Sitka spruce Pass 7: the art variant draws one growth form; an edge-form tree turns its open side (+X) out of its
          // rack (nearest boundary edge) with a subtle per-tree variation. Every other tree keeps its display-hash yaw.
          const growthForm = model0.growthForm || null;
          // Option (a) open-grown oak display-layer scaling guard: keep trunk anchored to engine H/D and crown to B..H while
          // capping vertical-to-horizontal stretch against the open-grown oak reference aspect ratio so broad crowns never stretch
          // into narrow columns. Woodland oak, Sitka spruce and European beech keep exact un-clamped engine transforms.
          const transformOpts = sid === OAK_SPECIES_ID && growthForm === 'open'
            ? { maxCrownStretch: OPEN_OAK_MAX_CROWN_STRETCH } : undefined;
          const t = model0.fit ? null : assetTreeTransforms(ref, heightM, dbhM, crownRadiusM, crownBaseM, transformOpts);
          if (transformOpts && ref && Number.isFinite(ref.crownRadiusM) && ref.crownRadiusM > 0) {
            drawnCrownRadiusM = Math.max(crownRadiusM, ref.crownRadiusM * t.crownScale[0]);
          }
          assetBuild = { assetVariant, oakForm, beechForm, model0, growthForm, t };
        }
        const treePick = drawnCrownRadiusM === crownRadiusM ? pick : Object.freeze({ ...pick, crownRadiusM: drawnCrownRadiusM });
        pushGroup(trunkGroups, spStyle.trunkKind + proxySuffix, {
          x: world.xM,
          y: groundY,
          z: sceneZ,
          d: Math.max(0.10, dbhM * 1.15),
          h: Math.max(0.8, trunkTopM),
          yaw,
          colorHex: spStyle.trunkHex,
          dimFactor: crownShade,
          pick: treePick,
        });

        const crownKey = spStyle.crownKind + ':' + variant + proxySuffix;
        if (assetBuild?.model0.fit && sid !== SITKA_SPECIES_ID) {
          // The old procedural oak has gaps between its lobes unrelated to the new leaves.
          // Fit a solid pick volume to the inner canopy, leaving outer branches to the wood raycast.
          broadleafCount += 1;
          const ref = assetBuild.model0.reference;
          const half = heightM * (1 - ref.crownBaseM / ref.heightM) * 0.5;
          pushGroup(crownGroups, spStyle.crownKind + ':form:pick-proxy', {
            x: world.xM, y: groundY + heightM - half, z: sceneZ, r: crownRadiusM * 0.8, sy: half, yaw, baseTint, tint, dimFactor: crownShade, pick: treePick,
          });
        } else if (kindSpec.form === 'conifer') {
          coniferCount += 1;
          pushGroup(crownGroups, crownKey, {
            x: world.xM, y: groundY + crownBaseM, z: sceneZ, r: crownRadiusM, sy: crownHeightM, yaw, baseTint, tint, dimFactor: crownShade, pick: treePick,
          });
        } else {
          broadleafCount += 1;
          pushGroup(crownGroups, crownKey, {
            x: world.xM, y: groundY + crownBaseM + crownHeightM * 0.5, z: sceneZ, r: crownRadiusM, sy: crownHeightM * 0.5, yaw, baseTint, tint, dimFactor: crownShade, pick: treePick,
          });
        }
        if (assetBuild) {
          const { assetVariant, oakForm, beechForm, model0, growthForm, t } = assetBuild;
          const formFit = model0.fit ? sitkaFormFit(model0.fit, heightM, dbhCm, crownRadiusM) : null;
          const edgeFacing = formFit || growthForm !== 'edge' ? null : sitkaEdgeFacing(area.polygon, world.xM, world.zM, vh);
          const assetYaw = formFit ? sitkaFormYawRad(item.treeId) : edgeFacing ? edgeFacing.yaw : yaw;
          if (formFit && sid !== SITKA_SPECIES_ID) {
            const build = sid === OAK_SPECIES_ID ? oakBuild : beechBuild;
            build.forms[growthForm] = (build.forms[growthForm] || 0) + 1;
            if (sid === BEECH_SPECIES_ID) {
              beechBuild.trees += 1;
              beechBuild.models[growthForm] ??= Object.freeze({ lod: 0, source: model0.source,
                sourceSha256: model0.sourceSha256, triangles: model0.triangles });
            }
          }
          if (formFit && sid === SITKA_SPECIES_ID) {
            sitkaBuild.displayForms[growthForm] = (sitkaBuild.displayForms[growthForm] || 0) + 1;
            sample(sitkaBuild.displaySample, { areaId: aid, treeId: item.treeId, form: growthForm, habitat: Boolean(item.isHabitat),
              crop: Boolean(item.isCrop), unityYawDeg: round4(sitkaFormUnityYawDeg(item.treeId)), yawRad: round4(assetYaw),
              heightScale: round4(formFit.heightScale), crownScale: round4(formFit.crownScale), stemFit: round4(formFit.stemFit) });
          }
          if (sid === SITKA_SPECIES_ID && growthForm && sitkaBuild.forms[growthForm] !== undefined) sitkaBuild.forms[growthForm] += 1;
          if (oakForm) {
            oakBuild.forms[oakForm.form] += 1;
            if (oakForm.bandM === null) oakBuild.withoutPolygon += 1;
            else if (oakForm.form === 'open') sample(oakBuild.openSample, { areaId: aid, treeId: item.treeId, edgeDistanceM: round4(oakForm.distanceM), bandM: round4(oakForm.bandM) });
          }
          // The V2 living fallback has no growthForm, so only the realistic Pass 5 models are counted here.
          if (beechForm && growthForm && beechBuild.forms[growthForm] !== undefined) {
            beechBuild.trees += 1;
            beechBuild.forms[growthForm] += 1;
            if (!beechBuild.models[growthForm]) beechBuild.models[growthForm] = Object.freeze({ lod: model0.lod, source: model0.source, sourceSha256: model0.sourceSha256, triangles: model0.triangles });
            if (beechForm.bandM === null) beechBuild.withoutPolygon += 1;
            else if (beechForm.form === 'open') sample(beechBuild.openSample, { areaId: aid, treeId: item.treeId, edgeDistanceM: round4(beechForm.distanceM), bandM: round4(beechForm.bandM) });
          }
          if (growthForm === 'edge' && !edgeFacing) sitkaBuild.edgeWithoutPolygon += 1;
          if (edgeFacing && sid === SITKA_SPECIES_ID) sample(sitkaBuild.edgeFacing, { areaId: aid, treeId: item.treeId, xM: world.xM, zM: world.zM, normal: edgeFacing.normal.map(round4),
            outwardYawRad: round4(edgeFacing.outwardYaw), jitterRad: round4(edgeFacing.jitterRad), yawRad: round4(edgeFacing.yaw), edgeDistanceM: round4(edgeFacing.distanceM) });
          const trunkMatrix = new Float32Array(16);
          const crownMatrix = new Float32Array(16);
          let stemMorph = null;
          if (formFit) {
            // Display form (WoodlandSpruce.Fit): upright, soil pivot, one matrix for Trunk and Crown, no lean or stretch.
            assetQuat.setFromAxisAngle(UP, assetYaw);
            assetPos.set(world.xM, groundY, sceneZ);
            assetScale.set(formFit.crownScale, formFit.heightScale, formFit.crownScale);
            assetMatrix.compose(assetPos, assetQuat, assetScale).toArray(trunkMatrix);
            crownMatrix.set(trunkMatrix);
            stemMorph = { morphTargetInfluences: [formFit.influence] };
          } else {
            // Lean the visible asset about the stem foot. Pick proxies and overlay envelopes remain upright.
            assetLeanAxis.set(Math.cos(variation.leanAxisRad), 0, Math.sin(variation.leanAxisRad));
            assetLean.setFromAxisAngle(assetLeanAxis, variation.leanRad);
            assetQuat.setFromAxisAngle(UP, assetYaw).premultiply(assetLean);
            assetPos.set(world.xM, groundY, sceneZ);
            assetScale.fromArray(t.trunkScale);
            assetMatrix.compose(assetPos, assetQuat, assetScale).toArray(trunkMatrix);
            // The asset crown origin is offset along the same tilted axis as the trunk.
            assetCrownOffset.set(0, t.crownYOffset, 0).applyQuaternion(assetQuat);
            assetPos.add(assetCrownOffset);
            assetScale.set(t.crownScale[0] * variation.scaleX, t.crownScale[1], t.crownScale[2] * variation.scaleZ);
            assetMatrix.compose(assetPos, assetQuat, assetScale).toArray(crownMatrix);
            const joint = model0.stemJointM;
            stemMorph = joint > 0 ? { morphTargetInfluences: [
              assetScale.x / t.trunkScale[0] - 1,
              (t.crownYOffset + joint * assetScale.y) / (joint * t.trunkScale[1]) - 1,
              assetScale.z / t.trunkScale[2] - 1,
            ] } : null;
          }
          assetTrees.push({
            treeId: item.treeId,
            areaId: aid,
            speciesId: sid,
            variant: assetVariant,
            growthForm,
            trunkMatrix,
            crownMatrix,
            stemMorph,
            pick: treePick,
            baseTint,
            barkColor: shading.barkColor,
            foliageColor: shading.foliageColor,
            cx: world.xM,
            cy: groundY + (crownBaseM + heightM) * 0.5,
            cz: sceneZ,
            crownRadiusM: drawnCrownRadiusM,
            crownHalfHeightM: (heightM - crownBaseM) * 0.5,
            dims: Object.freeze({ heightM, dbhM, crownRadiusM, crownBaseM, groundY, yaw: assetYaw }),
            edgeFacing: edgeFacing ? Object.freeze({ ...edgeFacing, normal: edgeFacing.normal.slice() }) : null,
          });
        }
        // A hidden (assets pending) pine draws nothing, so it casts no contact shadow and occludes no overlay symbol.
        if (!hiddenTree) {
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.9, drawnCrownRadiusM * 1.05), quat: slopeQuatAt(world.xM, world.zM) });
          occluders.push({ key: aid + '\u0000' + item.treeId, x: world.xM, z: sceneZ, r: drawnCrownRadiusM * 0.8,
            y0: groundY + crownBaseM, y1: groundY + crownBaseM + 0.8 * (heightM - crownBaseM) });
        }
        maxTreeTopY = Math.max(maxTreeTopY, groundY + heightM);
        livingTops.push({ areaId: aid, treeId: item.treeId, xM: world.xM, zM: world.zM, topY: groundY + heightM, crownRadiusM: drawnCrownRadiusM });
        // The canopy marks need the authoritative height; the 14 m drawing fallback is reported, never silently trusted.
        if (!(Number.isFinite(item.heightM) && item.heightM > 0)) staticMg.canopyMissingHeight.push({ areaId: aid, treeId: item.treeId });

        let summary = speciesSummary.get(sid);
        if (!summary) {
          summary = {
            speciesId: sid,
            form: kindSpec.form,
            crownKind: spStyle.crownKind,
            // Asset species report the supplied-asset nodes that are actually drawn; the procedural builders that
            // remain as their invisible pick proxies are reported separately.
            // A hidden pine (assets pending / failed / unavailable) draws no crown or trunk: renderPath 'hidden'.
            crownBuilder: assetTree ? 'asset:' + sid + ':Crown' : (hiddenTree ? null : kindSpec.builder.name),
            trunkBuilder: assetTree ? 'asset:' + sid + ':Trunk' : (hiddenTree ? null : TRUNK_KINDS[spStyle.trunkKind].name),
            renderPath: assetTree ? 'asset' : (hiddenTree ? 'hidden' : 'procedural'),
            pickProxyCrownBuilder: assetTree || hiddenTree ? kindSpec.builder.name : null,
            pickProxyTrunkBuilder: assetTree || hiddenTree ? TRUNK_KINDS[spStyle.trunkKind].name : null,
            foliageHex: '#' + spStyle.crownHex.toString(16).padStart(6, '0'),
            barkHex: '#' + spStyle.trunkHex.toString(16).padStart(6, '0'),
            // Mean texture colours are diagnostics only; the pine JPEG bark has no offline mean (null), so guard every read. They
            // describe what is drawn: the realistic TREES textures while those models draw, else the V2 / pine textures.
            assetFoliageMeanHex: assetTree ? (drawnTextureMeta(sid, sid + '-foliage') || {}).meanHex || null : null,
            assetBarkMeanHex: assetTree ? (drawnTextureMeta(sid, sid + '-bark') || {}).meanHex || null : null,
            // Realistic Sitka / oak / beech: 'trees' (realistic models) or 'v2' (V2 living fallback); pine: 'pine'.
            assetSource: assetTree ? livingSourceOf(sid) : null,
            standing: 0,
            variantsUsed: new Set(),
            assetVariantIndices: new Set(),
          };
          speciesSummary.set(sid, summary);
        }
        summary.standing += 1;
        summary.variantsUsed.add(variant);
        if (assetTree) summary.assetVariantIndices.add(assetVariantIndex);
      }

      // Pre-record per-tree spatial anchors so dynamic management overlays (rings, halos, badges, links, billboards)
      // can rebuild in place without touching structural forest meshes or redrawing shadows.
      const isSnag = item.status === 'NaturalDead' && item.standsAsSnag === true;
      const markR = isSnag ? snagReachM || crownRadiusM : item.status === 'Felled' || item.status === 'NaturalDead' ? 0.75 : crownRadiusM;
      const anchorKey = aid + '\u0000' + item.treeId;
      const topY = pick.topY;
      staticTreeMeta.set(anchorKey, {
        areaId: aid,
        treeId: item.treeId,
        xM: world.xM,
        zM: world.zM,
        sceneZ,
        groundY,
        topY,
        overheadY: topY + OVERHEAD_CLEARANCE_M,
        markR,
        crownRadiusM,
        isSnag,
        baseTint: livingTint,
      });
    }

    // Fallen deadwood logs flat on the ground surface, with a few short broken branch stubs.
    for (const log of (area.deadwoodLogs || [])) {
      // Decay stage 5 (complete breakdown): nothing is left to draw. Omitted with or without the workshop pack (no
      // procedural fallback); production frames already filter it upstream. -1 (no recorded lifecycle) is unaffected.
      if (log.decayStageIndex === 5) {
        workshop.deadwood.logStage5Omitted += 1;
        sample(workshop.samples.logsOmitted, { areaId: aid, deadwoodId: log.deadwoodId || null, decayStageIndex: 5, reason: 'complete-breakdown' });
        continue;
      }
      const world = Number.isFinite(log.xM) && Number.isFinite(log.zM)
        ? { xM: log.xM, zM: log.zM }
        : worldXZFromMap(area, log.u, log.v);
      const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : elevationOf(log);
      const logRadius = Math.max(0.09, ((Number.isFinite(log.dbhCm) && log.dbhCm > 0 ? log.dbhCm : 18) / 100) * 0.48);
      const logLength = Math.min(12.0, Math.max(2.2, (Number.isFinite(log.heightM) && log.heightM > 0 ? log.heightM : 10) * 0.52));
      const yaw = fallenLogYawRad(log.windBearing);
      const stage = log.decayStageIndex >= 0 ? Math.min(LOG_DECAY_HEX.length - 1, log.decayStageIndex) : 0;
      const wsLogKey = deadwoodPack ? workshopLogModelKey(log.decayStageIndex) : null;
      if (wsLogKey) {
        // Workshop fallen log (any species; the asset choice follows the engine decay stage only). Length = recorded
        // lengthM (height proxy) or heightM; diameter = recorded dbhCm or stemDiameterM. Rotation = the existing bearing
        // contract (fallenLogYawRad about +Y, then the rack slope); placed AT the engine ground point (the asset origin
        // already encodes its sunk seating, so the old rest lift is not added).
        const ref = deadwoodPack.modelFor(wsLogKey).reference;
        const lengthM = Number.isFinite(log.lengthM) && log.lengthM > 0 ? log.lengthM
          : (Number.isFinite(log.heightM) && log.heightM > 0 ? log.heightM : 10 * 0.52);
        const diameterM = Number.isFinite(log.dbhCm) && log.dbhCm > 0 ? log.dbhCm / 100
          : (Number.isFinite(log.stemDiameterM) && log.stemDiameterM > 0 ? log.stemDiameterM : 0.18);
        const sc = workshopLogScale(ref, lengthM, diameterM);
        const sceneZLog = sceneZFromWorldZ(world.zM);
        assetPos.set(world.xM, groundY, sceneZLog);
        assetQuat.copy(slopeQuatAt(world.xM, world.zM)).multiply(new Quaternion().setFromAxisAngle(UP, yaw));
        assetScale.fromArray(sc);
        wsLogs.push({ modelKey: wsLogKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
        workshop.deadwood.logs[wsLogKey === 'fallen-log-early' ? 'early' : 'weathered'] += 1;
        sample(workshop.samples.logs, { areaId: aid, deadwoodId: log.deadwoodId || null, speciesId: canonicalSpeciesId(log.speciesId), modelKey: wsLogKey,
          decayStageIndex: log.decayStageIndex, xM: world.xM, zM: world.zM, groundY, lengthM, diameterM, yawRad: round4(yaw), scale: sc.map(round4),
          sunkM: round4(ref.sunkIntoLitterM * sc[1]) });
        deadwoodPositions.logs.push({ id: log.deadwoodId || null, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY, lengthM, radiusM: diameterM / 2, yawRad: yaw });
        continue;
      }
      if (deadwoodPack) workshop.deadwood.logFallback += 1;
      if (usesDeadwoodAsset(log.speciesId, 'fallen-log')) {
        // Fallen-log asset: 6 m reference length along local X, midpoint origin, narrow tip +X, axis at y = 0. The bearing
        // contract is unchanged: yaw = fallenLogYawRad(windBearing) about +Y, then the rack slope rotation, then the
        // existing rest offset (butt radius x 0.92). Scale: length / 6 m along X, log radius / butt radius across.
        const ref = assetApi.deadwoodFor(canonicalSpeciesId(log.speciesId), 'fallen-log').reference;
        const sceneZLog = sceneZFromWorldZ(world.zM);
        assetPos.set(world.xM, groundY + logRadius * 0.92, sceneZLog);
        assetQuat.copy(slopeQuatAt(world.xM, world.zM)).multiply(new Quaternion().setFromAxisAngle(UP, yaw));
        assetScale.set(logLength / ref.lengthM, logRadius / ref.buttRadiusM, logRadius / ref.buttRadiusM);
        assetLogs.push({
          speciesId: canonicalSpeciesId(log.speciesId),
          deadwoodId: log.deadwoodId || null,
          matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(),
          shade: ASSET_DECAY_SHADE[stage],
          referenceLengthM: ref.lengthM,
        });
        deadwoodPositions.logs.push({ id: log.deadwoodId || null, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY, lengthM: logLength, radiusM: logRadius, yawRad: yaw });
        continue;
      }
      if (deadwoodHidden(log.speciesId)) {
        // Its V2 deadwood textures are still decoding: nothing drawn yet (fallen logs are not pick targets).
        hiddenLogs += 1;
        deadwoodPositions.logs.push({ id: log.deadwoodId || null, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY, lengthM: logLength, radiusM: logRadius, yawRad: yaw });
        continue;
      }
      const rec = {
        x: world.xM,
        y: groundY + logRadius * 0.92,
        z: sceneZFromWorldZ(world.zM),
        r: logRadius,
        len: logLength,
        yaw,
        slopeQuat: slopeQuatAt(world.xM, world.zM),
        colorHex: LOG_DECAY_HEX[stage],
      };
      logs.push(rec);
      deadwoodPositions.logs.push({ id: log.deadwoodId || null, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY, lengthM: logLength, radiusM: logRadius, yawRad: yaw });

      const lh = visualHash(log.deadwoodId !== undefined && log.deadwoodId !== null ? log.deadwoodId : `${aid}:${world.xM}:${world.zM}`);
      const logQuat = new Quaternion().copy(slopeQuatAt(world.xM, world.zM)).multiply(new Quaternion().setFromAxisAngle(UP, yaw));
      const nStubs = Math.max(0, 3 - Math.floor(stage / 2)) + (lh % 2);
      for (let k = 0; k < nStubs; k++) {
        const f = 0.15 + 0.6 * hashUnit(lh, k, 1, 19); // along the log from the butt (-X) toward the tip (+X)
        const phi = (hashUnit(lh, k, 2, 19) - 0.5) * 2.4; // around the log axis, biased upward
        const local = new Vector3(0, Math.cos(phi), Math.sin(phi));
        const tilt = new Vector3(0.35 * (hashUnit(lh, k, 3, 19) - 0.2), 0, 0);
        const dir = local.clone().add(tilt).normalize().applyQuaternion(logQuat);
        const offset = new Vector3((f - 0.5) * logLength, 0, 0).add(local.clone().multiplyScalar(logRadius * 0.7)).applyQuaternion(logQuat);
        branches.push({
          x: rec.x + offset.x,
          y: rec.y + offset.y,
          z: rec.z + offset.z,
          quat: new Quaternion().setFromUnitVectors(UP, dir),
          rad: Math.max(0.035, logRadius * 0.3),
          len: Math.min(1.1, Math.max(0.25, logRadius * (2.4 + 2.6 * hashUnit(lh, k, 4, 19)))),
          colorHex: LOG_DECAY_HEX[stage],
        });
      }
    }

    const sampleY = sampler ? sampler.sampleY : () => DEFAULT_ELEVATION_M;
    const shear = areaShears.get(aid);
    // Ground marks follow the local engine slope on terrain; the rack's fitted plane elsewhere.
    const shearAt = sampler && sampler.normalAt ? (x, zM) => groundShearOf({ normal: sampler.normalAt(x, zM) }) : () => shear;
    const juvenilePoints = [];

    // Planted saplings (small proportional markers on the ground surface).
    const plantedById = new Map();
    // Juveniles inside an ACTIVE shelter (engine isEffective only), for diagnostics only. The sapling asset is always drawn
    // as exported, whatever its height or shelter state; the active tube material is translucent so it reads through.
    const activeShelterJuveniles = new Set((area.shelters || []).filter((sh) => sh.isEffective === true).map((sh) => sh.juvenileId));
    for (const pj of (area.planted || [])) {
      const world = worldXZFromMap(area, pj.u, pj.v);
      const groundY = sampleY(world.xM, world.zM);
      const h = Math.max(0.6, Number.isFinite(pj.heightM) ? pj.heightM : 0.6);
      const st = styleForSpecies(pj.speciesId);
      const saplingKey = regenPack ? WORKSHOP_SAPLING_MODEL[canonicalSpeciesId(pj.speciesId)] || null : null;
      const hEngine = Number.isFinite(pj.heightM) && pj.heightM > 0 ? pj.heightM : 0.6;
      const inside = activeShelterJuveniles.has(pj.juvenileId);
      const saplingBaseY = saplingKey ? displayHeightAt(world.xM, world.zM) : groundY;
      if (saplingKey) {
        // Workshop sapling: uniform scale = engine heightM / 1.5 m (manifest), base at the displayed ground.
        const s = hEngine / WORKSHOP_RULES.saplingModelHeightM;
        const dy = saplingBaseY;
        assetPos.set(world.xM, dy, sceneZFromWorldZ(world.zM));
        assetQuat.setFromAxisAngle(UP, hashUnit(visualHash(String(pj.juvenileId)), 0, 1, 31) * TWO_PI);
        assetScale.setScalar(s);
        wsSaplings.push({ modelKey: saplingKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
        workshop.regen.saplings[saplingKey] = (workshop.regen.saplings[saplingKey] || 0) + 1;
        if (inside) workshop.regen.saplingsInsideActiveShelter += 1;
        sample(workshop.samples.saplings, { areaId: aid, juvenileId: pj.juvenileId, speciesId: canonicalSpeciesId(pj.speciesId), modelKey: saplingKey,
          xM: world.xM, zM: world.zM, groundY: round4(dy), heightM: hEngine, scale: round4(s), topY: round4(dy + hEngine), insideActiveShelter: inside });
      } else if (!waitingForRegen) {
        if (regenPack) workshop.regen.saplingFallback += 1;
        saplings.push({
          x: world.xM,
          y: groundY,
          z: sceneZFromWorldZ(world.zM),
          r: Math.max(0.28, h * 0.35),
          h,
          colorHex: st.crownHex,
        });
      }
      // Pick the visible stem and active tube together without adding pick meshes.
      const shelterTopY = inside
        ? (regenPack ? displayHeightAt(world.xM, world.zM) : groundY) + SHELTER_TUBE_HEIGHT_M
        : saplingBaseY;
      plantedPickStems.push({
        areaId: aid, juvenileId: pj.juvenileId, u: pj.u, v: pj.v, xM: world.xM, zM: world.zM,
        elevationM: saplingBaseY, topY: Math.max(saplingBaseY + (saplingKey ? hEngine : h), shelterTopY),
      });
      plantedById.set(pj.juvenileId, pj);
      juvenilePoints.push({ kind: 'planted', id: pj.juvenileId, xM: world.xM, zM: world.zM });
      staticMg.planted += 1;
      staticPlantedMeta.set(aid + '\u0000' + pj.juvenileId, {
        areaId: aid, juvenileId: pj.juvenileId, xM: world.xM, zM: world.zM, groundY, shear: shearAt(world.xM, world.zM),
      });
    }
    // Natural local-seed recruits are genuine Core individuals: drawn at their authoritative position and height, never hidden.
    for (const r of [...(area.pineRecruits || []).map((x) => ({ ...x, speciesId: 'scots-pine' })), ...(area.nativeRecruits || [])]) {
      if (!Number.isFinite(r.u) || !Number.isFinite(r.v)) continue;
      const world = worldXZFromMap(area, r.u, r.v);
      const h = Math.max(0.15, Number.isFinite(r.heightM) ? r.heightM : 0.15);
      // Workshop seedling cluster: Scots pine recruits and conifer native recruits -> conifer cluster, broadleaf native
      // recruits -> broadleaf cluster; unknown species keep the procedural marker.
      const recruitStyle = SPECIES_STYLE[r.speciesId];
      const clusterGroup = regenPack && recruitStyle ? recruitStyle.form : null;
      if (clusterGroup === 'conifer' || clusterGroup === 'broadleaf') {
        const modelKey = 'seedling-cluster-' + clusterGroup;
        const ref = regenPack.modelFor(modelKey).reference;
        const hEngine = Number.isFinite(r.heightM) && r.heightM > 0 ? r.heightM : 0.15;
        const s = workshopSeedlingScale(ref, hEngine);
        if (s !== hEngine / ref.modelHeightM) workshop.regen.seedlingScaleClamped += 1;
        const dy = displayHeightAt(world.xM, world.zM);
        assetPos.set(world.xM, dy, sceneZFromWorldZ(world.zM));
        assetQuat.setFromAxisAngle(UP, hashUnit(visualHash(String(r.recruitId)), 0, 1, 37) * TWO_PI);
        assetScale.setScalar(s);
        wsSeedlings.push({ modelKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
        workshop.regen.seedlings[clusterGroup] += 1;
        sample(workshop.samples.seedlings, { areaId: aid, recruitId: r.recruitId, speciesId: r.speciesId, modelKey, xM: world.xM, zM: world.zM,
          groundY: round4(dy), heightM: hEngine, scale: round4(s) });
      } else if (!waitingForRegen) {
        if (regenPack) workshop.regen.seedlingFallback += 1;
        saplings.push({ x: world.xM, y: sampleY(world.xM, world.zM), z: sceneZFromWorldZ(world.zM), r: Math.max(0.12, h * 0.32), h,
          colorHex: styleForSpecies(r.speciesId).crownHex });
      }
      juvenilePoints.push({ kind: 'recruit', id: r.recruitId, xM: world.xM, zM: world.zM });
      staticMg.recruits += 1;
    }

    // MG-10 tree shelters: position and active/expired state exactly as supplied (isEffective). Expiry is never computed
    // here; a shelter is drawn only where the engine lists one.
    for (const sh of (area.shelters || [])) {
      if (waitingForRegen) continue;
      if (!Number.isFinite(sh.u) || !Number.isFinite(sh.v)) continue;
      const world = worldXZFromMap(area, sh.u, sh.v);
      const groundY = sampleY(world.xM, world.zM);
      const sz = sceneZFromWorldZ(world.zM);
      const effective = sh.isEffective === true;
      const hv = visualHash(sh.shelterId || aid + ':' + world.xM + ':' + world.zM);
      // The planted sapling is drawn as a cone from the ground (see above). So that the shelter stays readable around it,
      // the tube is sized to clear the cone at its rim height; with no sapling record the plain tube size is used.
      const pj = plantedById.get(sh.juvenileId) || null;
      const saplingH = pj ? Math.max(0.6, Number.isFinite(pj.heightM) ? pj.heightM : 0.6) : 0;
      const coneBase = pj ? 0.75 * Math.max(0.28, saplingH * 0.35) : 0;
      const coneRadiusAt = (y) => (saplingH > y ? coneBase * (1 - y / saplingH) : 0);
      if (regenPack) {
        // Workshop shelter: active / expired strictly from the engine isEffective; fixed product size (no scale), tube
        // centre at the planted position, display-hash yaw. The expired asset already shows the split, leaning tube.
        const modelKey = effective ? 'tree-shelter-active' : 'tree-shelter-expired';
        const dy = displayHeightAt(world.xM, world.zM);
        assetPos.set(world.xM, dy, sz);
        assetQuat.setFromAxisAngle(UP, hashUnit(hv, 0, 1, 41) * TWO_PI);
        assetScale.setScalar(1);
        wsShelters.push({ modelKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
        workshop.regen.shelters[effective ? 'active' : 'expired'] += 1;
        sample(workshop.samples.shelters, { areaId: aid, shelterId: sh.shelterId, juvenileId: sh.juvenileId, isEffective: effective, modelKey,
          xM: world.xM, zM: world.zM, groundY: round4(dy) });
        if (!effective) {
          // Existing expired-state cues kept: the dark ground X and the screen-facing "X Expired" symbol.
          const xR = Math.max(0.6, coneBase * 2.2);
          xMarks.push({ x: world.xM, y: groundY + 0.05, z: sz, r: xR, shear: shearAt(world.xM, world.zM) });
          staticBillboards.push({ tile: 'shelter:expired', kind: 'shelter-expired', priority: 60, areaId: aid, treeId: null, shelterId: sh.shelterId,
            anchorKey: aid + '\u0000shelter:' + (sh.shelterId || hv), x: world.xM, y: groundY + 0.15, z: sz, footprintM: xR });
        }
      } else if (effective) {
        const tubeR = Math.max(SHELTER_TUBE_RADIUS_M, coneRadiusAt(SHELTER_TUBE_HEIGHT_M) * 1.15);
        shelterTubes.push({ x: world.xM, y: groundY, z: sz, r: tubeR, h: SHELTER_TUBE_HEIGHT_M, tilt: 0, yaw: 0 });
        stakes.push({ x: world.xM + Math.max(tubeR, coneBase) + 0.06, y: groundY, z: sz, r: 0.022, h: SHELTER_TUBE_HEIGHT_M + 0.12, tilt: 0, yaw: 0 });
      } else {
        // Expired: by then the sapling has outgrown the tube, so nothing of the shelter is drawn inside its cone. The torn,
        // weathered tube has fallen outward and lies on the ground just outside the cone base, between two arms of a dark
        // ground X that reaches well beyond the cone. It falls toward scene +Z (the near side in the default view, where a
        // tall cone cannot hide it; display jitter only) and the stake leans out sideways (+X). A crisp screen-facing
        // "X Expired" symbol beside the footprint (MG-11 placement, keyed to this shelter) carries the state by shape, so it
        // reads in greyscale and next to a fully grown sapling (the active tube is pale, upright and has no symbol).
        const yaw = ((hv % 21) - 10) * 0.02;
        const tubeR = SHELTER_TUBE_RADIUS_M * 1.05;
        const tilt = 1.25; // fallen, propped a little off the ground by its torn rim
        const out = coneBase + 0.06 + tubeR;
        const tubeX = world.xM + out * Math.sin(yaw);
        const tubeWorldZ = world.zM - out * Math.cos(yaw); // scene z = -world z
        brokenTubes.push({ x: tubeX, y: sampleY(tubeX, tubeWorldZ) + tubeR * Math.sin(tilt), z: sceneZFromWorldZ(tubeWorldZ), r: tubeR,
          h: SHELTER_BROKEN_HEIGHT_M, tilt, yaw });
        const stakeOut = coneBase + 0.1;
        const stakeX = world.xM + stakeOut * Math.cos(yaw);
        const stakeWorldZ = world.zM + stakeOut * Math.sin(yaw);
        stakes.push({ x: stakeX, y: sampleY(stakeX, stakeWorldZ), z: sceneZFromWorldZ(stakeWorldZ), r: 0.022, h: SHELTER_TUBE_HEIGHT_M, tilt: 0.35, yaw: yaw + Math.PI / 2 });
        const xR = Math.max(0.6, coneBase * 2.2);
        xMarks.push({ x: world.xM, y: groundY + 0.05, z: sz, r: xR, shear: shearAt(world.xM, world.zM) });
        staticBillboards.push({ tile: 'shelter:expired', kind: 'shelter-expired', priority: 60, areaId: aid, treeId: null, shelterId: sh.shelterId,
          anchorKey: aid + '\u0000shelter:' + (sh.shelterId || hv), x: world.xM, y: groundY + 0.15, z: sz, footprintM: xR });
      }
      staticMg.shelters.push({ shelterId: sh.shelterId, juvenileId: sh.juvenileId, effective, expiryYear: sh.expiryYear, xM: world.xM, zM: world.zM,
        groundY, saplingHeightM: pj && Number.isFinite(pj.heightM) ? pj.heightM : null, symbol: effective ? null : 'shelter:expired' });
    }

    // MG-09 Spot Clear. Executed patches: bare-soil disk at the supplied centre and radius. Orders: supplied centre with the
    // frame's preview radius; pending dashed amber, approved solid pale blue (same distinction as every other order).
    for (const p of (area.spotPatches || [])) {
      if (!Number.isFinite(p.u) || !Number.isFinite(p.v) || !(p.radiusM > 0)) continue;
      const world = worldXZFromMap(area, p.u, p.v);
      const groundY = sampleY(world.xM, world.zM);
      const sz = sceneZFromWorldZ(world.zM);
      soilDisks.push({ x: world.xM, y: groundY + 0.045, z: sz, r: p.radiusM, shear: shearAt(world.xM, world.zM) });
      soilRims.push({ x: world.xM, y: groundY + 0.05, z: sz, r: p.radiusM, shear: shearAt(world.xM, world.zM) });
      staticMg.spot.patches.push({ areaId: aid, patchId: p.patchId, xM: world.xM, zM: world.zM, radiusM: p.radiusM });
    }
    for (const o of (area.spotOrders || [])) {
      if (!Number.isFinite(o.u) || !Number.isFinite(o.v)) continue;
      const world = worldXZFromMap(area, o.u, o.v);
      const groundY = sampleY(world.xM, world.zM);
      const r = frame.spotPreviewRadiusM;
      const rec = { x: world.xM, y: groundY + 0.06, z: sceneZFromWorldZ(world.zM), r, shear: shearAt(world.xM, world.zM) };
      if (o.stateTag === 'Approved') staticSpotSolidRings.push({ ...rec, colorHex: MG_COLOURS.approvedBlue });
      else if (o.stateTag === 'Pending') staticSpotDashedRings.push({ ...rec, colorHex: MG_COLOURS.pendingAmber });
      else continue;
      staticMg.spot.orders.push({ areaId: aid, orderId: o.orderId, state: o.stateTag, xM: world.xM, zM: world.zM, radiusM: r });
    }
    // Presentation check only (no ecology): a genuine juvenile inside an executed Spot Clear patch is drawn as it is and
    // listed here so a contradicting payload is reported, never concealed.
    for (const p of staticMg.spot.patches) {
      if (p.areaId !== aid) continue;
      for (const j of juvenilePoints) {
        const d = Math.hypot(j.xM - p.xM, j.zM - p.zM);
        if (d < p.radiusM) staticMg.spot.seedlingConflicts.push({ areaId: aid, patchId: p.patchId, juvenileKind: j.kind, juvenileId: j.id, distanceM: Number(d.toFixed(4)) });
      }
    }

    // MG-09 full-cell ClearUndergrowth orders: the supplied 2.5 m cell outline (pending dashed, approved solid). Seedlings in
    // the cell are spared by the engine; this is deliberately a cell outline, never a Spot Clear disk.
    for (const c of (area.clearCells || [])) {
      if (!Array.isArray(c.polygon) || c.polygon.length < 3) continue;
      const pts = c.cls === 'clear-cell-approved' ? clearApprovedPts : clearPendingPts;
      for (let i = 0; i < c.polygon.length; i++) {
        const a = c.polygon[i], b = c.polygon[(i + 1) % c.polygon.length];
        const ya = (Number.isFinite(a.elevationM) ? a.elevationM : sampleY(a.xm, a.zm)) + 0.04;
        const yb = (Number.isFinite(b.elevationM) ? b.elevationM : sampleY(b.xm, b.zm)) + 0.04;
        pts.push(a.xm, ya, sceneZFromWorldZ(a.zm), b.xm, yb, sceneZFromWorldZ(b.zm));
      }
      mg.clearCells.push({ areaId: aid, column: c.column, row: c.row, state: c.cls === 'clear-cell-approved' ? 'approved' : 'pending',
        hasSparedSeedlings: Boolean(c.hasSparedSeedlings) });
    }

    // MG-08 supplied moisture: custom 2.5 m class cells and the two-zone site layout, clipped to the
    // rack. Nothing is drawn where the payload supplies no moisture state.
    const tintOf = (spec) => { const c = new Color(spec[0]); return [c.r, c.g, c.b, spec[1]]; };
    for (const cell of (area.customMoistureCells || [])) {
      const spec = MOISTURE_TINTS[cell.moistureClass];
      if (!spec || !Number.isFinite(cell.xm) || !Number.isFinite(cell.zm) || !(cell.sizeM > 0)) continue;
      const rgba = tintOf(spec);
      for (const piece of rectPieces(cell.xm, cell.xm + cell.sizeM, cell.zm, cell.zm + cell.sizeM, 2.5)) {
        pushDrapedPolygon(moistureOut, piece, sampleY, 0.02, rgba, 0);
      }
      mg.moisture.customCells += 1;
    }
    const site = area.moistureSite;
    if (site && Array.isArray(site.zones) && Array.isArray(area.polygon) && area.polygon.length >= 3) {
      const xs = area.polygon.map((p) => p.xm), zs = area.polygon.map((p) => p.zm);
      const minPX = Math.min(...xs), maxPX = Math.max(...xs), minPZ = Math.min(...zs), maxPZ = Math.max(...zs);
      for (const zone of site.zones) {
        const spec = MOISTURE_ZONE_TINTS[zone.moistureClass];
        const x0 = Math.max(minPX, zone.minXM), x1 = Math.min(maxPX, zone.maxXM);
        const z0 = Math.max(minPZ, zone.minZM), z1 = Math.min(maxPZ, zone.maxZM);
        if (!spec || !(x1 > x0) || !(z1 > z0)) continue;
        const rgba = tintOf(spec);
        for (const piece of rectPieces(x0, x1, z0, z1, 5)) pushDrapedPolygon(moistureOut, piece, sampleY, 0.018, rgba, 0);
        mg.moisture.zones += 1;
      }
    }

    // Regeneration lens light overlay (frame.overlay === 'light' only): every engine-supplied light cell is draped on the drawn
    // ground with its own supplied colour and opacity (the same values as the 2D light-cell polygons). Nothing is computed,
    // thresholded or filled in here; a cell with an unreadable colour or opacity is skipped and counted, never guessed. The
    // lift (0.031 m) sits above the supplied moisture tints (0.018 / 0.020 m) so the two never z-fight; draw order agrees.
    if (frame.overlay === 'light') {
      for (const cell of (area.overlayCells || [])) {
        const rgba = lightCellRgba(cell);
        if (!rgba || !Array.isArray(cell.polygon) || cell.polygon.length < 3) { mg.light.skipped += 1; continue; }
        pushDrapedPolygon(lightOut, cell.polygon, sampleY, LIGHT_OVERLAY_LIFT_M, rgba, 0);
        mg.light.cells += 1;
        if (!mg.light.sample) {
          mg.light.sample = { areaId: aid, column: cell.column, row: cell.row, lightIndex: cell.lightIndex, colour: cell.colour,
            opacity: Number(cell.opacity), vertices: cell.polygon.length, firstVertex: { xm: cell.polygon[0].xm, zm: cell.polygon[0].zm } };
        }
      }
    }

    // MG-08 undergrowth: the supplied 2.5 m cells (Undergrowth overlay only), clipped to their real polygons, with the supplied
    // cover as alpha. Bramble and bracken use different patterns as well as different tones.
    if (frame.overlay === 'undergrowth') {
      for (const cell of (area.overlayCells || [])) {
        const bramble = cell.brambleOpacity === null || cell.brambleOpacity === undefined ? NaN : Number(cell.brambleOpacity);
        const bracken = cell.brackenOpacity === null || cell.brackenOpacity === undefined ? NaN : Number(cell.brackenOpacity);
        if (bramble > 0) { pushDrapedPolygon(brambleOut, cell.polygon, sampleY, 0.03, [1, 1, 1, bramble], 1.25); mg.undergrowth.bramble += 1; }
        if (bracken > 0) { pushDrapedPolygon(brackenOut, cell.polygon, sampleY, 0.034, [1, 1, 1, bracken], 1.25); mg.undergrowth.bracken += 1; }
        // Workshop undergrowth patches: ONLY for a supplied cell with supplied cover (> 0), never elsewhere (no cell, no
        // patch; with the overlay off no cells are supplied). Centre = the cell polygon's vertex mean; when both covers are
        // present the two patches sit 0.45 m either side of it along a display-hash direction; scale from the opacity only.
        if (regenPack && Array.isArray(cell.polygon) && cell.polygon.length >= 3 && (bramble > 0 || bracken > 0)) {
          const cx = cell.polygon.reduce((acc, p) => acc + p.xm, 0) / cell.polygon.length;
          const czM = cell.polygon.reduce((acc, p) => acc + p.zm, 0) / cell.polygon.length;
          const ch = visualHash(aid + ':ug:' + cx.toFixed(3) + ':' + czM.toFixed(3));
          const dirA = hashUnit(ch, 0, 1, 43) * TWO_PI;
          const both = bramble > 0 && bracken > 0;
          for (const [kind, opacity, side] of [['bramble', bramble, 0], ['bracken', bracken, 1]]) {
            if (!(opacity > 0)) continue;
            const off = both ? WORKSHOP_RULES.undergrowthPairOffsetM * (side === 0 ? 1 : -1) : 0;
            const px = cx + Math.cos(dirA) * off;
            const pz = czM + Math.sin(dirA) * off;
            const s = workshopUndergrowthScale(opacity);
            const dy = displayHeightAt(px, pz);
            const modelKey = 'undergrowth-' + kind + '-01';
            assetPos.set(px, dy, sceneZFromWorldZ(pz));
            assetQuat.copy(slopeQuatAt(px, pz)).multiply(new Quaternion().setFromAxisAngle(UP, hashUnit(ch, side, 2, 43) * TWO_PI));
            assetScale.setScalar(s);
            wsUndergrowth.push({ modelKey, matrix: assetMatrix.compose(assetPos, assetQuat, assetScale).clone(), shade: 1 });
            workshop.regen.undergrowth[kind] += 1;
            sample(workshop.samples.undergrowth, { areaId: aid, kind, modelKey, cellCentre: [round4(cx), round4(czM)], xM: round4(px), zM: round4(pz),
              groundY: round4(dy), opacity, scale: round4(s), insideCell: pointInPolygonXZ(px, pz, cell.polygon) });
          }
        }
        if (mg.undergrowth.cells.length < 400 && (bramble > 0 || bracken > 0)) {
          mg.undergrowth.cells.push({ areaId: aid, vertices: (cell.polygon || []).length, bramble: bramble > 0 ? bramble : null, bracken: bracken > 0 ? bracken : null,
            centre: cell.polygon && cell.polygon.length ? [cell.polygon.reduce((s, p) => s + p.xm, 0) / cell.polygon.length, cell.polygon.reduce((s, p) => s + p.zm, 0) / cell.polygon.length] : null });
        }
      }
    }

    // MG-07 upright 5 m / 10 m scale along the ACTIVE rack's west edge: store per-area polygon bounds + sampler so
    // updateOverlay can redraw the active rack ruler in place when rack focus switches.
    if (Array.isArray(area.polygon) && area.polygon.length >= 3) {
      const xs = area.polygon.map((p) => p.xm), zs = area.polygon.map((p) => p.zm);
      staticAreaRulers.set(aid, { edgeX: Math.min(...xs), minPZ: Math.min(...zs), maxPZ: Math.max(...zs), sampleY });
    }
  }

  // 3. Emit instanced meshes and attach pick metadata.
  const pos = new Vector3();
  const quat = new Quaternion();
  const scale = new Vector3();
  const yAxis = new Vector3(0, 1, 0);
  const yawQuat = new Quaternion();
  const meshCatalog = [];

  const addMesh = (mesh, name, opts) => {
    if (!mesh) return null;
    mesh.name = name;
    mesh.castShadow = Boolean(opts && opts.cast);
    mesh.receiveShadow = Boolean(opts && opts.receive);
    rootGroup.add(mesh);
    meshCatalog.push({ name, count: mesh.count, material: mesh.material.name || null });
    return mesh;
  };
  const addTreeBatch = (mesh, lookup, name, opts) => {
    if (!addMesh(mesh, name, opts)) return;
    mesh.userData = { hitKind: 'tree', lookup };
    pickableTreeMeshes.push(mesh);
  };
  const uprightYaw = (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.setFromAxisAngle(yAxis, r.yaw || 0);
    m.compose(pos, quat, scale);
  };

  // Invisible pick proxies keep their raycast role (THREE.Raycaster does not skip hidden objects) but are never drawn
  // and cast no shadow; the visible tree is the asset batch.
  const markProxy = (mesh) => {
    if (!mesh) return;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.role = 'pick-proxy';
    const entry = meshCatalog[meshCatalog.length - 1];
    if (entry && entry.name === mesh.name) entry.role = 'pick-proxy';
  };

  for (const [key, records] of trunkGroups) {
    const [kind, proxyTag] = key.split(':');
    const lookup = [];
    const mesh = makeInstanced(primitives.trunkGeometries[kind], primitives.trunkMaterials[kind], records, (r, m) => {
      scale.set(r.d, r.h, r.d);
      uprightYaw(r, m);
    }, lookup);
    addTreeBatch(mesh, lookup, 'trunk:' + key, { cast: !proxyTag, receive: !proxyTag });
    if (proxyTag) markProxy(mesh);
    else if (mesh) proceduralColorBatches.push({ kind: 'trunk', mesh, records });
  }

  for (const [key, records] of crownGroups) {
    const [kind, variantText, proxyTag] = key.split(':');
    const lookup = [];
    const shape = variantText === 'form' ? primitives.geometries.unitFormCrown : primitives.crownGeometries[kind][Number(variantText)];
    const mesh = makeInstanced(shape, primitives.crownMaterials[kind], records, (r, m) => {
      scale.set(r.r, r.sy, r.r);
      uprightYaw(r, m);
    }, lookup);
    addTreeBatch(mesh, lookup, 'crown:' + key, { cast: !proxyTag, receive: !proxyTag });
    if (proxyTag) markProxy(mesh);
    else if (mesh) proceduralColorBatches.push({ kind: 'crown', mesh, records });
  }

  // Asset deadwood: one InstancedMesh per species and primitive (bark / cut end); stumps and snags are solid geometry
  // and stay pickable exactly like the procedural ones they replace; fallen logs stay non-pickable as before.
  const addAssetDeadwood = (records, kind, pickable) => {
    const bySpecies = new Map();
    for (const r of records) {
      if (!bySpecies.has(r.speciesId)) bySpecies.set(r.speciesId, []);
      bySpecies.get(r.speciesId).push(r);
    }
    for (const [sp, list] of bySpecies) {
      const model = assetApi.deadwoodFor(sp, kind);
      for (const p of model.primitives) {
        const lookup = [];
        const mesh = new InstancedMesh(p.geometry, p.material, list.length);
        const color = new Color();
        list.forEach((r, i) => {
          mesh.setMatrixAt(i, r.matrix);
          mesh.setColorAt(i, color.setScalar(r.shade));
          if (pickable) lookup.push(r.pick);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.frustumCulled = false;
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        const name = kind + ':' + sp + ':p' + p.index + ':' + p.node + '/' + p.texture;
        if (pickable) addTreeBatch(mesh, lookup, name, { cast: true, receive: true });
        else addMesh(mesh, name, { cast: true, receive: true });
        mesh.userData.role = 'asset';
        meshCatalog[meshCatalog.length - 1].role = 'asset';
        if (kind === 'snag') assetSnagMeshes.push({ mesh, list });
      }
    }
  };
  if (assetApi) {
    addAssetDeadwood(assetStumps, 'stump-fresh', true);
    addAssetDeadwood(assetSnags, 'snag', true);
    addAssetDeadwood(assetLogs, 'fallen-log', false);
  }
  // Workshop batches: one InstancedMesh per model and primitive, sharing the pack's geometry / materials (never copied).
  // Stumps stay tree pick targets like the stumps they replace; every other workshop prop is display only.
  const addWorkshopBatch = (pack, records, category, opts) => {
    const byModel = new Map();
    for (const r of records) {
      if (!byModel.has(r.modelKey)) byModel.set(r.modelKey, []);
      byModel.get(r.modelKey).push(r);
    }
    for (const modelKey of [...byModel.keys()].sort()) {
      const list = byModel.get(modelKey);
      const model = pack.modelFor(modelKey);
      for (const p of model.primitives) {
        const mesh = new InstancedMesh(p.geometry, p.material, list.length);
        const color = new Color();
        const lookup = [];
        list.forEach((r, i) => {
          mesh.setMatrixAt(i, r.matrix);
          mesh.setColorAt(i, color.setScalar(r.shade));
          if (opts.pickable) lookup.push(r.pick);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.frustumCulled = false;
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        const name = 'workshop-' + category + ':' + modelKey + ':p' + p.index;
        const castShadow = Boolean(opts.cast);
        if (opts.pickable) addTreeBatch(mesh, lookup, name, { cast: castShadow, receive: true });
        else {
          addMesh(mesh, name, { cast: castShadow, receive: opts.receive !== false });
          mesh.raycast = () => {}; // display only: picks reach the trees / ground beneath
        }
        mesh.userData.role = 'asset';
        // Match the original opaque pass order even when workshop materials were created after the trees.
        if (pack.loadedAfterMount && !mesh.material.transparent) mesh.renderOrder = -1;
        mesh.userData.workshop = category;
        meshCatalog[meshCatalog.length - 1].role = 'asset';
      }
    }
  };
  if (deadwoodPack) {
    addWorkshopBatch(deadwoodPack, wsStumps, 'stump', { pickable: true, cast: true });
    addWorkshopBatch(deadwoodPack, wsBrash, 'brash', { cast: false });
    addWorkshopBatch(deadwoodPack, wsLogs, 'log', { cast: true });
  }
  if (regenPack) {
    addWorkshopBatch(regenPack, wsSaplings, 'sapling', { cast: true });
    addWorkshopBatch(regenPack, wsSeedlings, 'seedling', { cast: false });
    addWorkshopBatch(regenPack, wsShelters, 'shelter', { cast: true });
    addWorkshopBatch(regenPack, wsUndergrowth, 'undergrowth', { cast: false });
  }
  const snagLayer = deadwoodPack && wsSnags.length > 0 ? createWorkshopSnagLayer(wsSnags, deadwoodPack, rootGroup, meshCatalog) : null;
  if (snagLayer) for (const mesh of snagLayer.meshes) pickableTreeMeshes.push(mesh);

  const assetLayer = treeAssets && assetTrees.length > 0 ? createAssetTreeLayer(assetTrees, treeAssets, rootGroup, meshCatalog) : null;
  // Opaque pine bark, open oak crown wood and display form wood join the same click and hover list.
  if (assetLayer) for (const mesh of assetLayer.pickMeshes) pickableTreeMeshes.push(mesh);

  const snagLookup = [];
  const snagMesh = makeInstanced(primitives.geometries.unitSnag, primitives.materials.snag, snags, (r, m) => {
    scale.set(r.d, r.h, r.d);
    uprightYaw(r, m);
  }, snagLookup);
  addTreeBatch(snagMesh, snagLookup, 'snag', { cast: true, receive: true });
  if (snagMesh) proceduralColorBatches.push({ kind: 'snag', mesh: snagMesh, records: snags });

  const stumpLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitStumpBody, primitives.materials.stumpBody, stumpBodies, (r, m) => {
    scale.set(r.d, r.h, r.d);
    uprightYaw(r, m);
  }, stumpLookup), stumpLookup, 'stump-body', { cast: true, receive: true });

  const stumpCapLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitStumpCap, primitives.materials.stumpCap, stumpCaps, (r, m) => {
    scale.set(r.d, 1, r.d);
    uprightYaw(r, m);
  }, stumpCapLookup), stumpCapLookup, 'stump-cap', { cast: false, receive: true });

  // V2 deadwood still waiting for its own textures (B1): invisible stump / snag pick proxies, never drawn.
  const stumpProxyLookup = [];
  const stumpProxyMesh = makeInstanced(primitives.geometries.unitStumpBody, primitives.materials.stumpBody, stumpProxies, (r, m) => {
    scale.set(r.d, r.h, r.d);
    uprightYaw(r, m);
  }, stumpProxyLookup);
  addTreeBatch(stumpProxyMesh, stumpProxyLookup, 'stump-body:pick-proxy', { cast: false, receive: false });
  markProxy(stumpProxyMesh);
  const snagProxyLookup = [];
  const snagProxyMesh = makeInstanced(primitives.geometries.unitSnag, primitives.materials.snag, snagProxies, (r, m) => {
    scale.set(r.d, r.h, r.d);
    uprightYaw(r, m);
  }, snagProxyLookup);
  addTreeBatch(snagProxyMesh, snagProxyLookup, 'snag:pick-proxy', { cast: false, receive: false });
  markProxy(snagProxyMesh);

  addMesh(makeInstanced(primitives.geometries.unitLog, primitives.materials.log, logs, (r, m) => {
    pos.set(r.x, r.y, r.z);
    yawQuat.setFromAxisAngle(yAxis, r.yaw);
    quat.copy(r.slopeQuat).multiply(yawQuat);
    scale.set(r.len, r.r, r.r);
    m.compose(pos, quat, scale);
  }), 'fallen-log', { cast: true, receive: true });

  addMesh(makeInstanced(primitives.geometries.unitBranch, primitives.materials.branch, branches, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.rad, r.len, r.rad);
    m.compose(pos, r.quat, scale);
  }), 'deadwood-branch', { cast: true, receive: false });

  addMesh(makeInstanced(primitives.geometries.unitSapling, primitives.materials.sapling, saplings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  }), 'sapling', { cast: true, receive: false });

  addMesh(makeInstanced(primitives.geometries.unitContactShadow, primitives.materials.contactShadow, contactShadows, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  }), 'contact-shadow', null);

  // 4. Static ground management graphics meshes (MG-08, MG-09, MG-10). Dynamic selection/mark/overlay meshes
  // (rings, halos, links, brackets, ruler, drafts, billboards, competitor badges) are built in applyOverlayState
  // so select/mark clicks update them in place with 0 full rebuilds and 0 shadow passes.
  const noRaycast = () => {};
  const groundMarker = (r, m) => composeGroundMarker(m, r.x, r.y, r.z, r.r, r.shear, r.insetPx);
  const addGroundTo = (geometry, material, records, name, renderOrder, trackList) => {
    const mesh = addMesh(makeInstanced(geometry, material, records, groundMarker), name, null);
    if (mesh) {
      mesh.renderOrder = renderOrder;
      mesh.raycast = noRaycast;
      if (trackList) trackList.push(mesh);
    }
    return mesh;
  };
  const addGround = (geometry, material, records, name, renderOrder) =>
    addGroundTo(geometry, material, records, name, renderOrder, null);
  const addDrapedTo = (out, material, name, renderOrder, geoList, trackList) => {
    const mesh = drapedMesh(out, material, name, renderOrder, geoList);
    if (mesh) {
      addMesh(mesh, name, null);
      if (trackList) trackList.push(mesh);
    }
    return mesh;
  };
  const addDraped = (out, material, name, renderOrder) =>
    addDrapedTo(out, material, name, renderOrder, dynamicGeometries, null);
  const addLinesTo = (pts, material, name, renderOrder, dashed, geoList, trackList) => {
    if (pts.length < 6) return null; // the material is the mount's (or this build's own), released elsewhere
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pts, 3));
    geoList.push(geo);
    const lines = new LineSegments(geo, material);
    if (dashed) lines.computeLineDistances();
    lines.name = name;
    lines.renderOrder = renderOrder;
    lines.frustumCulled = false;
    lines.raycast = noRaycast;
    rootGroup.add(lines);
    meshCatalog.push({ name, count: pts.length / 6, material: material.name || null, role: 'management' });
    if (trackList) trackList.push(lines);
    return lines;
  };
  const addLines = (pts, material, name, renderOrder, dashed) =>
    addLinesTo(pts, material, name, renderOrder, dashed, dynamicGeometries, null);
  const lineMat = (hex, opacity, dashed, name) => sceneMaterial(`line:${name}:${hex}:${opacity}:${dashed ? 'dashed' : 'solid'}`, () => {
    const m = dashed
      ? new LineDashedMaterial({ color: hex, transparent: true, opacity, depthWrite: false, dashSize: 0.45, gapSize: 0.3 })
      : new LineBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false });
    m.name = name;
    return m;
  });

  addDraped(moistureOut, primitives.materials.moisture, 'mg-moisture', 1);
  addDraped(lightOut, primitives.materials.light, 'mg-light', 2);
  addDraped(brambleOut, primitives.materials.bramble, 'mg-undergrowth-bramble', 2);
  addDraped(brackenOut, primitives.materials.bracken, 'mg-undergrowth-bracken', 2);
  addLines(clearPendingPts, lineMat(MG_COLOURS.pendingAmber, 0.95, true, 'mg-clear-pending'), 'mg-clear-cell-pending', 3, true);
  addLines(clearApprovedPts, lineMat(MG_COLOURS.approvedBlue, 0.95, false, 'mg-clear-approved'), 'mg-clear-cell-approved', 3, false);
  addGround(primitives.geometries.unitSoilDisk, primitives.materials.soilDisk, soilDisks, 'mg-spot-soil', 4);
  addGround(primitives.geometries.unitRing, primitives.materials.soilRim, soilRims, 'mg-spot-rim', 5);
  addGround(primitives.geometries.unitX, primitives.materials.xMark, xMarks, 'mg-shelter-expired-x', 9);

  const uprightTilted = (r, m) => {
    pos.set(r.x, r.y, r.z);
    yawQuat.setFromAxisAngle(yAxis, r.yaw || 0);
    quat.setFromAxisAngle(new Vector3(1, 0, 0), r.tilt || 0).premultiply(yawQuat);
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  };
  const tubeMesh = addMesh(makeInstanced(primitives.geometries.unitTube, primitives.materials.shelterActive, shelterTubes, uprightTilted), 'mg-shelter-active', { cast: false, receive: false });
  if (tubeMesh) tubeMesh.renderOrder = 10;
  addMesh(makeInstanced(primitives.geometries.unitBrokenTube, primitives.materials.shelterExpired, brokenTubes, uprightTilted), 'mg-shelter-expired', { cast: true, receive: false });
  addMesh(makeInstanced(primitives.geometries.unitStake, primitives.materials.stake, stakes, uprightTilted), 'mg-shelter-stake', { cast: true, receive: false });

  // Extraction rack strip, then (repair 6) the stem diagnostics and floor scatter on the finished skins, then the scatter
  // batches. Sitka floor scatter (presentation only): one instanced batch per prop, receives shadow, casts none, never picked.
  if (groundAssets) {
    // Extraction rack strip modules on the Rack 1 / Rack 2 corridor (display only, never picked). Interior heights come from
    // the rack micro-relief (ruts pressed into the floor relief), scaled like the skin; long edges take the skin's heights.
    // West / east racks by geometry (corridor.westAreaId / eastAreaId, repair 6), whatever the order of knownAreaIds.
    const hWest = corridor ? areaHeightAt.get(corridor.westAreaId) : null;
    const hEast = corridor ? areaHeightAt.get(corridor.eastAreaId) : null;
    if (stripPieces.length > 0 && hWest && hEast) {
      const rack = groundAssets.rack;
      const sWest = areaSamplers.get(corridor.westAreaId);
      const sEast = areaSamplers.get(corridor.eastAreaId);
      const west = (x) => x < corridor.centreXM;
      const edgeAt = (x, zM) => (west(x) ? hWest : hEast)(x, zM);
      const interiorAt = (x, zM, xl, zg) => (west(x) ? sWest : sEast).sampleY(x, zM) + GROUND_RELIEF_SCALE *
        sampleHeightmapM(rack.relief, (xl + rack.widthM / 2) / rack.widthM, (zg + rack.lengthM / 2) / rack.lengthM, false) * stemIndex.fadeAt(x, zM);
      // Every other drawn relief skin takes part too (a third rack can border a strip end, repair 6 F-R4-3).
      const otherSkins = [...areaSkins.entries()].filter(([id]) => id !== corridor.westAreaId && id !== corridor.eastAreaId).map(([, sk]) => sk);
      const seams = stripSeamPlan(stripPieces, stripNatives, neighbourSeams, corridor, areaSkins.get(corridor.westAreaId), areaSkins.get(corridor.eastAreaId), otherSkins);
      const builtPieces = [];
      for (let n = 0; n < stripPieces.length; n++) {
        const m = stripPieces[n];
        const module = corridor.modules.find((q) => q.index === m.module);
        // Outline heights: a vertex touching a drawn skin quad takes that skin vertex's stored height (it is one, by the shared
        // grid); a strip-only vertex on a module join takes the northern module's south-row height (the rack relief map does
        // not tile exactly, <= 1.1 mm), so both modules' join rows agree; every other vertex keeps its native height.
        const boundaryHeightAt = (x, zM, xl) => {
          if (seams.skinAdjacent(x, zM)) { const y = seams.skinY(x, zM); return y === null ? edgeAt(x, zM) : y; }
          if (Math.abs(zM - m.z1M) <= 1e-6 && corridor.modules.some((q) => q.index !== m.module && Math.abs(q.z0M - zM) <= 1e-6)) return interiorAt(x, zM, xl, rack.lengthM / 2);
          return null;
        };
        const data = rackPieceGeometryData(rack, corridor.centreXM, module, m, edgeAt, interiorAt, { ...seams.pieces[n], boundaryHeightAt });
        builtPieces.push({ piece: m, data });
        includeTrackSurface(data);
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(data.positions, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(data.uv, 2));
        geo.setIndex(new BufferAttribute(new Uint16Array(data.index), 1));
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        geo.name = 'rack-strip-' + m.label;
        dynamicGeometries.push(geo);
        const mesh = new Mesh(geo, groundAssets.rackMaterial);
        mesh.name = 'rack-strip:' + m.label;
        mesh.receiveShadow = true;
        mesh.raycast = () => {};
        mesh.userData = { role: 'rack-strip', module: m.module, span: m.part };
        rootGroup.add(mesh);
        meshCatalog.push({ name: mesh.name, count: data.triangles, material: 'rack-strip', role: 'ground' });
        groundDiag.rackStrip.modules += 1;
        groundDiag.rackStrip.triangles += data.triangles;
        // The drawn footprint, measured from the vertices this module's triangles actually use (world metres).
        groundDiag.rackStrip.meshRects.push({ label: m.label, module: m.module, span: m.part, ...meshRectXZ(data.positions, data.index) });
      }
      // A skin corner on a strip edge that is not a strip vertex (where a skin's own edge ends on a whole module's end row, see
      // buildReliefSkin tVertices) takes the strip edge's own height there, in every skin, so the edge stays closed.
      // Likewise, where a strip outline vertex has more than one skin drawn beside it (a cut row across the centre line, or
      // where a third rack meets a corridor rack at the strip end), every skin whose height it did not take is set to it: the
      // racks' planes are fitted separately and can differ there (their own skin-to-skin step is unchanged elsewhere).
      // Every skin drawn beside the strip takes part (repair 6). pinSeparationBreaks keeps pinned grid vertices off the moved
      // set where it has room; seamStemPinConflicts is the raw count of pinned grid vertices moved anyway (the seam wins, inside
      // the 2 mm guard). Stem contact does not depend on it: every stem centre is a support vertex (repair 7), never moved here,
      // and the diagnostics after this step report the final centre (stemBaseOverTolerance) and rim (stemRimMaxOffsetM).
      groundDiag.rackStrip.seamSnappedCorners = 0;
      groundDiag.rackStrip.seamJunctionsMatched = 0;
      groundDiag.rackStrip.seamSnapMaxDeltaM = 0; // how far a snapped skin vertex moved (scatter and stem diagnostics run after this)
      groundDiag.rackStrip.seamStemPinConflicts = 0;
      const onOutline = (piece, x, zM) => Math.abs(x - piece.x0M) <= 1e-5 || Math.abs(x - piece.x1M) <= 1e-5 || Math.abs(zM - piece.z0M) <= 1e-5 || Math.abs(zM - piece.z1M) <= 1e-5;
      for (const skin of seams.skins) {
        let snapped = 0;
        const setY = (vertex, y) => {
          if (skin.pinned[vertex]) groundDiag.rackStrip.seamStemPinConflicts += 1;
          groundDiag.rackStrip.seamSnapMaxDeltaM = Math.max(groundDiag.rackStrip.seamSnapMaxDeltaM, Math.abs(y - skin.positions[vertex * 3 + 1]));
          skin.positions[vertex * 3 + 1] = y;
          skin.geometry.getAttribute('position').setY(vertex, y);
          snapped += 1;
        };
        for (const t of skin.tVertices || []) {
          const y = stripOutlineHeightAt(builtPieces, t.x, t.zM, t.axis);
          if (y === null) continue;
          setY(t.vertex, y);
          groundDiag.rackStrip.seamSnappedCorners += 1;
        }
        for (const { piece, data } of builtPieces) {
          for (let i = 0; i < data.vertexCount; i++) {
            const x = data.positions[i * 3], zM = worldZFromSceneZ(data.positions[i * 3 + 2]);
            if (!onOutline(piece, x, zM) || !seams.beside(skin, x, zM)) continue;
            const k = skinVertexIndex(skin, x, zM);
            if (k < 0 || skin.positions[k * 3 + 1] === data.positions[i * 3 + 1]) continue;
            setY(k, data.positions[i * 3 + 1]);
            groundDiag.rackStrip.seamJunctionsMatched += 1;
          }
        }
        if (snapped > 0) {
          skin.geometry.getAttribute('position').needsUpdate = true;
          skin.geometry.computeVertexNormals();
        }
      }
    }
    for (const job of afterSeamJobs) job();
    const sPos = new Vector3();
    const sQuat = new Quaternion();
    const sScale = new Vector3();
    for (const key of [...groundScatter.keys()].sort()) {
      const recs = groundScatter.get(key);
      const prop = groundAssets.props[key];
      const mesh = makeInstanced(prop.geometry, prop.material, recs, (r, m) => {
        sPos.set(r.x, r.y, r.z);
        sQuat.setFromAxisAngle(yAxis, r.yaw);
        sScale.set(r.s, r.s, r.s);
        m.compose(sPos, sQuat, sScale);
      });
      if (addMesh(mesh, 'floor-scatter-' + key, { receive: true })) {
        mesh.userData = { role: 'floor-scatter' };
        mesh.raycast = () => {};
      }
      groundDiag.scatter[key] = recs.length;
      groundDiag.scatterTriangles += recs.length * prop.triangles;
    }
  }
  // Rack strip accounting: eligible (clear) modules, the exact pieces planned after the drawn road took its share, the exact
  // rectangles the road replaced (with areas), and (modules / triangles / meshRects above) what was actually drawn: one mesh
  // per piece, so rackStrip.modules counts drawn pieces.
  const pieceOut = (p) => ({ label: p.label, module: p.module, x0M: Number(p.x0M.toFixed(3)), x1M: Number(p.x1M.toFixed(3)),
    z0M: Number(p.z0M.toFixed(3)), z1M: Number(p.z1M.toFixed(3)), areaM2: Number(((p.x1M - p.x0M) * (p.z1M - p.z0M)).toFixed(3)) });
  Object.assign(groundDiag.rackStrip, {
    eligibleModules: stripPlan.eligibleModules.length,
    eligibleModuleIndices: stripPlan.eligibleModules,
    plannedPieces: stripPieces.map(pieceOut),
    drawnPieces: groundDiag.rackStrip.meshRects.map((r) => r.label),
    replacedRects: stripPlan.replaced,
    eligibleAreaM2: stripPlan.eligibleAreaM2,
    keptAreaM2: stripPlan.keptAreaM2,
    replacedAreaM2: stripPlan.replacedAreaM2,
    droppedSliverAreaM2: stripPlan.droppedSliverAreaM2,
    approximatedCuts: stripPlan.approximatedCuts,
  });
  // corridor.drawnModules / drawnPieces count the strip meshes actually created; eligibleModules keeps the trunk-clear module
  // count before any road replacement.
  groundDiag.corridor = corridor
    ? { ...corridor, eligibleModules: corridor.drawnModules, drawnModules: groundDiag.rackStrip.modules, drawnPieces: groundDiag.rackStrip.modules }
    : corridor;

  // Walking path / gravel road / gravel patches (display only, never picked, never cast shadows). Each vertex follows the
  // floor triangles the viewer sees (areaDrawnSurface: the relief skin, or the plain ground mesh) of the displayed area
  // containing the point, then of the corridor's own area, then of any other area; only off every drawn floor does it fall
  // back to an area's elevation sampler. drawn / drawnOutput report what was actually built (zero while textures are
  // pending or failed, or when no module is eligible); layoutEligible reports what the gates allow.
  const noDrawnOutput = () => ({ modules: { road: 0, path: 0 }, patches: 0, patchRects: [], meshes: [], meshCount: 0, triangles: { road: 0, path: 0, patch: 0, total: 0 } });
  const stripDiag = {
    replacedBy: 'drawn road modules only, by exact covered rectangle; a walking path never removes strip',
    replacedRects: stripPlan.replaced, replacedAreaM2: stripPlan.replacedAreaM2, plannedPieces: stripPieces.length, eligibleModules: stripPlan.eligibleModules.length,
  };
  if (!pathsRoadAssets) {
    const pr = primitives && primitives.pathsRoad;
    groundDiag.pathsRoad = { available: false, drawn: false, state: pr ? pr.state : 'unavailable', error: pr ? pr.error : 'no paths-road assets',
      displayOnly: true, layoutEligible: null, drawnOutput: noDrawnOutput(), strip: stripDiag };
  } else {
    const prDiag = pathsRoadAssets.diagnostics();
    groundDiag.pathsRoad = {
      available: true,
      drawn: false,
      state: pathsRoadAssets.state,
      error: pathsRoadAssets.error,
      displayOnly: true,
      sourceHashes: { manifestSha256: prDiag.source.manifestSha256, sha256SumsSha256: prDiag.source.sha256SumsSha256, files: prDiag.source.files },
      ...pathsRoadLayoutSummary(pathsRoadLayout),
      drawnOutput: noDrawnOutput(),
      textures: prDiag.textures.map((t) => ({ key: t.key, role: t.role, colorSpace: t.colorSpace, decoded: t.decoded })),
      materials: prDiag.materials,
      strip: stripDiag,
      skinHoles: pathsRoadHoles.length,
      skinHoleInsetM: PATHS_ROAD_SKIN_INSET_M,
      terrain: 'the drawn floor triangles (relief skin or plain ground mesh) under each vertex, area sampler only off them; '
        + 'vertex y = drawn floor + GLB local height; a patch sits on its host piece\'s drawn surface + its own local height',
    };
    if (pathsRoadDraw) {
      const terrainAt = (x, zM, fallbackAreaId) => {
        const containing = areas.find((a) => Array.isArray(a.polygon) && a.polygon.length >= 3 && pointInPolygonXZ(x, zM, a.polygon));
        const fallback = areas.find((a) => a.areaId === fallbackAreaId);
        for (const area of [containing, fallback, ...areas]) {
          const surface = area ? areaDrawnSurface.get(area.areaId) : null;
          const y = surface ? surface(x, zM) : null;
          if (y !== null) return y;
        }
        const area = containing || fallback || areas[0];
        const sampler = area ? areaSamplers.get(area.areaId) : null;
        return sampler ? sampler.sampleY(x, zM) : DEFAULT_ELEVATION_M;
      };
      const layer = buildPathsRoadLayer(pathsRoadLayout, pathsRoadAssets, terrainAt, dynamicGeometries);
      includeTrackSurface(layer.buffers.road);
      includeTrackSurface(layer.buffers.path);
      // Playtest fix: the shared-edge corridor between the two plots is the central extraction rack. It keeps the corridor
      // geometry, seams and ground contact built above, but is drawn as rack earth (ground pack overlay: humus / needle
      // litter, two wheel ruts), never with the grey gravel material; gravel is drawn only on the outside access road.
      const rackMesh = layer.meshes.find((m) => m.userData.role === 'paths-road:road');
      groundDiag.pathsRoad.rackSurface = rackMesh
        ? applyRackEarthSurface(rackMesh, pathsRoadLayout.road, corridor, groundAssets, primitives.materials.rackEarthPlain)
        : { surface: 'none', gravel: false, material: null, uvFrame: null, mesh: null, textures: null, triangles: 0 };
      const meshDiag = layer.diag.meshes.map((m) => (m.role === 'paths-road:road' && rackMesh ? { ...m, material: rackMesh.material.name, surface: 'rack-earth' } : m));
      for (const mesh of layer.meshes) {
        rootGroup.add(mesh);
        meshCatalog.push({ name: mesh.name, count: mesh.geometry.index.count / 3, material: mesh.material.name, role: 'ground' });
      }
      groundDiag.pathsRoad.drawnOutput = { modules: layer.diag.modules, patches: layer.diag.patches, patchRects: layer.diag.patchRects,
        meshes: meshDiag, meshCount: layer.meshes.length, triangles: layer.diag.triangles };
      groundDiag.pathsRoad.drawn = layer.meshes.length > 0;
      // Brash feathering along both rack edges (ground pack dead-branch prop), on the drawn floor, clear of stems and of the
      // walking path; its own non-pickable batch so the floor scatter counts stay unchanged.
      const brashProp = groundAssets && rackMesh ? groundAssets.props[RACK_BRASH.prop] : null;
      const pathRects = pathsRoadRects.filter((r) => r.kind === 'path');
      const nearPath = (x, zM, pad) => pathRects.some((r) => pointInRect({ ...r, halfAlong: r.halfAlong + pad, halfAcross: r.halfAcross + pad }, x, zM));
      const brash = brashProp ? rackBrashRecords(pathsRoadLayout.road, (x, zM) => terrainAt(x, zM, pathsRoadLayout.road.areaIds[0]), stemIndex,
        (x, zM, reach) => nearPath(x, zM, reach) || inStrip(x, zM, reach), brashProp) : [];
      const bPos = new Vector3(), bQuat = new Quaternion(), bScale = new Vector3();
      const brashMesh = brash.length ? makeInstanced(brashProp.geometry, brashProp.material, brash, (r, m) => {
        bPos.set(r.x, r.y, r.z);
        bQuat.setFromAxisAngle(UP, r.yaw);
        bScale.set(r.s, r.s, r.s);
        m.compose(bPos, bQuat, bScale);
      }) : null;
      if (brashMesh) {
        brashMesh.name = 'rack-brash';
        brashMesh.receiveShadow = true;
        brashMesh.castShadow = false;
        brashMesh.userData = { role: 'rack-brash', displayOnly: true };
        brashMesh.raycast = () => {};
        rootGroup.add(brashMesh);
        meshCatalog.push({ name: 'rack-brash', count: brash.length, material: brashProp.material.name, role: 'ground' });
      }
      groundDiag.pathsRoad.rackBrash = { prop: brashProp ? RACK_BRASH.prop : null, count: brash.length, bandM: [RACK_BRASH.innerM, RACK_BRASH.outerM],
        perSide: [brash.filter((r) => r.side < 0).length, brash.filter((r) => r.side > 0).length],
        meanInnerShare: brash.length ? Number((brash.filter((r) => r.distanceM < (RACK_BRASH.innerM + RACK_BRASH.outerM) / 2).length / brash.length).toFixed(3)) : null,
        // Brash is scattered beside the drawn (clear) rack modules only: their along-edge intervals.
        drawnRunsM: pathsRoadLayout.road.modules.filter((m) => m.clear).map((m) => [Number(m.s0M.toFixed(3)), Number(m.s1M.toFixed(3))]) };
    }
  }

  const trackHeightAt = createTriangleHeightQuery(trackTriangles);
  for (const trace of traceBorders) trace(trackHeightAt);

  // Custom woodland terrain contours (engine lines and labels), draped on the finished drawn floor exactly as the rack borders
  // are: the drawn track / strip triangles first, then the rack's drawn floor, then the engine ground. Display only; the
  // Contours toggle shows or hides the group without rebuilding anything.
  let terrainContours = null;
  const terrainDiag = { present: Boolean(terrain), groundSubdivisions: terrain ? TERRAIN_GROUND_SUBDIVISIONS : 1, stemBaseMaxGapM: 0, stemBaseChecked: 0 };
  if (terrain) {
    const areaOf = (x, zM) => areas.find((a) => Array.isArray(a.polygon) && pointInPolygonXZ(x, zM, a.polygon)) || null;
    const engineAt = (x, zM) => { const smp = areaSamplers.values().next().value; return smp ? smp.sampleY(x, zM) : DEFAULT_ELEVATION_M; };
    const drapeAt = (x, zM) => {
      const t = trackHeightAt(x, zM);
      if (t !== null && t !== undefined) return t;
      const a = areaOf(x, zM);
      const floor = a ? areaDrawnSurface.get(a.areaId) : null;
      const y = floor ? floor(x, zM) : null;
      return y !== null && y !== undefined ? y : engineAt(x, zM);
    };
    // A point is shown when it lies in a shown rack or within 5 cm of one's outline (line ends sit exactly on the boundary).
    const nearOutline = (polygon, x, zM, tol) => polygon.some((p, i) => {
      const q = polygon[(i + 1) % polygon.length];
      const dx = q.xm - p.xm, dz = q.zm - p.zm, len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - p.xm) * dx + (zM - p.zm) * dz) / len2)) : 0;
      return Math.hypot(x - (p.xm + dx * t), zM - (p.zm + dz * t)) <= tol;
    });
    const keepAt = (x, zM) => areas.some((a) => Array.isArray(a.polygon) && a.polygon.length >= 3 &&
      (pointInPolygonXZ(x, zM, a.polygon) || nearOutline(a.polygon, x, zM, 0.05)));
    terrainContours = buildTerrainContourLayer(terrain, drapeAt, { createCanvas: primitives && primitives.badgeCanvasFactory, keepAt });
    rootGroup.add(terrainContours.group);
    meshCatalog.push({ name: 'terrain-contours', count: terrainContours.diagnostics.minorLines + terrainContours.diagnostics.majorLines, material: null, role: 'ground' });
    // Trunk seating: the drawn floor at every stem centre against the engine height the trunk stands on.
    for (const area of areas) {
      const floor = areaDrawnSurface.get(area.areaId);
      if (!floor) continue;
      for (const item of (area.items || [])) {
        if (!Number.isFinite(item.xM) || !Number.isFinite(item.zM)) continue;
        const y = floor(item.xM, item.zM);
        if (y === null || y === undefined) continue;
        const engineY = Number.isFinite(item.elevationM) && item.elevationM !== 0 ? item.elevationM : areaSamplers.get(area.areaId).sampleY(item.xM, item.zM);
        terrainDiag.stemBaseChecked += 1;
        terrainDiag.stemBaseMaxGapM = Math.max(terrainDiag.stemBaseMaxGapM, Math.abs(y - engineY));
      }
    }
    terrainDiag.stemBaseMaxGapM = Number(terrainDiag.stemBaseMaxGapM.toFixed(4));
  }

  // Dynamic management overlay builder (P2-B.1): runs once on initial build and in place on select/mark/focus updates,
  // leaving all structural forest/ground/shadow meshes untouched.
  const staticCatalogCount = meshCatalog.length;
  const overlayObjects = [];
  let overlayGeometries = [];
  let overheadObjects = [];
  let billboardLayer = null;
  let competitorBadges = null;
  let countsSnapshot = null;
  let meshesSnapshot = null;
  let overheadSnapshot = null;
  let competitorBadgesSnapshot = null;
  let lastOverlayAreaId = activeAreaId;

  const bySpecies = {};
  for (const s of speciesSummary.values()) bySpecies[s.speciesId] = s.standing;
  const staticCounts = {
    living: livingCount,
    conifers: coniferCount,
    broadleaves: broadleafCount,
    snags: snags.length + assetSnags.length + wsSnags.length,
    stumps: stumpBodies.length + assetStumps.length + wsStumps.length,
    fallenLogs: logs.length + assetLogs.length + wsLogs.length,
    // Workshop packs (deadwood / regen): instances drawn from the generated DEADWOOD / REGEN blocks.
    workshopStumps: wsStumps.length,
    brashMats: wsBrash.length,
    workshopSnags: wsSnags.length,
    workshopLogs: wsLogs.length,
    workshopSaplings: wsSaplings.length,
    seedlingClusters: wsSeedlings.length,
    workshopShelters: wsShelters.length,
    undergrowthPatches: wsUndergrowth.length,
    // Procedural branch stubs only (fallback species); the snag / log assets model their own branches.
    deadwoodBranches: branches.length,
    assetTrees: assetTrees.length,
    assetStumps: assetStumps.length,
    assetSnags: assetSnags.length,
    assetLogs: assetLogs.length,
    // V2 deadwood hidden while its own textures decode (B1): stumps / snags as invisible pick proxies, logs not drawn.
    deadwoodPending: stumpProxies.length + snagProxies.length + hiddenLogs,
    saplings: saplings.length + wsSaplings.length + wsSeedlings.length,
    collars: collars.length,
    shelters: shelterTubes.length + brokenTubes.length + wsShelters.length,
    spotPatches: soilDisks.length,
    contactShadows: contactShadows.length,
    groundAreas: pickableGroundMeshes.length,
    bySpecies: Object.freeze(bySpecies),
  };

  // The world-metre bounds of a built draped mesh, read back from its own vertex positions (x is world x; scene z converts
  // back to world z). Overlays report what was actually drawn with it, never the rectangle they asked for.
  const drapedBoundsM = (mesh) => {
    const posAttr = mesh && mesh.geometry && typeof mesh.geometry.getAttribute === 'function' ? mesh.geometry.getAttribute('position') : null;
    if (!posAttr || posAttr.count === 0) return null;
    let westXM = Infinity, eastXM = -Infinity, southZM = Infinity, northZM = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i), z = worldZFromSceneZ(posAttr.getZ(i));
      if (x < westXM) westXM = x;
      if (x > eastXM) eastXM = x;
      if (z < southZM) southZM = z;
      if (z > northZM) northZM = z;
    }
    return { westXM, eastXM, southZM, northZM };
  };

  function clearDynamicOverlay() {
    overlays.clear();
    if (competitorBadges) {
      if (competitorBadges.mesh) rootGroup.remove(competitorBadges.mesh);
      competitorBadges.dispose();
      competitorBadges = null;
    }
    for (const obj of overlayObjects) {
      if (obj.parent === rootGroup) rootGroup.remove(obj);
      if (obj.isInstancedMesh && typeof obj.dispose === 'function') obj.dispose();
    }
    overlayObjects.length = 0;
    for (const g of overlayGeometries) g.dispose();
    overlayGeometries = [];
    meshCatalog.length = staticCatalogCount;
    overheadObjects = [];
    billboardLayer = null;
  }

  function applyOverlayState(nextFrame, isInitial) {
    if (!isInitial) clearDynamicOverlay();

    const nextAreas = nextFrame && Array.isArray(nextFrame.visibleAreas) && nextFrame.visibleAreas.length > 0
      ? nextFrame.visibleAreas
      : (nextFrame && nextFrame.activeArea ? [nextFrame.activeArea] : areas);
    const nextActiveAreaId = nextFrame ? nextFrame.areaId : null;
    const nextSel = nextFrame && nextFrame.selection ? nextFrame.selection : null;
    const nextDraftSet = new Set(nextFrame && Array.isArray(nextFrame.draftIds) ? nextFrame.draftIds : []);
    const nextFocusIds = nextFrame && nextFrame.competition
      ? new Set([nextFrame.competition.targetTreeId, ...(nextFrame.competition.topFive || []).map((n) => n.treeId)])
      : null;
    const nextCompShadeIds = nextFrame && nextFrame.competition
      ? new Set((nextFrame.competition.topFive || []).map((n) => n.treeId))
      : null;

    // Swap focused / neighbour rack materials in place when rack focus changes among already-loaded racks.
    if (!isInitial && nextActiveAreaId !== lastOverlayAreaId) {
      for (const [aid, ft] of areaFocusTargets) {
        const isFocused = aid === nextActiveAreaId;
        if (ft.groundMesh) {
          ft.groundMesh.material = sceneMaterial(`ground:${isFocused ? 'focused' : 'neighbour'}:${textureKey(ft.groundMap)}`, () => {
            const m = new MeshLambertMaterial({
              color: isFocused ? 0xffffff : 0xa9b0a6,
              map: ft.groundMap,
              vertexColors: true,
              side: DoubleSide,
            });
            if (!ft.groundMap) m.color.multiply(new Color(0x4a5a34));
            return m;
          });
        }
        if (ft.skinMesh) {
          ft.skinMesh.material = sceneMaterial(`ground-relief:${isFocused ? 'focused' : 'neighbour'}:${textureKey(ft.groundMap)}:${textureKey(ft.skinMossTexture)}`,
            () => groundSkinMaterial(ft.groundMap, ft.skinMossTexture, isFocused));
        }
        if (ft.borderLine) {
          ft.borderLine.material = sceneMaterial(isFocused ? 'rack-border:focused' : 'rack-border:neighbour', () => {
            const m = new LineBasicMaterial({ color: isFocused ? 0xe6eef4 : 0xa9bccb, transparent: true, opacity: isFocused ? 0.7 : 0.38, depthTest: true, depthWrite: false });
            m.name = isFocused ? 'mg-rack-border-active' : 'mg-rack-border';
            return m;
          });
        }
      }
    }
    lastOverlayAreaId = nextActiveAreaId;

    // MG-03 competition gate: links and badges appear only for the selected Crop Tree in the active rack in Select Tree mode.
    // MG-03: links appear only for the selected tree when it is a Crop Tree in the active rack and the engine report targets
    // it, in Select Tree mode. The competitor list is the engine's (frame.competition.topFive); nothing is searched or ranked.
    let nextComp = null;
    if (nextFrame && nextFrame.competition && nextFrame.mapMode === 'tree' && nextSel && nextSel.kind === 'tree' &&
      nextSel.areaId === nextActiveAreaId && nextFrame.competition.targetTreeId === nextSel.id) {
      const activeFrameArea = nextAreas.find((a) => a.areaId === nextActiveAreaId);
      const target = activeFrameArea ? (activeFrameArea.items || []).find((it) => it.treeId === nextSel.id) : null;
      if (target && target.isCrop) nextComp = nextFrame.competition;
    }
    // Playtest fix: ranked competitor badges (competitor-badges.js) use exactly the MG-03 competitor gate above (selected Crop
    // Tree in the active rack, Select Tree mode, engine report targeting it), so a badge is drawn only where its competitor ring
    // and connector are drawn; an ordinary selected reference shows none. Anchors only: the numbers are the engine's order.
    const nextCompIds = nextComp ? new Set((nextComp.topFive || []).map((entry) => entry.treeId)) : null;

    const haloKeyOf = (c) => c.areaId + '\u0000' + c.treeId;
    const nextCropCandKeys = new Set((nextFrame && nextFrame.candidateHalos ? nextFrame.candidateHalos.crop : []).map(haloKeyOf));
    const nextHabCandKeys = new Set((nextFrame && nextFrame.candidateHalos ? nextFrame.candidateHalos.habitat : []).map(haloKeyOf));

    const nextItemsByKey = new Map();
    for (const area of nextAreas) {
      for (const item of (area.items || [])) {
        nextItemsByKey.set(area.areaId + '\u0000' + item.treeId, item);
      }
    }

    const selectionShade = {
      focal: null, competitors: [], dimmedOthers: 0,
      focalShade: SELECTION_FOCAL_SHADE, competitorShade: SELECTION_COMPETITOR_SHADE,
      competitorWarmth: SELECTION_COMPETITOR_WARMTH, otherDim: SELECTION_OTHER_DIM,
    };

    // Update living tree and snag instance colors in place (on initial build we still populate selectionShade diagnostics).
    const shadeColor = new Color();
    for (const area of nextAreas) {
      const aid = area.areaId;
      for (const item of (area.items || [])) {
        if (item.status === 'Felled' || item.status === 'NaturalDead') continue;
        const isSel = Boolean(nextSel && nextSel.kind === 'tree' && nextSel.areaId === aid && nextSel.id === item.treeId);
        const dim = nextFocusIds && aid === nextActiveAreaId && !nextFocusIds.has(item.treeId) ? SELECTION_OTHER_DIM : 1.0;
        const shadeTier = isSel ? 'focal'
          : nextCompShadeIds && aid === nextActiveAreaId && nextCompShadeIds.has(item.treeId) ? 'competitor' : 'other';
        const crownShade = shadeTier === 'focal' ? SELECTION_FOCAL_SHADE : shadeTier === 'competitor' ? SELECTION_COMPETITOR_SHADE : dim;
        if (shadeTier === 'focal' || shadeTier === 'competitor') {
          const meta = staticTreeMeta.get(aid + '\u0000' + item.treeId);
          if (!meta || !meta.baseTint) continue;
          const sh = computeLivingShading(item, aid, nextActiveAreaId, isSel, nextFocusIds, nextCompShadeIds, meta.baseTint);
          if (shadeTier === 'focal') selectionShade.focal = { areaId: aid, treeId: item.treeId, shade: sh.crownShade, tint: sh.tint.slice() };
          else selectionShade.competitors.push({ areaId: aid, treeId: item.treeId, shade: sh.crownShade, tint: sh.tint.slice() });
        } else if (crownShade !== 1) {
          selectionShade.dimmedOthers += 1;
        }
      }
    }

    if (!isInitial) {
      if (assetLayer) {
        for (const rec of assetTrees) {
          const item = nextItemsByKey.get(rec.areaId + '\u0000' + rec.treeId);
          if (!item) continue;
          const isSel = Boolean(nextSel && nextSel.kind === 'tree' && nextSel.areaId === rec.areaId && nextSel.id === rec.treeId);
          const sh = computeLivingShading(item, rec.areaId, nextActiveAreaId, isSel, nextFocusIds, nextCompShadeIds, rec.baseTint);
          rec.barkColor = sh.barkColor;
          rec.foliageColor = sh.foliageColor;
        }
        assetLayer.updateColors();
      }
      for (const batch of proceduralColorBatches) {
        const { kind, mesh, records } = batch;
        for (let i = 0; i < records.length; i++) {
          const rec = records[i];
          const pk = rec.pick;
          const item = pk ? nextItemsByKey.get(pk.areaId + '\u0000' + pk.treeId) : null;
          if (!item) continue;
          if (kind === 'snag') {
            const dim = nextFocusIds && pk.areaId === nextActiveAreaId && !nextFocusIds.has(pk.treeId) ? SELECTION_OTHER_DIM : 1.0;
            shadeColor.setHex(rec.colorHex);
            if (dim !== 1) shadeColor.multiplyScalar(dim);
            mesh.setColorAt(i, shadeColor);
          } else {
            const isSel = Boolean(nextSel && nextSel.kind === 'tree' && nextSel.areaId === pk.areaId && nextSel.id === pk.treeId);
            const sh = computeLivingShading(item, pk.areaId, nextActiveAreaId, isSel, nextFocusIds, nextCompShadeIds, rec.baseTint || [1, 1, 1]);
            if (kind === 'crown') shadeColor.setRGB(sh.tint[0], sh.tint[1], sh.tint[2]);
            else shadeColor.setHex(rec.colorHex);
            if (sh.crownShade !== 1) shadeColor.multiplyScalar(sh.crownShade);
            mesh.setColorAt(i, shadeColor);
          }
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      if (snagLayer) {
        for (const rec of wsSnags) {
          const pk = rec.pick;
          const dim = nextFocusIds && pk.areaId === nextActiveAreaId && !nextFocusIds.has(pk.treeId) ? SELECTION_OTHER_DIM : 1.0;
          rec.shade = rec.baseShade * dim;
        }
        snagLayer.updateColors();
      }
      for (const { mesh, list } of assetSnagMeshes) {
        for (let i = 0; i < list.length; i++) {
          const rec = list[i];
          const pk = rec.pick;
          const dim = nextFocusIds && pk.areaId === nextActiveAreaId && !nextFocusIds.has(pk.treeId) ? SELECTION_OTHER_DIM : 1.0;
          rec.shade = rec.baseShade * dim;
          mesh.setColorAt(i, shadeColor.setScalar(rec.shade));
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }

    const solidRings = staticSpotSolidRings.slice();
    const dashedRings = staticSpotDashedRings.slice();
    const dottedRings = [];
    const brackets = [];
    const cropRingsSoft = [];
    const cropRingsSelected = [];
    // Candidate filter halos and retained Habitat Tree rings (keys are rack + tree ID, as everywhere else here).
    const candidateCropHalos = [];
    const candidateHabitatHalos = [];
    const habitatRings = [];
    // Canopy-height (overhead) tree-level rings and brackets: horizontal, above the crown apex, depth-tested (no depth writes), never picked.
    const solidRingsTop = [];
    const dashedRingsTop = [];
    const dottedRingsTop = [];
    const bracketsTop = [];
    const rulerPts = [];
    const billboards = staticBillboards.slice();
    const overlayAnchors = [];
    // Standing snags (engine status NaturalDead, still standing) for overlay plug-ins, with the same fields as overlayAnchors.
    const overlaySnagAnchors = [];
    const competitorPoints = new Map();
    const badgeAnchors = new Map();
    let targetPoint = null;

    const nextMg = {
      crop: [], workRings: [], brackets: null, spacingRing: null, competitorLinks: [], competitors: [], ruler: null,
      selectionShade,
      canopy: { clearanceM: OVERHEAD_CLEARANCE_M, spacingRingClearanceM: SPACING_RING_CLEARANCE_M, missingHeight: staticMg.canopyMissingHeight },
      undergrowth: staticMg.undergrowth, moisture: staticMg.moisture, clearCells: staticMg.clearCells,
      light: staticMg.light, spot: { ...staticMg.spot, draft: null }, shelters: staticMg.shelters,
      recruits: staticMg.recruits, planted: staticMg.planted, candidates: { crop: [], habitat: [] }, habitat: [],
      extendPreview: { crop: [], habitat: [], removal: [] },
    };

    for (const area of nextAreas) {
      const aid = area.areaId;
      for (const item of (area.items || [])) {
        const anchorKey = aid + '\u0000' + item.treeId;
        const meta = staticTreeMeta.get(anchorKey);
        if (!meta) continue;
        const isSelected = Boolean(nextSel && nextSel.kind === 'tree' && nextSel.areaId === aid && nextSel.id === item.treeId);
        const isDraft = Boolean(aid === nextActiveAreaId && nextDraftSet.has(item.treeId));
        const isStandingLiving = item.status === 'Living' || item.status === 'PendingFell' || item.status === 'ApprovedFell';
        // Tree-level management graphics at canopy height (MG-01, MG-03, MG-04, MG-05; owner Option 1). Each ring, bracket
        // frame and symbol floats OVERHEAD_CLEARANCE_M above the tree's drawn top (pick.topY: groundY + heightM for a standing
        // tree), horizontal and centred on the authoritative tree position. Every ring means "this tree", so its radius is the
        // tree's own crown radius from the engine, never enlarged or given a minimum. What is left of a dead tree has no crown: a
        // standing snag uses the spread of the drawn snag, a stump or fallen tree the same 0.75 m frame as a selected sapling.
        // Small vertical steps keep one tree's stacked marks in a fixed order. Keys are rack + tree ID throughout, so equal tree
        // IDs in different racks never share a mark.
        const { xM, zM, sceneZ, groundY, topY, overheadY, markR, crownRadiusM, isSnag } = meta;

        // A tree's first ring lies on the crown edge; each further one steps RING_STEP_PX inside it.
        let ringLines = 0;
        const nextInsetPx = (lines = 1) => { const px = ringLines * RING_STEP_PX; ringLines += lines; return px; };
        const yCropRing = overheadY + 0.02;
        const yCompetitor = overheadY + 0.03;
        const yFellRing = overheadY + 0.04;
        const yPruneRing = overheadY + 0.05;
        const yBrackets = overheadY + 0.06;
        // How far a badge keeps from the stem. It is not a ring: its small minimum keeps a badge off a narrow young crown.
        const symbolClearM = Math.max(crownRadiusM * 1.02, 1.05) * 1.12;
        const symbol = (tile, kind, priority) => billboards.push({ tile, kind, priority: isSelected ? priority + 30 : priority, areaId: aid,
          treeId: item.treeId, anchorKey, x: xM, y: overheadY + 0.08, z: sceneZ, footprintM: symbolClearM, overhead: true });
        const workRing = (list, y, colorHex, action, state) => {
          const insetPx = nextInsetPx();
          list.push({ x: xM, y, z: sceneZ, r: markR, insetPx, colorHex, shear: null });
          nextMg.workRings.push({ areaId: aid, treeId: item.treeId, action, state, topY, overheadY: y, radiusM: markR, insetPx });
        };

        if (item.isCrop) {
          // MG-01 retained Crop Tree: a thin double gold ring (stronger when selected) and a compact C, above the crown.
          const insetPx = nextInsetPx(2);
          (isSelected ? cropRingsSelected : cropRingsSoft).push({ x: xM, y: yCropRing, z: sceneZ, r: markR, insetPx, shear: null });
          symbol('crop', 'crop', 50);
          nextMg.crop.push({ areaId: aid, treeId: item.treeId, xM, zM, groundY, topY, overheadY, ringY: yCropRing, ringRadiusM: markR, insetPx,
            ringOpacity: isSelected ? CROP_RING_SELECTED_OPACITY : CROP_RING_SOFT_OPACITY, selected: isSelected });
        }
        // Designated Habitat Tree: a bright green double ring and a compact H, as a Crop Tree has its double gold ring and C.
        // Suggestions carry no letter and one line only: solid amber for a Crop candidate, dashed green for a Habitat candidate
        // (dashed like the Extend Treatment proposals). So a mark and a suggestion differ in shape, not only in colour.
        if (item.isHabitat && isStandingLiving) {
          const insetPx = nextInsetPx(2);
          symbol('habitat', 'habitat', 50);
          habitatRings.push({ x: xM, y: yCropRing, z: sceneZ, r: markR, insetPx, shear: null });
          nextMg.habitat.push({ areaId: aid, treeId: item.treeId, overheadY: yCropRing, radiusM: markR, insetPx });
        }
        if (nextCropCandKeys.has(anchorKey) && isStandingLiving) {
          const insetPx = nextInsetPx();
          candidateCropHalos.push({ x: xM, y: overheadY - 0.01, z: sceneZ, r: markR, insetPx, shear: null });
          nextMg.candidates.crop.push({ areaId: aid, treeId: item.treeId, xM, zM, overheadY, radiusM: markR, insetPx });
        }
        if (nextHabCandKeys.has(anchorKey) && isStandingLiving) {
          const insetPx = nextInsetPx();
          candidateHabitatHalos.push({ x: xM, y: overheadY - 0.005, z: sceneZ, r: markR, insetPx, shear: null });
          nextMg.candidates.habitat.push({ areaId: aid, treeId: item.treeId, xM, zM, overheadY, radiusM: markR, insetPx });
        }
        // MG-05 Work Plan state from the authoritative status / prune plan state only. Pending = dashed amber + clock,
        // approved = solid pale blue + check; the badge word names the action. Executed work has no such status, so its
        // badge disappears with the order (stump / retained tree are drawn from the authoritative state).
        if (item.status === 'PendingFell') {
          workRing(dashedRingsTop, yFellRing, MG_COLOURS.pendingAmber, 'fell', 'pending');
          symbol('fell:pending', 'fell-pending', 70);
        } else if (item.status === 'ApprovedFell') {
          workRing(solidRingsTop, yFellRing, MG_COLOURS.approvedBlue, 'fell', 'approved');
          symbol('fell:approved', 'fell-approved', 80);
        } else if (isDraft && item.status === 'Living') {
          // Local Fell draft (not in the Work Plan yet): dashed ring + "+ Fell".
          workRing(dashedRingsTop, yFellRing + 0.005, MG_COLOURS.draftOrange, 'fell', 'draft');
          symbol('fell:draft', 'fell-draft', 60);
        }
        if (item.prunePlanState === 'PendingPrune' && isStandingLiving) {
          workRing(dashedRingsTop, yPruneRing, MG_COLOURS.pendingAmber, 'prune', 'pending');
          symbol('prune:pending', 'prune-pending', 68);
        } else if (item.prunePlanState === 'ApprovedPrune' && isStandingLiving) {
          workRing(solidRingsTop, yPruneRing, MG_COLOURS.approvedBlue, 'prune', 'approved');
          symbol('prune:approved', 'prune-approved', 78);
        }
        // MG-03 engine-listed competitor of the selected Crop Tree (same rack only).
        if (nextCompIds && aid === nextActiveAreaId && nextCompIds.has(item.treeId) && isStandingLiving) {
          const state = item.status === 'ApprovedFell' ? 'approved' : item.status === 'PendingFell' ? 'pending' : isDraft ? 'draft' : 'competitor';
          if (state === 'competitor') {
            dottedRingsTop.push({ x: xM, y: yCompetitor, z: sceneZ, r: markR, insetPx: nextInsetPx(), colorHex: MG_COLOURS.neutral, shear: null });
          }
          // The connector ends on this competitor's overhead ring (its Fell ring once marked, else the dotted ring).
          const endY = state === 'competitor' ? yCompetitor : yFellRing;
          competitorPoints.set(item.treeId, { x: xM, zM, y: endY, z: sceneZ, state, topY });
          nextMg.competitors.push({ areaId: aid, treeId: item.treeId, state, topY, overheadY: endY, radiusM: state === 'competitor' ? markR : null });
        }
        if (nextComp && aid === nextActiveAreaId && item.treeId === nextComp.targetTreeId) {
          targetPoint = { x: xM, zM, y: yCropRing, z: sceneZ, topY };
        }
        // Competitor badge anchor: the drawn top of this engine-listed competitor; state from the same authoritative inputs as
        // the Competitors panel tick (draft) and the Work Plan rings (pending / approved).
        if (nextCompIds && aid === nextActiveAreaId && nextCompIds.has(item.treeId) && isStandingLiving) {
          const state = item.status === 'ApprovedFell' ? 'approved' : item.status === 'PendingFell' ? 'pending' : isDraft ? 'draft' : 'competitor';
          badgeAnchors.set(item.treeId, { x: xM, topY, z: sceneZ, state });
        }
        if (isSelected) {
          // MG-04 inspected tree: white corner brackets framing the crown from above (a frame, not a ring, so it never reads as
          // a work state). The frame just encloses the crown circle.
          bracketsTop.push({ x: xM, y: yBrackets, z: sceneZ, r: markR, shear: null });
          nextMg.brackets = { areaId: aid, treeId: item.treeId, kind: 'tree', xM, zM, halfSideM: markR, topY, overheadY: yBrackets };
        }
        // Overlay anchors (overlays/registry.js): the Extend Treatment preview, extraction rack preview and snag rings are drawn
        // from these, inside whatever rings the tree already carries.
        const anchor = { areaId: aid, treeId: item.treeId, key: anchorKey, xM, zM, x: xM, z: sceneZ, overheadY, markR,
          insetPx: ringLines * RING_STEP_PX };
        if (isStandingLiving) overlayAnchors.push(anchor);
        else if (isSnag) overlaySnagAnchors.push(anchor);
      }

      for (const pj of (area.planted || [])) {
        if (!pj.isSelected) continue;
        const pm = staticPlantedMeta.get(aid + '\u0000' + pj.juvenileId);
        if (!pm) continue;
        // MG-04 brackets also frame a selected planted sapling.
        brackets.push({ x: pm.xM, y: pm.groundY + 0.12, z: sceneZFromWorldZ(pm.zM), r: 0.75, shear: pm.shear });
        nextMg.brackets = { areaId: aid, juvenileId: pj.juvenileId, kind: 'juvenile', xM: pm.xM, zM: pm.zM, halfSideM: 0.75 };
      }

      if (aid === nextActiveAreaId) {
        // MG-07 upright 5 m / 10 m scale along the ACTIVE rack's west edge (its polygon's minimum engine x), as on the 2D ruler:
        // a tick every 5 m of engine z, a longer tick and a label every 10 m, labelled in engine world metres.
        const ruler = staticAreaRulers.get(aid);
        if (ruler) {
          const { edgeX, minPZ, maxPZ, sampleY } = ruler;
          const majors = [];
          let ticks = 0;
          for (let zM = Math.ceil(minPZ / RULER_STEP_M - 1e-9) * RULER_STEP_M; zM <= maxPZ + 1e-6; zM += RULER_STEP_M) {
            const major = Math.abs(Math.round(zM)) % 10 === 0;
            const len = major ? 1.5 : 0.75;
            const sz = sceneZFromWorldZ(zM);
            rulerPts.push(edgeX, sampleY(edgeX, zM) + 0.05, sz, edgeX - len, sampleY(edgeX - len, zM) + 0.05, sz);
            ticks += 1;
            if (major) {
              const lx = edgeX - 3.2;
              billboards.push({ tile: 'ruler:' + Math.round(zM) + ' m', kind: 'ruler', fixed: true, priority: 200, areaId: aid, treeId: null,
                anchorKey: 'ruler:' + aid + ':' + zM, x: lx, y: sampleY(lx, zM) + 0.05, z: sz, footprintM: 0 });
              majors.push(Math.round(zM));
            }
          }
          nextMg.ruler = { areaId: aid, edgeXM: edgeX, minZM: minPZ, maxZM: maxPZ, ticks, majorLabelsM: majors };
        }
      }
    }

    // Provisional Plant / Spot Clear placement previews at the frame's preview radius (~0.564 m): Plant dashed, Spot Clear
    // dotted, both preview blue (distinct from pending dashed amber and approved solid blue).
    for (const [draft, kind] of [[nextFrame && nextFrame.plantDraft, 'plant'], [nextFrame && nextFrame.spotDraft, 'spot']]) {
      if (!draft || !draft.areaId) continue;
      const area = nextAreas.find((a) => a.areaId === draft.areaId);
      if (!area) continue;
      const world = worldXZFromMap(area, draft.u, draft.v);
      const sampler = areaSamplers.get(area.areaId);
      const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : DEFAULT_ELEVATION_M;
      const rec = { x: world.xM, y: groundY + 0.12, z: sceneZFromWorldZ(world.zM), r: nextFrame.spotPreviewRadiusM || 0.564,
        colorHex: MG_COLOURS.previewBlue,
        shear: sampler && sampler.normalAt ? groundShearOf({ normal: sampler.normalAt(world.xM, world.zM) }) : areaShears.get(area.areaId) };
      if (kind === 'spot') {
        dottedRings.push(rec);
        nextMg.spot.draft = { areaId: area.areaId, xM: world.xM, zM: world.zM, radiusM: rec.r };
      } else {
        dashedRings.push(rec);
      }
    }

    // MG-02 (the dashed 10 m spacing ring and its centre stem above the selected Crop Tree) was removed from the stand view in
    // Wave 2 (2026-12-11, owner): the outer dashed ring round trees cluttered the candidate rings. mg.spacingRing stays null.
    // MG-03 canopy-height connector arcs from the selected Crop Tree's overhead ring to each engine-listed competitor's
    // overhead ring. Along the way the arc rises over every standing living crown it passes above (any tree whose crown
    // radius covers the sample point must be cleared by OVERHEAD_CLEARANCE_M at its apex): presentation geometry only.
    const linkPts = { competitor: [], marked: [], approved: [] };
    if (targetPoint && nextComp) {
      const needAt = (xM, zM) => {
        let need = -Infinity;
        for (const t of livingTops) {
          if (Math.hypot(t.xM - xM, t.zM - zM) <= t.crownRadiusM && t.topY + OVERHEAD_CLEARANCE_M > need) need = t.topY + OVERHEAD_CLEARANCE_M;
        }
        return need;
      };
      for (const entry of (nextComp.topFive || [])) {
        const c = competitorPoints.get(entry.treeId);
        if (!c) continue;
        const bucket = c.state === 'approved' ? 'approved' : c.state === 'competitor' ? 'competitor' : 'marked';
        const n = LINK_ARC_SAMPLES;
        const ts = [], bases = [], needs = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          ts.push(t);
          bases.push(targetPoint.y + (c.y - targetPoint.y) * t);
          needs.push(needAt(targetPoint.x + (c.x - targetPoint.x) * t, targetPoint.zM + (c.zM - targetPoint.zM) * t));
        }
        // Bounded arch over the local crown envelope: the upper concave hull of the endpoints and every interior sample's
        // height floor (the crown it passes over + clearance, or the straight ring-to-ring line), plus a small sin(pi t) rise.
        // The hull never exceeds its highest point, so apexY <= max(y0, y1, highest local need) + LINK_ARC_RISE_M (no spires).
        const floors = ts.map((t, i) => (i === 0 ? targetPoint.y : i === n ? c.y : Math.max(bases[i], needs[i])));
        const hull = upperConcaveHull(ts, floors);
        const ys = ts.map((t, i) => (i === 0 ? targetPoint.y : i === n ? c.y : hull[i] + LINK_ARC_RISE_M * Math.sin(Math.PI * t)));
        let minClearance = Infinity;
        for (let i = 1; i < n; i++) if (Number.isFinite(needs[i])) minClearance = Math.min(minClearance, ys[i] - needs[i] + OVERHEAD_CLEARANCE_M);
        for (let i = 0; i < n; i++) {
          const xa = targetPoint.x + (c.x - targetPoint.x) * ts[i], za = targetPoint.z + (c.z - targetPoint.z) * ts[i];
          const xb = targetPoint.x + (c.x - targetPoint.x) * ts[i + 1], zb = targetPoint.z + (c.z - targetPoint.z) * ts[i + 1];
          linkPts[bucket].push(xa, ys[i], za, xb, ys[i + 1], zb);
        }
        nextMg.competitorLinks.push({ areaId: nextActiveAreaId, targetTreeId: nextComp.targetTreeId, treeId: entry.treeId, state: c.state,
          y0: targetPoint.y, y1: c.y, apexY: Math.max(...ys), minCrownClearanceM: Number.isFinite(minClearance) ? minClearance : null, samples: n + 1 });
      }
    }

    const markOverhead = (obj) => {
      if (!obj) return obj;
      obj.raycast = noRaycast;
      obj.userData = { ...(obj.userData || {}), role: 'management-overhead' };
      overheadObjects.push(obj);
      const entry = meshCatalog[meshCatalog.length - 1];
      if (entry && entry.name === obj.name) entry.role = 'management-overhead';
      return obj;
    };
    // 4. Management graphics meshes (MG-01..MG-10). Ground layers are drawn in a fixed order above the floor (render order
    // 1..9, all depth-tested, no depth writes), then shelters. The canopy-height layers (tree-level rings, brackets, the 10 m
    // ring, its stem and the competitor arcs) follow at render order 30..36, also depth-tested without depth writes (so
    // terrain and nearer crowns hide them), then the billboard symbols
    // (40). Every management object is excluded from raycasting, so a click through a mark still reaches the tree or ground
    // beneath (picking itself only ever tests the tree and ground meshes).
    const addDynGround = (geometry, material, records, name, renderOrder) =>
      addGroundTo(geometry, material, records, name, renderOrder, overlayObjects);
    const addOverhead = (geometry, material, records, name, renderOrder) =>
      markOverhead(addDynGround(geometry, material, records, name, renderOrder));
    const addOverlayOverhead = (geometry, material, records, name, renderOrder) =>
      markOverhead(addGroundTo(geometry, material, records, name, renderOrder, null));
    // Overlay plug-ins (overlays/registry.js), in registry order: the Extend Treatment preview draws one instanced batch per kind on
    // the shared ring geometry and the three shared materials (overlays/extend-treatment-overlay.js).
    // Overlay helper (Scenario 2 extraction racks): flat-coloured rectangles in engine metres draped on the stand floor, split
    // into 2 m pieces that follow each rack's authoritative ground. rects: [{ x0, x1, z0, z1, rgba: [r, g, b, a], liftM }]. One
    // non-pickable mesh per call on the mount's shared vertex-colour material. The rectangles are the caller's; nothing is derived.
    const addDrapedRects = (rects, name, renderOrder) => {
      const out = { positions: [], colors: [], uvs: [] };
      for (const r of Array.isArray(rects) ? rects : []) {
        if (![r.x0, r.x1, r.z0, r.z1, r.liftM].every(Number.isFinite) || !(r.x1 > r.x0) || !(r.z1 > r.z0)) continue;
        for (const piece of rectPieces(r.x0, r.x1, r.z0, r.z1, 2)) {
          const cx = (piece[0].xm + piece[2].xm) / 2, cz = (piece[0].zm + piece[2].zm) / 2;
          const home = areas.find((a) => Array.isArray(a.polygon) && a.polygon.length >= 3 && pointInPolygonXZ(cx, cz, a.polygon));
          const sampler = home ? areaSamplers.get(home.areaId) : null;
          pushDrapedPolygon(out, piece, sampler ? sampler.sampleY : () => DEFAULT_ELEVATION_M, r.liftM, r.rgba, 0);
        }
      }
      const mesh = addDrapedTo(out, primitives.materials.moisture, name, renderOrder, overlayGeometries, null);
      if (mesh) mesh.raycast = noRaycast;
      return mesh;
    };

    // Ground rings that stay on the forest floor: Spot Clear orders and the Plant / Spot Clear placement previews.
    addDynGround(primitives.geometries.unitRing, primitives.materials.markerSolid, solidRings, 'marker-solid', 7);
    addDynGround(primitives.geometries.unitDashedRing, primitives.materials.markerDashed, dashedRings, 'marker-dashed', 7);
    addDynGround(primitives.geometries.unitDottedRing, primitives.materials.markerDotted, dottedRings, 'mg-marker-dotted', 7);
    addLinesTo(rulerPts, lineMat(0xe3ebf1, 0.8, false, 'mg-ruler'), 'mg-ruler-ticks', 8, false, overlayGeometries, overlayObjects);
    addDynGround(primitives.geometries.unitBrackets, primitives.materials.brackets, brackets, 'mg-brackets', 8.5);

    // Canopy-height layers.
    // Candidate rings keep their historical layer names ('...-halo') so diagnostics and drivers still find them.
    addOverhead(primitives.geometries.unitDashedRing, primitives.materials.candidateHabitatHaloTop, candidateHabitatHalos, 'mg-candidate-habitat-halo', 31);
    addOverhead(primitives.geometries.unitCandidateRing, primitives.materials.candidateCropHaloTop, candidateCropHalos, 'mg-candidate-crop-halo', 31);
    overlays.sync({ frame: nextFrame, primitives, anchors: overlayAnchors, snagAnchors: overlaySnagAnchors, addOverhead: addOverlayOverhead, addDrapedRects, drapedBoundsM, management: nextMg });
    addOverhead(primitives.geometries.unitCropRing, primitives.materials.habitatRingTop, habitatRings, 'mg-habitat-ring', 32);
    addOverhead(primitives.geometries.unitCropRing, primitives.materials.cropRingSoftTop, cropRingsSoft, 'mg-crop-ring-soft', 32);
    addOverhead(primitives.geometries.unitCropRing, primitives.materials.cropRingSelectedTop, cropRingsSelected, 'mg-crop-ring-selected', 32);
    addOverhead(primitives.geometries.unitDottedRing, primitives.materials.markerDottedTop, dottedRingsTop, 'mg-overhead-marker-dotted', 33);
    addOverhead(primitives.geometries.unitRing, primitives.materials.markerSolidTop, solidRingsTop, 'mg-overhead-marker-solid', 34);
    addOverhead(primitives.geometries.unitDashedRing, primitives.materials.markerDashedTop, dashedRingsTop, 'mg-overhead-marker-dashed', 34);
    markOverhead(addLinesTo(linkPts.competitor, lineMat(MG_COLOURS.neutral, 0.9, false, 'mg-link-competitor'), 'mg-link-competitor', 35, false, overlayGeometries, overlayObjects));
    markOverhead(addLinesTo(linkPts.marked, lineMat(MG_COLOURS.pendingAmber, 0.95, true, 'mg-link-marked'), 'mg-link-marked', 35, true, overlayGeometries, overlayObjects));
    markOverhead(addLinesTo(linkPts.approved, lineMat(MG_COLOURS.approvedBlue, 0.95, false, 'mg-link-approved'), 'mg-link-approved', 35, false, overlayGeometries, overlayObjects));
    addOverhead(primitives.geometries.unitBrackets, primitives.materials.bracketsTop, bracketsTop, 'mg-overhead-brackets', 36);

    billboardLayer = createBillboardLayer(billboards, occluders, primitives, rootGroup, meshCatalog, overlayGeometries);
    if (billboardLayer && billboardLayer.mesh) overlayObjects.push(billboardLayer.mesh);

    // Ranked competitor badges 1-5 above the competing neighbours' crowns (never picked; disposed with this build).
    // primitives.badgeCanvasFactory is an optional canvas source (Node tests); the browser uses document.createElement.
    competitorBadges = nextComp
      ? createCompetitorBadgeLayer(competitorBadgeRecords(nextComp, badgeAnchors), {
        createCanvas: primitives && primitives.badgeCanvasFactory,
        material: (primitives && primitives.competitorBadgeMaterial) || null,
      })
      : null;
    if (competitorBadges && competitorBadges.mesh) {
      rootGroup.add(competitorBadges.mesh);
      meshCatalog.push({ name: competitorBadges.mesh.name, count: competitorBadges.records.length, material: competitorBadges.mesh.material.name, role: 'management' });
    }
    nextMg.competitorBadges = competitorBadges ? competitorBadges.records.map((r) => ({ rank: r.rank, treeId: r.treeId, targetTreeId: r.targetTreeId, state: r.state,
      y: Number(r.y.toFixed(3)), topY: Number(r.topY.toFixed(3)) })) : [];

    mg = nextMg;
    countsSnapshot = Object.freeze({
      ...staticCounts,
      solidRings: solidRings.length + solidRingsTop.length,
      dashedRings: dashedRings.length + dashedRingsTop.length,
      cropRings: cropRingsSoft.length + cropRingsSelected.length,
      candidateCropHalos: candidateCropHalos.length,
      candidateHabitatHalos: candidateHabitatHalos.length,
      // Overlay plug-in counts (Extend Treatment: extendCropRings / extendHabitatRings / extendRemovalRings).
      ...overlays.counts(),
      habitatRings: habitatRings.length,
      dottedRings: dottedRings.length + dottedRingsTop.length,
      brackets: brackets.length + bracketsTop.length,
      // Canopy-height management objects (meshes / line sets), all non-pickable.
      overheadObjects: overheadObjects.length,
      billboards: billboardLayer ? billboardLayer.count : 0,
    });
    meshesSnapshot = Object.freeze(meshCatalog.slice());
    overheadSnapshot = Object.freeze(overheadObjects.slice());
    competitorBadgesSnapshot = competitorBadges
      ? Object.freeze({ stats: () => competitorBadges.stats(), get disposed() { return competitorBadges.disposed; } })
      : null;
  }

  applyOverlayState(frame, true);

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const bounds = {
    minX, maxX, minZ, maxZ, minY, maxY,
    cx, cy, cz,
    spanX: Math.max(1, maxX - minX),
    spanZ: Math.max(1, maxZ - minZ),
    maxTreeTopY: Number.isFinite(maxTreeTopY) ? maxTreeTopY : maxY,
  };

  const speciesList = Object.freeze([...speciesSummary.values()].map((s) => Object.freeze({
    speciesId: s.speciesId,
    form: s.form,
    crownKind: s.crownKind,
    crownBuilder: s.crownBuilder,
    trunkKind: s.trunkKind,
    trunkBuilder: s.trunkBuilder,
    renderPath: s.renderPath,
    pickProxyCrownBuilder: s.pickProxyCrownBuilder,
    pickProxyTrunkBuilder: s.pickProxyTrunkBuilder,
    foliageHex: s.foliageHex,
    barkHex: s.barkHex,
    // Mean colour of what is drawn: the asset foliage texture for asset species, the baked procedural crown otherwise.
    crownMeanColorHex: s.assetFoliageMeanHex || (primitives.crownCatalog ? primitives.crownCatalog[s.crownKind].meanColorHex : null),
    assetBarkMeanHex: s.assetBarkMeanHex,
    standing: s.standing,
    variantsUsed: [...s.variantsUsed].sort(),
    // The asset art variants actually drawn (for the V2 species these equal the procedural crown variants, as before).
    assetVariantsUsed: s.renderPath === 'asset' ? [...s.assetVariantIndices].sort().map((v) => ASSET_TREE_VARIANTS[v]) : null,
    // Which supplied models an asset species draws: 'trees' (realistic), 'v2' (V2 living fallback) or 'pine'; null otherwise.
    assetSource: s.assetSource,
    // Scots pine only: its own asset readiness ('ready' | 'pending' | 'failed' | 'unavailable').
    ...(s.speciesId === PINE_SPECIES_ID ? { assetState: pineAssetState } : {}),
  })));

  // Sitka spruce Pass 7: the source living Sitka was drawn from (the tree manifest's pass label, 'pass7'), the texture groups
  // it depends on, the growth forms drawn and a sample of edge-form facings (open side +X out of the rack). The drawn tier per
  // tree (always its single LOD0 model) lives in assetLayer.stats().tiers / tierOf(treeId).
  const sitkaDraws = (() => {
    const s = livingSourceOf(SITKA_SPECIES_ID);
    if (s === 'forms') return 'sitka-forms';
    return s === 'trees' ? (treeManifest().passLabel(SITKA_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  })();
  const sitkaDiag = Object.freeze({
    draws: sitkaDraws,
    // deadwood: Sitka's own V2 deadwood texture group ('pending' | 'ready' | 'failed' | 'unavailable' | 'none'; B1).
    textureGroups: Object.freeze({ core: coreState, trees: treesState, pine: pineAssetState, deadwood: v2DeadwoodStateOf(SITKA_SPECIES_ID) }),
    forms: Object.freeze({ ...sitkaBuild.forms }),
    edgeFacing: Object.freeze(sitkaBuild.edgeFacing.slice()),
    edgeWithoutPolygon: sitkaBuild.edgeWithoutPolygon,
    edgeYawJitterRad: SITKA_EDGE_YAW_JITTER_RAD,
    // Sitka display forms (draws 'sitka-forms'): living Sitka per form and a capped sample of per-tree choices and fits.
    displayForms: Object.freeze({ ...sitkaBuild.displayForms }),
    displaySample: Object.freeze(sitkaBuild.displaySample.slice()),
    formsState: assetApi && assetApi.sitkaFormsState ? assetApi.sitkaFormsState : 'unavailable',
  });
  // Sessile oak Pass 5: the source living oak was drawn from (the tree manifest's pass label, 'pass5' = the realistic Pass 5 TREES
  // models), its texture groups, the growth forms drawn (open-grown for oaks whose crown reaches an exposed rack boundary) and a
  // sample of open-form oaks.
  const oakDraws = (() => {
    const s = livingSourceOf(OAK_SPECIES_ID);
    return s === 'trees' ? (treeManifest().passLabel(OAK_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  })();
  const oakDiag = Object.freeze({
    draws: oakDraws,
    textureGroups: Object.freeze({ core: coreState, trees: treesState, deadwood: v2DeadwoodStateOf(OAK_SPECIES_ID) }),
    forms: Object.freeze({ ...oakBuild.forms }),
    openRule: Object.freeze({ variant: treeManifest().variantForForm(OAK_SPECIES_ID, 'open'), openEdgeMinM: OAK_OPEN_EDGE_MIN_M,
      edgeSampleM: OAK_EDGE_SAMPLE_M, edgeProbeM: OAK_EDGE_PROBE_M, openCrownMaxStretch: OPEN_OAK_MAX_CROWN_STRETCH,
      rule: 'open-grown when the nearest EXPOSED rack-boundary distance <= max(openEdgeMinM, engine crownRadiusM); boundaries shared with another shown rack are woodland (interior)' }),
    openSample: Object.freeze(oakBuild.openSample.slice()),
    withoutPolygon: oakBuild.withoutPolygon,
  });
  // European beech Pass 5: the source living beech was drawn from (the tree manifest's pass label, 'pass5' = the realistic Pass 5
  // TREES models), its texture groups, the growth forms drawn (open-grown for beeches whose crown reaches an exposed rack boundary,
  // by the oak rule), each drawn form's model (one full-quality tier at every zoom level) and a sample of open-form beeches.
  const beechDraws = (() => {
    const s = livingSourceOf(BEECH_SPECIES_ID);
    return s === 'trees' ? (treeManifest().passLabel(BEECH_SPECIES_ID) || 'trees') : s === 'v2' ? 'v2-fallback' : s;
  })();
  const beechDiag = Object.freeze({
    draws: beechDraws,
    textureGroups: Object.freeze({ core: coreState, trees: treesState, deadwood: v2DeadwoodStateOf(BEECH_SPECIES_ID) }),
    trees: beechBuild.trees,
    forms: Object.freeze({ ...beechBuild.forms }),
    models: Object.freeze({ ...beechBuild.models }),
    openRule: Object.freeze({ variant: treeManifest().variantForForm(BEECH_SPECIES_ID, 'open'), openEdgeMinM: OAK_OPEN_EDGE_MIN_M,
      edgeSampleM: OAK_EDGE_SAMPLE_M, edgeProbeM: OAK_EDGE_PROBE_M,
      rule: 'open-grown when the nearest EXPOSED rack-boundary distance <= max(openEdgeMinM, engine crownRadiusM); boundaries shared with another shown rack are woodland (interior)' }),
    openSample: Object.freeze(beechBuild.openSample.slice()),
    withoutPolygon: beechBuild.withoutPolygon,
  });

  function dispose() {
    overlays.dispose(); // removes the overlays' batches (their materials and geometry are the mount's)
    if (terrainContours) terrainContours.dispose(); // its own ribbons, materials and label textures
    if (competitorBadges) competitorBadges.dispose(); // its atlas texture and geometry, exactly once (the material is the mount's)
    rootGroup.traverse((obj) => {
      if (obj && obj.isInstancedMesh && typeof obj.dispose === 'function') {
        obj.dispose();
      }
    });
    for (const g of overlayGeometries) g.dispose();
    for (const g of dynamicGeometries) g.dispose();
    for (const m of dynamicMaterials) m.dispose();
    rootGroup.clear();
  }

  return {
    rootGroup,
    pickableTreeMeshes,
    pickableGroundMeshes,
    plantedPickStems,
    bounds,
    areaBounds,
    get counts() { return countsSnapshot; },
    species: speciesList,
    get meshes() { return meshesSnapshot; },
    deadwood: deadwoodPositions,
    renderPath: assets ? 'asset' : 'procedural',
    // CORE texture group state this build was made in ('none' | 'pending' | 'ready' | 'failed'); see hiddenUntilAssets.
    coreState,
    // TREES texture group state this build was made in ('unavailable' | 'pending' | 'ready' | 'failed').
    treesState,
    // Sitka spruce Pass 7 diagnostics (see sitkaDiag above).
    sitka: sitkaDiag,
    // Sessile oak Pass 5 diagnostics (see oakDiag above).
    oak: oakDiag,
    // European beech Pass 5 diagnostics (see beechDiag above).
    beech: beechDiag,
    assetLayer,
    // Sitka floor pack: surface, relief and scatter per rack, and the rack corridor with its drawn strip modules (read-only).
    ground: groundDiag,
    // Custom woodland terrain: the contour group the Contours toggle shows or hides (null on flat ground) and its diagnostics.
    terrainContours: terrainContours ? terrainContours.group : null,
    // Current world height of the contour labels (set from the view's pixels per metre on every camera change), or null.
    terrainLabelHeightM: () => (terrainContours ? terrainContours.labelHeightM() : null),
    // Last screen-space label placement ({ total, shown, overlap, offscreen, blockers }), or null.
    terrainLabelPlacement: () => (terrainContours ? terrainContours.labelPlacement() : null),
    terrain: Object.freeze({ ...terrainDiag, contours: terrainContours ? terrainContours.diagnostics : null }),
    // MG diagnostics (read-only copies of what was drawn and from which authoritative record).
    get management() { return mg; },
    // Canopy-height management objects (read-only; their raycast is a no-op so they never intercept picking).
    get overheadObjects() { return overheadSnapshot; },
    // Overlay plug-ins of this build (overlays/registry.js): names in draw order and read-only stats.
    overlays: Object.freeze({ names: overlays.names, stats: () => overlays.stats() }),
    // In-place dynamic overlay & tree-color update (0 full rebuilds, 0 shadow redraws).
    updateOverlay(nextFrame) {
      applyOverlayState(nextFrame, false);
    },
    // MG-01/05/07 symbol placement for the current camera (CPU pass; writes per-instance pixel offsets only).
    placeOverlay(view) {
      if (view) primitives.lineViewportPx.value.set(Math.max(1, view.viewportWidthPx), Math.max(1, view.viewportHeightPx));
      if (competitorBadges) competitorBadges.place(view);
      const placed = billboardLayer ? billboardLayer.place(view) : null;
      if (terrainContours && view && Number.isFinite(view.pxPerM)) {
        // Contour labels are sized for this zoom, then kept clear of each other and of every badge shown this frame (the
        // rack distance ruler included), which always win.
        terrainContours.setLabelPxPerM(view.pxPerM);
        const badges = placed && Array.isArray(placed.items)
          ? placed.items.filter((it) => it.visible && it.rect).map((it) => ({ l: it.rect[0], t: it.rect[1], r: it.rect[2], b: it.rect[3] }))
          : [];
        terrainContours.placeLabels(view, badges);
      }
      return placed;
    },
    // Ranked competitor badges of the current selection (read-only; null when no report targets the selected tree).
    get competitorBadges() { return competitorBadgesSnapshot; },
    overlayStats() {
      return billboardLayer ? billboardLayer.stats() : null;
    },
    // Workshop packs: per-category counts, fallbacks, placement samples and the live snag LOD state (read-only).
    workshop,
    snagLayer,
    workshopDiagnostics() {
      return { ...workshop, snagLod: snagLayer ? snagLayer.stats() : null };
    },
    // Re-buckets the workshop snags (deadwood pack, LOD0 / LOD1) by projected height; true when anything changed LOD (instance
    // data rewritten only). Living asset trees have one model each and never change LOD.
    updateLod(view) {
      return snagLayer ? snagLayer.updateLod(view) : false;
    },
    dispose,
  };
}

// ==== BEGIN GENERATED ASSET PAYLOAD (view25d/assets/pack-assets.py; regenerate, never edit by hand) ==== //
// Offline conversion of CCF_Woodland_Asset_Pack_V2 (archive sha256 652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24, manifest sha256 e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c).
// Vertex data: positions/uvs uint16 quantised against per-primitive min/max, normals int8, indices uint16.
const ASSET_PAYLOAD_META = {"format":"ccf-view25d-assets/1","models":{"beech:dominant:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":184,"normalScale":0.7,"position":183,"positionMax":[0.48095643520355225,25.989999771118164,0.4583779573440552],"positionMin":[-0.3932053744792938,0.0,-0.4586103856563568],"texture":"beech-bark","uv":185,"uvMax":[1.0,12.994999885559082],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":162,"indexCount":2880,"node":"Crown","normal":187,"normalScale":0.7,"position":186,"positionMax":[2.357670783996582,24.38539695739746,2.9871740341186523],"positionMin":[-2.6537163257598877,6.800000190734863,-2.8586714267730713],"texture":"beech-bark","uv":188,"uvMax":[1.0,5.741734981536865],"uvMin":[0.0,0.0],"vertexCount":1065},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":166,"indexCount":18360,"node":"Crown","normal":190,"normalScale":null,"position":189,"positionMax":[4.0273261070251465,25.989999771118164,4.597972393035889],"positionMin":[-4.727264881134033,9.962671279907227,-4.549657344818115],"texture":"beech-foliage","uv":165,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":6885}],"reference":{"crownBaseM":6.8,"crownRadiusM":4.756,"dbhM":0.5,"heightM":25.99},"source":"models/beech-dominant-lod0.glb","sourceSha256":"5c6cc3e025d3295842eae2c6ae89b249b20aae1aeceacf9a3d81bedfbdecbb78","speciesId":"beech","triangles":7298,"variant":"dominant"},"beech:dominant:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":191,"positionMax":[0.35499998927116394,25.989999771118164,0.35499998927116394],"positionMin":[-0.35499998927116394,0.0,-0.35499998927116394],"texture":"beech-bark","uv":192,"uvMax":[1.0,12.994999885559082],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":172,"indexCount":720,"node":"Crown","normal":194,"normalScale":0.7,"position":193,"positionMax":[1.781665325164795,22.420555114746094,2.01206111907959],"positionMin":[-1.8885902166366577,6.800000190734863,-2.1116487979888916],"texture":"beech-bark","uv":195,"uvMax":[1.0,5.741734981536865],"uvMin":[0.0,0.0],"vertexCount":225},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":176,"indexCount":2292,"node":"Crown","normal":197,"normalScale":null,"position":196,"positionMax":[4.207922458648682,25.989999771118164,4.50051736831665],"positionMin":[-4.516936779022217,10.068532943725586,-4.7481689453125],"texture":"beech-foliage","uv":175,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1528}],"reference":{"crownBaseM":6.8,"crownRadiusM":4.756,"dbhM":0.5,"heightM":25.99},"source":"models/beech-dominant-lod1.glb","sourceSha256":"76c4f526ab1b4f103795d41d6c29c181c9e3c3bd017c125f801187ebedf2d013","speciesId":"beech","triangles":1116,"variant":"dominant"},"beech:dominant:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":198,"positionMax":[0.30743902921676636,25.989999771118164,0.35499998927116394],"positionMin":[-0.30743902921676636,0.0,-0.35499998927116394],"texture":"beech-bark","uv":199,"uvMax":[1.0,12.994999885559082],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":182,"indexCount":924,"node":"Crown","normal":201,"normalScale":null,"position":200,"positionMax":[3.5654408931732178,25.989999771118164,4.300553321838379],"positionMin":[-4.750072956085205,6.800000190734863,-4.595253944396973],"texture":"beech-foliage","uv":181,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":616}],"reference":{"crownBaseM":6.8,"crownRadiusM":4.756,"dbhM":0.5,"heightM":25.99},"source":"models/beech-dominant-lod2.glb","sourceSha256":"89964c731ab5dc3629ff394e9d7398136233a792d34366c217e113251e9396ea","speciesId":"beech","triangles":392,"variant":"dominant"},"beech:fallen-log":{"kind":"fallen-log","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":86,"indexCount":438,"node":"fallen-log","normal":84,"normalScale":0.7,"position":83,"positionMax":[3.0,0.20999999344348907,0.6052718162536621],"positionMin":[-3.0,-0.20999999344348907,-0.605366587638855],"texture":"beech-bark","uv":85,"uvMax":[1.0,3.0],"uvMin":[0.0,0.0],"vertexCount":128},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":90,"indexCount":96,"node":"fallen-log","normal":88,"normalScale":null,"position":87,"positionMax":[3.0,0.20999999344348907,0.20999999344348907],"positionMin":[-3.0,-0.20999999344348907,-0.20999999344348907],"texture":"cut-end","uv":89,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":34}],"reference":{"buttRadiusM":0.21,"lengthM":6.0,"midpointX":0.0,"tipRadiusM":0.075},"source":"models/beech-fallen-log.glb","sourceSha256":"0da24fa3026f7e0d4e05cf2064bc730077f380377d8080838a05fd6f355a9a03","speciesId":"beech","triangles":178},"beech:mature:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":157,"normalScale":0.7,"position":156,"positionMax":[0.3855757415294647,23.0,0.3671788275241852],"positionMin":[-0.31496959924697876,0.0,-0.36765924096107483],"texture":"beech-bark","uv":158,"uvMax":[1.0,11.5],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":162,"indexCount":2880,"node":"Crown","normal":160,"normalScale":0.7,"position":159,"positionMax":[2.3543076515197754,21.426715850830078,2.5961060523986816],"positionMin":[-2.3802876472473145,8.0,-2.3720316886901855],"texture":"beech-bark","uv":161,"uvMax":[1.0,4.673018455505371],"uvMin":[0.0,0.0],"vertexCount":1065},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":166,"indexCount":18360,"node":"Crown","normal":164,"normalScale":null,"position":163,"positionMax":[3.9690699577331543,23.0,4.088086128234863],"positionMin":[-3.733860492706299,10.66515064239502,-3.6814677715301514],"texture":"beech-foliage","uv":165,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":6885}],"reference":{"crownBaseM":8.0,"crownRadiusM":4.1,"dbhM":0.4,"heightM":23},"source":"models/beech-mature-lod0.glb","sourceSha256":"6f6d7beb16fa024c60565fbf76055580da244302f14247c8cf8ea0c133560006","speciesId":"beech","triangles":7298,"variant":"mature"},"beech:mature:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":167,"positionMax":[0.2840000092983246,23.0,0.2840000092983246],"positionMin":[-0.2840000092983246,0.0,-0.2840000092983246],"texture":"beech-bark","uv":168,"uvMax":[1.0,11.5],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":172,"indexCount":720,"node":"Crown","normal":170,"normalScale":0.7,"position":169,"positionMax":[1.6272143125534058,19.75891876220703,1.8664933443069458],"positionMin":[-1.618678331375122,8.0,-1.4824351072311401],"texture":"beech-bark","uv":171,"uvMax":[1.0,4.673018455505371],"uvMin":[0.0,0.0],"vertexCount":225},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":176,"indexCount":2292,"node":"Crown","normal":174,"normalScale":null,"position":173,"positionMax":[3.963280200958252,23.0,4.037857532501221],"positionMin":[-3.7034554481506348,10.974998474121094,-3.568559169769287],"texture":"beech-foliage","uv":175,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1528}],"reference":{"crownBaseM":8.0,"crownRadiusM":4.1,"dbhM":0.4,"heightM":23},"source":"models/beech-mature-lod1.glb","sourceSha256":"37571b8a011dcf381caf816ff243095055b2947d363d79dc8914ed64b604d1b1","speciesId":"beech","triangles":1116,"variant":"mature"},"beech:mature:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":177,"positionMax":[0.24595122039318085,23.0,0.2840000092983246],"positionMin":[-0.24595122039318085,0.0,-0.2840000092983246],"texture":"beech-bark","uv":178,"uvMax":[1.0,11.5],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":182,"indexCount":924,"node":"Crown","normal":180,"normalScale":null,"position":179,"positionMax":[3.7164578437805176,23.0,3.9785027503967285],"positionMin":[-3.6668224334716797,8.0,-3.5309853553771973],"texture":"beech-foliage","uv":181,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":616}],"reference":{"crownBaseM":8.0,"crownRadiusM":4.1,"dbhM":0.4,"heightM":23},"source":"models/beech-mature-lod2.glb","sourceSha256":"823510de00bfd40f9c41ba7d4a5d4620b7fd44e4808b3c2cfc3a87093597e23b","speciesId":"beech","triangles":392,"variant":"mature"},"beech:snag":{"kind":"snag","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":81,"indexCount":654,"node":"snag","normal":79,"normalScale":0.7,"position":78,"positionMax":[1.3383352756500244,11.0005464553833,0.8081113696098328],"positionMin":[-0.8939557671546936,-0.005306279752403498,-1.2764863967895508],"texture":"beech-bark","uv":80,"uvMax":[1.0,5.503139972686768],"uvMin":[0.0,0.0],"vertexCount":193},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"snag","normal":75,"normalScale":null,"position":82,"positionMax":[0.3059999942779541,11.0,0.1459999978542328],"positionMin":[0.2540000081062317,11.0,0.09399999678134918],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"dbhM":0.36,"heightM":11.000546},"source":"models/beech-snag.glb","sourceSha256":"87a809212d1574561c7982ac1dbe4b48c7ba9ec2b1b39a9d582394e9a3f92da8","speciesId":"beech","triangles":234},"beech:stump-fresh":{"kind":"stump-fresh","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":73,"indexCount":588,"node":"stump-fresh","normal":71,"normalScale":0.7,"position":70,"positionMax":[0.2941407263278961,0.36342793703079224,0.2887183427810669],"positionMin":[-0.30612900853157043,0.0,-0.283848375082016],"texture":"beech-bark","uv":72,"uvMax":[1.0,0.8173093199729919],"uvMin":[0.0,0.0],"vertexCount":158},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"stump-fresh","normal":75,"normalScale":null,"position":74,"positionMax":[0.19200000166893005,0.3610000014305115,0.18000000715255737],"positionMin":[-0.1679999977350235,0.3610000014305115,-0.18000000715255737],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"cutDiameterM":0.36,"cutHeightM":0.361},"source":"models/beech-stump-fresh.glb","sourceSha256":"20c859a8fb757164c7f7cb051e95cb9d8fc8295005d343ab858412f5f1358e4b","speciesId":"beech","triangles":212},"beech:suppressed:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":203,"normalScale":0.7,"position":202,"positionMax":[0.25159910321235657,18.170000076293945,0.23923924565315247],"positionMin":[-0.20521768927574158,0.0,-0.23990565538406372],"texture":"beech-bark","uv":204,"uvMax":[1.0,9.085000038146973],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":162,"indexCount":2880,"node":"Crown","normal":206,"normalScale":0.7,"position":205,"positionMax":[1.5736188888549805,17.42441177368164,1.386393666267395],"positionMin":[-1.4626470804214478,9.4399995803833,-1.4224252700805664],"texture":"beech-bark","uv":207,"uvMax":[1.0,2.7759058475494385],"uvMin":[0.0,0.0],"vertexCount":1065},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":166,"indexCount":18360,"node":"Crown","normal":209,"normalScale":null,"position":208,"positionMax":[2.2906248569488525,18.170000076293945,2.0851223468780518],"positionMin":[-2.3131752014160156,10.863350868225098,-2.2218074798583984],"texture":"beech-foliage","uv":165,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":6885}],"reference":{"crownBaseM":9.44,"crownRadiusM":2.378,"dbhM":0.26,"heightM":18.17},"source":"models/beech-suppressed-lod0.glb","sourceSha256":"7c498194436fb330f691668cfdcd0a2fec3cbbb82181c27082a110ced2bd43ee","speciesId":"beech","triangles":7298,"variant":"suppressed"},"beech:suppressed:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":210,"positionMax":[0.18459999561309814,18.170000076293945,0.18459999561309814],"positionMin":[-0.18459999561309814,0.0,-0.18459999561309814],"texture":"beech-bark","uv":211,"uvMax":[1.0,9.085000038146973],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":172,"indexCount":720,"node":"Crown","normal":213,"normalScale":0.7,"position":212,"positionMax":[1.0757555961608887,16.69257926940918,1.0790214538574219],"positionMin":[-1.0908207893371582,9.4399995803833,-0.9684746861457825],"texture":"beech-bark","uv":214,"uvMax":[1.0,2.7759058475494385],"uvMin":[0.0,0.0],"vertexCount":225},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":176,"indexCount":2292,"node":"Crown","normal":216,"normalScale":null,"position":215,"positionMax":[2.2651526927948,18.170000076293945,2.102302312850952],"positionMin":[-2.327261209487915,11.01163387298584,-2.152188301086426],"texture":"beech-foliage","uv":175,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1528}],"reference":{"crownBaseM":9.44,"crownRadiusM":2.378,"dbhM":0.26,"heightM":18.17},"source":"models/beech-suppressed-lod1.glb","sourceSha256":"53d59e804fe027262fe150bea997a2bf44a04573ddb19960bb66044a021e95f3","speciesId":"beech","triangles":1116,"variant":"suppressed"},"beech:suppressed:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":217,"positionMax":[0.1598682850599289,18.170000076293945,0.18459999561309814],"positionMin":[-0.1598682850599289,0.0,-0.18459999561309814],"texture":"beech-bark","uv":218,"uvMax":[1.0,9.085000038146973],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":182,"indexCount":924,"node":"Crown","normal":220,"normalScale":null,"position":219,"positionMax":[2.267916679382324,18.170000076293945,2.1398024559020996],"positionMin":[-2.3630990982055664,9.4399995803833,-2.1570193767547607],"texture":"beech-foliage","uv":181,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":616}],"reference":{"crownBaseM":9.44,"crownRadiusM":2.378,"dbhM":0.26,"heightM":18.17},"source":"models/beech-suppressed-lod2.glb","sourceSha256":"f68c150d5e5cffc1b4f00e7b7ce8038c6f117c93b208aca9f0d2ffd3ff7e6e36","speciesId":"beech","triangles":392,"variant":"suppressed"},"sessile-oak:dominant:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":119,"normalScale":0.7,"position":118,"positionMax":[0.5166847109794617,22.600000381469727,0.4925544261932373],"positionMin":[-0.422524094581604,0.0,-0.49267953634262085],"texture":"sessile-oak-bark","uv":120,"uvMax":[1.0,11.300000190734863],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":97,"indexCount":2496,"node":"Crown","normal":122,"normalScale":0.7,"position":121,"positionMax":[3.1797640323638916,20.592063903808594,3.0067355632781982],"positionMin":[-3.1914196014404297,5.949999809265137,-3.120905637741089],"texture":"sessile-oak-bark","uv":123,"uvMax":[1.0,4.7954535484313965],"uvMin":[0.0,0.0],"vertexCount":923},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":101,"indexCount":15960,"node":"Crown","normal":125,"normalScale":null,"position":124,"positionMax":[4.8009796142578125,22.600000381469727,5.091699600219727],"positionMin":[-4.872044086456299,7.799038410186768,-5.369013786315918],"texture":"sessile-oak-foliage","uv":100,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":5985}],"reference":{"crownBaseM":5.95,"crownRadiusM":5.452,"dbhM":0.5375,"heightM":22.6},"source":"models/sessile-oak-dominant-lod0.glb","sourceSha256":"bd66e359dd27bf7937cb6123ffc6add5413d4965bbb5eb87262ae7692c150bd9","speciesId":"sessile-oak","triangles":6370,"variant":"dominant"},"sessile-oak:dominant:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":126,"positionMax":[0.3816249966621399,22.600000381469727,0.3816249966621399],"positionMin":[-0.3816249966621399,0.0,-0.3816249966621399],"texture":"sessile-oak-bark","uv":127,"uvMax":[1.0,11.300000190734863],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":107,"indexCount":624,"node":"Crown","normal":129,"normalScale":0.7,"position":128,"positionMax":[2.1680116653442383,18.879358291625977,1.9805940389633179],"positionMin":[-2.5270278453826904,5.949999809265137,-2.1504757404327393],"texture":"sessile-oak-bark","uv":130,"uvMax":[1.0,4.7954535484313965],"uvMin":[0.0,0.0],"vertexCount":195},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":111,"indexCount":1992,"node":"Crown","normal":132,"normalScale":null,"position":131,"positionMax":[4.8272199630737305,22.600000381469727,5.078770637512207],"positionMin":[-4.886325836181641,7.61820650100708,-4.945656776428223],"texture":"sessile-oak-foliage","uv":110,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1328}],"reference":{"crownBaseM":5.95,"crownRadiusM":5.452,"dbhM":0.5375,"heightM":22.6},"source":"models/sessile-oak-dominant-lod1.glb","sourceSha256":"76a194d04ac10360a6564373d8432a64f65e0d89a0f8a077ddddd5f70f898866","speciesId":"sessile-oak","triangles":984,"variant":"dominant"},"sessile-oak:dominant:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":133,"positionMax":[0.3304969370365143,22.600000381469727,0.3816249966621399],"positionMin":[-0.3304969370365143,0.0,-0.3816249966621399],"texture":"sessile-oak-bark","uv":134,"uvMax":[1.0,11.300000190734863],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":117,"indexCount":804,"node":"Crown","normal":136,"normalScale":null,"position":135,"positionMax":[4.946486473083496,22.600000381469727,5.132105350494385],"positionMin":[-4.913100719451904,5.949999809265137,-5.030150413513184],"texture":"sessile-oak-foliage","uv":116,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":536}],"reference":{"crownBaseM":5.95,"crownRadiusM":5.452,"dbhM":0.5375,"heightM":22.6},"source":"models/sessile-oak-dominant-lod2.glb","sourceSha256":"62449fb68d3217bc769e1c9722e683d15dfaacabd27e80e0552311818ef6134f","speciesId":"sessile-oak","triangles":352,"variant":"dominant"},"sessile-oak:fallen-log":{"kind":"fallen-log","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":86,"indexCount":438,"node":"fallen-log","normal":84,"normalScale":0.7,"position":83,"positionMax":[3.0,0.20999999344348907,0.6052718162536621],"positionMin":[-3.0,-0.20999999344348907,-0.605366587638855],"texture":"sessile-oak-bark","uv":85,"uvMax":[1.0,3.0],"uvMin":[0.0,0.0],"vertexCount":128},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":90,"indexCount":96,"node":"fallen-log","normal":88,"normalScale":null,"position":87,"positionMax":[3.0,0.20999999344348907,0.20999999344348907],"positionMin":[-3.0,-0.20999999344348907,-0.20999999344348907],"texture":"cut-end","uv":89,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":34}],"reference":{"buttRadiusM":0.21,"lengthM":6.0,"midpointX":0.0,"tipRadiusM":0.075},"source":"models/sessile-oak-fallen-log.glb","sourceSha256":"5d0dd1e8fb27c455151c198b859f7d4682630f2ea31891ac36fbafc0d14526b3","speciesId":"sessile-oak","triangles":178},"sessile-oak:mature:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":92,"normalScale":0.7,"position":91,"positionMax":[0.4142094552516937,20.0,0.39455002546310425],"positionMin":[-0.3384501039981842,0.0,-0.3949631154537201],"texture":"sessile-oak-bark","uv":93,"uvMax":[1.0,10.0],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":97,"indexCount":2496,"node":"Crown","normal":95,"normalScale":0.7,"position":94,"positionMax":[2.841050863265991,18.533132553100586,2.934366226196289],"positionMin":[-2.6853930950164795,7.0,-2.5047802925109863],"texture":"sessile-oak-bark","uv":96,"uvMax":[1.0,4.061946392059326],"uvMin":[0.0,0.0],"vertexCount":923},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":101,"indexCount":15960,"node":"Crown","normal":99,"normalScale":null,"position":98,"positionMax":[4.408302307128906,20.0,4.6245808601379395],"positionMin":[-4.160275459289551,7.816643714904785,-4.170553207397461],"texture":"sessile-oak-foliage","uv":100,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":5985}],"reference":{"crownBaseM":7.0,"crownRadiusM":4.7,"dbhM":0.43,"heightM":20},"source":"models/sessile-oak-mature-lod0.glb","sourceSha256":"205cce21a264c69ff5bbcfbdf5a086a339c2bc97ed9a3b4aada852489fd44dbb","speciesId":"sessile-oak","triangles":6370,"variant":"mature"},"sessile-oak:mature:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":102,"positionMax":[0.3052999973297119,20.0,0.3052999973297119],"positionMin":[-0.3052999973297119,0.0,-0.3052999973297119],"texture":"sessile-oak-bark","uv":103,"uvMax":[1.0,10.0],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":107,"indexCount":624,"node":"Crown","normal":105,"normalScale":0.7,"position":104,"positionMax":[1.694261074066162,16.579559326171875,1.954042911529541],"positionMin":[-1.8701794147491455,7.0,-1.8677796125411987],"texture":"sessile-oak-bark","uv":106,"uvMax":[1.0,4.061946392059326],"uvMin":[0.0,0.0],"vertexCount":195},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":111,"indexCount":1992,"node":"Crown","normal":109,"normalScale":null,"position":108,"positionMax":[4.402517318725586,20.0,4.699460029602051],"positionMin":[-4.168241500854492,7.551331996917725,-4.211663246154785],"texture":"sessile-oak-foliage","uv":110,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1328}],"reference":{"crownBaseM":7.0,"crownRadiusM":4.7,"dbhM":0.43,"heightM":20},"source":"models/sessile-oak-mature-lod1.glb","sourceSha256":"a05a537b3afd4574b7fda5330abcbee31a0fb38285bc709bf970155760e61c78","speciesId":"sessile-oak","triangles":984,"variant":"mature"},"sessile-oak:mature:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":112,"positionMax":[0.2643975615501404,20.0,0.3052999973297119],"positionMin":[-0.2643975615501404,0.0,-0.3052999973297119],"texture":"sessile-oak-bark","uv":113,"uvMax":[1.0,10.0],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":117,"indexCount":804,"node":"Crown","normal":115,"normalScale":null,"position":114,"positionMax":[4.0811686515808105,20.0,4.424181938171387],"positionMin":[-4.137246608734131,7.0,-4.204945087432861],"texture":"sessile-oak-foliage","uv":116,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":536}],"reference":{"crownBaseM":7.0,"crownRadiusM":4.7,"dbhM":0.43,"heightM":20},"source":"models/sessile-oak-mature-lod2.glb","sourceSha256":"3a51afe6dc0a39a906059112d2a90a1b7b1ae8133f023e2948d7e9c3650d9558","speciesId":"sessile-oak","triangles":352,"variant":"mature"},"sessile-oak:snag":{"kind":"snag","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":81,"indexCount":654,"node":"snag","normal":79,"normalScale":0.7,"position":78,"positionMax":[1.3383352756500244,11.0005464553833,0.8081113696098328],"positionMin":[-0.8939557671546936,-0.005306279752403498,-1.2764863967895508],"texture":"sessile-oak-bark","uv":80,"uvMax":[1.0,5.503139972686768],"uvMin":[0.0,0.0],"vertexCount":193},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"snag","normal":75,"normalScale":null,"position":82,"positionMax":[0.3059999942779541,11.0,0.1459999978542328],"positionMin":[0.2540000081062317,11.0,0.09399999678134918],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"dbhM":0.36,"heightM":11.000546},"source":"models/sessile-oak-snag.glb","sourceSha256":"9915fd58e4758d64315c2d15d33cfafff34c1d70acacdab50873f3e5d4ec86b5","speciesId":"sessile-oak","triangles":234},"sessile-oak:stump-fresh":{"kind":"stump-fresh","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":73,"indexCount":588,"node":"stump-fresh","normal":71,"normalScale":0.7,"position":70,"positionMax":[0.2941407263278961,0.36342793703079224,0.2887183427810669],"positionMin":[-0.30612900853157043,0.0,-0.283848375082016],"texture":"sessile-oak-bark","uv":72,"uvMax":[1.0,0.8173093199729919],"uvMin":[0.0,0.0],"vertexCount":158},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"stump-fresh","normal":75,"normalScale":null,"position":74,"positionMax":[0.19200000166893005,0.3610000014305115,0.18000000715255737],"positionMin":[-0.1679999977350235,0.3610000014305115,-0.18000000715255737],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"cutDiameterM":0.36,"cutHeightM":0.361},"source":"models/sessile-oak-stump-fresh.glb","sourceSha256":"aa57d8962df13c26f1767b70cc7375ffaad74bdf8bfe7d00f741b744bb565c38","speciesId":"sessile-oak","triangles":212},"sessile-oak:suppressed:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":138,"normalScale":0.7,"position":137,"positionMax":[0.27030572295188904,15.800000190734863,0.2570861876010895],"positionMin":[-0.22052735090255737,0.0,-0.2577432692050934],"texture":"sessile-oak-bark","uv":139,"uvMax":[1.0,7.900000095367432],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":97,"indexCount":2496,"node":"Crown","normal":141,"normalScale":0.7,"position":140,"positionMax":[1.5675996541976929,14.871746063232422,1.363999605178833],"positionMin":[-1.347179889678955,8.260000228881836,-1.477884292602539],"texture":"sessile-oak-bark","uv":142,"uvMax":[1.0,2.437990665435791],"uvMin":[0.0,0.0],"vertexCount":923},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":101,"indexCount":15960,"node":"Crown","normal":144,"normalScale":null,"position":143,"positionMax":[2.473644733428955,15.800000190734863,2.3541691303253174],"positionMin":[-2.2549986839294434,8.892585754394531,-2.4113974571228027],"texture":"sessile-oak-foliage","uv":100,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":5985}],"reference":{"crownBaseM":8.26,"crownRadiusM":2.726,"dbhM":0.2795,"heightM":15.8},"source":"models/sessile-oak-suppressed-lod0.glb","sourceSha256":"5eb1484a1b983af75e4e5f20d0d8375fa6e663505708b15b8ba62dfa6c974715","speciesId":"sessile-oak","triangles":6370,"variant":"suppressed"},"sessile-oak:suppressed:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":145,"positionMax":[0.19844500720500946,15.800000190734863,0.19844500720500946],"positionMin":[-0.19844500720500946,0.0,-0.19844500720500946],"texture":"sessile-oak-bark","uv":146,"uvMax":[1.0,7.900000095367432],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":107,"indexCount":624,"node":"Crown","normal":148,"normalScale":0.7,"position":147,"positionMax":[0.9724622964859009,13.909180641174316,1.1832313537597656],"positionMin":[-1.0295214653015137,8.260000228881836,-0.969168484210968],"texture":"sessile-oak-bark","uv":149,"uvMax":[1.0,2.437990665435791],"uvMin":[0.0,0.0],"vertexCount":195},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":111,"indexCount":1992,"node":"Crown","normal":151,"normalScale":null,"position":150,"positionMax":[2.5112550258636475,15.800000190734863,2.240295886993408],"positionMin":[-2.149437189102173,8.98559856414795,-2.480098247528076],"texture":"sessile-oak-foliage","uv":110,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1328}],"reference":{"crownBaseM":8.26,"crownRadiusM":2.726,"dbhM":0.2795,"heightM":15.8},"source":"models/sessile-oak-suppressed-lod1.glb","sourceSha256":"b98f9aba950af31363d39a2a23b08a51ecf190d16f6ecb8e12e362e7502e8a57","speciesId":"sessile-oak","triangles":984,"variant":"suppressed"},"sessile-oak:suppressed:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":152,"positionMax":[0.17185841500759125,15.800000190734863,0.19844500720500946],"positionMin":[-0.17185841500759125,0.0,-0.19844500720500946],"texture":"sessile-oak-bark","uv":153,"uvMax":[1.0,7.900000095367432],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":117,"indexCount":804,"node":"Crown","normal":155,"normalScale":null,"position":154,"positionMax":[2.3896994590759277,15.800000190734863,2.312286615371704],"positionMin":[-2.4043233394622803,8.260000228881836,-2.3864970207214355],"texture":"sessile-oak-foliage","uv":116,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":536}],"reference":{"crownBaseM":8.26,"crownRadiusM":2.726,"dbhM":0.2795,"heightM":15.8},"source":"models/sessile-oak-suppressed-lod2.glb","sourceSha256":"45dc6e6ef75511ab2660fcd64c22ba19a57ef1f383aa19e1f2d2290bcd21d09f","speciesId":"sessile-oak","triangles":352,"variant":"suppressed"},"sitka-spruce:dominant:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":33,"normalScale":0.7,"position":32,"positionMax":[0.40943849086761475,24.860000610351562,0.3899889290332794],"positionMin":[-0.3345373570919037,0.0,-0.39041373133659363],"texture":"sitka-spruce-bark","uv":34,"uvMax":[1.0,12.430000305175781],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":7,"indexCount":6144,"node":"Crown","normal":36,"normalScale":0.7,"position":35,"positionMax":[2.3928279876708984,24.363460540771484,2.379277229309082],"positionMin":[-2.5259056091308594,7.803158760070801,-2.379127025604248],"texture":"sitka-spruce-bark","uv":37,"uvMax":[1.0,3.62046217918396],"uvMin":[0.0,0.0],"vertexCount":1920},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":11,"indexCount":27768,"node":"Crown","normal":39,"normalScale":null,"position":38,"positionMax":[3.0228161811828613,24.860000610351562,2.9711413383483887],"positionMin":[-2.9943041801452637,6.800000190734863,-2.920865297317505],"texture":"sitka-spruce-foliage","uv":10,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":10413}],"reference":{"crownBaseM":6.8,"crownRadiusM":3.248,"dbhM":0.425,"heightM":24.86},"source":"models/sitka-spruce-dominant-lod0.glb","sourceSha256":"643343a8ebbc623476a17cd4813b44459509ec92a95c878ccce457528104dce5","speciesId":"sitka-spruce","triangles":11522,"variant":"dominant"},"sitka-spruce:dominant:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":40,"positionMax":[0.3017500042915344,24.860000610351562,0.3017500042915344],"positionMin":[-0.3017500042915344,0.0,-0.3017500042915344],"texture":"sitka-spruce-bark","uv":41,"uvMax":[1.0,12.430000305175781],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":19,"indexCount":2592,"node":"Crown","normal":43,"normalScale":0.7,"position":42,"positionMax":[2.601632595062256,24.372501373291016,2.573427438735962],"positionMin":[-2.7239561080932617,7.483979225158691,-2.5989060401916504],"texture":"sitka-spruce-bark","uv":44,"uvMax":[1.0,3.581380844116211],"uvMin":[0.0,0.0],"vertexCount":864},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":23,"indexCount":1554,"node":"Crown","normal":46,"normalScale":null,"position":45,"positionMax":[2.9988808631896973,24.860000610351562,3.1956400871276855],"positionMin":[-3.0257697105407715,6.800000190734863,-3.1623294353485107],"texture":"sitka-spruce-foliage","uv":22,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1036}],"reference":{"crownBaseM":6.8,"crownRadiusM":3.248,"dbhM":0.425,"heightM":24.86},"source":"models/sitka-spruce-dominant-lod1.glb","sourceSha256":"6d9fd41c90af4fc6ef5afac310db75d26db05ce458add6f074b4c6f619386374","speciesId":"sitka-spruce","triangles":1494,"variant":"dominant"},"sitka-spruce:dominant:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":47,"positionMax":[0.26132315397262573,24.860000610351562,0.3017500042915344],"positionMin":[-0.26132315397262573,0.0,-0.3017500042915344],"texture":"sitka-spruce-bark","uv":48,"uvMax":[1.0,12.430000305175781],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":31,"indexCount":450,"node":"Crown","normal":50,"normalScale":null,"position":49,"positionMax":[2.9832379817962646,24.860000610351562,3.208843231201172],"positionMin":[-2.9476277828216553,6.800000190734863,-3.2301487922668457],"texture":"sitka-spruce-foliage","uv":30,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":300}],"reference":{"crownBaseM":6.8,"crownRadiusM":3.248,"dbhM":0.425,"heightM":24.86},"source":"models/sitka-spruce-dominant-lod2.glb","sourceSha256":"251ad69653fa30de94a1bc073fb520bd4b85b078b87bcfdae39b729755cf1841","speciesId":"sitka-spruce","triangles":234,"variant":"dominant"},"sitka-spruce:fallen-log":{"kind":"fallen-log","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":86,"indexCount":438,"node":"fallen-log","normal":84,"normalScale":0.7,"position":83,"positionMax":[3.0,0.20999999344348907,0.6052718162536621],"positionMin":[-3.0,-0.20999999344348907,-0.605366587638855],"texture":"sitka-spruce-bark","uv":85,"uvMax":[1.0,3.0],"uvMin":[0.0,0.0],"vertexCount":128},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":90,"indexCount":96,"node":"fallen-log","normal":88,"normalScale":null,"position":87,"positionMax":[3.0,0.20999999344348907,0.20999999344348907],"positionMin":[-3.0,-0.20999999344348907,-0.20999999344348907],"texture":"cut-end","uv":89,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":34}],"reference":{"buttRadiusM":0.21,"lengthM":6.0,"midpointX":0.0,"tipRadiusM":0.075},"source":"models/sitka-spruce-fallen-log.glb","sourceSha256":"3f21aa7de569e093c7898ca9e61e1646aa00f43b5ecab1ce486057bf20cbd7ca","speciesId":"sitka-spruce","triangles":178},"sitka-spruce:mature:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":1,"normalScale":0.7,"position":0,"positionMax":[0.3282405436038971,22.0,0.3123965859413147],"positionMin":[-0.26797476410865784,0.0,-0.31298699975013733],"texture":"sitka-spruce-bark","uv":2,"uvMax":[1.0,11.0],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":7,"indexCount":6144,"node":"Crown","normal":5,"normalScale":0.7,"position":4,"positionMax":[2.0649468898773193,21.536407470703125,2.2355422973632812],"positionMin":[-2.229403018951416,8.85426139831543,-2.0126709938049316],"texture":"sitka-spruce-bark","uv":6,"uvMax":[1.0,3.1816647052764893],"uvMin":[0.0,0.0],"vertexCount":1920},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":11,"indexCount":27768,"node":"Crown","normal":9,"normalScale":null,"position":8,"positionMax":[2.5494320392608643,22.0,2.7061259746551514],"positionMin":[-2.7379820346832275,8.0,-2.495962619781494],"texture":"sitka-spruce-foliage","uv":10,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":10413}],"reference":{"crownBaseM":8,"crownRadiusM":2.8,"dbhM":0.34,"heightM":22},"source":"models/sitka-spruce-mature-lod0.glb","sourceSha256":"5f16f0d69cfe94857ec8b7e9d786800c46eb01c4cff839748b579e593a951c8d","speciesId":"sitka-spruce","triangles":11522,"variant":"mature"},"sitka-spruce:mature:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":12,"positionMax":[0.24140000343322754,22.0,0.24140000343322754],"positionMin":[-0.24140000343322754,0.0,-0.24140000343322754],"texture":"sitka-spruce-bark","uv":14,"uvMax":[1.0,11.0],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":19,"indexCount":2592,"node":"Crown","normal":17,"normalScale":0.7,"position":16,"positionMax":[2.245030403137207,21.54429817199707,2.4308714866638184],"positionMin":[-2.331617593765259,8.568432807922363,-2.1386420726776123],"texture":"sitka-spruce-bark","uv":18,"uvMax":[1.0,3.1816647052764893],"uvMin":[0.0,0.0],"vertexCount":864},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":23,"indexCount":1554,"node":"Crown","normal":21,"normalScale":null,"position":20,"positionMax":[2.710693120956421,22.0,2.6985907554626465],"positionMin":[-2.727055549621582,8.0,-2.557190418243408],"texture":"sitka-spruce-foliage","uv":22,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1036}],"reference":{"crownBaseM":8,"crownRadiusM":2.8,"dbhM":0.34,"heightM":22},"source":"models/sitka-spruce-mature-lod1.glb","sourceSha256":"429b9020537f4f50d0d5b18b9f11d31deee1331ba7b4c11c44a28f17003cdab0","speciesId":"sitka-spruce","triangles":1494,"variant":"mature"},"sitka-spruce:mature:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":24,"positionMax":[0.20905853807926178,22.0,0.24140000343322754],"positionMin":[-0.20905853807926178,0.0,-0.24140000343322754],"texture":"sitka-spruce-bark","uv":26,"uvMax":[1.0,11.0],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":31,"indexCount":450,"node":"Crown","normal":29,"normalScale":null,"position":28,"positionMax":[2.7064151763916016,22.0,2.6227877140045166],"positionMin":[-2.705286741256714,8.0,-2.6082868576049805],"texture":"sitka-spruce-foliage","uv":30,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":300}],"reference":{"crownBaseM":8,"crownRadiusM":2.8,"dbhM":0.34,"heightM":22},"source":"models/sitka-spruce-mature-lod2.glb","sourceSha256":"e001d5f8799f6c9b95fce7d92e304828ca5321ebf7ccaf005cd70ad336ba6ae0","speciesId":"sitka-spruce","triangles":234,"variant":"mature"},"sitka-spruce:snag":{"kind":"snag","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":81,"indexCount":654,"node":"snag","normal":79,"normalScale":0.7,"position":78,"positionMax":[1.3383352756500244,11.0005464553833,0.8081113696098328],"positionMin":[-0.8939557671546936,-0.005306279752403498,-1.2764863967895508],"texture":"sitka-spruce-bark","uv":80,"uvMax":[1.0,5.503139972686768],"uvMin":[0.0,0.0],"vertexCount":193},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"snag","normal":75,"normalScale":null,"position":82,"positionMax":[0.3059999942779541,11.0,0.1459999978542328],"positionMin":[0.2540000081062317,11.0,0.09399999678134918],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"dbhM":0.36,"heightM":11.000546},"source":"models/sitka-spruce-snag.glb","sourceSha256":"571d91356f5982d550f47be3b48a3438a69c611b2d80c2fb818f911e952962c2","speciesId":"sitka-spruce","triangles":234},"sitka-spruce:stump-fresh":{"kind":"stump-fresh","primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":73,"indexCount":588,"node":"stump-fresh","normal":71,"normalScale":0.7,"position":70,"positionMax":[0.2941407263278961,0.36342793703079224,0.2887183427810669],"positionMin":[-0.30612900853157043,0.0,-0.283848375082016],"texture":"sitka-spruce-bark","uv":72,"uvMax":[1.0,0.8173093199729919],"uvMin":[0.0,0.0],"vertexCount":158},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":77,"indexCount":48,"node":"stump-fresh","normal":75,"normalScale":null,"position":74,"positionMax":[0.19200000166893005,0.3610000014305115,0.18000000715255737],"positionMin":[-0.1679999977350235,0.3610000014305115,-0.18000000715255737],"texture":"cut-end","uv":76,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":17}],"reference":{"cutDiameterM":0.36,"cutHeightM":0.361},"source":"models/sitka-spruce-stump-fresh.glb","sourceSha256":"52a20ed1d03af5f4db4ec0967a2922e3003d41610335ea86c2b5562b02bf07eb","speciesId":"sitka-spruce","triangles":212},"sitka-spruce:suppressed:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":654,"node":"Trunk","normal":52,"normalScale":0.7,"position":51,"positionMax":[0.21412654221057892,17.3799991607666,0.20351047813892365],"positionMin":[-0.17456868290901184,0.0,-0.20417404174804688],"texture":"sitka-spruce-bark","uv":53,"uvMax":[1.0,8.6899995803833],"uvMin":[0.0,0.0],"vertexCount":164},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":7,"indexCount":6144,"node":"Crown","normal":55,"normalScale":0.7,"position":54,"positionMax":[1.2623275518417358,17.187091827392578,1.2268998622894287],"positionMin":[-1.2315325736999512,9.918445587158203,-1.2642823457717896],"texture":"sitka-spruce-bark","uv":56,"uvMax":[1.0,1.8475525379180908],"uvMin":[0.0,0.0],"vertexCount":1920},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":11,"indexCount":27768,"node":"Crown","normal":58,"normalScale":null,"position":57,"positionMax":[1.590684175491333,17.3799991607666,1.5706621408462524],"positionMin":[-1.5366355180740356,9.4399995803833,-1.4865376949310303],"texture":"sitka-spruce-foliage","uv":10,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":10413}],"reference":{"crownBaseM":9.44,"crownRadiusM":1.624,"dbhM":0.221,"heightM":17.38},"source":"models/sitka-spruce-suppressed-lod0.glb","sourceSha256":"5aaab4bdfb28af56149ca27b1cda4610178b1806d008e693cb24b7c5217c8425","speciesId":"sitka-spruce","triangles":11522,"variant":"suppressed"},"sitka-spruce:suppressed:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":15,"indexCount":336,"node":"Trunk","normal":13,"normalScale":0.7,"position":59,"positionMax":[0.1569100022315979,17.3799991607666,0.1569100022315979],"positionMin":[-0.1569100022315979,0.0,-0.1569100022315979],"texture":"sitka-spruce-bark","uv":60,"uvMax":[1.0,8.6899995803833],"uvMin":[0.0,0.0],"vertexCount":72},{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":19,"indexCount":2592,"node":"Crown","normal":62,"normalScale":0.7,"position":61,"positionMax":[1.3724744319915771,17.19386863708496,1.3342379331588745],"positionMin":[-1.2378740310668945,9.75819206237793,-1.3013163805007935],"texture":"sitka-spruce-bark","uv":63,"uvMax":[1.0,1.8475525379180908],"uvMin":[0.0,0.0],"vertexCount":864},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":23,"indexCount":1554,"node":"Crown","normal":65,"normalScale":null,"position":64,"positionMax":[1.6065685749053955,17.3799991607666,1.6047189235687256],"positionMin":[-1.592915415763855,9.4399995803833,-1.5711923837661743],"texture":"sitka-spruce-foliage","uv":22,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":1036}],"reference":{"crownBaseM":9.44,"crownRadiusM":1.624,"dbhM":0.221,"heightM":17.38},"source":"models/sitka-spruce-suppressed-lod1.glb","sourceSha256":"69243d4b8ae72f2ae8ece4a053cb5dd6b8b88f190b16338b13890581a7837b69","speciesId":"sitka-spruce","triangles":1494,"variant":"suppressed"},"sitka-spruce:suppressed:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":252,"node":"Trunk","normal":25,"normalScale":0.7,"position":66,"positionMax":[0.13588804006576538,17.3799991607666,0.1569100022315979],"positionMin":[-0.13588804006576538,0.0,-0.1569100022315979],"texture":"sitka-spruce-bark","uv":67,"uvMax":[1.0,8.6899995803833],"uvMin":[0.0,0.0],"vertexCount":56},{"alpha":"MASK","alphaCutoff":0.35,"doubleSided":true,"index":31,"indexCount":450,"node":"Crown","normal":69,"normalScale":null,"position":68,"positionMax":[1.5928006172180176,17.3799991607666,1.599502444267273],"positionMin":[-1.4710032939910889,9.4399995803833,-1.5537904500961304],"texture":"sitka-spruce-foliage","uv":30,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":300}],"reference":{"crownBaseM":9.44,"crownRadiusM":1.624,"dbhM":0.221,"heightM":17.38},"source":"models/sitka-spruce-suppressed-lod2.glb","sourceSha256":"d826352999c79f37dfa87ae4bd4c350476fb71944d02ed0c58af56a7f2a97208","speciesId":"sitka-spruce","triangles":234,"variant":"suppressed"}},"source":{"archive":"CCF_Woodland_Asset_Pack_V2.zip","archiveBytes":83371440,"archiveSha256":"652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24","manifestSha256":"e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c"},"views":[["u16",0,984],["i8",984,492],["u16",1476,656],["u16",2132,1308],["u16",3440,11520],["i8",14960,5760],["u16",20720,7680],["u16",28400,12288],["u16",40688,62478],["i8",103168,31239],["u16",134408,41652],["u16",176060,55536],["u16",231596,432],["i8",232028,216],["u16",232244,288],["u16",232532,672],["u16",233204,5184],["i8",238388,2592],["u16",240980,3456],["u16",244436,5184],["u16",249620,6216],["i8",255836,3108],["u16",258944,4144],["u16",263088,3108],["u16",266196,336],["i8",266532,168],["u16",266700,224],["u16",266924,504],["u16",267428,1800],["i8",269228,900],["u16",270128,1200],["u16",271328,900],["u16",272228,984],["i8",273212,492],["u16",273704,656],["u16",274360,11520],["i8",285880,5760],["u16",291640,7680],["u16",299320,62478],["i8",361800,31239],["u16",393040,432],["u16",393472,288],["u16",393760,5184],["i8",398944,2592],["u16",401536,3456],["u16",404992,6216],["i8",411208,3108],["u16",414316,336],["u16",414652,224],["u16",414876,1800],["i8",416676,900],["u16",417576,984],["i8",418560,492],["u16",419052,656],["u16",419708,11520],["i8",431228,5760],["u16",436988,7680],["u16",444668,62478],["i8",507148,31239],["u16",538388,432],["u16",538820,288],["u16",539108,5184],["i8",544292,2592],["u16",546884,3456],["u16",550340,6216],["i8",556556,3108],["u16",559664,336],["u16",560000,224],["u16",560224,1800],["i8",562024,900],["u16",562924,948],["i8",563872,474],["u16",564348,632],["u16",564980,1176],["u16",566156,102],["i8",566260,51],["u16",566312,68],["u16",566380,96],["u16",566476,1158],["i8",567636,579],["u16",568216,772],["u16",568988,1308],["u16",570296,102],["u16",570400,768],["i8",571168,384],["u16",571552,512],["u16",572064,876],["u16",572940,204],["i8",573144,102],["u16",573248,136],["u16",573384,192],["u16",573576,984],["i8",574560,492],["u16",575052,656],["u16",575708,5538],["i8",581248,2769],["u16",584020,3692],["u16",587712,4992],["u16",592704,35910],["i8",628616,17955],["u16",646572,23940],["u16",670512,31920],["u16",702432,432],["u16",702864,288],["u16",703152,1170],["i8",704324,585],["u16",704912,780],["u16",705692,1248],["u16",706940,7968],["i8",714908,3984],["u16",718892,5312],["u16",724204,3984],["u16",728188,336],["u16",728524,224],["u16",728748,3216],["i8",731964,1608],["u16",733572,2144],["u16",735716,1608],["u16",737324,984],["i8",738308,492],["u16",738800,656],["u16",739456,5538],["i8",744996,2769],["u16",747768,3692],["u16",751460,35910],["i8",787372,17955],["u16",805328,432],["u16",805760,288],["u16",806048,1170],["i8",807220,585],["u16",807808,780],["u16",808588,7968],["i8",816556,3984],["u16",820540,336],["u16",820876,224],["u16",821100,3216],["i8",824316,1608],["u16",825924,984],["i8",826908,492],["u16",827400,656],["u16",828056,5538],["i8",833596,2769],["u16",836368,3692],["u16",840060,35910],["i8",875972,17955],["u16",893928,432],["u16",894360,288],["u16",894648,1170],["i8",895820,585],["u16",896408,780],["u16",897188,7968],["i8",905156,3984],["u16",909140,336],["u16",909476,224],["u16",909700,3216],["i8",912916,1608],["u16",914524,984],["i8",915508,492],["u16",916000,656],["u16",916656,6390],["i8",923048,3195],["u16",926244,4260],["u16",930504,5760],["u16",936264,41310],["i8",977576,20655],["u16",998232,27540],["u16",1025772,36720],["u16",1062492,432],["u16",1062924,288],["u16",1063212,1350],["i8",1064564,675],["u16",1065240,900],["u16",1066140,1440],["u16",1067580,9168],["i8",1076748,4584],["u16",1081332,6112],["u16",1087444,4584],["u16",1092028,336],["u16",1092364,224],["u16",1092588,3696],["i8",1096284,1848],["u16",1098132,2464],["u16",1100596,1848],["u16",1102444,984],["i8",1103428,492],["u16",1103920,656],["u16",1104576,6390],["i8",1110968,3195],["u16",1114164,4260],["u16",1118424,41310],["i8",1159736,20655],["u16",1180392,432],["u16",1180824,288],["u16",1181112,1350],["i8",1182464,675],["u16",1183140,900],["u16",1184040,9168],["i8",1193208,4584],["u16",1197792,336],["u16",1198128,224],["u16",1198352,3696],["i8",1202048,1848],["u16",1203896,984],["i8",1204880,492],["u16",1205372,656],["u16",1206028,6390],["i8",1212420,3195],["u16",1215616,4260],["u16",1219876,41310],["i8",1261188,20655],["u16",1281844,432],["u16",1282276,288],["u16",1282564,1350],["i8",1283916,675],["u16",1284592,900],["u16",1285492,9168],["i8",1294660,4584],["u16",1299244,336],["u16",1299580,224],["u16",1299804,3696],["i8",1303500,1848]]};
const ASSET_PAYLOAD_MESH = {"asset": [0, 1305348]};
const ASSET_PAYLOAD_TEXTURES = {
  "beech-bark": { meta: {"channels":3,"colorSpace":"srgb","height":256,"meanHex":"#838578","role":"color","sha256":"5103cd3ea8684f215ab517003b37abd5b5bf615562a96f8f3a32fcc8e0c1967b","width":256}, file: {"pack": "asset", "offset": 1305348, "bytes": 32634, "mime": "image/png"} },
  "beech-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":128,"meanHex":"#7f7fff","role":"normal","sha256":"142a70ab113300743822def3311ceaaf1b7d724f2d47423079c80f9b84c7231b","width":128}, file: {"pack": "asset", "offset": 1337982, "bytes": 22608, "mime": "image/png"} },
  "beech-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":512,"meanHex":"#5d7e33","role":"cutout","sha256":"f7330cbf9249f8337720940f30b2ce6ec5dde3222865ca8685a463197cb4fad2","width":512}, file: {"pack": "asset", "offset": 1360590, "bytes": 127001, "mime": "image/png"} },
  "cut-end": { meta: {"channels":3,"colorSpace":"srgb","height":128,"meanHex":"#a88655","role":"color","sha256":"2028c030caa8cd0de364d8a12048a5a40f47ed6f40f0337be650f3f5dcd3e0a5","width":128}, file: {"pack": "asset", "offset": 1487591, "bytes": 13380, "mime": "image/png"} },
  "forest-floor": { meta: {"channels":3,"colorSpace":"srgb","height":512,"meanHex":"#52472a","role":"floor","sha256":"7fd270f531f0097bf2a6dcc3f2782511c5b95350d6b542743453e88642d9c4a0","width":512}, file: {"pack": "asset", "offset": 1500971, "bytes": 406017, "mime": "image/png"} },
  "sessile-oak-bark": { meta: {"channels":3,"colorSpace":"srgb","height":256,"meanHex":"#6b6151","role":"color","sha256":"02175391ae1e61119758e882dbb128d46c9e48b1a8b20b101a1726fe4379fef6","width":256}, file: {"pack": "asset", "offset": 1906988, "bytes": 47951, "mime": "image/png"} },
  "sessile-oak-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":128,"meanHex":"#7f7ff9","role":"normal","sha256":"38e32964568ba107c8813a9cd283638f04e2c60a82cc60cadb9c9c6d8a51b8aa","width":128}, file: {"pack": "asset", "offset": 1954939, "bytes": 34232, "mime": "image/png"} },
  "sessile-oak-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":512,"meanHex":"#59712f","role":"cutout","sha256":"7d720d45ee17423d5e4f43035b36a2878442bb62d1ba958ea052192726d427d2","width":512}, file: {"pack": "asset", "offset": 1989171, "bytes": 135087, "mime": "image/png"} },
  "sitka-spruce-bark": { meta: {"channels":3,"colorSpace":"srgb","height":256,"meanHex":"#6a5544","role":"color","sha256":"4899b2497cc5ca52a614bb7d2aee7e0e4c67e35f3fd97ce9f373aa0d44b8fc23","width":256}, file: {"pack": "asset", "offset": 2124258, "bytes": 50721, "mime": "image/png"} },
  "sitka-spruce-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":128,"meanHex":"#7f7ffa","role":"normal","sha256":"766be0efd1249646e050520446df49981ef4265147168e70e3ef52d0de18438c","width":128}, file: {"pack": "asset", "offset": 2174979, "bytes": 34692, "mime": "image/png"} },
  "sitka-spruce-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":512,"meanHex":"#3e5d3f","role":"cutout","sha256":"355c226a36715f67ccd03fbcd7382f14731b214c401700de545002459d1517fc","width":512}, file: {"pack": "asset", "offset": 2209671, "bytes": 265633, "mime": "image/png"} },
};
// ==== END GENERATED ASSET PAYLOAD ==== //

// ==== BEGIN GENERATED GROUND PAYLOAD (view25d/assets/pack-ground.py; regenerate, never edit by hand) ==== //
// Offline conversion of the Sitka floor + extraction rack pack (manifest sha256 d3f10b75aca695de520948b79f743c7df836d2c6b9cd148218e5f3b29b087c2f).
// Vertex data: positions/uvs uint16 quantised against per-mesh min/max, normals int8, indices uint16; heightmaps uint16.
const GROUND_PAYLOAD_META = {"format":"ccf-view25d-ground/1","ground":{"mossTexture":"sitka-floor-moss","texture":"sitka-floor","tileM":4.0},"rack":{"corridorClearanceM":[3.5,4.0],"edgeVertexSpacingM":0.5,"gaugeM":2.0,"geometry":{"index":23,"indexCount":1008,"normal":21,"position":20,"positionMax":[2.0,0.05139807611703873,10.0],"positionMin":[-2.0,-0.14652450382709503,-10.0],"uv":22,"uvMax":[1.0,3.5],"uvMin":[0.0,-1.5],"vertexCount":218},"interiorRowSpacingM":1.25,"lengthM":20.0,"relief":{"coversM":[4.0,20.0],"hMaxM":0.07107,"hMinM":-0.15056,"height":640,"orientation":"row 0 = glTF z -10 m (north end), column 0 = strip x -2 m","view":24,"width":128},"rutCentresM":[-1.0,1.0],"rutWidthM":0.7,"textureRepeatM":4.0,"textures":{"albedo":"sitka-rack-albedo","normal":"sitka-rack-normal","roughness":"sitka-rack-roughness"},"triangles":336,"widthM":4.0},"relief":{"hMaxM":0.1555,"hMinM":-0.1345,"height":256,"orientation":"row 0 = north edge of the tile, column 0 = west edge","peakToPeakM":0.29,"reliefTone":{"dark_mul_linear":[0.55,0.52,0.53],"formula":"t = clamp(h / 0.075, -1, 1); albedo_linear *= t < 0 ? mix(1, (0.55, 0.52, 0.53), -t) : mix(1, (1.10, 1.05, 0.96), t)","meaning":"hollows read dark / damp (humus brown), rises warmer / drier ginger-tan needle drift","scale_m":0.075,"warm_mul_linear":[1.1,1.05,0.96]},"tileM":20.0,"view":25,"width":256},"scatter":{"alphaCutoff":0.5,"props":{"sitka_branch_dead_a":{"densityPerM2":0.03,"dimensionsM":{"height_y_gltf":0.0761,"length_x":0.979,"width_z_gltf":0.2397},"footprintRadiusM":0.5009,"index":15,"indexCount":246,"normal":13,"position":12,"positionMax":[0.48950615525245667,0.05612892657518387,0.1198396310210228],"positionMin":[-0.48950615525245667,-0.019999999552965164,-0.1198396310210228],"triangles":82,"uv":14,"uvMax":[0.9183333516120911,0.533739447593689],"uvMin":[0.0,0.375],"vertexCount":76},"sitka_hummock_moss":{"densityPerM2":0.018,"dimensionsM":{"height_y_gltf":0.1699,"length_x":0.8695,"width_z_gltf":0.7089},"footprintRadiusM":0.4562,"index":11,"indexCount":264,"normal":9,"position":8,"positionMax":[0.4347747266292572,0.14494359493255615,0.35446128249168396],"positionMin":[-0.4347747266292572,-0.02500000037252903,-0.35446128249168396],"triangles":88,"uv":10,"uvMax":[0.9896276593208313,0.9896276593208313],"uvMin":[0.5103723406791687,0.5103723406791687],"vertexCount":53},"sitka_litter_clump_a":{"densityPerM2":0.04,"dimensionsM":{"height_y_gltf":0.0588,"length_x":0.6837,"width_z_gltf":0.5481},"footprintRadiusM":0.4028,"index":19,"indexCount":186,"normal":17,"position":16,"positionMax":[0.34186476469039917,0.038763612508773804,0.27405306696891785],"positionMin":[-0.34186476469039917,-0.019999999552965164,-0.27405306696891785],"triangles":62,"uv":18,"uvMax":[0.4999927282333374,0.999984085559845],"uvMin":[0.2929760217666626,0.5468908548355103],"vertexCount":43},"sitka_moss_a":{"densityPerM2":0.035,"dimensionsM":{"height_y_gltf":0.0616,"length_x":0.306,"width_z_gltf":0.2971},"footprintRadiusM":0.1795,"index":3,"indexCount":168,"normal":1,"position":0,"positionMax":[0.15301263332366943,0.05660049617290497,0.14855995774269104],"positionMin":[-0.15301263332366943,-0.004999999888241291,-0.14855995774269104],"triangles":56,"uv":2,"uvMax":[0.9954627752304077,0.9954627752304077],"uvMin":[0.5045372247695923,0.5045372247695923],"vertexCount":37},"sitka_moss_b":{"densityPerM2":0.035,"dimensionsM":{"height_y_gltf":0.0433,"length_x":0.4306,"width_z_gltf":0.281},"footprintRadiusM":0.2295,"index":7,"indexCount":168,"normal":5,"position":4,"positionMax":[0.21527665853500366,0.03827836737036705,0.14048536121845245],"positionMin":[-0.21527665853500366,-0.004999999888241291,-0.14048536121845245],"triangles":56,"uv":6,"uvMax":[0.996981143951416,0.996981143951416],"uvMin":[0.503018856048584,0.503018856048584],"vertexCount":37}},"texture":"sitka-floor-scatter"},"source":{"files":{"asset-manifest.json":"d3f10b75aca695de520948b79f743c7df836d2c6b9cd148218e5f3b29b087c2f","glb/sitka_extraction_rack_strip.glb":"ca61a8a3076c484a7c785815830ef6232efa60142b19b48db231108584bc09a8","glb/sitka_floor_scatter_pack.glb":"1823f4410b25ad53ea0df6beafb3e4eaec651a45d9fb19698458753df299b65d","textures/sitka_floor_microrelief_height_16bit.png":"7ba57dd819b3a3e9ec387060fcca91054449b78db77783325700c0a25f06482d","textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png":"3412fc87faa9a1299081248d6f3c7f42617c3e6b1dc23491eb26b7dc4b6af028","textures/sitka_needle_litter/sitka_needle_litter_1024_albedo.png":"030b8fac4df0085fdb7cd4f16f5d93ded1e6e98fe3204bd938e8dc6518d6012a","textures/sitka_needle_moss/sitka_needle_moss_1024_albedo.png":"f4458af3db9f599ad4853b39d3e828b8a98b7f9acfcaf7009c0af8e77654a223","textures/sitka_rack_microrelief_height.png":"6008098dca5fc63210907b606f6c24697bc2c7ccbe92b1ab76eda4142d0b12c1","textures/sitka_rack_overlay_1024_albedo.png":"4d7aa1d86a3ff021ea7dc85c305b8838c36ce4aa44f221b55889747e9643d61e","textures/sitka_rack_overlay_1024_normal.png":"e58c090833525487eae04227be4766a91fd03a06ddc8d694d3ab97a4b01984a1","textures/sitka_rack_overlay_1024_roughness.png":"911cb157fcedd36a5f8778decf4075ba0230510c4cb18c4460a85879b076f259"},"manifestSha256":"d3f10b75aca695de520948b79f743c7df836d2c6b9cd148218e5f3b29b087c2f","pack":"Sitka-Ground-Litter-20261203/exports"},"views":[["u16",0,222],["i8",224,111],["u16",336,148],["u16",484,336],["u16",820,222],["i8",1044,111],["u16",1156,148],["u16",1304,336],["u16",1640,318],["i8",1960,159],["u16",2120,212],["u16",2332,528],["u16",2860,456],["i8",3316,228],["u16",3544,304],["u16",3848,492],["u16",4340,258],["i8",4600,129],["u16",4732,172],["u16",4904,372],["u16",5276,1308],["i8",6584,654],["u16",7240,872],["u16",8112,2016],["u16",10128,163840],["u16",173968,131072]]};
const GROUND_PAYLOAD_MESH = {"ground": [0, 305040]};
const GROUND_PAYLOAD_TEXTURES = {
  "sitka-floor": { meta: {"channels":3,"colorSpace":"srgb","height":512,"meanHex":"#775a41","role":"color","sha256":"0adfc5358ab701fbde8be18bad88f3933faaaf05fe2459da2f8ba66ed3c7dc94","width":512}, file: {"pack": "ground", "offset": 305040, "bytes": 571879, "mime": "image/png"} },
  "sitka-floor-moss": { meta: {"channels":3,"colorSpace":"srgb","height":512,"meanHex":"#765a40","role":"color","sha256":"6f509dfd380e512d9dbf9689dfe67078e4cd2a0cf09ae9afca126d83f6636485","width":512}, file: {"pack": "ground", "offset": 876919, "bytes": 583591, "mime": "image/png"} },
  "sitka-floor-scatter": { meta: {"channels":4,"colorSpace":"srgb","height":256,"meanHex":"#67543c","role":"cutout","sha256":"40b70efd1ad3d8b6202bf450149be62d12730bb77d0d4fd3d7725a0d61c081cd","width":256}, file: {"pack": "ground", "offset": 1460510, "bytes": 106256, "mime": "image/png"} },
  "sitka-rack-albedo": { meta: {"channels":3,"colorSpace":"srgb","height":512,"meanHex":"#684e39","role":"color","sha256":"05e910626d0fcb5ddf3edc29610e8377813cc42444896a33d3baa0cc3c97baa6","width":512}, file: {"pack": "ground", "offset": 1566766, "bytes": 557804, "mime": "image/png"} },
  "sitka-rack-normal": { meta: {"channels":3,"colorSpace":"linear","height":512,"meanHex":"#807ffe","role":"normal","sha256":"b78c0924abca4b1408948a2b2b96e090277dc9dc15c05368a197600b2181e5fc","width":512}, file: {"pack": "ground", "offset": 2124570, "bytes": 520404, "mime": "image/png"} },
  "sitka-rack-roughness": { meta: {"channels":3,"colorSpace":"linear","height":512,"meanHex":"#e8e8e8","role":"data","sha256":"18ebc6e824c3a3bc9c4dfda3e52832399b2e4d46c140bc8e6eee6b530a59afd7","width":512}, file: {"pack": "ground", "offset": 2644974, "bytes": 169615, "mime": "image/png"} },
};
// ==== END GENERATED GROUND PAYLOAD ==== //

// ==== BEGIN GENERATED PINE PAYLOAD (view25d/assets/pack-pine.py; regenerate, never edit by hand) ==== //
// Offline conversion of the approved Pass 3 Scots pine (nine GLBs + six 1k textures, each pinned by SHA-256).
// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.
const PINE_PAYLOAD_META = {"format":"ccf-view25d-pine/1","materials":{"scots-pine-bark":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"normalScale":1.4},"scots-pine-bark-upper":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"normalScale":1.0},"scots-pine-foliage":{"alpha":"MASK","alphaCutoff":0.44999998807907104,"doubleSided":true,"normalScale":0.8}},"models":{"scots-pine:dominant:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":63,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5647116899490356,0.5972020030021667,0.3915725648403168],"doubleSided":false,"index":64,"indexCount":672,"node":"Trunk","normal":61,"normalScale":1.4,"position":60,"positionMax":[0.3510209321975708,11.442742347717285,0.3403638005256653],"positionMin":[-0.7730509042739868,-0.20000000298023224,-1.3210989236831665],"texture":"scots-pine-bark","uv":62,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-16.81818199157715],"vertexCount":162},{"alpha":"OPAQUE","alphaCutoff":null,"color":68,"colorMax":[1.0,0.9473066926002502,0.9130988121032715],"colorMin":[0.7681514024734497,0.7605247497558594,0.7529424428939819],"doubleSided":false,"index":69,"indexCount":300,"node":"Trunk","normal":66,"normalScale":1.0,"position":65,"positionMax":[0.04439677298069,16.0,0.15390919148921967],"positionMin":[-0.35317447781562805,6.199999809265137,-0.15084528923034668],"texture":"scots-pine-bark-upper","uv":67,"uvMax":[1.0,-5.888888835906982],"uvMin":[0.0,-28.090909957885742],"vertexCount":69},{"alpha":"OPAQUE","alphaCutoff":null,"color":73,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[0.9215819239616394,0.8631573915481567,0.7991029620170593],"doubleSided":false,"index":74,"indexCount":4974,"node":"Crown","normal":71,"normalScale":1.0,"position":70,"positionMax":[2.232210159301758,19.76972770690918,2.4187183380126953],"positionMin":[-2.5111136436462402,11.744003295898438,-3.017895221710205],"texture":"scots-pine-bark-upper","uv":72,"uvMax":[1.0,1.0],"uvMin":[0.0,-8.719701766967773],"vertexCount":1088},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":78,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6514058113098145,0.6653874516487122,0.6444798707962036],"doubleSided":true,"index":79,"indexCount":18894,"node":"Crown","normal":76,"normalScale":0.8,"position":75,"positionMax":[2.93869686126709,20.297300338745117,3.212935209274292],"positionMin":[-3.3827128410339355,11.404961585998535,-3.7893946170806885],"texture":"scots-pine-foliage","uv":77,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":12596}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_02","source":"exports/scots-pine-mature-seed02-lod0.glb","sourceSha256":"d4a624d7482a246c0f4fb08b77bfcafdd341f54631e34563280f4430a57cd5e3","speciesId":"scots-pine","triangles":8280,"variant":"dominant"},"scots-pine:dominant:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":83,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5647116899490356,0.5972020030021667,0.3915725648403168],"doubleSided":false,"index":84,"indexCount":276,"node":"Trunk","normal":81,"normalScale":1.4,"position":80,"positionMax":[0.3153528571128845,11.442742347717285,0.23727121949195862],"positionMin":[-0.30202096700668335,-0.20000000298023224,-0.2108757048845291],"texture":"scots-pine-bark","uv":82,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":73},{"alpha":"OPAQUE","alphaCutoff":null,"color":88,"colorMax":[1.0,0.9473066926002502,0.9130988121032715],"colorMin":[0.7835380434989929,0.7681514024734497,0.7605247497558594],"doubleSided":false,"index":89,"indexCount":120,"node":"Trunk","normal":86,"normalScale":1.0,"position":85,"positionMax":[0.00463472306728363,16.0,0.13737060129642487],"positionMin":[-0.3582480549812317,7.0,-0.14325502514839172],"texture":"scots-pine-bark-upper","uv":87,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":32},{"alpha":"OPAQUE","alphaCutoff":null,"color":93,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":94,"indexCount":2160,"node":"Crown","normal":91,"normalScale":1.0,"position":90,"positionMax":[2.2316722869873047,19.692041397094727,2.41770339012146],"positionMin":[-2.5641930103302,11.736356735229492,-3.0128397941589355],"texture":"scots-pine-bark-upper","uv":92,"uvMax":[1.0,1.0],"uvMin":[0.0,-8.42236614227295],"vertexCount":510},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":98,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6866854429244995,0.6866854429244995,0.6653874516487122],"doubleSided":true,"index":99,"indexCount":4824,"node":"Crown","normal":96,"normalScale":0.8,"position":95,"positionMax":[3.3433382511138916,20.52281951904297,3.3346166610717773],"positionMin":[-3.9367361068725586,11.378987312316895,-3.8747804164886475],"texture":"scots-pine-foliage","uv":97,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":3216}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_02","source":"exports/scots-pine-mature-seed02-lod1.glb","sourceSha256":"273b4cf111825d31e18aea429ff905e6a28c385617f38a03c2edb9813e0a3f4d","speciesId":"scots-pine","triangles":2460,"variant":"dominant"},"scots-pine:dominant:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":103,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5711250305175781,0.7304610013961792,0.40197786688804626],"doubleSided":false,"index":104,"indexCount":168,"node":"Trunk","normal":101,"normalScale":1.4,"position":100,"positionMax":[0.3153528571128845,9.0,0.23042631149291992],"positionMin":[-0.20699530839920044,-0.20000000298023224,-0.219684436917305],"texture":"scots-pine-bark","uv":102,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":42},{"alpha":"OPAQUE","alphaCutoff":null,"color":108,"colorMax":[1.0,0.9559735059738159,0.9215819239616394],"colorMin":[0.8069524765014648,0.7835380434989929,0.7605247497558594],"doubleSided":false,"index":109,"indexCount":102,"node":"Trunk","normal":106,"normalScale":1.0,"position":105,"positionMax":[0.00463472306728363,16.0,0.1487702578306198],"positionMin":[-0.3430769443511963,7.0,-0.14807692170143127],"texture":"scots-pine-bark-upper","uv":107,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":28},{"alpha":"OPAQUE","alphaCutoff":null,"color":113,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":114,"indexCount":216,"node":"Crown","normal":111,"normalScale":1.0,"position":110,"positionMax":[2.231607437133789,19.688859939575195,2.41796875],"positionMin":[-2.456660032272339,11.768327713012695,-2.899595260620117],"texture":"scots-pine-bark-upper","uv":112,"uvMax":[1.0,1.0],"uvMin":[0.0,-7.158576011657715],"vertexCount":96},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":118,"colorMax":[1.0,1.0,1.0],"colorMin":[0.7454044818878174,0.7304610013961792,0.7304610013961792],"doubleSided":true,"index":119,"indexCount":588,"node":"Crown","normal":116,"normalScale":0.8,"position":115,"positionMax":[3.6345291137695312,20.798269271850586,3.826350212097168],"positionMin":[-3.9672603607177734,11.005208969116211,-4.354918003082275],"texture":"scots-pine-foliage","uv":117,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":392}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_02","source":"exports/scots-pine-mature-seed02-lod2.glb","sourceSha256":"ac8d6872cca9c52b5135d9e28e2535f8a95c57a48dc3e7a1b7b7ae33de3ba98b","speciesId":"scots-pine","triangles":358,"variant":"dominant"},"scots-pine:mature:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5711250305175781,0.5972020030021667,0.3915725648403168],"doubleSided":false,"index":4,"indexCount":786,"node":"Trunk","normal":1,"normalScale":1.4,"position":0,"positionMax":[0.30210548639297485,9.844746589660645,1.3640549182891846],"positionMin":[-1.1796103715896606,-0.20000000298023224,-0.2751091718673706],"texture":"scots-pine-bark","uv":2,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-16.81818199157715],"vertexCount":200},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[1.0,0.9559735059738159,0.9215819239616394],"colorMin":[0.7835380434989929,0.7681514024734497,0.7605247497558594],"doubleSided":false,"index":9,"indexCount":294,"node":"Trunk","normal":6,"normalScale":1.0,"position":5,"positionMax":[0.15033389627933502,16.0,0.23838451504707336],"positionMin":[-0.48305222392082214,6.199999809265137,-0.03334623947739601],"texture":"scots-pine-bark-upper","uv":7,"uvMax":[1.0,-5.888888835906982],"uvMin":[0.0,-28.090909957885742],"vertexCount":68},{"alpha":"OPAQUE","alphaCutoff":null,"color":13,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[0.9215819239616394,0.8631573915481567,0.7991029620170593],"doubleSided":false,"index":14,"indexCount":5844,"node":"Crown","normal":11,"normalScale":1.0,"position":10,"positionMax":[2.514387369155884,19.829130172729492,2.5632686614990234],"positionMin":[-2.8910675048828125,11.2935791015625,-2.71866774559021],"texture":"scots-pine-bark-upper","uv":12,"uvMax":[1.0,1.0],"uvMin":[0.0,-8.83903980255127],"vertexCount":1284},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":18,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6514058113098145,0.6724433302879333,0.6444798707962036],"doubleSided":true,"index":19,"indexCount":21960,"node":"Crown","normal":16,"normalScale":0.8,"position":15,"positionMax":[3.3248133659362793,20.609477996826172,3.254420518875122],"positionMin":[-3.594777822494507,10.933072090148926,-3.2440414428710938],"texture":"scots-pine-foliage","uv":17,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":14640}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_01","source":"exports/scots-pine-mature-lod0.glb","sourceSha256":"747a1651b546f17a35cc9f0be6c3cae4720e167934c74d7c91d6a056dc12e666","speciesId":"scots-pine","triangles":9628,"variant":"mature"},"scots-pine:mature:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5711250305175781,0.5972020030021667,0.3915725648403168],"doubleSided":false,"index":24,"indexCount":372,"node":"Trunk","normal":21,"normalScale":1.4,"position":20,"positionMax":[0.30210548639297485,9.818363189697266,0.2692369222640991],"positionMin":[-0.3348124921321869,-0.20000000298023224,-0.2178526073694229],"texture":"scots-pine-bark","uv":22,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":106},{"alpha":"OPAQUE","alphaCutoff":null,"color":28,"colorMax":[1.0,0.9559735059738159,0.9473066926002502],"colorMin":[0.7912981510162354,0.7835380434989929,0.7681514024734497],"doubleSided":false,"index":29,"indexCount":132,"node":"Trunk","normal":26,"normalScale":1.0,"position":25,"positionMax":[0.19686885178089142,16.0,0.22187653183937073],"positionMin":[-0.4881258010864258,7.0,-0.025755971670150757],"texture":"scots-pine-bark-upper","uv":27,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":34},{"alpha":"OPAQUE","alphaCutoff":null,"color":33,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":34,"indexCount":2550,"node":"Crown","normal":31,"normalScale":1.0,"position":30,"positionMax":[2.5139565467834473,19.82698631286621,2.5624709129333496],"positionMin":[-2.8440210819244385,11.293586730957031,-2.7180917263031006],"texture":"scots-pine-bark-upper","uv":32,"uvMax":[1.0,1.0],"uvMin":[0.0,-8.903539657592773],"vertexCount":606},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":38,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6938719153404236,0.6866854429244995,0.6866854429244995],"doubleSided":true,"index":39,"indexCount":5328,"node":"Crown","normal":36,"normalScale":0.8,"position":35,"positionMax":[3.724252700805664,20.745492935180664,3.6889970302581787],"positionMin":[-3.9315946102142334,10.630248069763184,-3.3518497943878174],"texture":"scots-pine-foliage","uv":37,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":3552}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_01","source":"exports/scots-pine-mature-lod1.glb","sourceSha256":"100ec967e23f68cb254f6339966648c75c01bd28ee533bfcad28a644464d7686","speciesId":"scots-pine","triangles":2794,"variant":"mature"},"scots-pine:mature:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":43,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5647116899490356,0.7304610013961792,0.3915725648403168],"doubleSided":false,"index":44,"indexCount":162,"node":"Trunk","normal":41,"normalScale":1.4,"position":40,"positionMax":[0.30210548639297485,9.0,0.23711225390434265],"positionMin":[-0.194112628698349,-0.20000000298023224,-0.24336835741996765],"texture":"scots-pine-bark","uv":42,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":40},{"alpha":"OPAQUE","alphaCutoff":null,"color":48,"colorMax":[1.0,0.9559735059738159,0.9130988121032715],"colorMin":[0.7835380434989929,0.7758224606513977,0.7681514024734497],"doubleSided":false,"index":49,"indexCount":108,"node":"Trunk","normal":46,"normalScale":1.0,"position":45,"positionMax":[0.19686885178089142,16.0,0.23090043663978577],"positionMin":[-0.4729546904563904,7.0,-0.030577871948480606],"texture":"scots-pine-bark-upper","uv":47,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":29},{"alpha":"OPAQUE","alphaCutoff":null,"color":53,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":54,"indexCount":288,"node":"Crown","normal":51,"normalScale":1.0,"position":50,"positionMax":[2.510542392730713,19.822996139526367,2.560879945755005],"positionMin":[-2.767808675765991,11.76593017578125,-2.3931217193603516],"texture":"scots-pine-bark-upper","uv":52,"uvMax":[1.0,1.0],"uvMin":[0.0,-7.326859474182129],"vertexCount":128},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":58,"colorMax":[1.0,1.0,1.0],"colorMin":[0.7230552434921265,0.7379106879234314,0.7156936526298523],"doubleSided":true,"index":59,"indexCount":672,"node":"Crown","normal":56,"normalScale":0.8,"position":55,"positionMax":[3.836293935775757,21.009021759033203,4.261716365814209],"positionMin":[-4.017264366149902,10.244701385498047,-3.6705567836761475],"texture":"scots-pine-foliage","uv":57,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":448}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_01","source":"exports/scots-pine-mature-lod2.glb","sourceSha256":"988e2f3586c7cb45ad44e9f3cb2baf65e3f33c149926bb08a7a896e8892a5156","speciesId":"scots-pine","triangles":410,"variant":"mature"},"scots-pine:suppressed:0":{"kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":123,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5647116899490356,0.5972020030021667,0.3864295184612274],"doubleSided":false,"index":124,"indexCount":738,"node":"Trunk","normal":121,"normalScale":1.4,"position":120,"positionMax":[0.24634602665901184,10.81017780303955,0.8267916440963745],"positionMin":[-1.2221406698226929,-0.20000000298023224,-1.2659387588500977],"texture":"scots-pine-bark","uv":122,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-14.636363983154297],"vertexCount":184},{"alpha":"OPAQUE","alphaCutoff":null,"color":128,"colorMax":[1.0,0.9559735059738159,0.9215819239616394],"colorMin":[0.7835380434989929,0.7681514024734497,0.7605247497558594],"doubleSided":false,"index":129,"indexCount":306,"node":"Trunk","normal":126,"normalScale":1.0,"position":125,"positionMax":[0.19185560941696167,16.0,0.22328166663646698],"positionMin":[-0.051426373422145844,7.400000095367432,-0.05978835001587868],"texture":"scots-pine-bark-upper","uv":127,"uvMax":[1.0,-7.222222328186035],"uvMin":[0.0,-28.090909957885742],"vertexCount":69},{"alpha":"OPAQUE","alphaCutoff":null,"color":133,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[0.9215819239616394,0.8631573915481567,0.7991029620170593],"doubleSided":false,"index":134,"indexCount":5442,"node":"Crown","normal":131,"normalScale":1.0,"position":130,"positionMax":[2.840982437133789,19.879898071289062,2.3105430603027344],"positionMin":[-2.484565496444702,11.366202354431152,-2.1835687160491943],"texture":"scots-pine-bark-upper","uv":132,"uvMax":[1.0,1.0],"uvMin":[0.0,-9.01719856262207],"vertexCount":1200},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":138,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6444798707962036,0.6514058113098145,0.6444798707962036],"doubleSided":true,"index":139,"indexCount":22506,"node":"Crown","normal":136,"normalScale":0.8,"position":135,"positionMax":[3.496046304702759,20.647964477539062,3.1700873374938965],"positionMin":[-3.2223973274230957,10.869105339050293,-2.9454782009124756],"texture":"scots-pine-foliage","uv":137,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":15004}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_03","source":"exports/scots-pine-mature-seed03-lod0.glb","sourceSha256":"3332f776fad7437be383e6f474707dcad549bf600b39b1a2e20a706bb66cdc1f","speciesId":"scots-pine","triangles":9664,"variant":"suppressed"},"scots-pine:suppressed:1":{"kind":"living-tree","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":143,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5647116899490356,0.5972020030021667,0.3864295184612274],"doubleSided":false,"index":144,"indexCount":348,"node":"Trunk","normal":141,"normalScale":1.4,"position":140,"positionMax":[0.22402258217334747,10.624266624450684,0.2470085322856903],"positionMin":[-0.2549251914024353,-0.20000000298023224,-0.2660631239414215],"texture":"scots-pine-bark","uv":142,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":97},{"alpha":"OPAQUE","alphaCutoff":null,"color":148,"colorMax":[1.0,0.9473066926002502,0.9386857748031616],"colorMin":[0.8631573915481567,0.8148468136787415,0.7681514024734497],"doubleSided":false,"index":149,"indexCount":120,"node":"Trunk","normal":146,"normalScale":1.0,"position":145,"positionMax":[0.1737673580646515,16.0,0.2166084200143814],"positionMin":[-0.054491132497787476,7.0,-0.04445753991603851],"texture":"scots-pine-bark-upper","uv":147,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":32},{"alpha":"OPAQUE","alphaCutoff":null,"color":153,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":154,"indexCount":2160,"node":"Crown","normal":151,"normalScale":1.0,"position":150,"positionMax":[2.801363706588745,19.8798885345459,2.0792856216430664],"positionMin":[-2.231729507446289,11.405233383178711,-2.182889223098755],"texture":"scots-pine-bark-upper","uv":152,"uvMax":[1.0,1.0],"uvMin":[0.0,-8.772370338439941],"vertexCount":516},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":158,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6653874516487122,0.679542601108551,0.6724433302879333],"doubleSided":true,"index":159,"indexCount":5628,"node":"Crown","normal":156,"normalScale":0.8,"position":155,"positionMax":[3.680928945541382,20.830425262451172,3.2255306243896484],"positionMin":[-3.482170581817627,10.838948249816895,-3.281067371368408],"texture":"scots-pine-foliage","uv":157,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":3752}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_03","source":"exports/scots-pine-mature-seed03-lod1.glb","sourceSha256":"e41449b2467e49e2c813b317c3b3812ce4db0aa7c9ba662f15e7a82c5762a1bd","speciesId":"scots-pine","triangles":2752,"variant":"suppressed"},"scots-pine:suppressed:2":{"kind":"living-tree","lod":2,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":163,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5711250305175781,0.7304610013961792,0.39675530791282654],"doubleSided":false,"index":164,"indexCount":162,"node":"Trunk","normal":161,"normalScale":1.4,"position":160,"positionMax":[0.22402258217334747,9.0,0.23457714915275574],"positionMin":[-0.24750830233097076,-0.20000000298023224,-0.24416658282279968],"texture":"scots-pine-bark","uv":162,"uvMax":[1.0,1.2222222089767456],"uvMin":[0.0,-15.363636016845703],"vertexCount":40},{"alpha":"OPAQUE","alphaCutoff":null,"color":168,"colorMax":[1.0,0.9559735059738159,0.9215819239616394],"colorMin":[0.7529424428939819,0.7529424428939819,0.7529424428939819],"doubleSided":false,"index":169,"indexCount":108,"node":"Trunk","normal":166,"normalScale":1.0,"position":165,"positionMax":[0.19947431981563568,16.0,0.22093302011489868],"positionMin":[-0.03932002931833267,7.0,-0.05137075483798981],"texture":"scots-pine-bark-upper","uv":167,"uvMax":[1.0,-6.777777671813965],"uvMin":[0.0,-28.090909957885742],"vertexCount":29},{"alpha":"OPAQUE","alphaCutoff":null,"color":173,"colorMax":[1.0,0.9301110506057739,0.8227859735488892],"colorMin":[1.0,0.9301110506057739,0.8227859735488892],"doubleSided":false,"index":174,"indexCount":252,"node":"Crown","normal":171,"normalScale":1.0,"position":170,"positionMax":[2.7963502407073975,19.876005172729492,2.0767745971679688],"positionMin":[-1.921565055847168,11.766016006469727,-2.1813602447509766],"texture":"scots-pine-bark-upper","uv":172,"uvMax":[1.0,1.0],"uvMin":[0.0,-6.837518215179443],"vertexCount":112},{"alpha":"MASK","alphaCutoff":0.44999998807907104,"color":178,"colorMax":[1.0,1.0,1.0],"colorMin":[0.6938719153404236,0.7011020183563232,0.679542601108551],"doubleSided":true,"index":179,"indexCount":684,"node":"Crown","normal":176,"normalScale":0.8,"position":175,"positionMax":[4.081060409545898,20.922147750854492,3.6945178508758545],"positionMin":[-3.8925113677978516,10.636495590209961,-3.882838010787964],"texture":"scots-pine-foliage","uv":177,"uvMax":[1.0,1.0],"uvMin":[0.0,0.0],"vertexCount":456}],"reference":{"crownBaseM":11.8,"crownRadiusM":3.1,"dbhM":0.36,"heightM":20.0},"seed":"pine_seed_03","source":"exports/scots-pine-mature-seed03-lod2.glb","sourceSha256":"d15d969c15ed9bc42858e9bfed696b246441e1221f54bb7761553db2e5dfa457","speciesId":"scots-pine","triangles":402,"variant":"suppressed"}},"source":{"files":{"exports/scots-pine-mature-lod0.glb":"747a1651b546f17a35cc9f0be6c3cae4720e167934c74d7c91d6a056dc12e666","exports/scots-pine-mature-lod1.glb":"100ec967e23f68cb254f6339966648c75c01bd28ee533bfcad28a644464d7686","exports/scots-pine-mature-lod2.glb":"988e2f3586c7cb45ad44e9f3cb2baf65e3f33c149926bb08a7a896e8892a5156","exports/scots-pine-mature-seed02-lod0.glb":"d4a624d7482a246c0f4fb08b77bfcafdd341f54631e34563280f4430a57cd5e3","exports/scots-pine-mature-seed02-lod1.glb":"273b4cf111825d31e18aea429ff905e6a28c385617f38a03c2edb9813e0a3f4d","exports/scots-pine-mature-seed02-lod2.glb":"ac8d6872cca9c52b5135d9e28e2535f8a95c57a48dc3e7a1b7b7ae33de3ba98b","exports/scots-pine-mature-seed03-lod0.glb":"3332f776fad7437be383e6f474707dcad549bf600b39b1a2e20a706bb66cdc1f","exports/scots-pine-mature-seed03-lod1.glb":"e41449b2467e49e2c813b317c3b3812ce4db0aa7c9ba662f15e7a82c5762a1bd","exports/scots-pine-mature-seed03-lod2.glb":"d15d969c15ed9bc42858e9bfed696b246441e1221f54bb7761553db2e5dfa457"},"pass":"Scots pine polish pass 3","workshop":"Realistic-Tree-Pilot-20261202"},"species":"scots-pine","views":[["u16",0,1200],["i8",1200,600],["u16",1800,800],["u16",2600,1200],["u16",3800,1572],["u16",5372,408],["i8",5780,204],["u16",5984,272],["u16",6256,408],["u16",6664,588],["u16",7252,7704],["i8",14956,3852],["u16",18808,5136],["u16",23944,7704],["u16",31648,11688],["u16",43336,87840],["i8",131176,43920],["u16",175096,58560],["u16",233656,87840],["u16",321496,43920],["u16",365416,636],["i8",366052,318],["u16",366372,424],["u16",366796,636],["u16",367432,744],["u16",368176,204],["i8",368380,102],["u16",368484,136],["u16",368620,204],["u16",368824,264],["u16",369088,3636],["i8",372724,1818],["u16",374544,2424],["u16",376968,3636],["u16",380604,5100],["u16",385704,21312],["i8",407016,10656],["u16",417672,14208],["u16",431880,21312],["u16",453192,10656],["u16",463848,240],["i8",464088,120],["u16",464208,160],["u16",464368,240],["u16",464608,324],["u16",464932,174],["i8",465108,87],["u16",465196,116],["u16",465312,174],["u16",465488,216],["u16",465704,768],["i8",466472,384],["u16",466856,512],["u16",467368,768],["u16",468136,576],["u16",468712,2688],["i8",471400,1344],["u16",472744,1792],["u16",474536,2688],["u16",477224,1344],["u16",478568,972],["i8",479540,486],["u16",480028,648],["u16",480676,972],["u16",481648,1344],["u16",482992,414],["i8",483408,207],["u16",483616,276],["u16",483892,414],["u16",484308,600],["u16",484908,6528],["i8",491436,3264],["u16",494700,4352],["u16",499052,6528],["u16",505580,9948],["u16",515528,75576],["i8",591104,37788],["u16",628892,50384],["u16",679276,75576],["u16",754852,37788],["u16",792640,438],["i8",793080,219],["u16",793300,292],["u16",793592,438],["u16",794032,552],["u16",794584,192],["i8",794776,96],["u16",794872,128],["u16",795000,192],["u16",795192,240],["u16",795432,3060],["i8",798492,1530],["u16",800024,2040],["u16",802064,3060],["u16",805124,4320],["u16",809444,19296],["i8",828740,9648],["u16",838388,12864],["u16",851252,19296],["u16",870548,9648],["u16",880196,252],["i8",880448,126],["u16",880576,168],["u16",880744,252],["u16",880996,336],["u16",881332,168],["i8",881500,84],["u16",881584,112],["u16",881696,168],["u16",881864,204],["u16",882068,576],["i8",882644,288],["u16",882932,384],["u16",883316,576],["u16",883892,432],["u16",884324,2352],["i8",886676,1176],["u16",887852,1568],["u16",889420,2352],["u16",891772,1176],["u16",892948,1104],["i8",894052,552],["u16",894604,736],["u16",895340,1104],["u16",896444,1476],["u16",897920,414],["i8",898336,207],["u16",898544,276],["u16",898820,414],["u16",899236,612],["u16",899848,7200],["i8",907048,3600],["u16",910648,4800],["u16",915448,7200],["u16",922648,10884],["u16",933532,90024],["i8",1023556,45012],["u16",1068568,60016],["u16",1128584,90024],["u16",1218608,45012],["u16",1263620,582],["i8",1264204,291],["u16",1264496,388],["u16",1264884,582],["u16",1265468,696],["u16",1266164,192],["i8",1266356,96],["u16",1266452,128],["u16",1266580,192],["u16",1266772,240],["u16",1267012,3096],["i8",1270108,1548],["u16",1271656,2064],["u16",1273720,3096],["u16",1276816,4320],["u16",1281136,22512],["i8",1303648,11256],["u16",1314904,15008],["u16",1329912,22512],["u16",1352424,11256],["u16",1363680,240],["i8",1363920,120],["u16",1364040,160],["u16",1364200,240],["u16",1364440,324],["u16",1364764,174],["i8",1364940,87],["u16",1365028,116],["u16",1365144,174],["u16",1365320,216],["u16",1365536,672],["i8",1366208,336],["u16",1366544,448],["u16",1366992,672],["u16",1367664,504],["u16",1368168,2736],["i8",1370904,1368],["u16",1372272,1824],["u16",1374096,2736],["u16",1376832,1368]]};
const PINE_PAYLOAD_MESH = {"pine": [0, 1378200]};
const PINE_PAYLOAD_TEXTURES = {
  "scots-pine-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"color","sha256":"1ce5360af8970dace873950fd6df348b02f6d659eb2a7e47e0ee10333770f377","width":1024}, file: {"pack": "pine", "offset": 1378200, "bytes": 312210, "mime": "image/jpeg"} },
  "scots-pine-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","sha256":"7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b","width":1024}, file: {"pack": "pine", "offset": 1690410, "bytes": 469004, "mime": "image/jpeg"} },
  "scots-pine-bark-upper": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"color","sha256":"cbc9422669a12cd807f49e160c29c7a173401d583464856d7a8bb88333fdaf59","width":1024}, file: {"pack": "pine", "offset": 2159414, "bytes": 447215, "mime": "image/jpeg"} },
  "scots-pine-bark-upper-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","sha256":"0ab2722da68651710c22fee5f02a6f633e53137d3983c15ce58bb371e13aa9bd","width":1024}, file: {"pack": "pine", "offset": 2606629, "bytes": 397331, "mime": "image/jpeg"} },
  "scots-pine-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":"#4e5b45","mime":"image/png","role":"cutout","sha256":"6db8c90ce2f7f609fde5aa59bbbe02957ce41808310d0da7efb035f2e48546a3","width":1024}, file: {"pack": "pine", "offset": 3003960, "bytes": 687264, "mime": "image/png"} },
  "scots-pine-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":"#7e7cfc","mime":"image/png","role":"normal","sha256":"70292c2aba593e30dc8bd1b3274b098b9203f16e7f36ca427563ccb3de98a3db","width":1024}, file: {"pack": "pine", "offset": 3691224, "bytes": 579865, "mime": "image/png"} },
};
// ==== END GENERATED PINE PAYLOAD ==== //

// ==== BEGIN GENERATED TREES PAYLOAD (view25d/assets/pack-trees.py; regenerate, never edit by hand) ==== //
// Offline conversion of the realistic Sitka spruce Pass 7 (interior / edge / open-grown), sessile oak Pass 5 (woodland /
// open-grown) and European beech Pass 5 (woodland / open-grown) stand trees: ONE full-quality model (tier 0) per growth
// form, drawn at every zoom (no LOD1 / LOD2, no impostor). 7 pinned GLBs, 12 embedded textures, each pinned by SHA-256.
// Replaces the V2 living-tree models of these species in place (same keys <species>:<variant>:0; oak and beech add
// <species>:open:0).
// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.
const TREES_PAYLOAD_META = {"beech":{"formOfVariant":{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"},"forms":{"interior":{"reference":{"crownBaseM":5.284,"crownRadiusM":3.5,"dbhM":0.427,"heightM":12.1},"variant":"mature"},"open":{"reference":{"crownBaseM":3.837,"crownRadiusM":5.5,"dbhM":0.634,"heightM":11.7},"variant":"open"}},"pass":5},"format":"ccf-view25d-trees/2","materials":{"beech-bark":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"glbMaterials":["Silver bark"],"impostor":false,"normalScale":1.0},"beech-foliage":{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"glbMaterials":["Summer sprays"],"impostor":false,"normalScale":1.0},"sessile-oak-bark":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"glbMaterials":["Oak bark"],"impostor":false,"normalScale":1.0},"sessile-oak-branch":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"glbMaterials":["Oak branches"],"impostor":false,"normalScale":1.0,"texture":"sessile-oak-bark"},"sessile-oak-foliage":{"alpha":"MASK","alphaCutoff":0.5,"doubleSided":true,"glbMaterials":["Oak foliage"],"impostor":false,"normalScale":0.88},"sitka-spruce-bark":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"glbMaterials":["Sitka bark","Sitka branches"],"impostor":false,"normalScale":1.12},"sitka-spruce-foliage":{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"glbMaterials":["Sitka foliage"],"impostor":false,"normalScale":0.84}},"models":{"beech:dominant:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.2240074723958969,0.22266343235969543,0.2186312973499298],"doubleSided":false,"index":4,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":1,"normalScale":1.0,"position":0,"positionMax":[3.0505197048187256,11.97998046875,2.8101119995117188],"positionMin":[-2.6011803150177,-0.05000000074505806,-2.874519109725952],"texture":"beech-bark","uv":2,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11446},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.13780787587165833,0.1776416301727295,0.3153110444545746],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":6,"normalScale":1.0,"position":5,"positionMax":[3.707723379135132,12.100000381469727,3.5043399333953857],"positionMin":[-3.292276620864868,4.257691383361816,-3.4956600666046143],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":9816}],"reference":{"crownBaseM":5.284,"crownRadiusM":3.5,"dbhM":0.427,"heightM":12.1},"source":"exports/european-beech-woodland-pass5.glb","sourceSha256":"02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2","speciesId":"beech","triangles":21710,"variant":"dominant"},"beech:mature:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.2240074723958969,0.22266343235969543,0.2186312973499298],"doubleSided":false,"index":4,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":1,"normalScale":1.0,"position":0,"positionMax":[3.0505197048187256,11.97998046875,2.8101119995117188],"positionMin":[-2.6011803150177,-0.05000000074505806,-2.874519109725952],"texture":"beech-bark","uv":2,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11446},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.13780787587165833,0.1776416301727295,0.3153110444545746],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":6,"normalScale":1.0,"position":5,"positionMax":[3.707723379135132,12.100000381469727,3.5043399333953857],"positionMin":[-3.292276620864868,4.257691383361816,-3.4956600666046143],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":9816}],"reference":{"crownBaseM":5.284,"crownRadiusM":3.5,"dbhM":0.427,"heightM":12.1},"source":"exports/european-beech-woodland-pass5.glb","sourceSha256":"02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2","speciesId":"beech","triangles":21710,"variant":"mature"},"beech:open:0":{"growthForm":"open","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":13,"colorMax":[1.0,1.0,1.0],"colorMin":[0.2236555963754654,0.22231367230415344,0.2182878702878952],"doubleSided":false,"index":14,"indexCount":60918,"material":"beech-bark","node":"Trunk","normal":11,"normalScale":1.0,"position":10,"positionMax":[4.561410427093506,11.307504653930664,4.667364597320557],"positionMin":[-4.572018623352051,-0.05000000074505806,-4.424011707305908],"texture":"beech-bark","uv":12,"uvMax":[1.2574328184127808,6.891233444213867],"uvMin":[0.0,0.0],"vertexCount":15510},{"alpha":"MASK","alphaCutoff":0.45,"color":18,"colorMax":[1.0,1.0,1.0],"colorMin":[0.1516195386648178,0.1919422149658203,0.325763463973999],"doubleSided":true,"index":19,"indexCount":33348,"material":"beech-foliage","node":"Crown","normal":16,"normalScale":1.0,"position":15,"positionMax":[5.458064556121826,11.699999809265137,5.628442764282227],"positionMin":[-5.541935443878174,2.6901960372924805,-5.371557235717773],"texture":"beech-foliage","uv":17,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":16674}],"reference":{"crownBaseM":3.837,"crownRadiusM":5.5,"dbhM":0.634,"heightM":11.7},"source":"exports/european-beech-open-pass5.glb","sourceSha256":"540b27914184bfd78162294ed2bfbf17948aabab1939dd486452507e81db0ae4","speciesId":"beech","triangles":31422,"variant":"open"},"beech:suppressed:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.2240074723958969,0.22266343235969543,0.2186312973499298],"doubleSided":false,"index":4,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":1,"normalScale":1.0,"position":0,"positionMax":[3.0505197048187256,11.97998046875,2.8101119995117188],"positionMin":[-2.6011803150177,-0.05000000074505806,-2.874519109725952],"texture":"beech-bark","uv":2,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11446},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.13780787587165833,0.1776416301727295,0.3153110444545746],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":6,"normalScale":1.0,"position":5,"positionMax":[3.707723379135132,12.100000381469727,3.5043399333953857],"positionMin":[-3.292276620864868,4.257691383361816,-3.4956600666046143],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":9816}],"reference":{"crownBaseM":5.284,"crownRadiusM":3.5,"dbhM":0.427,"heightM":12.1},"source":"exports/european-beech-woodland-pass5.glb","sourceSha256":"02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2","speciesId":"beech","triangles":21710,"variant":"suppressed"},"sessile-oak:dominant:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[0.9264856576919556,0.9264917969703674,0.9264827370643616],"colorMin":[0.16883334517478943,0.19148172438144684,0.15236179530620575],"doubleSided":false,"index":24,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":21,"normalScale":1.0,"position":20,"positionMax":[1.0297558307647705,6.75,1.1505954265594482],"positionMin":[-1.0654301643371582,-0.05000000074505806,-0.8923502564430237],"texture":"sessile-oak-bark","uv":22,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":28,"colorMax":[0.4265032112598419,0.426503449678421,0.4396859109401703],"colorMin":[0.11590749770402908,0.11393707245588303,0.11351558566093445],"doubleSided":false,"index":29,"indexCount":37488,"material":"sessile-oak-branch","node":"Crown","normal":26,"normalScale":1.0,"position":25,"positionMax":[3.9350640773773193,18.81624984741211,3.112070322036743],"positionMin":[-3.2249948978424072,6.75,-3.1993000507354736],"texture":"sessile-oak-bark","uv":27,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010339530854253098],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":33,"colorMax":[1.0,0.7081357836723328,0.8585729002952576],"colorMin":[0.05448846146464348,0.056200988590717316,0.17308415472507477],"doubleSided":true,"index":34,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":31,"normalScale":0.88,"position":30,"positionMax":[4.6664323806762695,19.459999084472656,3.9746274948120117],"positionMin":[-4.073567867279053,6.975352764129639,-4.335372447967529],"texture":"sessile-oak-foliage","uv":32,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":20631}],"reference":{"crownBaseM":6.75,"crownRadiusM":4.262,"dbhM":0.594,"heightM":19.46},"source":"exports/sessile-oak-woodland-pass5.glb","sourceSha256":"5c0adf5cf002f454e5b6dcd63a16d1d342e5e20cf8a089cbc127d06c3ff9259f","speciesId":"sessile-oak","stemJointM":6.75,"triangles":29316,"variant":"dominant"},"sessile-oak:mature:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[0.9264856576919556,0.9264917969703674,0.9264827370643616],"colorMin":[0.16883334517478943,0.19148172438144684,0.15236179530620575],"doubleSided":false,"index":24,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":21,"normalScale":1.0,"position":20,"positionMax":[1.0297558307647705,6.75,1.1505954265594482],"positionMin":[-1.0654301643371582,-0.05000000074505806,-0.8923502564430237],"texture":"sessile-oak-bark","uv":22,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":28,"colorMax":[0.4265032112598419,0.426503449678421,0.4396859109401703],"colorMin":[0.11590749770402908,0.11393707245588303,0.11351558566093445],"doubleSided":false,"index":29,"indexCount":37488,"material":"sessile-oak-branch","node":"Crown","normal":26,"normalScale":1.0,"position":25,"positionMax":[3.9350640773773193,18.81624984741211,3.112070322036743],"positionMin":[-3.2249948978424072,6.75,-3.1993000507354736],"texture":"sessile-oak-bark","uv":27,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010339530854253098],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":33,"colorMax":[1.0,0.7081357836723328,0.8585729002952576],"colorMin":[0.05448846146464348,0.056200988590717316,0.17308415472507477],"doubleSided":true,"index":34,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":31,"normalScale":0.88,"position":30,"positionMax":[4.6664323806762695,19.459999084472656,3.9746274948120117],"positionMin":[-4.073567867279053,6.975352764129639,-4.335372447967529],"texture":"sessile-oak-foliage","uv":32,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":20631}],"reference":{"crownBaseM":6.75,"crownRadiusM":4.262,"dbhM":0.594,"heightM":19.46},"source":"exports/sessile-oak-woodland-pass5.glb","sourceSha256":"5c0adf5cf002f454e5b6dcd63a16d1d342e5e20cf8a089cbc127d06c3ff9259f","speciesId":"sessile-oak","stemJointM":6.75,"triangles":29316,"variant":"mature"},"sessile-oak:open:0":{"growthForm":"open","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":38,"colorMax":[1.0,1.0,0.9968321323394775],"colorMin":[0.18317435681819916,0.20774652063846588,0.16530367732048035],"doubleSided":false,"index":39,"indexCount":3360,"material":"sessile-oak-bark","node":"Trunk","normal":36,"normalScale":1.0,"position":35,"positionMax":[1.2909644842147827,2.0,1.813711166381836],"positionMin":[-1.8107987642288208,-0.05000000074505806,-1.9217408895492554],"texture":"sessile-oak-bark","uv":37,"uvMax":[2.0,2.211963653564453],"uvMin":[0.0,0.0],"vertexCount":729},{"alpha":"OPAQUE","alphaCutoff":null,"color":43,"colorMax":[0.46753934025764465,0.46789979934692383,0.48181357979774475],"colorMin":[0.11958473175764084,0.11755179613828659,0.11711694300174713],"doubleSided":false,"index":44,"indexCount":43824,"material":"sessile-oak-branch","node":"Crown","normal":41,"normalScale":1.0,"position":40,"positionMax":[6.062602519989014,14.94554328918457,6.439123630523682],"positionMin":[-7.235093593597412,1.937559962272644,-6.2487053871154785],"texture":"sessile-oak-bark","uv":42,"uvMax":[2.0,9.165923118591309],"uvMin":[0.0,0.0001464657107135281],"vertexCount":11538},{"alpha":"MASK","alphaCutoff":0.5,"color":48,"colorMax":[1.0,0.7053559422492981,0.8776239156723022],"colorMin":[0.04897674173116684,0.052445437759160995,0.16411162912845612],"doubleSided":true,"index":49,"indexCount":58512,"material":"sessile-oak-foliage","node":"Crown","normal":46,"normalScale":0.88,"position":45,"positionMax":[7.156126976013184,15.670000076293945,7.341663837432861],"positionMin":[-8.273873329162598,2.5234286785125732,-7.328336238861084],"texture":"sessile-oak-foliage","uv":47,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":26658}],"reference":{"crownBaseM":1.938,"crownRadiusM":7.525,"dbhM":0.931,"heightM":15.67},"source":"exports/sessile-oak-open-pass5.glb","sourceSha256":"80127243d44c2cfb0bfc08e9213175e3adde2651e0a5a1a553bee949916686af","speciesId":"sessile-oak","stemJointM":2.0,"triangles":35232,"variant":"open"},"sessile-oak:suppressed:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[0.9264856576919556,0.9264917969703674,0.9264827370643616],"colorMin":[0.16883334517478943,0.19148172438144684,0.15236179530620575],"doubleSided":false,"index":24,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":21,"normalScale":1.0,"position":20,"positionMax":[1.0297558307647705,6.75,1.1505954265594482],"positionMin":[-1.0654301643371582,-0.05000000074505806,-0.8923502564430237],"texture":"sessile-oak-bark","uv":22,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":28,"colorMax":[0.4265032112598419,0.426503449678421,0.4396859109401703],"colorMin":[0.11590749770402908,0.11393707245588303,0.11351558566093445],"doubleSided":false,"index":29,"indexCount":37488,"material":"sessile-oak-branch","node":"Crown","normal":26,"normalScale":1.0,"position":25,"positionMax":[3.9350640773773193,18.81624984741211,3.112070322036743],"positionMin":[-3.2249948978424072,6.75,-3.1993000507354736],"texture":"sessile-oak-bark","uv":27,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010339530854253098],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":33,"colorMax":[1.0,0.7081357836723328,0.8585729002952576],"colorMin":[0.05448846146464348,0.056200988590717316,0.17308415472507477],"doubleSided":true,"index":34,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":31,"normalScale":0.88,"position":30,"positionMax":[4.6664323806762695,19.459999084472656,3.9746274948120117],"positionMin":[-4.073567867279053,6.975352764129639,-4.335372447967529],"texture":"sessile-oak-foliage","uv":32,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":20631}],"reference":{"crownBaseM":6.75,"crownRadiusM":4.262,"dbhM":0.594,"heightM":19.46},"source":"exports/sessile-oak-woodland-pass5.glb","sourceSha256":"5c0adf5cf002f454e5b6dcd63a16d1d342e5e20cf8a089cbc127d06c3ff9259f","speciesId":"sessile-oak","stemJointM":6.75,"triangles":29316,"variant":"suppressed"},"sitka-spruce:dominant:0":{"growthForm":"edge","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":53,"colorMax":[0.6327009201049805,0.6350367665290833,0.6315886378288269],"colorMin":[0.12547561526298523,0.14230771362781525,0.11323409527540207],"doubleSided":false,"index":54,"indexCount":4824,"material":"sitka-spruce-bark","node":"Trunk","normal":51,"normalScale":1.12,"position":50,"positionMax":[0.6696442365646362,2.7715351581573486,1.1721646785736084],"positionMin":[-0.8073858618736267,-0.05000000074505806,-0.7877923846244812],"texture":"sitka-spruce-bark","uv":52,"uvMax":[1.0,3.0992681980133057],"uvMin":[0.0,0.0],"vertexCount":1170},{"alpha":"OPAQUE","alphaCutoff":null,"color":58,"colorMax":[0.6211494207382202,0.610589861869812,0.5900919437408447],"colorMin":[0.16442851722240448,0.16163323819637299,0.1562070995569229],"doubleSided":false,"index":59,"indexCount":30888,"material":"sitka-spruce-bark","node":"Crown","normal":56,"normalScale":1.12,"position":55,"positionMax":[3.0445966720581055,21.906185150146484,2.693100929260254],"positionMin":[-1.6667139530181885,2.5500359535217285,-2.655825614929199],"texture":"sitka-spruce-bark","uv":57,"uvMax":[1.0,15.017376899719238],"uvMin":[0.0,0.0041868616826832294],"vertexCount":8201},{"alpha":"MASK","alphaCutoff":0.45,"color":63,"colorMax":[1.0,1.0,1.0],"colorMin":[0.0736251026391983,0.1047210767865181,0.12353602796792984],"doubleSided":true,"index":64,"indexCount":73248,"material":"sitka-spruce-foliage","node":"Crown","normal":61,"normalScale":0.84,"position":60,"positionMax":[3.971482276916504,22.0,3.8902812004089355],"positionMin":[-2.5988223552703857,1.6799999475479126,-3.6084144115448],"texture":"sitka-spruce-foliage","uv":62,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":33732}],"reference":{"crownBaseM":1.68,"crownRadiusM":4.29,"dbhM":0.473,"heightM":22.0},"source":"exports/sitka-spruce-edge-pass7.glb","sourceSha256":"02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7","speciesId":"sitka-spruce","stemJointM":2.7715351581573486,"triangles":36320,"variant":"dominant"},"sitka-spruce:mature:0":{"growthForm":"interior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":68,"colorMax":[0.6777854561805725,0.6777858734130859,0.6777852773666382],"colorMin":[0.12584716081619263,0.14272908866405487,0.11356938630342484],"doubleSided":false,"index":69,"indexCount":9060,"material":"sitka-spruce-bark","node":"Trunk","normal":66,"normalScale":1.12,"position":65,"positionMax":[0.8517359495162964,9.044589042663574,0.8285179138183594],"positionMin":[-0.835582971572876,-0.05000000074505806,-0.650833249092102],"texture":"sitka-spruce-bark","uv":67,"uvMax":[1.0,5.823550701141357],"uvMin":[0.0,0.0],"vertexCount":2324},{"alpha":"OPAQUE","alphaCutoff":null,"color":73,"colorMax":[0.6192203760147095,0.6086936593055725,0.5882593393325806],"colorMin":[0.16347511112689972,0.16069602966308594,0.15530136227607727],"doubleSided":false,"index":74,"indexCount":25689,"material":"sitka-spruce-bark","node":"Crown","normal":71,"normalScale":1.12,"position":70,"positionMax":[2.4453442096710205,21.897680282592773,2.4330170154571533],"positionMin":[-2.0059421062469482,8.331165313720703,-2.1425211429595947],"texture":"sitka-spruce-bark","uv":72,"uvMax":[1.0,14.618167877197266],"uvMin":[0.0,0.004694326315075159],"vertexCount":6632},{"alpha":"MASK","alphaCutoff":0.45,"color":78,"colorMax":[1.0,1.0,1.0],"colorMin":[0.08655764907598495,0.11546201258897781,0.1332910805940628],"doubleSided":true,"index":79,"indexCount":63216,"material":"sitka-spruce-foliage","node":"Crown","normal":76,"normalScale":0.84,"position":75,"positionMax":[3.391674041748047,22.0,3.3542206287384033],"positionMin":[-2.943112850189209,8.100000381469727,-2.919856309890747],"texture":"sitka-spruce-foliage","uv":77,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":29064}],"reference":{"crownBaseM":8.1,"crownRadiusM":3.42,"dbhM":0.381,"heightM":22.0},"source":"exports/sitka-spruce-interior-pass7.glb","sourceSha256":"1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c","speciesId":"sitka-spruce","stemJointM":8.331165313720703,"triangles":32655,"variant":"mature"},"sitka-spruce:suppressed:0":{"growthForm":"open","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":83,"colorMax":[0.530721127986908,0.5278777480125427,0.5041850805282593],"colorMin":[0.12547339498996735,0.1423051804304123,0.1132320836186409],"doubleSided":false,"index":84,"indexCount":3522,"material":"sitka-spruce-bark","node":"Trunk","normal":81,"normalScale":1.12,"position":80,"positionMax":[0.7230289578437805,1.3287944793701172,0.762730598449707],"positionMin":[-0.7549300193786621,-0.05000000074505806,-0.7092059254646301],"texture":"sitka-spruce-bark","uv":82,"uvMax":[1.0,2.3942883014678955],"uvMin":[0.0,0.0],"vertexCount":825},{"alpha":"OPAQUE","alphaCutoff":null,"color":88,"colorMax":[0.646855354309082,0.6358588337898254,0.61451256275177],"colorMin":[0.16428273916244507,0.16148993372917175,0.1560686081647873],"doubleSided":false,"index":89,"indexCount":35265,"material":"sitka-spruce-bark","node":"Crown","normal":86,"normalScale":1.12,"position":85,"positionMax":[3.3969733715057373,19.892364501953125,2.8375701904296875],"positionMin":[-4.008816719055176,0.9690213799476624,-3.1114556789398193],"texture":"sitka-spruce-bark","uv":87,"uvMax":[1.0,13.693574905395508],"uvMin":[0.0,0.0013609800953418016],"vertexCount":8751},{"alpha":"MASK","alphaCutoff":0.45,"color":93,"colorMax":[1.0,1.0,1.0],"colorMin":[0.07125881314277649,0.10252438485622406,0.12163455039262772],"doubleSided":true,"index":94,"indexCount":87180,"material":"sitka-spruce-foliage","node":"Crown","normal":91,"normalScale":0.84,"position":90,"positionMax":[4.5331926345825195,20.0,3.9568803310394287],"positionMin":[-4.775537490844727,0.28999999165534973,-4.082961082458496],"texture":"sitka-spruce-foliage","uv":92,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.0020000000949949026],"vertexCount":40020}],"reference":{"crownBaseM":0.29,"crownRadiusM":5.06,"dbhM":0.487,"heightM":20.0},"source":"exports/sitka-spruce-open-pass7.glb","sourceSha256":"8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0","speciesId":"sitka-spruce","stemJointM":0.9690213799476624,"triangles":41989,"variant":"suppressed"}},"oak":{"formOfVariant":{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"},"forms":{"interior":{"reference":{"crownBaseM":6.75,"crownRadiusM":4.262,"dbhM":0.594,"heightM":19.46},"variant":"mature"},"open":{"reference":{"crownBaseM":1.938,"crownRadiusM":7.525,"dbhM":0.931,"heightM":15.67},"variant":"open"}},"pass":5,"trunkBurialM":0.05},"sitka":{"edgeOpenSide":"+X","formOfVariant":{"dominant":"edge","mature":"interior","suppressed":"open"},"forms":{"edge":{"reference":{"crownBaseM":1.68,"crownRadiusM":4.29,"dbhM":0.473,"heightM":22.0},"variant":"dominant"},"interior":{"reference":{"crownBaseM":8.1,"crownRadiusM":3.42,"dbhM":0.381,"heightM":22.0},"variant":"mature"},"open":{"reference":{"crownBaseM":0.29,"crownRadiusM":5.06,"dbhM":0.487,"heightM":20.0},"variant":"suppressed"}},"pass":7},"source":{"beechWorkshop":"european-beech-pass5-browser","files":{"exports/european-beech-open-pass5.glb":"540b27914184bfd78162294ed2bfbf17948aabab1939dd486452507e81db0ae4","exports/european-beech-woodland-pass5.glb":"02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2","exports/sessile-oak-open-pass5.glb":"80127243d44c2cfb0bfc08e9213175e3adde2651e0a5a1a553bee949916686af","exports/sessile-oak-woodland-pass5.glb":"5c0adf5cf002f454e5b6dcd63a16d1d342e5e20cf8a089cbc127d06c3ff9259f","exports/sitka-spruce-edge-pass7.glb":"02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7","exports/sitka-spruce-interior-pass7.glb":"1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c","exports/sitka-spruce-open-pass7.glb":"8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0"},"oakWorkshop":"sessile-oak-pass5-browser","workshop":"sitka-spruce-pass7-browser"},"species":["beech","sessile-oak","sitka-spruce"],"treeLods":[0],"views":[["u16",0,68676],["i8",68676,34338],["u16",103016,45784],["u16",148800,68676],["u16",217476,90996],["u16",308472,58896],["i8",367368,29448],["u16",396816,39264],["u16",436080,58896],["u16",494976,39264],["u16",534240,93060],["i8",627300,46530],["u16",673832,62040],["u16",735872,93060],["u16",828932,121836],["u16",950768,100044],["i8",1050812,50022],["u16",1100836,66696],["u16",1167532,100044],["u16",1267576,66696],["u16",1334272,5958],["i8",1340232,2979],["u16",1343212,3972],["u16",1347184,5958],["u16",1353144,9792],["u16",1362936,58968],["i8",1421904,29484],["u16",1451388,39312],["u16",1490700,58968],["u16",1549668,74976],["u16",1624644,123786],["i8",1748432,61893],["u16",1810328,82524],["u16",1892852,123786],["u16",2016640,91128],["u16",2107768,4374],["i8",2112144,2187],["u16",2114332,2916],["u16",2117248,4374],["u16",2121624,6720],["u16",2128344,69228],["i8",2197572,34614],["u16",2232188,46152],["u16",2278340,69228],["u16",2347568,87648],["u16",2435216,159948],["i8",2595164,79974],["u16",2675140,106632],["u16",2781772,159948],["u16",2941720,117024],["u16",3058744,7020],["i8",3065764,3510],["u16",3069276,4680],["u16",3073956,7020],["u16",3080976,9648],["u16",3090624,49206],["i8",3139832,24603],["u16",3164436,32804],["u16",3197240,49206],["u16",3246448,61776],["u16",3308224,202392],["i8",3510616,101196],["u16",3611812,134928],["u16",3746740,202392],["u16",3949132,146496],["u16",4095628,13944],["i8",4109572,6972],["u16",4116544,9296],["u16",4125840,13944],["u16",4139784,18120],["u16",4157904,39792],["i8",4197696,19896],["u16",4217592,26528],["u16",4244120,39792],["u16",4283912,51378],["u16",4335292,174384],["i8",4509676,87192],["u16",4596868,116256],["u16",4713124,174384],["u16",4887508,126432],["u16",5013940,4950],["i8",5018892,2475],["u16",5021368,3300],["u16",5024668,4950],["u16",5029620,7044],["u16",5036664,52506],["i8",5089172,26253],["u16",5115428,35004],["u16",5150432,52506],["u16",5202940,70530],["u16",5273472,240120],["i8",5513592,120060],["u16",5633652,160080],["u16",5793732,240120],["u16",6033852,174360]]};
const TREES_PAYLOAD_MESH = {"beech": [0, 1334272], "sessile-oak": [1334272, 3058744], "sitka-spruce": [3058744, 6208212]};
const TREES_PAYLOAD_TEXTURES = {
  "beech-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":"#bebeb7","mime":"image/png","role":"color","sha256":"dbdc4375a9546d36b6b57df870b00d7d145abe0c150c7200a0178a3422c3656d","width":1024}, file: {"pack": "beech", "offset": 1334272, "bytes": 1481735, "mime": "image/png"} },
  "beech-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":"#8080ff","mime":"image/png","role":"normal","sha256":"0c5d595e6079a5465edf7769a26fb6b44b949a9f6a1519932e4a37d2a7911f95","width":1024}, file: {"pack": "beech", "offset": 2816007, "bytes": 549624, "mime": "image/png"} },
  "beech-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":2048,"meanHex":"#7b9842","mime":"image/png","role":"cutout","sha256":"db91a05fe39e64084241b6bd61edb63f84b0eb9ad7d91f97f56e5b2e462ca951","width":2048}, file: {"pack": "beech", "offset": 3365631, "bytes": 3210068, "mime": "image/png"} },
  "beech-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":2048,"meanHex":"#8080ff","mime":"image/png","role":"normal","sha256":"f3f3a95b0f961d4ed3499910d28bb29dd611c1eb8ba612a81334d0fc1f04e772","width":2048}, file: {"pack": "beech", "offset": 6575699, "bytes": 2006607, "mime": "image/png"} },
  "sessile-oak-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1280,"meanHex":"#7d7061","mime":"image/png","role":"color","sha256":"5f3565ac74e1e15eb98665c99624373cfb74abbbb4d0951a63ef7d7e6e351ba6","width":1280}, file: {"pack": "sessile-oak", "offset": 1724472, "bytes": 2693516, "mime": "image/png"} },
  "sessile-oak-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":1280,"meanHex":"#7f80f5","mime":"image/png","role":"normal","sha256":"dd824e01068495d6b19c4ec43f965e01853fac0ada1166113f1dd9c9b36b5c88","width":1280}, file: {"pack": "sessile-oak", "offset": 4417988, "bytes": 3511048, "mime": "image/png"} },
  "sessile-oak-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":2048,"meanHex":"#688437","mime":"image/png","role":"cutout","sha256":"8fe83c830766edbe20d6e84d8d3c1fe9c5983823893e4a76a3574132e787793d","width":2048}, file: {"pack": "sessile-oak", "offset": 7929036, "bytes": 3660490, "mime": "image/png"} },
  "sessile-oak-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":2048,"meanHex":"#7f7ffa","mime":"image/png","role":"normal","sha256":"0566191adb776805c3e05b02cbdcb01585d166c9ecf878f306ab6b1147ffbd22","width":2048}, file: {"pack": "sessile-oak", "offset": 11589526, "bytes": 3954095, "mime": "image/png"} },
  "sitka-spruce-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":"#685956","mime":"image/png","role":"color","sha256":"8669df11e68c63dd4c95f4191934fbdc66986c7294794b43ec47cc4f18e77325","width":1024}, file: {"pack": "sitka-spruce", "offset": 3149468, "bytes": 1785773, "mime": "image/png"} },
  "sitka-spruce-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":"#7f80f7","mime":"image/png","role":"normal","sha256":"d5eecc857f0f44bdc50fe929771278d19eedba18c0a6a5bb5376fbc34ce4328d","width":1024}, file: {"pack": "sitka-spruce", "offset": 4935241, "bytes": 2418474, "mime": "image/png"} },
  "sitka-spruce-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":2048,"meanHex":"#516e49","mime":"image/png","role":"cutout","sha256":"6920c5973e27e74fe8683f7915175001796c42922d5f821411d30af9ab095168","width":2048}, file: {"pack": "sitka-spruce", "offset": 7353715, "bytes": 6649586, "mime": "image/png"} },
  "sitka-spruce-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":2048,"meanHex":"#8080fc","mime":"image/png","role":"normal","sha256":"1fd0123aee98afe803bb783817624b279d2790899ff27986b6cdcd7e0849fc4e","width":2048}, file: {"pack": "sitka-spruce", "offset": 14003301, "bytes": 5375112, "mime": "image/png"} },
};
// ==== END GENERATED TREES PAYLOAD ==== //

// ==== BEGIN GENERATED SITKAFORMS PAYLOAD (view25d/assets/pack-sitka-forms.py; regenerate, never edit by hand) ==== //
// The eight approved Sitka spruce display forms (Unity B11 + B13 FBXs at 81f36cf9), one full-detail tier each.
// Vertex data: positions/uvs/linear COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.
// The four shared 1k maps are embedded ONCE, byte-for-byte, for all eight forms.
const SITKAFORMS_PAYLOAD_META = {"fit":{"BrokenTop":{"sourceHeightM":19.362258911132812,"sourceRadiusM":3.486402295340741,"stemProfile":[[1.0,0.3991],[1.6,0.3768],[2.7,0.3587],[5.0,0.3245],[6.5,0.3017],[8.4,0.2723]]},"CropInterior":{"sourceHeightM":22.549999237060547,"sourceRadiusM":3.2347204562673713,"stemProfile":[[1.0,0.3692],[1.6,0.3521],[2.7,0.3433],[5.0,0.3255],[6.5,0.3116],[8.4,0.2915]]},"CropInteriorB":{"sourceHeightM":22.020000457763672,"sourceRadiusM":3.446367915889938,"stemProfile":[[1.0,0.3858],[1.6,0.3663],[2.7,0.3566],[5.0,0.3374],[6.5,0.3225],[8.4,0.3008]]},"CropReleased":{"sourceHeightM":22.200000762939453,"sourceRadiusM":3.936596210611048,"stemProfile":[[1.0,0.4038],[1.6,0.384],[2.7,0.374],[5.0,0.3542],[6.5,0.3387],[8.4,0.3162]]},"Forked":{"sourceHeightM":21.920000076293945,"sourceRadiusM":3.8243013128713903,"stemProfile":[[1.0,0.3924],[1.6,0.3707],[2.7,0.3526]]},"ForkedB":{"sourceHeightM":21.709999084472656,"sourceRadiusM":3.803626338615635,"stemProfile":[[1.0,0.4153],[1.6,0.3931],[2.7,0.3738]]},"Habitat":{"sourceHeightM":22.549999237060547,"sourceRadiusM":3.2347204562673713,"stemProfile":[[1.0,0.3692],[1.6,0.3521],[2.7,0.3433],[5.0,0.3255],[6.5,0.3116],[8.4,0.2915]]},"Wolf":{"sourceHeightM":20.579999923706055,"sourceRadiusM":4.880173341725683,"stemProfile":[[1.0,0.4808],[1.6,0.4514],[2.7,0.425],[5.0,0.3749],[6.5,0.3419],[8.4,0.2996]]}},"format":"ccf-view25d-sitka-forms/1","forms":["CropInterior","CropReleased","Forked","Wolf","BrokenTop","CropInteriorB","ForkedB","Habitat"],"materials":{"sitkaforms-bark":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[1.0,1.0,1.0],"doubleSided":false,"map":"sitkaforms-bark","normal":"sitkaforms-bark-normal","normalScale":3.2,"unityCalibration":2.4},"sitkaforms-branch":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[0.62,0.6076,0.5952],"doubleSided":false,"map":"sitkaforms-bark","normal":"sitkaforms-bark-normal","normalScale":2.0,"unityCalibration":2.4},"sitkaforms-deadwood":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[0.55,0.539,0.528],"doubleSided":false,"map":"sitkaforms-bark","normal":"sitkaforms-bark-normal","normalScale":2.0,"unityCalibration":2.0},"sitkaforms-foliage":{"alpha":"MASK","alphaCutoff":0.45,"colorFactor":[1.0,1.0,1.0],"doubleSided":true,"map":"sitkaforms-foliage","normal":"sitkaforms-foliage-normal","normalScale":0.8,"unityCalibration":2.0},"sitkaforms-fracture":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[0.48,0.326,0.191],"doubleSided":false,"map":null,"normal":"sitkaforms-bark-normal","normalScale":0.53,"unityCalibration":1.0}},"models":{"sitka-spruce:form:BrokenTop":{"growthForm":"BrokenTop","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":83,"colorMax":[0.9559735059738159,0.9822508692741394,1.0],"colorMin":[0.08865559101104736,0.09084171056747437,0.0930589810013771],"doubleSided":false,"index":84,"indexCount":3060,"material":"sitkaforms-bark","node":"Trunk","normal":81,"normalScale":3.2,"position":80,"positionMax":[0.6409518122673035,19.29599952697754,0.5994930267333984],"positionMin":[-0.7148956656455994,-0.20000000298023224,-0.5870251655578613],"texture":"sitkaforms-bark","uv":82,"uvMax":[2.61795711517334,1.2666666507720947],"uvMin":[0.36000001430511475,-24.727998733520508],"vertexCount":612},{"alpha":"OPAQUE","alphaCutoff":null,"color":88,"colorMax":[1.0,1.0,1.0],"colorMin":[0.5520116090774536,0.5647116899490356,0.5775806307792664],"doubleSided":false,"index":89,"indexCount":3756,"material":"sitkaforms-deadwood","node":"Trunk","normal":86,"normalScale":2.0,"position":85,"positionMax":[1.3976916074752808,18.637462615966797,0.865395724773407],"positionMin":[-1.307723879814148,1.8388361930847168,-1.396884560585022],"texture":"sitkaforms-bark","uv":87,"uvMax":[1.9962410926818848,0.9917027354240417],"uvMin":[0.008297288790345192,-2.6072616577148438],"vertexCount":1280},{"alpha":"OPAQUE","alphaCutoff":null,"color":93,"colorMax":[1.0,0.9822508692741394,0.9911022186279297],"colorMin":[0.22322797775268555,0.20155629515647888,0.17788846790790558],"doubleSided":false,"index":94,"indexCount":816,"material":"sitkaforms-fracture","node":"Trunk","normal":91,"normalScale":0.53,"position":90,"positionMax":[-0.03951503336429596,19.362258911132812,-0.1723284274339676],"positionMin":[-0.2931281328201294,18.740802764892578,-0.33048540353775024],"texture":null,"uv":92,"uvMax":[2.61795711517334,0.966232419013977],"uvMin":[0.03376755490899086,-24.698667526245117],"vertexCount":510},{"alpha":"OPAQUE","alphaCutoff":null,"color":98,"colorMax":[0.33716365694999695,0.3277781307697296,0.3185468316078186],"colorMin":[0.11697069555521011,0.11443538218736649,0.1094617173075676],"doubleSided":false,"index":99,"indexCount":4683,"material":"sitkaforms-branch","node":"Crown","normal":96,"normalScale":2.0,"position":95,"positionMax":[2.483464002609253,15.762864112854004,2.8232581615448],"positionMin":[-2.8584163188934326,7.170389652252197,-2.2092247009277344],"texture":"sitkaforms-bark","uv":97,"uvMax":[1.990308403968811,0.9944209456443787],"uvMin":[0.0055790557526052,-5.4978346824646],"vertexCount":1591},{"alpha":"MASK","alphaCutoff":0.45,"color":103,"colorMax":[0.973445475101471,0.9386857748031616,0.973445475101471],"colorMin":[0.019382357597351074,0.019382357597351074,0.01850021816790104],"doubleSided":true,"index":104,"indexCount":19362,"material":"sitkaforms-foliage","node":"Crown","normal":101,"normalScale":0.8,"position":100,"positionMax":[3.10188627243042,16.13032341003418,3.379605531692505],"positionMin":[-3.54449725151062,6.660645008087158,-2.8268063068389893],"texture":"sitkaforms-foliage","uv":102,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":12910}],"reference":{"crownBaseM":6.6606,"crownRadiusM":3.4864,"dbhM":0.388,"heightM":19.3623},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-broken-top.fbx","sourceSha256":"0185cb95eb84a14e22374e58d01569c51db928b90e3390cf9fbd61962f9fc407","speciesId":"sitka-spruce","triangles":10559,"variant":"form:BrokenTop"},"sitka-spruce:form:CropInterior":{"growthForm":"CropInterior","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[0.9911022186279297,0.9822508692741394,0.9822508692741394],"colorMin":[0.09084171056747437,0.09084171056747437,0.09084171056747437],"doubleSided":false,"index":4,"indexCount":3552,"material":"sitkaforms-bark","node":"Trunk","normal":1,"normalScale":3.2,"position":0,"positionMax":[0.46953916549682617,22.549999237060547,0.5132278203964233],"positionMin":[-0.5575442314147949,-0.20000000298023224,-0.5503811240196228],"texture":"sitkaforms-bark","uv":2,"uvMax":[2.845898151397705,1.2666666507720947],"uvMin":[0.36000001430511475,-29.066667556762695],"vertexCount":675},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[0.9646865725517273,0.9911022186279297,1.0],"colorMin":[0.5520116090774536,0.5647116899490356,0.5775806307792664],"doubleSided":false,"index":9,"indexCount":558,"material":"sitkaforms-deadwood","node":"Trunk","normal":6,"normalScale":2.0,"position":5,"positionMax":[0.44242992997169495,10.082475662231445,0.3654870092868805],"positionMin":[-0.336267352104187,2.904167413711548,-0.5036510229110718],"texture":"sitkaforms-bark","uv":7,"uvMax":[1.9768307209014893,0.9638944864273071],"uvMin":[0.03610553964972496,-1.0536165237426758],"vertexCount":217},{"alpha":"OPAQUE","alphaCutoff":null,"color":13,"colorMax":[0.3467040956020355,0.33245158195495605,0.32314324378967285],"colorMin":[0.11697069555521011,0.11443538218736649,0.1094617173075676],"doubleSided":false,"index":14,"indexCount":4824,"material":"sitkaforms-branch","node":"Crown","normal":11,"normalScale":2.0,"position":10,"positionMax":[2.480412006378174,20.193933486938477,2.3013017177581787],"positionMin":[-2.3135251998901367,9.950384140014648,-2.213552474975586],"texture":"sitkaforms-bark","uv":12,"uvMax":[1.9927608966827393,0.9930911660194397],"uvMin":[0.006908845622092485,-4.655385494232178],"vertexCount":1770},{"alpha":"MASK","alphaCutoff":0.45,"color":18,"colorMax":[1.0,0.973445475101471,1.0],"colorMin":[0.014443840831518173,0.013702080585062504,0.013702080585062504],"doubleSided":true,"index":19,"indexCount":22746,"material":"sitkaforms-foliage","node":"Crown","normal":16,"normalScale":0.8,"position":15,"positionMax":[3.2223803997039795,22.544090270996094,2.887035608291626],"positionMin":[-2.9980971813201904,9.424983024597168,-2.8174445629119873],"texture":"sitkaforms-foliage","uv":17,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":15172}],"reference":{"crownBaseM":9.425,"crownRadiusM":3.2347,"dbhM":0.3607,"heightM":22.55},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior.fbx","sourceSha256":"68942b59719a7ffec9dc857356c358816674eea047fea710c545d559fb5d645d","speciesId":"sitka-spruce","triangles":10560,"variant":"form:CropInterior"},"sitka-spruce:form:CropInteriorB":{"growthForm":"CropInteriorB","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":108,"colorMax":[0.95686274766922,0.9803921580314636,1.0],"colorMin":[0.09019608050584793,0.09019608050584793,0.0941176488995552],"doubleSided":false,"index":109,"indexCount":3552,"material":"sitkaforms-bark","node":"Trunk","normal":106,"normalScale":3.2,"position":105,"positionMax":[0.51228928565979,22.020000457763672,0.6684818267822266],"positionMin":[-0.5109920501708984,-0.20000006258487701,-0.7503684163093567],"texture":"sitkaforms-bark","uv":107,"uvMax":[2.1896274089813232,1.2666666507720947],"uvMin":[0.18962745368480682,-28.360000610351562],"vertexCount":675},{"alpha":"OPAQUE","alphaCutoff":null,"color":113,"colorMax":[0.9882352948188782,0.9803921580314636,1.0],"colorMin":[0.545098066329956,0.5568627715110779,0.572549045085907],"doubleSided":false,"index":114,"indexCount":3876,"material":"sitkaforms-deadwood","node":"Trunk","normal":111,"normalScale":2.0,"position":110,"positionMax":[1.7639342546463013,9.481575012207031,1.4717681407928467],"positionMin":[-1.7478517293930054,2.2417523860931396,-1.7624492645263672],"texture":"sitkaforms-bark","uv":112,"uvMax":[1.9837980270385742,0.8756512403488159],"uvMin":[-1.8932194709777832,-6.065032005310059],"vertexCount":1287},{"alpha":"OPAQUE","alphaCutoff":null,"color":118,"colorMax":[0.3450980484485626,0.33725491166114807,0.3294117748737335],"colorMin":[0.11764705926179886,0.11764705926179886,0.11372549086809158],"doubleSided":false,"index":119,"indexCount":4923,"material":"sitkaforms-branch","node":"Crown","normal":116,"normalScale":2.0,"position":115,"positionMax":[2.4992237091064453,19.82386589050293,2.4815235137939453],"positionMin":[-2.55582857131958,9.618349075317383,-2.041555643081665],"texture":"sitkaforms-bark","uv":117,"uvMax":[1.9991681575775146,0.9920657277107239],"uvMin":[0.007934251800179482,-5.107179641723633],"vertexCount":1799},{"alpha":"MASK","alphaCutoff":0.45,"color":123,"colorMax":[0.9803921580314636,0.9725490212440491,1.0],"colorMin":[0.01568627543747425,0.01568627543747425,0.01568627543747425],"doubleSided":true,"index":124,"indexCount":22614,"material":"sitkaforms-foliage","node":"Crown","normal":121,"normalScale":0.8,"position":120,"positionMax":[3.2252702713012695,22.01387596130371,3.276853084564209],"positionMin":[-3.339999198913574,9.135533332824707,-2.863084077835083],"texture":"sitkaforms-foliage","uv":122,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":15076}],"reference":{"crownBaseM":9.1355,"crownRadiusM":3.4464,"dbhM":0.376,"heightM":22.02},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx","sourceSha256":"863230ccf73a9e539fbb13018e308eebec8490cc2115272cd2f3d6d56b3bf879","speciesId":"sitka-spruce","triangles":11655,"variant":"form:CropInteriorB"},"sitka-spruce:form:CropReleased":{"growthForm":"CropReleased","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[0.973445475101471,0.9822508692741394,1.0],"colorMin":[0.09084171056747437,0.09084171056747437,0.0930589810013771],"doubleSided":false,"index":24,"indexCount":3552,"material":"sitkaforms-bark","node":"Trunk","normal":21,"normalScale":3.2,"position":20,"positionMax":[0.5612830519676208,22.200000762939453,0.7316679954528809],"positionMin":[-0.4928377568721771,-0.20000000298023224,-0.6933669447898865],"texture":"sitkaforms-bark","uv":22,"uvMax":[2.9450607299804688,1.2666666507720947],"uvMin":[0.36000001430511475,-28.600000381469727],"vertexCount":675},{"alpha":"OPAQUE","alphaCutoff":null,"color":28,"colorMax":[0.9646865725517273,0.9911022186279297,1.0],"colorMin":[0.5583406090736389,0.5711250305175781,0.5906190276145935],"doubleSided":false,"index":29,"indexCount":630,"material":"sitkaforms-deadwood","node":"Trunk","normal":26,"normalScale":2.0,"position":25,"positionMax":[0.42433786392211914,8.609004020690918,0.44568079710006714],"positionMin":[-0.5283584594726562,2.9099886417388916,-0.44680148363113403],"texture":"sitkaforms-bark","uv":27,"uvMax":[1.9832184314727783,0.9734438061714172],"uvMin":[0.02655620686709881,-0.7238141298294067],"vertexCount":234},{"alpha":"OPAQUE","alphaCutoff":null,"color":33,"colorMax":[0.35640016198158264,0.3467040956020355,0.33716365694999695],"colorMin":[0.11697069555521011,0.11443538218736649,0.1094617173075676],"doubleSided":false,"index":34,"indexCount":7089,"material":"sitkaforms-branch","node":"Crown","normal":31,"normalScale":2.0,"position":30,"positionMax":[3.1977992057800293,20.304336547851562,3.0853145122528076],"positionMin":[-2.8821797370910645,8.20516586303711,-2.8186957836151123],"texture":"sitkaforms-bark","uv":32,"uvMax":[1.9803049564361572,0.9918218851089478],"uvMin":[0.00817809160798788,-5.876699447631836],"vertexCount":2475},{"alpha":"MASK","alphaCutoff":0.45,"color":38,"colorMax":[0.9911022186279297,0.9646865725517273,1.0],"colorMin":[0.024157630279660225,0.02518685720860958,0.02518685720860958],"doubleSided":true,"index":39,"indexCount":20406,"material":"sitkaforms-foliage","node":"Crown","normal":36,"normalScale":0.8,"position":35,"positionMax":[3.911182403564453,22.193965911865234,3.7329885959625244],"positionMin":[-3.4394876956939697,7.718669891357422,-3.4287989139556885],"texture":"sitkaforms-foliage","uv":37,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":13604}],"reference":{"crownBaseM":7.7187,"crownRadiusM":3.9366,"dbhM":0.3939,"heightM":22.2},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-released.fbx","sourceSha256":"a43e3ca3dcb57d7520741f7a398bee8c969120c5ea65f482ba9a7b2cdcdd4aee","speciesId":"sitka-spruce","triangles":10559,"variant":"form:CropReleased"},"sitka-spruce:form:Forked":{"growthForm":"Forked","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":43,"colorMax":[1.0,0.9803921580314636,0.9647058844566345],"colorMin":[0.0941176488995552,0.09019608050584793,0.09019608050584793],"doubleSided":false,"index":44,"indexCount":4446,"material":"sitkaforms-bark","node":"Trunk","normal":41,"normalScale":3.2,"position":40,"positionMax":[1.0001181364059448,21.920000076293945,0.7073029279708862],"positionMin":[-1.2679972648620605,-0.20000004768371582,-0.5932786464691162],"texture":"sitkaforms-bark","uv":42,"uvMax":[2.117811918258667,1.2666666507720947],"uvMin":[0.11781202256679535,-28.226667404174805],"vertexCount":863},{"alpha":"OPAQUE","alphaCutoff":null,"color":48,"colorMax":[0.9647058844566345,0.9921568632125854,1.0],"colorMin":[0.545098066329956,0.5568627715110779,0.5764706134796143],"doubleSided":false,"index":49,"indexCount":1518,"material":"sitkaforms-deadwood","node":"Trunk","normal":46,"normalScale":2.0,"position":45,"positionMax":[0.9835764169692993,7.246931076049805,0.7979792952537537],"positionMin":[-1.184520959854126,2.015716791152954,-0.46647584438323975],"texture":"sitkaforms-bark","uv":47,"uvMax":[1.9847928285598755,0.9962974190711975],"uvMin":[0.0037025560159236193,-0.9611897468566895],"vertexCount":541},{"alpha":"OPAQUE","alphaCutoff":null,"color":53,"colorMax":[0.3529411852359772,0.34117648005485535,0.3333333432674408],"colorMin":[0.11764705926179886,0.11372549086809158,0.10980392247438431],"doubleSided":false,"index":54,"indexCount":5691,"material":"sitkaforms-branch","node":"Crown","normal":51,"normalScale":2.0,"position":50,"positionMax":[2.7724242210388184,19.994216918945312,2.511615753173828],"positionMin":[-3.1405129432678223,6.878914833068848,-2.586378574371338],"texture":"sitkaforms-bark","uv":52,"uvMax":[1.9963048696517944,0.9972902536392212],"uvMin":[0.002709723310545087,-4.542570114135742],"vertexCount":2199},{"alpha":"MASK","alphaCutoff":0.45,"color":58,"colorMax":[0.9803921580314636,0.9725490212440491,1.0],"colorMin":[0.019607843831181526,0.019607843831181526,0.019607843831181526],"doubleSided":true,"index":59,"indexCount":20022,"material":"sitkaforms-foliage","node":"Crown","normal":56,"normalScale":0.8,"position":55,"positionMax":[3.5116424560546875,21.91561508178711,3.3177483081817627],"positionMin":[-3.8608851432800293,5.8438591957092285,-3.408200979232788],"texture":"sitkaforms-foliage","uv":57,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":13348}],"reference":{"crownBaseM":5.8439,"crownRadiusM":3.8243,"dbhM":0.3816,"heightM":21.92},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-forked.fbx","sourceSha256":"d16d7dedccbedd51d4a17c8d6f3289d41f0d6053215f1f4e846b189929371556","speciesId":"sitka-spruce","triangles":10559,"variant":"form:Forked"},"sitka-spruce:form:ForkedB":{"growthForm":"ForkedB","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":128,"colorMax":[1.0,0.9803921580314636,0.9647058844566345],"colorMin":[0.0941176488995552,0.09019608050584793,0.09019608050584793],"doubleSided":false,"index":129,"indexCount":4374,"material":"sitkaforms-bark","node":"Trunk","normal":126,"normalScale":3.2,"position":125,"positionMax":[0.9035168290138245,21.709999084472656,0.6342595815658569],"positionMin":[-1.5655452013015747,-0.20000003278255463,-0.6504010558128357],"texture":"sitkaforms-bark","uv":127,"uvMax":[2.9747228622436523,1.2666666507720947],"uvMin":[0.36000001430511475,-27.946666717529297],"vertexCount":849},{"alpha":"OPAQUE","alphaCutoff":null,"color":133,"colorMax":[0.9647058844566345,0.9921568632125854,1.0],"colorMin":[0.545098066329956,0.5568627715110779,0.572549045085907],"doubleSided":false,"index":134,"indexCount":1908,"material":"sitkaforms-deadwood","node":"Trunk","normal":131,"normalScale":2.0,"position":130,"positionMax":[0.8659428358078003,8.51848316192627,0.7043964266777039],"positionMin":[-1.1955339908599854,1.9418392181396484,-0.7088571190834045],"texture":"sitkaforms-bark","uv":132,"uvMax":[1.9985781908035278,0.9844248294830322],"uvMin":[0.015575200319290161,-1.0388150215148926],"vertexCount":661},{"alpha":"OPAQUE","alphaCutoff":null,"color":138,"colorMax":[0.34117648005485535,0.3333333432674408,0.32156863808631897],"colorMin":[0.11764705926179886,0.11372549086809158,0.10980392247438431],"doubleSided":false,"index":139,"indexCount":5097,"material":"sitkaforms-branch","node":"Crown","normal":136,"normalScale":2.0,"position":135,"positionMax":[3.4506449699401855,19.400020599365234,2.099132776260376],"positionMin":[-3.1940340995788574,7.133755683898926,-2.4404869079589844],"texture":"sitkaforms-bark","uv":137,"uvMax":[1.9938905239105225,0.994952917098999],"uvMin":[0.005047077313065529,-5.074497699737549],"vertexCount":1989},{"alpha":"MASK","alphaCutoff":0.45,"color":143,"colorMax":[1.0,0.9725490212440491,0.9921568632125854],"colorMin":[0.019607843831181526,0.019607843831181526,0.019607843831181526],"doubleSided":true,"index":144,"indexCount":20298,"material":"sitkaforms-foliage","node":"Crown","normal":141,"normalScale":0.8,"position":140,"positionMax":[4.048340797424316,21.706127166748047,2.882996082305908],"positionMin":[-3.8721022605895996,5.754371166229248,-3.218818426132202],"texture":"sitkaforms-foliage","uv":142,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":13532}],"reference":{"crownBaseM":5.7544,"crownRadiusM":3.8036,"dbhM":0.4042,"heightM":21.71},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-forked-b.fbx","sourceSha256":"38c67b458b6f4518f25bc89c3f7ed99e1043d416e781ed9f998e26fc7e5a27e1","speciesId":"sitka-spruce","triangles":10559,"variant":"form:ForkedB"},"sitka-spruce:form:Habitat":{"growthForm":"Habitat","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":147,"colorMax":[0.9921568632125854,0.9803921580314636,0.9803921580314636],"colorMin":[0.09019608050584793,0.09019608050584793,0.09019608050584793],"doubleSided":false,"index":4,"indexCount":3552,"material":"sitkaforms-bark","node":"Trunk","normal":146,"normalScale":3.2,"position":145,"positionMax":[0.46953916549682617,22.549999237060547,0.5132278203964233],"positionMin":[-0.5575442314147949,-0.20000004768371582,-0.5503811240196228],"texture":"sitkaforms-bark","uv":2,"uvMax":[2.845898151397705,1.2666666507720947],"uvMin":[0.36000001430511475,-29.066667556762695],"vertexCount":675},{"alpha":"OPAQUE","alphaCutoff":null,"color":150,"colorMax":[0.9647058844566345,0.9921568632125854,1.0],"colorMin":[0.5529412031173706,0.5647059082984924,0.5764706134796143],"doubleSided":false,"index":9,"indexCount":558,"material":"sitkaforms-deadwood","node":"Trunk","normal":149,"normalScale":2.0,"position":148,"positionMax":[0.44242992997169495,10.082475662231445,0.3654862642288208],"positionMin":[-0.336267352104187,2.904167413711548,-0.5036517381668091],"texture":"sitkaforms-bark","uv":7,"uvMax":[1.9768307209014893,0.9638944864273071],"uvMin":[0.03610553964972496,-1.0536165237426758],"vertexCount":217},{"alpha":"OPAQUE","alphaCutoff":null,"color":154,"colorMax":[1.0,1.0,0.9647058844566345],"colorMin":[0.4941176474094391,0.3333333432674408,0.21960784494876862],"doubleSided":false,"index":155,"indexCount":3780,"material":"sitkaforms-fracture","node":"Trunk","normal":152,"normalScale":0.53,"position":151,"positionMax":[0.434816837310791,3.135411024093628,0.4712000787258148],"positionMin":[-0.46135592460632324,0.44450902938842773,-0.489468514919281],"texture":null,"uv":153,"uvMax":[0.4941776394844055,0.5600289106369019],"uvMin":[-0.49185818433761597,-2.195099353790283],"vertexCount":1296},{"alpha":"OPAQUE","alphaCutoff":null,"color":158,"colorMax":[0.3450980484485626,0.3333333432674408,0.32156863808631897],"colorMin":[0.11764705926179886,0.11372549086809158,0.10980392247438431],"doubleSided":false,"index":14,"indexCount":4824,"material":"sitkaforms-branch","node":"Crown","normal":157,"normalScale":2.0,"position":156,"positionMax":[2.480412006378174,20.193933486938477,2.3013007640838623],"positionMin":[-2.3135251998901367,9.950384140014648,-2.2135534286499023],"texture":"sitkaforms-bark","uv":12,"uvMax":[1.9927608966827393,0.9930911660194397],"uvMin":[0.006908845622092485,-4.655385494232178],"vertexCount":1770},{"alpha":"MASK","alphaCutoff":0.45,"color":162,"colorMax":[1.0,0.9725490212440491,1.0],"colorMin":[0.01568627543747425,0.0117647061124444,0.0117647061124444],"doubleSided":true,"index":163,"indexCount":22746,"material":"sitkaforms-foliage","node":"Crown","normal":160,"normalScale":0.8,"position":159,"positionMax":[3.2223803997039795,22.544090270996094,2.8870346546173096],"positionMin":[-2.9980971813201904,9.424983024597168,-2.8174455165863037],"texture":"sitkaforms-foliage","uv":161,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":15164}],"reference":{"crownBaseM":9.425,"crownRadiusM":3.2347,"dbhM":0.3607,"heightM":22.55},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-habitat.fbx","sourceSha256":"5e41b0e4d7aecbe17c247986181334f7d45aab737c831aa776d470021d16f8e8","speciesId":"sitka-spruce","triangles":11820,"variant":"form:Habitat"},"sitka-spruce:form:Wolf":{"growthForm":"Wolf","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":63,"colorMax":[1.0,0.9822508692741394,0.9559735059738159],"colorMin":[0.0930589810013771,0.09084171056747437,0.08865559101104736],"doubleSided":false,"index":64,"indexCount":3924,"material":"sitkaforms-bark","node":"Trunk","normal":61,"normalScale":3.2,"position":60,"positionMax":[0.6886376142501831,20.579999923706055,0.8236844539642334],"positionMin":[-0.8014770150184631,-0.20000000298023224,-0.7559952735900879],"texture":"sitkaforms-bark","uv":62,"uvMax":[4.193952560424805,1.2666666507720947],"uvMin":[-2.6179938316345215,-26.440000534057617],"vertexCount":829},{"alpha":"OPAQUE","alphaCutoff":null,"color":68,"colorMax":[0.9646865725517273,0.9911022186279297,1.0],"colorMin":[0.5457246899604797,0.5583406090736389,0.5711250305175781],"doubleSided":false,"index":69,"indexCount":2328,"material":"sitkaforms-deadwood","node":"Trunk","normal":66,"normalScale":2.0,"position":65,"positionMax":[1.5250818729400635,5.577173709869385,1.340988278388977],"positionMin":[-1.166493535041809,1.4646316766738892,-0.9936259388923645],"texture":"sitkaforms-bark","uv":67,"uvMax":[1.9729442596435547,0.9571453332901001],"uvMin":[0.04285469278693199,-2.6048576831817627],"vertexCount":838},{"alpha":"OPAQUE","alphaCutoff":null,"color":73,"colorMax":[0.679542601108551,0.6583749651908875,0.6375970244407654],"colorMin":[0.11697069555521011,0.11443538218736649,0.1094617173075676],"doubleSided":false,"index":74,"indexCount":8268,"material":"sitkaforms-branch","node":"Crown","normal":71,"normalScale":2.0,"position":70,"positionMax":[4.338931560516357,17.672800064086914,3.3514480590820312],"positionMin":[-3.3983521461486816,3.2563111782073975,-3.2940826416015625],"texture":"sitkaforms-bark","uv":72,"uvMax":[1.9947606325149536,0.996563732624054],"uvMin":[0.003436250379309058,-8.957866668701172],"vertexCount":2928},{"alpha":"MASK","alphaCutoff":0.45,"color":78,"colorMax":[1.0,0.973445475101471,1.0],"colorMin":[0.039546236395835876,0.040915198624134064,0.039546236395835876],"doubleSided":true,"index":79,"indexCount":17160,"material":"sitkaforms-foliage","node":"Crown","normal":76,"normalScale":0.8,"position":75,"positionMax":[5.199329853057861,20.576519012451172,4.199860572814941],"positionMin":[-4.259601593017578,2.5952911376953125,-4.332209587097168],"texture":"sitkaforms-foliage","uv":77,"uvMax":[0.9990000128746033,0.9990000128746033],"uvMin":[0.0010000000474974513,0.0009999871253967285],"vertexCount":11440}],"reference":{"crownBaseM":2.5953,"crownRadiusM":4.8802,"dbhM":0.4661,"heightM":20.58},"source":"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-wolf.fbx","sourceSha256":"9f96fbd6d97cbdd7b0269d658e72d086f264e47ef3c0a85c1a0ac43464ab7f73","speciesId":"sitka-spruce","triangles":10560,"variant":"form:Wolf"}},"selection":{"crop":"CropInterior","formSalt":"/form","habitat":"Habitat","interiorFallback":"CropInterior","interiorShares":[["CropInterior",35],["CropInteriorB",29],["Forked",12],["ForkedB",9],["BrokenTop",6],["CropInterior",9]],"variantForms":{"1":"CropReleased","2":"Wolf"},"yaw":"turn = ((Variation(id) >> 8) & 255) / 255; Unity yaw = turn * 360 deg"},"source":{"commit":"81f36cf9e09f58e2dfda72b3da1ecdae361f50f7","files":{"Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-broken-top.fbx":"0185cb95eb84a14e22374e58d01569c51db928b90e3390cf9fbd61962f9fc407","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx":"863230ccf73a9e539fbb13018e308eebec8490cc2115272cd2f3d6d56b3bf879","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior.fbx":"68942b59719a7ffec9dc857356c358816674eea047fea710c545d559fb5d645d","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-released.fbx":"a43e3ca3dcb57d7520741f7a398bee8c969120c5ea65f482ba9a7b2cdcdd4aee","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-forked-b.fbx":"38c67b458b6f4518f25bc89c3f7ed99e1043d416e781ed9f998e26fc7e5a27e1","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-forked.fbx":"d16d7dedccbedd51d4a17c8d6f3289d41f0d6053215f1f4e846b189929371556","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-habitat.fbx":"5e41b0e4d7aecbe17c247986181334f7d45aab737c831aa776d470021d16f8e8","Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-wolf.fbx":"9f96fbd6d97cbdd7b0269d658e72d086f264e47ef3c0a85c1a0ac43464ab7f73","Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_bark_albedo_1k.jpg":"3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc","Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_bark_nor_gl_1k.jpg":"7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b","Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_foliage_albedo_1k.png":"ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278","Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_foliage_normal_1k.png":"d82715a73f80fd7621cfd311bbbddc1945a349d2d5ebaa298c5ff847d1d4659d","Assets/ForestPrototype/Bridge/RackSitkaForms.cs":"6f7551262379e165a916fff1bf6c0d47d5f6c07aa82f57e3435269e8305c6d75","Assets/ForestPrototype/WoodlandSpruce.cs":"386773bbaf052427aa33e73289830202e381934ae1519a0e43566e26bfb604e1","Tools/Build/Woodland/ImportSitkaVariations.cs":"e0c1c085f14456c197218fe85777fa59d61d1762119cd27b39c4be7c9ccd2162"}},"species":"sitka-spruce","views":[["u16",0,4050],["i8",4052,2025],["u16",6080,2700],["u16",8780,4050],["u16",12832,7104],["u16",19936,1302],["i8",21240,651],["u16",21892,868],["u16",22760,1302],["u16",24064,1116],["u16",25180,10620],["i8",35800,5310],["u16",41112,7080],["u16",48192,10620],["u16",58812,9648],["u16",68460,91032],["i8",159492,45516],["u16",205008,60688],["u16",265696,91032],["u16",356728,45492],["u16",402220,4050],["i8",406272,2025],["u16",408300,2700],["u16",411000,4050],["u16",415052,7104],["u16",422156,1404],["i8",423560,702],["u16",424264,936],["u16",425200,1404],["u16",426604,1260],["u16",427864,14850],["i8",442716,7425],["u16",450144,9900],["u16",460044,14850],["u16",474896,14178],["u16",489076,81624],["i8",570700,40812],["u16",611512,54416],["u16",665928,81624],["u16",747552,40812],["u16",788364,5178],["i8",793544,2589],["u16",796136,3452],["u16",799588,5178],["u16",804768,8892],["u16",813660,3246],["i8",816908,1623],["u16",818532,2164],["u16",820696,3246],["u16",823944,3036],["u16",826980,13194],["i8",840176,6597],["u16",846776,8796],["u16",855572,13194],["u16",868768,11382],["u16",880152,80088],["i8",960240,40044],["u16",1000284,53392],["u16",1053676,80088],["u16",1133764,40044],["u16",1173808,4974],["i8",1178784,2487],["u16",1181272,3316],["u16",1184588,4974],["u16",1189564,7848],["u16",1197412,5028],["i8",1202440,2514],["u16",1204956,3352],["u16",1208308,5028],["u16",1213336,4656],["u16",1217992,17568],["i8",1235560,8784],["u16",1244344,11712],["u16",1256056,17568],["u16",1273624,16536],["u16",1290160,68640],["i8",1358800,34320],["u16",1393120,45760],["u16",1438880,68640],["u16",1507520,34320],["u16",1541840,3672],["i8",1545512,1836],["u16",1547348,2448],["u16",1549796,3672],["u16",1553468,6120],["u16",1559588,7680],["i8",1567268,3840],["u16",1571108,5120],["u16",1576228,7680],["u16",1583908,7512],["u16",1591420,3060],["i8",1594480,1530],["u16",1596012,2040],["u16",1598052,3060],["u16",1601112,1632],["u16",1602744,9546],["i8",1612292,4773],["u16",1617068,6364],["u16",1623432,9546],["u16",1632980,9366],["u16",1642348,77460],["i8",1719808,38730],["u16",1758540,51640],["u16",1810180,77460],["u16",1887640,38724],["u16",1926364,4050],["i8",1930416,2025],["u16",1932444,2700],["u16",1935144,4050],["u16",1939196,7104],["u16",1946300,7722],["i8",1954024,3861],["u16",1957888,5148],["u16",1963036,7722],["u16",1970760,7752],["u16",1978512,10794],["i8",1989308,5397],["u16",1994708,7196],["u16",2001904,10794],["u16",2012700,9846],["u16",2022548,90456],["i8",2113004,45228],["u16",2158232,60304],["u16",2218536,90456],["u16",2308992,45228],["u16",2354220,5094],["i8",2359316,2547],["u16",2361864,3396],["u16",2365260,5094],["u16",2370356,8748],["u16",2379104,3966],["i8",2383072,1983],["u16",2385056,2644],["u16",2387700,3966],["u16",2391668,3816],["u16",2395484,11934],["i8",2407420,5967],["u16",2413388,7956],["u16",2421344,11934],["u16",2433280,10194],["u16",2443476,81192],["i8",2524668,40596],["u16",2565264,54128],["u16",2619392,81192],["u16",2700584,40596],["u16",2741180,4050],["i8",2745232,2025],["u16",2747260,4050],["u16",2751312,1302],["i8",2752616,651],["u16",2753268,1302],["u16",2754572,7776],["i8",2762348,3888],["u16",2766236,5184],["u16",2771420,7776],["u16",2779196,7560],["u16",2786756,10620],["i8",2797376,5310],["u16",2802688,10620],["u16",2813308,90984],["i8",2904292,45492],["u16",2949784,60656],["u16",3010440,90984],["u16",3101424,45492]]};
const SITKAFORMS_PAYLOAD_MESH = {"sitkaforms": [0, 3146916]};
const SITKAFORMS_PAYLOAD_TEXTURES = {
  "sitkaforms-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"color","sha256":"3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc","width":1024}, file: {"pack": "sitkaforms", "offset": 3146916, "bytes": 300085, "mime": "image/jpeg"} },
  "sitkaforms-bark-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","sha256":"7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b","width":1024}, file: {"pack": "sitkaforms", "offset": 3447001, "bytes": 469004, "mime": "image/jpeg"} },
  "sitkaforms-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/png","role":"cutout","sha256":"ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278","width":1024}, file: {"pack": "sitkaforms", "offset": 3916005, "bytes": 896530, "mime": "image/png"} },
  "sitkaforms-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"normal","sha256":"d82715a73f80fd7621cfd311bbbddc1945a349d2d5ebaa298c5ff847d1d4659d","width":1024}, file: {"pack": "sitkaforms", "offset": 4812535, "bytes": 902739, "mime": "image/png"} },
};
// ==== END GENERATED SITKAFORMS PAYLOAD ==== //

// ==== BEGIN GENERATED OAKFORMS PAYLOAD (view25d/assets/pack-broadleaf-forms.py) ==== //
const OAKFORMS_PAYLOAD_META = {"fit":{"crop_a":{"sourceHeightM":20.613309860229492,"sourceRadiusM":4.803578999895595,"stemProfile":[[0.4,0.9328901413208285],[0.6,0.8212074016745932],[0.8,0.7525634971744897],[1.0,0.6958473992648144],[1.2,0.6714436290505179],[1.4,0.6470398588362216],[1.6,0.6263358748643036],[1.8,0.6159316763417964],[2.0,0.605527477819289]]},"crop_b":{"sourceHeightM":19.88574981689453,"sourceRadiusM":4.841810910865585,"stemProfile":[[0.4,0.9236321803315428],[0.6,0.8160463222583871],[0.8,0.7470550789853372],[1.0,0.6939380515924042],[1.2,0.6642225611357337],[1.4,0.6345070706790632],[1.6,0.6132040067812656],[1.8,0.6010045207594532],[2.0,0.5895116871454285]]},"forked":{"sourceHeightM":19.05824851989746,"sourceRadiusM":5.504810064836502,"stemProfile":[[0.4,0.986065314434942],[0.6,0.868656680747165],[0.8,0.7988004423067037],[1.0,0.7504012939594422],[1.2,0.7192805948078325],[1.4,0.6996695204111518],[1.6,0.6899850738070304],[1.8,0.6814027943761697],[2.0,0.6750682832575762]]},"habitat_broken":{"sourceHeightM":16.15180015563965,"sourceRadiusM":4.999630588398552,"stemProfile":[[0.4,0.7798880045872287],[0.6,0.6801197734308254],[0.8,0.6310875193934271],[1.0,0.5971415991162994],[1.2,0.5789910772872771],[1.4,0.5703503818570093],[1.6,0.5617096864267414],[1.8,0.5561542110331911],[2.0,0.5531719062149574]]},"habitat_cavity":{"sourceHeightM":18.48699951171875,"sourceRadiusM":5.775529424780526,"stemProfile":[[0.4,0.9755041213607314],[0.6,0.8517333008487955],[0.8,0.7905520995689138],[1.0,0.7391546943604749],[1.2,0.7143894896300357],[1.4,0.7093869830830388],[1.6,0.7211033263591129],[1.8,0.6891147683714971],[2.0,0.6746632726352875]]},"swept":{"sourceHeightM":19.16809844970703,"sourceRadiusM":6.103094029840651,"stemProfile":[[0.4,0.8083017228528586],[0.6,0.710181487248533],[0.8,0.6549332071138474],[1.0,0.6140283384419976],[1.2,0.5896625409760619],[1.4,0.5736585047673417],[1.6,0.5664493755864284],[1.8,0.5592402464055151],[2.0,0.5528287786970734]]},"wolf":{"sourceHeightM":15.419280052185059,"sourceRadiusM":9.007039582000221,"stemProfile":[[0.4,1.3662445298213253],[0.6,1.2025542960453537],[0.8,1.1070104931987446],[1.0,1.0338351754712654],[1.2,0.9873885765015974],[1.4,0.9533584285822176],[1.6,0.9342193022304056],[1.8,0.9150801758785936]]}},"format":"ccf-view25d-broadleaf-forms/1","materials":{"sessile-oak-bark":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[1.1,1.1,1.1],"doubleSided":false,"map":"sessile-oak-bark","normal":"sessile-oak-bark-normal","normalScale":0.85},"sessile-oak-foliage":{"alpha":"MASK","alphaCutoff":0.5,"colorFactor":[1,1,1],"doubleSided":true,"map":"sessile-oak-foliage","normal":"sessile-oak-foliage-normal","normalScale":0.8}},"models":{"sessile-oak:form:crop_a":{"growthForm":"crop_a","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[0.9686274528503418,0.9686274528503418,0.9686274528503418],"colorMin":[0.4470588266849518,0.4745098054409027,0.4274509847164154],"doubleSided":false,"index":4,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":1,"normalScale":0.85,"position":0,"positionMax":[1.0039737224578857,9.670000076293945,1.077988862991333],"positionMin":[-1.094761848449707,-0.05000000074505806,-1.1264609098434448],"texture":"sessile-oak-bark","uv":2,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":9,"indexCount":37488,"material":"sessile-oak-bark","node":"Crown","normal":6,"normalScale":0.85,"position":5,"positionMax":[3.8692445755004883,20.05904197692871,3.187398672103882],"positionMin":[-3.5487802028656006,9.670000076293945,-3.2195305824279785],"texture":"sessile-oak-bark","uv":7,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":13,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":14,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":11,"normalScale":0.8,"position":10,"positionMax":[4.790212154388428,20.613309860229492,4.011280059814453],"positionMin":[-4.379539489746094,9.864028930664062,-4.161596298217773],"texture":"sessile-oak-foliage","uv":12,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":20631}],"reference":{"crownBaseM":9.864028930664062,"crownRadiusM":4.803578999895595,"dbhM":0.6592417439433698,"heightM":20.613309860229492},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_crop_a.fbx","sourceSha256":"69a48508b76eb551a28bdd542493aecb74c63b8b7523f235c20d6624fa69fb1b","speciesId":"sessile-oak","triangles":29316,"variant":"form:crop_a"},"sessile-oak:form:crop_b":{"growthForm":"crop_b","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[0.9686274528503418,0.9686274528503418,0.9686274528503418],"colorMin":[0.4470588266849518,0.4745098054409027,0.4274509847164154],"doubleSided":false,"index":4,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":16,"normalScale":0.85,"position":15,"positionMax":[1.165116548538208,9.399999618530273,1.0788648128509521],"positionMin":[-0.8889134526252747,-0.05000000074505806,-0.8042489886283875],"texture":"sessile-oak-bark","uv":2,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":9,"indexCount":37488,"material":"sessile-oak-bark","node":"Crown","normal":18,"normalScale":0.85,"position":17,"positionMax":[3.662752389907837,19.354656219482422,3.116264820098877],"positionMin":[-3.7600436210632324,9.399999618530273,-3.193089485168457],"texture":"sessile-oak-bark","uv":7,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":13,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":14,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":20,"normalScale":0.8,"position":19,"positionMax":[4.4789137840271,19.88574981689453,3.7326717376708984],"positionMin":[-4.71664571762085,9.585915565490723,-3.935966730117798],"texture":"sessile-oak-foliage","uv":12,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":20631}],"reference":{"crownBaseM":9.585915565490723,"crownRadiusM":4.841810910865585,"dbhM":0.6493648159073985,"heightM":19.88574981689453},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_crop_b.fbx","sourceSha256":"535a920f8ff1e6f92eeba441445d7f48d28b60f42f7dfd7e79d1822699ee6cc9","speciesId":"sessile-oak","triangles":29316,"variant":"form:crop_b"},"sessile-oak:form:forked":{"growthForm":"forked","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":24,"colorMax":[0.9686274528503418,0.9686274528503418,0.9686274528503418],"colorMin":[0.4470588266849518,0.4745098054409027,0.4274509847164154],"doubleSided":false,"index":25,"indexCount":6240,"material":"sessile-oak-bark","node":"Trunk","normal":22,"normalScale":0.85,"position":21,"positionMax":[1.3876745700836182,6.665999889373779,1.313249945640564],"positionMin":[-1.3565350770950317,-0.05000000074505806,-1.1114238500595093],"texture":"sessile-oak-bark","uv":23,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":1257},{"alpha":"OPAQUE","alphaCutoff":null,"color":29,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":30,"indexCount":74976,"material":"sessile-oak-bark","node":"Crown","normal":27,"normalScale":0.85,"position":26,"positionMax":[4.913875102996826,18.430593490600586,3.198714256286621],"positionMin":[-4.206070423126221,6.319920063018799,-3.2385003566741943],"texture":"sessile-oak-bark","uv":28,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":19685},{"alpha":"MASK","alphaCutoff":0.5,"color":34,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":35,"indexCount":91128,"material":"sessile-oak-foliage","node":"Crown","normal":32,"normalScale":0.8,"position":31,"positionMax":[5.493350505828857,19.05824851989746,3.9526095390319824],"positionMin":[-4.749276161193848,6.516427516937256,-3.944606065750122],"texture":"sessile-oak-foliage","uv":33,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":41262}],"reference":{"crownBaseM":6.516427516937256,"crownRadiusM":5.504810064836502,"dbhM":0.7094750576094921,"heightM":19.05824851989746},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_forked.fbx","sourceSha256":"34c0a71ec2f6df6da69e9a48008ecdfcad0b32cd9fbe005075e3cd1deebde01f","speciesId":"sessile-oak","triangles":57448,"variant":"form:forked"},"sessile-oak:form:habitat_broken":{"growthForm":"habitat_broken","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":69,"colorMax":[1.0,0.9686274528503418,0.9686274528503418],"colorMin":[0.4470588266849518,0.4745098054409027,0.3960784375667572],"doubleSided":false,"index":70,"indexCount":17046,"material":"sessile-oak-bark","node":"Trunk","normal":67,"normalScale":0.85,"position":66,"positionMax":[6.082756996154785,14.763594627380371,2.1768712997436523],"positionMin":[-1.0015043020248413,-0.04150000214576721,-0.8655797243118286],"texture":"sessile-oak-bark","uv":68,"uvMax":[1.0,8.794584274291992],"uvMin":[0.0,0.0],"vertexCount":3683},{"alpha":"OPAQUE","alphaCutoff":null,"color":74,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":75,"indexCount":37488,"material":"sessile-oak-bark","node":"Crown","normal":72,"normalScale":0.85,"position":71,"positionMax":[2.8757500648498535,15.617486953735352,3.0187082290649414],"positionMin":[-3.910167932510376,5.602499961853027,-3.103321075439453],"texture":"sessile-oak-bark","uv":73,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":9829},{"alpha":"MASK","alphaCutoff":0.5,"color":13,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":14,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":77,"normalScale":0.8,"position":76,"positionMax":[3.7599234580993652,16.15180015563965,3.855388641357422],"positionMin":[-4.643815517425537,5.7895426750183105,-4.205311298370361],"texture":"sessile-oak-foliage","uv":12,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":20631}],"reference":{"crownBaseM":5.7895426750183105,"crownRadiusM":4.999630588398552,"dbhM":0.5746707295721432,"heightM":16.15180015563965},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_habitat_broken.fbx","sourceSha256":"2546150de873e746bd355ade40a26897bacb3b9abecd600a6e812e483b104449","speciesId":"sessile-oak","triangles":33366,"variant":"form:habitat_broken"},"sessile-oak:form:habitat_cavity":{"growthForm":"habitat_cavity","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":60,"colorMax":[1.0,0.9686274528503418,0.9686274528503418],"colorMin":[0.03921568766236305,0.03921568766236305,0.03921568766236305],"doubleSided":false,"index":61,"indexCount":66120,"material":"sessile-oak-bark","node":"Trunk","normal":58,"normalScale":0.85,"position":57,"positionMax":[1.2563021183013916,7.847798824310303,1.242643117904663],"positionMin":[-2.6410679817199707,-0.04749999940395355,-0.9637382626533508],"texture":"sessile-oak-bark","uv":59,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":11746},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":9,"indexCount":37488,"material":"sessile-oak-bark","node":"Crown","normal":63,"normalScale":0.85,"position":62,"positionMax":[4.800778388977051,17.875436782836914,3.3610360622406006],"positionMin":[-3.9344937801361084,6.412499904632568,-3.4552440643310547],"texture":"sessile-oak-bark","uv":7,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":13,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":14,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":65,"normalScale":0.8,"position":64,"positionMax":[5.693047523498535,18.48699951171875,4.292597770690918],"positionMin":[-4.969752788543701,6.626585006713867,-4.682202339172363],"texture":"sessile-oak-foliage","uv":12,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":20631}],"reference":{"crownBaseM":6.626585006713867,"crownRadiusM":5.775529424780526,"dbhM":0.7118882363565372,"heightM":18.48699951171875},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_habitat_cavity.fbx","sourceSha256":"7cade985c7f603f281fe1569b29e19c456b48fb858e4797f63697f564ce56e61","speciesId":"sessile-oak","triangles":49724,"variant":"form:habitat_cavity"},"sessile-oak:form:swept":{"growthForm":"swept","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[0.9686274528503418,0.9686274528503418,0.9686274528503418],"colorMin":[0.4470588266849518,0.4745098054409027,0.4274509847164154],"doubleSided":false,"index":4,"indexCount":4896,"material":"sessile-oak-bark","node":"Trunk","normal":52,"normalScale":0.85,"position":51,"positionMax":[2.0345122814178467,6.648749828338623,1.1160775423049927],"positionMin":[-0.9813660979270935,-0.04924999922513962,-0.8655797243118286],"texture":"sessile-oak-bark","uv":2,"uvMax":[1.0,4.959011554718018],"uvMin":[0.0,0.0],"vertexCount":993},{"alpha":"OPAQUE","alphaCutoff":null,"color":8,"colorMax":[0.686274528503418,0.686274528503418,0.6941176652908325],"colorMin":[0.3764705955982208,0.37254902720451355,0.37254902720451355],"doubleSided":false,"index":9,"indexCount":37488,"material":"sessile-oak-bark","node":"Crown","normal":54,"normalScale":0.85,"position":53,"positionMax":[5.209623336791992,18.534006118774414,3.1287081241607666],"positionMin":[-1.3618615865707397,6.648749828338623,-2.993320941925049],"texture":"sessile-oak-bark","uv":7,"uvMax":[1.0,12.64413833618164],"uvMin":[0.0,0.00010341405868530273],"vertexCount":9828},{"alpha":"MASK","alphaCutoff":0.5,"color":13,"colorMax":[1.0,0.9725490212440491,0.9607843160629272],"colorMin":[0.2862745225429535,0.3019607961177826,0.46666666865348816],"doubleSided":true,"index":14,"indexCount":45564,"material":"sessile-oak-foliage","node":"Crown","normal":56,"normalScale":0.8,"position":55,"positionMax":[5.891113758087158,19.16809844970703,3.965388774871826],"positionMin":[-2.129391670227051,6.87072229385376,-4.095311164855957],"texture":"sessile-oak-foliage","uv":12,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":20631}],"reference":{"crownBaseM":6.87072229385376,"crownRadiusM":6.103094029840651,"dbhM":0.5816605228717018,"heightM":19.16809844970703},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_swept.fbx","sourceSha256":"15a63f612d5eb41e9cde6e06532debd65433ae2ade73ef18e0498c7bc8f5d1b3","speciesId":"sessile-oak","triangles":29316,"variant":"form:swept"},"sessile-oak:form:wolf":{"growthForm":"wolf","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":39,"colorMax":[1.0,1.0,1.0],"colorMin":[0.46666666865348816,0.4941176474094391,0.4431372582912445],"doubleSided":false,"index":40,"indexCount":3360,"material":"sessile-oak-bark","node":"Trunk","normal":37,"normalScale":0.85,"position":36,"positionMax":[1.3329434394836426,1.968000054359436,1.7547725439071655],"positionMin":[-1.862985610961914,-0.04920000210404396,-1.7823402881622314],"texture":"sessile-oak-bark","uv":38,"uvMax":[2.0,2.211963653564453],"uvMin":[0.0,0.0],"vertexCount":729},{"alpha":"OPAQUE","alphaCutoff":null,"color":44,"colorMax":[0.7137255072593689,0.7137255072593689,0.7215686440467834],"colorMin":[0.3803921639919281,0.3764705955982208,0.3764705955982208],"doubleSided":false,"index":45,"indexCount":43824,"material":"sessile-oak-bark","node":"Crown","normal":42,"normalScale":0.85,"position":41,"positionMax":[5.647352695465088,14.706414222717285,6.369693756103516],"positionMin":[-7.836923599243164,1.9065589904785156,-6.392261505126953],"texture":"sessile-oak-bark","uv":43,"uvMax":[2.0,9.165923118591309],"uvMin":[0.0,0.00014644861221313477],"vertexCount":11538},{"alpha":"MASK","alphaCutoff":0.5,"color":49,"colorMax":[1.0,0.9686274528503418,0.9686274528503418],"colorMin":[0.2705882489681244,0.29019609093666077,0.45490196347236633],"doubleSided":true,"index":50,"indexCount":58512,"material":"sessile-oak-foliage","node":"Crown","normal":47,"normalScale":0.8,"position":46,"positionMax":[6.783807754516602,15.419280052185059,7.265621662139893],"positionMin":[-8.950600624084473,2.4830539226531982,-7.296508312225342],"texture":"sessile-oak-foliage","uv":48,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":26658}],"reference":{"crownBaseM":2.4830539226531982,"crownRadiusM":9.007039582000221,"dbhM":0.9703735025419075,"heightM":15.419280052185059},"source":"Assets/ForestPrototype/Art/OakBeechVariations/SessileOak/Models/Oak_wolf.fbx","sourceSha256":"e55a56a70eed873ac1f3ea4b57279e12366e4c6b36a13358fc4fc993c91a7491","speciesId":"sessile-oak","triangles":35232,"variant":"form:wolf"}},"source":{"commit":"81f36cf9e09f58e2dfda72b3da1ecdae361f50f7"},"species":"sessile-oak","views":[["u16",0,5958],["i8",5960,2979],["u16",8940,3972],["u16",12912,5958],["u16",18872,9792],["u16",28664,58968],["i8",87632,29484],["u16",117116,39312],["u16",156428,58968],["u16",215396,74976],["u16",290372,123786],["i8",414160,61893],["u16",476056,82524],["u16",558580,123786],["u16",682368,91128],["u16",773496,5958],["i8",779456,2979],["u16",782436,58968],["i8",841404,29484],["u16",870888,123786],["i8",994676,61893],["u16",1056572,7542],["i8",1064116,3771],["u16",1067888,5028],["u16",1072916,7542],["u16",1080460,12480],["u16",1092940,118110],["i8",1211052,59055],["u16",1270108,78740],["u16",1348848,118110],["u16",1466960,149952],["u16",1616912,247572],["i8",1864484,123786],["u16",1988272,165048],["u16",2153320,247572],["u16",2400892,182256],["u16",2583148,4374],["i8",2587524,2187],["u16",2589712,2916],["u16",2592628,4374],["u16",2597004,6720],["u16",2603724,69228],["i8",2672952,34614],["u16",2707568,46152],["u16",2753720,69228],["u16",2822948,87648],["u16",2910596,159948],["i8",3070544,79974],["u16",3150520,106632],["u16",3257152,159948],["u16",3417100,117024],["u16",3534124,5958],["i8",3540084,2979],["u16",3543064,58968],["i8",3602032,29484],["u16",3631516,123786],["i8",3755304,61893],["u16",3817200,70476],["i8",3887676,35238],["u16",3922916,46984],["u16",3969900,70476],["u16",4040376,132240],["u16",4172616,58968],["i8",4231584,29484],["u16",4261068,123786],["i8",4384856,61893],["u16",4446752,22098],["i8",4468852,11049],["u16",4479904,14732],["u16",4494636,22098],["u16",4516736,34092],["u16",4550828,58974],["i8",4609804,29487],["u16",4639292,39316],["u16",4678608,58974],["u16",4737584,74976],["u16",4812560,123786],["i8",4936348,61893]]};
const OAKFORMS_PAYLOAD_MESH = {"oakforms": [0, 4998241]};
// ==== END GENERATED OAKFORMS PAYLOAD ==== //

// ==== BEGIN GENERATED BEECHFORMS PAYLOAD (view25d/assets/pack-broadleaf-forms.py) ==== //
const BEECHFORMS_PAYLOAD_META = {"fit":{"crop_a":{"sourceHeightM":12.680240631103516,"sourceRadiusM":4.095830333230147,"stemProfile":[[0.4,0.5888495772732343],[0.6,0.520130769358168],[0.8,0.4779055432243592],[1.0,0.4505868049196139],[1.2,0.4356940934687295],[1.4,0.4208013820178451],[1.6,0.4149710642001814],[1.8,0.41014016664661646],[2.0,0.4064160394692062]]},"crop_b":{"sourceHeightM":12.108000755310059,"sourceRadiusM":4.218714865721215,"stemProfile":[[0.4,0.5903238403055611],[0.6,0.5225868534873537],[0.8,0.47724822356601637],[1.0,0.45320677816031874],[1.2,0.43577238433924426],[1.4,0.42107357567860826],[1.6,0.41467615359364185],[1.8,0.4083184357452626],[2.0,0.4050431302180426]]},"forked":{"sourceHeightM":11.863500595092773,"sourceRadiusM":4.745563251266123,"stemProfile":[[0.4,0.6304448775169085],[0.6,0.5646458171516455],[0.8,0.5307532811194269],[1.0,0.5048432570944194],[1.2,0.49335487442297965],[1.4,0.4863741582044265],[1.6,0.4835921301178954],[1.8,0.4810971671526342],[2.0,0.47939969756962986]]},"habitat_broken":{"sourceHeightM":11.495000839233398,"sourceRadiusM":4.0673564102657265,"stemProfile":[[0.4,0.5272079255605303],[0.6,0.4683635716622968],[0.8,0.44414536740826405],[1.0,0.4235459676512229],[1.2,0.41478861848266513],[1.4,0.4087588164883683],[1.6,0.4047878126637289],[1.8,0.40199660636303686],[2.0,0.3997626036313462]]},"habitat_rot_fungi":{"sourceHeightM":11.852250099182129,"sourceRadiusM":4.941387801009753,"stemProfile":[[0.4,0.6304448775169085],[0.6,0.5646458171516455],[0.8,0.5307532838677438],[1.0,0.5161813813840327],[1.2,0.5082021303233902],[1.4,0.4833114154285472],[1.6,0.4774974798373224],[1.8,0.49745891467601067],[2.0,0.48109800761397464]]},"swept":{"sourceHeightM":11.918499946594238,"sourceRadiusM":5.109111095252437,"stemProfile":[[0.4,0.5257338034183232],[0.6,0.4695653067606451],[0.8,0.4425928667450865],[1.0,0.42085840218884474],[1.2,0.4122288222991386],[1.4,0.40532290455014974],[1.6,0.40159467522637865],[1.8,0.39840693092819135],[2.0,0.39619286687823]]},"wolf":{"sourceHeightM":11.512800216674805,"sourceRadiusM":6.585822181423072,"stemProfile":[[0.4,0.8259248363024447],[0.6,0.7376101797017933],[0.8,0.6942248569782405],[1.0,0.6586708061570375],[1.2,0.6429299642847119],[1.4,0.6282586785099821],[1.6,0.6160141563469441],[1.8,0.6029555930232988],[2.0,0.5888936100306541]]}},"format":"ccf-view25d-broadleaf-forms/1","materials":{"beech-bark":{"alpha":"OPAQUE","alphaCutoff":null,"colorFactor":[0.95,0.95,0.95],"doubleSided":false,"map":"beech-bark","normal":"beech-bark-normal","normalScale":1},"beech-foliage":{"alpha":"MASK","alphaCutoff":0.45,"colorFactor":[1,1,1],"doubleSided":true,"map":"beech-foliage","normal":"beech-foliage-normal","normalScale":0.8}},"models":{"beech:form:crop_a":{"growthForm":"crop_a","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.529411792755127,0.529411792755127,0.5254902243614197],"doubleSided":false,"index":4,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":1,"normalScale":1,"position":0,"positionMax":[3.280177116394043,12.576903343200684,2.877631902694702],"positionMin":[-2.4966907501220703,-0.05000000074505806,-2.7962822914123535],"texture":"beech-bark","uv":2,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11446},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":6,"normalScale":0.8,"position":5,"positionMax":[3.940032482147217,12.680240631103516,3.6116104125976562],"positionMin":[-3.1150014400482178,5.926786422729492,-3.3978655338287354],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":9816}],"reference":{"crownBaseM":5.926786422729492,"crownRadiusM":4.095830333230147,"dbhM":0.4282477377432873,"heightM":12.680240631103516},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_crop_a.fbx","sourceSha256":"2e174574e7ced51e9fc76235b04f2402979a574b8d028c9758fb4d83621f0e18","speciesId":"beech","triangles":21710,"variant":"form:crop_a"},"beech:form:crop_b":{"growthForm":"crop_b","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.529411792755127,0.529411792755127,0.5254902243614197],"doubleSided":false,"index":4,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":11,"normalScale":1,"position":10,"positionMax":[2.828667163848877,12.008983612060547,2.582632064819336],"positionMin":[-3.3974320888519287,-0.05000000074505806,-2.5283069610595703],"texture":"beech-bark","uv":2,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11446},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":13,"normalScale":0.8,"position":12,"positionMax":[3.487743854522705,12.108000755310059,3.0743489265441895],"positionMin":[-4.208920001983643,5.636943340301514,-3.2498183250427246],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":9816}],"reference":{"crownBaseM":5.636943340301514,"crownRadiusM":4.218714865721215,"dbhM":0.42842298000892626,"heightM":12.108000755310059},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_crop_b.fbx","sourceSha256":"49a232a6f3dc661cf15ffc46e69e125d77741893e7d4a6810d604599fab4e906","speciesId":"beech","triangles":21710,"variant":"form:crop_b"},"beech:form:forked":{"growthForm":"forked","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":17,"colorMax":[1.0,1.0,1.0],"colorMin":[0.529411792755127,0.529411792755127,0.5254902243614197],"doubleSided":false,"index":18,"indexCount":87852,"material":"beech-bark","node":"Trunk","normal":15,"normalScale":1,"position":14,"positionMax":[3.69370698928833,11.746480941772461,2.8091132640838623],"positionMin":[-3.5838608741760254,-0.05000000074505806,-2.7860896587371826],"texture":"beech-bark","uv":16,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":22235},{"alpha":"MASK","alphaCutoff":0.45,"color":22,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":23,"indexCount":39264,"material":"beech-foliage","node":"Crown","normal":20,"normalScale":0.8,"position":19,"positionMax":[4.1597819328308105,11.863500595092773,3.435194253921509],"positionMin":[-4.134127140045166,4.050626754760742,-3.4629509449005127],"texture":"beech-foliage","uv":21,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":19632}],"reference":{"crownBaseM":4.050626754760742,"crownRadiusM":4.745563251266123,"dbhM":0.48986451631370304,"heightM":11.863500595092773},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_forked.fbx","sourceSha256":"086ccd7353b388e63a22dca924c8e13531b13e737573cf76b7ca809d16b4baaa","speciesId":"beech","triangles":42372,"variant":"form:forked"},"beech:form:habitat_broken":{"growthForm":"habitat_broken","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":51,"colorMax":[1.0,1.0,1.0],"colorMin":[0.03921568766236305,0.03921568766236305,0.03921568766236305],"doubleSided":false,"index":52,"indexCount":50760,"material":"beech-bark","node":"Trunk","normal":49,"normalScale":1,"position":48,"positionMax":[2.7913355827331543,11.3809814453125,2.725808620452881],"positionMin":[-2.61592435836792,-0.04749999940395355,-2.788283586502075],"texture":"beech-bark","uv":50,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":12610},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":54,"normalScale":0.8,"position":53,"positionMax":[3.414952278137207,11.495000839233398,3.39920973777771],"positionMin":[-3.262050151824951,4.044806957244873,-3.3907902240753174],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":9816}],"reference":{"crownBaseM":4.044806957244873,"crownRadiusM":4.0673564102657265,"dbhM":0.4117737174855167,"heightM":11.495000839233398},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_habitat_broken.fbx","sourceSha256":"391ff6ac16334d1b2c02cad3d1f93945edffb5ef650b239957114e813b847109","speciesId":"beech","triangles":23464,"variant":"form:habitat_broken"},"beech:form:habitat_rot_fungi":{"growthForm":"habitat_rot_fungi","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":44,"colorMax":[1.0,1.0,1.0],"colorMin":[0.11372549086809158,0.08627451211214066,0.05882352963089943],"doubleSided":false,"index":45,"indexCount":133896,"material":"beech-bark","node":"Trunk","normal":42,"normalScale":1,"position":41,"positionMax":[3.915548801422119,11.735231399536133,2.8091132640838623],"positionMin":[-3.8057026863098145,-0.05000000074505806,-2.7860896587371826],"texture":"beech-bark","uv":43,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":30053},{"alpha":"MASK","alphaCutoff":0.45,"color":22,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":23,"indexCount":39264,"material":"beech-foliage","node":"Crown","normal":47,"normalScale":0.8,"position":46,"positionMax":[4.381863594055176,11.852250099182129,3.435194253921509],"positionMin":[-4.356208324432373,3.9930269718170166,-3.4629509449005127],"texture":"beech-foliage","uv":21,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":19632}],"reference":{"crownBaseM":3.9930269718170166,"crownRadiusM":4.941387801009753,"dbhM":0.4957567728759687,"heightM":11.852250099182129},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_habitat_rot_fungi.fbx","sourceSha256":"0983afe3be56eb3ca2de0c8848c825436e82cc1b94036ab01b9cc5c450fda5d4","speciesId":"beech","triangles":57720,"variant":"form:habitat_rot_fungi"},"beech:form:swept":{"growthForm":"swept","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":37,"colorMax":[1.0,1.0,1.0],"colorMin":[0.529411792755127,0.529411792755127,0.5254902243614197],"doubleSided":false,"index":38,"indexCount":45498,"material":"beech-bark","node":"Trunk","normal":35,"normalScale":1,"position":34,"positionMax":[3.9697751998901367,11.800280570983887,2.835808753967285],"positionMin":[-1.270279049873352,-0.04924999922513962,-2.678283452987671],"texture":"beech-bark","uv":36,"uvMax":[1.0,7.45173978805542],"uvMin":[0.0,0.0],"vertexCount":11447},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4470588266849518,0.5215686559677124,0.6117647290229797],"doubleSided":true,"index":9,"indexCount":19632,"material":"beech-foliage","node":"Crown","normal":40,"normalScale":0.8,"position":39,"positionMax":[4.576050281524658,11.918499946594238,3.509209632873535],"positionMin":[-1.9044426679611206,4.193826198577881,-3.280790328979492],"texture":"beech-foliage","uv":7,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":9816}],"reference":{"crownBaseM":4.193826198577881,"crownRadiusM":5.109111095252437,"dbhM":0.40877586342464417,"heightM":11.918499946594238},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_swept.fbx","sourceSha256":"aa4da2bdaf9b0a9fc025978508ab2ae80b9906bf8591be60faaef8219527b585","speciesId":"beech","triangles":21710,"variant":"form:swept"},"beech:form:wolf":{"growthForm":"wolf","kind":"living-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":27,"colorMax":[1.0,1.0,1.0],"colorMin":[0.529411792755127,0.529411792755127,0.5254902243614197],"doubleSided":false,"index":28,"indexCount":60918,"material":"beech-bark","node":"Trunk","normal":25,"normalScale":1,"position":24,"positionMax":[4.142070770263672,11.126585006713867,4.395370006561279],"positionMin":[-5.163516044616699,-0.04920000210404396,-4.174899101257324],"texture":"beech-bark","uv":26,"uvMax":[1.2574328184127808,6.891233444213867],"uvMin":[0.0,0.0],"vertexCount":15510},{"alpha":"MASK","alphaCutoff":0.45,"color":32,"colorMax":[1.0,1.0,1.0],"colorMin":[0.47058823704719543,0.5411764979362488,0.6235294342041016],"doubleSided":true,"index":33,"indexCount":33348,"material":"beech-foliage","node":"Crown","normal":30,"normalScale":0.8,"position":29,"positionMax":[4.968505859375,11.512800216674805,5.336946487426758],"positionMin":[-6.1649861335754395,2.647152900695801,-5.0806884765625],"texture":"beech-foliage","uv":31,"uvMax":[0.9980000257492065,0.9980000257492065],"uvMin":[0.0020000000949949026,0.001999974250793457],"vertexCount":16674}],"reference":{"crownBaseM":2.647152900695801,"crownRadiusM":6.585822181423072,"dbhM":0.635594321397347,"heightM":11.512800216674805},"source":"Assets/ForestPrototype/Art/OakBeechVariations/EuropeanBeech/Models/Beech_wolf.fbx","sourceSha256":"c8052d0063ce7088ee5cf926151aff015ffe1a5e88512bcec67e5e4e941583ed","speciesId":"beech","triangles":31422,"variant":"form:wolf"}},"source":{"commit":"81f36cf9e09f58e2dfda72b3da1ecdae361f50f7"},"species":"beech","views":[["u16",0,68676],["i8",68676,34338],["u16",103016,45784],["u16",148800,68676],["u16",217476,90996],["u16",308472,58896],["i8",367368,29448],["u16",396816,39264],["u16",436080,58896],["u16",494976,39264],["u16",534240,68676],["i8",602916,34338],["u16",637256,58896],["i8",696152,29448],["u16",725600,133410],["i8",859012,66705],["u16",925720,88940],["u16",1014660,133410],["u16",1148072,175704],["u16",1323776,117792],["i8",1441568,58896],["u16",1500464,78528],["u16",1578992,117792],["u16",1696784,78528],["u16",1775312,93060],["i8",1868372,46530],["u16",1914904,62040],["u16",1976944,93060],["u16",2070004,121836],["u16",2191840,100044],["i8",2291884,50022],["u16",2341908,66696],["u16",2408604,100044],["u16",2508648,66696],["u16",2575344,68682],["i8",2644028,34341],["u16",2678372,45788],["u16",2724160,68682],["u16",2792844,90996],["u16",2883840,58896],["i8",2942736,29448],["u16",2972184,180318],["i8",3152504,90159],["u16",3242664,120212],["u16",3362876,180318],["u16",3543196,267792],["u16",3810988,117792],["i8",3928780,58896],["u16",3987676,75660],["i8",4063336,37830],["u16",4101168,50440],["u16",4151608,75660],["u16",4227268,101520],["u16",4328788,58896],["i8",4387684,29448]]};
const BEECHFORMS_PAYLOAD_MESH = {"beechforms": [0, 4417132]};
// ==== END GENERATED BEECHFORMS PAYLOAD ==== //

// ==== BEGIN GENERATED HEDGEROW PAYLOAD (view25d/assets/pack-hedgerow.py; regenerate, never edit by hand) ==== //
// Spring blossom Hawthorn A, B and gnarled C. One interactive tier and two shared 1k textures.
// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.
// Presentation-only countryside surround asset; never enters ASSET_SPECIES or stand simulation.
const HEDGEROW_PAYLOAD_META = {"format":"ccf-view25d-hedgerow/1","lods":[0],"models":{"hawthorn:a:0":{"kind":"hedgerow-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4399999976158142,0.3799999952316284,0.2800000011920929],"doubleSided":false,"index":4,"indexCount":20562,"material":"hawthorn-bark","node":"Trunk","normal":1,"position":0,"positionMax":[2.0655908584594727,5.072638511657715,2.2513396739959717],"positionMin":[-2.109358549118042,0.0,-1.932572603225708],"texture":"hawthorn-bark","uv":2,"uvMax":[1.814235806465149,0.998075008392334],"uvMin":[0.00449270848184824,-2.6087732315063477],"vertexCount":6073},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.1052783727645874,0.1161026880145073,0.11059922724962234],"doubleSided":true,"index":9,"indexCount":20892,"material":"hawthorn-foliage","node":"Crown","normal":6,"position":5,"positionMax":[2.8374433517456055,5.78000020980835,2.9460785388946533],"positionMin":[-2.806913375854492,2.0031051635742188,-2.5107645988464355],"texture":"hawthorn-foliage","uv":7,"uvMax":[0.9950000047683716,0.9940000176429749],"uvMin":[0.004999995231628418,0.0059999823570251465],"vertexCount":13928}],"reference":{"crownEnvelopeM":3.05,"crownRadiusM":2.3395,"crownWidthM":4.679,"heightM":5.78,"trunkBaseZM":0},"source":"hawthorn_hedgerow_a_spring.glb","sourceSha256":"94c5d501a97b049c9c74f5d81a3b6a6796bce01a9a0c8a95ca59458bfdfdd040","speciesId":"hawthorn","triangles":13818,"variant":"a"},"hawthorn:b:0":{"kind":"hedgerow-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":13,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4399999976158142,0.3799999952316284,0.2800000011920929],"doubleSided":false,"index":4,"indexCount":20562,"material":"hawthorn-bark","node":"Trunk","normal":11,"position":10,"positionMax":[2.474487781524658,5.475526332855225,2.1284077167510986],"positionMin":[-2.089858293533325,0.0,-2.0410449504852295],"texture":"hawthorn-bark","uv":12,"uvMax":[1.6603509187698364,0.9991633296012878],"uvMin":[0.0011578998528420925,-2.6396968364715576],"vertexCount":6073},{"alpha":"MASK","alphaCutoff":0.45,"color":17,"colorMax":[1.0,1.0,1.0],"colorMin":[0.10532161593437195,0.11571594327688217,0.1126013770699501],"doubleSided":true,"index":9,"indexCount":20892,"material":"hawthorn-foliage","node":"Crown","normal":15,"position":14,"positionMax":[3.2410080432891846,6.269999980926514,2.85298490524292],"positionMin":[-2.8863258361816406,1.9573806524276733,-2.909163475036621],"texture":"hawthorn-foliage","uv":16,"uvMax":[0.9950000047683716,0.9940000176429749],"uvMin":[0.004999995231628418,0.0059999823570251465],"vertexCount":13928}],"reference":{"crownEnvelopeM":3.46,"crownRadiusM":2.5655,"crownWidthM":5.131,"heightM":6.27,"trunkBaseZM":0},"source":"hawthorn_hedgerow_b_spring.glb","sourceSha256":"769e624041ee3d525c21f364a20a73349e601c016a5703c7186a1fe366fdd1c5","speciesId":"hawthorn","triangles":13818,"variant":"b"},"hawthorn:gnarled_c:0":{"kind":"hedgerow-tree","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":21,"colorMax":[1.0,1.0,1.0],"colorMin":[0.4399999976158142,0.3799999952316284,0.2800000011920929],"doubleSided":false,"index":22,"indexCount":20814,"material":"hawthorn-bark","node":"Trunk","normal":19,"position":18,"positionMax":[3.6423699855804443,4.466433048248291,1.9965620040893555],"positionMin":[-1.1760889291763306,0.0,-1.9049086570739746],"texture":"hawthorn-bark","uv":20,"uvMax":[1.545744776725769,0.9985121488571167],"uvMin":[0.002686750143766403,-2.7662956714630127],"vertexCount":6117},{"alpha":"MASK","alphaCutoff":0.45,"color":26,"colorMax":[1.0,1.0,1.0],"colorMin":[0.1066131591796875,0.11561881005764008,0.10878996551036835],"doubleSided":true,"index":9,"indexCount":20892,"material":"hawthorn-foliage","node":"Crown","normal":24,"position":23,"positionMax":[4.468249320983887,5.090000152587891,2.6566762924194336],"positionMin":[-1.8924620151519775,1.5135900974273682,-2.589237928390503],"texture":"hawthorn-foliage","uv":25,"uvMax":[0.9950000047683716,0.9940000176429749],"uvMin":[0.004999995231628418,0.0059999823570251465],"vertexCount":13928}],"reference":{"crownEnvelopeM":4.47,"crownRadiusM":3.5449,"crownWidthM":7.09,"heightM":5.09,"trunkBaseZM":0},"source":"hawthorn_hedgerow_gnarled_c_spring.glb","sourceSha256":"8dd96f4bc33dc88d31b07061e078c724620c68aec1c17b5fef23522f82178525","speciesId":"hawthorn","triangles":13902,"variant":"gnarled_c"}},"source":{"files":{"hawthorn_hedgerow_a_spring.glb":"94c5d501a97b049c9c74f5d81a3b6a6796bce01a9a0c8a95ca59458bfdfdd040","hawthorn_hedgerow_b_spring.glb":"769e624041ee3d525c21f364a20a73349e601c016a5703c7186a1fe366fdd1c5","hawthorn_hedgerow_gnarled_c_spring.glb":"8dd96f4bc33dc88d31b07061e078c724620c68aec1c17b5fef23522f82178525"},"manifestSha256":"47f43e033faef520f614262ca215208989ab99de48b615c6951e3be174cb0faa","workshop":"Hawthorn-Hedgerow-Upgrade-20261216/seasonal"},"species":["hawthorn"],"variants":["a","b","gnarled_c"],"views":[["u16",0,36438],["i8",36440,18219],["u16",54660,24292],["u16",78952,36438],["u16",115392,41124],["u16",156516,83568],["i8",240084,41784],["u16",281868,55712],["u16",337580,83568],["u16",421148,41784],["u16",462932,36438],["i8",499372,18219],["u16",517592,24292],["u16",541884,36438],["u16",578324,83568],["i8",661892,41784],["u16",703676,55712],["u16",759388,83568],["u16",842956,36702],["i8",879660,18351],["u16",898012,24468],["u16",922480,36702],["u16",959184,41628],["u16",1000812,83568],["i8",1084380,41784],["u16",1126164,55712],["u16",1181876,83568]]};
const HEDGEROW_PAYLOAD_MESH = {"hedgerow": [0, 1265444]};
const HEDGEROW_PAYLOAD_TEXTURES = {
  "hawthorn-bark": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":"#8c7f6d","mime":"image/png","role":"color","sha256":"47361ceb39619ed296b23762c91a8a1d59e95d02344b02429e09056069ca48af","width":1024}, file: {"pack": "hedgerow", "offset": 1265444, "bytes": 2689770, "mime": "image/png"} },
  "hawthorn-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":"#728c4b","mime":"image/png","role":"color","sha256":"c4863435eefc01857e71c5905c6dd4f6362c9e563204fd60a937481725a7ecc3","width":1024}, file: {"pack": "hedgerow", "offset": 3955214, "bytes": 914613, "mime": "image/png"} },
};
// ==== END GENERATED HEDGEROW PAYLOAD ==== //

// ==== BEGIN GENERATED HEDGEBANK PAYLOAD (view25d/assets/pack-hedgebank.py; regenerate, never edit by hand) ==== //
// Earth-and-Stone Pass 2: five single-tier modules, one shared bank colour/normal and shrub cutout set.
// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.
// Presentation-only countryside surround asset (stone bank + shrub layer); never simulated, picked or saved.
const HEDGEBANK_PAYLOAD_META = {"format":"ccf-view25d-hedgebank/1","lods":[0],"materials":{"hedgebank-bank":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"normalScale":1.0},"hedgebank-foliage":{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"normalScale":null}},"models":{"endcap:0":{"kind":"hedgerow-bank","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":43,"colorMax":[0.7585878372192383,0.7585878372192383,0.7585878372192383],"colorMin":[0.22738440334796906,0.22397363185882568,0.21828903257846832],"doubleSided":false,"index":44,"indexCount":4047,"material":"hedgebank-bank","node":"Bank","normal":41,"normalScale":1.0,"position":40,"positionMax":[2.5,1.0105518102645874,0.9909549951553345],"positionMin":[0.0,-0.11999999731779099,-0.9844657778739929],"texture":"hedgebank-bank","uv":42,"uvMax":[1.7350000143051147,0.9464480876922607],"uvMin":[0.012500000186264515,0.01171875],"vertexCount":2653},{"alpha":"MASK","alphaCutoff":0.45,"color":48,"colorMax":[1.0,1.0,1.0],"colorMin":[0.019999999552965164,0.019999999552965164,0.019999999552965164],"doubleSided":true,"index":49,"indexCount":5922,"material":"hedgebank-foliage","node":"Shrub","normal":46,"normalScale":null,"position":45,"positionMax":[2.4700000286102295,4.150000095367432,1.5951560735702515],"positionMin":[-0.5913515686988831,-0.29716411232948303,-1.5713127851486206],"texture":"hedgebank-foliage","uv":47,"uvMax":[0.9970703125,2.3544297218322754],"uvMin":[0.00390625,0.0029296875],"vertexCount":3178}],"reference":{"bankHeightM":0.982,"bankWidthM":1.914,"envelope":{"bankYMax":1.0106,"bankYMin":-0.12,"halfWidthM":1.5952,"xMax":2.5,"xMin":-0.5914,"yMax":4.15,"yMin":-0.2972},"module":"stone_hedge_endcap","moduleLengthM":2.5,"skirtDepthM":0.12,"xExtentM":[0.0,2.5]},"source":"glb/stone_hedge_endcap.glb","sourceSha256":"66bfd7b0e9ec3eac98165e9ce681a4ed83ef57437e557bf8d334aaa8cc90f8fd","speciesId":null,"triangles":3323,"variant":"endcap"},"field_low:0":{"kind":"hedgerow-bank","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":23,"colorMax":[0.6805428266525269,0.6805428266525269,0.6805428266525269],"colorMin":[0.2368459850549698,0.2332932949066162,0.22737213969230652],"doubleSided":false,"index":24,"indexCount":7050,"material":"hedgebank-bank","node":"Bank","normal":21,"normalScale":1.0,"position":20,"positionMax":[3.0,0.949999988079071,0.9750000238418579],"positionMin":[-3.0,-0.11999999731779099,-0.9750000238418579],"texture":"hedgebank-bank","uv":22,"uvMax":[1.5,0.9181607365608215],"uvMin":[-1.5,0.01171875],"vertexCount":4147},{"alpha":"MASK","alphaCutoff":0.45,"color":28,"colorMax":[1.0,1.0,1.0],"colorMin":[0.019999999552965164,0.019999999552965164,0.019999999552965164],"doubleSided":true,"index":29,"indexCount":10452,"material":"hedgebank-foliage","node":"Shrub","normal":26,"normalScale":null,"position":25,"positionMax":[3.482487916946411,2.8399999141693115,1.4787565469741821],"positionMin":[-3.491661548614502,-0.1815924346446991,-1.7236145734786987],"texture":"hedgebank-foliage","uv":27,"uvMax":[0.9970703125,1.8693861961364746],"uvMin":[0.00390625,0.0029296875],"vertexCount":5861}],"reference":{"bankHeightM":0.877,"bankWidthM":1.789,"envelope":{"bankYMax":0.95,"bankYMin":-0.12,"halfWidthM":1.7236,"xMax":3.4825,"xMin":-3.4917,"yMax":2.84,"yMin":-0.1816},"module":"stone_hedge_field_low","moduleLengthM":6.0,"skirtDepthM":0.12,"xExtentM":[-3.0,3.0]},"source":"glb/stone_hedge_field_low.glb","sourceSha256":"8700cd838d655bf60ad251a029d3d8a511381b6a1175143ba330f23b27242771","speciesId":null,"triangles":5834,"variant":"field_low"},"full_a:0":{"kind":"hedgerow-bank","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":3,"colorMax":[0.8157151937484741,0.8157151937484741,0.8157151937484741],"colorMin":[0.2256951630115509,0.2256951630115509,0.2326754331588745],"doubleSided":false,"index":4,"indexCount":7794,"material":"hedgebank-bank","node":"Bank","normal":1,"normalScale":1.0,"position":0,"positionMax":[3.0,1.0619317293167114,1.0520259141921997],"positionMin":[-3.0,-0.11999999731779099,-1.0716861486434937],"texture":"hedgebank-bank","uv":2,"uvMax":[1.5,0.934918999671936],"uvMin":[-1.5,0.01171875],"vertexCount":4891},{"alpha":"MASK","alphaCutoff":0.45,"color":8,"colorMax":[1.0,1.0,1.0],"colorMin":[0.019999999552965164,0.019999999552965164,0.019999999552965164],"doubleSided":true,"index":9,"indexCount":12570,"material":"hedgebank-foliage","node":"Shrub","normal":6,"normalScale":null,"position":5,"positionMax":[3.6939585208892822,4.312752723693848,1.873920202255249],"positionMin":[-3.665628433227539,-0.18981023132801056,-1.6464831829071045],"texture":"hedgebank-foliage","uv":7,"uvMax":[0.9970703125,2.8653993606567383],"uvMin":[0.00390625,0.0029296875],"vertexCount":6749}],"reference":{"bankHeightM":1.062,"bankWidthM":2.061,"envelope":{"bankYMax":1.0619,"bankYMin":-0.12,"halfWidthM":1.8739,"xMax":3.694,"xMin":-3.6656,"yMax":4.3128,"yMin":-0.1898},"module":"stone_hedge_full_a","moduleLengthM":6.0,"skirtDepthM":0.12,"xExtentM":[-3.0,3.0]},"source":"glb/stone_hedge_full_a.glb","sourceSha256":"139e8a4d1bb4025a5d83b14f874ed37b0921dc5a9bc9e5db04b86182505b9957","speciesId":null,"triangles":6788,"variant":"full_a"},"full_b:0":{"kind":"hedgerow-bank","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":13,"colorMax":[0.7565358877182007,0.7565358877182007,0.7799339294433594],"colorMin":[0.21802599728107452,0.2147556096315384,0.20930495858192444],"doubleSided":false,"index":14,"indexCount":7839,"material":"hedgebank-bank","node":"Bank","normal":11,"normalScale":1.0,"position":10,"positionMax":[3.0,1.0500478744506836,1.0616264343261719],"positionMin":[-3.0,-0.11999999731779099,-1.0351982116699219],"texture":"hedgebank-bank","uv":12,"uvMax":[1.5,0.9853515625],"uvMin":[-1.5,0.01171875],"vertexCount":4936},{"alpha":"MASK","alphaCutoff":0.45,"color":18,"colorMax":[1.0,1.0,1.0],"colorMin":[0.019999999552965164,0.019999999552965164,0.019999999552965164],"doubleSided":true,"index":19,"indexCount":11916,"material":"hedgebank-foliage","node":"Shrub","normal":16,"normalScale":null,"position":15,"positionMax":[3.599181652069092,4.332785129547119,1.6105947494506836],"positionMin":[-3.573627471923828,-0.1520794779062271,-1.8755857944488525],"texture":"hedgebank-foliage","uv":17,"uvMax":[0.9970703125,2.718337059020996],"uvMin":[0.00390625,0.001544356346130371],"vertexCount":6589}],"reference":{"bankHeightM":1.05,"bankWidthM":2.047,"envelope":{"bankYMax":1.05,"bankYMin":-0.12,"halfWidthM":1.8756,"xMax":3.5992,"xMin":-3.5736,"yMax":4.3328,"yMin":-0.1521},"module":"stone_hedge_full_b","moduleLengthM":6.0,"skirtDepthM":0.12,"xExtentM":[-3.0,3.0]},"source":"glb/stone_hedge_full_b.glb","sourceSha256":"17893af7ab094b0edb4861faf019387dc6005fd26afeef47785bca0f03b57cae","speciesId":null,"triangles":6585,"variant":"full_b"},"gappy:0":{"kind":"hedgerow-bank","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"color":33,"colorMax":[0.7534789443016052,0.7534789443016052,0.7767823934555054],"colorMin":[0.22311483323574066,0.22311483323574066,0.23001529276371002],"doubleSided":false,"index":34,"indexCount":8640,"material":"hedgebank-bank","node":"Bank","normal":31,"normalScale":1.0,"position":30,"positionMax":[3.0,1.1428450345993042,1.018295168876648],"positionMin":[-3.0,-0.11999999731779099,-1.07578444480896],"texture":"hedgebank-bank","uv":32,"uvMax":[1.5,0.9237472414970398],"uvMin":[-1.5,0.01171875],"vertexCount":5737},{"alpha":"MASK","alphaCutoff":0.45,"color":38,"colorMax":[1.0,1.0,1.0],"colorMin":[0.019999999552965164,0.019999999552965164,0.019999999552965164],"doubleSided":true,"index":39,"indexCount":9282,"material":"hedgebank-foliage","node":"Shrub","normal":36,"normalScale":null,"position":35,"positionMax":[3.313725233078003,3.554790496826172,1.7618364095687866],"positionMin":[-3.2112672328948975,-0.1343080997467041,-1.7941985130310059],"texture":"hedgebank-foliage","uv":37,"uvMax":[0.9970703125,2.312317371368408],"uvMin":[0.00390625,0.0029296875],"vertexCount":5210}],"reference":{"bankHeightM":1.059,"bankWidthM":1.962,"envelope":{"bankYMax":1.1428,"bankYMin":-0.12,"halfWidthM":1.7942,"xMax":3.3137,"xMin":-3.2113,"yMax":3.5548,"yMin":-0.1343},"module":"stone_hedge_gappy","moduleLengthM":6.0,"skirtDepthM":0.12,"xExtentM":[-3.0,3.0]},"source":"glb/stone_hedge_gappy.glb","sourceSha256":"bf447a681315561196b27fddde286c30c27feec253aec0d8b7a82b10178616d5","speciesId":null,"triangles":5974,"variant":"gappy"}},"modules":["full_a","full_b","field_low","gappy","endcap"],"source":{"files":{"glb/stone_hedge_endcap.glb":"66bfd7b0e9ec3eac98165e9ce681a4ed83ef57437e557bf8d334aaa8cc90f8fd","glb/stone_hedge_field_low.glb":"8700cd838d655bf60ad251a029d3d8a511381b6a1175143ba330f23b27242771","glb/stone_hedge_full_a.glb":"139e8a4d1bb4025a5d83b14f874ed37b0921dc5a9bc9e5db04b86182505b9957","glb/stone_hedge_full_b.glb":"17893af7ab094b0edb4861faf019387dc6005fd26afeef47785bca0f03b57cae","glb/stone_hedge_gappy.glb":"bf447a681315561196b27fddde286c30c27feec253aec0d8b7a82b10178616d5"},"manifestSha256":"e82136450227d692a3cc17f23275d6270bd8fbf0761358ea3ee540005bea1010","workshop":"Earth-Stone-Hedgerow-Banks-20261213"},"views":[["u16",0,29346],["i8",29348,14673],["u16",44024,19564],["u16",63588,29346],["u16",92936,15588],["u16",108524,40494],["i8",149020,20247],["u16",169268,26996],["u16",196264,40494],["u16",236760,25140],["u16",261900,29616],["i8",291516,14808],["u16",306324,19744],["u16",326068,29616],["u16",355684,15678],["u16",371364,39534],["i8",410900,19767],["u16",430668,26356],["u16",457024,39534],["u16",496560,23832],["u16",520392,24882],["i8",545276,12441],["u16",557720,16588],["u16",574308,24882],["u16",599192,14100],["u16",613292,35166],["i8",648460,17583],["u16",666044,23444],["u16",689488,35166],["u16",724656,20904],["u16",745560,34422],["i8",779984,17211],["u16",797196,22948],["u16",820144,34422],["u16",854568,17280],["u16",871848,31260],["i8",903108,15630],["u16",918740,20840],["u16",939580,31260],["u16",970840,18564],["u16",989404,15918],["i8",1005324,7959],["u16",1013284,10612],["u16",1023896,15918],["u16",1039816,8094],["u16",1047912,19068],["i8",1066980,9534],["u16",1076516,12712],["u16",1089228,19068],["u16",1108296,11844]]};
const HEDGEBANK_PAYLOAD_MESH = {"hedgebank": [0, 1120140]};
const HEDGEBANK_PAYLOAD_TEXTURES = {
  "hedgebank-bank": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"color","sha256":"3985a9ddac3806eba25a08a9f7df5b9577e895f7adb747a71a94ff090ba9e209","width":1024}, file: {"pack": "hedgebank", "offset": 1120140, "bytes": 416777, "mime": "image/jpeg"} },
  "hedgebank-bank-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","sha256":"161b8c7da388cce9b2ff6ba2b19860b4c776f0addc2ecc3bdcf90f4dded376ba","width":1024}, file: {"pack": "hedgebank", "offset": 1536917, "bytes": 763631, "mime": "image/jpeg"} },
  "hedgebank-foliage": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":"#3a3e2a","mime":"image/png","role":"cutout","sha256":"9eeb14cbc37b6191fe2c621eeb41c6bd8b1e7441da83185f5f39254613f68721","width":1024}, file: {"pack": "hedgebank", "offset": 2300548, "bytes": 1421296, "mime": "image/png"} },
};
// ==== END GENERATED HEDGEBANK PAYLOAD ==== //

// ==== BEGIN GENERATED DEADWOOD PAYLOAD (view25d/assets/pack-deadwood.py; regenerate, never edit by hand) ==== //
// Offline conversion of the locked Deadwood-Stumps-Brash-20261204 workshop pack (every GLB and texture pinned by SHA-256).
// Vertex data: positions/uvs uint16 quantised against per-primitive min/max, normals int8, indices uint16.
// Each shared texture is embedded ONCE per texture set, byte-for-byte, however many models sample it.
const DEADWOOD_PAYLOAD_META = {"format":"ccf-view25d-deadwood/1","materials":{"M_CCF_Brash":{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"textureSet":"brash"},"M_CCF_Deadwood":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"textureSet":"deadwood"}},"models":{"brash-patch-conifer-01":{"envelope":{"max":[1.1535,0.337,1.1044],"min":[-1.129,-0.0033,-1.0388]},"kind":"brash","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":11,"indexCount":504,"material":"M_CCF_Deadwood","node":"BrashPatch","normal":9,"normalScale":1.0,"position":8,"positionMax":[0.7199615836143494,0.1635904461145401,0.5826916694641113],"positionMin":[-0.6651265621185303,-0.0032590441405773163,-0.20837147533893585],"texture":"deadwood","uv":10,"uvMax":[0.9970703125,1.0],"uvMin":[0.00048828125,-0.1604534387588501],"vertexCount":155},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"index":15,"indexCount":714,"material":"M_CCF_Brash","node":"BrashPatch","normal":13,"normalScale":1.0,"position":12,"positionMax":[1.15354585647583,0.33697709441185,1.1043760776519775],"positionMin":[-1.1289855241775513,0.003000000026077032,-1.0387566089630127],"texture":"brash","uv":14,"uvMax":[0.9959999918937683,0.9959999918937683],"uvMin":[0.004000000189989805,0.0040000081062316895],"vertexCount":476}],"reference":{"footprintM":[2.0,1.4],"peakHeightM":0.27},"source":"glb/brash_patch_conifer_01.glb","sourceSha256":"a3252d8d6cb218aff86f1a9de93a1d95f9d8841c275d86652ecd949b56057732","speciesId":"conifer","triangles":406},"brash-patch-conifer-02":{"envelope":{"max":[1.2087,0.3119,1.0809],"min":[-1.2319,-0.0039,-1.0023]},"kind":"brash","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":19,"indexCount":504,"material":"M_CCF_Deadwood","node":"BrashPatch","normal":17,"normalScale":1.0,"position":16,"positionMax":[0.5662261247634888,0.17812927067279816,0.5728049874305725],"positionMin":[-0.8992920517921448,-0.003944732248783112,-0.35214370489120483],"texture":"deadwood","uv":18,"uvMax":[0.9970703125,1.1108591556549072],"uvMin":[0.00048828125,0.0029296875],"vertexCount":158},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":true,"index":23,"indexCount":654,"material":"M_CCF_Brash","node":"BrashPatch","normal":21,"normalScale":1.0,"position":20,"positionMax":[1.208734154701233,0.3119015395641327,1.0809109210968018],"positionMin":[-1.2318894863128662,0.003000000026077032,-1.0022780895233154],"texture":"brash","uv":22,"uvMax":[0.9959999918937683,0.9959999918937683],"uvMin":[0.004000000189989805,0.0040000081062316895],"vertexCount":436}],"reference":{"footprintM":[2.0,1.4],"peakHeightM":0.24},"source":"glb/brash_patch_conifer_02.glb","sourceSha256":"a6e37a23d2ed6f2c8e2578e827acf0396faac369e79a1f31a9bd365e375f1373","speciesId":"conifer","triangles":386},"fallen-log-early":{"envelope":{"max":[3.0003,0.3719,0.2406],"min":[-3.0022,-0.0214,-0.1348]},"kind":"fallen-log","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":43,"indexCount":1782,"material":"M_CCF_Deadwood","node":"Log","normal":41,"normalScale":1.0,"position":40,"positionMax":[3.0003418922424316,0.3718634247779846,0.24059689044952393],"positionMin":[-3.0021843910217285,-0.02135710045695305,-0.13476188480854034],"texture":"deadwood","uv":42,"uvMax":[0.9970703125,1.0],"uvMin":[0.00048828125,-5.161762237548828e-05],"vertexCount":493}],"reference":{"diameterM":0.26,"lengthM":6.0,"sunkIntoLitterM":0.02},"source":"glb/fallen_log_early.glb","sourceSha256":"c2d1f2d07607072126b9caace1a9307f18be929ce530aef6c679e12627ff70a7","speciesId":"decay-0-1","triangles":594},"fallen-log-weathered":{"envelope":{"max":[2.9996,0.2409,0.165],"min":[-3.0019,-0.0505,-0.1647]},"kind":"fallen-log","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":47,"indexCount":1692,"material":"M_CCF_Deadwood","node":"Log","normal":45,"normalScale":1.0,"position":44,"positionMax":[2.999596357345581,0.24093742668628693,0.1649700254201889],"positionMin":[-3.0018906593322754,-0.05053061619400978,-0.16473165154457092],"texture":"deadwood","uv":46,"uvMax":[0.9970703125,1.0],"uvMin":[0.56298828125,0.05353051424026489],"vertexCount":406}],"reference":{"diameterM":0.28,"lengthM":6.0,"sunkIntoLitterM":0.05},"source":"glb/fallen_log_weathered.glb","sourceSha256":"6d315b85fb7a6125512059746b3c9ab9d32d74f9428134a37ab948ff14c69dd9","speciesId":"decay-2-4","triangles":564},"snag-broadleaf-01:lod0":{"envelope":{"max":[0.9322,12.0003,0.9675],"min":[-0.9873,-0.15,-0.8092]},"kind":"snag","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":35,"indexCount":3642,"material":"M_CCF_Deadwood","node":"Snag","normal":33,"normalScale":1.0,"position":32,"positionMax":[0.9321756362915039,12.000284194946289,0.9674625992774963],"positionMin":[-0.9873290657997131,-0.15000000596046448,-0.8092031478881836],"texture":"deadwood","uv":34,"uvMax":[1.0,1.0],"uvMin":[0.42236328125,-6.198883056640625e-05],"vertexCount":1151}],"reference":{"buriedSkirtM":0.15,"dbhCm":32.0,"dbhM":0.32,"heightM":12.0},"source":"glb/snag_broadleaf_01.glb","sourceSha256":"95bbf1bcd4ea54f28ff32ab7e0970b3b0240f64e7ac157ca2a7fdc19178b09b6","speciesId":"broadleaf","triangles":1214},"snag-broadleaf-01:lod1":{"envelope":{"max":[0.8765,12.0003,1.3975],"min":[-0.825,-0.15,-0.5477]},"kind":"snag","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":39,"indexCount":1122,"material":"M_CCF_Deadwood","node":"Snag","normal":37,"normalScale":1.0,"position":36,"positionMax":[0.8765185475349426,12.000284194946289,1.3975305557250977],"positionMin":[-0.8250333070755005,-0.15000000596046448,-0.5477453470230103],"texture":"deadwood","uv":38,"uvMax":[1.0,1.0],"uvMin":[0.42236328125,-5.2094459533691406e-05],"vertexCount":454}],"reference":{"buriedSkirtM":0.15,"dbhCm":32.0,"dbhM":0.32,"heightM":12.0},"source":"glb/snag_broadleaf_01_lod1.glb","sourceSha256":"d51fec7807304f08988fd148fe5e59af5439476cd74f9aa2ec85fb50625e2e5a","speciesId":"broadleaf","triangles":374},"snag-conifer-01:lod0":{"envelope":{"max":[0.5658,14.0002,0.8716],"min":[-0.824,-0.15,-0.7047]},"kind":"snag","lod":0,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":3963,"material":"M_CCF_Deadwood","node":"Snag","normal":25,"normalScale":1.0,"position":24,"positionMax":[0.565794050693512,14.000229835510254,0.8715591430664062],"positionMin":[-0.824020504951477,-0.15000000596046448,-0.7046692967414856],"texture":"deadwood","uv":26,"uvMax":[0.9765625,1.0],"uvMin":[0.28173828125,-0.00030350685119628906],"vertexCount":1312}],"reference":{"buriedSkirtM":0.15,"dbhCm":28.000000000000004,"dbhM":0.28,"heightM":14.0},"source":"glb/snag_conifer_01.glb","sourceSha256":"c541c185d00f4bd9c2f9ddb15fa34e44361098a024186da947f08f6c6444258b","speciesId":"conifer","triangles":1321},"snag-conifer-01:lod1":{"envelope":{"max":[0.7956,14.0011,0.2828],"min":[-0.7205,-0.15,-0.4439]},"kind":"snag","lod":1,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":31,"indexCount":1296,"material":"M_CCF_Deadwood","node":"Snag","normal":29,"normalScale":1.0,"position":28,"positionMax":[0.7956481575965881,14.001057624816895,0.28275322914123535],"positionMin":[-0.7204663753509521,-0.15000000596046448,-0.44392848014831543],"texture":"deadwood","uv":30,"uvMax":[0.9765625,1.0],"uvMin":[0.28173828125,-0.00029098987579345703],"vertexCount":525}],"reference":{"buriedSkirtM":0.15,"dbhCm":28.000000000000004,"dbhM":0.28,"heightM":14.0},"source":"glb/snag_conifer_01_lod1.glb","sourceSha256":"fb1e54fb64b7a506974aba2e786d59c7b9676859c63910bf96e4175fe0883f1f","speciesId":"conifer","triangles":432},"stump-broadleaf-fresh":{"envelope":{"max":[0.2881,0.3308,0.2723],"min":[-0.3104,-0.05,-0.2638]},"kind":"stump","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":7,"indexCount":1230,"material":"M_CCF_Deadwood","node":"Stump","normal":5,"normalScale":1.0,"position":4,"positionMax":[0.2880837619304657,0.3308102786540985,0.27234789729118347],"positionMin":[-0.31043195724487305,-0.05000000074505806,-0.26380181312561035],"texture":"deadwood","uv":6,"uvMax":[1.0,0.9781249761581421],"uvMin":[0.14111328125,0.160081148147583],"vertexCount":502}],"reference":{"buriedSkirtM":0.05,"diameterM":0.34,"heightM":0.32},"source":"glb/stump_broadleaf_fresh.glb","sourceSha256":"d8402801f10c623c4590d20c22ae6b5c4197058ca9d2df4124155a9f7ded0fc1","speciesId":"broadleaf","triangles":410},"stump-conifer-fresh":{"envelope":{"max":[0.2292,0.3111,0.2341],"min":[-0.2296,-0.05,-0.241]},"kind":"stump","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":1116,"material":"M_CCF_Deadwood","node":"Stump","normal":1,"normalScale":1.0,"position":0,"positionMax":[0.22923314571380615,0.31106650829315186,0.2340780645608902],"positionMin":[-0.22960461676120758,-0.05000000074505806,-0.24103114008903503],"texture":"deadwood","uv":2,"uvMax":[1.0,0.9781249761581421],"uvMin":[0.00048828125,0.0029296875],"vertexCount":468}],"reference":{"buriedSkirtM":0.05,"diameterM":0.3,"heightM":0.3},"source":"glb/stump_conifer_fresh.glb","sourceSha256":"f6f507566f147f2acf15fd34bfc9a992c352130a5b1c6776b37177c6d3ba9a23","speciesId":"conifer","triangles":372}},"source":{"files":{"glb/brash_patch_conifer_01.glb":"a3252d8d6cb218aff86f1a9de93a1d95f9d8841c275d86652ecd949b56057732","glb/brash_patch_conifer_02.glb":"a6e37a23d2ed6f2c8e2578e827acf0396faac369e79a1f31a9bd365e375f1373","glb/fallen_log_early.glb":"c2d1f2d07607072126b9caace1a9307f18be929ce530aef6c679e12627ff70a7","glb/fallen_log_weathered.glb":"6d315b85fb7a6125512059746b3c9ab9d32d74f9428134a37ab948ff14c69dd9","glb/snag_broadleaf_01.glb":"95bbf1bcd4ea54f28ff32ab7e0970b3b0240f64e7ac157ca2a7fdc19178b09b6","glb/snag_broadleaf_01_lod1.glb":"d51fec7807304f08988fd148fe5e59af5439476cd74f9aa2ec85fb50625e2e5a","glb/snag_conifer_01.glb":"c541c185d00f4bd9c2f9ddb15fa34e44361098a024186da947f08f6c6444258b","glb/snag_conifer_01_lod1.glb":"fb1e54fb64b7a506974aba2e786d59c7b9676859c63910bf96e4175fe0883f1f","glb/stump_broadleaf_fresh.glb":"d8402801f10c623c4590d20c22ae6b5c4197058ca9d2df4124155a9f7ded0fc1","glb/stump_conifer_fresh.glb":"f6f507566f147f2acf15fd34bfc9a992c352130a5b1c6776b37177c6d3ba9a23"},"workshop":"Deadwood-Stumps-Brash-20261204"},"textureSets":{"brash":{"albedo":"ccf-brash-albedo","normal":"ccf-brash-normal","orm":"ccf-brash-orm"},"deadwood":{"albedo":"ccf-deadwood-albedo","normal":"ccf-deadwood-normal","orm":"ccf-deadwood-orm"}},"views":[["u16",0,2808],["i8",2808,1404],["u16",4212,1872],["u16",6084,2232],["u16",8316,3012],["i8",11328,1506],["u16",12836,2008],["u16",14844,2460],["u16",17304,930],["i8",18236,465],["u16",18704,620],["u16",19324,1008],["u16",20332,2856],["i8",23188,1428],["u16",24616,1904],["u16",26520,1428],["u16",27948,948],["i8",28896,474],["u16",29372,632],["u16",30004,1008],["u16",31012,2616],["i8",33628,1308],["u16",34936,1744],["u16",36680,1308],["u16",37988,7872],["i8",45860,3936],["u16",49796,5248],["u16",55044,7926],["u16",62972,3150],["i8",66124,1575],["u16",67700,2100],["u16",69800,2592],["u16",72392,6906],["i8",79300,3453],["u16",82756,4604],["u16",87360,7284],["u16",94644,2724],["i8",97368,1362],["u16",98732,1816],["u16",100548,2244],["u16",102792,2958],["i8",105752,1479],["u16",107232,1972],["u16",109204,3564],["u16",112768,2436],["i8",115204,1218],["u16",116424,1624],["u16",118048,3384]]};
const DEADWOOD_PAYLOAD_MESH = {"deadwood": [0, 121432]};
const DEADWOOD_PAYLOAD_TEXTURES = {
  "ccf-brash-albedo": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/png","role":"albedo","set":"brash","sha256":"d7d744bd5ffafdfacfbfa06cd7f8688c89b56dbcea2cf1ae6d3b34e43f2c6992","width":1024}, file: {"pack": "deadwood", "offset": 121432, "bytes": 1090789, "mime": "image/png"} },
  "ccf-brash-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","set":"brash","sha256":"4059af6e683d84d5f01ece75e18d4e3b21d9586268672900fddfcd6e6c528253","width":1024}, file: {"pack": "deadwood", "offset": 1212221, "bytes": 309815, "mime": "image/jpeg"} },
  "ccf-brash-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"orm","set":"brash","sha256":"181781a0eb8891ff56b1e44b736931bd2f7520b9a59c07a823b4c31756ab325b","width":1024}, file: {"pack": "deadwood", "offset": 1522036, "bytes": 227328, "mime": "image/png"} },
  "ccf-deadwood-albedo": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"albedo","set":"deadwood","sha256":"33fd5932d564bd34b3ce1996de8caa4ddbb3bc5245e73707b00bd4bd567238cb","width":1024}, file: {"pack": "deadwood", "offset": 1749364, "bytes": 389594, "mime": "image/jpeg"} },
  "ccf-deadwood-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/jpeg","role":"normal","set":"deadwood","sha256":"5f13cea0adc6bdebd8ffd899392ba10a1a9b79a748728f530ccd7b4d7a7594f1","width":1024}, file: {"pack": "deadwood", "offset": 2138958, "bytes": 461427, "mime": "image/jpeg"} },
  "ccf-deadwood-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"orm","set":"deadwood","sha256":"d9c6b3ad900832ffa4f7db65b8f794aff0685f32df3cf88b5b9805a39e374352","width":1024}, file: {"pack": "deadwood", "offset": 2600385, "bytes": 492414, "mime": "image/png"} },
};
// ==== END GENERATED DEADWOOD PAYLOAD ==== //

// ==== BEGIN GENERATED REGEN PAYLOAD (view25d/assets/pack-regen.py; regenerate, never edit by hand) ==== //
// Offline conversion of the locked Regen-Shelters-Undergrowth-20261204 workshop pack (every GLB and texture pinned by SHA-256).
// Vertex data: positions/uvs uint16 quantised against per-primitive min/max, normals int8, indices uint16.
// Each shared texture is embedded ONCE per texture set, byte-for-byte, however many models sample it.
const REGEN_PAYLOAD_META = {"format":"ccf-view25d-regen/1","materials":{"M_CCF_RegenFoliage":{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"textureSet":"regen-foliage"},"M_CCF_RegenWood":{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"textureSet":"regen-wood"}},"models":{"sapling-beech":{"envelope":{"max":[0.4142,1.5,0.5565],"min":[-0.4071,-0.026,-0.5185]},"kind":"sapling","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":27,"indexCount":684,"material":"M_CCF_RegenWood","node":"Sapling","normal":25,"normalScale":1.0,"position":24,"positionMax":[0.18097014725208282,1.3495162725448608,0.29981932044029236],"positionMin":[-0.14548641443252563,-0.02595062553882599,-0.22924582660198212],"texture":"regen-wood","uv":26,"uvMax":[0.37451171875,1.0],"uvMin":[0.28173828125,-1.2090024948120117],"vertexCount":191},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":31,"indexCount":1560,"material":"M_CCF_RegenFoliage","node":"Sapling","normal":29,"normalScale":1.0,"position":28,"positionMax":[0.414171040058136,1.5,0.5565326809883118],"positionMin":[-0.4071282744407654,0.35450470447540283,-0.5185017585754395],"texture":"regen-foliage","uv":30,"uvMax":[0.96875,0.75],"uvMin":[0.78125,0.5400390625],"vertexCount":1214}],"reference":{"crownWidthM":0.8,"heightM":1.5,"modelHeightM":1.5},"source":"glb/sapling_beech.glb","sourceSha256":"79a6e8cc361d43ebe5af5904407b59ad1cb34a9fb2ded8799572bc709e02c618","speciesId":"beech","triangles":748},"sapling-oak":{"envelope":{"max":[0.4216,1.5,0.3892],"min":[-0.4633,-0.0243,-0.4287]},"kind":"sapling","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":19,"indexCount":588,"material":"M_CCF_RegenWood","node":"Sapling","normal":17,"normalScale":1.0,"position":16,"positionMax":[0.18199512362480164,1.437645435333252,0.16957390308380127],"positionMin":[-0.22952274978160858,-0.02433890290558338,-0.21088442206382751],"texture":"regen-wood","uv":18,"uvMax":[0.28076171875,1.0],"uvMin":[0.18798828125,-1.2788431644439697],"vertexCount":161},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":23,"indexCount":1392,"material":"M_CCF_RegenFoliage","node":"Sapling","normal":21,"normalScale":1.0,"position":20,"positionMax":[0.42162153124809265,1.5,0.3891582190990448],"positionMin":[-0.46329209208488464,0.40839824080467224,-0.42865386605262756],"texture":"regen-foliage","uv":22,"uvMax":[0.7021484375,0.75],"uvMin":[0.5478515625,0.5458984375],"vertexCount":1128}],"reference":{"crownWidthM":0.75,"heightM":1.5,"modelHeightM":1.5},"source":"glb/sapling_oak.glb","sourceSha256":"be287b1b5b16a70a6c40c55e8191ace8ef9ac65fdc28564e54fe522df46eb82f","speciesId":"oak","triangles":660},"sapling-pine":{"envelope":{"max":[0.3038,1.5,0.4548],"min":[-0.309,-0.025,-0.3731]},"kind":"sapling","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":11,"indexCount":792,"material":"M_CCF_RegenWood","node":"Sapling","normal":9,"normalScale":1.0,"position":8,"positionMax":[0.2610578238964081,1.299359917640686,0.3958088457584381],"positionMin":[-0.21339815855026245,-0.02499999664723873,-0.32157421112060547],"texture":"regen-wood","uv":10,"uvMax":[0.18701171875,1.0],"uvMin":[0.09423828125,-1.1091830730438232],"vertexCount":236},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":15,"indexCount":1668,"material":"M_CCF_RegenFoliage","node":"Sapling","normal":13,"normalScale":1.0,"position":12,"positionMax":[0.30376559495925903,1.5,0.45480969548225403],"positionMin":[-0.3089630901813507,0.3248909115791321,-0.37305939197540283],"texture":"regen-foliage","uv":14,"uvMax":[0.9599609375,0.7490234375],"uvMin":[0.2646484375,0.2529296875],"vertexCount":1314}],"reference":{"crownWidthM":0.65,"heightM":1.5,"modelHeightM":1.5},"source":"glb/sapling_pine.glb","sourceSha256":"3c0a122cc9d7b3941cf4e6287ae9c10b78344150b179ddf6e185fc9020bc539a","speciesId":"pine","triangles":820},"sapling-sitka":{"envelope":{"max":[0.2789,1.5,0.3756],"min":[-0.3503,-0.025,-0.3482]},"kind":"sapling","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":3,"indexCount":1044,"material":"M_CCF_RegenWood","node":"Sapling","normal":1,"normalScale":1.0,"position":0,"positionMax":[0.201395645737648,1.3000543117523193,0.2709117829799652],"positionMin":[-0.26232123374938965,-0.024999994784593582,-0.2730350196361542],"texture":"regen-wood","uv":2,"uvMax":[0.09326171875,1.0],"uvMin":[0.00048828125,-1.2085652351379395],"vertexCount":320},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":7,"indexCount":2244,"material":"M_CCF_RegenFoliage","node":"Sapling","normal":5,"normalScale":1.0,"position":4,"positionMax":[0.2789033353328705,1.5,0.37557491660118103],"positionMin":[-0.3503362834453583,0.2087751030921936,-0.34818437695503235],"texture":"regen-foliage","uv":6,"uvMax":[0.830078125,0.7490234375],"uvMin":[0.0107421875,0.2548828125],"vertexCount":1771}],"reference":{"crownWidthM":0.6,"heightM":1.5,"modelHeightM":1.5},"source":"glb/sapling_sitka.glb","sourceSha256":"349332ca068e911832485f917b45db8d6c3a02e97a11159ae6d5c77e097094ec","speciesId":"sitka","triangles":1096},"seedling-cluster-broadleaf":{"envelope":{"max":[0.3988,0.4477,0.2495],"min":[-0.3161,-0.0342,-0.3576]},"kind":"seedling-cluster","lod":null,"primitives":[{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":39,"indexCount":420,"material":"M_CCF_RegenFoliage","node":"SeedlingCluster","normal":37,"normalScale":1.0,"position":36,"positionMax":[0.3987996578216553,0.4477247893810272,0.24952653050422668],"positionMin":[-0.31608960032463074,-0.034186139702796936,-0.35761427879333496],"texture":"regen-foliage","uv":38,"uvMax":[0.705078125,0.998046875],"uvMin":[0.2529296875,0.7841796875],"vertexCount":319}],"reference":{"footprintM":[0.8,0.8],"heightRangeM":[0.25,0.45],"modelHeightM":0.448,"plants":5},"source":"glb/seedling_cluster_broadleaf.glb","sourceSha256":"8da2370e944ed5f3dc37b4b363cc6b1ed51f7bd32c13d05b2a682eb5abe96b00","speciesId":"broadleaf","triangles":140},"seedling-cluster-conifer":{"envelope":{"max":[0.3034,0.4545,0.3344],"min":[-0.3191,-0.0263,-0.3017]},"kind":"seedling-cluster","lod":null,"primitives":[{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":35,"indexCount":504,"material":"M_CCF_RegenFoliage","node":"SeedlingCluster","normal":33,"normalScale":1.0,"position":32,"positionMax":[0.3034265637397766,0.4544922411441803,0.33438995480537415],"positionMin":[-0.31907469034194946,-0.02634260058403015,-0.3017248213291168],"texture":"regen-foliage","uv":34,"uvMax":[0.9658203125,0.998046875],"uvMin":[0.0224609375,0.7919921875],"vertexCount":368}],"reference":{"footprintM":[0.8,0.8],"heightRangeM":[0.25,0.45],"modelHeightM":0.455,"plants":6},"source":"glb/seedling_cluster_conifer.glb","sourceSha256":"20f659bfe97c84255a426eb96d25509ad6f80b888ffc08d3e44430ead3ca080b","speciesId":"conifer","triangles":168},"tree-shelter-active":{"envelope":{"max":[0.1,1.35,0.062],"min":[-0.062,-0.03,-0.062]},"kind":"tree-shelter","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":43,"indexCount":732,"material":"M_CCF_RegenWood","node":"TreeShelter","normal":41,"normalScale":1.0,"position":40,"positionMax":[0.10000000149011612,1.350000023841858,0.06199999898672104],"positionMin":[-0.06199999898672104,-0.029999999329447746,-0.06199999898672104],"texture":"regen-wood","uv":42,"uvMax":[0.9964843988418579,1.029411792755127],"uvMin":[0.53173828125,-0.37104618549346924],"vertexCount":308}],"reference":{"heightM":1.2,"modelHeightM":1.2,"stakeHeightM":1.35,"state":"active","tubeDiameterM":0.11},"source":"glb/tree_shelter_active.glb","sourceSha256":"50e7ccb02fc845d9e28ba64f52841864bbb6dbbe2618c04fcb42c494aeb42b2b","speciesId":"active","triangles":244},"tree-shelter-expired":{"envelope":{"max":[0.1479,1.35,0.1339],"min":[-0.2617,-0.03,-0.055]},"kind":"tree-shelter","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":47,"indexCount":900,"material":"M_CCF_RegenWood","node":"TreeShelter","normal":45,"normalScale":1.0,"position":44,"positionMax":[0.14792194962501526,1.350000023841858,0.13391780853271484],"positionMin":[-0.26173919439315796,-0.029999999329447746,-0.05497538298368454],"texture":"regen-wood","uv":46,"uvMax":[0.9964843988418579,1.029411792755127],"uvMin":[0.65673828125,-0.3176470994949341],"vertexCount":306}],"reference":{"heightM":1.2,"leanDeg":9.0,"modelHeightM":1.2,"stakeHeightM":1.35,"state":"expired","tubeDiameterM":0.11},"source":"glb/tree_shelter_expired.glb","sourceSha256":"ddb68b30077dc779d9af810ad5304f58555ef75e71c979b4856f619667a8f9c3","speciesId":"expired","triangles":300},"undergrowth-bracken-01":{"envelope":{"max":[0.9476,0.8461,0.9664],"min":[-1.056,-0.0262,-0.8604]},"kind":"undergrowth","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":59,"indexCount":468,"material":"M_CCF_RegenWood","node":"Undergrowth","normal":57,"normalScale":1.0,"position":56,"positionMax":[0.6563194990158081,0.7179709076881409,0.6734076738357544],"positionMin":[-0.7573489546775818,-0.026162657886743546,-0.5662594437599182],"texture":"regen-wood","uv":58,"uvMax":[0.53076171875,0.9900000095367432],"uvMin":[0.46923828125,0.009999990463256836],"vertexCount":208},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":63,"indexCount":1368,"material":"M_CCF_RegenFoliage","node":"Undergrowth","normal":61,"normalScale":1.0,"position":60,"positionMax":[0.947614848613739,0.8461005687713623,0.9663628339767456],"positionMin":[-1.0559751987457275,0.011557168327271938,-0.8603541851043701],"texture":"regen-foliage","uv":62,"uvMax":[0.720703125,0.5],"uvMin":[0.0498046875,0.0283203125],"vertexCount":1108}],"reference":{"footprintM":[1.8,1.8],"modelHeightM":0.85,"peakHeightM":0.85,"species":"bracken"},"source":"glb/undergrowth_bracken_01.glb","sourceSha256":"8448ba3442bb247c5e368ae523d453a0233293e63dfdae384f30dd92c13fb477","speciesId":"bracken","triangles":612},"undergrowth-bramble-01":{"envelope":{"max":[1.0446,0.6899,0.9501],"min":[-0.923,-0.0272,-0.8245]},"kind":"undergrowth","lod":null,"primitives":[{"alpha":"OPAQUE","alphaCutoff":null,"doubleSided":false,"index":51,"indexCount":450,"material":"M_CCF_RegenWood","node":"Undergrowth","normal":49,"normalScale":1.0,"position":48,"positionMax":[0.8748480677604675,0.6572643518447876,0.7555274963378906],"positionMin":[-0.7915570139884949,-0.02715245820581913,-0.7470018863677979],"texture":"regen-wood","uv":50,"uvMax":[0.46826171875,1.0],"uvMin":[0.37548828125,-1.5836083889007568],"vertexCount":300},{"alpha":"MASK","alphaCutoff":0.45,"doubleSided":false,"index":55,"indexCount":1536,"material":"M_CCF_RegenFoliage","node":"Undergrowth","normal":53,"normalScale":1.0,"position":52,"positionMax":[1.0446289777755737,0.6899219751358032,0.9500606060028076],"positionMin":[-0.9230319857597351,0.0055863820016384125,-0.8244557976722717],"texture":"regen-foliage","uv":54,"uvMax":[0.9736328125,0.25],"uvMin":[0.5556640625,0.0234375],"vertexCount":1239}],"reference":{"footprintM":[1.8,1.8],"modelHeightM":0.65,"peakHeightM":0.65,"species":"bramble"},"source":"glb/undergrowth_bramble_01.glb","sourceSha256":"fd408cb4f2230f048c176a154323ead9ec9ea0253529eaa45d7cd733fad85945","speciesId":"bramble","triangles":662}},"source":{"files":{"glb/sapling_beech.glb":"79a6e8cc361d43ebe5af5904407b59ad1cb34a9fb2ded8799572bc709e02c618","glb/sapling_oak.glb":"be287b1b5b16a70a6c40c55e8191ace8ef9ac65fdc28564e54fe522df46eb82f","glb/sapling_pine.glb":"3c0a122cc9d7b3941cf4e6287ae9c10b78344150b179ddf6e185fc9020bc539a","glb/sapling_sitka.glb":"349332ca068e911832485f917b45db8d6c3a02e97a11159ae6d5c77e097094ec","glb/seedling_cluster_broadleaf.glb":"8da2370e944ed5f3dc37b4b363cc6b1ed51f7bd32c13d05b2a682eb5abe96b00","glb/seedling_cluster_conifer.glb":"20f659bfe97c84255a426eb96d25509ad6f80b888ffc08d3e44430ead3ca080b","glb/tree_shelter_active.glb":"50e7ccb02fc845d9e28ba64f52841864bbb6dbbe2618c04fcb42c494aeb42b2b","glb/tree_shelter_expired.glb":"ddb68b30077dc779d9af810ad5304f58555ef75e71c979b4856f619667a8f9c3","glb/undergrowth_bracken_01.glb":"8448ba3442bb247c5e368ae523d453a0233293e63dfdae384f30dd92c13fb477","glb/undergrowth_bramble_01.glb":"fd408cb4f2230f048c176a154323ead9ec9ea0253529eaa45d7cd733fad85945"},"workshop":"Regen-Shelters-Undergrowth-20261204"},"textureSets":{"regen-foliage":{"albedo":"ccf-regen-foliage-albedo","normal":"ccf-regen-foliage-normal","orm":"ccf-regen-foliage-orm"},"regen-wood":{"albedo":"ccf-regen-wood-albedo","normal":"ccf-regen-wood-normal","orm":"ccf-regen-wood-orm"}},"views":[["u16",0,1920],["i8",1920,960],["u16",2880,1280],["u16",4160,2088],["u16",6248,10626],["i8",16876,5313],["u16",22192,7084],["u16",29276,4488],["u16",33764,1416],["i8",35180,708],["u16",35888,944],["u16",36832,1584],["u16",38416,7884],["i8",46300,3942],["u16",50244,5256],["u16",55500,3336],["u16",58836,966],["i8",59804,483],["u16",60288,644],["u16",60932,1176],["u16",62108,6768],["i8",68876,3384],["u16",72260,4512],["u16",76772,2784],["u16",79556,1146],["i8",80704,573],["u16",81280,764],["u16",82044,1368],["u16",83412,7284],["i8",90696,3642],["u16",94340,4856],["u16",99196,3120],["u16",102316,2208],["i8",104524,1104],["u16",105628,1472],["u16",107100,1008],["u16",108108,1914],["i8",110024,957],["u16",110984,1276],["u16",112260,840],["u16",113100,1848],["i8",114948,924],["u16",115872,1232],["u16",117104,1464],["u16",118568,1836],["i8",120404,918],["u16",121324,1224],["u16",122548,1800],["u16",124348,1800],["i8",126148,900],["u16",127048,1200],["u16",128248,900],["u16",129148,7434],["i8",136584,3717],["u16",140304,4956],["u16",145260,3072],["u16",148332,1248],["i8",149580,624],["u16",150204,832],["u16",151036,936],["u16",151972,6648],["i8",158620,3324],["u16",161944,4432],["u16",166376,2736]]};
const REGEN_PAYLOAD_MESH = {"regen": [0, 169112]};
const REGEN_PAYLOAD_TEXTURES = {
  "ccf-regen-foliage-albedo": { meta: {"channels":4,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/png","role":"albedo","set":"regen-foliage","sha256":"7d8f04da8372d2573de61bfa701b6a6c21e3ec5fedf3ab943d450584b0be6fe6","width":1024}, file: {"pack": "regen", "offset": 169112, "bytes": 852512, "mime": "image/png"} },
  "ccf-regen-foliage-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"normal","set":"regen-foliage","sha256":"dc3a95a01c66a3a90672e498dcc4be90d34abaf07054877a451f7413159fe05c","width":1024}, file: {"pack": "regen", "offset": 1021624, "bytes": 501461, "mime": "image/png"} },
  "ccf-regen-foliage-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"orm","set":"regen-foliage","sha256":"1598cd4878b61fb5ffcfacdf56e7b74e296d830d58b97aaa9c73d6fd864752e0","width":1024}, file: {"pack": "regen", "offset": 1523085, "bytes": 214836, "mime": "image/png"} },
  "ccf-regen-wood-albedo": { meta: {"channels":3,"colorSpace":"srgb","height":1024,"meanHex":null,"mime":"image/jpeg","role":"albedo","set":"regen-wood","sha256":"88676ec0a653d40e70f9cc8555a67e13cd1444a1d49754772a398a7ce1d7c2d9","width":1024}, file: {"pack": "regen", "offset": 1737921, "bytes": 128750, "mime": "image/jpeg"} },
  "ccf-regen-wood-normal": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"normal","set":"regen-wood","sha256":"636cc28be6f744e19c7b31b5a2f4648fef509b3f1970407d51eb7ebd80a0bed5","width":1024}, file: {"pack": "regen", "offset": 1866671, "bytes": 560812, "mime": "image/png"} },
  "ccf-regen-wood-orm": { meta: {"channels":3,"colorSpace":"linear","height":1024,"meanHex":null,"mime":"image/png","role":"orm","set":"regen-wood","sha256":"3b73385c3850cfb29e7285989eac4c1a27d404987181f686f4ae3d122a5cd5ee","width":1024}, file: {"pack": "regen", "offset": 2427483, "bytes": 136989, "mime": "image/png"} },
};
// ==== END GENERATED REGEN PAYLOAD ==== //
