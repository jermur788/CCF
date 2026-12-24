// Overhead SVG map of the workbench stand: racks, the cleared extraction rack, crowns at their real radius and one ring
// per set. It draws only what the server sent; it computes no forestry rule. Woodland metres: X east, Z north (SVG y = -Z).

import { svg, clear } from './dom.js';

export const LAYERS = [
  { key: 'cropMark', label: 'Retained Crop', className: 'ring-crop-mark' },
  { key: 'habitatMark', label: 'Retained Habitat', className: 'ring-habitat-mark' },
  { key: 'fell', label: 'Pending Fell', className: 'ring-fell' },
  { key: 'cropCand', label: 'Crop Candidates', className: 'ring-crop-cand' },
  { key: 'habitatCand', label: 'Habitat Candidates', className: 'ring-habitat-cand' },
  { key: 'extend', label: 'Extend Proposals', className: 'ring-extend' },
  { key: 'whatIf', label: 'What-If entered (green) / left (red)', className: 'ring-whatif-in' },
];

export function defaultLayers(mode) {
  return {
    cropMark: true,
    habitatMark: true,
    fell: true,
    cropCand: mode === 'crop',
    habitatCand: mode === 'habitat',
    extend: mode === 'extend',
    whatIf: mode !== 'extend',
  };
}

const PAD = 3;
const LABEL_ZOOM_WIDTH = 26; // tree labels appear once the view is narrower than this many metres

