// Alternate presentations of the active inspection. Both use the stand's loaded primitives,
// instance transforms and stem fits. Nothing here changes the stand or requests a new report.
import { AdditiveBlending, BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, Mesh, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Vector3, Vector4 } from './vendor/three.module.min.js';
import { previewMarks } from './inspection-preview.js';

const comparison = t => t.role === 'focal' || t.role === 'rival';

// One scale for all the trees, including trees currently ticked for removal. Keep their slots
// so a draft change never shuffles the comparison or makes the remaining trees look taller.
export function lineUpLayout(items, viewport) {
  const { width, height, right = 0, top = 0 } = viewport;
  const trees = items.filter(comparison);
  const end = width - right - 16;
  const planWidth = Math.max(140, Math.min(410, end * .265, height - top - (height >= 820 ? 364 : 298)));
  const planX = end - planWidth;
  const left = 44;
  const space = planX - left - 12;
  const large = space > 820 && height >= 820;
  const base = height - (large ? 202 : 169);
  const ceiling = top + (large ? 80 : 64);
  const card = Math.min(large ? 129 : 88, space / Math.max(1, trees.length));
  const span = (t, scale) => Math.max(card, 2 * (t.displayRadius ?? t.radiusM) * scale + 9);
  const used = scale => trees.reduce((sum, t) => sum + span(t, scale), 0);
  // Fit the row without ever scaling one model independently of another.
  let scale = 0, upper = Math.max(1, (base - ceiling) / Math.max(1, ...trees.map(t => t.heightM)));
  for (let i = 0; i < 16; ++i) {
    const trial = (scale + upper) / 2;
    if (used(trial) <= space) scale = trial;
    else upper = trial;
  }
  const spare = (space - used(scale)) / Math.max(1, trees.length);
  let at = left;
  const slots = trees.map(tree => {
    const width = span(tree, scale) + spare;
    at += width;
    return { tree, x: at - width / 2, width };
  });
  return { slots, left, base, scale, planX, planWidth, large, ceiling };
}

