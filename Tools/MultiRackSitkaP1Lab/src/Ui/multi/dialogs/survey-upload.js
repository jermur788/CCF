// Import Local Survey / Drone-LiDAR Woodland: choose a file, choose a plot when there are several, and look at it on the
// existing read-only survey screen (woodland-inspection.js). Presentation only: the server reads the file, and every count,
// size and "estimated" mark shown here comes from its reply. File names and file contents are only ever set as text.
//
// The file's bytes stay in this page while the player is using them and are sent once to check the file and once to open a
// plot. Checking changes nothing. Only a successful open changes what is on screen, so a refused file leaves it as it was.
import { announce } from '../api.js';
import { openDialog } from '../commands.js';
import { el, plural } from '../dom.js';
import { byId, state } from '../store.js';
import { restoreInspection, showInspection, surveyBadges } from './woodland-inspection.js';

const MAX_FILE_BYTES = 16 * 1024 * 1024; // the server enforces the same limit
const FILE_ENDINGS = ['.csv', '.tsv', '.txt', '.geojson', '.json', '.zip'];
const LOAD_ROUTE = 'api/multi/woodland/inspection/load';

const ACCEPTED = 'CCF reads a tree list (.csv, .tsv or .txt), a drone tree-detection file (.geojson, .json, .csv or .tsv), ' +
  'or an Integrate+ / TreMs survey archive (.zip).';
const PROBLEMS = {
  empty: { title: 'The file is empty', message: 'There is nothing in this file to read. Check that the export finished, then choose the file again.' },
  tooLarge: { title: 'The file is too large', message: 'CCF opens survey files of up to 16 MB. Export one plot, or fewer columns, and try again.' },
  wrongType: { title: 'This type of file is not supported', message: ACCEPTED },
  pointCloud: { title: 'This is a raw LiDAR point cloud', message: 'CCF cannot pick out trees from raw laser points (.las or .laz files). ' +
    'First run a tree-detection tool, such as lidR, QGIS or PDAL. Then import the tree list it makes (.geojson or .csv).' },
  unreadable: { title: 'The file could not be read from this computer', message: 'It may have been moved, changed or locked by another program. Choose it again.' },
  noAnswer: { title: 'CCF did not answer', message: 'The file was not opened. Check that CCF is still running, then try again.' },
};

let request = 0; // the newest check; an answer to an older one is ignored, so one file is never listed under another's name
let checking = null; // AbortController of the running check
let opening = false;
let chosen = null; // { name, bytes, check } for the file listed in the dialog
let onScreen = null; // the same record for the file whose plot is being inspected, so another of its plots can be chosen

// ---- messages -------------------------------------------------------------------------------------------------------------

function setStatus(text) {
  byId('survey-upload-status').textContent = text;
}

function showProblem(problem) {
  const box = byId('survey-upload-problem');
  box.hidden = !problem;
  if (!problem) { box.replaceChildren(); return; }
  const details = problem.details || [];
  box.replaceChildren(el('strong', null, problem.title), el('p', null, problem.message),
    ...(details.length > 0 ? [el('ul', null, ...details.map((text) => el('li', null, text)))] : []),
    ...(state.inspection ? [el('p', { class: 'small-note' }, 'The survey you were looking at is still open.')] : []));
}

function problemFrom(reply) {
  if (!reply) return PROBLEMS.noAnswer;
  if (reply.status === 413) return PROBLEMS.tooLarge;
  const refusal = reply.payload && (reply.payload.refusal || reply.payload.error);
  if (refusal && refusal.title) return refusal;
  // Other guards (for example the 3D view holding the woodland) already answer with a plain sentence. A malformed request
  // answers with a technical one, so that is replaced.
  if (refusal && refusal.message && reply.status === 409) return { title: 'The file was not opened', message: refusal.message };
  return { title: 'The file was not opened', message: 'CCF could not use this file. Your woodland is unchanged. Choose the file again, or try another one.' };
}

// ---- talking to the server ----------------------------------------------------------------------------------------------------

// Sends the file. Resolves to { status, payload }, or null when no usable answer came back.
async function sendFile(step, file, plotId, signal) {
  const query = new URLSearchParams({ step, fileName: file.name });
  if (plotId !== null) query.set('plot', plotId);
  try {
    const response = await fetch(LOAD_ROUTE + '?' + query, {
      method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/octet-stream' }, body: file.bytes,
    });
    return { status: response.status, payload: await response.json() };
  } catch {
    return null;
  }
}

function stopChecking() {
  request += 1;
  if (checking) checking.abort();
  checking = null;
}

function problemBeforeSending(file) {
  const name = file.name.toLowerCase();
  if (/\.la[sz]$/.test(name)) return PROBLEMS.pointCloud;
  if (!FILE_ENDINGS.some((ending) => name.endsWith(ending))) return PROBLEMS.wrongType;
  if (file.size === 0) return PROBLEMS.empty;
  if (file.size > MAX_FILE_BYTES) return PROBLEMS.tooLarge;
  return null;
}

