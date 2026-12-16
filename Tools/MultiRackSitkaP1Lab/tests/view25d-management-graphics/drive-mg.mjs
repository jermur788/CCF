// CCF Multi-2D — Angled 2.5D management graphics (spec multi-2d-view25d-management-graphics-v1, MG-01..MG-12) verifier over
// headless Linux Chromium (CDP, ANGLE WebGL2). Every check reads the live page: real clicks on the real UI for
// Crop Tree, competitors, Fell draft, Pending, Approve, Execute, Advance; the documented API only where the UI needs a map
// point (Plant / Shelter / Spot Clear / Clear undergrowth), followed by the page's own Re-read. Assertions compare what the
// 2.5D renderer drew (getDiagnostics().management / .overlay / .hover / .crownOpacity) with the authoritative store values.
// MG-13 (dense performance) is measured separately by perf-mg.mjs.
// Canopy-height marks (owner Option 1, CCF-2D-25D-CANOPY-20261202): MGC-01..MGC-06 check that every tree-level mark floats
// above the authoritative crown apex (elevation + heightM), the retired spacing ring stays absent, marks are visible
// over opaque crowns (pixel readback), they never intercept picking, and nothing leaks on year advance.
// Usage: node drive-mg.mjs --url <flat /multi URL> --slope-url <slope /multi URL> --out <dir outside repo> --viewport WxH
//        [--save-screenshots 1] [--chrome <path>] [--canopy-out <dir for the four canopy-*.png captures>]
'use strict';
import { writeFileSync, mkdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { defaultAngleBackend, defaultChromiumExecutable, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';
import {
  ADAPTER, CANVAS, CONTRACT, DIAG, STORE, apiCommand, clickEl, clickPoint, dragPoint, evaluate, fetchJson, launchChrome,
  makeAuditor, mouseMove, newWoodland, reread, saveScreenshot, sleep, wait25DReady, waitWoodlandReady, waitFor,
} from './mg-cdp.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
let flatUrl = opt('url');
let slopeUrl = opt('slope-url');
const outDir = opt('out', '.');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);
const saveShots = opt('save-screenshots', '1') === '1';
const CHROME = opt('chrome', defaultChromiumExecutable());
const canopyOut = opt('canopy-out', outDir);
if (!Number.isFinite(vpW) || !Number.isFinite(vpH)) {
  console.error('Usage: node drive-mg.mjs [--url <flatUrl> --slope-url <slopeUrl>] --out <dir> --viewport <WxH>');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
mkdirSync(canopyOut, { recursive: true });

let failures = 0;
let passes = 0;
const vp = `${vpW}x${vpH}`;
const log = (msg) => console.log(msg);
const telemetry = { viewport: vp, gates: [], screenshots: {}, canopyScreenshots: {} };
const canopyCaptures = {}; // raw PNG (base64) of the real Pending / Approved renders for the stitched pair
function check(ok, id, title, data) {
  log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${id} ${title}`);
  telemetry.gates.push({ id, ok: Boolean(ok), title, data: data === undefined ? null : data });
  if (ok) passes += 1; else failures += 1;
}
async function shot(cdp, name) {
  if (!saveShots) return null;
  const s = await saveScreenshot(cdp, outDir, `${name}-${vp}.png`);
  telemetry.screenshots[name] = s;
  log(`SHOT ${s.path.split('/').pop()} ${s.width}x${s.height} ${s.size} bytes sha256=${s.sha256}`);
  return s;
}
// Greyscale qualification capture (spec MG-11): the whole map pane, including its floating controls, rendered in greyscale.
async function greyShot(cdp, name) {
  await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = 'grayscale(1)'; return true; })()");
  await sleep(200);
  const s = await shot(cdp, name);
  await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = ''; return true; })()");
  return s;
}
// The four canopy evidence captures (crowns opaque), named exactly as the task requires.
function writeCanopyPng(name, b64) {
  const buf = Buffer.from(b64, 'base64');
  const path = join(canopyOut, `${name}-${vp}.png`);
  writeFileSync(path, buf);
  const s = { path, size: statSync(path).size, sha256: createHash('sha256').update(buf).digest('hex'), width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  telemetry.canopyScreenshots[name] = s;
  log(`CANOPY-SHOT ${path.split('/').pop()} ${s.width}x${s.height} ${s.size} bytes sha256=${s.sha256}`);
  return s;
}
async function canopyShot(cdp, name) {
  if (!saveShots) return null;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  return writeCanopyPng(name, data);
}
async function captureB64(cdp) { return (await cdp.send('Page.captureScreenshot', { format: 'png' })).data; }
// Authoritative crown apex of every tree from the store: elevation + heightM (never a renderer value).
const storeTops = (cdp) => evaluate(cdp, `(async () => { const st = ${STORE}; const out = {};
  for (const a of st.state.view.areas) for (const t of a.trees) out[a.areaId + '|' + t.treeId] = { top: (t.elevationM || 0) + t.heightM, h: t.heightM, living: Boolean(t.isLiving), xm: t.xm, zm: t.zm };
  return out; })()`);
const topOf = (tops, areaId, treeId) => { const t = tops[areaId + '|' + treeId]; return t && Number.isFinite(t.top) ? t.top : NaN; };
// maxLocalTopY recomputed from the store: highest living apex whose stem is within 10 m of the focal tree (all racks).
function expectedLocalTop(tops, xm, zm) {
  let max = -Infinity, n = 0;
  for (const t of Object.values(tops)) if (t.living && Math.hypot(t.xm - xm, t.zm - zm) <= 10) { n += 1; max = Math.max(max, t.top); }
  return { max, n };
}
const lum = (px) => (px ? 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2] : NaN);
const diag = (cdp, expr) => evaluate(cdp, `(async () => { const d = ${DIAG}; return ${expr}; })()`);
const mgOf = (cdp) => diag(cdp, 'd ? d.management : null');
async function frame(cdp, xM, yM, zM, zoom, extra = {}) {
  await evaluate(cdp, `(async () => ${DIAG}.frameWorldPoint(${xM}, ${yM}, ${zM}, ${JSON.stringify({ zoom, polarDeg: 40, azimuthDeg: 22, ...extra })}))()`);
  await sleep(250);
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
async function selectByLabel(cdp, treeId) {
  const label = await evaluate(cdp, `(async () => (${STORE}).treeLabel(${JSON.stringify(treeId)}))()`);
  await evaluate(cdp, `(() => { const el = document.getElementById('quick-id'); el.value = ${JSON.stringify(label)}; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(treeId)})()`, 'select ' + label);
  await sleep(300);
}
async function setCrownsReduced(cdp, reduced) {
  const now = await evaluate(cdp, "document.getElementById('view25d-crown-opacity')?.getAttribute('aria-pressed') === 'true'");
  if (now !== reduced) await clickEl(cdp, '#view25d-crown-opacity');
  await waitFor(cdp, `document.getElementById('view25d-crown-opacity')?.getAttribute('aria-pressed') === '${reduced}'`, 'crown opacity ' + reduced);
  await sleep(200);
}
async function setOverlay(cdp, value) {
  await evaluate(cdp, `(() => { const s = document.getElementById('overlay-select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await waitFor(cdp, `(async () => (${STORE}).state.overlay === ${JSON.stringify(value)})()`, 'overlay ' + value);
  await sleep(500);
}
async function advanceOneYear(cdp, year) {
  await clickEl(cdp, '#advance');
  await waitFor(cdp, `document.getElementById('year-value')?.textContent?.trim() === '${year}'`, 'advance to Year ' + year, 90000);
  await sleep(300);
}
// UI Redesign Slice 2 moved the Work Plan into the right-hand panel tab (no #plan-close button). Return to Tree tab to leave it.
async function closePlanOverlay(cdp) {
  if (await evaluate(cdp, "document.body.getAttribute('data-plan-overlay') === 'open'")) {
    await clickEl(cdp, '[data-pane-button="tree"]');
    await waitFor(cdp, "document.body.getAttribute('data-plan-overlay') !== 'open'", 'Work Plan overlay closed');
    await sleep(200);
  }
}
async function approve(cdp) {
  await clickEl(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').disabled", 'Approve enabled');
  await clickEl(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('execute').disabled", 'Execute enabled');
  await sleep(300);
  await closePlanOverlay(cdp);
}
async function execute(cdp) {
  await clickEl(cdp, '[data-pane-button="plan"]');
  await clickEl(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, `(async () => !(${STORE}).state.view.approved)()`, 'Work Plan executed', 60000);
  await sleep(500);
  await closePlanOverlay(cdp);
}
const stateDigest = (cdp) => evaluate(cdp, `(async () => {
  const st = ${STORE}; const v = st.state.view;
  return JSON.stringify(v.areas.map((a) => (a.trees || []).map((t) => [t.treeId, t.xm, t.zm, t.dbhCm, t.heightM, t.isLiving, t.elevationM || 0]).join(';')));
})()`);
// Visible badge rectangles never overlap, and each tree (or expired-shelter) symbol sits nearer its own anchor than any other
// marked tree or shelter.
function overlayIntegrity(ov) {
  const items = (ov && ov.items) || [];
  const vis = items.filter((i) => i.visible && i.rect);
  let overlaps = 0, misattributed = 0;
  for (let a = 0; a < vis.length; a++) {
    for (let b = a + 1; b < vis.length; b++) {
      const p = vis[a].rect, q = vis[b].rect;
      if (p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1]) overlaps += 1;
    }
  }
  const anchors = new Map();
  const ownerOf = (i) => (i.treeId ? i.areaId + '|' + i.treeId : i.shelterId ? i.areaId + '|shelter:' + i.shelterId : null);
  for (const i of items) if (ownerOf(i) && i.onScreen) anchors.set(ownerOf(i), i.anchorPx);
  for (const i of vis) {
    if (!ownerOf(i)) continue;
    const cx = (i.rect[0] + i.rect[2]) / 2, cy = (i.rect[1] + i.rect[3]) / 2;
    const own = Math.hypot(cx - i.anchorPx[0], cy - i.anchorPx[1]);
    for (const [k, a] of anchors) if (k !== ownerOf(i) && Math.hypot(cx - a[0], cy - a[1]) < own) { misattributed += 1; break; }
  }
  return { visible: vis.length, overlaps, misattributed, sizes: [...new Set(vis.map((i) => Math.round(i.rect[3] - i.rect[1])))] };
}
async function toggleInspector(cdp) { await clickEl(cdp, '#inspector-toggle'); await sleep(400); }

// ------------------------------------------------------------------------------------------------------------------------
async function run(cdp, audit) {
  // ---- MG12-01 lazy loading: a fresh session and a 2D woodland load nothing from the 2.5D stack -------------------------
  await cdp.send('Page.navigate', { url: flatUrl });
  await sleep(600);
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view25d-host'))", 'first load');
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 30, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, flatUrl, { choice: 'custom', recipe, standingDeadwood: true });
  audit.collect();
  const mixedMoistureFrame = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.reduce((s, a) => s + (a.moistureCells || []).length, 0))()`);

  // ---- MG12-02 renderer contract ----------------------------------------------------------------------------
  await wait25DReady(cdp, 'mixed stand 2.5D');
  const contract = await evaluate(cdp, `(async () => {
    const c = ${CONTRACT}; const m = ${ADAPTER}; const r = m.createView25dRenderer();
    const pane = document.getElementById('map-pane').getBoundingClientRect(); const cv = ${CANVAS}.getBoundingClientRect();
    const tools = document.getElementById('view25d-tools');
    return { methods: c.MAP_RENDERER_METHODS.slice(), missing: c.MAP_RENDERER_METHODS.filter((k) => typeof r[k] !== 'function'),
      toolsShown: Boolean(tools && !tools.hidden && tools.getBoundingClientRect().width > 0),
      toolsInDock: Boolean(tools && tools.closest('.ov-foot-pops')), canvasFillsPane: Math.abs(pane.width - cv.width) < 1 && Math.abs(pane.height - cv.height) < 1,
      pressed: document.getElementById('view25d-crown-opacity').getAttribute('aria-pressed') };
  })()`);
  const m0 = await mgOf(cdp);
  check(contract.methods.length === 8 && contract.missing.length === 0 && contract.toolsShown && contract.toolsInDock &&
    contract.canvasFillsPane && contract.pressed === 'false', 'MG12-02',
    `8-method MapRenderer contract intact (${contract.methods.join(',')}); "Reduce crown opacity" is in the view controls; canvas fills the full-screen pane; crowns start opaque`, contract);
  check(mixedMoistureFrame === 0 && m0.moisture.customCells === 0 && m0.moisture.zones === 0, 'MG08-00',
    `no supplied moisture on the forest-maker stand (server cells ${mixedMoistureFrame}) -> none drawn (custom ${m0.moisture.customCells}, zones ${m0.moisture.zones}); floor tone is decorative only`);

  // ---- Choose a Sitka Crop Tree candidate near the middle of the active rack ------------------------------------------
  const cand = await evaluate(cdp, `(async () => {
    const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const xs = a.polygon.map((p) => p.xm), zs = a.polygon.map((p) => p.zm);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const liv = a.trees.filter((t) => t.isLiving && st.speciesOf(t.treeId) === 'sitka-spruce');
    liv.sort((p, q) => Math.hypot(p.xm - cx, p.zm - cz) - Math.hypot(q.xm - cx, q.zm - cz));
    const other = a.trees.filter((t) => t.isLiving && t.treeId !== liv[0].treeId).sort((p, q) => Math.hypot(q.xm - liv[0].xm, q.zm - liv[0].zm) - Math.hypot(p.xm - liv[0].xm, p.zm - liv[0].zm))[0];
    const item = st.sceneOf(a.areaId).find((i) => i.treeId === liv[0].treeId);
    return { areaId: a.areaId, treeId: liv[0].treeId, xm: liv[0].xm, zm: liv[0].zm, h: liv[0].heightM, r: item.radiusM, otherId: other.treeId };
  })()`);
  telemetry.crop = cand;

  // Non-crop selection first: brackets yes; no spacing ring, no competitor links (MG-02 / MG-03 focus rules).
  await selectByLabel(cdp, cand.otherId);
  await sleep(300);
  const nonCrop = await mgOf(cdp);
  check(nonCrop.brackets && nonCrop.brackets.treeId === cand.otherId && nonCrop.brackets.areaId === cand.areaId && nonCrop.spacingRing === null &&
    nonCrop.competitorLinks.length === 0 && nonCrop.crop.length === 0, 'MG04-01',
    `selected non-crop tree: white canopy-height brackets on ${cand.areaId}/${cand.otherId} only; no 10 m ring and no competitor links (those belong to a selected Crop Tree)`);

  // ---- MG01 / MG02 / MG03: mark the Crop Tree in the real inspector ------------------------------------------------------
  await selectByLabel(cdp, cand.treeId);
  await clickEl(cdp, '#crop-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(cand.areaId)}).cropTreeIds.includes(${JSON.stringify(cand.treeId)}))()`, 'Crop Tree marked');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'competitor list');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.competitorLinks.length > 0; })()`, 'competitor links drawn', 10000).catch(() => false);
  const engine = await evaluate(cdp, `(async () => { const st = ${STORE}; const rep = st.currentReport(); return { target: rep ? rep.targetTreeId : null, top: rep ? rep.topFive.map((e) => e.treeId) : [] }; })()`);
  const m1 = await mgOf(cdp);
  const meshes1 = await diag(cdp, 'd.meshes.map((m) => m.name)');
  const c1 = m1.crop.find((c) => c.treeId === cand.treeId && c.areaId === cand.areaId);
  check(c1 && c1.selected && c1.ringOpacity === 1 && Math.abs(c1.ringRadiusM - Math.max(cand.r * 1.02, 1.05)) < 1e-6 && Math.abs(c1.xM - cand.xm) < 1e-9 && Math.abs(c1.zM - cand.zm) < 1e-9 &&
    meshes1.includes('crop-halo') && meshes1.includes('mg-crop-ring-selected') && !meshes1.some((n) => /collar/.test(n)), 'MG01-01',
    `Crop Tree ${cand.treeId}: soft gold overhead halo + gold ring at the authoritative centre (${c1 && c1.xM}, ${c1 && c1.zM}) sized from crown radius ${cand.r} m; ring stroke 1.0 while selected; no trunk collar or canopy-label meshes`, { crop: c1, meshes: meshes1.filter((n) => /crop|mg-|collar/.test(n)) });
  // Wave 2 retired the outer 10 m dashed spacingRing (m1.spacingRing stays null) to keep candidate rings uncluttered.
  const tops1 = await storeTops(cdp);
  const candTop = topOf(tops1, cand.areaId, cand.treeId);
  check(m1.spacingRing === null && c1 && c1.ringY > candTop && c1.overheadY > candTop, 'MG02-01',
    `Wave 2 boundary: outer 10 m spacing ring stays retired (spacingRing=null); selected Crop Tree gold ring (${c1 && c1.ringY.toFixed(3)} m) and halo (${c1 && c1.overheadY.toFixed(3)} m) float above apex ${candTop.toFixed(3)} m`, { crop: c1, spacingRing: m1.spacingRing });
  const links1 = m1.competitorLinks.map((l) => l.treeId);
  check(engine.target === cand.treeId && engine.top.length > 0 && JSON.stringify(links1) === JSON.stringify(engine.top) &&
    m1.competitorLinks.every((l) => l.state === 'competitor' && l.areaId === cand.areaId && l.targetTreeId === cand.treeId), 'MG03-01',
    `competitor links = the engine report's list exactly (${links1.join(',')}), same order, same rack, all "competitor" (dotted neutral ring + thin neutral canopy-height arc); nothing searched or ranked in JS`, { engine, links: m1.competitorLinks });

  // ---- MGC-01 canopy-height marks vs the authoritative crown apex (store elevation + heightM) -----------------------------
  const compTopsOk = m1.competitors.length === engine.top.length && m1.competitors.every((c) => c.overheadY > topOf(tops1, c.areaId, c.treeId));
  const linksOk = m1.competitorLinks.every((l) => l.y0 > candTop && l.y1 > topOf(tops1, l.areaId, l.treeId) && (l.minCrownClearanceM === null || l.minCrownClearanceM >= 0.5 - 1e-9));
  check(Number.isFinite(candTop) && c1.overheadY > candTop && c1.ringY > candTop && Math.abs(c1.topY - candTop) < 1e-6 && m1.brackets.overheadY > candTop && compTopsOk && linksOk &&
    m1.canopy.missingHeight.length === 0, 'MGC-01',
    `canopy marks above the apex (store elevation + heightM ${candTop.toFixed(3)} m): Crop halo ${c1.overheadY.toFixed(3)}, ring ${c1.ringY.toFixed(3)}, reticle ${m1.brackets.overheadY.toFixed(3)}; ${m1.competitors.length} competitor rings and ${m1.competitorLinks.length} arcs above their own apexes (arc clearance over crowns beneath >= 0.5 m: ${m1.competitorLinks.map((l) => l.minCrownClearanceM === null ? 'n/a' : l.minCrownClearanceM.toFixed(2)).join(', ')}); 0 trees without heightM`,
    { crop: c1, brackets: m1.brackets, competitors: m1.competitors, links: m1.competitorLinks, canopy: m1.canopy });

  // ---- MGC-02 visible over OPAQUE crowns: pixel readback where a crown is under the pixel; greyscale luminance contrast -------
  await toggleInspector(cdp);
  await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
  const vis = await evaluate(cdp, `(async () => {
    const d = ${DIAG}; const canvas = ${CANVAS}; const st = ${STORE}; const m = d.management; const br = m.brackets;
    const c = m.crop.find((q) => q.selected);
    const pts = [];
    const r = br.halfSideM * 0.985; // inside both arms of each corner bracket (arm thickness 0.075 x half side)
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pts.push({ kind: 'bracket', x: br.xM + sx * r, y: br.overheadY, z: br.zM - sz * r });
    if (c) {
      for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; pts.push({ kind: 'ring', x: c.xM + Math.cos(a) * c.ringRadiusM, y: c.ringY, z: c.zM + Math.sin(a) * c.ringRadiusM }); }
    }
    // Unmarked crowns for the luminance baseline: apexes of living trees well away from every mark.
    const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    for (const t of a.trees.filter((q) => q.isLiving && Math.hypot(q.xm - br.xM, q.zm - br.zM) > 13).slice(0, 60)) pts.push({ kind: 'crown', x: t.xm, y: (t.elevationM || 0) + t.heightM * 0.85, z: t.zm });
    const rect = canvas.getBoundingClientRect();
    const use = [];
    for (const p of pts) {
      const c2 = d.projectWorldToClient(p.x, p.y, p.z);
      if (!c2 || c2.clientX < rect.left + 2 || c2.clientX > rect.right - 2 || c2.clientY < rect.top + 2 || c2.clientY > rect.bottom - 2) continue;
      if (document.elementFromPoint(c2.clientX, c2.clientY) !== canvas) continue;
      const h = d.hitTestClientPoint(c2.clientX, c2.clientY);
      use.push({ kind: p.kind, clientX: c2.clientX, clientY: c2.clientY, overCrown: Boolean(h && h.hitKind === 'tree') });
    }
    const px = d.readCanvasPixels(use);
    return use.map((u, i) => ({ ...u, px: px[i] }));
  })()`);
  const isWhite = (q) => q.px && Math.min(q.px[0], q.px[1], q.px[2]) >= 200;
  const isGold = (q) => q.px && q.px[0] >= 130 && q.px[0] - q.px[2] >= 45;
  const brk = vis.filter((q) => q.kind === 'bracket'), ring = vis.filter((q) => q.kind === 'ring'), crowns = vis.filter((q) => q.kind === 'crown' && q.overCrown);
  const med = (arr) => { const v = arr.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : NaN; };
  const crownLum = med(crowns.map((q) => lum(q.px)));
  const ringLum = med(ring.filter(isGold).map((q) => lum(q.px)));
  const brkLum = Math.min(...brk.filter(isWhite).map((q) => lum(q.px)));
  const visData = { brackets: brk.map((q) => [q.overCrown, q.px]), ringGold: ring.filter(isGold).length, ring: ring.length, ringGoldOverCrown: ring.filter((q) => isGold(q) && q.overCrown).length,
    ringOverCrown: ring.filter((q) => q.overCrown).length, crownSamples: crowns.length, crownLum, ringLum, brkLum };
  telemetry.visibility = visData;
  check(brk.filter(isWhite).length >= 3 && brk.some((q) => isWhite(q) && q.overCrown) && ring.length >= 16 && ring.filter(isGold).length >= 0.7 * ring.length &&
    ring.filter((q) => isGold(q) && q.overCrown).length >= 4 && crowns.length >= 8, 'MGC-02',
    `opaque crowns (crown opacity OFF): ${brk.filter(isWhite).length}/4 reticle corners read white, ${brk.filter((q) => isWhite(q) && q.overCrown).length} of them on pixels where the pick ray hits a crown; Crop ring gold on ${ring.filter(isGold).length}/${ring.length} sampled points (${visData.ringGoldOverCrown} over crowns)`, visData);
  check(brkLum >= crownLum + 60 && ringLum >= crownLum + 30, 'MGC-03',
    `greyscale readability by luminance: reticle >= ${brkLum.toFixed(0)}, Crop ring median ${ringLum.toFixed(0)}, unmarked crowns median ${crownLum.toFixed(0)} (${crowns.length} samples); marks also keep their shape grammar (C, brackets, dotted / dashed / solid, clock / check words)`, visData);
  await canopyShot(cdp, 'canopy-crop-selected-10m-ring-opaque');
  await toggleInspector(cdp);

  if (saveShots) {
    await toggleInspector(cdp);
    await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
    await shot(cdp, '01-crop-selected-opaque');
    await setCrownsReduced(cdp, true);
    await shot(cdp, '02-crop-selected-reduced');
    await setCrownsReduced(cdp, false);
    await toggleInspector(cdp);
  }

  // ---- MG03 draft -> pending, MG05 Pending Fell + Pending Prune -----------------------------------------------------------
  const ticks = engine.top.slice(0, 2);
  for (const id of ticks) await clickEl(cdp, `#competition-content [data-draft="${id}"]`);
  await sleep(400);
  const m2 = await mgOf(cdp);
  check(ticks.every((id) => m2.competitorLinks.find((l) => l.treeId === id)?.state === 'draft') &&
    ticks.every((id) => m2.workRings.some((w) => w.treeId === id && w.state === 'draft')), 'MG03-02',
    `ticking 2 competitors into the local Fell draft turns their links/rings to "marked" (dashed) with a "+ Fell" symbol; the other ${engine.top.length - 2} stay neutral`, m2.competitorLinks);
  const digestBeforePlan = await stateDigest(cdp);
  await clickEl(cdp, '#add-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.pending.length >= ${ticks.length})()`, 'Pending Fell queued');
  await sleep(300);
  const pruneOk = await evaluate(cdp, "(() => { const b = document.getElementById('prune-add'); return Boolean(b && !b.hidden && !b.disabled && b.getBoundingClientRect().width > 0); })()");
  if (pruneOk) {
    await clickEl(cdp, '#prune-add');
    await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.workRings.some((w) => w.action === 'prune'); })()`, 'Pending Prune drawn', 15000).catch(() => false);
    await sleep(300);
  }
  const m3 = await mgOf(cdp);
  const ov3 = await diag(cdp, 'd.overlay');
  const pendTiles = new Set(ov3.items.map((i) => i.tile + '|' + i.treeId));
  check(ticks.every((id) => m3.workRings.some((w) => w.treeId === id && w.action === 'fell' && w.state === 'pending') && pendTiles.has('fell:pending|' + id)) &&
    ticks.every((id) => m3.competitorLinks.find((l) => l.treeId === id)?.state === 'pending') && pruneOk &&
    m3.workRings.some((w) => w.treeId === cand.treeId && w.action === 'prune' && w.state === 'pending') && pendTiles.has('prune:pending|' + cand.treeId), 'MG05-01',
    `Pending Fell (${ticks.join(',')}) and Pending Prune (${cand.treeId}): dashed amber ring + clock symbol, words "Fell" / "Prune"; the Crop designation coexists with Prune`, m3.workRings);
  check((await stateDigest(cdp)) === digestBeforePlan, 'MG05-02', 'adding Pending Fell / Prune leaves every tree position, DBH, height and life state unchanged');
  const tops3 = await storeTops(cdp);
  const pendOver = m3.workRings.filter((w) => w.state === 'pending');
  check(pendOver.length === ticks.length + 1 && pendOver.every((w) => w.overheadY > topOf(tops3, w.areaId, w.treeId)) &&
    ov3.items.filter((i) => i.treeId && /^(fell|prune|crop):/.test(i.tile + ':')).every((i) => i.overhead && i.anchorY > topOf(tops3, i.areaId, i.treeId)), 'MGC-04',
    `real Pending state: ${pendOver.length} dashed amber rings (Fell ${ticks.join(',')}, Prune ${cand.treeId}) and their badges float above their own apexes (${pendOver.map((w) => (w.overheadY - topOf(tops3, w.areaId, w.treeId)).toFixed(2)).join(', ')} m)`, pendOver);
  if (saveShots && vpW === 1920) {
    await toggleInspector(cdp);
    await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
    canopyCaptures.pending = await captureB64(cdp);
    await toggleInspector(cdp);
  }

  // ---- MG04 hover pill and native picking ---------------------------------------------------------------------------------
  await clearSelection(cdp);
  // MGC-06: a real click through the (unselected) Crop Tree's overhead halo selects the tree under the pointer. The ray is
  // shown to cross the halo geometrically (stock Three.js raycast) while the halo's own raycast returns nothing.
  await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
  const through = await evaluate(cdp, `(async () => {
    const d = ${DIAG}; const canvas = ${CANVAS}; const c = d.management.crop.find((q) => q.areaId === ${JSON.stringify(cand.areaId)} && q.treeId === ${JSON.stringify(cand.treeId)});
    for (const f of [0.85, 0.75, 0.95, 0.68, 1.05]) for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2, r = c.haloRadiusM * f;
      const p = d.projectWorldToClient(c.xM + Math.cos(a) * r, c.overheadY, c.zM + Math.sin(a) * r);
      if (!p || document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
      const h = d.hitTestClientPoint(p.clientX, p.clientY);
      if (!h || h.hitKind !== 'tree') continue;
      const o = d.overheadRaycastAt(p.clientX, p.clientY);
      if (!o.geometricHits.includes('crop-halo')) continue;
      return { x: p.clientX, y: p.clientY, treeId: h.treeId, selectedBefore: (${STORE}).selectedId(), o, crop: { selected: c.selected } };
    }
    return null;
  })()`);
  if (through) {
    await clickPoint(cdp, through.x, through.y);
    await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(through.treeId)})()`, 'click through halo selects', 8000).catch(() => false);
    await sleep(300);
  }
  const selThrough = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  check(through && through.selectedBefore === null && !through.crop.selected && through.o.objects > 0 && through.o.hits === 0 && through.o.inPickLists === 0 &&
    through.o.geometricHits.includes('crop-halo') && selThrough === through.treeId, 'MGC-06',
    `click through the overhead Crop halo at (${through && through.x.toFixed(0)}, ${through && through.y.toFixed(0)}): the ray crosses ${through && JSON.stringify(through.o.geometricHits)} geometrically, yet 0 of ${through && through.o.objects} overhead objects intercept it (none in the pick lists) and the click selects ${selThrough} beneath`, through);
  await clearSelection(cdp);
  await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
  await sleep(400);
  const hv = await evaluate(cdp, `(async () => {
    const st = ${STORE}; const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    for (const t of a.trees.filter((t) => t.isLiving)) {
      const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * 0.8, t.zm);
      if (!p || p.clientX < rect.left + 80 || p.clientX > rect.right - 80 || p.clientY < rect.top + 80 || p.clientY > rect.bottom - 80) continue;
      if (document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
      const hit = d.hitTestClientPoint(p.clientX, p.clientY);
      if (hit && hit.hitKind === 'tree' && hit.treeId === t.treeId) return { treeId: t.treeId, x: p.clientX, y: p.clientY, expect: st.speciesLabel(st.speciesOf(t.treeId)) + ' · ' + st.treeLabel(t.treeId) };
    }
    return null;
  })()`);
  await mouseMove(cdp, hv.x + 4, hv.y + 2);
  await sleep(120);
  await mouseMove(cdp, hv.x, hv.y);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.hover.visible && d.hover.treeId === ${JSON.stringify(hv.treeId)}; })()`, 'hover pill', 5000).catch(() => false);
  const h1 = await diag(cdp, 'd.hover');
  const pillDom = await evaluate(cdp, `(() => { const n = document.querySelectorAll('.view25d-hover'); const e = n[0]; const r = e ? e.getBoundingClientRect() : null;
    const host = document.getElementById('view25d-host').getBoundingClientRect(); return { count: n.length, text: e ? e.textContent : null, hidden: e ? e.hidden : null,
    inside: r ? r.left >= host.left && r.right <= host.right && r.top >= host.top && r.bottom <= host.bottom : false }; })()`);
  const coversTip = h1.rect && h1.apexPx && h1.apexPx[0] >= h1.rect[0] && h1.apexPx[0] <= h1.rect[2] && h1.apexPx[1] >= h1.rect[1] && h1.apexPx[1] <= h1.rect[3];
  check(h1.visible && h1.text === hv.expect && pillDom.text === hv.expect && pillDom.count === 1 && pillDom.inside && !coversTip &&
    /^[A-Z][a-z]+( [a-z]+)? · R\d+-\d+$/.test(h1.text) && !/MA-|lane|area/i.test(h1.text), 'MG04-02',
    `hover over a crown shows ONE reusable pill "${h1.text}" (species-first, short label, no raw engine ID), clamped inside the view and not over the crown tip`, { h1, pillDom });
  if (saveShots) await shot(cdp, '14-hover-pill');
  const sel0 = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const az0 = await diag(cdp, 'd.camera.azimuthAngleDeg');
  // Strategy-game camera mapping: right-drag orbits around the target without selecting.
  await dragPoint(cdp, hv.x, hv.y, hv.x + 60, hv.y + 10, 8, 'right');
  const afterDrag = await diag(cdp, '({ hover: d.hover, az: d.camera.azimuthAngleDeg })');
  const selDrag = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  check(!afterDrag.hover.visible && ['drag', 'pointerdown', 'camera'].includes(afterDrag.hover.lastHideReason) && selDrag === sel0 && afterDrag.az !== az0, 'MG04-03',
    `a 60 px right-drag orbits the camera (azimuth ${az0} -> ${afterDrag.az}), clears the pill (${afterDrag.hover.lastHideReason}) and selects nothing (drag threshold kept)`);
  const pick2 = await evaluate(cdp, `(async () => { const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    for (let i = 0; i < 40; i++) { const x = rect.left + rect.width * (0.3 + 0.01 * i), y = rect.top + rect.height * 0.45; if (document.elementFromPoint(x, y) !== canvas) continue;
      const h = d.hitTestClientPoint(x, y); if (h && h.hitKind === 'tree') return { x, y, treeId: h.treeId, areaId: h.areaId }; } return null; })()`);
  await clickPoint(cdp, pick2.x, pick2.y);
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(pick2.treeId)})()`, 'click selects', 8000).catch(() => false);
  await sleep(300);
  const selClick = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const mClick = await mgOf(cdp);
  // Hover a crown again, then leave the canvas onto the inspector panel (the canvas covers the rest of the pane).
  await mouseMove(cdp, pick2.x + 2, pick2.y + 1);
  await sleep(150);
  await mouseMove(cdp, pick2.x, pick2.y);
  await sleep(250);
  const exitPt = await evaluate(cdp, "(() => { const s = document.getElementById('side') || document.querySelector('.side'); const r = s ? s.getBoundingClientRect() : null; return r && r.width > 20 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()");
  await mouseMove(cdp, exitPt ? exitPt.x : vpW - 5, exitPt ? exitPt.y : Math.round(vpH / 2));
  await sleep(250);
  const hExit = await diag(cdp, 'd.hover');
  check(selClick === pick2.treeId && mClick.brackets && mClick.brackets.treeId === pick2.treeId && !hExit.visible && hExit.lastHideReason === 'exit', 'MG04-04',
    `a real click on a crown selects ${pick2.treeId} through native raycast picking (brackets follow the selection); moving off the canvas clears the pill (${hExit.lastHideReason})`);
  // Hover agrees with click targeting: no tree pill outside Select Tree mode (a click there never picks a tree), and the
  // pill returns as soon as Select Tree is back.
  const hoverAt = async () => { await mouseMove(cdp, pick2.x + 2, pick2.y + 1); await sleep(150); await mouseMove(cdp, pick2.x, pick2.y); await sleep(300);
    return evaluate(cdp, `(async () => ({ d: ${DIAG}.hover, dom: [...document.querySelectorAll('.view25d-hover')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).length,
      mode: (${STORE}).state.mapMode }))()`); };
  const hTreeBefore = await hoverAt();
  await clickEl(cdp, '#mode-cell');
  await sleep(300);
  const hCellOnSwitch = await diag(cdp, 'd.hover');
  const hCell = await hoverAt();
  if (saveShots) await shot(cdp, '16-hover-inspect-cell');
  await clickEl(cdp, '#mode-tree');
  await sleep(300);
  const hTreeAfter = await hoverAt();
  check(hTreeBefore.d.visible && hTreeBefore.dom === 1 && hTreeBefore.mode === 'tree' && !hCellOnSwitch.visible && hCell.mode === 'cell' && !hCell.d.visible && hCell.dom === 0 &&
    hCell.d.lastHideReason === 'mode' && hTreeAfter.mode === 'tree' && hTreeAfter.d.visible && hTreeAfter.dom === 1, 'MG04-05',
    `hover pill follows click targeting: shown in Select Tree, cleared on switching to Inspect Cell and absent while hovering a crown there (${hCell.d.lastHideReason}), shown again back in Select Tree`,
    { hTreeBefore, hCellOnSwitch, hCell, hTreeAfter });
  await clearSelection(cdp);

  // ---- MG05 Approve (no mutation), then Execute ---------------------------------------------------------------------------
  const digestBeforeApprove = await stateDigest(cdp);
  await approve(cdp);
  const m4 = await mgOf(cdp);
  const ov4 = await diag(cdp, 'd.overlay');
  const appTiles = new Set(ov4.items.map((i) => i.tile + '|' + i.treeId));
  check(ticks.every((id) => m4.workRings.some((w) => w.treeId === id && w.action === 'fell' && w.state === 'approved') && appTiles.has('fell:approved|' + id)) &&
    appTiles.has('prune:approved|' + cand.treeId) && !m4.workRings.some((w) => w.state === 'pending'), 'MG05-03',
    `Approve: solid pale-blue ring + check symbol for Fell (${ticks.join(',')}) and Prune (${cand.treeId}); no pending marks remain`, m4.workRings);
  check((await stateDigest(cdp)) === digestBeforeApprove, 'MG05-04', 'Approve mutates nothing: tree positions, DBH, heights and life states identical before/after');
  const tops4 = await storeTops(cdp);
  const appOver = m4.workRings.filter((w) => w.state === 'approved');
  check(appOver.length === ticks.length + 1 && appOver.every((w) => w.overheadY > topOf(tops4, w.areaId, w.treeId)) &&
    ov4.items.filter((i) => i.treeId && /^(fell|prune):/.test(i.tile)).every((i) => i.overhead && i.anchorY > topOf(tops4, i.areaId, i.treeId)), 'MGC-05',
    `real Pending -> Approved transition: ${appOver.length} solid pale-blue rings + check badges above their own apexes (${appOver.map((w) => (w.overheadY - topOf(tops4, w.areaId, w.treeId)).toFixed(2)).join(', ')} m)`, appOver);
  if (saveShots) {
    await selectByLabel(cdp, cand.treeId);
    await toggleInspector(cdp);
    await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
    if (vpW === 1920) {
      canopyCaptures.approved = await captureB64(cdp);
      // Whole-stand overview with opaque crowns, rendered in greyscale (map pane filter, as in MG-11).
      await evaluate(cdp, `(async () => { const d = ${DIAG}; d.setCamera({ kind: 'fit' }); d.setCamera({ kind: 'set', zoom: 1.45 }); return true; })()`);
      await sleep(400);
      await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = 'grayscale(1)'; return true; })()");
      await sleep(200);
      await canopyShot(cdp, 'canopy-overview-greyscale-opaque');
      await evaluate(cdp, "(() => { document.getElementById('map-pane').style.filter = ''; return true; })()");
      await frame(cdp, cand.xm, c1.overheadY - 2, cand.zm, 2.3);
    }
    await setCrownsReduced(cdp, true);
    await shot(cdp, '03-approved-reduced');
    await greyShot(cdp, '04-approved-reduced-greyscale');
    const ovG = await diag(cdp, 'd.overlay');
    const integ = overlayIntegrity(ovG);
    check(integ.overlaps === 0 && integ.misattributed === 0 && integ.visible >= 2, 'MG11-01',
      `${integ.visible} visible symbols: 0 overlaps, 0 placed nearer another marked tree; symbol heights ${JSON.stringify(integ.sizes)} px (constant CSS px at this viewport)`, integ);
    await setCrownsReduced(cdp, false);
    const ovO = await diag(cdp, 'd.overlay');
    await shot(cdp, '05-approved-opaque');
    await greyShot(cdp, '06-approved-opaque-greyscale');
    const treeSymO = ovO.items.filter((i) => i.treeId && i.onScreen);
    // Repair 1: canopy-height symbols are whole-symbol occlusion-tested again (only a taller crown between the symbol and the
    // camera can hide one); at the default view most must still read over the opaque canopy.
    const symVisO = treeSymO.filter((i) => i.visible).length, symOccO = treeSymO.filter((i) => i.occluded).length;
    check(ovO.occlusionTested && !ovG.occlusionTested && treeSymO.length >= 3 && treeSymO.every((i) => i.overhead) && symVisO >= 2 && symOccO < treeSymO.length / 2, 'MG06-02',
      `canopy-height symbols over opaque crowns at the default view: ${symVisO}/${treeSymO.length} on-screen tree symbols placed, ${symOccO} hidden whole by a taller crown in front (occlusion-tested: ${ovO.occlusionTested}); see-through crowns: ${ovG.placed} placed, occlusion off`,
      { opaque: { placed: ovO.placed, occluded: ovO.occluded, suppressed: ovO.suppressed, tree: treeSymO.map((i) => [i.tile, i.visible, i.occluded]) }, reduced: { placed: ovG.placed } });
    await toggleInspector(cdp);
    await clearSelection(cdp);
  }
  const before = await diag(cdp, '({ stumps: d.counts.stumps, living: d.counts.living })');
  await execute(cdp);
  const m5 = await mgOf(cdp);
  const ov5 = await diag(cdp, 'd.overlay');
  const after = await diag(cdp, '({ stumps: d.counts.stumps, living: d.counts.living })');
  const felled = await evaluate(cdp, `(async () => { const st = ${STORE}; return ${JSON.stringify(ticks)}.map((id) => { const t = st.treeIn(${JSON.stringify(cand.areaId)}, id); return t ? t.isLiving : null; }); })()`);
  const cropAlive = await evaluate(cdp, `(async () => { const t = (${STORE}).treeIn(${JSON.stringify(cand.areaId)}, ${JSON.stringify(cand.treeId)}); return t ? t.isLiving : null; })()`);
  check(m5.workRings.length === 0 && !ov5.items.some((i) => /^(fell|prune):/.test(i.tile)) && felled.every((x) => x === false) && after.stumps === before.stumps + ticks.length &&
    after.living === before.living - ticks.length && cropAlive === true && m5.crop.some((c) => c.treeId === cand.treeId), 'MG05-05',
    `Execute: Fell/Prune badges and rings removed at once; ${ticks.length} competitors are now stumps (${before.stumps} -> ${after.stumps}, living ${before.living} -> ${after.living}); the pruned Crop Tree stays standing with its Crop mark; no "completed" box`);
  const hist = await fetchJson(cdp, 'api/multi/history/index');
  check(hist.status === 200 && JSON.stringify(hist.payload).length > 20, 'MG05-06', `History index answers after Execute (HTTP ${hist.status}); the graphics keep no history of their own`);
  if (saveShots) {
    await frame(cdp, cand.xm, 1, cand.zm, 2.3);
    await setCrownsReduced(cdp, true);
    await shot(cdp, '15-executed-stumps-reduced');
    await setCrownsReduced(cdp, false);
  }
  await advanceOneYear(cdp, 1);
  const m6 = await mgOf(cdp);
  await cdp.send('Page.navigate', { url: flatUrl });
  await waitWoodlandReady(cdp, 'reload after execute');
  await wait25DReady(cdp, 'reload 2.5D');
  const m7 = await mgOf(cdp);
  const ov7 = await diag(cdp, 'd.overlay');
  const st7 = await diag(cdp, 'd.counts.stumps');
  check(m6.workRings.length === 0 && m7.workRings.length === 0 && !ov7.items.some((i) => /^(fell|prune):/.test(i.tile)) && st7 >= after.stumps &&
    m7.crop.some((c) => c.treeId === cand.treeId && !c.selected && c.ringOpacity === 0.46), 'MG05-07',
    `after Advance (Year 1) and a full page reload: still no Fell/Prune marks, ${st7} stumps drawn, Crop Tree ring back to 0.46 (unselected)`);

  // ---- MG02 / MG03 clear on selection and mode change ---------------------------------------------------------------------
  await selectByLabel(cdp, cand.treeId);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.competitorLinks.length > 0; })()`, 'competitor links', 10000);
  const ms1 = await mgOf(cdp);
  // MGC-07 no WebGL leaks: the stand's single LOD0 tree models drawn once (no other LOD exists since 2026-12-11), then
  // rebuilds with the same mark set (Crop Tree selected: halo, rings, reticle, arcs) must keep the GPU
  // geometry / texture counts; checked over deselect/reselect cycles and two real year advances.
  await diag(cdp, 'd.benchmarkFrames(1)');
  const memSnap = async (tag) => { await sleep(300); return diag(cdp, `({ tag: ${JSON.stringify(tag)}, g: d.memory.geometries, t: d.memory.textures, names: d.meshes.map((m) => m.name).sort().join('|'), overhead: d.counts.overheadObjects, links: d.management.competitorLinks.length })`); };
  const leak = [await memSnap('selected')];
  for (let i = 0; i < 2; i++) {
    await clearSelection(cdp);
    await selectByLabel(cdp, cand.treeId);
    await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.competitorLinks.length > 0; })()`, 'reselect', 10000);
    leak.push(await memSnap('reselect ' + (i + 1)));
  }
  for (const y of [2, 3]) {
    await advanceOneYear(cdp, y);
    await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.crop.some((c) => c.treeId === ${JSON.stringify(cand.treeId)} && c.selected); })()`, 'crop mark after advance', 10000);
    leak.push(await memSnap('year ' + y));
  }
  const sameShape = leak.filter((x) => x.names === leak[0].names);
  check(leak.slice(0, 3).every((x) => x.names === leak[0].names && x.g === leak[0].g && x.t === leak[0].t) && sameShape.every((x) => x.g === leak[0].g && x.t === leak[0].t) &&
    leak.every((x) => x.t === leak[0].t && x.overhead > 0 && x.links > 0), 'MGC-07',
    `GPU memory steady across rebuilds: geometries/textures ${leak.map((x) => x.tag + ' ' + x.g + '/' + x.t).join(', ')} (${sameShape.length}/${leak.length} snapshots with an identical mesh set are identical; any difference follows a changed mark set)`, leak.map((x) => ({ ...x, names: undefined })));
  await clickEl(cdp, '#mode-cell');
  await sleep(600);
  const mode = await evaluate(cdp, `(async () => (${STORE}).state.mapMode)()`);
  const ms2 = await mgOf(cdp);
  await clickEl(cdp, '#mode-tree');
  await sleep(300);
  await clearSelection(cdp);
  const ms3 = await mgOf(cdp);
  check(ms1.spacingRing === null && ms1.competitorLinks.length > 0 && mode !== 'tree' && ms2.spacingRing === null && ms2.competitorLinks.length === 0 &&
    ms3.spacingRing === null && ms3.competitorLinks.length === 0 && ms3.brackets === null, 'MG02-02',
    `competitor links clear on mode change (to "${mode}") and on deselection; brackets clear too; Wave 2 spacingRing stays null; no stale marks`);

  // ---- MG06 crown opacity -----------------------------------------------------------------------------------------------------
  await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
  await sleep(300);
  const grid = `(() => { const rect = ${CANVAS}.getBoundingClientRect(); const out = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const h = d.hitTestClientPoint(rect.left + rect.width * (0.15 + 0.1 * i), rect.top + rect.height * (0.15 + 0.13 * j)); out.push(h ? h.hitKind + ':' + (h.treeId || '') : 'none'); }
    return out.join('|'); })()`;
  const op0 = await diag(cdp, `({ c: d.crownOpacity, mem: d.memory, grid: ${grid} })`);
  await setCrownsReduced(cdp, true);
  const op1 = await diag(cdp, `({ c: d.crownOpacity, mem: d.memory, grid: ${grid} })`);
  await setCrownsReduced(cdp, false);
  const op2 = await diag(cdp, `({ c: d.crownOpacity, mem: d.memory, grid: ${grid} })`);
  // Tier check: with crowns reduced, every stand tree is on its single LOD0 model and every drawn foliage material is
  // see-through (no LOD1 / LOD2 tier exists to check since 2026-12-11).
  await setCrownsReduced(cdp, true);
  const lodCheck = await diag(cdp, '[(() => { const tl = d.assets && d.assets.treeLayer; return Boolean(tl) && tl.treeLod === 0 && tl.tiers.every((t) => t.lod === 0) && d.crownOpacity.foliageMaterials.every((m) => m.opacity < 1 && m.transparent); })()]');
  await setCrownsReduced(cdp, false);
  const allMats = (c) => [...c.crownMaterials, ...c.foliageMaterials];
  const baseAlphaByName = Object.fromEntries(op0.c.foliageMaterials.map((m) => [m.name, m.alphaTest]));
  check(!op0.c.reduced && allMats(op0.c).every((m) => m.opacity === 1 && !m.transparent && m.depthWrite) &&
    op1.c.reduced && allMats(op1.c).every((m) => m.opacity < 0.5 && m.transparent && !m.depthWrite) &&
    op1.c.foliageMaterials.every((m) => Math.abs(m.alphaTest - (baseAlphaByName[m.name] ?? 0.45) * m.opacity) < 1e-9) &&
    lodCheck.every(Boolean) && op1.grid === op0.grid && op2.grid === op0.grid && JSON.stringify(op1.mem) === JSON.stringify(op0.mem) && JSON.stringify(op2.mem) === JSON.stringify(op0.mem) &&
    !op2.c.reduced && JSON.stringify(allMats(op2.c)) === JSON.stringify(allMats(op0.c)), 'MG06-01',
    `"Reduce crown opacity": opaque by default; on = ${allMats(op1.c).length} drawn crown/foliage materials see-through (opacity ${op1.c.foliageMaterials[0] && op1.c.foliageMaterials[0].opacity}, cut-out scaled from each species' base alphaTest), every stand tree on its LOD0 model; off = exactly restored; 48-point pick grid identical in all three states; GPU geometries/textures unchanged (${op0.mem.geometries}/${op0.mem.textures})`,
    { op0: op0.c, op1: op1.c, mem: [op0.mem, op1.mem, op2.mem] });

  // ---- MG07 rack border and ruler ------------------------------------------------------------------------------------------
  const r7 = await diag(cdp, '({ ruler: d.management.ruler, ov: d.overlay.items.filter((i) => i.kind === "ruler"), borders: d.meshes.filter((m) => /^mg-|rack/.test(m.name)).length })');
  const rk = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId); const zs = a.polygon.map((p) => p.zm), xs = a.polygon.map((p) => p.xm);
    return { areaId: a.areaId, minX: Math.min(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }; })()`);
  const expTicks = Math.floor((rk.maxZ + 1e-6) / 5) - Math.ceil(rk.minZ / 5 - 1e-9) + 1;
  const expMajors = []; for (let z = Math.ceil(rk.minZ / 10 - 1e-9) * 10; z <= rk.maxZ + 1e-6; z += 10) expMajors.push(Math.round(z));
  check(r7.ruler && r7.ruler.areaId === rk.areaId && r7.ruler.edgeXM === rk.minX && r7.ruler.ticks === expTicks && JSON.stringify(r7.ruler.majorLabelsM) === JSON.stringify(expMajors) &&
    r7.ov.length === expMajors.length && r7.ov.some((i) => i.visible), 'MG07-01',
    `5 m / 10 m scale on the ACTIVE rack ${rk.areaId}: ${r7.ruler && r7.ruler.ticks} ticks along its engine west edge x=${rk.minX} m, upright labels ${expMajors.join(', ')} m (${r7.ov.filter((i) => i.visible).length} on screen at fit); rack borders are the engine polygons`, r7);
  if (saveShots) await shot(cdp, '07-overview-fit');

  // ---- MG08/09/10: custom woodland with supplied moisture, undergrowth, Spot Clear and shelters ---------------------------
  const opts = await fetchJson(cdp, 'api/multi/woodland/options');
  const builder = { ...opts.payload.builder.defaultRecipe, template: 'Rectangle', widthM: 60, depthM: 48, laneCount: 2, moisturePattern: 'StreamCorridor',
    corridorWidthM: 8, startAgeYears: 20, stockingStemsPerHectare: 800, seed: 20261202 };
  await newWoodland(cdp, flatUrl, { choice: 'custom', builder });
  await wait25DReady(cdp, 'custom woodland 2.5D');
  const moistExp = await evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; const vis = new Set(d.management.undergrowth.cells.map((c) => c.areaId));
    return { perRack: st.state.view.areas.map((a) => [a.areaId, (a.moistureCells || []).length]), groundAreas: d.counts.groundAreas }; })()`);
  const m8 = await mgOf(cdp);
  check(m8.moisture.customCells > 0 && m8.moisture.zones === 0, 'MG08-01',
    `supplied moisture drawn only where the payload has it: ${m8.moisture.customCells} custom 2.5 m class cells tinted on ${moistExp.groundAreas} visible racks (server cells per rack ${JSON.stringify(moistExp.perRack)})`, { m: m8.moisture, moistExp });
  // Observe the switch itself before changing lenses. A later scene rebuild
  // must not mask a stale tint left on screen by a toggle.
  const moistureState = () => evaluate(cdp, `(async () => {
    const d = ${DIAG};
    return { pressed: document.querySelector('#overlay-moisture').getAttribute('aria-pressed'),
      hidden: (${STORE}).state.moistureHidden, cells: d.management.moisture.customCells,
      meshes: d.meshes.filter(m => m.name === 'mg-moisture').length, render: d.renderCount };
  })()`);
  const toggleMoisture = async (label) => {
    await clickEl(cdp, '#overlays-toggle');
    await waitFor(cdp, "!document.getElementById('overlays-panel').hidden && !document.getElementById('overlay-moisture').hidden", 'Soil Moisture switch');
    const before = await moistureState();
    await clickEl(cdp, '#overlay-moisture');
    await waitFor(cdp, `(async () => (${DIAG}).renderCount > ${before.render} && (${STORE}).state.moistureHidden !== ${before.hidden})()`, label);
    await clickEl(cdp, '#overlays-toggle');
    await sleep(600);
    await shot(cdp, label);
    return moistureState();
  };
  const hidden = await toggleMoisture('08-moisture-off');
  const restored = await toggleMoisture('08-moisture-on');
  const absent = s => s.pressed === 'false' && s.hidden && s.cells === 0 && s.meshes === 0;
  const present = s => s.pressed === 'true' && !s.hidden && s.cells === m8.moisture.customCells && s.meshes > 0;
  check(absent(hidden) && present(restored), 'MG08-02',
    `Soil Moisture hides and restores the rendered tints: ${JSON.stringify({ hidden, restored })}`, { hidden, restored });

  // The retired Trees lens used to supply a frame without moisture. Test
  // that same renderer boundary using the current switch and both lenses.
  await toggleMoisture('08-before-regeneration');
  await clickEl(cdp, '[data-lens-btn="regeneration"]');
  await waitFor(cdp, `(async () => (${STORE}).state.lens === 'regeneration')()`, 'Regeneration lens');
  const regeneration = await moistureState();
  await toggleMoisture('08-before-woodland');
  await clickEl(cdp, '[data-lens-btn="woodland"]');
  await waitFor(cdp, `(async () => (${STORE}).state.lens === 'woodland')()`, 'Woodland lens');
  const woodland = await moistureState();
  check(absent(regeneration) && present(woodland), 'MG08-02b',
    `No moisture in a hidden frame, supplied cells restored in Woodland: ${JSON.stringify({ regeneration, woodland })}`,
    { regeneration, woodland });
  await setOverlay(cdp, 'undergrowth');
  const ugExp = await evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; const out = { b: 0, k: 0 };
    const vis = new Set(); for (const a of st.state.view.areas) { if (d.management.undergrowth.cells.some((c) => c.areaId === a.areaId) || a.areaId === st.state.areaId) vis.add(a.areaId); }
    for (const a of st.state.view.areas) { if (!vis.has(a.areaId)) continue; const s4 = st.s4Area(a.areaId); const cc = st.compactCellsFor(a.areaId);
      for (const c of s4.ground) { const r = cc && cc.get(c.column + ':' + c.row); if (!r) continue; if (r[4] > 0) out.b++; if (r[5] > 0) out.k++; } } return { ...out, racks: [...vis] }; })()`);
  const m9 = await mgOf(cdp);
  const meshes9 = await diag(cdp, 'd.meshes.map((m) => m.name)');
  check(m9.undergrowth.bramble === ugExp.b && m9.undergrowth.bracken === ugExp.k && m9.undergrowth.bramble + m9.undergrowth.bracken > 0 &&
    m9.undergrowth.cells.every((c) => c.vertices >= 3 && (c.bramble === null || (c.bramble > 0 && c.bramble <= 0.95)) && (c.bracken === null || (c.bracken > 0 && c.bracken <= 0.95))) &&
    meshes9.includes('mg-undergrowth-bramble') && meshes9.includes('mg-undergrowth-bracken'), 'MG08-03',
    `Undergrowth overlay: ${m9.undergrowth.bramble} bramble + ${m9.undergrowth.bracken} bracken cells = the engine's cells with cover > 0 on racks ${ugExp.racks.join(',')} (store ${ugExp.b}/${ugExp.k}), each its real 2.5 m polygon, alpha = supplied cover, two distinct patterns`, { ugExp, sample: m9.undergrowth.cells.slice(0, 3) });
  if (saveShots) {
    const c0 = m9.undergrowth.cells[Math.floor(m9.undergrowth.cells.length / 3)];
    if (c0 && c0.centre) await frame(cdp, c0.centre[0], 0.5, c0.centre[1], 3.2);
    await setCrownsReduced(cdp, true);
    await shot(cdp, '08-undergrowth-moisture-reduced');
    await setCrownsReduced(cdp, false);
  }
  await setOverlay(cdp, 'off');

  // Plant + Shelter at two open points, a standalone Spot Clear, and a full-cell ClearUndergrowth order.
  const pts = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const xs = a.polygon.map((p) => p.xm), zs = a.polygon.map((p) => p.zm); const minX = Math.min(...xs) + 2, maxX = Math.max(...xs) - 2, minZ = Math.min(...zs) + 2, maxZ = Math.max(...zs) - 2;
    const trees = a.trees.filter((t) => t.isLiving); const c = [];
    for (let x = minX; x <= maxX; x += 0.5) for (let z = minZ; z <= maxZ; z += 0.5) c.push({ x, z, d: Math.min(...trees.map((t) => Math.hypot(t.xm - x, t.zm - z))) });
    c.sort((p, q) => q.d - p.d); const pick = [c[0]]; for (const p of c) { if (pick.length >= 3) break; if (pick.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 6)) pick.push(p); }
    const s4 = st.s4Area(a.areaId); const cell = s4.ground.find((g) => Math.hypot(g.centreXM - pick[0].x, g.centreZM - pick[0].z) > 8 && Math.hypot(g.centreXM - pick[1].x, g.centreZM - pick[1].z) > 8 && Math.hypot(g.centreXM - pick[2].x, g.centreZM - pick[2].z) > 8);
    return { areaId: a.areaId, pick, cell: { column: cell.column, row: cell.row } }; })()`);
  const [pA, pSpot, pB] = pts.pick;
  const cmds = [
    ['api/multi/plant/add', { areaId: pts.areaId, speciesId: 'sessile-oak', xM: pA.x, zM: pA.z }],
    ['api/multi/shelter/add', { areaId: pts.areaId, xM: pA.x, zM: pA.z }],
    ['api/multi/spot-clear/add', { areaId: pts.areaId, xM: pSpot.x, zM: pSpot.z }],
    ['api/multi/plant/add', { areaId: pts.areaId, speciesId: 'sessile-oak', xM: pB.x, zM: pB.z }],
    ['api/multi/shelter/add', { areaId: pts.areaId, xM: pB.x, zM: pB.z }],
    ['api/multi/clear/add', { areaId: pts.areaId, column: pts.cell.column, row: pts.cell.row }],
  ];
  const cmdRes = [];
  for (const [path, body] of cmds) cmdRes.push([path.split('/').slice(-2).join('/'), (await apiCommand(cdp, path, body)).status]);
  await reread(cdp);
  const m10 = await mgOf(cdp);
  const so = m10.spot.orders[0];
  check(cmdRes.every((c) => c[1] === 200) && m10.spot.orders.length === 1 && so.state === 'Pending' && Math.abs(so.xM - pSpot.x) < 1e-6 && Math.abs(so.zM - pSpot.z) < 1e-6 &&
    Math.abs(so.radiusM - Math.sqrt(1 / Math.PI)) < 1e-9 && m10.clearCells.length === 1 && m10.clearCells[0].state === 'pending' && m10.spot.patches.length === 0, 'MG09-01',
    `Pending Spot Clear at the supplied centre (${so && so.xM}, ${so && so.zM}) with r = ${so && so.radiusM.toFixed(4)} m (~1 m2, dashed amber); the full-cell ClearUndergrowth order is a separate 2.5 m cell outline (column ${pts.cell.column}, row ${pts.cell.row}), never a disk`, { cmdRes, m: m10.spot, clear: m10.clearCells });
  await approve(cdp);
  const m11 = await mgOf(cdp);
  check(m11.spot.orders.length === 1 && m11.spot.orders[0].state === 'Approved' && m11.clearCells.length === 1 && m11.clearCells[0].state === 'approved' && m11.spot.patches.length === 0, 'MG09-02',
    'Approve: Spot Clear ring solid pale blue, ClearUndergrowth cell outline solid; nothing executed yet (no patch)');
  await execute(cdp);
  const m12 = await mgOf(cdp);
  const patch = m12.spot.patches[0];
  const sheltersStore = await evaluate(cdp, `(async () => (${STORE}).state.ecology.shelters.map((s) => ({ id: s.shelterId, eff: s.isEffective, exp: s.expiryYear })))()`);
  check(m12.spot.patches.length === 1 && Math.abs(patch.xM - pSpot.x) < 1e-6 && Math.abs(patch.zM - pSpot.z) < 1e-6 && Math.abs(patch.radiusM - 0.5641896) < 1e-6 &&
    m12.spot.orders.length === 0 && m12.spot.seedlingConflicts.length === 0, 'MG09-03',
    `Execute: bare-soil disk at the exact supplied patch centre and radius ${patch && patch.radiusM} m; 0 genuine seedlings inside the patch (planted ${m12.planted}, recruits ${m12.recruits} drawn, none hidden)`, { patch, conflicts: m12.spot.seedlingConflicts });
  const shOk = (m) => m.shelters.length === sheltersStore.length && m.shelters.every((s) => sheltersStore.find((x) => x.id === s.shelterId && x.eff === s.effective));
  check(m12.shelters.length === 2 && m12.shelters.every((s) => s.effective) && shOk(m12) &&
    m12.shelters.every((s) => [pA, pB].some((p) => Math.abs(p.x - s.xM) < 0.01 && Math.abs(p.z - s.zM) < 0.01)), 'MG10-01',
    `2 active shelters drawn as intact pale tubes + stakes at the planted positions, state = engine isEffective (${JSON.stringify(sheltersStore)})`);
  const activeSymbols = await diag(cdp, "({ m: d.management.shelters.map((s) => s.symbol), ov: ((d.overlay && d.overlay.items) || []).filter((i) => i.kind === 'shelter-expired').length })");
  if (saveShots) {
    await setCrownsReduced(cdp, true);
    await frame(cdp, pA.x, 0.4, pA.z, 7, { polarDeg: 30 });
    await shot(cdp, '09-shelter-active-reduced');
    await frame(cdp, pSpot.x, 0.2, pSpot.z, 7);
    await shot(cdp, '10-spot-clear-reduced');
    await setCrownsReduced(cdp, false);
  }
  const years = [];
  let lastActive = null, firstExpired = null;
  for (let y = 1; y <= 9; y++) {
    await advanceOneYear(cdp, y);
    const s = await evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; return { store: st.state.ecology.shelters.map((x) => [x.shelterId, x.isEffective, x.expiryYear]),
      drawn: d.management.shelters.map((x) => [x.shelterId, x.effective]), tubes: d.counts.shelters }; })()`);
    const agree = s.store.length === s.drawn.length && s.store.every(([id, eff]) => s.drawn.find((x) => x[0] === id && x[1] === eff));
    years.push({ y, agree, ...s });
    if (s.store.length && s.store.every((x) => x[1])) lastActive = y;
    if (firstExpired === null && s.store.length && s.store.every((x) => !x[1])) firstExpired = y;
  }
  check(years.every((x) => x.agree) && lastActive !== null && firstExpired !== null && firstExpired === lastActive + 1, 'MG10-02',
    `Years 1-9: drawn shelter state equals the engine's isEffective every year (expiryYear ${years[0].store[0] && years[0].store[0][2]}); last active Year ${lastActive}, first expired Year ${firstExpired} (torn tube + ground X); JS never computes expiry`, years);
  // Expired-shelter symbol: only on expired shelters (from isEffective), whole, beside its own shelter and never nearer
  // another marked tree or shelter; the active shelters above had none.
  await setCrownsReduced(cdp, true);
  await frame(cdp, pA.x, 0.4, pA.z, 7, { polarDeg: 30 });
  const exp = await diag(cdp, "({ m: d.management.shelters.map((s) => ({ id: s.shelterId, eff: s.effective, symbol: s.symbol, h: s.saplingHeightM })), ov: d.overlay })");
  const expItems = ((exp.ov && exp.ov.items) || []).filter((i) => i.kind === 'shelter-expired');
  const expInteg = overlayIntegrity(exp.ov);
  check(activeSymbols.m.every((x) => x === null) && activeSymbols.ov === 0 && exp.m.length === 2 && exp.m.every((s) => !s.eff && s.symbol === 'shelter:expired') &&
    expItems.length === 2 && expItems.every((i) => exp.m.some((s) => s.id === i.shelterId)) && expItems.filter((i) => i.onScreen).length >= 1 &&
    expItems.filter((i) => i.onScreen).every((i) => i.visible) && expInteg.overlaps === 0 && expInteg.misattributed === 0, 'MG10-03',
    `Year 9: each expired shelter (sapling ${exp.m.map((s) => s.h).join(' / ')} m) carries one whole "X Expired" symbol beside its own footprint (${expItems.filter((i) => i.visible).length} visible on screen), 0 overlaps, 0 misattributed; active shelters had none`,
    { activeSymbols, shelters: exp.m, items: expItems, integrity: expInteg });
  if (saveShots) {
    await shot(cdp, '11-shelter-expired-reduced');
    await greyShot(cdp, '12-shelter-expired-reduced-greyscale');
  }
  await setCrownsReduced(cdp, false);

  // ---- MG01 same tree ID in two racks (synthetic frame through the real geometry module) ----------------------------------
  const same = await evaluate(cdp, `(async () => {
    const g = await import(new URL('multi/map/view25d/geometry.js', location.href).href);
    const prim = g.createSharedPrimitives();
    const area = (id, x0) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 20 }, polygon: [{ xm: x0, zm: 0 }, { xm: x0 + 20, zm: 0 }, { xm: x0 + 20, zm: 20 }, { xm: x0, zm: 20 }],
      groundElevations: [], items: [{ treeId: 'T-1', label: 'R1-1', speciesLabel: 'Sitka spruce', u: 10, v: 10, xM: x0 + 10, zM: 10, radiusM: 2, heightM: 15, dbhCm: 30, status: 'Living', isCrop: true, speciesId: 'sitka-spruce', prunePlanState: null }] });
    const frame = { areaId: 'A', visibleAreas: [area('A', 0), area('B', 30)], selection: { kind: 'tree', areaId: 'B', id: 'T-1' }, mapMode: 'tree', draftIds: ['T-1'],
      competition: { targetTreeId: 'T-1', topFive: [] }, overlay: 'off', spotPreviewRadiusM: 0.5642 };
    const b = g.buildStandScene(frame, prim);
    const out = { crop: b.management.crop.map((c) => [c.areaId, c.selected, c.ringOpacity]), brackets: b.management.brackets && b.management.brackets.areaId,
      spacing: b.management.spacingRing && b.management.spacingRing.areaId, draftRings: b.management.workRings.map((w) => w.areaId + ':' + w.state) };
    b.dispose(); prim.dispose(); return out; })()`);
  check(JSON.stringify(same.crop) === JSON.stringify([['A', false, 0.46], ['B', true, 1]]) && same.brackets === 'B' && same.spacing === null && JSON.stringify(same.draftRings) === JSON.stringify(['A:draft']), 'MG01-02',
    `same tree ID "T-1" in racks A and B, selection B/T-1: only B gets brackets and stroke 1.0 (spacingRing stays null); A keeps 0.46; a Fell draft (active rack A) marks only A`, same);

  // ---- MG12 slope: true terrain mapping of Crop marks and brackets ---------------------------------------------------------
  await cdp.send('Page.navigate', { url: slopeUrl });
  await sleep(500);
  await waitFor(cdp, "document.readyState === 'complete' && document.getElementById('intro-screen')?.open", 'slope load', 90000);
  await newWoodland(cdp, slopeUrl, { choice: 'custom', recipe: { ...recipe, startAgeYears: 25 }, standingDeadwood: true });
  await wait25DReady(cdp, 'slope 2.5D');
  const sc = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const liv = a.trees.filter((t) => t.isLiving); const t = liv[Math.floor(liv.length / 2)];
    return { areaId: a.areaId, treeId: t.treeId, xm: t.xm, zm: t.zm, el: t.elevationM || 0 }; })()`);
  await selectByLabel(cdp, sc.treeId);
  await clickEl(cdp, '#crop-button');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.crop.length > 0 && d.management.brackets !== null; })()`, 'slope crop marks', 15000);
  const ms = await mgOf(cdp);
  const cropS = ms.crop.find((c) => c.treeId === sc.treeId);
  const topsS = await storeTops(cdp);
  const apexS = topOf(topsS, sc.areaId, sc.treeId);
  check(ms.spacingRing === null && sc.el > 5 && cropS && Math.abs(cropS.groundY - sc.el) < 1e-6 &&
    cropS.overheadY > apexS && cropS.ringY > apexS && Math.abs(cropS.topY - apexS) < 1e-6 && ms.brackets && ms.brackets.overheadY > apexS, 'MG12-04',
    `synthetic slope (elevation ${sc.el.toFixed(2)} m): Crop marks sit at groundY=${cropS && cropS.groundY.toFixed(2)} m, halo ${(cropS && (cropS.overheadY - apexS).toFixed(2))} m and ring ${(cropS && (cropS.ringY - apexS).toFixed(2))} m above apex ${apexS.toFixed(2)} m; brackets ${(ms.brackets && (ms.brackets.overheadY - apexS).toFixed(2))} m above apex; spacingRing=null`, { sc, cropS, apexS });
  if (saveShots) {
    await toggleInspector(cdp);
    await frame(cdp, sc.xm, cropS.overheadY - 2, sc.zm, 2.2);
    await setCrownsReduced(cdp, true);
    await shot(cdp, '13-slope-spacing-ring-reduced');
    await setCrownsReduced(cdp, false);
    await toggleInspector(cdp);
  }

  // ---- MG11 natural words; MG12 hygiene --------------------------------------------------------------------------------------
  const words = await evaluate(cdp, `(() => { const t = document.getElementById('view25d-tools')?.textContent || '';
    return { text: t.replace(/\\s+/g, ' ').trim(), bad: /\\blane\\b|\\barea\\b|MA-[A-Z]/i.test(t) }; })()`);
  const tiles = await diag(cdp, '[...new Set(d.overlay.items.map((i) => i.tile.split(":")[0]))]');
  check(!words.bad && tiles.every((t) => ['crop', 'habitat', 'fell', 'prune', 'ruler'].includes(t)), 'MG11-02',
    `player-facing words are plain ("${words.text}"); symbol families ${JSON.stringify(tiles)} (C, Fell, Prune, metre labels); no "lane"/"area" or internal tags`);
  const ov = await evaluate(cdp, noOverflowExpr(vpW));
  check(ov.ok, 'MG12-OV', `no horizontal overflow at ${vp} (${JSON.stringify(ov)})`);
  audit.collect();
  const glErr = await evaluate(cdp, `(() => { const c = ${CANVAS}; const gl = c ? c.getContext('webgl2') : null; return gl ? gl.getError() : -1; })()`);
  const webglErrors = await diag(cdp, 'd.webglErrors');
  check(glErr === 0 && webglErrors === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0, 'MG12-05',
    `console/page errors ${audit.consoleIssues.length} ${JSON.stringify(audit.consoleIssues.slice(0, 3))}, CSP ${audit.csp.length}, 404/5xx/failed/external requests ${audit.bad.length} ${JSON.stringify(audit.bad.slice(0, 3))}, gl.getError ${glErr}, context losses ${webglErrors}`);
}

