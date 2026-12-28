// Scenario 2 — Working Mixed Forest: the Starting Menu launch and the "Cut New Extraction Rack" chooser in the Work Plan.
// The server supplies every position, strip edge, tree, spacing note, price and refusal reason
// (POST api/multi/extraction-rack/options); this module only shows them, previews the chosen strip on the map and sends the
// chosen, server-offered centre back (POST api/multi/extraction-rack/stage). Staging adds ordinary pending Fell orders:
// nothing is cut until the player approves and executes the Work Plan as usual.
import { announce, applyPayload, clearAlert, currentFence, readOnlyPost, refreshMultiStandFrame, run, showBudgetExceeded, showGuardRefusal, showRefusal } from '../api.js';
import { putBackRackTrees } from '../commands.js';
import { jsonCall, noticeOf } from '../dialogs/saves.js';
import { el } from '../dom.js';
import { SCENARIO_TWO_PRESET_ID, byId, hooks, isEconomyEnabled, isScenarioTwoWoodland, resetSessionUiState, rootKey, state, treeLabel } from '../store.js';

const OPTIONS_PATH = 'api/multi/extraction-rack/options';
const STAGE_PATH = 'api/multi/extraction-rack/stage';

// Page-only state of the chooser: whether it is open, the last options read (and the woodland state it belongs to) and the
// position the player is looking at. Dropped when the woodland changes.
// selectedFor: the year and lens the preview was chosen in. The preview belongs to the chooser: it is dropped when the player
// leaves the Work Plan, switches lens or the year moves on, so orange rings never linger over the map like active work.
const chooser = { open: false, options: null, optionsKey: null, sessionId: null, loading: false, error: null, selected: null, readSeq: 0,
  selectedFor: null };

// ---- Starting Menu: Scenario 2 ----------------------------------------------------------------------------------------------
// Creates the Scenario 2 woodland through the normal New Woodland route. The server builds the engine preset with the
// scenario's own settings; the page sends no options. askToConfirm is main.js's discard question (the same one Scenario 1
// uses), asked only when the open woodland has unsaved progress. Returns true once the Scenario 2 woodland is open.
export async function startScenarioTwo(askToConfirm) {
  if (state.busy || !state.view) return false;
  const unsaved = state.hasUnsavedProgress === true;
  if (unsaved && !(await askToConfirm({
    title: 'Start Scenario 2?',
    text: 'Your unsaved progress (Year ' + state.view.source.ecologicalYear + ') will be lost.',
    confirm: 'Start Scenario 2',
  }))) return false;
  state.busy = true;
  document.documentElement.classList.add('busy');
  let outcome;
  try {
    outcome = await jsonCall('api/multi/woodland/new', 'POST', { fence: currentFence(), choice: 'scenario-2', presetId: SCENARIO_TWO_PRESET_ID,
      economyEnabled: false, confirmDiscardUnsaved: unsaved });
  } finally {
    state.busy = false;
    document.documentElement.classList.remove('busy');
  }
  const what = 'Start Scenario 2';
  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.view) {
    resetSessionUiState();
    clearAlert();
    // A woodland of three or more racks is read rack by rack, exactly as the tutorial starter and the New Woodland dialog do.
    if (outcome.payload.view.areas && outcome.payload.view.areas.length >= 3) {
      const frame = await refreshMultiStandFrame(null, false, what);
      if (frame.kind !== 'ok') { hooks.renderAll(); return false; }
    } else {
      applyPayload(outcome.payload, false);
    }
    announce('Scenario 2 — Working Mixed Forest started: 0.48 ha hillside mixed woodland in three 20 m racks, with Money on.');
    hooks.refreshReviewPreview();
    if (state.historyOpen) hooks.loadHistoryIndex(null, false);
    return true;
  }
  if (outcome.kind === 'budget') showBudgetExceeded(what, outcome.budget);
  else if (outcome.kind === 'refused') { applyPayload(outcome.payload, false); showRefusal(what, outcome.payload.refusal); }
  else showGuardRefusal(what, outcome.status, noticeOf(outcome));
  hooks.renderAll();
  return false;
}

