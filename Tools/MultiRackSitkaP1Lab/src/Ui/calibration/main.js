// Calibration Workbench page: wires the top bar, the map, the inspector and the chat to the server routes.

import { api } from './api.js';
import { byId, el, clear, setStatus } from './dom.js';
import { createMap, defaultLayers, LAYERS, keySwatch } from './map.js';
import {
  renderTree, renderTreeEmpty, renderCompare, renderCompareEmpty, renderExtend, renderLog, renderTags, deltaLines,
} from './inspector.js';
import { initChat, renderThread, renderLive } from './chat.js';
import { initWhatIf, renderWhatIf } from './whatif.js';

const ui = {
  mode: 'crop',
  layers: defaultLayers('crop'),
  state: null,
  selected: null,
  compareA: null, // the compared pair is kept apart from the selection, so selecting B later never compares B with itself
  compareB: null,
  picking: false,
  panel: 'tree',
  changed: [],
  explanation: null,
  comparison: null,
};

const map = createMap(byId('map'), { onPick: (treeId, shift) => void pick(treeId, shift) });

function fail(error) {
  setStatus(error && error.message ? error.message : String(error), true);
}

// One "newest request" check for every reply that replaces the whole page state (slider, stand switch, mark, Reset Stand,
// Reset to Live Rules): a reply is used only if no newer such request was sent after it. If requests overlapped, the page
// re-reads the server's state once the last one has answered, so the page and the server always end on the same state
// whatever order the requests reached the server in.
let ticket = 0;
let inFlight = 0;
let overlapped = false;

async function stateCall(request) {
  const mine = ++ticket;
  if (inFlight > 0) overlapped = true;
  inFlight++;
  try {
    const result = await request();
    return mine === ticket ? result : null;
  } finally {
    inFlight--;
    if (inFlight === 0 && overlapped) {
      overlapped = false;
      void resync();
    }
  }
}

async function resync() {
  try {
    const state = await stateCall(() => api.state());
    if (state) await applyState(state);
  } catch (error) {
    fail(error);
  }
}

function treeOf(id) {
  return ui.state ? ui.state.snapshot.trees.find((t) => t.treeId === id) || null : null;
}

// ------------------------------------------------------------------ rendering

function renderMap() {
  if (!ui.state) return;
  const vs = ui.state.vsLive;
  map.render(ui.state.snapshot, {
    layers: ui.layers, selected: ui.selected, compareB: ui.compareB, changed: ui.changed,
    whatIfIn: vs.entries.filter((e) => e.change === 'entered').map((e) => e.treeId),
    whatIfOut: vs.entries.filter((e) => e.change === 'left').map((e) => e.treeId),
  });
}

function renderKey() {
  const key = clear(byId('map-key'));
  for (const layer of LAYERS) {
    const button = el('button', {
      type: 'button', className: 'key-item', 'aria-pressed': String(Boolean(ui.layers[layer.key])), 'data-layer': layer.key,
      title: 'Show or hide ' + layer.label,
      onclick: () => {
        ui.layers[layer.key] = !ui.layers[layer.key];
        renderKey();
        renderMap();
      },
    }, keySwatch(layer.className), layer.label);
    key.append(el('li', null, button));
  }
}

// One swatch per species on the stand, with its living-stem count (the crown colours on the map).
function renderSpeciesKey() {
  const key = clear(byId('species-key'));
  const species = ui.state ? ui.state.snapshot.species || [] : [];
  key.append(el('li', { className: 'muted', text: 'Species:' }));
  for (const s of species) {
    key.append(el('li', { className: 'species-item', 'data-species': s.speciesId },
      el('span', { className: 'species-swatch', 'data-species': s.speciesId, 'aria-hidden': 'true' }),
      s.name + ' (' + s.livingCount + ')'));
  }
}

function renderToolbar() {
  const tree = treeOf(ui.selected);
  byId('toolbar-tree').textContent = tree ? tree.label : 'No tree selected';
  for (const button of document.querySelectorAll('[data-mark]')) {
    const action = button.getAttribute('data-mark');
    button.disabled = !tree || (action === 'clear' && !(tree.cropMark || tree.habitatMark || tree.pendingFell));
  }
  for (const button of document.querySelectorAll('[data-tag]')) button.disabled = !tree;
  byId('tag-note').disabled = !tree;
  const compare = byId('compare-with');
  compare.disabled = !tree;
  compare.setAttribute('aria-pressed', String(ui.picking));
  const hint = byId('map-hint');
  hint.textContent = ui.picking
    ? 'Click the tree to compare with ' + (tree ? tree.label : 'the selected tree') + ' (Esc to cancel).'
    : 'Click a tree to inspect it. Shift+Click a second tree to compare. Drag to pan, wheel to zoom.';
  hint.classList.toggle('picking', ui.picking);
}

function showPanel(name) {
  ui.panel = name;
  for (const tab of document.querySelectorAll('.inspector-tab')) {
    tab.setAttribute('aria-selected', String(tab.getAttribute('data-panel') === name));
  }
  for (const id of ['tree', 'compare', 'extend', 'log', 'tags', 'whatif']) byId('panel-' + id).hidden = id !== name;
  byId('whatif-toggle').setAttribute('aria-expanded', String(name === 'whatif'));
}

