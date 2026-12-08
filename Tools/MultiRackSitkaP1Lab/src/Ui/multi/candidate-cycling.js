// Tab / Shift+Tab cycling through candidates and marked Crop Trees, and the first-candidate pick when a candidate filter
// is turned on. Presentation only (D-020): the engine decides which trees are candidates; this module only decides the
// order the page visits them in and whether a Tab key press belongs to the map at all.
// Pure helpers: no DOM, no imports, no globals, no timers. main.js is the only DOM adapter and builds every input here.

// Compare two engine IDs by UTF-16 code units (never localeCompare): the same order on every machine and locale. Engine IDs
// are zero-padded ("MA-C-0215"), so this is also their natural order.
function compareIds(a, b) {
  const left = String(a);
  const right = String(b);
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function keyOf(entry) {
  return String(entry.areaId) + '\u0000' + String(entry.treeId);
}

function hasPosition(entry) {
  return typeof entry.zM === 'number' && Number.isFinite(entry.zM);
}

// The horizontal on-screen position of a tree, in world metres, or null when the tree's geometry is not loaded.
// The 2D map draws #map-world with transform="rotate(90)": the map point (U, V) is shown at the display point (X, Y) = (-V, U),
// with V = extent.minZM + extent.sideM - zM. So screen x = zM - (minZM + sideM): screen x grows with the world zM, and the world
// xm (and the scene item's u) runs top to bottom instead. Ordering by zM is therefore ordering left to right. One world
// coordinate only: never mix it with u, v or xm.
//   tree: the loaded view tree ({ treeId, xm, zm, ... }), or null / undefined when its rack is not loaded.
export function screenXKeyM(tree) {
  return tree && typeof tree.zm === 'number' && Number.isFinite(tree.zm) ? tree.zm : null;
}

// Order trees for review rack by rack, then left to right along each rack, so that Tab walks the woodland the way the
// player reads the map instead of in the engine's ordinal-by-treeId order.
//   entries:   [{ areaId, treeId, zM, ...anything else is carried through }]. zM comes from screenXKeyM: a finite number when
//              the tree's rack is loaded and drawn, null / undefined when it is not.
//   rackOrder: area IDs in rack order (Rack 1, Rack 2, ...).
// Sort keys, in order:
//   1) rack: index of areaId in rackOrder; an area missing from rackOrder goes after every known rack, by area ID;
//   2) inside a rack: ascending zM when EVERY entry of that rack has a finite zM, otherwise treeId for the whole rack.
//      A rack is never part positioned, part by ID: a rack that is not loaded has no geometry at all, and interleaving its
//      few known positions with ID order would reshuffle the rack (and let a step skip a tree) the moment it loads;
//   3) treeId, so equal positions keep a stable order.
// A tree listed twice (same areaId and treeId) appears once, so a cycle never stops on the same tree twice.
// Returns a new array; the input is not changed.
export function orderSpatially(entries, rackOrder) {
  const rackIndex = new Map();
  (rackOrder || []).forEach((areaId, index) => {
    if (!rackIndex.has(areaId)) rackIndex.set(areaId, index);
  });
  const rankOf = (areaId) => (rackIndex.has(areaId) ? rackIndex.get(areaId) : Number.POSITIVE_INFINITY);
  const seen = new Set();
  const unique = [];
  const rackPositioned = new Map();
  for (const entry of entries || []) {
    if (!entry) continue;
    const key = keyOf(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(entry);
    const areaKey = String(entry.areaId);
    rackPositioned.set(areaKey, (rackPositioned.has(areaKey) ? rackPositioned.get(areaKey) : true) && hasPosition(entry));
  }
  return unique.sort((a, b) => {
    const rackA = rankOf(a.areaId);
    const rackB = rankOf(b.areaId);
    if (rackA !== rackB) return rackA < rackB ? -1 : 1;
    if (rackA === Number.POSITIVE_INFINITY) {
      const byArea = compareIds(a.areaId, b.areaId);
      if (byArea !== 0) return byArea;
    }
    if (rackPositioned.get(String(a.areaId)) && a.zM !== b.zM) return a.zM < b.zM ? -1 : 1;
    return compareIds(a.treeId, b.treeId);
  });
}

// The next index in a list of `length` items, wrapping last -> first and first -> last.
// currentIndex < 0 (or out of range) means "not on the list yet": forward starts at the first item, backward at the last.
// Returns -1 for an empty list.
export function nextCycleIndex(currentIndex, length, direction) {
  if (!Number.isInteger(length) || length <= 0) return -1;
  const step = direction < 0 ? -1 : 1;
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= length) return step > 0 ? 0 : length - 1;
  return (currentIndex + step + length) % length;
}

// One Tab step through an ordered list (from orderSpatially), starting from the selected tree when it is on the list.
//   selectedKey: { areaId, treeId } of the selected tree, or null when nothing is selected.
// Returns { index, entry, length } for the tree to visit, or null for an empty list.
export function stepThrough(entries, selectedKey, direction) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return null;
  const current = selectedKey && selectedKey.treeId
    ? list.findIndex((entry) => entry.areaId === selectedKey.areaId && entry.treeId === selectedKey.treeId)
    : -1;
  const index = nextCycleIndex(current, list.length, direction);
  return { index, entry: list[index], length: list.length };
}

