#!/usr/bin/env node
// Deterministic Node raycast assertions for Scots pine pick coverage (repair of independent-review finding 1,
// task mrk-multi-2d-scots-pine-25d-v1). Click and hover raycast only `pickableTreeMeshes`; the procedural pine crown proxy
// is narrower than the Pass 3 branches, so the opaque pine bark batches (lower trunk, upper trunk, crown branches; never
// the alpha-tested foliage cards) are pick targets too, with a lookup kept aligned with their instances.
// - the review's branch ray, adjusted for the leaned asset (origin [30,52,0] through [27.8,12.75,-30]), hits visible branch bark and now resolves to the
//   tree through the pick list (and, as in the review, misses every procedural proxy);
// - the review's grid (x 26.5..33.5, y 10..22, step 0.05 m on the z = -30 plane): 0 opaque-bark rays miss;
// - every seed x LOD (coarser grid), a trunk ray resolves, an empty-space ray misses;
// - lookup alignment holds for uniform and mixed (budget-demoted) LODs; V2 species and foliage are never pick batches;
// - hover and click both raycast the same list with the same lookup contract (adapter source).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Matrix4, OrthographicCamera, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { ASSET_TREE_VARIANTS, buildStandScene, createSharedPrimitives, visualHash } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const PINE = 'scots-pine';
const primitives = createSharedPrimitives();

function areaWith(items) {
  return {
    areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 60 },
    polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }],
    groundElevations: [], planted: [], deadwoodLogs: [], items,
  };
}
const pineItem = (treeId, xM, zM, extra) => ({
  treeId, u: xM, v: 60 - zM, xM, zM, elevationM: 0, dbhCm: 36, heightM: 20, crownBaseM: 11.8, radiusM: 3.1,
  status: 'Living', speciesId: PINE, isCrop: false, ...extra,
});
const build = (items) => {
  const b = buildStandScene({ areaId: 'MA-P', visibleAreas: [areaWith(items)], selection: null, draftIds: [] }, primitives);
  return b;
};
const resolve = (hits) => {
  if (!hits.length) return null;
  const h = hits[0];
  const lookup = h.object && h.object.userData ? h.object.userData.lookup : null;
  return lookup && h.instanceId !== undefined ? lookup[h.instanceId] || null : null;
};
const visibleBark = (b) => b.assetLayer.meshes.filter((m) => m.visible && m.count > 0 && m.userData.speciesId === PINE && m.userData.primitiveRole === 'bark');
const proxiesOnly = (b) => b.pickableTreeMeshes.filter((m) => m.userData.role === 'pick-proxy');

// Grid of rays from one origin through the z = -30 plane; counts opaque-bark rays and those the pick list fails to resolve.
function sweep(b, origin, x0, x1, y0, y1, step, expectedTreeId) {
  const ray = new Raycaster();
  const bark = visibleBark(b);
  const proxies = proxiesOnly(b);
  let barkRays = 0, misses = 0, proxyOnlyMisses = 0;
  const dir = new Vector3();
  for (let x = x0; x <= x1 + 1e-9; x += step) {
    for (let y = y0; y <= y1 + 1e-9; y += step) {
      ray.set(origin, dir.set(x, y, -30).sub(origin).normalize());
      if (ray.intersectObjects(bark, false).length === 0) continue;
      barkRays += 1;
      const pick = resolve(ray.intersectObjects(b.pickableTreeMeshes, false));
      if (!pick || pick.treeId !== expectedTreeId) misses += 1;
      if (ray.intersectObjects(proxies, false).length === 0) proxyOnlyMisses += 1;
    }
  }
  return { barkRays, misses, proxyOnlyMisses };
}

// 1. The review's branch ray on one isolated pine at reference dimensions (MA-P-0001 = mature), LOD0.
// The target follows the visible crown lean and still misses the upright pick proxies.
const single = build([pineItem('MA-P-0001', 30, 30)]);
single.assetLayer.setUniformLod(0);
single.rootGroup.updateMatrixWorld(true);
ok(single.assetLayer.records[0].variant === 'mature', 'fixture: MA-P-0001 draws the mature (seed 01) art variant, as in the review');
const origin = new Vector3(30, 52, 0);
const reviewRay = new Raycaster(origin, new Vector3(27.8, 12.75, -30).sub(origin).normalize());
const barkHit = reviewRay.intersectObjects(visibleBark(single), false)[0];
const pickHits = reviewRay.intersectObjects(single.pickableTreeMeshes, false);
ok(barkHit && barkHit.object.name === 'asset-tree:scots-pine:mature:lod0:p2:Crown/scots-pine-bark-upper' &&
  Math.abs(barkHit.point.x - 27.824) < 2e-3 && Math.abs(barkHit.point.y - 13.174) < 2e-3 && Math.abs(barkHit.point.z + 29.676) < 2e-3,
  `review ray hits visible crown branch bark at [${barkHit.point.toArray().map((v) => v.toFixed(3)).join(', ')}]`);
