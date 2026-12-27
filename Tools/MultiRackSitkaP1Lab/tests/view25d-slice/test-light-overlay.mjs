#!/usr/bin/env node
// U22 — Regeneration lens light overlay in the 2.5D view (task MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207, requirement 2.2).
// Deterministic Node assertions on the real buildStandScene:
//   - overlay 'light': one draped polygon per supplied area.overlayCells entry, at the supplied colour (sRGB '#rrggbb' -> the
//     same linear vertex colour Three uses everywhere) and the supplied opacity as alpha, on the supplied polygon, lifted
//     LIGHT_OVERLAY_LIFT_M (0.031 m) above the vertex elevation / ground, above the moisture tints and drawn after them;
//   - unreadable cells are skipped and counted, never filled in; an empty payload draws nothing;
//   - every other lens overlay ('off', 'undergrowth', 'seedlings', none) draws no light mesh, even with light-like cells;
//   - diagnostics (management.light): cell count, skipped count, lift and one sample cell;
//   - the adapter's scene key includes frame.sceneRevision (which changes on a lens / overlay switch), so the build is redone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const G = await import(join(dir, 'geometry.js'));
const { Color } = await import(join(dir, 'vendor/three.module.min.js'));
const primitives = G.createSharedPrimitives();

// Engine-shaped light cells: 2.5 m squares with u/v/xm/zm vertices (and per-vertex elevation on some), colour / opacity text
// exactly as main.js copies them from lightPaint (opacity is a string there).
const cell = (column, row, colour, opacity, lightIndex, elevationM) => {
  const x0 = column * 2.5, z0 = row * 2.5;
  const v = (xm, zm) => (Number.isFinite(elevationM) ? { u: xm, v: zm, xm, zm, elevationM } : { u: xm, v: zm, xm, zm });
  return Object.freeze({ column, row, lightIndex, colour, opacity, polygon: Object.freeze([v(x0, z0), v(x0 + 2.5, z0), v(x0 + 2.5, z0 + 2.5), v(x0, z0 + 2.5)]) });
};
const CELLS = [
  cell(1, 1, '#2b3a67', '0.1200', 0.15, 0.5), // low light
  cell(2, 1, '#6a8f4e', '0.2600', 0.45, 0.5), // moderate
  cell(3, 4, '#f2d35b', '0.4200', 0.9), // high, no per-vertex elevation (ground fit)
];
const area = (overlayCells, extra) => ({ areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 30 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 30, zm: 0 }, { xm: 30, zm: 30 }, { xm: 0, zm: 30 }], groundElevations: [], planted: [], deadwoodLogs: [],
  items: [], overlayCells, ...(extra || {}) });
const frameOf = (overlay, overlayCells, extra) => ({ areaId: 'MA-R', overlay, selection: null, draftIds: [], mapMode: 'tree', sceneRevision: 7,
  visibleAreas: [area(overlayCells, extra)] });
const lightMeshes = (built) => { const out = []; built.rootGroup.traverse((o) => { if (o.name === 'mg-light') out.push(o); }); return out; };
const named = (built, name) => { let m = null; built.rootGroup.traverse((o) => { if (o.name === name) m = o; }); return m; };

