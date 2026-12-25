// Thin, crown-matched ground rings: deterministic Node checks of the real buildStandScene (no browser, no GPU).
// The pixels themselves are measured by drive-thin-rings.mjs in Chromium.
// Usage (from Tools/MultiRackSitkaP1Lab): node --test tests/thin-ground-rings/thin-rings.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as g from '../../src/Ui/multi/map/view25d/geometry.js';
import { Matrix4 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const mount = g.createSharedPrimitives();
const primitives = Object.create(mount, { badgeCanvasFactory: { value: fakeCanvas } });

// Crown radius and trunk diameter vary independently, from a 0.6 m sapling crown to a 5 m one.
const SIZES = [[8, 0.6], [90, 0.6], [30, 2.2], [90, 2.2], [12, 5], [90, 5]];
const treesOf = (change = {}) => SIZES.map(([dbhCm, radiusM], i) => ({ treeId: 'T-' + i, label: 'R1-' + i, speciesLabel: 'Sitka spruce', u: 6 + i * 12, v: 10, xM: 6 + i * 12, zM: 10,
  elevationM: 0, dbhCm, radiusM, heightM: 14, crownBaseM: 5, status: 'Living', isCrop: false, isHabitat: false, speciesId: 'sitka-spruce', prunePlanState: null, standsAsSnag: false,
  decayStageIndex: -1, ...change }));
const frameOf = (items, more = {}) => ({ areaId: 'A', selection: { kind: null, areaId: 'A', id: null }, mapMode: 'tree', draftIds: [], competition: null, overlay: 'off',
  spotPreviewRadiusM: Math.sqrt(1 / Math.PI), visibleAreas: [{ areaId: 'A', extent: { minXM: 0, minZM: 0, sideM: 80 },
    polygon: [{ xm: 0, zm: 0 }, { xm: 80, zm: 0 }, { xm: 80, zm: 20 }, { xm: 0, zm: 20 }], groundElevations: [], planted: [], items }], ...more });

// Every canopy-height ring in a build: its tree, the radius it is drawn at and its steps inside it. The contact with the
// unit geometry is included, so a ring that hides an enlargement in its geometry is caught too.
function ringsOf(build, items) {
  const m = new Matrix4(), out = [];
  for (const mesh of build.overheadObjects) {
    if (!mesh.isInstancedMesh || /bracket/.test(mesh.name)) continue;
    const pos = mesh.geometry.getAttribute('position');
    let min = Infinity, max = 0;
    for (let i = 0; i < pos.count; i += 1) { const r = Math.hypot(pos.getX(i), pos.getZ(i)); min = Math.min(min, r); max = Math.max(max, r); }
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, m);
      const e = m.elements, tree = items.find((t) => Math.abs(t.xM - e[12]) < 1e-3);
      out.push({ name: mesh.name, material: mesh.material, tree, innerM: min * Math.hypot(e[0], e[1], e[2]), outerM: max * Math.hypot(e[0], e[1], e[2]), insetPx: Math.hypot(e[4], e[5], e[6]) - 1 });
    }
  }
  return out;
}
const all = SIZES.map((_, i) => ({ areaId: 'A', treeId: 'T-' + i }));
const KINDS = {
  'Crop Tree': [{ isCrop: true }],
  'Habitat Tree': [{ isHabitat: true }],
  'Crop candidate': [{}, { candidateHalos: { crop: all, habitat: [] } }],
  'Habitat candidate': [{}, { candidateHalos: { crop: [], habitat: all } }],
  'pending Fell': [{ status: 'PendingFell' }],
  'approved Fell': [{ status: 'ApprovedFell' }],
  'draft Fell': [{}, { draftIds: all.map((t) => t.treeId) }],
  'pending Prune': [{ prunePlanState: 'PendingPrune' }],
  'approved Prune': [{ prunePlanState: 'ApprovedPrune' }],
  'proposed Crop Tree': [{}, { extendPreview: { crop: all, habitat: [], removal: [] } }],
  'proposed Habitat Tree': [{}, { extendPreview: { crop: [], habitat: all, removal: [] } }],
  'proposed felling': [{}, { extendPreview: { crop: [], habitat: [], removal: all } }],
  'previewed extraction rack': [{}, { extractionRacks: { executed: [], staged: null, preview: { trees: all } } }],
};

