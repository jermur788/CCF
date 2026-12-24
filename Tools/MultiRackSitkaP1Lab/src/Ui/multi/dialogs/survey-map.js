// The survey map of the read-only inspection screen (built-in plots and imported files): draws the recorded tree positions,
// lets the player move around them, and colours them by one recorded value at a time. Presentation only: it places, frames and
// colours what the survey holds. The size bands are a map key for the eye, not a forestry class, and nothing is worked out
// for a tree whose value was not recorded.
import { el, svg } from '../dom.js';
import { byId } from '../store.js';

const MAX_ZOOM = 40; // for a plot up to 2 km across; a wider one can be zoomed until CLOSE_VIEW_M fills the map
const CLOSE_VIEW_M = 50;
// The browser places SVG shapes with 32-bit numbers, which at this distance are still good to about 6 cm. It is a limit of this
// drawing, not of forestry. The server refuses wider files before they open (MaxMapSpanM in MultiApi.SurveyUpload.cs).
const MAX_SPAN_M = 1000000;
const MAX_GRID_LINES = 200; // each way; a normal view has about ten. Whatever the numbers are, the grid stays finite.
const ZOOM_STEP = 1.5;
const DRAG_START_PX = 4;
const NAMED_SPECIES = 7; // more colours than this cannot be told apart
const DBH_BANDS = [10, 20, 30, 40, 60];
const HEIGHT_BANDS = [5, 10, 15, 20, 30];

const LENSES = [
  { id: 'support', label: 'CCF support', field: null },
  { id: 'species', label: 'Species', field: 'speciesName' },
  { id: 'dbh', label: 'Stem size', field: 'dbhCm', bands: DBH_BANDS, unit: 'cm' },
  { id: 'height', label: 'Height', field: 'heightM', bands: HEIGHT_BANDS, unit: 'm' },
  { id: 'status', label: 'Living or dead', field: 'vitalStatus' },
];

let map = null; // what is drawn: { view, labels, trees, boundary, fit, centre, zoom, lens, nodes, selectedTreeId }

const coord = (value) => String(Number(value.toFixed(4)));

function recorded(field) {
  return field.value !== null && field.value !== undefined && field.value !== '';
}

// ---- lenses -------------------------------------------------------------------------------------------------------------

function lensAvailable(lens) {
  return lens.field === null || map.view.observedYear0.trees.some((tree) => recorded(tree[lens.field]));
}

function speciesRows() {
  return map.view.speciesBreakdown.species.filter((row) => row.rawName !== '')
    .slice().sort((a, b) => b.totalTrees - a.totalTrees || (a.rawName < b.rawName ? -1 : 1));
}

// The marker class of one tree under the current lens, and the key's rows for that lens: [class, words].
function lensPaint(lens) {
  const labels = map.labels;
  if (lens.id === 'support') {
    return {
      classOf: (tree) => 'cat-' + tree.speciesCategory,
      rows: map.view.speciesBreakdown.categories.map((c) => ['cat-' + c.category, labels.speciesCategories[c.category] + ' (' + c.totalTrees + ')']),
    };
  }
  const missing = ['lens-none', labels.notRecorded];
  if (lens.id === 'species') {
    const named = speciesRows();
    const classes = new Map(named.map((row, i) => [row.rawName, i < NAMED_SPECIES ? 'lens-s' + i : 'lens-other']));
    const rows = named.slice(0, NAMED_SPECIES).map((row, i) => ['lens-s' + i, row.rawName + ' (' + row.totalTrees + ')']);
    if (named.length > NAMED_SPECIES) rows.push(['lens-other', 'Other species']);
    return { classOf: (tree) => (recorded(tree.speciesName) && classes.get(tree.speciesRawName)) || 'lens-none', rows: [...rows, missing] };
  }
  if (lens.id === 'status') {
    return {
      classOf: (tree) => (tree.vitalStatus.value === 'Alive' ? 'lens-alive' : tree.vitalStatus.value === 'Dead' ? 'lens-dead' : 'lens-none'),
      rows: [['lens-alive', labels.vitalStatus.Alive], ['lens-dead dead', labels.vitalStatus.Dead], missing],
    };
  }
  const last = lens.bands.length;
  return {
    classOf: (tree) => {
      if (!recorded(tree[lens.field])) return 'lens-none';
      const band = lens.bands.findIndex((limit) => tree[lens.field].value < limit);
      return 'lens-b' + (band === -1 ? last : band);
    },
    rows: [
      ...lens.bands.map((limit, i) => ['lens-b' + i, i === 0 ? 'Under ' + limit + ' ' + lens.unit : lens.bands[i - 1] + ' to under ' + limit + ' ' + lens.unit]),
      ['lens-b' + last, lens.bands[last - 1] + ' ' + lens.unit + ' and over'], missing],
  };
}

