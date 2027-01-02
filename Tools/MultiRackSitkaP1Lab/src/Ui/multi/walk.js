import { announce, currentFence } from './api.js';
import { POCKET_OBJECTIVE, WALK_OBJECTIVE } from './tutorial/lessons/01-reading-releasing.js';
import { reread } from './commands.js';
import { allAreas, byId, hooks, rackIndex, rackName, readAutoSwitchToFell, readGroundPin, rootKey, state, treeLabel, whenIdle } from './store.js';
import { loadingScreenShown, setLoadingScreenStatus } from './intro/intro.js';

const markNames = { CropTree: 'Crop Tree', HabitatTree: 'Habitat Tree', PendingFell: 'Pending Fell' };

const visits = {
  'follow-up': { rack: 0, title: 'Revisit your marked Crop Trees', mark: true },
  closing: { title: 'Look for different layers of growth' },
};

// Stage 3 is local guidance. The player can plant only on a free marking walk.
function freeLessonWalk(stage) {
  return stage === 'stage-three' || stage === 'plant-beech';
}

// Only the two original starter walks take launcher flags.
export function walkSettings(capabilities, walkKind, approved, rackIndex, stepId, stage) {
  if (capabilities?.contract !== 2) return {};
  const visit = visits[stage];
  const marking = walkKind === 'rack' && capabilities.liveMarking === true && !approved && (!visit || visit.mark === true);
  let objective = null;
  if (visit && walkKind === 'rack' && (visit.rack == null || visit.rack === rackIndex) && (!visit.mark || marking)) {
    objective = { id: 's1-' + stage, title: visit.title };
  } else if (marking && rackIndex === 0) {
    if (stage === 'pocket') objective = POCKET_OBJECTIVE;
    if (stage === 'replicate' && stepId === 'walk-mark') objective = WALK_OBJECTIVE;
  }
  return { walkKind, mode: marking ? 'mark' : 'observe', objective };
}

export function matchesVisit(record, result, view, stage) {
  return Boolean(record?.walkId && result?.state === 'returned' && result.walkId === record.walkId &&
    result.walkKind === 'rack' && record.rackIndex === result.rackIndex && record.mode === result.mode &&
    record.sessionId === view?.sessionId && record.year === view?.source?.ecologicalYear && stage &&
    record.stage === stage && (stage === 'plant-beech'
      ? result.mode === 'mark' && !result.objective
      : result.objective?.id === 's1-' + stage));
}

// The player's 3D preferences, sent with the walk registration only to a server that says it reads them (status
// walkPreferences), because the bridge refuses request members it does not know. Never part of the desktop message.
export function walkPreferences(capabilities, autoSwitchToFell) {
  if (capabilities?.walkPreferences !== true) return {};
  return { preferences: { autoSwitchToFellAfterCropMark: autoSwitchToFell !== false } };
}

export function walkGroundPin(capabilities) {
  const groundPin = readGroundPin();
  return capabilities?.groundPin === true && groundPin ? { groundPin } : {};
}

// Only registration carries the lesson. Free planting walks must keep their objective null.
export function walkLesson(capabilities, lesson) {
  if (capabilities?.walkLesson !== true || lesson?.scenarioId !== 'scenario-1') return {};
  const { lessonId: id, stage } = lesson;
  const plantSpeciesId = stage === 3 ? 'beech' : stage === 4 ? 'sessile-oak' : null;
  return { lesson: plantSpeciesId ? { id, stage, plantSpeciesId } : { id, stage } };
}

