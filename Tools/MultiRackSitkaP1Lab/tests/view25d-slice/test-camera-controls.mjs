#!/usr/bin/env node
// U24 — strategy-game 2.5D camera controls and the removed middle-click quick mark (task MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207,
// requirements 2.1 and 2.4). Two layers of deterministic Node evidence:
//   A. pure helpers exported by adapter.js: press tracker (middle ignored, left 5 px / right 6 px furthest travel), button
//      mapping, pan keys, typing / modal key guard, camera-relative direction, frame-rate independent step, pan limits;
//   B. the REAL adapter mounted with a fake WebGLRenderer (module load hook, as in test-scots-pine-adapter-readiness.mjs) and
//      recording DOM listeners, so OrbitControls itself handles the dispatched pointer / wheel events:
//      left drag pans (no pick), left click selects a tree, right drag orbits (no mark), stationary right click = Crop quick
//      mark, middle press / drag / wheel-notch does nothing, the wheel zooms and never scrolls the page, WASD / arrows glide
//      camera-relative and frame-rate independently, are claimed before the page's `w` only in scope, and are ignored while
//      typing, with a modal open, with modifiers or out of scope; N / S / E / W pans clamp to the pan limits; destroy cleans up.
import { browserPacks, firstDraw } from '../shared/woodland-packs.mjs';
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
const adapterSrc = readFileSync(join(dir, 'adapter.js'), 'utf8');
const { MOUSE } = await import(join(dir, 'vendor/three.module.min.js'));

