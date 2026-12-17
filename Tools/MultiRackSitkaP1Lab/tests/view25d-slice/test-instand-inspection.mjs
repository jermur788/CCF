#!/usr/bin/env node
// U25 — Crop Tree inspection inside the live 2.5D stand view (task instand-crop-flyin-v1, 2026-12-08).
// Deterministic Node assertions on the MOUNTED adapter (same fake-renderer hook as U17 test-surround-disposal: the real
// adapter.js, geometry.js, surround.js and turntable.js, with only WebGLRenderer swapped for a stand-in):
// - open: the inspection layer joins the stand scene (no second canvas or renderer), the Crop Tree / competitors are solid
//   copies, near neighbours ghosts, distant trees, markers and the countryside surround fade out while the forest floor, the
//   racks and the engine competitor badges stay; the camera ends framed on the Crop Tree; panning off, both buttons orbit;
// - while open: page camera commands do nothing; keyboard orbit / zoom moves round the tree; ghost strength and framing switch;
// - close: the camera (position, target, zoom), the controls (buttons, pan, polar limits) and EVERY material's transparent /
//   opacity / depthWrite / alphaTest and every object's visibility are restored exactly, and every inspection geometry and
//   material is released exactly once;
// - animated flight: Esc mid-flight glides back from where the camera is; a second Esc lands at once; nothing stays faded;
// - a stand rebuild mid-inspection swaps the inspection onto the new build (old build restored, new one faded);
// - 20 open / close cycles: the scene, the stand resources and the materials end as they began; destroy mid-inspection is clean.
import { browserPacks } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import { blockingTreeIds, buildTurntableModel, GHOST_OPACITY, INSPECTION_DISPLAY, INSPECTION_ORDER, VIEW_MODES, inspectionTreeSets } from '../../src/Ui/multi/map/view25d/turntable.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const disposeCounts = new Map();
const watch = (obj) => {
  if (!obj || disposeCounts.has(obj)) return;
  disposeCounts.set(obj, 0);
  obj.addEventListener('dispose', () => disposeCounts.set(obj, disposeCounts.get(obj) + 1));
};

// ---- Mounted adapter harness (as U17) ---------------------------------------------------------------------------------
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;

let lastScene = null;
let canvasesMade = 0;
let renderersMade = 0;
class FakeRenderer {
  constructor() { renderersMade += 1; this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {} setClearColor() {}
  render(scene) { scene.updateMatrixWorld(true); lastScene = scene; }
}
globalThis.__InspectFakeRenderer = FakeRenderer;
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(src.includes(', WebGLRenderer }') && src.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true, source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__InspectFakeRenderer(') };
  },
});
const noop = () => {};
const rect = { left: 0, top: 0, width: 1600, height: 900 };
const evt = { addEventListener: noop, removeEventListener: noop };
const element = (tag) => {
  if (tag === 'canvas') canvasesMade += 1;
  return {
    ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, dataset: {}, children: [], attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] ?? null; },
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    get firstChild() { return this.children[0]; },
    appendChild: noop, remove: noop, querySelectorAll: () => [], clientWidth: 1600, clientHeight: 900, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }), measureText: () => ({ width: 10 }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document, getClientRects: () => [rect], isConnected: true,
  };
};
globalThis.window = { ...evt, devicePixelRatio: 1 };
// The page's "Reduce crown opacity" button: the adapter wires its click listener on mount; the test clicks it by hand.
const crownButton = { listeners: [], pressed: 'false', addEventListener(t, f) { if (t === 'click') this.listeners.push(f); },
  removeEventListener(t, f) { this.listeners = this.listeners.filter((g) => g !== f); }, setAttribute(k, v) { if (k === 'aria-pressed') this.pressed = v; },
  click() { for (const f of [...this.listeners]) f(); } };
globalThis.document = { ...evt, createElement: element, createElementNS: (_, tag) => element(tag), getElementById: (id) => (id === 'view25d-crown-opacity' ? crownButton : null), querySelector: () => null, activeElement: null };
globalThis.getComputedStyle = (x) => x.style;
// Animation frames are queued and run by hand, so the test chooses where the flight is.
const frames = new Map();
let nextFrame = 1;
globalThis.requestAnimationFrame = (cb) => { const id = nextFrame++; frames.set(id, cb); return id; };
globalThis.cancelAnimationFrame = (id) => { frames.delete(id); };
function runFrames(atMs) {
  const list = [...frames.entries()];
  frames.clear();
  for (const [, cb] of list) cb(atMs);
}
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } };

// ---- A stand: two racks, a selected Crop Tree with an engine report ----------------------------------------------------
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, items) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]), groundElevations: [], planted: [], items });
const tree = (id, x, z, extra = {}) => ({ treeId: id, label: id, speciesId: extra.speciesId || 'downy-birch', speciesLabel: 'Birch', status: 'Living',
  u: x, v: z, xM: x, zM: z, elevationM: 0, dbhCm: 28, heightM: 17, crownBaseM: 7, radiusM: 2.3, isCrop: false, standsAsSnag: false, decayStageIndex: -1, ...extra });
// Rack 1: a 5 x 5 grid at 6 m spacing (x 12..36, z 4..28); the Crop Tree MA-R1-0015 stands at (36, 16), 4 m from the rack line,
// so one competitor and one near neighbour are on Rack 2 (shared world frame). A far Rack 2 tree and the rest of Rack 1 fade.
const r1 = [];
for (let i = 0; i < 25; i++) r1.push(tree('MA-R1-' + String(i + 1).padStart(4, '0'), 12 + (i % 5) * 6, 4 + Math.floor(i / 5) * 6));
r1[14] = { ...r1[14], isCrop: true, heightM: 19 }; // MA-R1-0015 at (36, 16)
r1.push(tree('MA-R1-0026', 33, 19, { status: 'Felled', dbhCm: 30, heightM: null, radiusM: null })); // a cut stump near the Crop Tree
const r2 = [tree('MA-R2-0001', 43, 16), tree('MA-R2-0002', 43, 10), tree('MA-R2-0003', 70, 30)];
const areas = [rectArea('MA-R1', 0, r1), rectArea('MA-R2', 40, r2)];
const cropId = 'MA-R1-0015';
const CROP_X = 36, CROP_Z = 16;
// Engine order on purpose not id or distance order; one competitor is on the other rack.
const topFive = ['MA-R1-0014', 'MA-R2-0001', 'MA-R1-0010', 'MA-R1-0020'].map((treeId, i) => ({ treeId, sharePercent: 30 - i * 5, blockedReason: null,
  fieldTag: { rank: i + 1, stem: 'straight', crown: 'level', shields: [] } }));
