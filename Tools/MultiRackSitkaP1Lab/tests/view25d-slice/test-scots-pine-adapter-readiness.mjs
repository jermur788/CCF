#!/usr/bin/env node
// Deterministic mounted-adapter readiness test for Scots pine (repair 2, R2 finding 1; task mrk-multi-2d-scots-pine-25d-v1).
// The real view25d/adapter.js is mounted with a fake WebGLRenderer (module load hook) and a mock Image whose completions
// are parked per group: CORE (V2 / realistic trees + ground, 16 images), PINE (6 images) and PATHS (the walking path / gravel road layer,
// 6 images; task multi-2d-view25d-paths-road-v1). Between releases NOTHING calls render() or a camera command: every switch
// must come from the adapter's own readiness rebuilds.
// Sitka Pass 5 (view25d-sitka-pass5-20261210): the realistic Sitka / oak / beech textures are now their own TREES group (10 since
// oak Pass 3, view25d-oak-pass3-single-lod0-20261212; 9 in the close-up-only TREES block, 2026-12-11; 14 with beech Pass 2,
// view25d-beech-pass2-20261211; 13 since oak Pass 2, view25d-oak-pass2-20261211; was 11 images) and CORE is the 17 V2 + ground
// images. This test keeps both in its 'core' bucket (27 images released together; 26 before oak Pass 3, 31 with the LOD2 atlases,
// 30 before beech Pass 2, 28 before oak Pass 2), so
// every case below still reads "CORE + realistic trees settle at once"; the adapter counts that as ONE rebuild because the scene
// key changes once. TREES pending after CORE (deadwood keeps drawing, Sitka hidden, one more rebuild) is covered by
// test-sitka-pass5.mjs.
//   staggered : CORE first -> V2 + the actual ground mesh switch to supplied assets while pine is still pending (pine
//               hidden); then pine -> pine drawn from assets;
//   pine-first: pine first -> pine drawn while V2 stays hidden (CORE pending) and ground procedural; then CORE -> V2 + ground;
//   jpeg-fail : CORE first -> V2 + ground switch; pine JPEG failure -> pine stays hidden, failure recorded, no procedural pine;
//   atob-fail : pine payload unavailable from the start (no pine image loads) -> CORE switch alone, pine hidden;
//   v2-fail   : CORE failure rebuilds once to the procedural V2 safety net (V2 was hidden while pending); pine then switches;
//   unmounted : destroy before any release -> later completions never rebuild or render the old mount.
//   paths-first: the path / road layer settles first -> layer drawn, but V2 stays hidden, ground procedural, pine hidden, no tree /
//               ground readiness rebuild; then CORE and pine switch exactly as without the layer;
//   paths-fail: the path / road textures fail -> layer absent, failure recorded, CORE and pine unaffected.
// The PATHS group is held (never released) through the original cases until their end, so CORE and pine are shown to switch
// while it is still pending. The workshop deadwood / regen PACKS (12 images) are parked in their own bucket, released only by
// the 'packs' cases (where PATHS stays parked); the 'paths' cases never release PACKS.
// Adapted from the R2 reviewer's reproduction E (INDEPENDENT-REVIEW-R2.md).
// Playtest 2026-12-07 (no fallback flash): while CORE is pending the V2 asset species are HIDDEN (pick proxies only), never
// drawn procedurally; a CORE failure restores the procedural V2 trees with exactly one rebuild.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';

const selfPath = fileURLToPath(import.meta.url);
const here = dirname(selfPath);
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;

const prov = JSON.parse(readFileSync(join(dir, 'assets/pine-provenance.json'), 'utf8'));
const pineUriLens = new Set(prov.embeddedTextures.map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));
const pineBlobB64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
// Workshop deadwood / regen pack textures form their own readiness groups (covered by test-workshop-readiness.mjs). Here they
// are parked in a separate 'packs' bucket and never released, so the CORE / pine rebuild contract is checked unchanged.
const packUriLens = new Set(['deadwood-provenance.json', 'regen-provenance.json']
  .flatMap((f) => JSON.parse(readFileSync(join(dir, 'assets', f), 'utf8')).embeddedTextures.map((t) => t.base64Bytes)));
