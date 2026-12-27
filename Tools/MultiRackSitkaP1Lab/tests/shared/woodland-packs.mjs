// Exercise original generator pins against the canonical expansion of the shipped binary files.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

const root = new URL('../../src/Ui/multi/map/view25d/', import.meta.url);

export function generatedSource(module = 'geometry.js') {
  return execFileSync('python3', ['-B', '-c', 'from binary_packs import read; import sys; sys.stdout.write(read(sys.argv[1]))', '../' + module],
    { cwd: new URL('assets/', root), encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });
}

// A fresh byte cache lets tests inject an actual read failure after an earlier successful decode.
export function failPack(name, message) {
  const hook = registerHooks({
    resolve(specifier, context, next) {
      return next(specifier === './packs.js' ? './packs.js?fault=' + name : specifier, context);
    },
  });
  const read = fs.readFileSync;
  fs.readFileSync = function (path, ...args) {
    if (String(path).endsWith('/packs/' + name + '.bin')) throw Error(message);
    return read(path, ...args);
  };
  return () => { fs.readFileSync = read; hook.deregister(); };
}

// The first build pauses twice to let input through, so its draw comes a moment after the last pack is ready.
// `drawn` says whether the fake renderer has drawn since the mount.
export async function firstDraw(drawn) {
  for (const end = Date.now() + 5000; !drawn() && Date.now() < end;) await new Promise((resolve) => setImmediate(resolve));
}

// Give the real loader a browser URL, so fake WebGL mounts exercise fetch instead of offline disk views.
let id = 0;
// `wait(name)` may return a promise that holds a pack's reply back.
export function browserPacks(Renderer, { fail = [], images = false, wait = null } = {}) {
  const url = 'https://woodland.invalid/' + ++id + '/packs.js';
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === './packs.js') return { url, shortCircuit: true };
      if (specifier === './geometry.js' || specifier === './paths-road.js') return next(specifier + '?browser=' + id, context);
      return next(specifier, context);
    },
    load(target, context, next) {
      if (target !== url) return next(target, context);
      return { format: 'module', shortCircuit: true, source: fs.readFileSync(new URL('packs.js', root), 'utf8') };
    },
  });
  const requests = [];
  const original = { fetch, createImageBitmap: globalThis.createImageBitmap, requestAnimationFrame: globalThis.requestAnimationFrame };
  globalThis.fetch = async path => {
    const name = new URL(path).pathname.split('/').pop().slice(0, -4);
    requests.push(name);
    await wait?.(name);
    if (fail.includes(name)) return new Response(null, { status: 503 });
    const data = fs.readFileSync(new URL('packs/' + name + '.bin', root));
    return { ok: true, arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
  };
  if (!images) globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  let fence = false;
  const gl = {
    fenceSync() { fence = true; return {}; }, flush() {}, deleteSync() {}, isContextLost: () => false,
    clientWaitSync: () => 1, TIMEOUT_EXPIRED: 2, WAIT_FAILED: 3, getContextAttributes: () => ({ antialias: true }),
  };
  Renderer.prototype.compile ??= () => {};
  Renderer.prototype.initTexture ??= () => {};
  Renderer.prototype.getContext = () => gl;
  window.matchMedia ??= () => ({ matches: true });
  globalThis.requestAnimationFrame = fn => {
    if (!fence) return original.requestAnimationFrame?.(fn) || 0;
    fence = false;
    queueMicrotask(fn);
    return 1;
  };
  globalThis.cancelAnimationFrame ??= () => {};
  return {
    requests,
    restore() { hook.deregister(); Object.assign(globalThis, original); },
  };
}
