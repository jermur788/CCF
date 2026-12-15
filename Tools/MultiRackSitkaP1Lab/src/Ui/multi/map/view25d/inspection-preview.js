// Temporary display experiments. All lengths below are drawing or camera settings.
// Tree sizes, classifications and rank order come straight from the inspection model.

export function previewRadius(tree, options) {
  if (options?.mode === 'current') return undefined; // Use the simulator's default neighbourhood.
  if (options?.mode === 'E') return options.radiusM ?? 14;
  return Math.min(20, Math.max(9.5, 5 + tree.radiusM * 1.65 + tree.heightM * 0.13));
}

export function previewControls(bar, change, candidate, jump) {
  const find = id => bar.querySelector('#si-' + id);
  const pressed = (button, on) => button.setAttribute('aria-pressed', String(on));
  const eye = find('eye');
  const radius = find('radius');
  const spread = find('spread');
  const stumpHeight = find('stump-height');
  const options = { mode: 'D', outline: find('ghost').value, rings: true, low: true,
    showStumps: true, radiusM: radius.valueAsNumber, spread: spread.valueAsNumber,
    stumpHeightM: stumpHeight.valueAsNumber,
    eyeHeight: eye.valueAsNumber };

  // The number follows the thumb immediately. Coalesce rapid input because
  // changing membership rebuilds the inspection layer.
  let radiusFrame = null;
  function readRadius() {
    options.radiusM = radius.valueAsNumber;
    find('radius-level').value = options.radiusM + ' m';
  }
  readRadius();
  function updateRadius() {
    readRadius();
    if (radiusFrame !== null) return;
    radiusFrame = requestAnimationFrame(() => {
      radiusFrame = null;
      if (options.mode === 'E' && !bar.hidden) change(true);
    });
  }
  radius.addEventListener('input', updateRadius);

  // Spread changes only the drawing. Reuse the current tree list and camera.
  let spreadFrame = null;
  spread.addEventListener('input', () => {
    options.spread = spread.valueAsNumber;
    find('spread-level').value = options.spread.toFixed(1) + '×';
    if (spreadFrame !== null) return;
    spreadFrame = requestAnimationFrame(() => {
      spreadFrame = null;
      if (options.mode === 'E' && !bar.hidden) change();
    });
  });

  function updateStumpHeight() {
    options.stumpHeightM = stumpHeight.valueAsNumber;
    find('stump-level').value = options.stumpHeightM.toFixed(1) + ' m';
    options.showStumps = true;
    sync();
    change();
  }
  stumpHeight.addEventListener('input', updateStumpHeight);

  function sync() {
    const { mode, rings, low } = options;
    for (const b of bar.querySelectorAll('[data-mode]')) pressed(b, b.dataset.mode === mode);
    find('options').hidden = mode === 'current';
    const key = bar.querySelector('#stand-inspection-ring-key');
    if (key) key.hidden = mode !== 'current';
    pressed(find('rings'), rings);
    find('rings').textContent = 'Crown rings ' + (rings ? 'on' : 'off');
    find('outline').hidden = mode !== 'D';
    find('spacing').hidden = mode !== 'E';
    find('stumps').hidden = mode !== 'E';
    find('neighbours').hidden = mode !== 'E';
    pressed(find('trunks'), options.showStumps);
    find('camera').hidden = mode !== 'D';
    find('lift').hidden = !low;
    pressed(find('low'), low);
    pressed(find('high'), !low);
  }

  function modelChanged(model, hasExamples) {
    find('jump').hidden = !hasExamples;
    for (const b of find('jump').children) pressed(b, b.dataset.jump === model.crop.treeId);
    sync();
  }

  bar.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.dataset.candidate) return candidate(b.dataset.candidate);
    if (b.dataset.jump) return jump(b.dataset.jump);
    if (b === find('switch')) return toggleView();
    if (b === find('ground') || b === find('one-metre')) {
      stumpHeight.value = b === find('ground') ? '0' : '1';
      return updateStumpHeight();
    }
    if (b === find('reset-radius')) {
      radius.value = radius.defaultValue;
      return updateRadius();
    }
    if (b.dataset.mode) options.mode = b.dataset.mode;
    else if (b === find('trunks')) options.showStumps = !options.showStumps;
    else if (b === find('rings')) options.rings = !options.rings;
    else if (b === find('low') || b === find('high')) options.low = b === find('low');
    else if (b === find('reset-eye') || b === find('eye-preset')) {
      eye.value = b === find('reset-eye') ? eye.defaultValue : '1.65';
      return updateEyeHeight();
    } else return;
    sync();
    change(Boolean(b.dataset.mode));
  });
  function toggleView() {
    const modes = Array.from(bar.querySelectorAll('[data-mode]'), b => b.dataset.mode);
    options.mode = modes[(modes.indexOf(options.mode) + 1) % modes.length];
    sync();
    change(true);
  }
  function updateEyeHeight() {
    options.eyeHeight = eye.valueAsNumber;
    find('eye-level').value = options.eyeHeight.toFixed(2) + ' m';
    change();
  }
  eye.addEventListener('input', updateEyeHeight);
  find('ghost').addEventListener('change', () => {
    options.outline = find('ghost').value;
    change();
  });
  return {
    options, modelChanged, toggleView,
    filters(active) {
      const cropOverlay = Boolean(active.crop);
      if (options.cropOverlay !== cropOverlay) {
        options.cropOverlay = cropOverlay;
        if (options.mode === 'E' && !bar.hidden) change();
      }
      for (const b of bar.querySelectorAll('[data-candidate]')) pressed(b, active[b.dataset.candidate]);
    },
  };
}

