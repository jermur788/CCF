#!/usr/bin/env node
// U15 — Deterministic Node assertions for the Option 3 countryside surround LAYOUT (task multi-2d-view25d-option3-surround-v1):
// - creation: the same areas always give the same layout, ground vertices, painted ground map and instance matrices;
//   no layout without a usable area;
// - ring geometry: the footprint is the UNION of the displayed rack polygons (the engine's padded square extent is ignored
//   whenever a polygon exists; it is only a fallback); every perimeter hedge plant (its full plan outline) and every other
//   surround object stays outside the real polygons by the inner clearance, measured with independent geometry
//   (surround-test-helpers.mjs, which never imports surround.js);
// - continuous perimeter hedge: plants overlap all the way round (no gap, no gate) and stand on all four sides; every point of
//   the TRUE offset line round the polygon union (found independently) lies inside a plant; multi-species; the south
//   (camera-facing) side is the lower one;
// - production regression: 16 x 80 m Scots pine / Sitka lanes and an irregular stand, both with the engine's padded square
//   extents: the hedge follows the real union exterior everywhere (east side included), and the ground drop is the edge drop
//   just outside the real east edge (the padded square is not treated as stand interior);
// - no survey line and no corner pegs: no line objects, no peg / survey / gate objects, layout flags false;
// - orientation: North-up (zM -> scene -Z) and East-right (+X): lane south of the stand, ground UV and positions mapped so;
//   valley sides rise to the north and south;
// - input frame never mutated (deep compare, and deep-frozen inputs);
// - muted palette: every countryside colour is the softened source colour, greyer and nearer the mist than its source.
import assert from 'node:assert/strict';
import { InstancedMesh, Line, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  SURROUND_DIMENSIONS,
  SURROUND_HEDGE_SPECIES,
  SURROUND_MIST,
  SURROUND_PALETTE,
  SURROUND_SOFTEN,
  SURROUND_SOURCE_PALETTE,
  buildSurroundLayer,
  createSurroundAssets,
  deriveSurroundLayout,
  footprintSideOf,
  softenColour,
  surroundFootprintOf,
  surroundPlanOutline,
  surroundReliefAt,
} from '../../src/Ui/multi/map/view25d/surround.js';
import { engineArea, engineLane, exteriorSamples, insidePlant, offsetCurveSamples, ringsOf, unionDepth, unionDistance } from './surround-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const D = SURROUND_DIMENSIONS;
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
  polygon: P([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [],
  items: [{ treeId: id + '-T1', xM: x0 + 5, zM: z0 + 5, dbhCm: 30, heightM: 18, radiusM: 2, speciesId: 'sitka-spruce', status: 'Living' }] });
const twoRacks = () => [rectArea('MA-R1', 0), rectArea('MA-R2', 40)];
const pentagon = () => [{ areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 45 }, polygon: P([[0, 0], [40, 0], [40, 30], [20, 45], [0, 30]]), groundElevations: [], planted: [], items: [] }];
const offset = () => [rectArea('MA-O', 100, -50, 60)];
// Production-shaped Scots pine / Sitka preset lanes (16 x 80 m) with the engine's padded 82 m square extents.
const pineLanes = () => [engineLane('MA-L1', 0, 0, 16, 80), engineLane('MA-L2', 16, 0, 16, 80)];
// The mixed fixture's 20 x 48 m lanes (three, padded 50 m extents).
const mixedLanes = () => [engineLane('MA-M1', 0, 0, 20, 48), engineLane('MA-M2', 20, 0, 20, 48), engineLane('MA-M3', 40, 0, 20, 48)];
// Irregular stand: lanes of different length (a concave step) and a trapezoid with sloped edges, all with padded extents.
const irregular = () => [engineLane('MA-I1', 0, 0, 16, 80), engineLane('MA-I2', 16, 0, 16, 56), engineArea('MA-I3', [[32, 0], [52, 0], [60, 40], [32, 64]])];
const FIXTURES = [['two racks', twoRacks], ['pentagon', pentagon], ['offset single area', offset], ['16 x 80 m pine lanes', pineLanes],
  ['three 20 x 48 m lanes', mixedLanes], ['irregular stand', irregular]];
const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
const json = (layout) => JSON.stringify(layout); // functions (painter helpers) are omitted

