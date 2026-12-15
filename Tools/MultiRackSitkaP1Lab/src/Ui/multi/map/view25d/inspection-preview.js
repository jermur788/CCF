// Temporary display experiments. All lengths below are drawing or camera settings.
// Tree sizes, classifications and rank order come straight from the inspection model.
import { Vector3 } from './vendor/three.module.min.js';

export function previewRadius(tree) {
  return Math.min(20, Math.max(9.5, 5 + tree.radiusM * 1.65 + tree.heightM * 0.13));
}

export function previewSpread(tree) {
  return Math.min(3.4, 1 + tree.radiusM * 0.56 + tree.heightM * 0.014);
}

export function previewControls(bar, change, candidate, jump, moveBand) {
  const find = id => bar.querySelector('#si-' + id);
  const pressed = (button, on) => button.setAttribute('aria-pressed', String(on));
  const eye = find('eye');
  const band = find('band');
  const options = { mode: 'A', outline: 'ivory', rings: true, low: true, slice: null, eyeHeight: eye.valueAsNumber,
    woodOnly: false, band: band.valueAsNumber, wipe: 1, skyStyle: 'highlight', skyEye: null, skyTree: null };
  find('wipe').addEventListener('input', () => {
    options.wipe = find('wipe').valueAsNumber / 100;
    change();
  });
  let sweepFrame = null;
  function stopSweep() {
    if (sweepFrame !== null) cancelAnimationFrame(sweepFrame);
    sweepFrame = null;
    find('sweep').textContent = 'Sweep';
  }
  function readBand() {
    options.band = band.valueAsNumber;
    find('band-level').value = options.band.toFixed(1) + ' m';
  }
  function sweep() {
    if (sweepFrame !== null) return stopSweep();
    find('sweep').textContent = 'Pause';
    const start = performance.now();
    const from = options.band;
    // One circuit, ending at the chosen height. Motion only starts on request.
    function advance(now) {
      if (bar.hidden || options.mode !== 'G') return stopSweep();
      const progress = Math.min(1, (now - start) / 8000);
      const level = from + progress * 2 * Number(band.max);
      band.value = Math.abs((level + Number(band.max)) % (2 * Number(band.max)) - Number(band.max));
      readBand();
      moveBand(options.band);
      if (progress === 1) stopSweep();
      else sweepFrame = requestAnimationFrame(advance);
    }
    sweepFrame = requestAnimationFrame(advance);
  }
  band.addEventListener('input', () => { stopSweep(); readBand(); moveBand(options.band); });
  let subject = null;
  let preset = 'tops';
  let focalLevel;
  let topsLevel;

  function setLevel(metres) {
    find('height').value = metres;
    options.slice = Number(find('height').value);
    find('level').value = options.slice.toFixed(1) + ' m';
    pressed(find('focal'), preset === 'focal');
    pressed(find('tops'), preset === 'tops');
  }

  function sync() {
    const { mode, rings, low } = options;
    for (const b of bar.querySelectorAll('[data-mode]')) pressed(b, b.dataset.mode === mode);
    find('ghost').disabled = find('rings').disabled = mode === 'base';
    pressed(find('rings'), mode !== 'base' && rings);
    find('rings').textContent = 'Crown rings ' + (mode !== 'base' && rings ? 'on' : 'off');
    find('slice').hidden = mode !== 'B';
    find('scale').hidden = mode !== 'C';
    find('camera').hidden = mode !== 'D';
    find('lift').hidden = !low;
    pressed(find('low'), low);
    pressed(find('high'), !low);
    find('outline').hidden = mode === 'F' || mode === 'H';
    find('sky').hidden = mode !== 'H';
    for (const b of find('treatment').children) pressed(b, b.dataset.skyStyle === options.skyStyle);
    find('lineup').hidden = mode !== 'F';
    pressed(find('wood'), options.woodOnly);
    pressed(find('full'), !options.woodOnly);
    find('scan').hidden = mode !== 'G';
    if (mode !== 'G') stopSweep();
  }

  // The cut follows the existing model's lower crown joint if the server doesn't record a pruning height.
  function modelChanged(model, drawnCrownBase, hasExamples) {
    const tree = model.crop;
    if (subject !== tree.treeId) {
      stopSweep();
      preset = 'tops';
      subject = tree.treeId;
      options.skyEye = options.skyTree = null;
    }
    const heights = model.competitors.map(c => c.tree.heightM);
    focalLevel = tree.crownBaseM ?? drawnCrownBase ?? tree.heightM;
    find('focal').title = tree.crownBaseM != null ? 'Slice at recorded crown base' :
      drawnCrownBase != null ? 'Slice at the lower crown joint of the displayed model' : 'Crown base unavailable';
    find('focal').disabled = tree.crownBaseM == null && drawnCrownBase == null;
    topsLevel = heights.length ? Math.max(...heights) : tree.heightM;
    find('height').max = Math.ceil(Math.max(tree.heightM, topsLevel, ...model.neighbours.map(t => t.heightM))) + 1;
    band.max = find('height').max;
    readBand();
    find('tops').disabled = !heights.length;
    setLevel(preset === 'focal' ? focalLevel : preset === 'tops' ? topsLevel : options.slice);
    find('scale').textContent = previewSpread(tree).toFixed(1) + '× spread · lines lead to true bases';
    find('jump').hidden = !hasExamples;
    for (const b of find('jump').children) pressed(b, b.dataset.jump === tree.treeId);
    sync();
  }

  bar.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.dataset.candidate) return candidate(b.dataset.candidate);
    if (b.dataset.jump) return jump(b.dataset.jump);
    if (b.dataset.mode) options.mode = b.dataset.mode;
    else if (b === find('reset-sky')) options.skyEye = null;
    else if (b.dataset.skyStyle) options.skyStyle = b.dataset.skyStyle;
    else if (b === find('sweep')) return sweep();
    else if (b === find('full') || b === find('wood')) options.woodOnly = b === find('wood');
    else if (b === find('rings')) options.rings = !options.rings;
    else if (b === find('low') || b === find('high')) options.low = b === find('low');
    else if (b === find('reset-eye')) {
      eye.value = eye.defaultValue;
      return updateEyeHeight();
    }
    else if (b === find('tops') || b === find('focal')) {
      preset = b === find('tops') ? 'tops' : 'focal';
      setLevel(preset === 'tops' ? topsLevel : focalLevel);
    } else return;
    sync();
    change(Boolean(b.dataset.mode));
  });
  function updateEyeHeight() {
    options.eyeHeight = eye.valueAsNumber;
    find('eye-level').value = options.eyeHeight.toFixed(2) + ' m';
    change();
  }
  eye.addEventListener('input', updateEyeHeight);
  find('height').addEventListener('input', () => {
    preset = null;
    setLevel(find('height').value);
    change();
  });
  find('ghost').addEventListener('change', () => {
    options.outline = find('ghost').value;
    change();
  });
  return {
    options, modelChanged, stopSweep,
    filters(active) {
      for (const b of bar.querySelectorAll('[data-candidate]')) pressed(b, active[b.dataset.candidate]);
    },
  };
}