// ==== A. Pure helpers =====================================================================================================
const P = await import(adapterUrl + '?pure');
{
  const E = (type, button, buttons, x, y) => ({ type, button, buttons, clientX: x, clientY: y, pointerId: 1 });
  const run = (seq) => {
    const t = P.createPressTracker();
    const out = [];
    for (const e of seq) {
      if (e.type === 'down') t.down(e); else if (e.type === 'move') t.move(e); else { const r = t.up(e); if (r.kind !== 'none') out.push(r); }
    }
    return { out, idle: t.active === null };
  };
  const mid = run([E('down', 1, 4, 0, 0), E('move', -1, 4, 30, 0), E('up', 1, 0, 30, 0)]);
  const midStill = run([E('down', 1, 4, 0, 0), E('up', 1, 0, 0, 0)]);
  ok(mid.out.length === 0 && midStill.out.length === 0 && mid.idle && midStill.idle, 'A01 press tracker ignores the middle button entirely (no click, no drag, nothing held)');
  const leftClick = run([E('down', 0, 1, 0, 0), E('move', -1, 1, 3, 4), E('up', 0, 0, 3, 4)]);
  const leftPan = run([E('down', 0, 1, 0, 0), E('move', -1, 1, 40, 0), E('up', 0, 0, 1, 0)]);
  const leftEdge = run([E('down', 0, 1, 0, 0), E('move', -1, 1, 5.01, 0), E('up', 0, 0, 0, 0)]);
  ok(leftClick.out[0].kind === 'click' && leftPan.out[0].kind === 'drag' && leftEdge.out[0].kind === 'drag' && P.DRAG_THRESHOLD_PX === 5,
    'A02 left: a press within 5 px is a click; a pan that went 40 px (or 5.01 px) away and came back is a drag, never a pick');
  // Time-safety pass 2026-12-10: the right allowance is 6 px (was 10 px), so a short right-drag rotation never marks.
  const rightClick = run([E('down', 2, 2, 0, 0), E('move', -1, 2, 0, 6), E('up', 2, 0, 0, 6)]);
  const rightShortDrag = run([E('down', 2, 2, 0, 0), E('move', -1, 2, 6, 8), E('up', 2, 0, 6, 8)]);
  const rightOrbit = run([E('down', 2, 2, 0, 0), E('move', -1, 2, 60, 0), E('up', 2, 0, 60, 0)]);
  ok(rightClick.out[0].kind === 'click' && rightClick.out[0].button === 2 && rightShortDrag.out[0].kind === 'drag' &&
    rightOrbit.out[0].kind === 'drag' && P.QUICK_MARK_TRAVEL_PX === 6,
    'A03 right: a press within 6 px is the Crop click; a short 10 px right drag and a 60 px right drag are orbit drags');
  ok(JSON.stringify(P.QUICK_MARK_ACTIONS) === JSON.stringify({ 2: 'crop' }) && !Object.values(P.QUICK_MARK_ACTIONS).includes('fell'),
    'A04 quick-mark actions: right = crop only; no fell action exists');
  ok(P.CAMERA_MOUSE_BUTTONS.LEFT === MOUSE.PAN && P.CAMERA_MOUSE_BUTTONS.RIGHT === MOUSE.ROTATE && P.CAMERA_MOUSE_BUTTONS.MIDDLE === P.NO_MOUSE_ACTION &&
    ![MOUSE.ROTATE, MOUSE.DOLLY, MOUSE.PAN].includes(P.CAMERA_MOUSE_BUTTONS.MIDDLE),
    'A05 button mapping: left = PAN, right = ROTATE, middle = no OrbitControls action (no dolly)');
  ok(['w', 'W', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].every((key) => P.cameraPanKeyOf({ key })) &&
    ['t', ' ', '1', '5', 'h', 'm', 'Escape', 'Tab', 'Enter'].every((key) => P.cameraPanKeyOf({ key }) === null),
    'A06 pan keys are exactly W/A/S/D and the arrows; T, Space, 1-5, H, M, Escape, Tab, Enter are not taken');

  const el = (localName, extra) => ({ nodeType: 1, localName, parentElement: null, getAttribute: () => null, ...(extra || {}) });
  const inside = (child, parent) => ({ ...child, parentElement: parent });
  const ceDiv = el('div', { isContentEditable: true });
  const ceAttr = el('div', { getAttribute: (n) => (n === 'contenteditable' ? 'true' : null) });
  ok(['input', 'textarea', 'select', 'option'].every((t) => P.isTypingTarget(el(t))) && P.isTypingTarget(ceDiv) && P.isTypingTarget(ceAttr) &&
    P.isTypingTarget(inside(el('span'), ceAttr)) && !P.isTypingTarget(el('canvas')) && !P.isTypingTarget(el('button')) && !P.isTypingTarget(null),
    'A07 typing targets: input, textarea, select, option and contenteditable (incl. inside one); canvas / button / none are not');
  const base = { mounted: true, visible: true, canvasFocused: false, pointerOver: true, modalOpen: false, target: el('body'), activeElement: el('body'), event: { key: 'w' } };
  const allow = (over) => P.cameraKeyAllowed({ ...base, ...over });
  ok(allow({}) && allow({ pointerOver: false, canvasFocused: true }) &&
    !allow({ mounted: false }) && !allow({ visible: false }) && !allow({ pointerOver: false, canvasFocused: false }) &&
    !allow({ modalOpen: true }) && !allow({ target: el('input') }) && !allow({ activeElement: el('textarea') }) && !allow({ target: ceDiv }) &&
    !allow({ event: { key: 'w', ctrlKey: true } }) && !allow({ event: { key: 'w', metaKey: true } }) && !allow({ event: { key: 'w', altKey: true } }) &&
    !allow({ event: { key: 'w', isComposing: true } }),
    'A08 key guard: only mounted + visible + (canvas focus or pointer over) + no modal + not typing + no Ctrl/Meta/Alt/composing');
  // Repair B2: arrows obey exactly the WASD rule. A focused (non-typing) button with the pointer over the canvas is in scope;
  // arrows are still refused out of scope, while typing and with a modal open.
  const btn = el('button');
  const arrow = { key: 'ArrowUp' };
  ok(allow({ event: arrow, activeElement: btn, target: btn }) && allow({ event: { key: 'w' }, activeElement: btn, target: btn }) &&
    !allow({ event: arrow, activeElement: btn, target: btn, pointerOver: false }) && !allow({ event: arrow, activeElement: el('input'), target: el('input') }) &&
    !allow({ event: arrow, activeElement: btn, target: btn, modalOpen: true }) && !allow({ event: arrow, visible: false }) &&
    !/neutralFocus/.test(adapterSrc),
    'A08b arrows and WASD share one rule: pointer over + focused button is allowed; out of scope, typing or modal refuse; no neutralFocus exception remains');
  const doc = (hit) => ({ querySelector: (sel) => (sel === P.MODAL_LAYER_SELECTOR ? hit : null) });
  ok(P.isModalOpen(doc({})) && !P.isModalOpen(doc(null)) && /dialog\[open\]/.test(P.MODAL_LAYER_SELECTOR) && /aria-modal="true"/.test(P.MODAL_LAYER_SELECTOR) &&
    /#encyclopedia:not\(\[hidden\]\)/.test(P.MODAL_LAYER_SELECTOR),
    'A09 modal detection: dialog[open], a visible aria-modal layer or the open Encyclopedia');
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const d0 = P.cameraRelativePanDirection(new Set(['w']), 0);
  const dS = P.cameraRelativePanDirection(new Set(['arrowdown']), 0);
  const dD = P.cameraRelativePanDirection(new Set(['d']), 0);
  const dA90 = P.cameraRelativePanDirection(new Set(['a']), Math.PI / 2);
  const dDiag = P.cameraRelativePanDirection(new Set(['w', 'd']), 0.3);
  const dNone = P.cameraRelativePanDirection(new Set(['w', 's']), 0.3);
  ok(near(d0.x, 0) && near(d0.z, -1) && near(dS.z, 1) && near(dD.x, 1) && near(dD.z, 0) && near(dA90.x, 0) && near(dA90.z, 1) &&
    near(Math.hypot(dDiag.x, dDiag.z), 1) && dNone.x === 0 && dNone.z === 0,
    'A10 camera-relative direction: W = away from the camera, S = toward, D = screen right, A = left; rotates with azimuth; diagonals unit length; opposites cancel');
  const s1 = P.keyPanStepM(30, 1, 1 / 60) * 60, s2 = P.keyPanStepM(30, 1, 1 / 30) * 30, sCap = P.keyPanStepM(30, 1, 5);
  ok(Math.abs(s1 - s2) < 1e-9 && near(sCap, P.keyPanStepM(30, 1, P.KEY_PAN_MAX_STEP_S)) && near(P.keyPanStepM(30, 2, 0.5), P.keyPanStepM(30, 1, 0.5) / 2),
    `A11 key step = speed x elapsed time: 60 fps and 30 fps travel the same ${s1.toFixed(2)} m per second; a stall is capped; zooming in slows it`);
  const b = { minX: 0, maxX: 60, minZ: -60, maxZ: 0, spanX: 60, spanZ: 60 };
  const noSur = P.cameraPanLimits(b, null), sur = P.cameraPanLimits(b, { minX: -380, maxX: 440, minZ: -440, maxZ: 380 });
  const tight = P.cameraPanLimits(b, { minX: -10, maxX: 70, minZ: -70, maxZ: 10 });
  const c = P.clampToPanLimits(9999, -9999, sur);
  ok(near(noSur.minX, -27) && near(noSur.maxX, 87) && near(sur.minX, -40) && near(sur.maxX, 100) && near(tight.minX, -10) && near(tight.maxZ, 10) &&
    near(c.x, 100) && near(c.z, -100),
    'A12 pan limits: stand + 45 % pad alone; with the surround the margin is 40 m (to see hedges / fields) and never past the surround extent');
}

