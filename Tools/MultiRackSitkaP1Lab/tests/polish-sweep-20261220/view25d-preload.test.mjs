// 2D polish sweep (2026-12-20) item 2: idle-time preloading of the Scots pine and Sitka spruce 2.5D packs.
// Runs under plain node (real adapter.js and geometry.js, fake WebGLRenderer, real pack bytes through the browser loader):
//   node tests/polish-sweep-20261220/view25d-preload.test.mjs
// - an oak-only stand never asks for pine / Sitka packs before it is revealed; a few seconds after the reveal, in idle time,
//   it loads 'pine', then 'sitka-spruce', then 'sitkaforms', one at a time, without redrawing the oak stand;
// - a later switch to a stand with Scots pine and Sitka spruce draws at once: no loading veil, no new pack request, neither
//   species hidden;
// - every texture the preload uploads is released exactly once by destroy(); destroy() with a preload still scheduled
//   cancels it (no request afterwards); without requestIdleCallback nothing is preloaded (packs load on demand as before).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import { browserPacks } from '../shared/woodland-packs.mjs';

let passed = 0;
function ok(cond, msg, detail) {
  assert.ok(cond, msg + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const adapterUrl = pathToFileURL(join(here, '../../src/Ui/multi/map/view25d/adapter.js')).href;

// Textures handed to the renderer for upload (the preload's addPack path), each with a dispose counter.
const uploaded = new Map();
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {} setClearColor() {}
  render(scene) { scene.updateMatrixWorld(true); }
  initTexture(texture) {
    if (uploaded.has(texture)) return;
    uploaded.set(texture, 0);
    texture.addEventListener('dispose', () => uploaded.set(texture, uploaded.get(texture) + 1));
  }
}
globalThis.__PreloadFakeRenderer = FakeRenderer;
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(src.includes(', WebGLRenderer }') && src.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true, source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__PreloadFakeRenderer(') };
  },
});

const noop = () => {};
const rect = { left: 0, top: 0, width: 800, height: 600 };
const evt = { addEventListener: noop, removeEventListener: noop };
const veils = [];
const element = () => {
  const node = {
    ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
    appendChild: noop, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document,
    removed: false,
    remove() { node.removed = true; },
  };
  let cls = '';
  Object.defineProperty(node, 'className', { get: () => cls, set: (v) => { cls = v; if (v === 'view25d-veil') veils.push(node); } });
  return node;
};
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null, hidden: false };
globalThis.getComputedStyle = (x) => x.style;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } };

// The preload waits 3 s after a reveal: run that one timer at once so the test does not sleep. Idle callbacks are queued
// here and run by the test, so it can check the order and cancel them.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 3000 ? 0 : ms, ...rest);
let idleQueue = [];
let idleId = 0;
const installIdle = () => {
  globalThis.requestIdleCallback = (fn) => { const id = ++idleId; idleQueue.push({ id, fn }); return id; };
  globalThis.cancelIdleCallback = (id) => { idleQueue = idleQueue.filter((e) => e.id !== id); };
};
const settle = async (n = 30) => { for (let i = 0; i < n; i++) { await flush(); await new Promise((r) => realSetTimeout(r, 1)); } };
// Runs queued idle callbacks (and whatever they start) until nothing more is queued.
async function runIdle(limit = 20) {
  for (let round = 0; round < limit; round++) {
    await settle();
    if (!idleQueue.length) return round;
    const batch = idleQueue.splice(0);
    for (const e of batch) e.fn({ didTimeout: false, timeRemaining: () => 50 });
  }
  return limit;
}

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const area = (id, x0, items) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]), groundElevations: [], planted: [], items });
const tree = (id, speciesId, x, z) => ({ treeId: id, speciesId, status: 'Living', u: x, v: 40 - z, xM: x, zM: z, elevationM: 0,
  dbhCm: 30, heightM: 18, crownBaseM: 9, radiusM: 2.5, isCrop: false });
const frameOf = (areas, revision) => ({ areaId: areas[0].areaId, sceneRevision: revision, mapMode: 'tree', selection: null, draftIds: [],
  visibleAreas: areas, activeArea: areas[0] });
const oakStand = [area('MA-O1', 0, [tree('MA-O1-0001', 'sessile-oak', 10, 10), tree('MA-O1-0002', 'sessile-oak', 30, 30)])];
const mixedStand = [area('MA-M1', 0, [tree('MA-M1-0001', 'sitka-spruce', 10, 10), tree('MA-M1-0002', 'scots-pine', 30, 30),
  tree('MA-M1-0003', 'sessile-oak', 20, 20)])];
const PRELOAD = ['pine', 'sitka-spruce', 'sitkaforms'];

installIdle();
const io = browserPacks(FakeRenderer);
const A = await import(adapterUrl);
const d = () => A.getActiveView25dDiagnostics();
const renderPath = (id) => d().species.find((s) => s.speciesId === id)?.renderPath;

