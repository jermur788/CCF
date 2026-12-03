// CCF Multi-2D — Angled 2.5D selection polish (CCF-2D-25D-SELECTION-20261202) verifier over native-Linux Playwright
// Chromium (CDP, SwiftShader WebGL2). Real pointer input on the real page:
//   SP-01..SP-04  pointer cursor over a selectable tree; reset over ground, during a drag and in Inspect Cell mode;
//   SP-05..SP-09  stationary right-click quick mark: nothing with no tree selected; with a tree selected a right-click
//                 anywhere on the canvas (over another tree or bare ground) toggles Crop Tree on the SELECTED tree through
//                 the side panel's own command (owner decision 2026-12-03); right-drag pans without toggling;
//   SP-10..SP-14  stationary middle-click quick mark: nothing on an unselected tree; left-click then middle-click adds and
//                 removes Pending Fell (never approved, never executed); middle-drag never toggles; Crop Tree / Pending Fell
//                 mutual exclusion surfaces the existing feedback;
//   SP-15..SP-17  focal vs competitor crown shading read back from the GL buffer (luminance = the greyscale value) and the
//                 two required 1920x1080 opaque captures (colour + CSS greyscale), written outside the repository.
//   SP-20..SP-24  physical-mouse quick marks (CCF-2D-25D-QUICKMARK-20261202): right / middle clicks that drift 6-9 px while
//                 held still toggle; a wheel notch during a middle press is swallowed; 20 px+ drags never toggle; Linux
//                 contextmenu-on-mousedown / auxclick ordering gives exactly one toggle per click; a reversed-release chord
//                 restores the pointer cursor. (CDP input; the same gestures under real X11 input: real-input-xdotool.mjs.)
// Usage: node drive-selection.mjs --url <flat /multi URL> --viewport WxH [--shot-out <dir outside repo>] [--chrome <path>]
//        [--out <dir for the telemetry JSON>]
'use strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { CANVAS, DIAG, STORE, clickEl, evaluate, launchChrome, makeAuditor, newWoodland, saveScreenshot, sleep, wait25DReady, waitFor } from './mg-cdp.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const url = opt('url');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);
const shotOut = opt('shot-out', null);
const outDir = opt('out', shotOut || '.');
const CHROME = opt('chrome', process.env.CHROME || (process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'));
if (!url) { console.error('Usage: node drive-selection.mjs --url <flat /multi URL> --viewport WxH [--shot-out <dir>]'); process.exit(2); }

const vp = `${vpW}x${vpH}`;
const telemetry = { viewport: vp, gates: [], screenshots: {} };
let passes = 0;
let failures = 0;
function check(ok, id, title, data) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${id} ${title}`);
  telemetry.gates.push({ id, ok: Boolean(ok), title, data: data === undefined ? null : data });
  if (ok) passes += 1; else failures += 1;
}

// ---- real mouse input with any button --------------------------------------------------------------------------------
const BUTTON_MASK = { left: 1, right: 2, middle: 4 };
async function hover(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0, pointerType: 'mouse' });
}
async function hoverSettled(cdp, x, y) {
  await hover(cdp, x + 3, y + 2);
  await sleep(80);
  await hover(cdp, x, y);
  await sleep(250); // the cursor / hover test runs on the next animation frame
}
async function clickButton(cdp, x, y, button) {
  await hover(cdp, x, y);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: BUTTON_MASK[button], clickCount: 1, pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(250);
}
async function dragButton(cdp, x0, y0, x1, y1, button, steps = 10, midHook = null) {
  await hover(cdp, x0, y0);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button, buttons: BUTTON_MASK[button], clickCount: 1, pointerType: 'mouse' });
  let mid = null;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, button, buttons: BUTTON_MASK[button], pointerType: 'mouse' });
    await sleep(16);
    if (midHook && i === Math.floor(steps / 2)) mid = await midHook();
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(250);
  return mid;
}

// ---- page reads --------------------------------------------------------------------------------------------------------
const diag = (cdp, expr) => evaluate(cdp, `(async () => { const d = ${DIAG}; return ${expr}; })()`);
const idle = (cdp) => waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle', 30000);
// Authoritative plan / designation facts for one tree from the store (never from the renderer).
const treeFacts = (cdp, areaId, treeId) => evaluate(cdp, `(async () => {
  const st = ${STORE}; const v = st.state.view; const a = v.areas.find((x) => x.areaId === ${JSON.stringify(areaId)});
  const item = st.itemOf(${JSON.stringify(areaId)}, ${JSON.stringify(treeId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
  return { crop: a.cropTreeIds.includes(${JSON.stringify(treeId)}), status: item ? item.status : null, living: Boolean(t && t.isLiving),
    pendingCount: v.pending.length, approved: v.approved !== null && v.approved !== undefined, planRev: v.planStateRevision,
    workRev: v.source.workRevision, year: v.source.ecologicalYear, selected: st.selectedId(), mode: st.state.mapMode,
    alert: (document.getElementById('alert')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 400) };
})()`);
const cursorNow = (cdp) => diag(cdp, 'd.cursor');
const quickNow = (cdp) => diag(cdp, 'd.quickMark');
const cameraNow = (cdp) => diag(cdp, '({ target: d.camera.target, zoom: d.camera.zoom, az: d.camera.azimuthAngleDeg })');

// A client point whose native pick (hitTestClientPoint) is exactly this tree, on the canvas and away from the edges.
async function pointFor(cdp, areaId, treeId, fractions = [0.75, 0.62, 0.86, 0.5, 0.92]) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE}; const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(areaId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
    for (const f of ${JSON.stringify(fractions)}) for (const [ox, oy] of [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]]) {
      const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * f, t.zm); if (!p) continue;
      const x = p.clientX + ox, y = p.clientY + oy;
      if (x < rect.left + 40 || x > rect.right - 40 || y < rect.top + 40 || y > rect.bottom - 40) continue;
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const h = d.hitTestClientPoint(x, y);
      if (h && h.hitKind === 'tree' && h.treeId === t.treeId && h.areaId === a.areaId) return { x, y };
    }
    return null;
  })()`);
}
// Up to n sample points (each the frontmost pick of that tree) for pixel averaging.
async function samplePointsFor(cdp, areaId, treeId, n = 8) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE}; const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(areaId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
    const it = st.sceneOf(a.areaId).find((i) => i.treeId === t.treeId); const r = it && it.radiusM > 0 ? it.radiusM : 1.5;
    const out = [];
    for (const f of [0.55, 0.65, 0.75, 0.85]) for (const s of [-0.5, -0.25, 0, 0.25, 0.5]) {
      if (out.length >= ${n}) break;
      const p = d.projectWorldToClient(t.xm + s * r, (t.elevationM || 0) + t.heightM * f, t.zm); if (!p) continue;
      if (p.clientX < rect.left + 10 || p.clientX > rect.right - 10 || p.clientY < rect.top + 10 || p.clientY > rect.bottom - 10) continue;
      if (document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
      const h = d.hitTestClientPoint(p.clientX, p.clientY);
      if (h && h.hitKind === 'tree' && h.treeId === t.treeId) out.push({ clientX: p.clientX, clientY: p.clientY });
    }
    return out;
  })()`);
}
const lum = (px) => (px ? 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2] : NaN); // same weights as CSS grayscale(1)
async function meanLum(cdp, points) {
  if (!points || points.length === 0) return NaN;
  const patch = [];
  for (const p of points) for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) patch.push({ clientX: p.clientX + dx, clientY: p.clientY + dy });
  const px = await diag(cdp, `d.readCanvasPixels(${JSON.stringify(patch)})`);
  const vals = px.filter(Boolean).map(lum);
  return vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
}
async function groundPoint(cdp) {
  return evaluate(cdp, `(async () => { const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    for (let gy = 0.15; gy <= 0.9; gy += 0.05) for (let gx = 0.1; gx <= 0.9; gx += 0.04) {
      const x = rect.left + rect.width * gx, y = rect.top + rect.height * gy; if (document.elementFromPoint(x, y) !== canvas) continue;
      const h = d.hitTestClientPoint(x, y); if (h && h.hitKind === 'ground') {
        const near = [[-8, 0], [8, 0], [0, -8], [0, 8]].every(([ox, oy]) => { const k = d.hitTestClientPoint(x + ox, y + oy); return k && k.hitKind === 'ground'; });
        if (near) return { x, y };
      }
    }
    return null; })()`);
}
async function selectByClick(cdp, areaId, treeId) {
  const p = await pointFor(cdp, areaId, treeId);
  if (!p) throw new Error('no click point for ' + treeId);
  await clickButton(cdp, p.x, p.y, 'left');
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(treeId)})()`, 'select ' + treeId, 8000);
  await idle(cdp);
  await sleep(250);
  return p;
}
async function clearSelection(cdp) {
  for (let i = 0; i < 4; i++) {
    if ((await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null) return true;
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(300);
  }
  return (await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null;
}
async function dismissAlert(cdp) {
  await evaluate(cdp, `(async () => { const b = document.querySelector('#alert [data-alert-dismiss], #alert button.alert-dismiss, #alert button[aria-label^="Dismiss"]'); if (b) b.click(); return true; })()`).catch(() => {});
  await sleep(150);
}
async function frameOn(cdp, areaId, treeId, zoom) {
  await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(areaId)});
    const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
    return ${DIAG}.frameWorldPoint(t.xm, (t.elevationM || 0) + t.heightM * 0.55, t.zm, { zoom: ${zoom}, polarDeg: 40, azimuthDeg: 22 }); })()`);
  await sleep(300);
}
async function waitCompetition(cdp, treeId) {
  await waitFor(cdp, `(async () => { const st = ${STORE}; const rep = st.currentReport(); const d = ${DIAG};
    return rep && rep.targetTreeId === ${JSON.stringify(treeId)} && rep.topFive.length > 0 && d.management.selectionShade.competitors.length > 0; })()`, 'competition reading for ' + treeId, 15000);
  await sleep(250);
}

async function run(cdp, audit) {
  await cdp.send('Page.navigate', { url });
  await sleep(600);
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view-switch'))", 'first load');
  // Same forest-maker recipe as the MG driver (3 racks, Sitka with 20 % oak / 20 % beech, age 30).
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 30, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  await clickEl(cdp, '#view-mode-25d');
  await wait25DReady(cdp, 'selection polish 2.5D');
  // Record whether the page's contextmenu / middle mousedown defaults were suppressed (document bubble listeners run after
  // the canvas listeners, so defaultPrevented shows the canvas decision).
  await evaluate(cdp, `(() => { window.__spEvents = []; for (const type of ['contextmenu', 'mousedown', 'auxclick'])
    document.addEventListener(type, (e) => { window.__spEvents.push({ type, button: e.button, prevented: e.defaultPrevented, onCanvas: e.target === ${CANVAS} }); }); return true; })()`);

  // Focal tree: a living Sitka spruce near the middle of the active rack, not a Crop Tree, not in the plan.
  const T = await evaluate(cdp, `(async () => {
    const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const xs = a.polygon.map((p) => p.xm), zs = a.polygon.map((p) => p.zm);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const liv = a.trees.filter((t) => t.isLiving && st.speciesOf(t.treeId) === 'sitka-spruce' && !a.cropTreeIds.includes(t.treeId) && st.itemOf(a.areaId, t.treeId).status === 'Living');
    liv.sort((p, q) => Math.hypot(p.xm - cx, p.zm - cz) - Math.hypot(q.xm - cx, q.zm - cz));
    return { areaId: a.areaId, treeId: liv[0].treeId, label: st.treeLabel(liv[0].treeId) };
  })()`);
  telemetry.focal = T;
  await frameOn(cdp, T.areaId, T.treeId, 2.0);

  // ---- SP-01..04 pointer cursor -------------------------------------------------------------------------------------------
  const pT = await pointFor(cdp, T.areaId, T.treeId);
  const pG = await groundPoint(cdp);
  if (!pT || !pG) throw new Error('no tree / ground point (tree ' + JSON.stringify(pT) + ', ground ' + JSON.stringify(pG) + ')');
  const c0 = await cursorNow(cdp);
  await hoverSettled(cdp, pT.x, pT.y);
  const cTree = await cursorNow(cdp);
  await hoverSettled(cdp, pG.x, pG.y);
  const cGround = await cursorNow(cdp);
  check(c0 && !c0.onTree && c0.computed === 'grab' && cTree.onTree && cTree.inline === 'pointer' && cTree.computed === 'pointer' &&
    !cGround.onTree && cGround.inline === '' && cGround.computed === 'grab', 'SP-01',
    `Select Tree: hovering crown of ${T.label} sets the canvas cursor to pointer (computed "${cTree.computed}"); moving onto bare ground restores the stylesheet "${cGround.computed}" immediately`, { c0, cTree, cGround });
  // Drag that starts on the tree: no stuck pointer while orbiting, and pointer again once the button is up over a tree.
  await hoverSettled(cdp, pT.x, pT.y);
  const camBeforeDrag = await cameraNow(cdp);
  const cMid = await dragButton(cdp, pT.x, pT.y, pT.x + 70, pT.y + 6, 'left', 10, () => cursorNow(cdp));
  const cAfterDrag = await cursorNow(cdp);
  const camAfterDrag = await cameraNow(cdp);
  const pT2 = await pointFor(cdp, T.areaId, T.treeId);
  await hoverSettled(cdp, pT2.x, pT2.y);
  const cBack = await cursorNow(cdp);
  check(cMid && !cMid.onTree && cMid.inline === '' && cMid.computed !== 'pointer' && camAfterDrag.az !== camBeforeDrag.az && cBack.onTree && cBack.computed === 'pointer' &&
    (await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null, 'SP-02',
    `during a left-drag orbit that starts on a crown the inline cursor is cleared (computed "${cMid && cMid.computed}", azimuth ${camBeforeDrag.az} -> ${camAfterDrag.az}), nothing is selected, and hovering a crown afterwards shows pointer again (after release: "${cAfterDrag.computed}")`, { cMid, cAfterDrag, cBack });
  // Inspect Cell mode: no pointer over trees; back in Select Tree the pointer returns.
  const pT3 = await pointFor(cdp, T.areaId, T.treeId); // found in Select Tree mode (Inspect Cell never picks trees)
  await hoverSettled(cdp, pT3.x, pT3.y);
  await clickEl(cdp, '#mode-cell');
  await sleep(300);
  const cOnSwitch = await cursorNow(cdp);
  await hoverSettled(cdp, pT3.x, pT3.y);
  const cCell = await cursorNow(cdp);
  const modeCell = await evaluate(cdp, `(async () => (${STORE}).state.mapMode)()`);
  await clickEl(cdp, '#mode-tree');
  await sleep(300);
  await hoverSettled(cdp, pT3.x, pT3.y);
  const cTreeAgain = await cursorNow(cdp);
  check(modeCell === 'cell' && !cOnSwitch.onTree && cOnSwitch.inline === '' && !cCell.onTree && cCell.inline === '' && cCell.computed === 'grab' && cTreeAgain.onTree && cTreeAgain.computed === 'pointer', 'SP-03',
    `Inspect Cell mode: the cursor is reset on switching and stays "${cCell.computed}" over a crown (a click there never picks a tree); back in Select Tree it is pointer again`, { cOnSwitch, cCell, cTreeAgain });
  // Leaving the canvas clears the inline cursor.
  const side = await evaluate(cdp, "(() => { const s = document.getElementById('side'); const r = s ? s.getBoundingClientRect() : null; return r && r.width > 20 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()");
  await hoverSettled(cdp, pT3.x, pT3.y);
  await hover(cdp, side ? side.x : vpW - 4, side ? side.y : vpH / 2);
  await sleep(250);
  const cExit = await cursorNow(cdp);
  check(!cExit.onTree && cExit.inline === '', 'SP-04', 'moving off the canvas clears the pointer cursor (no stuck inline style)', cExit);

  // ---- SP-05..09 right-click quick mark (Crop Tree) -------------------------------------------------------------------
  await clearSelection(cdp);
  const p0 = await pointFor(cdp, T.areaId, T.treeId);
  const f0 = await treeFacts(cdp, T.areaId, T.treeId);
  await evaluate(cdp, '(() => { window.__spEvents.length = 0; return true; })()');
  await clickButton(cdp, p0.x, p0.y, 'right');
  await idle(cdp);
  const f1 = await treeFacts(cdp, T.areaId, T.treeId);
  const q1 = await quickNow(cdp);
  const ctx1 = await evaluate(cdp, '(() => window.__spEvents.filter((e) => e.type === "contextmenu"))()');
  check(f1.selected === null && f1.crop === f0.crop && f1.crop === false && f1.planRev === f0.planRev && f1.workRev === f0.workRev && q1.lastButton === 2 && q1.lastOutcome === 'no-selection' &&
    q1.dispatched === 0 && ctx1.length >= 1 && ctx1.every((e) => e.prevented && e.onCanvas), 'SP-05',
    `right-click on UNSELECTED tree ${T.label}: nothing happens (no selection, no Crop, plan revision ${f0.planRev} -> ${f1.planRev}; outcome "${q1.lastOutcome}"); the browser context menu is suppressed on the canvas`, { f0, f1, q1, ctx1 });
  // Owner decision 2026-12-03: with another tree S selected, a right-click anywhere on the canvas acts on S, wherever the
  // pointer is. A right-click over T (a different tree) marks S as a Crop Tree; one over bare ground removes it again. T and
  // the selection never change.
  const other = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(T.areaId)});
    const t0 = a.trees.find((t) => t.treeId === ${JSON.stringify(T.treeId)}); const d = ${DIAG};
    const c = a.trees.filter((t) => t.isLiving && t.treeId !== t0.treeId && st.itemOf(a.areaId, t.treeId).status === 'Living' && !a.cropTreeIds.includes(t.treeId))
      .sort((p, q) => Math.hypot(p.xm - t0.xm, p.zm - t0.zm) - Math.hypot(q.xm - t0.xm, q.zm - t0.zm));
    return c.slice(0, 12).map((t) => t.treeId); })()`);
  let S = null;
  for (const id of other) { if (await pointFor(cdp, T.areaId, id)) { S = id; break; } }
  await selectByClick(cdp, T.areaId, S);
  const pT4 = await pointFor(cdp, T.areaId, T.treeId);
  const fS0 = await treeFacts(cdp, T.areaId, S);
  const pG2 = await groundPoint(cdp); // found before any toggle so both clicks use the same camera
  const pickT4 = await diag(cdp, `(() => { const h = d.hitTestClientPoint(${pT4.x}, ${pT4.y}); return h ? h.treeId : null; })()`);
  await clickButton(cdp, pT4.x, pT4.y, 'right');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(S)}))()`, 'Crop on selected tree by right-click over another tree', 15000).catch(() => false);
  await idle(cdp);
  const qOther = await quickNow(cdp);
  const fSOn = await treeFacts(cdp, T.areaId, S);
  const fTOn = await treeFacts(cdp, T.areaId, T.treeId);
  await clickButton(cdp, pG2.x, pG2.y, 'right');
  await waitFor(cdp, `(async () => !(${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(S)}))()`, 'Crop off selected tree by right-click over ground', 15000).catch(() => false);
  await idle(cdp);
  const qGround = await quickNow(cdp);
  const fS1 = await treeFacts(cdp, T.areaId, S);
  const fT1 = await treeFacts(cdp, T.areaId, T.treeId);
  check(pickT4 === T.treeId && qOther.lastOutcome === 'dispatched' && qOther.lastRequest && qOther.lastRequest.action === 'crop' && qOther.lastRequest.treeId === S &&
    qGround.lastOutcome === 'dispatched' && qGround.lastRequest && qGround.lastRequest.treeId === S && qGround.dispatched === qOther.dispatched + 1 &&
    !fS0.crop && fSOn.crop && !fS1.crop && !fTOn.crop && !fT1.crop && fSOn.selected === S && fS1.selected === S && fS1.pendingCount === fS0.pendingCount && !fS1.approved, 'SP-06',
    `with ${S} selected, a right-click over a different tree (${T.label}) marks ${S} as a Crop Tree and a right-click over bare ground removes it: the pointer position does not matter; ${T.label} and the selection never change`,
    { pickT4, qOther, qGround, fS0, fSOn, fS1, fTOn, fT1 });
  // Left-click T, then stationary right-click on T: Crop on; again: Crop off. Same command as the side-panel button.
  const pSel = await selectByClick(cdp, T.areaId, T.treeId);
  const before = await treeFacts(cdp, T.areaId, T.treeId);
  await clickButton(cdp, pSel.x, pSel.y, 'right');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(T.treeId)}))()`, 'Crop on by right-click', 15000).catch(() => false);
  await idle(cdp);
  const on = await treeFacts(cdp, T.areaId, T.treeId);
  const qOn = await quickNow(cdp);
  const btnOn = await evaluate(cdp, "document.getElementById('crop-button')?.textContent?.trim() || ''");
  const pSel2 = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, pSel2.x, pSel2.y, 'right');
  await waitFor(cdp, `(async () => !(${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(T.treeId)}))()`, 'Crop off by right-click', 15000).catch(() => false);
  await idle(cdp);
  const off = await treeFacts(cdp, T.areaId, T.treeId);
  check(!before.crop && on.crop && !off.crop && qOn.lastOutcome === 'dispatched' && qOn.lastRequest && qOn.lastRequest.action === 'crop' && qOn.lastRequest.treeId === T.treeId &&
    on.selected === T.treeId && off.selected === T.treeId && on.pendingCount === before.pendingCount && off.pendingCount === before.pendingCount && !on.approved && !off.approved &&
    on.year === before.year && off.year === before.year && on.status === 'Living' && off.status === 'Living', 'SP-07',
    `left-click then stationary right-click on ${T.label} marks it a Crop Tree (side-panel button now "${btnOn}"); a second right-click removes the designation; selection kept, Work Plan pending count ${before.pendingCount} unchanged, no approval, year ${before.year}`, { before, on, off, qOn });
  // Right-drag beyond 15 px on the selected tree pans the camera without toggling.
  const pSel3 = await pointFor(cdp, T.areaId, T.treeId);
  const camR0 = await cameraNow(cdp);
  const fR0 = await treeFacts(cdp, T.areaId, T.treeId);
  await dragButton(cdp, pSel3.x, pSel3.y, pSel3.x + 40, pSel3.y + 18, 'right');
  await idle(cdp);
  const camR1 = await cameraNow(cdp);
  const fR1 = await treeFacts(cdp, T.areaId, T.treeId);
  const qR = await quickNow(cdp);
  const moved = JSON.stringify(camR0.target) !== JSON.stringify(camR1.target);
  check(moved && qR.lastButton === 2 && qR.lastOutcome === 'drag' && qR.lastTravelPx > 15 && fR1.crop === fR0.crop && fR1.planRev === fR0.planRev && fR1.selected === T.treeId, 'SP-08',
    `right-drag of ${qR.lastTravelPx} px on the selected tree pans the camera (target ${JSON.stringify(camR0.target)} -> ${JSON.stringify(camR1.target)}) and never toggles Crop ("${qR.lastOutcome}")`, { camR0, camR1, qR });
  // A drag that strays and comes back to its start is still a drag (travel is the maximum excursion, not the end offset).
  const pSel4 = await pointFor(cdp, T.areaId, T.treeId);
  const fB0 = await treeFacts(cdp, T.areaId, T.treeId);
  await hover(cdp, pSel4.x, pSel4.y);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pSel4.x, y: pSel4.y, button: 'right', buttons: 2, clickCount: 1, pointerType: 'mouse' });
  for (const [dx, dy] of [[6, 0], [12, 0], [6, 0], [0, 0]]) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pSel4.x + dx, y: pSel4.y + dy, button: 'right', buttons: 2, pointerType: 'mouse' }); await sleep(16); }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pSel4.x, y: pSel4.y, button: 'right', buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(300);
  await idle(cdp);
  const fB1 = await treeFacts(cdp, T.areaId, T.treeId);
  const qB = await quickNow(cdp);
  check(qB.lastOutcome === 'drag' && qB.lastTravelPx >= 11.5 && fB1.crop === fB0.crop && fB1.planRev === fB0.planRev, 'SP-09',
    `a right press that travels ${qB.lastTravelPx} px and returns to its start point is treated as a drag, not a click (no Crop toggle)`, qB);

  // ---- SP-10..14 middle-click quick mark (Pending Fell) ----------------------------------------------------------------
  await clearSelection(cdp);
  await frameOn(cdp, T.areaId, T.treeId, 2.0);
  const m0p = await pointFor(cdp, T.areaId, T.treeId);
  const m0 = await treeFacts(cdp, T.areaId, T.treeId);
  await evaluate(cdp, '(() => { window.__spEvents.length = 0; return true; })()');
  await clickButton(cdp, m0p.x, m0p.y, 'middle');
  await idle(cdp);
  const m1 = await treeFacts(cdp, T.areaId, T.treeId);
  const qm1 = await quickNow(cdp);
  const md = await evaluate(cdp, '(() => window.__spEvents.filter((e) => e.button === 1 && (e.type === "mousedown" || e.type === "auxclick")))()');
  check(m1.selected === null && m1.status === 'Living' && m1.pendingCount === m0.pendingCount && m1.planRev === m0.planRev && qm1.lastButton === 1 && qm1.lastOutcome === 'no-selection' &&
    md.some((e) => e.type === 'mousedown') && md.every((e) => e.prevented && e.onCanvas), 'SP-10',
    `middle-click on UNSELECTED tree ${T.label}: nothing happens (status ${m1.status}, pending ${m1.pendingCount}, outcome "${qm1.lastOutcome}"); middle mousedown default (autoscroll) is prevented on the canvas`, { m0, m1, qm1, md });
  // Left-click, then stationary middle-click: Pending Fell added (Work Plan only); again: removed.
  const mSel = await selectByClick(cdp, T.areaId, T.treeId);
  const mb = await treeFacts(cdp, T.areaId, T.treeId);
  await clickButton(cdp, mSel.x, mSel.y, 'middle');
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${JSON.stringify(T.areaId)}, ${JSON.stringify(T.treeId)}).status === 'PendingFell')()`, 'Pending Fell by middle-click', 15000).catch(() => false);
  await idle(cdp);
  const mOn = await treeFacts(cdp, T.areaId, T.treeId);
  const qmOn = await quickNow(cdp);
  const planRow = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.state.view.pending.some((o) => o.treeId === ${JSON.stringify(T.treeId)} && (o.areaId === undefined || o.areaId === ${JSON.stringify(T.areaId)})); })()`);
  const mSel2 = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, mSel2.x, mSel2.y, 'middle');
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${JSON.stringify(T.areaId)}, ${JSON.stringify(T.treeId)}).status === 'Living')()`, 'Pending Fell removed by middle-click', 15000).catch(() => false);
  await idle(cdp);
  const mOff = await treeFacts(cdp, T.areaId, T.treeId);
  check(mb.status === 'Living' && mOn.status === 'PendingFell' && planRow && mOn.pendingCount === mb.pendingCount + 1 && !mOn.approved && mOn.living && mOn.year === mb.year &&
    mOff.status === 'Living' && mOff.pendingCount === mb.pendingCount && !mOff.approved && mOff.living && mOff.year === mb.year && qmOn.lastRequest && qmOn.lastRequest.action === 'fell' &&
    mOn.selected === T.treeId && mOff.selected === T.treeId, 'SP-11',
    `left-click then stationary middle-click on ${T.label} adds ONE Pending Fell to the Work Plan (pending ${mb.pendingCount} -> ${mOn.pendingCount}, not approved, tree still living, year ${mOn.year}); a second middle-click removes it (pending ${mOff.pendingCount}); nothing executed`, { mb, mOn, mOff, qmOn });
  // Middle-drag beyond 15 px on the selected tree never toggles (it dollies the camera).
  const mSel3 = await pointFor(cdp, T.areaId, T.treeId);
  const camM0 = await cameraNow(cdp);
  const fM0 = await treeFacts(cdp, T.areaId, T.treeId);
  await dragButton(cdp, mSel3.x, mSel3.y, mSel3.x + 4, mSel3.y + 40, 'middle');
  await idle(cdp);
  const camM1 = await cameraNow(cdp);
  const fM1 = await treeFacts(cdp, T.areaId, T.treeId);
  const qM = await quickNow(cdp);
  check(qM.lastButton === 1 && qM.lastOutcome === 'drag' && qM.lastTravelPx > 15 && fM1.status === fM0.status && fM1.pendingCount === fM0.pendingCount && fM1.planRev === fM0.planRev, 'SP-12',
    `middle-drag of ${qM.lastTravelPx} px on the selected tree never toggles Pending Fell ("${qM.lastOutcome}"; camera zoom ${camM0.zoom} -> ${camM1.zoom})`, { camM0, camM1, qM });
  // Mutual exclusion 1: a Crop Tree cannot be proposed for Fell -> the existing recovery text, nothing queued.
  await dismissAlert(cdp);
  const x0 = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, x0.x, x0.y, 'right');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(T.treeId)}))()`, 'Crop on for exclusion test', 15000).catch(() => false);
  await idle(cdp);
  const xc = await treeFacts(cdp, T.areaId, T.treeId);
  const x1p = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, x1p.x, x1p.y, 'middle');
  await idle(cdp);
  const xf = await treeFacts(cdp, T.areaId, T.treeId);
  check(xc.crop && xf.crop && xf.status === 'Living' && xf.pendingCount === xc.pendingCount && xf.planRev === xc.planRev && /Remove the Crop designation before proposing this tree for Fell/.test(xf.alert), 'SP-13',
    `middle-click on a selected Crop Tree queues nothing (pending ${xc.pendingCount} -> ${xf.pendingCount}) and shows the existing recovery text: "${xf.alert.slice(0, 140)}"`, { xc, xf });
  // Mutual exclusion 2: a Pending Fell tree cannot be designated Crop -> the engine's own refusal, shown honestly.
  await dismissAlert(cdp);
  const y0p = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, y0p.x, y0p.y, 'right'); // Crop off again
  await waitFor(cdp, `(async () => !(${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(T.areaId)}).cropTreeIds.includes(${JSON.stringify(T.treeId)}))()`, 'Crop off for exclusion test', 15000).catch(() => false);
  await idle(cdp);
  const y1p = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, y1p.x, y1p.y, 'middle'); // Pending Fell on
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${JSON.stringify(T.areaId)}, ${JSON.stringify(T.treeId)}).status === 'PendingFell')()`, 'Pending Fell for exclusion test', 15000).catch(() => false);
  await idle(cdp);
  await dismissAlert(cdp);
  const yp = await treeFacts(cdp, T.areaId, T.treeId);
  const y2p = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, y2p.x, y2p.y, 'right'); // Crop while Pending Fell
  await idle(cdp);
  await sleep(300);
  const yr = await treeFacts(cdp, T.areaId, T.treeId);
  const y3p = await pointFor(cdp, T.areaId, T.treeId);
  await clickButton(cdp, y3p.x, y3p.y, 'middle'); // clean up: remove the Pending Fell
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${JSON.stringify(T.areaId)}, ${JSON.stringify(T.treeId)}).status === 'Living')()`, 'cleanup Pending Fell', 15000).catch(() => false);
  await idle(cdp);
  const yEnd = await treeFacts(cdp, T.areaId, T.treeId);
  check(yp.status === 'PendingFell' && !yr.crop && yr.status === 'PendingFell' && /Refused|refused|Remove the pending Fell|not|cannot/i.test(yr.alert) && yr.alert.length > 0 &&
    yEnd.status === 'Living' && !yEnd.crop && yEnd.pendingCount === mb.pendingCount, 'SP-14',
    `right-click on a selected Pending Fell tree is answered by the engine/command, not faked: no Crop designation, Pending Fell kept, alert "${yr.alert.slice(0, 160)}"`, { yp, yr, yEnd });
  // Inspect Cell mode: quick marks are off (mode gate) even on the selected tree.
  await dismissAlert(cdp);
  const zp = await pointFor(cdp, T.areaId, T.treeId);
  await clickEl(cdp, '#mode-cell');
  await sleep(300);
  const z0 = await treeFacts(cdp, T.areaId, T.treeId);
  await clickButton(cdp, zp.x, zp.y, 'right');
  await clickButton(cdp, zp.x, zp.y, 'middle');
  await idle(cdp);
  const z1 = await treeFacts(cdp, T.areaId, T.treeId);
  const qz = await quickNow(cdp);
  await clickEl(cdp, '#mode-tree');
  await sleep(300);
  check(z0.mode === 'cell' && qz.lastOutcome === 'mode' && z1.crop === z0.crop && z1.status === z0.status && z1.planRev === z0.planRev, 'SP-14b',
    `Inspect Cell mode: right / middle clicks on the tree are ignored by the quick-mark gate ("${qz.lastOutcome}"), nothing changes`, { z0, z1, qz });

  // ---- SP-20..24 physical-mouse quick marks (CCF-2D-25D-QUICKMARK-20261202) ---------------------------------------------
  // Real hands drift a few pixels while a right / middle button is held; at the old 5 px allowance those clicks were read as
  // pan / dolly drags and did nothing. Framed at the tree's base (ground level, as in play) so a drift pan cannot snap a
  // canopy-height test target to the ground and jump the scene. Real X11 input is covered by real-input-xdotool.mjs.
  await dismissAlert(cdp);
  const pm = async () => {
    await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(T.areaId)});
      const t = a.trees.find((x) => x.treeId === ${JSON.stringify(T.treeId)});
      return ${DIAG}.frameWorldPoint(t.xm, t.elevationM || 0, t.zm, { zoom: 2.0, polarDeg: 40, azimuthDeg: 22 }); })()`);
    await sleep(300);
    const p = await pointFor(cdp, T.areaId, T.treeId, [0.62, 0.55, 0.7, 0.75, 0.5]);
    if (!p) throw new Error('no ground-framed click point for ' + T.treeId);
    return p;
  };
  // Press, drift through `path` (offsets from the press point) while held, optionally roll the wheel, release at the last offset.
  async function pressWithDrift(x, y, button, path, wheelAt = -1) {
    await hover(cdp, x, y);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: BUTTON_MASK[button], clickCount: 1, pointerType: 'mouse' });
    for (let i = 0; i < path.length; i++) {
      const [dx, dy] = path[i];
      await sleep(16);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + dx, y: y + dy, button, buttons: BUTTON_MASK[button], pointerType: 'mouse' });
      if (i === wheelAt) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + dx, y: y + dy, deltaX: 0, deltaY: 100, buttons: BUTTON_MASK[button], pointerType: 'mouse' });
    }
    const [ex, ey] = path.length ? path[path.length - 1] : [0, 0];
    await sleep(16);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + ex, y: y + ey, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
    await sleep(300);
    await idle(cdp);
  }
  await evaluate(cdp, `(() => { window.__spWheel = []; ${CANVAS}.addEventListener('wheel', (e) => { setTimeout(() => window.__spWheel.push({ prevented: e.defaultPrevented, buttons: e.buttons }), 0); }); return true; })()`);
  if ((await treeFacts(cdp, T.areaId, T.treeId)).selected !== T.treeId) { await pm(); await selectByClick(cdp, T.areaId, T.treeId); }
  const d0 = await treeFacts(cdp, T.areaId, T.treeId);
  let pp = await pm();
  await pressWithDrift(pp.x, pp.y, 'right', [[3, 1], [6, 3], [7, 4], [6, 4]]);
  const dOn = await treeFacts(cdp, T.areaId, T.treeId);
  const qdOn = await quickNow(cdp);
  pp = await pm();
  await pressWithDrift(pp.x, pp.y, 'right', [[-2, 3], [-5, 6], [-4, 6]]);
  const dOff = await treeFacts(cdp, T.areaId, T.treeId);
  const qdOff = await quickNow(cdp);
  check(!d0.crop && dOn.crop && !dOff.crop && [qdOn, qdOff].every((q) => q.lastButton === 2 && q.lastOutcome === 'dispatched' && q.lastTravelPx > 5 && q.lastTravelPx <= 10) &&
    dOn.status === 'Living' && dOff.pendingCount === d0.pendingCount && !dOff.approved, 'SP-20',
    `right-clicks that drift ${qdOn.lastTravelPx} px and ${qdOff.lastTravelPx} px while held still toggle Crop Tree on and off on the selected tree (picked at ${qdOn.pickedAt} / ${qdOff.pickedAt})`, { d0, dOn, dOff, qdOn, qdOff });
  pp = await pm();
  await pressWithDrift(pp.x, pp.y, 'middle', [[2, 2], [5, 4], [6, 4]]);
  const fOn = await treeFacts(cdp, T.areaId, T.treeId);
  const qfOn = await quickNow(cdp);
  pp = await pm();
  const zoomW0 = (await cameraNow(cdp)).zoom;
  await evaluate(cdp, '(() => { window.__spWheel.length = 0; return true; })()');
  await pressWithDrift(pp.x, pp.y, 'middle', [[4, 3], [6, 5], [7, 5]], 0);
  const fOff = await treeFacts(cdp, T.areaId, T.treeId);
  const qfOff = await quickNow(cdp);
  const zoomW1 = (await cameraNow(cdp)).zoom;
  const wheels = await evaluate(cdp, '(() => window.__spWheel.slice())()');
  check(fOn.status === 'PendingFell' && fOff.status === 'Living' && [qfOn, qfOff].every((q) => q.lastButton === 1 && q.lastOutcome === 'dispatched' && q.lastTravelPx > 5 && q.lastTravelPx <= 10) &&
    !fOn.approved && fOn.year === d0.year && fOff.pendingCount === d0.pendingCount, 'SP-21',
    `middle-clicks that drift ${qfOn.lastTravelPx} px and ${qfOff.lastTravelPx} px (the second with a wheel notch mid-press) add then remove Pending Fell; never approved`, { fOn, fOff, qfOn, qfOff });
  check(wheels.length >= 1 && wheels.every((w) => w.prevented && w.buttons === 4) && Math.abs(zoomW1 - zoomW0) / zoomW0 < 0.01, 'SP-21w',
    `a wheel notch during a middle press is swallowed on the canvas (${wheels.length} wheel event(s), prevented): no wheel zoom (${zoomW0} -> ${zoomW1})`, { wheels, zoomW0, zoomW1 });
  // Genuine drags of 20 px or more still pan / dolly and never toggle.
  pp = await pm();
  const g0 = await treeFacts(cdp, T.areaId, T.treeId);
  const camG0 = await cameraNow(cdp);
  await pressWithDrift(pp.x, pp.y, 'right', Array.from({ length: 10 }, (_, i) => [2 * (i + 1), 1.3 * (i + 1)]));
  const qG1 = await quickNow(cdp);
  const camG1 = await cameraNow(cdp);
  pp = await pm();
  const camG2 = await cameraNow(cdp);
  await pressWithDrift(pp.x, pp.y, 'middle', Array.from({ length: 10 }, (_, i) => [0.4 * (i + 1), 2.2 * (i + 1)]));
  const qG2 = await quickNow(cdp);
  const camG3 = await cameraNow(cdp);
  const g1 = await treeFacts(cdp, T.areaId, T.treeId);
  check(qG1.lastOutcome === 'drag' && qG1.lastTravelPx >= 20 && qG2.lastOutcome === 'drag' && qG2.lastTravelPx >= 20 && qG2.dispatched === qfOff.dispatched &&
    JSON.stringify(camG1.target) !== JSON.stringify(camG0.target) && camG3.zoom !== camG2.zoom && g1.crop === g0.crop && g1.status === g0.status && g1.planRev === g0.planRev, 'SP-22',
    `right-drag ${qG1.lastTravelPx} px pans and middle-drag ${qG2.lastTravelPx} px dollies (zoom ${camG2.zoom} -> ${camG3.zoom}); neither toggles (dispatch count unchanged)`, { qG1, qG2, camG0, camG1, camG2, camG3 });
  // Linux ordering: contextmenu fires on mousedown (before the release) and auxclick after the release. Exactly one toggle each.
  pp = await pm();
  await evaluate(cdp, '(() => { window.__spEvents.length = 0; return true; })()');
  const l0 = await quickNow(cdp);
  await clickButton(cdp, pp.x, pp.y, 'right');
  await idle(cdp);
  const lOn = await treeFacts(cdp, T.areaId, T.treeId);
  const evR = await evaluate(cdp, '(() => window.__spEvents.slice())()');
  pp = await pm();
  await clickButton(cdp, pp.x, pp.y, 'right');
  await idle(cdp);
  const lOff = await treeFacts(cdp, T.areaId, T.treeId);
  const l1 = await quickNow(cdp);
  const ctxR = evR.filter((e) => e.type === 'contextmenu'), auxR = evR.filter((e) => e.type === 'auxclick' && e.button === 2);
  const ctxBeforeAux = evR.findIndex((e) => e.type === 'contextmenu') < evR.findIndex((e) => e.type === 'auxclick');
  check(lOn.crop && !lOff.crop && l1.dispatched === l0.dispatched + 2 && ctxR.length === 1 && ctxR[0].prevented && auxR.length === 1 && ctxBeforeAux, 'SP-23',
    `contextmenu (prevented) before the release and auxclick after it neither cancel nor repeat the toggle: 2 right-clicks = exactly 2 dispatches (${l0.dispatched} -> ${l1.dispatched}), Crop on then off`, { evR, l0, l1 });
  // Reversed-release chord: left down, right down, left up, right up. The press must end and the pointer cursor come back.
  pp = await pm();
  const h0 = await treeFacts(cdp, T.areaId, T.treeId);
  const hq0 = await quickNow(cdp);
  await hoverSettled(cdp, pp.x, pp.y);
  // Diagnostics only (the pass condition below is unchanged): if SP-24 ever fails, these show whether the camera moved or
  // the tree is no longer under the point, as opposed to a press left behind (heldButton) keeping the cursor on grab.
  const pickAt = () => diag(cdp, `(() => { const h = d.hitTestClientPoint(${pp.x}, ${pp.y}); return h ? { kind: h.hitKind, areaId: h.areaId || null, treeId: h.treeId || null } : null; })()`);
  const hcam0 = await cameraNow(cdp);
  const hcur0 = await cursorNow(cdp);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pp.x, y: pp.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pp.x, y: pp.y, button: 'right', buttons: 3, clickCount: 1, pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pp.x, y: pp.y, button: 'left', buttons: 2, clickCount: 1, pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pp.x, y: pp.y, button: 'right', buttons: 0, clickCount: 1, pointerType: 'mouse' });
  let hc = null;
  for (let i = 0; i < 40; i++) { await sleep(50); hc = await cursorNow(cdp); if (hc && hc.computed === 'pointer') break; }
  await idle(cdp);
  const h1 = await treeFacts(cdp, T.areaId, T.treeId);
  const hq1 = await quickNow(cdp);
  const hcam1 = await cameraNow(cdp);
  const hpick1 = await pickAt();
  const camMoved = JSON.stringify(hcam0.target) !== JSON.stringify(hcam1.target) || hcam0.zoom !== hcam1.zoom || hcam0.az !== hcam1.az;
  check(hc && hc.onTree && hc.computed === 'pointer' && hc.heldButton === null && h1.crop === h0.crop && h1.status === h0.status && hq1.dispatched === hq0.dispatched, 'SP-24',
    `reversed-release chord on the selected tree: the press ends (held button ${hc && hc.heldButton}) and the cursor over the tree returns to "${hc && hc.computed}" instead of staying on grab; nothing toggled` +
    ` [diag: cursor before chord "${hcur0 && hcur0.computed}", camera ${camMoved ? 'MOVED' : 'unchanged'}, pick after ${hpick1 ? hpick1.kind + ' ' + (hpick1.treeId || '') : 'none'}]`,
    { hc, h0, h1, hcur0, hcam0, hcam1, camMoved, hpick1 });

  // ---- SP-15..17 focal vs competitor shading (pre-Crop) and the two required captures ------------------------------------
  await clearSelection(cdp);
  await frameOn(cdp, T.areaId, T.treeId, 1.7);
  await selectByClick(cdp, T.areaId, T.treeId);
  await waitCompetition(cdp, T.treeId);
  const shade = await diag(cdp, 'd.management.selectionShade');
  const engineTop = await evaluate(cdp, `(async () => (${STORE}).currentReport().topFive.map((e) => e.treeId))()`);
  const isCrop = (await treeFacts(cdp, T.areaId, T.treeId)).crop;
  const focalPts = await samplePointsFor(cdp, T.areaId, T.treeId, 8);
  const compPts = {};
  for (const id of engineTop) compPts[id] = await samplePointsFor(cdp, T.areaId, id, 6);
  const visibleComps = engineTop.filter((id) => compPts[id].length >= 2);
  // Base shading (no selection) at exactly the same pixels and camera.
  await clearSelection(cdp);
  await sleep(300);
  const baseFocal = await meanLum(cdp, focalPts);
  const baseComp = {};
  for (const id of visibleComps) baseComp[id] = await meanLum(cdp, compPts[id]);
  await selectByClick(cdp, T.areaId, T.treeId);
  await waitCompetition(cdp, T.treeId);
  await hover(cdp, side ? side.x : vpW - 4, side ? side.y : vpH / 2); // pointer off the canvas for the captures
  await sleep(250);
  const selFocal = await meanLum(cdp, focalPts);
  const selComp = {};
  for (const id of visibleComps) selComp[id] = await meanLum(cdp, compPts[id]);
  const compSelMax = Math.max(...visibleComps.map((id) => selComp[id]));
  const compGainMax = Math.max(...visibleComps.map((id) => selComp[id] / baseComp[id]));
  const focalGain = selFocal / baseFocal;
  telemetry.shading = { isCrop, engineTop, visibleComps, shade, baseFocal, selFocal, focalGain, baseComp, selComp, compSelMax, compGainMax, focalPts: focalPts.length };
  check(!isCrop && shade.focal && shade.focal.treeId === T.treeId && shade.focal.shade > 1 && JSON.stringify(shade.competitors.map((c) => c.treeId).sort()) === JSON.stringify(engineTop.slice().sort()) &&
    shade.competitors.every((c) => c.shade < shade.focal.shade), 'SP-15',
    `pre-Crop click on ${T.label}: renderer draws the focal tier (x${shade.focal && shade.focal.shade}) on the clicked tree and the softer tier (x${shade.competitors[0] && shade.competitors[0].shade}, warm-muted) on exactly the engine's ${engineTop.length} competitors (same set; listed in draw order)`, shade);
  check(visibleComps.length >= 2 && focalPts.length >= 3 && focalGain >= 1.3 && compGainMax <= 0.95 && selFocal - compSelMax >= 15, 'SP-16',
    `GL read-back (luminance = greyscale value): focal crown ${baseFocal.toFixed(1)} -> ${selFocal.toFixed(1)} (x${focalGain.toFixed(2)}) while the ${visibleComps.length} visible competitors step DOWN (max x${compGainMax.toFixed(2)}, brightest ${compSelMax.toFixed(1)}); focal minus brightest competitor = ${(selFocal - compSelMax).toFixed(1)} grey levels`,
    telemetry.shading);
  if (shotOut && vpW === 1920 && vpH === 1080) {
    const s1 = await saveScreenshot(cdp, shotOut, 'selection-pre-crop-focal-vs-competitors-opaque-1920x1080.png');
    await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = 'grayscale(1)'; return true; })()");
    await sleep(250);
    const s2 = await saveScreenshot(cdp, shotOut, 'selection-pre-crop-focal-vs-competitors-greyscale-1920x1080.png');
    await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = ''; return true; })()");
    telemetry.screenshots = { opaque: s1, greyscale: s2 };
    for (const s of [s1, s2]) console.log(`SHOT ${s.path.split('/').pop()} ${s.width}x${s.height} ${s.size} bytes sha256=${s.sha256}`);
    const crowns = await diag(cdp, 'd.crownOpacity.reduced');
    check(s1.width === 1920 && s1.height === 1080 && s2.width === 1920 && s2.height === 1080 && crowns === false, 'SP-17',
      'two 1920x1080 captures written with opaque crowns: focal vs competitors in colour and in CSS greyscale');
  }
  // Context menu outside the canvas is untouched (normal page behaviour elsewhere).
  await evaluate(cdp, '(() => { window.__spEvents.length = 0; return true; })()');
  if (side) await clickButton(cdp, side.x, side.y, 'right');
  const ctxSide = await evaluate(cdp, '(() => window.__spEvents.filter((e) => e.type === "contextmenu"))()');
  check(side && ctxSide.length >= 1 && ctxSide.every((e) => !e.prevented && !e.onCanvas), 'SP-18',
    'right-click on the side panel keeps the browser default (contextmenu not prevented outside the 2.5D canvas)', ctxSide);
  audit.collect();
  const glErr = await diag(cdp, 'd.webglErrors');
  check(glErr === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0, 'SP-19',
    `no WebGL errors (${glErr}), console errors (${audit.consoleIssues.length}), CSP violations (${audit.csp.length}) or bad requests (${audit.bad.length}) during the selection run`,
    { consoleIssues: audit.consoleIssues.slice(0, 5), bad: audit.bad.slice(0, 5) });
}

(async () => {
  if (shotOut) mkdirSync(shotOut, { recursive: true });
  const b = await launchChrome(CHROME, 'swiftshader', vpW, vpH);
  try {
    const { cdp } = b;
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const audit = makeAuditor(cdp);
    await run(cdp, audit);
  } catch (err) {
    check(false, 'DRIVER', 'driver error: ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)));
  } finally {
    await b.close();
  }
  writeFileSync(join(outDir, `selection-telemetry-${vp}.json`), JSON.stringify(telemetry, null, 2) + '\n');
  const code = failures === 0 ? 0 : 1;
  process.stdout.write(`SELECTION-DRIVER [${vp}]: ${code === 0 ? 'PASS' : 'FAIL'} (${passes} passed, ${failures} failed)\n`, () => process.exit(code));
  setTimeout(() => process.exit(code), 5000).unref();
})();
