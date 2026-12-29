// CCF Multi 2D — Wave 2 (2026-12-11) unit checks: plain Node, no packages, no browser.
// Run from Tools/MultiRackSitkaP1Lab: node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
//   R  candidate rings: solid, unfilled, bright; the outer dashed 10 m spacing ring is gone (geometry.js through the real
//      buildStandScene, turntable.js materials).
//   S  shortcuts: I and the middle click open the Stand Inspection; the right-click Crop toggle is byte-identical to the base.
//      The key guards themselves (typing, dialogs, chords, repeats) run through the real main.js key dispatch in
//      tests/time-safety-shortcuts (checks W2-K01..W2-K08).
//   L  the Stand Inspection is a camera state, not a lock (no inert surroundings, immediate close, camera buttons exit at once,
//      zoom buttons zoom the inspection).
//   V  all racks in the angled view; the living-tree cap is unchanged.
//   T  the Stage 1 Stand Inspection tutorial step: order, copy terms, short enough, advance condition.
//   K  Map Key Tab while candidates are shown (Wave 1 F-01), with wireFootCardFocus run against a small DOM stand-in.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const multiUrl = new URL('../../src/Ui/multi/', import.meta.url);
const labUrl = new URL('../../', import.meta.url);
const src = (path) => readFileSync(new URL(path, multiUrl), 'utf8');
const mainSrc = src('main.js');
const adapterSrc = src('map/view25d/adapter.js');

let passed = 0;
let failed = 0;
async function check(name, body) {
  try {
    await body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.stack ? error.stack : error).split('\n').slice(0, 6).join('\n  '));
  }
}
// One two-space-indented function of a page module, from "  function name(" (or async) to its closing "\n  }\n".
function functionSource(text, name) {
  let a = text.indexOf('\n  function ' + name + '(');
  if (a < 0) a = text.indexOf('\n  async function ' + name + '(');
  assert.ok(a >= 0, 'defines ' + name);
  const b = text.indexOf('\n  }\n', a);
  return text.slice(a + 1, b + 4);
}
const sha = (text) => createHash('sha256').update(text).digest('hex');

// ---- R: candidate rings ----------------------------------------------------------------------------------------------------
const g = await import(new URL('map/view25d/geometry.js', multiUrl).href);
const prim = g.createSharedPrimitives();
const tree = (id, x, z, extra = {}) => ({ treeId: id, label: 'R1-' + id.slice(-2), speciesLabel: 'Sitka spruce', u: x, v: 40 - z, xM: x, zM: z, radiusM: 2,
  heightM: 16, dbhCm: 28, crownBaseM: 6, status: 'Living', isCrop: false, speciesId: 'sitka-spruce', prunePlanState: null, ...extra });
const area = (id, x0, items) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: [{ xm: x0, zm: 0 }, { xm: x0 + 40, zm: 0 }, { xm: x0 + 40, zm: 40 }, { xm: x0, zm: 40 }], groundElevations: [], items });
const frameOf = (areas, more = {}) => ({ areaId: areas[0].areaId, visibleAreas: areas, selection: { kind: null, areaId: areas[0].areaId, id: null },
  mapMode: 'tree', draftIds: [], competition: null, overlay: 'off', spotPreviewRadiusM: Math.sqrt(1 / Math.PI), ...more });

await check('R1 candidate rings are one solid thin line on the ring radius, with nothing drawn inside it', () => {
  const ring = prim.geometries.unitCandidateRing, pos = ring.getAttribute('position');
  let yMax = 0;
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Math.abs(Math.hypot(pos.getX(i), pos.getZ(i)) - 1) < 1e-6, 'every point lies on the radius');
    yMax = Math.max(yMax, Math.abs(pos.getY(i)));
  }
  assert.equal(yMax, 0, 'flat ring');
  assert.equal(ring.getAttribute('color'), undefined, 'no per-vertex fade (solid line)');
  assert.equal(prim.materials.candidateCropHaloTop.userData.lineWidthPx, g.RING_STROKE_PX);
});