// ==== B. Mounted adapter ===================================================================================================
let renderCalls = 0;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setClearColor() {} setPixelRatio() {} dispose() {} forceContextLoss() {}
  render(scene) { renderCalls += 1; scene.updateMatrixWorld(true); }
}
globalThis.__CamFakeRenderer = FakeRenderer;
const hook = registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js') || !new URL(url).search.startsWith('?mounted')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    assert.ok(src.includes(', WebGLRenderer }') && src.includes('new WebGLRenderer('), 'adapter hook anchors present');
    return { format: 'module', shortCircuit: true,
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__CamFakeRenderer(') };
  },
});

// Recording event targets: capture listeners run first, stopImmediatePropagation / stopPropagation are honoured.
function eventTarget() {
  const ls = [];
  return {
    _ls: ls,
    addEventListener(type, fn, opts) { ls.push({ type, fn, capture: opts === true || Boolean(opts && opts.capture) }); },
    removeEventListener(type, fn, opts) {
      const capture = opts === true || Boolean(opts && opts.capture);
      const i = ls.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture);
      if (i >= 0) ls.splice(i, 1);
    },
    count(type) { return ls.filter((l) => l.type === type).length; },
  };
}
function dispatch(target, type, init, { captureOnly, bubbleOnly } = {}) {
  const ev = { type, defaultPrevented: false, stopped: false, immediate: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
    pointerType: 'mouse', pointerId: 1, deltaMode: 0, ...init };
  ev.preventDefault = () => { ev.defaultPrevented = true; };
  ev.stopPropagation = () => { ev.stopped = true; };
  ev.stopImmediatePropagation = () => { ev.stopped = true; ev.immediate = true; };
  const list = target._ls.filter((l) => l.type === type);
  for (const l of [...list.filter((x) => x.capture && !bubbleOnly), ...list.filter((x) => !x.capture && !captureOnly)]) {
    l.fn(ev);
    if (ev.immediate) break;
  }
  return ev;
}

