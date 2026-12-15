// Temporary display experiments. All lengths below are drawing or camera settings.
// Tree sizes, classifications and rank order come straight from the inspection model.

export function previewRadius(tree, options) {
  if (options?.mode === 'current') return undefined; // Use the simulator's default neighbourhood.
  return Math.min(10, Math.max(5, options?.radiusM ?? 8));
}

export function previewControls(bar, change, candidate, jump) {
  const find = id => bar.querySelector('#si-' + id);
  const pressed = (button, on) => button.setAttribute('aria-pressed', String(on));
  const eye = find('eye');
  const radius = find('radius');
  const spread = find('spread');
  const cropContext = find('crop-context');
  const stumpHeight = find('stump-height');
  const options = { mode: 'D', rings: true, low: true, cropContext: cropContext.value,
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
      if (options.mode !== 'current' && !bar.hidden) change(true);
    });
  }
  radius.addEventListener('input', updateRadius);
  cropContext.addEventListener('change', () => {
    options.cropContext = cropContext.value;
    change();
  });
  find('crowns').addEventListener('change', event => {
    options.crowns = event.target.value;
    sync();
    change();
  });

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
    const alternative = mode === 'D' && options.crowns && options.crowns !== 'rings';
    find('rings').hidden = Boolean(alternative || options.cropOverlay);
    cropContext.hidden = !options.cropOverlay;
    pressed(find('rings'), rings);
    find('rings').textContent = 'Crown rings ' + (rings ? 'on' : 'off');
    find('radius-controls').hidden = mode === 'current';
    find('spacing').hidden = mode !== 'E';
    find('stumps').hidden = mode === 'current';
    find('neighbours').hidden = mode === 'current';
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
  return {
    options, modelChanged, toggleView,
    filters(active) {
      const cropOverlay = Boolean(active.crop);
      if (options.cropOverlay !== cropOverlay) {
        options.cropOverlay = cropOverlay;
        sync();
        if (options.mode !== 'current' && !bar.hidden) change();
      }
      for (const b of bar.querySelectorAll('[data-candidate]')) pressed(b, active[b.dataset.candidate]);
    },
  };
}

// A compact ground marker, independent of crown size. Branches uses an orthographic
// camera, so the projected ground axes give the tilt of the ring at any orbit angle.
function markedCropRing(t, base, project, pxPerM, colour) {
  const east = project(t.x + 1, t.y, t.z);
  const north = project(t.x, t.y, t.z + 1);
  const tilt = Math.hypot(east.y - base.y, north.y - base.y) / pxPerM;
  const radius = Math.max(9, (t.dbhCm || 0) / 200 * pxPerM + 6);
  const height = Math.max(5, radius * tilt);
  const ellipse = (gap, stroke, weight) =>
    '<ellipse rx="' + (radius + gap) + '" ry="' + (height + gap) + '" stroke="' + stroke + '" stroke-width="' + weight + '"/>';
  return '<g data-crop-stump="marked" transform="translate(' + base.x + ' ' + base.y + ')" fill="none">' +
    ellipse(4, '#09201c', 4) + ellipse(4, colour, 1.6) +
    ellipse(0, '#09201c', 4.5) + ellipse(0, colour, 2.4) + '</g>';
}