await check('R2 candidate ring materials are bright, softer than the committed marks and not vertex-faded; Crop amber vs Habitat green', () => {
  for (const [name, hex] of [['candidateCropHaloTop', g.MG_COLOURS.candidateAmber], ['candidateHabitatHaloTop', g.MG_COLOURS.candidateHabitatGreen]]) {
    const m = prim.materials[name];
    // The approved Scenario 1 script (2026-12-27): "Keep committed marks bold ... and suggestions softer" (590909aa8).
    assert.equal(m.opacity, 0.58, name + ' one even, softer opacity');
    assert.equal(m.vertexColors, false, name + ' no vertex colours');
    assert.equal(m.color.getHex(), hex, name + ' colour');
    // Brighter than the old candidate colours (#f0a63a amber, #3f9b54 forest green): higher relative luminance.
    const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const old = name === 'candidateCropHaloTop' ? 0xf0a63a : 0x3f9b54;
    const OldColor = m.color.constructor;
    assert.ok(lum(m.color) > lum(new OldColor(old)), name + ' brighter than before');
  }
  assert.equal(prim.materials.cropRingSoftTop.opacity, 0.98, 'an unselected Crop Tree ring stays bold');
  assert.equal(prim.materials.cropRingSelectedTop.opacity, 1, 'a selected Crop Tree ring is solid');
  assert.equal(prim.materials.habitatRingTop.opacity, 0.95, 'a designated Habitat Tree ring stays bold');
  assert.notEqual(g.MG_COLOURS.candidateHabitatGreen, g.MG_COLOURS.habitatGreen, 'the designated Habitat Tree keeps its own green');
});

await check('R3 buildStandScene draws the candidate rings with the ring geometry and no 10 m spacing ring or stem, even on a tutorial Crop Tree step', () => {
  const items = [tree('A-01', 20, 20, { isCrop: true }), tree('A-02', 14, 20), tree('A-03', 26, 22), tree('A-04', 30, 30)];
  const frame = frameOf([area('A', 0, items)], {
    selection: { kind: 'tree', areaId: 'A', id: 'A-01' }, tutorialRingWhileSelecting: true,
    candidateHalos: { crop: [{ areaId: 'A', treeId: 'A-02' }], habitat: [{ areaId: 'A', treeId: 'A-03' }] },
  });
  const b = g.buildStandScene(frame, prim);
  try {
    const names = b.meshes.map((m) => m.name);
    assert.ok(names.includes('mg-candidate-crop-halo') && names.includes('mg-candidate-habitat-halo'), 'both candidate ring layers built');
    const layer = (name) => b.rootGroup.children.find((o) => o.name === name);
    assert.equal(layer('mg-candidate-crop-halo').geometry, prim.geometries.unitCandidateRing, 'Crop candidates use the solid ring');
    assert.equal(layer('mg-candidate-habitat-halo').geometry, prim.geometries.unitDashedRing, 'Habitat candidates use the dashed ring (S1 reshuffle, 2026-12-25)');
    assert.equal(b.management.spacingRing, null, 'no spacing ring diagnostics');
    assert.ok(!names.some((n) => /spacing/.test(n)) && !b.rootGroup.children.some((o) => /spacing/.test(o.name)), 'no spacing ring or stem object');
  } finally {
    b.dispose();
  }
  assert.ok(!/mg-spacing-ring|mg-spacing-stem|spacingFocus/.test(src('map/view25d/geometry.js')), 'the spacing ring code is gone from geometry.js');
});

await check('R4 inside the Stand Inspection, potential Crop / Habitat (candidate) rims are solid and unfilled in the same bright colours', () => {
  const t = src('map/view25d/turntable.js');
  assert.match(t, /potentialCrop: '#ffc23d',/);
  assert.match(t, /potentialHabitat: '#6fbf73',/);
  assert.match(t, /\} else if \(key === 'potentialCrop' \|\| key === 'potentialHabitat'\) \{\n\s*pair = \{ fill: floorMaterial\('footprint-' \+ key, INSPECT_COLOURS\[key\], 0\), rim: rimMaterial\('rim-' \+ key, INSPECT_COLOURS\[key\], 1\), dashed: false \};/);
  assert.equal(parseInt('ffc23d', 16), g.MG_COLOURS.candidateAmber, 'same amber as the stand view');
  assert.ok(src('map/view25d/adapter.js').includes("candidateHabitatHaloTop.color.set('#6fbf73')"));
});