// Path / road textures: data: URI lengths derived from paths-road-provenance.json exactly as for pine.
const pathsProv = JSON.parse(readFileSync(join(dir, 'assets/paths-road-provenance.json'), 'utf8'));
const pathsUriLens = new Set(pathsProv.embeddedTextures.map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));

const CASE_ORDER = [
  'staggered',
  'pine-first',
  'jpeg-fail',
  'atob-fail',
  'v2-fail',
  'unmounted',
  'remount',
  'packs',
  'packs-destroyed',
  'paths-first',
  'paths-fail',
];

const caseFlagIdx = process.argv.indexOf('--case');
const requestedCase = caseFlagIdx >= 0 ? process.argv[caseFlagIdx + 1] : null;

// Parent runner: keep every cache-isolated readiness case in its own fresh child Node process so each case loads at most
// one copy of geometry.js (full module-cache isolation within default Node 22 heap limits, zero weakened assertions).
if (!requestedCase) {
  assert.equal(pathsProv.embeddedTextures.length, 6, 'paths-road provenance lists six textures');
  assert.equal(pathsUriLens.size, 6, 'paths-road texture URI lengths are distinct');
  assert.ok([...pathsUriLens].every((n) => !pineUriLens.has(n)), 'paths-road and pine texture URI lengths do not collide');
  // The classifier checks pine, then paths, then packs: no workshop pack texture may share a length with either earlier group.
  assert.ok([...packUriLens].every((n) => !pathsUriLens.has(n) && !pineUriLens.has(n)), 'workshop pack texture URI lengths collide with neither paths-road nor pine');

  let totalPassed = 0;
  for (const name of CASE_ORDER) {
    const res = spawnSync(process.execPath, [selfPath, '--case', name], { encoding: 'utf8', env: process.env });
    if (res.stderr) process.stderr.write(res.stderr);
    const lines = (res.stdout || '').split(/\r?\n/);
    let caseCount = null;
    for (const line of lines) {
      const m = /^CASE_PASS\s+(\S+)\s+(\d+)$/.exec(line);
      if (m && m[1] === name) {
        caseCount = Number(m[2]);
      } else if (line.length > 0) {
        console.log(line);
      }
    }
    if (res.error) throw res.error;
    assert.equal(res.status, 0, `case ${name} failed with exit ${res.status} (signal ${res.signal || 'none'})`);
    assert.ok(Number.isInteger(caseCount) && caseCount > 0, `case ${name} reported assertion count`);
    totalPassed += caseCount;
  }
  assert.equal(totalPassed, 27, 'all 27 readiness assertions ran across isolated cases');
  console.log(`SCOTS-PINE-ADAPTER-READINESS PASS: ${totalPassed} assertions`);
  process.exit(0);
}

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