// ---- map frame extras --------------------------------------------------------------------------------------------------------
// The extraction racks the 2.5D overlay draws (overlays/extraction-rack-overlay.js): the cut and staged strips from the
// economy snapshot and the previewed strip with its trees. null on every other woodland, so their frames are unchanged.
export function extractionRackFrame() {
  if (!isScenarioTwoWoodland()) return null;
  dropStalePreview();
  const racks = state.economy && state.economy.extractionRacks ? state.economy.extractionRacks : null;
  const preview = selectedCandidate();
  if (!racks && !preview) return null;
  return Object.freeze({
    executed: racks ? racks.executed : [],
    staged: racks && racks.staged ? racks.staged : null,
    preview: preview && preview.trees ? { centreXM: preview.centreXM, westXM: preview.westXM, eastXM: preview.eastXM,
      southZM: preview.southZM, northZM: preview.northZM, trees: preview.trees } : null,
  });
}

function chooserOnScreen() {
  const side = byId('side');
  return Boolean(side && side.getAttribute('data-pane') === 'plan' && !state.inspectorCollapsed);
}
function choose(centre) {
  chooser.selected = centre;
  chooser.selectedFor = centre === null || !state.view ? null : { year: state.view.source.ecologicalYear, lens: state.lens };
}
// True when a preview was dropped.
function dropStalePreview() {
  if (chooser.selected === null) return false;
  const f = chooser.selectedFor;
  if (chooser.open && chooserOnScreen() && f && state.view && f.year === state.view.source.ecologicalYear && f.lens === state.lens) return false;
  choose(null);
  return true;
}
// main.js calls this when the side panel switches: leaving the Work Plan takes the preview off the map at once.
export function onExtractionRackPaneChange() {
  if (dropStalePreview() && hooks.renderAll) hooks.renderAll();
}

function selectedCandidate() {
  if (!chooser.open || !chooser.options || chooser.optionsKey !== rootKey() || chooser.selected === null) return null;
  for (const section of chooser.options.sections) {
    const found = section.candidates.find((c) => c.centreXM === chooser.selected);
    if (found) return found;
  }
  return null;
}

// ---- reading the options ---------------------------------------------------------------------------------------------------
// While a command is being sent the options are not read: the command's reply moves the woodland on, so the read would be
// refused as stale or cut off when the command starts (api.js aborts reads in flight). They are read once the page is idle.
const commandInFlight = () => Boolean(state.busy || state.batch);
let waitingForIdle = false;
function readWhenIdle() {
  if (waitingForIdle) return;
  waitingForIdle = true;
  const check = () => {
    if (commandInFlight()) { setTimeout(check, 120); return; }
    waitingForIdle = false;
    hooks.renderAll();
  };
  setTimeout(check, 120);
}

async function readOptions() {
  const key = rootKey();
  const seq = ++chooser.readSeq;
  chooser.loading = true;
  chooser.error = null;
  renderExtractionRack();
  const outcome = await readOnlyPost(OPTIONS_PATH, { fence: currentFence() });
  if (seq !== chooser.readSeq) return;
  chooser.loading = false;
  if (outcome.kind === 'ok' && key === rootKey()) {
    chooser.options = outcome.payload;
    chooser.optionsKey = key;
    if (selectedCandidate() === null) choose(null);
  } else if (outcome.kind === 'ok') {
    chooser.options = null; // the woodland moved on while reading; the next render reads again
  } else if (key !== rootKey() || commandInFlight()) {
    chooser.options = null; // a command overlapped the read: not an error; read again once it is done
    readWhenIdle();
  } else {
    chooser.options = null;
    chooser.error = outcome.refusal ? outcome.refusal.message : 'The extraction rack choices could not be read. Choose Read again.';
  }
  hooks.renderAll();
}

function wantsRead() {
  return chooser.open && !chooser.loading && !chooser.error && chooser.optionsKey !== rootKey();
}

