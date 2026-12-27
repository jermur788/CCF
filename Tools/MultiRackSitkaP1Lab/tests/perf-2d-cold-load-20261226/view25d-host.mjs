// Runs the real 2.5D adapter and scene builder under plain node with a fake WebGLRenderer that records what every draw was
// really given. Pack bytes go through the page's own loader, and a test can hold a pack back or make it fail.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { setImmediate as flush } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { browserPacks } from '../shared/woodland-packs.mjs';

const adapterUrl = new URL('../../src/Ui/multi/map/view25d/adapter.js', import.meta.url).href;
const noop = () => {};
let page = null; // the page that is open now

// What one draw submits: every object that is visible with all its parents and has something in it. Names carry
// species, model, form and layer; the number is a hash of where its copies stand.
export const standsAt = (xM, zM) => xM.toFixed(2) + ',' + zM.toFixed(2);
function submitted(scene) {
  const parts = [], trees = {};
  scene.traverseVisible((o) => {
    if (!o.geometry || (o.isInstancedMesh && o.count === 0)) return;
    if (/^mg-/.test(o.name)) return void parts.push(o.name); // marks: their buffers follow the camera
    const hedge = /^surround-hedge(row|bank)/.exec(o.name)?.[0]; // hedges outside the camera's view are left out of a draw
    if (hedge) return void (parts.includes(hedge) || parts.push(hedge));
    // Where each stem stands: some batches carry no tree ids, but every tree has a trunk at its own place.
    const species = /^asset-tree:([^:]+):.*:Trunk\//.exec(o.name)?.[1] || (/^trunk:/.test(o.name) ? 'built-in shape' : null);
    if (species) for (let i = 0; i < o.count; i++) (trees[species] ??= new Set()).add(standsAt(o.instanceMatrix.array[i * 16 + 12], -o.instanceMatrix.array[i * 16 + 14]));
    const m = o.material;
    const place = o.isInstancedMesh ? createHash('md5').update(new Uint8Array(o.instanceMatrix.array.buffer, 0, o.count * 64)).digest('hex').slice(0, 8) : '';
    parts.push([o.name || o.type, o.isInstancedMesh ? o.count : o.geometry.attributes.position?.count, place, m.name || m.type, m.map ? 'map' : ''].join(' '));
  });
  return { parts: parts.sort(), trees: Object.fromEntries(Object.entries(trees).map(([k, v]) => [k, [...v].sort()])) };
}

globalThis.__HostRenderer = class {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {} setClearColor() {} initTexture() {}
  render(scene, camera) {
    scene.updateMatrixWorld(true);
    const { u, v } = page.view.getCameraState().centre;
    const framing = [(camera.top - camera.bottom) / camera.zoom, camera.zoom, u, v].map((n) => Number(n.toFixed(3))); // visible height, zoom, centre
    page.events.push({ kind: 'draw', frame: page.frame, covered: page.covered(), framing, camera: page.view.walkView(), ...submitted(scene) }); // camera: exact, as saved for a walk
  }
  // A microtask runs as soon as the first build pauses, exactly when a real page could deliver a click or a new stand.
  compile() { const n = ++page.compiles; if (page.onCompile) queueMicrotask(() => page?.onCompile(n)); }
};
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const source = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(source.includes(', WebGLRenderer }') && source.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true,
      source: source.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__HostRenderer(') };
  },
});

