#!/usr/bin/env node
// Deterministic Node assertions for Scots pine readiness (repair of independent-review finding 2,
// task mrk-multi-2d-scots-pine-25d-v1). Uses a mock `document` + `Image` so createAssetPrimitives takes its browser path,
// and a fresh geometry.js module instance per case (the page-level image cache and payload caches are module state).
//   A. valid cold mount, images held pending: V2 asset species are HIDDEN too (playtest 2026-12-07, no procedural flash),
//      and Scots pine is HIDDEN (invisible pick proxies only; no visible procedural pine crown or trunk); after release one whenReady settles
//      everything and the rebuild draws V2, ground and pine from the supplied assets;
//   B. pine JPEG decode failure: V2 + ground still become ready (renderPath asset); pine stays hidden with the failure
//      recorded for pine only;
//   C. pine payload (atob) failure: V2 + ground unaffected; pine hidden, 'unavailable', error in pine diagnostics.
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
const GEOMETRY = '../../src/Ui/multi/map/view25d/geometry.js';
const PINE = 'scots-pine';
const pineProv = JSON.parse(readFileSync(join(here, '../../src/Ui/multi/map/view25d/assets/pine-provenance.json'), 'utf8'));
const PINE_BLOB_B64_LENGTH = 4 * Math.ceil(pineProv.output.binaryBlobBytes / 3);
// Pine JPEG data: URI lengths (playtest fixes: the realistic Sitka / oak / beech bark in CORE is JPEG too, so case B fails
// only the pine JPEGs, identified exactly as test-scots-pine-adapter-readiness.mjs does, never every JPEG).
const PINE_JPEG_URI_LENGTHS = new Set(pineProv.embeddedTextures.filter((t) => t.mime === 'image/jpeg')
  .map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));
const treesProv = JSON.parse(readFileSync(join(here, '../../src/Ui/multi/map/view25d/assets/trees-provenance.json'), 'utf8'));
assert.ok(treesProv.embeddedTextures.filter((t) => t.embedded).every((t) => !PINE_JPEG_URI_LENGTHS.has(('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3))),
  'no embedded realistic tree texture shares a data: URI length with a pine JPEG');

// Mock Image: `src` assignment queues onload / onerror. `hold` parks completions until release().
function installMockImages(mode) {
  const parked = [];
  class MockImage {
    constructor() { this.onload = null; this.onerror = null; this.decoding = ''; this.width = 1024; this.height = 1024; this._src = ''; }
    get src() { return this._src; }
    set src(v) {
      this._src = v;
      const done = () => (mode.fail && mode.fail(v) ? this.onerror && this.onerror(new Error('mock decode error')) : this.onload && this.onload());
      if (mode.hold) parked.push(done); else queueMicrotask(done);
    }
    decode() { return Promise.resolve(); }
  }
  globalThis.document = {};
  globalThis.Image = MockImage;
  return { release() { mode.hold = false; for (const f of parked.splice(0)) queueMicrotask(f); } };
}
function uninstallMocks() {
  delete globalThis.document;
  delete globalThis.Image;
}

const frame = () => {
  const items = [];
  let n = 0;
  for (const sp of ['sitka-spruce', 'sessile-oak', 'beech', PINE, PINE, 'downy-birch']) {
    for (let k = 0; k < 3; k++) {
      n += 1;
      items.push({ treeId: 'MA-R-' + String(n).padStart(4, '0'), u: 4 + (n % 6) * 9, v: 4 + Math.floor(n / 6) * 9, xM: 4 + (n % 6) * 9, zM: 56 - Math.floor(n / 6) * 9,
        elevationM: 0, dbhCm: 24 + k * 4, heightM: 14 + k * 2, crownBaseM: 6, radiusM: 2.2, status: 'Living', speciesId: sp, isCrop: false });
    }
  }
  return { areaId: 'MA-R', selection: null, draftIds: [], visibleAreas: [{ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 },
    polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], deadwoodLogs: [], items }] };
};
const FRAME = frame();
const pineIds = FRAME.visibleAreas[0].items.filter((t) => t.speciesId === PINE).map((t) => t.treeId);

// What a build draws for pine: visible procedural pine batches, pine IDs in visible procedural trunk batches, pine IDs
// covered by invisible proxies, and visible pine asset batches.
function pineDrawState(built) {
  const pineSet = new Set(pineIds);
  const out = { visibleProceduralPineCrowns: 0, pineInVisibleTrunks: 0, proxyCovered: new Set(), visiblePineAssetBatches: 0 };
  built.rootGroup.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const lookup = o.userData && o.userData.lookup;
    if (o.name.startsWith('crown:pine') && !o.name.endsWith(':pick-proxy') && o.visible) out.visibleProceduralPineCrowns += 1;
    if (o.name.startsWith('trunk:') && !o.name.endsWith(':pick-proxy') && o.visible && lookup) {
      out.pineInVisibleTrunks += lookup.filter((p) => p && pineSet.has(p.treeId)).length;
    }
    if (o.name.endsWith(':pick-proxy') && lookup && !o.visible) for (const p of lookup) if (p && pineSet.has(p.treeId)) out.proxyCovered.add(p.treeId);
    if (o.name.startsWith('asset-tree:scots-pine:') && o.visible && o.count > 0) out.visiblePineAssetBatches += 1;
  });
  out.proxyCovered = out.proxyCovered.size;
  return out;
}
const species = (built, id) => built.species.find((s) => s.speciesId === id);
const v2AllAsset = (built) => ['sitka-spruce', 'sessile-oak', 'beech'].every((id) => species(built, id).renderPath === 'asset');
const v2AllProcedural = (built) => ['sitka-spruce', 'sessile-oak', 'beech'].every((id) => species(built, id).renderPath === 'procedural');
const v2AllHidden = (built) => ['sitka-spruce', 'sessile-oak', 'beech'].every((id) => species(built, id).renderPath === 'hidden');

