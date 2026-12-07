// S0c provenance: map/renderer-svg.js [L3] — section(s) 8, 9, 11 from multi.js
import { el, fixed, n3, setAttributes, svg } from '../dom.js';
import { DEFAULT_ELEVATION_M, MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, createMapIntent, elevationOf } from './contract.js';
  // ---- the map: 1 SVG user unit = 1 metre; U east, V south ------------------------------------------------------------
  // Presentation-only constants and pure DOM/coordinate helpers (zero store coupling, zero forestry math).
  const byId = (id) => document.getElementById(id);
  const SLATE = [0x1b, 0x24, 0x30];
  const SPECIES_SYMBOL = { 'sitka-spruce': 'ccf-sitka', 'sessile-oak': 'ccf-oak', beech: 'ccf-beech', 'scots-pine': 'ccf-pine',
    'downy-birch': 'ccf-birch', 'common-alder': 'ccf-alder' };
  const SAPLING_SYMBOL = { 'sitka-spruce': 'ccf-sapling-sitka', 'sessile-oak': 'ccf-sapling-oak', beech: 'ccf-sapling-beech',
    'scots-pine': 'ccf-sapling-pine', 'downy-birch': 'ccf-sapling-birch', 'common-alder': 'ccf-sapling-alder' };
  const EMPTY_LEGEND = Object.freeze({
    lensId: 'woodland',
    lensLabel: 'Woodland',
    compactKeys: Object.freeze(['sitka', 'oak', 'beech', 'pine', 'birch', 'alder', 'moisture-zones', 'crop', 'pending', 'approved', 'boundary']),
    deadwood: null,
    hasPine: false,
    hasPineRecruits: false,
    dryRidgeMoistSlopeLabel: null,
    hasBirch: false,
    hasAlder: false,
    hasNativeRecruits: false,
    wetValleySlopeLabel: null,
    customMoistureClasses: Object.freeze([]),
  });

  function worldFromMap(area, u, v) {
    return { xM: area.extent.minXM + u, zM: area.extent.minZM + area.extent.sideM - v };
  }

  let lastFrame = null;
  let lastMultiFrame = null;
  let activeCamera = { zoom: 1, centre: null, zoomSteps: [1] };
  let legendExpanded = false;

  // Every woodland with two or more racks uses the same focused-rack-plus-neighbours frame; a one-rack woodland is the
  // focused rack on its own.
  function visibleAreasOf(frame) {
    if (!frame || !frame.useMultiLaneLayout || !Array.isArray(frame.visibleAreas) || frame.visibleAreas.length === 0) return null;
    return frame.visibleAreas;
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
      return { area: lastFrame ? lastFrame.activeArea : null, u: svgX, v: svgY };
    }
    const worldX = svgX;
    const worldZ = lastMultiFrame.maxZ - svgY;
    const activeAreaId = lastFrame ? lastFrame.areaId : null;
    // The rack whose real polygon holds the point wins (repair cycle 1, F2): irregular racks have overlapping bounding boxes, so
    // a bounding-box test alone could send a click on the right-hand rack to its neighbour. The box test stays as the fallback.
    const hit = lastMultiFrame.entries.find((e) => pointInPolygon(worldX, worldZ, e.area.polygon || [])) ||
      lastMultiFrame.entries.find((e) =>
      worldX >= e.minX - 1e-6 && worldX <= e.maxX + 1e-6 && worldZ >= e.minZ - 1e-6 && worldZ <= e.maxZ + 1e-6)
      || lastMultiFrame.entries.find((e) => e.area.areaId === activeAreaId)
      || lastMultiFrame.entries[0];
    return { area: hit.area, u: svgX - hit.offX, v: svgY - hit.offY };
  }

  // ---- CCF-2D-FULLSCREEN R3: display-only 90-degree clockwise rotation ----------------------------------------------------
  // Every layer above is drawn in map units (U east, V south). #map-world carries transform="rotate(90)", which shows the map
  // point (U, V) at the display point (X, Y) = (-V, U): racks run left to right, north points right, east points down. It is a
  // pure rotation, so circles stay circles of the same radius and every distance is unchanged. The camera box stays in map
  // units; only the screen axes swap (screen x runs along -V, screen y along U).
  function displayToWorld(x, y) { return { u: y, v: -x }; }
  function displayViewBox(box) { return [-(box.y + box.h), box.x, box.h, box.w].map((n) => n.toFixed(4)).join(' '); }
  // Display user units of a viewport pixel (for the upright layer #map-display).
  function displayOf(box, sx, sy) { return { x: -(box.y + box.h) + sx / box.scale, y: box.x + sy / box.scale }; }
  // A glyph that must read upright on the rotated map (letters, icons, side-view saplings) turns back by -90 degrees about its
  // own centre. The legend draws the same marks unrotated, so its sample item is left alone.
  const LEGEND_ITEM_ID = 'legend';
  function upright(node, cx, cy, item) {
    if (item && item.treeId === LEGEND_ITEM_ID) return node;
    node.setAttribute('transform', 'rotate(-90 ' + n3(cx) + ' ' + n3(cy) + ')');
    return node;
  }
  // Crop-Tree ring strength. The strokes inside the #ccf-crop-ring symbol set no stroke-opacity of their own, so the value set
  // on the <use> is inherited by the gold rings, the dark backing halo and the C badge outline (fills, so the badge disc and the
  // white C, are unaffected). Marked Crop Trees sit softly over the canopy; the actively selected one keeps full strength.
  const CROP_RING_SOFT_OPACITY = '0.46';
  const CROP_RING_SELECTED_OPACITY = '1';
  // 'areaId|treeId' of the tree whose selection ring is drawn (Select Tree mode, map not locked), or null. Keyed by rack so a
  // selected tree never brightens a Crop Tree with the same number in another rack. Recomputed from the frame on every render.
  function selectedTreeKey(frame) {
    const sel = frame.selection;
    return frame.mapMode === 'tree' && !frame.locked && sel && sel.kind === 'tree' && sel.id ? sel.areaId + '|' + sel.id : null;
  }

  function fullBox(frame, area) {
    const vis = visibleAreasOf(frame);
    if (vis) {
      const b = multiLaneBounds(vis);
      return { x: b.minX - 0.6, y: -0.6, w: b.w + 1.2, h: b.h + 1.2 };
    }
    const side = area.extent.sideM;
    return { x: -0.6, y: -0.6, w: side + 1.2, h: side + 1.2 };
  }

  // Fixed pixel gutters around the fitted racks (CCF-2D-FULLSCREEN). The SVG itself fills the whole map pane and the floating
  // pills float over it, so the gutters only decide where the racks sit at Fit: room on the left for the rack names, room on
  // top under the top-left pills (plus the ruler labels above the top rack), and a small margin elsewhere.
  const GUTTER_LEFT = 96, GUTTER_RIGHT = 18, GUTTER_BOTTOM = 16, GUTTER_TOP_FALLBACK = 128;
  // UI Redesign Slice 2: the map pane is the whole window and the chrome floats over it, so the gutters are measured from the
  // floating groups each time: below the status bar (plus room for the ruler labels), right of the tools rail and the
  // tutorial card (plus room for the rack names), left of the right-hand panel, and above the lens bar. The woodland is then
  // fitted into the free space between them, so no tree sits under the tutorial card or the panel. With the card minimised the
  // map keeps the card's room at 1600 px and wider (nothing jumps) and moves into the freed space below that. The DOM stand-in
  // used by the smoke tests has no layout (zero-size rectangles), so the fixed gutters above apply there.
  function liveRect(node) {
    if (!node || node.hidden || typeof node.getBoundingClientRect !== 'function') return null;
    const r = node.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? r : null;
  }
  function chromeGutters(pane) {
    const out = { left: GUTTER_LEFT, top: GUTTER_TOP_FALLBACK, right: GUTTER_RIGHT, bottom: GUTTER_BOTTOM };
    if (!pane || typeof pane.getBoundingClientRect !== 'function' || typeof pane.querySelector !== 'function') return out;
    const p = pane.getBoundingClientRect();
    if (!(p.width > 0) || !(p.height > 0)) return out;
    const status = liveRect(pane.querySelector('.ov-status'));
    if (status) out.top = Math.round(status.bottom - p.top + 34);
    let leftEdge = 0;
    const rail = liveRect(pane.querySelector('#tools-rail'));
    if (rail) leftEdge = Math.max(leftEdge, rail.right - p.left);
    // UI Redesign Slice 4: the open encyclopedia replaces the right-hand panel at twice its width and folds the tutorial card
    // to its strip, so the woodland moves into the freed space on the left at every width.
    const ency = liveRect(byId('encyclopedia'));
    if (ency) out.encyclopedia = true;
    const dock = pane.querySelector('#tutorial-dock');
    const dockRect = dock && dock.getAttribute('data-tutorial-active') === 'true' ? liveRect(dock) : null;
    if (dockRect) {
      const collapsed = dock.getAttribute('data-collapsed') === 'true';
      // Minimised below 1600 px: the woodland moves into the freed space beside the rail and starts below the strip.
      const keepCardRoom = !collapsed || (p.width >= 1600 && !ency);
      if (keepCardRoom) leftEdge = Math.max(leftEdge, rail ? rail.right - p.left + (collapsed ? 12 + 400 : dockRect.width + 12) : dockRect.right - p.left);
      else out.top = Math.max(out.top, Math.round(dockRect.bottom - p.top + 34));
    }
    if (leftEdge > 0) out.left = Math.round(leftEdge + GUTTER_LEFT);
    const side = byId('side');
    const sideRect = side && side.closest && !side.closest('[data-inspector="collapsed"]') ? liveRect(side) : null;
    // The inspector toggle and the top-right status notes sit just left of the panel, so the woodland keeps a wider margin.
    if (sideRect && sideRect.left < p.right) out.right = Math.round(p.right - sideRect.left + GUTTER_RIGHT + 52);
    if (ency && ency.left < p.right) out.right = Math.max(out.right, Math.round(p.right - ency.left + GUTTER_RIGHT + 12));
    const foot = liveRect(pane.querySelector('#lens-dock'));
    if (foot) out.bottom = Math.round(p.bottom - foot.top + GUTTER_BOTTOM + 20);
    // The zoom pill and the mini-map above it stand in the bottom-right corner of the free space.
    const corner = liveRect(pane.querySelector('.zoom-stack'));
    if (corner) out.corner = { right: Math.round(p.right - corner.left + 20), bottom: Math.round(p.bottom - corner.top + 20) };
    return out;
  }

  function mapFrame(frame, area) {
    const full = fullBox(frame, area);
    const pane = byId('map-pane');
    const W = Math.max(pane.clientWidth, 1);
    const H = Math.max(pane.clientHeight, 1);
    const g = chromeGutters(pane);
    const top = Math.min(g.top, Math.max(0, H * 0.4));
    const left = Math.min(g.left, Math.max(GUTTER_LEFT, W * 0.45));
    let right = Math.min(g.right, Math.max(GUTTER_RIGHT, W * (g.encyclopedia ? 0.6 : 0.4)));
    let bottom = Math.min(g.bottom, Math.max(GUTTER_BOTTOM, H * 0.25));
    // Rotated display: the racks' V extent runs across the screen width and their U extent down the screen height.
    const fitFor = (r, b) => Math.min((W - left - r) / full.h, (H - top - b) / full.w);
    // Keep the woodland clear of the bottom-right corner group, either by stopping above it or by stopping left of it,
    // whichever leaves the woodland larger.
    if (g.corner) {
      const aboveBottom = Math.min(Math.max(bottom, g.corner.bottom), H * 0.45);
      const besideRight = Math.min(Math.max(right, g.corner.right), W * 0.55);
      if (fitFor(right, aboveBottom) >= fitFor(besideRight, bottom)) bottom = aboveBottom;
      else right = besideRight;
    }
    const fit = fitFor(right, bottom);
    return { full, W, H, fit: Math.max(fit, 1e-3),
      reserveLeft: left, reserveTop: top, reserveRight: right, reserveBottom: bottom };
  }

  function viewAxis(centre, usable, reserve, start, length) {
    if (usable >= length - 1e-9) return { pos: start - reserve - (usable - length) / 2, back: false, forward: false };
    const lo = start - reserve;
    const hi = start + length - usable - reserve;
    const pos = Math.min(hi, Math.max(lo, centre - usable / 2 - reserve));
    return { pos, back: pos > lo + 1e-6, forward: pos < hi - 1e-6 };
  }

  // The camera box in map units for the rotated full-pane display (CCF-2D-FULLSCREEN). x / w are the U start / extent shown
  // (screen top to bottom), y / h the V start / extent shown (screen right to left: V grows southwards, north is on the right).
  // uw / uh are the usable extents inside the gutters and rl / rt their offsets from x / y (top gutter in U, right gutter in V),
  // so usableCentre and the pan limits keep working unchanged. The zoom / centre come from the renderer-local camera (or the
  // explicit overrides used for camera proposals), never from shared application state.
  function viewBox(frame, area, zoomOverride, centreOverride) {
    const mFrame = mapFrame(frame, area);
    const full = mFrame.full;
    const zoom = zoomOverride !== undefined ? zoomOverride : activeCamera.zoom;
    const centreVal = centreOverride !== undefined ? centreOverride : activeCamera.centre;
    const scale = mFrame.fit * zoom;
    const inset = { left: mFrame.reserveLeft, top: mFrame.reserveTop, right: mFrame.reserveRight, bottom: mFrame.reserveBottom };
    const pxW = mFrame.W, pxH = mFrame.H;
    const w = pxH / scale, h = pxW / scale;
    const uw = Math.max(1, pxH - inset.top - inset.bottom) / scale, uh = Math.max(1, pxW - inset.left - inset.right) / scale;
    const rl = inset.top / scale, rt = inset.right / scale;
    const centre = centreVal || { u: full.x + full.w / 2, v: full.y + full.h / 2 };
    const ax = viewAxis(centre.u, uw, rl, full.x, full.w);
    const ay = viewAxis(centre.v, uh, rt, full.y, full.h);
    return { x: ax.pos, y: ay.pos, w, h, scale, uw, uh, rl, rt, inset, pxW, pxH,
      west: ax.back, east: ax.forward, north: ay.back, south: ay.forward };
  }

  function usableCentre(box) { return { u: box.x + box.rl + box.uw / 2, v: box.y + box.rt + box.uh / 2 }; }

  // The map SVG and the rank-button layer fill the whole map pane (the floating pills float over the map). The DOM stand-in
  // used by the smoke tests has no style or layout, so nothing is changed there.
  function applyViewport(box) {
    if (![box.pxW, box.pxH].every(Number.isFinite)) return;
    for (const id of ['map', 'rank-layer']) {
      const node = byId(id);
      if (!node || !node.style) continue;
      node.style.left = '0px';
      node.style.top = '0px';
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
  // Everything other than the camera that the crown layer and its marks depend on is tracked by frame.sceneRevision.
  // A camera step reuses the last scene only when sceneRevision is unchanged.
  let lastSceneFrame = null;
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
      // CCF-2D-UI-REDESIGN R14: the deadwood picture no longer replaces the Option E snag (#ccf-standing-dead stays vector).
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

  // ---- CCF-2D-UI-REDESIGN R13/R14: natural Option E deadwood at physical size ---------------------------------------------
  // Every visible deadwood shape is drawn in world metres, so it scales with the map like the crowns do. Sizes come from the
  // read-only MapFrame: stemDiameterM is the recorded DBH in metres, lengthM is the recorded pre-fall height (a disclosed
  // proxy for log length: no log length is recorded). The snag's branch reach is symbology, not a measured crown.
  const SNAG_BRANCH_ALLOWANCE_M = 0.75; // symbology: short broken branches around the stem
  const SNAG_BRANCH_CROWN_CAP = 0.6; // symbology cap for small trees: never wider than 60 % of the former crown radius
  const STEM_FALLBACK_RADIUS_M = 0.15; // only when no stem reading reached the frame (marked data-stem-dims="unavailable")

  function stemRadiusOf(item) {
    return Number.isFinite(item.stemDiameterM) && item.stemDiameterM > 0 ? item.stemDiameterM / 2 : null;
  }
  function stageClass(stage) { return stage >= 0 ? ' dw-stage-' + stage : ''; }

  // An irregular closed outline around (u, v): radius r with a small seeded wobble per vertex.
  function wobblyOutline(u, v, r, seed, channel, points, amount) {
    let d = '';
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const rr = r * (1 - amount / 2 + amount * canopyRandom(seed, channel + i));
      d += (i === 0 ? 'M ' : ' L ') + n3(u + rr * Math.cos(a)) + ' ' + n3(v + rr * Math.sin(a));
    }
    return d + ' Z';
  }

  // Felled stump: the cut stem, at the recorded stem diameter, with restrained growth rings (no cross, no crown-sized disc).
  function stumpNodes(item) {
    const known = stemRadiusOf(item);
    const r = known || Math.min(item.radiusM, STEM_FALLBACK_RADIUS_M);
    const seed = canopySeed(item.treeId);
    return [
      svg('path', { class: 'deco dw-stump-cut', d: wobblyOutline(item.u, item.v, r, seed, 61, 11, 0.14),
        'data-stem-diameter-m': n3(2 * r), 'data-stem-dims': known ? 'recorded' : 'unavailable' }),
      svg('circle', { class: 'deco dw-stump-ring', cx: n3(item.u), cy: n3(item.v), r: n3(r * 0.62) }),
      svg('circle', { class: 'deco dw-stump-ring', cx: n3(item.u), cy: n3(item.v), r: n3(r * 0.3) }),
    ];
  }

  // Standing snag: a stem-sized bark centre plus a modest, irregular branch footprint. No crown radius, no crown shadow.
  function snagNodes(item, override) {
    const known = stemRadiusOf(item);
    const stemR = override ? override.stemR : known || STEM_FALLBACK_RADIUS_M;
    const allowance = override ? override.allowance : Math.min(SNAG_BRANCH_ALLOWANCE_M, SNAG_BRANCH_CROWN_CAP * item.radiusM);
    const reach = stemR + Math.max(0, allowance);
    const seed = canopySeed(item.treeId);
    const turn = Math.round(canopyRandom(seed, 21) * 360);
    const stage = item.decayStageIndex;
    return [
      svg('use', {
        class: 'deco crown-art snag-branches' + stageClass(stage),
        href: '#ccf-standing-dead',
        x: n3(item.u - reach), y: n3(item.v - reach), width: n3(2 * reach), height: n3(2 * reach),
        transform: 'rotate(' + turn + ' ' + n3(item.u) + ' ' + n3(item.v) + ')',
        'data-snag-reach-m': n3(reach), 'data-crown-radius-m': n3(item.radiusM), 'data-species': item.speciesId,
        'data-decay-stage': item.decayStage,
      }),
      svg('use', {
        class: 'deco crown-art snag-stem' + stageClass(stage),
        href: '#ccf-snag-stem',
        x: n3(item.u - stemR), y: n3(item.v - stemR), width: n3(2 * stemR), height: n3(2 * stemR),
        transform: 'rotate(' + turn + ' ' + n3(item.u) + ' ' + n3(item.v) + ')',
        'data-stem-diameter-m': n3(2 * stemR), 'data-stem-dims': override || known ? 'recorded' : 'unavailable',
      }),
    ];
  }

  // Fallen stem lying east from its base at (u, v) (the caller rotates it to the recorded wind bearing): a narrow bark-toned
  // stem tapering from the recorded stem diameter, with irregular ends, a few broken branch stubs and lichen.
  function fallenStemNodes(id, u, v, length, diameter) {
    const seed = canopySeed(id);
    const half = diameter / 2;
    const n = 9;
    const top = [];
    const bottom = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const hw = half * (1 - 0.72 * Math.pow(f, 0.9)) * (0.94 + 0.12 * canopyRandom(seed, 70 + i));
      const bend = diameter * 0.18 * (canopyRandom(seed, 90 + i) - 0.5);
      top.push([u + f * length, v - hw + bend]);
      bottom.push([u + f * length, v + hw + bend]);
    }
    const tip = [u + length + half * 0.6, v + diameter * 0.15 * (canopyRandom(seed, 99) - 0.5)];
    const base = [[u - half * 0.25, v - half * 0.45], [u - half * 0.05, v], [u - half * 0.3, v + half * 0.5]];
    const pts = [...top, tip, ...bottom.reverse(), ...base];
    const d = pts.map((p, i) => (i === 0 ? 'M ' : ' L ') + n3(p[0]) + ' ' + n3(p[1])).join('') + ' Z';
    const nodes = [svg('path', { class: 'dw-log-stem', d })];
    const stubs = 3 + Math.floor(canopyRandom(seed, 40) * 3);
    for (let i = 0; i < stubs; i++) {
      const f = 0.22 + 0.62 * canopyRandom(seed, 41 + i);
      const side = i % 2 === 0 ? -1 : 1;
      const hw = half * (1 - 0.72 * Math.pow(f, 0.9));
      const len = Math.min(0.6, diameter * (1.1 + canopyRandom(seed, 51 + i)));
      const x0 = u + f * length;
      const y0 = v + side * hw * 0.8;
      nodes.push(svg('line', { class: 'dw-log-stub', x1: n3(x0), y1: n3(y0), x2: n3(x0 + len * 0.55), y2: n3(y0 + side * len),
        'stroke-width': n3(Math.max(0.02, diameter * 0.16)) }));
    }
    nodes.push(svg('line', { class: 'dw-log-grain', x1: n3(u + length * 0.08), y1: n3(v), x2: n3(u + length * 0.86), y2: n3(v),
      'stroke-width': n3(Math.max(0.01, diameter * 0.07)) }));
    for (let i = 0; i < 4; i++) {
      const f = 0.1 + 0.75 * canopyRandom(seed, 80 + i);
      const hw = half * (1 - 0.72 * Math.pow(f, 0.9));
      nodes.push(svg('circle', { class: 'dw-log-lichen', cx: n3(u + f * length), cy: n3(v + (canopyRandom(seed, 85 + i) - 0.5) * hw),
        r: n3(Math.max(0.015, diameter * 0.12)) }));
    }
    return nodes;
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

  // Strictly circular crown geometry (spec §5.6): x = u - r, y = v - r, width = height = 2 * r, where r = item.radiusM.
  // Zero elliptical stretch; zero DBH->radius maths in JS. Deterministic seeded rotation around (u, v) is allowed.
  function crownDecoration(item) {
    const u = item.u, v = item.v, r = item.radiusM, sp = item.speciesId;
    if (item.status === 'Felled') return stumpNodes(item);
    const dead = item.status === 'NaturalDead';
    if (dead && !item.standsAsSnag) return [];
    // R14: a standing snag is drawn at stem size with a modest branch allowance, never at the former crown radius.
    if (dead) return snagNodes(item);
    const seed = canopySeed(item.treeId);
    const turn = Math.round(canopyRandom(seed, 21) * 360);
    const variant = crownVariant(item.treeId);
    const symbolId = SPECIES_SYMBOL[sp] ? crownSymbolId(sp, variant) : 'ccf-sitka';
    const diam = n3(2 * r);
    return [
      svg('circle', { class: 'deco', cx: n3(u + r * .16), cy: n3(v + r * .18), r: n3(r * 1.08),
        fill: 'url(#canopy-shadow)', opacity: .85 }),
      svg('use', {
        class: 'deco crown-art',
        href: '#' + symbolId,
        x: n3(u - r),
        y: n3(v - r),
        width: diam,
        height: diam,
        transform: 'rotate(' + turn + ' ' + n3(u) + ' ' + n3(v) + ')',
        'data-radius-m': n3(r),
        'data-species': sp,
        'data-crown-variant': variant,
      }),
    ];
  }

  function renderMap(camera) {
    const frame = lastFrame;
    const area = frame ? frame.activeArea : null;
    if (!frame || !area) return;
    const ws = byId('workspace');
    if (ws) ws.setAttribute('data-lens', frame.lens);
    const visAreas = visibleAreasOf(frame);
    const mapPane = byId('map-pane');
    if (mapPane) mapPane.setAttribute('data-lens', frame.lens);
    if (visAreas) {
      if (mapPane) mapPane.classList.add('multi-lane-exterior');
      renderMultiLaneMap(frame, area, visAreas, camera === true);
      return;
    }
    lastMultiFrame = null;
    lastSceneFrame = null;
    if (mapPane) mapPane.classList.remove('multi-lane-exterior');
    const laneBorders = byId('lane-borders');
    if (laneBorders) laneBorders.replaceChildren();
    const side = area.extent.sideM;
    const box = viewBox(frame, area);
    const mpp = 1 / box.scale;
    applyViewport(box);
    byId('map').setAttribute('viewBox', displayViewBox(box));
    setAttributes(byId('ground'), { x: 0, y: 0, width: side, height: side });
    const toU = (x) => x - area.extent.minXM;
    const toV = (z) => area.extent.minZM + side - z;
    const outline = area.polygon.map((p) => toU(p.xm) + ',' + toV(p.zm)).join(' ');
    byId('area-outline').setAttribute('points', outline);
    byId('area-clip-shape').setAttribute('points', outline);
    byId('area-clip').replaceChildren(byId('area-clip-shape'));
    drawGrid(area, mpp, box.scale);

    const inTreeMode = frame.mapMode === 'tree';
    const report = inTreeMode ? frame.competition : null;
    const reference = frame.referenceId;
    const draft = new Set(frame.draftIds);
    const focusIds = report ? new Set([report.targetTreeId, ...report.topFive.map((n) => n.treeId)]) : null;
    const crowns = [];
    const focusCrowns = [];
    const marks = [];
    const rankWanted = [];
    const pillWanted = [];
    const items = new Map(area.items.map((item) => [item.treeId, item]));
    const selectedKey = selectedTreeKey(frame);
    for (const item of area.items.slice().sort((a, b) => a.paintOrder - b.paintOrder)) {
      const sp = item.speciesId;
      const focused = Boolean(focusIds && focusIds.has(item.treeId));
      const dimmed = focusIds && !focused;
      const cacheKey = area.areaId + '|' + item.treeId;
      const drawKey = [item.status, sp, n3(item.u), n3(item.v), n3(item.radiusM), item.lifeKey, item.stemDiameterM, item.decayStageIndex].join('|');
      let cached = crownCache.get(cacheKey);
      if (!cached || cached.drawKey !== drawKey) {
        const group = svg('g', { 'data-tree-id': item.treeId, 'data-species': sp });
        // Transparent true-radius hit disc preserved underneath crown art
        group.append(svg('circle', { class: 'crown', cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM) }));
        group.append(...crownDecoration(item));
        cached = { drawKey, node: group };
        crownCache.set(cacheKey, cached);
      }
      const className = 'tree s-' + item.status + (dimmed ? ' dimmed' : '');
      if (cached.node.getAttribute('class') !== className) cached.node.setAttribute('class', className);
      (focused ? focusCrowns : crowns).push(cached.node);
      marks.push(...statusMarks(item, mpp, pillWanted, selectedKey === area.areaId + '|' + item.treeId), ...pruneMarks(item, mpp, pillWanted));
    }
    if (report) {
      report.topFive.forEach((entry, rank) => {
        const item = items.get(entry.treeId);
        if (!item) return;
        const chosen = draft.has(entry.treeId);
        marks.push(underline(item, chosen ? 'ring-draft' : 'ring-competitor', mpp, 0));
        rankWanted.push({ treeId: entry.treeId, rank: rank + 1, chosen, blockedReason: entry.blockedReason, item, offX: 0, offY: 0 });
      });
    }
    crowns.push(...focusCrowns);
    crownLaneGroups.clear();
    fillIfChanged(byId('crowns'), crowns);

    renderOverlayCells(frame, area, mpp);
    renderClearCells(area);
    renderSpotPatches(frame, area);
    renderDeadwoodLayer(area, mpp);
    renderPlantedLayer(area, mpp);
    renderDraftPreview(frame, area.areaId, mpp);
    renderGroundMark(frame, area.areaId);
    const chosenId = inTreeMode && frame.selection.kind === 'tree' && frame.selection.areaId === area.areaId ? frame.selection.id : null;
    const chosen = chosenId ? items.get(chosenId) : null;
    const lit = chosen && !frame.locked ? (chosen.treeId === reference ? referenceMarks(chosen, mpp) : inspectMarks(chosen, mpp)) : [];
    renderMapStatus(frame);
    const nameRects = drawRackNames(box, [rackBounds(area, toU, toV)], frame.areaId);
    const rulerRects = drawRuler(polygonFrame(area.polygon, toU, toV), box);
    const tagRects = drawSelectionTag(box, lit.length > 0 ? chosen : null, 0, 0);
    const callouts = layoutCallouts(box, mpp, {
      ranks: rankWanted,
      pills: pillWanted.map((p) => ({ ...p, offX: 0, offY: 0 })),
      focus: report ? focusItems(items, report).map((item) => ({ item, offX: 0, offY: 0 })) : [],
      obstacles: [...nameRects, ...rulerRects, ...paneOverlayRects(), ...tagRects,
        ...(lit.length > 0 ? badgeRects(box, chosen, 0, 0) : [])],
    });
    byId('marks').replaceChildren(...marks);
    byId('callouts').replaceChildren(callouts.group);
    renderRankLayer(callouts.ranks, box);

    byId('selection').replaceChildren(...lit);
    const ringItem = chosen && !frame.locked ? chosen : null;
    byId('spacing-ring').replaceChildren(...spacingRingNodes(frame, area.areaId, ringItem, items, mpp));
    byId('candidate-halos').replaceChildren(...buildCandidateHaloNodes(frame, area, mpp));

    byId('map-desc').textContent = 'Map of ' + area.name + ' (the rack runs left to right; north is to the right), ' + area.areaM2Exact + ' square metres. ' +
      'Ecological year ' + frame.ecologicalYear + '. Living trees ' + area.livingCount + '.';
    byId('map-subtitle').textContent = area.rackName + ' focused · ' + fixed(area.areaHa, 4) + ' ha';
    byId('map-note').textContent = area.name + ' · ' + (activeCamera.zoom === 1 ? 'Fit whole rack' :
      fixed(activeCamera.zoom, 2) + '× Fit · view ' + fixed(box.uh, 1) + ' × ' + fixed(box.uw, 1) + ' m');
    renderScale(box.scale);
  }

  // Phase 2A-2 multi-lane view (>=3 lanes): renders active lane + visible neighbours (2 at outer edges, 3 in interior,
  // or 1 when singleLaneMode is active) in a unified world-metre SVG frame with drawn/labelled lane borders and open
  // grassland outside the woodland perimeter (zero fabricated outside trees).
  function renderMultiLaneMap(frame, activeArea, visAreas, camera) {
    const b = multiLaneBounds(visAreas);
    const box = viewBox(frame, activeArea);
    const mpp = 1 / box.scale;
    applyViewport(box);
    byId('map').setAttribute('viewBox', displayViewBox(box));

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

    // Rack borders (active rack emphasised) in the rotated world layer; the rack names are drawn upright to the left of each
    // rack in the display layer (R3), clear of the ruler along the active rack's top edge.
    const borderNodes = [];
    for (const e of entries) {
      const isActive = e.area.areaId === frame.areaId;
      const pts = e.area.polygon.map((p) => n3(p.xm) + ',' + n3(b.maxZ - p.zm)).join(' ');
      borderNodes.push(svg('polygon', {
        class: 'lane-border' + (isActive ? ' lane-border-active' : ' lane-border-neighbour'),
        'data-lane-border': e.area.areaId,
        points: pts,
      }));
    }
    const laneBordersHost = byId('lane-borders');
    if (laneBordersHost) laneBordersHost.replaceChildren(...borderNodes);
    const labelRects = drawRackNames(box, entries.map((e) => rackBounds(e.area, (x) => x, (z) => b.maxZ - z)), frame.areaId);

    const inTreeMode = frame.mapMode === 'tree';
    const report = inTreeMode ? frame.competition : null;
    const reference = frame.referenceId;
    const draft = new Set(frame.draftIds);
    const focusIds = report ? new Set([report.targetTreeId, ...report.topFive.map((n) => n.treeId)]) : null;
    const selectedKey = selectedTreeKey(frame);

    const crownGroups = [];
    const marksGroups = [];
    const rankWanted = [];
    const pillWanted = [];
    let activeItems = null;
    let activeEntry = entries.find((e) => e.area.areaId === activeArea.areaId) || entries[0];
    // Camera-only step (pan / zoom): when nothing but the camera changed since the last full render, the crown loop is skipped
    // entirely; the crown groups stay as they are and only the few trees that carry marks are re-marked at the new scale.
    const signature = frame.sceneRevision;
    const reuse = camera && lastSceneFrame && lastSceneFrame.signature === signature &&
      entries.every((e) => lastSceneFrame.lanes.has(e.area.areaId) && crownLaneGroups.has(e.area.areaId));
    if (reuse) crownLayerStats.cameraSteps += 1;
    const lanesNow = new Map();

    for (const e of entries) {
      const aid = e.area.areaId;
      const isActive = aid === activeArea.areaId;
      const kept = reuse ? lastSceneFrame.lanes.get(aid) : null;
      const items = kept ? kept.items : new Map(e.area.items.map((item) => [item.treeId, item]));
      if (isActive) activeItems = items;
      const marked = kept ? kept.marked : [];
      lanesNow.set(aid, { items, marked });

      const laneCrowns = [];
      const laneFocusCrowns = [];
      const laneMarks = [];
      const lanePills = [];

      // Marks are rebuilt on every frame (camera-only steps too), so the Crop-Tree ring strength always follows the current selection.
      if (kept) for (const item of kept.marked) laneMarks.push(...statusMarks(item, mpp, lanePills, selectedKey === aid + '|' + item.treeId), ...pruneMarks(item, mpp, lanePills));
      for (const item of kept ? [] : e.area.items.slice().sort((a, c) => a.paintOrder - c.paintOrder)) {
        const sp = item.speciesId;
        const focused = Boolean(isActive && focusIds && focusIds.has(item.treeId));
        const dimmed = (isActive && focusIds && !focused) || (!isActive && focusIds !== null);
        const cacheKey = aid + '|' + item.treeId;
        const drawKey = [item.status, sp, n3(item.u), n3(item.v), n3(item.radiusM), item.lifeKey, item.stemDiameterM, item.decayStageIndex].join('|');
        let cached = crownCache.get(cacheKey);
        if (!cached || cached.drawKey !== drawKey) {
          const group = svg('g', { 'data-tree-id': item.treeId, 'data-area-id': aid, 'data-species': sp });
          group.append(svg('circle', { class: 'crown', cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM) }));
          group.append(...crownDecoration(item));
          cached = { drawKey, node: group };
          crownCache.set(cacheKey, cached);
        }
        const className = 'tree s-' + item.status + (dimmed ? ' dimmed' : '') + (isActive ? '' : ' neighbour-tree');
        if (cached.node.getAttribute('class') !== className) cached.node.setAttribute('class', className);
        (focused ? laneFocusCrowns : laneCrowns).push(cached.node);
        const pillsBefore = lanePills.length;
        const treeMarks = [...statusMarks(item, mpp, lanePills, selectedKey === aid + '|' + item.treeId), ...pruneMarks(item, mpp, lanePills)];
        if (treeMarks.length > 0 || lanePills.length > pillsBefore) { laneMarks.push(...treeMarks); marked.push(item); }
      }
      for (const p of lanePills) pillWanted.push({ ...p, offX: e.offX, offY: e.offY });

      if (isActive && report) {
        report.topFive.forEach((entry, rank) => {
          const item = items.get(entry.treeId);
          if (!item) return;
          const chosen = draft.has(entry.treeId);
          laneMarks.push(underline(item, chosen ? 'ring-draft' : 'ring-competitor', mpp, 0));
          rankWanted.push({ treeId: entry.treeId, rank: rank + 1, chosen, blockedReason: entry.blockedReason, item, offX: e.offX, offY: e.offY });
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
    const chosenId = inTreeMode && frame.selection.kind === 'tree' && frame.selection.areaId === activeArea.areaId ? frame.selection.id : null;
    const chosen = chosenId && activeItems ? activeItems.get(chosenId) : null;
    const lit = chosen && !frame.locked
      ? (chosen.treeId === reference ? referenceMarks(chosen, mpp) : inspectMarks(chosen, mpp))
      : [];
    renderMapStatus(frame);
    // The 5 m / 10 m ruler runs along the top edge of the ACTIVE rack (R3), in the same map units as its crowns.
    const rulerRects = drawRuler(polygonFrame(activeEntry.area.polygon, (x) => x, (z) => b.maxZ - z), box);
    const tagRects = drawSelectionTag(box, lit.length > 0 ? chosen : null, activeEntry.offX, activeEntry.offY);
    const callouts = layoutCallouts(box, mpp, {
      ranks: rankWanted,
      pills: pillWanted,
      focus: report && activeItems ? focusItems(activeItems, report).map((item) => ({ item, offX: activeEntry.offX, offY: activeEntry.offY })) : [],
      obstacles: [...labelRects, ...rulerRects, ...paneOverlayRects(), ...tagRects,
        ...(lit.length > 0 ? badgeRects(box, chosen, activeEntry.offX, activeEntry.offY) : [])],
    });
    byId('marks').replaceChildren(...marksGroups);
    byId('callouts').replaceChildren(callouts.group);
    lastSceneFrame = { signature, lanes: lanesNow };

    // Multi-lane translated ground/ecology layers (overlay, clears, spot patches, deadwood, planted, draft, ground mark).
    renderTranslatedLayer('overlay-cells', entries, (area) => buildOverlayCellNodes(frame, area, mpp));
    renderTranslatedLayer('clear-cells', entries, (area) => buildClearCellNodes(area));
    renderTranslatedLayer('spot-patches', entries, (area) => buildSpotPatchNodes(frame, area));
    renderTranslatedLayer('deadwood', entries, (area) => buildDeadwoodNodes(area, mpp));
    renderTranslatedLayer('planted-layer', entries, (area) => buildPlantedNodes(area, mpp));
    renderTranslatedLayer('draft-preview', entries, (area) => buildDraftPreviewNodes(frame, area.areaId, mpp));
    renderTranslatedLayer('ground-mark', entries, (area) => buildGroundMarkNodes(frame, area.areaId));
    renderTranslatedLayer('candidate-halos', entries, (area) => buildCandidateHaloNodes(frame, area, mpp));

    renderRankLayer(callouts.ranks, box);

    if (lit.length > 0 && activeEntry) {
      const sg = svg('g', { transform: 'translate(' + n3(activeEntry.offX) + ' ' + n3(activeEntry.offY) + ')' });
      sg.append(...lit);
      byId('selection').replaceChildren(sg);
    } else {
      byId('selection').replaceChildren();
    }
    const ringNodes = activeEntry ? spacingRingNodes(frame, activeArea.areaId, chosen || null, activeItems, mpp) : [];
    if (ringNodes.length > 0) {
      const rg = svg('g', { transform: 'translate(' + n3(activeEntry.offX) + ' ' + n3(activeEntry.offY) + ')' });
      rg.append(...ringNodes);
      byId('spacing-ring').replaceChildren(rg);
    } else {
      byId('spacing-ring').replaceChildren();
    }
    const visNames = visAreas.map((a) => a.rackName).join(', ');
    byId('map-desc').textContent = 'Map showing ' + visNames + ' (focused: ' + activeArea.name + '). Racks run left to right, ' +
      'stacked top to bottom; north is to the right. Ecological year ' + frame.ecologicalYear + '. Open grassland outside perimeter.';
    byId('map-subtitle').textContent = activeArea.rackName + ' focused · ' +
      (visAreas.length > 1 ? visAreas.length + ' of ' + frame.totalAreaCount + ' racks shown' : 'single-rack focus') +
      ' · ' + fixed(activeArea.areaHa, 4) + ' ha';
    byId('map-note').textContent = visNames + ' · ' + (activeCamera.zoom === 1 ? 'Fit racks shown' :
      fixed(activeCamera.zoom, 2) + '× Fit · view ' + fixed(box.uh, 1) + ' × ' + fixed(box.uw, 1) + ' m');
    renderScale(box.scale);
  }

  function renderTranslatedLayer(hostId, entries, buildFn) {
    const host = byId(hostId);
    if (!host) return;
    const groups = [];
    for (const e of entries) {
      const nodes = buildFn(e.area);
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
    }
    for (let z = Math.ceil((b.minZ - reach) / step) * step; z <= b.maxZ + reach; z += step) {
      const y = b.maxZ - z;
      // Distances are read from the 5 m / 10 m ruler on the active rack (R3); the grid itself carries no text.
      lines.push(svg('line', { class: 'grid-line', x1: n3(b.minX - reach), y1: n3(y), x2: n3(b.maxX + reach), y2: n3(y) }));
    }
    byId('grid').replaceChildren(...lines);
    byId('grid-in').replaceChildren(...lines.slice(1).map((line) => line.cloneNode(false)));
    byId('furniture').replaceChildren(...labels);
  }

  function buildOverlayCellNodes(frame, area, mpp) {
    if (!frame || frame.overlay === 'off' || !area || !area.overlayCells || area.overlayCells.length === 0) return [];
    const nodes = [];
    if (frame.overlay === 'light') {
      for (const cell of area.overlayCells) {
        nodes.push(svg('polygon', { class: 'light-cell', 'data-cell': cell.column + ':' + cell.row, 'data-light': cell.lightIndex,
          fill: cell.colour, 'fill-opacity': cell.opacity, points: cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
      }
    } else if (frame.overlay === 'undergrowth') {
      for (const cell of area.overlayCells) {
        const pts = cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ');
        if (cell.brambleOpacity !== null) {
          nodes.push(svg('polygon', { class: 'undergrowth-cell', 'data-kind': 'bramble', fill: 'url(#ccf-bramble-hatch)',
            'fill-opacity': cell.brambleOpacity, points: pts }));
        }
        if (cell.brackenOpacity !== null) {
          nodes.push(svg('polygon', { class: 'undergrowth-cell', 'data-kind': 'bracken', fill: 'url(#ccf-bracken-hatch)',
            'fill-opacity': cell.brackenOpacity, points: pts }));
        }
      }
    } else if (frame.overlay === 'seedlings') {
      for (const cell of area.overlayCells) {
        const gSize = Math.min(1.6, Math.max(0.9, 18 * mpp));
        nodes.push(svg('polygon', { fill: '#355c2b', 'fill-opacity': '0.32', stroke: '#7bc45c', 'stroke-opacity': '0.55',
          'stroke-width': n3(1 * mpp), points: cell.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
        nodes.push(upright(svg('use', { href: '#ccf-natural-seedlings', x: n3(cell.centreU - gSize / 2), y: n3(cell.centreV - gSize * 0.6),
          width: n3(gSize), height: n3(gSize) }), cell.centreU, cell.centreV - gSize * 0.1));
        if (cell.tagsText) {
          nodes.push(upright(svg('text', { class: 'seedling-tag', x: n3(cell.centreU), y: n3(cell.centreV + gSize * 0.45),
            'font-size': n3(Math.min(0.75, 9 * mpp)) }, cell.tagsText), cell.centreU, cell.centreV + gSize * 0.45));
        }
      }
    }
    return nodes;
  }

  function renderOverlayCells(frame, area, mpp) {
    byId('overlay-cells').replaceChildren(...buildOverlayCellNodes(frame, area, mpp));
  }

  // Rule 1: ClearUndergrowth highlights the whole 2.5 m cell (sparing seedlings inside), never a tree-crown badge. When the
  // engine reports natural seedlings in that cell, the cohort marker is drawn inside the cleared cell to show they are kept.
  function buildClearCellNodes(area) {
    if (!area || !area.clearCells || area.clearCells.length === 0) return [];
    const nodes = [];
    for (const c of area.clearCells) {
      const g = svg('g', { class: 'clear-cell-mark', 'data-clear-cell': c.column + ':' + c.row });
      g.append(svg('polygon', { class: c.cls, points: c.polygon.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') }));
      if (c.hasSparedSeedlings) {
        g.setAttribute('data-spared-seedlings', 'true');
        g.append(upright(svg('use', { href: '#ccf-natural-seedlings', x: n3(c.centreU - 0.7), y: n3(c.centreV - 0.7), width: 1.4, height: 1.4 }),
          c.centreU, c.centreV));
      }
      nodes.push(g);
    }
    return nodes;
  }

  function renderClearCells(area) {
    byId('clear-cells').replaceChildren(...buildClearCellNodes(area));
  }

  // Rule 2: SpotClear (~1 m2): circular dashed ring drawn to exact world scale r = patch.radiusM (~0.564 m)
  // over bare soil/twigs with NO seedling inside, rendered in its own layer BENEATH planted PJ saplings.
  // Scots pine & site moisture (Part 2): the Core two-zone layout as a faint ground tint under the crowns, with the
  // midpoint boundary dashed and labelled. Zone extents and labels come from Core; JS only projects them to map metres.
  // Downy birch & Common alder (Part 2) reuses the same builder for the y-midpoint Wet Valley & Slope layout.
  const ZONE_TINT = { DryFreeDraining: 'moisture-zone-dry', FreshMoistMineral: 'moisture-zone-moist', WetMovingAlluvial: 'moisture-zone-wet' };

  // Full custom woodland Part 2: the server sends every active 2.5 m cell with its exact class and south-west corner.
  // The renderer draws the rectangle it was given; it never derives a class, a cell or a lane.
  function buildCustomMoistureNodes(area) {
    if (!area || !Array.isArray(area.customMoistureCells) || area.customMoistureCells.length === 0) return [];
    const toU = (x) => x - area.extent.minXM;
    const toV = (z) => area.extent.minZM + area.extent.sideM - z;
    return area.customMoistureCells.map((cell) => svg('rect', {
      class: 'moisture-cell cwb-cell-' + cell.moistureClass,
      'data-moisture-cell': cell.cellX + ':' + cell.cellZ,
      'data-moisture-class': cell.moistureClass,
      x: n3(toU(cell.xm)),
      y: n3(toV(cell.zm + cell.sizeM)),
      width: n3(cell.sizeM),
      height: n3(cell.sizeM),
    }));
  }
  function buildMoistureZoneNodes(area) {
    const site = area ? area.moistureSite : null;
    if (!site || !area) return [];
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
      const g = svg('g', { 'data-moisture-zone': zone.moistureClass, 'data-area-id': area.areaId });
      g.setAttribute('aria-label', zone.label + ' (' + site.wholeStandLabel + ')');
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

  function buildSpotPatchNodes(frame, area) {
    const nodes = buildCustomMoistureNodes(area);
    if (!area) return nodes;
    nodes.push(...buildMoistureZoneNodes(area));
    for (const p of (area.spotPatches || [])) {
      const r = p.radiusM;
      nodes.push(svg('use', { href: '#ccf-spot-clear', 'data-patch-id': p.patchId, 'data-radius-m': n3(r),
        x: n3(p.u - r), y: n3(p.v - r), width: n3(2 * r), height: n3(2 * r) }));
    }
    const r = frame.spotPreviewRadiusM;
    for (const o of (area.spotOrders || [])) {
      const g = svg('g', { 'data-spot-order': o.orderId, 'data-order-state': o.stateTag });
      g.setAttribute('aria-label', o.stateTag + ' Spot Clear (~1 m², r ≈ 0.564 m, no seedling)');
      g.append(svg('circle', { class: o.cls, cx: n3(o.u), cy: n3(o.v), r: n3(r) }));
      nodes.push(g);
    }
    return nodes;
  }

  function renderSpotPatches(frame, area) {
    byId('spot-patches').replaceChildren(...buildSpotPatchNodes(frame, area));
  }

  function buildDeadwoodNodes(area, mpp) {
    if (!area || !area.deadwoodLogs || area.deadwoodLogs.length === 0) return [];
    return area.deadwoodLogs.map((record) => {
      const stage = record.decayStageIndex;
      const g = svg('g', { class: 'log' + (stage >= 0 ? ' dw-stage-' + stage : ''), 'data-deadwood-id': record.deadwoodId,
        'data-species': record.speciesId, 'data-decay-stage': record.decayStage });
      if (Number.isFinite(record.windBearing)) {
        // The stem lies east of its base before rotation. SVG angles increase clockwise from east.
        g.setAttribute('transform', 'rotate(' + (record.windBearing - 90) + ' ' + n3(record.u) + ' ' + n3(record.v) + ')');
        g.setAttribute('data-wind-bearing', String(record.windBearing));
      }
      g.setAttribute('aria-label', record.title);
      if (Number.isFinite(record.stemDiameterM) && record.stemDiameterM > 0 && Number.isFinite(record.lengthM) && record.lengthM > 0) {
        // R14: recorded stem diameter by recorded pre-fall height (length proxy), in world metres: it scales with the zoom.
        g.setAttribute('data-stem-diameter-m', n3(record.stemDiameterM));
        g.setAttribute('data-length-m', n3(record.lengthM));
        g.setAttribute('data-length-source', record.lengthSource || 'height-proxy');
        g.append(...fallenStemNodes(record.deadwoodId, record.u, record.v, record.lengthM, record.stemDiameterM));
      } else {
        // No stem reading reached the frame (tree not loaded): a small schematic Option E stem at the earlier screen-size
        // footprint (about 26 × 7 px, centred on the record), marked as such; no world size is claimed.
        const w = 26 * mpp, d = 7 * mpp;
        g.setAttribute('data-stem-dims', 'unavailable');
        g.append(...fallenStemNodes(record.deadwoodId, record.u - w / 2, record.v, w, d));
      }
      return g;
    });
  }

  function renderDeadwoodLayer(area, mpp) {
    byId('deadwood').replaceChildren(...buildDeadwoodNodes(area, mpp));
  }

  // Planted juveniles (PJ), active/expired shelters, and queued Plant/Shelter orders ABOVE SpotClear patches.
  function buildPlantedNodes(area, mpp) {
    if (!area) return [];
    const nodes = [];
    const sSize = Math.max(0.75, 18 * mpp);
    const hitRadius = Math.max(0.45, sSize * 0.6, 14 * mpp);
    for (const j of (area.planted || [])) {
      const sym = SAPLING_SYMBOL[j.speciesId] || 'ccf-sapling-oak';
      const g = svg('g', { class: 'planted-pj', 'data-juvenile-id': j.juvenileId, 'data-area-id': area.areaId, 'data-species': j.speciesId });
      g.setAttribute('aria-label', j.speciesLabel + ' planted sapling, H ' + fixed(j.heightM, 2) + ' m (click to inspect)');
      g.append(svg('circle', { class: 'pj-hit', cx: n3(j.u), cy: n3(j.v), r: hitRadius }));
      g.append(upright(svg('use', { href: '#' + sym, x: n3(j.u - sSize / 2), y: n3(j.v - sSize / 2), width: n3(sSize), height: n3(sSize) }), j.u, j.v));
      // Browse marker only where the engine reports this sapling as browsed in its last assessment.
      if (j.lastYearBrowsed === true) {
        g.setAttribute('data-browsed', 'true');
        g.append(upright(svg('use', { class: 'browse-mark', href: '#ccf-browse', x: n3(j.u + sSize * 0.1), y: n3(j.v - sSize * 0.85),
          width: n3(sSize * 0.7), height: n3(sSize * 0.7) }), j.u, j.v));
      }
      if (j.isSelected) {
        g.append(svg('circle', { class: 'pj-selected-ring', cx: n3(j.u), cy: n3(j.v), r: n3(sSize * 0.65) }));
      }
      nodes.push(g);
    }
    // Natural local-seed recruits (Core individuals; a dashed ring distinguishes them from planted saplings): Downy birch,
    // Common alder and Scots pine all use the same mark, with the species' own sapling symbol.
    for (const r of (area.pineRecruits || [])) {
      const g = svg('g', { class: 'pine-recruit', 'data-recruit-id': r.recruitId, 'data-area-id': area.areaId, 'data-species': 'scots-pine' });
      g.setAttribute('aria-label', 'Scots pine natural recruit (local seed, year ' + r.establishYear + '), H ' + fixed(r.heightM, 2) + ' m');
      g.append(svg('circle', { class: 'pine-recruit-ring', cx: n3(r.u), cy: n3(r.v), r: n3(sSize * 0.62) }));
      g.append(upright(svg('use', { href: '#ccf-sapling-pine', x: n3(r.u - sSize * 0.4), y: n3(r.v - sSize * 0.4), width: n3(sSize * 0.8), height: n3(sSize * 0.8) }), r.u, r.v));
      nodes.push(g);
    }
    for (const r of (area.nativeRecruits || [])) {
      const sym = SAPLING_SYMBOL[r.speciesId] || 'ccf-sapling-birch';
      const g = svg('g', { class: 'native-recruit', 'data-recruit-id': r.recruitId, 'data-area-id': area.areaId, 'data-species': r.speciesId });
      g.setAttribute('aria-label', r.speciesLabel + ' natural recruit (local seed, year ' + r.establishYear + '), H ' +
        fixed(r.heightM, 2) + ' m');
      g.append(svg('circle', { class: 'native-recruit-ring', cx: n3(r.u), cy: n3(r.v), r: n3(sSize * 0.62) }));
      g.append(upright(svg('use', { href: '#' + sym, x: n3(r.u - sSize * 0.4), y: n3(r.v - sSize * 0.4), width: n3(sSize * 0.8), height: n3(sSize * 0.8) }), r.u, r.v));
      nodes.push(g);
    }
    const shSize = Math.max(0.95, 22 * mpp);
    for (const sh of (area.shelters || [])) {
      const sym = sh.isEffective ? 'ccf-shelter-active' : 'ccf-shelter-expired';
      const g = svg('g', { class: 'shelter-mark', 'data-shelter-id': sh.shelterId, 'data-juvenile-target': sh.juvenileId,
        'data-effective': String(sh.isEffective) });
      g.setAttribute('aria-label', sh.isEffective ? 'Active shelter · expires year ' + sh.expiryYear : 'Expired shelter · expired year ' + sh.expiryYear);
      g.append(upright(svg('use', { href: '#' + sym, x: n3(sh.u - shSize / 2), y: n3(sh.v - shSize / 2), width: n3(shSize), height: n3(shSize) }), sh.u, sh.v));
      nodes.push(g);
    }
    const qSize = Math.max(0.75, 18 * mpp);
    for (const o of (area.plantingOrders || [])) {
      const ringCls = o.approved ? 'plant-order-ring-approved' : 'plant-order-ring-pending';
      const prefix = o.approved ? 'APPROVED' : 'PENDING';
      const stateWord = o.approved ? 'Approved' : 'Pending';
      const iconId = o.kind === 'Plant' ? 'ccf-action-plant' : 'ccf-action-shelter';
      const dx = o.kind === 'Shelter' ? qSize * 0.42 : 0;
      const g = svg('g', { 'data-planting-order': o.orderId, 'data-order-kind': o.kind, 'data-order-state': stateWord });
      g.setAttribute('aria-label', prefix + ' ' + o.kind + (o.speciesLabel ? ' (' + o.speciesLabel + ')' : ''));
      g.append(svg('circle', { class: ringCls, cx: n3(o.u + dx), cy: n3(o.v), r: n3(qSize * 0.56) }));
      g.append(upright(svg('use', { href: '#' + iconId, x: n3(o.u + dx - qSize * 0.44), y: n3(o.v - qSize * 0.44),
        width: n3(qSize * 0.88), height: n3(qSize * 0.88) }), o.u + dx, o.v));
      nodes.push(g);
    }
    return nodes;
  }

  function renderPlantedLayer(area, mpp) {
    byId('planted-layer').replaceChildren(...buildPlantedNodes(area, mpp));
  }

  // Provisional local Draft previews (dashed slate outline, snap OFF, zero engine order).
  function buildDraftPreviewNodes(frame, areaId, mpp) {
    const nodes = [];
    const arm = Math.max(0.32, 7 * mpp);
    if (frame.mapMode === 'plant' && frame.plantDraft && frame.plantDraft.areaId === areaId) {
      const d = frame.plantDraft;
      const wantSpot = Boolean(d.wantSpot);
      const wantShelter = Boolean(d.wantShelter);
      const g = svg('g', { id: 'draft-plant-preview', 'data-draft-kind': 'plant' });
      if (wantSpot) {
        g.append(svg('circle', { class: 'draft-ring', 'data-draft-spot-ring': 'true', cx: n3(d.u), cy: n3(d.v), r: n3(frame.spotPreviewRadiusM) }));
      }
      g.append(svg('circle', { class: 'draft-ring', cx: n3(d.u), cy: n3(d.v), r: n3(Math.max(0.28, 8 * mpp)) }));
      g.append(svg('path', { class: 'draft-cross', d: 'M ' + n3(d.u - arm) + ' ' + n3(d.v) + ' L ' + n3(d.u + arm) + ' ' + n3(d.v) +
        ' M ' + n3(d.u) + ' ' + n3(d.v - arm) + ' L ' + n3(d.u) + ' ' + n3(d.v + arm) }));
      const labelText = 'Draft Plant' + (wantShelter ? ' + Shelter' : '') + (wantSpot ? ' + Spot' : '');
      // Upright on the rotated map: the label sits above the point on screen (screen up = map -U).
      const lift = Math.max(0.75, 15 * mpp);
      g.append(upright(svg('text', { class: 'draft-label', x: n3(d.u), y: n3(d.v), 'font-size': n3(Math.max(0.45, 10 * mpp)),
        dy: n3(-lift) }, labelText), d.u, d.v));
      nodes.push(g);
    } else if (frame.mapMode === 'spot' && frame.spotDraft && frame.spotDraft.areaId === areaId) {
      const d = frame.spotDraft;
      const g = svg('g', { id: 'draft-spot-preview', 'data-draft-kind': 'spot' });
      g.append(svg('circle', { class: 'draft-ring', 'data-draft-spot-ring': 'true', cx: n3(d.u), cy: n3(d.v), r: n3(frame.spotPreviewRadiusM) }));
      g.append(svg('path', { class: 'draft-cross', d: 'M ' + n3(d.u - arm * 0.6) + ' ' + n3(d.v) + ' L ' + n3(d.u + arm * 0.6) + ' ' + n3(d.v) +
        ' M ' + n3(d.u) + ' ' + n3(d.v - arm * 0.6) + ' L ' + n3(d.u) + ' ' + n3(d.v + arm * 0.6) }));
      g.append(upright(svg('text', { class: 'draft-label', x: n3(d.u), y: n3(d.v), 'font-size': n3(Math.max(0.45, 10 * mpp)),
        dy: n3(-Math.max(0.75, 15 * mpp)) }, 'Draft Spot Clear (~1 m²)'), d.u, d.v));
      nodes.push(g);
    }
    return nodes;
  }

  function renderDraftPreview(frame, areaId, mpp) {
    byId('draft-preview').replaceChildren(...buildDraftPreviewNodes(frame, areaId, mpp));
  }

  function buildGroundMarkNodes(frame, areaId) {
    const c = frame.cellDetail;
    const poly = frame.mapMode === 'cell' && c && c.areaId === areaId ? c.polygon : null;
    const points = poly ? poly.map((p) => n3(p.u) + ',' + n3(p.v)).join(' ') : null;
    return points ? [svg('polygon', { class: 'ground-pick-halo', points }), svg('polygon', { class: 'ground-pick', points })] : [];
  }

  function renderGroundMark(frame, areaId) {
    byId('ground-mark').replaceChildren(...buildGroundMarkNodes(frame, areaId));
  }

  function renderOverlayLegend(frame) {
    const box = byId('overlay-legend');
    if (!frame || frame.overlay === 'off') { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    if (frame.overlay === 'light') {
      const ramp = svg('svg', { id: 'light-ramp', class: 'light-ramp', viewBox: '0 0 100 10', preserveAspectRatio: 'none', role: 'img',
        'aria-label': 'Light Guide colour ramp: shaded to bright' });
      const grad = svg('linearGradient', { id: 'light-ramp-fill', x1: 0, y1: 0, x2: 1, y2: 0 });
      for (const stop of (frame.lightRamp || [])) {
        grad.append(svg('stop', { offset: stop.value, 'data-l': stop.value, 'stop-color': stop.colour,
          'stop-opacity': stop.opacity }));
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
    } else if (frame.overlay === 'undergrowth') {
      const swBramble = svg('svg', { class: 'overlay-swatch', viewBox: '0 0 4 2.5', 'aria-hidden': 'true' });
      swBramble.append(svg('rect', { width: 4, height: 2.5, fill: '#1b2430' }), svg('rect', { width: 4, height: 2.5, fill: 'url(#ccf-bramble-hatch)' }));
      const swBracken = svg('svg', { class: 'overlay-swatch', viewBox: '0 0 4 2.5', 'aria-hidden': 'true' });
      swBracken.append(svg('rect', { width: 4, height: 2.5, fill: '#1b2430' }), svg('rect', { width: 4, height: 2.5, fill: 'url(#ccf-bracken-hatch)' }));
      box.replaceChildren(
        el('p', { class: 'overlay-legend-title' }, 'Undergrowth'),
        el('span', null, swBramble, ' Bramble'),
        el('span', null, swBracken, ' Bracken'),
        el('p', { class: 'overlay-legend-note' }, 'Hatch opacity scales with cell cover (0–1). ClearUndergrowth: Whole 2.5 m cell · spares seedlings.'));
    } else if (frame.overlay === 'seedlings') {
      const swSeed = svg('svg', { class: 'overlay-swatch', viewBox: '-24 -24 48 48', 'aria-hidden': 'true' });
      swSeed.append(svg('use', { href: '#ccf-natural-seedlings', x: -24, y: -24, width: 48, height: 48 }));
      box.replaceChildren(
        el('p', { class: 'overlay-legend-title' }, 'Natural Seedlings'),
        el('span', null, swSeed, ' Cell presence (S Sitka · O Oak · B Beech)'),
        el('p', { class: 'overlay-legend-note' }, frame.seedlingsOverlayNote || 'Cell-level presence only — Density is abstract occupancy, not a literal stem count'));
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

  function renderMapStatus(frame) {
    const box = byId('map-status');
    const text = frame && frame.mapStatusText ? frame.mapStatusText : '';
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
    return upright(g, cx, cy, item);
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
    return upright(svg('use', { class: 'icon-badge ib-' + kind, 'data-badge': kind, href: '#' + symbolId,
      x: n3(cx - s / 2), y: n3(cy - s / 2), width: n3(s), height: n3(s) }), cx, cy, item);
  }
  // Pending = dashed amber ring around the crown + clock chip; Approved = solid pale-blue ring + check chip (Sheet v2).
  function statusRing(item, cls, mpp) {
    return svg('circle', { class: 'ring ' + cls, cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM + 3 * mpp) });
  }
  // Readable status pill on the live map (repair cycle 1, F6): the exact Sheet v2 words with their icon, at a constant screen
  // size, centred just below the crown so it covers neither the crown nor the rack label. CCF-2D-FULLSCREEN R7: only PENDING
  // and APPROVED exist, and only while the order is in an open Work Plan; completed work keeps its stump symbol and no text
  // box (its history is one click away on the stump or in the History drawer).
  const STATUS_PILL = {
    pending: { symbol: 'ccf-status-pending', text: 'PENDING' },
    approved: { symbol: 'ccf-status-approved', text: 'APPROVED' },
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
    const at = displayOf(box, rect.l, rect.t);
    const x = at.x, y = at.y, w = (rect.r - rect.l) * mpp, h = (rect.b - rect.t) * mpp;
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

  // Viewport pixel of a map point on the rotated display: screen x runs along -V (north right), screen y along U (east down).
  function screenOf(box, u, v) { return { x: (box.y + box.h - v) * box.scale, y: (u - box.x) * box.scale }; }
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

  // The selected tree's short-label tag (R6, e.g. "R3-215"), drawn upright in the display layer just above the crown on
  // screen. Returns its viewport rectangle so callouts keep clear of it. The label text is pre-formatted by the controller
  // (MapFrame item.label); the renderer never derives it.
  const SELECTION_TAG_GAP = 22;
  function selectionTagRect(box, item, offX, offY) {
    const c = screenOf(box, item.u + offX, item.v + offY), r = item.radiusM * box.scale;
    const text = item.label || String(item.treeId);
    const w = text.length * 7 + 14, h = 19;
    const cy = c.y - r - SELECTION_TAG_GAP;
    return { text, rect: { l: c.x - w / 2, t: cy - h / 2, r: c.x + w / 2, b: cy + h / 2 } };
  }
  function drawSelectionTag(box, item, offX, offY) {
    const host = byId('selection-tag');
    if (!item) { if (host) host.replaceChildren(); return []; }
    const { text, rect } = selectionTagRect(box, item, offX, offY);
    const mpp = 1 / box.scale;
    const at = displayOf(box, rect.l, rect.t);
    const w = (rect.r - rect.l) * mpp, h = (rect.b - rect.t) * mpp;
    const g = svg('g', { class: 'selection-tag', 'data-selection-tag': item.treeId });
    g.append(svg('rect', { x: n3(at.x), y: n3(at.y), width: n3(w), height: n3(h), rx: n3(4 * mpp) }),
      svg('text', { x: n3(at.x + w / 2), y: n3(at.y + h / 2), 'font-size': n3(11.5 * mpp) }, text));
    if (host) host.replaceChildren(g);
    return [rect];
  }
  // The R / I badge of the selected tree (world layer), as a viewport rectangle.
  function badgeRects(box, item, offX, offY) {
    const [bu, bv] = tileCentre(item, TILE.reference, 1 / box.scale);
    const c = screenOf(box, bu + offX, bv + offY);
    return [{ l: c.x - 10, t: c.y - 10, r: c.x + 10, b: c.y + 10 }];
  }

  // The floating pills over the map (and the inspector toggle), as viewport rectangles: callouts keep clear of them. Slice 3:
  // the open Overlays and Map Key cards (.ov-pop) count too, and Slice 4's open encyclopedia.
  function paneOverlayRects() {
    const pane = byId('map-pane');
    if (!pane || typeof pane.getBoundingClientRect !== 'function' || typeof pane.querySelectorAll !== 'function') return [];
    const p = pane.getBoundingClientRect();
    const out = [];
    let nodes = [];
    try { nodes = [...pane.querySelectorAll('.ov-pill, .ov-pop'), byId('woodland-minimap'), byId('inspector-toggle'), byId('tutorial-dock'), byId('side'), byId('encyclopedia')]; } catch { return []; }
    for (const node of nodes) {
      if (!node || node.hidden || typeof node.getBoundingClientRect !== 'function') continue;
      const r = node.getBoundingClientRect();
      if (!(r.width > 0) || !(r.height > 0)) continue;
      out.push({ l: r.left - p.left, t: r.top - p.top, r: r.right - p.left, b: r.bottom - p.top });
    }
    return out;
  }

  // Rack bounds in map units (for the rack names drawn left of each rack). area is a MapAreaFrame (rackName pre-computed).
  function rackBounds(area, toU, toV) {
    const us = area.polygon.map((p) => toU(p.xm)), vs = area.polygon.map((p) => toV(p.zm));
    return { areaId: area.areaId, rackName: area.rackName, minU: Math.min(...us), maxU: Math.max(...us), minV: Math.min(...vs), maxV: Math.max(...vs) };
  }
  // R3: "Rack N" upright to the LEFT of each rack (in the left gutter at Fit), vertically centred on the rack. Its right edge
  // stays RACK_NAME_CLEAR px left of the rack's left end, which is more than half the width of the "0 m" ruler label, so a
  // rack name can never overlap a ruler label. While zoomed in, a name whose rack starts off-screen sticks to the left edge.
  const RACK_NAME_CLEAR = 24;
  function drawRackNames(box, racks, activeAreaId) {
    const host = byId('lane-labels');
    const mpp = 1 / box.scale;
    const nodes = [];
    const rects = [];
    for (const rk of racks) {
      const isActive = rk.areaId === activeAreaId;
      const text = rk.rackName || String(rk.areaId);
      const w = text.length * 7.2 + 18, h = 22;
      const leftEdge = screenOf(box, rk.minU, rk.maxV).x;
      const top = screenOf(box, rk.minU, rk.maxV).y, bottom = screenOf(box, rk.maxU, rk.maxV).y;
      if (bottom < 0 || top > box.pxH) continue;
      const right = Math.max(8 + w, leftEdge - RACK_NAME_CLEAR);
      const cy = Math.min(Math.max((Math.max(top, 0) + Math.min(bottom, box.pxH)) / 2, h / 2 + 4), box.pxH - h / 2 - 4);
      const rect = { l: right - w, t: cy - h / 2, r: right, b: cy + h / 2 };
      const at = displayOf(box, rect.l, rect.t);
      const g = svg('g', { class: 'rack-name-pill' + (isActive ? ' active' : ''), 'data-rack-label': rk.areaId });
      g.append(svg('rect', { x: n3(at.x), y: n3(at.y), width: n3(w * mpp), height: n3(h * mpp), rx: n3(6 * mpp) }),
        svg('text', { x: n3(at.x + w * mpp / 2), y: n3(at.y + h * mpp / 2), 'font-size': n3(12 * mpp) }, text));
      nodes.push(g);
      rects.push(rect);
    }
    if (host) host.replaceChildren(...nodes);
    return rects;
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
    const a = displayOf(box, line.x1, line.y1), b = displayOf(box, line.x2, line.y2);
    const d = 'M ' + n3(a.x) + ' ' + n3(a.y) + ' L ' + n3(b.x) + ' ' + n3(b.y);
    return [svg('path', { class: 'callout-leader callout-halo', d }),
      svg('path', { class: 'callout-leader cl-' + kind, d, 'data-leader-for': treeId }),
      svg('circle', { class: 'callout-anchor cl-' + kind, cx: n3(a.x), cy: n3(a.y), r: n3(2.4 * mpp) })];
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
      ranks.push({ treeId: want.treeId, label: want.item.label || want.treeId, rank: want.rank, chosen: want.chosen,
        blockedReason: want.blockedReason, px: x, py: y, placement: spot && spot.crowded ? 'crowded' : 'clear' });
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

  function statusMarks(item, mpp, pills, selected = false) {
    const marks = [];
    // Rule 5: Retained crop tree framed by double gold ring + white C on a dark disc (#ccf-crop-ring), never sawn lumber.
    if (item.isCrop) {
      const span = Math.max(item.radiusM * 1.22, item.radiusM + 5 * mpp);
      marks.push(upright(svg('use', { class: 'deco crop-ring', href: '#ccf-crop-ring',
        x: n3(item.u - span), y: n3(item.v - span), width: n3(2 * span), height: n3(2 * span),
        'stroke-opacity': selected ? CROP_RING_SELECTED_OPACITY : CROP_RING_SOFT_OPACITY }), item.u, item.v, item));
    }
    if (item.status === 'PendingFell') {
      marks.push(...workMarks(item, mpp, 'ccf-action-fell', false, pills));
    } else if (item.status === 'ApprovedFell') {
      marks.push(...workMarks(item, mpp, 'ccf-action-fell', true, pills));
    }
    // A felled tree shows its cut-stem stump only (CCF-2D-UI-REDESIGN R13: no cross); a standing snag needs no badge either.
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
    const buttons = ranks.map((r) => {
      const why = r.blockedReason || null;
      // R6: no native tooltip over the map; the short label (pre-formatted in the MapFrame) is read out instead of the engine ID.
      const button = el('button', { type: 'button', class: 'rank-toggle', 'data-rank-toggle': r.treeId, 'data-rank': r.rank,
        'data-rank-placement': r.placement || null,
        'data-focus-key': 'rank:' + r.treeId, 'aria-pressed': String(r.chosen && !why), 'aria-disabled': why ? 'true' : null,
        'aria-label': 'Competitor ' + r.rank + ', tree ' + r.label + ', Fell draft' +
          (why ? ' (' + why + ')' : r.chosen ? ' (in the Fell draft; click to remove)' : ' (click to add to the Fell draft)') },
      String(r.rank));
      if (button.style) {
        button.style.left = n3(r.px) + 'px';
        button.style.top = n3(r.py) + 'px';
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

  // The selected tree's short-label tag is drawn upright in the display layer (drawSelectionTag), not here.
  function referenceMarks(item, mpp) {
    return [cornerFrame(item, 'ring-halo', mpp), cornerFrame(item, 'ring-reference', mpp),
      badge(item, TILE.reference, 'R', 'reference', mpp)];
  }

  function inspectMarks(item, mpp) {
    return [sideBrackets(item, 'ring-halo', mpp), sideBrackets(item, 'ring-inspect', mpp),
      badge(item, TILE.reference, 'I', 'inspect', mpp)];
  }

  function pruneMarks(item, mpp, pills) {
    if (!item.prunePlanState) return [];
    return workMarks(item, mpp, 'ccf-action-prune', item.prunePlanState !== 'PendingPrune', pills);
  }

  // ---- tutorial map aids (TUT-P1-R15, R16) ---------------------------------------------------------------------------
  // Presentation geometry only: ticks at a fixed 5 m spacing of engine world metres and one ring of fixed teaching radius,
  // placed with this renderer's own projection. Neither is an engine rule, neither judges spacing, and neither takes clicks.
  const RULER_STEP_M = 5;
  const CROP_SPACING_RING_M = 10; // teaching display constant: the lower end of the owner's 10–12 m rule of thumb (spec A-05)

  // frame: the ACTIVE rack's world-metre bounds plus toU/toV projections (CCF-2D-FULLSCREEN R3, fixing the R15 multi-rack
  // label collision). On the rotated display the rack's long axis (engine z) runs left to right, so the ruler sits along the
  // rack's top edge (its west border, U = toU(minX)): a tick every 5 m of engine z, a longer tick and a label chip every 10 m,
  // labelled with engine world metres. Drawn upright in the display layer at a constant pixel size; every 10 m label is drawn
  // (no label is ever dropped), and rack names sit left of the racks, so nothing covers a label. Returns the label rectangles.
  const RULER_LABEL_LIFT = 17;
  function drawRuler(frame, box) {
    const nodes = [];
    const rects = [];
    const mpp = 1 / box.scale;
    const topU = frame.toU(frame.minX);
    const isMajor = (m) => Math.abs(Math.round(m)) % 10 === 0;
    for (let z = Math.ceil(frame.minZ / RULER_STEP_M - 1e-9) * RULER_STEP_M; z <= frame.maxZ + 1e-6; z += RULER_STEP_M) {
      const major = isMajor(z);
      const s = screenOf(box, topU, frame.toV(z));
      const a = displayOf(box, s.x, s.y), b = displayOf(box, s.x, s.y - (major ? 8 : 4.5));
      nodes.push(svg('line', { class: 'ruler-tick' + (major ? ' major' : ''), 'data-ruler-axis': 'z', 'data-ruler-m': Math.round(z),
        x1: n3(a.x), y1: n3(a.y), x2: n3(b.x), y2: n3(b.y) }));
      if (!major) continue;
      const text = Math.round(z) + ' m';
      const w = text.length * 6.4 + 10, h = 15;
      const rect = { l: s.x - w / 2, t: s.y - RULER_LABEL_LIFT - h / 2, r: s.x + w / 2, b: s.y - RULER_LABEL_LIFT + h / 2 };
      const at = displayOf(box, rect.l, rect.t);
      const g = svg('g', { class: 'ruler-mark', 'data-ruler-label': 'z', 'data-ruler-m': Math.round(z) });
      g.append(svg('rect', { class: 'ruler-chip', x: n3(at.x), y: n3(at.y), width: n3(w * mpp), height: n3(h * mpp), rx: n3(3 * mpp) }),
        svg('text', { class: 'ruler-label', 'data-ruler-label': 'z', x: n3(at.x + w * mpp / 2), y: n3(at.y + h * mpp / 2),
          'text-anchor': 'middle', 'font-size': n3(10.5 * mpp) }, text));
      nodes.push(g);
      rects.push(rect);
    }
    byId('ruler').replaceChildren(...nodes);
    return rects;
  }

  function polygonFrame(polygon, toU, toV) {
    const xs = polygon.map((p) => p.xm);
    const zs = polygon.map((p) => p.zm);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), toU, toV };
  }

  // The faint 10 m ring around the selected tree when it is a Crop Tree (engine flag), or while a tutorial Crop Tree
  // selection step is active and the selected tree is living. Unclipped and non-interactive. Plus the focal Crop Tree halo.
  function spacingRingNodes(frame, areaId, item, items, mpp) {
    const nodes = [];
    if (item) {
      const living = item.status === 'Living' || item.status === 'PendingFell' || item.status === 'ApprovedFell';
      if (item.isCrop || (frame.tutorialRingWhileSelecting && living)) {
        nodes.push(svg('circle', { class: 'spacing-ring', 'data-spacing-ring': item.treeId, cx: n3(item.u), cy: n3(item.v), r: CROP_SPACING_RING_M }));
      }
    }
    const halo = frame.tutorialHalo;
    if (halo && halo.areaId === areaId && items) {
      const focal = items.get(halo.treeId);
      if (focal) nodes.push(svg('circle', { class: 'tutorial-halo', 'data-tutorial-halo': focal.treeId, cx: n3(focal.u), cy: n3(focal.v),
        r: n3(focal.radiusM + 6 * mpp) }));
    }
    return nodes;
  }

  // Candidate filters and retained Habitat Trees: an amber halo for each engine Crop candidate, a forest-green halo for each
  // engine Habitat candidate (only while the page's filter is on), and a solid green ring on every retained Habitat Tree.
  // Unclipped and non-interactive (pointer-events: none), so they never take a map click.
  function buildCandidateHaloNodes(frame, area, mpp) {
    const halos = frame.candidateHalos || { crop: [], habitat: [] };
    const crop = new Set(halos.crop.filter((c) => c.areaId === area.areaId).map((c) => c.treeId));
    const habitat = new Set(halos.habitat.filter((c) => c.areaId === area.areaId).map((c) => c.treeId));
    const nodes = [];
    for (const item of area.items || []) {
      if (item.isHabitat) nodes.push(svg('circle', { class: 'habitat-ring', 'data-habitat-ring': item.treeId, cx: n3(item.u), cy: n3(item.v),
        r: n3(item.radiusM + 2 * mpp) }));
      if (crop.has(item.treeId)) nodes.push(svg('circle', { class: 'cand-halo cand-halo-crop', 'data-cand-halo': 'crop', 'data-tree': item.treeId,
        cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM + 5 * mpp) }));
      if (habitat.has(item.treeId)) nodes.push(svg('circle', { class: 'cand-halo cand-halo-habitat', 'data-cand-halo': 'habitat', 'data-tree': item.treeId,
        cx: n3(item.u), cy: n3(item.v), r: n3(item.radiusM + 8 * mpp) }));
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
    for (let x = Math.ceil((minX - reach) / step) * step; x <= minX + side + reach; x += step) {
      const u = x - minX;
      lines.push(svg('line', { class: 'grid-line', x1: n3(u), y1: -reach, x2: n3(u), y2: side + reach }));
    }
    for (let z = Math.ceil((minZ - reach) / step) * step; z <= minZ + side + reach; z += step) {
      const v = minZ + side - z;
      // Distances are read from the 5 m / 10 m ruler on the rack (R3); the grid itself carries no text.
      lines.push(svg('line', { class: 'grid-line', x1: -reach, y1: n3(v), x2: side + reach, y2: n3(v) }));
    }
    byId('grid').replaceChildren(...lines);
    byId('grid-in').replaceChildren(...lines.map((line) => line.cloneNode(false)));
    byId('furniture').replaceChildren(...labels);
  }

  function legendIcon(draw) {
    const icon = svg('svg', { viewBox: '-1.9 -1.9 3.8 3.8', 'aria-hidden': 'true', focusable: 'false' });
    const mpp = .075;
    const item = { u: 0, v: 0, radiusM: 1, treeId: LEGEND_ITEM_ID, status: 'Living', isCrop: false };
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

  function currentLegendSpec() {
    return (lastFrame && lastFrame.legend) || EMPTY_LEGEND;
  }

  // Scots pine & site-moisture legend entries appear only when the woodland actually carries them (the default 16-symbol
  // legend of every other woodland is unchanged).
  function scotsPineLegendEntries(spec) {
    const out = [];
    if (spec.hasPine) {
      out.push({ key: 'pine', name: 'Scots pine', short: 'Pine', description: 'Open tufted conifer crown, straight-down view', draw: () => legendCrown('scots-pine') });
    }
    if (spec.hasPineRecruits) {
      out.push({ key: 'pine-recruit', name: 'Scots pine recruit', short: 'Pine recruit', description: 'Natural local-seed juvenile (dashed ring)', draw: () => [
        svg('circle', { class: 'pine-recruit-ring', cx: 0, cy: 0, r: 1.2 }), ...legendUse('ccf-sapling-pine', 0.95)] });
    }
    if (spec.dryRidgeMoistSlopeLabel) {
      out.push({ key: 'moisture-zones', name: 'Site moisture zones', short: 'Dry | Moist', description: spec.dryRidgeMoistSlopeLabel, draw: () => [
        svg('rect', { class: 'moisture-zone moisture-zone-dry', x: -1.6, y: -1.6, width: 1.6, height: 3.2 }),
        svg('rect', { class: 'moisture-zone moisture-zone-moist', x: 0, y: -1.6, width: 1.6, height: 3.2 }),
        svg('line', { class: 'moisture-zone-edge', x1: 0, y1: -1.6, x2: 0, y2: 1.6 })] });
    }
    return out;
  }

  // Full custom woodland Part 2: one legend entry per class that the authoritative grid actually contains.
  function customMoistureLegendEntries(spec) {
    const classes = spec.customMoistureClasses || [];
    if (classes.length === 0) return [];
    const labels = {
      DryFreeDraining: 'Dry free-draining',
      FreshMoistMineral: 'Fresh moist mineral',
      SeasonallyWetAerated: 'Seasonally wet, aerated',
      WetMovingAlluvial: 'Wet moving-water alluvial',
      StagnantPoorBog: 'Stagnant poor bog (habitat caution)',
    };
    return classes.map((moistureClass) => ({
      key: 'custom-moisture-' + moistureClass,
      name: labels[moistureClass] || moistureClass,
      short: '2.5 m cell',
      description: 'Painted 2.5 m moisture cell from the authoritative custom grid',
      draw: () => [svg('rect', { class: 'moisture-cell cwb-cell-' + moistureClass, x: -1.6, y: -1.6, width: 3.2, height: 3.2 })],
    }));
  }

  // Downy birch & Common alder legend entries appear only when the woodland actually carries them (every other legend unchanged).
  function birchAlderLegendEntries(spec) {
    const out = [];
    if (spec.hasBirch) {
      out.push({ key: 'birch', name: 'Downy birch', short: 'Birch', description: 'Light, loose broadleaf crown, straight-down view', draw: () => legendCrown('downy-birch') });
    }
    if (spec.hasAlder) {
      out.push({ key: 'alder', name: 'Common alder', short: 'Alder', description: 'Rounder wet-site broadleaf crown', draw: () => legendCrown('common-alder') });
    }
    if (spec.hasNativeRecruits) {
      out.push({ key: 'native-recruit', name: 'Birch / alder recruit', short: 'Recruit', description: 'Natural local-seed juvenile (dashed ring)',
        draw: () => [svg('circle', { class: 'native-recruit-ring', cx: 0, cy: 0, r: 1.2 }), ...legendUse('ccf-sapling-birch', 0.95)] });
    }
    if (spec.wetValleySlopeLabel) {
      out.push({ key: 'moisture-zones', name: 'Wet valley & slope', short: 'Valley | Slope', description: spec.wetValleySlopeLabel, draw: () => [
        svg('rect', { class: 'moisture-zone moisture-zone-wet', x: -1.6, y: 0, width: 3.2, height: 1.6 }),
        svg('rect', { class: 'moisture-zone moisture-zone-moist', x: -1.6, y: -1.6, width: 3.2, height: 1.6 }),
        svg('line', { class: 'moisture-zone-edge', x1: -1.6, y1: 0, x2: 1.6, y2: 0 })] });
    }
    return out;
  }

  function legendEntries(spec) {
    const s = spec || currentLegendSpec();
    return [...baseLegendEntries(s), ...scotsPineLegendEntries(s), ...birchAlderLegendEntries(s), ...customMoistureLegendEntries(s)];
  }

  function baseLegendEntries(spec) {
    const dl = spec ? spec.deadwood : null;
    return [
      { key: 'sitka', name: 'Sitka spruce', short: 'Sitka', description: 'Radial conifer crown', draw: () => legendCrown('sitka-spruce') },
      { key: 'oak', name: 'Sessile oak', short: 'Oak', description: 'Lobed broadleaf crown', draw: () => legendCrown('sessile-oak') },
      { key: 'beech', name: 'European beech', short: 'Beech', description: 'Dense rounded broadleaf', draw: () => legendCrown('beech') },
      { key: 'selected', name: 'Selected tree', short: 'Selected', description: 'Bright corner reticle around the crown', draw: () => legendUse('ccf-selected-tree', 1.6) },
      { key: 'crop', name: 'Retained Crop Tree · C', short: 'Crop · C', description: 'Double gold ring + white C on a dark disc', draw: () => legendUse('ccf-crop-tree', 1.6) },
      { key: 'reference', name: 'Reference · R / Comp. 1–5', short: 'Ref · R', description: 'Pinned reference & top 5', draw: (item, mpp) => [...legendCrown('sitka-spruce', 1.0), ...referenceMarks(item, mpp)] },
      { key: 'fell', name: 'Fell', short: 'Fell', description: 'Work Plan action: fell this tree', draw: () => legendUse('ccf-action-fell', 1.5) },
      { key: 'prune', name: 'Prune', short: 'Prune', description: 'Work Plan action: one pruning lift', draw: () => legendUse('ccf-action-prune', 1.5) },
      { key: 'pending', name: 'PENDING', short: 'PENDING', description: 'Dashed amber ring + clock · queued, not approved', draw: () => legendUse('ccf-status-pending', 1.5) },
      { key: 'approved', name: 'APPROVED', short: 'APPROVED', description: 'Solid pale-blue ring + check · awaiting Execute', draw: () => legendUse('ccf-status-approved', 1.5) },
      // R7: executed felling is shown by its stump alone; the record lives in History (click the stump or open History).
      { key: 'felled', name: 'Felled stump', short: 'Stump', description: 'Executed felling · click the stump or open History for the record',
        // Legend samples are enlarged so the shapes read at legend size; on the map they use recorded stem sizes.
        draw: () => stumpNodes({ treeId: 'legend-stump', u: 0, v: 0, radiusM: 1, stemDiameterM: 2.2 }) },
      { key: 'standing-dead', name: dl ? dl.standingLabel : 'Deadwood · natural dead', short: dl ? 'Snag' : 'Deadwood',
        description: dl ? 'Bare snag · stem-sized, fades and greys as it decays' : 'Bare natural-mortality snag (stem-sized)',
        draw: () => snagNodes({ treeId: 'legend-snag', u: 0, v: 0, radiusM: 2, decayStageIndex: -1 }, { stemR: 0.45, allowance: 1.2 }) },
      { key: 'fallen-log', name: dl ? dl.fallenLabel : 'Fallen log', short: 'Fallen log',
        description: dl ? 'Fallen stem · length from recorded height · fades as it decays' : 'Fallen stem · length from recorded height',
        draw: () => fallenStemNodes('legend-log', -1.6, 0, 3.0, 0.55) },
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
  function renderLegend(spec) {
    const entries = legendEntries(spec);
    legendSignature = entries.map((e) => e.key + ':' + e.description).join('|');
    const items = entries.map((entry) => el('li', { 'data-legend-key': entry.key },
      entry.draw ? legendIcon(entry.draw) : boundarySwatch(),
      el('span', null, el('span', { class: 'legend-name' }, entry.name), el('span', { class: 'legend-desc' }, entry.description))));
    byId('legend').replaceChildren(...items);
    const heading = byId('legend-heading');
    if (heading) heading.textContent = 'All map symbols (' + entries.length + ')';
  }

  function renderCompactLegend(frame) {
    const host = byId('legend-compact-items');
    if (!host) return;
    const spec = (frame && frame.legend) || currentLegendSpec();
    const expanded = frame ? Boolean(frame.legendExpanded) : legendExpanded;
    const all = legendEntries(spec);
    // The full legend follows the woodland: Scots pine / moisture entries join it only when the woodland carries them.
    if (all.map((e) => e.key + ':' + e.description).join('|') !== legendSignature && byId('legend')) renderLegend(spec);
    const byKey = new Map(all.map((e) => [e.key, e]));
    const chips = (spec.compactKeys || []).map((key) => {
      const entry = byKey.get(key);
      if (!entry) return null;
      // R6: the key floats over the map, so it carries no native tooltip. Slice 3: the Map Key card has room for the full
      // symbol name; the description stays screen-reader text.
      return el('span', { class: 'legend-chip', 'data-legend-chip': key },
        entry.draw ? legendIcon(entry.draw) : boundarySwatch(),
        el('span', { class: 'legend-chip-label' }, entry.name),
        el('span', { class: 'sr-only' }, ': ' + entry.description));
    }).filter(Boolean);
    host.replaceChildren(...chips);
    const ctx = byId('legend-context-label');
    if (ctx) ctx.textContent = expanded ? 'Every symbol on the map' : spec.lensLabel + ' lens symbols';
    const toggle = byId('legend-toggle');
    // Slice 3: "Show all symbols" is a switch with a fixed label; aria-expanded carries its state (and its look).
    if (toggle) toggle.setAttribute('aria-expanded', String(expanded));
    const panel = byId('legend-panel');
    if (panel) panel.hidden = !expanded;
  }

  function setLegendExpanded(expanded, moveFocus) {
    const next = Boolean(expanded);
    legendExpanded = next;
    const ws = byId('workspace');
    if (ws) ws.setAttribute('data-legend', next ? 'expanded' : 'compact');
    const panel = byId('legend-panel');
    if (panel) panel.hidden = !next;
    const toggle = byId('legend-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', String(next));
    const hideBtn = byId('legend-hide');
    if (hideBtn) hideBtn.setAttribute('aria-expanded', String(next));
    if (moveFocus) {
      const target = next ? hideBtn : toggle;
      if (target && !target.hidden) target.focus();
    }
    return legendEntries(currentLegendSpec()).length;
  }

  // ---- MapRenderer contract implementation (SPEC-multi-2d-renderer-seam-v1-V1) ----------------------------------------

  let mounted = false;
  let rendererDeps = null;
  let mapClickHandler = null;
  let rankClickHandler = null;

  // ---- Left-drag pan of the 2D map (playtest fixes lane 2, R2) -----------------------------------------------------------
  // A left press that travels more than DRAG_PAN_PX pans the zoomed-in map; a shorter press stays an ordinary click. The drag
  // is measured against the screen-to-map matrix captured at the press, so the rotated display (north right) needs no special
  // case. At the fit view there is nothing to pan, so the press is left alone. Presentation only: it moves the camera.
  const DRAG_PAN_PX = 5;
  let panPress = null;
  let panFrame = 0;
  let suppressNextClick = false;
  let panHandlers = null;

  function clientToMapUnits(inverse, clientX, clientY) {
    const p = new DOMPoint(clientX, clientY).matrixTransform(inverse);
    return displayToWorld(p.x, p.y);
  }

  function applyDragPan() {
    panFrame = 0;
    const press = panPress;
    const frame = lastFrame;
    const area = frame ? frame.activeArea : null;
    if (!press || !press.moved || !frame || !area) return;
    const from = clientToMapUnits(press.inverse, press.x, press.y);
    const to = clientToMapUnits(press.inverse, press.lastX, press.lastY);
    const target = { u: press.centre.u - (to.u - from.u), v: press.centre.v - (to.v - from.v) };
    const nextCentre = usableCentre(viewBox(frame, area, activeCamera.zoom, target));
    if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
      emitIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: activeCamera.zoom, centre: nextCentre }));
      return;
    }
    activeCamera = { zoom: activeCamera.zoom, centre: nextCentre, zoomSteps: activeCamera.zoomSteps };
    renderMap(true);
  }

  function mountDragPan(mapEl) {
    if (!mapEl || typeof mapEl.addEventListener !== 'function' || typeof mapEl.getScreenCTM !== 'function') return;
    const end = (event) => {
      if (!panPress || event.pointerId !== panPress.id) return;
      // A quick release can arrive before the queued animation frame has applied the last move: apply it now, so a short
      // drag past the threshold is never lost when the press is cleared below.
      if (panPress.moved && panFrame && event.type === 'pointerup') {
        window.cancelAnimationFrame(panFrame);
        applyDragPan();
      }
      if (panPress.moved) {
        suppressNextClick = true;
        if (typeof mapEl.releasePointerCapture === 'function' && mapEl.hasPointerCapture && mapEl.hasPointerCapture(event.pointerId)) {
          mapEl.releasePointerCapture(event.pointerId);
        }
      }
      mapEl.classList.remove('map-panning');
      panPress = null;
    };
    panHandlers = {
      pointerdown: (event) => {
        suppressNextClick = false;
        if (event.button !== 0 || event.isPrimary === false) return;
        const frame = lastFrame;
        const area = frame ? frame.activeArea : null;
        if (!frame || !area || activeCamera.zoom === activeCamera.zoomSteps[0]) return;
        const matrix = mapEl.getScreenCTM();
        if (!matrix) return;
        panPress = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY,
          inverse: matrix.inverse(), centre: usableCentre(viewBox(frame, area)), moved: false };
      },
      pointermove: (event) => {
        if (!panPress || event.pointerId !== panPress.id) return;
        panPress.lastX = event.clientX;
        panPress.lastY = event.clientY;
        if (!panPress.moved) {
          if (Math.hypot(event.clientX - panPress.x, event.clientY - panPress.y) <= DRAG_PAN_PX) return;
          panPress.moved = true;
          mapEl.classList.add('map-panning');
          if (typeof mapEl.setPointerCapture === 'function') mapEl.setPointerCapture(event.pointerId);
        }
        if (!panFrame) panFrame = window.requestAnimationFrame(applyDragPan);
      },
      pointerup: end,
      pointercancel: end,
    };
    for (const [type, handler] of Object.entries(panHandlers)) mapEl.addEventListener(type, handler);
  }

  function unmountDragPan(mapEl) {
    if (panHandlers && mapEl && typeof mapEl.removeEventListener === 'function') {
      for (const [type, handler] of Object.entries(panHandlers)) mapEl.removeEventListener(type, handler);
    }
    if (panFrame) window.cancelAnimationFrame(panFrame);
    panHandlers = null;
    panPress = null;
    panFrame = 0;
    suppressNextClick = false;
  }

  function sampleElevationAt(area, u, v) {
    if (area && Array.isArray(area.groundElevations) && area.groundElevations.length > 0) {
      let best = null;
      let bestDistSq = Infinity;
      for (const cell of area.groundElevations) {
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
    // The SVG viewBox is in rotated display units (CCF-2D-FULLSCREEN R3); turn the click back into exact map units first.
    const mapPoint = displayToWorld(svgPoint.x, svgPoint.y);
    const resolved = resolveMapPoint(mapPoint.u, mapPoint.v);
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
      elevationM: sampleElevationAt(area, resolved.u, resolved.v),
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

  function syncCameraFromFrame(frame) {
    if (!frame || !frame.camera) return;
    const steps = Array.isArray(frame.camera.zoomSteps) && frame.camera.zoomSteps.length > 0
      ? frame.camera.zoomSteps
      : activeCamera.zoomSteps;
    activeCamera = {
      zoom: typeof frame.camera.zoom === 'number' && Number.isFinite(frame.camera.zoom) ? frame.camera.zoom : steps[0],
      centre: frame.camera.centre ? { u: frame.camera.centre.u, v: frame.camera.centre.v } : null,
      zoomSteps: steps,
    };
  }

  function getCameraState() {
    const frame = lastFrame;
    const area = frame ? frame.activeArea : null;
    const steps = activeCamera.zoomSteps;
    const fit = activeCamera.zoom === steps[0];
    const centre = activeCamera.centre ? Object.freeze({ u: activeCamera.centre.u, v: activeCamera.centre.v }) : null;
    if (!frame || !area) {
      return Object.freeze({
        zoom: activeCamera.zoom,
        centre,
        isFit: fit,
        canZoomIn: false,
        canZoomOut: false,
        canPanNorth: false,
        canPanSouth: false,
        canPanWest: false,
        canPanEast: false,
      });
    }
    const box = viewBox(frame, area);
    return Object.freeze({
      zoom: activeCamera.zoom,
      centre,
      isFit: fit,
      canZoomIn: activeCamera.zoom !== steps[steps.length - 1],
      canZoomOut: !fit,
      canPanNorth: !fit && Boolean(box.north),
      canPanSouth: !fit && Boolean(box.south),
      canPanWest: !fit && Boolean(box.west),
      canPanEast: !fit && Boolean(box.east),
    });
  }

  function setCamera(command) {
    const cmd = command && typeof command === 'object' ? command : { kind: MAP_CAMERA_COMMANDS.SYNC };
    const frame = lastFrame;
    const area = frame ? frame.activeArea : null;
    const steps = activeCamera.zoomSteps;

    if (cmd.kind === MAP_CAMERA_COMMANDS.SET) {
      const nextZoom = typeof cmd.zoom === 'number' && Number.isFinite(cmd.zoom) ? cmd.zoom : steps[0];
      const nextCentre = cmd.centre && Number.isFinite(cmd.centre.u) && Number.isFinite(cmd.centre.v)
        ? { u: Number(cmd.centre.u), v: Number(cmd.centre.v) }
        : null;
      activeCamera = { zoom: nextZoom, centre: nextCentre, zoomSteps: steps };
      if (area) renderMap(true);
      return getCameraState();
    }

    // Centre the 2D map on one recorded tree position (map u/v of the focused rack), zooming in one step from the fit view so
    // the centre takes effect. Camera only.
    if (cmd.kind === MAP_CAMERA_COMMANDS.FOCUS) {
      if (!frame || !area || !Number.isFinite(cmd.u) || !Number.isFinite(cmd.v)) return getCameraState();
      const nextZoom = activeCamera.zoom === steps[0] ? steps[Math.min(1, steps.length - 1)] : activeCamera.zoom;
      const nextCentre = nextZoom === steps[0] ? null : usableCentre(viewBox(frame, area, nextZoom, { u: Number(cmd.u), v: Number(cmd.v) }));
      if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: nextZoom, centre: nextCentre }));
        return getCameraState();
      }
      activeCamera = { zoom: nextZoom, centre: nextCentre, zoomSteps: steps };
      renderMap(true);
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) {
      if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: steps[0], centre: null }));
        return getCameraState();
      }
      activeCamera = { zoom: steps[0], centre: null, zoomSteps: steps };
      if (area) renderMap(true);
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      if (!frame || !area) return getCameraState();
      const step = Number(cmd.step) || 0;
      const index = steps.indexOf(activeCamera.zoom);
      const nextZoom = steps[Math.min(steps.length - 1, Math.max(0, index + step))];
      if (nextZoom === activeCamera.zoom) return getCameraState();
      let nextCentre;
      if (activeCamera.zoom === steps[0]) {
        const anchor = cmd.anchor !== undefined ? cmd.anchor : frame.cameraAnchor;
        nextCentre = anchor ? { u: anchor.u, v: anchor.v } : null;
      } else {
        nextCentre = usableCentre(viewBox(frame, area, activeCamera.zoom, activeCamera.centre));
      }
      if (nextZoom === steps[0]) nextCentre = null;
      else nextCentre = usableCentre(viewBox(frame, area, nextZoom, nextCentre));
      if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: nextZoom, centre: nextCentre }));
        return getCameraState();
      }
      activeCamera = { zoom: nextZoom, centre: nextCentre, zoomSteps: steps };
      renderMap(true);
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.PAN) {
      if (!frame || !area || activeCamera.zoom === steps[0]) return getCameraState();
      const east = Number(cmd.east) || 0;
      const south = Number(cmd.south) || 0;
      const box = viewBox(frame, area, activeCamera.zoom, activeCamera.centre);
      const centre = usableCentre(box);
      const shifted = { u: centre.u + east * box.uw / 4, v: centre.v + south * box.uh / 4 };
      const nextCentre = usableCentre(viewBox(frame, area, activeCamera.zoom, shifted));
      if (rendererDeps && typeof rendererDeps.onIntent === 'function') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: activeCamera.zoom, centre: nextCentre }));
        return getCameraState();
      }
      activeCamera = { zoom: activeCamera.zoom, centre: nextCentre, zoomSteps: steps };
      renderMap(true);
      return getCameraState();
    }

    if (area) renderMap(true);
    return getCameraState();
  }

  function mountRenderer(container, deps) {
    if (deps && typeof deps === 'object') {
      rendererDeps = deps;
      if (deps.initialFrame) {
        lastFrame = deps.initialFrame;
        syncCameraFromFrame(deps.initialFrame);
        legendExpanded = Boolean(deps.initialFrame.legendExpanded);
      }
    }
    initFloorDefs();
    renderLegend(currentLegendSpec());
    renderCompactLegend(lastFrame);
    if (mounted) return;
    const mapEl = byId('map');
    const rankEl = byId('rank-layer');
    mapClickHandler = (event) => {
      // The click that ends a left-drag pan is not a pick.
      if (suppressNextClick) { suppressNextClick = false; return; }
      const hit = hitTestClientPoint(event.clientX, event.clientY, event.target);
      if (!hit) return;
      if (lastFrame && lastFrame.mapMode === 'tree' && hit.juvenileId) {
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
      emitIntent(createMapIntent(MAP_INTENT_KINDS.RANK_TOGGLE, {
        areaId: lastFrame ? lastFrame.areaId : null,
        treeId: button.getAttribute('data-rank-toggle'),
        rank: Number(button.getAttribute('data-rank') || 0),
        pressed: button.getAttribute('aria-pressed') === 'true',
        disabled: button.getAttribute('aria-disabled') === 'true',
      }));
    };
    if (mapEl && typeof mapEl.addEventListener === 'function') mapEl.addEventListener('click', mapClickHandler);
    if (rankEl && typeof rankEl.addEventListener === 'function') rankEl.addEventListener('click', rankClickHandler);
    mountDragPan(mapEl);
    mounted = true;
  }

  function renderFrame(frame) {
    if (frame) {
      lastFrame = frame;
      syncCameraFromFrame(frame);
      legendExpanded = Boolean(frame.legendExpanded);
    }
    if (!lastFrame) return;
    if (frame && !frame.mapOnly) {
      renderCompactLegend(lastFrame);
      renderOverlayLegend(lastFrame);
    }
    return renderMap(false);
  }

  function withSelectionOverride(frame, sel) {
    if (!frame) return null;
    const areaId = sel.areaId || frame.areaId;
    const activeArea = frame.activeArea;
    let cameraAnchor = frame.cameraAnchor;
    let visibleAreas = frame.visibleAreas;
    let updatedActive = activeArea;
    if (sel.kind === 'tree' && sel.id && activeArea && areaId === activeArea.areaId) {
      const found = activeArea.items.find((it) => it.treeId === sel.id) || null;
      cameraAnchor = found ? Object.freeze({ u: found.u, v: found.v }) : null;
    } else if (sel.kind === null && areaId === frame.areaId) {
      cameraAnchor = null;
    }
    if (sel.kind === 'juvenile' || (frame.selection && frame.selection.kind === 'juvenile')) {
      const nextPjId = sel.kind === 'juvenile' ? sel.id : null;
      const nextPjArea = sel.kind === 'juvenile' ? areaId : null;
      visibleAreas = Object.freeze(frame.visibleAreas.map((a) => {
        if (!a.planted || a.planted.length === 0) return a;
        const planted = Object.freeze(a.planted.map((j) => {
          const want = Boolean(nextPjId && a.areaId === nextPjArea && j.juvenileId === nextPjId);
          return j.isSelected === want ? j : Object.freeze({ ...j, isSelected: want });
        }));
        return Object.freeze({ ...a, planted });
      }));
      updatedActive = activeArea ? (visibleAreas.find((a) => a.areaId === activeArea.areaId) || activeArea) : null;
    }
    return Object.freeze({
      ...frame,
      selection: Object.freeze({ kind: sel.kind, areaId, id: sel.id }),
      activeArea: updatedActive,
      visibleAreas,
      cameraAnchor,
    });
  }

  function setSelection(selection, options) {
    const fallbackAreaId = lastFrame ? lastFrame.areaId : null;
    const raw = selection && typeof selection === 'object' ? selection : { kind: null, areaId: fallbackAreaId, id: null };
    const normalized = {
      kind: raw.kind === 'tree' || raw.kind === 'juvenile' || raw.kind === 'cell' ? raw.kind : null,
      areaId: raw.areaId || fallbackAreaId,
      id: raw.id || null,
    };
    if (lastFrame) {
      lastFrame = withSelectionOverride(lastFrame, normalized);
      if ((!options || options.redraw !== false) && lastFrame.activeArea) {
        renderMap(false);
      }
    }
  }

  function focusArea(areaId, options) {
    if (!areaId || !lastFrame) return false;
    const targetArea = lastFrame.visibleAreas.find((a) => a.areaId === areaId) || null;
    const known = Boolean(targetArea || (Array.isArray(lastFrame.knownAreaIds) && lastFrame.knownAreaIds.includes(areaId)));
    if (!known) return false;
    const steps = activeCamera.zoomSteps;
    activeCamera = { zoom: steps[0], centre: null, zoomSteps: steps };
    if (targetArea) {
      lastFrame = Object.freeze({
        ...lastFrame,
        areaId,
        activeArea: targetArea,
        camera: Object.freeze({ zoom: steps[0], centre: null, zoomSteps: steps }),
      });
      if (!options || options.redraw !== false) {
        renderMap(false);
      }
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
      unmountDragPan(mapEl);
    }
    mounted = false;
    rendererDeps = null;
    mapClickHandler = null;
    rankClickHandler = null;
    lastFrame = null;
    lastMultiFrame = null;
    lastSceneFrame = null;
    activeCamera = { zoom: 1, centre: null, zoomSteps: [1] };
    legendExpanded = false;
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
