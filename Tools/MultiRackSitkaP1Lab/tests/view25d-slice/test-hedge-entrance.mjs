#!/usr/bin/env node
// U20 — woodland entrance in the perimeter hedge (task view25d-playtest-fixes-20261205).
// Deterministic Node assertions on surround.js with options.entrance (the central rack line the stand build derived):
// - one opening, centred on the hedge line exactly where the outside access road crosses it, on the rack line;
// - clear width 4.5-5.5 m measured independently from every remaining plant's plan outline; zero hedge stems (plant
//   centres) and zero plant outline points inside the opening;
// - tidy rounded ends: one round plant (equal plan half-axes) closing each side, outline touching the opening edge, no
//   taller than the hedge it ends;
// - the rest of the hedge stays closed: every independently sampled point of the hedge line outside the opening is inside a
//   plant; no gate, peg, survey or line objects; the road runs from the lane through the opening to the rack end;
// - north-south racks get a straight road, an east-west rack (plots stacked north-south) an L via the outside; lane hedges /
//   trees on the road are cleared; without options.entrance the hedge is exactly the continuous Option 3 hedge.
import assert from 'node:assert/strict';
import { Line } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { SURROUND_DIMENSIONS, SURROUND_ENTRANCE, buildSurroundLayer, createSurroundAssets, deriveSurroundLayout, surroundPlanOutline } from '../../src/Ui/multi/map/view25d/surround.js';
import { insidePlant, offsetCurveSamples, ringsOf, unionDistance } from './surround-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const D = SURROUND_DIMENSIONS, E = SURROUND_ENTRANCE;
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rect = (id, x0, z0, w, l) => ({ areaId: id, polygon: P([[x0, z0], [x0 + w, z0], [x0 + w, z0 + l], [x0, z0 + l]]), groundElevations: [], planted: [], items: [] });
const CASES = [
  ['two 16 x 80 m lanes (north-south rack)', [rect('L1', 0, 0, 16, 80), rect('L2', 16, 0, 16, 80)], { rackStart: { xM: 16, zM: 80 }, rackEnd: { xM: 16, zM: 0 } }, 'straight'],
  ['two 40 x 40 m racks (north-south rack)', [rect('R1', 0, 0, 40, 40), rect('R2', 40, 0, 40, 40)], { rackStart: { xM: 40, zM: 0 }, rackEnd: { xM: 40, zM: 40 } }, 'straight'],
  ['MA-1 plots stacked north-south (east-west rack)', [rect('A', 0, 0, 40, 20), rect('B', 0, 20, 40, 20)], { rackStart: { xM: 0, zM: 20 }, rackEnd: { xM: 40, zM: 20 } }, 'L'],
];

