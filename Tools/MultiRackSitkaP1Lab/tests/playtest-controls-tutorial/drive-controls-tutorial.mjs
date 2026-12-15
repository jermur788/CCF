// Playtest controls & tutorial repairs (2026-12-14): Chromium smoke over CDP (tests/tutorial-flow-fix/harness.mjs).
// Build the Release UI first. Usage:
//   CCF_ANGLE=gl node tests/playtest-controls-tutorial/drive-controls-tutorial.mjs <external-evidence-dir> [1280x720] [1920x1080]
// Part A, Woodland Builder mixed stand: a first click on a beech / oak outside the active rack keeps the camera; a real middle
// click (with wheel and pointer jitter) toggles the Stand Inspection on the tree and from open ground; T fits the footprint;
// repeated Inspect presses frame identically from angled and overhead views and close back exactly; context-aware right
// click; Tab visits only unmarked candidates of the active rack. Part B, guided Scenario 1: the first-Crop-Tree step refuses a
// Rack 2 Crop Tree (C, right-click and the button) with the exact notice. Steps 10-13 run in tests/tutorial-stage1-ladder.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { chromiumVersion, makeScratch, pause, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { TUTORIAL_STORAGE_KEY } from '../shared/tutorial-opening.mjs';

process.env.CCF_ANGLE ??= 'gl';
const [directory, ...requested] = process.argv.slice(2);
assert.ok(directory, 'provide an external directory for screenshots and browser logs');
const output = resolve(directory);
const sizes = requested.length ? requested : ['1280x720', '1920x1080'];
const json = JSON.stringify;
const store = (e) => `import('./multi/store.js').then(m => { const s = m.state; return ${e}; })`;
const diag = (e) => `import('./multi/map/view25d/adapter.js').then(m => { const d = m.getActiveView25dDiagnostics(); return ${e}; })`;
const shown = (selector) => `document.querySelector(${json(selector)})?.checkVisibility()`;
const stepIs = (id) => `document.querySelector('[data-tutorial-step]')?.dataset.tutorialStep === ${json(id)}`;
const NOTICE = 'For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order.';

const camera = (p) => p.js(diag('(({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }) => ({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }))(d.camera)'));
const settled = (p) => p.wait(diag('!d.camera.snap.animating && (!d.cropInspection || !d.cropInspection.active || (d.cropInspection.phase === "open" && !d.cropInspection.flying))'), 'camera settled', 30000);

async function key(p, name, shift = false) {
  const code = name === ' ' ? 'Space' : name.length > 1 ? name : /^\d$/.test(name) ? 'Digit' + name : 'Key' + name.toUpperCase();
  const vk = { Tab: 9, Escape: 27, ' ': 32 }[name] ?? name.toUpperCase().charCodeAt(0);
  const event = { key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
  await p.cdp.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
  await p.cdp.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
  await pause(60);
}

// A real mouse click with the given button; jitter moves the pointer (and rolls the wheel) between press and release.
async function click(p, button, point, jitter = null) {
  const held = { left: 1, right: 2, middle: 4 }[button];
  await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y, button: 'none', buttons: 0 });
  await p.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button, buttons: held, clickCount: 1 });
  let end = point;
  if (jitter) {
    if (jitter.wheel) await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: point.x, y: point.y, deltaX: 0, deltaY: jitter.wheel, buttons: held });
    end = { x: point.x + jitter.dx, y: point.y + jitter.dy };
    await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: end.x, y: end.y, button, buttons: held });
  }
  await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: end.x, y: end.y, button, buttons: 0, clickCount: 1 });
  await pause(160);
}

async function layout(p) {
  const dims = await p.js('[innerWidth, innerHeight, document.documentElement.scrollWidth, document.body.scrollWidth, scrollX]');
  assert.deepEqual(dims, [p.width, p.height, p.width, p.width, 0]);
}

async function overlays(p, selector) {
  await p.click('#overlays-toggle');
  await p.click(selector);
  await p.click('#overlays-close');
}

