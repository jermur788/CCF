#!/usr/bin/env node
// U16 — Purely visual isolation of the Option 3 countryside surround (task multi-2d-view25d-option3-surround-v1):
// - module boundary: surround.js imports only the vendored Three.js; no Core / store / API / contract / geometry / economy or
//   ecology module, no fetch, network, storage, DOM, Math.random or Date in its code; the stand scene does not import it;
// - engine / stand isolation: building the surround leaves the MapFrame, the stand counts and the pick lists unchanged; the
//   layout's trees are scenery records (no treeId / species / DBH), and the summary reports zero simulated trees;
// - presentation-only flags on every scene object (non-pickable, no cast shadows, raycast is a no-op);
// - ground below the stand floor with clearance (flat stand built by buildStandScene, a sloped plane, and the areaBounds
//   sampler helper), deeper than the stand's display-only floor / rack relief so the two never z-fight; the drop rule is
//   applied on the real polygon union's outside contour (independent geometry from surround-test-helpers.mjs);
// - the farm lane, hedges and other scenery stand on the DRAWN ground triangles (no lane vertex below them, including the
//   coarse far field), and the rebuild key sees a same-footprint change to a non-planar floor;
// - coexistence with the walking path / gravel road: on frames where both corridors are drawn (two 40 m racks and the
//   production 16 x 80 m lanes with padded extents), every path / road / patch footprint lies inside the real rack polygons
//   and no surround object (hedge outline, crown, lane ribbon vertex, animal, building) touches any of them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SURROUND_DIMENSIONS,
  buildSurroundLayer,
  createSurroundAssets,
  deriveSurroundLayout,
  surroundBaseHeightFromAreaBounds,
  surroundLayoutKey,
  surroundPlanOutline,
} from '../../src/Ui/multi/map/view25d/surround.js';
import { GROUND_RELIEF_SCALE, buildStandScene, createSharedPrimitives, decodeGroundPayload } from '../../src/Ui/multi/map/view25d/geometry.js';
import { derivePathsRoadLayout, pathsRoadDrawnRects, pointInRect, rectCorners } from '../../src/Ui/multi/map/view25d/paths-road.js';
import { drawnGroundHeight, engineLane, exteriorSamples, ringsOf, unionDepth, unionDistance } from './surround-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const D = SURROUND_DIMENSIONS;
const TOL = 1e-4; // float32 vertex storage

// ---- 1. Module boundary ----------------------------------------------------------------------------------------------
{
  const src = readFileSync(join(view25d, 'surround.js'), 'utf8');
  const specifiers = [...src.matchAll(/^import\s[^;]*?from\s+'([^']+)';/gm)].map((m) => m[1]);
  ok(specifiers.length === 1 && specifiers[0] === './vendor/three.module.min.js', `surround.js imports only the vendored Three.js (${specifiers.join(', ')})`);
  // Code only: comments removed (the header comment legitimately names what the module does NOT use).
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([;,{}()\]])\s*\/\/.*$/gm, '$1');
  const forbidden = [/Math\.random/, /\bDate\b/, /\bfetch\b/, /XMLHttpRequest/, /WebSocket/, /\bimport\s*\(/, /localStorage|sessionStorage|indexedDB/, /\bdocument\b/, /\bwindow\b/,
    /https?:/, /\bperformance\b/, /Core|store\.js|api\.js|contract\.js|geometry\.js|commands\.js/, /economy|finance|revenue|timber|volume|basal|yield/i];
  const hits = forbidden.filter((re) => re.test(code)).map(String);
  ok(hits.length === 0, `surround.js code has no fetch / network / storage / DOM / clock / randomness / Core / economy tokens${hits.length ? ' (found ' + hits.join(' ') + ')' : ''}`);
  for (const other of ['geometry.js', 'paths-road.js']) {
    ok(!readFileSync(join(view25d, other), 'utf8').includes('surround.js'), `${other} does not import the surround (stand scene and paths-road stay independent)`);
  }
  const adapter = readFileSync(join(view25d, 'adapter.js'), 'utf8');
  ok((adapter.match(/from '\.\/surround\.js'/g) || []).length === 1, 'adapter.js imports surround.js exactly once');
}