const rect = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
let canvas = null;
const element = (tag) => {
  const e = {
    ...eventTarget(), nodeType: 1, localName: tag || 'div', parentElement: null, hidden: false, isConnected: true, style: {}, tabIndex: -1,
    classList: { toggle() {}, remove() {}, add() {} }, setAttribute() {}, getAttribute: () => null, replaceChildren() {}, appendChild() {}, remove() {},
    querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect, getClientRects: () => [rect],
    setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false,
    getRootNode: () => globalThis.document, ownerDocument: null,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] ?? (() => {}) }),
  };
  if (tag === 'canvas' && !canvas) canvas = e;
  return e;
};
let modal = null;
const body = { nodeType: 1, localName: 'body', parentElement: null, getAttribute: () => null };
globalThis.window = { ...eventTarget(), devicePixelRatio: 1 };
globalThis.document = { ...eventTarget(), body, documentElement: { nodeType: 1, localName: 'html' }, activeElement: body,
  createElement: element, getElementById: () => null, querySelector: (sel) => (sel === P.MODAL_LAYER_SELECTOR ? modal : null),
  elementFromPoint: () => modal || canvas };
globalThis.getComputedStyle = (x) => x.style || {};
const rafQueue = [];
globalThis.requestAnimationFrame = (fn) => { rafQueue.push(fn); return rafQueue.length; };
globalThis.cancelAnimationFrame = () => { rafQueue.length = 0; };
// No Image global: the asset groups take their non-browser path; the procedural trees and their pick meshes are drawn.

const items = [];
for (let i = 0; i < 9; i++) {
  items.push({ treeId: 'MA-R-' + String(i + 1).padStart(4, '0'), speciesId: 'downy-birch', status: 'Living', u: 10 + (i % 3) * 20, v: 10 + Math.floor(i / 3) * 20,
    xM: 10 + (i % 3) * 20, zM: 10 + Math.floor(i / 3) * 20, elevationM: 0, dbhCm: 30, heightM: 16, crownBaseM: 7, radiusM: 2.6, isCrop: false });
}
const baseFrame = { areaId: 'MA-R', sceneRevision: 1, mapMode: 'tree', overlay: 'off', selection: null, draftIds: [],
  visibleAreas: [{ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 }, polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }],
    groundElevations: [], planted: [], deadwoodLogs: [], items }] };
const intents = [];
const quickMarks = [];
browserPacks(FakeRenderer);
const A = await import(adapterUrl + '?mounted');
const a = A.createView25dRenderer();
const host = element('div');
a.mount(host, { initialFrame: baseFrame, onIntent: (i) => intents.push(i), onQuickMark: (q) => quickMarks.push(q) });
await firstDraw(() => A.getActiveView25dDiagnostics()?.renderCount);
const D = () => A.getActiveView25dDiagnostics();
const cam = () => D().camera;
const pdown = (button, x, y) => dispatch(canvas, 'pointerdown', { button, buttons: [1, 4, 2][button], clientX: x, clientY: y });
const pmove = (buttons, x, y) => dispatch(canvas, 'pointermove', { button: -1, buttons, clientX: x, clientY: y });
const pup = (button, x, y) => dispatch(canvas, 'pointerup', { button, buttons: 0, clientX: x, clientY: y });
const drag = (button, x0, y0, dx, dy, steps = 8) => {
  pdown(button, x0, y0);
  for (let i = 1; i <= steps; i++) pmove([1, 4, 2][button], x0 + (dx * i) / steps, y0 + (dy * i) / steps);
  return pup(button, x0 + dx, y0 + dy);
};
const same = (p, q, eps = 1e-6) => p.every((v, i) => Math.abs(v - q[i]) <= eps);

ok(canvas && D().controls && D().controls.mouseButtons.LEFT === MOUSE.PAN && D().controls.mouseButtons.RIGHT === MOUSE.ROTATE &&
  D().controls.mouseButtons.MIDDLE === -1 && canvas.tabIndex === 0,
  'B01 mounted: OrbitControls uses left = pan, right = rotate, middle = none; the canvas is focusable (tabIndex 0)');