// The client point of a tree's lower crown, when it is on the uncovered part of the canvas.
async function treePoint(p, rec) {
  const [x, , z] = rec.trunkTranslation;
  return p.js(`(() => { return import('./multi/map/view25d/adapter.js').then(m => {
    const d = m.getActiveView25dDiagnostics();
    const c = d.projectWorldToClient(${x}, ${Math.min(6, rec.dims.heightM * 0.45)}, ${-z});
    const canvas = document.querySelector('#view25d-host canvas');
    return c && document.elementFromPoint(c.clientX, c.clientY) === canvas ? { x: Math.round(c.clientX), y: Math.round(c.clientY) } : null;
  }); })()`);
}

// Open ground: a canvas point whose hit test finds no tree (scanning the uncovered map area).
async function groundPoint(p) {
  return p.js(`import('./multi/map/view25d/adapter.js').then(m => {
    const canvas = document.querySelector('#view25d-host canvas');
    const r = canvas.getBoundingClientRect();
    for (let y = r.top + 140; y < r.bottom - 120; y += 23) for (let x = r.left + 120; x < r.left + r.width * 0.55; x += 29) {
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const hit = m.getActiveView25dDiagnostics().hitTestClientPoint(x, y);
      if (hit && hit.hitKind === 'tree') continue;
      return { x: Math.round(x), y: Math.round(y) };
    }
    return null;
  })`);
}