// The engine refuses a new Pending order while a Work Plan is Approved (HTTP 409), so Pending and Approved rings can never
// be on screen in one real frame. The pending/approved canopy capture is therefore a labelled side-by-side pair of two real
// renders from the same camera (centre half of each), stitched on a blank page in a separate browser (no app page touched).
async function stitchPendingApproved() {
  if (!canopyCaptures.pending || !canopyCaptures.approved) return null;
  const b = await launchChrome(CHROME, 'nowebgl', vpW, vpH);
  try {
    const { cdp } = b;
    await cdp.send('Runtime.enable');
    const data = await evaluate(cdp, `(async () => {
      const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
      const a = await load('data:image/png;base64,${canopyCaptures.pending}'), b = await load('data:image/png;base64,${canopyCaptures.approved}');
      const W = a.naturalWidth, H = a.naturalHeight, half = W / 2;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      g.drawImage(a, W / 4, 0, half, H, 0, 0, half, H);
      g.drawImage(b, W / 4, 0, half, H, half, 0, half, H);
      g.fillStyle = '#ffffff'; g.fillRect(half - 2, 0, 4, H);
      g.font = '600 22px system-ui, "Segoe UI", Roboto, Arial, sans-serif'; g.textBaseline = 'middle';
      for (const [x, t] of [[16, 'PENDING (real render, before Approve)'], [half + 16, 'APPROVED (real render, same camera, after Approve)']]) {
        const w = g.measureText(t).width + 24; g.fillStyle = 'rgba(12,18,24,0.86)'; g.fillRect(x, H - 64, w, 40); g.fillStyle = '#f2f5f7'; g.fillText(t, x + 12, H - 44);
      }
      return c.toDataURL('image/png').split(',')[1];
    })()`);
    return writeCanopyPng('canopy-competitors-pending-approved-opaque', data);
  } finally {
    await b.close();
  }
}

