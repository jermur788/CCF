// U10 — workshop regen wiring through the real buildStandScene (no browser, no GPU; Node draws untextured geometry).
// Synthetic MapFrames only (a mixed, non-Sitka rack, so no display relief: the drawn ground is the engine ground). Checks:
//   saplings:   species asset (Sitka / pine / oak / beech), uniform scale = engine heightM / 1.5 m, top = engine height,
//               visibly distinct from mature trees (own batches + regen materials); birch keeps the procedural marker;
//               the species sapling is ALWAYS instanced (inside an active or an expired shelter, at any height);
//   seedlings:  pine recruits + conifer natives -> conifer cluster, broadleaf natives -> broadleaf cluster, unknown species
//               -> procedural marker; scale from the engine height (clamped);
//   shelters:   active / expired strictly from isEffective (=== true), fixed size, expired keeps the X mark + "Expired"
//               symbol, expiryYear never read; the active tube uses a translucent per-model clone of the regen wood
//               material (the sapling reads through it), the expired tube keeps the shared opaque material;
//   undergrowth: one patch per supplied cover > 0 per supplied cell, inside its cell, scale from opacity only; nothing
//               when no cell is supplied or when the overlay is off; deterministic.
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { WORKSHOP_RULES, buildStandScene, createSharedPrimitives, workshopUndergrowthScale } from '../../src/Ui/multi/map/view25d/geometry.js';
import { meshesNamed, squareArea, withoutWorkshopPacks } from './workshop-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const prim = createSharedPrimitives();
ok(prim.assets.regenPack && prim.assets.regenPack.ready, 'regen pack ready in Node (geometry only)');

function worldYRangeExact(mesh, i) {
  const m = new Matrix4();
  mesh.getMatrixAt(i, m);
  const pos = mesh.geometry.getAttribute('position');
  const v = new Vector3();
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
  return [lo, hi];
}
// Max world Y over every primitive batch of one model for the instance at a given translation.
function modelTopAt(built, category, modelKey, xM, zM) {
  let top = -Infinity, low = Infinity;
  for (const mesh of meshesNamed(built, 'workshop-' + category + ':' + modelKey + ':')) {
    for (let i = 0; i < mesh.count; i++) {
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      const t = new Vector3().setFromMatrixPosition(m);
      if (!near(t.x, xM, 1e-6) || !near(t.z, -zM, 1e-6)) continue;
      const [lo, hi] = worldYRangeExact(mesh, i);
      top = Math.max(top, hi); low = Math.min(low, lo);
    }
  }
  return [low, top];
}