async function builder(p, pass, shot) {
  await p.wait("document.getElementById('intro-screen').open", 'opening introduction');
  for (let i = 0; i < 3; i++) await p.click(`[data-intro-page="${i}"] [data-intro-next]`);
  await p.click('[data-intro-page="3"] [data-intro-begin]');
  await p.click('#start-controls');
  await p.wait(diag('Boolean(d?.mounted && d.camera)'), 'mounted stand', 90000);
  await p.click('#menu-open');
  await p.click('#woodland-open');
  await p.click('[data-d1-preset="mixed-showcase-3"]');
  await p.wait("document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled", 'Builder preview ready', 60000);
  await p.click('#demo1-create');
  await p.wait("!document.getElementById('demo1-builder').open || !document.getElementById('demo1-unsaved').hidden");
  if (await p.js(shown('#demo1-replace'))) await p.click('#demo1-replace');
  await p.wait("!document.getElementById('demo1-builder').open", 'Builder stand created', 60000);
  await p.wait(store('s.view && s.view.areas.length === 3 && !s.busy'), 'three-rack mixed stand', 60000);
  await pause(1500);
  const racks = await p.js(store('m.allAreas().map(a => a.areaId)'));
  const active = await p.js(store('s.areaId'));
  const recs = await p.js(diag('d.assetTreeSample(100000)'));
  assert.ok(recs.some((r) => r.speciesId === 'beech') && recs.some((r) => r.speciesId === 'sessile-oak'), 'mixed stand has beech and oak');

  // ---- A1 first click on a beech / oak outside the active rack keeps the camera --------------------------------------------
  for (let i = 0; i < 3; i++) await p.click('#zoom-in');
  for (const [species, label] of [['beech', 'beech'], ['sessile-oak', 'oak']]) {
    const current = await p.js(store('s.areaId'));
    const target = recs.find((r) => r.speciesId === species && r.areaId !== current && r.dims.heightM > 8);
    assert.ok(target, 'a ' + label + ' outside the active rack');
    const cam0 = await camera(p);
    const [tx, , tz] = target.trunkTranslation;
    await p.js(diag(`d.frameWorldPoint(${tx}, 0, ${-tz}, { polarDeg: ${cam0.polarAngleDeg}, azimuthDeg: ${cam0.azimuthAngleDeg}, zoom: ${cam0.zoom} })`));
    await pause(300);
    const before = await camera(p);
    const point = await until(() => treePoint(p, target), label + ' on screen', 5000);
    await click(p, 'left', point);
    await p.wait(store(`s.areaId === ${json(target.areaId)} && Boolean(m.selectedId()) && !s.busy`), label + ' rack selected', 20000);
    await pause(700);
    const after = await camera(p);
    assert.deepEqual(after, before, label + ': the camera did not move');
    assert.deepEqual(await p.js(diag('d.lastFocusArea')), { areaId: target.areaId, keepCamera: true, framed: false });
    pass(`A1 first click on a ${label} in ${target.areaId} (active was ${current}) keeps zoom ${after.zoom} and target ${after.target.join(',')}`);
  }
  await shot('a1-after-broadleaf-click');
  await layout(p);

  // ---- A2 a real middle click toggles the Stand Inspection, with wheel and pointer jitter -----------------------------------
  const clickedId = await p.js(store('m.selectedId()'));
  const clickedRec = recs.find((r) => r.treeId === clickedId);
  const working = await camera(p);
  const onTree = await until(() => treePoint(p, clickedRec), 'selected tree on screen', 5000);
  await click(p, 'middle', onTree, { wheel: 40, dx: 3, dy: -2 });
  await p.wait(store('s.standInspection.open'), 'middle click opened the inspection', 20000);
  await settled(p);
  assert.equal(await p.js(diag('d.cropInspection.active')), true);
  // The tree under the pointer is inspected (a nearer crown may cover the one aimed at) and becomes the selection.
  const request = await p.js(diag('d.middleInspect.lastRequest'));
  assert.equal(request.hit, 'tree');
  const selectedId = request.treeId;
  assert.equal(await p.js(store('s.standInspection.treeId')), selectedId);
  assert.equal(await p.js(store('m.selectedId()')), selectedId);
  assert.ok((await p.js(diag('d.middleInspect.lastTravelPx'))) > 3, 'the press drifted more than 3 px');
  const inspected = await camera(p);
  assert.ok(Math.abs(inspected.polarAngleDeg - 40) < 0.05, 'inspection tilt is 40 degrees');
  await shot('a2-middle-open');
  const ground = await groundPoint(p);
  assert.ok(ground, 'an uncovered canvas point');
  await click(p, 'middle', ground, { wheel: -40, dx: -2, dy: 2 });
  await p.wait(store('!s.standInspection.open'), 'middle click closed the inspection', 20000);
  assert.deepEqual(await camera(p), working, 'closing restored the exact working camera');
  pass('A2 a middle click with a wheel notch and 3 px of drift opens the inspection on the tree; a second one closes it to the exact camera');
  await click(p, 'middle', ground);
  await p.wait(store(`s.standInspection.open && s.standInspection.treeId === ${json(selectedId)}`), 'middle click on open ground inspects the selected tree', 20000);
  await settled(p);
  await key(p, 'i');
  await p.wait(store('!s.standInspection.open'), 'I closes it');
  assert.deepEqual(await camera(p), working);
  const outcome = await p.js(diag('d.middleInspect'));
  assert.equal(outcome.lastOutcome, 'requested');
  pass('A2 a middle click on open ground inspects the selected tree, and I closes it back to the same camera');

  // ---- A3 T: overhead fits the woodland footprint, about half the full-fit distance ---------------------------------------
  await key(p, 'r');
  await settled(p);
  const fit = await camera(p);
  assert.equal(fit.zoom, 1);
  await key(p, 't');
  await p.wait(diag('d.camera.overhead && !d.camera.snap.animating'), 'overhead settled', 20000);
  const top = await camera(p);
  assert.ok(top.polarAngleDeg < 1 && top.zoom > 1 && top.zoom <= 2, 'overhead zoom ' + top.zoom);
  const corners = await p.js(diag(`(() => {
    const recs = d.assetTreeSample(100000);
    const xs = recs.map(r => r.trunkTranslation[0]), zs = recs.map(r => -r.trunkTranslation[2]);
    const rect = document.querySelector('#view25d-host canvas').getBoundingClientRect();
    const pts = [[Math.min(...xs), Math.min(...zs)], [Math.min(...xs), Math.max(...zs)], [Math.max(...xs), Math.min(...zs)], [Math.max(...xs), Math.max(...zs)]]
      .map(([x, z]) => d.projectWorldToClient(x, 0, z));
    return { inside: pts.every(c => c.clientX >= rect.left && c.clientX <= rect.right && c.clientY >= rect.top && c.clientY <= rect.bottom),
      spanY: Math.max(...pts.map(c => c.clientY)) - Math.min(...pts.map(c => c.clientY)), height: rect.height };
  })()`));
  assert.ok(corners.inside, 'every tree of the stand stays inside the view');
  await shot('a3-overhead');
  pass(`A3 T: overhead zoom ${top.zoom} (full fit 1, distance x${(1 / top.zoom).toFixed(2)}); stand spans ${Math.round(corners.spanY)} of ${Math.round(corners.height)} px vertically, all inside`);

  // ---- A4 Inspect framing: identical from angled and overhead; exact restore each time ------------------------------------
  await key(p, 't');
  await p.wait(diag('!d.camera.overhead && !d.camera.snap.animating'), 'angled again', 20000);
  const angled = await camera(p);
  const openAndRead = async () => {
    await key(p, 'i');
    await p.wait(store('s.standInspection.open'), 'inspection open', 20000);
    await settled(p);
    return camera(p);
  };
  const closeAndRead = async () => {
    await key(p, 'i');
    await p.wait(store('!s.standInspection.open'), 'inspection closed', 20000);
    return camera(p);
  };
  const first = await openAndRead();
  assert.deepEqual(await closeAndRead(), angled);
  const second = await openAndRead();
  assert.deepEqual(second, first, 'the second Inspect press frames the same close-up');
  assert.deepEqual(await closeAndRead(), angled);
  await key(p, 't');
  await p.wait(diag('d.camera.overhead && !d.camera.snap.animating'), 'overhead settled', 20000);
  const overheadCam = await camera(p);
  const fromTop = await openAndRead();
  assert.deepEqual({ ...fromTop, overhead: false }, { ...first, overhead: false }, 'the same close-up from overhead');
  await shot('a4-inspect-from-overhead');
  assert.deepEqual(await closeAndRead(), overheadCam, 'closing returns to the exact overhead view');
  assert.equal(await p.js("document.getElementById('view25d-overhead').getAttribute('aria-pressed')"), 'true');
  pass(`A4 Inspect frames zoom ${first.zoom}, tilt ${first.polarAngleDeg}, target ${first.target.join(',')} every time (angled x2, overhead) and restores the exact view`);
  await key(p, 't');
  await p.wait(diag('!d.camera.overhead && !d.camera.snap.animating'), 'angled again', 20000);

  // ---- A5 / A6 Tab within the rack over unmarked candidates, and the context-aware right click ------------------------------
  const marked = (id) => store(`m.areaView(s.areaId).cropTreeIds.includes(${json(id)}) || m.isHabitatTree(s.areaId, ${json(id)})`);
  await overlays(p, '#cand-crop-toggle');
  await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidates read', 30000);
  await click(p, 'left', await groundPoint(p));
  const rack = await p.js(store('s.areaId'));
  const visited = [];
  for (let i = 0; i < 4; i++) {
    const was = await p.js(store('m.selectedId()'));
    await key(p, 'Tab');
    const now = await until(async () => { const id = await p.js(store('m.selectedId()')); return id && id !== was ? id : null; }, 'Tab moved', 15000);
    assert.equal(await p.js(store('s.areaId')), rack, 'Tab stays in the active rack');
    assert.equal(await p.js(marked(now)), false, 'Tab visits only unmarked candidates');
    visited.push(now);
  }
  const cropPick = visited.at(-1);
  await click(p, 'right', await groundPoint(p));
  await p.wait(store(`m.areaView(s.areaId).cropTreeIds.includes(${json(cropPick)}) && !s.busy`), 'right click marked a Crop Tree', 20000);
  await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidates re-read after the mark', 30000);
  await key(p, 'Tab');
  const afterMark = await until(async () => { const id = await p.js(store('m.selectedId()')); return id && id !== cropPick ? id : null; }, 'Tab moved on', 15000);
  assert.equal(await p.js(marked(afterMark)), false, 'the just-marked tree is skipped');
  pass(`A5 Tab visits unmarked Crop candidates of ${rack} only (${visited.join(', ')}, then ${afterMark}); right-click with Crop candidates marked ${cropPick}`);
  await overlays(p, '#cand-habitat-toggle');
  await p.wait(store('s.candidateFilter.habitat && s.candidates?.key === m.rootKey()'), 'habitat candidates', 30000);
  await click(p, 'left', await groundPoint(p));
  const hasHabitatCycle = await p.js(store(`m.state.candidates.habitat.filter(e => e.areaId === s.areaId).length`));
  if (hasHabitatCycle >= 2) {
    const was = await p.js(store('m.selectedId()'));
    await key(p, 'Tab');
    const habitatPick = await until(async () => { const id = await p.js(store('m.selectedId()')); return id && id !== was ? id : null; }, 'Tab to a Habitat candidate', 15000);
    await click(p, 'right', await groundPoint(p));
    await p.wait(store(`m.isHabitatTree(s.areaId, ${json(habitatPick)}) && !s.busy`), 'right click marked a Habitat Tree', 20000);
    assert.equal(await p.js(store(`m.areaView(s.areaId).cropTreeIds.includes(${json(habitatPick)})`)), false);
    pass(`A6 with Habitat candidates on, right-click marked ${habitatPick} as a Habitat Tree (not a Crop Tree)`);
  } else {
    pass(`A6 skipped in-browser Habitat right-click: only ${hasHabitatCycle} Habitat candidate(s) in ${rack} (unit-tested in W2-K13)`);
  }
  await layout(p);
  assert.deepEqual(p.problems(), []);
  pass('A zero page or console errors and no horizontal overflow');
}

