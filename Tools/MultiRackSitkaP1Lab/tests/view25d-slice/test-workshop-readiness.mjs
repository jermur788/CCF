// U11 — workshop pack readiness, failure isolation, fallback and exactly-once disposal (mock Image; no browser, no GPU).
// Each case imports a fresh geometry.js module instance (its payload / image caches are module state).
//   A. images held: both packs 'pending', the stand keeps the existing paths; after release both 'ready' and drawn.
//   B. deadwood texture decode failure: deadwood 'failed' (error recorded), regen / CORE / pine unaffected; stumps fall back.
//   C. regen texture decode failure: regen 'failed', deadwood unaffected; saplings / shelters fall back.
//   D. deadwood payload decode failure (atob): deadwood 'unavailable'; regen and CORE unaffected.
//   E. disposal: every pack geometry / material / texture disposed exactly once (asset dispose called twice), a scene
//      dispose never releases shared pack resources, and a texture completion after disposal changes nothing.
// No case may log a console error.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { squareArea } from './workshop-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}
const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const geometryUrl = pathToFileURL(join(view25d, 'geometry.js')).href;
const prov = (f) => JSON.parse(readFileSync(join(view25d, 'assets', f), 'utf8'));
const deadwoodUris = new Set(prov('deadwood-provenance.json').embeddedTextures.map((t) => t.base64Bytes));
const regenUris = new Set(prov('regen-provenance.json').embeddedTextures.map((t) => t.base64Bytes));
const deadwoodBlobB64 = prov('deadwood-provenance.json').output.binaryBlobBase64Bytes;

const consoleErrors = [];
const realError = console.error;
console.error = (...args) => { consoleErrors.push(args.map(String).join(' ')); };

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
function uninstall() { delete globalThis.Image; delete globalThis.document; }
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };

const tree = (id, x, z, extra = {}) => ({ treeId: id, u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, radiusM: 2, crownBaseM: 6,
  status: 'Living', speciesId: 'sessile-oak', standsAsSnag: false, decayStageIndex: -1, ...extra });
const area = squareArea('A', {
  items: [tree('F-1', 10, 10, { status: 'Felled', speciesId: 'sitka-spruce' }), tree('D-1', 20, 10, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 }), tree('L-1', 30, 30)],
  deadwoodLogs: [{ deadwoodId: 'W1', xM: 20, zM: 30, dbhCm: 30, heightM: 20, lengthM: 20, speciesId: 'sitka-spruce', decayStageIndex: 2, windBearing: 90 }],
  planted: [{ juvenileId: 'PJ1', speciesId: 'beech', u: 5, v: 5, heightM: 1.4 }],
  shelters: [{ shelterId: 'S1', juvenileId: 'PJ1', u: 5, v: 5, isEffective: true }],
});
const frame = { areaId: 'A', sceneRevision: 1, selection: null, draftIds: [], overlay: 'off', visibleAreas: [area] };

async function withCase(name, mode, run) {
  const mocks = installMockImages(mode);
  const realAtob = globalThis.atob;
  if (mode.atob) globalThis.atob = mode.atob(realAtob);
  try {
    const G = await import(geometryUrl + '?case=' + name);
    const prims = G.createSharedPrimitives();
    globalThis.atob = realAtob;
    await run({ G, prims, release: mocks.release });
    prims.dispose();
  } finally {
    globalThis.atob = realAtob;
    uninstall();
  }
}

// A. Held images.
await withCase('pending', { hold: true }, async ({ G, prims, release }) => {
  const a = prims.assets;
  ok(a.deadwoodPack.state === 'pending' && a.regenPack.state === 'pending' && !a.deadwoodPack.ready && !a.regenPack.ready,
    'A: both workshop packs start pending while their textures decode');
  const cold = G.buildStandScene(frame, prims);
  ok(cold.counts.workshopStumps === 0 && cold.counts.workshopSnags === 0 && cold.counts.workshopLogs === 0 && cold.counts.workshopSaplings === 0 &&
    cold.counts.workshopShelters === 0 && cold.counts.shelters === 1 &&
    // Sitka Pass 5 Repair 1 (B1): every image is held here, so the V2 deadwood textures are pending too. The V2-species stump,
    // snag and log are then hidden (stump / snag as invisible pick proxies), never drawn as procedural stand-ins.
    cold.counts.stumps === 0 && cold.counts.snags === 0 && cold.counts.fallenLogs === 0 && cold.counts.deadwoodPending === 3 &&
    !cold.meshes.some((m) => ['stump-body', 'stump-cap', 'snag', 'fallen-log'].includes(m.name)) &&
    cold.workshop.deadwood.state === 'pending' && cold.workshop.regen.state === 'pending',
    'A: pending packs draw nothing; saplings / shelters keep the existing path, and the V2 stump / snag / log wait hidden for their own V2 textures (no procedural flash)');
  cold.dispose();
  release();
  const [dw, rg] = await Promise.all([a.deadwoodPack.whenReady, a.regenPack.whenReady]);
  const warm = G.buildStandScene(frame, prims);
  ok(dw === true && rg === true && a.deadwoodPack.state === 'ready' && warm.counts.workshopStumps === 1 && warm.counts.workshopSnags === 1 &&
    warm.counts.workshopLogs === 1 && warm.counts.workshopSaplings === 1 && warm.counts.workshopShelters === 1,
    'A: after release both packs are ready and the rebuilt stand draws every workshop category');
  const diag = a.diagnostics();
  ok(diag.deadwoodPack.textures.length === 6 && diag.deadwoodPack.textures.every((t) => t.decoded) && diag.regenPack.textures.every((t) => t.decoded),
    'A: diagnostics list the 6 + 6 embedded pack textures as decoded');
  warm.dispose();
});

