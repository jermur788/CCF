#!/usr/bin/env node
// U30 — Wave 2 Repair 2 (F-08): stand scene rebuilds reuse the mount's ground, line and competitor-badge materials.
// Before the repair every buildStandScene() made new forest-floor, rack border / grid, MG line and badge materials and the
// old build's dispose() released them first. Releasing a material lets Three.js delete its WebGL program once nothing else
// uses it, so the next draw recompiled and relinked the shader (65 s busy under SwiftShader after a Habitat Fell confirm).
// Deterministic Node assertions:
// - two consecutive builds of the same frame (the adapter's dispose-then-rebuild order) draw with the SAME ground, rack border,
//   rack grid, MG line and competitor-badge material instances, and none of them is disposed between the rebuilds;
// - a different frame (another selection, then back) still reuses them, and build disposal never touches them;
// - per-build geometry is still released by the build (the rebuild may remake geometry);
// - the visible look is kept: solid (LineBasicMaterial) rack border, no dashed outer ring on the rack border, same colours;
// - mount teardown (primitives.dispose) releases every shared material exactly once;
// - a primitives object without the cache (a bare stub) still gets per-build materials that the build releases.
import assert from 'node:assert/strict';
import { buildStandScene, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// Fake 2D canvas for the badge atlas (no DOM in Node).
const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });

const id = (area, n) => area + '-' + String(n).padStart(4, '0');
function rack(areaId, minXM) {
  const items = [];
  for (let i = 0; i < 12; i++) {
    const xM = minXM + 8 + (i % 4) * 6, zM = 8 + Math.floor(i / 4) * 6;
    items.push({ treeId: id(areaId, i + 1), u: xM - minXM, v: zM, xM, zM, elevationM: 0, dbhCm: 26 + i, heightM: 16 + (i % 5) * 0.8, crownBaseM: 6,
      radiusM: 2.4, status: i === 6 ? 'PendingFell' : 'Living', speciesId: i % 3 === 0 ? 'sessile-oak' : 'sitka-spruce', isCrop: i === 5 || i === 2,
      standsAsSnag: false, decayStageIndex: -1 });
  }
  return { areaId, extent: { minXM, minZM: 0, sideM: 40 },
    polygon: [{ xm: minXM, zm: 0 }, { xm: minXM + 40, zm: 0 }, { xm: minXM + 40, zm: 40 }, { xm: minXM, zm: 40 }], groundElevations: [], planted: [], items };
}
// Two racks drawn (focused + neighbour), as in the Wave 2 all-racks view.
const areas = [rack('MA-B', 0), rack('MA-C', 40)];
const topFive = [id('MA-B', 10), id('MA-B', 2), id('MA-B', 7), id('MA-B', 11), id('MA-B', 1)];
const frameOf = (sel, five) => ({ areaId: 'MA-B', mapMode: 'tree', draftIds: [id('MA-B', 2)], visibleAreas: areas,
  selection: sel ? { kind: 'tree', areaId: 'MA-B', id: sel } : { kind: 'none' },
  competition: sel && five ? { targetTreeId: sel, topFive: five.map((treeId) => ({ treeId, blockedReason: null })) } : null });

// The materials of the families F-08 names, found by their drawn objects.
function sceneMaterialsOf(build) {
  const out = { ground: new Set(), border: new Set(), grid: new Set(), lines: new Set(), badge: new Set() };
  build.rootGroup.traverse((o) => {
    if (!o.material) return;
    if (o.isMesh && o.userData && o.userData.hitKind === 'ground') out.ground.add(o.material);
    else if (o.isMesh && o.userData && o.userData.role === 'ground-relief') out.ground.add(o.material);
    else if (o.isLineLoop && /^rack-border:/.test(o.name)) out.border.add(o.material);
    else if (o.isLineSegments && !o.name) out.grid.add(o.material);
    else if (o.isLineSegments && /^mg-/.test(o.name)) out.lines.add(o.material);
    else if (o.name === 'competitor-badges') out.badge.add(o.material);
  });
  return out;
}
const all = (m) => [...m.ground, ...m.border, ...m.grid, ...m.lines, ...m.badge];
const disposeCount = new Map();
const watch = (list) => { for (const r of list) if (!disposeCount.has(r)) { disposeCount.set(r, 0); r.addEventListener('dispose', () => disposeCount.set(r, disposeCount.get(r) + 1)); } };
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

