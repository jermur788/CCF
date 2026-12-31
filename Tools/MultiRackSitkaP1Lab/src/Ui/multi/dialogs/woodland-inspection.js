// Woodland Inspection Part 2 (spec multi-2d-woodland-inspection-v1): the offline built-in real-woodland catalogue and
// the read-only Year-0 survey screen. Presentation only (D-020): every value, plain-English label, readiness word and
// blocker comes from the server's Part 1 inspection view. This module computes no forestry, never estimates a missing
// value, never infers a boundary, and only frames the map around the recorded tree positions.
import { announce, clearAlert } from '../api.js';
import { openDialog } from '../commands.js';
import { el, plural } from '../dom.js';
import { byId, clearGroundPin, hooks, state } from '../store.js';
import { jsonCall, noticeOf } from './saves.js';
import { clearSurveyMap, drawSurveyMap, selectOnSurveyMap, wireSurveyMap } from './survey-map.js';

const LIST_PAGE = 300; // a long tree list is shown in parts, so a big survey opens quickly
const TREE_FIELDS = ['speciesName', 'vitalStatus', 'positionLocalM', 'dbhCm', 'heightM', 'crownRadiusM', 'ageYears'];
let renderedKey = null;
let listShown = LIST_PAGE;
let mapDrawn = true; // false when the positions could not be put on a map, so the list does not claim they were

function setStatus(text, kind) {
  const box = byId('inspect-status');
  box.textContent = text || '';
  box.className = 'save-status' + (kind ? ' ' + kind : '');
}

function link(href, text) {
  return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
}

// Display rounding only: at most two decimals, trailing zeros dropped (no value is derived or estimated).
function num(value) {
  return typeof value === 'number' ? String(Number(value.toFixed(2))) : String(value);
}

function labelsOf() {
  return state.inspection.labels;
}

function treesOf() {
  return state.inspection.view.observedYear0.trees;
}

function treeById(treeId) {
  return treesOf().find((t) => t.sourceTreeId === treeId) || null;
}

// ---- catalogue dialog ---------------------------------------------------------------------------------------------

export async function openInspectionDialog() {
  if (!state.view || state.busy || state.batch || state.queueRunning) return;
  setStatus('Reading the built-in survey plots…', null);
  byId('inspect-choices').replaceChildren();
  byId('inspect-load').disabled = true;
  openDialog(byId('inspect-dialog'), byId('inspect-cancel'));
  const outcome = await jsonCall('api/multi/woodland/inspection/catalogue', 'GET');
  if (outcome.kind !== 'ok' || !outcome.payload || !Array.isArray(outcome.payload.entries)) {
    setStatus('The built-in survey plots could not be read: ' + noticeOf(outcome).message, 'bad');
    return;
  }
  const entries = outcome.payload.entries;
  const current = outcome.payload.inspection && outcome.payload.inspection.active ? outcome.payload.inspection.plotId : null;
  byId('inspect-choices').replaceChildren(...entries.map((entry, index) => {
    const id = 'inspect-choice-' + index;
    const input = el('input', { type: 'radio', name: 'inspect-choice', id, value: entry.plotId });
    if ((current && entry.plotId === current) || (!current && index === 0)) input.checked = true;
    const dates = entry.observationDates.length > 0 ? 'Surveyed ' + entry.observationDates.join(', ') : 'Survey date not recorded';
    return el('label', { class: 'woodland-choice', for: id, 'data-inspect-plot': entry.plotId },
      input,
      el('span', { class: 'woodland-choice-text' },
        el('strong', null, entry.displayName),
        el('span', { class: 'small-note' }, plural(entry.treeCount, 'tree', 'trees') + ' surveyed (' + entry.livingStemCount +
          ' living) · ' + entry.subsetOfGbifRecords + ' · ' + dates),
        el('span', { class: 'small-note' }, entry.readinessLabel + ' · ' + entry.licenceSummary + ' · ' + entry.publisher)));
  }));
  setStatus(entries.length > 0 ? '' : 'No built-in survey plots are available in this build.', entries.length > 0 ? null : 'bad');
  byId('inspect-load').disabled = entries.length === 0;
}

