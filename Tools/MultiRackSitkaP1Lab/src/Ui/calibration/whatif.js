// What-If panel: four sliders bound to real engine calibration values. The server sends every range, step, live value,
// label and unit, validates every value and re-runs the production rules; this file only draws the sliders, waits for the
// owner to pause (debounce) and ignores any reply that is older than the newest request. No forestry rule is computed here.

import { api } from './api.js';
import { byId, el, clear } from './dom.js';
import { treeChips } from './inspector.js';

const DEBOUNCE_MS = 220;

// One random token per page load: the server ignores an older sequence number from the same page.
const client = 'page-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
let seq = 0;
let timer = null;
let built = '';
// stateCall is the page's shared "newest request" check (main.js): it answers null when a newer slider, stand switch,
// mark or reset request was sent after this one.
let handlers = { onState: () => {}, onError: () => {}, onPick: () => {}, stateCall: (request) => request() };

function sliderInputs() {
  return [...document.querySelectorAll('#whatif-sliders input[type="range"]')];
}

function currentValues() {
  const values = {};
  for (const input of sliderInputs()) values[input.dataset.key] = Number(input.value);
  return values;
}

// Shown while dragging, before the server answers: the raw slider number and its unit (no rule is applied).
function rawText(input) {
  const unit = input.dataset.unit;
  const value = Number(input.value);
  return unit === '%' ? 'top ' + value + '%' : unit === 'trees' ? value + (value === 1 ? ' tree' : ' trees') : value.toFixed(1) + ' m';
}

async function send(values) {
  const mine = ++seq;
  byId('panel-whatif').setAttribute('data-busy', 'true');
  try {
    const state = await handlers.stateCall(() => api.tuning(values, client, mine));
    if (!state || mine !== seq || state.stale) return; // a newer request is on its way or already applied
    await handlers.onState(state, mine);
  } catch (error) {
    if (mine === seq) handlers.onError(error);
  } finally {
    if (mine === seq) byId('panel-whatif').removeAttribute('data-busy');
  }
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void send(currentValues());
  }, DEBOUNCE_MS);
}

export function initWhatIf(next) {
  handlers = { ...handlers, ...next };
  byId('whatif-reset').addEventListener('click', () => {
    if (timer) clearTimeout(timer);
    timer = null;
    void send({});
  });
}

/** The newest request number sent (for tests and the page's own bookkeeping). */
export function whatIfSeq() {
  return seq;
}

function buildSliders(tuning) {
  const host = clear(byId('whatif-sliders'));
  for (const s of tuning.sliders) {
    const id = 'whatif-' + s.key;
    const input = el('input', {
      type: 'range', id, min: String(s.min), max: String(s.max), step: String(s.step), value: String(s.value),
      'data-key': s.key, 'data-unit': s.unit, 'data-live': String(s.live),
      'aria-describedby': id + '-effect',
    });
    input.addEventListener('input', () => {
      byId(id + '-value').textContent = rawText(input);
      schedule();
    });
    // Compact: label, value and live value on one line, the slider below; the effect text is the tooltip (and is read out).
    host.append(el('div', { className: 'slider', 'data-slider': s.key, title: s.effect + ' (binds to ' + s.binds + ')' },
      el('div', { className: 'slider-top' },
        el('label', { className: 'slider-label', for: id, text: s.label }),
        el('output', { className: 'slider-value', id: id + '-value', for: id, text: s.valueText })),
      el('div', { className: 'slider-row' }, input,
        el('span', { className: 'slider-live muted', id: id + '-live', text: 'Live rule: ' + s.liveText })),
      el('span', { className: 'sr-only', id: id + '-effect', text: s.effect })));
  }
}

/** Draws the panel for a state payload (sliders keep the owner's position while a drag is still pending). */
export function renderWhatIf(state) {
  const t = state.tuning;
  const signature = t.sliders.map((s) => s.key + s.min + s.max + s.step).join('|');
  if (signature !== built) {
    buildSliders(t);
    built = signature;
  }
  if (!timer) {
    for (const s of t.sliders) {
      const input = byId('whatif-' + s.key);
      input.value = String(s.value);
      byId('whatif-' + s.key + '-value').textContent = s.valueText;
      input.closest('.slider').classList.toggle('moved', s.moved);
    }
  }
  byId('whatif-reset').disabled = !t.active;
  const pill = byId('whatif-state');
  pill.classList.toggle('active', t.active);
  pill.textContent = t.active ? 'What-If rules (' + t.movedTexts.length + ' moved)' : 'Live rules';
  const sandbox = byId('sandbox-banner');
  sandbox.hidden = !t.active;
  sandbox.textContent = t.banner;
  byId('whatif-extend-note').textContent = t.extendNote;

  const vs = state.vsLive;
  const summary = clear(byId('whatif-vs'));
  if (!vs.active) return;
  summary.append(el('h3', { text: 'Against the live rules' }), el('div', { className: 'chips', id: 'whatif-vs-headline' },
    el('span', { className: 'chip', text: 'Crop candidates ' + vs.cropCandidatesLive + ' → ' + vs.cropCandidatesWhatIf }),
    el('span', { className: 'chip', text: 'Habitat ' + vs.habitatCandidatesLive + ' → ' + vs.habitatCandidatesWhatIf })));
  summary.append(vs.entries.length > 0 ? treeChips(vs.entries, handlers.onPick) : el('p', { className: 'muted', text: 'The same trees are suggested.' }));
}