// A. Project each recorded crown and stem axis into camera space. A fragment only
// thins if another tree is behind it along the viewing direction. Use the same
// screen-door pattern through all leaf layers so dense cards do not build opacity.
const windowShader = `
uniform vec3 uBase[6];
uniform vec3 uTip[6];
uniform float uRadius[6];
uniform float uJoint[6];
varying vec3 vEye;
flat varying int vTree;
float windowAt(vec3 a, vec3 b, float radius) {
  vec2 ab = b.xy - a.xy;
  float t = clamp(dot(vEye.xy - a.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  vec3 axis = mix(a,b,t);
  if (vEye.z <= axis.z) return 0.0;
  return 1.0 - smoothstep(0.78,1.08,length(vEye.xy - axis.xy) / radius);
}
float otherTree() {
  float cover = 0.0;
  for (int i=0; i<6; i++) {
    if (i == vTree || uRadius[i] <= 0.0) continue;
    vec3 joint = mix(uBase[i],uTip[i],uJoint[i]);
    cover = max(cover,windowAt(uBase[i],joint,0.42));
    cover = max(cover,windowAt(joint,uTip[i],uRadius[i]));
  }
  return cover;
}`;

export function sightlines(items) {
  const base = Array.from({ length: 6 }, () => new Vector3());
  const tip = base.map(() => new Vector3());
  const radius = new Float32Array(6);
  const joint = new Float32Array(6);
  for (const [i, t] of items.entries()) {
    radius[i] = t.felled ? 0 : t.radiusM;
    joint[i] = (t.crownBaseM || 0) / t.heightM;
  }
  return {
    uniforms: { uBase: { value: base }, uTip: { value: tip }, uRadius: { value: radius }, uJoint: { value: joint } },
    update(camera) {
      camera.updateMatrixWorld();
      items.forEach((t, i) => {
        base[i].set(t.x, t.y, t.z).applyMatrix4(camera.matrixWorldInverse);
        tip[i].set(t.x, t.y + t.heightM, t.z).applyMatrix4(camera.matrixWorldInverse);
      });
    },
  };
}

