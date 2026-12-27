#!/usr/bin/env node
// Targeted verification for MULTI-2D-HEDGEROW-HAWTHORN-OAK-BEECH-V1 (no browser, no GPU):
// - Spring Hawthorn payload integrity, SHA-256 match, all three full-detail variants, two shared 1k textures;
// - Shared materials (Lambert, COLOR_0 tint, alphaTest 0.45 cutout, DoubleSide foliage, alpha-to-coverage) & zero oak/beech texture duplication;
// - Layout: hawthorn primary hedgerow backbone (A, B and gnarled C), mature sessile oak + European beech interspersed,
//   stream willows kept, fixed mature sizes, rack-entrance gap preserved, no simulation fields;
// - Drawing: sibling group 'surround-hedgerow-trees', Spring Hawthorn LOD0, the shared oak / beech on the stand trees'
//   single LOD0 model at every distance (close-up only, 2026-12-11), exact ground contact (authored origins preserved),
//   non-pickable / presentationOnly / displayOnly / castShadow false / zero simulated trees;
// - Atomic first draw, fallback on binary pack failure or hawthorn texture decode failure (stylised broadleaf trees stay visible);
// - Mounted adapter lifecycle: stand switch disposes only per-footprint instanced meshes; destroy (x2) disposes every shared
//   geometry / material / texture exactly once; remount -> destroy leaves zero leaks.
import { browserPacks, firstDraw, generatedSource } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { setImmediate as flush } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DoubleSide, InstancedMesh, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const geometryUrl = pathToFileURL(join(view25d, 'geometry.js')).href;
const surroundUrl = pathToFileURL(join(view25d, 'surround.js')).href;
const adapterUrl = pathToFileURL(join(view25d, 'adapter.js')).href;
const sha = (b) => createHash('sha256').update(b).digest('hex');

const springSha = '7d9b7d1a004f5d1bc5c44055e5d831ba1ab02e80f447dd470f4c2417d75bea94';
const targets = [
  { key: 'hawthorn-bark', sha256: '47361ceb39619ed296b23762c91a8a1d59e95d02344b02429e09056069ca48af' },
  { key: 'hawthorn-foliage', sha256: 'c4863435eefc01857e71c5905c6dd4f6362c9e563204fd60a937481725a7ecc3' },
];
const geometryText = generatedSource('geometry.js');

const G = await import(geometryUrl);
const S = await import(surroundUrl);

// ---- 1. Payload integrity & provenance match --------------------------------------------------------------------------
const begin = geometryText.indexOf('// ==== BEGIN GENERATED HEDGEROW PAYLOAD');
const endMark = '// ==== END GENERATED HEDGEROW PAYLOAD ==== //';
const end = geometryText.indexOf(endMark, begin) + endMark.length + 1;
const block = geometryText.slice(begin, end);
ok(begin > 0 && Buffer.byteLength(block) === 6511637 && sha(Buffer.from(block, 'utf8')) === springSha,
  'HEDGEROW matches the pinned Spring payload');
ok(geometryText.indexOf('END GENERATED TREES PAYLOAD') < begin && end <= geometryText.indexOf('BEGIN GENERATED DEADWOOD PAYLOAD') &&
  geometryText.trimEnd().endsWith('// ==== END GENERATED REGEN PAYLOAD ==== //'),
  'HEDGEROW block sits between TREES and DEADWOOD while REGEN stays last');

const payload = G.decodeHedgerowPayload();
const expectedKeys = ['hawthorn:a:0', 'hawthorn:b:0', 'hawthorn:gnarled_c:0'];
ok(payload.format === 'ccf-view25d-hedgerow/1' && JSON.stringify(Object.keys(payload.models).sort()) === JSON.stringify(expectedKeys),
  'decoded only the three Spring variants at LOD0');