// After a step lands in a rack that had to be loaded first, that rack is ordered by position instead of by tree ID (see
// orderSpatially). Its trees still fill the same run of places in the list, because rack order and the number of trees do not
// change; so the place the step chose is now that rack's leftmost tree (going forward) or rightmost tree (going back).
// Landing there, instead of on the tree that was first by ID, is what keeps one full pass visiting every tree exactly once.
//   reordered: the list ordered again after the load; step: what stepThrough returned before the load.
// Returns { index, entry, length } in the reordered list, or null when the list itself changed meanwhile (the caller then
// keeps the original step).
export function landAfterRackLoad(reordered, step) {
  const list = Array.isArray(reordered) ? reordered : [];
  if (!step || !step.entry || list.length === 0) return null;
  const same = list[step.index];
  if (list.length === step.length && same && same.areaId === step.entry.areaId) {
    return { index: step.index, entry: same, length: list.length };
  }
  const found = list.findIndex((entry) => keyOf(entry) === keyOf(step.entry));
  return found >= 0 ? { index: found, entry: list[found], length: list.length } : null;
}

// What turning a candidate filter on does to the selection.
//   input: { entries (ordered by orderSpatially), selectedKey ({ areaId, treeId } or null),
//            hasUnsentTicks (the current reference tree, or the first candidate's rack, has ticked competitors not yet
//            added to the Fell Plan: selecting another tree would throw those ticks away) }.
// Returns { action, entry }:
//   'none'    - nothing to pick (empty list);
//   'already' - the selected tree is already one of these candidates: selection and camera stay put;
//   'defer'   - unsent ticks: selection, camera and draft stay as they are; the page explains why;
//   'select'  - select and centre entry (the first candidate).
export function firstCandidatePick(input) {
  const source = input || {};
  const list = Array.isArray(source.entries) ? source.entries : [];
  if (list.length === 0) return { action: 'none', entry: null };
  const selected = source.selectedKey;
  if (selected && selected.treeId && list.some((entry) => entry.areaId === selected.areaId && entry.treeId === selected.treeId)) {
    return { action: 'already', entry: null };
  }
  if (source.hasUnsentTicks) return { action: 'defer', entry: null };
  return { action: 'select', entry: list[0] };
}

// Which list Tab cycles through. The choice is strict and exclusive, so one key press never mixes two kinds of tree:
//   - Show Crop Candidates on: Crop candidates only, even when Habitat candidates are also shown. Crop wins because choosing
//     Crop Trees is the stand's main decision and the Crop halo is the one the player turned on for that review; Habitat
//     candidates stay visible and reachable from the on-screen stepper.
//   - otherwise Show Habitat Candidates on: Habitat candidates.
//   - otherwise marked Crop Trees (the Cycles 2-5 review of trees already chosen).
// A filter that is on never falls through to the next source, even while its list is empty, still reading or refused:
// the player asked to see those candidates, so Tab must not start visiting something else.
//   input: { cropOn, habitatOn, cropCandidates, habitatCandidates, markedCropTrees } (lists of { areaId, treeId, ... }).
// Returns { kind: 'crop' | 'habitat' | 'marked' | 'none', entries }. kind 'none' (and any empty entries) means Tab does
// nothing and keeps its browser job.
export function chooseTabCycleSource(input) {
  const source = input || {};
  const list = (value) => (Array.isArray(value) ? value : []);
  if (source.cropOn) return { kind: 'crop', entries: list(source.cropCandidates) };
  if (source.habitatOn) return { kind: 'habitat', entries: list(source.habitatCandidates) };
  const marked = list(source.markedCropTrees);
  if (marked.length > 0) return { kind: 'marked', entries: marked };
  return { kind: 'none', entries: [] };
}

