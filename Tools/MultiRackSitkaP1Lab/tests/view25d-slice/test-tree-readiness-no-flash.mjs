#!/usr/bin/env node
// U23 — no procedural fallback flash during stand startup (task MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207, requirement 2.3).
// The same frame (Sitka spruce, sessile oak, European beech, Scots pine and downy birch) is built through the real
// createAssetPrimitives with a mock Image in three CORE states:
//   pending : every asset species (Sitka / oak / beech / pine) is hidden — no visible procedural crown or trunk carries one of
//             their tree IDs, no asset batch, no contact shadow — and every one of them keeps an invisible pick proxy;
//             birch (not asset-backed) stays procedural;
//   ready   : the realistic asset layer draws Sitka / oak / beech and pine; no asset-species ID in a visible procedural batch;
//   failed  : a genuine CORE decode failure restores procedural Sitka / oak / beech (safety net) while Scots pine (its own
//             group still pending here) stays hidden with proxies, never the procedural cone.
// The adapter side (exactly one rebuild per readiness transition, CORE failure included) is covered by
// test-scots-pine-adapter-readiness.mjs (U06), updated for this behaviour.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const GEOMETRY = '../../src/Ui/multi/map/view25d/geometry.js';
const PINE = 'scots-pine';
const V2 = ['sitka-spruce', 'sessile-oak', 'beech'];
const ASSET_SPECIES = [...V2, PINE];
const pineProv = JSON.parse(readFileSync(join(dir, 'assets/pine-provenance.json'), 'utf8'));
const pineUriLens = new Set(pineProv.embeddedTextures.map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));

// Mock Image: per-src decision 'load' | 'fail' | 'hold' (held completions run on release()).
function installMockImages(decide) {
  const parked = [];
  class MockImage {
    constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; this._src = ''; }
    get src() { return this._src; }
    set src(v) {
      this._src = v;
      const how = decide(v);
      const done = () => (how === 'fail' ? this.onerror && this.onerror(new Error('mock decode error')) : this.onload && this.onload());
      if (how === 'hold') parked.push(done); else queueMicrotask(done);
    }
    decode() { return Promise.resolve(); }
  }
  globalThis.document = {};
  globalThis.Image = MockImage;
  return { release() { for (const f of parked.splice(0)) queueMicrotask(f); } };
}
function uninstallMocks() { delete globalThis.document; delete globalThis.Image; }

const items = [];
let n = 0;
for (const sp of [...ASSET_SPECIES, 'downy-birch']) {
  for (let k = 0; k < 3; k++) {
    n += 1;
    items.push({ treeId: 'MA-R-' + String(n).padStart(4, '0'), u: 4 + (n % 6) * 9, v: 4 + Math.floor(n / 6) * 9, xM: 4 + (n % 6) * 9, zM: 56 - Math.floor(n / 6) * 9,
      elevationM: 0, dbhCm: 24 + k * 4, heightM: 14 + k * 2, crownBaseM: 6, radiusM: 2.2, status: 'Living', speciesId: sp, isCrop: false });
  }
}
const FRAME = { areaId: 'MA-R', selection: null, draftIds: [], visibleAreas: [{ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], deadwoodLogs: [], items }] };
const idsOf = (sp) => items.filter((t) => t.speciesId === sp).map((t) => t.treeId);
const assetIds = new Set(ASSET_SPECIES.flatMap(idsOf));
const birchIds = new Set(idsOf('downy-birch'));

// What a build actually draws: tree IDs in visible procedural crown / trunk batches, IDs covered by invisible pick proxies,
// visible asset batches per species.
function drawState(built) {
  const out = { visibleProcIds: new Set(), proxyIds: new Set(), assetBatches: {} };
  built.rootGroup.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const lookup = (o.userData && o.userData.lookup) || [];
    const proc = o.name.startsWith('crown:') || o.name.startsWith('trunk:');
    if (proc && o.name.endsWith(':pick-proxy')) { if (!o.visible) for (const p of lookup) if (p) out.proxyIds.add(p.treeId); return; }
    if (proc && o.visible) for (const p of lookup) if (p) out.visibleProcIds.add(p.treeId);
    const m = /^asset-tree:([^:]+):/.exec(o.name);
    if (m && o.visible && o.count > 0) out.assetBatches[m[1]] = (out.assetBatches[m[1]] || 0) + 1;
  });
  return out;
}
const species = (built, id) => built.species.find((s) => s.speciesId === id);

async function withCase(tag, decide, run) {
  const G = await import(GEOMETRY + '?case=' + tag);
  const shared = G.createSharedPrimitives();
  const mocks = installMockImages(decide);
  let assets;
  try { assets = G.createAssetPrimitives(); } finally { uninstallMocks(); }
  const primitives = { ...shared, assets };
  try {
    await run({ assets, build: () => G.buildStandScene(FRAME, primitives), release: mocks.release });
  } finally {
    assets.dispose();
    shared.dispose();
  }
}