function renderTreePanel() {
  if (ui.explanation && ui.explanation.facts.treeId === ui.selected) renderTree(byId('panel-tree'), ui.explanation, ui.mode);
  else renderTreeEmpty(byId('panel-tree'));
}

function renderSidePanels() {
  const s = ui.state;
  renderExtend(byId('panel-extend'), s.extend, s.tuning.extendNote);
  renderLog(byId('panel-log'), s.log, s.latestDelta);
  renderTags(byId('panel-tags'), s.tags, (n) => void removeTag(n));
  renderLive(s.live);
}

function showBanner(delta) {
  byId('banner-title').textContent = 'What just changed: ' + delta.action;
  byId('banner-headline').textContent = delta.headline;
  const list = clear(byId('banner-entries'));
  const lines = deltaLines(delta);
  for (const line of lines.slice(0, 6)) list.append(el('li', { text: line }));
  if (lines.length > 6) list.append(el('li', { className: 'muted', text: '…and ' + (lines.length - 6) + ' more in the What changed tab.' }));
  if (lines.length === 0) list.append(el('li', { className: 'muted', text: 'No candidate entered or left any set.' }));
  byId('change-banner').hidden = false;
}

// ------------------------------------------------------------------ state

async function applyState(state) {
  const mine = ticket;
  ui.state = state;
  byId('stand-select').value = state.snapshot.standId;
  renderWhatIf(state);
  renderSpeciesKey();
  if (ui.selected && !treeOf(ui.selected)) ui.selected = null;
  if (!treeOf(ui.compareA) || !treeOf(ui.compareB)) ui.compareA = ui.compareB = null;
  renderMap();
  renderToolbar();
  renderSidePanels();
  // Refresh the open explanations so every gate reflects the stand after the change.
  // A newer state may arrive while these are read: it draws its own panels, so an older read stops here.
  if (ui.selected) {
    const explanation = await api.explain(ui.selected);
    if (mine !== ticket) return;
    ui.explanation = explanation;
  } else ui.explanation = null;
  renderTreePanel();
  if (ui.compareA && ui.compareB) {
    const comparison = await api.compare(ui.compareA, ui.compareB);
    if (mine !== ticket) return;
    ui.comparison = comparison;
    renderCompare(byId('panel-compare'), ui.comparison);
  } else if (!ui.comparison) renderCompareEmpty(byId('panel-compare'));
}

async function pick(treeId, shift) {
  try {
    if ((shift || ui.picking) && ui.selected && treeId !== ui.selected) {
      ui.picking = false;
      ui.compareA = ui.selected;
      ui.compareB = treeId;
      ui.comparison = await api.compare(ui.selected, treeId);
      renderCompare(byId('panel-compare'), ui.comparison);
      ui.state.live.compareLabel = ui.comparison.a.facts.label + ' vs ' + ui.comparison.b.facts.label;
      showPanel('compare');
      setStatus('Comparing ' + ui.state.live.compareLabel + '.');
    } else {
      ui.picking = false;
      ui.selected = treeId;
      ui.explanation = await api.explain(treeId);
      renderTreePanel();
      ui.state.live.selectedLabel = ui.explanation.facts.label;
      if (ui.panel !== 'tree' && ui.panel !== 'extend') showPanel('tree');
      setStatus('Inspecting ' + ui.explanation.facts.label + '.');
    }
    renderLive(ui.state.live);
    renderMap();
    renderToolbar();
  } catch (error) {
    fail(error);
  }
}

async function mark(action) {
  try {
    const result = await stateCall(() => api.mark(action, action === 'reset' ? undefined : ui.selected));
    if (!result) return; // a newer request replaced this one
    ui.changed = result.delta.entries.map((e) => e.treeId);
    await applyState(result.state);
    showBanner(result.delta); // after the map and panels show the new state
    setStatus(result.delta.action + '.');
  } catch (error) {
    fail(error);
  }
}

async function tag(kind) {
  if (!ui.selected) return;
  const note = byId('tag-note');
  try {
    const result = await api.tag(ui.selected, kind, note.value);
    ui.state.tags = result.tags;
    ui.state.live.tagCount = result.tags.length;
    note.value = '';
    renderTags(byId('panel-tags'), result.tags, (n) => void removeTag(n));
    renderLive(ui.state.live);
    const last = result.tags[result.tags.length - 1];
    setStatus('Tagged ' + last.label + ': ' + last.tagText + '.');
  } catch (error) {
    fail(error);
  }
}

async function removeTag(number) {
  try {
    const result = await api.removeTag(number);
    ui.state.tags = result.tags;
    ui.state.live.tagCount = result.tags.length;
    renderTags(byId('panel-tags'), result.tags, (n) => void removeTag(n));
    renderLive(ui.state.live);
    setStatus('Tag #' + number + ' removed.');
  } catch (error) {
    fail(error);
  }
}