// ---- 1. Creation and determinism --------------------------------------------------------------------------------------
const assets = createSurroundAssets();
for (const [name, make] of FIXTURES) {
  const a = deriveSurroundLayout(make()), b = deriveSurroundLayout(make());
  ok(a.available === true && a.displayOnly === true && a.presentationOnly === true, `${name}: layout available and flagged presentation only`);
  ok(json(a) === json(b), `${name}: layout is deterministic (${a.hedges.length} hedge plants, ${a.trees.length} trees, identical JSON)`);
}
{
  const la = deriveSurroundLayout(twoRacks()), lb = deriveSurroundLayout(twoRacks());
  const A = buildSurroundLayer(la, assets), B = buildSurroundLayer(lb, assets);
  const ga = A.resources().geometries[0].attributes.position.array, gb = B.resources().geometries[0].attributes.position.array;
  ok(ga.length > 0 && ga.every((v, i) => v === gb[i]), `ground vertices identical across builds (${ga.length / 3} vertices)`);
  const ta = A.resources().textures[0].image.data, tb = B.resources().textures[0].image.data;
  ok(ta.length === D.textureSize * D.textureSize * 4 && ta.every((v, i) => v === tb[i]), `painted ground map identical across builds (${D.textureSize} x ${D.textureSize})`);
  const ma = A.resources().instancedMeshes, mb = B.resources().instancedMeshes;
  ok(ma.length === mb.length && ma.every((m, k) => m.name === mb[k].name && m.count === mb[k].count && m.instanceMatrix.array.every((v, i) => v === mb[k].instanceMatrix.array[i])),
    `instance matrices identical across builds (${ma.length} instanced meshes)`);
  A.dispose(); B.dispose();
}
for (const bad of [[], null, [{ areaId: 'X' }], [{ areaId: 'Y', polygon: [] }]]) {
  const l = deriveSurroundLayout(bad);
  ok(l.available === false && typeof l.reason === 'string', `no usable area -> no layout (${JSON.stringify(bad)}: ${l.reason})`);
  const layer = buildSurroundLayer(l, assets);
  ok(layer.summary.available === false && layer.rootGroup.children.length === 0, 'unavailable layout builds an empty, harmless layer');
  layer.dispose();
}