ok(canvas.count('contextmenu') >= 2 && window.count('keydown') === 1 && window.count('keyup') === 1 &&
  canvas._ls.some((l) => l.type === 'wheel' && l.capture),
  'B02 listeners: the adapter\'s own contextmenu handler (besides OrbitControls\'), window capture keydown / keyup, capture wheel on the canvas');

// Left drag pans: the target moves, the angles stay, nothing is picked.
{
  const c0 = cam();
  intents.length = 0;
  drag(0, 400, 300, 120, 0);
  const c1 = cam();
  ok(!same(c0.target, c1.target, 0.05) && Math.abs(c0.azimuthAngleDeg - c1.azimuthAngleDeg) < 1e-6 && Math.abs(c0.polarAngleDeg - c1.polarAngleDeg) < 1e-6 && intents.length === 0,
    `B03 left drag 120 px pans the target ${JSON.stringify(c0.target)} -> ${JSON.stringify(c1.target)} with the same angles; no select / propose intent`);
}
// Right drag orbits: the azimuth changes around the same target; no quick mark.
{
  const c0 = cam();
  quickMarks.length = 0;
  drag(2, 400, 300, 140, 0);
  const c1 = cam();
  ok(Math.abs(c0.azimuthAngleDeg - c1.azimuthAngleDeg) > 5 && same(c0.target, c1.target, 1e-3) && quickMarks.length === 0 && D().quickMark.lastOutcome === 'drag',
    `B04 right drag 140 px orbits (azimuth ${c0.azimuthAngleDeg} -> ${c1.azimuthAngleDeg} deg) around the same target; quick mark outcome "drag", none dispatched`);
  const cm = dispatch(canvas, 'contextmenu', {});
  ok(cm.defaultPrevented, 'B05 the browser context menu is suppressed on the canvas (right press / drag)');
}
// Wheel zooms and never scrolls the page.
{
  const z0 = cam().zoom;
  const w = dispatch(canvas, 'wheel', { deltaY: -100, buttons: 0, clientX: 400, clientY: 300 });
  const z1 = cam().zoom;
  ok(z1 > z0 && w.defaultPrevented, `B06 wheel zooms in (${z0} -> ${z1}) and its default (page scroll) is prevented`);
  pdown(2, 400, 300);
  pmove(2, 430, 300);
  const wd = dispatch(canvas, 'wheel', { deltaY: 100, buttons: 2, clientX: 430, clientY: 300 });
  pup(2, 430, 300);
  ok(wd.defaultPrevented, 'B07 a wheel notch during a right drag still never scrolls the page (OrbitControls skips preventDefault mid-drag)');
}
// Middle press / drag / wheel notch: nothing at all.
{
  const c0 = cam();
  intents.length = 0;
  quickMarks.length = 0;
  const qm0 = D().quickMark;
  a.setSelection({ kind: 'tree', areaId: 'MA-R', id: 'MA-R-0005' });
  pdown(1, 400, 300);
  const md = dispatch(canvas, 'mousedown', { button: 1, buttons: 4 });
  pmove(4, 420, 340);
  const wn = dispatch(canvas, 'wheel', { deltaY: -100, buttons: 4, clientX: 420, clientY: 340 });
  pmove(4, 440, 360);
  pup(1, 440, 360);
  const aux = dispatch(canvas, 'auxclick', { button: 1 });
  // A stationary middle click on the selected tree.
  pdown(1, 400, 300);
  pup(1, 400, 300);
  const c1 = cam();
  const qm1 = D().quickMark;
  ok(same(c0.target, c1.target) && c0.zoom === c1.zoom && Math.abs(c0.azimuthAngleDeg - c1.azimuthAngleDeg) < 1e-9 && Math.abs(c0.polarAngleDeg - c1.polarAngleDeg) < 1e-9,
    'B08 middle press, drag and wheel notch leave target, zoom and angles exactly unchanged (no dolly, no zoom)');
  ok(intents.length === 0 && quickMarks.length === 0 && qm1.dispatched === qm0.dispatched && qm1.lastButton === qm0.lastButton && md.defaultPrevented && aux.defaultPrevented && wn.defaultPrevented,
    'B09 middle press / click on a selected tree: no intent, no quick mark (no fell), autoscroll / auxclick / wheel defaults prevented');
  ok(D().quickMark.middleButton.startsWith('none') && JSON.stringify(D().quickMark.actions) === '{"2":"crop"}', 'B10 diagnostics state the middle-button quick mark removal');
}
// Stationary right click on the selected tree = Crop quick mark.
{
  quickMarks.length = 0;
  pdown(2, 410, 310);
  pmove(2, 414, 313);
  pup(2, 414, 313);
  ok(quickMarks.length === 1 && quickMarks[0].action === 'crop' && quickMarks[0].treeId === 'MA-R-0005',
    `B11 stationary right click (5 px drift) still toggles Crop on the selected tree (${JSON.stringify(quickMarks[0])})`);
  a.setSelection(null);
}
// Left click on a tree selects it (5 px rule).
{
  a.setCamera({ kind: 'fit' });
  const t = items[4];
  const p = D().projectWorldToClient(t.xM, 9, t.zM);
  intents.length = 0;
  pdown(0, p.clientX, p.clientY);
  pmove(1, p.clientX + 2, p.clientY + 2);
  pup(0, p.clientX + 2, p.clientY + 2);
  const sel = intents.find((i) => i.kind === 'select-tree');
  ok(sel && sel.treeId === t.treeId && intents.length === 1, `B12 a short left click on ${t.treeId} still emits select-tree (${JSON.stringify(intents.map((i) => i.kind))})`);
  intents.length = 0;
  drag(0, p.clientX, p.clientY, 30, 0);
  ok(intents.length === 0, 'B13 a left drag starting on the same tree pans and never selects');
}

