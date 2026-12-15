// H · Sky lens. Project the live tree meshes onto an upward-facing hemisphere.
// The only comparison here is which surface is visible at a pixel. There is no
// lighting estimate, canopy score, prediction or change to the competition report.
import { DepthTexture, DirectionalLight, Group, HemisphereLight, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from './vendor/three.module.min.js';
import { groundPlan } from './inspection-studies.js';

const ranks = [1, 2, 3, 4, 5];
const eyeHeight = 1.65;
const rival = t => t.role === 'rival';

export function skyLayout(viewport, items) {
  const { width, height, right = 0, top = 0 } = viewport;
  const w = width - right;
  // Below the comparison, leave the bottom lens dock live. Map navigation is hidden.
  const large = w > 1160 && height >= 820;
  const pad = large ? 30 : 16;
  const bottom = height - (large ? 88 : 72);
  const h = Math.max(100, bottom - top);
  const cy = top + h / 2;
  const size = Math.min(w * .285, h - (large ? 228 : 171), large ? 420 : 310);
  const planSize = Math.max(140, size);
  const planX = w - pad - planSize;
  const planY = cy - planSize / 2 - (large ? 44 : 39);
  const rail = Math.min(w * .218, large ? 322 : 218);
  const r = Math.max(40, Math.min(h / 2 - 27, (planX - rail) / 2 - 35));
  const x = (rail + planX) / 2;
  const pitch = Math.min((h - 46) / 5, large ? 134 : 96);
  const rivals = items.filter(rival);
  const cards = rivals.map((tree, i) => ({
    tree, x: pad + pitch * .405, y: cy + 6 + (i - (rivals.length - 1) / 2) * pitch,
    r: Math.max(12, pitch * .35), h: pitch - 7,
  }));
  return { large, pad, rail, cards, x, y: cy, r, planX, planY, planSize };
}

export function skyComparison(items, preview, hoverId) {
  const rivals = items.filter(rival);
  const draft = rivals.filter(t => t.felled);
  const hovered = rivals.find(t => t.treeId === hoverId);
  const trial = hovered || (draft.length ? null : rivals.find(t => t.treeId === preview.skyTree) || rivals[0]);
  const hidden = trial && !trial.felled ? [...draft, trial] : draft;
  return { draft, trial, hidden, eye: preview.skyEye || { x: items[0].x - 1.25, z: items[0].z + 1.25 } };
}

// Keep the real mesh material, cutout textures, instancing and stem morphs.
// The capture camera has no rotation, so mvPosition is the eye-to-vertex
// vector in scene axes. Radial depth lets crowns on separate layers occlude correctly.
// The final pass flips the vertical axis so north (-Z) is at the top in BOTH views.
function domeProjection(material) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-sky-lens';
  material.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 ray = mvPosition.xyz;
      float horizontal = max(.00001, length(ray.xz));
      float angle = atan(horizontal, ray.y);
      vec2 location = ray.xz * (angle * .63661977237 / horizontal);
      float distanceM = length(ray);
      gl_Position = vec4(location, 2. * distanceM / (distanceM + 25.) - 1., 1.);
    `);
  };
}

// A single shader draws the large lens AND the five small individual comparisons.
// One depth lookup per layer identifies the visible tree before and after the
// preview. The small lenses always compare one rival against the intact woodland.
// WebGL2 only permits constant indexing of sampler arrays, so unroll those reads.
const compareShader = `
  uniform sampler2D colours[6], depths[6];
  uniform vec2 screen;
  uniform vec3 lens, mini[5];
  uniform float hideTree[5], wipe;
  uniform bool natural, changesOnly;
  varying vec2 uvScreen;

  // Soft, static cloud texture for the negative space. Only the depth buffers
  // determine which pixels represent sky.
  float hash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
    h += dot(h,h.yzx + 33.33);
    return fract((h.x + h.y)*h.z);
  }
  float haze(vec2 p) {
    vec2 l = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(l),hash(l+vec2(1,0)),f.x),
               mix(hash(l+vec2(0,1)),hash(l+1.),f.x),f.y);
  }
  vec3 sky(vec2 p) {
    float altitude = cos(length(p) * 1.5707963);
    vec2 q = p * vec2(3.2,5.1) / max(.36,altitude+.19);
    q += haze(q*1.6);
    float clouds = .52*haze(q) + .27*haze(q*2.7) + .14*haze(q*6.3) + .07*haze(q*15.);
    vec3 clear = mix(vec3(1.,.82,.57),vec3(.47,.78,.88),smoothstep(-.1,.48,altitude));
    clear = mix(clear,vec3(.084,.359,.64),smoothstep(.32,1.1,altitude));
    clear = mix(clear,vec3(1.,.964,.90),.64*smoothstep(.48,.79,clouds));
    float glow = length(p - vec2(.64,-.25));
    return clear + vec3(.60,.34,.12) * exp(-glow * 4.4) + vec3(.52,.44,.28) * exp(-glow * 21.);
  }

  vec3 compareRay(vec2 p, int single, float reveal) {
    vec2 sampleAt = p * .5 + .5;
    float base = texture2D(depths[0],sampleAt).r;
    float before = base, after = base;
    int first = 0, last = 0;
    ${ranks.map(i => `
      float z${i} = texture2D(depths[${i}],sampleAt).r;
      if (z${i} < before) { before = z${i}; first = ${i}; }
      if (z${i} < after && (single == 0 ? hideTree[${i-1}] < .5 : single != ${i})) {
        after = z${i}; last = ${i};
      }`).join('')}
    bool change = first != last && reveal > .5;
    int visible = change ? last : first;
    bool openSky = (change ? after : before) > .99999;
    vec3 rgb = vec3(0.);
    if (!openSky) {
      ${[0,...ranks].map(i => `if (visible == ${i}) rgb = texture2D(colours[${i}],sampleAt).rgb;`).join('\n      ')}
      rgb = pow(rgb,vec3(.47));
      rgb = vec3(.008,.025,.023) + rgb * vec3(.90,1.02,.92);
      rgb = mix(rgb, vec3(.43,.64,.68), .44 * smoothstep(.44,.8,change ? after : before));
      rgb *= vec3(1.,.9,.56) * .32 * (1.-smoothstep(.08,.32,length(p - vec2(.64,-.25)))) + 1.;
    } else rgb = sky(p);
    if (change && (single > 0 || !natural)) {
      if (openSky) return mix(vec3(1.,.50,.048),vec3(1.,.94,.39), .17 + .53 * length(p) + .30 * rgb.r);
      float textureValue = dot(rgb,vec3(.20,.68,.12));
      return vec3(.028,.39,.39) + vec3(.64,1.12,1.05) * sqrt(textureValue);
    }
    if (single > 0 || (changesOnly && reveal > .5)) {
      return (openSky ? vec3(.115,.21,.25) : vec3(.014,.04,.055) + rgb * .14);
    }
    return rgb * (1. - .27 * pow(length(p), 6.));
  }

  void main() {
    vec2 pos = vec2(uvScreen.x, 1.-uvScreen.y) * screen;
    vec3 disc = lens;
    int single = 0;
    for (int i = 0; i < 5; i++) {
      if (mini[i].z > 0. && distance(pos,mini[i].xy) < mini[i].z + 1.) {
        disc = mini[i];
        single = i+1;
      }
    }
    vec2 p = (pos-disc.xy) / disc.z;
    float d = length(p);
    vec3 col;
    if (d <= 1.) {
      float reveal = single > 0 ? 1. : step(p.x, wipe*2.-1.);
      vec2 s = vec2(.31,.14)/disc.z;
      vec2 t = vec2(s.y,-s.x);
      col = .25 * (compareRay(p+s,single,reveal) + compareRay(p-s,single,reveal)
                 + compareRay(p+t,single,reveal) + compareRay(p-t,single,reveal));
    } else {
      float halo = exp(-abs(length((pos-lens.xy)/lens.z) - 1.) * 2.8);
      col = vec3(.021,.055,.075) + vec3(.038,.105,.112)*halo;
      col += vec3(.014,.038,.045) * uvScreen.y;
    }
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    gl_FragColor = vec4(col + (grain-.5) * .012, 1.);
  }`;

export function createSkyLens(track, addBatch, solidMaterial, copyStemFits, groundAt) {
  const forest = new Scene();
  const camera = new OrthographicCamera();
  const groups = [0, ...ranks].map(() => new Group());
  const hemi = track('sky ambient', new HemisphereLight(0xfff3cf, 0x7f9788, 1.45));
  const sun = track('sky rim', new DirectionalLight(0xffe6a5, 2.3));
  sun.position.set(6, 8, -4);
  forest.add(hemi, sun, ...groups);
  const modified = new Set();
  function batch(rank, part, matrices, colours, stems) {
    const material = solidMaterial(part.material);
    if (!modified.has(material)) {
      domeProjection(material);
      modified.add(material);
    }
    const mesh = addBatch(groups[rank], part.geometry, material, matrices, colours, 'sky');
    if (stems) copyStemFits([mesh], stems);
  }

  // Six colour/depth pairs. The background layer holds the focal tree and every
  // other living, loaded tree. The five individual rivals are cheap to switch in/out.
  const layers = groups.map(() => track('sky capture', new WebGLRenderTarget(1, 1, {
    minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(1, 1),
  })));
  const u = {
    colours: { value: layers.map(rt => rt.texture) }, depths: { value: layers.map(rt => rt.depthTexture) },
    screen: { value: new Vector2() }, lens: { value: new Vector3() }, mini: { value: ranks.map(() => new Vector3()) },
    hideTree: { value: new Float32Array(5) }, wipe: { value: 1 }, natural: { value: false }, changesOnly: { value: false },
  };
  const shader = track('sky comparison', new ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 uvScreen;
      void main() {
        uvScreen = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: compareShader,
  }));
  const screen = new Scene();
  const quad = new Mesh(track('sky screen', new PlaneGeometry(2, 2)), shader);
  quad.frustumCulled = false;
  screen.add(quad);
  track('sky scenes', () => { forest.clear(); screen.clear(); });

  let captured = false;
  function capture(renderer, eye, resolution) {
    if (captured && camera.position.x === eye.x && camera.position.z === eye.z && layers[0].width === resolution) return;
    camera.position.set(eye.x, groundAt(eye.x, eye.z) + eyeHeight, eye.z);
    const previous = renderer.getRenderTarget();
    try {
      // Draw each mesh exactly once. Subsequent hovers and wipes only composite.
      for (let i = 0; i < layers.length; ++i) {
        groups.forEach((g, j) => { g.visible = i === j; });
        layers[i].setSize(resolution, resolution);
        renderer.setRenderTarget(layers[i]);
        renderer.render(forest, camera);
      }
      captured = true;
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  function draw(renderer, _, viewport, items, preview, azimuth, hoverId) {
    const { x, y, r, cards } = skyLayout(viewport, items);
    const { hidden, eye } = skyComparison(items, preview, hoverId);
    capture(renderer, eye, Math.min(1280, Math.max(640, 64 * Math.ceil(r * renderer.getPixelRatio() / 16))));
    u.screen.value.set(viewport.width, viewport.height);
    u.lens.value.set(x, y, r);
    u.mini.value.forEach(v => v.set(0,0,0));
    for (const card of cards) u.mini.value[card.tree.rank-1].set(card.x, card.y, card.r);
    u.hideTree.value.fill(0);
    for (const tree of hidden) u.hideTree.value[tree.rank - 1] = 1;
    u.wipe.value = preview.wipe ?? 1;
    u.natural.value = preview.skyStyle === 'natural';
    u.changesOnly.value = preview.skyStyle === 'changes';
    renderer.render(screen, camera);
  }

  return { batch, draw };
}

function dialMarkup({ x, y, r, large }, wipe) {
  const ticks = Array.from({length: 120}, (_, i) =>
    `<path transform="rotate(${i * 3})" d="M0 -${r+3}v-${i%5 ? 3 : 8}" opacity="${i%5 ? .52 : 1}"/>`).join('');
  const cut = (wipe * 2 - 1) * r;
  const span = Math.sqrt(Math.max(0, r*r - cut*cut));
  return `<g transform="translate(${x} ${y})" text-anchor="middle" fill="#b0d7d4" font-size="${large ? 14 : 11}" font-weight="650">
    <g fill="none" stroke="#92c5be">
      <circle r="${r}" stroke-width="1.6"/>
      <circle r="${r+13}" opacity=".28"/>
      ${ticks}
    </g>
    <text y="-${r+16}" fill="#ffda89">N</text>
    <text y="${r+25}">S</text>
    <text x="-${r+21}" y="4">W</text>
    <text x="${r+21}" y="4">E</text>
    ${wipe > 0 && wipe < 1 ? `<path d="M${cut} -${span}V${span}" stroke="#0a222c" stroke-width="4"/>
      <path d="M${cut} -${span}V${span}" stroke="#fff5c3" stroke-width="2"/>
      <g transform="translate(${cut} ${span*.65})">
        <circle r="13" fill="#06171b" stroke="#fff5c3"/>
        <path d="M-3 -4l-4 4 4 4M3 -4l4 4 -4 4" stroke="#fff5c3" stroke-width="1.7" fill="none"/>
      </g>` : ''}
  </g>`;
}

export function skyOverlay(input, layout, colours, escapeXml) {
  const { items, viewport, preview, hoverId } = input;
  const frame = skyLayout(viewport, items);
  const { cards, large, pad, rail, planX: x, planY: y, planSize: size } = frame;
  const { trial, hidden, draft, eye } = skyComparison(items, preview, hoverId);
  const { marks, project, unproject, scale, cx, cy } = groundPlan(input, layout, colours, x, y, size, eye);
  const at = project(eye.x, 0, eye.z);
  const s = large ? 15 : 12;
  const below = y + size;
  const titleY = cards.length ? cards[0].y - cards[0].h/2 - 12 : y - 16;
  const focus = trial || draft[0];
  const pins = hidden.map(t => marks.badges.get(t.treeId)).filter(Boolean);
  const wipe = preview.wipe ?? 1;
  const choice = [draft.length ? 'Draft ' + draft.map(t => t.rank).join(' + ') : '',
    trial && !trial.felled ? (draft.length ? 'Try ' : 'Without rival ') + trial.rank : ''].filter(Boolean).join('  ·  ');
  const targets = [{ treeId: items[0].treeId, role: 'focal', solid: true, badge: marks.badges.get(items[0].treeId) }];
  const svg = [`<g data-sky-lens="${escapeXml(focus?.treeId || '')}" data-sky-hidden="${hidden.map(t => t.rank).join(',')}"
    font-family="system-ui,sans-serif" fill="#d5efea" font-size="${s}">
    ${dialMarkup(frame, wipe)}
    <g font-size="${s-1}" font-weight="700" letter-spacing="2.1" fill="#a2cac4">
      <text x="${pad}" y="${titleY}">EACH RIVAL</text>
      <text x="${x}" y="${y-15}">GROUND PLAN</text>
    </g>
    <text x="${x+size}" y="${y-15}" text-anchor="end" fill="#a2cac4">Eye height ${eyeHeight} m</text>
    <defs>
      <clipPath id="sky-plan-edge"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="15"/></clipPath>
      <pattern id="sky-grid" width="${scale*2}" height="${scale*2}" x="${cx}" y="${cy}" patternUnits="userSpaceOnUse">
        <path d="M0 ${scale*2}V0H${scale*2}" stroke="#94d3c5" opacity=".23" fill="none"/>
      </pattern>
    </defs>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#103332" stroke="#436f65" rx="15"/>
    <g clip-path="url(#sky-plan-edge)">
      <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="url(#sky-grid)"/>
      ${marks.markup}
      ${pins.map(b => `<circle cx="${b.x}" cy="${b.y}" r="16" stroke="#ffedb9" stroke-width="1.7" fill="none"/>`).join('')}
      <g data-sky-eye="" transform="translate(${at.x} ${at.y})" stroke="#021114" stroke-width="2">
        <circle r="11" fill="none" stroke="#ffffdb" opacity=".6"/>
        <path d="M-11 0Q0 -13 11 0Q0 13 -11 0" fill="#ffedab"/>
        <circle r="2.7" fill="#0c3034"/>
      </g>
    </g>
    <path d="M${x+12} ${below-12}v-5m0 5h${2*scale}v-5" fill="none" stroke="#fff" stroke-width="1.5"/>
    <text x="${x+18+2*scale}" y="${below-10}" fill="#fff" font-size="11">2 m</text>
    <text x="${x}" y="${below+s+9}" fill="#b0cfcb">Drag the eye or use the arrow keys</text>
    <g transform="translate(${x} ${below + (large ? 72 : 54)})">
      <text data-sky-choice="" font-size="${s+5}" font-weight="650" fill="#ffdf96">${wipe === 0 || !choice ? 'Standing trees' : choice}</text>
      <text x="0" y="${s+7}" fill="#c6deda">${wipe === 0 ? 'Drag the sky right to reveal changes' :
        !trial && draft.length > 1 ? 'Combined view of draft trees' :
        focus ? escapeXml([focus.label, focus.speciesLabel].filter(Boolean).join(' · ')) : 'No ranked rivals'}</text>
      <g transform="translate(0 ${s*2 + 19})">
        <circle cx="6" cy="-4" r="5" fill="#ffbd45"/>
        <text x="20">Newly visible sky</text>
        <circle cx="6" cy="${s+5}" r="5" fill="#47e3ca"/>
        <text x="20" y="${s+9}">Another tree behind</text>
      </g>
    </g>`];
  for (const card of cards) {
    const { tree: t, x: u, y: v, r, h } = card;
    const colour = colours[t.rank-1];
    const active = hidden.includes(t);
    const left = pad - 5, w = rail - pad;
    const text = u + r + (large ? 20 : 10);
    const treeId = escapeXml(t.treeId);
    targets.push({ treeId: t.treeId, role: t.role, rank: t.rank, solid: true, badge: marks.badges.get(t.treeId),
      cx: u, cy: v, hull: [[left,v-h/2],[left+w,v-h/2],[left+w,v+h/2],[left,v+h/2]] });
    svg.push(`<g data-sky-rival="${treeId}">
      <rect x="${left}" y="${v-h/2}" width="${w}" height="${h}" rx="14" fill="#75c1ab" fill-opacity="${active ? .13 : .033}"
        stroke="${active ? '#f6d693' : '#24454a'}" stroke-width="${active ? 1.5 : 1}"/>
      <circle cx="${u}" cy="${v}" r="${r}" fill="none" stroke="${active ? '#ffe4ad' : '#61837f'}" stroke-width="1.4"/>
      <g transform="translate(${u-r*.73} ${v-r*.68})">
        <circle r="${s-1}" fill="${colour}" stroke="#081b20" stroke-width="2"/>
        <text text-anchor="middle" y="${s*.36}" font-weight="800" fill="#091825">${t.rank}</text>
      </g>
      <g transform="translate(${text} ${v})">
        <text y="-${s+3}" font-weight="650" fill="${active ? '#ffe7b0' : '#ebf7ee'}">${escapeXml(t.speciesLabel || t.label || '')}</text>
        <text y="4" fill="#afc9c8">${t.heightM.toFixed(1)} m tall</text>
        <text y="${s+9}" fill="${t.felled ? '#ffcd79' : '#afc9c8'}">${t.felled ? 'In Fell draft' : (t.dbhCm?.toFixed(1) ?? '–') + ' cm DBH'}</text>
      </g>
    </g>`);
  }
  if (cards.length) {
    const last = cards[cards.length - 1];
    svg.push(`<text x="${pad}" y="${last.y + last.h/2 + s+6}" fill="#b5d3d0" font-size="${s-1}">Hover to compare${items[0].selected === '◆' ? ' · click to draft' : ''}</text>`);
  }
  svg.push('</g>');
  function eyeAt(u, v, moving = false) {
    const point = unproject(u, v);
    // Keep the lens out of the stem centres. Do not steal a click on a designation.
    if (!point || (!moving && marks.placed.some(b => u >= b.left && u <= b.left+b.w && v >= b.top && v <= b.top+b.h))) return null;
    if (items.some(t => Math.hypot(point.x-t.x, point.z-t.z) < .35)) return null;
    return point;
  }
  const sky = {
    eyeAt,
    stepEye: (dx, dz) => eyeAt(at.x + dx * scale * .5, at.y + dz * scale * .5, true),
    inLens: (u, v) => Math.hypot(u - frame.x, v - frame.y) <= frame.r,
    wipeAt: u => Math.round(Math.max(0, Math.min(1, .5 + (u - frame.x) / (2 * frame.r))) * 100) / 100,
  };
  return { targets, markup: svg.join(''), markers: [], callouts: [], tags: [], readout: [], readoutBox: null, sky };
}