export async function onInspectionLoad() {
  const checked = document.querySelector('input[name="inspect-choice"]:checked');
  if (!checked || state.busy) return;
  state.busy = true;
  byId('inspect-load').disabled = true;
  setStatus('Opening the survey…', null);
  const outcome = await jsonCall('api/multi/woodland/inspection/load', 'POST', { plotId: checked.value });
  state.busy = false;
  byId('inspect-load').disabled = false;
  if (outcome.kind !== 'ok' || !outcome.payload || !outcome.payload.current) {
    setStatus('The survey could not be opened: ' + noticeOf(outcome).message, 'bad');
    return;
  }
  showInspection(outcome.payload.current, null);
  // The dialog's close handler returns focus to state.opener, so point it at the banner the player now needs to read.
  state.opener = byId('inspection-banner-title');
  byId('inspect-dialog').close();
  const entry = outcome.payload.current.entry;
  announce('Survey inspection mode, Year 0: ' + entry.displayName + '. ' + entry.advanceTimeStatement);
  byId('inspection-banner-title').focus();
}

// ---- entering, restoring and leaving inspection ------------------------------------------------------------------

// upload: the file details of an imported survey (dialogs/survey-upload.js), or null for a built-in plot.
export function showInspection(current, upload) {
  const trees = current.view.observedYear0.trees;
  const firstPlotted = trees.find((t) => t.positionLocalM.value !== null) || trees[0] || null;
  clearGroundPin();
  state.inspection = { ...current, upload: upload || null, selectedTreeId: firstPlotted ? firstPlotted.sourceTreeId : null };
  renderedKey = null;
  clearAlert();
  hooks.renderAll();
}

// After a page reload the server still knows whether a survey is open, so the page shows exactly that (no stale screen).
export async function restoreInspection() {
  const outcome = await jsonCall('api/multi/woodland/inspection/current', 'GET');
  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.current) showInspection(outcome.payload.current, outcome.payload.upload);
}

export async function onInspectionExit() {
  if (!state.inspection || state.busy) return;
  const button = byId('inspection-exit');
  button.disabled = true;
  const outcome = await jsonCall('api/multi/woodland/inspection/exit', 'POST', {});
  button.disabled = false;
  if (outcome.kind !== 'ok' || !outcome.payload || !outcome.payload.inspection || outcome.payload.inspection.active) {
    announce('Could not leave survey inspection mode: ' + noticeOf(outcome).message);
    return;
  }
  state.inspection = null;
  hooks.renderAll();
  // UI Redesign Slice 3: a survey opened from the Starting Menu before any woodland was chosen returns to that menu. That happens
  // at once: no woodland is on screen to read again, and waiting for a read would show the start-up woodland meanwhile.
  if (typeof hooks.afterInspectionExit === 'function' && hooks.afterInspectionExit()) {
    announce('Left survey inspection mode. Back at the Starting Menu.');
    return;
  }
  await hooks.reread(false);
  hooks.refreshReviewPreview();
  announce('Returned to your woodland' + (state.view ? ' at year ' + state.view.source.ecologicalYear : '') + '. Advance and the Work Plan are available again.');
  byId('map-heading').focus();
}

export function selectInspectedTree(treeId) {
  if (!state.inspection || !treeById(treeId)) return;
  const active = document.activeElement;
  const focusKey = active && active.getAttribute ? active.getAttribute('data-focus-key') : null;
  state.inspection.selectedTreeId = treeId;
  renderInspection();
  if (focusKey) {
    const again = document.querySelector('[data-focus-key="' + CSS.escape(focusKey) + '"]');
    if (again) again.focus();
  }
  announce('Selected surveyed tree ' + treeId + '.');
}

// ---- rendering ----------------------------------------------------------------------------------------------------