const frameOf = (revision) => ({ areaId: 'MA-R1', sceneRevision: revision, mapMode: 'tree', draftIds: [], visibleAreas: areas,
  selection: { kind: 'tree', areaId: 'MA-R1', id: cropId }, competition: { targetTreeId: cropId, topFive } });
const model = buildTurntableModel({ racks: areas.map((a) => ({ areaId: a.areaId, label: a.areaId, items: a.items })), competition: { targetTreeId: cropId, topFive } }, cropId);
ok(model && model.competitors.length === 4 && JSON.stringify(model.neighbours.map((t) => t.treeId)) === '["MA-R1-0009","MA-R1-0019","MA-R2-0002"]' &&
  model.stumps.length === 1 && model.contextComplete,
  'display model: Crop Tree, 4 engine competitors (one on Rack 2), 3 near neighbours from both racks, 1 cut stump');

browserPacks(FakeRenderer);
const A = await import(adapterUrl);
const a = A.createView25dRenderer();
a.mount(element('div'), { initialFrame: frameOf(1) });
a.render(frameOf(1));
await flush();
const d = () => A.getActiveView25dDiagnostics();
const camState = () => {
  const c = d().camera;
  return JSON.stringify({ position: c.position, target: c.target, zoom: c.zoom });
};

// Every material and object in the scene, with what the inspection may touch.
function sceneSnapshot() {
  const materials = new Map();
  const visible = new Map();
  const instances = new Map();
  lastScene.traverse((o) => {
    if (o !== lastScene) visible.set(o, o.visible);
    if (o.isInstancedMesh && o.instanceMatrix) {
      let h = o.count;
      const arr = o.instanceMatrix.array;
      for (let i = 0; i < arr.length; i++) h = (h * 31 + Math.round(arr[i] * 1000)) % 1000000007;
      instances.set(o, h);
    }
    for (const m of [].concat(o.material || [])) {
      if (!materials.has(m)) materials.set(m, JSON.stringify({ t: m.transparent, o: m.opacity, d: m.depthWrite, a: m.alphaTest, c: m.colorWrite }));
    }
  });
  return { materials, visible, instances, children: lastScene.children.length };
}
function sameAs(before) {
  const now = sceneSnapshot();
  const changed = [];
  for (const [m, s] of before.materials) {
    const t = now.materials.get(m);
    if (t !== undefined && t !== s) changed.push(m.name || m.type);
    if (t === undefined) changed.push('missing ' + (m.name || m.type));
  }
  for (const [o, v] of before.visible) if (now.visible.has(o) && now.visible.get(o) !== v) changed.push('visible ' + (o.name || o.type));
  for (const [o, h] of before.instances || []) if (now.instances.has(o) && now.instances.get(o) !== h) changed.push('instances ' + (o.name || o.type));
  if (now.children !== before.children) changed.push('scene children ' + before.children + ' -> ' + now.children);
  return changed;
}
const groupNamed = (name) => lastScene.children.find((o) => o.name === name) || null;

const standRoot = () => lastScene.children.find((o) => o.isGroup && o.name !== 'surround' && o.name !== 'surround-hedgerow-trees' && o.name !== 'crop-inspection' && o.children.length > 0 && o.children.some((c) => /^(trunk|crown|ground)/.test(c.name)));
ok(Boolean(standRoot()) && Boolean(groupNamed('surround')), 'mounted: stand build and countryside surround are in the scene');
const canvasesBefore = canvasesMade;
const renderersBefore = renderersMade;
const before = sceneSnapshot();
const camBefore = camState();
const controlsBefore = JSON.stringify(d().cropInspection.controls);
const anglesBefore = { polar: d().camera.polarAngleDeg, azimuth: d().camera.azimuthAngleDeg };
const sameAngle = (x, y) => Math.abs(((x - y + 540) % 360) - 180) < 0.05;

// ---- 1. Open (reduced motion: lands at once) -------------------------------------------------------------------------
let ended = [];
// prepare: false skips the pre-flight wait (texture decodes never finish in Node); section 10 covers the wait itself.
const spec = (extra = {}) => ({ model, reducedMotion: true, prepare: false, onEnd: (r) => ended.push(r.reason), ...extra });
ok(a.openCropInspection(spec()) === true && a.openCropInspection(spec()) === false, 'open starts one inspection; a second open is refused');
let st = a.getCropInspectionState();
ok(st.active && st.phase === 'open' && st.progress === 1 && st.viewMode === VIEW_MODES.wholeTrees && st.ghostStrength === 'subtle' && st.cropTreeId === cropId,
  'reduced motion: the inspection is fully in at once (Whole trees, Subtle 25%)');
ok(canvasesMade === canvasesBefore && renderersMade === renderersBefore, 'no second canvas and no second renderer: the inspection runs inside the stand scene');
const layerGroup = groupNamed('crop-inspection');
const diag = d().cropInspection;
ok(Boolean(layerGroup) && diag.layer.solidTrees === 5 && diag.layer.ghostTrees === model.neighbours.length && diag.layer.footprints === 5 + model.neighbours.length,
  `inspection layer in the stand scene: 5 solid trees (Crop Tree + 4 competitors), ${diag.layer.ghostTrees} ghosts, ${diag.layer.footprints} floor footprints and dots`);