let renderCalls = 0;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setClearColor() {} setPixelRatio() {} dispose() {} forceContextLoss() {}
  render(scene) { renderCalls += 1; scene.updateMatrixWorld(true); globalThis.__pineDrawnScene = scene; }
}
globalThis.__PineFakeRenderer = FakeRenderer;
// Load hook: swap WebGLRenderer for the fake and give this case its own geometry.js and paths-road.js instance.
const hook = registerHooks({
  load(url, context, next) {
    if (url.split('?')[0].endsWith('/view25d/geometry.js') && new URL(url).search) {
      const src = readFileSync(fileURLToPath(url), 'utf8');
      assert.ok(src.includes("from './paths-road.js';"), 'geometry hook anchor present');
      return { format: 'module', shortCircuit: true, source: src.replace("from './paths-road.js';", 'from ' + JSON.stringify('./paths-road.js' + new URL(url).search) + ';') };
    }
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(src.includes(', WebGLRenderer }') && src.includes('new WebGLRenderer(') && src.includes("'./geometry.js'"), 'adapter hook anchors present');
    return {
      format: 'module', shortCircuit: true,
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__PineFakeRenderer(')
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

const items = ['sitka-spruce', PINE()].map((speciesId, i) => ({ treeId: 'MA-R-000' + (i + 1), speciesId, status: 'Living', u: 20 + i * 20, v: 30, xM: 20 + i * 20, zM: 30,
  elevationM: 0, dbhCm: 36, heightM: 20, crownBaseM: 11.8, radiusM: 3.1, isCrop: false }));
function PINE() { return 'scots-pine'; }
const frame = { areaId: 'MA-R', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [{ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], items }] };

async function mountCase(mode) {
  // coreLens: data: URI length of every image parked in the 'core' bucket (tells the CORE and TREES images apart).
  const parked = { pine: [], core: [], packs: [], paths: [], coreLens: [] };
  const fails = (src, group) => (mode === 'jpeg-fail' && group === 'pine' && src.startsWith('data:image/jpeg')) || (mode === 'v2-fail' && group === 'core') ||
    (mode === 'paths-fail' && group === 'paths');
  globalThis.Image = class {
    set src(s) {
      const group = pineUriLens.has(s.length) ? 'pine' : pathsUriLens.has(s.length) ? 'paths' : packUriLens.has(s.length) ? 'packs' : 'core';
      if (group === 'core') parked.coreLens.push(s.length);
      parked[group].push(() => (fails(s, group) ? this.onerror && this.onerror(new Error('mock')) : this.onload && this.onload()));
    }
    decode() { return Promise.resolve(); }
  };
  const realAtob = globalThis.atob;
  if (mode === 'atob-fail') globalThis.atob = (s) => { if (s.length === pineBlobB64) throw new Error('injected pine atob'); return realAtob(s); };
  const A = await import(adapterUrl + '?case=' + mode);
  const a = A.createView25dRenderer();
  try {
    a.mount(element(), { initialFrame: frame });
  } finally {
    globalThis.atob = realAtob;
  }
  const d = () => A.getActiveView25dDiagnostics();
  const groundMap = () => {
    let out = null;
    globalThis.__pineDrawnScene.traverse((o) => { if (o.userData && o.userData.hitKind === 'ground' && o.userData.areaId === 'MA-R') out = o.material.map ? o.material.map.name : null; });
    return out;
  };
  // Path / road meshes in the scene the fake renderer actually drew last.
  const pathsMeshes = () => {
    const out = [];
    globalThis.__pineDrawnScene.traverse((o) => { if (o.isMesh && o.userData && typeof o.userData.role === 'string' && o.userData.role.startsWith('paths-road:')) out.push(o.userData.role); });
    return out.sort();
  };
  const state = () => {
    const q = d();
    const sp = (id) => q.species.find((s) => s.speciesId === id);
    return {
      core: q.assets.ready, failed: q.assets.failed, pine: q.assets.pine.state, pineError: q.assets.pine.error,
      v2: sp('sitka-spruce').renderPath, pineDraw: sp(PINE()).renderPath, rebuilds: q.assets.assetRebuilds, readyMs: q.assets.readyAfterMountMs,
      ground: groundMap(),
      paths: q.ground.pathsRoad.state, pathsDrawn: q.ground.pathsRoad.drawn, pathsError: q.ground.pathsRoad.error, pathsMeshes: pathsMeshes(),
      build: q.ground, // a new object per buildStandScene: identity tells whether the scene was rebuilt
      proceduralPineCrowns: q.meshes.filter((m) => m.name.startsWith('crown:pine') && m.role !== 'pick-proxy').length,
      // Every visible procedural crown batch (this frame has only Sitka spruce and Scots pine, both asset species).
      proceduralCrowns: q.meshes.filter((m) => m.name.startsWith('crown:') && m.role !== 'pick-proxy').length,
      pineAssetBatches: q.assets.treeLayer && q.assets.treeLayer.bySpecies && q.assets.treeLayer.bySpecies[PINE()] ? q.assets.treeLayer.bySpecies[PINE()].drawnBatches : 0,
    };
  };
  const release = async (group) => { for (const f of parked[group].splice(0)) f(); await flush(); await flush(); };
  return { a, d, state, release, parked };
}

const isAssetGround = (g) => typeof g === 'string' && g.startsWith('asset:');

const CASES = {
  // staggered: CORE first, pine held.
  async staggered() {
    const c = await mountCase('staggered');
    const cold = c.state();
    // 29 'core'-bucket images since Sitka Pass 6 + Oak Pass 4 (2026-12-14): CORE = 11 V2 + 6 ground = 17; TREES = 12 (4 per species).
    const treesProv = JSON.parse(readFileSync(join(dir, 'assets/trees-provenance.json'), 'utf8'));
    const treesUriLens = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));
    const parkedTrees = c.parked.core.length > 0 ? c.parked.coreLens.filter((n) => treesUriLens.has(n)).length : 0;
    ok(c.parked.core.length === 29 && parkedTrees === 12 && c.parked.pine.length === 6 && c.parked.paths.length === 6 && cold.v2 === 'hidden' && cold.pineDraw === 'hidden' &&
      !isAssetGround(cold.ground) && cold.proceduralPineCrowns === 0 && cold.proceduralCrowns === 0 && cold.rebuilds === 0 && cold.paths === 'pending' && !cold.pathsDrawn && cold.pathsMeshes.length === 0,
      `staggered: cold mount parks 17 CORE + ${parkedTrees} TREES (in the 'core' bucket) + 6 pine + 6 paths-road images; V2 hidden (no procedural flash), ground ${cold.ground}, pine hidden, no procedural crown at all, path / road layer pending and absent`);
    const rendersBefore = renderCalls;
    await c.release('core');
    const mid = c.state();
    ok(mid.core === true && mid.pine === 'pending' && mid.v2 === 'asset' && isAssetGround(mid.ground) && mid.pineDraw === 'hidden' &&
      mid.proceduralPineCrowns === 0 && mid.rebuilds === 1 && mid.readyMs === null && renderCalls > rendersBefore,
      `staggered: CORE alone triggers the automatic rebuild (no render/camera call): V2 asset, ground ${mid.ground}, pine still hidden/pending, rebuilds=${mid.rebuilds}`);
    ok(mid.paths === 'pending' && !mid.pathsDrawn && mid.pathsMeshes.length === 0, 'staggered: CORE switched while the path / road group is still pending (layer absent)');
    await c.release('pine');
    const warm = c.state();
    ok(warm.pine === 'ready' && warm.pineDraw === 'asset' && warm.pineAssetBatches > 0 && warm.v2 === 'asset' && isAssetGround(warm.ground) &&
      warm.rebuilds === 2 && warm.readyMs !== null && warm.proceduralPineCrowns === 0,
      `staggered: pine settling triggers a second automatic rebuild: pine drawn from assets (${warm.pineAssetBatches} batches), rebuilds=${warm.rebuilds}, readyAfterMountMs set`);
    ok(warm.paths === 'pending' && !warm.pathsDrawn && warm.pathsMeshes.length === 0, 'staggered: pine switched while the path / road group is still pending (layer absent)');
    const rendersBeforePaths = renderCalls;
    await c.release('paths');
    const last = c.state();
    ok(last.paths === 'ready' && last.pathsDrawn && last.pathsMeshes.includes('paths-road:path') && last.build !== warm.build && renderCalls > rendersBeforePaths &&
      last.rebuilds === 2 && last.readyMs === warm.readyMs && last.v2 === 'asset' && isAssetGround(last.ground) && last.pineDraw === 'asset',
      `staggered: paths-road settling last rebuilds the scene once to add the layer (${last.pathsMeshes.join(', ')}); trees / ground untouched, assetRebuilds stays ${last.rebuilds}`);
    c.a.destroy();
  },

  // pine-first: pine released while CORE is held.
  async 'pine-first'() {
    const c = await mountCase('pine-first');
    await c.release('pine');
    const mid = c.state();
    ok(mid.pineDraw === 'asset' && mid.pineAssetBatches > 0 && mid.v2 === 'hidden' && mid.proceduralCrowns === 0 && !isAssetGround(mid.ground) && mid.rebuilds === 1 && mid.readyMs === null,
      'pine-first: pine switches to assets on its own while V2 stays hidden (no procedural crown) and the ground keeps its fallback (CORE pending)');
    await c.release('core');
    const warm = c.state();
    ok(warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.pineDraw === 'asset' && warm.rebuilds === 2 && warm.readyMs !== null,
      'pine-first: CORE then switches V2 + ground automatically; pine stays on assets');
    c.a.destroy();
  },

  // jpeg-fail: CORE first, then pine fails.
  async 'jpeg-fail'() {
    const c = await mountCase('jpeg-fail');
    await c.release('core');
    const mid = c.state();
    ok(mid.v2 === 'asset' && isAssetGround(mid.ground) && mid.pine === 'pending' && mid.pineDraw === 'hidden' && mid.rebuilds === 1,
      'jpeg-fail: CORE switches V2 + ground while pine is pending');
    await c.release('pine');
    const warm = c.state();
    ok(warm.pine === 'failed' && /scots-pine-bark/.test(warm.pineError || '') && warm.pineDraw === 'hidden' && warm.proceduralPineCrowns === 0 &&
      warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.core === true && warm.failed === false && warm.rebuilds === 2 && warm.readyMs !== null,
      `jpeg-fail: pine failure triggers its rebuild, pine stays hidden with "${warm.pineError}", V2 + ground unaffected`);
    c.a.destroy();
  },

  // atob-fail: pine unavailable from the start.
  async 'atob-fail'() {
    const c = await mountCase('atob-fail');
    const cold = c.state();
    ok(c.parked.pine.length === 0 && cold.pine === 'unavailable' && /injected pine atob/.test(cold.pineError || '') && cold.pineDraw === 'hidden' && cold.proceduralPineCrowns === 0,
      'atob-fail: pine payload unavailable, no pine image loads, pine hidden from the first frame');
    await c.release('core');
    const warm = c.state();
    ok(warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.pineDraw === 'hidden' && warm.rebuilds === 1 && warm.readyMs !== null,
      'atob-fail: CORE alone switches V2 + ground; pine stays hidden; settled');
    c.a.destroy();
  },

  // v2-fail: CORE fails (existing fallback), pine succeeds on its own.
  async 'v2-fail'() {
    const c = await mountCase('v2-fail');
    await c.release('core');
    const mid = c.state();
    ok(mid.core === false && mid.failed === true && mid.v2 === 'procedural' && mid.proceduralCrowns > 0 && !isAssetGround(mid.ground) && mid.rebuilds === 1 &&
      mid.pineDraw === 'hidden' && mid.proceduralPineCrowns === 0,
      'v2-fail: a CORE failure rebuilds once to the procedural V2 safety net (ground procedural; pine still hidden, never the cone)');
    await c.release('pine');
    const warm = c.state();
    ok(warm.pineDraw === 'asset' && warm.pineAssetBatches > 0 && warm.v2 === 'procedural' && warm.rebuilds === 2 && warm.readyMs !== null,
      'v2-fail: pine then switches to its supplied assets on its own');
    c.a.destroy();
  },

  // unmounted: completions after destroy never touch the old mount.
  async unmounted() {
    const c = await mountCase('unmounted');
    c.a.destroy();
    const rendersAfterDestroy = renderCalls;
    await c.release('core');
    await c.release('pine');
    await c.release('paths');
    ok(renderCalls === rendersAfterDestroy && c.d() === null,
      'unmounted: CORE, pine and paths-road completions after destroy trigger no rebuild or render');
  },

  // remount: destroy and remount the same adapter while images are still pending. Only the NEW mount's subscriptions may
  // rebuild: callbacks of the old mount generation are dropped (otherwise they would add extra rebuilds to the new mount).
  async remount() {
    const c = await mountCase('remount');
    c.a.destroy();
    c.a.mount(element(), { initialFrame: frame });
    await c.release('core');
    const mid = c.state();
    ok(mid.v2 === 'asset' && isAssetGround(mid.ground) && mid.pineDraw === 'hidden' && mid.rebuilds === 1,
      `remount: CORE release rebuilds the new mount exactly once (rebuilds=${mid.rebuilds}); stale old-mount callbacks are dropped`);
    await c.release('pine');
    const warm = c.state();
    ok(warm.pineDraw === 'asset' && warm.rebuilds === 2 && warm.readyMs !== null,
      `remount: pine release adds pine with exactly one more rebuild (rebuilds=${warm.rebuilds})`);
    c.a.destroy();
  },

  // Workshop packs (deadwood / regen): their textures settle on their own. Releasing them after CORE and pine rebuilds the
  // scene through the separate packRebuilds counter (assetRebuilds unchanged).
  async packs() {
    const c = await mountCase('packs');
    ok(c.parked.packs.length === 12, `packs: 12 workshop pack images parked separately (got ${c.parked.packs.length})`);
    await c.release('core');
    await c.release('pine');
    const before = c.state();
    const q0 = c.d();
    ok(q0.assets.deadwoodPack.state === 'pending' && q0.assets.regenPack.state === 'pending' && q0.assets.packRebuilds === 0 && before.rebuilds === 2,
      `packs: CORE + pine settled (rebuilds=${before.rebuilds}) while both workshop packs stay pending (packRebuilds=${q0.assets.packRebuilds})`);
    await c.release('packs');
    const q1 = c.d();
    ok(q1.assets.deadwoodPack.state === 'ready' && q1.assets.regenPack.state === 'ready' && q1.assets.packRebuilds === 2 && c.state().rebuilds === 2 &&
      q1.workshop && q1.workshop.deadwood.state === 'ready' && q1.workshop.regen.state === 'ready',
      `packs: each pack settlement rebuilds once via packRebuilds (${q1.assets.packRebuilds}); assetRebuilds unchanged; scene built with both packs ready`);
    c.a.destroy();
  },

  // Workshop packs after destroy: pack completions never rebuild or render the old mount.
  async 'packs-destroyed'() {
    const late = await mountCase('packs-destroyed');
    await late.release('core');
    late.a.destroy();
    const rendersAfterDestroy = renderCalls;
    await late.release('packs');
    ok(renderCalls === rendersAfterDestroy && late.d() === null, 'packs: pack completions after destroy trigger no rebuild or render');
  },

  // paths-first: the path / road group settles alone while CORE and pine are held.
  async 'paths-first'() {
    const c = await mountCase('paths-first');
    const cold = c.state();
    await c.release('paths');
    const mid = c.state();
    ok(mid.paths === 'ready' && mid.pathsDrawn && mid.pathsMeshes.includes('paths-road:path') && mid.build !== cold.build,
      `paths-first: the path / road group settling alone rebuilds the scene to add the layer (${mid.pathsMeshes.join(', ')})`);
    ok(mid.v2 === 'hidden' && !isAssetGround(mid.ground) && mid.pineDraw === 'hidden' && mid.pine === 'pending' && mid.core === false &&
      mid.proceduralPineCrowns === 0 && mid.proceduralCrowns === 0 && mid.rebuilds === 0 && mid.readyMs === null,
      `paths-first: ...but drives no tree / ground readiness rebuild: V2 hidden, ground ${mid.ground}, pine hidden/pending, assetRebuilds=${mid.rebuilds}, not settled`);
    await c.release('core');
    const core = c.state();
    ok(core.v2 === 'asset' && isAssetGround(core.ground) && core.pineDraw === 'hidden' && core.rebuilds === 1 && core.readyMs === null && core.pathsDrawn,
      'paths-first: CORE then switches V2 + ground exactly as without the layer (rebuilds=1); layer kept');
    await c.release('pine');
    const warm = c.state();
    ok(warm.pineDraw === 'asset' && warm.pineAssetBatches > 0 && warm.rebuilds === 2 && warm.readyMs !== null && warm.pathsDrawn,
      'paths-first: pine then switches on its own (rebuilds=2, settled); layer kept');
    c.a.destroy();
  },

  // paths-fail: the path / road textures fail; CORE and pine are unaffected.
  async 'paths-fail'() {
    const c = await mountCase('paths-fail');
    await c.release('paths');
    const mid = c.state();
    ok(mid.paths === 'failed' && /paths-road texture/.test(mid.pathsError || '') && !mid.pathsDrawn && mid.pathsMeshes.length === 0 &&
      mid.v2 === 'hidden' && !isAssetGround(mid.ground) && mid.pineDraw === 'hidden' && mid.rebuilds === 0 && mid.readyMs === null,
      `paths-fail: path / road failure recorded ("${mid.pathsError}"), layer absent, no tree / ground readiness rebuild (assetRebuilds=${mid.rebuilds})`);
    await c.release('core');
    await c.release('pine');
    const warm = c.state();
    ok(warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.pineDraw === 'asset' && warm.core === true && warm.failed === false &&
      warm.rebuilds === 2 && warm.readyMs !== null && warm.paths === 'failed' && !warm.pathsDrawn && warm.pathsMeshes.length === 0,
      'paths-fail: CORE and pine then switch normally (rebuilds=2, settled); the layer stays absent');
    c.a.destroy();
  },
};

assert.ok(Object.prototype.hasOwnProperty.call(CASES, requestedCase), 'unknown readiness case: ' + requestedCase);
await CASES[requestedCase]();
hook.deregister();
console.log(`CASE_PASS ${requestedCase} ${passed}`);