ok(reviewRay.intersectObjects(proxiesOnly(single), false).length === 0,
  'review ray misses both procedural proxies (the reported defect is reproduced on the proxy-only list)');
const pick = resolve(pickHits);
ok(pick && pick.treeId === 'MA-P-0001' && pick.areaId === 'MA-P' && pickHits[0].object === barkHit.object,
  'review ray now resolves to MA-P-0001 through pickableTreeMeshes (first hit = the branch bark batch, lookup[instanceId])');

// 2. The review's grid at LOD0: zero opaque-bark misses (the proxy-only list misses some, proving the grid exercises it).
const g0 = sweep(single, origin, 26.5, 33.5, 10, 22, 0.05, 'MA-P-0001');
ok(g0.barkRays > 1000 && g0.misses === 0 && g0.proxyOnlyMisses > 0,
  `review grid (0.05 m): ${g0.barkRays} rays hit opaque pine bark, ${g0.misses} unresolved (proxy-only list would miss ${g0.proxyOnlyMisses})`);

// 3. Every seed x LOD at a coarser grid from two camera positions.
const idFor = (variant) => {
  for (let i = 1; i < 500; i++) {
    const id = 'MA-P-' + String(i).padStart(4, '0');
    if (ASSET_TREE_VARIANTS[visualHash(id) % 3] === variant) return id;
  }
  throw new Error('no id for ' + variant);
};
const perCase = [];
for (const variant of ASSET_TREE_VARIANTS) {
  const id = idFor(variant);
  const b = build([pineItem(id, 30, 30)]);
  assert.equal(b.assetLayer.records[0].variant, variant);
  for (const lod of [0, 1, 2]) {
    b.assetLayer.setUniformLod(lod);
    b.rootGroup.updateMatrixWorld(true);
    for (const o of [new Vector3(30, 52, 0), new Vector3(52, 30, -8)]) {
      const r = sweep(b, o, 25.5, 34.5, 0.2, 22, 0.2, id);
      perCase.push({ variant, lod, origin: o.toArray().join(','), ...r });
    }
  }
  b.dispose();
}
ok(perCase.every((c) => c.barkRays > 25 && c.misses === 0),
  `every seed x LOD x 2 views (0.2 m grid): 0 unresolved opaque-bark rays (${perCase.map((c) => `${c.variant[0]}${c.lod}:${c.barkRays}/${c.misses}`).join(' ')})`);

// 4. A normal trunk ray resolves; an empty-space ray misses.
const side = new Raycaster(new Vector3(30, 1.3, 10), new Vector3(0, 0, -1));
const trunkPick = resolve(side.intersectObjects(single.pickableTreeMeshes, false));
ok(trunkPick && trunkPick.treeId === 'MA-P-0001', 'horizontal ray at 1.3 m through the trunk resolves to MA-P-0001');
const empty = new Raycaster(new Vector3(48, 15, 10), new Vector3(0, 0, -1));
ok(empty.intersectObjects(single.pickableTreeMeshes, false).length === 0, 'ray through empty space (18 m from the stem) hits nothing in the pick list');

// 5. Pick batches: pine bark only (3 bark primitives x 3 LODs per variant), never foliage, never V2; same hit contract.
const mixedItems = [];
let n = 0;
for (const sp of ['sitka-spruce', 'sessile-oak', 'beech']) for (let k = 0; k < 3; k++) { n += 1; mixedItems.push({ ...pineItem('MA-P-V' + n, 5 + n * 5, 50), speciesId: sp, heightM: 14 + k, crownBaseM: 5, radiusM: 2 }); }
for (let i = 0; i < 60; i++) mixedItems.push(pineItem('MA-P-' + String(i + 1).padStart(4, '0'), 3 + (i % 10) * 5.5, 5 + Math.floor(i / 10) * 6.5, { heightM: 14 + (i % 5) * 2, crownBaseM: 6 + (i % 3), radiusM: 2 + (i % 4) * 0.4, dbhCm: 22 + (i % 6) * 3 }));
const mixed = build(mixedItems);
const pickBatches = mixed.pickableTreeMeshes.filter((m) => m.userData.role === 'asset');
// Sitka Pass 3 (multi-2d-sitka-pass3-assets-v1 review R4): Sitka bark batches are pick targets too. The 3 Sitka trees here
// draw the interior form (one aliased group): trunk + branch at LOD 0 and 1, trunk only at the derived far LOD 2 and the
// tiny LOD 3 -> 6 batches. Oak / beech still pick through their proxies only.
const pinePick = pickBatches.filter((m) => m.userData.speciesId === PINE);
const sitkaPick = pickBatches.filter((m) => m.userData.speciesId === 'sitka-spruce');
ok(pickBatches.length === mixed.assetLayer.pickMeshes.length && pinePick.length === 3 * 3 * 3 && sitkaPick.length === 6 &&
  pickBatches.every((m) => m.userData.primitiveRole === 'bark' && m.userData.hitKind === 'tree' && Array.isArray(m.userData.lookup)) &&
  !mixed.pickableTreeMeshes.some((m) => m.userData.primitiveRole === 'foliage') &&
  !mixed.pickableTreeMeshes.some((m) => m.userData.role === 'asset' && m.userData.speciesId !== PINE && m.userData.speciesId !== 'sitka-spruce'),
  `pick list gains ${pinePick.length} pine bark batches (lower/upper trunk + branch, 3 variants x 3 LODs) + ${sitkaPick.length} Sitka Pass 3 bark batches; no foliage, no oak / beech asset batch`);

