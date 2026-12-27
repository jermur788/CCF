// Mounted first-frame ordering, failure isolation and recovery with real binary packs and controlled images.
// Each order runs in a fresh process. Geometry, picking and individual group states are also checked directly
// by test-scots-pine-readiness.mjs and test-tree-readiness-no-flash.mjs.
import { browserPacks, firstDraw } from '../shared/woodland-packs.mjs';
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
// The Sitka display forms (part of the common bucket) use the pine's own bark normal map, byte for byte.
const formsProv = JSON.parse(readFileSync(join(dir, 'assets/sitka-forms-provenance.json'), 'utf8'));
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const [formsBark, formsBarkNormal] = formsProv.embeddedTextures;
const packUriLens = new Set(['deadwood-provenance.json', 'regen-provenance.json']
  .flatMap((f) => JSON.parse(readFileSync(join(dir, 'assets', f), 'utf8')).embeddedTextures.map((t) => t.base64Bytes)));
// Path / road textures: data: URI lengths derived from paths-road-provenance.json exactly as for pine.
const pathsProv = JSON.parse(readFileSync(join(dir, 'assets/paths-road-provenance.json'), 'utf8'));
const pathsUriLens = new Set(pathsProv.embeddedTextures.map((t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));

const CASE_ORDER = [
  'staggered',
  'pine-first',
  'jpeg-fail',
  'binary-fail',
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
  assert.deepEqual(formsProv.embeddedTextures.filter((t) => pineUriLens.has(uriLen(t))), [formsBarkNormal], 'the bark normal map is the only image the Sitka forms share with the pine');
  assert.ok(formsBark.key === 'sitkaforms-bark' && formsBarkNormal.sha256 === prov.embeddedTextures.find((t) => t.key === 'scots-pine-bark-normal').sha256, 'and it is the same file');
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
  assert.equal(totalPassed, 33, 'all 33 readiness assertions ran across isolated cases');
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
  const failed = mode === 'binary-fail' ? ['pine'] : [];
  const io = browserPacks(FakeRenderer, { images: true, fail: failed });
  let recovered = false;
  const fails = (src, group) => !recovered && ((mode === 'jpeg-fail' && group === 'pine' && src.startsWith('data:image/jpeg')) || (mode === 'v2-fail' && group === 'core') ||
    (mode === 'paths-fail' && group === 'paths'));
  let before = 0;
  globalThis.Image = class {
    set src(s) {
      // A pack asks for its images in one go, so the shared bark normal map belongs to the pack whose bark came just before it.
      const forms = s.length === uriLen(formsBarkNormal) && before === uriLen(formsBark);
      before = s.length;
      const group = pineUriLens.has(s.length) && !forms ? 'pine' : pathsUriLens.has(s.length) ? 'paths' : packUriLens.has(s.length) ? 'packs' : 'core';
      if (group === 'core') parked.coreLens.push(s.length);
      parked[group].push(() => (fails(s, group) ? this.onerror && this.onerror(new Error('mock')) : this.onload && this.onload()));
    }
    decode() { return Promise.resolve(); }
  };
  const A = await import(adapterUrl + '?case=' + mode);
  const a = A.createView25dRenderer();
  const first = mode.startsWith('packs') ? { ...frame, visibleAreas: frame.visibleAreas.map(area => ({
    ...area, planted: [{ juvenileId: 'j', speciesId: PINE(), u: 1, v: 1, heightM: 1 }],
    items: [...area.items, { ...items[0], treeId: 'stump', status: 'Felled' }],
  })) } : frame;
  a.mount(element(), { initialFrame: first });
  await flush();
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
  // The first build pauses twice before it draws: wait past that, so that a draw which should not happen is seen too.
  const release = async (group) => {
    for (const f of parked[group].splice(0)) f();
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const covered = () => renderCalls === 0 && !d().counts && !d().assets && !globalThis.__pineDrawnScene;
  const retry = async group => {
    recovered = true;
    failed.length = 0;
    const end = Date.now() + 5000;
    while (!parked[group].length && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 20));
    assert.ok(parked[group].length, 'retry fetches fresh images');
    await release(group);
    while (renderCalls < 2 && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 20));
  };
  return { a, d, state, release, parked, covered, retry, requests: io.requests };
}

const isAssetGround = g => typeof g === 'string' && g.startsWith('asset:');
function complete(c) {
  const q = c.state();
  return q.core && !q.failed && q.v2 === 'asset' && isAssetGround(q.ground) && q.pine === 'ready' &&
    q.pineDraw === 'asset' && q.pineAssetBatches > 0 && q.proceduralPineCrowns === 0 && q.proceduralCrowns === 0 &&
    q.paths === 'ready' && q.pathsDrawn && q.pathsMeshes.includes('paths-road:path') && q.rebuilds === 0 && q.readyMs !== null;
}

