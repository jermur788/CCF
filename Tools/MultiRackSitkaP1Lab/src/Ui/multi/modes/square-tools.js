// Temporary Stand Map controls. Light reads never select a square or publish a frame.
import { el, fixed, lightIndexText } from '../dom.js';
import { showPane } from '../panels/work-plan.js';
import { areaView, byId, cellName, lightWord, pct1, plantingSquareFree, PLANTING_LIGHT, rootKey, state, visibleLensIds } from '../store.js';
import { cellAtPoint, inspectCellAtPoint, pinPoint, readCell, setLens, setMapMode, toggleCellPin } from './interactive.js';

let revision = 0;
let hoverTimer;
let preview;
let selected;

export function squareToolsAvailable() {
  return state.scenarioOneWoodland && !state.inspection && visibleLensIds(state.lensLimit).includes('regeneration');
}

export function dismissSquare() {
  const open = Boolean(preview || selected);
  clearTimeout(hoverTimer);
  revision++;
  preview = selected = null;
  if (open) byId('square-actions').hidden = byId('square-light').hidden = true;
  return open;
}

// Keep the card beside the point, clear of the inspector and floating controls.
function place(box, x, y) {
  box.hidden = false;
  const { width, height } = box.getBoundingClientRect();
  const map = byId('view25d-host').getBoundingClientRect();
  const right = state.inspectorCollapsed ? map.right : byId('side').getBoundingClientRect().left;
  const top = Math.max(map.top, byId('map-status').getBoundingClientRect().bottom,
    byId('menu-open').getBoundingClientRect().bottom) + 10;
  const bottom = document.querySelector('.ov-foot').getBoundingClientRect().top - 8;
  const obstacles = [...document.querySelectorAll('#tutorial-dock, #woodland-minimap, #inspector-toggle, .ground-pin')]
    .map(node => node.getBoundingClientRect());
  const candidates = [[x + 20, y - height / 2], [x - width - 20, y - height / 2],
    [x - width / 2, y + 22], [x - width / 2, y - height - 22]];
  // The spare strip between the lesson and inspector is always clear at 1280 × 720.
  candidates.push([byId('tutorial-dock').getBoundingClientRect().right + 10, y - height / 2]);
  let best = Infinity;
  for (const [left, above] of candidates) {
    const l = Math.max(map.left + 8, Math.min(left, right - width - 8));
    const t = Math.max(top, Math.min(above, bottom - height));
    const overlap = obstacles.some(r => r.width && l < r.right + 6 && l + width > r.left - 6 &&
      t < r.bottom + 6 && t + height > r.top - 6);
    const coversPoint = x > l - 12 && x < l + width + 12 && y > t - 12 && y < t + height + 12;
    const cost = (overlap ? innerWidth : 0) + (coversPoint ? innerHeight : 0) +
      Math.hypot(l + width / 2 - x, t + height / 2 - y);
    if (cost >= best) continue;
    best = cost;
    box.style.left = (l - map.left) + 'px';
    box.style.top = (t - map.top) + 'px';
  }
}

async function lightAt(hit, x, y, hover) {
  if (state.busy || state.lock || state.mapMode !== 'plant' || !squareToolsAvailable()) return;
  const cell = hit && cellAtPoint(hit.areaId, hit.u, hit.v);
  if (!cell) return;
  const request = revision;
  preview = { cell, hover, key: rootKey() };
  const reply = await readCell(hit.areaId, cell);
  if (request !== revision || state.mapMode !== 'plant' || preview.key !== rootKey()) return;
  const c = reply.payload?.cell;
  const box = byId('square-light');
  if (reply.kind !== 'ok' || !c) {
    box.textContent = 'Could not read this square. Try again.';
  } else {
    const band = lightWord(c.lightIndex);
    const species = byId('plant-species');
    const guide = band.startsWith('Very shaded')
      ? 'Very shaded is poor for ' + species.selectedOptions[0].textContent + '.'
      : PLANTING_LIGHT[species.value];
    const cover = value => value == null ? 'not modelled' : pct1(value);
    box.replaceChildren(
      el('strong', null, cellName(c)),
      el('div', null, band + ' · Light index ' + lightIndexText(c.lightIndex)),
      el('div', null, 'Bramble ' + cover(c.bramble) + ' · Bracken ' + cover(c.bracken)),
      el('div', null, 'Browse pressure ' + (c.browsePressure == null ? 'not modelled' : fixed(c.browsePressure, 2))),
      el('strong', null, plantingSquareFree(state.ecology, c) ? 'Free of planted or planned saplings' : 'Planted or planned sapling here'),
      el('div', null, guide));
  }
  place(box, x, y);
}