// ---- rendering ----------------------------------------------------------------------------------------------------------------
function metres(value) {
  return (Math.round(value * 10) / 10) + ' m';
}

function accessSummaryText(access) {
  if (!access) return null;
  const slopes = Number.isFinite(access.steepestAlongPercent) && Number.isFinite(access.steepestAcrossPercent)
    ? ' · steepest ' + (Math.round(access.steepestAlongPercent * 10) / 10) + '% along / ' + (Math.round(access.steepestAcrossPercent * 10) / 10) + '% across'
    : '';
  const extra = Number.isFinite(access.estimatedExtraExtractionCostPercent) && access.estimatedExtraExtractionCostPercent > 0
    ? ' · +' + (Math.round(access.estimatedExtraExtractionCostPercent * 10) / 10) + '% estimated extra extraction cost'
    : '';
  return (access.label || access.class || 'Recorded') + slopes + extra;
}

function executedSummary(racks) {
  const creation = racks && Array.isArray(racks.atCreation) ? racks.atCreation : [];
  const list = racks && Array.isArray(racks.executed) ? racks.executed : [];
  const bits = [];
  if (creation.length > 0) {
    bits.push('Starting extraction racks: ' + creation.map((r) => metres(r.centreXM) + ' from the west edge' +
      (r.access && r.access.label ? ' (' + r.access.label + ')' : '')).join('; ') + '.');
  }
  if (list.length === 0) bits.push(creation.length > 0 ? 'No further extraction racks cut yet.' : 'No extraction racks cut yet.');
  else bits.push('Extraction racks cut: ' + list.map((r) => metres(r.centreXM) + ' from the west edge (Year ' + r.ecologicalYear + ', ' +
    r.fellCount + ' trees)').join('; ') + '.');
  return bits.join(' ');
}

function stagedNote(racks) {
  const staged = racks && racks.staged;
  if (!staged) return null;
  const where = 'The extraction rack ' + metres(staged.centreXM) + ' from the west edge';
  if (!staged.isComplete) {
    const missing = staged.expectedCount - staged.stagedCount;
    const back = Array.isArray(staged.returnableTrees) ? staged.returnableTrees.length : 0;
    const note = el('div', { class: 'rack-cut-staged rack-cut-partial', 'data-rack-cut-staged': 'partial' },
      el('p', null, where + ' is no longer complete: ' + missing + ' of its ' + staged.expectedCount +
        ' trees were removed from the Work Plan. If you execute now it is ordinary thinning and no extraction rack is recorded.'));
    if (back > 0) {
      note.append(el('p', { class: 'rack-cut-actions' }, el('button', { type: 'button', id: 'rack-cut-put-back', class: 'secondary small',
        'data-rack-cut-put-back': String(back) }, back === 1 ? 'Put the removed tree back' : 'Put the ' + back + ' removed trees back')));
      // Said before the click: a tree whose earlier felling choice the server does not know (after a load or a restart) is
      // given the choice the player confirms in the question Put back opens (commands.js askRackChoice); the others come back
      // with the choice they had.
      const unknown = staged.returnableTrees.filter((t) => !t.knownDisposition).length;
      note.append(el('p', { class: 'small-note', 'data-rack-cut-put-back-choices': String(unknown) }, unknown === 0
        ? (back === 1 ? 'It comes back with the felling choice it had.' : 'They come back with the felling choices they had.')
        : (unknown === back ? (back === 1 ? 'Its earlier felling choice was' : 'Their earlier felling choices were') : unknown + ' of their earlier felling choices were') +
          ' not kept by the save, so you choose ' + (unknown === 1 ? 'it' : 'them') + ' before anything is put back.'));
    }
    // Only trees the server reports as now kept as a Crop or Habitat Tree are named as kept.
    const held = Array.isArray(staged.heldTrees) ? staged.heldTrees : [];
    if (held.length > 0) {
      note.append(el('p', { class: 'small-note', 'data-rack-cut-held': String(held.length) }, held.map((t) => treeLabel(t.treeId) + ' is now kept as a ' +
        (t.mark === 'HabitatTree' ? 'Habitat Tree' : 'Crop Tree')).join('; ') + '. Remove that mark first if you want the whole rack again.'));
    }
    // While the plan is approved the server reports no returnable or held trees, so nothing is said about why a tree is
    // missing (review N7): only the server's own lists are put into words.
    const other = staged.approved ? 0 : missing - back - held.length;
    if (other > 0) {
      note.append(el('p', { class: 'small-note', 'data-rack-cut-other': String(other) }, (other === 1 ? 'One removed tree has' : other + ' removed trees have') +
        ' other work in the Work Plan now, so ' + (other === 1 ? 'it cannot' : 'they cannot') + ' go straight back.'));
    }
    return note;
  }
  return el('p', { class: 'rack-cut-staged', 'data-rack-cut-staged': staged.approved ? 'approved' : 'pending' },
    where + ' is in your Work Plan: ' + staged.stagedCount + ' trees, ' + (staged.approved
      ? 'approved. Choose Execute to cut it.'
      : 'pending. Nothing is cut yet: check the Quote, then Approve and Execute.'));
}

