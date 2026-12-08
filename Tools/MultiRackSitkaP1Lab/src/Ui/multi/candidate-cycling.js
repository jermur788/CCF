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

function hasPosition(entry) {
  return typeof entry.alongM === 'number' && Number.isFinite(entry.alongM);
}

// Order trees for review rack by rack, then along each rack, so that Tab walks the woodland the way the player reads the
// map instead of in the engine's ordinal-by-treeId order.
//   entries:   [{ areaId, treeId, alongM, ...anything else is carried through }]. alongM is the horizontal display
//              position along the rack in metres, or null / undefined when the tree's position cannot be read (its rack
//              is not loaded yet).
//   rackOrder: area IDs in rack order (Rack 1, Rack 2, ...).
// Sort keys, in order:
//   1) rack: index of areaId in rackOrder; an area missing from rackOrder goes after every known rack, by area ID;
//   2) inside a rack, trees with a position before trees without one;
//   3) ascending alongM;
//   4) treeId, so equal positions (and every unpositioned tree) keep a stable order.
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
  for (const entry of entries || []) {
    if (!entry) continue;
    const key = String(entry.areaId) + '\u0000' + String(entry.treeId);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(entry);
  }
  return unique.sort((a, b) => {
    const rackA = rankOf(a.areaId);
    const rackB = rankOf(b.areaId);
    if (rackA !== rackB) return rackA < rackB ? -1 : 1;
    if (rackA === Number.POSITIVE_INFINITY) {
      const byArea = compareIds(a.areaId, b.areaId);
      if (byArea !== 0) return byArea;
    }
    const placedA = hasPosition(a);
    const placedB = hasPosition(b);
    if (placedA !== placedB) return placedA ? -1 : 1;
    if (placedA && a.alongM !== b.alongM) return a.alongM < b.alongM ? -1 : 1;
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

// Which list Tab cycles through. The choice is strict and exclusive, so one key press never mixes two kinds of tree:
//   - Show Crop Candidates on: Crop candidates only, even when Habitat candidates are also shown. Crop wins because choosing
//     Crop Trees is the stand's main decision and the Crop halo is the one the player turned on for that review; Habitat
//     candidates stay visible and reachable from the on-screen stepper.
//   - else Show Habitat Candidates on: Habitat candidates.
//   - else marked Crop Trees (the Cycles 2-5 review of trees already chosen).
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

// Whether a key press is a Tab / Shift+Tab the map should take. Everything that is not clearly "the player is on the map"
// keeps normal browser focus navigation, so Tab can never trap keyboard users inside a dialog, a form or a control group.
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
//   typingContext      boolean  the key's target is an input, textarea, select or contenteditable (isTypingContext).
//   focusInsideDialog  boolean  document.activeElement is inside a dialog or [role="dialog"].
//   focusInContainer   boolean  document.activeElement is inside a form or a control group (group, toolbar, menu, tab
//                               list, list box, radio group).
//   focusIsFormControl boolean  document.activeElement is an input, textarea, select, option or contenteditable.
//   focusIsControl     boolean  document.activeElement is a button, link or other control with its own Tab stop.
//   focusOnMap         boolean  focus is on the map workspace: nothing focused (the page body) or the 2D map, the 2.5D
//                               canvas or the map heading.
//   mapReady           boolean  a woodland is open and drawn (state.view and state.woodlandChosen).
export function shouldHandleTab(env) {
  const e = env || {};
  if (e.key !== 'Tab') return false;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.dialogOpen || e.encyclopediaOpen || e.startMenuOpen || e.historyOpen || e.inspection) return false;
  if (e.typingContext || e.focusInsideDialog || e.focusInContainer || e.focusIsFormControl || e.focusIsControl) return false;
  return Boolean(e.focusOnMap && e.mapReady);
}