// The map workspace: the 2D map SVG and the 2.5D view host (its canvas sits inside). main.js gives both a tabindex on mount
// so a click focuses them; only that explicit focus lets the map take Tab.
const MAP_IDS = Object.freeze(['map', 'view25d-host']);
const FORM_CONTROL_TAGS = Object.freeze(['input', 'textarea', 'select', 'option']);
const CONTROL_TAGS = Object.freeze(['button', 'summary']);
const DIALOG_ROLES = Object.freeze(['dialog', 'alertdialog']);
const CONTAINER_ROLES = Object.freeze(['group', 'toolbar', 'menu', 'menubar', 'tablist', 'listbox', 'radiogroup']);
const CONTROL_ROLES = Object.freeze(['button', 'link', 'tab', 'menuitem', 'checkbox', 'switch', 'option']);

// Where keyboard focus is, from plain descriptors of the focused element and its ancestors.
//   path: [focused element, its parent, ..., up to but not including <body>], each { tag, id, role, href, editable }
//         (tag: lower-case local name; href: has an href attribute; editable: isContentEditable). An empty path means focus
//         is on the page body (nothing focused).
// Returns the focus fields shouldHandleTab reads.
export function classifyFocus(path) {
  const nodes = (Array.isArray(path) ? path : []).filter(Boolean);
  const any = (test) => nodes.some(test);
  const tagOf = (node) => String(node.tag || '').toLowerCase();
  return {
    focusOnPageBody: nodes.length === 0,
    focusInsideMap: any((node) => MAP_IDS.includes(node.id)),
    focusInsideDialog: any((node) => tagOf(node) === 'dialog' || DIALOG_ROLES.includes(node.role)),
    focusInContainer: any((node) => tagOf(node) === 'form' || CONTAINER_ROLES.includes(node.role)),
    focusIsFormControl: any((node) => FORM_CONTROL_TAGS.includes(tagOf(node)) || Boolean(node.editable)),
    focusIsControl: any((node) => CONTROL_TAGS.includes(tagOf(node)) || (tagOf(node) === 'a' && Boolean(node.href)) ||
      CONTROL_ROLES.includes(node.role)),
  };
}

// Whether a key press is a Tab / Shift+Tab the map should take (and so preventDefault). Everything that is not clearly "the
// player is on the map and Tab will do something" keeps normal browser focus navigation, so Tab can never trap keyboard users
// in a dialog, a form or a control group, and a Tab is never swallowed without visible effect.
// env is a plain descriptor main.js builds from the real page:
//   key                string   event.key; only 'Tab' can be handled. Shift is allowed (it means previous) and not read here.
//   defaultPrevented   boolean  another handler already used this key.
//   ctrlKey, metaKey, altKey  boolean  browser / OS shortcuts (Ctrl+Tab switches browser tabs) are never taken.
//   dialogOpen         boolean  a <dialog open> or a visible [role="dialog"] (Starting Menu, Encyclopedia, History drawer)
//                               is on screen; includes the Work Plan Execute confirmation, which is a <dialog>.
//   encyclopediaOpen   boolean  the Encyclopedia panel is open (it runs its own Tab cycle).
//   startMenuOpen      boolean  the Starting Menu covers the page.
//   historyOpen        boolean  the Woodland History drawer is open.
//   inspection         boolean  the Year-0 survey inspection replaces the stand map.
//   typingContext      boolean  the key's target is an input, textarea, select or contenteditable.
//   focusOnPageBody, focusInsideMap, focusInsideDialog, focusInContainer, focusIsFormControl, focusIsControl
//                      boolean  from classifyFocus. Page-body focus is NOT the map: the map must hold focus itself.
//   mapFocusFromPress  boolean  that map focus came from a press on the map. The 2.5D canvas is also a normal Tab stop; a
//                               keyboard user who tabbed onto it must be able to Tab on, so keyboard-reached focus is not enough.
//   mapReady           boolean  a woodland is open and drawn (state.view and state.woodlandChosen).
//   pageBusy           boolean  a command, batch or queue is running: a step would be ignored, so the key stays the browser's.
//   cycleLength        number   how many trees the Tab list holds; 0 means nothing to visit.
export function shouldHandleTab(env) {
  const e = env || {};
  if (e.key !== 'Tab') return false;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.dialogOpen || e.encyclopediaOpen || e.startMenuOpen || e.historyOpen || e.inspection) return false;
  if (e.typingContext || e.focusInsideDialog || e.focusInContainer || e.focusIsFormControl || e.focusIsControl) return false;
  if (e.focusOnPageBody || !e.focusInsideMap || !e.mapFocusFromPress || !e.mapReady) return false;
  if (e.pageBusy) return false;
  return Number.isInteger(e.cycleLength) && e.cycleLength > 0;
}