ok(diag.layer.stumps === 1, 'the nearby cut stump stays visible as a solid copy');
// Only the trees in the way fade; the rest of the stand and the countryside are drawn exactly as before.
const surround = groupNamed('surround');
let surroundChanged = 0, surroundObjects = 0;
surround.traverse((o) => {
  if (!o.material) return;
  surroundObjects += 1;
  if (before.visible.get(o) !== o.visible) surroundChanged += 1;
  for (const m of [].concat(o.material)) if (before.materials.get(m) !== JSON.stringify({ t: m.transparent, o: m.opacity, d: m.depthWrite, a: m.alphaTest, c: m.colorWrite })) surroundChanged += 1;
});
ok(surroundObjects > 0 && surroundChanged === 0, `the countryside surround is drawn exactly as before (${surroundObjects} objects untouched)`);
const pose1 = d().camera;
const blockers = blockingTreeIds(model, { azimuthRad: (pose1.azimuthAngleDeg * Math.PI) / 180, polarRad: (pose1.polarAngleDeg * Math.PI) / 180 },
  { sceneZ: (zM) => -zM, groundAt: () => 0 });
const covered = new Set([...inspectionTreeSets(model).solid, ...inspectionTreeSets(model).ghost, ...inspectionTreeSets(model).stump, ...blockers]);
ok(diag.layer.fadedTrees === blockers.size && diag.layer.fadeableTrees === model.others.length,
  `the trees standing in the way from this angle fade (${diag.layer.fadedTrees} of ${model.others.length} other trees: ${[...blockers].join(', ')})`);
let floorKept = 0, floorHidden = 0, treesUntouched = 0, treesTouched = 0, hiddenRight = 0, hiddenWrong = 0, shownRight = 0, shownWrong = 0;
let marksShown = 0, shadowsKept = false, badgesKept = false;
const zeroAt = (mesh, i) => mesh.instanceMatrix.array[i * 16 + 15] === 0;
standRoot().traverse((o) => {
  if (!o.material) return;
  const floor = A.isInspectionFloorObject(o, new Set());
  // The procedural floor (no texture pack in Node) is the unnamed rack ground meshes; with the pack it is 'ground-relief*'.
  if (/^(ground|rack-border)/.test(o.name) || (o.isMesh && o.name === '')) { if (o.visible) floorKept += 1; else floorHidden += 1; }
  if (/^(trunk|crown):/.test(o.name) && o.visible) {
    const same = [].concat(o.material).every((m) => before.materials.get(m) === JSON.stringify({ t: m.transparent, o: m.opacity, d: m.depthWrite, a: m.alphaTest, c: m.colorWrite }));
    if (same && o.castShadow === true) treesUntouched += 1; else treesTouched += 1;
    if (Array.isArray(o.userData.lookup) && o.userData.role !== 'pick-proxy') {
      for (let i = 0; i < o.count; i++) {
        const id = o.userData.lookup[i] && o.userData.lookup[i].treeId;
        if (covered.has(id)) { if (zeroAt(o, i)) hiddenRight += 1; else hiddenWrong += 1; }
        else if (zeroAt(o, i)) shownWrong += 1; else shownRight += 1;
      }
    }
  }
  if (/^(mg-|crop-halo)/.test(o.name) && o.visible) marksShown += 1;
  if (o.name === 'contact-shadow') shadowsKept = o.visible;
  if (o.name === 'competitor-badges') badgesKept = o.visible && floor;
});
ok(floorKept > 0 && floorHidden === 0, `the forest floor stays (${floorKept} ground meshes visible)`);
ok(treesUntouched > 0 && treesTouched === 0, `the stand's tree batches keep their own look and shadows (${treesUntouched} batches, not faded)`);
ok(hiddenRight > 0 && hiddenWrong === 0 && shownWrong === 0 && shownRight > 0,
  `the stand stops drawing only the trees the inspection draws itself (${hiddenRight} instances handed over, ${shownRight} drawn as before)`);
ok(marksShown === 0, 'management marks and halos have faded out completely');
ok(shadowsKept, 'tree contact shadows stay');
ok(badgesKept || !standRoot().getObjectByName('competitor-badges'), 'the engine competitor badges stay on top, untouched');
const c = d().cropInspection.controls;
{
  const cb = JSON.parse(controlsBefore);
  ok(c.enablePan === cb.enablePan && JSON.stringify(c.mouseButtons) === JSON.stringify(cb.mouseButtons) && c.enabled === true,
    'inspecting in the stand view keeps the usual mouse controls (left-drag pans, right-drag orbits)');
}
ok(d().cropInspection.layer.outerRings > 0, `floor rings reach beyond the see-through ring (${d().cropInspection.layer.outerRings} more trees ringed)`);
const cam = d().camera;
const isFramed = (camera, tree) => Math.abs(camera.target[0] - tree.xM) < 0.02 &&
  Math.abs(camera.target[2] + tree.zM) < 0.02 && camera.target[1] > 0;
// Playtest controls pass (2026-12-14): the initial angled stand opens at 40 degrees and keeps its compass direction.
ok(camState() !== camBefore && isFramed(cam, model.crop) &&
  sameAngle(cam.polarAngleDeg, 40) && sameAngle(cam.azimuthAngleDeg, anglesBefore.azimuth),
  'opening frames the living subject at mid-height, at the fixed 40-degree tilt, keeping the compass direction');
const openedPose = JSON.stringify({ ...JSON.parse(camState()), polar: cam.polarAngleDeg, azimuth: cam.azimuthAngleDeg });
const targetOpen = d().camera.target[0];

// ---- 2. While open ---------------------------------------------------------------------------------------------------
// Wave 2 (2026-12-11): the inspection is a camera state, not a lock. The page's zoom buttons zoom the inspection camera (it
// stays open, aim unchanged); pan / fit / overhead / focus end it at once (checked after section 3).
const zoomOpen = d().camera.zoom;
a.setCamera({ kind: 'zoom', step: 1 });
ok(a.getCropInspectionState().active && d().camera.zoom > zoomOpen && Math.abs(d().camera.target[0] - targetOpen) < 1e-9,
  'the page zoom buttons zoom the open inspection (it stays open, the aim is unchanged)');