export function walkMessage(bridgeUrl, rackIndex, walkKind, settings, walk, stage) {
  const marking = walkKind === 'rack' && settings.mode === 'mark' && walk.mode === 'mark' && walk.walkKind === 'rack';
  if (freeLessonWalk(stage)) {
    if (!marking || settings.objective || walk.objective || walk.rackIndex !== rackIndex || walk.state !== 'opening') return null;
    stage = null;
  }
  if (stage) {
    if (settings.objective?.id !== 's1-' + stage || walk.objective?.id !== settings.objective.id ||
        walk.mode !== settings.mode || walk.state !== 'opening' || walk.rackIndex !== rackIndex ||
        walk.walkKind !== 'rack' || walkKind !== 'rack') return null;
    const visit = visits[stage];
    if (visit) {
      if ((visit.rack != null && visit.rack !== rackIndex) || marking !== Boolean(visit.mark)) return null;
      stage = null;
    } else if (!marking || rackIndex !== 0 || !['pocket', 'replicate'].includes(stage)) return null;
  }
  return { type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex, observeOnly: !marking, walkKind, ...(stage ? { tutorialStage: stage } : {}) };
}

// The calm toast after a returned walk (playtest R3, 2026-12-23: it replaces the manual-dismiss "Draft Return Receipt"). It
// says how many draft marks arrived, by net resulting mark; the Work Plan's "Draft changes" list keeps the tree-by-tree detail.
// A cancelled or expired walk never comes here: that stays a notice the player dismisses (walkSummary).
export function returnToast(walk) {
  if (walk.mode !== 'mark' || walk.walkKind !== 'rack' || walk.state !== 'returned') return walkSummary(walk);
  const rack = 'Rack ' + (walk.rackIndex + 1);
  const removed = walk.changes.filter(change => change.after === null || change.after === undefined).length;
  const staged = walk.changes.length - removed;
  const marks = n => n + (n === 1 ? ' draft mark' : ' draft marks');
  const less = removed ? ' ' + removed + (removed === 1 ? ' mark was' : ' marks were') + ' removed.' : '';
  if (walk.mapOnly) return marks(staged) + ' added on the Stand Map to ' + rack + '.' + less + ' Nothing was approved or felled.';
  // Older replies have no list. Keep their wording and count each surviving draft once.
  const placed = walk.planting?.length ?? 0;
  const clearing = walk.planting?.some(order => order.kind === 'SpotClear');
  let orders = '';
  if (clearing) {
    orders = placed + (placed === 1 ? ' draft order' : ' draft orders') + ' in Work Plan, including Clear undergrowth. ';
  } else if (placed) {
    orders = placed + (placed === 1 ? ' planting order is' : ' planting orders are') + ' in Work Plan. ';
  }
  if (!walk.changes.length) {
    const back = 'Back from your 3D walk of ' + rack + '. ';
    if (!placed) return back + 'No draft marks came back.';
    return back + orders + (clearing ? 'No work was carried out.' : 'Nothing was approved or planted.');
  }
  return marks(staged) + ' arrived from your 3D walk of ' + rack + '.' + less + ' ' + orders +
    (clearing ? 'No work was carried out.' : 'Nothing was approved or felled.');
}

// How long the return toast stays before it fades by itself, and the fade. It never takes focus or blocks a click.
export const TOAST_SHOW_MS = 3400;
export const TOAST_FADE_MS = 450;
const REGISTRATION_KEY = 'ccf.multi.walk-active.v1';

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

// A planting pin stays with its rack even if the player switches racks before walking.
export function walkTarget(active, tutorialStage) {
  const first = tutorialStage(0);
  const index = first === 'follow-up' ? 0 : first === 'plant-beech' ? rackIndex(readGroundPin()?.rackId) : active;
  return { index, stage: tutorialStage(index) };
}