for (const [i, k] of expectedKeys.entries()) {
  const m = payload.models[k];
  assert.equal(m.triangles, [13818, 13818, 13902][i]);
  assert.equal(m.reference.trunkBaseZM, 0);
  assert.equal(m.reference.heightM, [5.78, 6.27, 5.09][i]);
  assert.deepEqual(m.primitives.map(p => p.node), ['Trunk', 'Crown']);
  assert.equal(Math.min(...m.primitives[0].position.filter((_, n) => n % 3 === 1)), 0);
  assert.equal(m.primitives[1].alpha, 'MASK');
  assert.equal(m.primitives[1].doubleSided, true);
  assert.ok(m.primitives.every(p => p.color.length === p.vertexCount * 3 && Math.min(...p.color) < 0.5 && Math.max(...p.color) > 0.9));
}
ok(true, 'workshop triangle counts, heights, ground origin, Trunk and Crown with baked shading');
assert.deepEqual(payload.textureKeys, targets.map(t => t.key));
for (const t of targets) {
  assert.equal(payload.textureMeta[t.key].width, 1024);
  assert.equal(payload.textureMeta[t.key].height, 1024);
  const re = new RegExp('"' + t.key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join');
  const m = block.match(re);
  assert.ok(m, t.key + ' uri in block');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  const raw = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(sha(raw), t.sha256, t.key + ' decoded bytes match workshop pin');
  assert.equal(geometryText.split(JSON.stringify(t.key) + ': { meta:').length - 1, 1, t.key + ' embedded once');
}
ok(true, 'both shared Spring hawthorn 1k textures embedded once and decode byte-for-byte to workshop SHA-256 pins');
ok(JSON.stringify(G.ASSET_SPECIES) === JSON.stringify(['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine']),
  'ASSET_SPECIES unchanged (hawthorn never enters stand simulation species)');

// ---- 2. Shared materials & zero oak/beech texture duplication ---------------------------------------------------------
{
  const primitives = G.createSharedPrimitives();
  const h = primitives.hedgerow;
  ok(h && h.ready && h.state === 'ready', 'Node (no Image): primitives.hedgerow ready immediately');

  const spring = ['hawthorn-01', 'hawthorn-02', 'hawthorn-03'].map(id => h.modelFor(id));
  assert.deepEqual(spring.map(m => m.variant), ['a', 'b', 'gnarled_c']);
  assert.ok(spring.every(m => m.lod === 0));
  const hBarkMats = new Set(spring.flatMap((m) => m.primitives.filter((p) => p.role === 'bark').map((p) => p.material)));
  const hFolMats = new Set(spring.flatMap((m) => m.primitives.filter((p) => p.role === 'foliage').map((p) => p.material)));
  const [hBark] = [...hBarkMats];
  const [hFol] = [...hFolMats];
  ok(hBarkMats.size === 1 && hFolMats.size === 1 && hBark.name === 'hedgerow-hawthorn-bark' && hBark.vertexColors && !hBark.normalMap &&
    hFol.name === 'hedgerow-hawthorn-foliage' && hFol.alphaTest === 0.45 && hFol.alphaToCoverage && hFol.side === DoubleSide && hFol.vertexColors && hFol.transparent === false,
    'all three Spring variants share 1 bark material (COLOR_0) and 1 foliage material (alphaTest 0.45, alpha-to-coverage, DoubleSide, COLOR_0)');

  // Oak and beech reuse the EXACT BufferGeometries from assets (no geometry copy) and stay unaffected by stand crown opacity.
  const oakH1 = h.modelFor('oak', 1);
  // Hedgerow oaks reuse the oak Pass 5 woodland (interior) form ('mature'): the surround clearance envelope fits it cleanly.
  const oakA0 = primitives.assets.modelFor('sessile-oak', 'mature');
  const beechH1 = h.modelFor('beech-02', 1);
  const beechA0 = primitives.assets.modelFor('beech', 'dominant');
  ok(oakH1.lod === 0 && beechH1.lod === 0 && oakA0.lod === 0 && oakA0.source === 'exports/sessile-oak-woodland-pass5.glb' &&
    oakH1.primitives.every((p, i) => p.geometry === oakA0.primitives[i].geometry) &&
    beechH1.primitives.every((p, i) => p.geometry === beechA0.primitives[i].geometry),
    'oak and beech hedgerow models reuse the exact LOD0 BufferGeometries of the stand trees (zero geometry copies)');
  // Close-up only: near or far, the hedgerow oak / beech draw that one LOD0 model; there is no crown shell any more.
  const oakH2 = h.modelFor('oak', 2);
  ok(oakH2 === oakH1 && h.modelFor('beech-02', 2) === beechH1 && !oakH1.primitives.some((p) => p.impostor) &&
    Object.keys(h.models).every(k => k.endsWith(':0')) && h.modelFor('hawthorn-01', 1) === h.modelFor('hawthorn-01', 2),
    'one full-detail slot per hedgerow tree at every distance');
  primitives.setCrownOpacity(true);
  ok(hFol.transparent === false && oakH1.primitives.find((p) => p.role === 'foliage').material.transparent === false &&
    beechH1.primitives.find((p) => p.role === 'foliage').material.transparent === false,
    'MG-06 stand crown-opacity toggle leaves hedgerow foliage materials opaque');
  primitives.setCrownOpacity(false);

  // ---- 2b. Conservative crownEnvelopeM vs decoded geometry (every drawn slot) + multi-fixture clearance (F-REV-01) -------
  const measuredEnvelopes = {};
  for (const modelId of Object.keys(G.HEDGEROW_MODEL_MAP)) {
    const spec = S.SURROUND_HEDGEROW_MODELS[modelId];
    assert.ok(spec && Number.isFinite(spec.crownEnvelopeM), modelId + ' has finite crownEnvelopeM');
    let maxR = 0;
    for (const lod of [0]) {
      const m = h.modelFor(modelId, lod);
      assert.ok(m, `${modelId} LOD${lod} exists`);
      // The hedgerow layer scales each model by t.h / model.reference.heightM, and the layout sizes clearance as
      // crownEnvelopeM * t.h / refHeightM; so the drawn reach, expressed at refHeightM, is r * refHeightM / model.reference.heightM.
      // For the hawthorns the two reference heights are equal (scale 1). Oak Pass 5 woodland
      // scales from 19.46 m to the layout reference of 20 m. Beech Pass 5
      // (view25d-beech-pass5-20261214): the hedgerow beeches draw the WOODLAND form (its reference height is 12.1 m; the
      // pilot beech's was 23 m), never the open-grown form; the hedgerow layer fits both beech nodes horizontally, so
      // the DRAWN reach (wood and spray vertices x crownFitXZ) is compared at 23 m.
      if (modelId === 'oak') {
        assert.equal(m.reference.heightM, 19.46, 'oak LOD' + lod + ' is the oak Pass 5 woodland form (reference height 19.46 m)');
        assert.ok(m.lod === 0 && m.source === 'exports/sessile-oak-woodland-pass5.glb', 'the hedgerow oak draws the Pass 5 woodland model at every distance');
        assert.ok(m.crownFitXZ === 1, 'oak crownFitXZ is 1: the Pass 5 woodland crown fits the envelope 6.87 / 20');
      }
      else if (modelId.startsWith('beech-')) {
        assert.equal(m.reference.heightM, 12.1, modelId + ' LOD' + lod + ' is the beech Pass 5 woodland form (reference height 12.1 m)');
        assert.ok(m.source === 'exports/european-beech-woodland-pass5.glb' && m.lod === 0, modelId + ' draws the beech Pass 5 woodland form at every distance');
        assert.equal(G.HEDGEROW_MODEL_MAP[modelId].crownEnvelopeRatio, spec.crownEnvelopeM / spec.refHeightM, modelId + ' crownEnvelopeRatio = surround crownEnvelopeM / refHeightM');
        assert.ok(m.crownFitXZ > 0 && m.crownFitXZ <= 1, modelId + ' crownFitXZ in (0, 1]');
      } else assert.equal(m.reference.heightM, spec.refHeightM, `${modelId} LOD${lod} refHeightM matches SURROUND_HEDGEROW_MODELS`);
      const toLayout = spec.refHeightM / m.reference.heightM;
      const fit = Number.isFinite(m.crownFitXZ) ? m.crownFitXZ : 1;
      for (const p of m.primitives) {
        const pos = p.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const r = Math.hypot(pos.getX(i), pos.getZ(i)) * toLayout * (p.node === 'Crown' || m.speciesId === 'beech' ? fit : 1);
          if (r > maxR) maxR = r;
        }
      }
    }
    measuredEnvelopes[modelId] = maxR;
    assert.ok(spec.crownEnvelopeM >= maxR, `${modelId}: crownEnvelopeM (${spec.crownEnvelopeM}) >= decoded max radial envelope (${maxR.toFixed(6)})`);
  }
  ok(true, 'every SURROUND_HEDGEROW_MODELS.crownEnvelopeM >= decoded max radial vertex envelope of every drawn slot (all LOD0), at the layout reference height (' +
    Object.entries(measuredEnvelopes).map(([k, v]) => `${k}=${v.toFixed(3)}<=${S.SURROUND_HEDGEROW_MODELS[k].crownEnvelopeM}`).join(', ') + ')');

  const P2 = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
  const makeRect = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
    polygon: P2([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [], items: [] });
  const makeLane = (id, x0, z0, w, l) => ({ areaId: id, extent: { minXM: x0 - 1, minZM: z0 - 1, sideM: Math.max(w, l) + 2 },
    polygon: P2([[x0, z0], [x0 + w, z0], [x0 + w, z0 + l], [x0, z0 + l]]), groundElevations: [], planted: [], items: [] });
  const multiFixtures = [
    ['two 40 x 40 m racks', [makeRect('MA-R1', 0), makeRect('MA-R2', 40)], { rackStart: { xM: 40, zM: 0 }, rackEnd: { xM: 40, zM: 40 } }],
    ['pentagon', [{ areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 45 }, polygon: P2([[0, 0], [40, 0], [40, 30], [20, 45], [0, 30]]), groundElevations: [], planted: [], items: [] }], null],
    ['16 x 80 m pine lanes', [makeLane('MA-L1', 0, 0, 16, 80), makeLane('MA-L2', 16, 0, 16, 80)], { rackStart: { xM: 16, zM: 80 }, rackEnd: { xM: 16, zM: 0 } }],
    ['three 20 x 48 m lanes', [makeLane('MA-M1', 0, 0, 20, 48), makeLane('MA-M2', 20, 0, 20, 48), makeLane('MA-M3', 40, 0, 20, 48)], null],
    ['irregular stand', [makeLane('MA-I1', 0, 0, 16, 80), makeLane('MA-I2', 16, 0, 16, 56),
      { areaId: 'MA-I3', extent: { minXM: -1, minZM: -1, sideM: 66 }, polygon: P2([[32, 0], [52, 0], [60, 40], [32, 64]]), groundElevations: [], planted: [], items: [] }], null],
  ];
  const minClear = S.SURROUND_DIMENSIONS.innerClearanceM;
  for (const [fxName, fxAreas, fxEnt] of multiFixtures) {
    const fxLayout = S.deriveSurroundLayout(fxAreas, undefined, fxEnt ? { entrance: fxEnt } : {});
    const drawnTrees = fxLayout.trees.filter((t) => t.kind !== 'willow');
    let worstEnv = Infinity;
    let worstP95 = Infinity;
    for (const t of drawnTrees) {
      const spec = S.SURROUND_HEDGEROW_MODELS[t.model];
      const dist = S.distanceOutsideFootprint(fxLayout.footprint, t.xM, t.zM);
      const envClear = dist - spec.crownEnvelopeM * (t.h / spec.refHeightM);
      const measClear = dist - measuredEnvelopes[t.model] * (t.h / spec.refHeightM);
      const p95Clear = dist - t.sx * S.SURROUND_DIMENSIONS.treePlanRadius;
      assert.ok(envClear >= minClear - 1e-9, `${fxName}: ${t.kind} ${t.model} at (${t.xM.toFixed(2)}, ${t.zM.toFixed(2)}) h=${t.h} envClear=${envClear.toFixed(4)} < ${minClear}`);
      assert.ok(measClear >= minClear - 1e-9, `${fxName}: ${t.kind} ${t.model} measClear=${measClear.toFixed(4)} < ${minClear}`);
      if (envClear < worstEnv) worstEnv = envClear;
      if (p95Clear < worstP95) worstP95 = p95Clear;
    }
    const stds = drawnTrees.filter((t) => t.kind === 'standard');
    assert.ok(stds.some((t) => t.model.startsWith('hawthorn-')) && stds.some((t) => t.model === 'oak') && stds.some((t) => t.model.startsWith('beech-')),
      `${fxName}: perimeter standards retain hawthorn, oak and beech (${stds.length} total)`);
    ok(true, `${fxName}: all ${drawnTrees.length} hedgerow trees clear >= ${minClear} m under conservative crownEnvelopeM (worst env ${worstEnv.toFixed(3)} m, worst p95 ${worstP95.toFixed(3)} m; ${stds.length} standards)`);
  }

  // ---- 3. Layout + rack entrance + drawing + ground contact + non-pickable --------------------------------------------
  const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
  const areas = [
    { areaId: 'MA-L1', extent: { minXM: -1, minZM: -1, sideM: 82 }, polygon: P([[0, 0], [16, 0], [16, 80], [0, 80]]), groundElevations: [], planted: [], items: [] },
    { areaId: 'MA-L2', extent: { minXM: 15, minZM: -1, sideM: 82 }, polygon: P([[16, 0], [32, 0], [32, 80], [16, 80]]), groundElevations: [], planted: [], items: [] },
  ];
  const entranceSpec = { rackStart: { xM: 16, zM: 80 }, rackEnd: { xM: 16, zM: 0 } };
  const layout = S.deriveSurroundLayout(areas, undefined, { entrance: entranceSpec });
  const nonWillow = layout.trees.filter((t) => t.kind !== 'willow');
  const hawthornTrees = nonWillow.filter((t) => t.model.startsWith('hawthorn-'));
  const hawthorn01 = nonWillow.filter((t) => t.model === 'hawthorn-01');
  const hawthorn03 = nonWillow.filter((t) => t.model === 'hawthorn-03');
  const hawthorn02 = nonWillow.filter((t) => t.model === 'hawthorn-02');
  const oakTrees = nonWillow.filter((t) => t.model === 'oak');
  const beechTrees = nonWillow.filter((t) => /^beech-0[123]$/.test(t.model));
  const willows = layout.trees.filter((t) => t.kind === 'willow');
  ok(hawthorn01.length > 10 && hawthorn02.length > 10 && hawthorn03.length > 10 && oakTrees.length > 10 && beechTrees.length > 10 && willows.length > 10,
    `layout mixes hawthorn-01 (${hawthorn01.length}), hawthorn-02 (${hawthorn02.length}), hawthorn-03 (${hawthorn03.length}), oak (${oakTrees.length}), beech (${beechTrees.length}) and keeps stream willows (${willows.length})`);
  const perimeterTrees = layout.trees.filter((t) => t.kind === 'standard');
  const perimHawthorn = perimeterTrees.filter((t) => t.model.startsWith('hawthorn-'));
  ok(perimHawthorn.length > perimeterTrees.length / 2 && perimeterTrees.some((t) => t.model === 'oak') && perimeterTrees.some((t) => t.model.startsWith('beech-')),
    `perimeter hedgerow standards (${perimeterTrees.length}): hawthorn primary backbone (${perimHawthorn.length}), with oak and beech interspersed`);
  ok(layout.perimeter.entrance && layout.perimeter.entrance.available && layout.perimeter.entrance.clearWidthM >= 4.5 &&
    layout.perimeter.entrance.clearWidthMaxM <= 5.5 && layout.perimeter.entrance.stemsInside === 0,
    `rack entrance gap preserved (clear ${layout.perimeter.entrance.clearWidthM}..${layout.perimeter.entrance.clearWidthMaxM} m, 0 stems inside)`);

  const sAssets = S.createSurroundAssets();
  const sLayer = S.buildSurroundLayer(layout, sAssets, {});
  const hLayer = G.buildHedgerowTreesLayer(layout, sLayer.groundAt, h);
  ok(hLayer.rootGroup.name === 'surround-hedgerow-trees' && hLayer.summary.drawn && hLayer.summary.simulatedTrees === 0 &&
    hLayer.summary.lodCounts[0] === nonWillow.length && Object.keys(hLayer.summary.lodCounts).length === 1 &&
    hLayer.summary.bySpecies.hawthorn === hawthornTrees.length && hLayer.summary.bySpecies['sessile-oak'] === oakTrees.length &&
    hLayer.summary.bySpecies.beech === beechTrees.length,
    `hedgerow layer draws ${hLayer.summary.trees} trees (all LOD0; ${hLayer.summary.drawCalls} draw calls, ${hLayer.summary.triangles} tris, 0 simulated)`);

  // Ground contact check: every instance Y == drawn groundAt(xM, zM) (zero lift, preserving authored origins).
  let maxGroundErr = 0;
  let checkedInstances = 0;
  for (const mesh of hLayer.resources().instancedMeshes) {
    const arr = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) {
      const x = arr[i * 16 + 12], y = arr[i * 16 + 13], zM = -arr[i * 16 + 14];
      maxGroundErr = Math.max(maxGroundErr, Math.abs(y - sLayer.groundAt(x, zM)));
      checkedInstances += 1;
    }
  }
  ok(checkedInstances > 0 && maxGroundErr < 1e-4, `exact ground contact across ${checkedInstances} instance matrices (max Y delta ${maxGroundErr.toExponential(2)} m; authored origins preserved)`);

  // Non-pickable / presentation-only / no shadows / raycast no-op.
  const objs = [];
  hLayer.rootGroup.traverse((o) => objs.push(o));
  ok(objs.every((o) => o.userData && o.userData.presentationOnly === true && o.userData.displayOnly === true && o.userData.pickable === false && o.userData.role === 'surround' && o.castShadow === false),
    `every hedgerow tree object flagged presentationOnly / displayOnly / non-pickable / castShadow false (${objs.length} objects)`);
  hLayer.rootGroup.updateMatrixWorld(true);
  const sampleTree = nonWillow.find((t) => t.kind === 'standard');
  const rc = new Raycaster(new Vector3(sampleTree.xM, 100, -sampleTree.zM), new Vector3(0, -1, 0));
  const stockHits = [];
  hLayer.rootGroup.traverse((o) => { if (o.isInstancedMesh) InstancedMesh.prototype.raycast.call(o, rc, stockHits); });
  ok(stockHits.length > 0 && rc.intersectObject(hLayer.rootGroup, true).length === 0,
    `hedgerow trees are never raycast targets (vertical ray through standard: ${stockHits.length} stock hits, 0 reported)`);

  hLayer.dispose();
  hLayer.dispose();
  sLayer.dispose();
  sAssets.dispose();
  primitives.dispose();
}