export function createMap(root, { onPick }) {
  let snapshot = null;
  let view = null; // { x, y, w, h } in SVG units
  let drag = null;
  root.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  function bounds() {
    return {
      x: snapshot.minXM - PAD,
      y: -snapshot.maxZM - PAD,
      w: snapshot.maxXM - snapshot.minXM + 2 * PAD,
      h: snapshot.maxZM - snapshot.minZM + 2 * PAD,
    };
  }

  function apply() {
    if (!view) return;
    root.setAttribute('viewBox', [view.x, view.y, view.w, view.h].map((n) => n.toFixed(3)).join(' '));
    root.classList.toggle('show-labels', view.w < LABEL_ZOOM_WIDTH);
  }

  function fit() {
    if (!snapshot) return;
    view = bounds();
    apply();
  }

  function toWorld(clientX, clientY) {
    const ctm = root.getScreenCTM();
    if (!ctm) return null;
    const p = root.createSVGPoint();
    p.x = clientX;
    p.y = clientY;
    return p.matrixTransform(ctm.inverse());
  }

  function zoomAt(factor, clientX, clientY) {
    if (!view) return;
    const full = bounds();
    const w = Math.min(full.w * 1.5, Math.max(4, view.w * factor));
    const k = w / view.w;
    const middle = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    const centre = clientX === undefined ? middle : toWorld(clientX, clientY) || middle;
    view = {
      x: centre.x - (centre.x - view.x) * k,
      y: centre.y - (centre.y - view.y) * k,
      w,
      h: view.h * k,
    };
    apply();
  }

  root.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoomAt(event.deltaY < 0 ? 0.85 : 1 / 0.85, event.clientX, event.clientY);
  }, { passive: false });

  root.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !view) return;
    const start = toWorld(event.clientX, event.clientY);
    drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, start, view: { ...view }, moved: false };
    root.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) < 4) return;
    drag.moved = true;
    root.classList.add('panning');
    const rect = root.getBoundingClientRect();
    const scale = Math.max(drag.view.w / rect.width, drag.view.h / rect.height);
    view = { ...drag.view, x: drag.view.x - (event.clientX - drag.sx) * scale, y: drag.view.y - (event.clientY - drag.sy) * scale };
    apply();
  });
  const endDrag = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const wasClick = !drag.moved;
    drag = null;
    root.classList.remove('panning');
    if (event.type !== 'pointerup' || !wasClick) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const treeId = target && target.getAttribute ? target.getAttribute('data-tree') : null;
    if (treeId) onPick(treeId, event.shiftKey);
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);

  function ring(group, tree, offset, className, extra) {
    group.append(svg('circle', { cx: tree.xm, cy: -tree.zm, r: (tree.crownRadiusM + offset).toFixed(3), class: 'ring ' + className, ...extra }));
  }

  function render(next, { layers, selected, compareB, changed, whatIfIn, whatIfOut }) {
    // A new stand has other bounds: fit it once, as on the first draw.
    const first = !snapshot || snapshot.standId !== next.standId;
    snapshot = next;
    clear(root);
    const ground = svg('g', { class: 'ground' });
    for (const rack of snapshot.racks) {
      const points = rack.polygon.map((p) => p.xm.toFixed(2) + ',' + (-p.zm).toFixed(2)).join(' ');
      ground.append(svg('polygon', { points, class: 'rack-shape' }));
      const cx = rack.polygon.reduce((s, p) => s + p.xm, 0) / rack.polygon.length;
      const maxZ = Math.max(...rack.polygon.map((p) => p.zm));
      ground.append(svg('text', { x: cx, y: -maxZ - 1.4, class: 'map-label', 'text-anchor': 'middle', text: rack.label }));
    }
    for (const strip of snapshot.extractionRacks) {
      ground.append(svg('rect', {
        x: strip.westXM, y: -strip.northZM, width: strip.eastXM - strip.westXM, height: strip.northZM - strip.southZM,
        class: 'strip-shape',
      }));
      // The label runs along the strip, so it never sits under the crowns or the map hint.
      const sx = (strip.westXM + strip.eastXM) / 2, sz = -(strip.southZM + strip.northZM) / 2;
      ground.append(svg('text', {
        x: sx, y: sz, class: 'map-label strip-label', 'text-anchor': 'middle', 'dominant-baseline': 'central',
        transform: `rotate(-90 ${sx.toFixed(2)} ${sz.toFixed(2)})`, text: strip.label + ' (cleared)',
      }));
    }
    root.append(ground);

    const crowns = svg('g', { class: 'crowns' });
    const rings = svg('g', { class: 'rings' });
    const labels = svg('g', { class: 'labels' });
    const changedSet = new Set(changed || []);
    const inSet = new Set(whatIfIn || []);
    const outSet = new Set(whatIfOut || []);
    // Larger crowns first, so a small crown under a big one stays clickable.
    const trees = [...snapshot.trees].sort((a, b) => b.crownRadiusM - a.crownRadiusM);
    for (const t of trees) {
      crowns.append(svg('circle', {
        cx: t.xm, cy: -t.zm, r: t.crownRadiusM.toFixed(3), class: 'crown', 'data-tree': t.treeId, 'data-species': t.speciesId,
      }, svg('title', { text: t.label + ' — ' + t.speciesName + ', DBH ' + t.dbhCm.toFixed(1) + ' cm' })));
      crowns.append(svg('circle', { cx: t.xm, cy: -t.zm, r: Math.max(0.08, t.dbhCm / 200).toFixed(3), class: 'stem' }));
      if (layers.cropMark && t.cropMark) ring(rings, t, 0.2, 'ring-crop-mark');
      if (layers.habitatMark && t.habitatMark) ring(rings, t, 0.2, 'ring-habitat-mark');
      if (layers.fell && t.pendingFell) {
        ring(rings, t, 0.2, 'ring-fell');
        const d = Math.max(0.4, t.crownRadiusM * 0.5);
        rings.append(svg('path', {
          d: `M${t.xm - d},${-t.zm - d}L${t.xm + d},${-t.zm + d}M${t.xm - d},${-t.zm + d}L${t.xm + d},${-t.zm - d}`,
          class: 'fell-cross',
        }));
      }
      if (layers.cropCand && t.cropCandidate) ring(rings, t, 0.5, 'ring-crop-cand');
      if (layers.habitatCand && t.habitatCandidate) ring(rings, t, 0.8, 'ring-habitat-cand');
      if (layers.extend && t.extendProposal) ring(rings, t, 1.1, 'ring-extend');
      if (layers.whatIf && inSet.has(t.treeId)) ring(rings, t, 0.65, 'ring-whatif-in', { 'data-whatif': 'entered' });
      if (layers.whatIf && outSet.has(t.treeId)) ring(rings, t, 0.65, 'ring-whatif-out', { 'data-whatif': 'left' });
      if (changedSet.has(t.treeId)) ring(rings, t, 1.35, 'ring-changed');
      if (t.treeId === selected) ring(rings, t, 1.6, 'ring-select');
      if (t.treeId === compareB) ring(rings, t, 1.95, 'ring-compare');
      labels.append(svg('text', { x: t.xm, y: -t.zm - t.crownRadiusM - 0.15, class: 'tree-label', 'text-anchor': 'middle', text: t.label }));
    }
    root.append(crowns, rings, labels);
    if (first || !view) fit();
    else apply();
  }

  return {
    render,
    fit,
    zoom: (factor) => zoomAt(factor),
    viewBox: () => (view ? { ...view } : null),
  };
}

export function keySwatch(className) {
  const s = svg('svg', { class: 'key-swatch', viewBox: '-1 -1 2 2', 'aria-hidden': 'true' });
  s.append(svg('circle', { cx: 0, cy: 0, r: 0.7, class: 'ring ' + className, 'stroke-width': className.includes('cand') || className.includes('extend') ? 0.25 : 0.35 }));
  return s;
}