// The real terrain and the real tree meshes project through the same camera.
// Draw the footprint edges last so the smaller footprint survives even under a solid oak.
export function previewMarks(input, layout, colours, reserved) {
  const { preview, items, project, viewport } = input;
  const rings = [], labels = [], badges = new Map(), stems = [];
  const low = preview.mode === 'D' && preview.low;
  const underCanopy = preview.mode === 'D';
  const stemView = preview.mode === 'E';
  const study = preview.study;
  const style = underCanopy && !preview.gap && !study ? preview.crowns || 'rings' : 'rings';
  const focus = [];
  const focalTree = input.gapPivot || items[0];
  const distance = t => Math.hypot(t.x - focalTree.x, t.z - focalTree.z);
  const pointList = pts => pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  if (study?.sample) {
    const poly = study.sample.polygon.map(p => {
      const z = input.sceneZ(p.zm);
      return project(p.xm, input.groundAt(p.xm, z) + .08, z);
    });
    if (poly.every(p => p.depth >= -1 && p.depth <= 1)) {
      const points = pointList(poly.map(p => [p.x, p.y]));
      rings.push({ priority: 3, markup: `<g data-floor-sample="" fill="none">
        <polygon points="${points}" stroke="#0f2726" stroke-width="4"/>
        <polygon points="${points}" stroke="white" stroke-width="2"/></g>` });
    }
  }
  for (const t of items) {
    if (study && t.outer) continue;
    const chosen = study?.treeId === t.treeId;
    const focal = t.role === 'focal', active = focal || t.role === 'rival';
    const mark = t.selected === '◆' ? 'C' : t.selected ? 'H' : '';
    const candidate = !study && !mark && t.candidate;
    const accent = mark === 'C' ? '#ffd16a' : mark ? '#73efa5' : candidate === '◇' ? '#ffeb42' : candidate ? '#62ff81' : '#ffffff';
    const colour = chosen ? '#ffda72' : study ? '#bfd6d2' : t.felled ? '#ffb391' : focal ? '#ffffff' : active ? colours[t.rank - 1] : accent;
    if (active && style !== 'rings') focus.push({ tree: t, colour, label: focal ? 'F' : t.rank });
    const base = project(t.x, t.y, t.z);
    if (low && base.depth >= 1) continue;
    const top = stemView && t.felled ? base : project(t.x, t.y + t.heightM, t.z);
    // The Crop overlay keeps the same terrain-projected crown perimeter even when ordinary rings are hidden.
    const cropCrown = !study && preview.cropOverlay && !active && candidate === '◇';
    // Crop has its own background preference. Leave the normal ring toggle untouched for the return trip.
    const ordinary = !active && !mark && !candidate;
    let showRim = cropCrown || (style === 'rings' && (active || preview.rings));
    if (study) {
      showRim = chosen;
      if (!active && !mark && !chosen) {
        rings.push({ priority: 1, markup: `<circle cx="${base.x}" cy="${base.y}" r="3" fill="#d2e6df" stroke="#09201c" stroke-width="1.5"/>` });
      }
    } else if (preview.cropOverlay && ordinary) {
      showRim = preview.cropContext === 'all' || (preview.cropContext === 'hover' && input.hoverId === t.treeId);
      if (preview.cropContext === 'dots' && base.depth >= -1 && base.depth <= 1) {
        rings.push({ priority: 0, markup: `<circle data-neighbour-dot="" cx="${base.x}" cy="${base.y}" r="3.5"
          fill="#eff5f3" stroke="#09201c" stroke-width="1.8"/>` });
      }
    }
    const rim = showRim && t.floor ? t.floor.map(p => project(...p)) : null;
    if (rim && (!low || rim.every(q => q.depth < 1 && q.depth > -1))) {
      const points = pointList(rim.map(q => [q.x, q.y]));
      const strong = chosen || active || mark || candidate;
      // Ground rings flatten into narrow ellipses at eye level. Give both sides a
      // dark keyline and retain contrast all the way to the edge of the pocket.
      const weight = underCanopy ? (strong ? 2.6 : 1.9) : strong ? 2 : 1.1;
      const opacity = strong ? 1 : underCanopy ? Math.max(.68, .94 - distance(t) * .022)
        : .72 * Math.max(.24, 1 - distance(t) / 17);
      const filled = study ? study.field === 'space' : active && !t.felled;
      if (chosen && filled && t.crownBaseM > 0) {
        // Drop the recorded perimeter to the ground alongside the real crown.
        for (let i = 0; i < rim.length; i += 12) {
          const [x, , z] = t.floor[i], a = project(x, t.y + t.crownBaseM, z), b = rim[i];
          if (a.depth > -1 && a.depth < 1) rings.push({ priority: 1, markup:
            `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#ffda72" opacity=".8" stroke-dasharray="4 5" stroke-width="1.6"/>` });
        }
      }
      const detail = '<polygon points="' + points + '"';
      rings.push({ priority: active ? 2 : strong ? 1 : 0, markup:
        '<g data-footprint="' + (filled ? 'filled' : 'open') + '" opacity="' + opacity + '">' +
        detail + ' fill="none" stroke="#09201c" stroke-opacity="' + (underCanopy ? .95 : .72) + '" stroke-width="' +
        (weight + (underCanopy ? 2.2 : 1.6)) + '"/>' +
        detail + ' fill="' + (filled ? colour : 'none') + '" fill-opacity=".19" stroke="' + colour + '" stroke-width="' + weight +
        '"' + (t.felled ? ' stroke-dasharray="4 3"' : '') + '/></g>' });
    }
    if (cropCrown) continue;
    if (!study && stemView && preview.cropOverlay && !active && mark === 'C') {
      rings.push({ priority: 3, markup: markedCropRing(t, base, project, input.pxPerM || 10, accent) });
      continue;
    }
    if (!active && !mark && !candidate && !chosen) continue;
    const at = study?.field === 'without' && chosen ? base : low ? project(t.x, t.y + (active ? 1.9 : 1.1), t.z) : active ? top : base;
    if (!active && !mark && (at.x < 0 || at.x > viewport.width || at.y < 0 || at.y > viewport.height)) continue;
    const x = at.x;
    const y = Math.max(viewport.top + 16, Math.min(at.y, viewport.height - viewport.bottom - 16));
    const text = chosen && !active && !mark ? '●' : (active ? (focal ? (mark ? '' : 'F') : t.rank) : '') + mark;
    const w = active && mark && !focal ? 37 : active ? 24 : 20;
    labels.push({ id: t.treeId, priority: active ? (t.rank || 0) : mark ? 7 : 8, x, y: y - 20,
      w, h: active ? 24 : 20, text, at, active, chosen, colour, mark, accent, candidate, felled: t.felled });
  }

  const guide = crownGuide(style, focus, input, reserved);
  const placed = layout(labels, viewport, reserved);
  const icons = [];
  for (const b of placed) {
    const x = b.left + b.w / 2, y = b.top + b.h / 2;
    const r = b.h / 2;
    if (b.active || study) badges.set(b.id, { x, y, w: b.w, h: b.h });
    const ink = '#071a1a';
    const stroke = b.mark || b.candidate ? b.accent : b.colour;
    if (Math.hypot(x - b.at.x, y - b.at.y) > r + 1) {
      const line = '<line x1="' + x + '" y1="' + y + '" x2="' + b.at.x + '" y2="' + b.at.y + '"';
      stems.push(line + ' stroke="' + ink + '" stroke-width="3"/>' + line + ' stroke="' + stroke + '" stroke-width="1.25"/>');
    }
    const fill = b.chosen ? '#ffda72' : b.mark ? b.accent : ink;
    icons.push('<g transform="translate(' + x + ' ' + y + ')" data-inspect-pin="' + (b.text || 'candidate') + '">' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="' + fill + '" stroke="' + ink + '" stroke-width="4"/>' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="none" stroke="' + stroke + '" stroke-width="2"/>' +
      '<text text-anchor="middle" y="4.3" font-family="system-ui,sans-serif" font-size="13" font-weight="800" fill="' +
      (b.chosen || b.mark ? ink : b.candidate ? b.accent : '#fff') + '"' + (b.felled ? ' text-decoration="line-through"' : '') + '>' +
      (b.text || b.candidate) + '</text></g>');
  }
  return { badges, placed, markup: rings.sort((a,b) => a.priority - b.priority).map(r => r.markup).join('') +
    guide + stems.join('') + icons.join('') };
}