// ---- Keys ------------------------------------------------------------------------------------------------------------------
const key = (type, k, extra) => dispatch(window, type, { key: k, target: document.activeElement, ...(extra || {}) }, { captureOnly: true });
// Page-level `w` listener stand-in: runs only if the window capture listener let the event through (as on the real page,
// where main.js listens on document.documentElement in the bubble phase).
const pageSees = (ev) => !ev.stopped && !ev.defaultPrevented;
async function glide(k, frames, msPerFrame) {
  rafQueue.length = 0;
  const before = cam().target;
  const down = key('keydown', k);
  const t0 = performance.now();
  for (let i = 1; i <= frames; i++) {
    const fn = rafQueue.shift();
    if (!fn) break;
    fn(t0 + i * msPerFrame);
  }
  const up = key('keyup', k);
  const after = cam().target;
  // The frame already queued when the key came up runs once more, sees nothing held and ends the glide without moving.
  const tail = rafQueue.shift();
  if (tail) tail(t0 + (frames + 1) * msPerFrame);
  const stoppedClean = rafQueue.length === 0 && same(after, cam().target);
  return { down, up, before, after, stoppedClean, dx: after[0] - before[0], dz: after[2] - before[2] };
}
{
  a.setCamera({ kind: 'fit' });
  pmove(0, 400, 300); // pointer over the canvas, no button
  const az = (cam().azimuthAngleDeg * Math.PI) / 180;
  const fwd = { x: -Math.sin(az), z: -Math.cos(az) };
  const g = await glide('w', 10, 20);
  const along = g.dx * fwd.x + g.dz * fwd.z;
  ok(g.down.defaultPrevented && g.down.stopped && !pageSees(g.down) && g.up.stopped,
    'B14 with the pointer over the canvas, W is claimed in the window capture phase (preventDefault + stopPropagation): the page\'s Work Plan `w` never runs');
  ok(along > 0.5 && Math.abs(g.dx * fwd.z - g.dz * fwd.x) < 1e-3 * Math.max(1, along),
    `B15 W glides the target ${along.toFixed(2)} m straight away from the camera (camera-relative, azimuth ${cam().azimuthAngleDeg} deg)`);
  const sGlide = await glide('s', 10, 20);
  ok(sGlide.dx * fwd.x + sGlide.dz * fwd.z < -0.5, 'B16 S glides toward the camera');
  const r = await glide('ArrowRight', 10, 20);
  const right = { x: Math.cos(az), z: -Math.sin(az) };
  ok(r.dx * right.x + r.dz * right.z > 0.5 && r.down.stopped, 'B17 ArrowRight glides to screen right');
  const fast = await glide('a', 20, 10);
  const slow = await glide('d', 10, 20);
  const distFast = Math.hypot(fast.dx, fast.dz), distSlow = Math.hypot(slow.dx, slow.dz);
  ok(Math.abs(distFast - distSlow) / distSlow < 0.15 && D().controls.keyPan.frames >= 40,
    `B18 frame-rate independent: 20 frames x 10 ms moved ${distFast.toFixed(2)} m, 10 frames x 20 ms moved ${distSlow.toFixed(2)} m (continuous, not one jump per keydown)`);
  ok(D().controls.keyPan.held.length === 0 && rafQueue.length === 0 && [g, sGlide, r, fast, slow].every((x) => x.stoppedClean) && !D().controls.keyPan.active,
    'B19 releasing the key stops the glide: the next frame moves nothing and queues no further frame');

  // Guards.
  const input = { nodeType: 1, localName: 'input', parentElement: null, getAttribute: () => null };
  const c0 = cam().target;
  const typing = dispatch(window, 'keydown', { key: 'w', target: input }, { captureOnly: true });
  document.activeElement = input;
  const typing2 = key('keydown', 'd');
  document.activeElement = body;
  modal = {};
  const inModal = key('keydown', 'w');
  modal = null;
  const withCtrl = key('keydown', 'w', { ctrlKey: true });
  const tKey = key('keydown', 't');
  const oneKey = key('keydown', '1');
  const space = key('keydown', ' ');
  ok([typing, typing2, inModal, withCtrl].every(pageSees) && same(c0, cam().target) && rafQueue.length === 0 && D().controls.keyPan.held.length === 0,
    'B20 ignored (event untouched, no movement) while typing in an input, with a modal open, or with Ctrl held');
  ok([tKey, oneKey, space].every(pageSees), 'B21 T, 1 and Space pass straight through to the page (no Spacebar binding; lens / rank keys unchanged)');
  dispatch(canvas, 'pointerleave', {});
  const outside = key('keydown', 'w');
  ok(pageSees(outside) && rafQueue.length === 0, 'B22 pointer off the canvas and canvas not focused: W reaches the page (the page pan key keeps working; W is never Work Plan)');
  document.activeElement = canvas;
  const focused = key('keydown', 'w');
  key('keyup', 'w');
  const tailF = rafQueue.shift();
  if (tailF) tailF(performance.now() + 16); // ends the glide (nothing held)
  document.activeElement = body;
  ok(focused.stopped && focused.defaultPrevented, 'B23 canvas focused (pointer elsewhere): W pans the 2.5D view');
  // A modal opening mid-glide stops it.
  pmove(0, 400, 300);
  rafQueue.length = 0;
  key('keydown', 'w');
  modal = {};
  const before = cam().target;
  const fn = rafQueue.shift();
  fn(performance.now() + 30);
  modal = null;
  ok(same(before, cam().target) && rafQueue.length === 0 && D().controls.keyPan.held.length === 0, 'B24 a dialog opening mid-glide stops the glide at once');

  // Repair B1: the live scope is re-checked during a held glide. Each case acquires a held pan in scope, changes scope, then
  // runs the already queued frame and releases the key.
  const scopeCase = (k, change, restore) => {
    a.setCamera({ kind: 'fit' });
    pmove(0, 400, 300);
    rafQueue.length = 0;
    const down = key('keydown', k);
    const heldAfterDown = D().controls.keyPan.held.length;
    const before = cam().target;
    change();
    const heldAfterChange = D().controls.keyPan.held.length;
    const fn = rafQueue.shift();
    if (fn) fn(performance.now() + 40);
    const after = cam().target;
    const queuedAfter = rafQueue.length;
    const up = key('keyup', k);
    const tail = rafQueue.shift();
    if (tail) tail(performance.now() + 50);
    restore();
    return { down, up, before, after, heldAfterDown, heldAfterChange, queuedAfter, heldEnd: D().controls.keyPan.held.length };
  };
  const leave = scopeCase('w', () => dispatch(canvas, 'pointerleave', {}), () => {});
  ok(leave.down.stopped && leave.heldAfterDown === 1 && leave.heldAfterChange === 0 && same(leave.before, leave.after) && leave.queuedAfter === 0 &&
    pageSees(leave.up) && leave.heldEnd === 0,
    'B30 pointer leaves an unfocused canvas mid-glide: held keys cleared at once, no movement on the next frame, no further frame, keyup reaches the page');
  const hidden = scopeCase('w', () => { host.hidden = true; }, () => { host.hidden = false; });
  ok(hidden.down.stopped && hidden.heldAfterDown === 1 && same(hidden.before, hidden.after) && hidden.queuedAfter === 0 && pageSees(hidden.up) && hidden.heldEnd === 0,
    'B31 mounted host hidden mid-glide: the next frame moves nothing, clears the held keys and the keyup is not consumed');
  const goneRects = scopeCase('ArrowUp', () => { canvas.getClientRects = () => []; }, () => { canvas.getClientRects = () => [rect]; });
  ok(same(goneRects.before, goneRects.after) && pageSees(goneRects.up) && goneRects.heldEnd === 0,
    'B32 canvas no longer laid out (display: none ancestor) mid-glide: arrow glide stops, keyup not consumed');
  document.activeElement = canvas;
  const focusedLeave = scopeCase('w', () => dispatch(canvas, 'pointerleave', {}), () => {});
  document.activeElement = body;
  ok(focusedLeave.down.stopped && focusedLeave.heldAfterChange === 1 && !same(focusedLeave.before, focusedLeave.after) && focusedLeave.up.stopped,
    `B33 focused canvas: pointer leave keeps the glide (moved ${JSON.stringify(focusedLeave.before)} -> ${JSON.stringify(focusedLeave.after)}) and its keyup is consumed`);
  const btn = element('button');
  const focusMove = scopeCase('ArrowUp', () => { document.activeElement = btn; }, () => { document.activeElement = body; });
  ok(focusMove.down.stopped && !same(focusMove.before, focusMove.after) && focusMove.up.stopped,
    'B34 ArrowUp acquired with the pointer over the canvas keeps gliding when focus moves to a button (same rule as keydown, repair B2)');
  pmove(0, 400, 300);
  document.activeElement = btn;
  const arrowBtn = key('keydown', 'ArrowDown');
  key('keyup', 'ArrowDown');
  const tailB = rafQueue.shift();
  if (tailB) tailB(performance.now() + 16);
  dispatch(canvas, 'pointerleave', {});
  const arrowBtnOut = key('keydown', 'ArrowDown');
  document.activeElement = body;
  ok(arrowBtn.stopped && arrowBtn.defaultPrevented && pageSees(arrowBtnOut) && rafQueue.length === 0,
    'B35 a focused button with the pointer over the canvas: ArrowDown pans; once the pointer leaves, it passes to the button/page');
}

