// Procedural 2.5D stand geometry & silvicultural markers (SPEC-multi-2d-functional-25d-v1-V1).
// Presentation authority (D-020): zero forestry, ecology, spacing, canopy, light or economy math; zero store imports;
// zero decorative simulation RNG. All dimensions come strictly from authoritative MapFrame records.
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineLoop, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, RingGeometry, SphereGeometry, Vector3 } from './vendor/three.module.min.js';
import { DEFAULT_ELEVATION_M, elevationOf } from '../contract.js';

const UP = new Vector3(0, 1, 0);

// Dark-woodland species presentation palette matching the 2D SVG map symbols.
// Fallback crown-base ratios are simplified presentation abstractions used only when Core does not supply crownBaseM.
export const SPECIES_STYLE = Object.freeze({
  'sitka-spruce': Object.freeze({ form: 'conifer', crownHex: 0x2e6f4a, trunkHex: 0x5c442d, crownBaseRatio: 0.30 }),
  'scots-pine': Object.freeze({ form: 'conifer', crownHex: 0x467349, trunkHex: 0x8f5932, crownBaseRatio: 0.45 }),
  'sessile-oak': Object.freeze({ form: 'broadleaf', crownHex: 0x568432, trunkHex: 0x5d4226, crownBaseRatio: 0.38 }),
  beech: Object.freeze({ form: 'broadleaf', crownHex: 0x6a8f3b, trunkHex: 0x6e685f, crownBaseRatio: 0.34 }),
  'downy-birch': Object.freeze({ form: 'broadleaf', crownHex: 0x6e9a4c, trunkHex: 0xcfc7b5, crownBaseRatio: 0.40 }),
  'common-alder': Object.freeze({ form: 'broadleaf', crownHex: 0x3d6947, trunkHex: 0x5a4d3c, crownBaseRatio: 0.36 }),
});

const DEFAULT_SPECIES_STYLE = SPECIES_STYLE['sitka-spruce'];

// Decay stage tint steps for standing snags & fallen logs (Fresh -> Very advanced decay).
const SNAG_DECAY_HEX = Object.freeze([0x9c907d, 0x8c8273, 0x7a7368, 0x67635c, 0x565450]);
const LOG_DECAY_HEX = Object.freeze([0x8b6b45, 0x7d6242, 0x6d583f, 0x5d4e3c, 0x4f463b]);