// ---- 1. Light lens: exact supplied cells -------------------------------------------------------------------------------------
{
  const built = G.buildStandScene(frameOf('light', CELLS), primitives);
  const meshes = lightMeshes(built);
  ok(meshes.length === 1 && meshes[0].material.name === 'mg-light' && meshes[0].material.vertexColors && meshes[0].material.transparent &&
    meshes[0].material.depthWrite === false, "overlay 'light': one draped mg-light mesh (vertex RGBA, transparent, no depth write)");
  const geo = meshes[0].geometry;
  const pos = geo.getAttribute('position'), col = geo.getAttribute('color');
  const perCell = CELLS.map((c) => (c.polygon.length - 2) * 3);
  ok(pos.count === perCell.reduce((a, b) => a + b, 0) && col.itemSize === 4,
    `one draped polygon per supplied cell: ${pos.count} vertices = ${perCell.join(' + ')} (fan triangles of ${CELLS.length} quads)`);
  let k = 0;
  let colourOk = true, opacityOk = true, placeOk = true, liftOk = true;
  for (let c = 0; c < CELLS.length; c++) {
    const want = new Color(CELLS[c].colour);
    const xs = CELLS[c].polygon.map((p) => p.xm), zs = CELLS[c].polygon.map((p) => -p.zm);
    for (let i = 0; i < perCell[c]; i++, k++) {
      if (Math.abs(col.getX(k) - want.r) > 1e-6 || Math.abs(col.getY(k) - want.g) > 1e-6 || Math.abs(col.getZ(k) - want.b) > 1e-6) colourOk = false;
      if (Math.abs(col.getW(k) - Number(CELLS[c].opacity)) > 1e-6) opacityOk = false;
      if (!xs.some((x) => Math.abs(x - pos.getX(k)) < 1e-6) || !zs.some((z) => Math.abs(z - pos.getZ(k)) < 1e-6)) placeOk = false;
      if (Number.isFinite(CELLS[c].polygon[0].elevationM) && Math.abs(pos.getY(k) - (CELLS[c].polygon[0].elevationM + G.LIGHT_OVERLAY_LIFT_M)) > 1e-6) liftOk = false;
    }
  }
  ok(colourOk, 'every vertex carries its cell\'s supplied colour (sRGB hex -> the same linear colour as the moisture tints use)');
  ok(opacityOk, `every vertex alpha is the cell's supplied opacity (${CELLS.map((c) => c.opacity).join(', ')})`);
  ok(placeOk, 'every vertex lies on its supplied polygon corners (engine X, scene Z = -engine Z)');
  ok(liftOk && G.LIGHT_OVERLAY_LIFT_M >= 0.030 && G.LIGHT_OVERLAY_LIFT_M <= 0.032,
    `vertices sit ${G.LIGHT_OVERLAY_LIFT_M} m above the supplied vertex elevation (0.030-0.032 m band)`);
  const L = built.management.light;
  ok(L.overlay === true && L.cells === CELLS.length && L.skipped === 0 && L.liftM === G.LIGHT_OVERLAY_LIFT_M && L.sample &&
    L.sample.column === 1 && L.sample.row === 1 && L.sample.colour === '#2b3a67' && L.sample.opacity === 0.12 && L.sample.lightIndex === 0.15 && L.sample.vertices === 4,
    `diagnostics management.light: ${L.cells} cells, ${L.skipped} skipped, lift ${L.liftM}, sample ${JSON.stringify(L.sample)}`);
  built.dispose();
}

// ---- 2. Readable over soil moisture: lift and draw order above the moisture tints -----------------------------------------
{
  const moistureSite = { zones: [{ moistureClass: 'WetMovingAlluvial', minXM: 0, maxXM: 30, minZM: 0, maxZM: 15 }, { moistureClass: 'FreshMoistMineral', minXM: 0, maxXM: 30, minZM: 15, maxZM: 30 }] };
  const built = G.buildStandScene(frameOf('light', CELLS, { moistureSite, customMoistureCells: [{ xm: 7.5, zm: 10, sizeM: 2.5, moistureClass: 'StagnantPoorBog' }] }), primitives);
  const light = named(built, 'mg-light'), moist = named(built, 'mg-moisture');
  ok(light && moist && light.renderOrder > moist.renderOrder,
    `light (renderOrder ${light && light.renderOrder}) draws after the always-on moisture tint (renderOrder ${moist && moist.renderOrder})`);
  const mpos = moist.geometry.getAttribute('position');
  // Same ground-fit cell footprint (x 7.5-10, z 10-12.5; the third light cell, no per-vertex elevation) under both layers:
  // the light vertices sit strictly above the moisture vertices on the same sampled ground.
  let maxMoist = -Infinity;
  for (let i = 0; i < mpos.count; i++) if (mpos.getX(i) >= 7.5 && mpos.getX(i) <= 10 && -mpos.getZ(i) >= 10 && -mpos.getZ(i) <= 12.5) maxMoist = Math.max(maxMoist, mpos.getY(i));
  const lpos = light.geometry.getAttribute('position');
  let minLight = Infinity;
  for (let i = 12; i < 18; i++) minLight = Math.min(minLight, lpos.getY(i));
  ok(Number.isFinite(maxMoist) && minLight - maxMoist >= 0.010 && minLight - maxMoist < 0.02,
    `over the same cell the light layer is ${(minLight - maxMoist).toFixed(3)} m above the moisture tint (no z-fighting)`);
  built.dispose();
}