// A full-screen backdrop in display colours, behind the actual 3D meshes.
function backdrop(track, scan) {
  const material = track('study sky', new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { floorY: { value: 0 }, centre: { value: .4 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      uniform float floorY, centre;
      varying vec2 vUv;
      void main() {
        float vignette = length((vUv - vec2(centre, .46)) * vec2(1.55, .92));
        vec3 col;
        if (${scan ? 'true' : 'false'}) {
          col = mix(vec3(.048,.159,.178), vec3(.012,.036,.070), smoothstep(.02,.73,vignette));
        } else {
          float y = vUv.y - floorY;
          col = mix(vec3(1.,.976,.86), vec3(.59,.79,.79), smoothstep(.0,.85,y));
          col = mix(vec3(.84,.855,.77), col, smoothstep(-.035,.035,y));
          col += .035 - .12 * vignette;
        }
        col += (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) * .009;
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  const sky = new Mesh(track('study backdrop', new PlaneGeometry(2, 2)), material);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

// Sample existing leaf vertices, never a generic crown volume. A deterministic stride keeps
// each tree's constellation fixed during an orbit, a ranking change or a sweep.
export function leafSamples(geometry, matrix, limit) {
  const p = geometry.getAttribute('position');
  const count = Math.min(limit, p.count);
  const xyz = new Float32Array(count * 3);
  const v = new Vector3();
  for (let i = 0; i < count; ++i) {
    v.fromBufferAttribute(p, Math.floor(i * p.count / count)).applyMatrix4(matrix).toArray(xyz, 3 * i);
  }
  return xyz;
}

// Fixed north-up projection of the same leaf points intersecting a one-metre band.
// The radius matches the disc in the 3D view. No occupancy, light or competition is inferred.
export function scanWindow(viewport) {
  const { width, height, right, top, bottom } = viewport;
  const available = width - right;
  const r = Math.min(available * .117, (height - top - bottom) * .3);
  return { x: available * .164, y: (height + top - bottom) / 2, r, enabled: r >= 78 };
}

function scanMaterials(track, level) {
  const pixel = { value: 1 };
  const lens = { value: new Vector4() }, origin = { value: new Vector3() };
  const section = colour => track('scan section', new ShaderMaterial({
    uniforms: { level, pixel, lens, origin, tint: { value: new Color(colour) } },
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform float level, pixel;
      uniform vec3 origin;
      uniform vec4 lens;
      varying float strength;
      void main() {
        vec2 delta = (position.xz - origin.xz) / 8.;
        float dy = abs(position.y - level);
        strength = 1. - smoothstep(.18,.5,dy);
        gl_PointSize = pixel * 2.8;
        gl_Position = vec4(lens.xy + delta * lens.zw, 0., 1.);
        if (dy > .5 || length(delta) > 1.) gl_Position.x = -2.;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float strength;
      void main() {
        gl_FragColor = vec4(tint, strength * (1.-smoothstep(.0,.5,length(gl_PointCoord-.5))) * .75);
        #include <colorspace_fragment>
      }`,
  }));
  const makeCloud = (colour, strength, ghost = false) => track('scan points', new ShaderMaterial({
    uniforms: { level, pixel, tint: { value: new Color(colour) }, power: { value: strength }, faint: { value: ghost ? 1 : 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform float level, pixel, faint, power;
      varying float flash, strength;
      void main() {
        float dy = abs(position.y - level);
        flash = exp(-dy * 2.8);
        float glint = fract(dot(position, vec3(13.45, 37.2, 17.17)));
        strength = (.095 + .32 * glint) * power;
        gl_PointSize = pixel * (1.25 + .8 * glint + .74 * flash) * mix(1., .8, faint);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float flash, strength;
      void main() {
        float d = length(gl_PointCoord - .5);
        vec3 colour = mix(tint, vec3(.83,1.,.94),flash*.38);
        gl_FragColor = vec4(colour, (1. - smoothstep(.05,.5,d)) * strength * (1. + flash*.36));
        #include <colorspace_fragment>
      }`,
  }));
  const wood = colour => track('scan wood', new MeshLambertMaterial({
    color: colour, emissive: new Color(colour).multiplyScalar(.24), side: DoubleSide,
  }));
  return {
    pixel, lens, origin, ghost: makeCloud('#ffe3bc', .4, true),
    focalSection: section('#ff963d'), rivalSection: section('#48eccd'),
    focal: makeCloud('#ffa658', 1), rival: makeCloud('#43eccd', .56),
    focalWood: wood('#ffc173'), rivalWood: wood('#b5ede5'),
  };
}

// Isolate the inset from branches passing behind it as the user zooms in.
function scanBackdrop(track, lens) {
  const material = track('section backdrop', new ShaderMaterial({
    uniforms: { lens }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec4 lens;
      varying vec2 offset;
      void main() {
        offset = position.xy;
        gl_Position = vec4(lens.xy + offset * lens.zw, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 offset;
      void main() {
        float r = length(offset);
        if (r > 1.) discard;
        gl_FragColor = vec4(mix(vec3(.04,.16,.17),vec3(.02,.07,.095),r),1.);
      }`,
  }));
  const disc = new Mesh(track('section backdrop geometry', new PlaneGeometry(2, 2)), material);
  disc.frustumCulled = false;
  disc.renderOrder = 19;
  return disc;
}

// A thin floating plane gives the light band a visible position even between crowns.
// The coordinate grid is a level reference through the focal base. Stems retain their terrain elevations.
function scanPlane(track, floor) {
  const material = track('scan plane', new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `
      varying vec2 xy;
      void main() {
        xy = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 xy;
      void main() {
        float r = length(xy);
        vec2 lines = abs(fract(xy * .5 + .5) - .5) / max(fwidth(xy * .5), vec2(.0001));
        float grid = 1. - smoothstep(.0,.9,min(lines.x,lines.y));
        float edge = abs(r - 8.) / max(fwidth(r),.001);
        float a = ${floor ? '(.03 + .21 * grid) * (1.-smoothstep(6.,19.,r))' :
          '(.04 + .06 * grid) * (1.-smoothstep(7.7,8.,r)) + .65 * exp(-edge) + .09 * exp(-edge*.18)'};
        gl_FragColor = vec4(.25,.95,.87,a);
      }`,
  }));
  const mesh = new Mesh(track('scan plane geometry', new PlaneGeometry(40, 40)), material);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function createStudy(mode, track, addBatch, solidMaterial, copyStemFits) {
  const scan = mode === 'G';
  const scene = new Scene();
  const sky = backdrop(track, scan);
  const hemi = track('study skylight', new HemisphereLight(0xfff9ec, 0x99978c, 1.6));
  const sun = track('study sunlight', new DirectionalLight(0xfff1de, 2.15));
  sun.position.set(-7, 9, 4);
  const rim = track('study backlight', new DirectionalLight(0xc0eaff, 1.9));
  rim.position.set(6, 4, -5);
  scene.add(sky, hemi, sun, rim);
  track('study scene', () => scene.clear());

  const level = { value: 0 };
  const materials = scan ? scanMaterials(track, level) : null;
  const elevation = scan ? null : new OrthographicCamera(0, 1, 1, 0, .1, 4000);
  const plane = scan && scanPlane(track, false);
  const grid = scan && scanPlane(track, true);
  const section = new Group();
  if (scan) {
    section.add(scanBackdrop(track, materials.lens));
    scene.add(plane, grid, section);
  }
  const trees = new Map();

  function add(id, role, p, matrix, colour, stem) {
    const leaf = p.role === 'foliage';
    const ghost = role === 'ghost';
    if (ghost && !(scan && leaf)) return;
    let tree = trees.get(id);
    if (!tree) {
      tree = { slot: new Group(), model: new Group(), leaves: new Group(), points: new Group() };
      tree.slot.add(tree.model);
      tree.model.add(tree.leaves, tree.points);
      scene.add(tree.slot);
      trees.set(id, tree);
    }
    if (scan && leaf) {
      const geometry = track('sampled leaves', new BufferGeometry());
      geometry.setAttribute('position', new Float32BufferAttribute(leafSamples(p.geometry, matrix, ghost ? 180 : 3400), 3));
      tree.points.add(new Points(geometry, materials[role]));
      if (!ghost) {
        const slice = new Points(geometry, materials[role + 'Section']);
        slice.frustumCulled = false;
        slice.renderOrder = 20;
        section.add(slice);
      }
    }
    if (ghost) return;
    const wood = scan && !leaf;
    const mesh = addBatch(leaf ? tree.leaves : tree.model, p.geometry,
      wood ? materials[role + 'Wood'] : solidMaterial(p.material), [matrix], wood ? null : [colour], 'study');
    if (stem) copyStemFits([mesh], [stem]);
  }

  function draw(renderer, camera, viewport, items, settings, azimuth, hoverId) {
    const { width, height, right } = viewport;
    sky.material.uniforms.centre.value = (width - right) / (width * 2);
    if (scan) {
      const t = items[0];
      const { x, y, r, enabled } = scanWindow(viewport);
      section.visible = enabled;
      materials.origin.value.set(t.x, t.y, t.z);
      materials.lens.value.set(2*x/width - 1, 1 - 2*y/height, 2*r/width, -2*r/height);
      level.value = t.y + settings.band;
      plane.position.set(t.x, level.value, t.z);
      grid.position.set(t.x, t.y, t.z);
      materials.pixel.value = renderer.getPixelRatio() * Math.max(1, height / 900);
      materials.ghost.uniforms.tint.value.set({ ivory: '#ffe3bc', ink: '#6386a1', mist: '#83cfff' }[settings.outline]);
      for (const [id, tree] of trees) {
        tree.leaves.visible = id === hoverId && tree.leaves.children.length > 0;
        tree.points.visible = !tree.leaves.visible;
      }
    } else {
      const { slots, base, scale } = lineUpLayout(items, viewport);
      sky.material.uniforms.floorY.value = 1 - base / height;
      elevation.right = width;
      elevation.top = height;
      elevation.position.z = 2000;
      elevation.updateProjectionMatrix();
      for (const { tree: t, x } of slots) {
        const tree = trees.get(t.treeId);
        if (!tree) continue;
        tree.model.position.set(-t.x, -t.y, -t.z);
        tree.slot.position.set(x, height - base, 0);
        tree.slot.rotation.y = -azimuth;
        tree.slot.scale.setScalar(scale);
        tree.leaves.visible = !settings.woodOnly;
      }
    }
    renderer.render(scene, elevation || camera);
  }

  return { add, draw };
}

// The two plan views share one north-up projection and the same footprint, badge and
// designation renderer. Mapping an eye position back into the stand uses its inverse.
export function groundPlan({ items, preview }, layout, colours, x, y, size, eye = null) {
  const centre = items[0];
  const eyeExtent = eye ? Math.max(Math.abs(eye.x - centre.x), Math.abs(eye.z - centre.z)) : 0;
  const extent = Math.max(7, eyeExtent, ...items.filter(t => comparison(t) || t.selected || t.candidate).map(t =>
    Math.max(Math.abs(t.x - centre.x), Math.abs(t.z - centre.z)) + t.radiusM));
  const scale = (size / 2 - 12) / extent;
  const cx = x + size / 2, cy = y + size / 2;
  const project = (u, _, v) => ({ x: cx + (u - centre.x) * scale, y: cy + (v - centre.z) * scale });
  const box = { width: x + size, height: y + size, left: x, top: y, right: 0, bottom: 4 };
  const visible = items.filter(t => Math.abs(t.x - centre.x) <= extent && Math.abs(t.z - centre.z) <= extent);
  const at = eye && project(eye.x, 0, eye.z);
  const reserved = at ? [{ left: at.x - 10, top: at.y - 10, w: 20, h: 20 }] : [];
  const marks = previewMarks({ items: visible, preview, project, viewport: box, cut: Infinity }, layout, colours, new Map(), reserved);
  function unproject(u, v) {
    if (Math.abs(u - cx) > size / 2 - 12 || Math.abs(v - cy) > size / 2 - 12) return null;
    return { x: centre.x + (u - cx) / scale, z: centre.z + (v - cy) / scale };
  }
  return { marks, project, unproject, scale, cx, cy };
}

function locationPlan(input, layout, colours, frame, selected, escapeXml) {
  const { planX: x, planWidth: size, base, large } = frame;
  const y = input.viewport.top + (large ? 59 : 43);
  const { marks, project, scale, cx, cy } = groundPlan(input, layout, colours, x, y, size);
  const anchor = project(selected.x, 0, selected.z);
  const s = large ? 14 : 12;
  const below = y + size;
  const foot = base + (large ? 97 : 80);
  const badge = marks.badges.get(selected.treeId);
  const glow = badge ? `<circle cx="${badge.x}" cy="${badge.y}" r="16" stroke="#fff9db" stroke-width="1.5" fill="none"/>` : '';
  const label = selected.rank ? 'Rival ' + selected.rank : 'Focal tree';
  const share = selected.sharePercent != null ? selected.sharePercent.toFixed(1) + '% of crowding' : '';
  const status = selected.selected === '◆' ? 'Crop tree' : selected.selected ? 'Habitat tree' : '';
  const detail = selected.felled ? 'In Fell draft' : [status, share].filter(Boolean).join(' · ');
  const spacing = (size - 20) / frame.slots.length;
  const row = below + (foot - below) * .68;
  const diameterScale = Math.min(row - below - 64, spacing - 5, foot - row - 25) / Math.max(1, ...frame.slots.map(({tree}) => tree.dbhCm || 0));
  const discs = frame.slots.map(({tree}, i) => {
    const r = tree.dbhCm * diameterScale / 2;
    if (!(r > 0)) return '';
    const c = tree.rank ? colours[tree.rank - 1] : '#ffe19c';
    const u = x + 10 + spacing * (i + .5);
    return `<g transform="translate(${u} ${row})">
      <circle r="${r}" fill="${tree.felled ? 'none' : c}" stroke="${c}" stroke-width="1.5"/>
      ${tree === selected ? `<circle r="${r+3}" stroke="white" fill="none"/>` : ''}
      <text y="${Math.min(spacing/2, 34)+11}" font-size="${s}" font-weight="700" fill="#d2e7dc" text-anchor="middle">${tree.rank || 'F'}</text>
    </g>`;
  }).join('');
  const markup = `
    <text x="${x}" y="${y - 14}" letter-spacing="2" font-size="${s}" font-weight="750">TRUE POSITIONS</text>
    <rect x="${x}" y="${y}" width="${size}" height="${foot - y}" rx="16" fill="#133a39"/>
    <defs>
      <clipPath id="si-plan-clip"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="16"/></clipPath>
      <pattern id="si-grid" width="${scale*2}" height="${scale*2}" x="${cx}" y="${cy}" patternUnits="userSpaceOnUse">
        <path d="M0 ${scale*2}V0H${scale*2}" stroke="#98cfbe" stroke-opacity=".27" fill="none"/>
      </pattern>
    </defs>
    <g clip-path="url(#si-plan-clip)">
      <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="url(#si-grid)"/>
      <circle cx="${anchor.x}" cy="${anchor.y}" r="${selected.radiusM*scale}" fill="none" stroke="#eef8c6" stroke-width="7" stroke-opacity=".4"/>
      ${marks.markup}${glow}
    </g>
    <path d="M${x + 14} ${below - 10}v-5m0 5h${2*scale}v-5" fill="none" stroke="#fff" stroke-width="1.5"/>
    <text x="${x + 19 + 2*scale}" y="${below - 8}" fill="#fff" font-size="11">2 m</text>
    <path d="M${x + 13} ${below + 1}h${size - 26}" stroke="#60817a"/>
    <g font-size="${s + 1}" fill="#e1efe6">
      <text x="${x + 15}" y="${below + 23}" fill="#ffda8f" font-weight="700">${label}  ·  ${escapeXml(selected.label || selected.treeId)}</text>
      <text x="${x + 15}" y="${below + 44}">Crown radius ${selected.radiusM.toFixed(1)} m</text>
      <text x="${x + 15}" y="${below + 64}" font-size="${s}" fill="#b5d7c9">${detail}</text>
      <text x="${x + 15}" y="${row - Math.min(spacing/2, 34) - 7}" font-size="${s-1}" letter-spacing="1.5" font-weight="700" fill="#b5d7c9">STEM DIAMETERS</text>
      ${discs}
    </g>`;
  return { markup, badges: marks.badges };
}

export function lineUpOverlay(input, layout, colours, escapeXml) {
  const { viewport, items, hoverId } = input;
  const frame = lineUpLayout(items, viewport);
  const { base, left, slots, scale, large, planX, ceiling } = frame;
  const chosen = items.find(t => t.treeId === hoverId && comparison(t)) || items[0];
  const plan = locationPlan(input, layout, colours, frame, chosen, escapeXml);
  const s = large ? 14 : 11;
  const top = viewport.top + (large ? 45 : 29);
  const h = large ? 85 : 70;
  const targets = [];
  const pieces = [`<g font-family="system-ui,sans-serif" fill="#163a37" data-lineup="${escapeXml(chosen.treeId)}">
    <defs><radialGradient id="si-contact"><stop stop-color="#314527" stop-opacity=".58"/><stop offset="1" stop-color="#314527" stop-opacity="0"/></radialGradient></defs>
    <text x="${left}" y="${top}" font-size="${s + 1}" font-weight="750" letter-spacing="2">HEIGHT  /  METRES</text>
    <text x="${planX - 20}" y="${top}" text-anchor="end" font-size="${s + 1}">Same scale · hover to locate · right-drag to rotate</text>
    ${plan.markup}`];
  for (let m = 0; m <= (base - ceiling + 10) / Math.max(scale, 1); m++) {
    const y = base - m * scale;
    if (m % 5 === 0) {
      pieces.push(`<text x="${left-12}" text-anchor="end" y="${y+4}" font-size="${s+1}">${m}</text>
        <path d="M${left-6} ${y}H${planX-18}" stroke="#22443c" stroke-opacity="${m ? .21 : .54}" stroke-dasharray="${m ? '2 5' : 'none'}"/>`);
    } else pieces.push(`<path d="M${left-5} ${y}h4" stroke="#48665b" stroke-opacity=".5"/>`);
  }

  for (const { tree: t, x, width } of slots) {
    const active = t === chosen;
    const accent = t.felled ? '#ffa58b' : t.rank ? colours[t.rank - 1] : '#ffe19c';
    const w = width - 6, y = base + 11, bottom = y + h;
    const crownY = base - t.heightM * scale;
    const label = t.felled ? 'In Fell draft' : t.speciesLabel || 'Tree';
    const fit = label.length * s * .59 > w - 6 ? ' textLength="' + (w - 6) + '" lengthAdjust="spacingAndGlyphs"' : '';
    const title = t.rank || 'F';
    const id = escapeXml(t.treeId);
    targets.push({ treeId: t.treeId, role: t.role, rank: t.rank, solid: true, badge: plan.badges.get(t.treeId),
      cx: x, cy: base, hull: [[x-w/2, crownY-19], [x+w/2, crownY-19], [x+w/2, bottom], [x-w/2, bottom]] });
    pieces.push(`<g data-lineup-tree="${id}" text-anchor="middle" font-size="${s}">
      ${t.felled ? '' : `<ellipse cx="${x}" cy="${base}" rx="${Math.min(w/2,t.radiusM*scale)}" ry="5" fill="url(#si-contact)"/>`}
      <text x="${x}" y="${crownY-8}" font-size="${s+2}" font-weight="700" fill="#193935">${t.heightM.toFixed(1)} m</text>
      <rect x="${x-w/2}" y="${y}" width="${w}" height="${h}" rx="10" fill="${active ? '#153b37' : '#fcfcf1'}" fill-opacity="${active ? 1 : .82}"/>
      <rect x="${x-w/2+6}" y="${y+6}" width="${s+8}" height="${s+8}" rx="5" fill="${accent}"/>
      <text x="${x-w/2+10+s/2}" y="${y+10+s*.86}" font-weight="800">${title}</text>
      <g fill="${active ? '#f6f7e9' : '#173732'}">
        <text x="${x+11}" y="${y+10+s*.86}" font-weight="600">${escapeXml(t.label || '')}</text>
        <text x="${x}" y="${y + h*.59}" font-weight="700"${fit}>${escapeXml(label)}</text>
        <text x="${x}" y="${y + h*.86}">${t.dbhCm?.toFixed(1) ?? '–'} cm DBH</text>
      </g>
    </g>`);
  }
  pieces.push('</g>');
  return { targets, markup: pieces.join(''), markers: [], callouts: [], tags: [], readout: [], readoutBox: null };
}

export function scanOverlay(input, reserved) {
  const { x, y, r, enabled } = scanWindow(input.viewport);
  if (!enabled) return '';
  const trees = input.items.filter(comparison);
  const t = trees.find(it => it.treeId === input.hoverId) || trees[0];
  const focal = trees[0];
  const u = (t.x - focal.x) * r / 8, v = (t.z - focal.z) * r / 8;
  const ticks = Array.from({length: 48}, (_, i) =>
    `<path transform="rotate(${i * 7.5})" d="M0 -${r}v${i%6 ? 4 : 9}"/>`).join('');
  reserved.push({ left: x-r-12, top: y-r-47, w: r*2+24, h: r*2+104 });
  return `<g data-scan-window="" transform="translate(${x} ${y})" font-family="system-ui,sans-serif" text-anchor="middle" fill="#b9e8dd" font-size="${r>140 ? 14 : 12}">
    <g fill="none" stroke="#77d7d0">
      <circle r="${r}" opacity=".68"/>
      <circle r="${r/2}" opacity=".38" stroke-dasharray="2 5"/>
      <g opacity=".58">${ticks}</g>
      <path d="M-${r} 0H${r} M0 -${r}V${r}" opacity=".23"/>
      <circle cx="${u}" cy="${v}" r="6" stroke="${t === focal ? '#ffbe6e' : '#8affe4'}" stroke-width="1.5"/>
    </g>
    <text y="${-r-29}" font-weight="700" letter-spacing="2">LEAVES FROM ABOVE</text>
    <text y="${-r-7}" font-size="10">N</text>
    <text data-band-value="" y="${r+23}" font-weight="600">${input.preview.band.toFixed(1)} m · 1 m band</text>
    <text y="${r+46}"><tspan fill="#ffbe6e">● Focal</tspan>　<tspan fill="#6fead5">● Rivals</tspan></text>
    <text y="${r+69}" fill="#9bbeb5" font-size="11">8 m radius · model foliage</text>
  </g>`;
}