// One living oak so the rack is not Sitka-dominated (no relief skin), plus the regen records.
const oak = { treeId: 'L-OAK', u: 35, v: 5, xM: 35, zM: 35, elevationM: 0, dbhCm: 40, heightM: 20, radiusM: 3, crownBaseM: 8, status: 'Living', speciesId: 'sessile-oak' };
const pj = (id, sp, u, v, h) => ({ juvenileId: id, speciesId: sp, u, v, heightM: h });
const area = squareArea('A', {
  items: [oak],
  planted: [pj('PJ-SITKA', 'sitka-spruce', 5, 35, 0.9), pj('PJ-PINE', 'scots-pine', 10, 35, 1.5), pj('PJ-OAK', 'sessile-oak', 15, 35, 0.4),
    pj('PJ-BEECH', 'beech', 20, 35, 2.1), pj('PJ-BIRCH', 'downy-birch', 25, 35, 1.0), pj('PJ-OAK2', 'sessile-oak', 30, 35, 1.6),
    pj('PJ-OAK06', 'sessile-oak', 5, 10, 0.6), pj('PJ-OAK12', 'sessile-oak', 10, 10, 1.2), pj('PJ-OAK06X', 'sessile-oak', 15, 10, 0.6)],
  shelters: [
    { shelterId: 'SH-1', juvenileId: 'PJ-OAK', u: 15, v: 35, isEffective: true, expiryYear: 1999 }, // expiryYear is never read
    { shelterId: 'SH-2', juvenileId: 'PJ-BEECH', u: 20, v: 35, isEffective: false, expiryYear: 2999 },
    { shelterId: 'SH-3', juvenileId: 'PJ-OAK2', u: 30, v: 35, isEffective: true, expiryYear: 2030 },
    { shelterId: 'SH-4', juvenileId: null, u: 35, v: 30, isEffective: 'true', expiryYear: 2030 }, // not === true -> expired
    { shelterId: 'SH-5', juvenileId: 'PJ-OAK06', u: 5, v: 10, isEffective: true, expiryYear: 2030 },
    { shelterId: 'SH-6', juvenileId: 'PJ-OAK12', u: 10, v: 10, isEffective: true, expiryYear: 2030 },
    { shelterId: 'SH-7', juvenileId: 'PJ-OAK06X', u: 15, v: 10, isEffective: false, expiryYear: 2030 },
  ],
  pineRecruits: [{ recruitId: 'PR-1', u: 5, v: 20, heightM: 0.3 }, { recruitId: 'PR-2', u: 8, v: 20, heightM: 0.05 }],
  nativeRecruits: [{ recruitId: 'NR-BIRCH', speciesId: 'downy-birch', u: 12, v: 20, heightM: 0.45 },
    { recruitId: 'NR-SITKA', speciesId: 'sitka-spruce', u: 16, v: 20, heightM: 0.6 },
    { recruitId: 'NR-MYSTERY', speciesId: 'mystery-species', u: 20, v: 20, heightM: 0.4 }],
});
const frame = (areas, more = {}) => ({ areaId: 'A', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], overlay: 'off', visibleAreas: areas, ...more });
const b = buildStandScene(frame([area]), prim);
const r = b.workshop.regen;
ok(b.ground.areas[0].relief === false, 'fixture rack is not Sitka-dominated: the drawn ground is the engine ground');

// Saplings.
ok(r.saplings['sapling-sitka'] === 1 && r.saplings['sapling-pine'] === 1 && r.saplings['sapling-beech'] === 1 && r.saplings['sapling-oak'] === 5 &&
  r.saplingsInsideActiveShelter === 4 && r.saplingFallback === 1,
  `saplings: Sitka / pine / beech / oak assets, every oak drawn including the four inside active shelters; birch keeps the procedural marker (${JSON.stringify(r.saplings)})`);
const sp = Object.fromEntries(b.workshop.samples.saplings.map((s) => [s.juvenileId, s]));
ok(near(sp['PJ-SITKA'].scale, 0.9 / 1.5, 1e-4) && near(sp['PJ-PINE'].scale, 1, 1e-4) && near(sp['PJ-BEECH'].scale, 2.1 / 1.5, 1e-4) && near(sp['PJ-OAK2'].scale, 1.6 / 1.5, 1e-4) &&
  near(sp['PJ-OAK06'].scale, 0.6 / 1.5, 1e-4) && near(sp['PJ-OAK12'].scale, 1.2 / 1.5, 1e-4) &&
  sp['PJ-OAK'].insideActiveShelter === true && sp['PJ-OAK06'].insideActiveShelter === true && sp['PJ-OAK12'].insideActiveShelter === true &&
  sp['PJ-OAK2'].insideActiveShelter === true && sp['PJ-OAK06X'].insideActiveShelter === false && sp['PJ-BEECH'].insideActiveShelter === false,
  'saplings: uniform scale = engine heightM / 1.5 m, unchanged by shelter state (insideActiveShelter is a diagnostic only)');