function setMode(mode) {
  ui.mode = mode;
  ui.layers = defaultLayers(mode);
  for (const tab of document.querySelectorAll('.mode-tab')) {
    tab.setAttribute('aria-selected', String(tab.getAttribute('data-mode') === mode));
  }
  renderKey();
  renderMap();
  renderTreePanel();
  if (mode === 'extend') showPanel('extend');
  else if (ui.panel === 'extend') showPanel('tree');
}

// ------------------------------------------------------------------ casebook

function openCasebook() {
  const dialog = byId('casebook-dialog');
  byId('casebook-where').textContent = 'A new JSON file and a Markdown file will be written to ' + (ui.state ? ui.state.casebookFolder : 'the casebook folder') + '. Existing files are never overwritten.';
  dialog.returnValue = '';
  dialog.showModal();
}

async function saveCasebook() {
  const note = byId('casebook-note');
  try {
    const result = await api.casebook(note.value.trim());
    note.value = '';
    setStatus('Saved ' + result.jsonFile + ' and ' + result.markdownFile + ' in ' + result.displayFolder + '.');
  } catch (error) {
    fail(error);
  }
}

// ------------------------------------------------------------------ start

async function loadStands() {
  const select = clear(byId('stand-select'));
  const { stands } = await api.stands();
  for (const s of stands) select.append(el('option', { value: s.id, text: s.title, title: s.description }));
  const active = stands.find((s) => s.active);
  if (active) select.value = active.id;
}

function wire() {
  for (const tab of document.querySelectorAll('.mode-tab')) tab.addEventListener('click', () => setMode(tab.getAttribute('data-mode')));
  for (const tab of document.querySelectorAll('.inspector-tab')) tab.addEventListener('click', () => showPanel(tab.getAttribute('data-panel')));
  for (const button of document.querySelectorAll('[data-mark]')) button.addEventListener('click', () => void mark(button.getAttribute('data-mark')));
  for (const button of document.querySelectorAll('[data-tag]')) button.addEventListener('click', () => void tag(button.getAttribute('data-tag')));
  byId('compare-with').addEventListener('click', () => {
    ui.picking = !ui.picking;
    renderToolbar();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ui.picking) {
      ui.picking = false;
      renderToolbar();
    }
  });
  byId('reset-stand').addEventListener('click', () => void mark('reset'));
  byId('banner-close').addEventListener('click', () => {
    byId('change-banner').hidden = true;
  });
  byId('zoom-in').addEventListener('click', () => map.zoom(0.75));
  byId('zoom-out').addEventListener('click', () => map.zoom(1 / 0.75));
  byId('zoom-fit').addEventListener('click', () => map.fit());
  byId('save-casebook').addEventListener('click', openCasebook);
  byId('casebook-cancel').addEventListener('click', () => byId('casebook-dialog').close('cancel'));
  byId('casebook-dialog').addEventListener('close', () => {
    if (byId('casebook-dialog').returnValue === 'save') void saveCasebook();
  });
  byId('stand-select').addEventListener('change', async (event) => {
    try {
      ui.selected = ui.compareA = ui.compareB = null;
      ui.explanation = ui.comparison = null;
      ui.changed = [];
      byId('change-banner').hidden = true;
      const state = await stateCall(() => api.session(event.target.value));
      if (!state) return;
      await applyState(state);
      renderCompareEmpty(byId('panel-compare'));
      setStatus('Loaded ' + ui.state.snapshot.title + '.');
    } catch (error) {
      fail(error);
    }
  });
}

// A slider move re-reads the stand under the new values: refresh the map, the open explanations and the comparison.
async function applyTuning(state) {
  ui.changed = [];
  byId('change-banner').hidden = true;
  await applyState(state);
  const vs = state.vsLive;
  setStatus(vs.active ? vs.headline : 'Back on the live rules: ' + state.snapshot.cropCandidateCount + ' Crop candidates, ' + state.snapshot.habitatCandidateCount + ' Habitat candidates.');
}

async function start() {
  wire();
  initWhatIf({
    onState: applyTuning, onError: fail, stateCall, onPick: (id) => void pick(id, false),
    onToggle: () => showPanel(ui.panel === 'whatif' ? (ui.mode === 'extend' ? 'extend' : 'tree') : 'whatif'),
  });
  renderKey();
  renderTreeEmpty(byId('panel-tree'));
  renderCompareEmpty(byId('panel-compare'));
  setStatus('Loading the calibration stand…');
  try {
    const state = await api.state();
    await loadStands();
    // After a reload the page adopts the server's selection and comparison, so the inspector, the toolbar and the chat
    // context (built from the server's selection) always name the same tree.
    ui.selected = state.selectedTreeId || null;
    ui.compareA = state.compareA || null;
    ui.compareB = state.compareB || null;
    await applyState(state);
    if (ui.compareA && ui.compareB) showPanel('compare');
    await initChat();
    renderThread(state.chat);
    document.body.setAttribute('data-ready', 'true');
    setStatus(state.snapshot.title + ': ' + state.snapshot.livingCount + ' living stems, ' + state.snapshot.cropCandidateCount + ' Crop candidates, ' + state.snapshot.habitatCandidateCount + ' Habitat candidates.');
  } catch (error) {
    fail(error);
  }
}

void start();