// ---- 4. Mounted adapter lifecycle: readiness, fallback, stand switch, disposal & remount ------------------------------
let lastScene = null;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} setClearColor() {} dispose() {} forceContextLoss() {}
  render(scene) { scene.updateMatrixWorld(true); lastScene = scene; }
}
globalThis.__HedgerowFakeRenderer = FakeRenderer;
const hook = registerHooks({
  load(url, context, next) {
    if (url.split('?')[0].endsWith('/view25d/geometry.js') && new URL(url).search) {
      const src = readFileSync(fileURLToPath(url), 'utf8');
      return { format: 'module', shortCircuit: true, source: src.replace("from './paths-road.js';", 'from ' + JSON.stringify('./paths-road.js' + new URL(url).search) + ';') };
    }
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    return {
      format: 'module', shortCircuit: true,
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__HedgerowFakeRenderer(')
        .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
    };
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

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
  polygon: P([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [], items: [] });
const treeItem = (id, x, z) => ({ treeId: id, speciesId: 'sitka-spruce', status: 'Living', u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 9, radiusM: 2.5, isCrop: false });
const standA = [{ ...rectArea('MA-R1', 0), items: [treeItem('MA-R1-0001', 20, 20)] }, { ...rectArea('MA-R2', 40), items: [treeItem('MA-R2-0001', 60, 20)] }];
const standB = [{ ...rectArea('MA-S1', 300, 100, 60), items: [treeItem('MA-S1-0001', 330, 130)] }];
const frameOf = (areas, rev) => ({ areaId: areas[0].areaId, sceneRevision: rev, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas });

const hawthornUriLens = new Set(Object.values(payload.textureMeta).map(t => t.uriBytes));

const disposeCounts = new Map();
const watch = (o) => {
  if (!o || disposeCounts.has(o)) return;
  disposeCounts.set(o, 0);
  o.addEventListener('dispose', () => disposeCounts.set(o, disposeCounts.get(o) + 1));
};
const reachable = (group) => {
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
};

// 4a. Pending -> ready -> stand switch -> double destroy -> remount -> destroy (zero leaks, zero double-dispose)
{
  const parked = [];
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; }
    set src(s) { this._s = s; parked.push(() => this.onload && this.onload()); }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const drain = async () => {
    for (let round = 0; round < 5 && parked.length > 0; round++) {
      for (const f of parked.splice(0)) f();
      await flush();
      await flush();
    }
  };
  const io = browserPacks(FakeRenderer, { images: true });
  const A = await import(adapterUrl + '?case=lifecycle');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await flush();

  const surroundChild = () => lastScene.children.find((o) => o.name === 'surround');
  const hedgerowChild = () => lastScene.children.find((o) => o.name === 'surround-hedgerow-trees');
  const broadleafMeshes = (g) => g.children.filter((c) => /^surround-tree-/.test(c.name));
  const willowMesh = (g) => g.children.find((c) => c.name === 'surround-willow');

  ok(!lastScene && A.getActiveView25dDiagnostics().renderCount === 0 && !A.getActiveView25dDiagnostics().counts,
    'held textures leave the entire first scene undrawn');
  await drain();
  await firstDraw(() => lastScene);
  const gS1 = surroundChild();
  const gH1 = hedgerowChild();
  const d1 = A.getActiveView25dDiagnostics();
  ok(d1.renderCount === 1 && d1.assets.ready, 'one complete draw includes the stand and both hedge layers');
  ok(Boolean(gH1) && lastScene.children.filter((o) => o.name === 'surround').length === 1 &&
    broadleafMeshes(gS1).every((m) => m.visible === false) && willowMesh(gS1).visible === true &&
    d1.hedgerowTrees.drawn === true && d1.hedgerowTrees.simulatedTrees === 0 &&
    d1.hedgerowTrees.bySpecies.hawthorn > 0 && d1.hedgerowTrees.bySpecies['sessile-oak'] > 0 && d1.hedgerowTrees.bySpecies.beech > 0 &&
    d1.hedgerow.textures.every((t) => t.decoded),
    `ready: sibling 'surround-hedgerow-trees' mounted (${d1.hedgerowTrees.trees} trees, ${d1.hedgerowTrees.drawCalls} draw calls), stylised broadleaf hidden, stream willows visible`);

  // Verify shared oak/beech textures in hedgerow-trees are the exact Texture instances from the stand's assets (no duplication).
  const rH1 = reachable(gH1);
  // Close-up only (2026-12-11): the oak crown shell (LOD2) and its bake are gone with the oak LOD2.
  ok(rH1.materials.size === 6 && rH1.textures.size === 8 && ![...rH1.materials].some((m) => /impostor/.test(m.name)),
    `hedgerow group uses exactly 6 shared materials (bark+foliage x 3 species) and 8 shared textures (2 hawthorn + 3 oak + 3 beech); no crown-shell material`);
  const inst1 = [...rH1.instanced];
  const shared1 = [...rH1.geometries, ...rH1.materials, ...rH1.textures];
  [...inst1, ...shared1].forEach(watch);

  // Stand switch: disposes only per-footprint InstancedMeshes; keeps shared geometries / materials / textures alive!
  a.render(frameOf(standB, 2));
  await flush();
  const gH2 = hedgerowChild();
  ok(gH2 && gH2 !== gH1 && !lastScene.children.includes(gH1) &&
    inst1.every((m) => disposeCounts.get(m) === 1) && shared1.every((o) => disposeCounts.get(o) === 0),
    `stand switch: old hedgerow group's ${inst1.length} instanced meshes disposed once; ${shared1.length} shared geometries/materials/textures preserved`);

  const rH2 = reachable(gH2);
  const inst2 = [...rH2.instanced];
  inst2.forEach(watch);

  // Destroy twice: releases current instanced meshes AND every shared geometry/material/texture exactly once!
  a.destroy();
  a.destroy();
  ok(inst2.every((m) => disposeCounts.get(m) === 1) && shared1.every((o) => disposeCounts.get(o) === 1) &&
    inst1.every((m) => disposeCounts.get(m) === 1),
    `double destroy: all ${inst2.length} instanced meshes + ${shared1.length} shared geometries/materials/textures disposed exactly once (zero leaks, zero double-dispose)`);

  // Remount -> destroy (cached images attach immediately; fresh per-mount GPU resources disposed once).
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 3) });
  await flush();
  await drain();
  await firstDraw(() => lastScene);
  const gH3 = hedgerowChild();
  ok(Boolean(gH3) && gH3 !== gH2, 'remount: fresh sibling hedgerow-trees group mounted');
  const rH3 = reachable(gH3);
  const all3 = [...rH3.instanced, ...rH3.geometries, ...rH3.materials, ...rH3.textures];
  all3.forEach(watch);
  ok(all3.every((o) => disposeCounts.get(o) === 0), `remount: all ${all3.length} fresh GPU resources live`);
  a.destroy();
  ok(all3.every((o) => disposeCounts.get(o) === 1), `remount -> destroy: all ${all3.length} GPU resources released exactly once`);
  io.restore();
}