// Called from renderAll. Swaps the stand map workspace for the survey screen; rebuilds content only when it changed.
export function renderInspection() {
  const inspection = state.inspection;
  const active = Boolean(inspection);
  document.documentElement.classList.toggle('inspection-mode', active);
  byId('inspection-banner').hidden = !active;
  byId('inspection-view').hidden = !active;
  byId('workspace').hidden = active;
  for (const node of document.querySelectorAll('.summary, .notice')) node.hidden = active;
  if (active) byId('economy-strip').hidden = true;
  if (!active) {
    if (renderedKey !== null) clearSurveyMap();
    renderedKey = null;
    return;
  }
  const key = inspection.viewSha256 + '|' + inspection.selectedTreeId;
  if (key === renderedKey) return;
  const plotChanged = !renderedKey || !renderedKey.startsWith(inspection.viewSha256 + '|');
  renderedKey = key;
  if (plotChanged) {
    listShown = LIST_PAGE;
    renderBanner();
    renderSpecies();
    renderMicrohabitats();
    renderSource();
    renderMap();
  } else selectOnSurveyMap(inspection.selectedTreeId);
  renderTreeInspector();
  renderTreeList();
}

/** Marks an imported plot as read-only, seen from the air, or holding values the engine flagged as estimated. */
export function surveyBadges(plot) {
  const badge = (text, kind) => el('span', { class: 'tag survey-badge ' + kind }, text);
  return el('span', { class: 'survey-badges' }, badge('Read-only', 'locked'),
    plot.detectedFromAir ? badge('Detected from the air', 'air') : null,
    plot.estimates.length > 0 ? badge('Some values are estimated', 'estimated') : null);
}

// Names as the file wrote them. Trees with no name are in the count already, and a long list would push the map off the screen.
function affectedNames(names) {
  const named = names.filter((name) => name.trim() !== '');
  if (named.length === 0) return '';
  return ': ' + named.slice(0, 12).join(', ') + (named.length > 12 ? ' and ' + (named.length - 12) + ' more' : '');
}

function renderBanner() {
  const { entry, view, upload } = state.inspection;
  const labels = labelsOf();
  byId('survey-upload-actions').hidden = !upload;
  byId('inspection-banner-title').textContent = labels.bannerTitle;
  byId('inspection-banner-title').setAttribute('tabindex', '-1');
  byId('inspection-banner-plot').replaceChildren(entry.displayName + (upload ? ' ' : ' · ' + entry.readinessLabel));
  if (upload) byId('inspection-banner-plot').append(surveyBadges(upload.plot));
  byId('inspection-banner-lead').textContent = labels.bannerLead + ' ' + entry.advanceTimeStatement;
  const items = view.blockerChecklist.map((item) => el('li', { class: 'inspection-blocker' },
    el('strong', null, item.title),
    el('span', { class: 'tag' }, labels.severity[item.severity] || ''),
    el('span', { class: 'inspection-blocker-text' }, ' ' + item.explanation),
    item.affectedTreeCount > 0
      ? el('span', { class: 'small-note' }, ' Affects ' + plural(item.affectedTreeCount, 'tree', 'trees') +
        affectedNames(item.affectedRawSpeciesNames) + '.')
      : null));
  byId('inspection-blockers').replaceChildren(...(items.length > 0 ? items : [el('li', null, entry.advanceTimeStatement)]));
  if (upload) {
    byId('inspection-attribution-line').replaceChildren('From your file ', el('cite', null, upload.file.name), ' (' + upload.file.formatLabel + ')' +
      (upload.otherPlotCount > 0 ? ', which also holds ' + plural(upload.otherPlotCount, 'other plot', 'other plots') : '') +
      '. CCF keeps no copy of the file.');
    return;
  }
  byId('inspection-attribution-line').replaceChildren(
    'Survey data: ', el('cite', null, entry.datasetTitle), ' — ' + entry.publisher + '. Licence: ',
    link(entry.licenceUrl, entry.licenceSummary), ' · DOI ', link(entry.doiUrl, entry.doi),
    ' · Modified by CCF: ' + entry.subsetOfGbifRecords + ' (details under Source, licence and changes).');
}

