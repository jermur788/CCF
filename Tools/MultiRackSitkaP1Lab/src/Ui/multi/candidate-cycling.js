// Tab / Shift+Tab cycling through candidates and marked Crop Trees, and the first-candidate pick when a candidate filter
// is turned on. Presentation only (D-020): the engine decides which trees are candidates; this module only decides the
// order the page visits them in and whether a Tab key press belongs to the map at all.
// Pure helpers: no DOM, no imports, no globals, no timers of their own. main.js is the only DOM adapter and builds every input here.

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

// The world z-coordinate gives a stable order within each rack as the stand camera moves.
//   tree: the loaded view tree ({ treeId, xm, zm, ... }), or null / undefined when its rack is not loaded.
export function screenXKeyM(tree) {
  return tree && typeof tree.zm === 'number' && Number.isFinite(tree.zm) ? tree.zm : null;
}

// Order trees for review rack by rack, then along each rack, so Tab follows a stable spatial order.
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
//   selectedKey: { areaId, treeId, zM? } of the selected tree, or null when nothing is selected. When the selected tree is
//   not on the list (it was just marked, so it left the unmarked-candidate list) but its position zM is known and every
//   entry of its rack is positioned, the step continues from that place in the rack instead of starting again at the first
//   tree: forward visits the next tree along the rack, backward the previous one (wrapping at the ends).
// Returns { index, entry, length, fromIndex } for the tree to visit (fromIndex: where the step started, -1 when the selected
// tree was not on the list), or null for an empty list.
export function stepThrough(entries, selectedKey, direction) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return null;
  const current = selectedKey && selectedKey.treeId
    ? list.findIndex((entry) => entry.areaId === selectedKey.areaId && entry.treeId === selectedKey.treeId)
    : -1;
  const index = current < 0 ? continueFromPlace(list, selectedKey, direction) : nextCycleIndex(current, list.length, direction);
  return { index, entry: list[index], length: list.length, fromIndex: current };
}

// Where a step starts when the selected tree is off the list: next along its rack by position (see stepThrough), else the
// usual first / last entry.
function continueFromPlace(list, selectedKey, direction) {
  const fallback = nextCycleIndex(-1, list.length, direction);
  if (!selectedKey || !hasPosition(selectedKey)) return fallback;
  const rack = [];
  list.forEach((entry, index) => { if (entry.areaId === selectedKey.areaId) rack.push(index); });
  if (rack.length === 0 || !rack.every((index) => hasPosition(list[index]))) return fallback;
  const z = selectedKey.zM;
  if (direction < 0) {
    const before = rack.filter((index) => list[index].zM < z);
    return before.length > 0 ? before[before.length - 1] : rack[rack.length - 1];
  }
  const after = rack.find((index) => list[index].zM > z);
  return after === undefined ? rack[0] : after;
}