// 4b. Injected HEDGEROW binary pack failure -> graceful fallback to stylised broadleaf trees, stand unaffected
{
  const failed = ['hedgerow'];
  const io = browserPacks(FakeRenderer, { fail: failed });
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; }
    set src(s) { this._s = s; queueMicrotask(() => this.onload && this.onload()); }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const A = await import(adapterUrl + '?case=fetch-fail');
  const a = A.createView25dRenderer();
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await firstDraw(() => lastScene);
  const d = A.getActiveView25dDiagnostics();
  const gS = lastScene.children.find((o) => o.name === 'surround');
  ok(d.hedgerow.state === 'unavailable' && /hedgerow.*503/.test(d.hedgerow.error) &&
    d.hedgerowTrees.drawn === false && d.hedgerowTrees.fallback === true &&
    !lastScene.children.some((o) => o.name === 'surround-hedgerow-trees') &&
    gS.children.filter((c) => /^surround-tree-/.test(c.name)).every((m) => m.visible === true) &&
    d.assets.ready === true && d.counts.living === 2,
    'binary pack failure: hedgerow unavailable, stylised broadleaf fallback stays visible, stand + CORE unaffected');
  failed.length = 0;
  const end = Date.now() + 5000;
  while (!a.getDiagnostics().hedgerowTrees.drawn && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 20));
  const recovered = a.getDiagnostics();
  ok(recovered.hedgerow.state === 'ready' && recovered.hedgerowTrees.drawn && recovered.assets.ready && recovered.counts.living === 2 &&
    io.requests.filter(name => name === 'hedgerow').length === 2, 'one retry restores the supplied hedgerow and keeps the stand');
  a.destroy();
  io.restore();
}

