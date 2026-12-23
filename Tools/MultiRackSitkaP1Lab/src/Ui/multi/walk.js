import { announce, currentFence } from './api.js';
import { POCKET_OBJECTIVE, WALK_OBJECTIVE } from './tutorial/lessons/01-reading-releasing.js';
import { reread } from './commands.js';
import { byId, hooks, rackIndex, rackName, rootKey, state, treeLabel, whenIdle } from './store.js';
import { loadingScreenShown, setLoadingScreenStatus } from './intro/intro.js';

const markNames = { CropTree: 'Crop Tree', HabitatTree: 'Habitat Tree', PendingFell: 'Pending Fell' };

// Older servers accept only rackIndex and fence. Both the request and the server reply must permit marking.
export function walkSettings(capabilities, walkKind, approved, rackIndex, stepId, stage) {
  if (capabilities?.contract !== 2) return {};
  const marking = walkKind === 'rack' && capabilities.liveMarking === true && !approved;
  const objective = !marking || rackIndex !== 0 ? null : stage === 'pocket' ? POCKET_OBJECTIVE :
    stage === 'replicate' && stepId === 'walk-mark' ? WALK_OBJECTIVE : null;
  return { walkKind, mode: marking ? 'mark' : 'observe', objective };
}

export function walkMessage(bridgeUrl, rackIndex, walkKind, settings, walk, stage) {
  const marking = walkKind === 'rack' && settings.mode === 'mark' && walk.mode === 'mark' && walk.walkKind === 'rack';
  if (stage && (!marking || walk.state !== 'opening' || walk.rackIndex !== rackIndex ||
      !(stage === 'replicate' || (stage === 'pocket' && rackIndex === 0)))) return null;
  return { type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex, observeOnly: !marking, walkKind, ...(stage ? { tutorialStage: stage } : {}) };
}

export function returnReceipt(walk) {
  if (walk.mode !== 'mark' || walk.walkKind !== 'rack' || walk.state !== 'returned') return walkSummary(walk);
  const count = mark => walk.changes.filter(change => change.after === mark).length;
  const removed = count(null);
  const staged = walk.changes.length - removed;
  const source = walk.mapOnly ? '2.5D Draft Return Receipt' : '3D Draft Return Receipt';
  const heading = source + ' · Rack ' + (walk.rackIndex + 1) + ' — ' + staged + (staged === 1 ? ' mark staged' : ' marks staged');
  const totals = 'Crop Trees: ' + count('CropTree') + ' · Habitat Trees: ' + count('HabitatTree') +
    ' · Pending Fell proposals: ' + count('PendingFell') + (removed ? ' · Removed: ' + removed : '');
  const review = staged ? 'Your draft Work Plan is awaiting your approval. ' : '';
  return heading + '\n' + totals + '\n' + review + 'Nothing was automatically approved or felled.';
}

export function walkSummary({ state: outcome, changes }) {
  const title = outcome === 'expired' ? 'The 3D view stopped responding' :
    outcome === 'cancelled' ? '3D walk cancelled' : 'Returned from 3D walk';
  if (!changes.length) return title;
  const added = changes.filter(c => !c.before).length;
  const removed = changes.filter(c => !c.after).length;
  const swapped = changes.length - added - removed;
  const count = n => n + (n === 1 ? ' mark' : ' marks');
  if (!removed && !swapped) {
    const verb = outcome === 'returned' ? ' added to' : (added === 1 ? ' stays in' : ' stay in');
    return title + ' — ' + count(added) + verb + ' your draft Work Plan';
  }
  const parts = [];
  if (added) parts.push(count(added) + ' added');
  if (removed) parts.push(count(removed) + ' removed');
  if (swapped) parts.push(count(swapped) + ' changed');
  return title + ' — ' + parts.join(', ') + ' in your draft Work Plan';
}

function unavailable() {
  if (state.inspection) return 'Return to your woodland after the survey to walk a rack.';
  if (state.historyOpen) return 'Close History to walk the current woodland.';
  if (!state.woodlandChosen || !state.view || rackIndex(state.areaId) < 0) return 'Choose a live rack first.';
  if (state.lock) return 'Re-read the woodland before starting a walk.';
  if (state.batch || state.queueRunning) return 'Wait for the Work Plan changes to finish.';
  return '';
}

