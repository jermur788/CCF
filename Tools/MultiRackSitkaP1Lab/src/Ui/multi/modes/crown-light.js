// Display the two engine readings for the same ground cells. The local selection
// is independent of the Tree panel, its competitor checkboxes and the Fell draft.
import { currentFence, readOnlyPost } from '../api.js';
import { el, fixed, svg } from '../dom.js';
import { areaOfTree, byId, groundCell, rackName, rootKey, treeLabel } from '../store.js';

// Fixed colour stops stretch the dark end of the modelled index. Keep the same
// scale across trees and fields so a small gain never looks like open ground.
const stops = [0, .001, .01, .05, .1, 1];
const palette = ['#142341', '#235985', '#22b8b2', '#f4c550', '#ffec9f', '#fffffa'];
export function lightColour(value) {
  const i = stops.findIndex(v => v >= value);
  if (i <= 0) return i === 0 ? palette[0] : palette[palette.length - 1];
  const f = (value - stops[i - 1]) / (stops[i] - stops[i - 1]);
  const rgb = i => palette[i].slice(1).match(/../g).map(s => parseInt(s, 16));
  const a = rgb(i - 1);
  return '#' + rgb(i).map((b, j) => Math.round(a[j] + f * (b - a[j])).toString(16).padStart(2, '0')).join('');
}

const points = cell => cell.polygon.map(p => p.xm + ',' + -p.zm).join(' ');
const keyOf = cell => [cell.areaId, cell.column, cell.row].join('/');
const reading = value => value > 0 && value < .0001 ? '<0.0001' : fixed(value, 4);
const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));