// ---- Frames ---------------------------------------------------------------------------------------------------------
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const tree = (id, x, z, extra = {}) => ({ treeId: id, xM: x, zM: z, u: x, v: 40 - z, dbhCm: 30, heightM: 18, radiusM: 2, crownBaseM: 9, speciesId: 'sitka-spruce', status: 'Living', elevationM: 0, isCrop: false, ...extra });
const rectArea = (id, x0, items) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 }, polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]),
  groundElevations: [], planted: [], items });
// Trees well inside both racks, clear of the shared edge (road) and of the outer edges (walking path).
const items1 = [tree('MA-R1-0001', 12, 20), tree('MA-R1-0002', 20, 28), tree('MA-R1-0003', 26, 12), tree('MA-R1-0004', 15, 9)];
const items2 = [tree('MA-R2-0001', 55, 20), tree('MA-R2-0002', 62, 30), tree('MA-R2-0003', 66, 10)];
const frame = { areaId: 'MA-R1', sceneRevision: 7, mapMode: 'tree', selection: null, draftIds: [], ecologicalYear: 12,
  visibleAreas: [rectArea('MA-R1', 0, items1), rectArea('MA-R2', 40, items2)] };
const frameCopy = structuredClone(frame);

// ---- 2. Engine / stand isolation -------------------------------------------------------------------------------------
const primitives = createSharedPrimitives();
const assets = createSurroundAssets();
{
  const standBefore = buildStandScene(frame, primitives);
  const countsBefore = structuredClone(standBefore.counts);
  const pickBefore = [standBefore.pickableTreeMeshes.length, standBefore.pickableGroundMeshes.length];
  const childrenBefore = standBefore.rootGroup.children.length;
  const baseHeightAt = surroundBaseHeightFromAreaBounds(standBefore.areaBounds);
  const layout = deriveSurroundLayout(frame.visibleAreas);
  const layer = buildSurroundLayer(layout, assets, { baseHeightAt });
  ok(standBefore.rootGroup.children.length === childrenBefore && !standBefore.rootGroup.children.includes(layer.rootGroup),
    'the surround is its own group: nothing is added to the stand scene root');
  const surroundObjects = new Set();
  layer.rootGroup.traverse((o) => surroundObjects.add(o));
  ok(![...standBefore.pickableTreeMeshes, ...standBefore.pickableGroundMeshes].some((m) => surroundObjects.has(m)), 'no surround object is in the stand pick lists');
  const standAfter = buildStandScene(frame, primitives);
  assert.deepStrictEqual(standAfter.counts, countsBefore);
  ok(true, `stand counts identical with the surround built (living ${countsBefore.living}, snags ${countsBefore.snags}, ground areas ${countsBefore.groundAreas})`);
  ok(standAfter.pickableTreeMeshes.length === pickBefore[0] && standAfter.pickableGroundMeshes.length === pickBefore[1], 'stand pick lists unchanged');
  assert.deepStrictEqual(frame, frameCopy);
  ok(true, 'MapFrame (areas, items, revision, year) deep-equal to its copy after derive + build');
  ok(layout.trees.every((t) => !('treeId' in t) && !('speciesId' in t) && !('dbhCm' in t) && ['standard', 'field', 'copse', 'willow'].includes(t.kind)),
    `layout trees are scenery records only (${layout.trees.length}: no treeId / species / DBH)`);
  ok(layer.summary.simulatedTrees === 0 && layer.summary.displayOnly === true && layer.summary.presentationOnly === true, 'summary: zero simulated trees, display / presentation only');
  ok(!JSON.stringify(layer.summary).match(/volume|basal|revenue|yield|cost|price/i), 'summary carries no forestry or money figures');
  standBefore.dispose(); standAfter.dispose();

  // ---- 3. Presentation-only flags ----
  const objs = [...surroundObjects];
  ok(objs.every((o) => o.userData && o.userData.presentationOnly === true && o.userData.displayOnly === true && o.userData.pickable === false && o.userData.role === 'surround'),
    `every surround object flagged presentation only / not pickable (${objs.length} objects)`);
  ok(objs.every((o) => o.castShadow === false), 'no surround object casts a real-time shadow');
  const out = [];
  for (const o of objs) o.raycast(null, out);
  ok(out.length === 0, 'every surround object\'s raycast is a no-op');
  layer.dispose();
}