// ---- 3. Hidden for every other overlay; no fabricated cells -------------------------------------------------------------------
for (const overlay of ['off', 'undergrowth', 'seedlings', undefined]) {
  const built = G.buildStandScene(frameOf(overlay, CELLS), primitives);
  ok(lightMeshes(built).length === 0 && built.management.light.cells === 0 && built.management.light.overlay === false,
    `overlay ${JSON.stringify(overlay)}: no light mesh and 0 light cells, even though the area still carries light-shaped cells`);
  built.dispose();
}
{
  const empty = G.buildStandScene(frameOf('light', []), primitives);
  const none = G.buildStandScene(frameOf('light', undefined), primitives);
  ok(lightMeshes(empty).length === 0 && lightMeshes(none).length === 0 && empty.management.light.cells === 0 && none.management.light.cells === 0,
    "overlay 'light' with no supplied cells: nothing drawn (no fabricated cells)");
  empty.dispose();
  none.dispose();
}
{
  const bad = [cell(0, 0, 'red', '0.3', 0.5), cell(1, 0, '#112233', 'NaN', 0.5), cell(2, 0, '#112233', '0', 0), { column: 3, row: 0, colour: '#112233', opacity: '0.2', polygon: [] }, CELLS[1]];
  const built = G.buildStandScene(frameOf('light', bad), primitives);
  const L = built.management.light;
  ok(L.cells === 1 && L.skipped === 4 && lightMeshes(built)[0].geometry.getAttribute('position').count === 6,
    `unreadable colour / opacity / polygon cells are skipped and counted (${L.skipped}), never guessed; the valid cell is drawn`);
  ok(G.lightCellRgba({ colour: '#ffffff', opacity: 1 }).length === 4 && G.lightCellRgba({ colour: '#fff', opacity: 0.5 }) === null &&
    G.lightCellRgba({ colour: '#ffffff', opacity: 1.2 }) === null && G.lightCellRgba(null) === null,
    'lightCellRgba accepts only #rrggbb with an opacity in (0, 1]');
  built.dispose();
}

// ---- 4. Lens switch rebuilds (no stale polygons) ---------------------------------------------------------------------------------
{
  const adapterSrc = readFileSync(join(dir, 'adapter.js'), 'utf8');
  // The key is in two parts: a changed structural part rebuilds the scene, and a changed overlay part updates it in place. The
  // light layer is drawn with the ground, so switching it has to change the structural part.
  const body = (from, to) => adapterSrc.slice(adapterSrc.indexOf('function ' + from + '('), adapterSrc.indexOf('function ' + to + '('));
  const structuralKey = new Function('standPacks', 'broadleafFormKey', 'primitives', body('structuralSceneKey', 'overlaySceneKeyOf') + 'return structuralSceneKey;')(
    () => new Set(), () => '', { assets: { pendingPacks: new Set() }, hedgerow: {}, hedgebank: {} });
  const lit = { ...frameOf('light', CELLS), structuralRevision: 'same' };
  ok(structuralKey(lit) === structuralKey({ ...lit, sceneRevision: 99 }) && structuralKey(lit) !== structuralKey({ ...lit, overlay: 'off' }) &&
    structuralKey(lit) !== structuralKey({ ...lit, structuralRevision: 'next' }) &&
    structuralKey(frameOf('light', CELLS)) !== structuralKey({ ...frameOf('light', CELLS), sceneRevision: 99 }),
    'adapter: switching the light overlay, or new stand data, changes the key that rebuilds the scene');
  ok(/frame\.sceneRevision,/.test(body('overlaySceneKeyOf', 'fitSunToBounds')) &&
    /if \(!force && sKey === lastStructuralKey && currentBuild\) \{\n\s*if \(oKey === lastOverlayKey\) return;/.test(adapterSrc) &&
    /if \(currentBuild\) \{\n\s*scene\.remove\(currentBuild\.rootGroup\);\n\s*currentBuild\.dispose\(\);\n\s*currentBuild = null;\n\s*\}\n\n\s*currentBuild = buildStandScene\(frame, primitives\);/.test(adapterSrc),
    'adapter: any other lens switch changes frame.sceneRevision and updates the scene, and the old build is taken out and disposed before a rebuild');
  // A woodland-lens build after a light build on the same shared primitives carries no light mesh.
  const a = G.buildStandScene(frameOf('light', CELLS), primitives);
  a.dispose();
  const b = G.buildStandScene({ ...frameOf('off', CELLS), sceneRevision: 8 }, primitives);
  ok(lightMeshes(b).length === 0, 'Regeneration -> Woodland: the rebuilt scene has no stale light polygons');
  b.dispose();
}

primitives.dispose();
console.log(`LIGHT-OVERLAY PASS: ${passed} assertions`);