// After a step lands in a rack that had to be loaded first, that rack is ordered by position instead of by tree ID (see
// orderSpatially). Its trees still fill the same run of places in the list when rack order and the number of trees do not
// change; so the place the step chose is now that rack's leftmost tree (going forward) or rightmost tree (going back).
// Landing there, instead of on the tree that was first by ID, is what keeps one full pass visiting every tree exactly once.
//   input: { reordered: the list ordered again after the load; before: the list the step was taken in;
//            step: what stepThrough returned for `before`; direction: 1 forward, -1 back }.
// Returns { status: 'landed', index, entry, length }, where entry is always in the step's destination rack and is
// reordered[index]; or { status: 'cancelled', reason } when no tree of that rack can be chosen safely:
//   'no-list'     - nothing to land in (empty list or no step);
//   'rack-empty'  - the destination rack has no entries in the reordered list any more;
//   'rack-order'  - the step's crossing into the destination rack no longer exists: the rack it came from (or, when the
//                   selected tree was not on the list, the end of the list it entered at) is no longer next to it.
// Landing rule, in order: the same place when the list kept its length and that place is still in the destination rack;
// otherwise the same tree when it is still listed; otherwise the same place when it is still in the destination rack;
// otherwise the destination rack's first entry going forward, its last entry going back.
export function landAfterRackLoad(input) {
  const source = input || {};
  const list = Array.isArray(source.reordered) ? source.reordered : [];
  const before = Array.isArray(source.before) ? source.before : [];
  const step = source.step;
  const forward = !(source.direction < 0);
  if (!step || !step.entry || list.length === 0) return { status: 'cancelled', reason: 'no-list' };
  const destination = step.entry.areaId;
  const first = list.findIndex((entry) => entry.areaId === destination);
  if (first < 0) return { status: 'cancelled', reason: 'rack-empty' };
  let last = first;
  while (last + 1 < list.length && list[last + 1].areaId === destination) last += 1;
  // orderSpatially keeps every rack in one run, so the rack next to the destination (in the direction the step came from,
  // wrapping) is the one just before its run going forward, just after it going back.
  const fromEntry = Number.isInteger(step.fromIndex) && step.fromIndex >= 0 ? before[step.fromIndex] : null;
  const fromRack = fromEntry ? fromEntry.areaId : null;
  if (fromRack !== destination) {
    const neighbour = forward ? (first > 0 ? list[first - 1] : null) : (last < list.length - 1 ? list[last + 1] : null);
    if (fromRack === null) {
      // Entered from outside the list: forward lands on the first rack, backward on the last.
      if (neighbour) return { status: 'cancelled', reason: 'rack-order' };
    } else {
      const wrapped = neighbour || (forward ? list[list.length - 1] : list[0]);
      if (wrapped.areaId !== fromRack) return { status: 'cancelled', reason: 'rack-order' };
    }
  }
  const landed = (index) => ({ status: 'landed', index, entry: list[index], length: list.length });
  const inRack = (index) => Number.isInteger(index) && index >= first && index <= last;
  if (list.length === step.length && inRack(step.index)) return landed(step.index);
  const found = list.findIndex((entry) => keyOf(entry) === keyOf(step.entry));
  if (found >= 0) return landed(found);
  if (inRack(step.index)) return landed(step.index);
  return landed(forward ? first : last);
}

// Where a Tab step from the current list is heading, BEFORE anything is loaded: the rack main.js may have to load and the
// tree named in its busy label. A plain { areaId, treeId } copy, or null for an empty list. It is never a tree to select:
// only tabStepOutcome, given the list as it is after the load, decides that.
export function tabStepHeading(entries, selectedKey, direction) {
  const step = stepThrough(entries, selectedKey, direction);
  return step ? { areaId: step.entry.areaId, treeId: step.entry.treeId } : null;
}

// The whole decision for one Tab step, taken once, after any rack load. main.js builds the list before the load, loads the
// rack the step heads into when it is not drawn, builds the list again and calls this; it then selects exactly the returned
// entry or announces the cancel. There is no pre-load choice left for main.js to fall back to.
//   input: { kindBefore, kindAfter: the Tab list kind (chooseTabCycleSource) before and after the load;
//            before, after: that list (ordered by orderSpatially) before and after the load; when no load was needed, after
//            is before; selected: { areaId, treeId } or null; direction: 1 forward, -1 back }.
// Returns { action: 'select', entry, index, length }, where entry is after[index] and always in the rack the step headed
// into; or { action: 'cancel', reason } with no entry:
//   'list-changed' - the list kind changed while the rack loaded (a filter was turned on or off);
//   otherwise the landAfterRackLoad reason ('no-list', 'rack-empty', 'rack-order').
// With after === before (no load) this selects exactly the tree stepThrough picks.
export function tabStepOutcome(input) {
  const source = input || {};
  const before = Array.isArray(source.before) ? source.before : [];
  const after = Array.isArray(source.after) ? source.after : [];
  const direction = source.direction < 0 ? -1 : 1;
  if (source.kindAfter !== source.kindBefore) return { action: 'cancel', reason: 'list-changed' };
  const step = stepThrough(before, source.selected, direction);
  const landed = landAfterRackLoad({ reordered: after, before, step, direction });
  if (landed.status !== 'landed') return { action: 'cancel', reason: landed.reason };
  return { action: 'select', entry: landed.entry, index: landed.index, length: landed.length };
}

