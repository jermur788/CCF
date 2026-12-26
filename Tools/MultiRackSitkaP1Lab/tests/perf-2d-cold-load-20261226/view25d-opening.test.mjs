// Opening the 2.5D woodland (2026-12-26): what is read before the first draw, and what happens when the stand changes or a
// model pack fails at an awkward moment. Runs under plain node: the real adapter.js and geometry.js, a fake WebGLRenderer and
// the real pack bytes through the browser loader.
//   node tests/perf-2d-cold-load-20261226/view25d-opening.test.mjs
// - a Sitka stand opens without the 19 MB stand-in models, and is drawn complete;
// - a stand that changes while the first build has paused (to let input through) is the one shown, even with other species;
// - when the Sitka display forms cannot be read, the stand-in models are read and drawn, and the forms take over on a retry.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { setImmediate as flush } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { browserPacks } from '../shared/woodland-packs.mjs';

const adapterUrl = new URL('../../src/Ui/multi/map/view25d/adapter.js', import.meta.url).href;
let passed = 0;
const ok = (value, message, detail) => {
  assert.ok(value, message + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  passed += 1;
  console.log('PASS ' + message);
};

const uncovered = () => veils.every((veil) => veil.removed);
let compiles = 0, onCompile = null, shownDraws = [];
globalThis.__OpeningFakeRenderer = class {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {} setClearColor() {} initTexture() {}
  render(scene) { scene.updateMatrixWorld(true); }
  // A microtask runs as soon as the first build pauses, exactly when a real page could deliver a new stand.
  compile() { compiles += 1; const n = compiles; if (onCompile) queueMicrotask(() => onCompile(n)); }
};
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const source = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(source.includes(', WebGLRenderer }') && source.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true,
      source: source.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__OpeningFakeRenderer(') };
  },
});

const noop = () => {};
const evt = { addEventListener: noop, removeEventListener: noop };
const rect = { left: 0, top: 0, width: 800, height: 600 };
let veils = [];
const element = () => {
  const node = {
    ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
    appendChild: noop, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document, removed: false,
    remove() { node.removed = true; },
  };
  let name = '';
  Object.defineProperty(node, 'className', { get: () => name, set: (v) => { name = v; if (v === 'view25d-veil') veils.push(node); } });
  return node;
};
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null, hidden: false };
globalThis.getComputedStyle = (x) => x.style;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } }; // the page can decode pictures
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 2000 ? 40 : ms, ...rest); // the first retry
const settle = async (n = 60) => { for (let i = 0; i < n; i++) { await flush(); await new Promise((r) => realSetTimeout(r, 1)); } };

const corners = [[0, 0], [40, 0], [40, 40], [0, 40]].map(([xm, zm]) => ({ xm, zm }));
const stand = (areaId, speciesIds, revision) => {
  const area = { areaId, extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: corners, groundElevations: [], planted: [],
    items: speciesIds.map((speciesId, i) => ({ treeId: `${areaId}-000${i + 1}`, speciesId, status: 'Living', u: 8 + i * 8, v: 20,
      xM: 8 + i * 8, zM: 20, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 9, radiusM: 2.5, isCrop: false })) };
  return { areaId, sceneRevision: revision, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [area], activeArea: area };
};
const sitka = stand('MA-S1', ['sitka-spruce', 'sitka-spruce'], 1);
const mixed = stand('MA-M1', ['sitka-spruce', 'scots-pine', 'beech'], 2);

let modules = 0;
async function open(frame, { fail = [], change = null } = {}) {
  veils = [];
  shownDraws = [];
  compiles = 0;
  const io = browserPacks(globalThis.__OpeningFakeRenderer, { fail });
  const A = await import(adapterUrl + '?opening=' + ++modules);
  const view = A.createView25dRenderer();
  const drawn = () => Object.fromEntries((A.getActiveView25dDiagnostics()?.species || []).map((s) => [s.speciesId, s.renderPath]));
  // Every time the page could paint: a stand without its cover must have no hidden tree.
  const watch = setInterval(() => { if (veils.length && uncovered()) shownDraws.push(drawn()); }, 1);
  onCompile = change && ((n) => change(n, view));
  view.mount(element(), { initialFrame: frame });
  return { io, drawn, source: (id) => A.getActiveView25dDiagnostics().assets.livingDrawSource[id],
    close() { clearInterval(watch); onCompile = null; view.destroy(); io.restore(); } };
}
const noHidden = () => shownDraws.every((species) => !Object.values(species).includes('hidden'));

// ---- 1. The plain opening ---------------------------------------------------------------------------------------------------
{
  const page = await open(sitka);
  await settle();
  ok(uncovered() && page.source('sitka-spruce') === 'forms', 'a Sitka stand opens with its display forms', page.drawn());
  ok(!page.io.requests.includes('sitka-spruce') && !page.io.requests.includes('pine'), 'without reading models it does not draw', page.io.requests);
  ok(new Set(page.io.requests).size === page.io.requests.length, 'each pack is read once');
  page.close();
}

// ---- 2. The stand changes during each pause of the first build ----------------------------------------------------------------
{
  let calls = 0;
  const count = await open(sitka, { change: (n) => { calls = n; } });
  await settle();
  count.close();
  ok(calls > 0, 'the first build asks for shaders', { calls });
  for (let at = 1; at <= calls; at++) {
    const page = await open(sitka, { change: (n, view) => { if (n === at) view.render(mixed); } });
    await settle(120);
    const species = page.drawn();
    ok(uncovered() && Object.keys(species).sort().join() === 'beech,scots-pine,sitka-spruce' && Object.values(species).every((p) => p === 'asset'),
      `a stand that arrives after shader request ${at} is the one shown, with every species`, species);
    ok(noHidden(), 'and it is never shown with a species missing', shownDraws.find((s) => Object.values(s).includes('hidden')));
    page.close();
  }
}

// ---- 3. The Sitka display forms cannot be read --------------------------------------------------------------------------------
{
  const realError = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.map(String).join(' '));
  const fail = ['sitkaforms'];
  const page = await open(sitka, { fail });
  try {
    for (let i = 0; i < 400 && !(veils.length && uncovered()); i++) await settle(1);
    const first = page.source('sitka-spruce');
    ok(first === 'trees' && page.io.requests.includes('sitka-spruce'), 'the stand opens with the stand-in models', { first });
    ok(logged.some((line) => line.includes('Woodland pack unavailable: sitkaforms')), 'the failure is logged');
    fail.length = 0;
    await settle(150);
    ok(page.source('sitka-spruce') === 'forms', 'the display forms take over once they can be read', page.source('sitka-spruce'));
    ok(noHidden(), 'and no tree is missing in between');
  } finally {
    console.error = realError;
    page.close();
  }
}

console.log(`VIEW25D-OPENING PASS: ${passed} assertions`);