async function guided(p, pass, shot) {
  await p.wait("document.getElementById('intro-screen').open", 'opening introduction');
  for (let i = 0; i < 3; i++) await p.click(`[data-intro-page="${i}"] [data-intro-next]`);
  await p.click('[data-intro-page="3"] [data-intro-begin]');
  await p.click('#start-guided');
  await p.wait(stepIs('crop'), 'first Crop Tree step', 60000);
  await p.wait(diag('Boolean(d?.mounted && d.camera)'), 'mounted stand', 90000);
  await p.wait(store('s.scenarioOneWoodland && s.view.areas.length === 2 && !s.busy'), 'two-rack starter', 40000);
  const [rack1, rack2] = await p.js(store('m.allAreas().map(a => a.areaId)'));
  assert.equal(await p.js("document.querySelector('[data-tutorial-step]').dataset.tutorialCropRack"), '1');
  const marks = () => p.js(store('s.view.areas.map(a => a.cropTreeIds.slice())'));
  const before = await marks();
  await overlays(p, '#cand-crop-toggle');
  await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidates read', 30000);
  await key(p, 'e');
  await p.wait(store(`s.areaId === ${json(rack2)}`), 'E focuses Rack 2');
  await p.js("document.getElementById('overlays-toggle').focus()");
  const was = await p.js(store('m.selectedId()'));
  await key(p, 'Tab');
  const pick = await until(async () => { const id = await p.js(store('m.selectedId()')); return id && id !== was ? id : null; }, 'Rack 2 candidate', 15000);
  assert.equal(await p.js(store('s.areaId')), rack2);
  const routes = [['C', () => key(p, 'c')], ['right-click', async () => click(p, 'right', await groundPoint(p))], ['button', () => p.click('#crop-button')]];
  for (const [route, act] of routes) {
    await p.js("document.getElementById('alert-dismiss')?.click()");
    await act();
    await p.wait(`document.getElementById('alert')?.textContent.includes(${json(NOTICE)})`, route + ' shows the notice', 10000);
    assert.equal(await p.js(`document.getElementById('alert').checkVisibility()`), true, route + ': the notice is on screen');
    await pause(400);
    assert.deepEqual(await marks(), before, route + ': no Crop Tree marked in Rack 2');
    assert.equal(await p.js(stepIs('crop')), true);
  }
  await layout(p);
  await shot('b-step-rack2-refused');
  pass(`B Scenario 1 refuses ${pick} in Rack 2 via C, right-click and the Crop Tree button with the exact notice`);
  await key(p, 'q');
  await p.wait(store(`s.areaId === ${json(rack1)}`), 'Q focuses Rack 1');
  await p.js("document.getElementById('overlays-toggle').focus()");
  const was1 = await p.js(store('m.selectedId()'));
  await key(p, 'Tab');
  const rack1Pick = await until(async () => { const id = await p.js(store('m.selectedId()')); return id && id !== was1 ? id : null; }, 'Rack 1 candidate', 15000);
  await key(p, 'c');
  await p.wait(store(`m.areaView(${json(rack1)}).cropTreeIds.includes(${json(rack1Pick)})`), 'Rack 1 Crop Tree marked', 20000);
  await p.wait(`!(${stepIs('crop')})`, 'the step moves on', 30000);
  assert.equal(await p.js("document.querySelector('[data-tutorial-step]').dataset.tutorialCropRack"), '1', 'later guarded steps keep the Rack 1 rule');
  pass(`B a Rack 1 Crop Tree (${rack1Pick}) is accepted and the lesson moves on`);
  assert.deepEqual(p.problems(), []);
  pass('B zero page or console errors and no horizontal overflow');
}