// ---- 2. Ring geometry outside the stand -------------------------------------------------------------------------------
{
  const fp = surroundFootprintOf(twoRacks());
  ok(fp.minXM === 0 && fp.maxXM === 80 && fp.minZM === 0 && fp.maxZM === 40 && fp.source === 'polygons' && fp.outlines.length === 2,
    'footprint = the two rack polygons (bounding rectangle 0..80 x 0..40, source polygons)');
  ok(Math.abs(fp.boundaryM - 240) < 1e-9 && fp.boundary.length === 6, `outside boundary drops the shared edge between the racks (${fp.boundaryM} m in ${fp.boundary.length} segments)`);
  const fpP = surroundFootprintOf(pentagon());
  ok(fpP.maxXM === 40 && fpP.maxZM === 45, 'the square extent is ignored when a polygon exists (pentagon: 40 wide, not the 45 m extent)');
  const fpL = surroundFootprintOf(pineLanes());
  ok(fpL.minXM === 0 && fpL.maxXM === 32 && fpL.minZM === 0 && fpL.maxZM === 80 && Math.abs(fpL.boundaryM - 224) < 1e-9,
    `16 x 80 m lanes: footprint ends at the real east edge X = 32 m, not the padded extent's X = ${pineLanes()[1].extent.minXM + pineLanes()[1].extent.sideM} m`);
  const fpE = surroundFootprintOf([{ areaId: 'NO-POLY', extent: { minXM: 10, minZM: 5, sideM: 30 } }]);
  ok(fpE && fpE.source === 'extent fallback' && fpE.minXM === 10 && fpE.maxXM === 40 && fpE.maxZM === 35, 'an area without a polygon falls back to its extent square');
  const fpM = surroundFootprintOf([pineLanes()[0], { areaId: 'NO-POLY', extent: { minXM: 16, minZM: 0, sideM: 16 } }]);
  ok(fpM.source === 'polygons + extent fallback' && fpM.maxXM === 32 && fpM.maxZM === 80, 'polygon areas and extent-only areas combine (fallback used only for the area without a polygon)');
  ok(surroundFootprintOf([{ areaId: 'TINY', polygon: P([[0, 0], [0.2, 0], [0.2, 0.2]]) }]) === null, 'a footprint smaller than 0.5 m is not framed');
}
for (const [name, make] of FIXTURES) {
  const areas = make(), rings = ringsOf(areas);
  const ud = (x, z) => unionDistance(rings, x, z);
  const l = deriveSurroundLayout(areas);
  const perim = l.hedges.filter((h) => h.group === 'perimeter');
  let worst = Infinity;
  for (const h of l.hedges) for (const [x, z] of surroundPlanOutline(h, D.blobMaxRadius, 24)) worst = Math.min(worst, ud(x, z));
  ok(worst >= D.innerClearanceM, `${name}: every hedge plant outline stays >= ${D.innerClearanceM} m outside the real polygons (closest ${worst.toFixed(3)} m)`);
  const centreOff = perim.map((h) => ud(h.xM, h.zM));
  ok(centreOff.every((d) => Math.abs(d - D.hedgeOffsetM) <= 0.22), `${name}: perimeter plant centres within 0.22 m of the ${D.hedgeOffsetM} m line round the real polygons (${Math.min(...centreOff).toFixed(2)}..${Math.max(...centreOff).toFixed(2)} m)`);
  const lineOff = l.perimeter.lines.flat().map(([x, z]) => ud(x, z));
  ok(lineOff.every((d) => Math.abs(d - D.hedgeOffsetM) < 1e-6), `${name}: every hedge line point is exactly ${D.hedgeOffsetM} m from the real polygons (${lineOff.length} points, ${l.perimeter.loops} loop)`);
  let worstTree = Infinity;
  for (const t of l.trees) worstTree = Math.min(worstTree, ud(t.xM, t.zM) - t.sx * D.treePlanRadius);
  ok(worstTree >= D.innerClearanceM - 1e-9, `${name}: every tree crown stays >= ${D.innerClearanceM} m outside the real polygons (closest ${worstTree.toFixed(3)} m)`);
  const laneGap = Math.min(...l.lane.line.map(([x, z]) => ud(x, z))) - l.lane.halfWidthM;
  ok(laneGap >= D.innerClearanceM, `${name}: the lane verge stays outside the stand (${laneGap.toFixed(2)} m clear)`);
  const animals = l.cattle.map((c) => ud(c.xM, c.zM) - 1.3);
  ok(animals.every((d) => d >= D.innerClearanceM) && ud(l.farm.xM, l.farm.zM) > 50, `${name}: cattle and farmstead outside the stand`);
}

// ---- 3. Continuous perimeter hedge on all four sides ------------------------------------------------------------------
for (const [name, make] of FIXTURES) {
  const areas = make(), rings = ringsOf(areas);
  const l = deriveSurroundLayout(areas);
  const fp = l.footprint;
  const perim = l.hedges.filter((h) => h.group === 'perimeter');
  const minR = 1 - 0.16; // smallest radius of the unit hedge lump
  let maxGapRatio = 0;
  for (let i = 0; i < perim.length; i++) {
    const a = perim[i], b = perim[(i + 1) % perim.length];
    if (a.loop !== b.loop) continue;
    const reach = (a.sz + b.sz) * minR;
    maxGapRatio = Math.max(maxGapRatio, Math.hypot(a.xM - b.xM, a.zM - b.zM) / reach);
  }
  ok(maxGapRatio < 1, `${name}: neighbouring perimeter plants always overlap, closing the loop (worst spacing ${(maxGapRatio * 100).toFixed(0)}% of their reach)`);
  // Every point of the TRUE hedge line (the line 2.8 m outside the real polygon union, found independently every 0.25 m,
  // straight runs, rounded joins and inner corners alike) lies inside at least one plant (smallest-radius ellipse).
  const samples = offsetCurveSamples(rings, D.hedgeOffsetM, 0.25);
  const uncovered = samples.filter(([x, z]) => !perim.some((h) => insidePlant(h, x, z, minR)));
  ok(samples.length > 400 && uncovered.length === 0, `${name}: all ${samples.length} independently sampled points of the hedge line round the real polygons are inside a hedge plant (no gap, no gate)`);
  // Plants on every side, in proportion to the real outside edge facing that side.
  const facing = { north: 0, south: 0, east: 0, west: 0 };
  for (const s of exteriorSamples(rings)) facing[Math.abs(s.nz) >= Math.abs(s.nx) ? (s.nz < 0 ? 'south' : 'north') : (s.nx > 0 ? 'east' : 'west')] += s.len;
  const sides = l.perimeter.sides;
  ok(['north', 'south', 'east', 'west'].every((k) => sides[k] >= Math.floor(0.8 * facing[k] / D.hedgeSpacingM) - 3),
    `${name}: plants on every side (N ${sides.north}, S ${sides.south}, E ${sides.east}, W ${sides.west}, corners ${sides.corner}) for real edges N ${facing.north.toFixed(0)} / S ${facing.south.toFixed(0)} / E ${facing.east.toFixed(0)} / W ${facing.west.toFixed(0)} m`);
  ok(l.perimeter.continuous === true && l.perimeter.gate === false, `${name}: perimeter flagged continuous, no gate`);
  const used = new Set(perim.map((h) => h.species));
  ok(used.size >= 3 && [...used].every((s) => SURROUND_HEDGE_SPECIES.includes(s)), `${name}: multi-species hedge (${[...used].join(', ')})`);
  const meanH = (side) => { const p = perim.filter((h) => h.side === side); return p.reduce((t, h) => t + h.sy, 0) / p.length; };
  ok(meanH('south') < meanH('north') && meanH('south') < meanH('east') && meanH('south') < meanH('west'),
    `${name}: camera-facing south hedge is the lowest (south ${meanH('south').toFixed(2)} vs north ${meanH('north').toFixed(2)})`);
  ok(l.trees.filter((t) => t.kind === 'standard').every((t) => footprintSideOf(fp, t.xM, t.zM) !== 'south' && t.zM >= fp.minZM),
    `${name}: no hedgerow standard on the south side`);
}