// ---- 4. Ground below the stand floor ----------------------------------------------------------------------------------
{
  const floor = decodeGroundPayload();
  const deepestRelief = GROUND_RELIEF_SCALE * Math.max(Math.abs(floor.relief.hMinM), floor.rack && floor.rack.relief ? Math.abs(floor.rack.relief.hMinM) : 0);
  ok(Number.isFinite(deepestRelief) && D.groundDropEdgeM > deepestRelief,
    `edge drop ${D.groundDropEdgeM} m is deeper than the stand's deepest display relief (${deepestRelief.toFixed(3)} m), so they never z-fight`);
  ok(D.groundDropInsideM > D.groundDropEdgeM, 'the ground under the stand interior is deeper still');

  // The drop is measured against the real rack polygons: base height at the nearest point of the polygon union; at least
  // the edge drop everywhere within 30 m, and the full interior drop once a vertex is more than the ramp inside.
  const checkGround = (name, layer, areas, base) => {
    const rings = ringsOf(areas), ext = exteriorSamples(rings, 0.25), pos = layer.resources().geometries[0].attributes.position;
    let inside = 0, edge = 0, near = 0, worst = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), zM = -pos.getZ(i), y = pos.getY(i);
      const d = unionDistance(rings, x, zM);
      if (d > 30) continue;
      let cx = x, cz = zM;
      if (d > 0) { let best = Infinity; for (const s of ext) { const e = Math.hypot(s.x - x, s.z - zM); if (e < best) { best = e; cx = s.x; cz = s.z; } } }
      const depth = d > 0 ? 0 : unionDepth(rings, ext, x, zM);
      const need = depth >= D.groundDropRampM + 0.2 ? D.groundDropInsideM : D.groundDropEdgeM;
      worst = Math.max(worst, need - (base(cx, cz) - y));
      if (depth >= D.groundDropRampM + 0.2) inside += 1; else if (d === 0) edge += 1; else near += 1;
    }
    // (the nearest outside-edge sample is up to 0.125 m from the true nearest point, so the slope adds that much tolerance)
    ok(worst <= TOL + 0.125 * 0.16 && inside > 100 && edge > 20 && near > 100,
      `${name}: ground >= ${D.groundDropInsideM} m below the floor deep inside the real polygons, >= ${D.groundDropEdgeM} m on the edge and within 30 m outside (${inside} deep / ${edge} edge+ramp / ${near} outside vertices)`);
  };
  // Flat stand from buildStandScene: the floor is at the engine elevation (0).
  const stand = buildStandScene(frame, primitives);
  let floorMin = Infinity;
  for (const m of stand.pickableGroundMeshes) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) floorMin = Math.min(floorMin, p.getY(i)); }
  const flatBase = surroundBaseHeightFromAreaBounds(stand.areaBounds, frame.visibleAreas);
  const layout = deriveSurroundLayout(frame.visibleAreas);
  const flat = buildSurroundLayer(layout, assets, { baseHeightAt: flatBase });
  ok(floorMin === 0 && flatBase(-30, 90) === 0, 'flat stand floor at 0; base height helper reads the area sampler');
  checkGround('flat stand', flat, frame.visibleAreas, () => floorMin);
  flat.dispose(); stand.dispose();
  // Sloped plane (as CCF_TEST_SYNTHETIC_SLOPE slopeX=0.15, slopeZ=0.05, base=10).
  const slope = (x, z) => 10 + 0.15 * x + 0.05 * z;
  const sloped = buildSurroundLayer(layout, assets, { baseHeightAt: slope });
  checkGround('sloped plane', sloped, frame.visibleAreas, slope);
  // Production 16 x 80 m lanes with the engine's padded extents, and an irregular stand, on the slope.
  for (const [name, areas] of [['16 x 80 m lanes on the slope', [engineLane('MA-L1', 0, 0, 16, 80), engineLane('MA-L2', 16, 0, 16, 80)]],
    ['irregular stand on the slope', [engineLane('MA-I1', 0, 0, 16, 80), engineLane('MA-I2', 16, 0, 16, 56)]]]) {
    const layer = buildSurroundLayer(deriveSurroundLayout(areas), assets, { baseHeightAt: slope });
    checkGround(name, layer, areas, slope);
    layer.dispose();
  }
  // No hedge lump meshes are drawn (hedgerows show only as individual trees); the stylised trees are sunk 0.1 m into the
  // ground they stand on (no floating crowns on the slope).
  ok(!sloped.rootGroup.children.some((o) => o.name.startsWith('surround-hedge')), 'no hedge lump mesh drawn on a slope');
  const treeMeshes = sloped.rootGroup.children.filter((o) => o.isInstancedMesh && o.name.startsWith('surround-tree-'));
  let sunk = true, sunkCount = 0;
  for (const mesh of treeMeshes) {
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) {
      const x = m[i * 16 + 12], y = m[i * 16 + 13], zM = -m[i * 16 + 14];
      if (Math.abs(y - (sloped.groundAt(x, zM) - 0.1)) > TOL) sunk = false;
      sunkCount += 1;
    }
  }
  ok(sunk && sunkCount > 0, `stylised hedgerow / field trees sit 0.1 m into the drawn ground on a slope (${treeMeshes.length} meshes, ${sunkCount} trees)`);
  sloped.dispose();
  // areaBounds helper: clamps into the nearest area rectangle (scene z = -zM) and reads that area's sampler.
  const bounds = new Map([
    ['A', { minX: 0, maxX: 40, minZ: -40, maxZ: 0, sampler: { sampleY: (x, z) => 1 + x + 100 * z } }],
    ['B', { minX: 40, maxX: 80, minZ: -40, maxZ: 0, sampler: { sampleY: (x, z) => 1000 + x + 100 * z } }],
  ]);
  const h = surroundBaseHeightFromAreaBounds(bounds);
  ok(h(-10, 20) === 1 + 0 + 2000 && h(95, -5) === 1000 + 80 + 0 && h(30, 50) === 1 + 30 + 4000, 'areaBounds helper clamps to the nearest area and reads its sampler');
  // With the areas, the helper reads the rack whose POLYGON is nearest (a triangle inside its rectangle's corner region).
  const tri = [{ areaId: 'A', polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 0, zm: 40 }] }, { areaId: 'B', polygon: [{ xm: 40, zm: 0 }, { xm: 80, zm: 0 }, { xm: 80, zm: 40 }, { xm: 40, zm: 40 }] }];
  const hp = surroundBaseHeightFromAreaBounds(bounds, tri);
  ok(hp(-10, 20) === 1 + 0 + 2000 && hp(36, 36) === 1000 + 40 + 3600 && hp(30, 2) === 1 + 30 + 200,
    'with the areas, the helper moves the point onto the nearest rack polygon and reads that rack\'s sampler');
  ok(surroundLayoutKey(frame.visibleAreas, slope) !== surroundLayoutKey(frame.visibleAreas, () => 0) && surroundLayoutKey(frame.visibleAreas, slope) === surroundLayoutKey(structuredClone(frame.visibleAreas), slope),
    'rebuild key changes with the stand edge heights, not with object identity');
  // Same footprint, non-planar change away from the old corner / centre probes: a 1 m bump at (20, 30) m.
  const bump = (x, z) => Math.exp(-((x - 20) ** 2 + (z - 30) ** 2) / 18);
  const oldProbes = [[0, 0], [80, 0], [80, 40], [0, 40], [40, 20]];
  ok(oldProbes.every(([x, z]) => bump(x, z) < 5e-4) && surroundLayoutKey(frame.visibleAreas, bump) !== surroundLayoutKey(frame.visibleAreas, () => 0),
    'rebuild key sees a same-footprint non-planar floor change that the four corners and centre would miss');
}

