// Map Key symbols, overlay swatches, shared button art and screen-reader rack captions.
// Presentation authority (D-020): every value is read from the read-only MapFrame; zero forestry, spacing or canopy maths.
import { COMPETITOR_COLOURS } from './contract.js';
import { el, fixed, n3, svg } from '../dom.js';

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

let lastLegendSpec = null;
let legendSignature = null;

// Style 1 field tags. Only the recorded class selects a stem. Class C alone cannot distinguish
// coarse limbs from a fork or a cavity, so use a specific silhouette only for a matching note.
export const STEM_PATHS = Object.freeze({
  straight: 'M8 16V1M5 16h6M6 2h4',
  sweep: 'M8 16C15 9 2 9 8 1M5 16h6',
  forked: 'M8 16V9L3 2m5 7 5-7',
  coarse: 'M8 16V9L4 5V2m4 8 5-6V1M5 6H1m9 2h5M8 9V3',
  cavity: 'M8 16v-4a4 4 0 1 1 0-8V1M8 4a4 4 0 0 1 0 8',
  defect: 'M8 16v-4M8 5V1M5 6l6 5m0-5-6 5',
  unrecorded: 'M3 9h10',
});

export function fieldTagData(rank, tree, focal, markedCrop, markedHabitat) {
  let stem = 'unrecorded';
  if (tree?.timberQualityClass === 'ClassA') stem = 'straight';
  if (tree?.timberQualityClass === 'ClassB') stem = 'sweep';
  if (tree?.timberQualityClass === 'ClassC') {
    switch (tree.defectNote) {
      case 'Coarse branching': stem = 'coarse'; break;
      case 'Forked stem': stem = 'forked'; break;
      case 'Trunk cavity': stem = 'cavity'; break;
      default: stem = 'defect';
    }
  }
  let crown = null;
  if (Number.isFinite(tree?.heightM) && Number.isFinite(focal?.heightM)) {
    crown = tree.heightM > focal.heightM + 1 ? 'upper' : focal.heightM > tree.heightM + 1 ? 'below' : 'level';
  }
  const shields = [];
  if (markedCrop || tree?.isCropCandidate) shields.push(markedCrop ? 'Crop Tree' : 'Crop Candidate');
  const habitat = markedHabitat || tree?.isHabitatTree;
  if (habitat || tree?.isHabitatCandidate) shields.push(habitat ? 'Habitat Tree' : 'Habitat Candidate');
  return Object.freeze({ rank, stem, crown, shields: Object.freeze(shields) });
}

// The same shapes and accessible descriptions appear in the guide, Tree and Competitors.
export const FIELD_ICONS = Object.freeze({
  straight: 'Straight bole · A straight trunk can yield long boards.',
  sweep: 'Minor sweep · A bend limits straight log length.',
  coarse: 'Coarse branching · Thick branches leave large knots.',
  forked: 'Forked stem · A split limits the length of a single log.',
  cavity: 'Trunk cavity · A hollow can shelter wildlife.',
  upper: 'Above · A taller rival can shade your tree.',
  level: 'Level · Similar crowns compete for light.',
  below: 'Below · A shorter rival can still crowd lower branches.',
  Crop: 'Crop shield · Consider keeping this stem for timber.',
  Habitat: 'Habitat shield · Consider keeping this tree for wildlife.',
});

export function iconDescription(key) {
  return FIELD_ICONS[key] || (key === 'defect' ? 'Other defect · Check the stem notes for timber quality.'
    : 'Stem form unrecorded · Timber quality is unknown.');
}

