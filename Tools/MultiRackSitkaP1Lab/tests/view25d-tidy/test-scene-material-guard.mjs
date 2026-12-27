#!/usr/bin/env node
// view25d tidy-up, Wave 2 nit F-09: createSharedPrimitives().sceneMaterial() gets the post-teardown guard its sibling helpers
// (groundTexture, competitorBadgeMaterial) already had. Deterministic Node checks (no browser, no GPU):
//   A. before teardown: one material per key, made once and reused (the Wave 2 F-08 reuse is unchanged);
//   B. after teardown: sceneMaterial returns null and never calls create(), so nothing is cached in a released mount (a material
//      there would never be disposed), exactly like groundTexture and competitorBadgeMaterial;
//   C. a stand build against a torn-down mount still gets real materials (per build) and releases them with the build; a build
//      against a live mount still takes the mount's materials and releases none of them.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-scene-material-guard.mjs
import assert from 'node:assert/strict';
import { MeshBasicMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { buildStandScene, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed += 1; console.log('PASS ' + msg); }

// ---- A. Live mount: made once per key, reused --------------------------------------------------------------------------
const mount = createSharedPrimitives();
let made = 0;
const create = () => { made += 1; const m = new MeshBasicMaterial({ color: 0x336699 }); m.name = 'probe'; return m; };
const first = mount.sceneMaterial('probe:a', create);
ok(first && first.isMaterial && mount.sceneMaterial('probe:a', create) === first && made === 1 && mount.sceneMaterialStats().count === 1,
  'live mount: a key is made once and the same material is returned again (F-08 reuse unchanged)');
let firstDisposed = 0;
first.addEventListener('dispose', () => { firstDisposed += 1; });

// ---- B. After teardown: null, nothing created or cached -------------------------------------------------------------------
mount.dispose();
const after = mount.sceneMaterial('probe:b', create);
const again = mount.sceneMaterial('probe:a', create);
ok(firstDisposed === 1 && after === null && again === null && made === 1 && mount.sceneMaterialStats().count === 0 && mount.disposed,
  'after teardown sceneMaterial returns null for new and old keys, never calls create() and caches nothing (the cached material was released once)');
ok(mount.groundTexture === null && mount.competitorBadgeMaterial === null && after === null,
  'the guard matches its siblings: groundTexture and competitorBadgeMaterial are also null after teardown');
mount.dispose();
ok(firstDisposed === 1, 'a second teardown releases nothing twice');

// ---- C. Stand builds -----------------------------------------------------------------------------------------------------
const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const items = [0, 1, 2, 3].map((i) => ({ treeId: 'MA-G-' + i, u: 5 + i * 6, v: 10, xM: 5 + i * 6, zM: 10, elevationM: 0, dbhCm: 25, heightM: 14, crownBaseM: 5, radiusM: 2,
  status: i === 1 ? 'PendingFell' : 'Living', speciesId: 'downy-birch', isCrop: false, isHabitat: false, standsAsSnag: false, decayStageIndex: -1 }));
const area = { areaId: 'MA-G', extent: { minXM: 0, minZM: 0, sideM: 30 }, polygon: [{ xm: 0, zm: 0 }, { xm: 30, zm: 0 }, { xm: 30, zm: 30 }, { xm: 0, zm: 30 }],
  groundElevations: [], planted: [], items };
const frame = { areaId: 'MA-G', mapMode: 'tree', draftIds: [], visibleAreas: [area], selection: { kind: 'none' } };
const materialsOf = (build) => {
  const out = new Set();
  build.rootGroup.traverse((o) => { for (const m of (Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []))) out.add(m); });
  return out;
};

const live = createSharedPrimitives();
const livePrims = Object.create(live, { badgeCanvasFactory: { value: fakeCanvas } });
const b1 = buildStandScene(frame, livePrims);
const liveKeys = live.sceneMaterialStats().keys;
// Cached keys return their material without calling create (the create below would throw).
const mountMats = liveKeys.map((k) => live.sceneMaterial(k, () => { throw new Error('not cached: ' + k); }));
let mountDisposed = 0;
for (const m of mountMats) m.addEventListener('dispose', () => { mountDisposed += 1; });
const inB1 = materialsOf(b1);
b1.dispose();
const b2 = buildStandScene(frame, livePrims);
const inB2 = materialsOf(b2);
// Some line materials are fetched even when that line set is empty, so only the drawn ones appear in the scene.
const drawnMount = mountMats.filter((m) => inB1.has(m));
ok(drawnMount.length >= 3 && drawnMount.every((m) => inB2.has(m)) && live.sceneMaterialStats().count === mountMats.length && mountDisposed === 0,
  `live mount: the stand build draws with ${drawnMount.length} of the ${mountMats.length} mount materials, disposes none of them and the next build reuses the same instances`);
// Scene objects in traversal order with their material (the same frame gives the same objects in the same order).
const drawnWith = (build) => {
  const out = [];
  build.rootGroup.traverse((o) => { if (o.material && !Array.isArray(o.material)) out.push({ name: o.name, material: o.material }); });
  return out;
};
const liveObjects = drawnWith(b2);
b2.dispose();

live.dispose();
const deadPrims = Object.create(live, { badgeCanvasFactory: { value: fakeCanvas } });
const b3 = buildStandScene(frame, deadPrims);
const deadObjects = drawnWith(b3);
// The objects that drew with a mount scene material in the live build now draw with a per-build material instead.
// (The walking path / gravel road layer is the mount's too and is gone after teardown; everything else keeps its place.)
const withoutPaths = liveObjects.filter((o) => !o.name.startsWith('paths-road:'));
ok(withoutPaths.length === liveObjects.length - 2 && JSON.stringify(withoutPaths.map((o) => o.name)) === JSON.stringify(deadObjects.map((o) => o.name)),
  'torn-down mount: only the walking path and gravel road are missing; every other object is drawn, in the same order');
const pairs = withoutPaths.map((o, k) => ({ live: o, dead: deadObjects[k] })).filter((p) => mountMats.includes(p.live.material));
const perBuild = [...new Set(pairs.map((p) => p.dead.material))];
let perBuildDisposed = 0;
for (const m of perBuild) m.addEventListener('dispose', () => { perBuildDisposed += 1; });
ok(pairs.length === drawnMount.length && pairs.every((p) => p.dead && p.dead.name === p.live.name && p.dead.material && p.dead.material.isMaterial &&
  !mountMats.includes(p.dead.material) && p.dead.material.type === p.live.material.type) && live.sceneMaterialStats().count === 0,
  `torn-down mount: the ${pairs.length} objects that used mount materials still draw with real materials (${perBuild.length} per-build, same types); the released mount caches none`);
b3.dispose();
ok(perBuild.length > 0 && perBuildDisposed === perBuild.length && mountDisposed === mountMats.length,
  `those ${perBuild.length} per-build materials are released with the build (no leak); the mount's own were released once by its teardown`);

console.log(`SCENE-MATERIAL-GUARD PASS: ${passed} assertions`);
