// Disk packs and real Three.js instancing. Fixed hash examples exercise role precedence independently of the browser probe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DoubleSide, Matrix4, Quaternion, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import * as G from '../../src/Ui/multi/map/view25d/geometry.js';
import { failPack } from '../shared/woodland-packs.mjs';

let passed = 0;
function check(value, label) {
  assert.ok(value, label);
  console.log('PASS ' + label);
  passed++;
}
const species = ['sessile-oak', 'beech'];
const items = [];
for (const speciesId of species) {
  const oak = speciesId === 'sessile-oak';
  const pick = (treeId, extra) => G.pickBroadleafForm({ treeId, speciesId, heightM: 16, ...extra });
  const marked = ['T0', 'T1'].map(id => pick(id, { isCrop: true }));
  const retained = ['T0', 'T1'].map(id => pick(id, { isCrop: true, isHabitat: true }));
  check(marked.join() === 'crop_a,crop_b' && retained.join() === (oak ? 'habitat_cavity' : 'habitat_rot_fungi') + ',habitat_broken',
    speciesId + ' Crop pair and Habitat precedence');
  const ids = ['T2', 'T0', 'T4', 'T1', 'T24'];
  const expected = 'crop_a,crop_b,forked,swept,wolf';
  check(ids.map(id => pick(id)).join() === expected && [...ids].reverse().map(id => pick(id)).reverse().join() === expected,
    speciesId + ' pinned unmarked assignments independent of iteration order');
  const min = oak ? 8.5 : 5;
  check(pick('T24', { heightM: min }) === 'wolf' && pick('T24', { heightM: min - .001 }) === 'crop_a' &&
    pick('T24', { heightM: null }) === 'crop_a', speciesId + ' exact wolf boundary, below and missing height');
  check(pick('PL-T24', { isHabitat: true }) === null, speciesId + ' planted stems excluded');
  for (const form of [...expected.split(','), ...retained]) {
    const k = items.length;
    const t = { speciesId, status: 'Living', heightM: 16, dbhCm: 32, radiusM: 3.75, elevationM: 1 + k / 4,
      xM: 6 + (k % 7) * 11, zM: k < 7 ? 20 : 50, isHabitat: form.startsWith('habitat'), isCrop: form.startsWith('crop') };
    for (let i = 0; i < 500; i++) {
      t.treeId = 'ROW-' + k + '-' + i;
      if (G.pickBroadleafForm(t) === form) break;
    }
    items.push({ ...t, form });
  }
}
const area = { areaId: 'MA-F', extent: { minXM: 0, minZM: 0, sideM: 80 }, items, planted: [], groundElevations: [],
  polygon: [{ xm: 0, zm: 0 }, { xm: 80, zm: 0 }, { xm: 80, zm: 80 }, { xm: 0, zm: 80 }] };
const frame = { areaId: area.areaId, visibleAreas: [area], mapMode: 'tree', ecologicalYear: 1, selection: null, draftIds: [] };
const requested = items => G.standPacks({ visibleAreas: [{ ...area, items }] });
check(!requested([]).has('oakforms') && !requested([{ ...items[0], status: 'Felled' }]).has('oakforms') &&
  !requested([{ ...items[7], treeId: 'PL-1' }]).has('beechforms') && requested([items[0]]).has('oakforms') &&
  !requested([items[0]]).has('beechforms') && requested([items[7]]).has('beechforms'), 'only required species request form packs');

const prims = G.createSharedPrimitives();
const built = G.buildStandScene(frame, prims);
const { meshes, records, pickMeshes } = built.assetLayer;
check(records.length === 14 && meshes.length === 28 && meshes.every(m => m.isInstancedMesh && m.userData.lod === 0 && m.count === 1) &&
  pickMeshes.length === 14 && pickMeshes.every(m => m.userData.primitiveRole === 'bark'), '14 LOD0 wood and leaf pairs, all wood pickable');
check(new Set(meshes.map(m => m.material)).size === 4 && new Set(meshes.map(m => m.morphTexture)).size === 14 &&
  meshes.every(m => m.material.vertexColors && m.geometry.attributes.color && m.morphTexture &&
    (m.userData.primitiveRole !== 'foliage' || (m.material.side === DoubleSide && m.material.alphaTest ===
      (m.userData.speciesId === 'beech' ? .45 : .50)))), 'shared materials, vertex tint, double-sided cutouts and one morph texture per form');
const report = JSON.parse(readFileSync(new URL('../../src/Ui/multi/map/view25d/assets/broadleaf-forms-provenance.json', import.meta.url)));
for (const t of items) {
  const r = records.find(r => r.treeId === t.treeId);
  const model = prims.assets.modelFor(t.speciesId, r.variant);
  const pack = report.packs[t.speciesId === 'beech' ? 'beechforms' : 'oakforms'];
  const fit = pack.fit[t.form];
  const hs = t.heightM / fit.sourceHeightM, cs = t.radiusM / fit.sourceRadiusM;
  const pos = new Vector3(), q = new Quaternion(), scale = new Vector3();
  new Matrix4().fromArray(r.trunkMatrix).decompose(pos, q, scale);
  const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), G.sitkaFormYawRad(t.treeId));
  const y = 1.3 / hs;
  const hi = fit.stemProfile.findIndex(([h]) => h >= y);
  const [a, d] = fit.stemProfile[hi - 1], [b, e] = fit.stemProfile[hi];
  const diameter = d + (e - d) * (y - a) / (b - a);
  const fitted = diameter * scale.x * (1 - r.stemMorph.morphTargetInfluences[0]);
  const top = Math.max(...model.primitives.map(p => p.geometry.attributes.position.array
    .reduce((max, v, i) => i % 3 === 1 ? Math.max(v, max) : max, -Infinity)));
  check(r.growthForm === t.form && r.trunkMatrix.every((v, i) => v === r.crownMatrix[i]) &&
    pos.distanceTo(new Vector3(t.xM, t.elevationM, -t.zM)) < 1e-5 && Math.abs(1 - Math.abs(q.dot(yaw))) < 1e-6 &&
    scale.distanceTo(new Vector3(cs, hs, cs)) < 1e-5 && Math.abs(top * scale.y - t.heightM) < 1e-4 &&
    Math.abs(fitted - t.dbhCm / 100) < 1e-6 && model.primitives.reduce((n, p) => n + p.geometry.index.count / 3, 0) ===
    pack.trianglesBySlot[t.form].reduce((a, b) => a + b), t.speciesId + ' ' + t.form + ' pivot, yaw, height, radius, profile DBH and triangle count');
}
built.dispose();
prims.dispose();

// Inject a real disk read failure in a fresh pack cache. Only the missing species falls back.
const restore = failPack('oakforms', 'intentional missing oak pack');
try {
  const fallback = await import('../../src/Ui/multi/map/view25d/geometry.js?missing-oak');
  const kit = fallback.createSharedPrimitives();
  const scene = fallback.buildStandScene(frame, kit);
  check(scene.oak.draws === 'pass5' && scene.beech.draws === 'forms' && scene.assetLayer.records.length === 14 &&
    scene.assetLayer.records.every(r => r.variant.startsWith('form:') === (r.speciesId === 'beech')), 'missing oak pack preserves Pass 5 oak and all beech forms');
  scene.dispose();
  kit.dispose();
} finally { restore(); }
console.log('BROADLEAF-NODE PASS: ' + passed + ' checks');
