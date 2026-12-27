// Opening the 2.5D woodland (2026-12-26): what is read before the first draw, and what happens when the stand changes, the
// player gives a camera command, the view is closed or a model pack fails at an awkward moment. Runs under plain node on the
// recording renderer of view25d-host.mjs: every claim about what is shown is about what a draw was really given.
//   node tests/perf-2d-cold-load-20261226/view25d-opening.test.mjs
// - a Sitka stand opens without the 19 MB stand-in models, and is drawn whole before its cover comes off;
// - a stand that changes while the first build has paused (to let input through) is the one drawn, even with other species;
// - a rack, fit or zoom chosen during a pause gives the same view as one chosen after the opening, then and later;
// - another woodland that arrives with a request to fit it during a pause is framed as if it had been opened normally;
// - the view from before a 3D walk is the first one shown, whatever else arrives, unless the player chooses another after it;
// - a view closed during a pause draws nothing more, and opens again;
// - when the Sitka display forms cannot be read, the stand-in models are read and drawn, and the forms take over on a retry.
import assert from 'node:assert/strict';
import { openPage, treesMissing, turns, until } from './view25d-host.mjs';
import { standFrames } from './view25d-frames.mjs';

let passed = 0;
const ok = (value, message, detail) => {
  assert.ok(value, message + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  passed += 1;
  console.log('PASS ' + message);
};
const { sitka, everything } = standFrames();
const shown = (page) => page.draws().length > 0 && !page.covered();
const opened = (page, what = 'opening') => until(() => shown(page), what);
// The cover may come off only when the last draw under it was the stand asked for, with every tree in it.
const revealFault = (page, frame) => {
  const draws = page.reveals();
  if (!draws.length) return 'never uncovered';
  if (draws.some((draw) => !draw)) return 'uncovered without a draw';
  const last = draws.at(-1);
  if (last.frame !== frame) return 'uncovered on a draw of another stand';
  const lacking = draws.flatMap((draw) => treesMissing(draw.frame, draw)).concat(treesMissing(frame, last));
  const bare = page.draws().filter((draw) => !draw.covered).flatMap((draw) => treesMissing(draw.frame, draw));
  return lacking.length ? 'uncovered without ' + lacking : bare.length ? 'shown without ' + bare : null;
};
const species = (draw) => Object.keys(draw.trees).sort().join();

// ---- 1. The plain opening ---------------------------------------------------------------------------------------------------
let calls = 0;
{
  const page = await openPage(sitka, { onCompile: (n) => { calls = n; } });
  await opened(page);
  ok(revealFault(page, sitka) === null, 'a Sitka stand is drawn whole before its cover comes off', revealFault(page, sitka));
  ok(page.lastDraw().parts.some((p) => p.startsWith('asset-tree:sitka-spruce:form:')), 'with its display forms');
  const { asked } = page.events.find((e) => e.kind === 'reveal');
  ok(!asked.includes('sitka-spruce') && !asked.includes('pine'), 'without reading models it does not draw', asked);
  ok(new Set(asked).size === asked.length, 'each pack is read once');
  ok(calls > 0, 'the first build asks for shaders', { calls });
  page.close();
}

// ---- 2. The stand changes during each pause of the first build ----------------------------------------------------------------
for (let at = 1; at <= calls; at++) {
  const page = await openPage(sitka, { onCompile: (n) => { if (n === at) page.show(everything); } });
  await until(() => page.frame === everything && shown(page), 'changed stand');
  ok(revealFault(page, everything) === null, `a stand that arrives after shader request ${at} is drawn whole before the cover comes off`, revealFault(page, everything));
  ok(species(page.reveals().at(-1)) === 'beech,built-in shape,scots-pine,sessile-oak,sitka-spruce', 'with every species', species(page.reveals().at(-1)));
  page.close();
}
{
  // Same species, other trees: nothing has to be read, so only the draw itself can bring them in.
  const smaller = { ...sitka, structuralRevision: 'one rack', visibleAreas: sitka.visibleAreas.slice(0, 1) };
  for (let at = 1; at <= calls; at++) {
    const page = await openPage(smaller, { onCompile: (n) => { if (n === at) page.show(sitka); } });
    await until(() => page.frame === sitka && shown(page), 'changed racks');
    ok(revealFault(page, sitka) === null, `racks that arrive after shader request ${at} are drawn before the cover comes off`, revealFault(page, sitka));
    page.close();
  }
}

// ---- 3. Camera commands during each pause -------------------------------------------------------------------------------------
{
  const zoom = (page) => page.view.setCamera({ kind: 'zoom', step: 1 });
  const rack = (page) => page.view.focusArea('MA-B', { redraw: false });
  const commands = { 'choosing a rack': rack, 'choosing a rack, then zooming': (page) => { rack(page); zoom(page); }, zooming: zoom, 'fitting the view': (page) => page.view.setCamera({ kind: 'fit' }) };
  const view = (page) => { const { zoom: z, centre } = page.view.getCameraState(); return JSON.stringify([z, centre]); };
  // The view at once, and after the player has moved it and the stand is built again (the next year).
  const views = async (page) => {
    await turns(3);
    const first = view(page);
    page.view.setCamera({ kind: 'pan', east: 1, south: 0 });
    const moved = view(page);
    page.show({ ...sitka, structuralRevision: 'next year' });
    await turns(3);
    return [first, moved, view(page)];
  };
  for (const [name, command] of Object.entries(commands)) {
    const after = await openPage(sitka);
    await opened(after);
    command(after);
    const want = await views(after);
    after.close();
    assert.equal(want[2], want[1], 'a rebuild leaves the camera alone');
    const got = [];
    for (let at = 1; at <= calls; at++) {
      const page = await openPage(sitka, { onCompile: (n) => { if (n === at) command(page); } });
      await opened(page);
      got.push(await views(page));
      page.close();
    }
    ok(got.every((g) => g.join() === want.join()), `${name} during any pause gives the same view as afterwards, and it stays`, { want, got });
  }
}

// A new woodland of another size arrives during each pause, and the page asks for it to be fitted, as main.js does. The camera of
// the draw that is uncovered must be the one of a normal opening. The old stand is one 40 x 20 m rack, the new one 80 x 80 m.
{
  const old = { ...sitka, structuralRevision: 'small woodland', visibleAreas: sitka.visibleAreas.slice(0, 1) };
  const larger = (f) => {
    const visibleAreas = f.visibleAreas.map((a) => ({ ...a, polygon: a.polygon.map(({ xm, zm }) => ({ xm, zm: zm * 4 })), extent: { ...a.extent, sideM: 80 } }));
    return { ...f, structuralRevision: 'large ' + f.structuralRevision, visibleAreas, activeArea: visibleAreas[0] };
  };
  const zoom = (page) => page.view.setCamera({ kind: 'zoom', step: 1 });
  const arrive = (page, woodland) => { page.show(woodland); page.view.setCamera({ kind: 'fit' }); };
  const rackB = (page) => page.view.focusArea('MA-B', { redraw: false });
  // [name, what happens in the pause before the woodland arrives, and after]
  const cases = [['', () => {}, () => {}], [', after a zoom on the old one', zoom, () => {}], [', then a zoom', () => {}, zoom], [', then a rack only it has', () => {}, rackB]];
  const opening = async (stand, options) => {
    const page = await openPage(stand, options);
    await opened(page);
    return page;
  };
  const oldPage = await opening(old);
  const oldFraming = oldPage.reveals().at(-1).framing;
  oldPage.close();
  for (const [models, stand] of [['are loaded', larger(sitka)], ['are not loaded yet', larger(everything)]]) for (const [name, before, after] of cases) {
    const normal = await opening(stand);
    if (after !== cases[0][2]) after(normal);
    normal.show({ ...stand });
    const want = normal.lastDraw().framing;
    normal.close();
    assert.ok(want[0] > oldFraming[0] * 1.3 && want[3] < oldFraming[3] - 20, 'the two woodlands are framed very differently ' + JSON.stringify([oldFraming, want]));
    const got = [], faults = [];
    for (let at = 1; at <= calls; at++) {
      const page = await openPage(old, { onCompile: (n) => { if (n === at) { before(page); arrive(page, stand); after(page); } } });
      await until(() => page.frame === stand && shown(page), 'new woodland');
      got.push(page.reveals()[0]?.framing);
      if (revealFault(page, stand)) faults.push(revealFault(page, stand));
      page.show({ ...stand, structuralRevision: 'next year' }); // the framing stays when the stand is built again
      got.push(page.lastDraw().framing);
      page.close();
    }
    ok(got.every((g) => g.join() === want.join()) && !faults.length, `a larger woodland whose models ${models} is framed as in a normal opening${name}`, { old: oldFraming, want, got, faults });
  }

  // A zoom while the new woodland still waits for its models under the cover is kept when they arrive.
  const page = await openPage(old, { hold: ['pine'], onCompile: (n) => { if (n === calls) arrive(page, larger(everything)); } });
  await until(() => page.draws().length > 0, 'drawn under the cover');
  const covered = page.covered();
  const before = page.lastDraw().framing;
  zoom(page);
  const zoomed = page.lastDraw().framing;
  page.release('pine');
  await opened(page);
  const last = page.reveals().at(-1).framing;
  ok(covered && zoomed[1] > before[1] && last.join() === zoomed.join(), 'a zoom made while its models are read is kept once', { before, zoomed, last });
  page.close();

  // Only a fit moves the camera: the same change without one, once the first build is made, leaves it alone.
  const still = await openPage(old, { onCompile: (n) => { if (n === calls) still.show(larger(sitka)); } });
  await opened(still);
  ok(still.reveals()[0].framing.slice(0, 2).join() === oldFraming.slice(0, 2).join(), 'racks that change without a fit leave the camera alone', { old: oldFraming, got: still.reveals()[0].framing });
  still.close();
}

// ---- 3b. The view from before a 3D walk, put back while the woodland opens (a page reloaded during the walk) ------------------------
{
  // Two views as a page saves them: angled near one edge, and straight down.
  const from = await openPage(sitka, { warm: true });
  await opened(from);
  from.diagnostics().frameWorldPoint(11, 8, 24, { zoom: 1.7, polarDeg: 44, azimuthDeg: 27 });
  const angled = from.view.walkView();
  from.view.setCamera({ kind: 'overhead', on: true });
  await until(() => !from.diagnostics().camera.snap.animating, 'overhead');
  const overhead = from.view.walkView();
  from.close();
  assert.ok(overhead.overhead && !angled.overhead && overhead.pose.polarRad < 0.01, 'two different views');

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const fit = (page) => page.view.setCamera({ kind: 'fit' });
  // Every draw, also those under the cover, must have the walk's camera; so must the view that stays.
  const cameraFault = (page, view) => {
    const wrong = page.draws().findIndex((d) => !same(d.camera, view));
    return wrong >= 0 ? `draw ${wrong + 1} has another camera` : same(page.view.walkView(), view) ? null : 'another camera at the end';
  };
  // The view is handed over before the build (0) or during any pause.
  const giveAt = Array.from({ length: calls + 1 }, (_, n) => n);
  for (const [name, view] of [['angled', angled], ['overhead', overhead]]) {
    const faults = [];
    for (const at of giveAt) for (const before of [null, fit]) {
      const give = (page) => { before?.(page); page.view.restoreWalkView(view); };
      const page = await openPage(sitka, { warm: true, onCompile: (n) => { if (n === at) give(page); } });
      if (!at) give(page);
      await opened(page);
      const fault = cameraFault(page, view) || revealFault(page, sitka) || (page.draws().length === 1 ? null : page.draws().length + ' draws');
      if (fault) faults.push([at, Boolean(before), fault]);
      page.close();
    }
    ok(!faults.length, `the ${name} view from before a walk is the only one shown, also after a fit`, faults);
  }

  // The stand changes as well, during each pause: other racks (models loaded), or other species (models not loaded yet).
  const racks = { ...sitka, structuralRevision: 'one rack', visibleAreas: sitka.visibleAreas.slice(0, 1) };
  for (const [models, start, next, hold] of [['are loaded', racks, sitka, []], ['are not loaded yet', sitka, everything, ['pine']]]) {
    const faults = [];
    let covered = 0, tried = 0;
    // The walk view comes before the build, in the same pause as the stand, or in the last pause.
    for (let at = 1; at <= calls; at++) for (const give of new Set([0, at, calls])) {
      tried++;
      const page = await openPage(start, { hold, warm: !hold.length, onCompile: (n) => {
        if (n === give) page.view.restoreWalkView(angled);
        if (n === at) page.show(next);
      } });
      if (!give) page.view.restoreWalkView(angled);
      if (hold.length) {
        // The changed stand waits for its pines: drawn under the cover, and not shown before they are there.
        await until(() => page.frame === next && page.requests.includes('pine') && page.draws().length > 0, 'waiting for models');
        await turns(3);
        if (page.covered() && !page.reveals().length) covered++;
        page.release('pine');
      }
      await until(() => page.frame === next && shown(page), 'changed stand');
      const fault = cameraFault(page, angled) || revealFault(page, next);
      if (fault) faults.push([give, at, fault]);
      page.close();
    }
    ok(!faults.length, `the view from before a walk is kept when a stand whose models ${models} arrives in any pause`, faults);
    if (hold.length) ok(covered === tried, 'and the cover stays on until those models are there', { covered, tried });
  }

  // What the player chooses after the walk view was handed over counts, as it does once the woodland is open.
  const zoom = (page) => page.view.setCamera({ kind: 'zoom', step: 1 });
  const rack = (page) => page.view.focusArea('MA-B', { redraw: false });
  const pan = (page) => page.view.setCamera({ kind: 'pan', east: 1, south: 0 });
  // Framing works out the angles anew, so the last digits may differ.
  const close = (a, b) => same(...[a, b].map((v) => JSON.parse(JSON.stringify(v ?? null, (_, n) => (typeof n === 'number' ? Number(n.toFixed(9)) : n)))));
  for (const [name, command] of Object.entries({ 'a zoom': zoom, 'a rack': rack, 'a rack, then a zoom': (p) => { rack(p); zoom(p); }, 'a step east': pan, 'Reset View': fit })) {
    const after = await openPage(sitka, { warm: true });
    await opened(after);
    after.view.restoreWalkView(angled);
    command(after);
    const want = after.view.walkView();
    after.close();
    assert.ok(!same(want, angled), name + ' moves the camera');
    const faults = [];
    for (let at = 1; at <= calls; at++) {
      const page = await openPage(sitka, { warm: true, onCompile: (n) => { if (n === at) { page.view.restoreWalkView(angled); command(page); } } });
      await opened(page);
      if (!close(page.reveals().at(-1)?.camera, want) || !close(page.view.walkView(), want)) faults.push([at, page.view.walkView(), want]);
      page.close();
    }
    ok(!faults.length, `${name} chosen after the walk view in any pause gives the same view as afterwards`, faults);
  }
}

// ---- 4. The view is closed during each pause, and opened again ------------------------------------------------------------------
for (let at = 1; at <= calls; at++) {
  let closedAt = null;
  const page = await openPage(sitka, { onCompile: (n) => { if (n === at) { page.view.destroy(); closedAt = page.events.length; } } });
  await until(() => closedAt !== null, 'closed');
  await turns(20);
  const quiet = page.events.length === closedAt;
  page.frame = everything;
  page.mount(everything);
  await until(() => page.draws().length > 0 && shown(page), 'opened again');
  ok(quiet && revealFault(page, everything) === null, `a view closed after shader request ${at} draws nothing more and opens again whole`, { quiet, fault: revealFault(page, everything) });
  page.close();
}

// Closed and opened at once: the first build must not go on with the second view's stand.
for (let at = 1; at <= calls; at++) {
  let again = 0;
  const page = await openPage(sitka, { onCompile: (n) => {
    if (n !== at) return;
    page.view.destroy();
    page.frame = everything;
    page.mount(everything);
    again = page.events.length;
  } });
  await until(() => again && page.events.slice(again).some((e) => e.kind === 'reveal'), 'opened again');
  await turns(20);
  const later = page.events.slice(again - 1);
  ok(revealFault(page, everything) === null && later.filter((e) => e.kind === 'reveal').length === 1 && later.filter((e) => e.kind === 'cover').length === 1,
    `a view closed and opened again after shader request ${at} is covered once, drawn whole and uncovered once`, { fault: revealFault(page, everything), kinds: later.map((e) => e.kind) });
  page.close();
}

// ---- 5. The Sitka display forms cannot be read --------------------------------------------------------------------------------
{
  const realError = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.map(String).join(' '));
  const fail = ['sitkaforms'];
  const page = await openPage(sitka, { fail });
  try {
    await opened(page);
    const first = page.lastDraw();
    ok(page.requests.includes('sitka-spruce') && !first.parts.some((p) => p.includes(':form:')) && treesMissing(sitka, first).length === 0,
      'the stand opens with the stand-in models', first.trees);
    ok(logged.some((line) => line.includes('Woodland pack unavailable: sitkaforms')), 'the failure is logged');
    fail.length = 0;
    page.retryNow();
    await until(() => page.lastDraw().parts.some((p) => p.startsWith('asset-tree:sitka-spruce:form:')), 'the display forms take over');
    ok(revealFault(page, sitka) === null, 'the display forms take over once they can be read, and no tree is missing in between', revealFault(page, sitka));
  } finally {
    console.error = realError;
    page.close();
  }
}

console.log(`VIEW25D-OPENING PASS: ${passed} assertions`);