// 4c. Injected hawthorn texture decode failure -> graceful fallback to stylised broadleaf trees, stand unaffected
{
  globalThis.Image = class {
    constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; }
    set src(s) {
      this._s = s;
      queueMicrotask(() => (hawthornUriLens.has(s.length) ? this.onerror && this.onerror(new Error('mock hawthorn fail')) : this.onload && this.onload()));
    }
    get src() { return this._s; }
    decode() { return Promise.resolve(); }
  };
  const io = browserPacks(FakeRenderer, { images: true });
  const A = await import(adapterUrl + '?case=tex-fail');
  const a = A.createView25dRenderer();
  lastScene = null;
  a.mount(element(), { initialFrame: frameOf(standA, 1) });
  await firstDraw(() => lastScene);
  const d = A.getActiveView25dDiagnostics();
  const gS = lastScene.children.find((o) => o.name === 'surround');
  ok(d.hedgerow.state === 'failed' && /hawthorn/.test(d.hedgerow.error || '') &&
    d.hedgerowTrees.drawn === false && d.hedgerowTrees.fallback === true &&
    !lastScene.children.some((o) => o.name === 'surround-hedgerow-trees') &&
    gS.children.filter((c) => /^surround-tree-/.test(c.name)).every((m) => m.visible === true) &&
    d.assets.ready === true && d.counts.living === 2,
    'hawthorn texture failure: hedgerow failed, stylised broadleaf fallback stays visible, stand + CORE unaffected');
  a.destroy();
  io.restore();
}

hook.deregister();
console.log(`HEDGEROW-HAWTHORN-OAK-BEECH PASS: ${passed} assertions`);