// Terrain anchors stay at the exact proposed X/Z. Screen-size labels remain readable at low angles.
export function gapMarkers({ preview, project, groundAt, sceneZ, seedCells = [] }) {
  const parts = [];
  const ground = (x, z) => project(x, groundAt(x, z), z);
  const visible = q => q.depth >= -1 && q.depth <= 1;
  const outline = (polygon, colour, opacity, dash) => {
    const poly = polygon.map(p => ground(p.xm, sceneZ(p.zm)));
    if (!poly.every(visible)) return;
    const points = poly.map(p => p.x + ',' + p.y).join(' ');
    parts.push(`<polygon points="${points}" fill="${colour}" fill-opacity="${opacity}" stroke="#142b25" stroke-width="3"/>`,
      `<polygon points="${points}" fill="none" stroke="${colour}" stroke-width="1.6" stroke-dasharray="${dash}"/>`);
  };
  for (const cell of seedCells) outline(cell.polygon, '#9dffa4', 0.21, '4 3');
  if (preview.cellOutline) outline(preview.cellOutline, '#ffdc85', 0.11, 'none');
  const centre = ground(preview.gap.xM, sceneZ(preview.gap.zM));
  if (visible(centre)) parts.push(`<g data-gap-centre="" transform="translate(${centre.x} ${centre.y})" fill="none">
    <path d="M-14 0h9m10 0h9M0 -14v9m0 10v9" stroke="#102820" stroke-width="5"/>
    <path d="M-14 0h9m10 0h9M0 -14v9m0 10v9" stroke="white" stroke-width="2"/></g>`);
  const occupied = [];
  for (const p of preview.points) {
    const x = p.xM, z = sceneZ(p.zM), foot = ground(x, z);
    if (!visible(foot)) continue;
    const colour = p.pending ? '#ffda82' : p.id === preview.selected ? '#ecffab' : '#9eeaff';
    if (p.spot) {
      const rim = Array.from({ length: 40 }, (_, i) => ground(x + preview.spotRadius * Math.cos(i * Math.PI / 20),
        z + preview.spotRadius * Math.sin(i * Math.PI / 20)));
      if (rim.every(visible)) parts.push(`<polygon points="${rim.map(q => q.x + ',' + q.y).join(' ')}" fill="none" stroke="${colour}" stroke-width="2" stroke-dasharray="4 3"/>`);
    }
    const label = p.pending ? '✓' : p.id;
    // Keep the anchor fixed when several labels need to fan out at the same spot.
    let dx = 17, dy = -29;
    for (let i = 0; i < 32; i++) {
      if (occupied.every(q => Math.hypot(foot.x + dx - q.x, foot.y + dy - q.y) > 24)) break;
      const radius = 34 + Math.floor(i / 8) * 24;
      dx = Math.round(radius * Math.cos(i * Math.PI / 4));
      dy = Math.round(radius * Math.sin(i * Math.PI / 4));
    }
    occupied.push({ x: foot.x + dx, y: foot.y + dy });
    parts.push(`<g data-gap-point="${label}" transform="translate(${foot.x} ${foot.y})" stroke="#102926" stroke-width="2">
      <path d="M0 0l${dx} ${dy}" stroke-width="4"/><path d="M0 0l${dx} ${dy}" stroke="${colour}"/>
      <circle r="4" fill="${colour}"/><circle cx="${dx}" cy="${dy}" r="11" fill="${colour}"/>
      <text x="${dx}" y="${dy + 4}" text-anchor="middle" fill="#102926" stroke="none" font-size="12" font-weight="800">${label}</text></g>`);
  }
  return parts.join('');
}

