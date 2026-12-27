#!/usr/bin/env node
// Deterministic unit assertions for the 2.5D species asset pass (view25d asset v2):
// - Sitka spruce, Sessile oak and European beech use distinct crown builders, trunk builders and colour palettes;
// - every crown geometry stays inside its authoritative envelope (radius <= 1, conifer y in [0, 1], broadleaf y in [-1, 1]),
//   so instance scaling by engine crown radius / crown depth never exceeds the engine dimensions;
// - placed instances reproduce the authoritative crown radius, tree height and crown base exactly;
// - Scots pine, Downy birch, Common alder and an unknown species (default silhouette) build without errors;
// - building and disposing a scene twice is deterministic (identical instance matrices).
import '../shared/fallback-tree-forms.mjs';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  SPECIES_STYLE,
  buildStandScene,
  createSharedPrimitives,
  styleForSpecies,
  visualHash,
} from '../../src/Ui/multi/map/view25d/geometry.js';
import { withoutWorkshopPacks } from './workshop-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// Legacy procedural-path checks: built without the workshop deadwood / regen packs (see workshop-test-helpers.mjs).
const primitives = withoutWorkshopPacks(createSharedPrimitives());
const cat = primitives.crownCatalog;

// 1. Distinct builders / palettes for the three headline species.
const sitka = styleForSpecies('sitka-spruce');
const oak = styleForSpecies('sessile-oak');
const beech = styleForSpecies('beech');
ok(styleForSpecies('SitkaSpruce') === sitka && styleForSpecies('SessileOak') === oak && styleForSpecies('EuropeanBeech') === beech,
  'Core enum spellings (SitkaSpruce/SessileOak/EuropeanBeech) resolve to the same styles as kebab-case IDs');
const builders = new Set([cat[sitka.crownKind].builder, cat[oak.crownKind].builder, cat[beech.crownKind].builder]);
ok(builders.size === 3, `three distinct crown builders: ${[...builders].join(', ')}`);
const trunks = new Set([primitives.trunkCatalog[sitka.trunkKind].builder, primitives.trunkCatalog[oak.trunkKind].builder, primitives.trunkCatalog[beech.trunkKind].builder]);
ok(trunks.size === 3, `three distinct trunk builders: ${[...trunks].join(', ')}`);
const means = new Set([cat.sitka.meanColorHex, cat.oak.meanColorHex, cat.beech.meanColorHex]);
ok(means.size === 3, `three distinct baked crown colours: sitka=${cat.sitka.meanColorHex} oak=${cat.oak.meanColorHex} beech=${cat.beech.meanColorHex}`);
ok(new Set([sitka.crownHex, oak.crownHex, beech.crownHex]).size === 3 && new Set([sitka.trunkHex, oak.trunkHex, beech.trunkHex]).size === 3,
  'distinct headline foliage and bark tones per species');
ok(cat.sitka.variants >= 3 && cat.oak.variants >= 3 && cat.beech.variants >= 3,
  `>= 3 crown shape variants per headline species (sitka=${cat.sitka.variants}, oak=${cat.oak.variants}, beech=${cat.beech.variants})`);

// Variants really differ in shape (not stamped copies).
for (const kind of ['sitka', 'oak', 'beech']) {
  const sigs = primitives.crownGeometries[kind].map((g) => {
    const p = g.getAttribute('position');
    let s = 0;
    for (let i = 0; i < p.count; i += 7) s += p.getX(i) * 3.1 + p.getY(i) * 1.7 + p.getZ(i) * 0.9;
    return p.count + ':' + s.toFixed(3);
  });
  ok(new Set(sigs).size === sigs.length, `${kind} crown variants have distinct geometry (${sigs.join(' | ')})`);
}