// ---- 4b. Scenery stands on the DRAWN ground triangles ---------------------------------------------------------------
{
  // An 80 x 40 m two-rack stand with production padded extents, on flat and sloped floors: every lane ribbon vertex is at or
  // above the drawn ground triangles (verges +0.02 m), including the coarse far field round X = -190 m.
  const areas = [engineLane('MA-W1', 0, 0, 40, 40), engineLane('MA-W2', 40, 0, 40, 40)];
  const layout = deriveSurroundLayout(areas);
  for (const [name, base] of [['flat', () => 0], ['sloped', (x, z) => 10 + 0.15 * x + 0.05 * z]]) {
    const layer = buildSurroundLayer(layout, assets, { baseHeightAt: base });
    const drawn = drawnGroundHeight(layer.resources().geometries[0]);
    const lane = layer.rootGroup.getObjectByName('surround-lane').geometry.attributes.position;
    let below = 0, worst = Infinity, farChecked = 0;
    for (let i = 0; i < lane.count; i++) {
      const x = lane.getX(i), zM = -lane.getZ(i), gap = lane.getY(i) - drawn(x, zM);
      worst = Math.min(worst, gap);
      if (gap < 0.02 - TOL) below += 1;
      if (x < -150) farChecked += 1;
    }
    ok(below === 0 && farChecked > 100, `${name}: all ${lane.count} lane vertices sit >= 0.02 m above the drawn ground triangles (lowest ${worst.toFixed(4)} m; ${farChecked} in the far field west of X = -150 m)`);
    const treeMeshes = layer.rootGroup.children.filter((o) => o.isInstancedMesh && o.name.startsWith('surround-tree-'));
    let off = 0, count = 0;
    for (const mesh of treeMeshes) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++, count++) if (Math.abs(m[i * 16 + 13] - (drawn(m[i * 16 + 12], -m[i * 16 + 14]) - 0.1)) > 1e-3) off += 1;
    }
    ok(off === 0 && count > 0 && !layer.rootGroup.children.some((o) => o.name.startsWith('surround-hedge')),
      `${name}: no hedge lump mesh; stylised trees sit 0.1 m into the drawn ground triangles (${treeMeshes.length} meshes, ${count} trees)`);
    layer.dispose();
  }
}