function renderMap() {
  const { view, summary, entry, upload, selectedTreeId } = state.inspection;
  byId('inspection-map-heading').textContent = 'Year-0 survey map — ' + entry.displayName;
  // A reader may move the whole plot so it starts near zero (often large map coordinates), so an import says from where.
  const origin = view.observedYear0.coordinateOrigin;
  const metres = !upload ? 'Flat local metres exactly as stored: X runs east, Y runs north. '
    : 'Distances in metres: X runs east, Y runs north' + (origin && (origin.originXM !== 0 || origin.originYM !== 0)
      ? ', measured from X ' + origin.originXM + ', Y ' + origin.originYM + ' in your file. ' : ', as in your file. ');
  // An imported file opens on something it records: species first, then height (all that many drone files hold).
  const drawing = drawSurveyMap(view, labelsOf(), selectedTreeId, upload ? ['species', 'height'] : ['support']);
  mapDrawn = drawing !== 'not-drawn';
  if (!mapDrawn) {
    byId('inspection-map-note').textContent = 'CCF cannot draw this map: some recorded positions are too far apart, so a number in the survey may be damaged. ' +
      'Nothing was removed or changed. Every tree is still listed under All surveyed trees, and “Return to normal woodland” takes you back.';
    byId('inspection-unplotted').textContent = '';
    return;
  }
  byId('inspection-map-note').textContent = metres +
    (view.observedYear0.boundary.observed
      ? 'The dashed outline is the ' + (upload ? 'plot boundary in the file.' : 'surveyed boundary supplied with the data.')
      : 'No surveyed boundary was recorded, so none is drawn; the frame simply fits the recorded tree positions.');
  const spread = drawing === 'spread-out'
    ? 'This survey covers a very wide area, so trees can look like one dot at first. Zoom in to see them apart. ' : '';
  byId('inspection-unplotted').textContent = spread + (summary.unplottedTreeCount === 0
    ? 'All ' + plural(summary.treeCount, 'surveyed tree has', 'surveyed trees have') + ' a recorded position and ' +
      (summary.treeCount === 1 ? 'is' : 'are') + ' plotted.'
    : summary.plottedTreeCount + ' of ' + summary.treeCount + ' surveyed trees are plotted. ' +
      plural(summary.unplottedTreeCount, 'tree has', 'trees have') + ' no recorded position, so ' +
      (summary.unplottedTreeCount === 1 ? 'it is' : 'they are') + ' not drawn (listed under All surveyed trees).');
}

function fieldValueText(name, field) {
  const labels = labelsOf();
  if (field.value === null || field.value === undefined) return null;
  if (name === 'vitalStatus') return labels.vitalStatus[field.value] || labels.notRecorded;
  if (name === 'positionLocalM') return 'X ' + num(field.value.xM) + ' m east, Y ' + num(field.value.yM) + ' m north';
  if (name === 'speciesName') return field.value;
  const unit = labels.units[name];
  return num(field.value) + (unit ? ' ' + unit : '');
}

// Keep an estimate labelled even when the player reads the list without selecting the tree.
function fieldCell(name, field, recordedClass) {
  const value = fieldValueText(name, field);
  return el('td', { class: value === null ? 'not-recorded' : recordedClass }, value === null ? labelsOf().notRecorded : value,
    value !== null && field.provenance === 'Inferred' ? el('span', { class: 'tag survey-badge estimated' }, 'Estimated') : null);
}

function fieldSourceText(field) {
  const labels = labelsOf();
  const parts = [labels.provenance[field.provenance] || labels.notRecorded];
  if (field.sourceColumn) parts.push('source column ' + field.sourceColumn);
  if (field.rawValue !== null && field.rawValue !== undefined) parts.push('recorded as “' + field.rawValue + '”');
  if (field.note && !/^unit=/.test(field.note)) parts.push(field.note);
  return parts.join(' · ');
}

