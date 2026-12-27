#!/usr/bin/env node
// U17 — Lifecycle of the Option 3 countryside surround (task multi-2d-view25d-option3-surround-v1):
// - layer: every geometry, material, texture and instanced mesh the layer creates is released exactly once; a second
//   dispose() does nothing; every resource reachable from the layer's scene objects is owned by the layer or the shared
//   assets (nothing untracked); the shared assets survive a layer dispose;
// - assets: shared shapes and materials released exactly once, idempotent second dispose; building on disposed assets
//   gives an empty layer instead of throwing;
// - rebuild: build / dispose cycles on the same assets leave zero live per-layer resources;
// - mounted adapter (real adapter.js, fake WebGLRenderer, parked texture decodes): the surround is drawn as its own scene
//   group with a diagnostics summary; an ordinary scene rebuild keeps it (same footprint); a stand switch disposes the old
//   layer exactly once and builds a new one; destroy() disposes the layer and the shared assets exactly once, and a second
//   destroy() does not throw; the WebGL clear colour / scene background is the surround mist colour.
import { browserPacks, firstDraw } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import {
  SURROUND_MIST,
  SURROUND_PALETTE,
  buildSurroundLayer,
  createSurroundAssets,
  deriveSurroundLayout,
} from '../../src/Ui/multi/map/view25d/surround.js';
import { HEDGEROW_MIST } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// Counts 'dispose' events per object (Three.js dispatches one from every geometry / material / texture / InstancedMesh dispose()).
const disposeCounts = new Map();
const watch = (obj) => {
  if (!obj || disposeCounts.has(obj)) return;
  disposeCounts.set(obj, 0);
  obj.addEventListener('dispose', () => disposeCounts.set(obj, disposeCounts.get(obj) + 1));
};
const countsOf = (list) => list.map((o) => disposeCounts.get(o));
// Every geometry / material / texture reachable from a group's objects.
function reachable(group) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), instanced = new Set();
  group.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of [].concat(o.material || [])) {
      materials.add(m);
      for (const v of Object.values(m)) if (v && v.isTexture) textures.add(v);
    }
    if (o.isInstancedMesh) instanced.add(o);
  });
  return { geometries, materials, textures, instanced };
}

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
  polygon: P([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [], items: [] });

// ---- 1. Layer and assets: exactly-once disposal ------------------------------------------------------------------------
{
  const assets = createSurroundAssets();
  const shared = assets.resources();
  [...shared.geometries, ...shared.materials].forEach(watch);
  const layer = buildSurroundLayer(deriveSurroundLayout([rectArea('A', 0), rectArea('B', 40)]), assets);
  const own = layer.resources();
  const ownList = [...own.geometries, ...own.materials, ...own.textures, ...own.instancedMeshes];
  ownList.forEach(watch);
  // 10 instanced meshes: 3 stylised tree crowns + willows, 3 farm buildings, 3 cattle coats. The hedge lump meshes were removed
  // (task multi-2d-hedgerow-deblob-v1): hedgerows are drawn only as individual trees and shrubs.
  ok(own.geometries.length === 2 && own.materials.length === 1 && own.textures.length === 1 && own.instancedMeshes.length === 10 &&
    own.instancedMeshes.every((m) => !m.name.startsWith('surround-hedge')),
    `layer owns ground + lane geometry, ground material, ground map and ${own.instancedMeshes.length} instanced meshes (no hedge lumps)`);
  const r = reachable(layer.rootGroup);
  const tracked = new Set([...shared.geometries, ...shared.materials, ...ownList]);
  const untracked = [...r.geometries, ...r.materials, ...r.textures, ...r.instanced].filter((x) => !tracked.has(x));
  ok(untracked.length === 0, `every resource reachable from the layer is owned by the layer or the shared assets (${r.geometries.size} geometries, ${r.materials.size} materials, ${r.textures.size} textures)`);
  layer.dispose();
  ok(countsOf(ownList).every((n) => n === 1), `layer dispose releases each of its ${ownList.length} resources exactly once`);
  ok(layer.rootGroup.children.length === 0 && layer.disposed === true, 'layer group emptied and marked disposed');
  ok(countsOf([...shared.geometries, ...shared.materials]).every((n) => n === 0), 'shared assets untouched by a layer dispose');
  assert.doesNotThrow(() => layer.dispose());
  ok(countsOf(ownList).every((n) => n === 1), 'second layer dispose is a no-op (still exactly once)');
  assets.dispose();
  ok(countsOf([...shared.geometries, ...shared.materials]).every((n) => n === 1), `assets dispose releases each of ${shared.geometries.length + shared.materials.length} shared resources exactly once`);
  assert.doesNotThrow(() => assets.dispose());
  ok(countsOf([...shared.geometries, ...shared.materials]).every((n) => n === 1) && assets.disposed, 'second assets dispose is a no-op');
  const late = buildSurroundLayer(deriveSurroundLayout([rectArea('A', 0)]), assets);
  ok(late.summary.available === false && late.rootGroup.children.length === 0, 'building on disposed assets gives an empty layer (no throw, nothing drawn)');
  late.dispose();
}