// ---- 5. Coexistence with the walking path / gravel road ---------------------------------------------------------------
const laneTrees = (id, x0) => [tree(id + '-0001', x0 + 8, 20), tree(id + '-0002', x0 + 6, 45), tree(id + '-0003', x0 + 9, 66)];
for (const [name, areas] of [['two 40 m racks', frame.visibleAreas],
  ['16 x 80 m lanes (padded extents)', [engineLane('MA-L1', 0, 0, 16, 80, laneTrees('MA-L1', 0)), engineLane('MA-L2', 16, 0, 16, 80, laneTrees('MA-L2', 16))]]]) {
  const rings = ringsOf(areas), ud = (x, z) => unionDistance(rings, x, z);
  const pr = derivePathsRoadLayout(areas);
  const rects = [...pathsRoadDrawnRects(pr), ...pr.patches.map((p) => p.rect)];
  ok(pr.road.available && pr.path.available && rects.length >= 10, `${name}: paths-road layout drawn (road ${pr.road.eligibleModules}, path ${pr.path.eligibleModules} modules, ${pr.patches.length} patches)`);
  const layout = deriveSurroundLayout(areas);
  ok(rects.every((r) => rectCorners(r).every((c) => ud(c.xM, c.zM) < 1e-6)), `${name}: every path / road / patch footprint lies inside the real rack polygons`);
  const layer = buildSurroundLayer(layout, assets);
  const points = [];
  for (const hh of layout.hedges) points.push(...surroundPlanOutline(hh, D.blobMaxRadius, 12), [hh.xM, hh.zM]);
  for (const t of layout.trees) for (let k = 0; k < 12; k++) points.push([t.xM + Math.cos(k * Math.PI / 6) * t.sx * D.treePlanRadius, t.zM + Math.sin(k * Math.PI / 6) * t.sx * D.treePlanRadius]);
  for (const c of layout.cattle) points.push([c.xM, c.zM]);
  points.push([layout.farm.xM, layout.farm.zM]);
  const lanePos = layer.rootGroup.getObjectByName('surround-lane').geometry.attributes.position;
  for (let i = 0; i < lanePos.count; i++) points.push([lanePos.getX(i), -lanePos.getZ(i)]);
  const touching = points.filter(([x, z]) => rects.some((r) => pointInRect({ ...r, halfAlong: r.halfAlong + 0.5, halfAcross: r.halfAcross + 0.5 }, x, z)));
  ok(touching.length === 0, `${name}: no surround point touches a path / road / patch footprint (+0.5 m) (${points.length} points checked)`);
  ok(points.every(([x, z]) => ud(x, z) >= D.innerClearanceM - TOL),
    `${name}: every surround object point is >= ${D.innerClearanceM} m outside the real rack polygons, so the stand floor layers (paths / road, deadwood, regeneration, rack strip, relief skin) are never covered in plan`);
  layer.dispose();
}

assets.dispose();
primitives.dispose();
console.log(`SURROUND-ISOLATION PASS: ${passed} assertions`);