function lensById(id) {
  return LENSES.find((lens) => lens.id === id);
}

function isEstimated(tree, lens) {
  return lens.field !== null && tree[lens.field].provenance === 'Inferred';
}

function paintLens() {
  const lens = lensById(map.lens);
  const { classOf, rows } = lensPaint(lens);
  let anyEstimated = false;
  let anyDead = false;
  for (const [id, node] of map.nodes) {
    const tree = map.trees.get(id);
    const estimated = isEstimated(tree, lens);
    const dead = tree.vitalStatus.value === 'Dead';
    anyEstimated = anyEstimated || estimated;
    anyDead = anyDead || dead;
    node.setAttribute('class', 'insp-tree ' + classOf(tree) + (dead ? ' dead' : '') + (estimated ? ' estimated' : '') +
      (id === map.selectedTreeId ? ' selected' : ''));
  }
  for (const button of byId('inspection-lenses').children) button.setAttribute('aria-pressed', String(button.dataset.surveyLens === map.lens));
  byId('inspection-map').setAttribute('data-lens', map.lens);
  const item = (swatch, text) => el('li', null, el('span', { class: 'insp-swatch ' + swatch, 'aria-hidden': 'true' }), text);
  byId('inspection-legend').replaceChildren(...rows.map(([swatch, text]) => item(swatch, text)),
    ...(anyDead && lens.id !== 'status' ? [item('dead', 'Hollow marker: recorded as dead')] : []),
    ...(anyEstimated ? [item('estimated', 'Dashed outline: estimated, not measured')] : []),
    el('li', null, 'Markers show where trees stand, not how wide their crowns are.'));
}

function renderLensButtons() {
  byId('inspection-lenses').replaceChildren(...LENSES.map((lens) => {
    const available = lensAvailable(lens);
    return el('button', { type: 'button', class: 'small survey-lens', 'data-survey-lens': lens.id, 'aria-pressed': 'false',
      disabled: !available, title: available ? null : 'Not recorded in this survey' }, lens.label);
  }));
}

// ---- framing, moving and zooming ------------------------------------------------------------------------------------------

function panelSize() {
  const box = byId('inspection-map').getBoundingClientRect();
  return { width: box.width || 600, height: box.height || 400 };
}