// Whether a rack's STORED Fell draft holds ticks for that rack's reference. Works for a rack that is not loaded (main.js
// draftOf needs the rack's trees, so it reports nothing there): state.drafts[areaId] is { ref, ids } and
// state.selected[areaId] is the rack's reference tree ID, both kept by area. Same ownership test as draftOf (the draft
// belongs to the rack's reference). There is no "unless the pick lands on the reference itself" exception here: before the
// rack is drawn the page cannot know which of its trees the pick will land on, so it waits rather than risk the ticks.
//   storedDraft: state.drafts[areaId] or undefined; storedReference: state.selected[areaId] or undefined.
export function storedDraftHasTicks(storedDraft, storedReference) {
  if (!storedDraft || !Array.isArray(storedDraft.ids) || storedDraft.ids.length === 0) return false;
  return Boolean(storedReference) && storedDraft.ref === storedReference;
}

// Wait for a read-only reply, but never for ever: a stalled fetch or body would otherwise leave the page "Reading…".
//   read: the reply promise; waitMs: the bound; timers: { set(callback, ms) -> handle, clear(handle) } (main.js passes
//   setTimeout / clearTimeout, so this module keeps no timers of its own).
// Resolves exactly once: with the reply; with { kind: 'transport', detail } when the read rejects; or with
// { kind: 'timeout', detail } when the bound passes first. A reply that arrives after that is ignored.
export function settleWithin(read, waitMs, timers) {
  return new Promise((resolve) => {
    let done = false;
    let handle = null;
    const finish = (outcome) => {
      if (done) return;
      done = true;
      if (handle !== null) timers.clear(handle);
      resolve(outcome);
    };
    handle = timers.set(() => finish({ kind: 'timeout', detail: 'No reply within ' + Math.round(waitMs / 1000) + ' seconds.' }),
      waitMs);
    Promise.resolve(read).then(finish, (failure) => finish({ kind: 'transport',
      detail: String((failure && failure.message) || failure) }));
  });
}