// ---- 4. No survey line, no corner pegs --------------------------------------------------------------------------------
{
  const l = deriveSurroundLayout(twoRacks());
  ok(l.perimeter.surveyLine === false && l.perimeter.cornerPegs === false, 'layout: no survey line and no corner pegs');
  const layer = buildSurroundLayer(l, assets);
  const objs = [];
  layer.rootGroup.traverse((o) => objs.push(o));
  ok(!objs.some((o) => o instanceof Line || o.isLine || o.isLineSegments || o.isLineLoop || o.isPoints), `built layer has no line or point objects (${objs.length} objects)`);
  ok(!objs.some((o) => /survey|peg|boundary|gate/i.test(o.name)), 'built layer has no survey / peg / boundary / gate object');
  ok(layer.summary.perimeterHedge.surveyLine === false && layer.summary.perimeterHedge.cornerPegs === false, 'summary: no survey line and no corner pegs');
  // Nothing of the surround stands at any rack polygon corner (where pegs would be).
  const corners = ringsOf(twoRacks()).flat();
  const nearCorner = l.hedges.concat(l.trees).filter((h) => corners.some(([x, z]) => Math.hypot(h.xM - x, h.zM - z) < D.innerClearanceM));
  ok(nearCorner.length === 0, `no object stands on a rack polygon corner (${corners.length} corners)`);
  // A vertical ray straight through a woodland-edge hedgerow tree (hedge lumps are no longer drawn): the stock InstancedMesh
  // routine hits it, the layer's own does not.
  const edgeTree = l.trees.find((t) => t.kind === 'standard');
  layer.rootGroup.updateMatrixWorld(true);
  const rc = new Raycaster(new Vector3(edgeTree.xM, 100, -edgeTree.zM), new Vector3(0, -1, 0));
  const stock = [];
  layer.rootGroup.traverse((o) => { if (o.isInstancedMesh) InstancedMesh.prototype.raycast.call(o, rc, stock); });
  ok(stock.length > 0 && rc.intersectObject(layer.rootGroup, true).length === 0,
    `surround objects are never raycast targets (a ray through a woodland-edge ${edgeTree.model} tree: ${stock.length} geometric hits, 0 reported)`);
  layer.dispose();
}