function metresPerPixel() {
  const size = panelSize();
  return Math.max(map.fit.width / size.width, map.fit.height / size.height) / map.zoom;
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function showView() {
  const node = byId('inspection-map');
  const size = panelSize();
  const scale = metresPerPixel();
  // The centre stays over the plot, so the trees can never be dragged out of reach.
  map.centre.x = clamp(map.centre.x, map.fit.x, map.fit.x + map.fit.width);
  map.centre.y = clamp(map.centre.y, map.fit.y, map.fit.y + map.fit.height);
  const width = size.width * scale, height = size.height * scale;
  const left = map.centre.x - width / 2, top = map.centre.y - height / 2;
  node.setAttribute('viewBox', [left, top, width, height].map(coord).join(' '));
  // Markers keep their size on screen, so zooming in pulls crowded trees apart.
  const base = map.nodes.size <= 100 ? 7 : map.nodes.size <= 800 ? 4.5 : 3;
  map.markerRadius = Math.min(10, base * Math.sqrt(map.zoom)) * scale;
  node.style.setProperty('--insp-marker', coord(map.markerRadius) + 'px');
  drawGrid(left, top, width, height, scale);
  byId('inspection-zoom-level').textContent = Math.round(map.zoom * 100) + '%';
  byId('inspection-zoom-out').disabled = map.zoom <= 1;
  byId('inspection-zoom-in').disabled = map.zoom >= map.maxZoom;
  byId('inspection-zoom-all').disabled = false;
}

// The smallest round step (1, 2 or 5 times a power of ten) that is at least this many metres.
function roundStep(metres) {
  const power = 10 ** Math.floor(Math.log10(metres));
  return power * ([1, 2, 5].find((n) => n * power >= metres) || 10);
}

function gridValues(from, length, step) {
  const first = Math.ceil(from / step);
  const count = Math.min(MAX_GRID_LINES, Math.floor((from + length) / step) - first + 1);
  return Array.from({ length: Math.max(0, count || 0) }, (_, i) => (first + i) * step);
}

function drawGrid(left, top, width, height, scale) {
  const step = roundStep(70 * scale);
  const font = 12 * scale;
  const nodes = [];
  for (const x of gridValues(left, width, step)) {
    nodes.push(svg('line', { class: 'insp-grid', x1: coord(x), y1: coord(top), x2: coord(x), y2: coord(top + height) }));
    nodes.push(svg('text', { class: 'insp-grid-label', x: coord(x + font * 0.3), y: coord(top + height - font * 0.5), 'font-size': coord(font) }, coord(x)));
  }
  for (const y of gridValues(top, height, step)) {
    nodes.push(svg('line', { class: 'insp-grid', x1: coord(left), y1: coord(y), x2: coord(left + width), y2: coord(y) }));
    // The bottom row belongs to the east values, so a north value never lands on top of one.
    if (y < top + height - font * 2.2 && y > top + font * 2.6) {
      nodes.push(svg('text', { class: 'insp-grid-label', x: coord(left + font * 0.4), y: coord(y - font * 0.3), 'font-size': coord(font) }, coord(-y)));
    }
  }
  nodes.push(svg('text', { class: 'insp-axis-label', x: coord(left + font * 0.5), y: coord(top + font * 1.4), 'font-size': coord(font * 1.05) }, '↑ Y north (m)   X east (m) →'));
  map.gridLayer.replaceChildren(...nodes);
}

/** Zooms by a factor. The point under the pointer (client pixels) stays still; without one, the middle does. */
function zoomBy(factor, client) {
  if (!map) return;
  const before = metresPerPixel();
  const box = byId('inspection-map').getBoundingClientRect();
  const dx = client ? client.x - (box.left + box.width / 2) : 0;
  const dy = client ? client.y - (box.top + box.height / 2) : 0;
  map.zoom = clamp(map.zoom * factor, 1, map.maxZoom);
  const after = metresPerPixel();
  map.centre.x += dx * (before - after);
  map.centre.y += dy * (before - after);
  showView();
}

function panBy(dxPixels, dyPixels) {
  if (!map) return;
  const scale = metresPerPixel();
  map.centre.x += dxPixels * scale;
  map.centre.y += dyPixels * scale;
  showView();
}

function showWholePlot() {
  if (!map) return;
  map.zoom = 1;
  map.centre = { x: map.fit.x + map.fit.width / 2, y: map.fit.y + map.fit.height / 2 };
  showView();
}

function bringIntoView(treeId) {
  const tree = map.trees.get(treeId);
  if (!tree || !map.nodes.has(treeId)) return;
  const size = panelSize();
  const scale = metresPerPixel();
  const { xM, yM } = tree.positionLocalM.value;
  // Never more than half the border around the plot, or on a low panel a tree at the plot's edge would move the whole-plot view.
  const margin = Math.min(24 * scale, map.pad / 2);
  if (Math.abs(xM - map.centre.x) < size.width * scale / 2 - margin && Math.abs(-yM - map.centre.y) < size.height * scale / 2 - margin) return;
  map.centre = { x: xM, y: -yM };
  showView();
}

// ---- drawing --------------------------------------------------------------------------------------------------------------

/**
 * Draws a survey from scratch and shows the whole plot. preferredLenses: the first one with recorded values is chosen.
 * Returns 'drawn', 'spread-out' when the trees are so far apart that they look crowded at first, or 'not-drawn' when the
 * positions cannot be put on one map; the map is then left empty and the caller says so.
 */
export function drawSurveyMap(view, labels, selectedTreeId, preferredLenses) {
  const all = view.observedYear0.trees;
  const plotted = all.filter((tree) => tree.positionLocalM.value !== null);
  const boundary = view.observedYear0.boundary;
  const points = plotted.map((tree) => tree.positionLocalM.value).concat(boundary.observed ? boundary.verticesLocalM : []);
  let minX = 0, maxX = 10, minY = 0, maxY = 10;
  if (points.length > 0) {
    minX = minY = Infinity;
    maxX = maxY = -Infinity;
    for (const p of points) {
      minX = Math.min(minX, p.xM); maxX = Math.max(maxX, p.xM);
      minY = Math.min(minY, p.yM); maxY = Math.max(maxY, p.yM);
    }
  }
  const span = Math.max(maxX - minX, maxY - minY);
  if (!(span <= MAX_SPAN_M)) { clearSurveyMap(); return 'not-drawn'; } // written so that "not a number" also lands here
  const pad = Math.max(span, 10) * 0.1;
  map = {
    view, labels, selectedTreeId, pad, zoom: 1, maxZoom: Math.max(MAX_ZOOM, span / CLOSE_VIEW_M),
    trees: new Map(all.map((tree) => [tree.sourceTreeId, tree])),
    // Screen y grows downwards and survey Y runs north, so the map is drawn with y = -Y.
    fit: { x: minX - pad, y: -(maxY + pad), width: maxX - minX + 2 * pad, height: maxY - minY + 2 * pad },
    centre: { x: (minX + maxX) / 2, y: -(minY + maxY) / 2 },
    nodes: new Map(),
    gridLayer: svg('g', { 'aria-hidden': 'true' }),
    ring: svg('circle', { class: 'insp-select-ring', cx: 0, cy: 0, r: 0 }),
  };
  const treeLayer = svg('g', null);
  // With hundreds of trees, one Tab stop per tree would trap keyboard players; the tree list beside the map reaches every tree.
  const everyTreeIsTabStop = plotted.length <= 100;
  for (const tree of plotted) {
    const p = tree.positionLocalM.value;
    const species = tree.speciesName.value || labels.notRecorded;
    const node = svg('g', {
      class: 'insp-tree', 'data-insp-tree': tree.sourceTreeId, tabindex: everyTreeIsTabStop ? '0' : '-1', role: 'button',
      'data-focus-key': 'insp-map:' + tree.sourceTreeId,
      'aria-label': 'Surveyed tree ' + tree.sourceTreeId + ', ' + species + ', ' +
        (tree.vitalStatus.value ? labels.vitalStatus[tree.vitalStatus.value] : labels.notRecorded),
      'aria-pressed': 'false',
    });
    node.append(svg('circle', { class: 'insp-marker', cx: coord(p.xM), cy: coord(-p.yM), r: 1 }), svg('title', null, tree.sourceTreeId + ' · ' + species));
    map.nodes.set(tree.sourceTreeId, node);
    treeLayer.append(node);
  }
  map.everyTreeIsTabStop = everyTreeIsTabStop;
  byId('inspection-map').replaceChildren(map.gridLayer,
    ...(boundary.observed && boundary.verticesLocalM.length >= 3
      ? [svg('polygon', { class: 'insp-boundary', points: boundary.verticesLocalM.map((p) => coord(p.xM) + ',' + coord(-p.yM)).join(' ') })] : []),
    map.ring, treeLayer);
  renderLensButtons();
  map.lens = preferredLenses.find((id) => lensAvailable(lensById(id))) || 'support';
  paintLens();
  showView();
  selectOnSurveyMap(selectedTreeId);
  return map.maxZoom > MAX_ZOOM ? 'spread-out' : 'drawn';
}

/** Moves the selection ring without redrawing the other trees. */
export function selectOnSurveyMap(treeId) {
  if (!map) return;
  const old = map.nodes.get(map.selectedTreeId);
  if (old) {
    old.classList.remove('selected');
    old.setAttribute('aria-pressed', 'false');
    if (!map.everyTreeIsTabStop) old.setAttribute('tabindex', '-1');
  }
  map.selectedTreeId = treeId;
  const node = map.nodes.get(treeId);
  map.ring.toggleAttribute('hidden', !node);
  map.ring.setAttribute('visibility', node ? 'visible' : 'hidden');
  if (!node) return;
  node.classList.add('selected');
  node.setAttribute('aria-pressed', 'true');
  node.setAttribute('tabindex', '0');
  const p = map.trees.get(treeId).positionLocalM.value;
  map.ring.setAttribute('cx', coord(p.xM));
  map.ring.setAttribute('cy', coord(-p.yM));
  bringIntoView(treeId);
}

export function clearSurveyMap() {
  map = null;
  for (const id of ['inspection-map', 'inspection-lenses', 'inspection-legend', 'inspection-zoom-level']) byId(id).replaceChildren();
  for (const id of ['inspection-zoom-in', 'inspection-zoom-out', 'inspection-zoom-all']) byId(id).disabled = true;
}

export function wireSurveyMap() {
  const node = byId('inspection-map');
  byId('inspection-zoom-in').addEventListener('click', () => zoomBy(ZOOM_STEP));
  byId('inspection-zoom-out').addEventListener('click', () => zoomBy(1 / ZOOM_STEP));
  byId('inspection-zoom-all').addEventListener('click', showWholePlot);
  byId('inspection-lenses').addEventListener('click', (event) => {
    const button = event.target.closest('[data-survey-lens]');
    if (!button || !map) return;
    map.lens = button.dataset.surveyLens;
    paintLens();
  });
  node.addEventListener('wheel', (event) => {
    if (!map) return;
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? 1.2 : 1 / 1.2, { x: event.clientX, y: event.clientY });
  }, { passive: false });

  let drag = null;
  let dragged = false;
  node.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.button === 0 && map) drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  node.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < DRAG_START_PX) return;
    if (!dragged) { dragged = true; node.setPointerCapture(drag.id); node.classList.add('dragging'); }
    drag.x = event.clientX;
    drag.y = event.clientY;
    panBy(-dx, -dy);
  });
  const endDrag = () => { drag = null; node.classList.remove('dragging'); };
  node.addEventListener('pointerup', endDrag);
  node.addEventListener('pointercancel', endDrag);
  // Letting go after a drag also makes a click; it must not select the tree that happens to be under the pointer.
  node.addEventListener('click', (event) => { if (dragged) { dragged = false; event.stopImmediatePropagation(); } }, { capture: true });

  node.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const act = {
      '+': () => zoomBy(ZOOM_STEP), '=': () => zoomBy(ZOOM_STEP), '-': () => zoomBy(1 / ZOOM_STEP), '0': showWholePlot,
      ArrowLeft: () => panBy(-60, 0), ArrowRight: () => panBy(60, 0), ArrowUp: () => panBy(0, -60), ArrowDown: () => panBy(0, 60),
    }[event.key];
    if (!act) return;
    event.preventDefault();
    act();
  });
  node.addEventListener('focusin', (event) => {
    const tree = event.target.closest('[data-insp-tree]');
    // Only for Tab: a mouse press also focuses the tree, and the map must not jump under the pointer.
    if (map && tree && tree.matches(':focus-visible')) bringIntoView(tree.getAttribute('data-insp-tree'));
  });
  new ResizeObserver(() => { if (map && node.getClientRects().length > 0) showView(); }).observe(node);
}
