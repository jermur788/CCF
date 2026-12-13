// Inspector tree portrait: a small Botanical Ink & Wash illustration of the selected tree beside its title.
// Presentation only: the picture is chosen from what the engine already records for the tree (Habitat Tree designation,
// Crop Tree designation, pruning lifts). The page does no forestry calculation here.
import { isHabitatTree, pruneStatusOf, s4Tree, speciesOf, state } from '../store.js';
import { TREE_ILLUSTRATIONS } from './tree-illustrations.js';

// Which of the four pictures fits the tree. Habitat Tree wins, then Crop Tree, then a tree with any recorded pruning lift,
// otherwise the standard woodland picture.
export function portraitState(facts) {
  // Habitat Tree is checked before Crop Tree on purpose: a retained Habitat Tree that is also a Crop Tree shows the
  // Habitat portrait, even where a badge elsewhere in the inspector highlights its Crop Tree status.
  if (facts.isHabitat) return 'habitat';
  if (facts.isCrop) return 'crop';
  if (facts.prunedLifts > 0) return 'pruned';
  return 'woodland';
}

// The SVG text for a species and state, or null when there is no picture (for example Scots pine).
export function portraitSvg(speciesId, stateName) {
  const set = Object.prototype.hasOwnProperty.call(TREE_ILLUSTRATIONS, speciesId) ? TREE_ILLUSTRATIONS[speciesId] : null;
  return set && typeof set[stateName] === 'string' ? set[stateName] : null;
}

// The tree's species, or null while it is not known yet. The engine lists only non-Sitka trees in
// ecology.speciesByTreeId (a tree it leaves out is Sitka spruce), so the Sitka default in speciesOf is only safe once that
// map has arrived. Before then, or for a listed tree with an empty species, there is no portrait, so a beech or other
// species never briefly shows a Sitka spruce picture.
function knownSpeciesOf(treeId) {
  const map = state.ecology && state.ecology.speciesByTreeId;
  if (!map || typeof map !== 'object') return null;
  if (Object.prototype.hasOwnProperty.call(map, treeId) && !(typeof map[treeId] === 'string' && map[treeId])) return null;
  return speciesOf(treeId);
}

// The pruning lifts the engine has recorded for the tree (the larger of the two read-outs the inspector already shows).
function recordedLifts(areaId, treeId) {
  const ps = pruneStatusOf(areaId, treeId);
  const s4 = s4Tree(areaId, treeId);
  const fromStatus = ps && Number.isFinite(ps.lifts) ? ps.lifts : 0;
  const fromStage4 = s4 && Number.isFinite(s4.pruningLifts) ? s4.pruningLifts : 0;
  return Math.max(fromStatus, fromStage4);
}

// The portrait for a tree, or null when it gets none: no tree, a dead or felled tree, a species not known yet, or a species
// without pictures (every species apart from Sitka spruce, Sessile oak and European beech).
export function portraitFor(areaId, tree, item) {
  if (!tree || !item || !tree.isLiving || item.status === 'Felled') return null;
  const speciesId = knownSpeciesOf(tree.treeId);
  if (!speciesId || !portraitSvg(speciesId, 'woodland')) return null;
  const stateName = portraitState({
    isHabitat: isHabitatTree(areaId, tree.treeId),
    isCrop: Boolean(item.isCrop),
    prunedLifts: recordedLifts(areaId, tree.treeId),
  });
  const markup = portraitSvg(speciesId, stateName);
  return markup ? { speciesId, stateName, markup } : null;
}

// The portrait box at the start of the inspector header, added once. Returns null on a page without that header (or a
// test DOM without querySelector / DOMParser), so the inspector keeps working without a portrait. The picture is
// decorative (the title beside it names the tree), so the box is hidden from screen readers.
function portraitBox() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function' || typeof DOMParser === 'undefined') return null;
  const head = document.querySelector('#inspector-body .ref-head');
  if (!head || !head.querySelector('.ref-id')) return null;
  let box = document.getElementById('insp-portrait');
  if (!box) {
    box = document.createElement('div');
    box.id = 'insp-portrait';
    box.className = 'tree-portrait';
    box.setAttribute('aria-hidden', 'true');
    box.hidden = true;
    head.insertBefore(box, head.firstChild);
  }
  return box;
}

function clearPortrait(box) {
  box.hidden = true;
  box.replaceChildren();
  box.removeAttribute('data-portrait');
  box.removeAttribute('data-portrait-state');
}

// Called from renderInspector for the selected tree (or with no tree, to clear it). A tree without a picture leaves the
// box hidden and empty, so the title keeps its full width and no earlier picture lingers.
export function renderTreePortrait(areaId, tree, item) {
  const box = portraitBox();
  if (!box) return;
  const portrait = portraitFor(areaId, tree, item);
  if (!portrait) { clearPortrait(box); return; }
  const key = portrait.speciesId + '|' + portrait.stateName;
  if (box.getAttribute('data-portrait') === key && box.firstChild) { box.hidden = false; return; }
  const parsed = new DOMParser().parseFromString(portrait.markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.nodeName !== 'svg') { clearPortrait(box); return; }
  const svg = document.importNode(parsed, true);
  // Decorative: screen readers skip the drawing and its title, and keyboard focus never stops on it.
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  box.replaceChildren(svg);
  box.setAttribute('data-portrait', key);
  box.setAttribute('data-portrait-state', portrait.stateName);
  box.hidden = false;
}