// ---- 5. Orientation: North-up (zM -> -Z), East-right (+X) ---------------------------------------------------------------
{
  const l = deriveSurroundLayout(twoRacks());
  const fp = l.footprint;
  const span = l.lane.line.filter(([x]) => x >= fp.minXM && x <= fp.maxXM);
  ok(span.length > 0 && span.every(([, z]) => Math.abs(z - (fp.minZM - D.laneOffsetM)) < 1e-9), `lane runs ${D.laneOffsetM} m SOUTH of the stand (world zM below minZM)`);
  const east = l.lane.line[l.lane.line.length - 1], west = l.lane.line[0];
  ok(east[0] > west[0] && east[1] > fp.minZM && west[1] < fp.minZM - D.laneOffsetM, 'lane: east end bends north up the valley, west end south (as the mockup)');
  ok(l.farm.xM > fp.maxXM && l.cattle.every((c) => c.xM > fp.maxXM), 'farmstead and cattle lie EAST of the stand (+X)');
  ok(l.stream.every(([, z]) => z < fp.minZM - 30), 'stream lies south of the stand');
  const far = (zSign) => { let t = 0, n = 0; for (let x = -200; x <= 280; x += 20) { t += surroundReliefAt(l, x, zSign > 0 ? fp.maxZM + 330 : fp.minZM - 330); n += 1; } return t / n; };
  ok(far(1) > 12 && far(-1) > 6 && far(1) > far(-1), `valley sides rise to the north (${far(1).toFixed(1)} m) and less to the south (${far(-1).toFixed(1)} m)`);
  ok([[fp.minXM - 5, fp.cxM], [fp.maxXM + 20, fp.minZM - 20]].every(([x, z]) => surroundReliefAt(l, x, z) === 0), 'flat beside the stand (no relief within 30 m)');
  const layer = buildSurroundLayer(l, assets);
  const g = layer.resources().geometries[0], pos = g.attributes.position, uv = g.attributes.uv;
  let checked = 0, bad = 0;
  for (let i = 0; i < pos.count; i += 37) {
    const x = pos.getX(i), zM = -pos.getZ(i);
    const u = (x - l.extent.minXM) / (l.extent.maxXM - l.extent.minXM), v = (zM - l.extent.minZM) / (l.extent.maxZM - l.extent.minZM);
    if (Math.abs(uv.getX(i) - u) > 1e-5 || Math.abs(uv.getY(i) - v) > 1e-5) bad += 1;
    checked += 1;
  }
  ok(bad === 0, `ground: scene z = -zM and UV v grows to the north, u to the east (${checked} vertices)`);
  const laneGeo = layer.rootGroup.getObjectByName('surround-lane').geometry.attributes.position;
  let southOk = true;
  for (let i = 0; i < laneGeo.count; i++) { const x = laneGeo.getX(i); if (x >= fp.minXM && x <= fp.maxXM && !(laneGeo.getZ(i) > -fp.minZM)) southOk = false; }
  ok(southOk, 'lane mesh beside the stand lies at scene +Z (south, towards the default camera)');
  // The north hedge has its plants at scene z < -maxZ (north = -Z).
  const hedgeNorth = l.hedges.filter((h) => h.group === 'perimeter' && h.side === 'north');
  ok(hedgeNorth.every((h) => -h.zM < -fp.maxZM), 'north perimeter plants map to scene -Z');
  // Painted map: row 0 is the south edge of the extent; the lane verge colour sits at the lane's row south of the stand.
  const tex = layer.resources().textures[0], data = tex.image.data, size = tex.image.width;
  const row = (zM) => Math.floor((zM - l.extent.minZM) / (l.extent.maxZM - l.extent.minZM) * size);
  const col = Math.floor((fp.cxM - l.extent.minXM) / (l.extent.maxXM - l.extent.minXM) * size);
  const at = (r) => { const o = (r * size + col) * 4; return [data[o], data[o + 1], data[o + 2]]; };
  const lanePx = at(row(fp.minZM - D.laneOffsetM)), mirror = at(row(fp.maxZM + D.laneOffsetM));
  const verge = [(SURROUND_PALETTE.verge >> 16) & 255, (SURROUND_PALETTE.verge >> 8) & 255, SURROUND_PALETTE.verge & 255];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  ok(dist(lanePx, verge) < dist(mirror, verge), `ground map is north-up: lane verge colour at the south row (${dist(lanePx, verge).toFixed(0)} vs ${dist(mirror, verge).toFixed(0)} at the mirrored north row)`);
  layer.dispose();
}