// ---- N / S / E / W buttons --------------------------------------------------------------------------------------------------
{
  a.setCamera({ kind: 'fit' });
  const lim = D().controls.panLimits;
  const c0 = cam();
  const st = a.setCamera({ kind: 'pan', east: 1, south: 0 });
  const c1 = cam();
  const camDx = c1.position[0] - c0.position[0];
  ok(c1.target[0] > c0.target[0] && Math.abs(camDx - (c1.target[0] - c0.target[0])) < 1e-6 && st && st.zoom === c0.zoom,
    `B25 East moves target and camera together (+${(c1.target[0] - c0.target[0]).toFixed(2)} m), keeping zoom and angle`);
  for (let i = 0; i < 60; i++) a.setCamera({ kind: 'pan', east: 1, south: 0 });
  for (let i = 0; i < 60; i++) a.setCamera({ kind: 'pan', east: 0, south: -1 });
  const c2 = cam();
  ok(Math.abs(c2.target[0] - lim.maxX) < 0.01 && Math.abs(c2.target[2] - lim.minZ) < 0.01,
    `B26 repeated East / North clamp at the pan limit (${c2.target[0]}, ${c2.target[2]}) = (${lim.maxX.toFixed(2)}, ${lim.minZ.toFixed(2)}), not empty world`);
  for (let i = 0; i < 120; i++) a.setCamera({ kind: 'pan', east: -1, south: 1 });
  const c3 = cam();
  ok(Math.abs(c3.target[0] - lim.minX) < 0.01 && Math.abs(c3.target[2] - lim.maxZ) < 0.01 && Number.isFinite(c3.target[1]),
    `B27 West / South clamp at the opposite limit (${c3.target[0]}, ${c3.target[2]}); the target stays on the ground (y ${c3.target[1]})`);
}

// ---- Destroy ----------------------------------------------------------------------------------------------------------------
a.destroy();
ok(window.count('keydown') === 0 && window.count('keyup') === 0 && window.count('blur') === 0 && canvas.count('wheel') === 0 && canvas.count('contextmenu') === 0,
  'B28 destroy removes the window key listeners and every canvas listener (wheel capture included)');
ok(!/'fell'/.test(adapterSrc.replace(/\/\/.*$/gm, '')) && !/QUICK_MARK_ACTIONS = Object\.freeze\(\{ 1:/.test(adapterSrc),
  'B29 source: no fell quick-mark action remains in adapter.js code');

hook.deregister();
console.log(`CAMERA-CONTROLS PASS: ${passed} assertions`);
