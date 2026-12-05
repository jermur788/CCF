#!/usr/bin/env node
// Deterministic mounted-adapter readiness test for Scots pine (repair 2, R2 finding 1; task mrk-multi-2d-scots-pine-25d-v1).
// The real view25d/adapter.js is mounted with a fake WebGLRenderer (module load hook) and a mock Image whose completions
// are parked per group: CORE (V2 trees + ground, 17 images) and PINE (6 images). Between releases NOTHING calls render()
// or a camera command: every switch must come from the adapter's own readiness rebuilds.
//   staggered : CORE first -> V2 + the actual ground mesh switch to supplied assets while pine is still pending (pine
//               hidden); then pine -> pine drawn from assets;
//   pine-first: pine first -> pine drawn while V2 + ground stay procedural; then CORE -> V2 + ground switch;
//   jpeg-fail : CORE first -> V2 + ground switch; pine JPEG failure -> pine stays hidden, failure recorded, no procedural pine;
//   atob-fail : pine payload unavailable from the start (no pine image loads) -> CORE switch alone, pine hidden;
//   v2-fail   : CORE failure keeps V2 + ground procedural (existing behaviour); pine then switches on its own;
//   unmounted : destroy before any release -> later completions never rebuild or render the old mount.
// Adapted from the R2 reviewer's reproduction E (INDEPENDENT-REVIEW-R2.md).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;