const assets = createSurroundAssets();
for (const [name, areas, spec, shape] of CASES) {
  const l = deriveSurroundLayout(areas, undefined, { entrance: spec });
  const e = l.perimeter.entrance;
  const rings = ringsOf(areas);
  const perim = l.hedges.filter((h) => h.group === 'perimeter');
  const ax = e.axis, n = { x: -ax.z, z: ax.x };
  const end = e.rackEnd;
  const across = (x, z) => (x - end.xM) * n.x + (z - end.zM) * n.z;
  const along = (x, z) => (x - e.centre.xM) * ax.x + (z - e.centre.zM) * ax.z;
  // 1. Placement on the hedge line, in line with the rack.
  const rackDir = { x: spec.rackEnd.xM - spec.rackStart.xM, z: spec.rackEnd.zM - spec.rackStart.zM };
  const rl = Math.hypot(rackDir.x, rackDir.z);
  ok(e.available && Math.abs(unionDistance(rings, e.centre.xM, e.centre.zM) - D.hedgeOffsetM) < 1e-6 && Math.abs(across(e.centre.xM, e.centre.zM)) < 1e-6 &&
    Math.abs(Math.abs(ax.x * rackDir.x + ax.z * rackDir.z) / rl - 1) < 1e-6 && l.perimeter.continuous === false && l.perimeter.gate === false,
    `${name}: one entrance centred on the ${D.hedgeOffsetM} m hedge line at (${e.centre.xM}, ${e.centre.zM}), on the rack line`);
  // 2. Clear width measured independently from every remaining plant outline (64-point ellipses) near the opening.
  let minLeft = Infinity, minRight = Infinity, outlinePtsInside = 0;
  for (const p of perim) for (const [x, z] of surroundPlanOutline(p, D.blobMaxRadius, 64)) {
    if (Math.abs(along(x, z)) > E.bandM) continue;
    const a = across(x, z);
    if (a < 0) minRight = Math.min(minRight, -a); else minLeft = Math.min(minLeft, a);
    if (Math.abs(a) < 4.5 / 2) outlinePtsInside += 1; // no lump, even at its largest bulge, reaches the 4.5 m minimum opening
  }
  const clear = minLeft + minRight;
  // The same measure at the smallest lump radius (1 - lumpiness): the widest the opening can look.
  const minR = 2 - D.blobMaxRadius;
  let wl = Infinity, wr = Infinity;
  for (const p of perim) for (const [x, z] of surroundPlanOutline(p, minR, 64)) {
    if (Math.abs(along(x, z)) > E.bandM) continue;
    const a = across(x, z);
    if (a < 0) wr = Math.min(wr, -a); else wl = Math.min(wl, a);
  }
  const clearMax = wl + wr;
  ok(clear >= 4.5 && clearMax <= 5.5 && Math.abs(clear - e.clearWidthM) < 2e-3 && Math.abs(clearMax - e.clearWidthMaxM) < 2e-3 && Math.abs(e.clearWidthNominalM - E.clearWidthM) < 2e-3,
    `${name}: clear width ${clear.toFixed(3)} m at the largest hedge bulges .. ${clearMax.toFixed(3)} m at the smallest (independent measure; nominal ${e.clearWidthNominalM} m), all within 4.5-5.5 m`);
  const stemsInside = perim.filter((p) => Math.abs(across(p.xM, p.zM)) < clearMax / 2 && Math.abs(along(p.xM, p.zM)) < E.bandM).length;
  ok(stemsInside === 0 && outlinePtsInside === 0 && e.stemsInside === 0, `${name}: zero hedge stems inside the opening and no plant outline (largest bulge) inside the 4.5 m minimum clear width`);
  // 3. Rounded ends.
  const caps = perim.filter((p) => p.entranceEnd);
  const neighbourH = perim.filter((p) => !p.entranceEnd && Math.abs(along(p.xM, p.zM)) < E.bandM && Math.abs(across(p.xM, p.zM)) < 8).map((p) => p.sy);
  ok(caps.length === 2 && caps.every((c) => c.sx === c.sz) && e.roundedEnds === true &&
    caps.every((c) => Math.abs(Math.min(...surroundPlanOutline(c, 1, 64).map(([x, z]) => Math.abs(across(x, z)))) - E.clearWidthM / 2) < 1e-3) &&
    caps.every((c) => c.sy <= Math.max(...neighbourH) + 1e-9) && Math.sign(across(caps[0].xM, caps[0].zM)) !== Math.sign(across(caps[1].xM, caps[1].zM)),
    `${name}: tidy rounded ends: one round plant each side (nominal radius ${E.endCapScale.toFixed(2)} m), nominal outline touching the opening edge, trimmed no taller than the hedge`);
  // 4. The rest of the hedge stays closed.
  const samples = offsetCurveSamples(rings, D.hedgeOffsetM, 0.25);
  const outsideOpening = samples.filter(([x, z]) => !(Math.abs(across(x, z)) < clearMax / 2 + 1e-6 && Math.abs(along(x, z)) < E.bandM));
  const uncovered = outsideOpening.filter(([x, z]) => !perim.some((h) => insidePlant(h, x, z, 1 - 0.16)));
  ok(outsideOpening.length > 300 && uncovered.length === 0, `${name}: all ${outsideOpening.length} sampled hedge-line points outside the opening are inside a plant (one opening only)`);
  // 5. Road: lane -> opening -> rack end, in line with the rack where it meets the woodland.
  const road = l.accessRoad;
  const last = road.line[road.line.length - 1], prev = road.line[road.line.length - 2];
  ok(road.shape === shape && Math.abs(last[0] - end.xM) < 1e-9 && Math.abs(last[1] - end.zM) < 1e-9 &&
    Math.abs(Math.abs(((last[0] - prev[0]) * ax.x + (last[1] - prev[1]) * ax.z) / Math.hypot(last[0] - prev[0], last[1] - prev[1])) - 1) < 1e-9 &&
    road.widthM < clear && Math.abs(road.line[0][1] - l.laneZ(road.line[0][0])) < 0.3,
    `${name}: ${road.shape} gravel road (${road.widthM} m wide, ${road.lengthM.toFixed(1)} m) from the farm lane through the opening to the rack end, its last leg along the rack line`);
  const onRoad = (x, z) => { for (let i = 0; i < road.line.length - 1; i++) { const a = road.line[i], b = road.line[i + 1]; const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < road.widthM / 2) return true; } return false; };
  ok(l.hedges.filter((h) => h.group !== 'perimeter').every((h) => !surroundPlanOutline(h, D.blobMaxRadius).some(([x, z]) => onRoad(x, z))) && l.trees.every((t) => !onRoad(t.xM, t.zM)),
    `${name}: no lane / field hedge plant over the road and no tree on it`);
  // 6. Built layer: no gate / peg / survey / line objects; the access road is present.
  const layer = buildSurroundLayer(l, assets, {});
  const objs = [];
  layer.rootGroup.traverse((o) => objs.push(o));
  ok(!objs.some((o) => o instanceof Line || o.isLine || o.isLineSegments || o.isPoints || /gate|peg|survey/i.test(o.name)) &&
    objs.some((o) => o.name === 'surround-access-road') && layer.summary.perimeterHedge.entrance.available && layer.summary.accessRoad.drawn,
    `${name}: built layer has the access road, no gate / peg / survey / line object`);
  layer.dispose();
}

// 7. Without an entrance the Option 3 hedge is unchanged (continuous, no road).
{
  const areas = CASES[0][1];
  const plain = deriveSurroundLayout(areas), again = deriveSurroundLayout(areas, undefined, {});
  ok(plain.perimeter.continuous === true && plain.perimeter.entrance === null && plain.accessRoad === null &&
    JSON.stringify(plain.hedges) === JSON.stringify(again.hedges) && plain.hedges.every((h) => !h.entranceEnd),
    'without options.entrance the perimeter hedge is the unchanged continuous Option 3 hedge and there is no access road');
  const bad = deriveSurroundLayout(areas, undefined, { entrance: { rackStart: { xM: 16, zM: 40 }, rackEnd: { xM: 16, zM: 30 } } });
  ok(bad.perimeter.entrance.available === false && /stand edge/.test(bad.perimeter.entrance.reason) && bad.perimeter.continuous === true && bad.accessRoad === null,
    `a rack line that does not end on the stand edge places no entrance (reason "${bad.perimeter.entrance.reason}")`);
}
assets.dispose();
console.log(`HEDGE-ENTRANCE PASS: ${passed} assertions`);