// 6. Lookup alignment: lookup[i] is the tree whose matrices instance i carries, for uniform and mixed LODs.
const recById = new Map(mixed.assetLayer.records.map((r) => [r.treeId, r]));
const m4 = new Matrix4();
function aligned(label) {
  let checked = 0;
  for (const mesh of pickBatches) {
    assert.equal(mesh.userData.lookup.length, mesh.count, label + ' lookup length = instance count for ' + mesh.name);
    for (let i = 0; i < mesh.count; i++) {
      const rec = recById.get(mesh.userData.lookup[i].treeId);
      const want = mesh.userData.node === 'Trunk' ? rec.trunkMatrix : rec.crownMatrix;
      mesh.getMatrixAt(i, m4);
      for (let k = 0; k < 16; k++) assert.ok(Math.abs(m4.elements[k] - want[k]) < 1e-6, label + ' instance ' + i + ' of ' + mesh.name);
      // Pine instances are counted (the oracle below); Sitka Pass 3 bark batches are checked for alignment the same way.
      if (mesh.userData.speciesId === PINE) checked += 1; else sitkaAligned += 1;
    }
  }
  return checked;
}
let sitkaAligned = 0;
const counts = [];
for (const lod of [0, 1, 2, 0]) { mixed.assetLayer.setUniformLod(lod); counts.push(aligned('uniform LOD' + lod)); }
const cam = new OrthographicCamera(-40, 40, 40, -40, -500, 500);
cam.position.set(30, 120, -30);
cam.lookAt(30, 0, -30);
cam.updateMatrixWorld(true);
const vp = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
mixed.assetLayer.updateLod({ viewProjection: vp, pxPerM: 200, viewportWidthPx: 1600, viewportHeightPx: 1600 });
const st = mixed.assetLayer.stats();
const mixedChecked = aligned('mixed LOD');
ok(counts.every((c) => c === 60 * 3) && st.lodCounts[0] > 0 && st.lodCounts[1] > 0 && mixedChecked === 60 * 3 && sitkaAligned > 0,
  `lookup stays aligned with instances across LOD 0/1/2/0 and a budget-mixed LOD split ${JSON.stringify(st.lodCounts)} (${mixedChecked} pine bark instances checked; ${sitkaAligned} Sitka bark instances aligned too)`);
// After the LOD change the cached instance bounds are rebuilt, so a ray at a demoted tree still resolves.
mixed.rootGroup.updateMatrixWorld(true);
const target = mixed.assetLayer.records.find((r) => r.speciesId === PINE && mixed.assetLayer.lodOf(r.treeId) === 1);
const down = new Raycaster(new Vector3(target.cx, 200, target.cz), new Vector3(0, -1, 0));
const downPick = resolve(down.intersectObjects(mixed.pickableTreeMeshes, false));
ok(target && downPick && downPick.treeId === target.treeId, `vertical ray on a budget-demoted (LOD1) pine resolves to it (${target.treeId})`);
ok(st.bySpecies[PINE].trees === 60 && st.bySpecies[PINE].pickBatches === 27 && st.bySpecies[PINE].drawnBatches > 0 &&
  st.bySpecies['sitka-spruce'].pickBatches === 6, `layer stats report per-species drawn/pick batches ${JSON.stringify(st.bySpecies[PINE])}`);

// 7. Hover and click use the same pick list and lookup contract (adapter source).
const adapterSrc = readFileSync(join(here, '../../src/Ui/multi/map/view25d/adapter.js'), 'utf8');
const body = (name) => {
  const start = adapterSrc.indexOf('function ' + name + '(');
  const next = adapterSrc.indexOf('\n  function ', start + 10);
  return adapterSrc.slice(start, next);
};
const click = body('hitTestClientPoint');
const hover = body('treePickAt');
const usesList = (src) => src.includes('raycaster.intersectObjects(currentBuild.pickableTreeMeshes, false)') &&
  src.includes('hit.object.userData.lookup') && /lookup\[hit\.instanceId\]/.test(src);
ok(click.length > 0 && hover.length > 0 && usesList(click) && usesList(hover),
  'click (hitTestClientPoint) and hover (treePickAt) both raycast currentBuild.pickableTreeMeshes and resolve lookup[hit.instanceId]');

single.dispose();
mixed.dispose();
primitives.dispose();
console.log(`SCOTS-PINE-PICKING PASS: ${passed} assertions`);