async function seedCrop(cdp) {
  const seed = { schemaVersion: 1, opening: 'guided', activeLessonId: null, simplifyOverride: false, lessons: {
    [LESSON.lessonId]: { completedStepIds: LESSON.steps.slice(0, LESSON.steps.findIndex((s) => s.id === 'crop')).map((s) => s.id),
      completed: false, activeStepId: 'crop', baselines: {}, thenSnapshot: null } } };
  const k = json(TUTORIAL_STORAGE_KEY);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (!localStorage.getItem(${k})) localStorage.setItem(${k}, ${json(json(seed))});` });
}

await mkdir(output, { recursive: true });
console.log(chromiumVersion());
let failures = 0;
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number);
  const scratch = await makeScratch();
  let passed = 0;
  let failed = 0;
  const pass = (m) => { passed++; console.log(`PASS [${size}] ${m}`); };
  try {
    const report = (ok, message, detail) => { if (ok) pass(message); else { failed++; console.error(`FAIL [${size}] ${message}`, detail); } };
    // One fresh server per part: the guided start must not meet the Builder part's unsaved woodland.
    await withServer(scratch, size + '-builder', async (url) => {
      const builderUrl = new URL(url);
      builderUrl.searchParams.set('unlock', 'builder');
      await withPage(scratch, width, height, size + '-builder', builderUrl.href,
        (p) => builder(p, pass, (name) => p.shot(join(output, size + '-' + name + '.png'))), output, { webgl: true });
    }, report);
    await withServer(scratch, size + '-guided', (url) => withPage(scratch, width, height, size + '-guided', url,
      (p) => guided(p, pass, (name) => p.shot(join(output, size + '-' + name + '.png'))), output, { webgl: true, beforeNavigate: seedCrop }), report);
  } catch (error) {
    failed++;
    console.error(`FAIL [${size}] ${error.stack || error}`);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  failures += failed;
  console.log(`${size}: ${passed} passed, ${failed} failed`);
}
process.exitCode = failures ? 1 : 0;