a.setCamera({ kind: 'zoom', step: -1 });
const az0 = d().camera.azimuthAngleDeg;
ok(a.stepCropInspectionCamera('ArrowRight', {}) === true && Math.abs(((d().camera.azimuthAngleDeg - az0 + 540) % 360) - 180 - 15) < 0.01, 'Right arrow walks 15 degrees round the tree');
{
  // Walking further round: the trees in the way are worked out again for the new side, and the stand hands over exactly those.
  for (let i = 0; i < 6; i++) a.stepCropInspectionCamera('ArrowRight', {});
  const camW = d().camera;
  const want = blockingTreeIds(model, { azimuthRad: (camW.azimuthAngleDeg * Math.PI) / 180, polarRad: (camW.polarAngleDeg * Math.PI) / 180 },
    { sceneZ: (zM) => -zM, groundAt: () => 0 });
  const ci = d().cropInspection;
  ok(ci.blockerRefreshes >= 2 && ci.layer.fadedTrees === want.size && JSON.stringify([...want].sort()) !== JSON.stringify([...blockers].sort()),
    `walking round re-picks the trees in the way (${[...want].join(', ')} from ${camW.azimuthAngleDeg.toFixed(0)} degrees, ${ci.blockerRefreshes} refreshes)`);
  for (let i = 0; i < 6; i++) a.stepCropInspectionCamera('ArrowLeft', {});
}
ok(a.stepCropInspectionCamera('+', { ctrlKey: true }) === false && a.stepCropInspectionCamera('q', {}) === false, 'Ctrl chords and other keys are left alone');
const z1 = d().camera.zoom;
a.stepCropInspectionCamera('+', {});
ok(d().camera.zoom > z1, 'plus zooms in');
ok(a.setCropInspectionGhost('subtle') && a.setCropInspectionGhost('firm') === false && a.setCropInspectionGhost('medium') === false
  && a.getCropInspectionState().ghostStrength === 'subtle', 'one see-through strength only: 25 %');
const composite = groupNamed('crop-inspection').children.find((o) => o.renderOrder === INSPECTION_ORDER.ghostColour);
ok(composite && composite.visible && composite.material.opacity === GHOST_OPACITY.subtle
  && composite.material.uniforms.uGhostOpacity.value === GHOST_OPACITY.subtle, 'see-through trees draw at 25 %');
const targetWhole = d().camera.target[1];
const polarWhole = d().camera.polarAngleDeg;
// HUD cleanup (2026-12-11): no Whole trees / Floor close-up toggle any more; the wheel / + / - zoom frames the trees.
ok(a.setCropInspectionView === undefined && a.getCropInspectionState().viewMode === VIEW_MODES.wholeTrees && Number.isFinite(targetWhole) && Number.isFinite(polarWhole),
  'no Whole trees / Floor close-up switch: the inspection stays on its one (whole-trees) framing and zooms with the wheel / + / -');

// A new subject takes over inside the current inspection, using the same display state and a fresh camera target.
const otherModel = buildTurntableModel({ items: areas.flatMap((area) => area.items) }, topFive[0].treeId);
const cyclesBeforeRetarget = a.getCropInspectionState().cycles;
const beforeRetarget = d().camera;
ok(otherModel && a.retargetCropInspection(otherModel, true), 'retargeting accepts another living subject while open');
ok(a.getCropInspectionState().cropTreeId === otherModel.crop.treeId && a.getCropInspectionState().active &&
  a.getCropInspectionState().cycles === cyclesBeforeRetarget && isFramed(d().camera, otherModel.crop) &&
  sameAngle(d().camera.azimuthAngleDeg, beforeRetarget.azimuthAngleDeg) && d().cropInspection.ghostOffset === 0,
  'retarget frames the new tree at the current angle without closing or changing contrast');
a.retargetCropInspection(model, true);

// ---- 3. Close: exact restore -----------------------------------------------------------------------------------------
// The inspection's own resources: every material (clones and floor-mark materials) and the floor-mark geometries. The tree
// copies are InstancedMesh batches on the stand's own shared geometry, which must NOT be released.
const owned = [];
const borrowed = [];
groupNamed('crop-inspection').traverse((o) => {
  for (const m of [].concat(o.material || [])) owned.push(m);
  if (o.geometry) (o.isInstancedMesh ? borrowed : owned).push(o.geometry);
  if (o.isInstancedMesh) owned.push(o);
});
const ownedOnly = [...new Set(owned)].filter((x) => !before.materials.has(x));
ownedOnly.forEach(watch);
borrowed.forEach(watch);
const camAtClose = d().camera;
ok(a.closeCropInspection() === true, 'close starts');
ok(!a.getCropInspectionState().active && ended.length === 0, 'reduced motion: closed at once; the page is told after the current call stack, not inside it');
await flush();
ok(ended.join() === 'closed', 'the page is told once (reason "closed")');
{
  // Playtest controls pass (2026-12-14): closing puts back exactly the stand camera the player was working in before the
  // inspection opened (target, position, zoom, tilt, compass direction), however the inspection camera was orbited, zoomed or
  // retargeted meanwhile, so nothing leaks from one inspection into the next.
  const camAfter = d().camera;
  ok(camState() === camBefore && sameAngle(camAfter.polarAngleDeg, anglesBefore.polar) && sameAngle(camAfter.azimuthAngleDeg, anglesBefore.azimuth)
    && camState() !== JSON.stringify({ position: camAtClose.position, target: camAtClose.target, zoom: camAtClose.zoom }) && !camAfter.overhead,
    `closing restores the working camera exactly (${camState()} vs ${camBefore}; polar ${camAfter.polarAngleDeg}, az ${camAfter.azimuthAngleDeg})`);
  ok(d().inspectionRestore && sameAngle(d().inspectionRestore.polarRad * 180 / Math.PI, anglesBefore.polar), 'the restore is recorded for diagnostics');
}
{
  // Opening again from the restored camera gives the identical close-up (numbers compared), then closes back identically.
  a.openCropInspection(spec());
  const again = d().camera;
  ok(JSON.stringify({ ...JSON.parse(camState()), polar: again.polarAngleDeg, azimuth: again.azimuthAngleDeg }) === openedPose,
    'a second Inspect press frames exactly the same close-up');
  a.closeCropInspection({ immediate: true });
  await flush();
  ok(camState() === camBefore, 'and closes back to exactly the same working camera');
  ended = [];
}
ok(JSON.stringify(d().cropInspection.controls) === controlsBefore, 'controls restored exactly (buttons, pan, polar limits, enabled)');
const diff = sameAs(before);
ok(diff.length === 0, 'every material (transparent, opacity, depthWrite, alphaTest) and every visibility flag restored exactly' + (diff.length ? ': ' + diff.slice(0, 5).join('; ') : ''));
ok(!groupNamed('crop-inspection'), 'the inspection layer has left the scene');
ok(ownedOnly.every((x) => disposeCounts.get(x) === 1), `all ${ownedOnly.length} inspection materials, floor-mark geometries and instance batches released exactly once`);
ok(borrowed.length > 0 && borrowed.every((g) => disposeCounts.get(g) === 0), `the ${new Set(borrowed).size} stand tree geometries the copies borrowed are never released`);
const zoomAfter = d().camera.zoom;
a.setCamera({ kind: 'zoom', step: 1 });
ok(d().camera.zoom > zoomAfter, 'after close the page camera commands work again');
a.setCamera({ kind: 'zoom', step: -1 });