// What one candidate read leaves in the cache (state.candidates) for the root `key`: the two lists, reduced to their IDs, or
// a refusal (the stepper then shows Unavailable). A timeout, a transport failure, a refusal and a malformed reply are all
// refusals, so the cache never stays pending.
export function candidateCacheFrom(key, outcome) {
  const result = outcome || {};
  const listOk = (list) => Array.isArray(list) && list.every((c) => c && typeof c.areaId === 'string' && typeof c.treeId === 'string');
  if (result.kind === 'ok' && result.payload && listOk(result.payload.crop) && listOk(result.payload.habitat)) {
    const pick = (list) => list.map((c) => ({ areaId: c.areaId, treeId: c.treeId }));
    return { key, crop: pick(result.payload.crop), habitat: pick(result.payload.habitat) };
  }
  if (result.kind === 'ok') return { key, refusal: { code: 'Transport', message: 'The candidate list reply could not be read.' } };
  return { key, refusal: result.refusal || { code: 'Transport', message: result.detail || 'no reply' } };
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
// The adapter waits for a successful read before rackTabCycle checks for exhaustion.
//   input: { cropOn, habitatOn, cropCandidates, habitatCandidates, markedCropTrees } (lists of { areaId, treeId, ... }).
// Returns { kind: 'crop' | 'habitat' | 'marked' | 'none', entries }. kind 'none' (and any empty entries) means Tab does
// nothing and keeps its browser job.
export function chooseTabCycleSource(input) {
  const source = input || {};
  const list = (value) => (Array.isArray(value) ? value : []);
  if (source.cropOn) {
    const marked = list(source.markedCropTrees);
    if (marked.some(tree => tree.treeId === source.selectedId)) return { kind: 'marked', entries: marked };
    return { kind: 'crop', entries: list(source.cropCandidates) };
  }
  if (source.habitatOn) return { kind: 'habitat', entries: list(source.habitatCandidates) };
  const marked = list(source.markedCropTrees);
  if (marked.length > 0) return { kind: 'marked', entries: marked };
  return { kind: 'none', entries: [] };
}

// Apply this after dropping marked trees. The walk opens the rest of Rack 1.
// Once the second half runs out, remaining suggestions in the first are still available.
export function guidedCropCandidates(unmarked, half, halfOf) {
  if (!half) return unmarked;
  if (half === 'none') return [];
  const preferred = unmarked.filter(entry => halfOf(entry) === half);
  return preferred.length || half === 'first' ? preferred : unmarked;
}

// Filter in the active rack before testing exhaustion. A single remaining Crop
// candidate is still reachable from a just-marked tree. Habitat keeps its own list.
export function rackTabCycle(input) {
  const source = (input && input.source) || { kind: 'none', entries: [] };
  const areaId = input && input.areaId;
  const isLiving = input && typeof input.isLiving === 'function' ? input.isLiving : () => true;
  const isMarked = input && typeof input.isMarked === 'function' ? input.isMarked : () => false;
  const kind = source.kind || 'none';
  const inRack = (Array.isArray(source.entries) ? source.entries : [])
    .filter((entry) => entry && entry.areaId === areaId && isLiving(entry.treeId));
  if (kind === 'crop' || kind === 'habitat') {
    const unmarked = inRack.filter((entry) => !isMarked(entry.treeId));
    if (kind === 'crop') {
      const entries = guidedCropCandidates(unmarked, input.half, input.halfOf);
      const marked = (input.markedCropTrees || []).filter(tree => tree.areaId === areaId && isLiving(tree.treeId));
      if (!entries.length && marked.length) return { kind: 'marked', entries: marked, noOp: false };
      return { kind, entries, noOp: !entries.length };
    }
    return unmarked.length <= 1 ? { kind, entries: [], noOp: true } : { kind, entries: unmarked, noOp: false };
  }
  if (kind === 'marked') return { kind, entries: inRack, noOp: false };
  return { kind: 'none', entries: [], noOp: false };
}

// The stand view host contains the canvas. A pointer press there enables tree cycling while focus stays inside.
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
    focusInsideMap: any((node) => node.id === 'view25d-host'),
    focusInsideDialog: any((node) => tagOf(node) === 'dialog' || DIALOG_ROLES.includes(node.role)),
    focusInContainer: any((node) => tagOf(node) === 'form' || CONTAINER_ROLES.includes(node.role)),
    focusIsFormControl: any((node) => FORM_CONTROL_TAGS.includes(tagOf(node)) || Boolean(node.editable)),
    focusIsControl: any((node) => CONTROL_TAGS.includes(tagOf(node)) || (tagOf(node) === 'a' && Boolean(node.href)) ||
      CONTROL_ROLES.includes(node.role)),
  };
}

// Playtest fixes 2026-12-17: which focused field keeps Tab for itself. Text boxes, text areas, selects and editable text do,
// so a player typing a tree number can Tab on as usual. A checkbox, radio button, slider or button-like input does not:
// after a click on a competitor's tick box, focus comes back to that box when the panel redraws, and Tab must still step
// through the trees instead of walking into the panel.
//   field: { tag: lower-case local name of the field, type: its type attribute (inputs only), editable: isContentEditable }
const NON_TEXT_INPUT_TYPES = Object.freeze(['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file', 'image']);
export function keepsTabForTyping(field) {
  const f = field || {};
  if (f.editable) return true;
  const tag = String(f.tag || '').toLowerCase();
  if (tag === 'textarea' || tag === 'select' || tag === 'option') return true;
  if (tag !== 'input') return false;
  return !NON_TEXT_INPUT_TYPES.includes(String(f.type || 'text').toLowerCase());
}