async function onFileChosen() {
  const picked = byId('survey-upload-file').files[0];
  if (!picked || opening) return;
  stopChecking();
  const mine = request;
  chosen = null;
  renderPlots();
  showProblem(null);
  const early = problemBeforeSending(picked);
  if (early) { setStatus(''); showProblem(early); return; }

  setStatus('Reading ' + picked.name + '…');
  checking = new AbortController();
  const signal = checking.signal;
  let bytes = null;
  try { bytes = await picked.arrayBuffer(); } catch { /* reported below */ }
  if (mine !== request) return;
  if (!bytes) { setStatus(''); showProblem(PROBLEMS.unreadable); return; }
  const file = { name: picked.name, bytes };
  const reply = await sendFile('check', file, null, signal);
  if (mine !== request) return; // the player has already chosen another file or closed the window
  checking = null;
  setStatus('');
  if (!reply || reply.status !== 200) { showProblem(problemFrom(reply)); return; }
  chosen = { ...file, check: reply.payload };
  renderPlots();
  const count = chosen.check.plots.length;
  setStatus(count === 1 ? 'The file is ready to look at.' : 'This file holds ' + count + ' plots. Choose one.');
}

// ---- the plot list --------------------------------------------------------------------------------------------------------------

function treesText(plot) {
  const parts = [];
  if (plot.livingCount > 0) parts.push(plot.livingCount + ' living');
  if (plot.deadCount > 0) parts.push(plot.deadCount + ' dead');
  if (plot.unknownStatusCount > 0) parts.push(plot.unknownStatusCount + ' not recorded as living or dead');
  return plural(plot.treeCount, 'tree', 'trees') + (parts.length > 0 ? ' (' + parts.join(', ') + ')' : '');
}

function speciesText(plot) {
  const parts = plot.species.map((row) => (row.name === null ? 'species not recorded' : row.name) + ' ' + row.trees);
  if (plot.otherSpeciesCount > 0) parts.push(plural(plot.otherSpeciesCount, 'other species', 'other species') + ' ' + plot.otherSpeciesTrees);
  return parts.join(' · ');
}

function plotFacts(plot) {
  if (!plot.canOpen) return [el('span', { class: 'small-note survey-cannot-open' }, 'Cannot be opened. ' + plot.cannotOpenReason)];
  if (!plot.described) return [el('span', { class: 'small-note' }, 'Choose this plot to see its size, trees and species.')];
  const line = (label, text) => el('span', { class: 'small-note survey-fact' }, el('b', null, label + ': '), text);
  return [
    surveyBadges(plot),
    line('Plot size', plot.sizeText), line('Trees', treesText(plot)), line('Species', speciesText(plot)),
    ...(plot.unplottedCount > 0 ? [line('Not on the map', plural(plot.unplottedCount, 'tree has', 'trees have') + ' no recorded position')] : []),
    ...(plot.estimates.length > 0 ? [line('Estimated, not measured', plot.estimates.map((e) => e.label + ' (' + plural(e.trees, 'tree', 'trees') + ')').join(', '))] : []),
  ];
}

function renderPlots() {
  const box = byId('survey-upload-plots');
  byId('survey-upload-open').disabled = true;
  byId('survey-upload-file-summary').textContent = '';
  if (!chosen) { box.replaceChildren(); return; }
  const { file, plots } = chosen.check;
  byId('survey-upload-file-summary').textContent = file.name + ' · ' + file.formatLabel;
  box.replaceChildren(...plots.map((plot, index) => {
    const id = 'survey-plot-' + index;
    const input = el('input', { type: 'radio', name: 'survey-plot', id, value: String(index), disabled: !plot.canOpen });
    input.checked = plots.length === 1 && plot.canOpen;
    return el('label', { class: 'woodland-choice', for: id, 'data-survey-plot': plot.label }, input,
      el('span', { class: 'woodland-choice-text' },
        el('strong', null, plot.label + (plot.canOpen && isInspecting(chosen, plot) ? ' (on screen now)' : '')), ...plotFacts(plot)));
  }));
  updateOpenButton();
}

function pickedPlotIndex() {
  const input = document.querySelector('input[name="survey-plot"]:checked');
  return input ? Number(input.value) : -1;
}

function updateOpenButton() {
  const plot = chosen ? chosen.check.plots[pickedPlotIndex()] : null;
  byId('survey-upload-open').disabled = opening || !plot || !plot.described;
}