export function plantHover(x, y, hitTest) {
  if (!squareToolsAvailable() || (preview && !preview.hover)) return;
  clearTimeout(hoverTimer);
  if (preview) {
    const hit = hitTest(x, y);
    if (hit && cellAtPoint(hit.areaId, hit.u, hit.v) === preview.cell) return;
    dismissSquare();
  }
  hoverTimer = setTimeout(() => lightAt(hitTest(x, y), x, y, true), 450);
}

export function leavePlant() {
  clearTimeout(hoverTimer);
  if (preview?.hover) dismissSquare();
}

export function openActions() {
  const c = state.cellDetail;
  if (!squareToolsAvailable() || state.mapMode !== 'cell' || state.busy || state.lock || state.cellLoading || c?.areaId !== state.areaId ||
      !pinPoint(c, areaView(c.areaId))) return false;
  const marker = document.querySelector('.inspected-square');
  if (!marker) return false;
  const r = marker.getBoundingClientRect();
  selected = c;
  byId('square-title').textContent = cellName(c);
  byId('square-plant').disabled = Boolean(state.view.approved);
  byId('square-pin').disabled = byId('cell-pin').classList.contains('is-pinned');
  place(byId('square-actions'), r.left + r.width / 2, r.top + r.height / 2);
  byId('square-actions').querySelector('button:enabled')?.focus({ preventScroll: true });
  return true;
}

export async function squareClick(hit, x, y) {
  if (!squareToolsAvailable() || state.busy || state.batch || state.queueRunning || state.lock) return;
  dismissSquare();
  if (state.mapMode === 'plant') return lightAt(hit, x, y, false);
  if (state.mapMode !== 'cell') return;
  const request = revision;
  state.areaId = hit.areaId;
  showPane('tree', { callerDraws: true });
  const cell = await inspectCellAtPoint(hit.areaId, hit.u, hit.v);
  if (cell && revision === request) openActions();
}

export function wireSquares(plantAt) {
  const box = byId('square-actions');
  document.addEventListener('pointerdown', e => {
    if (!box.contains(e.target)) dismissSquare();
  }, true);
  window.addEventListener('resize', dismissSquare);
  // Keyboard zoom clicks the pad without a pointerdown or focus change.
  for (const id of ['zoom-in', 'zoom-out']) byId(id).addEventListener('click', dismissSquare);
  document.addEventListener('focusin', e => {
    if ((preview || selected) && !box.contains(e.target)) dismissSquare();
  });
  byId('plant-species').addEventListener('change', dismissSquare);
  byId('square-pin').addEventListener('click', () => {
    if (!selected || selected !== state.cellDetail) return;
    dismissSquare();
    toggleCellPin();
    byId('cell-pin').focus();
  });
  byId('square-plant').addEventListener('click', () => {
    if (!selected || selected !== state.cellDetail || state.busy) return;
    const area = areaView(selected.areaId);
    const point = pinPoint(selected, area);
    dismissSquare();
    if (state.lens !== 'regeneration') setLens('regeneration');
    setMapMode('plant');
    plantAt(area.areaId, point.x - area.extent.minXM, area.extent.minZM + area.extent.sideM - point.z, point.x, point.z);
    byId('plant-species').focus();
  });
}
