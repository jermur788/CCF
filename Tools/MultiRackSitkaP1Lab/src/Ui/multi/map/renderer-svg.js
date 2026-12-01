// S0c provenance: map/renderer-svg.js [L3] — section(s) 8, 9, 11 from multi.js
import { announce } from '../api.js';
import { el, fixed, label, n3, plural, setAttributes, svg } from '../dom.js';
import { SAPLING_SYMBOL, SLATE, SPECIES_SYMBOL, SPOT_PREVIEW_RADIUS_M, ZOOMS, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaView, birchAlderEcology, blockedReason, byId, compactCellsFor, currentArea, currentJuvenile, currentLens, currentReport, deadwoodIsActive, deadwoodLifecycle, deadwoodOfTree, deadwoodStageIndex, draftOf, groundCell, hooks, itemOf, lightPaint, opacityText, pendingPlantings, pruneStatusOf, rackName, referenceIn, s4Area, sceneOf, scotsPineEcology, selectedId, speciesLabel, speciesOf, state, visibleLaneIds, worldFromMap } from '../store.js';
import { DEFAULT_ELEVATION_M, MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, createMapIntent, elevationOf } from './contract.js';
  // ---- the map: 1 SVG user unit = 1 metre; U east, V south ------------------------------------------------------------

  let lastMultiFrame = null;

  // Every woodland with two or more racks uses the same focused-rack-plus-neighbours frame; a one-rack woodland is the
  // focused rack on its own.
  function visibleAreasNow() {
    if (!state.view || allAreas().length < 2) return null;
    const ids = visibleLaneIds(allAreas(), state.areaId, state.singleLaneMode, window.innerWidth);
    const list = ids.map((id) => areaView(id)).filter(Boolean);
    return list.length > 0 ? list : null;
  }

  function multiLaneBounds(visAreas) {
    const pts = visAreas.flatMap((a) => a.polygon || []);
    const minX = Math.min(...pts.map((p) => p.xm));
    const maxX = Math.max(...pts.map((p) => p.xm));
    const minZ = Math.min(...pts.map((p) => p.zm));
    const maxZ = Math.max(...pts.map((p) => p.zm));
    return { minX, maxX, minZ, maxZ, w: Math.max(1, maxX - minX), h: Math.max(1, maxZ - minZ) };
  }

  function pointInPolygon(x, z, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if ((a.zm > z) !== (b.zm > z) && x < (b.xm - a.xm) * (z - a.zm) / (b.zm - a.zm) + a.xm) inside = !inside;
    }
    return inside;
  }

  function resolveMapPoint(svgX, svgY) {
    if (!lastMultiFrame) {
      return { area: currentArea(), u: svgX, v: svgY };
    }
    const worldX = svgX;
    const worldZ = lastMultiFrame.maxZ - svgY;
    // The rack whose real polygon holds the point wins (repair cycle 1, F2): irregular racks have overlapping bounding boxes, so
    // a bounding-box test alone could send a click on the right-hand rack to its neighbour. The box test stays as the fallback.
    const hit = lastMultiFrame.entries.find((e) => pointInPolygon(worldX, worldZ, e.area.polygon || [])) ||
      lastMultiFrame.entries.find((e) =>
      worldX >= e.minX - 1e-6 && worldX <= e.maxX + 1e-6 && worldZ >= e.minZ - 1e-6 && worldZ <= e.maxZ + 1e-6)
      || lastMultiFrame.entries.find((e) => e.area.areaId === state.areaId)
      || lastMultiFrame.entries[0];
    return { area: hit.area, u: svgX - hit.offX, v: svgY - hit.offY };
  }

  function fullBox(area) {
    const vis = visibleAreasNow();
    if (vis) {
      const b = multiLaneBounds(vis);
      return { x: b.minX - 3.6, y: -5.2, w: b.w + 7.2, h: b.h + 9.2 };
    }
    const side = area.extent.sideM;
    return { x: -3.4, y: -2.2, w: side + 6.0, h: side + 5.4 };
  }

  // The right-hand strip of the map pane that the rack content must never sit under (repair cycle 1, F2): the mini-map in the
  // bottom-right corner, and, while the full legend is open, the legend column above it. Returned as the space to keep free
  // on the right ("beside") or along the bottom ("above"); null when nothing is shown there.
  function rightStrip(pane, W, H) {
    const mm = byId('woodland-minimap');
    if (!mm || mm.hidden || !Number.isFinite(mm.offsetLeft) || !(mm.offsetWidth > 0)) return null;
    const legend = state.legendExpanded ? byId('legend-panel') : null;
    const legendLeft = legend && !legend.hidden && Number.isFinite(legend.offsetLeft) && legend.offsetWidth > 0 ? legend.offsetLeft : W;
    const left = Math.min(mm.offsetLeft, legendLeft);
    // With the legend open the strip runs the full height, so only "beside" applies.
    return { right: W - left + 10, bottom: legendLeft < W ? H : H - mm.offsetTop + 10 };
  }

  function mapFrame(area) {
    const full = fullBox(area);
    const pane = byId('map-pane');
    const dock = byId('map-dock');
    const W = Math.max(pane.clientWidth, 1);
    const H = Math.max(pane.clientHeight, 1);
    const dockRight = dock.offsetLeft + dock.offsetWidth + 10;
    const dockBottom = dock.offsetTop + dock.offsetHeight + 10;
    const strip = rightStrip(pane, W, H);
    // Try the dock beside / below the racks and the mini-map strip beside / above them; keep the largest fit.
    const options = [];
    for (const dockBeside of [true, false]) {
      for (const stripBeside of strip ? [true, false] : [true]) {
        const left = dockBeside ? dockRight : 0, top = dockBeside ? 0 : dockBottom;
        const right = strip && stripBeside ? strip.right : 0, bottom = strip && !stripBeside ? strip.bottom : 0;
        const fit = Math.min((W - left - right) / full.w, (H - top - bottom) / full.h);
        options.push({ fit, left, top, right, bottom });
      }
    }
    const best = options.reduce((a, b) => (b.fit > a.fit ? b : a));
    return { full, W, H, fit: Math.max(best.fit, 1e-3),
      reserveLeft: best.left, reserveTop: best.top, reserveRight: best.right, reserveBottom: best.bottom };
  }

  function viewAxis(centre, usable, reserve, start, length) {
    if (usable >= length - 1e-9) return { pos: start - reserve - (usable - length) / 2, back: false, forward: false };
    const lo = start - reserve;
    const hi = start + length - usable - reserve;
    const pos = Math.min(hi, Math.max(lo, centre - usable / 2 - reserve));
    return { pos, back: pos > lo + 1e-6, forward: pos < hi - 1e-6 };
  }

  // Repair cycle 2 (R2): the map viewport IS the free rectangle that mapFrame leaves beside the dock, the mini-map and the open
  // legend. The SVG (and the rank-button layer) is sized to that rectangle by applyViewport, so at Fit, at any zoom and after
  // any pan the map never paints under those overlays; anything outside the rectangle is clipped by the SVG viewport and is
  // brought into view with the pan controls (the pan limits still reach every edge of the racks shown).
  function viewBox(area) {
    const frame = mapFrame(area);
    const full = frame.full;
    const scale = frame.fit * state.zoom;
    const inset = { left: frame.reserveLeft, top: frame.reserveTop, right: frame.reserveRight, bottom: frame.reserveBottom };
    const pxW = Math.max(1, frame.W - inset.left - inset.right), pxH = Math.max(1, frame.H - inset.top - inset.bottom);
    const w = pxW / scale, h = pxH / scale;
    const centre = state.centre || { u: full.x + full.w / 2, v: full.y + full.h / 2 };
    const ax = viewAxis(centre.u, w, 0, full.x, full.w);
    const ay = viewAxis(centre.v, h, 0, full.y, full.h);
    return { x: ax.pos, y: ay.pos, w, h, scale, uw: w, uh: h, rl: 0, rt: 0, inset, pxW, pxH,
      west: ax.back, east: ax.forward, north: ay.back, south: ay.forward };
  }

  function usableCentre(box) { return { u: box.x + box.rl + box.uw / 2, v: box.y + box.rt + box.uh / 2 }; }

  // Places the map SVG and the rank-button layer on the viewport rectangle of the box (pane pixels). The DOM stand-in used by
  // the smoke tests has no style or layout, so nothing is changed there.
  function applyViewport(box) {
    const { left, top } = box.inset;
    if (![left, top, box.pxW, box.pxH].every(Number.isFinite)) return;
    for (const id of ['map', 'rank-layer']) {
      const node = byId(id);
      if (!node || !node.style) continue;
      node.style.left = n3(left) + 'px';
      node.style.top = n3(top) + 'px';
      node.style.width = n3(box.pxW) + 'px';
      node.style.height = n3(box.pxH) + 'px';
      node.style.right = 'auto';
      node.style.bottom = 'auto';
    }
  }

  // Competition focus never scales or moves a crown (repair cycle 1, F7): the selected tree and its five competitors are
  // drawn at their engine centre and radius like every other crown; the competition readout lives in the panel, and the
  // map only highlights the six crowns (the others are dimmed) and adds rank buttons beside them.
  function focusItems(items, report) {
    return [report.targetTreeId, ...report.topFive.map((n) => n.treeId)].map((id) => items.get(id)).filter(Boolean);
  }

  const crownCache = new Map();
  // Crown layer bookkeeping (repair cycle 1, F1): the per-rack crown groups are kept between renders and only re-filled
  // when their crowns actually change, so camera-only steps (pan, zoom) leave every crown node attached.
  const crownLaneGroups = new Map();
  export const crownLayerStats = { fills: 0, cameraSteps: 0 };
  function sameChildren(host, nodes) {
    const kids = host.childNodes;
    if (kids.length !== nodes.length) return false;
    for (let i = 0; i < nodes.length; i++) if (kids[i] !== nodes[i]) return false;
    return true;
  }
  // Everything other than the camera that the crown layer and its marks depend on. A camera step reuses the last scene only
  // when every one of these is the very same value (same objects from the last read).
  let lastSceneFrame = null;
  function cameraSignature(visAreas) {
    return [state.view, state.scenes, state.ecology, state.stage4, state.standOverview, state.areaId, state.mapMode, state.lens,
      state.overlay, state.lock, currentReport(), selectedId(), referenceIn(state.areaId), draftOf(state.areaId).join(','),
      visAreas.map((a) => a.areaId).join(','), deadwoodLifecycle()];
  }
  function sameSignature(a, b) { return a.length === b.length && a.every((value, i) => value === b[i]); }
  function fillIfChanged(host, nodes) {
    if (sameChildren(host, nodes)) return false;
    host.replaceChildren(...nodes);
    crownLayerStats.fills += 1;
    return true;
  }

  function canopyHash(a, b, salt) {
    let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca77) ^ Math.imul(b ^ salt, 0xc2b2ae3d);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return (h ^ (h >>> 15)) >>> 0;
  }
  function canopySeed(id) {
    let seed = 7;
    for (const ch of String(id || 'legend')) seed = canopyHash(seed, ch.charCodeAt(0), 7);
    return seed;
  }
  function canopyRandom(seed, channel) { return (canopyHash(seed, channel, 2) & 0xffffff) / 16777216; }

  function groundNoise(x, y, cells, seed) {
    const fx = x * cells, fy = y * cells;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const smooth = (t) => t * t * (3 - 2 * t);
    const tx = smooth(fx - ix), ty = smooth(fy - iy);
    const at = (a, b) => (canopyHash(a % cells, b % cells, seed) & 0xffffff) / 16777216;
    const lerp = (a, b, t) => a + (b - a) * t;
    return lerp(lerp(at(ix, iy), at(ix + 1, iy), tx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), tx), ty);
  }

  // ---- art: crown sprites and Sheet v2 icons (CCF-2D-CROWNUI-20261130) --------------------------------------------------
  // The PNGs are embedded in the server and served on explicit routes under multi/art/. The page policy allows images only
  // from data: URLs, so each PNG is fetched once and turned into a data: URL. Every picture lives inside one <symbol>, so
  // the map, the legend and the Work Plan all <use> the same symbol: one identity per verb. Until a picture arrives (or if
  // it never does) the symbol keeps its hand-drawn vector fallback.
  const CROWN_VARIANTS = 3;
  const CROWN_SPECIES = Object.keys(SPECIES_SYMBOL);
  // [symbol id, art file, viewBox used when the page creates the symbol, image box inside that viewBox]
  const ICON_ART = [
    ['ccf-action-fell', 'icons/action-fell.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-prune', 'icons/action-prune.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-clear', 'icons/action-clear.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-plant', 'icons/action-plant.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-shelter', 'icons/action-shelter.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-shelter-expired', 'icons/action-shelter-expired.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-action-spot', 'icons/action-spot.png', '0 0 32 32', [0, 0, 32, 32]],
    ['ccf-shelter-active', 'icons/shelter-active.png', '-28 -28 56 56', [-28, -28, 56, 56]],
    ['ccf-shelter-expired', 'icons/shelter-expired.png', '-28 -28 56 56', [-28, -28, 56, 56]],
    ['ccf-natural-seedlings', 'icons/regen-cohort.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-young-tree', 'icons/young-tree.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-browse', 'icons/browse.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-undergrowth', 'icons/undergrowth.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-spot-patch', 'icons/spot-patch.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-selected-tree', 'icons/selected-tree.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-crop-tree', 'icons/crop-tree.png', '-24 -24 48 48', [-24, -24, 48, 48]],
    ['ccf-deadwood', 'icons/deadwood.png', '-24 -24 48 48', [-24, -24, 48, 48]],
  ];
  const artStatus = { requested: 0, ready: 0, failed: 0, files: {} };

  function crownSymbolId(speciesId, variant) { return 'ccf-crown-' + speciesId + '-' + variant; }
  // Stable per tree id: the same tree always gets the same picture, across re-render and reload.
  function crownVariant(treeId) { return 1 + (canopyHash(canopySeed(treeId), 37, 5) % CROWN_VARIANTS); }

  function ensureSymbol(defs, id, viewBox) {
    let symbol = document.getElementById(id);
    if (!symbol) {
      symbol = svg('symbol', { id, viewBox });
      defs.append(symbol);
    }
    return symbol;
  }

  function dataUrlOf(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('read failed'));
      reader.readAsDataURL(blob);
    });
  }

  async function loadArtInto(symbol, file, box) {
    artStatus.requested += 1;
    symbol.setAttribute('data-art', file);
    symbol.setAttribute('data-art-state', 'loading');
    try {
      const response = await fetch('multi/art/' + file, { credentials: 'same-origin' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const url = await dataUrlOf(await response.blob());
      if (!url.startsWith('data:image/png')) throw new Error('not a PNG');
      symbol.replaceChildren(svg('image', { href: url, x: box[0], y: box[1], width: box[2], height: box[3],
        preserveAspectRatio: 'xMidYMid meet' }));
      symbol.setAttribute('data-art-state', 'ready');
      artStatus.ready += 1;
      artStatus.files[file] = 'ready';
      if (symbol.id === 'ccf-young-tree') dressSaplings();
      if (symbol.id === 'ccf-deadwood') dressSnag();
    } catch (error) {
      symbol.setAttribute('data-art-state', 'failed');
      artStatus.failed += 1;
      artStatus.files[file] = 'failed: ' + (error && error.message ? error.message : error);
    }
  }

  // Planted saplings keep one symbol per species (#ccf-sapling-oak, ...). Once the Sheet v2 young-tree picture has arrived,
  // each of them shows that picture with a small species-coloured dot, so the species is still readable on the map.
  const SAPLING_DOT = { 'sitka-spruce': '#5ea878', 'sessile-oak': '#8ec24f', beech: '#b5a84e', 'scots-pine': '#c98a4b',
    'downy-birch': '#e6e2d4', 'common-alder': '#4f7a86' };
  function dressSaplings() {
    for (const [speciesId, symbolId] of Object.entries(SAPLING_SYMBOL)) {
      const symbol = byId(symbolId);
      if (!symbol) continue;
      symbol.replaceChildren(svg('use', { href: '#ccf-young-tree', x: -24, y: -24, width: 48, height: 48 }),
        svg('circle', { cx: 16, cy: 16, r: 6.5, fill: SAPLING_DOT[speciesId] || '#9fb0c4', stroke: '#06111d', 'stroke-width': 2.2 }));
      symbol.setAttribute('data-art-state', 'ready');
    }
  }

  // Repair cycle 1 (F6): the actual standing snag on the map is the Sheet v2 deadwood / natural-dead picture, not the earlier
  // schematic branch drawing; the hand-drawn snag stays only as the fallback if the picture never loads.
  function dressSnag() {
    const symbol = byId('ccf-standing-dead');
    if (!symbol) return;
    symbol.replaceChildren(svg('use', { href: '#ccf-deadwood', x: -100, y: -100, width: 200, height: 200 }));
    symbol.setAttribute('data-art-state', 'ready');
    symbol.setAttribute('data-art-source', 'ccf-deadwood');
  }

  function initArt(defs) {
    if (byId('ccf-crown-sitka-spruce-1')) return;
    for (const speciesId of CROWN_SPECIES) {
      for (let n = 1; n <= CROWN_VARIANTS; n++) {
        const symbol = ensureSymbol(defs, crownSymbolId(speciesId, n), '-100 -100 200 200');
        symbol.replaceChildren(svg('use', { href: '#' + SPECIES_SYMBOL[speciesId], x: -100, y: -100, width: 200, height: 200 }));
      }
    }
    for (const [id, , viewBox] of ICON_ART) ensureSymbol(defs, id, viewBox);
    // The DOM stand-in used by the smoke tests has no FileReader: keep the vector fallbacks there.
    if (typeof FileReader === 'undefined' || typeof fetch !== 'function') return;
    for (const speciesId of CROWN_SPECIES) {
      for (let n = 1; n <= CROWN_VARIANTS; n++) {
        loadArtInto(byId(crownSymbolId(speciesId, n)), 'crowns/' + speciesId + '-' + n + '.png', [-100, -100, 200, 200]);
      }
    }
    for (const [id, file, , box] of ICON_ART) loadArtInto(byId(id), file, box);
  }

  function initFloorDefs() {
    const defs = byId('map').querySelector('defs');
    initArt(defs);
    if (byId('slate-ground')) return;
    [12.8, 9.7].forEach((period, index) => {
      const tile = svg('pattern', { id: 'slate-' + index, patternUnits: 'userSpaceOnUse', width: period, height: period });
      const seed = index === 0 ? 0x51ed270b : 0x9e3779b9;
      const size = 24, cell = period / size;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const n = 255 * (.65 * groundNoise(x / size, y / size, 14, seed) +
          .35 * groundNoise(x / size, y / size, 5, seed ^ 0xabcd)) - 128;
        const colour = SLATE.map((v) => Math.round(v + n / 14));
        tile.append(svg('rect', { x: n3(x * cell), y: n3(y * cell), width: n3(cell + .005), height: n3(cell + .005),
          fill: 'rgb(' + colour.join(',') + ')' }));
      }
      defs.append(tile);
    });
    const floor = svg('pattern', { id: 'slate-ground', patternUnits: 'userSpaceOnUse', width: 124.16, height: 124.16 });
    floor.append(svg('rect', { width: 124.16, height: 124.16, fill: 'url(#slate-0)' }),
      svg('rect', { width: 124.16, height: 124.16, fill: 'url(#slate-1)', opacity: .4 }));
    defs.append(floor);
  }

  // Standing deadwood & gradual decay: the Core lifecycle of a dead tree's stem when the woodland records it, null when it does
  // not, and NO_STEM when it does but this tree left no stem in the woodland (a storm tree extracted by salvage).
  const NO_STEM = Object.freeze({ posture: 'None', stage: 'None' });
  function treeLife(areaId, item) {
    if (item.status !== 'NaturalDead' || !deadwoodLifecycle()) return null;
    const record = deadwoodOfTree(areaId, item.treeId);
    return record && record.life ? record.life : NO_STEM;
  }

  // A recorded dead stem keeps its bare standing crown only while it still stands; once it has fallen its log is drawn on the
  // deadwood layer instead, and once it has decayed into the forest floor nothing is drawn (the tree stays selectable).
  function standsAsSnag(life) { return !life || (life.posture === 'Standing' && deadwoodIsActive(life)); }

  function lifeKey(life) { return life ? life.posture + ':' + life.stage : ''; }

  // Strictly circular crown geometry (spec §5.6): x = u - r, y = v - r, width = height = 2 * r, where r = item.radiusM.
  // Zero elliptical stretch; zero DBH->radius maths in JS. Deterministic seeded rotation around (u, v) is allowed.
  function crownDecoration(item, sp, life) {
    const u = item.u, v = item.v, r = item.radiusM;
    if (item.status === 'Felled') {
      return [
        svg('circle', { class: 'stump-disc deco', cx: n3(u), cy: n3(v), r: n3(r) }),
        svg('circle', { class: 'stump-ring deco', cx: n3(u), cy: n3(v), r: n3(r * .65) }),
        svg('circle', { class: 'stump-ring deco', cx: n3(u), cy: n3(v), r: n3(r * .32) }),
      ];
    }
    const seed = canopySeed(item.treeId);
    const turn = Math.round(canopyRandom(seed, 21) * 360);
    const dead = item.status === 'NaturalDead';
    if (dead && !standsAsSnag(life)) return [];
    const variant = crownVariant(item.treeId);
    // A standing snag keeps the #ccf-standing-dead identity, which shows the Sheet v2 deadwood / natural-dead picture once it
    // has loaded (dressSnag); decay stages fade and grey it.
    const symbolId = dead ? 'ccf-standing-dead' : SPECIES_SYMBOL[sp] ? crownSymbolId(sp, variant) : 'ccf-sitka';
    const diam = n3(2 * r);
    // Decay cue: a recorded snag fades and greys stage by stage (CSS dw-stage-0..4).
    const stage = dead && life ? deadwoodStageIndex(life) : -1;
    return [
      svg('circle', { class: 'deco', cx: n3(u + r * .16), cy: n3(v + r * .18), r: n3(r * 1.08),
        fill: 'url(#canopy-shadow)', opacity: dead ? .4 : .85 }),
      svg('use', {
        class: 'deco crown-art' + (stage >= 0 ? ' dw-stage-' + stage : ''),
        href: '#' + symbolId,
        x: n3(u - r),
        y: n3(v - r),
        width: diam,
        height: diam,
        transform: 'rotate(' + turn + ' ' + n3(u) + ' ' + n3(v) + ')',
        'data-radius-m': n3(r),
        'data-species': sp,
        'data-crown-variant': dead ? null : variant,
        'data-decay-stage': stage >= 0 ? life.stage : null,
      }),
    ];
  }

  function renderMap(camera) {
    const area = currentArea();
    if (!area) return;
    const ws = byId('workspace');
    if (ws) ws.setAttribute('data-lens', state.lens);
    const visAreas = visibleAreasNow();
    const mapPane = byId('map-pane');
    if (mapPane) mapPane.setAttribute('data-lens', state.lens);
    if (visAreas) {
      if (mapPane) mapPane.classList.add('multi-lane-exterior');
      renderMultiLaneMap(area, visAreas, camera === true);
      return;
    }
    lastMultiFrame = null;
    lastSceneFrame = null;
    if (mapPane) mapPane.classList.remove('multi-lane-exterior');
    const laneBorders = byId('lane-borders');
    if (laneBorders) laneBorders.replaceChildren();
    const side = area.extent.sideM;
    const box = viewBox(area);
    const mpp = 1 / box.scale;
    applyViewport(box);
    byId('map').setAttribute('viewBox', [box.x, box.y, box.w, box.h].map((n) => n.toFixed(4)).join(' '));
    setAttributes(byId('ground'), { x: 0, y: 0, width: side, height: side });
    const toU = (x) => x - area.extent.minXM;
    const toV = (z) => area.extent.minZM + side - z;
    const outline = area.polygon.map((p) => toU(p.xm) + ',' + toV(p.zm)).join(' ');
    byId('area-outline').setAttribute('points', outline);
    byId('area-clip-shape').setAttribute('points', outline);
    byId('area-clip').replaceChildren(byId('area-clip-shape'));
    drawGrid(area, mpp, box.scale);

    const inTreeMode = state.mapMode === 'tree';
    const report = inTreeMode ? currentReport() : null;
    const reference = referenceIn(area.areaId);
    const draft = new Set(draftOf(area.areaId));
    const focusIds = report ? new Set([report.targetTreeId, ...report.topFive.map((n) => n.treeId)]) : null;
    const crowns = [];
    const focusCrowns = [];
    const marks = [];
    const rankWanted = [];
    const pillWanted = [];
    const items = new Map(sceneOf(area.areaId).map((item) => [item.treeId, item]));
    for (const item of sceneOf(area.areaId).slice().sort((a, b) => a.paintOrder - b.paintOrder)) {
      const sp = speciesOf(item.treeId);
      const focused = Boolean(focusIds && focusIds.has(item.treeId));
      const dimmed = focusIds && !focused;
      const life = treeLife(area.areaId, item);
      const cacheKey = area.areaId + '|' + item.treeId;
      const drawKey = [item.status, sp, n3(item.u), n3(item.v), n3(item.radiusM), lifeKey(life)].join('|');
      let cached = crownCache.get(cacheKey);
      if (!cached || cached.drawKey !== drawKey) {
        const group = svg('g', { 'data-tree-id': item.treeId, 'data-species': sp });
        // Transparent true-radius hit disc preserved underneath crown art
        group.append(svg('circle', { class: 'crown', cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM) }));
        group.append(...crownDecoration(item, sp, life));
        cached = { drawKey, node: group };
        crownCache.set(cacheKey, cached);
      }
      const className = 'tree s-' + item.status + (dimmed ? ' dimmed' : '');
      if (cached.node.getAttribute('class') !== className) cached.node.setAttribute('class', className);
      (focused ? focusCrowns : crowns).push(cached.node);
      marks.push(...statusMarks(item, mpp, life, pillWanted), ...pruneMarks(area.areaId, item, mpp, pillWanted));
    }
    if (report) {
      report.topFive.forEach((entry, rank) => {
        const item = items.get(entry.treeId);
        if (!item) return;
        const chosen = draft.has(entry.treeId);
        marks.push(underline(item, chosen ? 'ring-draft' : 'ring-competitor', mpp, 0));
        rankWanted.push({ treeId: entry.treeId, rank: rank + 1, chosen, item, offX: 0, offY: 0 });
      });
    }
    crowns.push(...focusCrowns);
    crownLaneGroups.clear();
    fillIfChanged(byId('crowns'), crowns);

    renderOverlayCells(area.areaId, mpp);
    renderClearCells(area.areaId);
    renderSpotPatches(area.areaId);
    renderDeadwoodLayer(area.areaId, mpp);
    renderPlantedLayer(area.areaId, mpp);
    renderDraftPreview(area.areaId, mpp);
    renderGroundMark(area.areaId);
    const chosen = inTreeMode && !currentJuvenile() && selectedId() ? items.get(selectedId()) : null;
    const lit = chosen && !state.lock ? (chosen.treeId === reference ? referenceMarks(chosen, mpp, true) : inspectMarks(chosen, mpp, true)) : [];
    renderMapStatus(reference, draft.size);
    const callouts = layoutCallouts(box, mpp, {
      ranks: rankWanted,
      pills: pillWanted.map((p) => ({ ...p, offX: 0, offY: 0 })),
      focus: report ? focusItems(items, report).map((item) => ({ item, offX: 0, offY: 0 })) : [],
      obstacles: [...axisLabelRects(box, 0, side, 0, side), ...paneOverlayRects(box),
        ...(lit.length > 0 ? selectionRects(box, chosen, 0, 0, chosen.treeId === reference) : [])],
    });
    byId('marks').replaceChildren(...marks, callouts.group);
    renderRankLayer(callouts.ranks, box);

    byId('selection').replaceChildren(...lit);
    const ringItem = inTreeMode && !currentJuvenile() && selectedId() && !state.lock ? itemOf(area.areaId, selectedId()) : null;
    byId('spacing-ring').replaceChildren(...spacingRingNodes(area.areaId, ringItem, mpp));
    drawRuler(polygonFrame(area.polygon, toU, toV), mpp, null);

    byId('map-desc').textContent = 'North-up map of ' + areaName(area.areaId) + ', ' + area.areaM2Exact + ' square metres. ' +
      'Ecological year ' + state.view.source.ecologicalYear + '. Living trees ' + area.stand.livingCount + '.';
    byId('map-subtitle').textContent = rackName(area.areaId) + ' focused · ' + fixed(area.areaHa, 4) + ' ha';
    byId('map-note').textContent = areaName(area.areaId) + ' · ' + (state.zoom === 1 ? 'Fit whole rack' :
      fixed(state.zoom, 2) + '× Fit · view ' + fixed(box.uw, 1) + ' × ' + fixed(box.uh, 1) + ' m');
    byId('zoom-state').textContent = state.zoom === 1 ? 'Fit' : fixed(state.zoom, 2) + '×';
    renderScale(box.scale);
  }

  // Phase 2A-2 multi-lane view (>=3 lanes): renders active lane + visible neighbours (2 at outer edges, 3 in interior,
  // or 1 when singleLaneMode is active) in a unified world-metre SVG frame with drawn/labelled lane borders and open
  // grassland outside the woodland perimeter (zero fabricated outside trees).
  function renderMultiLaneMap(activeArea, visAreas, camera) {
    const b = multiLaneBounds(visAreas);
    const box = viewBox(activeArea);
    const mpp = 1 / box.scale;
    applyViewport(box);
    byId('map').setAttribute('viewBox', [box.x, box.y, box.w, box.h].map((n) => n.toFixed(4)).join(' '));

    const entries = visAreas.map((a) => {
      const xs = a.polygon.map((p) => p.xm);
      const zs = a.polygon.map((p) => p.zm);
      return {
        area: a,
        offX: a.extent.minXM,
        offY: b.maxZ - (a.extent.minZM + a.extent.sideM),
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minZ: Math.min(...zs),
        maxZ: Math.max(...zs),
      };
    });
    lastMultiFrame = { maxZ: b.maxZ, entries };

    // Union polygon of visible lanes for ground fill and clipping.
    const unionPts = [
      n3(b.minX) + ',0',
      n3(b.maxX) + ',0',
      n3(b.maxX) + ',' + n3(b.h),
      n3(b.minX) + ',' + n3(b.h),
    ].join(' ');
    setAttributes(byId('ground'), { x: n3(b.minX), y: 0, width: n3(b.w), height: n3(b.h) });
    byId('area-outline').setAttribute('points', unionPts);
    // Ground and overlays are clipped to the real rack polygons (not their bounding box), so the open ground between
    // irregular racks stays grassland: the first visible rack uses the existing clip polygon, the others are added beside it.
    const rackPoints = entries.map((e) => e.area.polygon.map((p) => n3(p.xm) + ',' + n3(b.maxZ - p.zm)).join(' '));
    const clipShape = byId('area-clip-shape');
    clipShape.setAttribute('points', rackPoints[0] || unionPts);
    byId('area-clip').replaceChildren(clipShape, ...rackPoints.slice(1).map((pts) => svg('polygon', { class: 'area-clip-extra', points: pts })));

    // Draw open-grassland exterior surround + world-metre grid + axis labels.
    drawMultiLaneGrid(b, mpp, box.scale);

    // Draw lane borders and lane labels (active lane emphasized).
    const borderNodes = [];
    const pillBoxes = [];
    const labelRects = [];
    for (const e of entries) {
      const isActive = e.area.areaId === state.areaId;
      const pts = e.area.polygon.map((p) => n3(p.xm) + ',' + n3(b.maxZ - p.zm)).join(' ');
      borderNodes.push(svg('polygon', {
        class: 'lane-border' + (isActive ? ' lane-border-active' : ' lane-border-neighbour'),
        'data-lane-border': e.area.areaId,
        points: pts,
      }));
      const cx = (e.minX + e.maxX) / 2;
      const lbl = rackName(e.area.areaId) + (isActive ? ' · focused' : '');
      const pillW = (lbl.length * 6.4 + 14) * mpp;
      const pillH = 18 * mpp;
      const py = -14 * mpp;
      pillBoxes.push({ x1: cx - pillW / 2 - 4 * mpp, x2: cx + pillW / 2 + 4 * mpp });
      const lg = svg('g', { class: 'lane-label-pill' + (isActive ? ' active' : ''), 'data-lane-label': e.area.areaId });
      lg.append(
        svg('rect', { x: n3(cx - pillW / 2), y: n3(py - pillH / 2), width: n3(pillW), height: n3(pillH), rx: n3(4 * mpp) }),
        svg('text', { x: n3(cx), y: n3(py + 0.5 * mpp), 'font-size': n3(10.5 * mpp) }, lbl));
      borderNodes.push(lg);
      const at = screenOf(box, cx, py);
      labelRects.push({ l: at.x - pillW * box.scale / 2, t: at.y - 9, r: at.x + pillW * box.scale / 2, b: at.y + 9 });
    }
    const laneBordersHost = byId('lane-borders');
    if (laneBordersHost) laneBordersHost.replaceChildren(...borderNodes);

    const inTreeMode = state.mapMode === 'tree';
    const report = inTreeMode ? currentReport() : null;
    const reference = referenceIn(activeArea.areaId);
    const draft = new Set(draftOf(activeArea.areaId));
    const focusIds = report ? new Set([report.targetTreeId, ...report.topFive.map((n) => n.treeId)]) : null;

    const crownGroups = [];
    const marksGroups = [];
    const rankWanted = [];
    const pillWanted = [];
    let activeItems = null;
    let activeEntry = entries.find((e) => e.area.areaId === activeArea.areaId) || entries[0];
    // Camera-only step (pan / zoom): when nothing but the camera changed since the last full render, the crown loop is skipped
    // entirely; the crown groups stay as they are and only the few trees that carry marks are re-marked at the new scale.
    const signature = cameraSignature(visAreas);
    const reuse = camera && lastSceneFrame && sameSignature(lastSceneFrame.signature, signature) &&
      entries.every((e) => lastSceneFrame.lanes.has(e.area.areaId) && crownLaneGroups.has(e.area.areaId));
    if (reuse) crownLayerStats.cameraSteps += 1;
    const lanesNow = new Map();

    for (const e of entries) {
      const aid = e.area.areaId;
      const isActive = aid === activeArea.areaId;
      const kept = reuse ? lastSceneFrame.lanes.get(aid) : null;
      const items = kept ? kept.items : new Map(sceneOf(aid).map((item) => [item.treeId, item]));
      if (isActive) activeItems = items;
      const marked = kept ? kept.marked : [];
      lanesNow.set(aid, { items, marked });

      const laneCrowns = [];
      const laneFocusCrowns = [];
      const laneMarks = [];
      const lanePills = [];

      if (kept) for (const { item, life } of kept.marked) laneMarks.push(...statusMarks(item, mpp, life, lanePills), ...pruneMarks(aid, item, mpp, lanePills));
      for (const item of kept ? [] : sceneOf(aid).slice().sort((a, c) => a.paintOrder - c.paintOrder)) {
        const sp = speciesOf(item.treeId);
        const focused = Boolean(isActive && focusIds && focusIds.has(item.treeId));
        const dimmed = (isActive && focusIds && !focused) || (!isActive && focusIds !== null);
        const life = treeLife(aid, item);
        const cacheKey = aid + '|' + item.treeId;
        const drawKey = [item.status, sp, n3(item.u), n3(item.v), n3(item.radiusM), lifeKey(life)].join('|');
        let cached = crownCache.get(cacheKey);
        if (!cached || cached.drawKey !== drawKey) {
          const group = svg('g', { 'data-tree-id': item.treeId, 'data-area-id': aid, 'data-species': sp });
          group.append(svg('circle', { class: 'crown', cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM) }));
          group.append(...crownDecoration(item, sp, life));
          cached = { drawKey, node: group };
          crownCache.set(cacheKey, cached);
        }
        const className = 'tree s-' + item.status + (dimmed ? ' dimmed' : '') + (isActive ? '' : ' neighbour-tree');
        if (cached.node.getAttribute('class') !== className) cached.node.setAttribute('class', className);
        (focused ? laneFocusCrowns : laneCrowns).push(cached.node);
        const pillsBefore = lanePills.length;
        const treeMarks = [...statusMarks(item, mpp, life, lanePills), ...pruneMarks(aid, item, mpp, lanePills)];
        if (treeMarks.length > 0 || lanePills.length > pillsBefore) { laneMarks.push(...treeMarks); marked.push({ item, life }); }
      }
      for (const p of lanePills) pillWanted.push({ ...p, offX: e.offX, offY: e.offY });

      if (isActive && report) {
        report.topFive.forEach((entry, rank) => {
          const item = items.get(entry.treeId);
          if (!item) return;
          const chosen = draft.has(entry.treeId);
          laneMarks.push(underline(item, chosen ? 'ring-draft' : 'ring-competitor', mpp, 0));
          rankWanted.push({ treeId: entry.treeId, rank: rank + 1, chosen, item, offX: e.offX, offY: e.offY });
        });
      }

      laneCrowns.push(...laneFocusCrowns);
      const tx = 'translate(' + n3(e.offX) + ' ' + n3(e.offY) + ')';
      let cg = crownLaneGroups.get(aid);
      if (!cg) {
        cg = svg('g', { 'data-lane-crowns': aid });
        crownLaneGroups.set(aid, cg);
      }
      if (cg.getAttribute('transform') !== tx) cg.setAttribute('transform', tx);
      if (!kept) fillIfChanged(cg, laneCrowns);
      crownGroups.push(cg);

      const mg = svg('g', { 'data-lane-marks': aid, transform: tx });
      mg.append(...laneMarks);
      marksGroups.push(mg);
    }

    fillIfChanged(byId('crowns'), crownGroups);
    const chosen = inTreeMode && !currentJuvenile() && selectedId() && activeItems ? activeItems.get(selectedId()) : null;
    const lit = chosen && !state.lock
      ? (chosen.treeId === reference ? referenceMarks(chosen, mpp, true) : inspectMarks(chosen, mpp, true))
      : [];
    renderMapStatus(reference, draft.size);
    const callouts = layoutCallouts(box, mpp, {
      ranks: rankWanted,
      pills: pillWanted,
      focus: report && activeItems ? focusItems(activeItems, report).map((item) => ({ item, offX: activeEntry.offX, offY: activeEntry.offY })) : [],
      obstacles: [...labelRects, ...axisLabelRects(box, b.minX, b.maxX, 0, b.h), ...paneOverlayRects(box), ...(lit.length > 0 ? selectionRects(box, chosen, activeEntry.offX, activeEntry.offY, chosen.treeId === reference) : [])],
    });
    byId('marks').replaceChildren(...marksGroups, callouts.group);
    lastSceneFrame = { signature, lanes: lanesNow };

    // Multi-lane translated ground/ecology layers (overlay, clears, spot patches, deadwood, planted, draft, ground mark).
    renderTranslatedLayer('overlay-cells', entries, (aid) => buildOverlayCellNodes(aid, mpp));
    renderTranslatedLayer('clear-cells', entries, (aid) => buildClearCellNodes(aid));
    renderTranslatedLayer('spot-patches', entries, (aid) => buildSpotPatchNodes(aid));
    renderTranslatedLayer('deadwood', entries, (aid) => buildDeadwoodNodes(aid, mpp));
    renderTranslatedLayer('planted-layer', entries, (aid) => buildPlantedNodes(aid, mpp));
    renderTranslatedLayer('draft-preview', entries, (aid) => buildDraftPreviewNodes(aid, mpp));
    renderTranslatedLayer('ground-mark', entries, (aid) => buildGroundMarkNodes(aid));

    renderRankLayer(callouts.ranks, box);

    if (lit.length > 0 && activeEntry) {
      const sg = svg('g', { transform: 'translate(' + n3(activeEntry.offX) + ' ' + n3(activeEntry.offY) + ')' });
      sg.append(...lit);
      byId('selection').replaceChildren(sg);
    } else {
      byId('selection').replaceChildren();
    }
    const ringItem = chosen ? itemOf(activeArea.areaId, chosen.treeId) : null;
    const ringNodes = activeEntry ? spacingRingNodes(activeArea.areaId, ringItem, mpp) : [];
    if (ringNodes.length > 0) {
      const rg = svg('g', { transform: 'translate(' + n3(activeEntry.offX) + ' ' + n3(activeEntry.offY) + ')' });
      rg.append(...ringNodes);
      byId('spacing-ring').replaceChildren(rg);
    } else {
      byId('spacing-ring').replaceChildren();
    }
    drawRuler(polygonFrame(visAreas.flatMap((a) => a.polygon), (x) => x, (z) => b.maxZ - z), mpp, pillBoxes);

    const visNames = visAreas.map((a) => rackName(a.areaId)).join(', ');
    byId('map-desc').textContent = 'North-up map showing ' + visNames + ' (focused: ' + areaName(activeArea.areaId) + '). ' +
      'Ecological year ' + state.view.source.ecologicalYear + '. Open grassland outside perimeter.';
    byId('map-subtitle').textContent = rackName(activeArea.areaId) + ' focused · ' +
      (visAreas.length > 1 ? visAreas.length + ' of ' + allAreas().length + ' racks shown' : 'single-rack focus') +
      ' · ' + fixed(activeArea.areaHa, 4) + ' ha';
    byId('map-note').textContent = visNames + ' · ' + (state.zoom === 1 ? 'Fit racks shown' :
      fixed(state.zoom, 2) + '× Fit · view ' + fixed(box.uw, 1) + ' × ' + fixed(box.uh, 1) + ' m');
    byId('zoom-state').textContent = state.zoom === 1 ? 'Fit' : fixed(state.zoom, 2) + '×';
    renderScale(box.scale);
  }

  function renderTranslatedLayer(hostId, entries, buildFn) {
    const host = byId(hostId);
    if (!host) return;
    const groups = [];
    for (const e of entries) {
      const nodes = buildFn(e.area.areaId);
      if (!nodes || nodes.length === 0) continue;
      const g = svg('g', { transform: 'translate(' + n3(e.offX) + ' ' + n3(e.offY) + ')' });
      g.append(...nodes);
      groups.push(g);
    }
    host.replaceChildren(...groups);
  }

  function drawMultiLaneGrid(b, mpp, scale) {
    const step = 5 * scale >= 26 ? 5 : 10;
    const reach = 120;
    const lines = [];
    const labels = [];
    const font = n3(10 * mpp);
    // Open grassland surround outside the outer stand perimeter (zero fabricated trees).
    lines.push(svg('rect', {
      class: 'grassland-exterior',
      x: n3(b.minX - reach),
      y: n3(-reach),
      width: n3(b.w + 2 * reach),
      height: n3(b.h + 2 * reach),
    }));
    for (let x = Math.ceil((b.minX - reach) / step) * step; x <= b.maxX + reach; x += step) {
      lines.push(svg('line', { class: 'grid-line', x1: n3(x), y1: -reach, x2: n3(x), y2: n3(b.h + reach) }));
      if (x >= b.minX - 1e-9 && x <= b.maxX + 1e-9) {
        labels.push(svg('text', { class: 'grid-label', x: n3(x), y: n3(b.h + 14 * mpp), 'text-anchor': 'middle', 'font-size': font }, x));
      }
    }
    for (let z = Math.ceil((b.minZ - reach) / step) * step; z <= b.maxZ + reach; z += step) {
      const y = b.maxZ - z;
      // West-edge z labels come from the tutorial border ruler (labelled "N m" ticks), so they are not repeated here.
      lines.push(svg('line', { class: 'grid-line', x1: n3(b.minX - reach), y1: n3(y), x2: n3(b.maxX + reach), y2: n3(y) }));
    }
    labels.push(svg('text', { class: 'grid-label', x: n3((b.minX + b.maxX) / 2), y: n3(b.h + 30 * mpp), 'text-anchor': 'middle', 'font-size': font },
      'X metres east · Z metres north · Open grassland outside perimeter'));
    byId('grid').replaceChildren(...lines);
    byId('grid-in').replaceChildren(...lines.slice(1).map((line) => line.cloneNode(false)));
    byId('furniture').replaceChildren(...labels);
  }

  function buildOverlayCellNodes(areaId, mpp) {
    const s4 = s4Area(areaId);
    if (state.overlay === 'off' || !s4) return [];
    const nodes = [];
    if (state.overlay === 'light') {
      for (const cell of s4.ground) {
        const paint = lightPaint(cell.lightIndex);
        if (!paint) continue;
        nodes.push(svg('polygon', { class: 'light-cell', 'data-cell': cell.column + ':' + cell.row, 'data-light': cell.lightIndex,
          fill: paint.colour, 'fill-opacity': paint.opacity, points: cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
      }
    } else if (state.overlay === 'undergrowth') {
      const compact = compactCellsFor(areaId);
      for (const cell of s4.ground) {
        const row = compact.get(cell.column + ':' + cell.row);
        if (!row) continue;
        const bramble = row[4], bracken = row[5];
        const pts = cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ');
        if (bramble > 0) {
          nodes.push(svg('polygon', { class: 'undergrowth-cell', 'data-kind': 'bramble', fill: 'url(#ccf-bramble-hatch)',
            'fill-opacity': opacityText(Math.min(0.95, 0.2 + 0.75 * bramble)), points: pts }));
        }
        if (bracken > 0) {
          nodes.push(svg('polygon', { class: 'undergrowth-cell', 'data-kind': 'bracken', fill: 'url(#ccf-bracken-hatch)',
            'fill-opacity': opacityText(Math.min(0.95, 0.2 + 0.75 * bracken)), points: pts }));
        }
      }
    } else if (state.overlay === 'seedlings') {
      const compact = compactCellsFor(areaId);
      for (const cell of s4.ground) {
        const row = compact.get(cell.column + ':' + cell.row);
        if (!row || row[7] <= 0) continue;
        const mask = row[6];
        const tags = [];
        if (mask & 1) tags.push('S');
        if (mask & 2) tags.push('O');
        if (mask & 4) tags.push('B');
        const gSize = Math.min(1.6, Math.max(0.9, 18 * mpp));
        nodes.push(svg('polygon', { fill: '#355c2b', 'fill-opacity': '0.32', stroke: '#7bc45c', 'stroke-opacity': '0.55',
          'stroke-width': n3(1 * mpp), points: cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
        nodes.push(svg('use', { href: '#ccf-natural-seedlings', x: n3(cell.centreU - gSize / 2), y: n3(cell.centreV - gSize * 0.6),
          width: n3(gSize), height: n3(gSize) }));
        if (tags.length > 0) {
          nodes.push(svg('text', { class: 'seedling-tag', x: n3(cell.centreU), y: n3(cell.centreV + gSize * 0.45),
            'font-size': n3(Math.min(0.75, 9 * mpp)) }, tags.join('·')));
        }
      }
    }
    return nodes;
  }

  function renderOverlayCells(areaId, mpp) {
    byId('overlay-cells').replaceChildren(...buildOverlayCellNodes(areaId, mpp));
  }

  // Rule 1: ClearUndergrowth highlights the whole 2.5 m cell (sparing seedlings inside), never a tree-crown badge. When the
  // engine reports natural seedlings in that cell, the cohort marker is drawn inside the cleared cell to show they are kept.
  function buildClearCellNodes(areaId) {
    if (!state.ecology || !s4Area(areaId)) return [];
    const nodes = [];
    const compact = compactCellsFor(areaId);
    const drawClear = (orders, cls) => {
      for (const o of orders) {
        if (o.areaId !== areaId) continue;
        const cell = groundCell(areaId, o.column, o.row);
        if (!cell) continue;
        const g = svg('g', { class: 'clear-cell-mark', 'data-clear-cell': o.column + ':' + o.row });
        g.append(svg('polygon', { class: cls, points: cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
        const row = compact.get(o.column + ':' + o.row);
        if (row && row[7] > 0) {
          g.setAttribute('data-spared-seedlings', 'true');
          g.append(svg('use', { href: '#ccf-natural-seedlings', x: n3(cell.centreU - 0.7), y: n3(cell.centreV - 0.7), width: 1.4, height: 1.4 }));
        }
        nodes.push(g);
      }
    };
    drawClear(state.ecology.pendingClear || [], 'clear-cell-pending');
    drawClear(state.ecology.approvedClear || [], 'clear-cell-approved');
    return nodes;
  }

  function renderClearCells(areaId) {
    byId('clear-cells').replaceChildren(...buildClearCellNodes(areaId));
  }

  // Rule 2: SpotClear (~1 m2): circular dashed ring drawn to exact world scale r = patch.radiusM (~0.564 m)
  // over bare soil/twigs with NO seedling inside, rendered in its own layer BENEATH planted PJ saplings.
  // Scots pine & site moisture (Part 2): the Core two-zone layout as a faint ground tint under the crowns, with the
  // midpoint boundary dashed and labelled. Zone extents and labels come from Core; JS only projects them to map metres.
  // Downy birch & Common alder (Part 2) reuses the same builder for the y-midpoint Wet Valley & Slope layout.
  const ZONE_TINT = { DryFreeDraining: 'moisture-zone-dry', FreshMoistMineral: 'moisture-zone-moist', WetMovingAlluvial: 'moisture-zone-wet' };
  function moistureSite() {
    const sp = scotsPineEcology();
    const ba = birchAlderEcology();
    if (sp && sp.site.mode === 'CustomGrid') return null;
    if (ba && ba.site.mode === 'CustomGrid') return null;
    return sp && sp.site.mode !== 'Whole' ? sp.site : ba && ba.site.mode !== 'Whole' ? ba.site : null;
  }

  // Full custom woodland Part 2: the server sends every active 2.5 m cell with its exact class and south-west corner.
  // The renderer draws the rectangle it was given; it never derives a class, a cell or a lane.
  function buildCustomMoistureNodes(areaId) {
    const area = areaView(areaId);
    if (!area || !Array.isArray(area.moistureCells) || area.moistureCells.length === 0) return [];
    if (!['woodland', 'regeneration', 'habitat'].includes(state.lens)) return [];
    const toU = (x) => x - area.extent.minXM;
    const toV = (z) => area.extent.minZM + area.extent.sideM - z;
    return area.moistureCells.map((cell) => svg('rect', {
      class: 'moisture-cell cwb-cell-' + cell.moistureClass,
      'data-moisture-cell': cell.cellX + ':' + cell.cellZ,
      'data-moisture-class': cell.moistureClass,
      x: n3(toU(cell.xm)),
      y: n3(toV(cell.zm + cell.sizeM)),
      width: n3(cell.sizeM),
      height: n3(cell.sizeM),
    }));
  }
  function buildMoistureZoneNodes(areaId) {
    const site = moistureSite();
    const area = areaView(areaId);
    if (!site || !area || !['woodland', 'regeneration', 'habitat'].includes(state.lens)) return [];
    const wet = site.mode === 'WetValleyAndSlope';
    const xs = area.polygon.map((p) => p.xm), zs = area.polygon.map((p) => p.zm);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const toU = (x) => x - area.extent.minXM;
    const toV = (z) => area.extent.minZM + area.extent.sideM - z;
    const nodes = [];
    for (const zone of site.zones) {
      const x0 = Math.max(minX, zone.minXM), x1 = Math.min(maxX, zone.maxXM);
      const z0 = Math.max(minZ, zone.minZM), z1 = Math.min(maxZ, zone.maxZM);
      if (!(x1 > x0) || !(z1 > z0)) continue;
      const g = svg('g', { 'data-moisture-zone': zone.moistureClass, 'data-area-id': areaId });
      g.append(svg('title', null, zone.label + ' (' + site.wholeStandLabel + ')'));
      g.append(svg('rect', { class: 'moisture-zone ' + (ZONE_TINT[zone.moistureClass] || ''), x: n3(toU(x0)), y: n3(toV(z1)),
        width: n3(x1 - x0), height: n3(z1 - z0) }));
      nodes.push(g);
      if (wet) {
        // Wet Valley & Slope: the valley/slope boundary is a horizontal line at the y midpoint.
        if (zone.minZM > minZ && zone.minZM < maxZ) {
          nodes.push(svg('line', { class: 'moisture-zone-edge', 'data-moisture-edge': 'midpoint', x1: n3(toU(minX)), y1: n3(toV(zone.minZM)),
            x2: n3(toU(maxX)), y2: n3(toV(zone.minZM)) }));
        }
      } else if (zone.minXM > minX && zone.minXM < maxX) {
        nodes.push(svg('line', { class: 'moisture-zone-edge', 'data-moisture-edge': 'midpoint', x1: n3(toU(zone.minXM)), y1: n3(toV(maxZ)),
          x2: n3(toU(zone.minXM)), y2: n3(toV(minZ)) }));
      }
    }
    return nodes;
  }

  function buildSpotPatchNodes(areaId) {
    const nodes = buildCustomMoistureNodes(areaId);
    if (!state.ecology) return nodes;
    nodes.push(...buildMoistureZoneNodes(areaId));
    for (const p of (state.ecology.patches || [])) {
      if (p.areaId !== areaId) continue;
      const r = p.radiusM;
      nodes.push(svg('use', { href: '#ccf-spot-clear', 'data-patch-id': p.patchId, 'data-radius-m': n3(r),
        x: n3(p.u - r), y: n3(p.v - r), width: n3(2 * r), height: n3(2 * r) }));
    }
    const drawQueuedSpot = (orders, cls, stateTag) => {
      for (const o of orders) {
        if (o.areaId !== areaId || o.kind !== 'SpotClear') continue;
        const r = SPOT_PREVIEW_RADIUS_M;
        const g = svg('g', { 'data-spot-order': o.orderId, 'data-order-state': stateTag });
        g.append(svg('title', null, o.orderId + ' · ' + stateTag + ' SpotClear (~1 m², r ≈ 0.564 m, no seedling)'));
        g.append(svg('circle', { class: cls, cx: n3(o.u), cy: n3(o.v), r: n3(r) }));
        nodes.push(g);
      }
    };
    drawQueuedSpot(pendingPlantings(), 'spot-order-pending', 'Pending');
    drawQueuedSpot(approvedPlantings(), 'spot-order-approved', 'Approved');
    return nodes;
  }

  function renderSpotPatches(areaId) {
    byId('spot-patches').replaceChildren(...buildSpotPatchNodes(areaId));
  }

  function buildDeadwoodNodes(areaId, mpp) {
    const s4 = s4Area(areaId);
    if (!s4) return [];
    const w = 26 * mpp, h = 10 * mpp;
    const dl = deadwoodLifecycle();
    // Standing deadwood & decay: only stems lying on the ground and still decaying are logs; a standing snag is drawn as its
    // bare crown, and a stem that has decayed into the forest floor is no longer drawn.
    const records = dl ? s4.canopy.fallenDeadwood.filter((record) => record.life && record.life.posture === 'Fallen' &&
      deadwoodIsActive(record.life)) : s4.canopy.fallenDeadwood;
    return records.map((record) => {
      const sp = speciesLabel(speciesOf(record.treeId));
      const stage = dl ? deadwoodStageIndex(record.life) : -1;
      const g = svg('g', { class: 'log' + (stage >= 0 ? ' dw-stage-' + stage : ''), 'data-deadwood-id': record.deadwoodId,
        'data-species': speciesOf(record.treeId), 'data-decay-stage': stage >= 0 ? record.life.stage : null });
      const bearing = record.cause === 'windthrow'
        ? state.stage4?.jayWindstorms?.fallenStemBearings[record.deathYear] : null;
      if (Number.isFinite(bearing)) {
        // The log symbol points east. SVG angles increase clockwise from east.
        g.setAttribute('transform', 'rotate(' + (bearing - 90) + ' ' + n3(record.u) + ' ' + n3(record.v) + ')');
        g.setAttribute('data-wind-bearing', String(bearing));
      }
      const direction = Number.isFinite(bearing) ? 'storm blew towards ' + (Math.round(bearing) % 360) + '°' : 'schematic direction';
      g.append(svg('title', null, dl
        ? record.deadwoodId + ' · ' + sp + ' · ' + dl.postureLabels.Fallen + ' · ' + dl.stageLabels[record.life.stage] + ' · ' +
          fixed(record.life.remainingVolumeM3, 3) + ' m³ (' + direction + ')'
        : record.deadwoodId + ' · ' + sp + ' fallen log (year ' + record.deathYear + ', ' + direction + ')'));
      g.append(svg('use', { href: '#ccf-log', x: n3(record.u - w / 2), y: n3(record.v - h / 2), width: n3(w), height: n3(h) }));
      return g;
    });
  }

  function renderDeadwoodLayer(areaId, mpp) {
    byId('deadwood').replaceChildren(...buildDeadwoodNodes(areaId, mpp));
  }

  // Planted juveniles (PJ), active/expired shelters, and queued Plant/Shelter orders ABOVE SpotClear patches.
  function buildPlantedNodes(areaId, mpp) {
    if (!state.ecology) return [];
    const nodes = [];
    const sSize = Math.max(0.75, 18 * mpp);
    const selectedPj = currentJuvenile();
    for (const j of (state.ecology.planted || [])) {
      if (j.areaId !== areaId || !j.isActive) continue;
      const sym = SAPLING_SYMBOL[j.speciesId] || 'ccf-sapling-oak';
      const g = svg('g', { class: 'planted-pj', 'data-juvenile-id': j.juvenileId, 'data-area-id': areaId, 'data-species': j.speciesId });
      g.append(svg('title', null, j.juvenileId + ' · ' + speciesLabel(j.speciesId) + ' planted sapling, H ' + fixed(j.heightM, 2) + ' m (click to inspect)'));
      g.append(svg('circle', { class: 'pj-hit', cx: n3(j.u), cy: n3(j.v), r: n3(Math.max(0.45, sSize * 0.6)) }));
      g.append(svg('use', { href: '#' + sym, x: n3(j.u - sSize / 2), y: n3(j.v - sSize / 2), width: n3(sSize), height: n3(sSize) }));
      // Browse marker only where the engine reports this sapling as browsed in its last assessment.
      if (j.lastYearBrowsed === true) {
        g.setAttribute('data-browsed', 'true');
        g.append(svg('use', { class: 'browse-mark', href: '#ccf-browse', x: n3(j.u + sSize * 0.1), y: n3(j.v - sSize * 0.85),
          width: n3(sSize * 0.7), height: n3(sSize * 0.7) }));
      }
      if (selectedPj && selectedPj.juvenileId === j.juvenileId) {
        g.append(svg('circle', { class: 'pj-selected-ring', cx: n3(j.u), cy: n3(j.v), r: n3(sSize * 0.65) }));
      }
      nodes.push(g);
    }
    // Natural local-seed recruits (Core individuals; a dashed ring distinguishes them from planted saplings): Downy birch,
    // Common alder and Scots pine all use the same mark, with the species' own sapling symbol.
    const sp = scotsPineEcology();
    for (const r of (sp ? sp.recruits : [])) {
      if (r.areaId !== areaId) continue;
      const g = svg('g', { class: 'pine-recruit', 'data-recruit-id': r.recruitId, 'data-area-id': areaId, 'data-species': 'scots-pine' });
      g.append(svg('title', null, r.recruitId + ' · Scots pine natural recruit (local seed, year ' + r.establishYear + '), H ' + fixed(r.heightM, 2) + ' m'));
      g.append(svg('circle', { class: 'pine-recruit-ring', cx: n3(r.u), cy: n3(r.v), r: n3(sSize * 0.62) }));
      g.append(svg('use', { href: '#ccf-sapling-pine', x: n3(r.u - sSize * 0.4), y: n3(r.v - sSize * 0.4), width: n3(sSize * 0.8), height: n3(sSize * 0.8) }));
      nodes.push(g);
    }
    const ba = birchAlderEcology();
    for (const r of (ba ? ba.recruits : [])) {
      if (r.areaId !== areaId) continue;
      const sym = SAPLING_SYMBOL[r.speciesId] || 'ccf-sapling-birch';
      const g = svg('g', { class: 'native-recruit', 'data-recruit-id': r.recruitId, 'data-area-id': areaId, 'data-species': r.speciesId });
      g.append(svg('title', null, r.recruitId + ' · ' + speciesLabel(r.speciesId) + ' natural recruit (local seed, year ' + r.establishYear + '), H ' +
        fixed(r.heightM, 2) + ' m'));
      g.append(svg('circle', { class: 'native-recruit-ring', cx: n3(r.u), cy: n3(r.v), r: n3(sSize * 0.62) }));
      g.append(svg('use', { href: '#' + sym, x: n3(r.u - sSize * 0.4), y: n3(r.v - sSize * 0.4), width: n3(sSize * 0.8), height: n3(sSize * 0.8) }));
      nodes.push(g);
    }
    const shSize = Math.max(0.95, 22 * mpp);
    for (const sh of (state.ecology.shelters || [])) {
      if (sh.areaId !== areaId) continue;
      const sym = sh.isEffective ? 'ccf-shelter-active' : 'ccf-shelter-expired';
      const g = svg('g', { class: 'shelter-mark', 'data-shelter-id': sh.shelterId, 'data-juvenile-target': sh.juvenileId,
        'data-effective': String(sh.isEffective) });
      g.append(svg('title', null, sh.shelterId + ' (' + (sh.isEffective ? 'Active shelter · expires year ' + sh.expiryYear : 'Expired shelter · expired year ' + sh.expiryYear) + ')'));
      g.append(svg('use', { href: '#' + sym, x: n3(sh.u - shSize / 2), y: n3(sh.v - shSize / 2), width: n3(shSize), height: n3(shSize) }));
      nodes.push(g);
    }
    const qSize = Math.max(0.75, 18 * mpp);
    const drawQueuedPlanting = (orders, approved) => {
      const ringCls = approved ? 'plant-order-ring-approved' : 'plant-order-ring-pending';
      const prefix = approved ? 'APPROVED' : 'PENDING';
      const stateWord = approved ? 'Approved' : 'Pending';
      for (const o of orders) {
        if (o.areaId !== areaId || o.kind === 'SpotClear') continue;
        const iconId = o.kind === 'Plant' ? 'ccf-action-plant' : 'ccf-action-shelter';
        const dx = o.kind === 'Shelter' ? qSize * 0.42 : 0;
        const g = svg('g', { 'data-planting-order': o.orderId, 'data-order-kind': o.kind, 'data-order-state': stateWord });
        g.append(svg('title', null, o.orderId + ' · ' + prefix + ' ' + o.kind +
          (o.speciesId ? ' (' + speciesLabel(o.speciesId) + ')' : '')));
        g.append(svg('circle', { class: ringCls, cx: n3(o.u + dx), cy: n3(o.v), r: n3(qSize * 0.56) }));
        g.append(svg('use', { href: '#' + iconId, x: n3(o.u + dx - qSize * 0.44), y: n3(o.v - qSize * 0.44),
          width: n3(qSize * 0.88), height: n3(qSize * 0.88) }));
        nodes.push(g);
      }
    };
    drawQueuedPlanting(pendingPlantings(), false);
    drawQueuedPlanting(approvedPlantings(), true);
    return nodes;
  }

  function renderPlantedLayer(areaId, mpp) {
    byId('planted-layer').replaceChildren(...buildPlantedNodes(areaId, mpp));
  }

  // Provisional local Draft previews (dashed slate outline, snap OFF, zero engine order).
  function buildDraftPreviewNodes(areaId, mpp) {
    const nodes = [];
    const arm = Math.max(0.32, 7 * mpp);
    if (state.mapMode === 'plant' && state.plantDraft && state.plantDraft.areaId === areaId) {
      const d = state.plantDraft;
      const wantSpot = Boolean(byId('plant-opt-spot') && byId('plant-opt-spot').checked);
      const wantShelter = Boolean(byId('plant-opt-shelter') && byId('plant-opt-shelter').checked);
      const g = svg('g', { id: 'draft-plant-preview', 'data-draft-kind': 'plant' });
      if (wantSpot) {
        g.append(svg('circle', { class: 'draft-ring', 'data-draft-spot-ring': 'true', cx: n3(d.u), cy: n3(d.v), r: n3(SPOT_PREVIEW_RADIUS_M) }));
      }
      g.append(svg('circle', { class: 'draft-ring', cx: n3(d.u), cy: n3(d.v), r: n3(Math.max(0.28, 8 * mpp)) }));
      g.append(svg('path', { class: 'draft-cross', d: 'M ' + n3(d.u - arm) + ' ' + n3(d.v) + ' L ' + n3(d.u + arm) + ' ' + n3(d.v) +
        ' M ' + n3(d.u) + ' ' + n3(d.v - arm) + ' L ' + n3(d.u) + ' ' + n3(d.v + arm) }));
      const labelText = 'Draft Plant' + (wantShelter ? ' + Shelter' : '') + (wantSpot ? ' + Spot' : '');
      g.append(svg('text', { class: 'draft-label', x: n3(d.u), y: n3(d.v - Math.max(0.75, 15 * mpp)), 'font-size': n3(Math.max(0.45, 10 * mpp)) }, labelText));
      nodes.push(g);
    } else if (state.mapMode === 'spot' && state.spotDraft && state.spotDraft.areaId === areaId) {
      const d = state.spotDraft;
      const g = svg('g', { id: 'draft-spot-preview', 'data-draft-kind': 'spot' });
      g.append(svg('circle', { class: 'draft-ring', 'data-draft-spot-ring': 'true', cx: n3(d.u), cy: n3(d.v), r: n3(SPOT_PREVIEW_RADIUS_M) }));
      g.append(svg('path', { class: 'draft-cross', d: 'M ' + n3(d.u - arm * 0.6) + ' ' + n3(d.v) + ' L ' + n3(d.u + arm * 0.6) + ' ' + n3(d.v) +
        ' M ' + n3(d.u) + ' ' + n3(d.v - arm * 0.6) + ' L ' + n3(d.u) + ' ' + n3(d.v + arm * 0.6) }));
      g.append(svg('text', { class: 'draft-label', x: n3(d.u), y: n3(d.v - Math.max(0.75, 15 * mpp)), 'font-size': n3(Math.max(0.45, 10 * mpp)) }, 'Draft Spot Clear (~1 m²)'));
      nodes.push(g);
    }
    return nodes;
  }

  function renderDraftPreview(areaId, mpp) {
    byId('draft-preview').replaceChildren(...buildDraftPreviewNodes(areaId, mpp));
  }

  function buildGroundMarkNodes(areaId) {
    const c = state.cellDetail;
    const poly = state.mapMode === 'cell' && c && !c.missing && c.areaId === areaId ? c.polygon : null;
    const points = poly ? poly.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') : null;
    return points ? [svg('polygon', { class: 'ground-pick-halo', points }), svg('polygon', { class: 'ground-pick', points })] : [];
  }

  function renderGroundMark(areaId) {
    byId('ground-mark').replaceChildren(...buildGroundMarkNodes(areaId));
  }

  const RAMP_SAMPLES = [0, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1];
  function renderOverlayLegend() {
    const box = byId('overlay-legend');
    if (state.overlay === 'off') { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    if (state.overlay === 'light') {
      const ramp = svg('svg', { id: 'light-ramp', class: 'light-ramp', viewBox: '0 0 100 10', preserveAspectRatio: 'none', role: 'img',
        'aria-label': 'Light Guide colour ramp: shaded to bright' });
      const grad = svg('linearGradient', { id: 'light-ramp-fill', x1: 0, y1: 0, x2: 1, y2: 0 });
      for (const value of RAMP_SAMPLES) {
        const paint = lightPaint(value);
        grad.append(svg('stop', { offset: value, 'data-l': value, 'stop-color': paint ? paint.colour : '#7f3b4a',
          'stop-opacity': paint ? paint.opacity : 0 }));
      }
      const defs = svg('defs');
      defs.append(grad);
      ramp.append(defs, svg('rect', { x: 0, y: 0, width: 100, height: 10, fill: 'rgb(' + SLATE.join(',') + ')' }),
        svg('rect', { x: 0, y: 0, width: 100, height: 10, fill: 'url(#light-ramp-fill)' }));
      box.replaceChildren(
        el('p', { class: 'overlay-legend-title' }, 'Light Guide'),
        el('span', { class: 'ramp-end', 'aria-hidden': 'true' }, 'Shaded'),
        ramp,
        el('span', { class: 'ramp-end', 'aria-hidden': 'true' }, 'Bright'),
        el('p', { class: 'overlay-legend-note' }, 'Simulated light'));
    } else if (state.overlay === 'undergrowth') {
      const swBramble = svg('svg', { class: 'overlay-swatch', viewBox: '0 0 4 2.5', 'aria-hidden': 'true' });
      swBramble.append(svg('rect', { width: 4, height: 2.5, fill: '#1b2430' }), svg('rect', { width: 4, height: 2.5, fill: 'url(#ccf-bramble-hatch)' }));
      const swBracken = svg('svg', { class: 'overlay-swatch', viewBox: '0 0 4 2.5', 'aria-hidden': 'true' });
      swBracken.append(svg('rect', { width: 4, height: 2.5, fill: '#1b2430' }), svg('rect', { width: 4, height: 2.5, fill: 'url(#ccf-bracken-hatch)' }));
      box.replaceChildren(
        el('p', { class: 'overlay-legend-title' }, 'Undergrowth'),
        el('span', null, swBramble, ' Bramble'),
        el('span', null, swBracken, ' Bracken'),
        el('p', { class: 'overlay-legend-note' }, 'Hatch opacity scales with cell cover (0–1). ClearUndergrowth: Whole 2.5 m cell · spares seedlings.'));
    } else if (state.overlay === 'seedlings') {
      const swSeed = svg('svg', { class: 'overlay-swatch', viewBox: '-24 -24 48 48', 'aria-hidden': 'true' });
      swSeed.append(svg('use', { href: '#ccf-natural-seedlings', x: -24, y: -24, width: 48, height: 48 }));
      box.replaceChildren(
        el('p', { class: 'overlay-legend-title' }, 'Natural Seedlings'),
        el('span', null, swSeed, ' Cell presence (S Sitka · O Oak · B Beech)'),
        el('p', { class: 'overlay-legend-note' }, label('MultiNaturalSeedlingsNote') || 'Cell-level presence only — Density is abstract occupancy, not a literal stem count'));
    }
  }

  function renderScale(scale) {
    const metres = [0.5, 1, 2, 5, 10, 20, 50, 100].find((m) => m * scale >= 56) || 100;
    const width = Math.max(8, Math.round(metres * scale));
    const bar = byId('scale-bar');
    setAttributes(bar, { width, height: 9, viewBox: '0 0 ' + width + ' 9' });
    byId('scale-path').setAttribute('d', 'M 1 1 V 8 H ' + (width - 1) + ' V 1');
    byId('scale-text').textContent = metres + ' m';
  }

  function renderMapStatus(reference, drafts) {
    const box = byId('map-status');
    const view = state.view;
    let text = '';
    if (state.mapMode === 'cell') text = 'Inspect Cell mode: click any 2.5 m cell inside the rack · Esc returns to Select Tree (draft Fell ticks kept)';
    else if (state.mapMode === 'plant') text = 'Plant mode (snap OFF): click map for provisional Draft preview · Esc returns to Select Tree (draft Fell ticks kept)';
    else if (state.mapMode === 'spot') text = 'Spot Clear mode (snap OFF): click map for seedling-free 0.564 m Draft preview · Esc returns to Select Tree (draft Fell ticks kept)';
    else if (state.batch) text = 'Adding ' + (state.batch.confirmed.length + 1) + ' of ' + state.batch.ids.length + ' to the Fell plan…';
    else if (state.queueRunning) text = 'Queueing planting Work Plan orders in sequence…';
    else if (view.approved) {
      const summary = hooks.workTotals(view.approved.orders.length, approvedPrunes().length, approvedClears().length, approvedPlantings());
      text = summary + ' approved · nothing executed yet';
    }
    else if (currentJuvenile()) text = 'Sapling ' + currentJuvenile().juvenileId + ' · ' + speciesLabel(currentJuvenile().speciesId);
    else if (reference) text = 'Reference ' + reference + ' · ' + plural(drafts, 'draft choice', 'draft choices');
    box.hidden = text === '';
    box.textContent = text;
  }

  // ---- status marks ---------------------------------------------------------------------------------------------------

  function markPath(cls, d) { return svg('path', { class: 'ring ' + cls, d }); }
  function at(item, dx, dy) { return n3(item.u + dx) + ' ' + n3(item.v + dy); }

  function cornerFrame(item, cls, mpp) {
    const h = item.radiusM + 7 * mpp, arm = 10 * mpp;
    let d = '';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      d += 'M ' + at(item, sx * h, sy * (h - arm)) + ' L ' + at(item, sx * h, sy * h) + ' L ' + at(item, sx * (h - arm), sy * h) + ' ';
    }
    return markPath(cls, d);
  }

  function sideBrackets(item, cls, mpp) {
    const x = item.radiusM + 7 * mpp, y = 9 * mpp, arm = 5 * mpp;
    let d = '';
    for (const s of [-1, 1]) {
      d += 'M ' + at(item, s * (x - arm), -y) + ' L ' + at(item, s * x, -y) + ' L ' + at(item, s * x, y) + ' L ' + at(item, s * (x - arm), y) + ' ';
    }
    return markPath(cls, d);
  }

  function underline(item, cls, mpp, extraPx) {
    const y = item.radiusM * .8 + (extraPx || 0) * mpp, half = 10 * mpp;
    return markPath(cls, 'M ' + at(item, -half, y) + ' L ' + at(item, half, y));
  }

  const TILE = { rank: -45, status: 45, crop: 135, reference: -135 };

  function tileCentre(item, angleDeg, mpp) {
    const angle = angleDeg * Math.PI / 180, distance = item.radiusM + 9 * mpp;
    return [item.u + Math.cos(angle) * distance, item.v + Math.sin(angle) * distance];
  }

  function badge(item, angleDeg, text, kind, mpp, extra) {
    const [cx, cy] = tileCentre(item, angleDeg, mpp);
    const g = svg('g', { class: 'badge b-' + kind + (extra ? ' ' + extra : '') });
    g.append(svg('rect', { class: 'badge-bg', x: n3(cx - 10 * mpp), y: n3(cy - 10 * mpp), width: n3(20 * mpp), height: n3(20 * mpp), rx: n3(2 * mpp) }),
      svg('text', { class: 'badge-text', x: n3(cx), y: n3(cy + .5 * mpp), 'font-size': n3(10.5 * mpp) }, text));
    return g;
  }

  function tag(x, y, text, mpp) {
    const width = (text.length * 6.4 + 14) * mpp, height = 19 * mpp;
    const g = svg('g', { class: 'map-tag' });
    g.append(svg('rect', { x: n3(x - width / 2), y: n3(y - height / 2), width: n3(width), height: n3(height), rx: n3(4 * mpp) }),
      svg('text', { x: n3(x), y: n3(y + .5 * mpp), 'font-size': n3(11 * mpp) }, text));
    return g;
  }

  function tick(item, mpp, angle) {
    const [rx, ry] = tileCentre(item, angle ?? TILE.rank, mpp);
    const cx = rx + 11 * mpp, cy = ry - 11 * mpp;
    const p = (dx, dy) => n3(cx + dx * mpp) + ' ' + n3(cy + dy * mpp);
    return [svg('circle', { class: 'tick-box', cx: n3(cx), cy: n3(cy), r: n3(7 * mpp) }),
      svg('path', { class: 'tick', d: 'M ' + p(-3, 0) + ' L ' + p(-1, 2.5) + ' L ' + p(3.5, -3) })];
  }

  // Sheet v2 map badges: a symbol (action icon, status chip or marker) centred on a tile next to the crown.
  function iconBadge(item, angleDeg, symbolId, kind, mpp, sizePx, offset) {
    const [tx, ty] = tileCentre(item, angleDeg, mpp);
    const cx = tx + (offset ? offset[0] * mpp : 0), cy = ty + (offset ? offset[1] * mpp : 0);
    const s = (sizePx || 20) * mpp;
    return svg('use', { class: 'icon-badge ib-' + kind, 'data-badge': kind, href: '#' + symbolId,
      x: n3(cx - s / 2), y: n3(cy - s / 2), width: n3(s), height: n3(s) });
  }
  // Pending = dashed amber ring around the crown + clock chip; Approved = solid pale-blue ring + check chip (Sheet v2).
  function statusRing(item, cls, mpp) {
    return svg('circle', { class: 'ring ' + cls, cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM + 3 * mpp) });
  }
  // Readable status pill on the live map (repair cycle 1, F6): the exact Sheet v2 words with their icon, at a constant screen
  // size, centred just below the crown so it covers neither the crown nor the rack label (which sits above the rack).
  const STATUS_PILL = {
    pending: { symbol: 'ccf-status-pending', text: 'PENDING' },
    approved: { symbol: 'ccf-status-approved', text: 'APPROVED' },
    completed: { symbol: 'ccf-status-completed', text: 'COMPLETED · HISTORY LOG' },
  };
  // Pill size in screen pixels. The text allowance (.7 em per character) covers the bold, letter-spaced capitals, so the words
  // stay inside their own background.
  const PILL_FONT = 9, PILL_ICON = 12, PILL_PAD = 6, PILL_GAP = 3, PILL_H = 16;
  function pillSize(kind) {
    return { w: Math.ceil(PILL_PAD * 2 + PILL_ICON + PILL_GAP + STATUS_PILL[kind].text.length * PILL_FONT * .7), h: PILL_H };
  }
  // One pill at a pixel rectangle of the viewport (repair cycle 2, R3: its place is chosen by layoutCallouts, not fixed below
  // the crown, so nearby orders never cover each other's words).
  function statusPillAt(box, treeId, kind, rect, placement) {
    const spec = STATUS_PILL[kind];
    const mpp = 1 / box.scale;
    const x = box.x + rect.l * mpp, y = box.y + rect.t * mpp, w = (rect.r - rect.l) * mpp, h = (rect.b - rect.t) * mpp;
    const g = svg('g', { class: 'status-pill sp-' + kind, 'data-status-pill': kind, 'data-tree-id': treeId, 'data-placement': placement });
    g.append(svg('rect', { x: n3(x), y: n3(y), width: n3(w), height: n3(h), rx: n3(h / 2) }),
      svg('use', { href: '#' + spec.symbol, x: n3(x + PILL_PAD * mpp), y: n3(y + (h - PILL_ICON * mpp) / 2), width: n3(PILL_ICON * mpp), height: n3(PILL_ICON * mpp) }),
      svg('text', { x: n3(x + (PILL_PAD + PILL_ICON + PILL_GAP) * mpp), y: n3(y + h / 2 + .4 * mpp), 'font-size': n3(PILL_FONT * mpp) }, spec.text));
    return g;
  }
  function workMarks(item, mpp, actionSymbol, approved, pills) {
    if (pills) pills.push({ item, kind: approved ? 'approved' : 'pending' });
    return [statusRing(item, approved ? 'ring-approved' : 'ring-pending', mpp),
      iconBadge(item, TILE.status, actionSymbol, 'action', mpp, 20),
      iconBadge(item, TILE.status, approved ? 'ccf-status-approved' : 'ccf-status-pending', approved ? 'approved' : 'pending', mpp, 13, [10, 9])];
  }

  // ---- map callouts: competitor rank buttons and status pills (repair cycle 2, R1 + R3) --------------------------------------
  // Both are laid out in viewport pixels, so they keep one size at every zoom. The rank buttons (the interactive controls) are
  // placed first, then the status pills. A callout never overlaps another callout, a rack label or the selection tag, never
  // covers the centre of a crown it could be confused with, and stays inside the map viewport. Each callout that does not sit
  // right against its crown gets a short leader line back to that crown, so every button and every word names one tree. The
  // crowns themselves are never moved or scaled (F7).
  const RANK_HALF = 14, RANK_CHECK = 9, CALLOUT_GAP = 4;

  function screenOf(box, u, v) { return { x: (u - box.x) * box.scale, y: (v - box.y) * box.scale }; }
  function rectsOverlap(a, b) { return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b; }
  function overlapArea(a, b) { return Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)); }
  function grown(r, by) { return { l: r.l - by, t: r.t - by, r: r.r + by, b: r.b + by }; }
  function holds(r, p) { return p.x >= r.l && p.x <= r.r && p.y >= r.t && p.y <= r.b; }
  function insideViewport(box, r) { return r.l >= 2 && r.t >= 2 && r.r <= box.pxW - 2 && r.b <= box.pxH - 2; }
  // Boundary rule (R1/R3 boundary fixes): a callout is drawn only while its own crown can be identified in the painted map
  // viewport, which means the crown centre is inside it and so is the leader's start on the crown edge. Otherwise the callout is
  // left off the map: no button or word may float beside a crown the player cannot see. The inspector's competitor rows and the
  // Work Plan still list the tree, and panning the crown back into view brings its callout back.
  function pointInView(box, p) { return p.x >= 2 && p.y >= 2 && p.x <= box.pxW - 2 && p.y <= box.pxH - 2; }
  function anchorInView(box, line) { return !line || pointInView(box, { x: line.x1, y: line.y1 }); }
  // The whole hit area of a rank button, including the ✓ badge a chosen button shows at its top-right corner. It is reserved
  // whether or not the tree is chosen, so adding or removing a tree never moves a button.
  function rankFootprint(x, y) { return { l: x - RANK_HALF, t: y - RANK_HALF - RANK_CHECK, r: x + RANK_HALF + RANK_CHECK, b: y + RANK_HALF }; }

  // The tag and badge drawn for the selected tree (referenceMarks / inspectMarks), as viewport rectangles.
  function selectionRects(box, item, offX, offY, isReference) {
    const c = screenOf(box, item.u + offX, item.v + offY), r = item.radiusM * box.scale;
    const text = isReference ? 'Reference' + (item.isCrop ? ' · Crop' : '') : 'Selected';
    const tagW = text.length * 6.4 + 14;
    const angle = TILE.reference * Math.PI / 180, d = r + 9;
    const bx = c.x + Math.cos(angle) * d, by = c.y + Math.sin(angle) * d;
    return [{ l: c.x - tagW / 2, t: c.y - r - 22 - 10, r: c.x + tagW / 2, b: c.y - r - 22 + 10 },
      { l: bx - 10, t: by - 10, r: bx + 10, b: by + 10 }];
  }

  // The grid's axis labels (drawn above the marks by drawGrid / drawMultiLaneGrid): the metre row under the racks with its caption,
  // and the metre column on their west side, as viewport rectangles.
  function axisLabelRects(box, minU, maxU, topV, bottomV) {
    const left = (minU - box.x) * box.scale, right = (maxU - box.x) * box.scale;
    const top = (topV - box.y) * box.scale, bottom = (bottomV - box.y) * box.scale;
    const centre = (left + right) / 2;
    return [{ l: left - 14, t: bottom + 4, r: right + 14, b: bottom + 18 },
      { l: centre - 170, t: bottom + 21, r: centre + 170, b: bottom + 34 },
      { l: left - 26, t: top - 8, r: left - 4, b: bottom + 8 }];
  }

  // The map's own small overlays inside the viewport (status line, north arrow, scale bar), as viewport rectangles. They do
  // not take clicks, but a callout under them would be hard to read.
  function paneOverlayRects(box) {
    const pane = byId('map-pane');
    if (!pane || !box.inset) return [];
    const out = [];
    for (const node of [byId('map-status'), pane.querySelector('.map-orient'), pane.querySelector('.scale')]) {
      if (!node || node.hidden || !(node.offsetWidth > 0)) continue;
      const l = node.offsetLeft - box.inset.left, t = node.offsetTop - box.inset.top;
      out.push({ l, t, r: l + node.offsetWidth, b: t + node.offsetHeight });
    }
    return out;
  }

  // A leader from the crown edge towards the callout, ending at the callout's edge; null when the gap is at most minGap pixels.
  // Rank buttons always get one (minGap 0); a status pill sitting right against its crown does not need one.
  function leaderOf(c, centre, halfW, halfH, minGap) {
    const dx = centre.x - c.x, dy = centre.y - c.y, len = Math.hypot(dx, dy);
    if (len < 1e-6) return null;
    const ux = dx / len, uy = dy / len;
    const toEdge = Math.min(Math.abs(ux) > 1e-9 ? halfW / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-9 ? halfH / Math.abs(uy) : Infinity);
    if (len - c.r - toEdge <= minGap) return null;
    return { x1: c.x + ux * c.r, y1: c.y + uy * c.r, x2: centre.x - ux * toEdge, y2: centre.y - uy * toEdge };
  }
  function leaderNodes(box, line, kind, treeId) {
    const mpp = 1 / box.scale;
    const d = 'M ' + n3(box.x + line.x1 * mpp) + ' ' + n3(box.y + line.y1 * mpp) + ' L ' + n3(box.x + line.x2 * mpp) + ' ' + n3(box.y + line.y2 * mpp);
    return [svg('path', { class: 'callout-leader callout-halo', d }),
      svg('path', { class: 'callout-leader cl-' + kind, d, 'data-leader-for': treeId }),
      svg('circle', { class: 'callout-anchor cl-' + kind, cx: n3(box.x + line.x1 * mpp), cy: n3(box.y + line.y1 * mpp), r: n3(2.4 * mpp) })];
  }

  // Picks the first candidate that is free; when none is, the one with the least overlap (so a crowded map still shows every
  // callout, recorded as data-placement="crowded").
  function pickSpot(candidates, rectOf, free, penalty) {
    let fallback = null, fallbackCost = Infinity;
    for (const cand of candidates) {
      const rect = rectOf(cand);
      if (free(rect, cand)) return { cand, rect, crowded: false };
      const cost = penalty(rect, cand);
      if (cost < fallbackCost) { fallback = { cand, rect, crowded: true }; fallbackCost = cost; }
    }
    return fallback;
  }

  function layoutCallouts(box, mpp, request) {
    const discOf = (item, offX, offY) => { const s = screenOf(box, item.u + offX, item.v + offY); return { x: s.x, y: s.y, r: item.radiusM * box.scale }; };
    const blockers = request.obstacles.filter((r) => [r.l, r.t, r.r, r.b].every(Number.isFinite));
    const focusDiscs = request.focus.map((f) => discOf(f.item, f.offX, f.offY));
    const pillDiscs = request.pills.map((p) => discOf(p.item, p.offX, p.offY));
    const nodes = [];
    const ranks = [];
    const placed = [];
    const ready = Number.isFinite(box.scale) && Number.isFinite(box.pxW) && Number.isFinite(box.pxH);

    // Rank buttons radiate away from the centre of the focused cluster, nearest free ring first.
    const hub = focusDiscs.length > 0
      ? { x: focusDiscs.reduce((s, c) => s + c.x, 0) / focusDiscs.length, y: focusDiscs.reduce((s, c) => s + c.y, 0) / focusDiscs.length }
      : { x: 0, y: 0 };
    let ranksOffMap = 0, pillsOffMap = 0;
    for (const want of request.ranks) {
      const c = discOf(want.item, want.offX, want.offY);
      // Boundary rule: no map button for a competitor whose crown centre is outside the painted viewport.
      if (ready && !pointInView(box, c)) { ranksOffMap++; continue; }
      let spot = null;
      if (ready) {
        const out = Math.atan2(c.y - hub.y, c.x - hub.x);
        const outward = Math.hypot(c.x - hub.x, c.y - hub.y) > 1 ? out : -Math.PI / 4;
        const candidates = [];
        for (const ring of [20, 36, 54, 74, 96, 120, 146]) {
          const steps = [];
          for (let k = 0; k < 24; k++) steps.push(k * Math.PI / 12);
          steps.sort((a, b) => (1 - Math.cos(a)) - (1 - Math.cos(b)));
          for (const turn of steps) for (const sign of turn === 0 || turn === Math.PI ? [1] : [1, -1]) {
            const a = outward + sign * turn;
            candidates.push({ x: c.x + Math.cos(a) * (c.r + ring), y: c.y + Math.sin(a) * (c.r + ring) });
          }
        }
        // The button and the start of its leader on the crown edge must both be inside the viewport (the viewport is a
        // rectangle, so the whole leader between them is then visible too).
        const shown = (rect, p) => insideViewport(box, rect) && anchorInView(box, leaderOf(c, p, RANK_HALF, RANK_HALF, 0));
        const coversCentre = (rect) => focusDiscs.some((f) => holds(grown(rect, 3), f));
        const free = (rect, p) => shown(rect, p) && !coversCentre(rect) &&
          !placed.some((q) => rectsOverlap(grown(rect, CALLOUT_GAP), q)) && !blockers.some((o) => rectsOverlap(grown(rect, 2), o));
        const penalty = (rect, p) => (shown(rect, p) ? 0 : 1e6) + (coversCentre(rect) ? 1e5 : 0) +
          placed.reduce((s, q) => s + 100 * overlapArea(rect, q), 0) + blockers.reduce((s, o) => s + overlapArea(rect, o), 0);
        spot = pickSpot(candidates, (p) => rankFootprint(p.x, p.y), free, penalty);
        if (!spot || !shown(spot.rect, spot.cand)) { ranksOffMap++; continue; }
      }
      const x = spot ? spot.cand.x : c.x, y = spot ? spot.cand.y : c.y;
      if (spot) {
        placed.push(spot.rect);
        const line = leaderOf(c, { x, y }, RANK_HALF, RANK_HALF, 0);
        if (line) nodes.push(...leaderNodes(box, line, 'rank', want.treeId));
      }
      ranks.push({ treeId: want.treeId, rank: want.rank, chosen: want.chosen, x: box.x + x * mpp, y: box.y + y * mpp,
        placement: spot && spot.crowded ? 'crowded' : 'clear' });
    }

    // Status pills, in tree-id order so a cluster keeps the same arrangement from one frame to the next.
    const order = request.pills.map((p, i) => i).sort((a, b) => String(request.pills[a].item.treeId).localeCompare(String(request.pills[b].item.treeId)));
    const pillNodes = [];
    for (const i of order) {
      const want = request.pills[i], c = pillDiscs[i];
      const { w, h } = pillSize(want.kind);
      const below = { l: c.x - w / 2, t: c.y + c.r + 4 };
      // Boundary rule: no map pill for an order whose crown centre is outside the painted viewport.
      if (ready && !pointInView(box, c)) { pillsOffMap++; continue; }
      let spot = null;
      if (ready) {
        const step = h + 5;
        const candidates = [];
        for (let k = 0; k <= 7; k++) {
          for (const dx of [0, -(w / 2 + 8), w / 2 + 8, -(w + 14), w + 14]) {
            candidates.push({ l: c.x - w / 2 + dx, t: c.y + c.r + 4 + k * step });
            candidates.push({ l: c.x - w / 2 + dx, t: c.y - c.r - 4 - h - k * step });
          }
        }
        for (let k = -4; k <= 4; k++) {
          candidates.push({ l: c.x + c.r + 8, t: c.y - h / 2 + k * step });
          candidates.push({ l: c.x - c.r - 8 - w, t: c.y - h / 2 + k * step });
        }
        // Keep each candidate inside the viewport, then try the closest to the crown first (the default spot, just below the
        // crown, wins whenever it is free).
        const clamp = (cand) => ({ l: Math.min(Math.max(cand.l, 3), box.pxW - w - 3), t: Math.min(Math.max(cand.t, 3), box.pxH - h - 3) });
        const reach = (cand) => {
          const nx = Math.max(cand.l, Math.min(c.x, cand.l + w)), ny = Math.max(cand.t, Math.min(c.y, cand.t + h));
          return Math.hypot(nx - c.x, ny - c.y) + (cand.t < c.y ? 1 : 0) + Math.abs(cand.l + w / 2 - c.x) * .02;
        };
        const seen = new Set();
        const list = candidates.map(clamp).filter((cand) => {
          const key = Math.round(cand.l) + ',' + Math.round(cand.t);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).sort((a, b) => reach(a) - reach(b));
        const coversCentre = (rect) => pillDiscs.some((d) => holds(grown(rect, 2), d)) || focusDiscs.some((d) => holds(grown(rect, 2), d));
        // The whole pill, and the start of its leader on the crown edge when it needs one, must be inside the viewport.
        const shown = (rect) => insideViewport(box, rect) &&
          anchorInView(box, leaderOf(c, { x: (rect.l + rect.r) / 2, y: (rect.t + rect.b) / 2 }, w / 2, h / 2, 7));
        const free = (rect) => shown(rect) && !coversCentre(rect) &&
          !placed.some((p) => rectsOverlap(grown(rect, 3), p)) && !blockers.some((o) => rectsOverlap(grown(rect, 2), o));
        const penalty = (rect) => (shown(rect) ? 0 : 1e6) + placed.reduce((s, p) => s + 100 * overlapArea(rect, p), 0) +
          blockers.reduce((s, o) => s + overlapArea(rect, o), 0) + (coversCentre(rect) ? 50 : 0);
        spot = pickSpot(list, (cand) => ({ l: cand.l, t: cand.t, r: cand.l + w, b: cand.t + h }), free, penalty);
        if (!spot || !shown(spot.rect)) { pillsOffMap++; continue; }
      }
      const rect = spot ? spot.rect : { l: below.l, t: below.t, r: below.l + w, b: below.t + h };
      placed.push(rect);
      const line = leaderOf(c, { x: (rect.l + rect.r) / 2, y: (rect.t + rect.b) / 2 }, w / 2, h / 2, 7);
      if (line) nodes.push(...leaderNodes(box, line, want.kind, want.item.treeId));
      const placement = spot && spot.crowded ? 'crowded' : Math.abs(rect.l - below.l) < .5 && Math.abs(rect.t - below.t) < .5 ? 'below' : 'moved';
      pillNodes.push(statusPillAt(box, want.item.treeId, want.kind, rect, placement));
    }
    const group = svg('g', { class: 'map-callouts', 'data-map-callouts': String(ranks.length + pillNodes.length),
      'data-ranks-off-map': String(ranksOffMap), 'data-pills-off-map': String(pillsOffMap) });
    group.append(...nodes, ...pillNodes);
    return { group, ranks };
  }

  function statusMarks(item, mpp, life, pills) {
    const marks = [];
    // Rule 5: Retained crop tree framed by double gold ring + white C on a dark disc (#ccf-crop-ring), never sawn lumber.
    if (item.isCrop) {
      const span = Math.max(item.radiusM * 1.22, item.radiusM + 5 * mpp);
      marks.push(svg('use', { class: 'deco crop-ring', href: '#ccf-crop-ring',
        x: n3(item.u - span), y: n3(item.v - span), width: n3(2 * span), height: n3(2 * span) }));
    }
    if (item.status === 'PendingFell') {
      marks.push(...workMarks(item, mpp, 'ccf-action-fell', false, pills));
    } else if (item.status === 'ApprovedFell') {
      marks.push(...workMarks(item, mpp, 'ccf-action-fell', true, pills));
    } else if (item.status === 'Felled') {
      // A standing snag (NaturalDead) is drawn by its crown art itself (the Sheet v2 deadwood picture), so it needs no badge.
      const d = Math.min(item.radiusM * .45, 6 * mpp);
      marks.push(svg('path', { class: 'stump-x', d: 'M ' + n3(item.u - d) + ' ' + n3(item.v - d) + ' L ' + n3(item.u + d) + ' ' +
        n3(item.v + d) + ' M ' + n3(item.u - d) + ' ' + n3(item.v + d) + ' L ' + n3(item.u + d) + ' ' + n3(item.v - d) }),
        iconBadge(item, TILE.status, 'ccf-status-completed', 'executed', mpp, 18));
      if (pills) pills.push({ item, kind: 'completed' });
    }
    return marks;
  }

  function competitorMarks(item, rank, chosen, mpp, angle) {
    const marks = [underline(item, chosen ? 'ring-draft' : 'ring-competitor', mpp, 0)];
    marks.push(badge(item, angle ?? TILE.rank, String(rank), 'rank', mpp, chosen ? 'chosen' : null));
    if (chosen) marks.push(...tick(item, mpp, angle));
    return marks;
  }

  function renderRankLayer(ranks, box) {
    const layer = byId('rank-layer');
    const active = document.activeElement;
    const focusKey = active && layer.contains(active) ? active.getAttribute('data-focus-key') : null;
    const planLocked = state.view.approved !== null;
    const frozenNow = state.lock !== null || state.batch !== null;
    const buttons = ranks.map((r) => {
      const why = blockedReason(state.areaId, r.treeId) ||
        (planLocked ? 'The plan is approved, so editing is locked' : frozenNow ? 'Please wait' : null);
      const button = el('button', { type: 'button', class: 'rank-toggle', 'data-rank-toggle': r.treeId, 'data-rank': r.rank,
        'data-rank-placement': r.placement || null,
        'data-focus-key': 'rank:' + r.treeId, 'aria-pressed': String(r.chosen && !why), 'aria-disabled': why ? 'true' : null,
        'aria-label': 'Competitor ' + r.rank + ', tree ' + r.treeId + ', Fell draft' + (why ? ' (' + why + ')' : ''),
        title: 'Competitor ' + r.rank + ' · ' + r.treeId + (why ? ' · ' + why : r.chosen ? ' · in the Fell draft (click to remove)' : ' · click to add to the Fell draft') },
      String(r.rank));
      if (button.style) {
        button.style.left = n3((r.x - box.x) * box.scale) + 'px';
        button.style.top = n3((r.y - box.y) * box.scale) + 'px';
      }
      return button;
    });
    layer.replaceChildren(...buttons);
    layer.hidden = buttons.length === 0;
    if (focusKey) {
      const again = layer.querySelector('[data-focus-key="' + CSS.escape(focusKey) + '"]');
      if (again) again.focus();
    }
  }

  function onRankToggle(event) {
    const button = event.target.closest('[data-rank-toggle]');
    if (!button) return;
    event.stopPropagation();
    const treeId = button.getAttribute('data-rank-toggle');
    if (button.getAttribute('aria-disabled') === 'true') {
      announce('Competitor ' + button.getAttribute('data-rank') + ', ' + treeId + ', cannot be chosen: ' +
        (blockedReason(state.areaId, treeId) || (state.view.approved ? 'the plan is approved, so editing is locked' : 'please wait')) + '.');
      return;
    }
    hooks.toggleDraft(treeId, button.getAttribute('aria-pressed') !== 'true');
  }

  function referenceMarks(item, mpp, withTag) {
    const marks = [cornerFrame(item, 'ring-halo', mpp), cornerFrame(item, 'ring-reference', mpp),
      badge(item, TILE.reference, 'R', 'reference', mpp)];
    if (withTag) marks.push(tag(item.u, item.v - item.radiusM - 22 * mpp, 'Reference' + (item.isCrop ? ' · Crop' : ''), mpp));
    return marks;
  }

  function inspectMarks(item, mpp, withTag) {
    const marks = [sideBrackets(item, 'ring-halo', mpp), sideBrackets(item, 'ring-inspect', mpp),
      badge(item, TILE.reference, 'I', 'inspect', mpp)];
    if (withTag) marks.push(tag(item.u, item.v - item.radiusM - 22 * mpp, 'Selected', mpp));
    return marks;
  }

  function pruneMarks(areaId, item, mpp, pills) {
    const ps = pruneStatusOf(areaId, item.treeId);
    if (!ps || !ps.planState) return [];
    return workMarks(item, mpp, 'ccf-action-prune', ps.planState !== 'PendingPrune', pills);
  }

  // ---- tutorial map aids (TUT-P1-R15, R16) ---------------------------------------------------------------------------
  // Presentation geometry only: ticks at a fixed 5 m spacing of engine world metres and one ring of fixed teaching radius,
  // placed with this renderer's own projection. Neither is an engine rule, neither judges spacing, and neither takes clicks.
  const RULER_STEP_M = 5;
  const CROP_SPACING_RING_M = 10; // teaching display constant: the lower end of the owner's 10–12 m rule of thumb (spec A-05)

  // frame: the woodland outline's world-metre bounds plus toU/toV projections. Ruler sits in the margin outside the outline,
  // along the north (x) and west (z) borders, labelled with engine world coordinates. Sizes are in screen pixels (× mpp),
  // so the ruler looks the same at every zoom. avoid: pixel boxes (world units) that north labels must not overlap.
  function drawRuler(frame, mpp, avoid) {
    const nodes = [];
    const north = frame.toV(frame.maxZ);
    const west = frame.toU(frame.minX);
    const font = n3(10 * mpp);
    const isMajor = (m) => Math.abs(Math.round(m)) % 10 === 0;
    for (let x = Math.ceil(frame.minX / RULER_STEP_M - 1e-9) * RULER_STEP_M; x <= frame.maxX + 1e-6; x += RULER_STEP_M) {
      const u = frame.toU(x);
      const major = isMajor(x);
      nodes.push(svg('line', { class: 'ruler-tick' + (major ? ' major' : ''), 'data-ruler-axis': 'x', 'data-ruler-m': Math.round(x),
        x1: n3(u), y1: n3(north - 1.5 * mpp), x2: n3(u), y2: n3(north - (major ? 6 : 3.5) * mpp) }));
      if (!major) continue;
      const text = Math.round(x) + ' m';
      const y = north - (avoid ? 14 : 10) * mpp;
      const half = (text.length * 3.2 + 2) * mpp;
      if (avoid && avoid.some((b) => u + half > b.x1 && u - half < b.x2)) continue;
      nodes.push(svg('text', { class: 'ruler-label', 'data-ruler-label': 'x', x: n3(u), y: n3(y + 3.5 * mpp), 'text-anchor': 'middle',
        'font-size': font }, text));
    }
    for (let z = Math.ceil(frame.minZ / RULER_STEP_M - 1e-9) * RULER_STEP_M; z <= frame.maxZ + 1e-6; z += RULER_STEP_M) {
      const v = frame.toV(z);
      const major = isMajor(z);
      nodes.push(svg('line', { class: 'ruler-tick' + (major ? ' major' : ''), 'data-ruler-axis': 'z', 'data-ruler-m': Math.round(z),
        x1: n3(west - 1.5 * mpp), y1: n3(v), x2: n3(west - (major ? 6 : 3.5) * mpp), y2: n3(v) }));
      if (major) {
        nodes.push(svg('text', { class: 'ruler-label', 'data-ruler-label': 'z', x: n3(west - 8 * mpp), y: n3(v + 3.5 * mpp),
          'text-anchor': 'end', 'font-size': font }, Math.round(z) + ' m'));
      }
    }
    byId('ruler').replaceChildren(...nodes);
  }

  function polygonFrame(polygon, toU, toV) {
    const xs = polygon.map((p) => p.xm);
    const zs = polygon.map((p) => p.zm);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), toU, toV };
  }

  // The faint 10 m ring around the selected tree when it is a Crop Tree (engine flag), or while a tutorial Crop Tree
  // selection step is active and the selected tree is living. Unclipped and non-interactive. Plus the focal Crop Tree halo.
  function spacingRingNodes(areaId, item, mpp) {
    const nodes = [];
    if (item) {
      const living = item.status === 'Living' || item.status === 'PendingFell' || item.status === 'ApprovedFell';
      if (item.isCrop || (state.tutorialRingWhileSelecting && living)) {
        nodes.push(svg('circle', { class: 'spacing-ring', 'data-spacing-ring': item.treeId, cx: n3(item.u), cy: n3(item.v), r: CROP_SPACING_RING_M }));
      }
    }
    const halo = state.tutorialHalo;
    if (halo && halo.areaId === areaId) {
      const focal = itemOf(areaId, halo.treeId);
      if (focal) nodes.push(svg('circle', { class: 'tutorial-halo', 'data-tutorial-halo': focal.treeId, cx: n3(focal.u), cy: n3(focal.v),
        r: n3(focal.radiusM + 6 * mpp) }));
    }
    return nodes;
  }

  // ---- grid and legend ------------------------------------------------------------------------------------------------

  function drawGrid(area, mpp, scale) {
    const side = area.extent.sideM;
    const minX = area.extent.minXM;
    const minZ = area.extent.minZM;
    const step = 5 * scale >= 26 ? 5 : 10;
    const reach = 80;
    const lines = [];
    const labels = [];
    const font = n3(10 * mpp);
    for (let x = Math.ceil((minX - reach) / step) * step; x <= minX + side + reach; x += step) {
      const u = x - minX;
      lines.push(svg('line', { class: 'grid-line', x1: n3(u), y1: -reach, x2: n3(u), y2: side + reach }));
      if (x >= minX - 1e-9 && x <= minX + side + 1e-9) {
        labels.push(svg('text', { class: 'grid-label', x: n3(u), y: n3(side + 14 * mpp), 'text-anchor': 'middle', 'font-size': font }, x));
      }
    }
    for (let z = Math.ceil((minZ - reach) / step) * step; z <= minZ + side + reach; z += step) {
      const v = minZ + side - z;
      // West-edge z labels now come from the tutorial border ruler (labelled "N m" ticks), so they are not repeated here.
      lines.push(svg('line', { class: 'grid-line', x1: -reach, y1: n3(v), x2: side + reach, y2: n3(v) }));
    }
    labels.push(svg('text', { class: 'grid-label', x: n3(side / 2), y: n3(side + 30 * mpp), 'text-anchor': 'middle', 'font-size': font },
      'X metres east · Z metres north'));
    byId('grid').replaceChildren(...lines);
    byId('grid-in').replaceChildren(...lines.map((line) => line.cloneNode(false)));
    byId('furniture').replaceChildren(...labels);
  }

  function legendIcon(draw) {
    const icon = svg('svg', { viewBox: '-1.9 -1.9 3.8 3.8', 'aria-hidden': 'true', focusable: 'false' });
    const mpp = .075;
    const item = { u: 0, v: 0, radiusM: 1, treeId: 'legend', status: 'Living', isCrop: false };
    icon.append(svg('circle', { class: 'swatch-ground', cx: 0, cy: 0, r: 1.85 }));
    icon.append(...draw(item, mpp));
    return icon;
  }

  function legendUse(symbolId, span) {
    const s = span || 1.35;
    return [svg('use', { href: '#' + symbolId, x: -s, y: -s, width: 2 * s, height: 2 * s })];
  }
  // Legend crowns show the same sprite symbol the map uses (variant 1 of the species).
  function legendCrown(speciesId, span) { return legendUse(crownSymbolId(speciesId, 1), span || 1.25); }

  // Scots pine & site-moisture legend entries appear only when the woodland actually carries them (the default 16-symbol
  // legend of every other woodland is unchanged).
  function scotsPineLegendEntries() {
    const sp = scotsPineEcology();
    if (!sp) return [];
    const out = [];
    if (sp.livingPineAdults > 0 || sp.activePlantedPine > 0 || sp.recruits.length > 0) {
      out.push({ key: 'pine', name: 'Scots pine', short: 'Pine', description: 'Open tufted conifer crown, straight-down view', draw: () => legendCrown('scots-pine') });
    }
    if (sp.recruits.length > 0) {
      out.push({ key: 'pine-recruit', name: 'Scots pine recruit', short: 'Pine recruit', description: 'Natural local-seed juvenile (dashed ring)', draw: () => [
        svg('circle', { class: 'pine-recruit-ring', cx: 0, cy: 0, r: 1.2 }), ...legendUse('ccf-sapling-pine', 0.95)] });
    }
    if (sp.site.mode === 'DryRidgeMoistSlope') {
      out.push({ key: 'moisture-zones', name: 'Site moisture zones', short: 'Dry | Moist', description: sp.site.wholeStandLabel, draw: () => [
        svg('rect', { class: 'moisture-zone moisture-zone-dry', x: -1.6, y: -1.6, width: 1.6, height: 3.2 }),
        svg('rect', { class: 'moisture-zone moisture-zone-moist', x: 0, y: -1.6, width: 1.6, height: 3.2 }),
        svg('line', { class: 'moisture-zone-edge', x1: 0, y1: -1.6, x2: 0, y2: 1.6 })] });
    }
    return out;
  }

  // Full custom woodland Part 2: one legend entry per class that the authoritative grid actually contains.
  function customMoistureLegendEntries() {
    const areas = allAreas() || [];
    const cells = areas.flatMap((area) => area.moistureCells || []);
    if (cells.length === 0) return [];
    const seen = new Set(cells.map((cell) => cell.moistureClass));
    const labels = {
      DryFreeDraining: 'Dry free-draining',
      FreshMoistMineral: 'Fresh moist mineral',
      SeasonallyWetAerated: 'Seasonally wet, aerated',
      WetMovingAlluvial: 'Wet moving-water alluvial',
      StagnantPoorBog: 'Stagnant poor bog (habitat caution)',
    };
    return [...seen].map((moistureClass) => ({
      key: 'custom-moisture-' + moistureClass,
      name: labels[moistureClass] || moistureClass,
      short: '2.5 m cell',
      description: 'Painted 2.5 m moisture cell from the authoritative custom grid',
      draw: () => [svg('rect', { class: 'moisture-cell cwb-cell-' + moistureClass, x: -1.6, y: -1.6, width: 3.2, height: 3.2 })],
    }));
  }

  // Downy birch & Common alder legend entries appear only when the woodland actually carries them (every other legend unchanged).
  function birchAlderLegendEntries() {
    const ba = birchAlderEcology();
    if (!ba) return [];
    const out = [];
    const birch = ba.species.find((s) => s.speciesId === 'downy-birch');
    const alder = ba.species.find((s) => s.speciesId === 'common-alder');
    if (birch && (birch.livingAdults > 0 || birch.activePlanted > 0 || birch.activeRecruits > 0)) {
      out.push({ key: 'birch', name: 'Downy birch', short: 'Birch', description: 'Light, loose broadleaf crown, straight-down view', draw: () => legendCrown('downy-birch') });
    }
    if (alder && (alder.livingAdults > 0 || alder.activePlanted > 0 || alder.activeRecruits > 0)) {
      out.push({ key: 'alder', name: 'Common alder', short: 'Alder', description: 'Rounder wet-site broadleaf crown', draw: () => legendCrown('common-alder') });
    }
    if ((birch && birch.activeRecruits > 0) || (alder && alder.activeRecruits > 0)) {
      out.push({ key: 'native-recruit', name: 'Birch / alder recruit', short: 'Recruit', description: 'Natural local-seed juvenile (dashed ring)',
        draw: () => [svg('circle', { class: 'native-recruit-ring', cx: 0, cy: 0, r: 1.2 }), ...legendUse('ccf-sapling-birch', 0.95)] });
    }
    if (ba.site.mode === 'WetValleyAndSlope') {
      out.push({ key: 'moisture-zones', name: 'Wet valley & slope', short: 'Valley | Slope', description: ba.site.wholeStandLabel, draw: () => [
        svg('rect', { class: 'moisture-zone moisture-zone-wet', x: -1.6, y: 0, width: 3.2, height: 1.6 }),
        svg('rect', { class: 'moisture-zone moisture-zone-moist', x: -1.6, y: -1.6, width: 3.2, height: 1.6 }),
        svg('line', { class: 'moisture-zone-edge', x1: -1.6, y1: 0, x2: 1.6, y2: 0 })] });
    }
    return out;
  }

  function legendEntries() {
    return [...baseLegendEntries(), ...scotsPineLegendEntries(), ...birchAlderLegendEntries(), ...customMoistureLegendEntries()];
  }

  function baseLegendEntries() {
    const dl = deadwoodLifecycle();
    return [
      { key: 'sitka', name: 'Sitka spruce', short: 'Sitka', description: 'Radial conifer crown', draw: () => legendCrown('sitka-spruce') },
      { key: 'oak', name: 'Sessile oak', short: 'Oak', description: 'Lobed broadleaf crown', draw: () => legendCrown('sessile-oak') },
      { key: 'beech', name: 'European beech', short: 'Beech', description: 'Dense rounded broadleaf', draw: () => legendCrown('beech') },
      { key: 'selected', name: 'Selected tree', short: 'Selected', description: 'Bright corner reticle around the crown', draw: () => legendUse('ccf-selected-tree', 1.6) },
      { key: 'crop', name: 'Retained Crop Tree · C', short: 'Crop · C', description: 'Double gold ring + white C on a dark disc', draw: () => legendUse('ccf-crop-tree', 1.6) },
      { key: 'reference', name: 'Reference · R / Comp. 1–5', short: 'Ref · R', description: 'Pinned reference & top 5', draw: (item, mpp) => [...legendCrown('sitka-spruce', 1.0), ...referenceMarks(item, mpp, false)] },
      { key: 'fell', name: 'Fell', short: 'Fell', description: 'Work Plan action: fell this tree', draw: () => legendUse('ccf-action-fell', 1.5) },
      { key: 'prune', name: 'Prune', short: 'Prune', description: 'Work Plan action: one pruning lift', draw: () => legendUse('ccf-action-prune', 1.5) },
      { key: 'pending', name: 'PENDING', short: 'PENDING', description: 'Dashed amber ring + clock · queued, not approved', draw: () => legendUse('ccf-status-pending', 1.5) },
      { key: 'approved', name: 'APPROVED', short: 'APPROVED', description: 'Solid pale-blue ring + check · awaiting Execute', draw: () => legendUse('ccf-status-approved', 1.5) },
      { key: 'felled', name: 'COMPLETED · HISTORY LOG', short: 'COMPLETED', description: 'Executed work, kept in the History Log (stump)', draw: () => legendUse('ccf-status-completed', 1.5) },
      { key: 'standing-dead', name: dl ? dl.postureLabels.Standing : 'Deadwood · natural dead', short: dl ? 'Snag' : 'Deadwood',
        description: dl ? 'Bare snag · fades and greys as it decays' : 'Bare natural-mortality snag', draw: () => legendUse('ccf-deadwood', 1.6) },
      { key: 'fallen-log', name: dl ? dl.postureLabels.Fallen : 'Fallen log (schematic)', short: 'Fallen log',
        description: dl ? 'Log · fades and greys as it decays' : 'Direction schematic, not simulated', draw: () => [svg('use', { href: '#ccf-log', x: -1.45, y: -0.55, width: 2.9, height: 1.1 })] },
      { key: 'plant', name: 'Plant · young tree', short: 'Plant', description: 'Planted sapling (species dot on the map)', draw: () => legendUse('ccf-action-plant', 1.5) },
      { key: 'shelter-active', name: 'Active Shelter (< 8 yr)', short: 'Shelter', description: 'Cyan mesh tube protecting a planted sapling', draw: () => legendUse('ccf-action-shelter', 1.5) },
      { key: 'shelter-expired', name: 'Expired Shelter (8+ yr)', short: 'Expired', description: 'Weathered broken mesh + X · map state only', draw: () => legendUse('ccf-action-shelter-expired', 1.5) },
      { key: 'spot-clear', name: 'Spot Clear (~1 m²)', short: 'Spot Clear', description: 'Dashed soil ring r 0.564 m · no seedling inside', draw: () => legendUse('ccf-action-spot', 1.5) },
      { key: 'clear-undergrowth', name: 'Clear Undergrowth', short: 'Clear cell', description: 'Whole 2.5 m cell · spares seedlings', draw: () => legendUse('ccf-action-clear', 1.5) },
      { key: 'seedlings', name: 'Natural regeneration cohort', short: 'Regen', description: 'Cell-level seedling presence only', draw: () => legendUse('ccf-natural-seedlings', 1.5) },
      { key: 'undergrowth', name: 'Bramble / bracken', short: 'Undergrowth', description: 'Undergrowth overlay: thorny bramble vs feathered bracken hatch', draw: () => legendUse('ccf-undergrowth', 1.6) },
      { key: 'browse', name: 'Browse marker', short: 'Browsed', description: 'Planted sapling browsed in its last assessment', draw: () => legendUse('ccf-browse', 1.5) },
      { key: 'boundary', name: 'Rack boundary', short: 'Boundary', description: 'Actual rack extent', draw: null },
    ];
  }

  function boundarySwatch() {
    const boundary = svg('svg', { viewBox: '-1.9 -1.9 3.8 3.8', 'aria-hidden': 'true', focusable: 'false' });
    boundary.append(svg('rect', { class: 'legend-exterior', x: -1.85, y: -1.85, width: 3.7, height: 3.7, rx: .3 }),
      svg('polygon', { class: 'legend-area', points: '-1.3,-1 1.2,-1.35 1.35,1.2 -1.2,1.3' }));
    return boundary;
  }

  let legendSignature = null;
  function renderLegend() {
    const entries = legendEntries();
    legendSignature = entries.map((e) => e.key + ':' + e.description).join('|');
    const items = entries.map((entry) => el('li', { 'data-legend-key': entry.key },
      entry.draw ? legendIcon(entry.draw) : boundarySwatch(),
      el('span', null, el('span', { class: 'legend-name' }, entry.name), el('span', { class: 'legend-desc' }, entry.description))));
    byId('legend').replaceChildren(...items);
    const heading = byId('legend-heading');
    if (heading) heading.textContent = 'Full map legend (' + entries.length + ' symbols)';
  }

  function renderCompactLegend() {
    const host = byId('legend-compact-items');
    if (!host) return;
    const lens = currentLens();
    const all = legendEntries();
    // The full legend follows the woodland: Scots pine / moisture entries join it only when the woodland carries them.
    if (all.map((e) => e.key + ':' + e.description).join('|') !== legendSignature && byId('legend')) renderLegend();
    const byKey = new Map(all.map((e) => [e.key, e]));
    const keys = lens.legendKeys.slice();
    if (lens.id === 'harvesting' && state.stage4?.jayWindstorms?.exposure) keys.push('fallen-log');
    // Standing deadwood & decay: snags and logs are drawn in the Trees and Harvesting lenses too, so their key joins them.
    if (deadwoodLifecycle() && (lens.id === 'trees' || lens.id === 'harvesting')) {
      for (const key of ['standing-dead', 'fallen-log']) if (!keys.includes(key)) keys.push(key);
    }
    if (state.overlay === 'seedlings' && !keys.includes('seedlings')) keys.unshift('seedlings');
    if (state.overlay === 'undergrowth' && !keys.includes('clear-undergrowth')) keys.push('clear-undergrowth');
    if (state.overlay === 'undergrowth' && !keys.includes('undergrowth')) keys.unshift('undergrowth');
    const chips = keys.map((key) => {
      const entry = byKey.get(key);
      if (!entry) return null;
      return el('span', { class: 'legend-chip', 'data-legend-chip': key, title: entry.name + ' — ' + entry.description },
        entry.draw ? legendIcon(entry.draw) : boundarySwatch(),
        el('span', { class: 'legend-chip-label' }, entry.short));
    }).filter(Boolean);
    host.replaceChildren(...chips);
    const ctx = byId('legend-context-label');
    if (ctx) ctx.textContent = lens.label + ' key:';
    const toggle = byId('legend-toggle');
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(Boolean(state.legendExpanded)));
      toggle.textContent = state.legendExpanded ? 'Hide full legend ▴' : 'Full legend ▾';
    }
    const panel = byId('legend-panel');
    if (panel) panel.hidden = !state.legendExpanded;
  }

  function setLegendExpanded(expanded, moveFocus) {
    state.legendExpanded = Boolean(expanded);
    state.legendHidden = !state.legendExpanded;
    const ws = byId('workspace');
    if (ws) ws.setAttribute('data-legend', state.legendExpanded ? 'expanded' : 'compact');
    const panel = byId('legend-panel');
    if (panel) panel.hidden = !state.legendExpanded;
    const toggle = byId('legend-toggle');
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(state.legendExpanded));
      toggle.textContent = state.legendExpanded ? 'Hide full legend ▴' : 'Full legend ▾';
    }
    const hideBtn = byId('legend-hide');
    if (hideBtn) hideBtn.setAttribute('aria-expanded', String(state.legendExpanded));
    // The open legend takes the right-hand column, so refit the racks beside it (repair cycle 1, F2).
    if (state.view && typeof hooks.renderAll === 'function') hooks.renderAll();
    if (moveFocus) {
      const target = state.legendExpanded ? hideBtn : toggle;
      if (target && !target.hidden) target.focus();
    }
    announce(state.legendExpanded ? 'Full map legend expanded (' + legendEntries().length + ' symbols). Press Escape to collapse.'
      : 'Full map legend collapsed to compact contextual key.');
  }

  // ---- MapRenderer contract implementation (SPEC-multi-2d-renderer-seam-v1-V1) ----------------------------------------

  let mounted = false;
  let rendererDeps = null;
  let mapClickHandler = null;
  let rankClickHandler = null;

  function sampleElevationAt(areaId, u, v) {
    const s4 = s4Area(areaId);
    if (s4 && Array.isArray(s4.ground) && s4.ground.length > 0) {
      let best = null;
      let bestDistSq = Infinity;
      for (const cell of s4.ground) {
        if (!cell || typeof cell.centreU !== 'number' || typeof cell.centreV !== 'number') continue;
        const du = u - cell.centreU;
        const dv = v - cell.centreV;
        const d2 = du * du + dv * dv;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = cell;
        }
      }
      if (best) return elevationOf(best);
    }
    return DEFAULT_ELEVATION_M;
  }

  function hitTestClientPoint(clientX, clientY, target) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const mapEl = byId('map');
    const matrix = mapEl && typeof mapEl.getScreenCTM === 'function' ? mapEl.getScreenCTM() : null;
    if (!matrix) return null;
    const svgPoint = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    const resolved = resolveMapPoint(svgPoint.x, svgPoint.y);
    if (!resolved || !resolved.area) return null;
    const area = resolved.area;
    const world = worldFromMap(area, resolved.u, resolved.v);
    const pjEl = target && target.closest ? target.closest('[data-juvenile-id]') : null;
    const juvenileId = pjEl ? pjEl.getAttribute('data-juvenile-id') : null;
    const juvenileAreaId = pjEl ? (pjEl.getAttribute('data-area-id') || area.areaId) : null;
    return Object.freeze({
      areaId: area.areaId,
      u: resolved.u,
      v: resolved.v,
      xM: world.xM,
      zM: world.zM,
      elevationM: sampleElevationAt(area.areaId, resolved.u, resolved.v),
      juvenileId,
      juvenileAreaId,
    });
  }

  function emitIntent(intent) {
    if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
      return rendererDeps.onIntent(intent);
    }
    return undefined;
  }

  function getCameraState() {
    const area = currentArea();
    const fit = state.zoom === ZOOMS[0];
    if (!area) {
      return Object.freeze({
        zoom: state.zoom,
        isFit: fit,
        canZoomIn: false,
        canZoomOut: false,
        canPanNorth: false,
        canPanSouth: false,
        canPanWest: false,
        canPanEast: false,
      });
    }
    const box = viewBox(area);
    return Object.freeze({
      zoom: state.zoom,
      isFit: fit,
      canZoomIn: state.zoom !== ZOOMS[ZOOMS.length - 1],
      canZoomOut: !fit,
      canPanNorth: !fit && Boolean(box.north),
      canPanSouth: !fit && Boolean(box.south),
      canPanWest: !fit && Boolean(box.west),
      canPanEast: !fit && Boolean(box.east),
    });
  }

  function setCamera(command) {
    const cmd = command && typeof command === 'object' ? command : { kind: MAP_CAMERA_COMMANDS.SYNC };
    const area = currentArea();
    if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) {
      state.zoom = ZOOMS[0];
      state.centre = null;
      if (area) renderMap(true);
      return getCameraState();
    }
    if (cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      if (!area) return getCameraState();
      const step = Number(cmd.step) || 0;
      const index = ZOOMS.indexOf(state.zoom);
      const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, index + step))];
      if (next === state.zoom) return getCameraState();
      if (state.zoom === ZOOMS[0]) {
        const anchor = cmd.anchor !== undefined ? cmd.anchor : (selectedId() ? itemOf(area.areaId, selectedId()) : null);
        state.centre = anchor ? { u: anchor.u, v: anchor.v } : null;
      } else {
        state.centre = usableCentre(viewBox(area));
      }
      state.zoom = next;
      if (next === ZOOMS[0]) state.centre = null;
      else state.centre = usableCentre(viewBox(area));
      renderMap(true);
      return getCameraState();
    }
    if (cmd.kind === MAP_CAMERA_COMMANDS.PAN) {
      if (!area || state.zoom === ZOOMS[0]) return getCameraState();
      const east = Number(cmd.east) || 0;
      const south = Number(cmd.south) || 0;
      const box = viewBox(area);
      const centre = usableCentre(box);
      state.centre = { u: centre.u + east * box.uw / 4, v: centre.v + south * box.uh / 4 };
      state.centre = usableCentre(viewBox(area));
      renderMap(true);
      return getCameraState();
    }
    if (area) renderMap(true);
    return getCameraState();
  }

  function mountRenderer(container, deps) {
    if (deps && typeof deps === 'object') rendererDeps = deps;
    initFloorDefs();
    renderLegend();
    renderCompactLegend();
    if (mounted) return;
    const mapEl = byId('map');
    const rankEl = byId('rank-layer');
    mapClickHandler = (event) => {
      const hit = hitTestClientPoint(event.clientX, event.clientY, event.target);
      if (!hit) return;
      if (state.mapMode === 'tree' && hit.juvenileId) {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.JUVENILE_PICK, {
          areaId: hit.juvenileAreaId || hit.areaId,
          juvenileId: hit.juvenileId,
        }));
        return;
      }
      emitIntent(createMapIntent(MAP_INTENT_KINDS.POINT_CLICK, {
        areaId: hit.areaId,
        u: hit.u,
        v: hit.v,
        xM: hit.xM,
        zM: hit.zM,
        elevationM: hit.elevationM,
      }));
    };
    rankClickHandler = (event) => {
      const button = event.target && event.target.closest ? event.target.closest('[data-rank-toggle]') : null;
      if (!button) return;
      event.stopPropagation();
      if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.RANK_TOGGLE, {
          areaId: state.areaId,
          treeId: button.getAttribute('data-rank-toggle'),
          rank: Number(button.getAttribute('data-rank') || 0),
          pressed: button.getAttribute('aria-pressed') === 'true',
          disabled: button.getAttribute('aria-disabled') === 'true',
        }));
      } else {
        onRankToggle(event);
      }
    };
    if (mapEl && typeof mapEl.addEventListener === 'function') mapEl.addEventListener('click', mapClickHandler);
    if (rankEl && typeof rankEl.addEventListener === 'function') rankEl.addEventListener('click', rankClickHandler);
    mounted = true;
  }

  function renderFrame(frame) {
    if (frame && !frame.mapOnly) {
      renderCompactLegend();
      renderOverlayLegend();
    }
    return renderMap(false);
  }

  function setSelection(selection, options) {
    const sel = selection && typeof selection === 'object' ? selection : { kind: null, areaId: state.areaId, id: null };
    if (sel.kind === 'tree' && sel.areaId && sel.id) {
      state.selected[sel.areaId] = sel.id;
      state.selectedJuvenile = null;
    } else if (sel.kind === 'juvenile' && sel.areaId && sel.id) {
      state.selectedJuvenile = { areaId: sel.areaId, juvenileId: sel.id };
    } else if (sel.kind === null) {
      const aid = sel.areaId || state.areaId;
      if (aid) delete state.selected[aid];
      state.selectedJuvenile = null;
    }
    if ((!options || options.redraw !== false) && currentArea()) {
      renderMap(false);
    }
  }

  function focusArea(areaId, options) {
    if (!areaId) return false;
    const known = areaView(areaId) || allAreas().find((a) => a.areaId === areaId);
    if (!known) return false;
    state.areaId = areaId;
    state.zoom = ZOOMS[0];
    state.centre = null;
    if ((!options || options.redraw !== false) && currentArea()) {
      renderMap(false);
    }
    return true;
  }

  function destroyRenderer() {
    if (mounted) {
      const mapEl = byId('map');
      const rankEl = byId('rank-layer');
      if (mapEl && mapClickHandler && typeof mapEl.removeEventListener === 'function') {
        mapEl.removeEventListener('click', mapClickHandler);
      }
      if (rankEl && rankClickHandler && typeof rankEl.removeEventListener === 'function') {
        rankEl.removeEventListener('click', rankClickHandler);
      }
    }
    mounted = false;
    rendererDeps = null;
    mapClickHandler = null;
    rankClickHandler = null;
    lastMultiFrame = null;
    lastSceneFrame = null;
    crownLaneGroups.clear();
    crownCache.clear();
  }

  // S0c P5 svgRenderer adapter (conforms to MAP_RENDERER_METHODS in ./contract.js)
  export const svgRenderer = Object.freeze({
    mount(container, deps) { return mountRenderer(container, deps); },
    render(frame) { return renderFrame(frame); },
    setSelection(selection, options) { return setSelection(selection, options); },
    focusArea(areaId, options) { return focusArea(areaId, options); },
    destroy() { return destroyRenderer(); },
    hitTestClientPoint(clientX, clientY, target) { return hitTestClientPoint(clientX, clientY, target); },
    setCamera(command) { return setCamera(command); },
    getCameraState() { return getCameraState(); },
    setLegendExpanded(expanded, moveFocus) { return setLegendExpanded(expanded, moveFocus); },
    // Compatibility alias for crown-ui performance diagnostics (application modules call setCamera via contract).
    camera() { return setCamera({ kind: MAP_CAMERA_COMMANDS.SYNC }); },
  });