// A very large archive lists its later plots by name only; their details are read when the player picks one.
async function onPlotPicked() {
  updateOpenButton();
  const index = pickedPlotIndex();
  const file = chosen;
  if (!file || index < 0 || file.check.plots[index].described) return;
  stopChecking();
  const mine = request;
  checking = new AbortController();
  showProblem(null);
  setStatus('Reading this plot…');
  const reply = await sendFile('check', file, file.check.plots[index].plotId, checking.signal);
  if (mine !== request || chosen !== file) return;
  checking = null;
  setStatus('');
  if (!reply || reply.status !== 200) { showProblem(problemFrom(reply)); return; }
  file.check.plots[index] = reply.payload.plots[0];
  renderPlots();
  const input = byId('survey-plot-' + index);
  input.checked = true;
  input.focus();
  updateOpenButton();
}

// ---- opening a plot --------------------------------------------------------------------------------------------------------------

function setOpening(active) {
  opening = active;
  // A repeated Escape can force a native close even after a cancelled close request.
  byId('survey-upload-dialog').setAttribute('closedby', active ? 'none' : 'closerequest');
  state.busy = active;
  for (const id of ['survey-upload-cancel', 'survey-upload-file']) byId(id).disabled = active;
  for (const input of document.querySelectorAll('input[name="survey-plot"]')) {
    input.disabled = active || !chosen.check.plots[Number(input.value)].canOpen;
  }
  updateOpenButton();
}

function isInspecting(file, plot) {
  const upload = state.inspection && state.inspection.upload;
  return Boolean(upload && upload.file.sha256 === file.check.file.sha256 && upload.file.name === file.check.file.name && upload.plot.plotId === plot.plotId);
}

async function onOpenPlot() {
  const plot = chosen && chosen.check.plots[pickedPlotIndex()];
  if (!plot || opening || state.busy) return;
  showProblem(null);
  setStatus('Opening the survey…');
  setOpening(true);
  const file = chosen;
  const reply = await sendFile('open', file, plot.plotId, undefined);
  if (reply && reply.status === 200) showInspection(reply.payload.current, reply.payload.upload);
  // Without an answer the server may still have opened the plot, so ask it what is open instead of guessing.
  else if (!reply) await restoreInspection();
  setOpening(false);
  setStatus('');
  if (!isInspecting(file, plot)) {
    showProblem(problemFrom(reply));
    return;
  }
  onScreen = file;
  byId('survey-upload-switch').hidden = file.check.plots.length < 2;
  // The window's close handler returns focus to state.opener, so point it at the banner the player now needs to read.
  state.opener = byId('inspection-banner-title');
  byId('survey-upload-dialog').close();
  announce('Looking at ' + state.inspection.entry.displayName + '. This survey is read-only. Your own woodland is unchanged.');
  byId('inspection-banner-title').focus();
}

// ---- opening and closing the window ----------------------------------------------------------------------------------------------

function openWindow(file) {
  if (!state.view || state.busy || state.batch || state.queueRunning) return;
  chosen = file;
  byId('survey-upload-file').value = '';
  showProblem(null);
  setStatus('');
  openDialog(byId('survey-upload-dialog'), byId('survey-upload-file'));
  renderPlots();
}

/** Lets go of the file once its survey is no longer on screen, so a large file does not stay in memory. */
export function forgetSurveyFile() {
  onScreen = null;
  byId('survey-upload-switch').hidden = true;
}

export function openSurveyUpload() {
  openWindow(null);
}

export function wireSurveyUpload() {
  const dialog = byId('survey-upload-dialog');
  const inspect = byId('inspect-dialog');
  const upload = byId('inspect-upload');
  upload.addEventListener('click', () => {
    if (state.busy) return;
    // Switch modals in one click. Waiting for the queued close event lets a second click hit the menu.
    inspect.close();
    openSurveyUpload();
    if (!dialog.open) return;
    dialog.addEventListener('close', () => {
      if (!state.inspection) openDialog(inspect, upload);
    }, { once: true });
  });
  byId('survey-upload-menu').addEventListener('click', () => {
    openSurveyUpload();
    // Woodland details closes as this window opens, so its own button cannot take the keyboard back; the More button led there.
    state.opener = byId('side-more');
  });
  byId('survey-upload-another').addEventListener('click', openSurveyUpload);
  // The page has the file only until it is reloaded, so this button stays hidden until a file with several plots is opened.
  byId('survey-upload-switch').addEventListener('click', () => openWindow(onScreen));
  byId('survey-upload-file').addEventListener('change', onFileChosen);
  byId('survey-upload-plots').addEventListener('change', onPlotPicked);
  byId('survey-upload-open').addEventListener('click', onOpenPlot);
  byId('survey-upload-cancel').addEventListener('click', () => dialog.close());
  // Escape must not hide the window while a plot is opening, or the survey would appear with no warning.
  dialog.addEventListener('cancel', (event) => { if (opening) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    stopChecking();
    chosen = null;
    byId('survey-upload-file').value = '';
    if (!state.inspection) forgetSurveyFile();
  });
}
