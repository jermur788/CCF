// Phase 2A-2: Whole-woodland interactive mini-map (spec §7.3). CCF-2D-CROWNUI-20261130: always available, for every rack
// count, so the player can jump to any rack at once.
// Presentation only (D-020): draws rack polygons and low-detail stems verbatim from server payloads; zero geometry invention.
import { el, n3, svg } from '../dom.js';
import { byId, rackName, state, visibleLaneIds } from '../store.js';

const STEM_COLOUR = ['#5ea878', '#8ec24f', '#b5a84e', '#c98a4b', '#9fc7d8', '#4f7a86']; // Sitka, Oak, Beech, Scots pine, Downy birch, Common alder

function minimapAreas() {
  if (state.standOverview && Array.isArray(state.standOverview.areas) && state.standOverview.areas.length > 0) {
    return state.standOverview.areas;
  }
  return state.view ? state.view.areas : [];
}

export function renderAreaThumb(area) {
  const xs = area.polygon.map((p) => p.xm);
  const zs = area.polygon.map((p) => -p.zm);
  const minX = Math.min(...xs), minZ = Math.min(...zs);
  const w = Math.max(...xs) - minX || 1, h = Math.max(...zs) - minZ || 1;
  const pad = Math.max(w, h) * .06;
  const thumb = svg('svg', { class: 'area-thumb', viewBox: [minX - pad, minZ - pad, w + 2 * pad, h + 2 * pad].map(n3).join(' '),
    'aria-hidden': 'true', focusable: 'false' });
  thumb.append(svg('polygon', { points: area.polygon.map((p) => n3(p.xm) + ',' + n3(-p.zm)).join(' ') }));
  return thumb;
}

// What the mini-map on screen was drawn from. `areas` is compared by identity: every read publishes a new list, so a same-size
// woodland with other stems (a new year, another woodland, the overview arriving after the frame) is always redrawn. The
// mini-map shows no marks and no selected tree; only racks, living stems and which racks are focused and shown.
let drawnAreas = null;
let drawnKey = null;