// ---- 1b. Demo 1 layer with Core's anchors and extraction corridors (entrance gate / visible racks packet) ---------------
// The same layer plus three geometries, each with a one-line reason; no new material, texture or instanced mesh (the gate
// uses the shared matte material, the ruts and strips the shared lane material).
{
  const W = 60, L = 80, n = 3, s = 2;
  const rect = (w, so, e, no) => [{ x: w, y: so }, { x: e, y: so }, { x: e, y: no }, { x: w, y: no }];
  const corridors = [20, 40].map((c, i) => ({ corridorIndex: i, corridorId: 'ER-00' + (i + 1), westAreaId: 'MA-' + 'ABC'[i], eastAreaId: 'MA-' + 'ABC'[i + 1],
    centreXM: c, westXM: c - 2, eastXM: c + 2, southZM: 0, northZM: L, widthM: 4 }));
  const anchors = { source: 'engine:RectangularSurroundAnchors', widthM: W, lengthM: L, rackCount: n, setbackM: s,
    outerBoundary: rect(0, 0, W, L), hedgerowSetbackOutline: rect(-s, -s, W + s, L + s),
    gateway: { rackIndex: 0, corridorIndex: 0, centre: { x: 20, y: 0 }, widthM: 4, depthM: s, outwardDirection: 'South', outwardUnitNormal: { x: 0, y: -1 } },
    rackEnds: [10, 30, 50].map((x, i) => ({ rackIndex: i, south: { x, y: 0 }, north: { x, y: L } })), extractionCorridors: corridors };
  const areas = [0, 1, 2].map((i) => ({ ...rectArea('MA-' + 'ABC'[i], i * 20, 0, 20), polygon: P([[i * 20, 0], [i * 20 + 20, 0], [i * 20 + 20, L], [i * 20, L]]) }));
  const assets = createSurroundAssets();
  const shared = assets.resources();
  [...shared.geometries, ...shared.materials].forEach(watch);
  const layer = buildSurroundLayer(deriveSurroundLayout(areas, undefined, { anchors }), assets);
  const own = layer.resources();
  const ownList = [...own.geometries, ...own.materials, ...own.textures, ...own.instancedMeshes];
  ownList.forEach(watch);
  // 6 geometries: ground + lane (as before), access-road (the anchored entrance's track, as before for any entrance),
  //   entry-gate (new: the two posts and two open leaves), track-ruts (new: wheel ruts on the track), rack-strips (new: one
  //   merged strip mesh for every cleared corridor). 2 materials: ground + the access road's own gravel material (as before).
  ok(own.geometries.map((g) => g.name).join(',') === 'surround-ground,surround-lane,surround-access-road,surround-entry-gate,surround-track-ruts,surround-rack-strips' &&
    own.materials.length === 2 && own.textures.length === 1 && own.instancedMeshes.length === 10,
  `anchored layer owns 6 geometries (+ entry gate, track ruts, rack strips), 2 materials, 1 texture, ${own.instancedMeshes.length} instanced meshes`);
  const r = reachable(layer.rootGroup);
  const tracked = new Set([...shared.geometries, ...shared.materials, ...ownList]);
  ok([...r.geometries, ...r.materials, ...r.textures, ...r.instanced].every((x) => tracked.has(x)) &&
    r.materials.has(assets.materials.matte) && r.materials.has(assets.materials.lane),
  'gate / ruts / strips use only the shared matte and lane materials; every reachable resource is tracked');
  layer.dispose();
  layer.dispose();
  ok(countsOf(ownList).every((k) => k === 1) && countsOf([...shared.geometries, ...shared.materials]).every((k) => k === 0),
    `anchored layer dispose (twice) releases each of its ${ownList.length} resources exactly once; shared assets untouched`);
  assets.dispose();
  ok(countsOf([...shared.geometries, ...shared.materials]).every((k) => k === 1), 'shared matte / lane materials released exactly once with the assets');
}