for (const [kind, [change, more]] of Object.entries(KINDS)) {
  test(`${kind}: a thin line exactly on the engine crown radius, whatever the trunk diameter`, () => {
    const items = treesOf(change), build = g.buildStandScene(frameOf(items, more), primitives), rings = ringsOf(build, items);
    assert.equal(rings.length, items.length, 'one ring per tree');
    for (const r of rings) {
      assert.ok(Math.abs(r.innerM - r.tree.radiusM) < 1e-5 && Math.abs(r.outerM - r.tree.radiusM) < 1e-5,
        `${r.name}, dbh ${r.tree.dbhCm} cm, crown ${r.tree.radiusM} m: drawn from ${r.innerM.toFixed(3)} to ${r.outerM.toFixed(3)} m`);
      assert.ok(Math.abs(r.insetPx) < 1e-6, 'the only ring of a tree sits on the crown edge');
      assert.equal(r.material.userData.lineWidthPx, 2, 'fixed 2 px line');
      assert.equal(typeof r.material.onBeforeCompile, 'function');
      assert.equal(r.material.customProgramCacheKey(), 'ccf-thin-line');
    }
    build.dispose();
  });
}

test('several marks on one tree never share a line and never grow past the crown', () => {
  const items = treesOf({ isCrop: true, prunePlanState: 'PendingPrune' });
  const build = g.buildStandScene(frameOf(items, { draftIds: all.map((t) => t.treeId), extendPreview: { crop: [], habitat: [], removal: all } }), primitives);
  for (const tree of items) {
    const rings = ringsOf(build, items).filter((r) => r.tree === tree);
    assert.ok(rings.length >= 3, `${rings.length} rings`);
    assert.ok(rings.every((r) => r.outerM <= tree.radiusM + 1e-5 && r.insetPx >= -1e-6));
    const steps = rings.map((r) => Math.round(r.insetPx));
    assert.equal(new Set(steps).size, steps.length, 'distinct lines: ' + steps);
  }
  build.dispose();
});

test('the selection frame touches the crown it frames', () => {
  const items = treesOf(), build = g.buildStandScene(frameOf(items, { selection: { kind: 'tree', areaId: 'A', id: 'T-2' } }), primitives);
  assert.equal(build.management.brackets.halfSideM, 2.2);
  build.dispose();
});

test('the Spot Clear circle keeps its real 0.564 m radius (1 square metre)', () => {
  const build = g.buildStandScene(frameOf(treesOf(), { spotDraft: { areaId: 'A', u: 30, v: 10 } }), primitives);
  const real = Math.sqrt(1 / Math.PI), m = new Matrix4(), drawn = [];
  build.rootGroup.traverse((o) => {
    if (o.geometry !== mount.geometries.unitDottedRing || !o.isInstancedMesh) return;
    o.getMatrixAt(0, m);
    const pos = o.geometry.getAttribute('position');
    drawn.push(Math.hypot(pos.getX(0), pos.getZ(0)) * Math.hypot(m.elements[0], m.elements[1], m.elements[2]));
  });
  assert.equal(build.management.spot.draft.radiusM, real);
  assert.ok(drawn.length === 1 && Math.abs(drawn[0] - real) < 1e-5, `drawn at ${drawn} m, real ${real} m`);
  build.dispose();
});

test('no ring on the map pulses, glows or animates', () => {
  const css = readFileSync(new URL('../../src/Ui/multi/multi.css', import.meta.url), 'utf8');
  for (const name of ['mark-check-pin', 'tutorial-example-marker']) {
    const rules = [...css.matchAll(new RegExp(`[^{}]*\\.${name}[^{}]*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]);
    assert.ok(rules.length > 0, name);
    for (const rule of rules) assert.doesNotMatch(rule, /animation:\s*(?!none)|animation-name:\s*(?!none)/);
    const border = rules.map((r) => /border:\s*(\d+)px/.exec(r)).filter(Boolean).map((m) => Number(m[1]));
    assert.ok(border.length > 0 && Math.max(...border) <= 2, `${name}: ${border} px`);
  }
  assert.doesNotMatch(css, /@keyframes mark-check-pulse/);
});