export function renderMinimap(onSelectLane) {
  const host = byId('woodland-minimap');
  if (!host) return;
  const areas = minimapAreas();
  if (areas.length < 1) {
    drawnAreas = null;
    host.hidden = true;
    host.replaceChildren();
    keepLegendAboveMinimap(host);
    return;
  }
  host.hidden = false;

  // CCF-2D-FULLSCREEN R3: the mini-map uses the same orientation as the rotated main map (north to the right, east down), so
  // each rack is drawn horizontally: display x = engine z, display y = engine x (a 90-degree rotation plus a shift).
  const allPts = areas.flatMap((a) => a.polygon || []);
  if (allPts.length === 0) { drawnAreas = null; host.replaceChildren(); return; }
  const visibleList = visibleLaneIds(areas, state.areaId, state.singleLaneMode, window.innerWidth);
  const key = [state.areaId, state.singleLaneMode, visibleList.join(',')].join('|');
  if (areas === drawnAreas && key === drawnKey && host.childElementCount > 0) {
    keepLegendAboveMinimap(host);
    return;
  }
  const minX = Math.min(...allPts.map((p) => p.xm));
  const maxX = Math.max(...allPts.map((p) => p.xm));
  const minZ = Math.min(...allPts.map((p) => p.zm));
  const maxZ = Math.max(...allPts.map((p) => p.zm));
  const w = Math.max(1, maxZ - minZ);
  const h = Math.max(1, maxX - minX);
  const pad = Math.max(w, h) * 0.06;

  const visible = new Set(visibleList);
  const mapSvg = svg('svg', {
    class: 'minimap-svg',
    viewBox: [minZ - pad, minX - pad, w + 2 * pad, h + 2 * pad].map(n3).join(' '),
    role: 'group',
    'aria-label': 'Whole woodland mini-map (' + areas.length + (areas.length === 1 ? ' rack' : ' racks') + '; showing ' + visibleList.length +
      '); click or press Enter on a rack to focus it',
  });

  // Open grassland surround outside the woodland perimeter (zero trees outside).
  mapSvg.append(svg('rect', {
    class: 'minimap-grassland',
    x: n3(minZ - pad),
    y: n3(minX - pad),
    width: n3(w + 2 * pad),
    height: n3(h + 2 * pad),
  }));

  for (const area of areas) {
    const isActive = area.areaId === state.areaId;
    const isVis = visible.has(area.areaId);
    const pts = area.polygon.map((p) => n3(p.zm) + ',' + n3(p.xm)).join(' ');
    const laneXs = area.polygon.map((p) => p.xm);
    const laneZs = area.polygon.map((p) => p.zm);
    const rackH = Math.max(...laneXs) - Math.min(...laneXs);
    const cx = Math.min(...laneZs) + Math.max(rackH * 0.55, w * 0.045);
    const cy = (Math.min(...laneXs) + Math.max(...laneXs)) / 2;

    const g = svg('g', {
      class: 'minimap-lane' + (isActive ? ' active' : isVis ? ' neighbour' : ''),
      'data-minimap-lane': area.areaId,
      role: 'button',
      tabindex: '0',
      'aria-pressed': String(isActive),
      'aria-label': rackName(area.areaId) + (isActive ? ' (focused)' : isVis ? ' (shown as neighbour)' : '') +
        ', ' + (area.stand ? area.stand.livingCount + ' living trees' : ''),
    });
    g.append(svg('polygon', { class: 'minimap-poly', points: pts }));

    // Low-detail stems directly from Core overview minimapStems (or full area.trees fallback).
    const stems = area.minimapStems || null;
    if (stems) {
      for (const st of stems) {
        if (!st.l) continue;
        g.append(svg('circle', {
          class: 'minimap-stem',
          cx: n3(st.z),
          cy: n3(st.x),
          r: n3(Math.max(0.75, st.r * 0.72)),
          fill: STEM_COLOUR[st.s] || STEM_COLOUR[0],
        }));
      }
    } else if (area.trees) {
      for (const tr of area.trees) {
        if (!tr.isLiving) continue;
        g.append(svg('circle', {
          class: 'minimap-stem',
          cx: n3(tr.zm),
          cy: n3(tr.xm),
          r: n3(Math.max(0.75, tr.crownRadiusM * 0.72)),
          fill: STEM_COLOUR[0],
        }));
      }
    }

    const shortLetter = rackName(area.areaId).replace('Rack ', 'R');
    g.append(svg('text', {
      class: 'minimap-label',
      x: n3(cx),
      y: n3(cy),
      'font-size': n3(Math.max(3.6, Math.min(rackH * 0.7, w * 0.07))),
    }, shortLetter));

    g.addEventListener('click', (event) => {
      event.stopPropagation();
      if (onSelectLane) onSelectLane(area.areaId);
    });
    g.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        if (onSelectLane) onSelectLane(area.areaId);
      }
    });
    mapSvg.append(g);
  }

  // Highlight active visible lane range cleanly across all currently visible lanes.
  const visPolys = areas.filter((a) => visible.has(a.areaId)).flatMap((a) => a.polygon || []);
  if (visPolys.length > 0) {
    const vMinX = Math.min(...visPolys.map((p) => p.xm));
    const vMaxX = Math.max(...visPolys.map((p) => p.xm));
    const vMinZ = Math.min(...visPolys.map((p) => p.zm));
    const vMaxZ = Math.max(...visPolys.map((p) => p.zm));
    mapSvg.append(svg('rect', {
      class: 'minimap-range-frame',
      'data-visible-range': visibleList.join(','),
      x: n3(vMinZ),
      y: n3(vMinX),
      width: n3(Math.max(1, vMaxZ - vMinZ)),
      height: n3(Math.max(1, vMaxX - vMinX)),
    }));
  }

  const head = el('div', { class: 'minimap-head' },
    el('span', { class: 'minimap-title' }, 'Woodland (' + areas.length + (areas.length === 1 ? ' rack)' : ' racks)')),
    el('span', { class: 'minimap-mode', 'data-minimap-scope': visibleList.join(',') },
      rackName(state.areaId) + ' focused · ' + (state.singleLaneMode && areas.length > 1 ? 'single-rack focus' : visible.size + ' of ' + areas.length + ' shown')));
  host.replaceChildren(head, mapSvg);
  drawnAreas = areas;
  drawnKey = key;
  // UI Redesign Slice 3: the full legend now lives inside the Map Key card above the lens bar, so it no longer needs room
  // above the mini-map, and the mini-map keeps its heading and size whether or not every symbol is shown.
  host.classList.remove('compact');
  keepLegendAboveMinimap(host);
}

// Repair cycle 1 (F2): the open full legend ends just above the mini-map, so the legend never covers it and the mini-map stays
// clickable and keyboard-reachable (the map fit keeps the racks out from under both).
// The mini-map now floats in the bottom-right overlay, so its top is measured against the map pane's own box.
function keepLegendAboveMinimap(host) {
  const pane = byId('map-pane');
  if (!pane || !pane.style || typeof pane.style.setProperty !== 'function') return;
  if (host.hidden || typeof host.getBoundingClientRect !== 'function' || typeof pane.getBoundingClientRect !== 'function' ||
      !(pane.clientHeight > 0)) {
    pane.style.removeProperty('--legend-bottom');
    return;
  }
  const top = host.getBoundingClientRect().top - pane.getBoundingClientRect().top;
  if (!Number.isFinite(top)) { pane.style.removeProperty('--legend-bottom'); return; }
  pane.style.setProperty('--legend-bottom', Math.max(12, Math.round(pane.clientHeight - top + 8)) + 'px');
}