// A compact ground marker, independent of crown size. Branches uses an orthographic
// camera, so the projected ground axes give the tilt of the ring at any orbit angle.
function cropStumpRing(t, base, project, pxPerM, marked, colour) {
  const east = project(t.x + 1, t.y, t.z);
  const north = project(t.x, t.y, t.z + 1);
  const tilt = Math.hypot(east.y - base.y, north.y - base.y) / pxPerM;
  const radius = Math.max(9, (t.dbhCm || 0) / 200 * pxPerM + 6);
  const height = Math.max(5, radius * tilt);
  const ellipse = (gap, stroke, weight) =>
    '<ellipse rx="' + (radius + gap) + '" ry="' + (height + gap) + '" stroke="' + stroke + '" stroke-width="' + weight + '"/>';
  return '<g data-crop-stump="' + (marked ? 'marked' : 'candidate') + '" transform="translate(' + base.x + ' ' + base.y + ')" fill="none">' +
    (marked ? ellipse(4, '#09201c', 4) + ellipse(4, colour, 1.6) : '') +
    ellipse(0, '#09201c', 4.5) + ellipse(0, colour, 2.4) + '</g>';
}

// The real terrain and the real tree meshes project through the same camera.
// Draw the footprint edges last so the smaller footprint survives even under a solid oak.
export function previewMarks(input, layout, colours, silhouettes, reserved, silhouetteOf) {
  const { preview, items, project, viewport } = input;
  const rings = [], labels = [], badges = new Map(), stems = [];
  const low = preview.mode === 'D' && preview.low;
  const underCanopy = preview.mode === 'D';
  const stemView = preview.mode === 'E';
  const focalTree = items[0];
  const distance = t => Math.hypot(t.x - focalTree.x, t.z - focalTree.z);
  const pointList = pts => pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  // Limit bright contours to the near trees. Mask the comparison crowns out
  // of this layer so a foreground ghost never stripes a solid rival.
  const ghosts = !underCanopy ? [] : items.filter(t => !t.outer && !silhouettes.has(t.treeId) && t.crownPoints)
    .sort((a, b) => distance(a) - distance(b)).slice(0, 10);
  const [edge, halo] = { ivory: ['#ffefd0', '#352919'], ink: ['#091927', '#faf3dd'], mist: ['#9de9ff', '#112944'] }[preview.outline || 'ivory'];
  const mask = !ghosts.length ? '' : [...silhouettes.values()].map(s => '<polygon points="' + pointList(s.hull) + '" fill="black"/>').join('');
  const contours = [];
  for (const t of ghosts) {
    const stem = project(t.x, t.y, t.z);
    const joint = project(t.x, t.y + (t.crownBaseM || 0), t.z);
    if (low && (stem.depth >= 1 || joint.depth >= 1)) continue;
    const path = 'M' + stem.x + ',' + stem.y + ' L' + joint.x + ',' + joint.y;
    const hull = low ? [] : silhouetteOf(t, project).hull;
    const d = path + (hull.length ? ' M' + pointList(hull) + ' Z' : '');
    contours.push('<path d="' + d + '" stroke="' + halo + '" stroke-width="3.1" opacity=".58"/>' +
      '<path d="' + d + '" stroke="' + edge + '" stroke-width="1.45"/>');
  }
  const ghostLayer = !ghosts.length ? '' : '<defs><mask id="si-clear"><rect width="100%" height="100%" fill="white"/>' +
    mask + '</mask></defs><g mask="url(#si-clear)" fill="none" stroke-linejoin="round" opacity=".78">' +
    contours.join('') + '</g>';
  for (const t of items) {
    const focal = t.role === 'focal', active = focal || t.role === 'rival';
    const mark = t.selected === '◆' ? 'C' : t.selected ? 'H' : '';
    const candidate = !mark && t.candidate;
    const accent = mark === 'C' ? '#ffd16a' : mark ? '#73efa5' : candidate === '◇' ? '#ffeb42' : candidate ? '#62ff81' : '#ffffff';
    const colour = t.felled ? '#ffb391' : focal ? '#ffffff' : active ? colours[t.rank - 1] : accent;
    const base = project(t.x, t.y, t.z);
    if (low && base.depth >= 1) continue;
    const top = stemView && t.felled ? base : project(t.x, t.y + t.heightM, t.z);
    const rim = (active || preview.rings) && t.floor ? t.floor.map(p => project(...p)) : null;
    if (rim && (!low || rim.every(q => q.depth < 1 && q.depth > -1))) {
      const points = pointList(rim.map(q => [q.x, q.y]));
      const strong = active || mark || candidate;
      // Ground rings flatten into narrow ellipses at eye level. Give both sides a
      // dark keyline and retain contrast all the way to the edge of the pocket.
      const weight = underCanopy ? (strong ? 2.6 : 1.9) : strong ? 2 : 1.1;
      const opacity = strong ? 1 : underCanopy ? Math.max(.68, .94 - distance(t) * .022)
        : .72 * Math.max(.24, 1 - distance(t) / 17);
      const filled = active && !t.felled;
      const detail = '<polygon points="' + points + '"';
      rings.push({ priority: active ? 2 : strong ? 1 : 0, markup:
        '<g data-footprint="' + (filled ? 'filled' : 'open') + '" opacity="' + opacity + '">' +
        detail + ' fill="none" stroke="#09201c" stroke-opacity="' + (underCanopy ? .95 : .72) + '" stroke-width="' +
        (weight + (underCanopy ? 2.2 : 1.6)) + '"/>' +
        detail + ' fill="' + (filled ? colour : 'none') + '" fill-opacity=".19" stroke="' + colour + '" stroke-width="' + weight +
        '"' + (t.felled ? ' stroke-dasharray="4 3"' : '') + '/></g>' });
    }
    if (stemView && preview.cropOverlay && !active && (mark === 'C' || candidate === '◇')) {
      rings.push({ priority: 3, markup: cropStumpRing(t, base, project, input.pxPerM || 10, mark === 'C', accent) });
      continue;
    }
    if (!active && !mark && !candidate) continue;
    const at = low ? project(t.x, t.y + (active ? 1.9 : 1.1), t.z) : active ? top : base;
    if (!active && !mark && (at.x < 0 || at.x > viewport.width || at.y < 0 || at.y > viewport.height)) continue;
    const x = at.x;
    const y = Math.max(viewport.top + 16, Math.min(at.y, viewport.height - viewport.bottom - 16));
    const text = (active ? (focal ? (mark ? '' : 'F') : t.rank) : '') + mark;
    const w = active && mark && !focal ? 37 : active ? 24 : 20;
    labels.push({ id: t.treeId, priority: active ? (t.rank || 0) : mark ? 7 : 8, x, y: y - 20,
      w, h: active ? 24 : 20, text, at, active, colour, mark, accent, candidate, felled: t.felled });
  }

  const placed = layout(labels, viewport, reserved);
  const icons = [];
  for (const b of placed) {
    const x = b.left + b.w / 2, y = b.top + b.h / 2;
    const r = b.h / 2;
    if (b.active) badges.set(b.id, { x, y, w: b.w, h: b.h });
    const ink = '#071a1a';
    const stroke = b.mark || b.candidate ? b.accent : b.colour;
    if (Math.hypot(x - b.at.x, y - b.at.y) > r + 1) {
      const line = '<line x1="' + x + '" y1="' + y + '" x2="' + b.at.x + '" y2="' + b.at.y + '"';
      stems.push(line + ' stroke="' + ink + '" stroke-width="3"/>' + line + ' stroke="' + stroke + '" stroke-width="1.25"/>');
    }
    const fill = b.mark ? b.accent : ink;
    icons.push('<g transform="translate(' + x + ' ' + y + ')" data-inspect-pin="' + (b.text || 'candidate') + '">' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="' + fill + '" stroke="' + ink + '" stroke-width="4"/>' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="none" stroke="' + stroke + '" stroke-width="2"/>' +
      '<text text-anchor="middle" y="4.3" font-family="system-ui,sans-serif" font-size="13" font-weight="800" fill="' +
      (b.mark ? ink : b.candidate ? b.accent : '#fff') + '"' + (b.felled ? ' text-decoration="line-through"' : '') + '>' +
      (b.text || b.candidate) + '</text></g>');
  }
  return { badges, placed, markup: ghostLayer + rings.sort((a,b) => a.priority - b.priority).map(r => r.markup).join('') +
    stems.join('') + icons.join('') };
}
