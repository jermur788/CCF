// Calibration Workbench page: the game on the test stand fills the window (game.js); this side panel explains what the rules
// did with it. Marks, plans, felling and years are made in the game page, which reports back when anything changes.

import { api } from './api.js';
import { byId, el, clear, setStatus } from './dom.js';
import { initGame, pickTree, reloadGame, rereadCandidates, showTree } from './game.js';
import {
  renderTree, renderTreeEmpty, renderCompare, renderCompareChooser, renderExtend, renderLatest, renderLog, renderTags,
} from './inspector.js';
import { initChat, renderThread, renderLive } from './chat.js';
import { initWhatIf, renderWhatIf } from './whatif.js';

const PANELS = ['tree', 'whatif', 'log', 'compare', 'extend', 'tags', 'chat'];
const ui = { state: null, selected: null, explained: null, compareFrom: null, compareA: null, compareB: null };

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

function showOnMap(treeId) {
  const tree = treeOf(treeId);
  if (tree) showTree(tree.areaId, treeId);
}

function showPanel(name) {
  for (const tab of document.querySelectorAll('.tab')) tab.setAttribute('aria-selected', String(tab.dataset.panel === name));
  for (const id of PANELS) byId('panel-' + id).hidden = id !== name;
}

function renderNotes() {
  const tree = treeOf(ui.selected);
  byId('tag-target').textContent = tree ? 'About ' + tree.label + ':' : 'Select a tree on the map first.';
  byId('tag-note').disabled = !tree;
  for (const button of document.querySelectorAll('[data-tag]')) button.disabled = !tree;
  renderTags(byId('tags-list'), ui.state.tags, (n) => void removeTag(n));
}

function summaryText(state) {
  const s = state.snapshot;
  return s.livingCount + ' living trees · ' + s.cropCandidateCount + ' Crop and ' + s.habitatCandidateCount + ' Habitat candidates';
}

// A tree can be felled in the game between two reads of the stand: then there is nothing to show for it, and the change the
// game reports next redraws the panel.
async function unlessGone(reading) {
  try {
    return await reading;
  } catch (error) {
    if (error.code === 'CalibrationUnknownTree') return null;
    throw error;
  }
}

async function applyState(state) {
  const mine = ticket;
  ui.state = state;
  byId('stand-select').value = state.snapshot.standId;
  if (!treeOf(ui.selected)) ui.selected = null;
  if (ui.compareFrom && !treeOf(ui.compareFrom.facts.treeId)) endPick();
  if (!treeOf(ui.compareA) || !treeOf(ui.compareB)) ui.compareA = ui.compareB = null;
  renderWhatIf(state);
  renderLatest(byId('latest'), state.latestDelta, () => showPanel('log'));
  renderLog(byId('panel-log'), state.log, state.latestDelta, showOnMap);
  renderExtend(byId('panel-extend'), state.extend, state.tuning.extendNote);
  renderNotes();
  renderLive(state.live);
  setStatus(summaryText(state));
  // A newer state may arrive while these are read: it draws its own panels, so an older read stops here.
  const explanation = ui.selected ? await unlessGone(api.explain(ui.selected)) : null;
  if (mine !== ticket) return;
  ui.explained = explanation;
  if (explanation) {
    renderTree(byId('panel-tree'), explanation, startCompare);
    state.live.selectedLabel = explanation.facts.label;
    renderLive(state.live);
  } else renderTreeEmpty(byId('panel-tree'));
  if (ui.compareFrom) return; // the chooser stays as it is until a tree is picked
  if (!ui.compareA) { drawChooser(); return; }
  const comparison = await unlessGone(api.compare(ui.compareA, ui.compareB));
  if (mine !== ticket) return;
  if (!comparison) anotherPair();
  else renderCompare(byId('panel-compare'), comparison, anotherPair);
}

// ------------------------------------------------------------------ compare

function drawChooser() {
  renderCompareChooser(byId('panel-compare'), ui.compareFrom || ui.explained, {
    waiting: Boolean(ui.compareFrom), onStart: startCompare, onCancel: cancelCompare, onChoose: (tree) => void compareWith(tree),
  });
}

// The first tree is the one selected in the game; the next tree clicked there is the second (game-bridge.js).
function startCompare() {
  ui.compareFrom = ui.explained;
  ui.compareA = ui.compareB = null;
  pickTree(true);
  drawChooser();
  showPanel('compare');
}

function endPick() {
  ui.compareFrom = null;
  pickTree(false);
}