// B. Deadwood texture failure.
await withCase('deadwood-fail', { fail: (v) => deadwoodUris.has(v.length) }, async ({ G, prims }) => {
  const a = prims.assets;
  const [dw, rg, core, pine] = await Promise.all([a.deadwoodPack.whenReady, a.regenPack.whenReady, a.whenCoreReady, a.whenPineReady]);
  ok(dw === false && a.deadwoodPack.state === 'failed' && /embedded texture ccf-(deadwood|brash)/.test(a.deadwoodPack.error || '') &&
    rg === true && a.regenPack.state === 'ready' && core === true && pine === true && a.ready === true,
    `B: a deadwood texture failure only fails the deadwood pack (error "${a.deadwoodPack.error}"); regen, CORE and pine stay ready`);
  const b = G.buildStandScene(frame, prims);
  ok(b.counts.workshopStumps === 0 && b.counts.stumps === 1 && b.counts.snags === 1 && b.counts.fallenLogs === 1 && b.counts.workshopSaplings === 1 &&
    b.workshop.deadwood.state === 'failed',
    'B: stumps / snags / logs fall back to the existing path; saplings / shelters still use the regen pack');
  b.dispose();
});

// C. Regen texture failure.
await withCase('regen-fail', { fail: (v) => regenUris.has(v.length) }, async ({ G, prims }) => {
  const a = prims.assets;
  const [dw, rg] = await Promise.all([a.deadwoodPack.whenReady, a.regenPack.whenReady]);
  ok(rg === false && a.regenPack.state === 'failed' && dw === true && a.deadwoodPack.state === 'ready',
    'C: a regen texture failure only fails the regen pack; deadwood stays ready');
  const b = G.buildStandScene(frame, prims);
  ok(b.counts.workshopSaplings === 0 && b.counts.workshopShelters === 0 && b.counts.saplings === 1 && b.counts.shelters === 1 && b.counts.workshopStumps === 1,
    'C: saplings / shelters fall back to the procedural markers; deadwood still drawn from its pack');
  b.dispose();
});

// D. Deadwood payload decode failure.
await withCase('deadwood-atob', { atob: (real) => (s) => { if (s.length === deadwoodBlobB64) throw new Error('injected deadwood atob'); return real(s); } },
  async ({ G, prims }) => {
    const a = prims.assets;
    await a.whenReady;
    ok(a.deadwoodPack.state === 'unavailable' && /injected deadwood atob/.test(a.deadwoodPack.error) && a.regenPack.state === 'ready' && a.ready === true &&
      a.diagnostics().deadwoodPack.state === 'unavailable',
      'D: a deadwood payload decode failure makes only that pack unavailable (diagnostics say so)');
    const b = G.buildStandScene(frame, prims);
    ok(b.counts.workshopStumps === 0 && b.counts.stumps === 1 && b.counts.workshopSaplings === 1, 'D: stumps keep the existing path; regen still drawn');
    b.dispose();
  });

// E. Exactly-once disposal.
await withCase('dispose', { hold: true }, async ({ G, prims, release }) => {
  const a = prims.assets;
  const counts = new Map();
  const track = (obj) => {
    const orig = obj.dispose.bind(obj);
    counts.set(obj, 0);
    obj.dispose = () => { counts.set(obj, counts.get(obj) + 1); orig(); };
  };
  const packObjects = [];
  for (const pack of [a.deadwoodPack, a.regenPack]) {
    for (const m of [...pack.materials(), ...pack.modelMaterials()]) {
      packObjects.push(m);
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t && !packObjects.includes(t)) packObjects.push(t);
    }
    for (const model of Object.values(pack.models)) for (const p of model.primitives) if (!packObjects.includes(p.geometry)) packObjects.push(p.geometry);
  }
  packObjects.forEach(track);
  const b = G.buildStandScene(frame, prims);
  b.dispose();
  ok([...counts.values()].every((n) => n === 0), `E: a scene dispose releases its instance batches only, never the ${packObjects.length} shared pack resources`);
  a.dispose();
  a.dispose();
  ok([...counts.values()].every((n) => n === 1), `E: assets.dispose() (called twice) disposes each pack geometry / material / texture exactly once (${packObjects.length} objects)`);
  ok(a.deadwoodPack.state === 'disposed' && !a.deadwoodPack.ready && !a.regenPack.ready, 'E: disposed packs report state "disposed" and are never drawn');
  release();
  const [dw, rg] = await Promise.all([a.deadwoodPack.whenReady, a.regenPack.whenReady]);
  await flush();
  ok(dw === false && rg === false && [...counts.values()].every((n) => n === 1), 'E: texture completions after disposal resolve false and touch nothing');
});

console.error = realError;
ok(consoleErrors.length === 0, `no console errors in any case (${consoleErrors.length})`);
console.log(`WORKSHOP-READINESS PASS: ${passed} assertions`);