async function order(mode, groups) {
  const c = await mountCase(mode);
  const treesProv = JSON.parse(readFileSync(join(dir, 'assets/trees-provenance.json'), 'utf8'));
  const treesUriLens = new Set(treesProv.embeddedTextures.filter(t => t.embedded).map(t => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3)));
  const trees = c.parked.coreLens.filter(n => treesUriLens.has(n)).length;
  // The common bucket holds the 17 CORE images, 8 of oak and beech, the 4 of the Sitka display forms, two hawthorn and three bank
  // images. The Sitka stand-in (Pass 7) is not asked for while its display forms are on their way.
  ok(c.parked.core.length === 29 + 5 && trees === 8 && c.requests.includes('sitkaforms') && !c.requests.includes('sitka-spruce') &&
    c.parked.pine.length === 6 && c.parked.paths.length === 6 &&
    c.parked.packs.length === 0 && c.covered(), mode + ': all required images parked, no unused pack or partial draw');
  for (const group of groups.slice(0, -1)) {
    await c.release(group);
    ok(c.covered(), mode + ': no scene or fallback draw after ' + group);
  }
  await c.release(groups.at(-1));
  await firstDraw(() => renderCalls);
  ok(renderCalls === 1 && complete(c), mode + ': one complete draw with textured ground, road, path and supplied trees');
  c.a.destroy();
}

async function pineFailure(mode) {
  const c = await mountCase(mode);
  const binary = mode === 'binary-fail';
  ok(c.parked.pine.length === (binary ? 0 : 6) && c.covered(), mode + ': no partial draw on a held or unavailable pine');
  await c.release('core');
  await c.release('paths');
  if (!binary) {
    ok(c.covered(), 'no ground-only draw while pine images are held');
    await c.release('pine');
  }
  const q = c.state();
  ok(q.pine === (binary ? 'unavailable' : 'failed') && (binary ? /pine.*503/ : /scots-pine-bark/).test(q.pineError) &&
    q.pineDraw === 'hidden' && q.proceduralPineCrowns === 0 && q.pineAssetBatches === 0,
    mode + ': the failure is recorded and no pine cone appears');
  ok(renderCalls === 1 && q.core && q.v2 === 'asset' && isAssetGround(q.ground) && q.pathsDrawn && q.readyMs !== null,
    mode + ': pine alone degrades');
  await c.retry('pine');
  ok(renderCalls === 2 && complete(c) && c.requests.filter(n => n === 'pine').length === 2, mode + ': retry adds real pine once');
  c.a.destroy();
}

const CASES = {
  staggered: () => order('staggered', ['core', 'pine', 'paths']),
  'pine-first': () => order('pine-first', ['pine', 'paths', 'core']),
  'paths-first': () => order('paths-first', ['paths', 'core', 'pine']),
  'jpeg-fail': () => pineFailure('jpeg-fail'),
  'binary-fail': () => pineFailure('binary-fail'),

  async 'v2-fail'() {
    const c = await mountCase('v2-fail');
    await c.release('core');
    ok(c.d() === null && renderCalls === 0, 'fatal CORE failure tears down the mount without a procedural draw');
    await c.release('pine');
    await c.release('paths');
    ok(c.d() === null && renderCalls === 0, 'late independent pine and path completions cannot revive the failed view');
  },

  async unmounted() {
    const c = await mountCase('unmounted');
    c.a.destroy();
    const before = renderCalls;
    for (const group of ['core', 'pine', 'paths']) await c.release(group);
    ok(renderCalls === before && c.d() === null, 'completions after destroy never touch the old mount');
  },

  async remount() {
    const c = await mountCase('remount');
    c.a.destroy();
    c.a.mount(element(), { initialFrame: frame });
    await c.release('core');
    await c.release('paths');
    ok(c.covered(), 'remount also waits for all required images');
    await c.release('pine');
    ok(renderCalls === 1 && complete(c) && c.requests.length === new Set(c.requests).size, 'one shared request, only the new mount draws');
    c.a.destroy();
  },

  async packs() {
    const c = await mountCase('packs');
    ok(c.parked.packs.length === 12, 'all 12 required workshop images parked separately');
    for (const group of ['core', 'pine', 'paths']) await c.release(group);
    ok(c.covered(), 'no first draw while required workshop groups are pending');
    await c.release('packs');
    const q = c.d();
    ok(renderCalls === 1 && complete(c) && q.assets.deadwoodPack.state === 'ready' && q.assets.regenPack.state === 'ready' &&
      q.workshop.deadwood.stumps.conifer === 1 && q.workshop.regen.saplings['sapling-pine'] === 1, 'one complete draw contains both workshop groups');
    c.a.destroy();
  },

  async 'packs-destroyed'() {
    const c = await mountCase('packs-destroyed');
    for (const group of ['core', 'pine', 'paths']) await c.release(group);
    c.a.destroy();
    const before = renderCalls;
    await c.release('packs');
    ok(renderCalls === before && c.d() === null, 'late pack completions trigger no rebuild or render');
  },

  async 'paths-fail'() {
    const c = await mountCase('paths-fail');
    await c.release('paths');
    ok(c.covered(), 'no stand draw on an isolated path texture failure while CORE is pending');
    await c.release('core');
    await c.release('pine');
    const q = c.state();
    ok(q.paths === 'failed' && /paths-road texture/.test(q.pathsError) && !q.pathsDrawn && q.pathsMeshes.length === 0 &&
      q.v2 === 'asset' && isAssetGround(q.ground) && q.pineDraw === 'asset' && q.pineAssetBatches > 0 && q.core && !q.failed &&
      renderCalls === 1 && q.readyMs !== null, 'path failure leaves only the path and road absent');
    await c.retry('paths');
    ok(renderCalls === 2 && complete(c), 'retry installs the path and road without rebuilding other assets');
    c.a.destroy();
  },
};

assert.ok(Object.prototype.hasOwnProperty.call(CASES, requestedCase), 'unknown readiness case: ' + requestedCase);
await CASES[requestedCase]();
hook.deregister();
console.log(`CASE_PASS ${requestedCase} ${passed}`);