// ---- 2. Rebuild cycles leave nothing live -----------------------------------------------------------------------------
{
  const assets = createSurroundAssets();
  const created = [];
  const footprints = [[rectArea('A', 0)], [rectArea('A', 0), rectArea('B', 40)], [rectArea('C', -200, 300, 60)], [rectArea('A', 0)]];
  for (const areas of footprints) {
    const layer = buildSurroundLayer(deriveSurroundLayout(areas), assets);
    const own = layer.resources();
    const list = [...own.geometries, ...own.materials, ...own.textures, ...own.instancedMeshes];
    list.forEach(watch);
    created.push(...list);
    layer.dispose();
    layer.dispose();
  }
  const live = created.filter((o) => disposeCounts.get(o) !== 1);
  // 4 builds x (2 geometries + 1 material + 1 texture + 10 instanced meshes) = 56 per-layer resources (80 before the hedge
  // lump meshes were removed).
  ok(created.length === 56 && live.length === 0, `${footprints.length} build / double-dispose cycles: ${created.length} per-layer resources, 0 live or double-released`);
  assets.dispose();
}

// ---- 3. Mounted adapter lifecycle ------------------------------------------------------------------------------------
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;

let lastScene = null;
const clearColours = [];
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {}
  setClearColor(c) { clearColours.push(c.getHex()); }
  render(scene) { scene.updateMatrixWorld(true); lastScene = scene; }
}
globalThis.__SurroundFakeRenderer = FakeRenderer;
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(src.includes(', WebGLRenderer }') && src.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true, source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__SurroundFakeRenderer(') };
  },
});
const noop = () => {};
const rect = { left: 0, top: 0, width: 800, height: 600 };
const evt = { addEventListener: noop, removeEventListener: noop };
const element = () => ({
  ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
  appendChild: noop, remove: noop, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect,
  getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
  getRootNode: () => globalThis.document, ownerDocument: globalThis.document,
});
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null };
globalThis.getComputedStyle = (x) => x.style;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
// Supply the browser image type. The pack helper decodes images before the first draw.
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } };

const item = (id, x, z) => ({ treeId: id, speciesId: 'sitka-spruce', status: 'Living', u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 9, radiusM: 2.5, isCrop: false });
const frameOf = (areas, revision) => ({ areaId: areas[0].areaId, sceneRevision: revision, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas });
const standA = [{ ...rectArea('MA-R1', 0), items: [item('MA-R1-0001', 20, 20)] }, { ...rectArea('MA-R2', 40), items: [item('MA-R2-0001', 60, 20)] }];
const standB = [{ ...rectArea('MA-S1', 300, 100, 60), items: [item('MA-S1-0001', 330, 130)] }];