// Wave 2: any other page camera command ends an open inspection at once (no glide back, no second press) and then runs.
for (const command of [{ kind: 'pan', east: 1, south: 0 }, { kind: 'fit' }]) {
  ended = [];
  a.openCropInspection(spec());
  const tgt = d().camera.target.slice();
  a.setCamera(command);
  ok(!a.getCropInspectionState().active, `a ${command.kind} command ends the open inspection at once`);
  await flush();
  ok(ended.join() === 'camera', `the page is told once (reason "camera") after ${command.kind}`);
  if (command.kind === 'pan') ok(Math.abs(d().camera.target[0] - tgt[0]) > 1e-6, 'and the pan still runs from the restored stand view');
}

// ---- 4. Animated flight: Esc mid-flight reverses, a second Esc lands at once --------------------------------------------
const before2 = sceneSnapshot();
ended = [];
a.openCropInspection(spec({ reducedMotion: false }));
const t0 = performance.now();
runFrames(t0 + INSPECTION_DISPLAY.flightMs / 2);
st = a.getCropInspectionState();
ok(st.phase === 'opening' && st.flying && st.progress > 0.3 && st.progress < 0.7, `half way through the flight: progress ${st.progress}`);
ok(a.stepCropInspectionCamera('ArrowLeft', {}) === false, 'no orbit mid-flight');
a.closeCropInspection();
st = a.getCropInspectionState();
ok(st.phase === 'closing' && st.flying, 'Esc mid-flight turns the flight round');
runFrames(performance.now() + 120);
const pBack = a.getCropInspectionState().progress;
ok(pBack < st.progress + 1e-9, `gliding back from where it was (progress ${pBack})`);
a.closeCropInspection();
await flush();
ok(!a.getCropInspectionState().active && ended.join() === 'closed' && frames.size === 0, 'a second Esc lands at once; no frame left queued');
ok(sameAs(before2).length === 0, 'after a reversed fade nothing stays faded');

// The completion timer guarantees the end state even when no frame ever runs (hidden tab).
ended = [];
a.openCropInspection(spec({ reducedMotion: false }));
frames.clear();
await new Promise((r) => setTimeout(r, 1250));
ok(a.getCropInspectionState().phase === 'open' && a.getCropInspectionState().progress === 1, 'with no animation frames at all the flight still lands on time');
a.closeCropInspection({ immediate: true });
ok(!a.getCropInspectionState().active && sameAs(before2).length === 0, 'immediate close restores the stand exactly');

// ---- 5. Inspection opened while the player is already looking straight overhead ----
a.setCamera({ kind: 'overhead', on: true });
runFrames(performance.now() + 1000);
const overheadCam = camState();
const overheadAngles = { polar: d().camera.polarAngleDeg, azimuth: d().camera.azimuthAngleDeg };
a.openCropInspection(spec());
ok(a.getCropInspectionState().phase === 'open' && d().camera.overhead && isFramed(d().camera, model.crop) &&
  sameAngle(d().camera.polarAngleDeg, overheadAngles.polar) && sameAngle(d().camera.azimuthAngleDeg, overheadAngles.azimuth),
  'opening from overhead frames the selected tree while keeping both overhead angles');
a.closeCropInspection({ immediate: true });
ok(!a.getCropInspectionState().active && d().camera.overhead && camState() === overheadCam &&
  sameAngle(d().camera.polarAngleDeg, overheadAngles.polar) && sameAngle(d().camera.azimuthAngleDeg, overheadAngles.azimuth),
  'closing returns to exactly the overhead view it was opened from');
a.setCamera({ kind: 'overhead', on: false });
runFrames(performance.now() + 1000);

