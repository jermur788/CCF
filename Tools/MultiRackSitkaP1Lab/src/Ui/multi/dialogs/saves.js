// S0c provenance: dialogs/saves.js [L4] — section(s) 4 from multi.js
import { announce, applyPayload, clearAlert, currentFence, refreshMultiStandFrame, showAlert, showBudgetExceeded } from '../api.js';
import { openDialog } from '../commands.js';
import { el, fill, label } from '../dom.js';
import { allAreas, byId, hooks, isEconomyEnabled, isMultiLaneStand, resetSessionUiState, state } from '../store.js';
  // ---- Phase 1 Save/Load (server-managed named slots; no path, no upload, no download) --------------------------------

  const SAVE_STATE = {
    valid: ['Ready to load', 'state-valid'],
    incompatible: ['Different forest, model or engine', 'state-incompatible'],
    corrupt: ['Corrupt — not loadable', 'state-corrupt'],
    missing: ['Missing file', 'state-missing'],
  };

  function savedSlot(slot) { return (state.saves || []).find((row) => row.slot === slot) || null; }

  function saveStatus(text, kind) {
    const box = byId('saves-status');
    box.textContent = text;
    box.className = 'save-status' + (kind ? ' ' + kind : '');
  }

  // Save/Load routes answer their own payload shapes (no composite view on a save, a composite view on a load), so they
  // use this small JSON helper instead of call().
  export async function jsonCall(path, method, body) {
    const init = { method, cache: 'no-store', credentials: 'omit', redirect: 'error' };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    let response;
    try { response = await fetch(path, init); } catch (failure) {
      return { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (payload?.refusal?.code === 'UnityBridgeLocked') hooks.checkWalk?.();
    const okStatus = Boolean(response.ok) || (response.status >= 200 && response.status < 300);
    if (okStatus && payload) return { kind: 'ok', status: response.status, payload };
    if (response.status === 503 && payload && payload.code === 'MultiViewPayloadBudgetExceeded') {
      return { kind: 'budget', status: 503, budget: payload, payload };
    }
    if (payload && payload.view && payload.refusal) return { kind: 'refused', status: response.status, payload };
    if (payload && (payload.refusal || payload.error)) return { kind: 'guard', status: response.status, payload };
    return { kind: 'transport', status: response.status, detail: 'HTTP ' + response.status };
  }

  export function noticeOf(outcome) {
    if (outcome.payload) {
      if (outcome.payload.refusal) return outcome.payload.refusal;
      if (outcome.payload.error) return outcome.payload.error;
    }
    return { code: 'Transport', message: outcome.detail || 'no confirmed answer from the local server' };
  }

  const mySlot = 'my-stage3';
  const checkpointApi = 'api/multi/checkpoints';
  let mine = null;
  let checkpointRead = 0;

  async function refreshCheckpoint() {
    const request = ++checkpointRead;
    mine = null;
    byId('checkpoint-mine').disabled = byId('checkpoint-save').disabled = true;
    byId('checkpoint-recover').hidden = true;
    byId('checkpoint-status').textContent = 'Checking My Stage 3 Checkpoint…';
    const allowed = state.scenarioOneWoodland && !state.economyEnabled && !state.inspection &&
      state.view?.source.ecologicalYear >= 8;
    byId('checkpoint-reason').textContent = !allowed ? 'To save a checkpoint, play Scenario 1 to Year 8 or later.' :
      state.lock ? 'Re-read the woodland before saving.' : '';
    const result = await jsonCall(checkpointApi, 'GET');
    if (request !== checkpointRead) return;
    mine = result.kind === 'ok' ? result.payload : null;
    byId('checkpoint-status').textContent = 'My Stage 3 Checkpoint · ' + (!mine ? 'Local folder unavailable' :
      !mine.exists ? 'Not yet saved' : !mine.savedUtc ? 'Unreadable' : 'Saved · Year ' + mine.year + ' · ' + mine.savedUtc);
    byId('checkpoint-mine').disabled = !mine?.savedUtc;
    byId('checkpoint-save').disabled = !allowed || !mine || Boolean(state.lock);
    byId('checkpoint-recover').hidden = !mine?.recoverable || Boolean(state.inspection);
  }

  export function initCheckpoints(confirm, closePanels) {
    async function load(slot) {
      if (!state.view || state.busy) return;
      const discard = state.hasUnsavedProgress;
      if (discard && !await confirm({ title: 'Start at Stage 3?',
        text: 'Your unsaved progress (Year ' + state.view.source.ecologicalYear + ') will be lost.', confirm: 'Start at Stage 3' })) return;
      await loadStand(slot, discard, { checkpoint: true, closePanels });
    }
    byId('checkpoint-agent').addEventListener('click', () => load('agent-stage3'));
    byId('checkpoint-mine').addEventListener('click', () => load(mySlot));
    byId('checkpoint-save').addEventListener('click', async () => {
      if (!mine || state.busy || state.lock) return;
      const replaceExisting = mine.exists;
      if (replaceExisting && !await confirm({ title: 'Replace My Stage 3 Checkpoint?',
        text: 'Save the current stand over your previous checkpoint?', confirm: 'Replace checkpoint' })) return;
      await saveStand(mySlot, replaceExisting, true);
    });
    byId('checkpoint-recover').addEventListener('click', async () => {
      if (!mine?.recoverable || state.busy || !await confirm({ title: 'Restore My Stage 3 Checkpoint?',
        text: 'Replace the unreadable file with its verified backup?', confirm: 'Restore backup' })) return;
      const result = await jsonCall(checkpointApi + '/recover', 'POST', { slot: mySlot });
      if (result.kind !== 'ok') saveStatus('Backup not restored: ' + noticeOf(result).message, 'bad');
      await refreshCheckpoint();
    });
  }

  export async function openSaves() {
    byId('saves-title').textContent = label('MultiSavesOpen') || 'Saved games';
    byId('saves-intro').textContent = label('MultiSavesIntro');
    byId('save-slot-hint').textContent = label('MultiSavesNameHint');
    byId('save-overwrite-text').textContent = label('MultiSavesOverwrite');
    byId('save-do').textContent = label('MultiSavesSave');
    byId('load-confirm').hidden = true;
    byId('load-confirm-text').textContent = '';
    saveStatus('', null);
    renderSaveChoicesWarning();
    openDialog(byId('saves-dialog'), byId('save-slot'));
    await Promise.all([refreshSaves(), refreshCheckpoint()]);
  }

  // ---- felling choices and saves (Policy A, EconomyFeatureBlockCodec) -----------------------------------------------------
  // A save keeps every order but not its Keep for Own Use / Leave as Fallen Deadwood choice, and a loaded plan is a draft.
  // Scenario 2 only (the server sends economy.extractionRacks for it alone): the page says so before saving (only when the
  // plan holds such a choice) and after loading (only when the loaded draft has Fell orders, since the save cannot say which
  // choices were made). The note and the Approve question after a Load last until the player reviews or changes a choice or
  // approves, and only while the server's current plan really has every felling job as Sell & Extract.
  export const CHOICES_NOT_SAVED_TEXT = 'Saves do not keep felling choices. After loading, every felled tree in the plan is Sell & Extract and an approved plan is back in draft.';
  export const CHOICES_RESET_BY_LOAD_TEXT = 'Saves do not keep felling choices, so every felling job in this plan is now Sell & Extract. ' +
    'If you chose Keep for Own Use or Leave as Fallen Deadwood before saving, set those choices again in the Work Plan before you approve.';
  // The load message stays in the alert list, so it says what the Load did rather than what the plan is now.
  export const CHOICES_LOADED_AS_SALE_TEXT = 'Saves do not keep felling choices, so this plan was loaded with every felling job as ' +
    'Sell & Extract. If you chose Keep for Own Use or Leave as Fallen Deadwood before saving, set them again in the Work Plan.';
  function isRackCutWoodland() {
    return Boolean(state.economy && state.economy.extractionRacks);
  }
  export function nonSaleFellingChoices() {
    if (!isEconomyEnabled() || !isRackCutWoodland() || !state.view) return 0;
    const quote = state.economy.activeQuote;
    const lines = quote && quote.harvestJob && Array.isArray(quote.harvestJob.stemDispositions) ? quote.harvestJob.stemDispositions : null;
    if (lines) return lines.filter((d) => d.disposition !== 'SellAndExtract').length;
    return Array.isArray(state.economy.pendingFellDispositions) ? state.economy.pendingFellDispositions.length : 0;
  }
  // True while a loaded Scenario 2 draft still has Fell orders, every one Sell & Extract on the server, and the player has not
  // reviewed or changed a choice or approved since the Load. Only the orders the Load brought back count: once none of them is
  // still pending, the note ends for good, so newly staged work never brings the old load warning back (N6).
  export function choicesResetByLoad() {
    const r = state.choicesResetByLoad;
    if (!r || !state.view || r.sessionId !== state.view.sessionId) return false;
    // A loaded order that leaves the plan stops counting, even if the same tree is staged again later.
    const pendingNow = new Set(state.view.pending.map((o) => o.areaId + '|' + o.treeId));
    for (const key of [...r.loaded]) if (!pendingNow.has(key)) r.loaded.delete(key);
    if (r.loaded.size === 0) {
      state.choicesResetByLoad = null;
      return false;
    }
    return Boolean(!state.view.approved && isEconomyEnabled() && isRackCutWoodland() && nonSaleFellingChoices() === 0);
  }
  // "Review choices first", a felling choice set, or an approval ends the note and the question for that Load.
  export function endChoicesResetByLoad() {
    state.choicesResetByLoad = null;
  }
  function renderSaveChoicesWarning() {
    const box = byId('save-choices-warning');
    if (!box) return;
    const n = nonSaleFellingChoices();
    box.hidden = n === 0;
    box.textContent = n === 0 ? '' : 'This Work Plan has ' + (n === 1 ? '1 felling choice' : n + ' felling choices') +
      ' set to Keep for Own Use or Leave as Fallen Deadwood. ' + CHOICES_NOT_SAVED_TEXT + ' You will need to set them again before approving.';
    box.setAttribute('data-save-choices', String(n));
  }

  function canSaveCurrentSession() {
    return !isEconomyEnabled() || Boolean(state.economy && state.economy.canSaveV3);
  }

  async function refreshSaves() {
    const outcome = await jsonCall('api/multi/saves', 'GET');
    if (outcome.kind !== 'ok' || !outcome.payload) {
      const notice = noticeOf(outcome);
      saveStatus('Could not read the saved games list.', 'bad');
      return;
    }
    state.saves = outcome.payload.slots || [];
    if (outcome.payload.refusal) {
      saveStatus(outcome.payload.refusal.message, 'warn');
    }
    renderSaves();
  }

  function renderSaves() {
    const rows = (state.saves || []).map((slot) => {
      const [word, stateClass] = SAVE_STATE[slot.status] || [slot.status, 'state-corrupt'];
      const actions = [];
      if (slot.canLoad) {
        actions.push(el('button', { type: 'button', class: 'small', 'data-load': slot.slot,
          'aria-label': 'Load saved slot ' + slot.slot }, label('MultiSavesLoad') || 'Load'));
      }
      if (slot.backupExists && slot.recoverable) {
        actions.push(el('button', { type: 'button', class: 'small', 'data-recover': slot.slot, disabled: Boolean(state.inspection),
          'aria-label': 'Restore the verified backup of ' + slot.slot }, label('MultiSavesRecover') || 'Restore backup'));
      }
      return el('tr', null,
        el('td', { class: 'slot-cell' }, el('code', null, slot.slot),
          slot.schemaVersion === 3 ? el('span', { class: 'tag slot-ver' }, 'v3') : null,
          slot.economyEnabled === true ? el('span', { class: 'tag slot-ver' }, 'Money') : null),
        el('td', { class: 'num' }, slot.ecologicalYear === null || slot.ecologicalYear === undefined ? '–' : String(slot.ecologicalYear)),
        el('td', { class: 'num' }, slot.savedUtc || '–'),
        el('td', slot.refusalCode ? { class: stateClass, 'data-refusal-code': slot.refusalCode } : { class: stateClass }, word,
          slot.backupExists && slot.backupLoadable ? el('span', { class: 'note' }, ' · backup available') : null),
        el('td', null, el('div', { class: 'slot-actions' }, ...actions)));
    });
    byId('saves-rows').replaceChildren(...(rows.length > 0 ? rows
      : [el('tr', null, el('td', { colspan: 5, class: 'save-empty' },
        canSaveCurrentSession()
          ? (label('MultiSavesEmpty') || 'No saved slots yet.')
          : 'Built-in stands cannot save while Money is On. Start a Forest Maker woodland for Save v3, or switch Money Off.'))]));
    updateSaveControls();
  }

  function saveNameValid(name) { return /^[a-z0-9][a-z0-9-]{0,47}$/.test(name); }

  export function updateSaveControls() {
    const name = byId('save-slot').value.trim();
    const existing = saveNameValid(name) ? savedSlot(name) : null;
    byId('save-overwrite-wrap').hidden = !existing;
    if (!existing) byId('save-overwrite').checked = false;
    // A survey under inspection is read-only, so saving is refused by the server and disabled here.
    byId('save-do').disabled = !saveNameValid(name) || state.busy || !canSaveCurrentSession() || Boolean(state.inspection);
    renderSaveChoicesWarning();
  }

  export async function onSave() {
    if (!state.view || state.busy || state.inspection) return;
    const slot = byId('save-slot').value.trim();
    if (!saveNameValid(slot)) {
      saveStatus('A slot name is 1–48 lowercase letters, digits or hyphens, starting with a letter or digit. Nothing was written.', 'bad');
      return;
    }
    if (state.lock) {
      saveStatus('Outcome unconfirmed — re-read the current state before saving. Nothing was written.', 'bad');
      return;
    }
    const existing = savedSlot(slot);
    if (existing && !byId('save-overwrite').checked) {
      saveStatus('Slot "' + slot + '" already holds a save. Tick "' + label('MultiSavesOverwrite') + '" to replace it. Nothing was written.', 'warn');
      return;
    }
    await saveStand(slot, Boolean(existing), false);
  }

  async function saveStand(slot, replaceExisting, checkpoint) {
    if (state.busy || !state.view || state.inspection) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const view = state.view;
    const outcome = await jsonCall(checkpoint ? checkpointApi + '/save' : 'api/multi/save', 'POST',
      { fence: currentFence(), slot, replaceExisting });
    state.busy = false;
    document.documentElement.classList.remove('busy');
    if (outcome.kind === 'ok' && outcome.payload && outcome.payload.saved) {
      const saved = outcome.payload.saved;
      const durable = saved.status === 'durablyCommitted';
      state.hasUnsavedProgress = false;
      if (checkpoint) {
        saveStatus(durable ? 'My Stage 3 Checkpoint saved.' : label('MultiSavesDurabilityUnconfirmed'), durable ? 'ok' : 'warn');
        await refreshCheckpoint();
        return;
      }
      hooks.lessonSaved?.(view, saved);
      saveStatus('Saved "' + saved.slot + '" · year ' + saved.ecologicalYear + ' · ' + saved.savedUtc + ' · ' +
        (durable ? label('MultiSavesDurable') : label('MultiSavesDurabilityUnconfirmed')), durable ? 'ok' : 'warn');
      byId('save-overwrite').checked = false;
      announce('Saved slot ' + saved.slot + ' in year ' + saved.ecologicalYear + '.');
      await refreshSaves();
      return;
    }
    const notice = noticeOf(outcome);
    saveStatus('Not saved: ' + notice.message, 'bad');
  }

  export function askLoad(slot) {
    const row = savedSlot(slot);
    if (!row || !row.canLoad || state.busy) return;
    byId('recover-confirm').hidden = true;
    state.recoverSlot = null;
    state.loadSlot = slot;
    byId('load-confirm-text').textContent =
      fill(label('MultiSavesLoadConfirm'), { slot: slot });
    byId('load-confirm').hidden = false;
    // Safe default: loading replaces the live woodland, so the confirmation opens on Cancel (Esc closes the dialog unchanged).
    byId('load-cancel').focus();
  }

  // A load replaces the whole live forest, so every local selection, draft, preview, in-flight request token and pending
  // confirmation of the old session is dropped here BEFORE the new payload is applied.
  function resetForLoad() {
    // Keep only the display choice. The loaded woodland supplies fresh lists.
    const filter = state.candidateFilter;
    resetSessionUiState();
    state.candidateFilter = filter;
  }

  export async function onLoadConfirmed() {
    await loadStand(state.loadSlot, true);
  }

  async function loadStand(slot, confirmDiscardUnsaved, { checkpoint = false, closePanels } = {}) {
    if (!slot || !state.view || state.busy) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const outcome = await jsonCall(checkpoint ? checkpointApi + '/load' : 'api/multi/load', 'POST',
      { fence: currentFence(), slot, confirmDiscardUnsaved });
    state.busy = false;
    document.documentElement.classList.remove('busy');
    byId('load-confirm').hidden = true;
    if (checkpoint) {
      if (outcome.kind !== 'ok' || !outcome.payload?.view || !outcome.payload.restored) {
        const notice = noticeOf(outcome);
        const reason = notice.code.startsWith('Save') ? 'The file is damaged or incompatible with this engine.' :
          notice.code === 'SlotMissing' ? 'The local checkpoint file is missing.' : notice.message;
        saveStatus('Checkpoint not loaded. ' + reason, 'bad');
        return;
      }
      if (!applyPayload(outcome.payload, false, () => {
        resetSessionUiState();
        hooks.resetWalk();
        for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        closePanels();
        hooks.checkpointLoaded(outcome.payload.view.sessionId);
      })) return;
      clearAlert();
      announce('Stage 3 started at Year ' + state.view.source.ecologicalYear + '.');
      hooks.refreshReviewPreview();
      return;
    }
    if (outcome.kind === 'ok' && outcome.payload && outcome.payload.view) {
      const useLaneReads = outcome.payload.view.areas && outcome.payload.view.areas.length >= 3;
      resetForLoad();
      // Bind only a confirmed load, before applyPayload renders the new session.
      hooks.lessonLoaded?.(outcome.payload.view, slot, outcome.payload.restored);
      byId('saves-dialog').close();
      if (useLaneReads) {
        const frame = await refreshMultiStandFrame(null, false, 'Load saved woodland');
        if (frame.kind !== 'ok') return;
      } else {
        applyPayload(outcome.payload, false);
      }
      const info = outcome.payload.restored;
      const draft = info && info.draftOrderCount > 0 ? fill(label('MultiSavesPendingDraft'), { n: info.draftOrderCount }) : null;
      const choicesReset = isEconomyEnabled() && isRackCutWoodland() && state.view.pending.length > 0;
      state.choicesResetByLoad = choicesReset ?
        { sessionId: state.view.sessionId, loaded: new Set(state.view.pending.map((o) => o.areaId + '|' + o.treeId)) } : null;
      const areaScopeText = allAreas().length === 2 ? 'both racks' : ('all ' + allAreas().length + ' racks');
      clearAlert();
      showAlert([
        el('p', { class: 'alert-title' }, 'Loaded "' + slot + '"'),
        el('p', null, 'Year ' + state.view.source.ecologicalYear + ', ' + areaScopeText + ' restored from the save; the session has a new authority, so every earlier token is refused.'),
        draft ? el('p', { class: 'warning' }, draft) : null,
        choicesReset ? el('p', { class: 'warning', 'data-load-choices-reset': '' }, CHOICES_LOADED_AS_SALE_TEXT) : null,
        el('p', null, 'Advance or approve and execute work to continue from here.'),
      ], null, { tier: 'info', id: 'loaded-' + slot });
      announce('Loaded ' + slot + ' in year ' + state.view.source.ecologicalYear + '.' + (draft ? ' ' + draft : '') +
        (choicesReset ? ' ' + CHOICES_LOADED_AS_SALE_TEXT : ''));
      hooks.renderAll();
      hooks.refreshReviewPreview();
      if (state.historyOpen) hooks.loadHistoryIndex(null, false);
      if (byId('side').getAttribute('data-pane') === 'details') hooks.refreshStructure();
      return;
    }
    if (outcome.kind === 'budget') {
      byId('saves-dialog').close();
      showBudgetExceeded('Load saved woodland', outcome.budget);
      return;
    }
    if (outcome.kind === 'refused' && outcome.payload && outcome.payload.view) {
      // The server replaced nothing: it answered with the unchanged live session, so the page keeps working authority.
      if (isMultiLaneStand()) await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Load saved woodland');
      else applyPayload(outcome.payload, false);
      const notice = noticeOf(outcome);
      saveStatus('Load refused: ' + notice.message + ' The current forest is unchanged.', 'bad');
      return;
    }
    const notice = noticeOf(outcome);
    saveStatus('Load not confirmed: ' + notice.message + ' Re-read the current state before trying again.', 'bad');
  }

  export function askRecover(slot) {
    const row = savedSlot(slot);
    if (!row || !row.recoverable || state.busy) return;
    byId('load-confirm').hidden = true;
    state.loadSlot = null;
    state.recoverSlot = slot;
    byId('recover-confirm-text').textContent = fill(label('MultiSavesRecoverConfirm'), { slot: slot });
    byId('recover-confirm').hidden = false;
    byId('recover-cancel').focus();
  }

  export async function onRecoverConfirmed() {
    const slot = state.recoverSlot;
    if (!slot || state.busy) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const outcome = await jsonCall('api/multi/saves/recover', 'POST', { slot });
    state.busy = false;
    document.documentElement.classList.remove('busy');
    byId('recover-confirm').hidden = true;
    state.recoverSlot = null;
    if (outcome.kind === 'ok') {
      saveStatus('Restored the verified backup of "' + slot + '" over its unreadable primary file. Load it to play that forest.', 'ok');
      await refreshSaves();
      return;
    }
    const notice = noticeOf(outcome);
    saveStatus('Backup not restored: ' + notice.message, 'bad');
  }