// ---- 1. Oak stand: reveal first, then the idle preload, one pack at a time -----------------------------------------------
const a = A.createView25dRenderer();
a.mount(element(), { initialFrame: frameOf(oakStand, 1) });
await settle(60);
ok(d() && d().mounted && d().renderCount > 0 && veils.length === 1, 'oak stand mounted and drawn behind its first loading veil', { veils: veils.length });
ok(!io.requests.some((n) => PRELOAD.includes(n)), 'no pine / Sitka pack is requested before the oak stand is revealed', io.requests);
ok(idleQueue.length === 1, 'one idle preload is queued after the reveal');
const drawsBefore = d().renderCount;
const order = [];
const start = io.requests.length;
// Drain one idle callback at a time to prove the packs load one after another.
for (let i = 0; i < 6 && idleQueue.length; i++) {
  const e = idleQueue.shift();
  e.fn({ didTimeout: false, timeRemaining: () => 50 });
  order.push(io.requests.slice(start).filter((n) => PRELOAD.includes(n)).join(','));
  await settle(60);
}
ok(JSON.stringify(io.requests.slice(start)) === JSON.stringify(PRELOAD), 'idle preload requests pine, then sitka-spruce, then sitkaforms, once each', io.requests.slice(start));
const all = 'pine,sitka-spruce,sitkaforms';
ok(JSON.stringify(order) === JSON.stringify(['pine', 'pine,sitka-spruce', all, all]),
  'each idle step starts exactly one pack after the previous one finished; a last idle check starts nothing', order);
ok(idleQueue.length === 0, 'nothing more is queued once all three packs are loaded');
ok(d().renderCount === drawsBefore && veils.length === 1 && renderPath('sessile-oak') !== 'hidden',
  'the preload never redraws or veils the oak stand', { draws: [drawsBefore, d().renderCount], veils: veils.length });
ok(d().assets.pine.state === 'ready', 'Scots pine is ready on the GPU before any pine stand is shown', d().assets.pine);
const preloadedTextures = [...uploaded.keys()];
ok(preloadedTextures.length > 0, `the preload uploaded ${preloadedTextures.length} textures through the renderer`);

// ---- 2. Switch to Sitka + Scots pine: drawn at once, no veil, no request ---------------------------------------------------
const requestsBefore = io.requests.length;
a.render(frameOf(mixedStand, 2));
await settle(20);
ok(veils.length === 1, 'switching to a Sitka spruce + Scots pine stand shows no loading veil', { veils: veils.length });
ok(io.requests.length === requestsBefore, 'the switch requests no pack', io.requests.slice(requestsBefore));
ok(renderPath('scots-pine') !== 'hidden' && renderPath('sitka-spruce') !== 'hidden' && renderPath('sessile-oak') !== 'hidden',
  'every species on the new stand is drawn at once (none hidden)', d().species.map((s) => [s.speciesId, s.renderPath]));
await runIdle();
ok(idleQueue.length === 0 && io.requests.length === requestsBefore, 'with everything loaded nothing more is scheduled or requested');

// ---- 3. destroy(): every preloaded texture released exactly once -----------------------------------------------------------
a.destroy();
const counts = preloadedTextures.map((t) => uploaded.get(t));
ok(counts.every((n) => n === 1), `destroy releases each of the ${counts.length} preloaded textures exactly once`,
  { notOnce: counts.filter((n) => n !== 1).length });
ok(d() === null, 'no active view after destroy');

// ---- 4. destroy() with a preload still scheduled cancels it ----------------------------------------------------------------
// A fresh page cache (new browser loader) so the packs are really unloaded again.
io.restore();
const io2 = browserPacks(FakeRenderer);
const A2 = await import(adapterUrl + '?fresh=2');
const b = A2.createView25dRenderer();
b.mount(element(), { initialFrame: frameOf(oakStand, 3) });
await settle(60);
ok(idleQueue.length === 1 && !io2.requests.some((n) => PRELOAD.includes(n)), 'second mount: preload queued, nothing preloaded yet');
b.destroy();
ok(idleQueue.length === 0, 'destroy cancels the queued idle preload');
await settle(20);
ok(!io2.requests.some((n) => PRELOAD.includes(n)), 'no pine / Sitka request after destroy', io2.requests);

// ---- 5. No requestIdleCallback: packs load on demand only, as before ------------------------------------------------------
io2.restore();
delete globalThis.requestIdleCallback;
delete globalThis.cancelIdleCallback;
const io3 = browserPacks(FakeRenderer);
const A3 = await import(adapterUrl + '?fresh=3');
const c = A3.createView25dRenderer();
c.mount(element(), { initialFrame: frameOf(oakStand, 4) });
await settle(80);
const d3 = A3.getActiveView25dDiagnostics();
ok(d3 && d3.renderCount > 0 && !io3.requests.some((n) => PRELOAD.includes(n)),
  'without requestIdleCallback the oak stand loads no pine / Sitka pack', io3.requests);
c.destroy();
io3.restore();

console.log(`VIEW25D-PRELOAD PASS: ${passed} assertions`);