function renderTreeInspector() {
  const box = byId('inspection-tree');
  const tree = state.inspection.selectedTreeId ? treeById(state.inspection.selectedTreeId) : null;
  const labels = labelsOf();
  if (!tree) {
    box.replaceChildren(el('p', { class: 'small-note' }, 'Choose a tree on the map or in the list.'));
    return;
  }
  const rows = TREE_FIELDS.map((name) => {
    const field = tree[name];
    return el('tr', { 'data-insp-field': name },
      el('th', { scope: 'row' }, labels.fields[name]),
      fieldCell(name, field, 'recorded'),
      el('td', { class: 'small-note' }, fieldSourceText(field)));
  });
  const origin = state.inspection.view.observedYear0.coordinateOrigin;
  box.replaceChildren(
    el('p', { class: 'insp-tree-title' }, el('strong', null, tree.speciesName.value || ('Species ' + labels.notRecorded.toLowerCase()))),
    el('p', { class: 'small-note' }, 'Survey tree ID ', el('span', { class: 'mono' }, tree.sourceTreeId)),
    el('p', { class: 'small-note' }, labels.speciesCategories[tree.speciesCategory] + ' — ' + labels.speciesCategoryNotes[tree.speciesCategory]),
    el('table', { class: 'insp-field-table' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Measurement'), el('th', { scope: 'col' }, 'Value'),
        el('th', { scope: 'col' }, 'Where it comes from'))),
      el('tbody', null, ...rows)),
    el('p', { class: 'small-note' }, '“' + labels.notRecorded + '” means the survey holds no value. ' + (state.inspection.upload
      ? 'CCF does not fill it in.' : 'CCF never estimates height, age, crown size, position or species.')),
    origin && tree.positionLocalM.value !== null
      ? el('p', { class: 'small-note' }, 'Positions are the recorded coordinates shifted to a local origin for this plot (a translation only: no scaling, rotation or snapping).')
      : null);
}