function cancelCompare() {
  endPick();
  drawChooser();
}

function anotherPair() {
  ui.compareA = ui.compareB = null;
  drawChooser();
}

// A tree ID or a name such as R1-2. A name the stand does not have is said in the panel and the choice stays open.
async function compareWith(tree) {
  const from = ui.compareFrom || ui.explained;
  const problem = byId('compare-error');
  if (!tree || !from) {
    if (problem) problem.textContent = 'That was not a tree. Click on a tree’s crown.';
    return;
  }
  try {
    const comparison = await api.compare(from.facts.treeId, tree);
    if (comparison.a.facts.treeId === comparison.b.facts.treeId) {
      if (problem) problem.textContent = 'That is the same tree. Choose a different one.';
      return;
    }
    endPick();
    ui.compareA = comparison.a.facts.treeId;
    ui.compareB = comparison.b.facts.treeId;
    renderCompare(byId('panel-compare'), comparison, anotherPair);
    showPanel('compare');
    await resync();
  } catch (error) {
    if (problem?.isConnected) problem.textContent = error.message;
    else fail(error);
  }
}

// The game page selected another tree, or something on the stand changed.
async function gameChanged(treeId) {
  ui.selected = treeId;
  await resync();
}

async function tag(kind) {
  const note = byId('tag-note');
  try {
    ui.state.tags = (await api.tag(ui.selected, kind, note.value)).tags;
    note.value = '';
    renderNotes();
  } catch (error) {
    fail(error);
  }
}

async function removeTag(number) {
  try {
    ui.state.tags = (await api.removeTag(number)).tags;
    renderNotes();
  } catch (error) {
    fail(error);
  }
}

// Reset Stand and a stand switch rebuild the wood on the server, so the game page starts again on it.
async function newStand(request) {
  try {
    endPick();
    ui.selected = ui.compareA = ui.compareB = null;
    const state = await stateCall(request);
    document.body.removeAttribute('data-ready');
    reloadGame();
    if (state) await applyState(state);
  } catch (error) {
    fail(error);
  }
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
  for (const s of (await api.stands()).stands) select.append(el('option', { value: s.id, text: s.title, title: s.description }));
}

function wire() {
  for (const tab of document.querySelectorAll('.tab')) tab.addEventListener('click', () => showPanel(tab.dataset.panel));
  for (const button of document.querySelectorAll('[data-tag]')) button.addEventListener('click', () => void tag(button.dataset.tag));
  byId('panel-toggle').addEventListener('click', () => {
    const hidden = !byId('side').hidden;
    byId('side').hidden = hidden;
    byId('workbench').classList.toggle('solo', hidden);
    byId('panel-toggle').textContent = hidden ? 'Show panel' : 'Hide panel';
    byId('panel-toggle').setAttribute('aria-expanded', String(!hidden));
  });
  byId('reset-stand').addEventListener('click', () => {
    byId('reset-dialog').returnValue = '';
    byId('reset-dialog').showModal();
  });
  byId('reset-dialog').addEventListener('close', () => {
    if (byId('reset-dialog').returnValue === 'reset') void newStand(async () => (await api.mark('reset')).state);
  });
  byId('stand-select').addEventListener('change', (event) => void newStand(() => api.session(event.target.value)));
  byId('save-casebook').addEventListener('click', openCasebook);
  byId('casebook-cancel').addEventListener('click', () => byId('casebook-dialog').close('cancel'));
  byId('casebook-dialog').addEventListener('close', () => {
    if (byId('casebook-dialog').returnValue === 'save') void saveCasebook();
  });
}

async function start() {
  wire();
  initWhatIf({
    onError: fail, stateCall, onPick: showOnMap,
    onState: async (state) => {
      rereadCandidates();
      await applyState(state);
    },
  });
  setStatus('Loading the test stand…');
  try {
    await loadStands();
    const state = await api.state();
    ui.compareA = state.compareA || null;
    ui.compareB = state.compareB || null;
    await applyState(state);
    initGame({
      onReady: () => {
        document.body.setAttribute('data-ready', 'true');
        // After a page reload the server still knows the tree being discussed, so it is picked out on the map again.
        if (ui.state.selectedTreeId) showOnMap(ui.state.selectedTreeId);
      },
      onChanged: (treeId) => void gameChanged(treeId),
      onPicked: (treeId) => void compareWith(treeId),
      onPickCancelled: cancelCompare,
    });
    await initChat();
    renderThread(state.chat);
  } catch (error) {
    fail(error);
  }
}

void start();