let renderCalls = 0;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setClearColor() {} setPixelRatio() {} dispose() {} forceContextLoss() {}
  render(scene) { renderCalls += 1; scene.updateMatrixWorld(true); globalThis.__pineDrawnScene = scene; }
}
globalThis.__PineFakeRenderer = FakeRenderer;
// Load hook: swap WebGLRenderer for the fake and give each case its own geometry.js instance (page-level caches).
const hook = registerHooks({
  load(url, context, next) {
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

const prov = JSON.parse(readFileSync(join(dir, 'assets/pine-provenance.json'), 'utf8'));
const pineUriLens = new Set(prov.embeddedTextures.map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));
const pineBlobB64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
// Workshop deadwood / regen pack textures form their own readiness groups (covered by test-workshop-readiness.mjs). Here they
// are parked in a separate 'packs' bucket and never released, so the CORE / pine rebuild contract is checked unchanged.
const packUriLens = new Set(['deadwood-provenance.json', 'regen-provenance.json']
  .flatMap((f) => JSON.parse(readFileSync(join(dir, 'assets', f), 'utf8')).embeddedTextures.map((t) => t.base64Bytes)));
const items = ['sitka-spruce', PINE()].map((speciesId, i) => ({ treeId: 'MA-R-000' + (i + 1), speciesId, status: 'Living', u: 20 + i * 20, v: 30, xM: 20 + i * 20, zM: 30,
  elevationM: 0, dbhCm: 36, heightM: 20, crownBaseM: 11.8, radiusM: 3.1, isCrop: false }));
function PINE() { return 'scots-pine'; }
const frame = { areaId: 'MA-R', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [{ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], items }] };

async function mountCase(mode) {
  const parked = { pine: [], core: [], packs: [] };
  const fails = (src, group) => (mode === 'jpeg-fail' && group === 'pine' && src.startsWith('data:image/jpeg')) || (mode === 'v2-fail' && group === 'core');
  globalThis.Image = class {
    set src(s) {
      const group = pineUriLens.has(s.length) ? 'pine' : (packUriLens.has(s.length) ? 'packs' : 'core');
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
  const state = () => {
    const q = d();
    const sp = (id) => q.species.find((s) => s.speciesId === id);
    return {
      core: q.assets.ready, failed: q.assets.failed, pine: q.assets.pine.state, pineError: q.assets.pine.error,
      v2: sp('sitka-spruce').renderPath, pineDraw: sp(PINE()).renderPath, rebuilds: q.assets.assetRebuilds, readyMs: q.assets.readyAfterMountMs,
      ground: groundMap(),
      proceduralPineCrowns: q.meshes.filter((m) => m.name.startsWith('crown:pine') && m.role !== 'pick-proxy').length,
      pineAssetBatches: q.assets.lod && q.assets.lod.bySpecies && q.assets.lod.bySpecies[PINE()] ? q.assets.lod.bySpecies[PINE()].drawnBatches : 0,
    };
  };
  const release = async (group) => { for (const f of parked[group].splice(0)) f(); await flush(); await flush(); };
  return { a, d, state, release, parked };
}

const isAssetGround = (g) => typeof g === 'string' && g.startsWith('asset:');

// staggered: CORE first, pine held.
{
  const c = await mountCase('staggered');
  const cold = c.state();
  ok(c.parked.core.length === 17 && c.parked.pine.length === 6 && cold.v2 === 'procedural' && cold.pineDraw === 'hidden' && !isAssetGround(cold.ground) &&
    cold.proceduralPineCrowns === 0 && cold.rebuilds === 0,
    `staggered: cold mount parks 17 CORE + 6 pine images; V2 procedural, ground ${cold.ground}, pine hidden, no procedural pine crown`);
  const rendersBefore = renderCalls;
  await c.release('core');
  const mid = c.state();
  ok(mid.core === true && mid.pine === 'pending' && mid.v2 === 'asset' && isAssetGround(mid.ground) && mid.pineDraw === 'hidden' &&
    mid.proceduralPineCrowns === 0 && mid.rebuilds === 1 && mid.readyMs === null && renderCalls > rendersBefore,
    `staggered: CORE alone triggers the automatic rebuild (no render/camera call): V2 asset, ground ${mid.ground}, pine still hidden/pending, rebuilds=${mid.rebuilds}`);
  await c.release('pine');
  const warm = c.state();
  ok(warm.pine === 'ready' && warm.pineDraw === 'asset' && warm.pineAssetBatches > 0 && warm.v2 === 'asset' && isAssetGround(warm.ground) &&
    warm.rebuilds === 2 && warm.readyMs !== null && warm.proceduralPineCrowns === 0,
    `staggered: pine settling triggers a second automatic rebuild: pine drawn from assets (${warm.pineAssetBatches} batches), rebuilds=${warm.rebuilds}, readyAfterMountMs set`);
  c.a.destroy();
}

// pine-first: pine released while CORE is held.
{
  const c = await mountCase('pine-first');
  await c.release('pine');
  const mid = c.state();
  ok(mid.pineDraw === 'asset' && mid.pineAssetBatches > 0 && mid.v2 === 'procedural' && !isAssetGround(mid.ground) && mid.rebuilds === 1 && mid.readyMs === null,
    'pine-first: pine switches to assets on its own while V2 + ground keep their procedural fallback (CORE pending)');
  await c.release('core');
  const warm = c.state();
  ok(warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.pineDraw === 'asset' && warm.rebuilds === 2 && warm.readyMs !== null,
    'pine-first: CORE then switches V2 + ground automatically; pine stays on assets');
  c.a.destroy();
}

// jpeg-fail: CORE first, then pine fails.
{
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
}

// atob-fail: pine unavailable from the start.
{
  const c = await mountCase('atob-fail');
  const cold = c.state();
  ok(c.parked.pine.length === 0 && cold.pine === 'unavailable' && /injected pine atob/.test(cold.pineError || '') && cold.pineDraw === 'hidden' && cold.proceduralPineCrowns === 0,
    'atob-fail: pine payload unavailable, no pine image loads, pine hidden from the first frame');
  await c.release('core');
  const warm = c.state();
  ok(warm.v2 === 'asset' && isAssetGround(warm.ground) && warm.pineDraw === 'hidden' && warm.rebuilds === 1 && warm.readyMs !== null,
    'atob-fail: CORE alone switches V2 + ground; pine stays hidden; settled');
  c.a.destroy();
}

// v2-fail: CORE fails (existing fallback), pine succeeds on its own.
{
  const c = await mountCase('v2-fail');
  await c.release('core');
  const mid = c.state();
  ok(mid.core === false && mid.failed === true && mid.v2 === 'procedural' && !isAssetGround(mid.ground) && mid.rebuilds === 0 && mid.pineDraw === 'hidden',
    'v2-fail: a CORE failure keeps V2 + ground procedural exactly as before (no rebuild)');
  await c.release('pine');
  const warm = c.state();
  ok(warm.pineDraw === 'asset' && warm.pineAssetBatches > 0 && warm.v2 === 'procedural' && warm.rebuilds === 1 && warm.readyMs !== null,
    'v2-fail: pine then switches to its supplied assets on its own');
  c.a.destroy();
}

// unmounted: completions after destroy never touch the old mount.
{
  const c = await mountCase('unmounted');
  c.a.destroy();
  const rendersAfterDestroy = renderCalls;
  await c.release('core');
  await c.release('pine');
  ok(renderCalls === rendersAfterDestroy && c.d() === null,
    'unmounted: CORE and pine completions after destroy trigger no rebuild or render');
}

// remount: destroy and remount the same adapter while images are still pending. Only the NEW mount's subscriptions may
// rebuild: callbacks of the old mount generation are dropped (otherwise they would add extra rebuilds to the new mount).
{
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
}

// Workshop packs (deadwood / regen): their textures settle on their own. Releasing them after CORE and pine rebuilds the
// scene through the separate packRebuilds counter (assetRebuilds unchanged), and after destroy nothing rebuilds or renders.
{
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
  const late = await mountCase('packs-destroyed');
  await late.release('core');
  late.a.destroy();
  const rendersAfterDestroy = renderCalls;
  await late.release('packs');
  ok(renderCalls === rendersAfterDestroy && late.d() === null, 'packs: pack completions after destroy trigger no rebuild or render');
}

hook.deregister();
console.log(`SCOTS-PINE-ADAPTER-READINESS PASS: ${passed} assertions`);
