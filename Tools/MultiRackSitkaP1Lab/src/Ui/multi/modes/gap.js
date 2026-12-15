// Gap proposals are local to the current woodland and year. Only Queue writes to the Work Plan.
import { announce, call, currentFence } from '../api.js';
import { queuePlantPoint } from '../commands.js';
import { el, fixed, lightIndexText } from '../dom.js';
import { buildGapModel } from '../map/view25d/turntable.js';
import { showPane } from '../panels/work-plan.js';
import { areaName, byId, hooks, isPhase2, lightWord, pct, pct1, pendingPlantings, s4Area, speciesLabel, SPOT_PREVIEW_RADIUS_M, state } from '../store.js';
import { insidePolygon, setMapMode, setOverlay } from './interactive.js';

const pressed = (node, value) => node.setAttribute('aria-pressed', String(value));
const coords = p => 'X ' + fixed(p.xM, 2) + ' · Z ' + fixed(p.zM, 2) + ' m';
const stamp = () => JSON.stringify([state.view?.sessionId, state.view?.source]);
const locked = () => state.lock || state.batch || state.queueRunning || state.busy ||
  state.inspection || state.view?.approved || !isPhase2();

export function createGapInspection(renderer, { frame, insets, closeTree, focus, reducedMotion }) {
  const bar = byId('gap-bar');
  let active = false, centre = null, model = null, world = null;
  let drafts = [], nextId = 1, selected = null, moving = null, placing = false;
  let cellOutline = null, request = 0, sending = false, notice = '';
  const settings = { mode: 'E', low: true, eyeHeight: 6, rings: false, stumpHeightM: 1, stumps: false, radius: byId('gap-radius').valueAsNumber };

  function options() {
    const pending = pendingPlantings().filter(o => o.kind === 'Plant' && Number.isFinite(o.xm) && Number.isFinite(o.zm))
      .map(o => ({ pending: true, xM: o.xm, zM: o.zm, speciesId: o.speciesId }));
    return { ...settings, cellOutline, gap: centre, points: [...pending, ...drafts], selected, cropOverlay: state.candidateFilter.crop,
      spotRadius: SPOT_PREVIEW_RADIUS_M, spread: 1 };
  }

  async function read(point) {
    const token = ++request;
    const box = byId('gap-cell');
    const cell = s4Area(point.areaId)?.ground.find(c => insidePolygon(c.polygon, point.u, point.v));
    cellOutline = cell?.polygon;
    const title = el('div', null, (point.id ? '#' + point.id + ' · ' : '') + areaName(point.areaId) + ' · ' + coords(point));
    box.replaceChildren(title, cell ? 'Reading ground…' : 'No modelled cell at this point.');
    if (!cell) return;
    const outcome = await call('api/multi/cell', { fence: currentFence(), areaId: point.areaId, column: cell.column, row: cell.row });
    if (token !== request || !active) return;
    const c = outcome.kind === 'ok' && outcome.payload.cell;
    if (!c) {
      box.replaceChildren(title, 'Cell reading unavailable. Select the ground again to retry.');
      return;
    }
    const cover = v => v == null ? '—' : pct1(v);
    const cohorts = c.cohorts || [];
    box.replaceChildren(title,
      el('strong', null, lightWord(c.lightIndex) + ' · Light ' + lightIndexText(c.lightIndex) + ' · Canopy ' + pct(c.geometricCoveredFraction)),
      el('div', null, 'Bramble ' + cover(c.bramble) + ' · Bracken ' + cover(c.bracken)),
      el('div', null, 'Natural regeneration · ' + (cohorts.length ? cohorts.map(b => speciesLabel(b.species) + ' ' + fixed(b.heightM, 2) + ' m').join(', ') : 'None recorded')),
      el('div', { class: 'small-note' }, '2.5 m cell (' + c.column + ', ' + c.row + ')'));
  }

  function controls() {
    const choosing = !centre;
    byId('gap-range').hidden = choosing;
    for (const id of ['gap-views', 'gap-centre', 'gap-settings', 'gap-place', 'gap-read']) byId(id).hidden = choosing;
    byId('gap-height').hidden = settings.mode !== 'D';
    byId('gap-cut').hidden = !settings.stumps;
    for (const b of bar.querySelectorAll('[data-gap-view]')) pressed(b, b.dataset.gapView === settings.mode);
    for (const b of bar.querySelectorAll('[data-ground]')) pressed(b, b.dataset.ground === state.overlay);
    pressed(byId('gap-stumps'), settings.stumps);
    pressed(byId('gap-rings'), settings.rings);
    pressed(byId('gap-place'), placing && !moving);
    pressed(byId('gap-read'), !placing && !moving);
    byId('gap-help').textContent = choosing ? 'Click the forest floor to centre the gap.' :
      moving ? 'Click a new position for #' + moving + '.' :
      placing ? 'Click to add a draft sapling · V switches view' : 'Click to check a cell · V switches view';
    byId('plant-heading').textContent = choosing ? 'Choose a gap' : 'Gap planting';
    byId('gap-display').textContent = settings.stumps ? 'Stumps are a visual aid. Felling orders are unchanged.' :
      settings.mode === 'D' ? 'Foreground leaves are hidden for visibility.' : 'Branches shown without foliage.';
    byId('gap-display').hidden = choosing;
    byId('plant-coords').hidden = true;
    byId('gap-cell').hidden = choosing;
    byId('gap-list').replaceChildren(...drafts.map(p => {
      const row = el('div', null);
      const button = (text, action, title) => {
        const b = el('button', { type: 'button', title, disabled: sending }, text);
        b.addEventListener('click', action);
        row.append(b);
        return b;
      };
      const label = (p.uncertain ? 'Check ' : '') + '#' + p.id + ' ' + speciesLabel(p.speciesId) + (p.shelter ? ' + shelter' : '') + (p.spot ? ' + clear' : '');
      pressed(button(label, () => { selected = p.id; moving = null; read(p); update(); }, coords(p)), selected === p.id);
      if (!p.uncertain) button(moving === p.id ? 'Cancel' : 'Move', () => {
        moving = moving === p.id ? null : p.id;
        selected = p.id;
        read(p);
        update();
      }, 'Move #' + p.id).disabled = choosing || sending;
      button('×', () => {
        drafts = drafts.filter(d => d !== p);
        moving = null;
        selected = null;
        if (centre) read(centre);
        update();
      }, 'Discard draft #' + p.id);
      return row;
    }));
    const queue = byId('gap-queue');
    queue.disabled = Boolean(choosing || sending || locked() || !drafts.length || moving || drafts.some(d => d.uncertain));
    queue.textContent = sending ? 'Queueing…' : 'Queue ' + (drafts.length || '') + ' to Work Plan';
    byId('plant-note').textContent = drafts.some(d => d.uncertain) ? 'Outcome uncertain. Re-read the Work Plan and discard the uncertain draft before continuing.' :
      state.view?.approved ? 'The plan is approved. Cancel approval before queueing.' :
      notice || 'Drafts stay in this tab until reload or woodland changes. The server checks each position when queued.';
  }

  function update(rebuild = false) {
    if (!active) return;
    controls();
    if (!centre) return;
    if (rebuild) model = buildGapModel(frame(), centre, settings.radius, settings.stumps);
    renderer.setInspectionPreview(model, options(), insets());
  }

  function resetCamera() {
    request++;
    cellOutline = null;
    if (model) renderer.closeCropInspection({ immediate: true });
    centre = model = selected = moving = null;
    placing = false;
  }

  function leave() {
    resetCamera();
    active = false;
    bar.hidden = true;
    byId('gap-detail').hidden = byId('gap-queue').hidden = true;
    byId('plant-coords').hidden = byId('plant-queue').hidden = false;
  }

  function inspect(point) {
    centre = point;
    model = buildGapModel(frame(), centre, settings.radius, settings.stumps);
    read(point);
    controls();
    const opened = renderer.openCropInspection({
      model, preview: options(), measureInsets: insets, viewInsets: insets(), reducedMotion: reducedMotion(), lightMode: 'off',
      onEnd() {
        if (centre !== point || !active) return;
        resetCamera();
        controls();
      },
    });
    if (!opened) {
      resetCamera();
      controls();
      announce('Gap Inspection could not open.');
      return;
    }
    focus();
  }

  function start(point) {
    if (state.inspection || state.lens !== 'regeneration') return;
    if (active) { showPane('tree'); return; }
    closeTree({ quiet: true });
    state.plantDraft = state.plantResult = null;
    active = true;
    world = stamp();
    bar.hidden = byId('gap-detail').hidden = byId('gap-queue').hidden = false;
    byId('plant-queue').hidden = true;
    if (state.mapMode !== 'plant') setMapMode('plant', false);
    else { showPane('tree'); hooks.renderAll(); }
    if (point) inspect(point);
    else focus();
  }

  function pick(point) {
    if (!centre) return inspect(point);
    if (sending) return;
    notice = '';
    if (moving) {
      const draft = drafts.find(p => p.id === moving);
      Object.assign(draft, point);
      point = draft;
      moving = null;
    } else if (placing) {
      point = { ...point, id: nextId++, speciesId: byId('plant-species').value,
        shelter: byId('plant-opt-shelter').checked, spot: byId('plant-opt-spot').checked };
      drafts.push(point);
    }
    selected = point.id || null;
    read(point);
    update();
  }

  async function queueAll() {
    if (!active || sending || locked() || byId('gap-queue').disabled) return;
    sending = true;
    const before = drafts.length;
    let stopped = '', confirmed = true;
    state.plantResult = null;
    controls();
    try {
      while (active && drafts.length && !locked() && world === stamp()) {
        const p = drafts[0];
        const result = await queuePlantPoint(p, p.speciesId, p.shelter, p.spot, { batch: true });
        confirmed = Boolean(result && !result.unconfirmed && !result.guard);
        const failure = result?.refused || result?.guard || result?.unconfirmed;
        if (failure) stopped = ' #' + p.id + ' · ' + failure.kind + ' · ' + (failure.message || 'Check the outcome in Work Plan.');
        if (drafts[0] !== p) break;
        if (result?.queued.length) drafts.shift();
        else if (!result || result.unconfirmed || result.guard?.status === 503) p.uncertain = true;
        if (!result?.queued.length || result.refused || result.guard || result.unconfirmed || result.unattempted.length) break;
      }
    } finally {
      sending = false;
      notice = (before - drafts.length) + ' of ' + before + ' planting orders queued.' + (stopped || ' Check Work Plan before approval.');
      announce(notice);
      if (confirmed && !state.lock) hooks.refreshReviewPreview();
      selected = null;
      if (centre) read(drafts[0] || centre);
      update();
    }
  }

  function sync() {
    if (world && world !== stamp()) {
      drafts = [];
      nextId = 1;
      notice = '';
      world = null;
      if (active) leave();
    }
    const allowed = state.lens === 'regeneration' && !state.inspection && isPhase2();
    if (active && (!allowed || state.mapMode !== 'plant')) leave();
    byId('mode-gap').hidden = !allowed;
    pressed(byId('mode-gap'), active);
    if (!active) return;
    pressed(byId('mode-plant'), false);
    update();
  }

  function changeView(mode) {
    settings.mode = mode;
    update();
  }

  byId('mode-gap').addEventListener('click', () => start());
  byId('mode-plant').addEventListener('click', () => {
    if (active) { leave(); hooks.renderAll(); }
  });
  byId('gap-close').addEventListener('click', () => setMapMode('tree', true));
  byId('gap-centre').addEventListener('click', () => { resetCamera(); controls(); focus(); });
  byId('gap-place').addEventListener('click', () => { placing = true; moving = null; controls(); focus(); });
  byId('gap-read').addEventListener('click', () => { placing = false; moving = null; controls(); focus(); });
  byId('gap-queue').addEventListener('click', queueAll);
  byId('gap-stumps').addEventListener('click', () => { settings.stumps = !settings.stumps; update(true); });
  byId('gap-rings').addEventListener('click', () => { settings.rings = !settings.rings; update(); });
  for (const b of bar.querySelectorAll('[data-ground]')) b.addEventListener('click', () =>
    setOverlay(state.overlay === b.dataset.ground ? 'off' : b.dataset.ground));
  for (const b of bar.querySelectorAll('[data-gap-view]')) b.addEventListener('click', () => changeView(b.dataset.gapView));
  byId('gap-radius').addEventListener('input', event => {
    settings.radius = event.target.valueAsNumber;
    event.target.nextElementSibling.value = settings.radius + ' m';
  });
  byId('gap-radius').addEventListener('change', () => update(true));
  for (const [id, key] of [['gap-eye', 'eyeHeight'], ['gap-stump', 'stumpHeightM']]) {
    const slider = byId(id);
    slider.addEventListener('input', () => {
      settings[key] = slider.valueAsNumber;
      slider.nextElementSibling.value = slider.value + ' m';
      update();
    });
  }
  return { start, pick, sync, get active() { return active; }, get open() { return Boolean(centre); },
    toggleView() { changeView(settings.mode === 'E' ? 'D' : 'E'); } };
}