function fieldBadge(key, x, y, role) {
  const title = iconDescription(key);
  const group = svg('g', { transform: 'translate(' + x + ' ' + y + ')', 'data-icon-key': key, 'aria-label': title, role: 'img' });
  group.append(svg('title', {}, title), svg('rect', { width: 16, height: 20, fill: 'transparent' }));
  if (role) {
    group.setAttribute('data-shield', role);
    group.append(svg('path', { d: 'M8 1 15 3v7q0 5-7 9-7-4-7-9V3Z', fill: '#10231f', 'stroke-width': 1.8,
      stroke: key === 'Crop' ? '#ffc23d' : role === 'Habitat Tree' ? '#6fbf73' : '#3f9b54' }),
      svg('text', { x: 8, y: 13, 'font-size': 10, 'font-weight': 800, 'text-anchor': 'middle' }, key[0]));
  } else if (STEM_PATHS[key]) {
    group.append(svg('path', { 'data-stem': key, transform: 'translate(0 1)', d: STEM_PATHS[key], stroke: '#eef3e6', 'stroke-width': 2, fill: 'none' }));
  } else {
    group.append(key === 'level' ? svg('circle', { 'data-crown': key, cx: 8, cy: 10, r: 4.5 })
      : svg('path', { 'data-crown': key, d: key === 'upper' ? 'M3 14l5-9 5 9Z' : 'M3 6h10l-5 9Z' }));
  }
  return group;
}