// ---- 6. Input never mutated ------------------------------------------------------------------------------------------
{
  const areas = twoRacks();
  const before = structuredClone(areas);
  const l = deriveSurroundLayout(areas);
  const layer = buildSurroundLayer(l, assets, { baseHeightAt: (x, z) => 2 + 0.01 * x + 0.02 * z });
  assert.deepStrictEqual(areas, before);
  ok(true, 'derive + build leave the areas deep-equal to their copy');
  const frozen = deepFreeze(twoRacks());
  const lf = deriveSurroundLayout(frozen);
  ok(json(lf) === json(l), 'deep-frozen areas give the same layout (no write attempted)');
  const frame = deepFreeze({ areaId: 'MA-R1', sceneRevision: 3, visibleAreas: twoRacks(), counts: { living: 2 } });
  const frameCopy = structuredClone(frame);
  buildSurroundLayer(deriveSurroundLayout(frame.visibleAreas), assets).dispose();
  assert.deepStrictEqual(structuredClone(frame), frameCopy);
  ok(true, 'a frozen MapFrame-shaped object is unchanged after a surround build');
  layer.dispose();
}

// ---- 7. Muted palette -----------------------------------------------------------------------------------------------
{
  const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const sat = (hex) => { const c = rgb(hex).map((v) => v / 255), mx = Math.max(...c), mn = Math.min(...c); return mx === 0 ? 0 : (mx - mn) / mx; };
  const toMist = (hex) => { const a = rgb(hex), m = rgb(SURROUND_PALETTE.mist); return Math.hypot(a[0] - m[0], a[1] - m[1], a[2] - m[2]); };
  ok(SURROUND_SOFTEN.towardsMist > 0 && SURROUND_SOFTEN.desaturate > 0 && Object.isFrozen(SURROUND_PALETTE) && Object.isFrozen(SURROUND_DIMENSIONS) && Object.isFrozen(SURROUND_MIST),
    'palette, dimensions and mist constants are frozen; softening is on');
  const keys = Object.keys(SURROUND_SOURCE_PALETTE).filter((k) => k !== 'mist');
  ok(keys.every((k) => SURROUND_PALETTE[k] === softenColour(SURROUND_SOURCE_PALETTE[k])), `every drawn colour is the softened source colour (${keys.length} colours)`);
  ok(keys.every((k) => sat(SURROUND_PALETTE[k]) <= sat(SURROUND_SOURCE_PALETTE[k]) + 1e-9), 'every drawn colour is no more saturated than its source');
  ok(keys.every((k) => toMist(SURROUND_PALETTE[k]) < toMist(SURROUND_SOURCE_PALETTE[k])), 'every drawn colour is nearer the mist than its source');
  ok(SURROUND_PALETTE.mist === SURROUND_SOURCE_PALETTE.mist && SURROUND_PALETTE.mist === 0xe9eef0, 'mist kept exact (warm pale sunny-day horizon haze #e9eef0)');
  ok(SURROUND_MIST.hazeStartM >= 25 && SURROUND_MIST.hazeEndM <= 110 && SURROUND_MIST.fullM <= 200 && SURROUND_MIST.fullM < SURROUND_DIMENSIONS.reachM,
    `closer summer aerial haze keeps stand crisp (start ${SURROUND_MIST.hazeStartM} m), softens after 1-2 fields (end ${SURROUND_MIST.hazeEndM} m, full ${SURROUND_MIST.fullM} m) before ground reach ${SURROUND_DIMENSIONS.reachM} m`);
  // The farmland is calmer than the managed stand: mean saturation of the field colours is below the Sitka crown mid tone.
  const fields = ['pasture0', 'pasture1', 'pasture2', 'pasture3', 'hay', 'rushy', 'barley', 'rough', 'edge'];
  const meanSat = fields.reduce((t, k) => t + sat(SURROUND_PALETTE[k]), 0) / fields.length;
  ok(meanSat < sat(0x2b5a43), `field colours (mean saturation ${meanSat.toFixed(3)}) are calmer than the live Sitka crown mid tone 0x2b5a43 (${sat(0x2b5a43).toFixed(3)})`);
}