function positionButton(candidate) {
  const selected = chooser.selected === candidate.centreXM;
  return el('button', {
    type: 'button',
    class: 'rack-cut-pos' + (candidate.allowed ? '' : ' rack-cut-pos-blocked'),
    'data-rack-cut-centre': String(candidate.centreXM),
    'data-rack-cut-allowed': String(candidate.allowed),
    'aria-pressed': String(selected),
    'aria-label': 'Extraction rack ' + metres(candidate.centreXM) + ' from the west edge' + (candidate.allowed ? '' : ' (not allowed)'),
  }, metres(candidate.centreXM), candidate.allowed ? null : el('span', { class: 'rack-cut-pos-mark', 'aria-hidden': 'true' }, ' ✕'));
}

function detailFor(candidate) {
  const rows = [];
  const pair = (name, value, attrs) => rows.push(el('div', Object.assign({ class: 'rack-cut-row' }, attrs || {}), el('dt', null, name), el('dd', null, value)));
  pair('Strip', metres(candidate.westXM) + '–' + metres(candidate.eastXM) + ' from the west edge · ' + metres(candidate.widthM) + ' wide' +
    (Number.isFinite(candidate.northZM) ? ' · ' + metres(candidate.northZM - candidate.southZM) + ' long' : ''));
  if (candidate.spacingAdvice) pair('Spacing', candidate.spacingAdvice, { 'data-rack-cut-spacing': '' });
  if (candidate.access) {
    pair('Ground access', accessSummaryText(candidate.access), { 'data-rack-cut-access': candidate.access.class || '' });
    if (candidate.access.advice) pair('Access advice', candidate.access.advice, { 'data-rack-cut-access-advice': '' });
  }
  const q = candidate.quote;
  if (q) {
    pair('Trees to cut', q.stemCount + ' · ' + q.totalStemVolumeDisplay, { 'data-rack-cut-stems': String(q.stemCount) });
    pair('Contractor cost', el('span', null, q.contractorCostDisplay, q.minimumFeeApplied
      ? el('span', { class: 'rack-cut-floor', 'data-rack-cut-floor': 'applied' }, ' · ' + q.minimumFeeDisplay + ' minimum call-out fee applies')
      : null), { 'data-rack-cut-cost': q.contractorCostDisplay });
    pair('Timber income', q.timberIncomeDisplay + ' (if every tree is sold)', { 'data-rack-cut-income': q.timberIncomeDisplay });
    pair('Net cash', q.netCashDisplay, { class: 'rack-cut-row ' + (q.netCashIsLoss ? 'econ-loss' : 'econ-gain'), 'data-rack-cut-net': q.netCashDisplay });
    pair('Cash check', q.verdict, { class: 'rack-cut-row ' + (q.cashCovered ? 'rack-cut-ok' : 'rack-cut-no'), 'data-rack-cut-cash': String(q.cashCovered) });
  }
  const parts = [el('dl', { class: 'rack-cut-detail' }, ...rows)];
  if (!candidate.allowed) {
    const blocking = Array.isArray(candidate.blockingTrees) && candidate.blockingTrees.length
      ? ' (' + candidate.blockingTrees.map((t) => treeLabel(t.treeId)).join(', ') + ')' : '';
    parts.push(el('p', { class: 'rack-cut-reason', role: 'status', 'data-rack-cut-reason': candidate.refusalCode || '' },
      candidate.reason + blocking));
  } else {
    parts.push(el('p', { class: 'small-note' }, 'The orange strip and rings on the map show the trees this cut removes. Adding it puts them in the Work Plan as ordinary Fell orders, each with its own Sell, Keep or Deadwood choice.'));
  }
  const add = el('button', { type: 'button', id: 'rack-cut-stage', class: 'primary small', 'data-rack-cut-stage': String(candidate.centreXM) },
    candidate.allowed && q ? 'Add to Work Plan (' + q.stemCount + ' trees)' : 'Add to Work Plan');
  // Busy moments are guarded in onStage (state.busy), so a render made mid-command never leaves the button stuck disabled.
  add.disabled = !candidate.allowed;
  const clear = el('button', { type: 'button', id: 'rack-cut-clear', class: 'secondary small' }, 'Clear preview');
  parts.push(el('p', { class: 'rack-cut-actions' }, add, clear));
  return el('div', { class: 'rack-cut-choice', 'data-rack-cut-selected': String(candidate.centreXM) }, ...parts);
}

