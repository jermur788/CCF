// Procedural 2.5D stand geometry & silvicultural markers (SPEC-multi-2d-functional-25d-v1-V1, asset pass v2).
// Presentation authority (D-020): zero forestry, ecology, spacing, canopy, light or economy math; zero store imports;
// zero simulation RNG. Every position and size (xM, zM, elevationM, DBH, height, crown radius, crown base, species,
// life state) comes strictly from authoritative MapFrame records. The only extra input is a display-only visual hash
// of the tree ID, used to pick one of a few pre-built crown shapes and a yaw so neighbouring trees do not look
// stamped. It never changes a tree's position, height, crown radius or crown base, and nothing flows back to Core.
import { BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineLoop, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, RepeatWrapping, RingGeometry, SRGBColorSpace, Vector3 } from './vendor/three.module.min.js';
import { DEFAULT_ELEVATION_M, elevationOf } from '../contract.js';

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

// Crop Tree marker tones: muted, semi-transparent gold rather than a saturated neon ring.
const CROP_RING_HEX = 0xd2ad55;
const CROP_HALO_HEX = 0xf0d48a;
const CROP_COLLAR_HEX = 0xc29f4c;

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
// matching map/renderer-svg.js rotate(windBearing - 90) on east-pointing #ccf-log.
// In Three.js (+X East, +Y Up, -Z North), rotateY(yaw) sends (+1, 0, 0) -> (cos yaw, 0, -sin yaw).
// With yaw = (90 - B) deg, the narrow tip lands at (sin B, 0, -cos B) and the butt opposite.
// When windBearing is not finite, return 0 (east-west default, matching renderer-svg.js with no rotation).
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

// FNV-1a 32-bit hash of a tree / deadwood ID. Used only to choose a crown shape variant, a yaw and a small tint.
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

// Soft gold halo band (RGBA): transparent at both edges, peaking just inside the crown edge.
function buildHaloGeometry() {
  const segs = 40;
  const rings = [0.62, 0.84, 0.97, 1.12];
  const alpha = [0.0, 0.85, 0.85, 0.0];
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
      const c0 = [1, 1, 1, alpha[ri]];
      const c1 = [1, 1, 1, alpha[ri + 1]];
      pos.push(...p00, ...p11, ...p10, ...p00, ...p01, ...p11);
      col.push(...c0, ...c1, ...c1, ...c0, ...c0, ...c1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 4));
  geo.computeVertexNormals();
  geo.name = 'crop-halo';
  return geo;
}