{
  const mount = createSharedPrimitives();
  const primitives = Object.create(mount, { badgeCanvasFactory: { value: fakeCanvas } });
  const sel = id('MA-B', 6);

  // Build 1, then the adapter's order: dispose the old build, then build again.
  const b1 = buildStandScene(frameOf(sel, topFive), primitives);
  const m1 = sceneMaterialsOf(b1);
  ok(m1.ground.size >= 2 && m1.border.size === 2 && m1.grid.size >= 1 && m1.lines.size >= 1 && m1.badge.size === 1,
    `build 1 draws every F-08 family: ${m1.ground.size} ground, ${m1.border.size} rack border (focused + neighbour), ${m1.grid.size} grid, ${m1.lines.size} MG line, ${m1.badge.size} badge material(s)`);
  watch(all(m1));
  const keyedAfterBuild1 = typeof mount.sceneMaterialStats === 'function' ? mount.sceneMaterialStats().count : -1; // absent before the repair
  const geos1 = [];
  b1.rootGroup.traverse((o) => { if ((o.isLineLoop || (o.isMesh && o.userData && o.userData.hitKind === 'ground')) && o.geometry) geos1.push(o.geometry); });
  watch(geos1);
  b1.dispose();
  ok(all(m1).every((m) => disposeCount.get(m) === 0), 'disposing build 1 releases none of the ground, border, grid, line or badge materials (their programs stay compiled)');
  ok(geos1.length >= 4 && geos1.every((g) => disposeCount.get(g) === 1), `build 1's own geometry is still released exactly once (${geos1.length} ground / border geometries)`);

  const b2 = buildStandScene(frameOf(sel, topFive), primitives);
  const m2 = sceneMaterialsOf(b2);
  for (const k of Object.keys(m1)) ok(sameSet(m1[k], m2[k]), `rebuild of the same frame reuses the same ${k} material instance(s) (${m2[k].size})`);
  ok(all(m2).every((m) => disposeCount.get(m) === 0), 'no reused material was disposed between the two rebuilds');

  // Look kept: solid border (no dashed outer ring), unchanged colours / opacity.
  const borders = [...m2.border];
  const focusedBorder = borders.find((m) => m.name === 'mg-rack-border-active');
  const neighbourBorder = borders.find((m) => m.name === 'mg-rack-border');
  ok(borders.every((m) => m.type === 'LineBasicMaterial' && !m.isLineDashedMaterial) && focusedBorder && neighbourBorder &&
    focusedBorder.color.getHex() === 0xe6eef4 && focusedBorder.opacity === 0.7 && neighbourBorder.color.getHex() === 0xa9bccb && neighbourBorder.opacity === 0.38,
    'rack borders stay solid lines with their focused / neighbour colours and opacities (no dashed ring)');
  // The floor colour of each rack's drawn ground mesh: the focused rack (MA-B) brighter than the dimmed neighbour (MA-C).
  const floorOf = (areaId) => { let m = null; b2.rootGroup.traverse((o) => { if (o.isMesh && o.userData && o.userData.hitKind === 'ground' && o.userData.areaId === areaId) m = o.material; }); return m; };
  const fB = floorOf('MA-B'), fC = floorOf('MA-C');
  ok(fB && fC && fB !== fC && fB.color.r > fC.color.r && fB.color.g > fC.color.g && fB.color.b > fC.color.b,
    'the focused rack floor keeps its own brighter material and the neighbour floor stays slightly dimmed');

  // Another selection, then back: still the same materials; dispose of each build never touches them.
  b2.dispose();
  const b3 = buildStandScene(frameOf(null, null), primitives);
  const m3 = sceneMaterialsOf(b3);
  ok(sameSet(m1.ground, m3.ground) && sameSet(m1.border, m3.border) && sameSet(m1.grid, m3.grid) && m3.badge.size === 0,
    'a deselect rebuild reuses the ground, border and grid materials (no badges drawn)');
  b3.dispose();
  const b4 = buildStandScene(frameOf(sel, topFive), primitives);
  const m4 = sceneMaterialsOf(b4);
  ok(sameSet(m1.badge, m4.badge) && sameSet(m1.lines, m4.lines), 'reselecting draws the badges and MG lines with the same mount materials again');
  b4.dispose();
  ok(all(m1).every((m) => disposeCount.get(m) === 0), 'after four builds and four build disposals no shared material has been disposed');
  const stats = mount.sceneMaterialStats();
  // Keyed: the drawn ones plus line materials asked for by marks with no points this time (never drawn, nothing compiled).
  ok(stats.count === keyedAfterBuild1 && stats.count >= m1.ground.size + m1.border.size + m1.grid.size + m1.lines.size && stats.competitorBadge,
    `the mount's material set does not grow with rebuilds (${stats.count} keyed + the badge material after build 1 and after build 4)`);

  // Mount teardown releases every shared material exactly once (and a second teardown does nothing).
  mount.dispose();
  mount.dispose();
  ok(all(m1).every((m) => disposeCount.get(m) === 1) && mount.sceneMaterialStats().count === 0,
    'mount teardown releases every shared ground, border, grid, line and badge material exactly once');
}

{
  // A primitives object without the cache (bare stub): per-build materials, released by the build as before.
  const mount = createSharedPrimitives();
  const stub = Object.create(mount, { sceneMaterial: { value: undefined }, competitorBadgeMaterial: { value: null }, badgeCanvasFactory: { value: fakeCanvas } });
  const sel = id('MA-B', 6);
  const s1 = buildStandScene(frameOf(sel, topFive), stub);
  const sm = sceneMaterialsOf(s1);
  watch(all(sm));
  s1.dispose();
  ok(all(sm).length >= 6 && all(sm).every((m) => disposeCount.get(m) === 1), 'without the mount cache the build owns its materials and releases each exactly once');
  mount.dispose();
}

console.log(`SCENE-MATERIAL-REUSE PASS: ${passed} assertions`);