function styleForSpecies(speciesId) {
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

// Shared unit geometries + materials owned by the renderer for its mount lifetime.
export function createSharedPrimitives() {
  const unitTrunk = new CylinderGeometry(0.36, 0.50, 1, 8, 1);
  unitTrunk.translate(0, 0.5, 0);

  const unitConiferCrown = new ConeGeometry(1, 1, 10, 1);
  unitConiferCrown.translate(0, 0.5, 0);

  const unitBroadleafCrown = new SphereGeometry(1, 12, 8);

  const unitSnag = new CylinderGeometry(0.24, 0.48, 1, 7, 1);
  unitSnag.translate(0, 0.5, 0);

  const unitStumpBody = new CylinderGeometry(0.48, 0.58, 1, 10, 1);
  unitStumpBody.translate(0, 0.5, 0);

  const unitStumpCap = new CylinderGeometry(0.46, 0.46, 0.04, 10, 1);
  unitStumpCap.translate(0, 0.02, 0);

  // CylinderGeometry(radiusTop=0.86, radiusBottom=1.0) places narrow tip at +Y and wide butt at -Y.
  // rotateZ(-PI/2) aligns narrow tip to +X (East) and wide butt to -X (West), matching #ccf-log.
  const unitLog = new CylinderGeometry(0.86, 1.0, 1, 8, 1);
  unitLog.rotateZ(-Math.PI / 2);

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
    unitTrunk,
    unitConiferCrown,
    unitBroadleafCrown,
    unitSnag,
    unitStumpBody,
    unitStumpCap,
    unitLog,
    unitSapling,
    unitRing,
    unitInnerRing,
    unitDashedRing,
    unitCollar,
  };

  const materials = {
    trunk: new MeshLambertMaterial({ color: 0xffffff }),
    conifer: new MeshLambertMaterial({ color: 0xffffff }),
    broadleaf: new MeshLambertMaterial({ color: 0xffffff }),
    snag: new MeshLambertMaterial({ color: 0xffffff }),
    stumpBody: new MeshLambertMaterial({ color: 0x6b4e31 }),
    stumpCap: new MeshLambertMaterial({ color: 0xdcc18f }),
    log: new MeshLambertMaterial({ color: 0xffffff }),
    sapling: new MeshLambertMaterial({ color: 0xffffff }),
    markerSolid: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, depthWrite: false }),
    markerDashed: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, depthWrite: false }),
    collar: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
  };

  return {
    geometries,
    materials,
    dispose() {
      for (const g of Object.values(geometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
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
    if (rec.colorHex !== undefined) {
      color.setHex(rec.colorHex);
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
      groundGeo.computeVertexNormals();
      groundGeo.computeBoundingBox();
      groundGeo.computeBoundingSphere();
      dynamicGeometries.push(groundGeo);

      const groundMat = new MeshLambertMaterial({
        color: isFocused ? 0x20303f : 0x182532,
        side: DoubleSide,
      });
      dynamicMaterials.push(groundMat);

      const groundMesh = new Mesh(groundGeo, groundMat);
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
      const borderMat = new LineBasicMaterial({ color: isFocused ? 0x91c6fa : 0x4b6784 });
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
        const gridMat = new LineBasicMaterial({ color: 0x2d435a });
        dynamicMaterials.push(gridMat);
        rootGroup.add(new LineSegments(gridGeo, gridMat));
      }
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0; maxX = 40; minZ = -40; maxZ = 0; minY = 0; maxY = 0;
  }

  // 2. Collect procedural trees, snags, stumps, fallen logs, planted saplings, and silvicultural markers.
  const trunks = [];
  const conifers = [];
  const broadleaves = [];
  const snags = [];
  const stumpBodies = [];
  const stumpCaps = [];
  const logs = [];
  const saplings = [];
  const solidRings = [];
  const innerRings = [];
  const dashedRings = [];
  const collars = [];

  const focusIds = frame && frame.competition
    ? new Set([frame.competition.targetTreeId, ...(frame.competition.topFive || []).map((n) => n.treeId)])
    : null;
  const draftSet = new Set(frame && Array.isArray(frame.draftIds) ? frame.draftIds : []);
  const sel = frame && frame.selection ? frame.selection : null;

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
        stumpBodies.push({ x: world.xM, y: groundY, z: sceneZ, d: stumpDia, h: stumpH, pick });
        stumpCaps.push({ x: world.xM, y: groundY + stumpH, z: sceneZ, d: stumpDia, pick });
      } else if (item.status === 'NaturalDead') {
        if (item.standsAsSnag) {
          const stage = item.decayStageIndex >= 0 ? Math.min(SNAG_DECAY_HEX.length - 1, item.decayStageIndex) : 0;
          const snagH = Math.max(1.8, heightM * 0.78);
          snags.push({
            x: world.xM,
            y: groundY,
            z: sceneZ,
            d: Math.max(0.12, dbhM * 1.1),
            h: snagH,
            colorHex: SNAG_DECAY_HEX[stage],
            dimFactor,
            pick,
          });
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

        // Slightly shift crown shade on pending/approved fell trees while keeping species identifiable.
        let crownHex = spStyle.crownHex;
        if (item.status === 'PendingFell') crownHex = 0x8f793e;
        else if (item.status === 'ApprovedFell') crownHex = 0x4b7794;

        trunks.push({
          x: world.xM,
          y: groundY,
          z: sceneZ,
          d: Math.max(0.10, dbhM * 1.15),
          h: Math.max(0.8, trunkTopM),
          colorHex: spStyle.trunkHex,
          dimFactor,
          pick,
        });

        if (spStyle.form === 'conifer') {
          conifers.push({
            x: world.xM,
            y: groundY + crownBaseM,
            z: sceneZ,
            r: crownRadiusM,
            h: crownHeightM,
            colorHex: crownHex,
            dimFactor,
            pick,
          });
        } else {
          broadleaves.push({
            x: world.xM,
            y: groundY + crownBaseM + crownHeightM * 0.5,
            z: sceneZ,
            r: crownRadiusM,
            ry: crownHeightM * 0.5,
            colorHex: crownHex,
            dimFactor,
            pick,
          });
        }
      }

      // Silvicultural ground markers (distinct radii & heights to prevent Z-fighting) plus matching canopy-top halos
      // on standing trees so Crop, Selected, Pending and Approved markers remain unmistakable in dense 98%-cover stands.
      const markerBaseR = Math.max(crownRadiusM * 1.02, 1.05);
      const isStanding = item.status !== 'Felled' && (item.status !== 'NaturalDead' || item.standsAsSnag);
      const topY = groundY + heightM + 0.35;
      const topR = Math.max(crownRadiusM * 0.78, 0.95);
      const flatQuat = new Quaternion();
      const collarR = Math.max(0.24, dbhM * 0.9);
      const collarY = groundY + Math.min(2.2, Math.max(0.9, heightM * 0.14));

      if (item.isCrop) {
        // Retained Crop Tree: unmistakable double gold ring (ground + canopy-top) + gold trunk collar.
        solidRings.push({ x: world.xM, y: groundY + 0.08, z: sceneZ, r: markerBaseR * 1.04, colorHex: 0xf5d57a, quat: slopeQuat });
        innerRings.push({ x: world.xM, y: groundY + 0.085, z: sceneZ, r: markerBaseR * 0.86, colorHex: 0xd4aa48, quat: slopeQuat });
        if (isStanding) {
          solidRings.push({ x: world.xM, y: topY, z: sceneZ, r: topR * 1.04, colorHex: 0xf5d57a, quat: flatQuat });
          innerRings.push({ x: world.xM, y: topY + 0.02, z: sceneZ, r: topR * 0.82, colorHex: 0xd4aa48, quat: flatQuat });
        }
        collars.push({ x: world.xM, y: collarY, z: sceneZ, r: collarR, h: 1.0, colorHex: 0xf5d57a });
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

    // Fallen deadwood logs flat on the ground surface.
    for (const log of (area.deadwoodLogs || [])) {
      const world = Number.isFinite(log.xM) && Number.isFinite(log.zM)
        ? { xM: log.xM, zM: log.zM }
        : worldXZFromMap(area, log.u, log.v);
      const groundY = sampler ? sampler.sampleY(world.xM, world.zM) : elevationOf(log);
      const logRadius = Math.max(0.09, ((Number.isFinite(log.dbhCm) && log.dbhCm > 0 ? log.dbhCm : 18) / 100) * 0.48);
      const logLength = Math.min(12.0, Math.max(2.2, (Number.isFinite(log.heightM) && log.heightM > 0 ? log.heightM : 10) * 0.52));
      const yaw = fallenLogYawRad(log.windBearing);
      const stage = log.decayStageIndex >= 0 ? Math.min(LOG_DECAY_HEX.length - 1, log.decayStageIndex) : 0;
      logs.push({
        x: world.xM,
        y: groundY + logRadius * 0.92,
        z: sceneZFromWorldZ(world.zM),
        r: logRadius,
        len: logLength,
        yaw,
        slopeQuat,
        colorHex: LOG_DECAY_HEX[stage],
      });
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

  const addTreeBatch = (mesh, lookup) => {
    if (!mesh) return;
    mesh.userData = { hitKind: 'tree', lookup };
    rootGroup.add(mesh);
    pickableTreeMeshes.push(mesh);
  };

  const trunkLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitTrunk, primitives.materials.trunk, trunks, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.d, r.h, r.d);
    m.compose(pos, quat, scale);
  }, trunkLookup), trunkLookup);

  const coniferLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitConiferCrown, primitives.materials.conifer, conifers, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  }, coniferLookup), coniferLookup);

  const broadleafLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitBroadleafCrown, primitives.materials.broadleaf, broadleaves, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.ry, r.r);
    m.compose(pos, quat, scale);
  }, broadleafLookup), broadleafLookup);

  const snagLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitSnag, primitives.materials.snag, snags, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.d, r.h, r.d);
    m.compose(pos, quat, scale);
  }, snagLookup), snagLookup);

  const stumpLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitStumpBody, primitives.materials.stumpBody, stumpBodies, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.d, r.h, r.d);
    m.compose(pos, quat, scale);
  }, stumpLookup), stumpLookup);

  const stumpCapLookup = [];
  addTreeBatch(makeInstanced(primitives.geometries.unitStumpCap, primitives.materials.stumpCap, stumpCaps, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.d, 1, r.d);
    m.compose(pos, quat, scale);
  }, stumpCapLookup), stumpCapLookup);

  const logMesh = makeInstanced(primitives.geometries.unitLog, primitives.materials.log, logs, (r, m) => {
    pos.set(r.x, r.y, r.z);
    yawQuat.setFromAxisAngle(yAxis, r.yaw);
    quat.copy(r.slopeQuat).multiply(yawQuat);
    scale.set(r.len, r.r, r.r);
    m.compose(pos, quat, scale);
  });
  if (logMesh) rootGroup.add(logMesh);

  const saplingMesh = makeInstanced(primitives.geometries.unitSapling, primitives.materials.sapling, saplings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  });
  if (saplingMesh) rootGroup.add(saplingMesh);

  const solidRingMesh = makeInstanced(primitives.geometries.unitRing, primitives.materials.markerSolid, solidRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  });
  if (solidRingMesh) rootGroup.add(solidRingMesh);

  const innerRingMesh = makeInstanced(primitives.geometries.unitInnerRing, primitives.materials.markerSolid, innerRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  });
  if (innerRingMesh) rootGroup.add(innerRingMesh);

  const dashedRingMesh = makeInstanced(primitives.geometries.unitDashedRing, primitives.materials.markerDashed, dashedRings, (r, m) => {
    pos.set(r.x, r.y, r.z);
    scale.set(r.r, 1, r.r);
    m.compose(pos, r.quat, scale);
  });
  if (dashedRingMesh) rootGroup.add(dashedRingMesh);

  const collarMesh = makeInstanced(primitives.geometries.unitCollar, primitives.materials.collar, collars, (r, m) => {
    pos.set(r.x, r.y, r.z);
    quat.identity();
    scale.set(r.r, r.h, r.r);
    m.compose(pos, quat, scale);
  });
  if (collarMesh) rootGroup.add(collarMesh);

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const bounds = {
    minX, maxX, minZ, maxZ, minY, maxY,
    cx, cy, cz,
    spanX: Math.max(1, maxX - minX),
    spanZ: Math.max(1, maxZ - minZ),
  };

  const counts = Object.freeze({
    living: trunks.length,
    conifers: conifers.length,
    broadleaves: broadleaves.length,
    snags: snags.length,
    stumps: stumpBodies.length,
    fallenLogs: logs.length,
    saplings: saplings.length,
    solidRings: solidRings.length,
    dashedRings: dashedRings.length,
    collars: collars.length,
    groundAreas: pickableGroundMeshes.length,
  });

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
    dispose,
  };
}