// ---- 6. A rebuild mid-inspection moves the inspection onto the new build ---------------------------------------------------
const before3 = sceneSnapshot();
a.openCropInspection(spec());
const oldRoot = standRoot();
a.render(frameOf(2));
await flush();
const newRoot = standRoot();
let newHidden = 0;
newRoot.traverse((o) => { if (/^(trunk|crown):/.test(o.name) && o.visible && o.isInstancedMesh) for (let i = 0; i < o.count; i++) if (o.instanceMatrix.array[i * 16 + 15] === 0) newHidden += 1; });
ok(newRoot !== oldRoot && d().cropInspection.attachments === 2 && newHidden > 0 && d().cropInspection.hider.hiddenInstances >= newHidden && a.getCropInspectionState().phase === 'open',
  `rebuild mid-inspection: the new build hands its inspected trees over at once (${newHidden} instances) and the inspection stays open on it`);
{
  // Ticking competitor 1 for felling (1-5 keys on the page) changes the frame's draft: the stand rebuilds and the inspection
  // draws that competitor see-through, as it would be once felled; unticking brings it back solid.
  const solidBefore = d().cropInspection.layer.solidTrees;
  const ghostBefore = d().cropInspection.layer.ghostTrees;
  a.render({ ...frameOf(3), draftIds: [topFive[0].treeId] });
  await flush();
  const lt = d().cropInspection.layer;
  ok(a.getCropInspectionState().phase === 'open' && lt.solidTrees === solidBefore - 1 && lt.ghostTrees === ghostBefore + 1,
    `a ticked competitor turns see-through while inspecting (solid ${solidBefore} -> ${lt.solidTrees}, see-through ${ghostBefore} -> ${lt.ghostTrees})`);
  a.render({ ...frameOf(4), draftIds: [] });
  await flush();
  ok(d().cropInspection.layer.solidTrees === solidBefore && d().cropInspection.layer.ghostTrees === ghostBefore, 'unticking brings it back solid');
}
a.closeCropInspection();
const shared3 = new Map([...before3.materials].filter(([m]) => sceneSnapshot().materials.has(m)));
ok(sameAs({ ...before3, materials: shared3, visible: new Map(), children: before3.children }).length === 0,
  'after a rebuild mid-inspection, close still restores every shared material exactly');

// ---- 6b. The page's floating controls give the framing less space ----------------------
{
  const insets = A.inspectionInsetsOf({ top: 260, right: 420, bottom: 90, left: 100, junk: 5 });
  ok(JSON.stringify(insets) === '{"top":260,"right":420,"bottom":90,"left":100}' && JSON.stringify(A.inspectionInsetsOf({ top: -4, right: 'x' })) === '{"top":0,"right":0,"bottom":0,"left":0}',
    'insets: four non-negative pixel edges, bad values read as 0');
  a.openCropInspection(spec());
  const plainZoom = d().camera.zoom;
  ok(d().cropInspection.viewOffset === null, 'no insets: no picture shift');
  a.closeCropInspection();
  a.openCropInspection(spec({ viewInsets: { top: 260, right: 420, bottom: 90, left: 100 } }));
  ok(d().camera.zoom < plainZoom && isFramed(d().camera, model.crop),
    'the available space beside the floating controls constrains framing');
  a.closeCropInspection();
}

// ---- 6c. Review repairs -----------------------------------------------------------------------------------------------------
// (a) "Reduce crown opacity" on: the Crop Tree and competitors are still solid while inspecting; the aid is back on after close.
{
  crownButton.click();
  ok(crownButton.pressed === 'true' && d().crownOpacity.reduced === true, 'Reduce crown opacity switched on before inspecting');
  const beforeAid = sceneSnapshot();
  a.openCropInspection(spec());
  let solidCrowns = [];
  groupNamed('crop-inspection').traverse((o) => { if (o.isInstancedMesh && o.renderOrder === 0 && /crown/.test(o.material.name)) solidCrowns.push(o.material); });
  ok(solidCrowns.length > 0 && solidCrowns.every((m) => m.opacity === 1 && m.transparent === false && m.depthWrite === true),
    `with the crown aid on, the ${solidCrowns.length} solid crown copies are fully opaque while inspecting`);
  crownButton.click();
  ok(crownButton.pressed === 'true', 'the crown aid button does nothing while inspecting');
  a.closeCropInspection();
  ok(d().crownOpacity.reduced === true && d().crownOpacity.crownMaterials.every((m) => m.opacity < 1 && m.depthWrite === false) && sameAs(beforeAid).length === 0,
    'after close the crown aid is back on (36 %) and all materials are restored');
  crownButton.click();
  ok(d().crownOpacity.reduced === false, 'and it still toggles off normally');
}
// (b) A held arrow key (fast repeat) only ever turns the camera in the key's direction.
{
  a.openCropInspection(spec({ reducedMotion: false }));
  runFrames(performance.now() + 5000);
  ok(a.getCropInspectionState().phase === 'open', 'landed (animated open)');
  let prev = d().camera.azimuthAngleDeg;
  let backwards = 0, moved = 0;
  for (let i = 0; i < 30; i++) {
    a.stepCropInspectionCamera('ArrowRight', {});
    runFrames(performance.now() + 30);
    const az = d().camera.azimuthAngleDeg;
    const delta = ((az - prev + 540) % 360) - 180;
    if (delta < -1e-6) backwards += 1;
    moved += delta;
    prev = az;
  }
  runFrames(performance.now() + 1000);
  ok(backwards === 0 && moved > 20, `30 fast Right Arrow repeats: ${backwards} backward frames, ${moved.toFixed(1)} degrees turned to the right`);
  a.closeCropInspection({ immediate: true });
}
// (c) Mid-flight the trees in the way fade gradually through the layer's copies (no sudden reveal); the stand's own trunks
// stay opaque and are all drawn again after close.
{
  a.openCropInspection(spec({ reducedMotion: false }));
  runFrames(performance.now() + 550);
  let trunk = null;
  standRoot().traverse((o) => { if (!trunk && /^trunk:/.test(o.name) && o.visible) trunk = o; });
  const fadingOpacities = [];
  groupNamed('crop-inspection').traverse((o) => { if (o.renderOrder === INSPECTION_ORDER.ghostColour && o.visible) fadingOpacities.push(o.material.opacity); });
  const p = a.getCropInspectionState().progress;
  ok(trunk && trunk.material.opacity === 1 && trunk.renderOrder === 0 && fadingOpacities.length > 0 && p > 0 && p < 1
    && fadingOpacities.every((o) => o < 1 && o > GHOST_OPACITY.subtle),
    `mid-flight (progress ${p.toFixed(2)}): the trees in the way and the neighbours are part-faded copies (${fadingOpacities.map((o) => o.toFixed(2)).join(', ')}); the stand's own trunks stay opaque`);
  a.closeCropInspection({ immediate: true });
  let zeroed = 0;
  trunk.traverse(() => {});
  for (let i = 0; i < trunk.count; i++) if (trunk.instanceMatrix.array[i * 16 + 15] === 0) zeroed += 1;
  ok(zeroed === 0 && trunk.material.opacity === 1 && trunk.material.transparent === false && trunk.renderOrder === 0,
    'after close every trunk is drawn again, opaque, with its own draw order');
}
// (d) The stand starts drawing other racks mid-inspection: the inspection closes at once and says why.
{
  await flush(); // let the earlier closes' callbacks arrive first
  ended = [];
  a.openCropInspection(spec());
  a.render({ ...frameOf(5), visibleAreas: [areas[0]] });
  await flush();
  ok(!a.getCropInspectionState().active && ended.join() === 'stand-changed' && !groupNamed('crop-inspection'),
    'other racks drawn mid-inspection: closed at once (reason "stand-changed")');
  a.render(frameOf(6));
  await flush();
}