// ---- pending, then ready (same assets object, same frame) ----------------------------------------------------------------
await withCase('pending-ready', () => 'hold', async ({ assets, build, release }) => {
  ok(assets.ready === false && assets.failed === false, 'pending: CORE starts genuinely pending (ready=false, failed=false)');
  const cold = build();
  const s = drawState(cold);
  const leaked = [...s.visibleProcIds].filter((id) => assetIds.has(id));
  ok(cold.coreState === 'pending' && ASSET_SPECIES.every((sp) => species(cold, sp).renderPath === 'hidden'),
    `pending: every asset species reports renderPath 'hidden' (${ASSET_SPECIES.map((sp) => sp + '=' + species(cold, sp).renderPath).join(', ')})`);
  ok(leaked.length === 0 && Object.keys(s.assetBatches).length === 0,
    `pending: no visible procedural crown / trunk carries an asset-species tree (${leaked.length} leaked) and no asset batch is drawn`);
  ok([...assetIds].every((id) => s.proxyIds.has(id)),
    `pending: all ${assetIds.size} hidden asset-species trees keep invisible pick proxies (picking / hover still work)`);
  ok(species(cold, 'downy-birch').renderPath === 'procedural' && [...birchIds].every((id) => s.visibleProcIds.has(id)),
    'pending: the non-asset species (downy birch) keeps its procedural trees');
  ok(cold.counts.contactShadows === birchIds.size,
    `pending: contact shadows only for drawn trees (${cold.counts.contactShadows} = ${birchIds.size} birch), none for hidden asset trees`);
  ok(V2.every((sp) => species(cold, sp).crownBuilder === null && species(cold, sp).pickProxyCrownBuilder !== null),
    'pending: hidden V2 species report no drawn crown builder, only their pick-proxy builder');
  cold.dispose();

  release();
  ok((await assets.whenReady) === true && assets.ready, 'ready: releasing the images settles CORE + pine ready');
  const warm = build();
  const w = drawState(warm);
  ok(warm.coreState === 'ready' && ASSET_SPECIES.every((sp) => species(warm, sp).renderPath === 'asset' && (w.assetBatches[sp] || 0) > 0),
    `ready: the first tree frame after readiness draws the realistic asset layer for every asset species (${JSON.stringify(w.assetBatches)})`);
  ok([...w.visibleProcIds].filter((id) => assetIds.has(id)).length === 0 && [...birchIds].every((id) => w.visibleProcIds.has(id)),
    'ready: no asset-species ID in a visible procedural batch; birch stays procedural');
  warm.dispose();
});

// ---- CORE genuinely fails while the pine group is still pending --------------------------------------------------------------
await withCase('core-fail', (src) => (pineUriLens.has(src.length) ? 'hold' : 'fail'), async ({ assets, build, release }) => {
  await assets.whenCoreReady;
  ok(assets.ready === false && assets.failed === true && assets.pineState === 'pending',
    `failed: CORE decode failure recorded (failed=true) while pine is still ${assets.pineState}`);
  const built = build();
  const s = drawState(built);
  ok(built.coreState === 'failed' && V2.every((sp) => species(built, sp).renderPath === 'procedural') &&
    V2.flatMap(idsOf).every((id) => s.visibleProcIds.has(id)),
    'failed: Sitka / oak / beech fall back to their procedural trees (graceful safety net)');
  const pine = species(built, PINE);
  ok(pine.renderPath === 'hidden' && idsOf(PINE).every((id) => !s.visibleProcIds.has(id) && s.proxyIds.has(id)) && !s.assetBatches[PINE],
    'failed: Scots pine keeps its own policy — hidden with pick proxies, never the procedural cone');
  ok(built.counts.contactShadows === V2.flatMap(idsOf).length + birchIds.size,
    `failed: contact shadows for the drawn procedural V2 + birch trees only (${built.counts.contactShadows})`);
  built.dispose();
  release();
  await assets.whenPineReady;
  const later = build();
  ok(later.coreState === 'failed' && V2.every(sp => species(later, sp).renderPath === 'procedural') &&
    species(later, PINE).renderPath === 'asset' && drawState(later).assetBatches[PINE] > 0,
    'pine recovers independently while CORE remains failed');
  later.dispose();
});

// ---- Static guard: the scene cache key separates pending / failed / ready, so each transition rebuilds exactly once -------
const adapterSrc = readFileSync(join(dir, 'adapter.js'), 'utf8');
ok(/primitives\.assets\.ready \? 'assets' : primitives\.assets\.failed \? 'core-failed' : 'core-pending'/.test(adapterSrc) &&
  /await Promise\.all\(names\.map/.test(adapterSrc) && /if \(active\(\)\) failLoading\(error\)/.test(adapterSrc) &&
  /render\(lastFrame\);\s+if \(!switchingSpecies\) revealWhenDrawn\(\);/.test(adapterSrc) && !adapterSrc.includes('rebuildForReadiness'),
  'adapter keeps distinct CORE states, waits for all required groups, reports failure and reveals after drawing');

console.log(`TREE-READINESS-NO-FLASH PASS: ${passed} assertions`);