// Real drawn instances: every sheltered sapling has an instance in the sapling batches at its position, active or expired.
const oakBatches = meshesNamed(b, 'workshop-sapling:sapling-oak:');
const instancesAt = (meshes, xM, zM) => meshes.reduce((n, mesh) => {
  for (let i = 0; i < mesh.count; i++) {
    const mm = new Matrix4();
    mesh.getMatrixAt(i, mm);
    const t = new Vector3().setFromMatrixPosition(mm);
    if (near(t.x, xM, 1e-6) && near(t.z, -zM, 1e-6)) n += 1;
  }
  return n;
}, 0);
let shelteredDrawn = true;
const shelteredTops = {};
for (const id of ['PJ-OAK', 'PJ-OAK06', 'PJ-OAK12', 'PJ-OAK2', 'PJ-OAK06X']) {
  const n = instancesAt(oakBatches, sp[id].xM, sp[id].zM);
  const [, top] = modelTopAt(b, 'sapling', 'sapling-oak', sp[id].xM, sp[id].zM);
  shelteredTops[id] = Number(top.toFixed(3));
  if (!(n === oakBatches.length && n > 0 && top > 0.5 * sp[id].heightM)) shelteredDrawn = false;
}
ok(oakBatches.length > 0 && oakBatches.every((m) => m.count === 5) && shelteredDrawn,
  `saplings: 0.4 / 0.6 / 1.2 / 1.6 m oaks in ACTIVE shelters and a 0.6 m oak in an EXPIRED shelter all have drawn instances in every oak batch (${oakBatches.length} batches; tops ${JSON.stringify(shelteredTops)})`);
let topsOk = true;
for (const [id, key, h] of [['PJ-SITKA', 'sapling-sitka', 0.9], ['PJ-PINE', 'sapling-pine', 1.5], ['PJ-BEECH', 'sapling-beech', 2.1]]) {
  const [lo, top] = modelTopAt(b, 'sapling', key, sp[id].xM, sp[id].zM);
  if (!(near(top, h, 1e-3) && lo < 0 && lo > -0.03 * h / 1.5 - 1e-3)) topsOk = false;
}
ok(topsOk, 'saplings: drawn top = engine height, stem skirt just below the ground');
const saplingMeshes = meshesNamed(b, 'workshop-sapling:');
const treeMaterials = new Set(Object.values(prim.assets.models || {}).flatMap((m) => m.primitives.map((q) => q.material)));
ok(saplingMeshes.length > 0 && saplingMeshes.every((m) => !treeMaterials.has(m.material) && m.material.name.startsWith('workshop-regen:') && !b.pickableTreeMeshes.includes(m)),
  'saplings: own batches with the regen materials, never the mature tree asset materials; not tree pick targets');
ok(b.counts.saplings === 1 + 8 + 4 + 1 && b.counts.workshopSaplings === 8,
  `saplings: counts include workshop saplings + seedling clusters + procedural markers (${b.counts.saplings})`);

// Seedling clusters.
ok(r.seedlings.conifer === 3 && r.seedlings.broadleaf === 1 && r.seedlingFallback === 1,
  `seedlings: pine recruits + Sitka native -> conifer cluster, birch native -> broadleaf cluster, unknown species -> procedural (${JSON.stringify(r.seedlings)})`);
const sd = Object.fromEntries(b.workshop.samples.seedlings.map((s) => [s.recruitId, s]));
ok(sd['PR-1'].modelKey === 'seedling-cluster-conifer' && sd['NR-BIRCH'].modelKey === 'seedling-cluster-broadleaf' && near(sd['PR-1'].scale, 0.3 / 0.455, 1e-4) &&
  near(sd['PR-2'].scale, WORKSHOP_RULES.seedlingScaleClamp[0]) && near(sd['NR-SITKA'].scale, 0.6 / 0.455, 1e-4) && r.seedlingScaleClamped === 1,
  'seedlings: scale = engine heightM / cluster model height, clamped to 0.5-2.0 for legibility (one clamped)');
ok(meshesNamed(b, 'workshop-seedling:').every((m) => m.material.alphaTest === 0.45), 'seedlings: alpha-tested regen foliage cards');

// Shelters.
ok(r.shelters.active === 4 && r.shelters.expired === 3, `shelters: active / expired strictly from isEffective === true (${JSON.stringify(r.shelters)})`);
const sh = Object.fromEntries(b.workshop.samples.shelters.map((s) => [s.shelterId, s]));
ok(sh['SH-1'].modelKey === 'tree-shelter-active' && sh['SH-2'].modelKey === 'tree-shelter-expired' && sh['SH-3'].modelKey === 'tree-shelter-active' &&
  sh['SH-4'].modelKey === 'tree-shelter-expired',
  'shelters: SH-1 (isEffective true, past expiryYear) active; SH-2 (false, future expiryYear) expired: expiryYear is never used');