// resumeWoodland shows the woodland under a walk that is already live, and returns true when Scenario 1 is still at its very
// start, so that walk is its opening one. initWalk returns the function that starts Scenario 1's opening walk.
export function initWalk(resumeWoodland, tutorialStage) {
  const button = byId('walk-rack');
  const dialog = byId('walk-dialog');
  const cancel = byId('walk-cancel');
  const back = byId('walk-back');
  const proceed = byId('walk-continue');
  const status = byId('walk-status');
  const title = byId('walk-title');
  const banner = byId('walk-banner');
  const bridgeUrl = new URL('api/unity-bridge/', location.href).href;
  const life = new AbortController();
  const options = { signal: life.signal };
  let timer, openedAt, current, receiptKey;
  let unavailableSession = null;
  hooks.walkUnavailable = () => unavailableSession === state.view?.sessionId;
  function setFallback(unavailable) {
    unavailableSession = unavailable ? state.view?.sessionId : null;
    hooks.renderAll();
  }
  let checking = false;
  let starting = false;
  let opening = false; // Scenario 1's opening walk: it ends in Step 1 rather than back on the walk button

  // Some commands set state.busy without a promise to wait for.
  async function pageIdle() {
    while (state.busy) await (whenIdle() || new Promise(resolve => setTimeout(resolve, 50)));
  }

  async function bridgeRequest(path, body) {
    const response = await fetch(bridgeUrl + path, {
      method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: JSON.stringify(body), signal: AbortSignal.any([life.signal, AbortSignal.timeout(5000)]),
    });
    if (!response.ok) throw Error('Walk unavailable');
    return response.json();
  }

  async function request(path, body) {
    const walk = await bridgeRequest(path, body);
    if (walk?.state === 'idle' || (walk?.walkId && Array.isArray(walk.changes) &&
        ['opening', 'walking', 'returned', 'cancelled', 'expired'].includes(walk.state))) return walk;
    throw Error('Unreadable walk status');
  }

  function notice(text) {
    byId('walk-result').textContent = text;
    banner.hidden = false;
    announce(text);
  }

  // main.js keeps Scenario 1's opening veil up while a walk is starting, opening or open.
  hooks.walkActive = () => starting || Boolean(current) || dialog.open;

  hooks.renderWalk = () => {
    const reason = unavailable();
    button.disabled = Boolean(reason);
    byId('walk-reason').textContent = button.title = reason || 'Walk ' + rackName(state.areaId) + ' in 3D';
    if (receiptKey && receiptKey !== rootKey()) {
      receiptKey = null;
      byId('walk-changes').hidden = true;
      banner.hidden = true;
    }
  };

  // The competition read can finish after the dialog closes. Never overwrite a receipt for the same draft.
  hooks.mapReceipt = changes => {
    if (dialog.open || receiptKey === rootKey() || !changes?.length) return;
    showChanges(changes, '2.5D Draft Return Receipt');
    notice(returnReceipt({ rackIndex: 0, mode: 'mark', walkKind: 'rack', state: 'returned', changes, mapOnly: true }));
  };

  function showChanges(changes, heading = '3D Draft Return Receipt · Draft changes') {
    byId('walk-changes').querySelector('h3').textContent = heading;
    const rows = changes.map(({ treeId, before, after }) => {
      const row = document.createElement('li');
      const action = !after ? 'Removed ' + markNames[before] :
        before ? markNames[before] + ' → ' + markNames[after] : markNames[after];
      row.textContent = treeLabel(treeId) + ' · ' + action;
      return row;
    });
    byId('walk-marks').replaceChildren(...rows);
    byId('walk-changes').hidden = !rows.length;
    receiptKey = rootKey();
  }

  function close() {
    clearTimeout(timer);
    current = null;
    dialog.close();
    (opening ? byId('map-heading') : button).focus();
  }

  async function finish(result) {
    clearTimeout(timer);
    current = null;
    cancel.hidden = true;
    back.hidden = false;
    back.focus();
    status.textContent = 'Refreshing the woodland…';
    const before = state.view;
    try {
      await pageIdle();
      // An old undo entry must not reverse a later decision made on the same tree in 3D.
      if (result.changes.length) state.markUndo = state.markUndo.filter(entry =>
        !result.changes.some(c => c.treeId === entry.treeId || entry.treeIds?.includes(c.treeId)));
      await reread(true);
    } finally {
      if (dialog.open) close();
      if (result.state !== 'returned') setFallback(true);
      if (state.view !== before && state.view?.sessionId === before?.sessionId) {
        showChanges(result.changes);
        notice(returnReceipt(result));
      } else {
        notice('Walk ended. Re-read the woodland to check the current Work Plan.');
      }
      // Every finished walk, whatever its outcome: the tutorial opens Rack 1's second half after a walk of Rack 1.
      if (typeof hooks.walkFinished === 'function') hooks.walkFinished(result);
    }
  }

  function openingTitle(index) {
    return opening ? 'Rack 1 · Mark your first group in 3D' : 'Opening ' + (index == null ? 'the woodland' : 'Rack ' + (index + 1)) + ' in 3D…';
  }

  function show(walk) {
    const rack = walk.rackIndex == null ? 'the woodland' : 'Rack ' + (walk.rackIndex + 1);
    if (walk.walkId !== current?.walkId) {
      openedAt = Date.now();
      back.hidden = true;
    }
    current = walk;
    proceed.hidden = true;
    cancel.hidden = cancel.disabled = false;
    const waiting = walk.state === 'opening';
    title.textContent = waiting ? openingTitle(walk.rackIndex) : 'Walking ' + (opening ? 'the woodland' : rack) + ' in 3D…';
    // The 3D menu's own button may still carry an older name, so describe the choice rather than quote it.
    const message = !waiting ? 'When you’re finished, press Esc (or F10) and choose to return to the Woodland Map.' :
      Date.now() - openedAt < 20000 ? (walk.mode === 'mark' ? walk.objective?.title || 'Your marks go into the draft Work Plan as you spray them.' :
        'The 3D view is opening. You can cancel at any time.') :
        'The 3D view has not opened yet. You can wait' + (opening ? ', or cancel to start Scenario 1.' : ' or cancel and try again.');
    if (status.textContent !== message) status.textContent = message;
    // The loading screen behind the dialog names the same moment (the opening walk keeps its own woodland wording).
    if (!opening && loadingScreenShown()) setLoadingScreenStatus(waiting ? openingTitle(walk.rackIndex) : 'Walking ' + rack + ' in 3D…');
    if (!dialog.open) dialog.showModal();
    if (!dialog.contains(document.activeElement) || document.activeElement === dialog) cancel.focus();
    clearTimeout(timer);
    timer = setTimeout(poll, 1000);
  }

  async function poll() {
    const asked = current;
    try {
      const walk = await request('walk');
      if (!current || current !== asked || cancel.disabled) return;
      if (walk.state === 'opening' || walk.state === 'walking') show(walk);
      else if (walk.walkId === current.walkId) await finish(walk);
      else {
        close();
        await reread(true);
        notice('The walk changed. Check the current Work Plan.');
      }
    } catch {
      if (!current || current !== asked || cancel.disabled || life.signal.aborted) return;
      status.textContent = 'Could not check the 3D view. Retrying… You can still cancel.';
      timer = setTimeout(poll, 1500);
    }
  }

  async function stop() {
    if (!current || cancel.disabled) return;
    clearTimeout(timer);
    cancel.disabled = true;
    try {
      const result = await request('walk/cancel', { walkId: current.walkId });
      if (current) await finish(result);
    } catch {
      if (!current || life.signal.aborted) return;
      cancel.disabled = false;
      status.textContent = 'Could not confirm cancellation. Try again or go back. Editing may still be locked.';
      back.hidden = false;
      cancel.focus();
      timer = setTimeout(poll, 3000);
    }
  }

  // Also recover a lock acquired independently, including a refusal while a save dialog is open.
  hooks.checkWalk = async () => {
    if (current || checking || starting) return;
    checking = true;
    try {
      const walk = await request('walk');
      if (current || starting) return;
      if (walk.state === 'opening' || walk.state === 'walking') {
        opening = resumeWoodland();
        if (typeof hooks.showLoadingScreen === 'function') hooks.showLoadingScreen(opening ? 'Opening the woodland in 3D…' : openingTitle(walk.rackIndex));
        show(walk);
      }
    } catch {
      notice('Could not check the 3D view. Try again from Walk This Rack in 3D.');
    } finally { checking = false; }
  };

  async function start(confirmed, intro = false) {
    if (starting || current) return;
    const walkKind = 'rack';
    const sessionId = state.view?.sessionId;
    const retry = intro ? 'You can start Scenario 1 here.' : 'Please try again.';
    starting = true;
    opening = intro;
    banner.hidden = true;
    try {
      await pageIdle();
      const host = window.chrome?.webview;
      const attached = typeof host?.postMessage === 'function';
      // Without the desktop app Scenario 1 simply begins. Nor does its walk ever open on another woodland.
      if (intro && state.view?.sessionId !== sessionId) return;
      const reason = unavailable();
      if (reason) { close(); notice(reason); return; }
      const index = intro ? 0 : rackIndex(state.areaId);
      const stage = intro ? 'pocket' : tutorialStage(index);
      if (!attached) {
        if (stage) {
          setFallback(true);
          if (!intro) notice('Continue marking in 2.5D. A 3D walk needs the desktop app (CCFSimulator.exe).');
          return;
        }
        notice('To walk a rack in 3D, please open the unified desktop app (CCFSimulator.exe).');
        return;
      }
      if (stage && state.view.approved) {
        close();
        notice('Finish or cancel the approved Work Plan before marking in 3D.');
        return;
      }
      if (state.view.approved && !confirmed && !intro) {
        title.textContent = 'Your Work Plan is approved';
        status.textContent = 'You can walk this rack, but you cannot add marks until you cancel the approved Work Plan.';
        cancel.hidden = true;
        back.hidden = proceed.hidden = false;
        dialog.showModal();
        back.focus();
        return;
      }
      title.textContent = openingTitle(index);
      status.textContent = 'Checking the woodland…';
      // Every 3D entry uses the page's one loading screen; Scenario 1's opening walk already raised it (main.js).
      if (!intro && typeof hooks.showLoadingScreen === 'function') hooks.showLoadingScreen(openingTitle(index));
      back.hidden = proceed.hidden = cancel.hidden = true;
      if (!dialog.open) dialog.showModal();
      const fence = currentFence();
      const capabilities = await bridgeRequest('status').catch(() => null);
      const stepId = byId('learn-step').querySelector('[data-tutorial-step-id]')?.dataset.tutorialStepId;
      const settings = walkSettings(capabilities, walkKind, state.view.approved, index, stepId, stage);
      if (stage && settings.mode !== 'mark') {
        close();
        setFallback(true);
        notice('Live marking is unavailable. Continue in 2.5D.');
        return;
      }
      const walk = await request('walk', { rackIndex: index, fence, ...settings });
      const message = walkMessage(bridgeUrl, index, walkKind, settings, walk, stage);
      show(walk);
      if (!message || sessionId !== state.view?.sessionId) {
        await stop();
        return;
      }
      setFallback(message.observeOnly);
      try {
        host.postMessage(message);
      } catch {
        await stop();
        if (!dialog.open) notice('The desktop app could not open the 3D view. ' + retry);
      }
    } catch {
      close();
      setFallback(true);
      notice('Could not start the walk. ' + (intro ? retry : 'Re-read the woodland and try again.'));
      starting = false;
      await hooks.checkWalk();
    } finally { starting = false; }
  }

  button.addEventListener('click', () => start(false), options);
  proceed.addEventListener('click', () => start(true), options);
  back.addEventListener('click', close, options);
  cancel.addEventListener('click', stop, options);
  byId('walk-dismiss').addEventListener('click', () => { banner.hidden = true; button.focus(); }, options);
  dialog.addEventListener('cancel', event => event.preventDefault(), options);
  window.addEventListener('keydown', event => {
    if (!dialog.open) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape' || event.key === 'F10' || (event.repeat && [' ', 'Enter'].includes(event.key))) event.preventDefault();
    if (event.key === 'Tab') {
      event.preventDefault();
      const choices = [back, proceed, cancel].filter(node => !node.hidden && !node.disabled);
      const next = choices.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
      choices[(next + choices.length) % choices.length]?.focus();
    }
  }, { ...options, capture: true });
  window.addEventListener('pagehide', event => {
    clearTimeout(timer);
    if (!event.persisted) life.abort();
  }, options);
  window.addEventListener('pageshow', event => {
    if (event.persisted) current ? poll() : hooks.checkWalk();
  }, options);
  return () => start(true, true);
}