export function fieldIcon(key, role = null) {
  const title = iconDescription(key);
  const icon = svg('svg', { class: 'field-icon', width: 22, height: 24, viewBox: '-3 -2 22 24', role: 'img',
    'aria-label': role ? role + ' · ' + title : title, fill: '#eef3e6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  icon.append(fieldBadge(key, 0, 0, role || (['Crop', 'Habitat'].includes(key) ? key + ' Candidate' : null)));
  return icon;
}

export function fieldTag({ rank, stem, crown, shields }) {
  const colour = COMPETITOR_COLOURS[rank - 1];
  const body = crown ? 58 : 42;
  const width = body + shields.length * 17;
  const label = ['Competitor ' + rank, iconDescription(stem), crown && iconDescription(crown),
    ...shields.map(role => role + ' · ' + iconDescription(role.split(' ')[0]))].filter(Boolean).join(' · ');
  const tag = svg('svg', { class: 'field-tag', role: 'img', 'aria-label': label, width, height: 26,
    viewBox: '0 0 ' + width + ' 26', fill: '#eef3e6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  tag.append(svg('title', {}, label),
    svg('rect', { x: 1, y: 1, width: body - 2, height: 24, rx: 6, stroke: colour, 'stroke-width': 1.8, fill: '#081712' }),
    svg('rect', { x: 2, y: 2, width: 19, height: 22, rx: 4, fill: colour }),
    svg('text', { class: 'rank', x: 11.5, y: 18, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 850,
      fill: rank === 1 ? '#fff' : '#0b1412' }, rank),
    fieldBadge(stem, 23, 3));
  if (crown) tag.append(fieldBadge(crown, 39, 3));
  shields.forEach((role, i) => tag.append(fieldBadge(role.split(' ')[0], body + 1 + 17 * i, 3, role)));
  return tag;
}

// Deterministic seeded wobble for the legend's deadwood samples (symbology only).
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

// ---- art: crown sprites and Sheet v2 icons (CCF-2D-CROWNUI-20261130) ----------------------------------------------------
// The PNGs are embedded in the server and served on explicit routes under multi/art/. The page policy allows images only
// from data: URLs, so each PNG is fetched once and turned into a data: URL. Every picture lives inside one <symbol> in the
// page's shared symbol sheet (#ccf-symbols), so the Map Key, the buttons and the Work Plan all <use> the same symbol: one
// identity per verb. Until a picture arrives (or if it never does) the symbol keeps its hand-drawn vector fallback.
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

function crownSymbolId(speciesId) { return 'ccf-crown-' + speciesId + '-1'; }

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
    if (symbol.id === 'ccf-young-tree') dressSaplings();
    // CCF-2D-UI-REDESIGN R14: the deadwood picture never replaces the Option E snag (#ccf-standing-dead stays vector).
  } catch {
    symbol.setAttribute('data-art-state', 'failed');
  }
}

// Planted saplings keep one symbol per species (#ccf-sapling-oak, ...). Once the Sheet v2 young-tree picture has arrived,
// each of them shows that picture with a small species-coloured dot, so the species is still readable in the Map Key.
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

// Called once at start-up: adds the crown sprite and icon symbols to the shared sheet and starts loading their pictures.
export function initSymbolArt() {
  const sheet = byId('ccf-symbols');
  const defs = sheet ? sheet.querySelector('defs') : null;
  if (!defs || byId('ccf-crown-sitka-spruce-1')) return;
  for (const speciesId of CROWN_SPECIES) {
    const symbol = ensureSymbol(defs, crownSymbolId(speciesId), '-100 -100 200 200');
    symbol.replaceChildren(svg('use', { href: '#' + SPECIES_SYMBOL[speciesId], x: -100, y: -100, width: 200, height: 200 }));
  }
  for (const [id, , viewBox] of ICON_ART) ensureSymbol(defs, id, viewBox);
  // The DOM stand-in used by the smoke tests has no FileReader: keep the vector fallbacks there.
  if (typeof FileReader === 'undefined' || typeof fetch !== 'function') return;
  for (const speciesId of CROWN_SPECIES) {
    loadArtInto(byId(crownSymbolId(speciesId)), 'crowns/' + speciesId + '-1.png', [-100, -100, 200, 200]);
  }
  for (const [id, file, , box] of ICON_ART) loadArtInto(byId(id), file, box);
}

// ---- Map Key samples: natural Option E deadwood (CCF-2D-UI-REDESIGN R13/R14) ----------------------------------------------
// The samples are drawn in a small unit box; the snag's branch reach is symbology, not a measured crown.
const STEM_FALLBACK_RADIUS_M = 0.15; // only when no stem reading is given (marked data-stem-dims="unavailable")

function stemRadiusOf(item) {
  return Number.isFinite(item.stemDiameterM) && item.stemDiameterM > 0 ? item.stemDiameterM / 2 : null;
}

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

// Felled stump: the cut stem with restrained growth rings (no cross, no crown-sized disc).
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

// Standing snag: a stem-sized bark centre plus a modest, irregular branch footprint (sizes given by the sample).
function snagNodes(item, sample) {
  const stemR = sample.stemR;
  const reach = stemR + Math.max(0, sample.allowance);
  const seed = canopySeed(item.treeId);
  const turn = Math.round(canopyRandom(seed, 21) * 360);
  return [
    svg('use', {
      class: 'deco crown-art snag-branches',
      href: '#ccf-standing-dead',
      x: n3(item.u - reach), y: n3(item.v - reach), width: n3(2 * reach), height: n3(2 * reach),
      transform: 'rotate(' + turn + ' ' + n3(item.u) + ' ' + n3(item.v) + ')',
      'data-snag-reach-m': n3(reach),
    }),
    svg('use', {
      class: 'deco crown-art snag-stem',
      href: '#ccf-snag-stem',
      x: n3(item.u - stemR), y: n3(item.v - stemR), width: n3(2 * stemR), height: n3(2 * stemR),
      transform: 'rotate(' + turn + ' ' + n3(item.u) + ' ' + n3(item.v) + ')',
      'data-stem-diameter-m': n3(2 * stemR), 'data-stem-dims': 'recorded',
    }),
  ];
}

// Fallen stem lying east from its base at (u, v): a narrow bark-toned stem tapering from the given stem diameter, with
// irregular ends, a few broken branch stubs and lichen.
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

// ---- Map Key sample: the pinned reference mark (corner reticle + R badge) -------------------------------------------------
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

const REFERENCE_TILE_DEG = -135;

function badge(item, angleDeg, text, kind, mpp) {
  const angle = angleDeg * Math.PI / 180, distance = item.radiusM + 9 * mpp;
  const cx = item.u + Math.cos(angle) * distance, cy = item.v + Math.sin(angle) * distance;
  const g = svg('g', { class: 'badge b-' + kind });
  g.append(svg('rect', { class: 'badge-bg', x: n3(cx - 10 * mpp), y: n3(cy - 10 * mpp), width: n3(20 * mpp), height: n3(20 * mpp), rx: n3(2 * mpp) }),
    svg('text', { class: 'badge-text', x: n3(cx), y: n3(cy + .5 * mpp), 'font-size': n3(10.5 * mpp) }, text));
  return g;
}

function referenceMarks(item, mpp) {
  return [cornerFrame(item, 'ring-halo', mpp), cornerFrame(item, 'ring-reference', mpp),
    badge(item, REFERENCE_TILE_DEG, 'R', 'reference', mpp)];
}

// ---- Map Key entries --------------------------------------------------------------------------------------------------------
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
// Map Key crowns show the species crown sprite (variant 1 of the species).
function legendCrown(speciesId, span) { return legendUse(crownSymbolId(speciesId), span || 1.25); }

function currentLegendSpec() {
  return lastLegendSpec || EMPTY_LEGEND;
}

// Scots pine & site-moisture entries appear only when the woodland actually carries them (the default 16-symbol Map Key of
// every other woodland is unchanged).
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

// Full custom woodland Part 2: one entry per class that the authoritative grid actually contains.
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

// Downy birch & Common alder entries appear only when the woodland actually carries them (every other Map Key unchanged).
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
    // Unified Woodland View: the double green ring and H the stand view draws on every designated Habitat Tree
    // (geometry.js MG_COLOURS.habitatGreen, multi.css .legend-habitat-*).
    { key: 'habitat-tree', name: 'Retained Habitat Tree · H', short: 'Habitat · H', description: 'Double green ring + white H on a dark disc · you designated it', draw: () => [
      ...legendCrown('sessile-oak', 1.6),
      svg('circle', { class: 'legend-habitat-ring', cx: 0, cy: 0, r: 1.6, 'stroke-width': 0.18 }),
      svg('circle', { class: 'legend-habitat-ring', cx: 0, cy: 0, r: 1.25, 'stroke-width': 0.18 }),
      svg('circle', { class: 'legend-habitat-disc', cx: 0, cy: 0, r: 0.8, 'stroke-width': 0.14 }),
      svg('text', { class: 'legend-habitat-letter', x: 0, y: 0.38, 'font-size': 1.05, 'text-anchor': 'middle' }, 'H')] },
    { key: 'crop-candidate', name: 'Crop candidate', short: 'Crop cand.', description: 'Amber ring · a tree the simulator suggests (G or Overlays)', draw: () => [
      ...legendCrown('sitka-spruce', 1.45),
      svg('circle', { class: 'legend-candidate-ring is-crop', cx: 0, cy: 0, r: 1.45, 'stroke-width': 0.2 })] },
    { key: 'habitat-candidate', name: 'Habitat candidate', short: 'Habitat cand.', description: 'Dashed green ring, no letter · a tree the simulator suggests for wildlife (G or Overlays)', draw: () => [
      ...legendCrown('sitka-spruce', 1.45),
      svg('circle', { class: 'legend-candidate-ring is-habitat', cx: 0, cy: 0, r: 1.45, 'stroke-width': 0.2 })] },
    { key: 'reference', name: 'Reference · R / Comp. 1–5', short: 'Ref · R', description: 'Pinned reference & top 5', draw: (item, mpp) => [...legendCrown('sitka-spruce', 1.0), ...referenceMarks(item, mpp)] },
    { key: 'fell', name: 'Fell', short: 'Fell', description: 'Work Plan action: fell this tree', draw: () => legendUse('ccf-action-fell', 1.5) },
    { key: 'prune', name: 'Prune', short: 'Prune', description: 'Work Plan action: one pruning lift', draw: () => legendUse('ccf-action-prune', 1.5) },
    { key: 'pending', name: 'PENDING', short: 'PENDING', description: 'Dashed amber ring + clock · queued, not approved', draw: () => legendUse('ccf-status-pending', 1.5) },
    { key: 'approved', name: 'APPROVED', short: 'APPROVED', description: 'Solid pale-blue ring + check · awaiting Execute', draw: () => legendUse('ccf-status-approved', 1.5) },
    // R7: executed felling is shown by its stump alone; the record lives in History (click the stump or open History).
    { key: 'felled', name: 'Felled stump', short: 'Stump', description: 'Executed felling · click the stump or open History for the record',
      // Samples are enlarged so the shapes read at Map Key size; the stand view uses recorded stem sizes.
      draw: () => stumpNodes({ treeId: 'legend-stump', u: 0, v: 0, radiusM: 1, stemDiameterM: 2.2 }) },
    { key: 'standing-dead', name: dl ? dl.standingLabel : 'Deadwood · natural dead', short: dl ? 'Snag' : 'Deadwood',
      description: dl ? 'Bare snag · stem-sized, fades and greys as it decays' : 'Bare natural-mortality snag (stem-sized)',
      draw: () => snagNodes({ treeId: 'legend-snag', u: 0, v: 0 }, { stemR: 0.45, allowance: 1.2 }) },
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

function renderLegend(spec) {
  const list = byId('legend');
  if (!list) return;
  const entries = legendEntries(spec);
  legendSignature = entries.map((e) => e.key + ':' + e.description).join('|');
  const items = entries.map((entry) => el('li', { 'data-legend-key': entry.key },
    entry.draw ? legendIcon(entry.draw) : boundarySwatch(),
    el('span', null, el('span', { class: 'legend-name' }, entry.name), el('span', { class: 'legend-desc' }, entry.description))));
  list.replaceChildren(...items);
  const heading = byId('legend-heading');
  if (heading) heading.textContent = 'All map symbols (' + entries.length + ')';
}

// The lens chips in the Map Key, plus the full list whenever the woodland's symbol set changes.
function renderCompactLegend(frame) {
  const spec = currentLegendSpec();
  const expanded = Boolean(frame && frame.legendExpanded);
  const all = legendEntries(spec);
  // The full Map Key follows the woodland: Scots pine / moisture entries join it only when the woodland carries them.
  if (all.map((e) => e.key + ':' + e.description).join('|') !== legendSignature) renderLegend(spec);
  const host = byId('legend-compact-items');
  if (!host) return;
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
  // Unified Woodland View: the compact key lists what is on the map now (contextual chips come and go with the selection).
  if (ctx) ctx.textContent = (expanded ? 'Every symbol on the map' : 'Symbols on the map now · ' + spec.lensLabel) + ' · Overhead (O)';
  const toggle = byId('legend-toggle');
  // Slice 3: "Show all symbols" is a switch with a fixed label; aria-expanded carries its state (and its look).
  if (toggle) toggle.setAttribute('aria-expanded', String(expanded));
  const panel = byId('legend-panel');
  if (panel) panel.hidden = !expanded;
}

// The colour key of the overlay that is switched on (Light Guide, Undergrowth or Natural Seedlings); hidden when it is off.
function renderOverlayLegend(frame) {
  const box = byId('overlay-legend');
  if (!box) return;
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

// Hidden text for screen readers: which rack is focused, how many racks are shown and their names.
function renderMapCaptions(frame) {
  const active = frame ? frame.activeArea : null;
  const subtitle = byId('map-subtitle');
  const note = byId('map-note');
  if (!active) {
    if (subtitle) subtitle.textContent = '';
    if (note) note.textContent = '';
    return;
  }
  const shown = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : [active];
  if (subtitle) {
    subtitle.textContent = active.rackName + ' focused · ' +
      (shown.length > 1 ? shown.length + ' of ' + frame.totalAreaCount + ' racks shown' : 'single-rack focus') +
      ' · ' + fixed(active.areaHa, 4) + ' ha';
  }
  if (note) note.textContent = shown.map((a) => a.rackName).join(', ');
}

// Called after every full page render (not for map-only redraws): the Map Key, the overlay colour key and the captions.
export function renderMapKey(frame) {
  if (frame && frame.legend) lastLegendSpec = frame.legend;
  renderCompactLegend(frame);
  renderOverlayLegend(frame);
  renderMapCaptions(frame);
}

// Shows or hides the full symbol list and returns how many symbols it holds.
export function setMapKeyExpanded(expanded) {
  const next = Boolean(expanded);
  const panel = byId('legend-panel');
  const toggle = byId('legend-toggle');
  const hideBtn = byId('legend-hide');
  if (panel) panel.hidden = !next;
  if (toggle) toggle.setAttribute('aria-expanded', String(next));
  if (hideBtn) hideBtn.setAttribute('aria-expanded', String(next));
  return legendEntries(currentLegendSpec()).length;
}