let shelterScaleOk = true;
for (const mesh of meshesNamed(b, 'workshop-shelter:')) {
  for (let i = 0; i < mesh.count; i++) {
    const m = new Matrix4();
    mesh.getMatrixAt(i, m);
    const s = new Vector3().setFromMatrixScale(m);
    if (!(near(s.x, 1, 1e-5) && near(s.y, 1, 1e-5) && near(s.z, 1, 1e-5))) shelterScaleOk = false; // float32 instance matrix
  }
}
const [shLo, shTop] = modelTopAt(b, 'shelter', 'tree-shelter-active', sh['SH-1'].xM, sh['SH-1'].zM);
ok(shelterScaleOk && near(shTop, 1.35, 1e-3) && near(shLo, -0.03, 1e-3), `shelters: fixed product size (scale 1; stake top ${shTop.toFixed(3)} m, buried to ${shLo.toFixed(3)} m)`);
const expiredTags = b.management.shelters.filter((s) => !s.effective && s.symbol === 'shelter:expired').length;
// (Node has no canvas, so the billboard atlas layer is absent here; the symbol request is recorded in management.shelters.)
const xMarks = b.meshes.find((m) => m.name === 'mg-shelter-expired-x');
ok(expiredTags === 3 && xMarks && xMarks.count === 3, 'shelters: expired shelters keep the existing ground X + "Expired" symbol request');
ok(b.counts.shelters === 7 && b.counts.workshopShelters === 7, 'shelters: every engine shelter drawn once (no procedural tube duplicates)');
// Materials: active tube translucent (per-model clone), expired tube opaque (shared regen wood material, unchanged).
const sharedWood = prim.assets.regenPack.materials().find((m) => m.name === 'workshop-regen:M_CCF_RegenWood');
const activeMeshes = meshesNamed(b, 'workshop-shelter:tree-shelter-active:');
const expiredMeshes = meshesNamed(b, 'workshop-shelter:tree-shelter-expired:');
const activeMat = activeMeshes[0] && activeMeshes[0].material;
ok(activeMeshes.length === 1 && activeMeshes[0].count === 4 && activeMat !== sharedWood && activeMat.transparent === true && near(activeMat.opacity, 0.55) &&
  activeMat.depthWrite === false && activeMat.map === sharedWood.map && activeMat.normalMap === sharedWood.normalMap &&
  activeMat.roughnessMap === sharedWood.roughnessMap && activeMat.alphaTest === sharedWood.alphaTest && activeMat.side === sharedWood.side,
  `shelters: active tube material is a translucent clone of the regen wood material (opacity ${activeMat && activeMat.opacity}, depthWrite false, same maps / alphaTest)`);
ok(expiredMeshes.length === 1 && expiredMeshes[0].count === 3 && expiredMeshes[0].material === sharedWood && sharedWood.transparent === false &&
  sharedWood.depthWrite === true && sharedWood.opacity === 1,
  'shelters: expired tube keeps the shared opaque regen wood material (the shared material itself is unchanged)');
const mmDiag = prim.assets.regenPack.diagnostics().modelMaterials;
ok(prim.assets.regenPack.modelMaterials().length === 1 && prim.assets.regenPack.modelMaterials()[0] === activeMat && mmDiag.length === 1 &&
  mmDiag[0].transparent === true && mmDiag[0].depthWrite === false && prim.assets.deadwoodPack.modelMaterials().length === 0,
  `shelters: exactly one per-model override material per mount (${mmDiag.map((m) => m.name).join(', ')}); the deadwood pack has none`);
// Rebuilding reuses the same override material (one clone per mount, never one per scene).
const bAgain = buildStandScene(frame([area], { sceneRevision: 2 }), prim);
ok(meshesNamed(bAgain, 'workshop-shelter:tree-shelter-active:')[0].material === activeMat && prim.assets.regenPack.modelMaterials().length === 1,
  'shelters: rebuilds share the one active-shelter override material');
