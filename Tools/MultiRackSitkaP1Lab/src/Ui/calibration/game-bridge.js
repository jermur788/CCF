// Runs inside the game page the Calibration Workbench shows (calibration/game/multi), beside the game's own unchanged
// modules. It opens straight on the test stand, tells the workbench which tree is selected and when the stand changed, and
// does what the workbench panel asks: select a tree, or read the candidate rings again after a slider moved.

import { state, hooks, rootKey, selectedId } from './store.js';

const origin = window.location.origin;
const byId = (id) => document.getElementById(id);
let opened = false;
let sent = '';

function tell(message) {
  if (window.parent !== window) window.parent.postMessage({ source: 'ccf-calibration-game', ...message }, origin);
}

// The test stand is already chosen on the server, so the introduction and the Starting Menu have nothing to ask.
function open() {
  if (!state.view || !state.woodlandChosen || !document.querySelector('#view25d-host canvas')) return;
  const intro = byId('intro-screen');
  if (intro?.open) {
    intro.dataset.introActive = 'false';
    intro.close();
  }
  const menu = byId('start-menu');
  if (menu && !menu.hidden) {
    const resume = byId('start-resume');
    if (resume && !resume.hidden) resume.click();
    return;
  }
  opened = true;
  if (!state.candidateFilter.crop) byId('branch-crop')?.click(); // the Crop candidate rings are what this page is for
  tell({ type: 'ready' });
}

function report() {
  if (!opened) { open(); return; }
  const now = rootKey() + '|' + (state.view?.source?.ecologicalYear ?? '') + '|' + (selectedId() || '');
  if (now === sent) return;
  sent = now;
  tell({ type: 'changed', treeId: selectedId(), year: state.view?.source?.ecologicalYear ?? 0 });
}

// The same steps as a click on the map, plus centring the view on the tree.
async function select(areaId, treeId) {
  if (!opened || state.batch || state.queueRunning) return;
  if (!(await hooks.focusProposal(areaId, treeId))) return;
  state.areaId = areaId;
  state.selected[areaId] = treeId;
  delete state.drafts[areaId];
  state.competitionTarget = { areaId, treeId };
  hooks.renderAll();
  hooks.refreshCompetition();
}

window.addEventListener('message', (event) => {
  if (event.origin !== origin || event.source !== window.parent || event.data?.source !== 'ccf-calibration') return;
  if (event.data.type === 'select') void select(String(event.data.areaId), String(event.data.treeId));
  if (event.data.type === 'rules' && opened) {
    state.candidates = null;
    hooks.renderAll();
  }
});

window.setInterval(report, 200);