// (e) Playtest controls pass (2026-12-14): tilting the inspection camera never leaks into the stand view. Opened from
// Overhead, the inspection closes back to exactly that overhead view (flag, tilt and orbit limit), however far it was tilted.
{
  a.setCamera({ kind: 'overhead', on: true });
  await new Promise((r) => setTimeout(r, 470));
  ok(d().camera.overhead === true && d().camera.polarAngleDeg < 1, 'entered overhead before opening inspection');
  a.openCropInspection(spec());
  for (let i = 0; i < 8; i++) a.stepCropInspectionCamera('ArrowDown', {});
  ok(d().camera.polarAngleDeg > 30, `tilted down to ${d().camera.polarAngleDeg.toFixed(1)} deg while inspecting`);
  a.closeCropInspection({ immediate: true });
  await flush();
  ok(d().camera.overhead === true && d().camera.polarAngleDeg < 1 && d().cropInspection.controls.minPolarAngle < 0.01,
    'after tilting down inside an inspection opened from overhead, close restores the overhead view and its orbit limit');
  a.setCamera({ kind: 'overhead', on: false });
  await new Promise((r) => setTimeout(r, 470));
  ok(d().camera.overhead === false && d().cropInspection.controls.minPolarAngle > 0.05, 'T back to the angled view restores the normal orbit limit');
}

// ---- 7. 20 open / close cycles ----------------------------------------------------------------------------------------
const before4 = sceneSnapshot();
const cycles0 = a.getCropInspectionState().cycles;
for (let i = 0; i < 20; i++) {
  a.openCropInspection(spec({ ghostStrength: 'subtle', viewMode: i % 2 ? VIEW_MODES.floorCloseUp : VIEW_MODES.wholeTrees }));
  // (no camera steps here: in the stand view a close leaves the camera where the player put it, by design)
  if (i % 4 === 1) a.setCropInspectionGhost('subtle');
  a.closeCropInspection();
}
const diff4 = sameAs(before4);
ok(a.getCropInspectionState().cycles === cycles0 + 20 && diff4.length === 0 && !groupNamed('crop-inspection'),
  '20 open / close cycles: scene, materials and visibility end exactly as they began' + (diff4.length ? ': ' + diff4.slice(0, 5).join('; ') : ''));
const standOwn = [...before4.materials.keys()];
standOwn.forEach(watch);

// ---- 8. Destroy mid-inspection --------------------------------------------------------------------------------------------
await flush(); // the 20 cycles' close callbacks arrive first
ended = [];
a.openCropInspection(spec({ reducedMotion: false }));
runFrames(performance.now() + 300);
assert.doesNotThrow(() => a.destroy());
ok(ended.length === 0 && frames.size === 0 && A.getActiveView25dDiagnostics() === null, 'destroy mid-flight: no callback to a page that is tearing down, no frame left queued');
ok(a.openCropInspection(spec()) === false && a.closeCropInspection() === false && a.getCropInspectionState().active === false, 'after destroy the inspection calls are refused quietly');
await flush();
ok(ended.length === 0, 'and still no late callback after destroy');

// ---- 9. Re-review repairs (round 2) ----------------------------------------------------------------------------------------
// (a) Changing visible racks closes the inspection. The callback may tear down the renderer after the rebuild.
{
  a.mount(element('div'), { initialFrame: frameOf(20) });
  a.render(frameOf(20));
  await flush();
  const reasons = [];
  let destroyedInsideRender = false;
  let rendering = false;
  a.openCropInspection(spec({ onEnd: (r) => { reasons.push(r.reason); if (rendering) destroyedInsideRender = true; a.destroy(); } }));
  rendering = true;
  assert.doesNotThrow(() => a.render({ ...frameOf(21), visibleAreas: [areas[0]] }), 'the rebuild that closes the inspection does not throw');
  rendering = false;
  await flush();
  ok(reasons.join() === 'stand-changed' && !destroyedInsideRender && A.getActiveView25dDiagnostics() === null,
    'racks changed mid-inspection: the rebuild finishes, then the page is told once and may destroy the renderer (no throw)');
}
// (b) After fast Right repeats, one Left press turns left from where the camera is.
{
  a.mount(element('div'), { initialFrame: frameOf(22) });
  a.render(frameOf(22));
  await flush();
  a.openCropInspection(spec({ reducedMotion: false }));
  runFrames(performance.now() + 5000);
  for (let i = 0; i < 12; i++) { a.stepCropInspectionCamera('ArrowRight', {}); runFrames(performance.now() + 30); }
  const azBeforeLeft = d().camera.azimuthAngleDeg;
  a.stepCropInspectionCamera('ArrowLeft', {});
  runFrames(performance.now() + 1000);
  const turned = ((d().camera.azimuthAngleDeg - azBeforeLeft + 540) % 360) - 180;
  ok(Math.abs(turned + 15) < 0.01, `one Left press after fast Right repeats turns 15 degrees left (turned ${turned.toFixed(2)})`);
  a.closeCropInspection({ immediate: true });
  a.destroy();
}