const evt = { addEventListener: noop, removeEventListener: noop };
const rect = { left: 0, top: 0, width: 800, height: 600 };
const element = () => {
  const node = {
    ...evt, style: {}, setAttribute: noop, replaceChildren: noop, appendChild: noop, querySelectorAll: () => [],
    // The adapter uncovers a drawn stand by marking the cover, then removes it.
    classList: { toggle: noop, remove: noop, add: (c) => { if (c === 'is-ready') page.reveal(); } },
    clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document, removed: false,
    remove() { node.removed = true; },
  };
  let name = '';
  Object.defineProperty(node, 'className', { get: () => name, set: (v) => { name = v; if (v === 'view25d-veil') page.cover(node); } });
  return node;
};
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null, hidden: false };
globalThis.getComputedStyle = (x) => x.style;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } }; // the page can decode pictures
globalThis.requestIdleCallback = (fn) => setTimeout(fn, 0);
globalThis.cancelIdleCallback = (id) => clearTimeout(id);
// Retries (after 2, 4 and 8 s) wait for page.retryNow(). The 3 s before idle reading pass at once; the 30 s limits stay.
export const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const retries = new Set();
globalThis.setTimeout = (fn, ms, ...rest) => {
  if (![2000, 4000, 8000].includes(ms)) return realSetTimeout(fn, ms === 3000 ? 25 : ms, ...rest);
  const retry = { fn };
  retries.add(retry);
  return retry;
};
globalThis.clearTimeout = (id) => { if (!retries.delete(id)) realClearTimeout(id); };
export const turns = async (n = 3) => { for (let i = 0; i < n; i++) { await flush(); await new Promise((r) => realSetTimeout(r, 1)); } };
export async function until(test, label, ms = 15000) {
  for (const end = Date.now() + ms; !test(); await turns(1)) assert.ok(Date.now() < end, 'timed out: ' + label);
}

let modules = 0;
// hold: packs whose replies wait for release(name). fail: packs whose reads fail while they are in the list.
// warm: share the models that an earlier warm page has read. Any other page reads its own, and keeps up to 100 MB until the test ends.
export async function openPage(frame, { hold = [], fail = [], onCompile = null, mount = true, warm = false } = {}) {
  let veil = null;
  const gates = new Map(hold.map((name) => { let open; const gate = new Promise((r) => { open = r; }); return [name, { gate, open }]; }));
  const self = page = {
    events: [], frame, compiles: 0, onCompile, fail,
    covered: () => Boolean(veil) && !veil.removed,
    cover: (node) => { veil = node; self.events.push({ kind: 'cover' }); },
    reveal: () => self.events.push({ kind: 'reveal', asked: [...self.requests] }),
    draws: () => self.events.filter((e) => e.kind === 'draw'),
    lastDraw: () => self.events.findLast((e) => e.kind === 'draw'),
    release: (name) => { gates.get(name).open(); gates.delete(name); },
    retryNow() { const due = [...retries]; retries.clear(); for (const { fn } of due) fn(); return due.length; },
    // Every time the cover comes off, the draw before it must belong to that cover. Returns those draws.
    reveals() {
      return self.events.flatMap((e, i) => {
        if (e.kind !== 'reveal') return [];
        const before = self.events.slice(0, i);
        const cover = before.findLastIndex((x) => x.kind === 'cover');
        return [before.slice(cover + 1).findLast((x) => x.kind === 'draw') || null];
      });
    },
  };
  const io = browserPacks(globalThis.__HostRenderer, { fail, wait: (name) => gates.get(name)?.gate });
  self.requests = io.requests;
  // Nothing has been asked for or drawn for a while (a pack that is held back does not count).
  let last = '', since = Date.now();
  self.idle = () => {
    const now = io.requests.length + ' ' + self.events.length;
    if (now !== last) { last = now; since = Date.now(); }
    return Date.now() - since > 3000;
  };
  const A = await import(adapterUrl + '?host=' + (warm ? 'warm' : ++modules));
  self.view = A.createView25dRenderer();
  self.diagnostics = () => A.getActiveView25dDiagnostics();
  self.close = () => { retries.clear(); self.onCompile = null; self.view.destroy(); io.restore(); };
  if (mount) self.view.mount(element(), { initialFrame: frame });
  self.show = (f) => { self.frame = f; self.view.render(f); };
  self.mount = (f) => self.view.mount(element(), { initialFrame: f });
  return self;
}
// The living trees of a frame that a draw left out (their ids).
export const treesMissing = (frame, draw, except = null) => {
  const have = new Set(Object.values(draw.trees).flat());
  return frame.visibleAreas.flatMap((a) => a.items.filter((t) => t.status === 'Living' && t.speciesId !== except && !have.has(standsAt(t.xM, t.zM))).map((t) => t.treeId));
};
export const missing = (want, draw) => want.parts.filter((p) => !draw.parts.includes(p));