function renderTreeList() {
  const trees = treesOf();
  const rows = trees.slice(0, listShown).map((t) => {
    const selected = t.sourceTreeId === state.inspection.selectedTreeId;
    return el('tr', { class: selected ? 'selected' : null },
      el('td', null, el('button', { type: 'button', class: 'small link-like', 'data-insp-select': t.sourceTreeId,
        'data-focus-key': 'insp-list:' + t.sourceTreeId, 'aria-pressed': String(selected) }, t.sourceTreeId)),
      fieldCell('speciesName', t.speciesName, null),
      fieldCell('vitalStatus', t.vitalStatus, null),
      fieldCell('dbhCm', t.dbhCm, 'num'),
      fieldCell('heightM', t.heightM, 'num'),
      el('td', null, t.positionLocalM.value === null ? 'No position recorded' : mapDrawn ? 'Plotted' : 'Not drawn'));
  });
  const more = trees.length - rows.length;
  byId('inspection-tree-list').replaceChildren(el('table', { class: 'insp-list-table' },
    el('caption', { class: 'sr-only' }, 'Every surveyed tree in this plot'),
    el('thead', null, el('tr', null, ...['Tree', 'Species', 'Status', 'DBH', 'Height', 'Map'].map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', null, ...rows)),
    ...(more > 0 ? [el('button', { type: 'button', class: 'small', id: 'inspection-list-more' },
      'Show more trees (' + rows.length + ' of ' + trees.length + ' listed)')] : []));
}

function renderSpecies() {
  const labels = labelsOf();
  const breakdown = state.inspection.view.speciesBreakdown;
  const categoryRows = breakdown.categories.map((c) => el('tr', { 'data-insp-category': c.category },
    el('th', { scope: 'row' }, el('span', { class: 'insp-swatch cat-' + c.category, 'aria-hidden': 'true' }), labels.speciesCategories[c.category]),
    el('td', { class: 'num' }, String(c.totalTrees)),
    el('td', { class: 'num' }, String(c.livingTrees)),
    el('td', { class: 'small-note' }, labels.speciesCategoryNotes[c.category])));
  // One row can group trees whose species names came from different sources.
  const inferred = new Set(treesOf().filter(t => t.speciesName.provenance === 'Inferred').map(t => t.speciesRawName));
  const recorded = new Set(treesOf().filter(t => t.speciesName.provenance === 'Observed').map(t => t.speciesRawName));
  const speciesRows = breakdown.species.map((row) => el('tr', null,
    el('th', { scope: 'row' }, el('em', null, row.rawName),
      inferred.has(row.rawName) ? el('span', { class: 'tag survey-badge estimated' },
        recorded.has(row.rawName) ? 'Estimated for some trees' : 'Estimated') : null),
    el('td', null, labels.speciesCategories[row.category]),
    el('td', { class: 'num' }, String(row.totalTrees)),
    el('td', { class: 'num' }, String(row.livingTrees))));
  byId('inspection-species').replaceChildren(
    el('p', { class: 'small-note' }, 'How each recorded species name maps onto what CCF can simulate today. This describes CCF’s model coverage, not whether a species suits the site.'),
    el('table', { class: 'insp-species-table' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Category'), el('th', { scope: 'col' }, 'Trees'),
        el('th', { scope: 'col' }, 'Living'), el('th', { scope: 'col' }, 'Meaning'))),
      el('tbody', null, ...categoryRows)),
    el('h3', null, 'By recorded species name'),
    el('table', { class: 'insp-species-table' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Recorded name'), el('th', { scope: 'col' }, 'Category'),
        el('th', { scope: 'col' }, 'Trees'), el('th', { scope: 'col' }, 'Living'))),
      el('tbody', null, ...speciesRows)),
    el('p', { class: 'small-note' }, 'Trees whose living or dead status was not recognised are counted as living, to be safe.'));
}

function renderMicrohabitats() {
  const records = state.inspection.view.microhabitats;
  const box = byId('inspection-microhabitats');
  if (records.length === 0) {
    box.replaceChildren(el('p', { class: 'small-note' }, 'No tree-related microhabitats were recorded for these trees.'));
    return;
  }
  const treeCount = new Set(records.map((r) => r.sourceTreeId)).size;
  const rows = records.map((r) => {
    const tree = treeById(r.sourceTreeId);
    return el('tr', null,
      el('td', null, el('button', { type: 'button', class: 'small link-like', 'data-insp-select': r.sourceTreeId }, r.sourceTreeId)),
      el('td', null, tree && tree.speciesName.value ? tree.speciesName.value : labelsOf().notRecorded),
      el('td', { class: 'mono' }, r.code),
      el('td', { class: 'num' }, r.value));
  });
  box.replaceChildren(
    el('p', { class: 'small-note' }, plural(records.length, 'record', 'records') + ' on ' + plural(treeCount, 'tree', 'trees') +
      '. Codes are the dataset’s own tree-related microhabitat (TreMs) typology codes, shown exactly as recorded; CCF does not interpret them.'),
    el('div', { class: 'inspection-table-wrap' }, el('table', { class: 'insp-mh-table' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Tree'), el('th', { scope: 'col' }, 'Species'),
        el('th', { scope: 'col' }, 'Source code'), el('th', { scope: 'col' }, 'Recorded value'))),
      el('tbody', null, ...rows))));
}