// ---- 10. Smooth first open: the camera waits for the stand's textures and the see-through shaders -------------------------
{
  a.mount(element('div'), { initialFrame: frameOf(30) });
  a.render(frameOf(30));
  await flush();
  // A stand-in for WebGLRenderer.compile that records what the tree materials look like when the programs are requested.
  const compiles = [];
  FakeRenderer.prototype.compile = function (scene) {
    const seen = [];
    scene.traverse((o) => { if (o.renderOrder === 34 && o.visible) seen.push(o.material.transparent === true && o.material.opacity < 1 && o.material.opacity > 0); });
    let ghosts = 0;
    scene.traverse((o) => { if (o.renderOrder === 34 && o.visible) ghosts += 1; });
    compiles.push({ seen, ghosts });
    return Promise.resolve();
  };
  const before10 = sceneSnapshot();
  const cam10 = camState();
  ended = [];
  ok(a.openCropInspection(spec({ prepare: true })) === true && a.getCropInspectionState().phase === 'preparing' && camState() === cam10,
    'open: the controls show at once, the camera waits ("preparing") until the stand can be drawn smoothly');
  ok(d().cropInspection.controls.enabled === false, 'no orbiting while preparing');
  a.closeCropInspection();
  await flush();
  ok(!a.getCropInspectionState().active && ended.join() === 'closed' && camState() === cam10 && sameAs(before10).length === 0,
    'Esc while preparing closes at once with nothing moved and everything restored');
  ended = [];
  a.openCropInspection(spec({ prepare: true }));
  const deadline = Date.now() + 4000;
  while (a.getCropInspectionState().phase === 'preparing' && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));
  const st10 = a.getCropInspectionState();
  ok(st10.phase === 'open' && st10.progress === 1 && Number.isFinite(st10.preparedMs) && st10.preparedMs <= INSPECTION_DISPLAY.prepareMaxMs + 200,
    `the flight starts after preparing (${st10.preparedMs} ms, never more than ${INSPECTION_DISPLAY.prepareMaxMs} ms)`);
  const last = compiles[compiles.length - 1];
  ok(compiles.length >= 1 && last.seen.length > 0 && last.seen.every(Boolean) && last.ghosts > 0,
    'the see-through ghost and faded-tree passes were in their mid-flight state when their shaders were requested');
  a.closeCropInspection();
  await flush();
  ok(sameAs(before10).length === 0, 'and close restores the stand exactly');
  delete FakeRenderer.prototype.compile;
  a.destroy();
}

// ---- WebGL2 startup and context loss through the page's actual mounting code ----
{
  const mainUrl = pathToFileURL(join(dir, '../../main.js')).href;
  const loader = registerHooks({
    load(url, context, next) {
      if (!url.startsWith(mainUrl + '?')) return next(url, context);
      const source = readFileSync(fileURLToPath(url), 'utf8');
      const bootstrap = source.indexOf('  // S0c P4 hook assignments');
      assert.ok(bootstrap > 0, 'page mounting test can run before boot reads and event wiring');
      return { format: 'module', shortCircuit: true,
        source: source.slice(0, bootstrap) + '\nexport { startStandView };' };
    },
  });
  const doc = globalThis.document;
  try {
    for (const contextLost of [false, true]) {
      const listeners = new Map();
      const host = { ...element('div'), hidden: true, children: [],
        contains: (child) => child != null && host.children.includes(child),
        replaceChildren: (...children) => { host.children = children; },
        appendChild: (child) => { host.children.push(child); } };
      const notice = { textContent: '', hidden: true, focus() { globalThis.document.activeElement = this; } };
      const controls = new Map(['zoom-in', 'zoom-out', 'zoom-fit', 'pan-north', 'pan-south', 'pan-east', 'pan-west'].map((id) => [id, { disabled: false }]));
      globalThis.document = {
        ...doc,
        getElementById(id) { return id === 'view25d-host' ? host : id === 'view25d-notice' ? notice : controls.get(id) || doc.getElementById(id); },
        createElement(tag) {
          const node = element(tag);
          if (tag !== 'canvas') return node;
          const original = node.getContext;
          node.getContext = (type) => type === 'webgl2' && !contextLost ? null : original(type);
          node.addEventListener = (name, handler) => { if (name === 'webglcontextlost') listeners.set(name, handler); };
          node.removeEventListener = (name) => { if (name === 'webglcontextlost') listeners.delete(name); };
          return node;
        },
      };
      const { startStandView } = await import(mainUrl + '?contextLost=' + contextLost);
      assert.doesNotThrow(() => startStandView(frameOf(1)));
      if (contextLost) {
        ok(A.getActiveView25dDiagnostics()?.mounted && notice.hidden && listeners.has('webglcontextlost'),
          'mounted stand registers its context-loss callback');
        globalThis.document.activeElement = host.children[0];
        let prevented = false;
        assert.doesNotThrow(() => listeners.get('webglcontextlost')({ preventDefault() { prevented = true; } }));
        ok(prevented && globalThis.document.activeElement === notice, 'context loss releases canvas focus to the notice');
      }
      ok(!notice.hidden && /WebGL2 is required.*Reload this page/.test(notice.textContent) &&
        host.children.length === 0 && A.getActiveView25dDiagnostics() === null &&
        [...controls.values()].every((control) => control.disabled),
        (contextLost ? 'context loss' : 'missing WebGL2') + ' shows the retry notice and disables camera controls');
    }
  } finally {
    globalThis.document = doc;
    loader.deregister();
  }
}

console.log(`INSTAND-INSPECTION PASS: ${passed} assertions`);