bAgain.dispose();

// Undergrowth: only supplied cells, only when the overlay supplies them.
const cell = (x0, z0) => [{ xm: x0, zm: z0 }, { xm: x0 + 2.5, zm: z0 }, { xm: x0 + 2.5, zm: z0 + 2.5 }, { xm: x0, zm: z0 + 2.5 }];
const ugCells = [
  { polygon: cell(5, 5), brambleOpacity: '0.950', brackenOpacity: null },
  { polygon: cell(10, 5), brambleOpacity: null, brackenOpacity: '0.200' },
  { polygon: cell(15, 5), brambleOpacity: '0.575', brackenOpacity: '0.400' },
  { polygon: cell(20, 5), brambleOpacity: null, brackenOpacity: null },
];
const ugArea = squareArea('A', { items: [oak], overlayCells: ugCells });
const ub = buildStandScene(frame([ugArea], { overlay: 'undergrowth' }), prim);
const ug = ub.workshop.samples.undergrowth;
ok(ub.workshop.regen.undergrowth.bramble === 2 && ub.workshop.regen.undergrowth.bracken === 2 && ub.counts.undergrowthPatches === 4,
  `undergrowth: one patch per supplied cover > 0 (bramble 2, bracken 2); the empty cell draws nothing`);
ok(ug.every((u) => u.insideCell) && near(ug[0].scale, 1.15) && near(ug[1].scale, 0.85) && near(ug.find((u) => u.cellCentre[0] === 16.25 && u.kind === 'bramble').scale, workshopUndergrowthScale(0.575)),
  'undergrowth: every patch inside its supplied cell; scale from the supplied opacity only (0.95 -> 1.15, 0.2 -> 0.85)');
const pair = ug.filter((u) => u.cellCentre[0] === 16.25);
ok(pair.length === 2 && near(Math.hypot(pair[0].xM - pair[1].xM, pair[0].zM - pair[1].zM), 2 * WORKSHOP_RULES.undergrowthPairOffsetM, 1e-3) &&
  ug.filter((u) => u.cellCentre[0] !== 16.25).every((u) => near(u.xM, u.cellCentre[0], 1e-4) && near(u.zM, u.cellCentre[1], 1e-4)),
  'undergrowth: single-cover cells centred on the cell; a two-cover cell puts the patches 0.45 m either side of its centre');
const ub2 = buildStandScene(frame([ugArea], { overlay: 'undergrowth', sceneRevision: 7 }), prim);
ok(JSON.stringify(ub2.workshop.samples.undergrowth) === JSON.stringify(ug), 'undergrowth: deterministic placement across rebuilds');
const offB = buildStandScene(frame([ugArea], { overlay: 'off' }), prim);
const noneB = buildStandScene(frame([squareArea('A', { items: [oak] })], { overlay: 'undergrowth' }), prim);
ok(offB.counts.undergrowthPatches === 0 && noneB.counts.undergrowthPatches === 0 && meshesNamed(offB, 'workshop-undergrowth:').length === 0,
  'undergrowth: none when the overlay is off or when the engine supplies no cell (never invented under closed canopy)');
ok(meshesNamed(ub, 'workshop-undergrowth:').every((m) => !ub.pickableTreeMeshes.includes(m) && m.castShadow === false), 'undergrowth: display only, casts no shadow');
[ub, ub2, offB, noneB].forEach((x) => x.dispose());

// Fallback without the regen pack: procedural saplings / tubes exactly as before.
const fb = buildStandScene(frame([area]), withoutWorkshopPacks(prim));
ok(fb.counts.workshopSaplings === 0 && fb.counts.seedlingClusters === 0 && fb.counts.workshopShelters === 0 && fb.counts.saplings === 14 &&
  fb.counts.shelters === 7 && meshesNamed(fb, 'workshop-').length === 0,
  'fallback: without the regen pack, saplings / recruits / shelters keep the procedural path (no workshop mesh)');
fb.dispose();
b.dispose();
prim.dispose();
console.log(`WORKSHOP-REGEN PASS: ${passed} assertions`);
