// The workbench's side of the game page: the frame and the few messages between them (game-bridge.js is the other side).

import { byId } from './dom.js';

const frame = () => byId('game');

export function initGame({ onReady, onChanged, onPicked, onPickCancelled }) {
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== frame().contentWindow || event.data?.source !== 'ccf-calibration-game') return;
    if (event.data.type === 'ready') onReady();
    if (event.data.type === 'changed') onChanged(event.data.treeId || null, event.data.year);
    if (event.data.type === 'picked') onPicked(event.data.treeId || null);
    if (event.data.type === 'pick-cancelled') onPickCancelled();
  });
  frame().src = 'calibration/game/multi';
}

function tell(message) {
  frame().contentWindow?.postMessage({ source: 'ccf-calibration', ...message }, window.location.origin);
}

/** After Reset Stand or a stand switch: a new wood, so the game page starts again on it. */
export function reloadGame() {
  frame().contentWindow.location.reload();
}

export function showTree(areaId, treeId) {
  tell({ type: 'select', areaId, treeId });
}

/** While on, the next tree clicked in the game page is reported as picked and nothing else happens to it. */
export function pickTree(on) {
  tell({ type: 'pick', on });
}

/** The candidate rules changed (a slider moved): the rings are read again. */
export function rereadCandidates() {
  tell({ type: 'rules' });
}