{
  browserPacks(FakeRenderer);
  const A = await import(adapterUrl);
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await firstDraw(() => lastScene);
  const surroundGroup = () => lastScene.children.find((o) => o.name === 'surround');
  const d = () => A.getActiveView25dDiagnostics();
  const g1 = surroundGroup();
  ok(g1 && g1.userData.presentationOnly === true && d().surround && d().surround.available && d().surround.drawn,
    `mounted: surround drawn as its own scene group (${g1 ? g1.children.length : 0} objects), diagnostics summary present`);
  ok(d().surround.footprint.maxXM === 80 && d().surround.perimeterHedge.plants > 200 && d().surround.simulatedTrees === 0, 'mounted: summary frames the 80 x 40 m stand with the perimeter hedge, zero simulated trees');
  ok(lastScene.background.getHex() === SURROUND_PALETTE.mist && clearColours.includes(SURROUND_PALETTE.mist), 'mounted: scene background and clear colour are the surround mist colour');
  ok(HEDGEROW_MIST.colorHex === SURROUND_PALETTE.mist && HEDGEROW_MIST.nearShare === SURROUND_MIST.nearShare &&
    HEDGEROW_MIST.hazeStartM === SURROUND_MIST.hazeStartM && HEDGEROW_MIST.hazeEndM === SURROUND_MIST.hazeEndM && SURROUND_MIST.fullM === 165,
    'mounted: shared mist colour and near fade, with a 165 m horizon (mounted hedge uniforms checked by U26)');
  const hemiLight = lastScene.children.find((o) => o.isHemisphereLight);
  const dirLights = lastScene.children.filter((o) => o.isDirectionalLight);
  const sunLight = dirLights.find((o) => o.castShadow);
  const fillLight = dirLights.find((o) => !o.castShadow);
  ok(hemiLight && sunLight && fillLight &&
    hemiLight.color.getHex() === A.SUNNY_DAY_LIGHTING.hemiSkyHex && hemiLight.groundColor.getHex() === A.SUNNY_DAY_LIGHTING.hemiGroundHex && hemiLight.intensity === A.SUNNY_DAY_LIGHTING.hemiIntensity &&
    sunLight.color.getHex() === A.SUNNY_DAY_LIGHTING.sunHex && sunLight.intensity === A.SUNNY_DAY_LIGHTING.sunIntensity &&
    fillLight.color.getHex() === A.SUNNY_DAY_LIGHTING.fillHex && fillLight.intensity === A.SUNNY_DAY_LIGHTING.fillIntensity,
    'mounted: sunny Irish day lighting rig (hemisphere sky/meadow, warm-white direct sun, lifted sky-bounce fill) active');
  ok(d().counts.living === 2, 'mounted: stand counts unaffected (2 living trees)');
  const r1 = reachable(g1);
  // Per-layer resources by name. Playtest fixes: the outside access road (geometry 'surround-access-road', material
  // 'paths-road-gravel' or its plain fallback) is per layer too; its gravel TEXTURES belong to the path / road assets.
  const LAYER_GEOMETRIES = new Set(['surround-ground', 'surround-lane', 'surround-access-road']);
  const LAYER_MATERIALS = new Set(['surround-ground', 'paths-road-gravel', 'paths-road-gravel-plain']);
  const gravel = texture => texture.name.startsWith('paths-road:');
  const sharedGravel = [...r1.textures].filter(gravel);
  ok(sharedGravel.length === 3, 'all three gravel textures belong to the shared road pack');
  const layer1 = [...r1.instanced, ...[...r1.geometries].filter((x) => LAYER_GEOMETRIES.has(x.name)),
    ...[...r1.materials].filter((m) => LAYER_MATERIALS.has(m.name)), ...[...r1.textures].filter(t => !gravel(t))];
  const shared1 = [...sharedGravel, ...[...r1.geometries].filter((x) => !LAYER_GEOMETRIES.has(x.name)), ...[...r1.materials].filter((m) => !LAYER_MATERIALS.has(m.name))];
  [...layer1, ...shared1].forEach(watch);

  // An ordinary rebuild (new scene revision, same footprint) keeps the same surround layer.
  a.render(frameOf(standA, 2));
  await flush();
  ok(surroundGroup() === g1 && countsOf(layer1).every((n) => n === 0), 'scene rebuild with the same footprint keeps the surround layer (not rebuilt, nothing disposed)');

  // Stand switch: the old layer is disposed exactly once and a new one framed on the new footprint.
  a.render(frameOf(standB, 3));
  await flush();
  const g2 = surroundGroup();
  ok(g2 && g2 !== g1 && !lastScene.children.includes(g1) && d().surround.footprint.minXM === 300 && d().surround.footprint.maxZM === 160,
    'stand switch: old surround group removed, new one framed on the new stand (300..360 x 100..160)');
  ok(countsOf(layer1).every((n) => n === 1) && countsOf(shared1).every((n) => n === 0),
    `stand switch: the old layer's ${layer1.length} resources released exactly once; shared shapes / materials kept`);
  ok(lastScene.children.filter((o) => o.name === 'surround').length === 1, 'exactly one surround group in the scene');

  const r2 = reachable(g2);
  const layer2 = [...r2.instanced, ...[...r2.geometries].filter((x) => LAYER_GEOMETRIES.has(x.name)),
    ...[...r2.materials].filter((m) => LAYER_MATERIALS.has(m.name)), ...[...r2.textures].filter(t => !gravel(t))];
  layer2.forEach(watch);
  a.destroy();
  ok(countsOf(layer2).every((n) => n === 1), `destroy: the current layer's ${layer2.length} resources released exactly once`);
  ok(countsOf(shared1).every((n) => n === 1), `destroy: the ${shared1.length} shared surround shapes / materials released exactly once`);
  ok(countsOf(layer1).every((n) => n === 1), 'destroy: the earlier layer is not released a second time');
  assert.doesNotThrow(() => a.destroy());
  ok(countsOf([...layer1, ...layer2, ...shared1]).every((n) => n === 1) && A.getActiveView25dDiagnostics() === null, 'second destroy does not throw or release anything again');

  // Remount: a fresh surround, released again on destroy.
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 4) });
  await firstDraw(() => lastScene);
  const g3 = surroundGroup();
  const r3 = reachable(g3);
  const all3 = [...r3.instanced, ...r3.geometries, ...r3.materials, ...r3.textures];
  all3.forEach(watch);
  ok(g3 && g3 !== g2 && all3.every((x) => disposeCounts.get(x) === 0), 'remount: a fresh surround with fresh resources');
  a.destroy();
  ok(countsOf(all3).every((n) => n === 1), `remount then destroy: all ${all3.length} surround resources released exactly once`);
}

console.log(`SURROUND-DISPOSAL PASS: ${passed} assertions`);