// Under Canopy only. F and the ranked trees keep their original colours and click targets.
// The camera's horizontal axis lets both the inset and the width bars follow an orbit.
function crownGuide(style, entries, input, reserved) {
  if (!entries.length) return '';
  const { viewport, project, screenRight: [rx, rz] = [1, 0] } = input;
  const ink = '#0b211f';
  if (style === 'width') {
    const bars = [];
    for (const { tree: t, colour } of entries) {
      if (t.felled || !(t.radiusM > 0)) continue;
      // Lower the span to the stem for comparison. Its two endpoints are one recorded radius either side.
      const end = r => project(t.x + rx * r, t.y + 0.65, t.z + rz * r);
      const a = end(-t.radiusM), b = end(t.radiusM), centre = end(0);
      if (centre.depth >= 1 || centre.depth < -1) continue;
      const path = `M${a.x} 0H${b.x}M${a.x} -6v12M${b.x} -6v12`;
      bars.push(`<g transform="translate(0 ${centre.y})" fill="none" stroke-linecap="round">
        <path d="${path}" stroke="${ink}" stroke-width="5"/><path d="${path}" stroke="${colour}" stroke-width="2.5"/>
        <circle cx="${centre.x}" r="4" fill="${colour}" stroke="${ink}" stroke-width="2"/></g>`);
    }
    return `<g data-crown-guide="width">${bars.join('')}</g>`;
  }

  const plan = style === 'plan';
  const w = plan ? 208 : 218, h = plan ? 224 : 55 + entries.length * 25;
  const left = viewport.width - (viewport.right || 0) - w - 12, top = (viewport.top || 0) + 10;
  reserved.push({ left, top, w, h });
  const parts = [`<g data-crown-guide="${style}" transform="translate(${left} ${top})" font-family="system-ui,sans-serif" font-size="12" font-weight="600" fill="#ecf7f1">
    <rect width="${w}" height="${h}" rx="14" fill="${ink}" fill-opacity=".95" stroke="#799589"/>`];
  if (plan) {
    const origin = entries[0].tree;
    const points = entries.map(({ tree: t, colour, label }) => {
      const dx = t.x - origin.x, dz = t.z - origin.z;
      return { x: dx * rx + dz * rz, y: dz * rx - dx * rz, r: t.radiusM, colour, label, felled: t.felled };
    });
    const scale = 82 / Math.max(1, ...points.map(p => Math.max(Math.abs(p.x), Math.abs(p.y)) + p.r));
    parts.push(`<text x="12" y="20">Crown map</text><text x="196" y="20" text-anchor="end" fill="#b5cec4">↑ Ahead</text>
      <g transform="translate(104 119)"><path d="M-92 0h184M0 -88v176" stroke="#567570" stroke-dasharray="2 4"/>`);
    for (const p of points) {
      parts.push(`<circle cx="${p.x * scale}" cy="${p.y * scale}" r="${p.r * scale}" stroke="${p.colour}" stroke-width="2" fill="${p.colour}"
        fill-opacity="${p.felled ? 0 : .16}" ${p.felled ? 'stroke-dasharray="4 3"' : ''}/>`);
    }
    for (const p of points) {
      parts.push(`<g transform="translate(${p.x * scale} ${p.y * scale})"><circle r="9" stroke="${p.colour}" fill="${ink}"/>
        <text text-anchor="middle" y="4" fill="${p.colour}">${p.label}</text></g>`);
    }
    parts.push(`</g><path d="M13 209h${scale}" stroke="#d7e8dd" stroke-width="3"/><text x="${19 + scale}" y="213">1 m</text>`);
  } else {
    parts.push('<text x="13" y="20">Tree</text><text x="55" y="20">Crown radius</text><text x="204" y="20" text-anchor="end">DBH</text>');
    const max = Math.max(1, ...entries.map(e => e.tree.radiusM));
    entries.forEach(({ tree: t, colour, label }, i) => {
      const y = 41 + i * 25;
      parts.push(`<g transform="translate(0 ${y})" opacity="${t.felled ? .5 : 1}">
        <circle cx="23" r="9" stroke="${colour}" fill="${ink}"/><text x="23" y="4" text-anchor="middle" fill="${colour}">${label}</text>
        <rect x="46" y="-3" width="57" height="6" rx="3" fill="#35504b"/>
        <rect x="46" y="-3" width="${57 * t.radiusM / max}" height="6" rx="3" fill="${colour}"/>
        <text x="112" y="4">${t.radiusM.toFixed(1)} m</text>
        <text x="204" y="4" text-anchor="end">${Number.isFinite(t.dbhCm) ? t.dbhCm.toFixed(1) + ' cm' : '–'}</text></g>`);
    });
    parts.push(`<text x="13" y="${h - 9}" font-size="11" fill="#b5cec4">F · focal tree    1–5 · competitors</text>`);
  }
  return parts.join('') + '</g>';
}