await check('R5 (Repair 1, F-03) the Overlays candidate switches show unfilled rings in the same bright colours, dashed for Habitat', () => {
  const css = src('multi.css');
  const crop = css.match(/\.ov-pop \.cand-toggle \.pop-switch-text::before \{([^}]*)\}/);
  const habitat = css.match(/\.ov-pop \.cand-habitat \.pop-switch-text::before \{([^}]*)\}/);
  assert.ok(crop && habitat, 'both swatch rules exist');
  assert.match(crop[1], /border: 2px solid #ffc23d;/);
  assert.equal(parseInt('ffc23d', 16), g.MG_COLOURS.candidateAmber);
  assert.match(habitat[1], /border-color: #6fbf73;/);
  assert.match(habitat[1], /border-style: dashed;/, 'a Habitat suggestion differs from a designated tree by more than colour');
  assert.ok(!/background/.test(crop[1] + habitat[1]), 'unfilled');
  assert.ok(!/#f0a63a/.test(crop[1]) && !/#3f9b54/.test(habitat[1]), 'the old colours are gone from the swatches');
});

// ---- S: shortcuts -----------------------------------------------------------------------------------------------------------
const store = await import(new URL('store.js', multiUrl).href);

await check('S1 I maps to the Stand Inspection (no chord); the ? card lists I, Middle-click and the Stand Inspection Esc layer', () => {
  assert.deepEqual({ ...store.shortcutAction({ key: 'i', code: 'KeyI' }) }, { action: 'inspect' });
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(store.shortcutAction({ key: 'i', code: 'KeyI', [mod]: true }), null);
  const rows = new Map(store.SHORTCUTS);
  if (store.STAND_INSPECTION_ENABLED) {
    assert.ok(rows.has('I') && rows.has('Middle-click'));
    assert.match(rows.get('Esc'), /Stand Inspection/);
  } else { // playtest fixes 2026-12-17: hidden for this build, so the ? card leaves it out
    assert.ok(!rows.has('I') && !rows.has('Middle-click'));
    assert.doesNotMatch(rows.get('Esc'), /Stand Inspection/);
  }
  // Playtest controls pass (2026-12-14): I is a toggle (a second I closes the inspection), the same as a middle click.
  assert.match(mainSrc, /inspect\(shortcut, event\) \{\n(?:\s*if \(!STAND_INSPECTION_ENABLED\) return;.*\n)?\s*event\.preventDefault\(\);\n\s*if \(!event\.repeat\) toggleStandInspection\(\);/);
  assert.match(functionSource(mainSrc, 'toggleStandInspection'), /if \(cropInspection\) \{\n\s*closeCropInspection\(\);\n\s*return true;\n\s*\}\n\s*return openOrFocusStandInspection\(\);/);
});

await check('S2 right-click still uses the selected tree and shares the Crop / Habitat handlers with C and H', async () => {
  // Playtest controls pass: the request now also carries the mouse button, so the page can make a right click context-aware.
  assert.equal(sha(functionSource(adapterSrc, 'tryQuickMark')), '0d4df53c8bc6fa3e49271ebab59b7b004ec613f08c914dea3a769161f4d38d0e');
  assert.match(functionSource(adapterSrc, 'tryQuickMark'), /const request = Object\.freeze\(\{ action, areaId: sel\.areaId, treeId: sel\.id, button \}\);/);
  const quickMark = functionSource(mainSrc, 'handleQuickMark');
  assert.match(quickMark, /request.treeId !== treeId \|\| request.areaId !== areaId/);
  assert.match(quickMark, /const action = request\.button === 2\n\s*\? rightClickMarkKind\(/);
  assert.deepEqual(['crop', 'crop', 'habitat', 'habitat', 'crop'].map((want, i) => [want, store.rightClickMarkKind([
    {}, { cropCandidatesShown: true }, { habitatCandidatesShown: true }, { lens: 'habitat' }, { cropCandidatesShown: true, lens: 'habitat' }][i])]),
  [['crop', 'crop'], ['crop', 'crop'], ['habitat', 'habitat'], ['habitat', 'habitat'], ['crop', 'crop']]);
  // Wave 4: the retain-only right click follows the fast rhythm onto Finish Rack 1.
  assert.match(quickMark, /onCropRequest\(tutorialStepOnScreen\(\) === 'rack1-framework'\)/);
  assert.match(functionSource(mainSrc, 'markSelectedFromKey'), /handleQuickMark\(\{ action: kind, areaId: state.areaId, treeId \}\)/);
  assert.match(adapterSrc, /if \(press\.button !== 0\) \{\n\s*tryQuickMark\(press\.button, press\.travelPx\);\n\s*return;\n\s*\}/);
  const { QUICK_MARK_ACTIONS } = await import(new URL('map/view25d/adapter.js', multiUrl).href);
  assert.deepEqual({ ...QUICK_MARK_ACTIONS }, { 2: 'crop' });
});

await check('S3 the middle click: a stationary press on a tree asks the page for the Stand Inspection; no autoscroll, no dolly, no quick mark', () => {
  assert.match(adapterSrc, /if \(event\.button === 1\) \{ middleDown = \{ x: event\.clientX, y: event\.clientY \}; return; \}/);
  assert.match(adapterSrc, /if \(event\.button === 1\) \{\n\s*const start = middleDown;\n\s*middleDown = null;\n\s*if \(start\) middleInspectAt\(/);
  const mid = functionSource(adapterSrc, 'middleInspectAt');
  // Playtest controls pass: a wider middle-click allowance (a middle press never moves the camera), and the request says
  // whether an inspection is open (the page closes it) or what was under the pointer (a tree, or open ground).
  assert.match(mid, /if \(!\(travelPx <= MIDDLE_CLICK_TRAVEL_PX\)\) return outcome\('drag'\);/, 'a middle drag never opens it');
  assert.match(adapterSrc, /export const MIDDLE_CLICK_TRAVEL_PX = 14;/);
  assert.match(mid, /deps\.onInspectTree\(request\);/);
  assert.match(mid, /inspecting: true/);
  assert.match(mid, /hit: 'ground'/);
  assert.ok(!/emitIntent|onQuickMark/.test(mid), 'no selection intent and no quick mark from the renderer');
  // Autoscroll: the canvas-only mousedown / auxclick listeners still prevent the middle button's default.
  assert.match(adapterSrc, /onMouseDownAux = \(event\) => \{ if \(event\.button === 1\) event\.preventDefault\(\); \};/);
  assert.match(adapterSrc, /canvasEl\.addEventListener\('mousedown', onMouseDownAux\);/);
  assert.match(adapterSrc, /canvasEl\.addEventListener\('mouseup', onMouseDownAux\);/);
  assert.match(adapterSrc, /canvasEl\.addEventListener\('auxclick', onAuxClick\);/);
  assert.match(mainSrc, /onInspectTree: \(request\) => \{ handleInspectTreeRequest\(request\)\.catch\(\(\) => \{\}\); \},/);
  const req = functionSource(mainSrc, 'handleInspectTreeRequest');
  assert.match(req, /state\.inspection \|\| state\.mapMode !== 'tree' \|\| isEncyclopediaOpen\(\) \|\| isStartMenuOpen\(\) \|\| document\.querySelector\('dialog\[open\]'\)/, 'same guards as the page keys');
});

// ---- L: not a lock ----------------------------------------------------------------------------------------------------------
await check('L1 no inert surroundings and no focus trap; Esc and the arrow keys are the only keys the inspection keeps', () => {
  assert.ok(!/setAttribute\('inert'/.test(mainSrc) && !/setSurroundingsInert|inertTargetsExcept|inspectionFocusOrder|inspectionTabTarget|onCropInspectionKey/.test(mainSrc));
  const keys = functionSource(mainSrc, 'cropInspectionKeyHandled');
  assert.ok(/'Escape'/.test(keys) && /Arrow\(Up\|Down\|Left\|Right\)/.test(keys) && !/'Tab'/.test(keys));
  const onKey = mainSrc.slice(mainSrc.indexOf('  function onKeyDown(event) {'), mainSrc.indexOf('  // Buttons that move time'));
  assert.ok(!/isCropInspectionOpen\(\)\) \{\n\s*onCropInspectionKey/.test(onKey), 'the inspection no longer takes every key');
  assert.ok(onKey.indexOf('if (cropInspectionKeyHandled(event)) return;') > onKey.indexOf('if (isStartMenuOpen()) {'), 'after the modal layers (dialogs, encyclopedia, start menu)');
});

await check('L2 zero exit delay: Close / Esc close immediately in the same call; camera buttons end it at once; zoom buttons zoom it', () => {
  const close = functionSource(mainSrc, 'closeCropInspection');
  assert.match(close, /mapRenderer\.closeCropInspection\(\{ immediate: true, reason: o\.reason \|\| 'closed' \}\);\n\s*endCropInspectionUi\(\);/);
  assert.match(adapterSrc, /if \(inspection && cmd\.kind === MAP_CAMERA_COMMANDS\.ZOOM\) \{[\s\S]{0,200}stepCropInspectionCamera\(step > 0 \? '\+' : '-', \{\}\);/);
  assert.match(adapterSrc, /if \(inspection && cmd\.kind !== MAP_CAMERA_COMMANDS\.SYNC\) finishCropInspection\('camera', false\);/);
  const fly = functionSource(adapterSrc, 'flyInspection');
  assert.match(fly, /if \(!\(durationMs > 0\)\) \{\n\s*finish\(\);\n\s*return;/, 'an immediate close finishes synchronously');
  const closeR = functionSource(adapterSrc, 'closeCropInspection');
  assert.match(closeR, /const duration = o\.immediate \? 0 :/);
});

const inspection = await import(new URL('map/view25d/turntable.js', multiUrl).href);

await check('L3 the selected living stem opens before competition arrives; a dead or felled stem is refused', () => {
  for (const flags of [{}, { isCrop: true }, { isHabitat: true }, { status: 'PendingFell' }]) {
    const subject = tree('A-01', 20, 20, flags);
    const model = inspection.buildTurntableModel({ items: [subject] }, subject.treeId);
    assert.equal(model.crop.treeId, subject.treeId);
    assert.deepEqual(model.competitors, []);
  }
  for (const status of ['StandingDead', 'Felled']) {
    assert.equal(inspection.buildTurntableModel({ items: [tree('A-01', 20, 20, { status })] }, 'A-01'), null);
  }
  const subject = tree('A-01', 20, 20);
  const items = [subject, tree('A-02', 20, 24)];
  const foreign = { targetTreeId: 'B-01', topFive: [{ treeId: 'A-02' }] };
  assert.deepEqual(inspection.buildTurntableModel({ items, competition: foreign }, subject.treeId).competitors, []);
  const report = { ...foreign, targetTreeId: subject.treeId };
  assert.equal(inspection.buildTurntableModel({ items, competition: report }, subject.treeId).competitors[0].rank, 1);
});

await check('L4 cycling uses the active rack and routes through a renderer retarget in place', () => {
  const tabs = functionSource(mainSrc, 'tabCycleList');
  assert.match(tabs, /const areaId = state.areaId/);
  // Playtest controls pass: the rack filter and the unmarked / no-op rules live in candidate-cycling.js rackTabCycle.
  // 67f9a2fd7: with no suggestion left to visit, the same call falls back to the marked Crop Trees of the active rack only.
  assert.match(tabs, /const cropIds = areaView\(areaId\)\?\.cropTreeIds \|\| \[\];\s*const markedCropTrees = cropIds\.map\(treeId => \(\{ areaId, treeId \}\)\);/);
  assert.match(tabs, /rackTabCycle\(\{ source, areaId, markedCropTrees, isLiving: treeId => livingIn\(areaId, treeId\),\s*isMarked: treeId => cropIds\.includes\(treeId\) \|\| isHabitatTree\(areaId, treeId\) \}\);/);
  assert.doesNotMatch(tabs, /cropInspection|'living'/, 'the same list in the stand view and inside Stand Inspection');
  const step = functionSource(mainSrc, 'stepTabCycle');
  assert.match(step, /stepThrough\(cycle.entries, selectedCycleKey\(\), direction\)/);
  assert.doesNotMatch(step, /loadRackOf|showArea/);
  assert.match(functionSource(mainSrc, 'selectAndCentreTree'), /if \(item && tree && !cropInspection\)/);
  const sync = functionSource(mainSrc, 'syncCropInspectionToSelection');
  assert.match(sync, /if \(!moved && !target.report\) target.report = ins.report/);
  assert.match(sync, /mapRenderer.retargetCropInspection\(model, moved, display\)/);
  assert.match(mainSrc, /if \(standViewAvailable && cropInspection\) syncCropInspectionToSelection\(frame\);/);
});

await check('L5 the inspection draws solid ground rings and keeps crown picking without a crown outline or top wire', () => {
  const items = [tree('A-01', 20, 20, { isHabitat: true }), tree('A-02', 16, 20), tree('A-03', 24, 20, { isCrop: true })];
  const competition = { targetTreeId: 'A-01', topFive: [{ treeId: 'A-02', sharePercent: 6 }] };
  const model = inspection.buildTurntableModel({ items, competition }, 'A-01');
  const layer = inspection.createInspectionLayer({ model });
  try {
    assert.deepEqual(new Set(layer.ringKeys), new Set(['crop', 'habitat', 'competitor-1']));
    assert.equal(layer.group.getObjectByName('inspection-top-wire'), undefined);
    const overlay = inspection.inspectOverlayMarkup({
      items: layer.overlayItems(), tagMode: 'ranked', viewport: { width: 900, height: 600 }, pxPerM: 10,
      project: (x, y, z) => ({ x: 10 * x, y: 10 * (50 - y) + 2 * z, depth: z }),
    });
    assert.ok(overlay.targets.some((target) => target.treeId === 'A-02' && target.solid && target.hull === null && target.crownShape === null && target.stem));
    assert.doesNotMatch(overlay.markup, /data-rim=|stroke-dasharray=/);
    for (const key of layer.ringKeys) {
      const legend = inspection.STAND_INSPECTION_RING_LEGEND.find((entry) => entry.key === key);
      const ring = layer.group.children.find((o) => o.material?.name === 'inspection-rim-' + key);
      assert.ok(ring?.isLineLoop && !ring.material.isLineDashedMaterial, 'solid floor ring for ' + key);
      assert.equal('#' + ring.material.color.getHexString(), legend.colour);
    }
  } finally { layer.dispose(); }
});

await check('L6 the reusable ring key uses labelled descriptors and inline circular swatches', () => {
  const entries = inspection.STAND_INSPECTION_RING_LEGEND;
  assert.ok(Object.isFrozen(entries) && entries.every(Object.isFrozen));
  assert.equal(new Set(entries.map(({ key }) => key)).size, entries.length);
  assert.deepEqual(entries.filter(({ key }) => key.startsWith('competitor')).map(({ colour }) => colour), inspection.BASE_RING_STYLES.competitor.rims);
  const render = functionSource(mainSrc, 'renderInspectionRingKey');
  assert.match(render, /STAND_INSPECTION_RING_LEGEND.filter\(/);
  assert.match(render, /svg\('circle', \{.*stroke: colour/);
  assert.match(render, /Ground ring colours/);
});

// ---- V: all racks -----------------------------------------------------------------------------------------------------------
await check('V1 visibleLaneIds shows every rack (any count, any width); single-rack focus shows only the focused rack', () => {
  const racks = (n) => Array.from({ length: n }, (_, i) => ({ areaId: 'R' + (i + 1) }));
  for (const n of [1, 2, 3, 5, 10]) {
    for (const width of [800, 1280, 1920, undefined]) {
      assert.deepEqual(store.visibleLaneIds(racks(n), 'R1', false, width), racks(n).map((r) => r.areaId), n + ' racks at ' + width);
    }
  }
  assert.deepEqual(store.visibleLaneIds(racks(5), 'R3', true, 1920), ['R3']);
  assert.deepEqual(store.visibleLaneIds(racks(5), 'nope', true, 1920), ['R1'], 'unknown focus falls back to the first rack');
  assert.deepEqual(store.visibleLaneIds([], 'R1', false, 1920), []);
});

await check('V2 buildMapFrame and the C-FENCE lane read both use visibleLaneIds; the living-tree cap (Core, 3,000) is unchanged', () => {
  const frame = functionSource(mainSrc, 'buildMapFrame');
  assert.match(frame, /visibleLaneIds\(areasAll, areaId, state\.singleLaneMode, window\.innerWidth\)/);
  assert.match(src('api.js'), /const lanesList = visibleLaneIds\(overview\.areas, activeAreaId, Boolean\(singleLaneMode\), window\.innerWidth\);/);
  const gen = readFileSync(new URL('src/Core/CustomWoodlandBuilder/CustomWoodlandStandGenerator.cs', labUrl), 'utf8');
  assert.match(gen, /public const int LivingTreeSafetyCap = 3000;/);
  assert.doesNotMatch(src('multi.html'), /lv-adjacent/);
  assert.match(mainSrc, /Single-rack focus off: all racks are shown/);
});

// ---- T: tutorial ------------------------------------------------------------------------------------------------------------
const { LESSON } = await import(new URL('tutorial/lessons/01-reading-releasing.js', multiUrl).href);
const { CHECKS, evaluateCheck } = await import(new URL('tutorial/checks.js', multiUrl).href);
const { TUTORIAL_TOPICS } = await import(new URL('encyclopedia/links.js', multiUrl).href);
const { TOPICS } = await import(new URL('encyclopedia/topics.js', multiUrl).href);
const stepOf = (id) => LESSON.steps.find((s) => s.id === id);

// Wave 4 (2026-12-15): Stand Inspection is removed from Stage 1 (it stays in free play: I, middle click, Inspect).
await check('T1 Stage 1 order: habitat -> own choices -> Overhead -> Finish Rack 1; no Stand Inspection step; the check stays for free play', () => {
  const ids = LESSON.steps.map((s) => s.id);
  assert.equal(ids.includes('inspect'), false);
  // The four-stage course (0fa08e261) puts two choices of the player's own and the marks from above before the first half.
  assert.deepEqual(ids.slice(ids.indexOf('habitat'), ids.indexOf('rack1-framework') + 1), ['habitat', 'solo-one', 'solo-two', 'marks-above', 'competitor-icons', 'rack1-framework']);
  assert.ok(LESSON.steps.every((s) => !JSON.stringify(s.check || {}).includes('standInspectionOpened')));
  assert.ok(Object.hasOwn(CHECKS, 'standInspectionOpened'));
  assert.equal(TUTORIAL_TOPICS['01-reading-releasing/inspect'], undefined);
  assert.equal(TUTORIAL_TOPICS['01-reading-releasing/rack1-framework'], 'crop-trees');
  assert.equal(TUTORIAL_TOPICS['01-reading-releasing/rack2-thinning'], 'crown-thinning');
  assert.equal(TUTORIAL_TOPICS['01-reading-releasing/thinning-execute'], 'work-plans');
  assert.doesNotMatch(mainSrc, /\n\s+inspect: \(\) =>/, 'no next-action cue for a removed step');
});

await check('T2 the advance condition requires an open Stand Inspection on a living tree', () => {
  const spec = { id: 'standInspectionOpened' };
  assert.equal(evaluateCheck(spec, { standInspection: { open: true, living: true } }, null), true);
  assert.equal(evaluateCheck(spec, { standInspection: { open: true, living: false } }, null), false);
  assert.equal(evaluateCheck(spec, { standInspection: { open: false } }, null), false);
  assert.equal(evaluateCheck(spec, { standInspection: null }, null), false);
  assert.equal(evaluateCheck(spec, {}, null), false);
  assert.match(src('tutorial/runner.js'), /standInspection: st\.standInspection\?\.open \? \{ open: true,\s*living: livingIn\(st.standInspection.areaId, st.standInspection.treeId\) \} : null,/);
});

await check('T3 Stage 1 copy no longer sends the player into Stand Inspection; the first release stays on the Tree panel', () => {
  const mark = stepOf('mark');
  const s1 = JSON.stringify(LESSON);
  assert.doesNotMatch(s1, /Visit your Habitat Tree|We’ll visit it in Stand Inspection|Return to Overhead/);
  assert.equal(mark.how, 'Select the marked tree. Tick one rival in the Tree panel, or two if needed. Choose Add to Fell Plan.');
  const copy = [mark.prompt, mark.how, mark.why].join(' ');
  assert.ok(!/\blanes?\b|\bareas?\b/i.test(copy.replace(/basal area/gi, '')), 'rack terminology: never lane or area');
});

await check('T4 controls copy follows the new behaviour: M shows all racks; no 10 m spacing ring is promised', () => {
  // S1 test cleanup (2026-12-22): e1c8f8ccd (APPROVED in review/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221) removed
  // the Stage 1 camera card, so M is now taught by the Extraction Racks encyclopedia topic (6043df2c1, "keep the M shortcut").
  assert.equal(stepOf('camera'), undefined);
  const racksTopic = JSON.stringify(TOPICS.find((t) => t.id === 'extraction-racks'));
  assert.ok(racksTopic.includes('Press M to show the focused rack on its own. Press M again to show all racks.'));
  assert.deepEqual({ ...store.shortcutAction({ key: 'm', code: 'KeyM' }) }, { action: 'singleRack' });
  assert.ok(!/10 m spacing ring/.test(stepOf('crop').how + stepOf('crop').why));
  assert.ok(!/10 m spacing ring/.test(JSON.stringify(LESSON) + racksTopic), 'no Stage 1 card or racks topic promises the ring');
  assert.match(new Map(store.SHORTCUTS).get('M'), /all racks/);
});

// ---- K: Map Key Tab while candidates are shown (Wave 1 F-01) -----------------------------------------------------------------
await check('K1 with candidates shown, the Map Key card keeps its Tab path (button -> card -> next control and back); the Overlays card stands aside', () => {
  class El {
    constructor(id) { this.id = id; this.hidden = false; this.listeners = []; this.children = []; this.parent = null; }
    addEventListener(type, fn) { if (type === 'keydown') this.listeners.push(fn); }
    focus() { doc.activeElement = this; }
    contains(n) { for (let x = n; x; x = x.parent) if (x === this) return true; return false; }
    add(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } return this; }
  }
  const doc = { activeElement: null, listeners: [], addEventListener(type, fn) { if (type === 'keydown') doc.listeners.push(fn); } };
  const els = Object.fromEntries(['overlays-toggle', 'overlays-panel', 'ov-first', 'ov-last', 'map-key-toggle', 'map-key-panel', 'mk-first', 'mk-last', 'after-lens']
    .map((id) => [id, new El(id)]));
  els['overlays-panel'].add(els['ov-first'], els['ov-last']);
  els['map-key-panel'].add(els['mk-first'], els['mk-last']);
  const pageOrder = ['overlays-toggle', 'map-key-toggle', 'after-lens'].map((id) => els[id]);
  const tabbableIn = (root) => (root === doc ? pageOrder.concat(...['overlays-panel', 'map-key-panel'].filter((id) => !els[id].hidden).map((id) => els[id].children))
    : root.children);
  let shown = true;
  // The page rule (store.js candidateTabTakesFocus): only page / Overlays button / inside the open Overlays card are taken.
  const owns = () => {
    const a = doc.activeElement;
    const focus = !a ? 'page' : a === els['overlays-toggle'] ? 'overlays-button' : (!els['overlays-panel'].hidden && els['overlays-panel'].contains(a)) ? 'overlays-card' : 'other';
    return store.candidateTabTakesFocus({ candidatesShown: shown, standReady: true, blocked: false, focus });
  };
  const wire = new Function('byId', 'candidatesShown', 'candidateTabOwnsFocus', 'tabbableIn', 'document',
    functionSource(mainSrc, 'wireFootCardFocus') + '\nreturn wireFootCardFocus;')(
    (id) => els[id], () => shown, () => owns(), tabbableIn, doc);
  wire('overlays-toggle', 'overlays-panel');
  wire('map-key-toggle', 'map-key-panel');
  const tab = (target, shift = false) => {
    const event = { key: 'Tab', shiftKey: shift, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const fn of doc.listeners) fn(event); // capture-phase document listeners first
    for (let n = target; n; n = n.parent) for (const fn of n.listeners) fn(event);
    return event.defaultPrevented;
  };
  // Map Key open, candidates shown: Tab on its button enters the card, Shift+Tab at the card start returns, Tab past the end
  // moves on to the control after the button; Shift+Tab from there re-enters at the last control.
  els['overlays-panel'].hidden = true;
  els['map-key-toggle'].focus();
  assert.ok(tab(els['map-key-toggle']) && doc.activeElement === els['mk-first'], 'Tab on the Map Key button enters the card');
  assert.ok(tab(els['mk-first'], true) && doc.activeElement === els['map-key-toggle'], 'Shift+Tab at the card start returns to the button');
  els['mk-last'].focus();
  assert.ok(tab(els['mk-last']) && doc.activeElement === els['after-lens'], 'Tab past the card moves on after the button');
  assert.ok(tab(els['after-lens'], true) && doc.activeElement === els['mk-last'], 'Shift+Tab from there re-enters the card at its last control');
  // Map Key closed: its listeners do nothing (normal browser Tab).
  els['map-key-panel'].hidden = true;
  els['map-key-toggle'].focus();
  assert.equal(tab(els['map-key-toggle']), false, 'closed Map Key: Tab is the browser\'s');
  // The Overlays card with candidates shown stands aside (Tab steps candidates in onKeyDown instead).
  els['overlays-panel'].hidden = false;
  els['overlays-toggle'].focus();
  assert.equal(tab(els['overlays-toggle']), false, 'Overlays button: the candidate cycle owns Tab');
  assert.equal(doc.activeElement, els['overlays-toggle'], 'focus never walks into the Overlays card');
  // Candidates off: the Overlays card has its normal Tab path again.
  shown = false;
  assert.ok(tab(els['overlays-toggle']) && doc.activeElement === els['ov-first'], 'candidates off: Tab enters the Overlays card');
});

console.log(`wave2-stand-inspection: ${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