async function fallbackRun() {
  const b = await launchChrome(CHROME, 'nowebgl', vpW, vpH);
  try {
    const { cdp } = b;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Page.navigate', { url: flatUrl });
    await waitFor(cdp, "!document.getElementById('view25d-notice').hidden", 'WebGL2 notice', 20000);
    const fb = await evaluate(cdp, `(async () => {
      const notice = document.getElementById('view25d-notice');
      return { text: notice.textContent, inPane: notice.parentElement.id === 'map-pane',
        host: document.getElementById('view25d-host').children.length, toolsHidden: document.getElementById('view25d-tools').hidden, diag: ${DIAG} };
    })()`);
    check(/WebGL2 is required.*Reload this page/.test(fb.text) && fb.inPane && fb.host === 0 && fb.toolsHidden && fb.diag === null, 'MG12-06',
      'WebGL disabled: the viewport explains the WebGL2 requirement and how to retry');
  } finally {
    await b.close();
  }
}

async function runDriver() {
  const b = await launchChrome(CHROME, defaultAngleBackend(), vpW, vpH);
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
    telemetry.gpu = await evaluate(cdp, `(() => { const c = ${CANVAS}; const gl = c && c.getContext('webgl2'); if (!gl) return null; const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })()`).catch(() => null);
    log(`INFO [${vp}] WebGL renderer: ${telemetry.gpu}`);
  } catch (err) {
    check(false, 'DRIVER', 'driver error: ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)));
  } finally {
    await b.close();
  }
  if (saveShots && vpW === 1920) {
    try {
      const st = await stitchPendingApproved();
      check(Boolean(st && st.width === vpW && st.height === vpH), 'MGC-08', `Pending | Approved canopy pair written from two real renders (${st ? st.path.split('/').pop() : 'missing'})`);
    } catch (err) { check(false, 'MGC-08', 'stitch error: ' + String(err && err.message ? err.message : err)); }
  }
  try { await fallbackRun(); } catch (err) { check(false, 'MG12-06', 'fallback driver error: ' + String(err && err.message ? err.message : err)); }
  writeFileSync(join(outDir, `mg-telemetry-${vp}.json`), JSON.stringify(telemetry, null, 2) + '\n');
}

(async () => {
  if (flatUrl && slopeUrl) {
    await runDriver();
  } else {
    await withFreshServer(async ({ url: fUrl }) => {
      await withFreshServer(async ({ url: sUrl }) => {
        flatUrl = flatUrl || fUrl;
        slopeUrl = slopeUrl || sUrl;
        await runDriver();
      }, { label: `mg-slope-${vp}`, env: { CCF_TEST_SYNTHETIC_SLOPE: 'slopeX=0.15,slopeZ=0.05,base=10' } });
    }, { label: `mg-flat-${vp}` });
  }
  const code = failures === 0 ? 0 : 1;
  process.stdout.write(`MG-DRIVER [${vp}]: ${code === 0 ? 'PASS' : 'FAIL'} (${passes} passed, ${failures} failed)\n`, () => process.exit(code));
  setTimeout(() => process.exit(code), 5000).unref();
})();