// resumeWoodland shows the woodland under a walk that is already live, and returns true when Scenario 1 is still at its very
// start, so that walk is its opening one. initWalk returns the function that starts Scenario 1's opening walk.
export function initWalk(resumeWoodland, tutorialStage, showArea, tutorialLesson) {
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
  let fallback = null;
  let plantingReturn = null;
  hooks.plantingWalkEnded = () => plantingReturn === state.view?.sessionId;
  hooks.walkUnavailable = stage => Boolean(stage && fallback?.stage === stage && fallback.sessionId === state.view?.sessionId);
  function setFallback(stage) {
    fallback = stage ? { sessionId: state.view?.sessionId, stage } : null;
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

  // A notice the player may need to act on (cancelled, stopped responding, ended, could not start): it stays until dismissed.
  function notice(text) {
    hideToast();
    byId('walk-result').textContent = text;
    banner.hidden = false;
    announce(text);
  }

  // A calm, non-blocking toast for a normal return: shown when the map is visible, faded out by itself (no fade under reduced motion), never
  // focused and never in the way of a click (CSS pointer-events: none). Screen readers hear it through its own polite live
  // region (#walk-toast-live, always in the page), so a later page announcement cannot cut it off; the toast is aria-hidden.
  const toastNode = byId('walk-toast');
  const toastLive = byId('walk-toast-live');
  let liveTimer = 0;
  let toastTimer = 0;
  let toastWait = 0;
  function hideToast() {
    clearTimeout(liveTimer);
    clearTimeout(toastTimer);
    clearInterval(toastWait);
    toastTimer = 0;
    toastWait = 0;
    if (!toastNode) return;
    toastNode.hidden = true;
    delete toastNode.dataset.leaving;
  }
  function toast(text) {
    if (!toastNode) { notice(text); return; }
    banner.hidden = true;
    hideToast();
    // Scenario 1's opening walk returns while the loading screen still covers the woodland: the toast (and its timer) waits
    // until the woodland is in view, so the player really sees it.
    if (loadingScreenShown()) {
      toastWait = setInterval(() => {
        if (loadingScreenShown()) return;
        clearInterval(toastWait);
        toastWait = 0;
        showToast(text);
      }, 150);
      return;
    }
    showToast(text);
  }
  function showToast(text) {
    toastNode.textContent = text;
    delete toastNode.dataset.leaving;
    toastNode.hidden = false;
    if (toastLive) {
      // Cleared first, then filled a moment later, so the same words twice in a row are still read out.
      toastLive.textContent = '';
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { toastLive.textContent = text; }, 60);
    } else announce(text);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    toastTimer = setTimeout(() => {
      if (reduced) { hideToast(); return; }
      toastNode.dataset.leaving = 'true';
      toastTimer = setTimeout(hideToast, TOAST_FADE_MS);
    }, reduced ? TOAST_SHOW_MS + TOAST_FADE_MS : TOAST_SHOW_MS);
  }

  let registration = null;
  try {
    window.sessionStorage.removeItem('ccf.multi.walk-return.v1');
    registration = JSON.parse(window.sessionStorage.getItem(REGISTRATION_KEY));
  } catch { /* An uninterrupted walk still works without storage. */ }
  function remember(record) {
    registration = record;
    try {
      if (record) window.sessionStorage.setItem(REGISTRATION_KEY, JSON.stringify(record));
      else window.sessionStorage.removeItem(REGISTRATION_KEY);
    } catch { /* Keep this page's registration. */ }
  }

  // main.js keeps Scenario 1's opening veil up while a walk is starting, opening or open.
  hooks.walkActive = () => starting || Boolean(current) || dialog.open;

  hooks.resetWalk = () => {
    clearTimeout(timer);
    current = fallback = receiptKey = plantingReturn = null;
    opening = false;
    remember(null);
    hideToast();
    banner.hidden = byId('walk-changes').hidden = true;
    if (dialog.open) dialog.close();
  };

  hooks.renderWalk = () => {
    const reason = unavailable();
    button.disabled = Boolean(reason);
    const stage = tutorialStage(0);
    const followUp = stage === 'follow-up';
    const targetRack = stage === 'plant-beech' ? readGroundPin()?.rackId : state.areaId;
    button.textContent = followUp ? 'Walk Rack 1 in 3D' : 'Walk This Rack in 3D';
    byId('walk-reason').textContent = button.title = reason || (followUp ? button.textContent : 'Walk ' + rackName(targetRack) + ' in 3D');
    if (receiptKey && receiptKey !== rootKey()) {
      receiptKey = null;
      byId('walk-changes').hidden = true;
      banner.hidden = true;
      hideToast();
    }
  };

  // The second half of Rack 1 marked in 2.5D instead of 3D (tutorial walk step). The competition read can finish after the
  // dialog closes. Never overwrite the list for the same draft.
  hooks.mapReceipt = changes => {
    if (dialog.open || receiptKey === rootKey() || !changes?.length) return;
    showChanges({ changes }, 'Draft changes from marking on the Stand Map');
    toast(returnToast({ rackIndex: 0, mode: 'mark', walkKind: 'rack', state: 'returned', changes, mapOnly: true }));
  };

  function showChanges({ changes, planting = [] }, heading = 'Draft changes from your 3D walk') {
    byId('walk-changes').querySelector('h3').textContent = heading;
    const rows = changes.map(({ treeId, before, after }) => {
      const row = document.createElement('li');
      const action = !after ? 'Removed ' + markNames[before] :
        before ? markNames[before] + ' → ' + markNames[after] : markNames[after];
      row.textContent = treeLabel(treeId) + ' · ' + action;
      return row;
    });
    for (const order of planting) {
      const row = document.createElement('li');
      const action = order.kind === 'SpotClear' ? 'Clear undergrowth' : order.kind === 'Shelter' ? 'Tree shelter' : 'Plant';
      row.textContent = order.orderId + ' · ' + action;
      rows.push(row);
    }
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
    const record = registration;
    const expected = currentVisit(result);
    remember(null);
    try {
      await pageIdle();
      // An old undo entry must not reverse a later decision made on the same tree in 3D.
      if (result.changes.length) state.markUndo = state.markUndo.filter(entry =>
        !result.changes.some(c => c.treeId === entry.treeId || entry.treeIds?.includes(c.treeId)));
      if (record?.stage === 'plant-beech' && record.walkId === result.walkId) plantingReturn = record.sessionId;
      await reread(true);
    } finally {
      if (dialog.open) close();
      const refreshed = state.view !== before && state.view?.sessionId === before?.sessionId;
      const matched = refreshed && !state.lock && matchesVisit(record, result, state.view, expected);
      const needsFallback = !matched && record?.stage && record.sessionId === state.view?.sessionId &&
        (!freeLessonWalk(record.stage) || result.state === 'expired');
      if (needsFallback) setFallback(record.stage);
      if (refreshed) {
        showChanges(result);
        if (record?.walkId === result.walkId && record.sessionId === state.view.sessionId) hooks.restoreWalkView?.(record.camera);
        const welcome = matched && hooks.walkFinished?.(result, expected, record.automatic);
        // Only a successful visit can open a welcome. Start the entire receipt (including its live text)
        // after dismissal. A newer notice or a changed woodland takes priority over an old receipt.
        if (welcome) {
          welcome.addEventListener('close', () => {
            if (banner.hidden && receiptKey === rootKey()) toast(returnToast(result));
          }, { once: true });
        } else if (needsFallback) {
          notice(returnToast(result).replace(/\.$/, '') + '. Try Walk This Rack in 3D again or use the Stand Map.');
        } else if (result.state === 'returned') toast(returnToast(result));
        else notice(returnToast(result));
      } else {
        notice('Walk ended. Re-read the woodland to check the current Work Plan.');
      }
    }
  }

  function currentVisit(result) {
    return tutorialStage(result.rackIndex);
  }

  function openingTitle(index) {
    return opening ? 'Rack 1 · Choose trees in 3D' : 'Opening ' + (index == null ? 'the woodland' : 'Rack ' + (index + 1)) + ' in 3D…';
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
    const message = !waiting ? 'Return to the Stand Map when you’re ready.' :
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
      if (walk.walkId === current.walkId && (walk.state === 'opening' || walk.state === 'walking')) show(walk);
      else if (walk.walkId === current.walkId) await finish(walk);
      else {
        remember(null);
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
      if (current && result.walkId === current.walkId) await finish(result);
      else throw Error('Walk changed');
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
    const resets = state.sessionResets;
    try {
      const walk = await request('walk');
      if (current || starting || state.sessionResets !== resets) return;
      if (registration?.walkId && registration.walkId === walk.walkId && ['returned', 'cancelled', 'expired'].includes(walk.state)) {
        resumeWoodland();
        await finish(walk);
      } else if (walk.state === 'opening' || walk.state === 'walking') {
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
    let stage = null;
    const retry = intro ? 'You can start Scenario 1 here.' : 'Please try again.';
    starting = true;
    opening = intro;
    banner.hidden = true;
    hideToast();
    try {
      await pageIdle();
      const host = window.chrome?.webview;
      const attached = typeof host?.postMessage === 'function';
      // Without the desktop app Scenario 1 simply begins. Nor does its walk ever open on another woodland.
      if (state.view?.sessionId !== sessionId) return;
      const reason = unavailable();
      if (reason) { close(); notice(reason); return; }
      const target = intro ? { index: 0, stage: 'pocket' } : walkTarget(rackIndex(state.areaId), tutorialStage);
      const index = target.index;
      stage = target.stage;
      if (freeLessonWalk(stage) && state.view.approved) {
        close();
        notice('Choose Edit plan in Work Plan before planting in 3D.');
        return;
      }
      if (!attached) {
        if (freeLessonWalk(stage)) {
          setFallback(stage);
          notice('A 3D walk needs the desktop app. You can plant on the Stand Map.');
          return;
        }
        if (stage) {
          setFallback(stage);
          if (!intro) notice('Continue marking on the Stand Map. A 3D walk needs the desktop app (CCFSimulator.exe).');
          return;
        }
        notice('To walk a rack in 3D, please open the unified desktop app (CCFSimulator.exe).');
        return;
      }
      if (stage && (!visits[stage] || visits[stage].mark) && state.view.approved) {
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
      if (stage === 'follow-up' && rackIndex(state.areaId) !== index) {
        await showArea(allAreas()[index].areaId);
        await pageIdle();
        if (state.view?.sessionId !== sessionId || tutorialStage(index) !== stage) return;
        if (rackIndex(state.areaId) !== index || unavailable() || state.view.approved) {
          notice('Check Rack 1 and the Work Plan before starting the walk.');
          return;
        }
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
      const pin = walkGroundPin(capabilities);
      const canPlant = settings.mode === 'mark' && capabilities.draftPlanting === true &&
        capabilities.draftPlantingRemoval === true && (stage !== 'plant-beech' ||
          (pin.groundPin && index >= 0 && rackIndex(pin.groundPin.rackId) === index));
      if (freeLessonWalk(stage) ? !canPlant : stage && !settings.objective) {
        close();
        setFallback(stage);
        notice('This walk is unavailable. Try again or use the Stand Map.');
        return;
      }
      const walk = await request('walk', { rackIndex: index, fence, ...settings,
        ...walkPreferences(capabilities, readAutoSwitchToFell()), ...pin, ...walkLesson(capabilities, tutorialLesson()) });
      const message = walkMessage(bridgeUrl, index, walkKind, settings, walk, stage);
      show(walk);
      if (!message || sessionId !== state.view?.sessionId) {
        remember(null);
        if (sessionId === state.view?.sessionId) setFallback(stage);
        await stop();
        return;
      }
      remember({ walkId: walk.walkId, mode: walk.mode, stage, automatic: intro, rackIndex: index, sessionId,
        year: state.view.source.ecologicalYear, camera: hooks.walkView?.() });
      plantingReturn = null;
      setFallback(null);
      try {
        host.postMessage(message);
      } catch {
        remember(null);
        setFallback(stage);
        await stop();
        if (!dialog.open) notice('The desktop app could not open the 3D view. ' + retry);
      }
    } catch {
      close();
      setFallback(stage);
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