// 2. Envelope fidelity for every crown variant.
for (const [kind, list] of Object.entries(primitives.crownGeometries)) {
  list.forEach((g, v) => {
    const p = g.getAttribute('position');
    let maxR = 0, lo = Infinity, hi = -Infinity;
    for (let i = 0; i < p.count; i++) {
      maxR = Math.max(maxR, Math.hypot(p.getX(i), p.getZ(i)));
      lo = Math.min(lo, p.getY(i));
      hi = Math.max(hi, p.getY(i));
    }
    const conifer = cat[kind].form === 'conifer';
    const yLo = conifer ? 0 : -1;
    ok(Math.abs(maxR - 1) < 1e-5 && Math.abs(lo - yLo) < 1e-5 && Math.abs(hi - 1) < 1e-5,
      `${kind} v${v} envelope radius=${maxR.toFixed(4)} y=[${lo.toFixed(4)}, ${hi.toFixed(4)}] (${cat[kind].trianglesPerVariant[v]} tris)`);
  });
}

// 2b. Shading regression (review F-01): European beech foliage keeps its smooth (rounded) normals after the envelope
// rescale; only the thin branch cylinders are faceted. A triangle counts as flat when all three vertex normals equal
// its face normal. Before the fix about 48% of beech triangles (the dome and half the cushions) were flat.
function countFlatTriangles(g) {
  const p = g.getAttribute('position');
  const nr = g.getAttribute('normal');
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), f = new Vector3(), m = new Vector3();
  let flat = 0;
  for (let t = 0; t < p.count; t += 3) {
    a.fromBufferAttribute(p, t);
    b.fromBufferAttribute(p, t + 1).sub(a);
    c.fromBufferAttribute(p, t + 2).sub(a);
    f.crossVectors(b, c).normalize();
    let same = true;
    for (let k = t; k < t + 3; k++) if (m.fromBufferAttribute(nr, k).dot(f) < 0.99999) same = false;
    if (same) flat += 1;
  }
  return { flat, total: p.count / 3 };
}
primitives.crownGeometries.beech.forEach((g, v) => {
  const { flat, total } = countFlatTriangles(g);
  ok(flat > 0 && flat / total < 0.15,
    `beech v${v} foliage is smooth-shaded: ${flat}/${total} flat triangles (branch cylinders only, < 15%)`);
});

// 3. Mixed synthetic stand: authoritative dimensions reproduced exactly; all fallback species build.
const area = {
  areaId: 'MA-A',
  extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }],
  groundElevations: [],
  planted: [],
  deadwoodLogs: [{ deadwoodId: 'DW-1', u: 5, v: 5, xM: 5, zM: 35, dbhCm: 30, heightM: 18, windBearing: 60, decayStageIndex: 1 }],
  items: [],
};
const speciesIds = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine', 'downy-birch', 'common-alder', 'mystery-species'];
let n = 0;
for (const sp of speciesIds) {
  for (let k = 0; k < 4; k++) {
    n += 1;
    area.items.push({
      treeId: `MA-A-${String(n).padStart(4, '0')}`,
      u: 3 + k * 9, v: 3 + speciesIds.indexOf(sp) * 5,
      xM: 3 + k * 9, zM: 37 - speciesIds.indexOf(sp) * 5,
      elevationM: 0,
      dbhCm: 20 + k * 6, heightM: 12 + k * 3, crownBaseM: 4 + k, radiusM: 1.8 + k * 0.6,
      status: 'Living', isCrop: k === 0 && sp === 'sessile-oak', speciesId: sp, standsAsSnag: false, decayStageIndex: -1,
    });
  }
}
area.items.push({ treeId: 'MA-A-9001', u: 30, v: 30, xM: 30, zM: 10, dbhCm: 28, heightM: 16, radiusM: 2, status: 'Felled', speciesId: 'sessile-oak', isCrop: false });
area.items.push({ treeId: 'MA-A-9002', u: 34, v: 30, xM: 34, zM: 10, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1, speciesId: 'sitka-spruce', isCrop: false });

const frame = { areaId: 'MA-A', visibleAreas: [area], selection: null, draftIds: [] };
const built = buildStandScene(frame, primitives);
const bySp = built.counts.bySpecies;
ok(bySp['sitka-spruce'] === 4 && bySp['sessile-oak'] === 4 && bySp.beech === 4 && bySp['scots-pine'] === 4 &&
  bySp['downy-birch'] === 4 && bySp['common-alder'] === 4,
  `per-species standing counts ${JSON.stringify(bySp)}`);