// Match the sightline shader for pointer picks. In an orthographic view we can
// project the same segments once, then skip leaf hits in front of their axes.
// The midpoint of the feathered rim avoids picking individual dither pixels.
export function leafWindow(items, project, pxPerM) {
  const segments = [];
  for (const t of items) {
    if (t.felled || (t.role !== 'focal' && t.role !== 'rival')) continue;
    const a = project(t.x, t.y, t.z);
    const b = project(t.x, t.y + (t.crownBaseM || 0), t.z);
    const c = project(t.x, t.y + t.heightM, t.z);
    segments.push([t.treeId, a, b, 0.42], [t.treeId, b, c, t.radiusM]);
  }
  return (treeId, x, y) => {
    let depth = -Infinity;
    for (const [id, a, b, radius] of segments) {
      if (id === treeId) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const length2 = Math.max(dx * dx + dy * dy, 0.0001 * pxPerM * pxPerM);
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / length2));
      if (Math.hypot(x - a.x - u * dx, y - a.y - u * dy) < 0.93 * radius * pxPerM) {
        depth = Math.max(depth, a.depth + u * (b.depth - a.depth));
      }
    }
    return depth;
  };
}

// Hook only the inspection's cloned materials. Wood does not receive the sightline shader.
// B uses a common world-space plane. E uses a different joint on each instance.
// Both cut colour, silhouette IDs and trunk peek alike.
export function previewShader(material, cut, sight = null, treeIndices = []) {
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const id = material.isShaderMaterial;
  material.customProgramCacheKey = () => key + (sight ? '-window-' + treeIndices.join('-') : cut.perStem ? '-stems' : '-slice');
  material.onBeforeCompile = function(shader, renderer) {
    original.call(this, shader, renderer);
    const vertex = id ? 'gl_Position = projectionMatrix * modelViewMatrix * mvPosition;' : '#include <project_vertex>';
    let declaration = sight
      ? 'varying vec3 vEye; flat varying int vTree;'
      : (id ? 'out' : 'varying') + ' float vAltitude;';
    let assign = sight
      ? 'vEye = mvPosition.xyz; vTree = int[' + treeIndices.length + '](' + treeIndices.join(',') + ')[gl_InstanceID];'
      : 'vAltitude = (modelMatrix * ' + (id ? 'mvPosition' : 'instanceMatrix * vec4(transformed,1.0)') + ').y;';
    if (cut?.perStem) {
      declaration += (id ? 'in' : 'attribute') + ' float stemLimit;';
      assign += 'vAltitude = stemLimit > 0.0 ? vAltitude - instanceMatrix[3].y - stemLimit : -1.0;';
    }
    shader.vertexShader = declaration + '\n' + shader.vertexShader.replace(vertex, vertex + '\n' + assign);
    if (sight) Object.assign(shader.uniforms, sight.uniforms);
    else shader.uniforms.uCut = cut;
    const prefix = sight ? windowShader : (id ? 'in' : 'varying') + ' float vAltitude; uniform float uCut;';
    const discard = sight
      ? 'if (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711,0.00584)))) < otherTree() * 0.88) discard;'
      : 'if (vAltitude > uCut) discard;';
    shader.fragmentShader = prefix + '\n' + shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, match => match + '\n' + discard);
  };
}