export function createCrownLight(options, update, candidates) {
  const bar = byId('crop-inspect-bar'), toggle = byId('si-study');
  const controls = byId('study-controls'), selectBox = byId('study-tree');
  const panel = byId('study-panel'), plan = byId('study-plan');
  const key = byId('study-key'), detail = byId('study-detail');
  const zoom = byId('study-zoom'), hint = byId('study-hint');
  let full = false;
  let active = false, model = null, trees = [], subject = null, field = 'gain';
  let request = 0, root = null, labels = null, pinned = null, patch = null;

  function show(on) {
    active = on;
    pressed(toggle, on);
    panel.hidden = controls.hidden = !on;
    bar.toggleAttribute('data-study', on);
    if (!on) {
      request++;
      subject = patch = pinned = options.study = null;
    }
  }

  function listTrees() {
    labels = candidates();
    const ranks = new Map(model.competitors.map(c => [c.treeId, c.rank]));
    selectBox.replaceChildren(...trees.map(t => {
      const id = t.treeId;
      const role = t === model.crop ? 'F' : ranks.get(id);
      const mark = t.isCrop ? 'Crop tree' : t.isHabitat ? 'Habitat tree' :
        labels?.crop.some(c => c.treeId === id) ? 'Crop candidate' :
        labels?.habitat.some(c => c.treeId === id) ? 'Habitat candidate' : '';
      return el('option', { value: id }, [role, treeLabel(id), t.speciesLabel, mark].filter(Boolean).join(' · '));
    }));
    selectBox.value = subject.treeId;
  }

  function sync(next) {
    toggle.hidden = options.mode === 'current';
    if (toggle.hidden) show(false);
    const moved = model?.crop.treeId !== next.crop.treeId;
    model = next;
    if (!active) return;
    trees = [model.crop, ...model.competitors.map(c => c.tree), ...model.neighbours];
    const t = !moved && trees.find(t => t.treeId === subject?.treeId) || model.crop;
    const changed = t.treeId !== subject?.treeId || root !== rootKey();
    subject = t;
    listTrees();
    if (changed) read();
    else draw();
  }

  function select(id) {
    const t = trees.find(t => t.treeId === id);
    if (!active || !t || (t === subject && patch)) return;
    subject = t;
    selectBox.value = id;
    read();
    update();
  }

  async function read() {
    const token = ++request;
    root = rootKey();
    patch = null;
    draw();
    const treeId = subject.treeId;
    const result = await readOnlyPost('api/multi/tree/crown-light',
      { fence: currentFence(), areaId: areaOfTree(treeId)?.areaId, treeId });
    if (token !== request || root !== rootKey()) return;
    const data = result.kind === 'ok' && result.payload;
    // Use the rack's actual clipped ground polygons, including at the stand edge.
    const cells = data && data.treeId === treeId && data.cells.flatMap(c => {
      const polygon = groundCell(c.areaId, c.column, c.row)?.polygon;
      return polygon?.length >= 3 ? [{ ...c, polygon }] : [];
    });
    if (!cells?.length) {
      const retry = el('button', { type: 'button' }, 'Retry');
      retry.addEventListener('click', read);
      detail.replaceChildren('No ground readings available. ', retry);
      return;
    }
    if (!cells.some(c => keyOf(c) === pinned)) pinned = null;
    patch = { cells, step: data.patchCellM, peak: cells.reduce((a, b) => b.gain > a.gain ? b : a) };
    draw();
    update();
  }

  function highlight(cell) {
    const border = byId('study-sample');
    if (!border) return;
    border.setAttribute('points', points(cell));
    hint.textContent = pinned ? 'Reclick to unpin' : 'Click to pin a cell';
    const at = rackName(cell.areaId) + ' · ' + cell.column + ', ' + cell.row;
    detail.replaceChildren(el('div', { class: 'study-heading' }, pinned ? 'Pinned · ' + at : cell.gain > 0 ? 'Peak gain · ' + at : 'No gain · ' + at,
      el('strong', null, (cell.gain > 0 ? '+' : '') + reading(cell.gain))),
      el('div', null, 'Now ', el('b', null, reading(cell.now)), ' → Without ', el('b', null, reading(cell.without))));
    options.study.sample = cell;
  }

  function draw() {
    const space = field === 'space', t = subject;
    const cells = (patch?.cells || []).map(c => ({ ...c, lightIndex: c.now,
      colour: space ? '#253a3a' : lightColour(c[field]), opacity: .94 }));
    options.study = { field, treeId: t.treeId, cells: space ? [] : cells };
    for (const b of controls.querySelectorAll('button')) pressed(b, b.dataset.field === field);
    byId('study-label').textContent = treeLabel(t.treeId) + ' · ' + t.speciesLabel;
    byId('study-size').textContent = 'Radius ' + fixed(t.radiusM, 2) + ' m · Height ' + fixed(t.heightM, 1) + ' m';
    hint.textContent = '';
    plan.replaceChildren();
    key.replaceChildren();
    detail.textContent = 'Reading forest floor…';
    if (!patch) return;

    framePlan();
    for (const [i, c] of cells.entries()) {
      plan.append(svg('polygon', { points: points(c), fill: c.colour, 'data-cell': i,
        stroke: '#081621', 'stroke-width': .07 }));
    }
    // A footprint is the recorded horizontal radius. Overlap in plan says
    // nothing about whether two crowns actually meet at the same height.
    const disk = (tree, attrs) => svg('circle', { cx: tree.xM, cy: -tree.zM, r: tree.radiusM, ...attrs });
    if (space) {
      for (const other of trees) if (other !== t) {
        plan.append(disk(other, { fill: '#80d4f4', 'fill-opacity': .32 }));
      }
    }
    const rim = { fill: space ? '#ffd765' : 'none', 'fill-opacity': .54 };
    plan.append(disk(t, { ...rim, stroke: '#122223', 'stroke-width': .48 }),
      disk(t, { fill: 'none', stroke: '#ffda72', 'stroke-width': .25 }));
    for (const tree of trees) {
      const dot = disk(tree, { r: space ? .4 : .22, fill: tree === t ? '#ffdb71' : '#f5ffff',
        stroke: '#112523', 'stroke-width': .12, 'data-stem': space ? tree.treeId : null });
      if (space) dot.append(svg('title', null, treeLabel(tree.treeId) + ' · ' + tree.speciesLabel));
      plan.append(dot);
    }
    if (space) {
      hint.textContent = 'Click a stem dot';
      key.textContent = 'Gold · Selected footprint';
      detail.replaceChildren('Blue · Other local crowns', el('div', null, 'Overlaps are viewed from above.'));
    } else {
      plan.append(svg('polygon', { id: 'study-sample', fill: 'none', stroke: 'white', 'stroke-width': .24 }));
      const scale = el('div', { class: 'study-scale' });
      scale.style.background = 'linear-gradient(to right,' + palette.join(',') + ')';
      key.replaceChildren(el('div', { class: 'study-heading' }, el('span', null, field === 'gain' ? 'Modelled gain' : 'Modelled light'),
        el('span', null, patch.step + ' m cells')), scale, el('div', { class: 'study-ticks' }, ...stops.map(v => el('span', null, String(v)))));
      highlight(cells.find(c => keyOf(c) === pinned) || patch.peak);
    }
  }

  // The close view fits the selected footprint and the pinned ground cell.
  // Expanding the plan leaves the 3D camera and selected cell untouched.
  function framePlan() {
    const t = subject, r = full ? t.radiusM : Math.max(6, t.radiusM + 1);
    const cells = full ? patch.cells : patch.cells.filter(c => keyOf(c) === pinned);
    const vertices = cells.flatMap(c => c.polygon);
    const xs = vertices.map(p => p.xm), ys = vertices.map(p => -p.zm);
    const left = Math.min(t.xM - r, ...xs), top = Math.min(-t.zM - r, ...ys);
    const w = Math.max(t.xM + r, ...xs) - left, h = Math.max(-t.zM + r, ...ys) - top;
    plan.setAttribute('viewBox', [left - .5, top - .5, w + 1, h + 1].join(' '));
  }

  function sample(cell) {
    if (!cell || !patch || field === 'space') return;
    pinned = keyOf(cell) === pinned ? null : keyOf(cell);
    highlight(pinned ? cell : patch.peak);
    framePlan();
    update();
  }

  zoom.addEventListener('click', () => {
    full = !full;
    zoom.textContent = full ? 'Close-up' : 'All cells';
    if (patch) framePlan();
  });
  plan.addEventListener('click', event => {
    if (event.target.dataset.stem) select(event.target.dataset.stem);
    if (field !== 'space') sample(patch?.cells[event.target.dataset.cell]);
  });
  plan.addEventListener('keydown', event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    const c = options.study?.sample;
    if (!step || !c) return;
    event.preventDefault();
    event.stopPropagation();
    sample(patch.cells.find(v => v.column === c.column + step[0] && v.row === c.row + step[1]));
  });
  selectBox.addEventListener('change', () => select(selectBox.value));
  toggle.addEventListener('click', () => {
    show(!active);
    sync(model);
    update();
  });
  controls.addEventListener('click', event => {
    if (!event.target.dataset.field) return;
    field = event.target.dataset.field;
    draw();
    update();
  });
  return { sync, select, sample, enable: () => show(true), close: () => show(false),
    refresh() {
      if (!active) return;
      if (root !== rootKey()) {
        read();
        update();
      }
      if (labels !== candidates()) listTrees();
    },
  };
}