// ---- 8. Production regression: padded engine extents never move the hedge off the real exterior ----------------------
for (const [name, make, eastX] of [['16 x 80 m pine lanes', pineLanes, 32], ['three 20 x 48 m lanes', mixedLanes, 60], ['irregular stand', irregular, 60]]) {
  const areas = make(), rings = ringsOf(areas);
  const ud = (x, z) => unionDistance(rings, x, z);
  const padded = areas.map((a) => a.extent.minXM + a.extent.sideM);
  ok(Math.max(...padded) > eastX + 15, `${name}: fixture carries the engine's padded square extents (east edge of the extents ${Math.max(...padded)} m vs real ${eastX} m)`);
  const l = deriveSurroundLayout(areas);
  const perim = l.hedges.filter((h) => h.group === 'perimeter');
  // No hedge plant anywhere is further from the real union exterior than the intended band.
  const far = perim.filter((h) => ud(h.xM, h.zM) > D.hedgeOffsetM + 0.22);
  ok(far.length === 0 && Math.max(...perim.map((h) => h.xM)) <= eastX + D.hedgeOffsetM + 0.22,
    `${name}: no perimeter plant is more than ${D.hedgeOffsetM + 0.22} m from the real polygons; easternmost plant ${Math.max(...perim.map((h) => h.xM)).toFixed(2)} m (real edge ${eastX} m)`);
  // Every piece of the real outside edge (east side included) has hedge right beside it.
  const ext = exteriorSamples(rings, 0.5);
  let worstGap = 0, worstAt = null;
  for (const s of ext) {
    const d = Math.min(...perim.map((h) => Math.hypot(h.xM - s.x, h.zM - s.z)));
    if (d > worstGap) { worstGap = d; worstAt = s; }
  }
  const limit = D.hedgeOffsetM * Math.SQRT2 + 0.5; // the furthest case is a concave corner's inner join
  ok(worstGap <= limit, `${name}: every point of the real outside edge (${ext.length} samples) has a hedge plant within ${worstGap.toFixed(2)} m (limit ${limit.toFixed(2)} m; worst at ${worstAt.x.toFixed(1)}, ${worstAt.z.toFixed(1)})`);
  if (name !== 'irregular stand') { // (the irregular stand's east-most point is a vertex, not a straight east edge)
    const eastEdge = ext.filter((s) => s.nx > 0.99 && Math.abs(s.x - eastX) < 1e-9);
    const east = perim.filter((h) => h.side === 'east');
    ok(eastEdge.length > 20 && east.length > 20 && east.every((h) => Math.abs(h.xM - (eastX + D.hedgeOffsetM)) <= 0.22),
      `${name}: east hedge runs ${D.hedgeOffsetM} m outside the real east edge X = ${eastX} m (${east.length} plants)`);
  }

  // Ground drop on the contour: flat stand at 0, so the drawn ground near the stand is exactly minus the drop.
  const layer = buildSurroundLayer(l, assets);
  const pos = layer.resources().geometries[0].attributes.position;
  const ext25 = exteriorSamples(rings, 0.25);
  let outsideN = 0, edgeN = 0, deepN = 0, rampN = 0, bad = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), zM = -pos.getZ(i), y = pos.getY(i), d = ud(x, zM);
    if (d > 25) continue;
    if (d > 1e-9) { outsideN += 1; if (Math.abs(y + D.groundDropEdgeM) > 1e-4) bad.push(['outside', x, zM, y]); continue; }
    const depth = unionDepth(rings, ext25, x, zM);
    if (depth < 1e-6) { edgeN += 1; if (Math.abs(y + D.groundDropEdgeM) > 1e-4) bad.push(['edge', x, zM, y]); continue; }
    if (y > -D.groundDropEdgeM + 1e-4) bad.push(['inside shallower than the edge drop', x, zM, y]);
    if (depth >= D.groundDropRampM + 0.2) { deepN += 1; if (Math.abs(y + D.groundDropInsideM) > 1e-4) bad.push(['deep', x, zM, y]); } else rampN += 1;
  }
  ok(bad.length === 0 && outsideN > 200 && edgeN > 20 && deepN > 50,
    `${name}: ground ${D.groundDropEdgeM} m down on and outside the real exterior, easing to ${D.groundDropInsideM} m inside (${outsideN} outside / ${edgeN} edge / ${rampN} ramp / ${deepN} deep vertices)${bad.length ? ' FIRST BAD ' + JSON.stringify(bad[0]) : ''}`);
  const beyondEast = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), zM = -pos.getZ(i); if (x > eastX + 0.5 && x < Math.min(Math.max(...padded), eastX + 25) && zM > 5 && zM < 40) beyondEast.push(pos.getY(i)); }
  ok(beyondEast.length > 50 && beyondEast.every((y) => Math.abs(y + D.groundDropEdgeM) < 1e-4),
    `${name}: inside the padded extent but beyond the real east edge (to 25 m, before the valley relief) the ground is countryside (edge drop), not stand interior (${beyondEast.length} vertices)`);
  layer.dispose();
}

assets.dispose();
console.log(`SURROUND-LAYOUT PASS: ${passed} assertions`);