// The real terrain and the real tree meshes project through the same camera.
// Draw the footprint edges last so the smaller footprint survives even under a solid oak.
export function previewMarks(input, layout, colours, silhouettes, reserved, silhouetteOf) {
  const { preview, items, project, viewport, cut } = input;
  const rings = [], shells = [], labels = [], badges = new Map(), stems = [];
  const low = preview.mode === 'D' && preview.low;
  const underCanopy = preview.mode === 'D';
  const stemsOnly = preview.mode === 'E';
  const scan = preview.mode === 'G';
  const focalTree = items[0];
  const distance = t => Math.hypot(t.x - focalTree.x, t.z - focalTree.z);
  const pointList = pts => pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  // Limit bright contours to the near trees. Mask the comparison crowns out
  // of this layer so a foreground ghost never stripes a solid rival.
  const ghosts = ['F', 'G', 'H'].includes(preview.mode) ? [] : items.filter(t => !t.outer && !silhouettes.has(t.treeId) && t.crownPoints)
    .sort((a, b) => distance(a) - distance(b)).slice(0, 10);
  const [edge, halo] = { ivory: ['#ffefd0', '#352919'], ink: ['#091927', '#faf3dd'], mist: ['#9de9ff', '#112944'] }[preview.outline || 'ivory'];
  const mask = !ghosts.length ? '' : [...silhouettes.values()].map(s => '<polygon points="' + pointList(s.hull) + '" fill="black"/>').join('');
  const contours = [];
  for (const t of ghosts) {
    const stem = project(t.x, t.y, t.z);
    const joint = project(t.x, Math.min(t.y + (t.crownBaseM || 0), cut), t.z);
    if (low && (stem.depth >= 1 || joint.depth >= 1)) continue;
    const path = 'M' + stem.x + ',' + stem.y + ' L' + joint.x + ',' + joint.y;
    const hull = low || t.y + t.heightM > cut ? [] : silhouetteOf(t, project).hull;
    const d = path + (hull.length ? ' M' + pointList(hull) + ' Z' : '');
    contours.push('<path d="' + d + '" stroke="' + halo + '" stroke-width="3.1" opacity=".58"/>' +
      '<path d="' + d + '" stroke="' + edge + '" stroke-width="1.45"/>');
  }
  const ghostLayer = !ghosts.length ? '' : '<defs><mask id="si-clear"><rect width="100%" height="100%" fill="white"/>' +
    (Number.isFinite(cut) ? '' : mask) + '</mask></defs><g mask="url(#si-clear)" fill="none" stroke-linejoin="round" opacity=".78">' +
    contours.join('') + '</g>';
  for (const t of items) {
    const focal = t.role === 'focal', active = focal || t.role === 'rival';
    const mark = t.selected === '◆' ? 'C' : t.selected ? 'H' : '';
    const candidate = !mark && t.candidate;
    const accent = mark === 'C' ? '#ffd16a' : mark ? '#73efa5' : candidate === '◇' ? '#ffeb42' : candidate ? '#62ff81' : '#ffffff';
    const colour = t.felled ? '#ffb391' : focal ? '#ffffff' : active ? colours[t.rank - 1] : accent;
    const base = project(t.x, t.y, t.z);
    if (low && base.depth >= 1) continue;
    const tip = stemsOnly ? (t.felled ? 0 : t.crownBaseM ?? 0) : t.heightM;
    const top = project(t.x, Math.min(t.y + tip, cut), t.z);
    if (t.trueBase) {
      const anchor = project(...t.trueBase);
      stems.push('<line x1="' + anchor.x + '" y1="' + anchor.y + '" x2="' + base.x + '" y2="' + base.y +
        '" stroke="' + colour + '" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="' + anchor.x + '" cy="' + anchor.y +
        '" r="4" fill="none" stroke="' + colour + '" stroke-width="2"/>');
    }
    const rim = (active || preview.rings) && t.floor ? t.floor.map(p => project(...p)) : null;
    if (rim && (!low || rim.every(q => q.depth < 1 && q.depth > -1))) {
      const points = pointList(rim.map(q => [q.x, q.y]));
      const strong = active || mark || candidate;
      // Ground rings flatten into narrow ellipses at eye level. Give both sides a
      // dark keyline and retain contrast all the way to the edge of the pocket.
      const weight = underCanopy ? (strong ? 2.6 : 1.9) : strong ? 2 : 1.1;
      const opacity = strong ? 1 : underCanopy ? Math.max(.68, .94 - distance(t) * .022)
        : (scan ? .42 : .72) * Math.max(.24, 1 - distance(t) / 17);
      const filled = active && !t.felled;
      const detail = '<polygon points="' + points + '"';
      rings.push({ priority: active ? 2 : strong ? 1 : 0, markup:
        '<g data-footprint="' + (filled ? 'filled' : 'open') + '" opacity="' + opacity + '">' +
        detail + ' fill="none" stroke="#09201c" stroke-opacity="' + (underCanopy ? .95 : .72) + '" stroke-width="' +
        (weight + (underCanopy ? 2.2 : 1.6)) + '"/>' +
        detail + ' fill="' + (filled ? colour : 'none') + '" fill-opacity=".19" stroke="' + colour + '" stroke-width="' + weight +
        '"' + (t.felled ? ' stroke-dasharray="4 3"' : '') + '/></g>' });
    }
    if (focal && !t.felled && preview.mode === 'A') {
      const hull = silhouettes.get(t.treeId).hull;
      if (hull.length >= 3) shells.push('<polygon points="' + pointList(hull) + '" stroke="' + colour +
        '" stroke-opacity=".65" stroke-width="1.15" fill="none"/>');
    }

    if (!active && !mark && !candidate) continue;
    const at = low ? project(t.x, t.y + (active ? 1.9 : 1.1), t.z) : active ? top : base;
    if (!active && !mark && (at.x < 0 || at.x > viewport.width || at.y < 0 || at.y > viewport.height)) continue;
    let x = at.x;
    if (scan && t.role === 'rival') {
      // Move the controls out of the scan so the stems can still be followed through the band.
      const centre = project(focalTree.x, focalTree.y, focalTree.z).x;
      const gutter = Math.min(viewport.height * .2, (viewport.width - viewport.right) * .17);
      const side = x < centre ? -1 : 1;
      x = centre + side * Math.max(gutter, Math.abs(x - centre) + 32);
    }
    const y = Math.max(viewport.top + 16, Math.min(at.y, viewport.height - viewport.bottom - 16));
    const text = (active ? (focal ? (mark ? '' : 'F') : t.rank) : '') + mark;
    const w = active && mark && !focal ? 37 : active ? 24 : 20;
    labels.push({ id: t.treeId, priority: active ? (t.rank || 0) : mark ? 7 : 8, x, y: y - 20,
      w, h: active ? 24 : 20, text, at, active, colour, mark, accent, candidate, felled: t.felled });
  }

  if (scan) {
    // Keep each side in height order. A cluster of similar tops otherwise stacks
    // the numbers horizontally on top of the adjacent leader lines.
    const centre = project(focalTree.x, focalTree.y, focalTree.z).x;
    for (const left of [true, false]) {
      const side = labels.filter(b => b.active && b.priority && (b.x < centre) === left).sort((a,b) => a.y - b.y);
      for (let i = 1; i < side.length; i++) side[i].y = Math.max(side[i].y, side[i-1].y + 34);
    }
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
    const highlight = scan && b.id === input.hoverId;
    const fill = b.mark ? b.accent : highlight ? b.colour : ink;
    icons.push('<g transform="translate(' + x + ' ' + y + ')" data-inspect-pin="' + (b.text || 'candidate') + '">' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="' + fill + '" stroke="' + ink + '" stroke-width="4"/>' +
      '<rect x="' + (-b.w / 2) + '" y="' + (-r) + '" width="' + b.w + '" height="' + b.h + '" rx="' + (b.mark ? 5 : r) +
      '" fill="none" stroke="' + stroke + '" stroke-width="2"/>' +
      '<text text-anchor="middle" y="4.3" font-family="system-ui,sans-serif" font-size="13" font-weight="800" fill="' +
      (b.mark || highlight ? ink : b.candidate ? b.accent : '#fff') + '"' + (b.felled ? ' text-decoration="line-through"' : '') + '>' +
      (b.text || b.candidate) + '</text></g>');
  }
  return { badges, placed, markup: ghostLayer + rings.sort((a,b) => a.priority - b.priority).map(r => r.markup).join('') +
    shells.join('') + stems.join('') + icons.join('') };
}
