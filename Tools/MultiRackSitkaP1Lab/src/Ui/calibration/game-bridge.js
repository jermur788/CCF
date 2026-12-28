// Runs inside the game page the Calibration Workbench shows (calibration/game/multi), beside the game's own unchanged
// modules. It opens straight on the test stand, tells the workbench which tree is selected and when the stand changed, and
// does what the workbench panel asks: select a tree, or read the candidate rings again after a slider moved.

import { state, hooks, rootKey, selectedId } from './store.js';
import { getActiveView25dDiagnostics } from './map/view25d/adapter.js';

const origin = window.location.origin;
const byId = (id) => document.getElementById(id);
let opened = false;
let sent = '';
let shownTree = null;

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

// A newly chosen tree, or the Tree tab opened again, starts at its competitors, not wherever the last tree was scrolled to.
function treeTabToTop() {
  for (let box = byId('tree-panel'); box; box = box.parentElement) box.scrollTop = 0;
}

window.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('[data-pane-button="tree"]')) window.setTimeout(treeTabToTop, 0);
});

function report() {
  if (!opened) { open(); return; }
  const now = rootKey() + '|' + (state.view?.source?.ecologicalYear ?? '') + '|' + (selectedId() || '');
  if (now === sent) return;
  sent = now;
  if (selectedId() !== shownTree) {
    shownTree = selectedId();
    treeTabToTop();
  }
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

// Choosing a tree to compare. A click on a marked tree's numbered competitor normally ticks it for Fell, so while the
// workbench is asking for a tree the click is taken here, before the game sees it: nothing is selected or ticked. A drag still
// moves the map.
let picking = false;
let pressed = null;

function setPicking(on) {
  picking = on;
  pressed = null;
  document.body.classList.toggle('calibration-picking', on);
}

const mapCanvas = (event) => (event.target instanceof Element ? event.target.closest('#view25d-host canvas') : null);

window.addEventListener('pointerdown', (event) => {
  pressed = picking && event.button === 0 && mapCanvas(event) ? { x: event.clientX, y: event.clientY } : null;
}, true);

window.addEventListener('pointerup', (event) => {
  const start = pressed;
  pressed = null;
  const canvas = mapCanvas(event);
  if (!picking || !start || !canvas || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
  event.stopImmediatePropagation();
  canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: event.pointerId, pointerType: event.pointerType, bubbles: true }));
  const hit = getActiveView25dDiagnostics()?.hitTestClientPoint(event.clientX, event.clientY);
  tell({ type: 'picked', treeId: hit?.hitKind === 'tree' ? hit.treeId : null });
}, true);

// A row of the competitor list works too.
window.addEventListener('click', (event) => {
  const row = picking && event.target instanceof Element ? event.target.closest('#competition-content .comp-rows > li') : null;
  const box = row?.querySelector('input[data-draft]');
  if (!box) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  tell({ type: 'picked', treeId: box.dataset.draft });
}, true);

window.addEventListener('keydown', (event) => {
  if (!picking || event.key !== 'Escape') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  tell({ type: 'pick-cancelled' });
}, true);

window.addEventListener('message', (event) => {
  if (event.origin !== origin || event.source !== window.parent || event.data?.source !== 'ccf-calibration') return;
  if (event.data.type === 'select') void select(String(event.data.areaId), String(event.data.treeId));
  if (event.data.type === 'pick') setPicking(event.data.on === true);
  if (event.data.type === 'rules' && opened) {
    state.candidates = null;
    hooks.renderAll();
  }
});

window.setInterval(report, 200);