// Build a single unit dashed ring on the XZ plane (12 clear arc segments, radius 0.82..1.0).
function buildUnitDashedRingGeometry() {
  const segments = 12;
  const arcFill = 0.58;
  const innerR = 0.82;
  const outerR = 1.0;
  const sub = 3;
  const positions = [];
  const step = (Math.PI * 2) / segments;
  for (let i = 0; i < segments; i++) {
    const a0 = i * step;
    const a1 = a0 + step * arcFill;
    for (let s = 0; s < sub; s++) {
      const t0 = a0 + ((a1 - a0) * s) / sub;
      const t1 = a0 + ((a1 - a0) * (s + 1)) / sub;
      const ci0 = Math.cos(t0) * innerR, si0 = Math.sin(t0) * innerR;
      const co0 = Math.cos(t0) * outerR, so0 = Math.sin(t0) * outerR;
      const ci1 = Math.cos(t1) * innerR, si1 = Math.sin(t1) * innerR;
      const co1 = Math.cos(t1) * outerR, so1 = Math.sin(t1) * outerR;
      positions.push(
        ci0, 0, si0, co0, 0, so0, co1, 0, so1,
        ci0, 0, si0, co1, 0, so1, ci1, 0, si1
      );
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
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

// Shared unit geometries + materials owned by the renderer for its mount lifetime.
export function createSharedPrimitives() {
  const crownGeometries = {};
  const crownCatalog = {};
  for (const [kind, spec] of Object.entries(CROWN_KINDS)) {
    const variants = [];
    for (let v = 0; v < spec.variants; v++) variants.push(spec.builder(v));
    crownGeometries[kind] = variants;
    crownCatalog[kind] = Object.freeze({
      kind,
      form: spec.form,
      builder: spec.builder.name,
      variants: variants.length,
      trianglesPerVariant: variants.map((g) => g.getAttribute('position').count / 3),
      meanColorHex: meanVertexColorHex(variants[0]),
    });
  }
  const trunkGeometries = {};
  const trunkCatalog = {};
  for (const [kind, builder] of Object.entries(TRUNK_KINDS)) {
    trunkGeometries[kind] = builder();
    trunkCatalog[kind] = Object.freeze({ kind, builder: builder.name, triangles: trunkGeometries[kind].getAttribute('position').count / 3 });
  }

  const unitSapling = new ConeGeometry(0.75, 1, 7, 1);
  unitSapling.translate(0, 0.5, 0);

  const unitRing = new RingGeometry(0.84, 1.0, 28);
  unitRing.rotateX(-Math.PI / 2);

  const unitInnerRing = new RingGeometry(0.87, 0.96, 28);
  unitInnerRing.rotateX(-Math.PI / 2);

  const unitDashedRing = buildUnitDashedRingGeometry();

  const unitCollar = new CylinderGeometry(1.18, 1.18, 0.42, 14, 1, true);
  unitCollar.translate(0, 0.21, 0);

  const geometries = {
    unitSnag: buildSnagGeometry(),
    unitStumpBody: buildStumpBodyGeometry(),
    unitStumpCap: buildStumpCapGeometry(),
    unitLog: buildLogGeometry(),
    unitBranch: buildBranchGeometry(),
    unitSapling,
    unitRing,
    unitInnerRing,
    unitDashedRing,
    unitCollar,
    unitContactShadow: buildContactShadowGeometry(),
    unitHalo: buildHaloGeometry(),
  };

  const groundTexture = createForestFloorTexture();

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
    cropHalo: new MeshBasicMaterial({ color: CROP_HALO_HEX, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: DoubleSide }),
    markerSolid: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, depthWrite: false }),
    markerDashed: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, depthWrite: false }),
    collar: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
  };

  return {
    geometries,
    crownGeometries,
    trunkGeometries,
    materials,
    crownMaterials,
    trunkMaterials,
    groundTexture,
    crownCatalog: Object.freeze(crownCatalog),
    trunkCatalog: Object.freeze(trunkCatalog),
    dispose() {
      for (const g of Object.values(geometries)) g.dispose();
      for (const list of Object.values(crownGeometries)) for (const g of list) g.dispose();
      for (const g of Object.values(trunkGeometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      for (const m of Object.values(crownMaterials)) m.dispose();
      for (const m of Object.values(trunkMaterials)) m.dispose();
      if (groundTexture) groundTexture.dispose();
    },
  };
}

// Triangulate a convex/simple ground polygon fan using 1:1 right-handed (xM, elevationM, -zM) scene coordinates.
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

// Forest-floor UVs (one texture tile per GROUND_TILE_M metres) and low-frequency tone variation per vertex.
const GROUND_TILE_M = 8;
function groundAttributes(positions) {
  const n = positions.length / 3;
  const uvs = new Float32Array(n * 2);
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], z = positions[i * 3 + 2];
    uvs[i * 2] = x / GROUND_TILE_M;
    uvs[i * 2 + 1] = z / GROUND_TILE_M;
    const moss = fbm3(x / 11, 0, z / 11, 211);
    const damp = valueNoise3(x / 5, 0, z / 5, 223);
    const v = 0.86 + 0.24 * damp;
    colors[i * 3] = v * (1.05 - 0.18 * moss);
    colors[i * 3 + 1] = v * (0.95 + 0.14 * moss);
    colors[i * 3 + 2] = v * (0.95 - 0.10 * moss);
  }
  return { uvs, colors };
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
      if (rec.dimFactor !== undefined && rec.dimFactor < 1) {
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

export function buildStandScene(frame, primitives) {
  const rootGroup = new Group();
  const dynamicGeometries = [];
  const dynamicMaterials = [];
  const pickableTreeMeshes = [];
  const pickableGroundMeshes = [];
  const areaBounds = new Map();
  const areaSamplers = new Map();

  const areas = frame && Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0
    ? frame.visibleAreas
    : (frame && frame.activeArea ? [frame.activeArea] : []);

  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let maxTreeTopY = -Infinity;

  // 1. Shared ground surfaces & rack dividers (1:1 right-handed xM->+X, elevationM->+Y, zM->-Z).
  for (const area of areas) {
    const sampler = createAreaElevationSampler(area);
    areaSamplers.set(area.areaId, sampler);

    const positions = [];
    const cells = Array.isArray(area.groundElevations) ? area.groundElevations : [];
    let builtFromCells = false;
    for (const cell of cells) {
      if (cell && Array.isArray(cell.polygon) && cell.polygon.length >= 3) {
        pushPolygonTriangles(positions, cell.polygon, sampler.sampleY);
        builtFromCells = true;
      }
    }
    if (!builtFromCells && Array.isArray(area.polygon) && area.polygon.length >= 3) {
      pushPolygonTriangles(positions, area.polygon, sampler.sampleY);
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
      const groundGeo = new BufferGeometry();
      groundGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
      const ga = groundAttributes(positions);
      groundGeo.setAttribute('uv', new Float32BufferAttribute(ga.uvs, 2));
      groundGeo.setAttribute('color', new Float32BufferAttribute(ga.colors, 3));
      groundGeo.computeVertexNormals();
      groundGeo.computeBoundingBox();
      groundGeo.computeBoundingSphere();
      dynamicGeometries.push(groundGeo);

      // Forest floor: procedural texture x macro tone variation; neighbouring racks are slightly dimmed.
      const groundMat = new MeshLambertMaterial({
        color: isFocused ? 0xffffff : 0xa9b0a6,
        map: primitives.groundTexture || null,
        vertexColors: true,
        side: DoubleSide,
      });
      if (!primitives.groundTexture) groundMat.color.multiply(new Color(0x4a5a34));
      dynamicMaterials.push(groundMat);

      const groundMesh = new Mesh(groundGeo, groundMat);
      groundMesh.receiveShadow = true;
      groundMesh.userData = { hitKind: 'ground', areaId: area.areaId, area };
      rootGroup.add(groundMesh);
      pickableGroundMeshes.push(groundMesh);
    }

    // Rack boundary / divider outline lifted slightly above ground.
    if (Array.isArray(area.polygon) && area.polygon.length >= 3) {
      const borderPts = [];
      for (const v of area.polygon) {
        borderPts.push(v.xm, sampler.sampleY(v.xm, v.zm) + 0.05, sceneZFromWorldZ(v.zm));
      }
      const borderGeo = new BufferGeometry();
      borderGeo.setAttribute('position', new Float32BufferAttribute(borderPts, 3));
      dynamicGeometries.push(borderGeo);
      const borderMat = new LineBasicMaterial({ color: isFocused ? 0x91c6fa : 0x5d7a92 });
      dynamicMaterials.push(borderMat);
      rootGroup.add(new LineLoop(borderGeo, borderMat));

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
        const gridMat = new LineBasicMaterial({ color: 0xd8e6c4, transparent: true, opacity: 0.14, depthWrite: false });
        dynamicMaterials.push(gridMat);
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
  const solidRings = [];
  const innerRings = [];
  const dashedRings = [];
  const collars = [];
  const cropHalos = [];
  // Read-only positions of deadwood features (diagnostics / screenshot framing only).
  const deadwoodPositions = { stumps: [], snags: [], logs: [] };

  const pushGroup = (map, key, rec) => {
    let list = map.get(key);
    if (!list) { list = []; map.set(key, list); }
    list.push(rec);
  };

  const focusIds = frame && frame.competition
    ? new Set([frame.competition.targetTreeId, ...(frame.competition.topFive || []).map((n) => n.treeId)])
    : null;
  const draftSet = new Set(frame && Array.isArray(frame.draftIds) ? frame.draftIds : []);
  const sel = frame && frame.selection ? frame.selection : null;
  const flatQuat = new Quaternion();
  const branchDir = new Vector3();

  for (const area of areas) {
    const aid = area.areaId;
    const sampler = areaSamplers.get(aid);
    const slopeQuat = new Quaternion().setFromUnitVectors(UP, sampler ? sampler.normal : UP);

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

      const pick = Object.freeze({
        areaId: aid,
        treeId: item.treeId,
        u: item.u,
        v: item.v,
        xM: world.xM,
        zM: world.zM,
        elevationM: groundY,
      });

      const isSelected = Boolean(sel && sel.kind === 'tree' && sel.areaId === aid && sel.id === item.treeId);
      const isDraft = Boolean(frame && aid === frame.areaId && draftSet.has(item.treeId));
      const dimFactor = focusIds && aid === frame.areaId && !focusIds.has(item.treeId) ? 0.52 : 1.0;

      if (item.status === 'Felled') {
        const stumpH = 0.48;
        const stumpDia = Math.max(0.18, dbhM * 1.25);
        stumpBodies.push({ x: world.xM, y: groundY, z: sceneZ, d: stumpDia, h: stumpH, yaw: (vh % 360) * (Math.PI / 180), colorHex: spStyle.trunkHex, pick });
        deadwoodPositions.stumps.push({ id: item.treeId, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY });
        stumpCaps.push({ x: world.xM, y: groundY + stumpH, z: sceneZ, d: stumpDia, yaw: (vh % 360) * (Math.PI / 180), pick });
        contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.5, stumpDia * 1.4), quat: slopeQuat });
      } else if (item.status === 'NaturalDead') {
        if (item.standsAsSnag) {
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
          contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.8, snagD * 3), quat: slopeQuat });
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

        // Display-only crown variation: shape variant, yaw and a small brightness jitter.
        const kindSpec = CROWN_KINDS[spStyle.crownKind];
        const variant = vh % kindSpec.variants;
        const yaw = ((vh >>> 8) % 3600) * (TWO_PI / 3600);
        const jitter = 0.92 + ((vh >>> 20) % 1000) / 1000 * 0.16;
        const hueJ = (((vh >>> 4) % 100) / 100 - 0.5) * 0.08;
        let tint = [jitter * (1 - hueJ), jitter, jitter * (1 + hueJ)];
        // Pending / approved fell: shift crown shade while keeping the species form identifiable.
        if (item.status === 'PendingFell') tint = [1.32, 1.08, 0.52];
        else if (item.status === 'ApprovedFell') tint = [0.70, 0.92, 1.35];

        livingCount += 1;
        pushGroup(trunkGroups, spStyle.trunkKind, {
          x: world.xM,
          y: groundY,
          z: sceneZ,
          d: Math.max(0.10, dbhM * 1.15),
          h: Math.max(0.8, trunkTopM),
          yaw,
          colorHex: spStyle.trunkHex,
          dimFactor,
          pick,
        });

        const crownKey = spStyle.crownKind + ':' + variant;
        if (kindSpec.form === 'conifer') {
          coniferCount += 1;
          pushGroup(crownGroups, crownKey, {
            x: world.xM, y: groundY + crownBaseM, z: sceneZ, r: crownRadiusM, sy: crownHeightM, yaw, tint, dimFactor, pick,
          });
        } else {
          broadleafCount += 1;
          pushGroup(crownGroups, crownKey, {
            x: world.xM, y: groundY + crownBaseM + crownHeightM * 0.5, z: sceneZ, r: crownRadiusM, sy: crownHeightM * 0.5, yaw, tint, dimFactor, pick,
          });
        }
        contactShadows.push({ x: world.xM, y: groundY + 0.03, z: sceneZ, r: Math.max(0.9, crownRadiusM * 1.05), quat: slopeQuat });
        maxTreeTopY = Math.max(maxTreeTopY, groundY + heightM);

        const sid = canonicalSpeciesId(item.speciesId);
        let summary = speciesSummary.get(sid);
        if (!summary) {
          summary = {
            speciesId: sid,
            form: kindSpec.form,
            crownKind: spStyle.crownKind,
            crownBuilder: kindSpec.builder.name,
            trunkKind: spStyle.trunkKind,
            trunkBuilder: TRUNK_KINDS[spStyle.trunkKind].name,
            foliageHex: '#' + spStyle.crownHex.toString(16).padStart(6, '0'),
            barkHex: '#' + spStyle.trunkHex.toString(16).padStart(6, '0'),
            standing: 0,
            variantsUsed: new Set(),
          };
          speciesSummary.set(sid, summary);
        }
        summary.standing += 1;
        summary.variantsUsed.add(variant);
      }

      // Silvicultural ground markers (distinct radii & heights to prevent Z-fighting) plus matching canopy-top halos
      // on standing trees so Crop, Selected, Pending and Approved markers remain readable in dense 98%-cover stands.
      const markerBaseR = Math.max(crownRadiusM * 1.02, 1.05);
      const isStanding = item.status !== 'Felled' && (item.status !== 'NaturalDead' || item.standsAsSnag);
      const topY = groundY + heightM + 0.35;
      const topR = Math.max(crownRadiusM * 0.78, 0.95);
      const collarR = Math.max(0.24, dbhM * 0.9);
      const collarY = groundY + Math.min(2.2, Math.max(0.9, heightM * 0.14));

      if (item.isCrop) {
        // Retained Crop Tree: soft semi-transparent gold halo (ground + canopy-top), one slim muted-gold ground ring
        // and a muted-gold trunk collar. Readable without the saturated neon look.
        solidRings.push({ x: world.xM, y: groundY + 0.08, z: sceneZ, r: markerBaseR * 1.02, colorHex: CROP_RING_HEX, quat: slopeQuat });
        cropHalos.push({ x: world.xM, y: groundY + 0.06, z: sceneZ, r: markerBaseR * 1.18, quat: slopeQuat });
        if (isStanding) {
          cropHalos.push({ x: world.xM, y: topY, z: sceneZ, r: topR * 1.15, quat: flatQuat });
        }
        collars.push({ x: world.xM, y: collarY, z: sceneZ, r: collarR * 0.92, h: 0.7, colorHex: CROP_COLLAR_HEX });
      }
      if (item.status === 'PendingFell') {
        // Pending Work Plan: dashed amber ring (ground + canopy-top) + amber collar.
        dashedRings.push({ x: world.xM, y: groundY + 0.10, z: sceneZ, r: markerBaseR * 1.08, colorHex: 0xedc774, quat: slopeQuat });
        if (isStanding) {
          dashedRings.push({ x: world.xM, y: topY + 0.05, z: sceneZ, r: topR * 1.10, colorHex: 0xedc774, quat: flatQuat });
        }
        collars.push({ x: world.xM, y: collarY + 0.45, z: sceneZ, r: collarR * 1.05, h: 1.0, colorHex: 0xedc774 });
      } else if (item.status === 'ApprovedFell') {
        // Approved Work Plan: solid pale-blue ring (ground + canopy-top) + pale-blue collar.
        solidRings.push({ x: world.xM, y: groundY + 0.10, z: sceneZ, r: markerBaseR * 1.08, colorHex: 0x88c5e8, quat: slopeQuat });
        if (isStanding) {
          solidRings.push({ x: world.xM, y: topY + 0.05, z: sceneZ, r: topR * 1.10, colorHex: 0x88c5e8, quat: flatQuat });
        }
        collars.push({ x: world.xM, y: collarY + 0.45, z: sceneZ, r: collarR * 1.05, h: 1.0, colorHex: 0x88c5e8 });
      }
      if (isDraft) {
        solidRings.push({ x: world.xM, y: groundY + 0.11, z: sceneZ, r: markerBaseR * 1.14, colorHex: 0xf2ad76, quat: slopeQuat });
        if (isStanding) {
          solidRings.push({ x: world.xM, y: topY + 0.08, z: sceneZ, r: topR * 1.16, colorHex: 0xf2ad76, quat: flatQuat });
        }
      }
      if (isSelected) {
        // Selected tree: bright white outer ring + sky-blue inner ring (ground + canopy-top) + bright trunk beacon collar.
        solidRings.push({ x: world.xM, y: groundY + 0.13, z: sceneZ, r: markerBaseR * 1.22, colorHex: 0xffffff, quat: slopeQuat });
        innerRings.push({ x: world.xM, y: groundY + 0.135, z: sceneZ, r: markerBaseR * 1.06, colorHex: 0x91c6fa, quat: slopeQuat });
        if (isStanding) {
          solidRings.push({ x: world.xM, y: topY + 0.12, z: sceneZ, r: topR * 1.24, colorHex: 0xffffff, quat: flatQuat });
        }
        collars.push({ x: world.xM, y: collarY + 0.9, z: sceneZ, r: collarR * 1.15, h: 1.2, colorHex: 0xffffff });
      }
    }

    // Fallen deadwood logs flat on the ground surface, with a few short broken branch stubs.
    for (const log of (area.deadwoodLogs || [])) {
      const world = Number.isFinite(log.xM) && Number.isFinite(log.zM)
        ? { xM: log.xM, zM: log.zM }
        : worldXZFromMap(area, log.u, log.v);
      const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : elevationOf(log);
      const logRadius = Math.max(0.09, ((Number.isFinite(log.dbhCm) && log.dbhCm > 0 ? log.dbhCm : 18) / 100) * 0.48);
      const logLength = Math.min(12.0, Math.max(2.2, (Number.isFinite(log.heightM) && log.heightM > 0 ? log.heightM : 10) * 0.52));
      const yaw = fallenLogYawRad(log.windBearing);
      const stage = log.decayStageIndex >= 0 ? Math.min(LOG_DECAY_HEX.length - 1, log.decayStageIndex) : 0;
      const rec = {
        x: world.xM,
        y: groundY + logRadius * 0.92,
        z: sceneZFromWorldZ(world.zM),
        r: logRadius,
        len: logLength,
        yaw,
        slopeQuat,
        colorHex: LOG_DECAY_HEX[stage],
      };
      logs.push(rec);
      deadwoodPositions.logs.push({ id: log.deadwoodId || null, areaId: aid, xM: world.xM, zM: world.zM, elevationM: groundY, lengthM: logLength, radiusM: logRadius, yawRad: yaw });

      const lh = visualHash(log.deadwoodId !== undefined && log.deadwoodId !== null ? log.deadwoodId : `${aid}:${world.xM}:${world.zM}`);
      const logQuat = new Quaternion().copy(slopeQuat).multiply(new Quaternion().setFromAxisAngle(UP, yaw));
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

    // Planted saplings (small proportional markers on the ground surface).
    for (const pj of (area.planted || [])) {
      const world = worldXZFromMap(area, pj.u, pj.v);
      const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : DEFAULT_ELEVATION_M;
      const h = Math.max(0.6, Number.isFinite(pj.heightM) ? pj.heightM : 0.6);
      const st = styleForSpecies(pj.speciesId);
      saplings.push({
        x: world.xM,
        y: groundY,
        z: sceneZFromWorldZ(world.zM),
        r: Math.max(0.28, h * 0.35),
        h,
        colorHex: st.crownHex,
      });
    }
  }

  // Provisional Plant / Spot Clear ground draft ring preview (~0.564 m radius).
  for (const draft of [frame && frame.plantDraft, frame && frame.spotDraft]) {
    if (!draft || !draft.areaId) continue;
    const area = areas.find((a) => a.areaId === draft.areaId);
    if (!area) continue;
    const world = worldXZFromMap(area, draft.u, draft.v);
    const sampler = areaSamplers.get(area.areaId);
    const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : DEFAULT_ELEVATION_M;
    const slopeQuat = new Quaternion().setFromUnitVectors(UP, sampler ? sampler.normal : UP);
    dashedRings.push({
      x: world.xM,
      y: groundY + 0.12,
      z: sceneZFromWorldZ(world.zM),
      r: frame.spotPreviewRadiusM || 0.564,
      colorHex: 0x91c6fa,
      quat: slopeQuat,
    });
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

  for (const [kind, records] of trunkGroups) {
    const lookup = [];
    addTreeBatch(makeInstanced(primitives.trunkGeometries[kind], primitives.trunkMaterials[kind], records, (r, m) => {
      scale.set(r.d, r.h, r.d);
      uprightYaw(r, m);
    }, lookup), lookup, 'trunk:' + kind, { cast: true, receive: true });
  }

  for (const [key, records] of crownGroups) {
    const [kind, variantText] = key.split(':');
    const lookup = [];
    addTreeBatch(makeInstanced(primitives.crownGeometries[kind][Number(variantText)], primitives.crownMaterials[kind], records, (r, m) => {
      scale.set(r.r, r.sy, r.r);
      uprightYaw(r, m);
    }, lookup), lookup, 'crown:' + key, { cast: true, receive: true });
  }

  const snagLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitSnag, primitives.materials.snag, snags, (r, m) => {
    scale.set(r.d, r.h, r.d);
    uprightYaw(r, m);
  }, snagLookup), snagLookup, 'snag', { cast: true, receive: true });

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

  addMesh(makeInstanced(primitives.geometries.unitHalo, primitives.materials.cropHalo, cropHalos, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  }), 'crop-halo', null);

  addMesh(makeInstanced(primitives.geometries.unitRing, primitives.materials.markerSolid, solidRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  }), 'marker-solid', null);

  addMesh(makeInstanced(primitives.geometries.unitInnerRing, primitives.materials.markerSolid, innerRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  }), 'marker-inner', null);

  addMesh(makeInstanced(primitives.geometries.unitDashedRing, primitives.materials.markerDashed, dashedRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  }), 'marker-dashed', null);

  addMesh(makeInstanced(primitives.geometries.unitCollar, primitives.materials.collar, collars, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  }), 'marker-collar', null);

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

  const bySpecies = {};
  for (const s of speciesSummary.values()) bySpecies[s.speciesId] = s.standing;

  const counts = Object.freeze({
    living: livingCount,
    conifers: coniferCount,
    broadleaves: broadleafCount,
    snags: snags.length,
    stumps: stumpBodies.length,
    fallenLogs: logs.length,
    deadwoodBranches: branches.length,
    saplings: saplings.length,
    solidRings: solidRings.length,
    dashedRings: dashedRings.length,
    collars: collars.length,
    cropHalos: cropHalos.length,
    contactShadows: contactShadows.length,
    groundAreas: pickableGroundMeshes.length,
    bySpecies: Object.freeze(bySpecies),
  });

  const speciesList = Object.freeze([...speciesSummary.values()].map((s) => Object.freeze({
    speciesId: s.speciesId,
    form: s.form,
    crownKind: s.crownKind,
    crownBuilder: s.crownBuilder,
    trunkKind: s.trunkKind,
    trunkBuilder: s.trunkBuilder,
    foliageHex: s.foliageHex,
    barkHex: s.barkHex,
    crownMeanColorHex: primitives.crownCatalog ? primitives.crownCatalog[s.crownKind].meanColorHex : null,
    standing: s.standing,
    variantsUsed: [...s.variantsUsed].sort(),
  })));

  function dispose() {
    rootGroup.traverse((obj) => {
      if (obj && obj.isInstancedMesh && typeof obj.dispose === 'function') {
        obj.dispose();
      }
    });
    for (const g of dynamicGeometries) g.dispose();
    for (const m of dynamicMaterials) m.dispose();
    rootGroup.clear();
  }

  return {
    rootGroup,
    pickableTreeMeshes,
    pickableGroundMeshes,
    bounds,
    areaBounds,
    counts,
    species: speciesList,
    meshes: Object.freeze(meshCatalog),
    deadwood: deadwoodPositions,
    dispose,
  };
}