async function withCase(tag, mode, run) {
  const G = await import(GEOMETRY + '?case=' + tag);
  const shared = G.createSharedPrimitives(); // built before the mocks: the Node (no Image) shared primitives
  const mocks = installMockImages(mode);
  let assets;
  try {
    assets = G.createAssetPrimitives();
  } finally {
    uninstallMocks();
  }
  const primitives = { ...shared, assets };
  const build = () => G.buildStandScene(FRAME, primitives);
  try {
    await run({ G, assets, build, release: mocks.release });
  } finally {
    assets.dispose();
    shared.dispose();
  }
}

// A. Valid cold mount with images pending.
await withCase('pending', { hold: true }, async ({ assets, build, release }) => {
  ok(assets.ready === false && assets.settled === false && assets.pineState === 'pending',
    'A: cold mount starts pending (ready=false, settled=false, pineState=pending)');
  const cold = build();
  const s = pineDrawState(cold);
  const pine = species(cold, PINE);
  ok(cold.renderPath === 'procedural' && cold.coreState === 'pending' && v2AllHidden(cold) && species(cold, 'downy-birch').renderPath === 'procedural',
    'A: V2 asset species are hidden (pick proxies only, no procedural flash) while their textures decode; birch stays procedural');
  ok(s.visibleProceduralPineCrowns === 0 && s.pineInVisibleTrunks === 0 && s.visiblePineAssetBatches === 0 &&
    pine.renderPath === 'hidden' && pine.assetState === 'pending' && pine.crownBuilder === null && pine.trunkBuilder === null,
    `A: pending pine draws no procedural crown/trunk and no asset batch (renderPath ${pine.renderPath}, assetState ${pine.assetState})`);
  ok(s.proxyCovered === pineIds.length && pine.pickProxyCrownBuilder === 'buildPineCrownGeometry',
    `A: every hidden pine keeps its invisible pick proxies (${s.proxyCovered}/${pineIds.length})`);
  cold.dispose();
  release();
  const settledOk = await assets.whenReady;
  ok(settledOk === true && assets.ready && assets.settled && assets.pineState === 'ready',
    'A: one whenReady settles V2 + ground + pine (true; ready, settled, pineState=ready)');
  const warm = build();
  const w = pineDrawState(warm);
  const wp = species(warm, PINE);
  const diag = assets.diagnostics();
  ok(warm.renderPath === 'asset' && v2AllAsset(warm) && wp.renderPath === 'asset' && wp.crownBuilder === 'asset:scots-pine:Crown' &&
    w.visiblePineAssetBatches > 0 && w.visibleProceduralPineCrowns === 0 && w.pineInVisibleTrunks === 0,
    `A: after readiness V2 and pine draw from supplied assets (${w.visiblePineAssetBatches} visible pine asset batches)`);
  ok(diag.textures.every((t) => t.decoded) && diag.ground.textures.every((t) => t.decoded) && diag.pine.textures.every((t) => t.decoded) &&
    diag.pine.state === 'ready' && diag.pine.error === null,
    `A: V2 (${diag.textures.length}), ground (${diag.ground.textures.length}) and pine (${diag.pine.textures.length}) textures attached`);
  warm.dispose();
});