export function renderExtractionRack() {
  const box = byId('rack-cut');
  if (!box) return;
  const show = isScenarioTwoWoodland() && !state.inspection;
  box.hidden = !show;
  if (!show) {
    if (chooser.sessionId !== null) Object.assign(chooser, { open: false, options: null, optionsKey: null, sessionId: null, selected: null, selectedFor: null, error: null });
    return;
  }
  if (chooser.sessionId !== state.view.sessionId) {
    Object.assign(chooser, { options: null, optionsKey: null, sessionId: state.view.sessionId, selected: null, selectedFor: null, error: null });
  }
  dropStalePreview();
  if (wantsRead()) {
    if (!commandInFlight()) { readOptions(); return; }
    readWhenIdle();
  }
  const racks = state.economy ? state.economy.extractionRacks : null;
  const toggle = byId('rack-cut-toggle');
  toggle.setAttribute('aria-expanded', String(chooser.open));
  byId('rack-cut-summary').textContent = executedSummary(racks);
  const body = byId('rack-cut-body');
  body.hidden = !chooser.open;
  if (!chooser.open) return;
  const parts = [
    el('p', { class: 'small-note rack-cut-intro' },
      'Racks 1–3 are the 20 m management sections you plan by. An extraction rack is different: a 4 m strip cleared of trees so the contractor\'s machines can reach the timber. Choose a position through a rack that has none yet.'),
  ];
  const creationRacks = (racks && Array.isArray(racks.atCreation) && racks.atCreation.length > 0)
    ? racks.atCreation
    : (chooser.options && chooser.options.racks && Array.isArray(chooser.options.racks.atCreation) ? chooser.options.racks.atCreation : []);
  if (creationRacks.length > 0) {
    parts.push(el('div', { class: 'rack-cut-starting', 'data-rack-cut-starting': String(creationRacks.length) },
      el('p', { class: 'small-note' }, el('strong', null, 'Starting extraction racks (already cleared):')),
      el('ul', { class: 'rack-cut-starting-list' }, ...creationRacks.map((r) => el('li', null,
        el('strong', null, metres(r.centreXM) + ' from the west edge'),
        ' (' + metres(r.widthM) + ' wide) — ',
        accessSummaryText(r.access) || 'Access not recorded',
        r.access && r.access.advice ? el('span', { class: 'small-note rack-cut-advice' }, ' ' + r.access.advice) : null)))));
  }
  const staged = stagedNote(racks);
  if (staged) parts.push(staged);
  if (!isEconomyEnabled()) parts.push(el('p', { class: 'rack-cut-reason' }, 'Money is off in this woodland, so no contractor can be hired to cut an extraction rack.'));
  if (chooser.error) {
    parts.push(el('p', { class: 'rack-cut-reason', role: 'status' }, chooser.error),
      el('p', null, el('button', { type: 'button', id: 'rack-cut-reread', class: 'secondary small' }, 'Read again')));
  } else if (!chooser.options || chooser.optionsKey !== rootKey()) {
    parts.push(el('p', { class: 'small-note', role: 'status' }, 'Reading the possible extraction racks…'));
  } else {
    const o = chooser.options;
    if (o.planNote) parts.push(el('p', { class: 'rack-cut-reason', role: 'status', 'data-rack-cut-plan-note': '' }, o.planNote));
    parts.push(el('p', { class: 'small-note' }, 'Positions are distances from the west edge. Keep at least ' + metres(o.minimumSpacingM) +
      ' between extraction racks; ' + metres(o.recommendedSpacingMinM) + '–' + metres(o.recommendedSpacingMaxM) + ' is the usual spacing.'));
    const list = el('div', { class: 'rack-cut-sections' });
    for (const section of o.sections) {
      list.append(el('div', { class: 'rack-cut-section', 'data-rack-cut-section': String(section.index) },
        el('span', { class: 'rack-cut-section-name' }, 'Rack ' + section.index,
          el('span', { class: 'rack-cut-section-span' }, ' ' + metres(section.westXM) + '–' + metres(section.eastXM))),
        Number.isFinite(section.existingRackCentreXM)
          ? el('span', { class: 'rack-cut-section-done' }, 'Has an extraction rack at ' + metres(section.existingRackCentreXM))
          : el('span', { class: 'rack-cut-positions', role: 'group', 'aria-label': 'Positions through Rack ' + section.index },
            ...section.candidates.map(positionButton))));
    }
    parts.push(list);
    const candidate = selectedCandidate();
    if (candidate) parts.push(detailFor(candidate));
    else parts.push(el('p', { class: 'small-note' }, 'Choose a position to preview its strip and the trees it removes.'));
  }
  body.replaceChildren(...parts);
}