function renderSource() {
  const { entry, view, upload } = state.inspection;
  if (upload) { renderUploadSource(entry, view, upload); return; }
  const dl = el('dl', { class: 'insp-source-list' },
    el('dt', null, 'Dataset'), el('dd', null, el('cite', null, entry.datasetTitle)),
    el('dt', null, 'Publisher'), el('dd', null, entry.publisher),
    el('dt', null, 'Licence'), el('dd', null, link(entry.licenceUrl, entry.licenceSummary),
      ' — Creative Commons Attribution 4.0 International. You may share and adapt this data with attribution.'),
    el('dt', null, 'Citation'), el('dd', null, entry.citation),
    el('dt', null, 'DOI'), el('dd', null, link(entry.doiUrl, entry.doi)),
    el('dt', null, 'GBIF dataset'), el('dd', { class: 'mono' }, entry.datasetKey),
    el('dt', null, 'Survey plot'), el('dd', { class: 'mono' }, entry.plotId),
    el('dt', null, 'Observation date'), el('dd', null, entry.observationDates.length > 0 ? entry.observationDates.join(', ') : labelsOf().notRecorded),
    el('dt', null, 'Retrieved'), el('dd', null, entry.retrievalDateUtc),
    el('dt', null, 'Subset'), el('dd', null, entry.subsetOfGbifRecords),
    el('dt', null, 'Archive fingerprint'), el('dd', { class: 'mono small-note' }, 'SHA-256 ' + entry.archiveSha256));
  byId('inspection-source').replaceChildren(dl,
    el('h3', null, 'Changes made by CCF'),
    el('p', { class: 'small-note' }, entry.modificationsDisclosure),
    el('h3', null, 'Caveats'),
    el('ul', { class: 'insp-caveats' }, ...entry.caveats.map((c) => el('li', null, c))),
    el('h3', null, 'Observed data only'),
    el('p', { class: 'small-note' }, view.provenanceBoundary.statement));
}

function renderUploadSource(entry, view, upload) {
  const { file, plot } = upload;
  const row = (name, value, mono) => [el('dt', null, name), el('dd', mono ? { class: 'mono' } : null, value)];
  const archive = file.format === 'IntegrateMarteloscopeZip';
  byId('inspection-source').replaceChildren(
    el('dl', { class: 'insp-source-list' },
      ...row('File', file.name), ...row('Type', file.formatLabel), ...row('Plot', plot.label), ...row('Plot size', plot.sizeText),
      ...row('Survey date', entry.observationDates.length > 0 ? entry.observationDates.join(', ') : labelsOf().notRecorded),
      ...row('Publisher', entry.publisher), ...row('Licence', entry.licenceSummary), ...row('Citation', entry.citation),
      ...row('File fingerprint', 'SHA-256 ' + file.sha256, true)),
    ...(archive ? [el('p', { class: 'small-note' }, 'The publisher, licence and citation above are the usual ones for Integrate+ / TreMs archives. ' +
      'CCF does not read them from your file, so check the source you downloaded it from.')] : []),
    el('h3', null, 'Estimated values'),
    el('p', { class: 'small-note' }, plot.estimates.length > 0
      ? 'Estimated, not measured: ' + plot.estimates.map((e) => e.label + ' (' + plural(e.trees, 'tree', 'trees') + ')').join(', ') + '.'
      : 'No value in this file is marked as estimated.'),
    ...(upload.notes.length > 0 ? [el('h3', null, 'About this file'), el('ul', { class: 'insp-caveats' }, ...upload.notes.map((n) => el('li', null, n)))] : []),
    el('h3', null, 'What CCF changed'),
    el('p', { class: 'small-note' }, entry.modificationsDisclosure),
    el('p', { class: 'small-note' }, view.provenanceBoundary.statement));
}

// ---- wiring -------------------------------------------------------------------------------------------------------

export function wireInspection() {
  byId('inspect-open').addEventListener('click', openInspectionDialog);
  byId('inspect-cancel').addEventListener('click', () => byId('inspect-dialog').close());
  byId('inspect-load').addEventListener('click', onInspectionLoad);
  byId('inspection-exit').addEventListener('click', onInspectionExit);
  wireSurveyMap();
  const pick = (event) => {
    if (event.target.id === 'inspection-list-more') { listShown += LIST_PAGE; renderTreeList(); return; }
    const target = event.target.closest('[data-insp-tree], [data-insp-select]');
    if (!target) return;
    selectInspectedTree(target.getAttribute('data-insp-tree') || target.getAttribute('data-insp-select'));
  };
  byId('inspection-map').addEventListener('click', pick);
  byId('inspection-map').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    pick(event);
  });
  byId('inspection-tree-list').addEventListener('click', pick);
  byId('inspection-microhabitats').addEventListener('click', pick);
}