// Whether a key press is a Tab / Shift+Tab the map should take (and so preventDefault). Everything that is not clearly "the
// player is on the map and Tab will do something" keeps normal browser focus navigation, so Tab can never trap keyboard users
// in a dialog, a form or a control group, and a Tab is never swallowed without visible effect.
// env is a plain descriptor main.js builds from the real page:
//   key                string   event.key; only 'Tab' can be handled. Shift is allowed (it means previous) and not read here.
//   defaultPrevented   boolean  another handler already used this key.
//   ctrlKey, metaKey, altKey  boolean  browser / OS shortcuts (Ctrl+Tab switches browser tabs) are never taken.
//   dialogOpen         boolean  a <dialog open> or a visible [role="dialog"] (Starting Menu, Encyclopedia, History drawer)
//                               is on screen (every confirmation, such as Skip to Review, is a <dialog>).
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
// Wave 4 strict keyboard guard: while the map workspace is active, Tab / Shift+Tab belong to the map. They step through the
// active candidates or Crop Trees and never walk focus into the tutorial card or the side panel. Normal Tab stays only where
// focus needs it: a modal dialog (or the Starting Menu, Encyclopedia or History drawer) on screen, focus inside a dialog, or
// a text field / select. The same env as shouldHandleTab; focus on the map itself, the page or any panel control all count.
export function mapWorkspaceOwnsTab(env) {
  const e = env || {};
  if (e.key !== 'Tab') return false;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.dialogOpen || e.encyclopediaOpen || e.startMenuOpen || e.historyOpen || e.inspection) return false;
  if (e.typingContext || e.focusInsideDialog) return false;
  // Review cleanup (owner decision): after F6 moved keyboard focus into the tutorial card or the right-hand panel, Tab is the
  // browser's again inside that pane. A mouse click on one of its buttons does not count, so the Wave 4 lock still applies.
  if (e.paneFocusFromF6) return false;
  return Boolean(e.mapReady);
}

// ---- F6 / Shift+F6 pane switching (Wave 4 review cleanup, owner decision) ------------------------------------------------
// Tab stays locked to tree cycling while the map workspace is active, so F6 is the keyboard way out: it moves focus between
// the map, the tutorial card and the right-hand inspector, forward with F6 and backward with Shift+F6, skipping any pane that
// is not on screen. The order is fixed; main.js reports which panes are visible and where focus is now.
export const FOCUS_PANES = Object.freeze(['map', 'dock', 'inspector']);

// Whether this key press is a pane switch the page should take. Ctrl / Meta / Alt + F6 stay the browser's, as does any F6
// while a dialog, menu, the Starting Menu, Encyclopedia, History drawer or survey inspection is on screen, or before a
// woodland is drawn: in those cases the browser default (moving to the address bar) is left alone.
export function isPaneSwitchKey(env) {
  const e = env || {};
  if (e.key !== 'F6') return false;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.dialogOpen || e.encyclopediaOpen || e.startMenuOpen || e.historyOpen || e.inspection) return false;
  return Boolean(e.mapReady);
}

// The pane F6 (backward = Shift+F6) moves to from `current`, given which panes are visible. The map is always a stop, so a
// result always exists; a current pane that is hidden or unknown counts as the map.
export function nextFocusPane(current, visible, backward) {
  const shown = FOCUS_PANES.filter((pane) => pane === 'map' || (visible && visible[pane]));
  const from = shown.indexOf(FOCUS_PANES.includes(current) ? current : 'map');
  const index = from === -1 ? 0 : from;
  const step = backward ? -1 : 1;
  return shown[(index + step + shown.length) % shown.length];
}

// Inside a pane reached with F6, Tab and Shift+Tab move between that pane's buttons and wrap at its ends instead of leaving
// it. Returns the index to focus when the browser would otherwise walk out, or -1 to let the browser move focus normally.
export function paneTabWrapIndex(activeIndex, count, backward) {
  if (!Number.isInteger(count) || count <= 0 || activeIndex < 0) return -1;
  if (!backward && activeIndex === count - 1) return 0;
  if (backward && activeIndex === 0) return count - 1;
  return -1;
}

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