// ---- events -------------------------------------------------------------------------------------------------------------------
function onStage(centre) {
  const options = chooser.options;
  if (!options || state.busy) return;
  run(STAGE_PATH, { fence: options.fence, centreXM: centre }, 'Add extraction rack to the Work Plan', (payload) => {
    const staged = payload && payload.economy && payload.economy.extractionRacks ? payload.economy.extractionRacks.staged : null;
    choose(null);
    announce('Extraction rack ' + metres(centre) + ' from the west edge added to the Work Plan' +
      (staged ? ': ' + staged.stagedCount + ' trees pending' : '') + '. Nothing is cut until you Approve and Execute.');
  });
}

export function wireExtractionRack() {
  byId('rack-cut-toggle').addEventListener('click', () => {
    chooser.open = !chooser.open;
    if (chooser.open) hooks.tutorialControl?.('rack-positions');
    if (!chooser.open) choose(null);
    hooks.renderAll();
  });
  byId('rack-cut-body').addEventListener('click', (event) => {
    const pos = event.target.closest('[data-rack-cut-centre]');
    if (pos) {
      const centre = Number(pos.getAttribute('data-rack-cut-centre'));
      choose(chooser.selected === centre ? null : centre);
      hooks.renderAll();
      const again = document.querySelector('[data-rack-cut-centre="' + CSS.escape(String(centre)) + '"]');
      if (again) again.focus();
      return;
    }
    if (event.target.closest('#rack-cut-stage')) { onStage(chooser.selected); return; }
    if (event.target.closest('#rack-cut-clear')) { choose(null); hooks.renderAll(); return; }
    if (event.target.closest('#rack-cut-put-back')) { putBackRackTrees(); return; }
    if (event.target.closest('#rack-cut-reread')) { chooser.error = null; chooser.optionsKey = null; hooks.renderAll(); }
  });
}