// cropRings: the fixture has exactly one living isCrop tree (MA-A sessile oak k=0; the felled MA-A-9001 is isCrop:false).
// MG-01 (05c4356a) retired the second, floating canopy halo, so one crop tree draws one halo; the old "=== 2" was stale.
ok(built.counts.living === speciesIds.length * 4 && built.counts.stumps === 1 && built.counts.snags === 1 && built.counts.fallenLogs === 1 &&
  built.counts.deadwoodBranches > 0 && built.counts.cropRings === 1,
  `deadwood + crop markers built (stumps=${built.counts.stumps}, snags=${built.counts.snags}, logs=${built.counts.fallenLogs}, branches=${built.counts.deadwoodBranches}, cropRings=${built.counts.cropRings})`);
const unknown = built.species.find((s) => s.speciesId === 'mystery-species');
ok(unknown && unknown.crownBuilder === cat.sitka.builder && bySp['mystery-species'] === 4,
  `unknown species keeps its ID and falls back to the default (${unknown && unknown.crownBuilder}) silhouette without errors`);

// Verify each living tree's crown instance spans exactly [ground + crownBase, ground + height] with radius = radiusM.
const mat = new Matrix4();
const box = new Box3();
const tmp = new Box3();
const byTree = new Map();
built.rootGroup.traverse((obj) => {
  if (!obj.isInstancedMesh || !obj.name.startsWith('crown:')) return;
  const lookup = obj.userData.lookup;
  for (let i = 0; i < obj.count; i++) {
    obj.getMatrixAt(i, mat);
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    tmp.copy(obj.geometry.boundingBox).applyMatrix4(mat);
    byTree.set(lookup[i].treeId, { box: tmp.clone(), m: mat.clone(), geo: obj.geometry });
  }
});
let maxErr = 0;
for (const item of area.items.filter((t) => t.status === 'Living')) {
  const rec = byTree.get(item.treeId);
  assert.ok(rec, 'crown instance for ' + item.treeId);
  // Exact vertical extent from the geometry's real vertices.
  const p = rec.geo.getAttribute('position');
  let lo = Infinity, hi = -Infinity, maxR = 0;
  const v = new Vector3();
  const centre = new Vector3().setFromMatrixPosition(rec.m);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(rec.m);
    lo = Math.min(lo, v.y);
    hi = Math.max(hi, v.y);
    maxR = Math.max(maxR, Math.hypot(v.x - centre.x, v.z - centre.z));
  }
  const errs = [Math.abs(lo - item.crownBaseM), Math.abs(hi - item.heightM), Math.abs(maxR - item.radiusM)];
  maxErr = Math.max(maxErr, ...errs);
  box.union(rec.box);
}
ok(maxErr < 1e-4, `all ${byTree.size} crowns match authoritative crown base / height / crown radius (max error ${maxErr.toExponential(2)} m)`);

// 4. Determinism: rebuild gives identical instance matrices.
const again = buildStandScene(frame, primitives);
const sig = (b) => {
  const out = [];
  b.rootGroup.traverse((o) => {
    if (o.isInstancedMesh) out.push(o.name + ':' + o.count + ':' + Array.from(o.instanceMatrix.array).reduce((a, x) => a + x, 0).toFixed(4));
  });
  return out.sort().join('|');
};
ok(sig(built) === sig(again), 'rebuilding the same frame is deterministic (identical instance matrices)');
ok(visualHash('MA-A-0001') === visualHash('MA-A-0001') && visualHash('MA-A-0001') !== visualHash('MA-A-0002'),
  'display-only visual hash is stable per tree ID');
ok(Object.keys(SPECIES_STYLE).length >= 6, 'species style table exported');

again.dispose();
built.dispose();
primitives.dispose();
console.log(`SPECIES-GEOMETRY PASS: ${passed} assertions`);