// B. Pine JPEG textures fail to decode (V2 / realistic tree and ground textures decode).
await withCase('jpeg-fail', { fail: (src) => src.startsWith('data:image/jpeg') && PINE_JPEG_URI_LENGTHS.has(src.length) }, async ({ assets, build }) => {
  const settledOk = await assets.whenReady;
  const diag = assets.diagnostics();
  ok(settledOk === true && assets.ready && !assets.failed && assets.error === null && assets.settled,
    'B: V2 + ground readiness is unaffected by the pine JPEG failure (ready, not failed)');
  ok(assets.pineState === 'failed' && diag.pine.state === 'failed' && /scots-pine-bark/.test(diag.pine.error || ''),
    `B: the failure is recorded for pine only ("${diag.pine.error}")`);
  const built = build();
  const s = pineDrawState(built);
  const pine = species(built, PINE);
  ok(built.renderPath === 'asset' && v2AllAsset(built) && diag.ground.textures.every((t) => t.decoded),
    'B: V2 species and the ground still render from their supplied assets');
  ok(s.visibleProceduralPineCrowns === 0 && s.pineInVisibleTrunks === 0 && s.visiblePineAssetBatches === 0 &&
    pine.renderPath === 'hidden' && pine.assetState === 'failed' && s.proxyCovered === pineIds.length,
    'B: pine never falls back to the procedural cone (hidden, assetState failed, proxies kept)');
  built.dispose();
});

// C. Pine payload decode throws (atob fails only for the pine blob).
const realAtob = globalThis.atob;
globalThis.atob = (s) => {
  if (typeof s === 'string' && s.length === PINE_BLOB_B64_LENGTH) throw new Error('injected pine blob failure');
  return realAtob(s);
};
try {
  await withCase('pine-atob', {}, async ({ assets, build }) => {
    const settledOk = await assets.whenReady;
    const diag = assets.diagnostics();
    ok(settledOk === true && assets.ready && assets.settled && !assets.hasSpecies(PINE) && assets.hasSpecies('sitka-spruce'),
      'C: pine payload failure leaves V2 + ground ready; pine models unavailable');
    ok(assets.pineState === 'unavailable' && diag.pine.state === 'unavailable' && /injected pine blob failure/.test(diag.pine.error || ''),
      `C: the decode error is recorded in pine diagnostics ("${diag.pine.error}")`);
    const built = build();
    const s = pineDrawState(built);
    const pine = species(built, PINE);
    ok(built.renderPath === 'asset' && v2AllAsset(built) && s.visibleProceduralPineCrowns === 0 && s.pineInVisibleTrunks === 0 &&
      s.visiblePineAssetBatches === 0 && pine.renderPath === 'hidden' && pine.assetState === 'unavailable' && s.proxyCovered === pineIds.length,
      'C: V2 renders from assets; pine is hidden (no procedural cone), proxies kept');
    built.dispose();
  });
} finally {
  globalThis.atob = realAtob;
}

// D. The reverse: V2 + ground textures fail (every non-pine PNG), pine textures load. V2 and ground keep their existing
//    failure behaviour (failed, procedural); pine still draws from its supplied assets (its readiness is its own).
const pinePngUriLengths = new Set(pineProv.embeddedTextures.filter((t) => t.mime === 'image/png')
  .map((t) => 'data:image/png;base64,'.length + 4 * Math.ceil(t.bytes / 3)));
await withCase('core-fail', { fail: (src) => src.startsWith('data:image/png') && !pinePngUriLengths.has(src.length) }, async ({ assets, build }) => {
  const settledOk = await assets.whenReady;
  const diag = assets.diagnostics();
  ok(settledOk === true && !assets.ready && assets.failed && assets.settled && assets.pineState === 'ready' && diag.pine.error === null,
    `D: a V2/ground texture failure leaves CORE failed as before ("${assets.error}") and pine ready`);
  const built = build();
  const s = pineDrawState(built);
  const pine = species(built, PINE);
  ok(built.renderPath === 'procedural' && v2AllProcedural(built) && pine.renderPath === 'asset' && pine.crownBuilder === 'asset:scots-pine:Crown' &&
    s.visiblePineAssetBatches > 0 && s.visibleProceduralPineCrowns === 0,
    'D: V2 species fall back to procedural exactly as before while pine draws from its supplied assets');
  built.dispose();
});

// Species without supplied assets keep the generic procedural fallback in every case.
await withCase('birch', {}, async ({ assets, build }) => {
  await assets.whenReady;
  const built = build();
  const birch = species(built, 'downy-birch');
  ok(birch.renderPath === 'procedural' && birch.crownBuilder === 'buildBirchCrownGeometry',
    'downy birch (no supplied assets) keeps its procedural silhouette');
  built.dispose();
});

console.log(`SCOTS-PINE-READINESS PASS: ${passed} assertions`);
