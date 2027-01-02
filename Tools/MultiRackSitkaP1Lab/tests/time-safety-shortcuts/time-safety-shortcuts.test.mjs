// Time-advance safety, the locked left-hand key map and the Scenario 1 tutorial / ? card update (2026-12-10).
// Runs under plain Linux node with no packages: node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
// Follows tests/candidate-cycling/candidate-cycling.test.mjs: the pure helpers are imported directly; main.js, commands.js,
// panels/fell-draft.js and panels/time-history.js are loaded through node:module registerHooks with only their UI / API
// boundary redirected to recording stubs, so the real key dispatch, guards and focus code run unchanged.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const multiUrl = new URL('../../src/Ui/multi/', import.meta.url);
const srcOf = (path) => readFileSync(new URL(path, multiUrl), 'utf8');

let passed = 0;
let failed = 0;
function check(name, body) {
  try {
    body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.stack ? error.stack : error).split('\n').slice(0, 6).join('\n  '));
  }
}
const asyncChecks = [];
function checkAsync(name, body) { asyncChecks.push([name, body]); }

// ---- A small fake DOM (only what the code under test touches) -------------------------------------------------------------
class FakeEl {
  constructor(id, tag) {
    this.id = id || '';
    this.localName = tag || 'div';
    this.hidden = false;
    this.disabled = false;
    this.open = false;
    this.attrs = {};
    this.parentElement = null;
    this.clicks = 0;
    this.focusCalls = 0;
    this.isConnected = true;
    this.isContentEditable = false;
    this.listeners = {};
    this.textContent = '';
    this.value = '';
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    this.onClick = null;
    this.closestResult = null;
  }
  getAttribute(name) { return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  hasAttribute(name) { return Object.hasOwn(this.attrs, name); }
  toggleAttribute(name, on) { if (on) this.attrs[name] = ''; else delete this.attrs[name]; }
  focus() { this.focusCalls += 1; if (!this.hidden) fakeDocument.activeElement = this; }
  blur() {}
  click() { this.clicks += 1; if (this.onClick) this.onClick(); }
  contains(other) { for (let node = other; node; node = node.parentElement) if (node === this) return true; return false; }
  closest() { return this.closestResult; }
  getClientRects() { return this.hidden ? [] : [{}]; }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0 }; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  dispatch(type) { for (const fn of this.listeners[type] || []) fn({ type, target: this }); }
  showModal() { this.open = true; this.setAttribute('open', ''); }
  close() {
    if (!this.open) return;
    this.open = false;
    this.removeAttribute('open');
    this.dispatch('close');
  }
}
const elements = new Map();
const byIdFake = (id) => {
  if (!elements.has(id)) elements.set(id, new FakeEl(id, id.endsWith('dialog') ? 'dialog' : 'button'));
  return elements.get(id);
};
const fakeDocument = {
  body: new FakeEl('', 'body'),
  documentElement: new FakeEl('', 'html'),
  activeElement: null,
  getElementById: byIdFake,
  querySelector(selector) {
    if (String(selector).includes('dialog[open]')) return [...elements.values()].find((node) => node.open) || null;
    return null;
  },
  querySelectorAll: () => [],
  createElement: (tag) => new FakeEl('', tag),
  createElementNS: (ns, tag) => new FakeEl('', tag),
  createTextNode: (text) => ({ textContent: String(text) }),
  addEventListener() {},
};
fakeDocument.activeElement = fakeDocument.body;
globalThis.document = fakeDocument;
globalThis.window = { innerWidth: 1280 };
globalThis.Node = FakeEl;
globalThis.CSS = { escape: (value) => String(value) };

// The stand map host: focusable, with the canvas inside it.
const host = byIdFake('view25d-host');
host.localName = 'div';
const canvas = new FakeEl('', 'canvas');
canvas.parentElement = host;
const keyOn = (target, init) => {
  const event = { key: '', code: '', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target,
    defaultPrevented: false, ...init };
  event.preventDefault = () => { event.defaultPrevented = true; };
  return event;
};

// ---- Pure helpers from store.js -----------------------------------------------------------------------------------------
const store = await import(new URL('store.js', multiUrl).href);
const { shortcutAction, nextCandidateRings, markUndoStep, recordMarkUndo, popMarkUndo, SHORTCUTS, PAN_KEY_BUTTONS, LENS_IDS, state, hooks, visibleLensIds } = store;
// Unified Woodland View + Demo 1 scope: the lens bar shows Woodland and Regeneration; Shift + n follows the bar as shown.
const DEMO1_LENSES = ['woodland', 'regeneration'];
const LENS_KEYS = [['!', 'Digit1'], ['@', 'Digit2'], ['#', 'Digit3'], ['$', 'Digit4'], ['%', 'Digit5']];

check('K01 bare 1-5 (number row by key and code, number pad by key) only ever tick a rival: never a lens', () => {
  for (let n = 1; n <= 5; n += 1) {
    assert.deepEqual({ ...shortcutAction({ key: String(n), code: 'Digit' + n }) }, { action: 'tick', rank: n });
    assert.deepEqual({ ...shortcutAction({ key: String(n), code: 'Numpad' + n }) }, { action: 'tick', rank: n });
    // A layout whose unshifted Digit key is not a digit (e.g. AZERTY '&') still ticks by physical key.
    assert.deepEqual({ ...shortcutAction({ key: '&', code: 'Digit' + n }) }, { action: 'tick', rank: n });
  }
  assert.equal(shortcutAction({ key: '6', code: 'Digit6' }), null);
  assert.equal(shortcutAction({ key: '0', code: 'Digit0' }), null);
});

check('K02 Shift + n switches to the n-th lens of the lens bar by event.code (US layout gives ! @ # $ %, never 1-5)', () => {
  assert.deepEqual(visibleLensIds(null), DEMO1_LENSES, 'Demo 1 lens bar: Woodland, Regeneration');
  LENS_KEYS.forEach(([key, code], index) => {
    // Default: the scope's lens bar (Demo 1). A number past the last lens gives lensId null (main.js ignores it).
    assert.deepEqual({ ...shortcutAction({ key, code, shiftKey: true }) }, { action: 'lens', lensId: DEMO1_LENSES[index] || null });
    // Scenario 2+ bar (config-driven expansion): the same keys follow the four-lens bar.
    assert.deepEqual({ ...shortcutAction({ key, code, shiftKey: true }, LENS_IDS) }, { action: 'lens', lensId: LENS_IDS[index] || null });
  });
  assert.deepEqual(LENS_IDS, ['woodland', 'regeneration', 'harvesting', 'habitat'], 'no Trees lens');
  assert.deepEqual(visibleLensIds(null, 'scenario-2'), ['woodland', 'regeneration', 'harvesting', 'habitat']);
  assert.deepEqual(visibleLensIds(['woodland'], 'demo1'), ['woodland'], 'a stage limit narrows the bar');
  // Shift on a layout where Shift+Digit gives the digit (AZERTY) is still the lens switch, never a tick.
  assert.equal(shortcutAction({ key: '1', code: 'Digit1', shiftKey: true }).action, 'lens');
  // Without a Digit code there is no lens switch (no event.key fallback that could mis-fire on '!').
  assert.equal(shortcutAction({ key: '!', code: '', shiftKey: true }), null);
});

check('K03 letters C H Z R Q E G X M T and [ ] map to their actions (either case); W A S D N and arrows pan; E is not pan-east', () => {
  const expect = { c: 'crop', h: 'habitat', z: 'undo', r: 'resetCamera', q: 'rack', e: 'rack', g: 'rings', x: 'seeThrough', m: 'singleRack', o: 'overhead', t: 'overhead',
    '[': 'rack', ']': 'rack' };
  for (const [key, action] of Object.entries(expect)) {
    assert.equal(shortcutAction({ key }).action, action, key);
    if (/[a-z]/.test(key)) assert.equal(shortcutAction({ key: key.toUpperCase(), shiftKey: true }).action, key === 'r' ? 'workplan' : action, key.toUpperCase());
  }
  assert.equal(shortcutAction({ key: 'q' }).delta, -1);
  assert.equal(shortcutAction({ key: 'e' }).delta, 1);
  assert.equal(shortcutAction({ key: '[' }).delta, -1);
  assert.equal(shortcutAction({ key: ']' }).delta, 1);
  const pans = { w: 'pan-west', W: 'pan-west', ArrowUp: 'pan-west', a: 'pan-south', ArrowLeft: 'pan-south', s: 'pan-east', ArrowDown: 'pan-east',
    d: 'pan-north', ArrowRight: 'pan-north', n: 'pan-north', N: 'pan-north' };
  for (const [key, buttonId] of Object.entries(pans)) {
    const action = shortcutAction({ key });
    assert.equal(action.action, 'pan', key);
    assert.equal(action.buttonId, buttonId, key);
  }
  assert.ok(!Object.hasOwn(PAN_KEY_BUTTONS, 'e') && !Object.hasOwn(PAN_KEY_BUTTONS, 'E'), 'E is not a pan key');
  assert.notEqual(shortcutAction({ key: 'w' }).action, 'workplan', 'W is never Work Plan');
  assert.equal(shortcutAction({ key: ' ' }).action, 'queue');
});

check('K04 Ctrl / Meta / Alt chords, Enter, Escape, Tab, ? and Backspace are never taken by the key map', () => {
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
    for (const key of ['1', 'c', 'h', 'z', 'r', 'q', 'e', 'g', 'x', 'w', ' ', 't']) assert.equal(shortcutAction({ key, code: 'Digit1', [mod]: true }), null, mod + '+' + key);
  }
  for (const key of ['Enter', 'Escape', 'Tab', '?', 'Backspace', 'Delete', 'F5']) assert.equal(shortcutAction({ key }), null, key);
});

check('K05 no key, in any combination, maps to approve / execute / advance / skip / new woodland / load', () => {
  const actions = new Set();
  const keys = [];
  for (let c = 32; c < 127; c += 1) keys.push(String.fromCharCode(c));
  keys.push('Enter', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End');
  const codes = ['', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Enter', 'Space', 'KeyA'];
  for (const key of keys) for (const code of codes) for (const shiftKey of [false, true]) {
    const action = shortcutAction({ key, code, shiftKey });
    if (action) actions.add(action.action);
  }
  // Stage 1 playtest polish 2026-12-11 adds 'zoom' (+ / - press the zoom pad's own buttons; display only). Wave 2 adds 'inspect'
  // (I opens the Stand Inspection, a display-only camera state).
  assert.deepEqual([...actions].sort(), ['crop', 'habitat', 'inspect', 'lens', 'overhead', 'pan', 'queue', 'rack', 'resetCamera', 'rings', 'seeThrough', 'singleRack', 'tick', 'undo', 'workplan', 'zoom']);
});

check('K05b + / = / NumpadAdd zoom in and - / NumpadSubtract zoom out; never with Ctrl / Meta / Alt (browser zoom stays the browser\'s)', () => {
  for (const event of [{ key: '+', code: 'Equal', shiftKey: true }, { key: '=', code: 'Equal' }, { key: '+', code: 'NumpadAdd' }, { key: 'Add', code: 'NumpadAdd' }]) {
    assert.deepEqual({ ...shortcutAction(event) }, { action: 'zoom', step: 1 }, JSON.stringify(event));
  }
  for (const event of [{ key: '-', code: 'Minus' }, { key: '-', code: 'NumpadSubtract' }, { key: 'Subtract', code: 'NumpadSubtract' }]) {
    assert.deepEqual({ ...shortcutAction(event) }, { action: 'zoom', step: -1 }, JSON.stringify(event));
  }
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
    for (const event of [{ key: '+', code: 'Equal' }, { key: '=', code: 'Equal' }, { key: '-', code: 'Minus' }, { key: '+', code: 'NumpadAdd' }, { key: '-', code: 'NumpadSubtract' }]) {
      assert.equal(shortcutAction({ ...event, [mod]: true }), null, mod + ' ' + JSON.stringify(event));
    }
  }
  assert.equal(shortcutAction({ key: '_', code: 'Minus', shiftKey: true }), null, 'Shift + minus (_) is not a zoom key');
  const row = SHORTCUTS.find(([keys]) => keys === '+ / -');
  assert.ok(row && /Zoom the 2\.5D Stand Map in/.test(row[1]) && /number-pad/.test(row[1]), 'the ? card lists + / -');
});

check('K06 G cycles the rings off -> Crop -> Habitat -> off; both on counts as Crop', () => {
  let f = { crop: false, habitat: false };
  const seen = [];
  for (let i = 0; i < 4; i += 1) { f = nextCandidateRings(f); seen.push((f.crop ? 'C' : '-') + (f.habitat ? 'H' : '-')); }
  assert.deepEqual(seen, ['C-', '-H', '--', 'C-']);
  assert.deepEqual({ ...nextCandidateRings({ crop: true, habitat: true }) }, { crop: false, habitat: true });
  assert.ok(seen.every((s) => s !== 'CH'), 'never both rings at once');
});

check('K07 markUndoStep reaches only drafts, designations and still-pending Fell orders (never approved work)', () => {
  const tick = { kind: 'tick', areaId: 'r1', ref: 'C1', treeId: 'K2', on: true };
  assert.deepEqual(markUndoStep(tick, { draftOpen: true, draftHas: true }), { step: 'untick', treeId: 'K2' });
  assert.deepEqual(markUndoStep({ ...tick, on: false }, { draftOpen: true, draftHas: false }), { step: 'retick', treeId: 'K2' });
  assert.equal(markUndoStep(tick, { draftOpen: false, draftHas: true }).skip, 'draft-gone');
  assert.equal(markUndoStep(tick, { draftOpen: true, draftHas: false }).skip, 'already-unticked');
  assert.equal(markUndoStep(tick, { draftOpen: true, draftHas: true, approved: true }).skip, 'approved');
  const crop = { kind: 'crop', areaId: 'r1', treeId: 'C1', on: true };
  assert.deepEqual(markUndoStep(crop, { crop: true }), { step: 'crop', on: false, treeId: 'C1' });
  assert.equal(markUndoStep(crop, { crop: false }).skip, 'changed-since');
  assert.equal(markUndoStep(crop, {}).skip, 'tree-not-shown');
  const habitat = { kind: 'habitat', areaId: 'r1', treeId: 'H1', on: false };
  assert.deepEqual(markUndoStep(habitat, { habitat: false }), { step: 'habitat', on: true, treeId: 'H1' });
  const fell = { kind: 'fell', areaId: 'r1', treeIds: ['K1', 'K2', 'K3'] };
  assert.deepEqual(markUndoStep(fell, { pendingIds: ['K1', 'K3', 'X9'] }), { step: 'remove-pending', treeIds: ['K1', 'K3'] });
  assert.equal(markUndoStep(fell, { pendingIds: [] }).skip, 'not-pending', 'executed / approved orders are not pending: never reached');
  assert.equal(markUndoStep(fell, { pendingIds: ['K1'], approved: true }).skip, 'approved');
  assert.equal(markUndoStep({ kind: 'advance' }, {}).skip, 'unknown');
  // "Remove Fell Mark & Set as Crop Tree" is one mark: un-crop, then put the pending Fell back; skipped whole once approved.
  const cof = { kind: 'crop-over-fell', areaId: 'r1', treeId: 'P1', treeIds: ['P1'], reason: 'Release C1', cropped: true };
  assert.deepEqual(markUndoStep(cof, { crop: true, pendingIds: [] }), { step: 'restore-fell', uncrop: true, treeId: 'P1', reason: 'Release C1' });
  assert.deepEqual(markUndoStep({ ...cof, cropped: false }, { crop: false, pendingIds: [] }), { step: 'restore-fell', uncrop: false, treeId: 'P1', reason: 'Release C1' });
  assert.equal(markUndoStep(cof, { crop: true, pendingIds: [], approved: true }).skip, 'approved', 'never adds to an approved plan');
  assert.equal(markUndoStep(cof, { crop: false, pendingIds: [] }).skip, 'changed-since', 'the player already took the Crop mark off');
  assert.equal(markUndoStep(cof, { pendingIds: [] }).skip, 'tree-not-shown');
  assert.equal(markUndoStep({ ...cof, cropped: false }, { crop: false, pendingIds: ['P1'] }).skip, 'already-pending');
});

check('K08 the undo list belongs to one session and ecological year: a time step or a new woodland makes it stale', () => {
  const saved = { view: state.view, markUndo: state.markUndo };
  try {
    state.view = { sessionId: 's-1', source: { ecologicalYear: 4, annualRevision: 4 } };
    state.markUndo = [];
    recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'A', on: true });
    recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'B', on: true });
    assert.equal(popMarkUndo().treeId, 'B');
    state.view = { sessionId: 's-1', source: { ecologicalYear: 5, annualRevision: 5 } };
    assert.equal(popMarkUndo(), null, 'Advance Year makes earlier marks unreachable');
    recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'C', on: true });
    state.view = { sessionId: 's-2', source: { ecologicalYear: 5, annualRevision: 5 } };
    assert.equal(popMarkUndo(), null, 'a new or loaded woodland makes earlier marks unreachable');
    for (let i = 0; i < 30; i += 1) recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'T' + i, on: true });
    assert.equal(state.markUndo.length, store.MARK_UNDO_LIMIT);
  } finally {
    Object.assign(state, saved);
  }
});

// ---- The ? card and the tutorial copy ------------------------------------------------------------------------------------
const rows = new Map(SHORTCUTS.map(([keys, text]) => [keys, text]));
check('Q01 the ? card lists the locked key map exactly', () => {
  for (const keys of ['1 – 5', 'Shift + 1 – 2', 'C', 'H', 'Z', 'R', 'W A S D / Arrows', 'Q / E', 'G', 'X', 'Esc', 'Spacebar', 'Tab / Shift + Tab', 'Right-click', 'Right-drag', 'History', '?']) {
    assert.ok(rows.has(keys), 'missing row ' + keys);
  }
  assert.match(rows.get('1 – 5'), /Tick or untick competitor 1–5/);
  assert.match(rows.get('1 – 5'), /never switch lens/);
  assert.match(rows.get('Shift + 1 – 2'), /Shift \+ 1 Woodland, Shift \+ 2 Regeneration/);
  assert.ok(!/Trees|Harvesting|Habitat/.test(rows.get('Shift + 1 – 2')), 'the Demo 1 lens row names only the Demo 1 lenses');
  assert.match(rows.get('C'), /Toggle Crop Tree on the selected tree/);
  assert.match(rows.get('H'), /Toggle Habitat Tree on the selected tree/);
  assert.match(rows.get('Z'), /Undo your last mark/);
  assert.match(rows.get('Z'), /Approved or executed work and time are never undone/);
  assert.match(rows.get('R'), /Reset the camera/);
  assert.match(rows.get('Shift + R'), /Open or close the Work Plan/);
  assert.match(rows.get('Q / E'), /previous \/ next rack/);
  assert.match(rows.get('G'), /off → Crop candidates → Habitat candidates → off/);
  assert.match(rows.get('X'), /crown see-through/);
  assert.match(rows.get('Spacebar'), /focus stays on the map/);
  assert.match(rows.get('Esc'), /opens on Cancel, and Esc cancels it/);
  // Accurate time copy: no shortcut key moves time, but Enter / Space press a time button the player deliberately focused.
  assert.match(rows.get('Advance Year'), /Time moves only from the Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles buttons/);
  assert.match(rows.get('Advance Year'), /none of them has a keyboard shortcut/);
  assert.match(rows.get('Advance Year'), /Skip to Review and both Skip cycles buttons ask you to confirm/);
  // Wave 4 review cleanup F-03: Tab no longer walks to the time buttons (it steps trees while the map is active), so the copy
  // describes a focused button rather than tabbing to one; the guarantee (one press, focus returns to the map) is unchanged.
  assert.match(rows.get('Advance Year'), /If one of those buttons has keyboard focus, Enter or Space presses it once \(holding the key never repeats it\), and focus then returns to the map/);
  assert.ok(!/deliberately Tab/.test(rows.get('Advance Year')));
  const all = SHORTCUTS.map(([k, t]) => k + ' :: ' + t).join('\n');
  assert.ok(!/Time never moves from a key press|never moves from a key/i.test(all), 'the ? card never claims a key press cannot move time');
});

check('Q02 the ? card says right-clicking anywhere on the map toggles a context-aware mark on the currently selected tree, paired with Tab', () => {
  const text = rows.get('Right-click');
  // Playtest controls pass (2026-12-14): Habitat Tree while Habitat candidates (or, with no switch on, the Habitat lens) are
  // shown; otherwise Crop Tree. C and H stay direct.
  assert.match(text, /Right-clicking anywhere on the map toggles a mark on the currently selected tree/);
  assert.match(text, /Habitat Tree while Show Habitat Candidates is on \(or, with no candidate switch on, in the Habitat lens\); otherwise Crop Tree/);
  assert.match(text, /C and H always toggle Crop Tree and Habitat Tree directly/);
  assert.match(text, /never marks the tree under the pointer/);
  assert.match(text, /Tab \/ Shift \+ Tab/);
  assert.match(rows.get('Right-drag'), /more than 6 px/);
});

check('Q03 the ? card has no stale key: H is not History, no N / E pan row, no W Work Plan, no bare 1-5 lens, no flat 2D', () => {
  const all = SHORTCUTS.map(([k, t]) => k + ' :: ' + t).join('\n');
  assert.ok(!/Woodland History drawer/.test(rows.get('H')));
  assert.match(rows.get('History'), /Click History .* It has no keyboard shortcut/);
  assert.ok(!rows.has('N / E') && !rows.has('[ / ]'));
  assert.ok(!/Otherwise .*switch lens|switch lens \(Woodland/.test(rows.get('1 – 5')));
  assert.ok(!/\bW\b[^A]*Work Plan/.test(all.replace('W A S D / Arrows', '')), 'W is never described as Work Plan');
  assert.ok(!/flat 2D|2D map|2-D/i.test(all));
  const html = srcOf('multi.html');
  assert.match(html, /Approve, Execute, Advance Year, Skip to Review, New Woodland, Load Save<span data-scope-hide="demo1">, Money reset<\/span>\) intentionally have zero unguarded keyboard shortcuts\. Confirmation dialogs open on Cancel, and Esc cancels them\./);
});

const { LESSON: STAGE_1, STAGE_2 } = await import(new URL('tutorial/lessons/01-reading-releasing.js', multiUrl).href);
const { LESSON: CONTROLS } = await import(new URL('tutorial/lessons/controls.js', multiUrl).href);
const curriculum = await import(new URL('tutorial/curriculum.js', multiUrl).href);
const step = (lesson, id) => lesson.steps.find((s) => s.id === id);
check('T01 Scenario 1 teaches Tab, Shift+Tab and retaining a Crop Tree inline', () => {
  const fast = step(STAGE_1, 'rack1-framework');
  assert.match(fast.how, /Tab visits suggestions.*Shift\+Tab.*C keeps/);
  assert.match(rows.get('Right-drag'), /rotation and never changes a mark/);
  assert.match(rows.get('Z'), /Undo your last mark/);
  assert.equal(step(STAGE_2, 'crop'), undefined, 'Stage 2 no longer re-teaches the Crop Tree mark');
  assert.match(step(STAGE_2, 'follow-up').how, /at most one new tree in a genuine gap/);
});

check('T02 Scenario 1 teaches 1-5 as ticks only, Shift + 1-5 as lenses, Q / E for racks and keeps the 4-stage arc', () => {
  const fast = step(STAGE_1, 'rack1-framework');
  assert.match(fast.how, /1–5 to tick rivals and Spacebar to add just those ticks/);
  assert.match(rows.get('1 – 5'), /number keys never switch lens/);
  assert.match(rows.get('Shift + 1 – 2'), /Switch lens/);
  assert.doesNotMatch(fast.how, /otherwise they switch lens/);
  assert.equal(step(STAGE_2, 'mark'), undefined, 'Stage 2 has no separate marking step');
  // e1c8f8ccd removed Stage 1's camera step. Q / E is taught by the controls lesson, the ? card and the rack shortcuts.
  assert.equal(step(STAGE_1, 'camera'), undefined);
  assert.match(step(CONTROLS, 'select-rack').how, /press Q and E to step between racks/);
  assert.equal(rows.get('Q / E'), 'Focus the previous / next rack ([ and ] do the same).');
  assert.match(step(STAGE_2, 'wave2').how, /Rack 1 as the source.*Rack 2 as the target/);
  const s1 = curriculum.LESSONS.filter((lesson) => lesson.scenarioId === 'scenario-1');
  assert.deepEqual(s1.map((lesson) => lesson.stage), [1, 2, 3, 4], 'the 4-stage Scenario 1 arc is intact');
  assert.equal(curriculum.SCENARIOS[0].scenarioId, 'scenario-1');
});

check('T03 "Just show me the controls" names the locked keys and the right-click rule, still in six steps', () => {
  assert.equal(CONTROLS.steps.length, 6);
  const text = CONTROLS.steps.map((s) => [s.prompt, s.how, s.why].join(' ')).join(' ');
  assert.match(step(CONTROLS, 'crop-and-competitors').how, /right-click anywhere on the map: a right-click toggles Crop Tree on the currently selected tree, wherever the pointer is, so it pairs with Tab \/ Shift\+Tab/);
  assert.match(text, /press C/);
  assert.match(text, /press 1 to 5/);
  assert.match(text, /hold Shift and press the lens number: Shift \+ 1 Woodland, Shift \+ 2 Regeneration/);
  assert.ok(!/Woodland and Trees/.test(text), 'no Trees lens in the controls lesson');
  assert.match(text, /press Shift\+R/);
  assert.match(text, /Q and E/);
  assert.match(text, /\bG cycles the candidate rings/);
  assert.match(text, /H toggles a Habitat Tree and Z undoes your last mark/);
  assert.match(text, /click History/);
  assert.match(text, /Skip to Review, which asks you to confirm/);
  // X (crown see-through) is taught with the view controls; the time copy is accurate about focused buttons.
  assert.match(step(CONTROLS, 'select-rack').how, /X turns crown see-through on and off in the Stand Map/);
  const advance = step(CONTROLS, 'advance-history').how;
  assert.ok(!/Time never moves from a key press/.test(advance), 'the old overclaim is gone');
  assert.match(advance, /Time moves only from the Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles buttons; none of them has a keyboard shortcut/);
  assert.match(advance, /Skip 2 cycles and Skip 3 cycles, which also ask first/);
  assert.match(advance, /If one of those buttons has keyboard focus, Enter or Space presses it once \(holding the key never repeats it\), and focus then returns to the map/);
  assert.ok(!/deliberately Tab/.test(advance), 'no Tab-to-advance copy (Wave 4 review cleanup F-03)');
  assert.deepEqual(CONTROLS.steps.map((s) => s.id), ['select-rack', 'lenses-tools', 'crop-and-competitors', 'review-approve', 'execute', 'advance-history'],
    'the six step ids are unchanged');
});

check('T04 no player-facing tutorial copy keeps a stale key (H History, W Work Plan, E pan, bare-number lens, flat 2D)', () => {
  const lessonText = curriculum.LESSONS.flatMap((lesson) => [lesson.title, lesson.blurb, lesson.intro,
    ...(lesson.steps || []).flatMap((s) => [s.prompt, s.note, s.how, s.why])]).filter(Boolean).join('\n');
  assert.match(step(STAGE_1, 'habitat').how, /press H/);
  const stale = [/\bH\b (opens|toggles|for) (the )?(Woodland )?History/i, /History \(H\)/, /press W\b/i, /\bW\b (opens|for) (the )?Work Plan/i,
    /Work Plan \(W\)/, /W, N, S and E/, /\bE\b (pans|for) east/i, /or press [1-5]\b(?! to 5)/, /press [1-5] while/, /otherwise they switch lens/,
    /flat 2D|2D map|switch to 2D/i, /\[ or \]/];
  for (const pattern of stale) assert.ok(!pattern.test(lessonText), 'stale copy matches ' + pattern);
  // The parked Scenario 2 card uses the Shift lens keys too.
  // Unified Woodland View: the numbers follow each lens bar (Scenario 2+: Harvesting is 3rd; Demo 1 Stage 3: Regeneration is 2nd).
  assert.match(srcOf('tutorial/lessons/03-timber-habitat.js'), /Harvesting in the lens bar \(or hold Shift and press 3\)/);
  assert.match(srcOf('tutorial/lessons/02-next-generation.js'), /Regeneration \(Shift\+2\)/);
});

// ---- Static audit of every confirmation that can skip time or discard work --------------------------------------------------
const allSources = ['main.js', 'commands.js', 'panels/time-history.js', 'panels/fell-draft.js', 'dialogs/woodland.js', 'dialogs/saves.js',
  'dialogs/woodland-inspection.js', 'api.js'].map((p) => [p, srcOf(p)]);
check('C01 every modal opens on a safe control (Cancel / Back / Keep / Close), never on the advancing or discarding one', () => {
  const safe = new Set(['details-close', 'economy-toggle-cancel', 'habitat-fell-cancel', 'consent-keep', 'skip-cancel',
    'woodland-cancel', 'save-slot', 'inspect-cancel', 'shortcuts-close', 'demo1-cancel', 'demo1-locked-back']);
  const opened = [];
  for (const [path, text] of allSources) {
    for (const m of text.matchAll(/openDialog\(\s*(?:byId\('([\w-]+)'\)|dlg)\s*,\s*byId\('([\w-]+)'\)\)/g)) opened.push([path, m[1] || 'shortcuts-dialog', m[2]]);
  }
  assert.ok(opened.length >= 10, 'found ' + opened.length + ' openDialog calls');
  for (const [path, dialog, focus] of opened) assert.ok(safe.has(focus), path + ' opens ' + dialog + ' on ' + focus);
  assert.ok(opened.some(([, d, f]) => d === 'skip-dialog' && f === 'skip-cancel'), 'the skip dialog opens on Cancel');
  assert.ok(opened.some(([, d, f]) => d === 'consent-dialog' && f === 'consent-keep'), 'the Advance Year consent opens on Keep');
  // Wave 4: Execute has no confirmation dialog any more (Approve is the confirmation); it must never be reachable by a key.
  assert.ok(!opened.some(([, d]) => d === 'execute-dialog'), 'no execute confirmation dialog');
});

check('C02 no code ever moves focus onto a destructive or advancing button (discard, load, restore, confirm, advance)', () => {
  const danger = ['woodland-confirm-discard', 'load-do', 'recover-do', 'execute', 'consent-advance', 'consent-execute', 'economy-toggle-confirm',
    'habitat-fell-confirm', 'skip-confirm', 'advance', 'skip-review', 'skip-cycles-2', 'skip-cycles-3', 'demo1-create', 'demo1-replace',
    'demo1-save-then-create'];
  for (const [path, text] of allSources) {
    for (const id of danger) assert.ok(!text.includes("byId('" + id + "').focus("), path + ' focuses ' + id);
  }
  // The one deliberate exception: opening the time menu puts focus on its first item (ARIA menu pattern). H13 proves a held
  // Enter / Space can never press it (or any other time control) by key repeat.
  const menuFocus = srcOf('main.js').match(/byId\('advance-menu-year'\)\.focus\(/g) || [];
  assert.equal(menuFocus.length, 1);
  assert.match(srcOf('main.js'), /if \(open\) byId\('advance-menu-year'\)\.focus\(\);/);
  assert.ok(!/'data-focus-key': 'skip-cycles-confirm'/.test(srcOf('panels/time-history.js')), 'the old alert-based skip confirm (focused on its confirm button) is gone');
  assert.match(srcOf('dialogs/woodland.js'), /byId\('woodland-confirm-cancel'\)\.focus\(\)/);
  assert.match(srcOf('dialogs/saves.js'), /byId\('load-cancel'\)\.focus\(\)/);
  assert.match(srcOf('dialogs/saves.js'), /byId\('recover-cancel'\)\.focus\(\)/);
});

check('C03 Esc cancels cleanly: native dialogs, cancel listeners clear pending state, and only the confirm buttons advance or skip', () => {
  const main = srcOf('main.js');
  const html = srcOf('multi.html');
  assert.match(html, /<dialog id="skip-dialog"[^>]*>[\s\S]*?id="skip-cancel" class="secondary">Cancel<\/button>\s*<button type="button" id="skip-confirm" class="primary"><\/button>/);
  assert.match(main, /byId\('skip-dialog'\)\.addEventListener\('cancel', cancelPendingSkip\);/);
  assert.match(main, /byId\('skip-cancel'\)\.addEventListener\('click', cancelPendingSkip\);/);
  assert.match(main, /byId\('skip-confirm'\)\.addEventListener\('click', confirmPendingSkip\);/);
  // Wave 4: Execute runs directly from its own button (no dialog); a held key cannot repeat it (TIME_CONTROL_IDS).
  assert.match(main, /byId\('execute'\)\.addEventListener\('click', executeApprovedPlan\);/);
  assert.match(main, /'skip-confirm', 'execute'\]\);/);
  assert.match(main, /byId\('economy-toggle-dialog'\)\.addEventListener\('cancel', \(\) => \{ state\.economyToggleTarget = null; \}\);/);
  assert.match(main, /byId\('habitat-fell-dialog'\)\.addEventListener\('cancel', \(\) => \{ state\.habitatFellPending = null; \}\);/);
  // The dialog has two explicit ways forward. Only a confirmed execution can take the non-discard path.
  assert.equal([...main.matchAll(/sendAdvance\(/g)].length, 2);
  assert.match(main, /if \(takeYearChoice\(\)\) sendAdvance\(state\.consentWork\);/);
  assert.match(main, /byId\('consent-execute'\)\.addEventListener\('click', carryOutAndAdvance\);/);
  assert.match(main, /const result = await executeApprovedPlan\(\);\s+if \(!result\) return;[\s\S]*?sendAdvance\(false\);/);
  const keySection = main.slice(main.indexOf('function onKeyDown(event)'), main.indexOf('// ---- Shift+R: open or close the Work Plan'));
  assert.ok(keySection.length > 2000);
  assert.ok(!/onAdvance|sendAdvance|onSkipReview|onSkipCycles|confirmPendingSkip|onApprove|executeApprovedPlan|onWoodlandConfirmDiscard|onLoadConfirmed/.test(keySection),
    'no key handler reaches Advance, Skip, Approve, Execute, New Woodland or Load');
});

check('C04 time buttons hand focus to the map as they are pressed; the hook focuses the map after every completed time step', () => {
  const main = srcOf('main.js');
  assert.match(main, /byId\('advance'\)\.addEventListener\('click', \(\) => \{ focusMapViewport\(\); onAdvance\(\); \}\);/);
  assert.match(main, /byId\('advance-menu-year'\)\.addEventListener\('click', \(\) => \{ setPopup\('advance-more', 'advance-menu', false\); focusMapViewport\(\); onAdvance\(\); \}\);/);
  assert.match(main, /byId\('skip-review'\)\.addEventListener\('click', \(\) => \{ setPopup\('advance-more', 'advance-menu', false\); focusMapViewport\(\); \}\);/);
  assert.match(main, /hooks\.focusMapAfterTimeStep = focusMapViewport;/);
  const history = srcOf('panels/time-history.js');
  const apply = history.slice(history.indexOf('async function applySkipSuccess'), history.indexOf('// ---- Multi-cycle skip'));
  assert.match(apply, /if \(hooks\.focusMapAfterTimeStep\) hooks\.focusMapAfterTimeStep\(\);/);
  assert.ok(Object.hasOwn(hooks, 'focusMapAfterTimeStep'), 'the sealed hooks registry has the focus hook');
});

// ---- The right-drag threshold (pure press tracker) -----------------------------------------------------------------------
const adapterUrl = new URL('map/view25d/adapter.js', multiUrl).href;
checkAsync('M01 right-drag threshold is 6 px of furthest travel (left stays 5 px); the right-click targets the selection, not the pointer', async () => {
  const { createPressTracker, QUICK_MARK_TRAVEL_PX, DRAG_THRESHOLD_PX, QUICK_MARK_ACTIONS } = await import(adapterUrl);
  assert.equal(QUICK_MARK_TRAVEL_PX, 6);
  assert.equal(DRAG_THRESHOLD_PX, 5);
  assert.deepEqual({ ...QUICK_MARK_ACTIONS }, { 2: 'crop' });
  const kind = (button, path) => {
    const t = createPressTracker();
    t.down({ button, buttons: button === 2 ? 2 : 1, clientX: 0, clientY: 0, pointerId: 1 });
    for (const [x, y] of path.slice(0, -1)) t.move({ clientX: x, clientY: y, pointerId: 1 });
    const [ex, ey] = path[path.length - 1];
    return t.up({ button, buttons: 0, clientX: ex, clientY: ey, pointerId: 1 }).kind;
  };
  assert.equal(kind(2, [[0, 0]]), 'click');
  assert.equal(kind(2, [[6, 0]]), 'click');
  assert.equal(kind(2, [[6.01, 0]]), 'drag');
  assert.equal(kind(2, [[4, 4], [5, 5]]), 'drag', 'a 7.07 px diagonal right drag orbits');
  assert.equal(kind(2, [[7, 0], [1, 0]]), 'drag', 'a 7 px out-and-back right drag (furthest excursion) orbits, never marks');
  assert.equal(kind(2, [[3, 4], [0, 0]]), 'click', 'a 5 px wobble that returns is still a click');
  assert.equal(kind(0, [[5, 0]]), 'click');
  assert.equal(kind(0, [[5.01, 0]]), 'drag');
  const adapterSrc = srcOf('map/view25d/adapter.js');
  const tq = adapterSrc.slice(adapterSrc.indexOf('function tryQuickMark('), adapterSrc.indexOf('\n  }\n', adapterSrc.indexOf('function tryQuickMark(')));
  assert.ok(!/clientX|clientY|hitTest|treePickAt/.test(tq) && /areaId: sel\.areaId, treeId: sel\.id/.test(tq) && /travelPx > QUICK_MARK_TRAVEL_PX\) return outcome\('drag'\)/.test(tq),
    'tryQuickMark reads no pointer position and uses the shared QUICK_MARK_TRAVEL_PX gate');
});

// ---- main.js harness ------------------------------------------------------------------------------------------------------
const mainUrl = new URL('main.js', multiUrl);
const calls = [];
const record = (name) => (...args) => { calls.push([name, ...args]); };
const callsOf = (name) => calls.filter(([n]) => n === name);
const resetCalls = () => { calls.length = 0; };
const moduleFrom = (source) => 'data:text/javascript,' + encodeURIComponent(source);
const bridgeUrl = moduleFrom('export const bindings = {};');
const { bindings } = await import(bridgeUrl);
const { MAP_RENDERER_METHODS } = await import(new URL('map/contract.js', multiUrl).href);
Object.assign(bindings, {
  announce: record('announce'),
  showAlert: record('showAlert'),
  refusedByLock: () => false,
  async refreshMultiStandFrame(areaId) { calls.push(['refreshMultiStandFrame', areaId]); return { kind: 'ok' }; },
  readOnlyPost: () => new Promise(() => {}),
  run: async (...args) => { calls.push(['run', ...args]); },
  createView25dRenderer: () => ({
    ...Object.fromEntries(MAP_RENDERER_METHODS.map((method) => [method, () => {}])),
    setCamera: (command) => { calls.push(['setCamera', command]); return null; },
    getCameraState: () => null,
    // Playtest controls pass: focusArea is recorded so the camera-keeping rack change of a tree selection can be checked.
    focusArea: (areaId, options) => { calls.push(['focusArea', areaId, options]); return true; },
    // Wave 2: the Stand Inspection calls, recorded (the real renderer is tested in tests/inspect-stand-clarity).
    openCropInspection: (spec) => { calls.push(['openCropInspection', spec]); return true; },
    retargetCropInspection: (model, move) => { calls.push(['retargetCropInspection', model.crop.treeId, move]); return true; },
    closeCropInspection: (options) => { calls.push(['closeCropInspection', options]); return true; },
    stepCropInspectionCamera: (key) => { calls.push(['stepCropInspectionCamera', key]); return true; },
    getCropInspectionState: () => ({ active: false }),
  }),
  setLens: record('setLens'),
  toggleDraft: record('toggleDraft'),
  competitorCropGateActive: () => false,
  refreshCompetition: record('refreshCompetition'),
  onAdd: record('onAdd'),
  onAdvance: record('onAdvance'),
  sendAdvance: record('sendAdvance'),
  onCrop: record('onCrop'),
  onHabitat: record('onHabitat'),
  sendCropMark: async (...args) => { calls.push(['sendCropMark', ...args]); },
  sendHabitatMark: async (...args) => { calls.push(['sendHabitatMark', ...args]); },
  removePending: async (...args) => { calls.push(['removePending', ...args]); },
  restorePendingFell: async (...args) => { calls.push(['restorePendingFell', ...args]); },
  onApprove: record('onApprove'),
  executeApprovedPlan: record('executeApprovedPlan'),
  onSkipReview: record('onSkipReview'),
  confirmPendingSkip: record('confirmPendingSkip'),
  cancelPendingSkip: record('cancelPendingSkip'),
  openHistoryDrawer: record('openHistoryDrawer'),
  closeHistoryDrawer: record('closeHistoryDrawer'),
  showPane: (name) => { calls.push(['showPane', name]); byIdFake('side').setAttribute('data-pane', name); },
});
const mainStubs = new Map([
  ['./api.js', ['announce', 'showAlert', 'refusedByLock', 'refreshMultiStandFrame', 'readOnlyPost', 'run']],
  ['./map/view25d/adapter.js', ['createView25dRenderer']],
  ['./modes/interactive.js', ['setLens']],
  ['./panels/fell-draft.js', ['toggleDraft', 'competitorCropGateActive', 'refreshCompetition']],
  ['./commands.js', ['onAdd', 'onAdvance', 'sendAdvance', 'onCrop', 'onHabitat', 'sendCropMark', 'sendHabitatMark', 'removePending', 'restorePendingFell', 'onApprove',
    'executeApprovedPlan']],
  ['./panels/time-history.js', ['onSkipReview', 'confirmPendingSkip', 'cancelPendingSkip', 'openHistoryDrawer', 'closeHistoryDrawer']],
  ['./panels/work-plan.js', ['showPane']],
]);
// Each stub re-exports the real module and replaces only the named bindings with wrappers that call bindings[name] at call
// time, so a later check can swap a binding even though identical stub modules are cached by URL.
const stubFor = (stubs, baseUrl, specifier) => moduleFrom(
  `export * from ${JSON.stringify(new URL(specifier, baseUrl).href)};
   import { bindings } from ${JSON.stringify(bridgeUrl)};
   ${stubs.get(specifier).map((name) => `export const ${name} = (...args) => bindings.${name}(...args);`).join('\n')}`);
globalThis.__ccfProbe = (name, ...args) => { calls.push(['probe:' + name, ...args]); };
// Display-only internals are replaced by probes (renderAll draws the whole page; showArea reads racks; ensureCandidates reads
// the engine). Every function the key map dispatches to keeps its real body.
const PROBED = [
  ['  function renderAll() {', "  function renderAll() { __probe('renderAll'); }\n  function __realRenderAll() {"],
  ['  async function showArea(areaId, options) {', "  async function showArea(areaId, options) { __probe('showArea', areaId); }\n  async function __realShowArea(areaId, options) {"],
  ['  function ensureCandidates() {', "  function ensureCandidates() { __probe('ensureCandidates'); return Promise.resolve(); }\n  function __realEnsureCandidates() {"],
];
const mainLoader = registerHooks({
  resolve(specifier, context, nextResolve) {
    const stub = context.parentURL === mainUrl.href && mainStubs.has(specifier) && stubFor(mainStubs, mainUrl, specifier);
    return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url !== mainUrl.href) return nextLoad(url, context);
    let source = String(nextLoad(url, { ...context, format: 'module' }).source);
    const bootstrap = /^[ \t]*\/\/\s*S0c\s+P4\s+hook\s+assignments\b/m.exec(source);
    assert.ok(bootstrap, 'main.js bootstrap marker missing');
    source = source.slice(0, bootstrap.index);
    for (const [from, to] of PROBED) {
      assert.ok(source.includes(from), 'probe anchor missing: ' + from);
      source = source.replace(from, to);
    }
    return { format: 'module', source: source + `
const __probe = globalThis.__ccfProbe;
export { onKeyDown, SHORTCUT_HANDLERS, focusMapViewport, tabKeyContext, handleQuickMark, makeMapFocusable, removeFellThenCrop, handleMapIntent, candidateHaloLists, inspectCandidatesIn, buildAreaFrame,
  syncCropInspectionToSelection, handleInspectTreeRequest, onCropRequest };
export function __setCropInspection(value) { cropInspection = value; }
export function __cropInspection() { return cropInspection; }
export function __setStandView(value) { standViewAvailable = value; }
export function __mapPressFocus() { return mapPressFocus; }
` };
  },
});
let main;
try {
  main = await import(mainUrl.href);
} finally {
  mainLoader.deregister();
}
const { shouldHandleTab } = await import(new URL('candidate-cycling.js', multiUrl).href);

// A small two-rack woodland: Crop Tree C1 with five ranked rivals K1-K5 in rack r1, and rack r2 / r3 for rack cycling.
const living = (treeId, zm) => ({ treeId, isLiving: true, zm });
function freshWoodland() {
  Object.assign(state, {
    view: { sessionId: 's-1', source: { ecologicalYear: 4, annualRevision: 4, workRevision: 1 }, planStateRevision: 2, approved: null, pending: [],
      areas: [{ areaId: 'r1', trees: [living('C1', 1), living('K1', 2), living('K2', 3), living('K3', 4), living('K4', 5), living('K5', 6), living('P1', 7)],
        cropTreeIds: ['C1'], habitatTreeIds: [] }, { areaId: 'r2', trees: [], cropTreeIds: [], habitatTreeIds: [] },
      { areaId: 'r3', trees: [], cropTreeIds: [], habitatTreeIds: [] }] },
    standOverview: null, stage4: null, woodlandChosen: true, inspection: null, areaId: 'r1', selected: { r1: 'C1' }, selectedJuvenile: null,
    mapMode: 'tree', lensLimit: null, busy: false, batch: null, queueRunning: false, lock: null, drafts: {}, markUndo: [],
    candidateFilter: { crop: false, habitat: false }, candidates: null, historyOpen: false, legendExpanded: false,
    scenes: { r1: [{ treeId: 'C1', isCrop: true, status: 'Living' }, ...['K1', 'K2', 'K3', 'K4', 'K5', 'P1'].map((treeId) => ({ treeId, isCrop: false,
      status: treeId === 'P1' ? 'PendingFell' : 'Living' }))] },
    competition: { areaId: 'r1', report: { targetTreeId: 'C1', topFive: ['K1', 'K2', 'K3', 'K4', 'K5'].map((treeId) => ({ treeId })) } },
  });
  for (const node of elements.values()) { node.open = false; node.hidden = false; node.disabled = false; node.clicks = 0; node.removeAttribute('open'); }
  // The woodland is ready, with the loading screen and all floating surfaces dismissed.
  for (const id of ['opening-veil', 'start-menu', 'advance-menu', 'side-more-menu', 'overlays-panel', 'map-key-panel', 'explain-popover', 'map-key-legend']) byIdFake(id).hidden = true;
  byIdFake('side').setAttribute('data-pane', 'tree');
  byIdFake('side').dataset.pane = 'tree';
  state.inspectorCollapsed = false;
  const rivals = state.competition.report.topFive.map(({ treeId }) => ({
    dataset: { draft: treeId }, getClientRects() { return [{}]; },
    get checked() { return state.drafts.r1?.ids?.includes(treeId); },
  }));
  byIdFake('competition-content').querySelectorAll = selector => selector === 'input[data-draft]' ? rivals : [];
  main.__setStandView(true);
  main.__setCropInspection(null);
  host.hidden = false;
  fakeDocument.activeElement = canvas;
  main.focusMapViewport();
  resetCalls();
}
const press = (init, target) => {
  const event = keyOn(target || fakeDocument.activeElement, init);
  main.onKeyDown(event);
  return event;
};

check('H01 SAVED: 1-5 tick or untick the selected Crop Tree\'s rivals and switch zero lenses (with and without a Crop Tree)', () => {
  freshWoodland();
  for (let n = 1; n <= 5; n += 1) assert.ok(press({ key: String(n), code: 'Digit' + n }).defaultPrevented);
  press({ key: '3', code: 'Numpad3' });
  assert.deepEqual(callsOf('toggleDraft').map(([, id, on]) => [id, on]), [['K1', true], ['K2', true], ['K3', true], ['K4', true], ['K5', true], ['K3', true]]);
  assert.equal(callsOf('setLens').length, 0, 'zero lens switches while ticking');
  // No Crop Tree selected, or no competitor list: the number keys still never switch lens; they explain what they do.
  for (const setup of [() => { state.selected = {}; }, () => { state.competition = null; }, () => { state.scenes.r1[0].isCrop = false; },
    () => { state.inspectorCollapsed = true; }, () => { byIdFake('side').dataset.pane = 'rack'; } ]) {
    freshWoodland();
    setup();
    for (let n = 1; n <= 5; n += 1) press({ key: String(n), code: 'Digit' + n });
    assert.equal(callsOf('setLens').length, 0, 'zero lens switches without a Crop Tree');
    assert.equal(callsOf('toggleDraft').length, 0);
    assert.ok(callsOf('announce').some(([, text]) => /hold Shift and press the lens number/.test(text)), 'the key explains the Shift lens switch');
  }
  freshWoodland();
  const ticks = byIdFake('competition-content').querySelectorAll('input[data-draft]');
  ticks[0].disabled = true;
  ticks[1].dataset.draft = 'K3';
  ticks[2].getClientRects = () => [];
  for (const key of ['1', '2', '3']) press({ key, code: 'Digit' + key });
  assert.equal(callsOf('toggleDraft').length, 0, 'disabled, mismatched and hidden ranks cannot be ticked');
  assert.equal(callsOf('setLens').length, 0);
  freshWoodland();
  press({ key: '1', code: 'Digit1', repeat: true });
  assert.equal(callsOf('setLens').length, 0);
});

check('H02 Shift + n switches to the lens bar\'s n-th lens (and never ticks), honouring the scope and the stage lens limit', () => {
  freshWoodland();
  LENS_KEYS.forEach(([key, code]) => { assert.ok(press({ key, code, shiftKey: true }).defaultPrevented); });
  // Demo 1 bar: Shift + 1 Woodland, Shift + 2 Regeneration; Shift + 3-5 have no lens here.
  assert.deepEqual(callsOf('setLens').map(([, id, fromClick]) => [id, fromClick]), DEMO1_LENSES.map((id) => [id, false]));
  assert.ok(callsOf('announce').some(([, text]) => /no lens with that number/.test(text)));
  assert.equal(callsOf('toggleDraft').length, 0, 'Shift + digit never ticks a rival, even with a Crop Tree selected');
  freshWoodland();
  state.lensLimit = ['woodland'];
  press({ key: '@', code: 'Digit2', shiftKey: true });
  assert.equal(callsOf('setLens').length, 0, 'Stage 1-2 limit: Shift + 2 has no lens');
  assert.ok(callsOf('announce').some(([, text]) => /no lens with that number/.test(text)));
  press({ key: '!', code: 'Digit1', shiftKey: true });
  assert.deepEqual(callsOf('setLens').map(([, id]) => id), ['woodland']);
  state.lensLimit = null;
});

check('H03 C toggles Crop Tree on the selected tree (the right-click path); H toggles Habitat Tree and never opens History', () => {
  freshWoodland();
  press({ key: 'c' });
  assert.equal(callsOf('onCrop').length, 1);
  press({ key: 'H', shiftKey: true });
  press({ key: 'h' });
  assert.equal(callsOf('onHabitat').length, 2);
  assert.equal(callsOf('openHistoryDrawer').length + callsOf('closeHistoryDrawer').length, 0, 'H is Habitat Tree, not History');
  freshWoodland();
  state.selected = {};
  press({ key: 'c' });
  press({ key: 'h' });
  assert.equal(callsOf('onCrop').length + callsOf('onHabitat').length, 0);
  assert.ok(callsOf('announce').every(([, text]) => /Select a tree first/.test(text)));
  freshWoodland();
  state.busy = true;
  press({ key: 'c' });
  assert.equal(callsOf('onCrop').length, 0);
  assert.equal(callsOf('showAlert').length, 1, 'a key press while busy says Not sent instead of doing nothing');
});

check('H04 right-click (adapter quick mark) toggles Crop Tree on the SELECTED tree only; a request for another tree does nothing', () => {
  freshWoodland();
  main.handleQuickMark({ action: 'crop', areaId: 'r1', treeId: 'C1' });
  assert.equal(callsOf('onCrop').length, 1);
  main.handleQuickMark({ action: 'crop', areaId: 'r1', treeId: 'K4' });
  assert.equal(callsOf('onCrop').length, 1, 'never marks a tree other than the selected one');
  const mainSrc = srcOf('main.js');
  assert.match(mainSrc, /if \(!treeId \|\| request\.treeId !== treeId \|\| request\.areaId !== areaId\) return;/);
  assert.match(mainSrc, /handleQuickMark\(\{ action: kind, areaId: state\.areaId, treeId \}\);/, 'C uses the selection, exactly like the right-click');
});

checkAsync('H05 Z undoes the newest mark: a tick, a Crop Tree mark, a still-pending Fell add; never approved work or another year', async () => {
  freshWoodland();
  state.drafts = { r1: { ref: 'C1', ids: ['K2'] } };
  recordMarkUndo({ kind: 'tick', areaId: 'r1', ref: 'C1', treeId: 'K2', on: true });
  press({ key: 'z' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(callsOf('toggleDraft').map(([, id, on, asUndo]) => [id, on, asUndo]), [['K2', false, true]]);

  freshWoodland();
  recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'C1', on: true });
  press({ key: 'Z', shiftKey: true });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(callsOf('sendCropMark').map((c) => c.slice(1)), [['r1', 'C1', false, true]]);

  freshWoodland();
  recordMarkUndo({ kind: 'fell', areaId: 'r1', treeIds: ['P1', 'K1'] });
  press({ key: 'z' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(callsOf('removePending').map((c) => c.slice(1)), [['r1', 'P1', true]], 'only the still-pending P1 is removed');

  freshWoodland();
  recordMarkUndo({ kind: 'fell', areaId: 'r1', treeIds: ['P1'] });
  state.view.approved = { orders: [{ areaId: 'r1', treeId: 'P1' }] };
  state.scenes.r1.find((i) => i.treeId === 'P1').status = 'ApprovedFell';
  press({ key: 'z' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(callsOf('removePending').length, 0, 'approved work is never undone');
  assert.ok(callsOf('announce').some(([, text]) => /Nothing to undo/.test(text)));

  freshWoodland();
  recordMarkUndo({ kind: 'crop', areaId: 'r1', treeId: 'C1', on: true });
  state.view = { ...state.view, source: { ...state.view.source, ecologicalYear: 5, annualRevision: 5 } };
  press({ key: 'z' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(callsOf('sendCropMark').length, 0, 'a mark from before Advance Year is out of reach');
  for (const name of ['onAdvance', 'sendAdvance', 'onApprove', 'executeApprovedPlan', 'onSkipReview', 'confirmPendingSkip']) {
    assert.equal(callsOf(name).length, 0, 'Z reached ' + name);
  }
});

checkAsync('H05b Z undoes "Remove Fell Mark & Set as Crop Tree" as one mark: un-crop first, then the pending Fell comes back', async () => {
  const realRun = bindings.run;
  const realCrop = bindings.sendCropMark;
  const scene = (id) => state.scenes.r1.find((i) => i.treeId === id);
  // A tiny engine: pending/remove and crop/mark commit (unless refused) and change the page state as the server would.
  const engine = (refuseCrop) => async (path, body, what, onCommitted) => {
    calls.push(['run', path, body.areaId, body.treeId]);
    if (path === 'api/multi/pending/remove') {
      state.view.pending = state.view.pending.filter((o) => o.treeId !== body.treeId);
      scene(body.treeId).status = 'Living';
    } else if (path === 'api/multi/crop/mark') {
      if (refuseCrop) return;
      state.view.areas[0].cropTreeIds.push(body.treeId);
      scene(body.treeId).isCrop = true;
    }
    if (onCommitted) onCommitted();
  };
  const unCrop = async (...args) => {
    calls.push(['sendCropMark', ...args]);
    state.view.areas[0].cropTreeIds = state.view.areas[0].cropTreeIds.filter((id) => id !== args[1]);
    scene(args[1]).isCrop = false;
  };
  const setup = (refuseCrop, withReason = true) => {
    freshWoodland();
    state.economy = null;
    state.view.pending = withReason ? [{ areaId: 'r1', treeId: 'P1', reason: 'Release C1' }] : [];
    bindings.run = engine(refuseCrop);
    bindings.sendCropMark = unCrop;
  };
  const settle = async () => { for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setImmediate(resolve)); };
  const NO_KEEP = { disposition: null, dispositionLabel: null, executor: null };
  try {
    // Both halves succeed: Z takes the Crop mark off FIRST, then puts P1 back as a pending Fell with the player's own reason.
    setup(false);
    await main.removeFellThenCrop('r1', 'P1');
    assert.deepEqual(callsOf('run').map(([, path]) => path), ['api/multi/pending/remove', 'api/multi/crop/mark']);
    assert.equal(state.markUndo.length, 1, 'the composite action is ONE undo entry');
    assert.equal(state.markUndo[0].kind, 'crop-over-fell');
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.deepEqual(calls.filter(([n]) => n === 'sendCropMark' || n === 'restorePendingFell').map((c) => c.slice(0, 5)),
      [['sendCropMark', 'r1', 'P1', false, true], ['restorePendingFell', 'r1', 'P1', 'Release C1', NO_KEEP]],
      'un-crop, then re-add the pending Fell (default disposition and executor: nothing extra to restore)');

    // Repair 2: the order's felling disposition and executor are read BEFORE the order is removed (the engine drops them with
    // it) from the same economy view the Work Plan buttons use, and Z hands them to restorePendingFell.
    for (const [disposition, dispositionLabel] of [['KeepForUse', 'Keep for Own Use'], ['LeaveAsDeadwood', 'Leave as Deadwood']]) {
      setup(false);
      state.economy = {
        pendingFellDispositions: [{ areaId: 'r1', treeId: 'P1', disposition, dispositionLabel }, { areaId: 'r1', treeId: 'K1', disposition: 'KeepForUse' }],
        pendingOrderExecutors: [{ kind: 'Fell', areaId: 'r1', targetKey: 'P1', executor: 'Landowner' }],
      };
      await main.removeFellThenCrop('r1', 'P1');
      assert.deepEqual({ d: state.markUndo[0].disposition, l: state.markUndo[0].dispositionLabel, e: state.markUndo[0].executor },
        { d: disposition, l: dispositionLabel, e: 'Landowner' }, 'captured before the remove');
      state.economy = { pendingFellDispositions: [], pendingOrderExecutors: [] }; // what the engine reports after the remove
      resetCalls();
      press({ key: 'z' });
      await settle();
      assert.deepEqual(callsOf('restorePendingFell').map((c) => c.slice(1)),
        [['r1', 'P1', 'Release C1', { disposition, dispositionLabel, executor: 'Landowner' }]], disposition + ' is handed to the restore');
    }
    // The engine defaults (Sell & Extract, an explicit Contractor) are recorded as null: nothing to restore.
    setup(false);
    state.economy = {
      pendingFellDispositions: [{ areaId: 'r1', treeId: 'P1', disposition: 'SellAndExtract', dispositionLabel: 'Sell & Extract' }],
      pendingOrderExecutors: [{ kind: 'Fell', areaId: 'r1', targetKey: 'P1', executor: 'Contractor' }],
    };
    await main.removeFellThenCrop('r1', 'P1');
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.deepEqual(callsOf('restorePendingFell').map((c) => c.slice(1)), [['r1', 'P1', 'Release C1', NO_KEEP]]);

    // The plan was approved in between: nothing is undone (never adds to approved work, never half-undoes).
    setup(false);
    await main.removeFellThenCrop('r1', 'P1');
    state.view.approved = { orders: [] };
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.equal(callsOf('sendCropMark').length + callsOf('restorePendingFell').length, 0, 'approved plan: composite undo skipped whole');
    assert.ok(callsOf('announce').some(([, text]) => /Nothing to undo/.test(text)));

    // The engine refused the Crop half: Z still gives back the Fell order the action removed (and sends no un-crop).
    setup(true);
    await main.removeFellThenCrop('r1', 'P1');
    assert.equal(state.markUndo.length, 1);
    assert.equal(state.markUndo[0].cropped, false);
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.equal(callsOf('sendCropMark').length, 0);
    assert.deepEqual(callsOf('restorePendingFell').map((c) => c.slice(1)), [['r1', 'P1', 'Release C1', NO_KEEP]]);

    // The un-crop did not happen (refused): the Fell half is not sent.
    setup(false);
    await main.removeFellThenCrop('r1', 'P1');
    bindings.sendCropMark = async (...args) => { calls.push(['sendCropMark', ...args]); };
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.equal(callsOf('sendCropMark').length, 1);
    assert.equal(callsOf('restorePendingFell').length, 0, 'no re-add while the tree is still a Crop Tree');

    // The order's reason was not in the view: no reason is ever invented, so only the Crop half is recorded (a plain crop mark).
    setup(false, false);
    scene('P1').status = 'PendingFell';
    await main.removeFellThenCrop('r1', 'P1');
    assert.deepEqual(state.markUndo.map((e) => [e.kind, e.treeId, e.on]), [['crop', 'P1', true]]);

    // A later Advance Year puts the composite mark out of reach, like every other mark.
    setup(false);
    await main.removeFellThenCrop('r1', 'P1');
    state.view = { ...state.view, source: { ...state.view.source, ecologicalYear: 5, annualRevision: 5 } };
    resetCalls();
    press({ key: 'z' });
    await settle();
    assert.equal(callsOf('sendCropMark').length + callsOf('restorePendingFell').length, 0, 'never reaches back across time');
    for (const name of ['onAdvance', 'sendAdvance', 'onApprove', 'executeApprovedPlan', 'onSkipReview', 'confirmPendingSkip']) {
      assert.equal(callsOf(name).length, 0, 'Z reached ' + name);
    }
  } finally {
    bindings.run = realRun;
    bindings.sendCropMark = realCrop;
  }
});

check('H06 Shift+R opens the Work Plan, then closes it back to the previous pane with focus on the map', () => {
  freshWoodland();
  press({ key: 'R', shiftKey: true });
  assert.deepEqual(callsOf('showPane').map(([, p]) => p), ['plan']);
  assert.equal(fakeDocument.activeElement, byIdFake('plan-heading'));
  press({ key: 'R', shiftKey: true });
  assert.deepEqual(callsOf('showPane').map(([, p]) => p), ['plan', 'tree']);
  assert.equal(fakeDocument.activeElement, host, 'closing the Work Plan returns focus to the map');
});

check('H07 Q / E (and [ / ]) focus the previous / next rack, wrapping; E never pans', () => {
  freshWoodland();
  press({ key: 'e' });
  press({ key: 'q' });
  press({ key: ']' });
  press({ key: '[' });
  assert.deepEqual(callsOf('probe:showArea').map(([, id]) => id), ['r2', 'r3', 'r2', 'r3']);
  assert.equal(byIdFake('pan-east').clicks, 0, 'E is not pan-east');
});

check('H08 W A S D, arrows and N press the pan pad (W stays a pan key); arrows inside a panel keep their own job', () => {
  freshWoodland();
  press({ key: 'w' });
  press({ key: 'ArrowUp' });
  press({ key: 's' });
  press({ key: 'N', shiftKey: true });
  assert.equal(byIdFake('pan-west').clicks, 2);
  assert.equal(byIdFake('pan-east').clicks, 1);
  assert.equal(byIdFake('pan-north').clicks, 1);
  assert.equal(callsOf('showPane').length, 0, 'W never opens the Work Plan');
  const inPanel = new FakeEl('', 'button');
  inPanel.closestResult = byIdFake('side');
  const event = press({ key: 'ArrowDown' }, inPanel);
  assert.equal(event.defaultPrevented, false);
  assert.equal(byIdFake('pan-east').clicks, 1);
});

checkAsync('H09 G cycles off -> Crop -> Habitat -> off through the Overlays switches, one ring kind at a time', async () => {
  freshWoodland();
  const seen = [];
  for (let i = 0; i < 4; i += 1) {
    press({ key: 'g' });
    await new Promise((resolve) => setImmediate(resolve));
    seen.push((state.candidateFilter.crop ? 'C' : '-') + (state.candidateFilter.habitat ? 'H' : '-'));
  }
  assert.deepEqual(seen, ['C-', '-H', '--', 'C-']);
  freshWoodland();
  state.candidateFilter = { crop: true, habitat: true };
  press({ key: 'g' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual({ ...state.candidateFilter }, { crop: false, habitat: true });
});

check('H10 X presses the stand view\'s crown see-through button (display only); unavailable without the 2.5D view', () => {
  freshWoodland();
  press({ key: 'x' });
  assert.equal(byIdFake('view25d-crown-opacity').clicks, 1);
  main.__setStandView(false);
  press({ key: 'X', shiftKey: true });
  assert.equal(byIdFake('view25d-crown-opacity').clicks, 1);
  assert.ok(callsOf('announce').some(([, text]) => /not available/.test(text)));
  main.__setStandView(true);
});

check('H11 Esc keeps its ladder: an open dialog takes it (no page change); otherwise the selection closes', () => {
  freshWoodland();
  byIdFake('consent-dialog').showModal();
  press({ key: 'Escape' });
  assert.deepEqual(state.selected, { r1: 'C1' }, 'Esc with a dialog open does not touch the page (the dialog cancels itself)');
  byIdFake('consent-dialog').close();
  byIdFake('opening-veil').hidden = false;
  press({ key: 'Escape' });
  assert.deepEqual(state.selected, { r1: 'C1' }, 'Esc during loading does not touch the page');
  byIdFake('opening-veil').hidden = true;
  press({ key: 'Escape' });
  assert.deepEqual(state.selected, {}, 'Esc closes the selection when nothing is above it');
  assert.equal(callsOf('onAdvance').length + callsOf('sendAdvance').length, 0);
});

check('H12 every key of the map is inert while typing (input, textarea, select, contenteditable), with a dialog open, with Ctrl / Meta / Alt, or under the Starting Menu', () => {
  const keys = [{ key: '1', code: 'Digit1' }, { key: '!', code: 'Digit1', shiftKey: true }, { key: ' ' }, { key: 'c' }, { key: 'h' }, { key: 'z' },
    { key: 'r' }, { key: 'q' }, { key: 'e' }, { key: 'g' }, { key: 'x' }, { key: 'w' }, { key: 'ArrowUp' }, { key: 'n' }, { key: 'm' }, { key: 't' },
    { key: '[' }, { key: ']' }];
  const typing = ['input', 'textarea', 'select'].map((tag) => new FakeEl('', tag));
  const editable = new FakeEl('', 'div');
  editable.isContentEditable = true;
  const contexts = [
    ...[...typing, editable].map((target) => ({ name: 'typing in ' + (target.isContentEditable ? 'contenteditable' : target.localName), target })),
    { name: 'skip dialog open', before: () => byIdFake('skip-dialog').showModal() },
    { name: 'execute dialog open', before: () => byIdFake('execute-dialog').showModal() },
    { name: 'Ctrl', init: { ctrlKey: true } }, { name: 'Meta', init: { metaKey: true } }, { name: 'Alt', init: { altKey: true } },
    { name: 'Starting Menu', before: () => { byIdFake('start-menu').hidden = false; } },
  ];
  for (const ctx of contexts) {
    for (const key of keys) {
      freshWoodland();
      state.drafts = { r1: { ref: 'C1', ids: ['K1'] } };
      if (ctx.before) ctx.before();
      const event = press({ ...key, ...(ctx.init || {}) }, ctx.target || fakeDocument.activeElement);
      const acted = calls.filter(([n]) => n !== 'probe:renderAll');
      const clicked = ['pan-west', 'pan-north', 'view25d-crown-opacity'].some((id) => byIdFake(id).clicks > 0);
      assert.ok(acted.length === 0 && !clicked && !event.defaultPrevented, ctx.name + ' + ' + JSON.stringify(key) + ' acted: ' + JSON.stringify(acted));
    }
  }
});

check('H12b + / - press the zoom pad buttons once; inert while typing, with Ctrl / Meta / Alt, with a dialog open or with the button disabled', () => {
  freshWoodland();
  assert.ok(press({ key: '+', code: 'Equal', shiftKey: true }).defaultPrevented);
  press({ key: '=', code: 'Equal' });
  press({ key: '+', code: 'NumpadAdd' });
  press({ key: '-', code: 'Minus' });
  press({ key: '-', code: 'NumpadSubtract' });
  assert.equal(byIdFake('zoom-in').clicks, 3);
  assert.equal(byIdFake('zoom-out').clicks, 2);
  const typing = [...['input', 'textarea', 'select'].map((tag) => new FakeEl('', tag)), Object.assign(new FakeEl('', 'div'), { isContentEditable: true })];
  for (const target of typing) {
    freshWoodland();
    const plus = press({ key: '+', code: 'Equal', shiftKey: true }, target);
    const minus = press({ key: '-', code: 'Minus' }, target);
    assert.ok(!plus.defaultPrevented && !minus.defaultPrevented, 'typing keeps + / - for the field');
    assert.equal(byIdFake('zoom-in').clicks + byIdFake('zoom-out').clicks, 0, 'no zoom while typing in ' + target.localName);
  }
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
    freshWoodland();
    assert.equal(press({ key: '=', code: 'Equal', [mod]: true }).defaultPrevented, false);
    press({ key: '-', code: 'Minus', [mod]: true });
    assert.equal(byIdFake('zoom-in').clicks + byIdFake('zoom-out').clicks, 0, mod + ' + / - stays the browser\'s zoom');
  }
  freshWoodland();
  byIdFake('skip-dialog').showModal();
  press({ key: '+', code: 'Equal', shiftKey: true });
  assert.equal(byIdFake('zoom-in').clicks, 0, 'no zoom with a dialog open');
  byIdFake('skip-dialog').close();
  byIdFake('zoom-in').disabled = true;
  press({ key: '+', code: 'Equal', shiftKey: true });
  assert.equal(byIdFake('zoom-in').clicks, 0, 'a disabled zoom button (fully zoomed in) also stops the key');
  assert.match(srcOf('main.js'), /zoom\(shortcut, event\) \{\n\s*event\.preventDefault\(\);\n\s*const button = byId\(shortcut\.step > 0 \? 'zoom-in' : 'zoom-out'\);/);
});

check('H13 a held (auto-repeated) Enter or Space on any time control is dropped, so it can never advance or skip by repeat', () => {
  for (const id of ['advance', 'advance-menu-year', 'skip-review', 'skip-cycles-2', 'skip-cycles-3', 'consent-advance', 'consent-execute', 'skip-confirm']) {
    for (const key of ['Enter', ' ']) {
      freshWoodland();
      const target = byIdFake(id);
      const repeated = press({ key, repeat: true }, target);
      assert.ok(repeated.defaultPrevented, id + ' repeat ' + JSON.stringify(key) + ' must be cancelled');
      const first = press({ key, repeat: false }, target);
      assert.equal(first.defaultPrevented, false, 'a deliberate first press still reaches the button (' + id + ')');
    }
  }
  freshWoodland();
  const repeatOnMenuToggle = press({ key: 'Enter', repeat: true }, byIdFake('advance-more'));
  assert.equal(repeatOnMenuToggle.defaultPrevented, false, 'the menu toggle itself is not a time control');
});

check('Space cannot submit unseen, unchecked or mismatched ticks', () => {
  for (const alter of [
    tick => { tick.getClientRects = () => []; },
    tick => { Object.defineProperty(tick, 'checked', { value: false }); },
    tick => { tick.dataset.draft = 'K3'; },
    tick => { tick.disabled = true; },
  ]) {
    freshWoodland();
    state.drafts.r1 = { ref: 'C1', ids: ['K1', 'K2'] };
    alter(byIdFake('competition-content').querySelectorAll('input[data-draft]')[1]);
    press({ key: ' ' });
    assert.equal(callsOf('onAdd').length, 0, 'one stale tick blocks the whole submission');
  }
});

check('F01 Spacebar queues the ticked rivals with focus kept on the map, so Tab keeps cycling (no extra click)', () => {
  freshWoodland();
  state.drafts = { r1: { ref: 'C1', ids: ['K1', 'K2'] } };
  // The player clicked the map: focus is on the canvas inside the stand host, with Tab cycling armed.
  assert.ok(host.contains(fakeDocument.activeElement));
  assert.equal(main.__mapPressFocus(), host);
  const before = fakeDocument.activeElement;
  const space = press({ key: ' ' });
  assert.ok(space.defaultPrevented);
  assert.deepEqual(callsOf('onAdd').map((c) => c.slice(1)), [[null, { keepFocus: true }]]);
  assert.equal(fakeDocument.activeElement, before, 'focus stays on the map');
  const held = press({ key: ' ', repeat: true });
  assert.ok(held.defaultPrevented);
  assert.equal(callsOf('onAdd').length, 1, 'a held Space never queues twice');
  const tab = keyOn(fakeDocument.activeElement, { key: 'Tab' });
  const { env, cycle } = main.tabKeyContext(tab);
  assert.equal(env.mapFocusFromPress, true);
  assert.ok(cycle.entries.length > 0);
  assert.equal(shouldHandleTab(env), true, 'the next Tab still cycles trees');
});

check('F02 after Advance Year focus is on the map (never the button): a following Space or Enter cannot advance again', () => {
  freshWoodland();
  const advance = byIdFake('advance');
  advance.focus();
  assert.equal(fakeDocument.activeElement, advance);
  // What the Advance Year click handler and every completed time step do (hooks.focusMapAfterTimeStep):
  assert.equal(main.focusMapViewport(), true);
  assert.equal(fakeDocument.activeElement, host);
  assert.equal(main.__mapPressFocus(), host, 'Tab cycling is armed as after a click on the map');
  for (const init of [{ key: ' ' }, { key: 'Enter' }, { key: ' ' }, { key: 'Enter' }]) press(init);
  assert.equal(callsOf('onAdvance').length + callsOf('sendAdvance').length + callsOf('onSkipReview').length, 0);
  assert.notEqual(fakeDocument.activeElement, advance);
  const { env } = main.tabKeyContext(keyOn(host, { key: 'Tab' }));
  assert.equal(shouldHandleTab(env), true, 'Tab cycles candidates straight after the advance');
  // Without the 2.5D stand (no WebGL2) the hidden map heading takes focus: still never a time button.
  advance.focus();
  main.__setStandView(false);
  assert.equal(main.focusMapViewport(), false);
  assert.equal(fakeDocument.activeElement, byIdFake('map-heading'));
  main.__setStandView(true);
});

// ---- commands.js: sendAdvance hands focus to the map after the year has advanced ------------------------------------------
checkAsync('F03 sendAdvance focuses the map after a committed year (run() then keeps that focus)', async () => {
  const commandsUrl = new URL('commands.js?advance', multiUrl);
  const order = [];
  const stubs = new Map([['./api.js', ['run', 'announce']], ['./panels/work-plan.js', ['showPane']]]);
  const saved = { run: bindings.run, announce: bindings.announce, showPane: bindings.showPane };
  bindings.run = async (path, body, what, onCommitted, focusAfter) => {
    order.push(['run', path, focusAfter]);
    onCommitted({ view: { annualHistory: [{ yearBefore: 4, yearAfter: 5 }] } });
  };
  bindings.announce = (text) => order.push(['announce', text]);
  bindings.showPane = (name) => order.push(['showPane', name]);
  const loader = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = context.parentURL === commandsUrl.href && stubs.has(specifier) && stubFor(stubs, commandsUrl, specifier);
      return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
    },
  });
  let commands;
  try { commands = await import(commandsUrl.href); } finally { loader.deregister(); }
  const savedHooks = { renderAll: hooks.renderAll, focus: hooks.focusMapAfterTimeStep };
  try {
    freshWoodland();
    hooks.renderAll = () => {};
    hooks.focusMapAfterTimeStep = () => order.push(['focusMap']);
    commands.sendAdvance(false);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(order.map(([n]) => n), ['run', 'announce', 'showPane', 'focusMap']);
    assert.equal(order[0][1], 'api/multi/year/advance');
  } finally {
    Object.assign(bindings, saved);
    hooks.renderAll = savedHooks.renderAll;
    hooks.focusMapAfterTimeStep = savedHooks.focus;
  }
});

// ---- commands.js: Z's restorePendingFell puts the order back WITH its felling disposition and executor (Repair 2) -----------
checkAsync('H05c restorePendingFell re-adds the pending Fell, then restores KeepForUse / LeaveAsDeadwood and a set executor; defaults send nothing extra; refusals are announced', async () => {
  const commandsUrl = new URL('commands.js?restore', multiUrl);
  const stubs = new Map([['./api.js', ['run', 'announce']]]);
  const saved = { run: bindings.run, announce: bindings.announce };
  // A tiny engine with the real defaults: a re-added order starts at SellAndExtract / Contractor (FellingDisposition.cs,
  // WithoutPendingExecutor). Each command commits (onCommitted) unless its path is listed in `refuse`.
  let engine;
  const sent = [];
  const said = [];
  const freshEngine = (refuse = []) => {
    engine = { pending: new Set(), disposition: new Map(), executor: new Map(), refuse: new Set(refuse) };
    sent.length = 0;
    said.length = 0;
  };
  bindings.run = async (path, body, what, onCommitted) => {
    sent.push([path, body]);
    if (engine.refuse.has(path)) return;
    const key = body.areaId + '/' + (body.treeId || body.targetKey);
    if (path === 'api/multi/pending/add') engine.pending.add(key);
    else if (path === 'api/multi/economy/disposition') { if (!engine.pending.has(key)) return; engine.disposition.set(key, body.disposition); }
    else if (path === 'api/multi/economy/executor') { if (!engine.pending.has(key)) return; engine.executor.set(key, body.executor); }
    if (onCommitted) onCommitted({});
  };
  bindings.announce = (text) => said.push(text);
  const loader = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = context.parentURL === commandsUrl.href && stubs.has(specifier) && stubFor(stubs, commandsUrl, specifier);
      return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
    },
  });
  let commands;
  try { commands = await import(commandsUrl.href); } finally { loader.deregister(); }
  const dispositionOf = (key) => engine.disposition.get(key) || 'SellAndExtract';
  const executorOf = (key) => engine.executor.get(key) || 'Contractor';
  try {
    freshWoodland();
    // Keep for Own Use and Leave as Deadwood come back intact (not silently flipped to Sell & Extract).
    for (const [disposition, dispositionLabel] of [['KeepForUse', 'Keep for Own Use'], ['LeaveAsDeadwood', 'Leave as Deadwood']]) {
      freshEngine();
      await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition, dispositionLabel, executor: null });
      assert.deepEqual(sent.map(([path]) => path), ['api/multi/pending/add', 'api/multi/economy/disposition'], 'order first, then its disposition');
      assert.deepEqual(sent[0][1].reason, 'Release C1');
      assert.deepEqual({ ...sent[1][1], fence: undefined }, { fence: undefined, areaId: 'r1', treeId: 'P1', disposition });
      assert.equal(dispositionOf('r1/P1'), disposition, disposition + ' survives the undo');
      assert.equal(said.length, 1);
      assert.match(said[0], new RegExp('^Undone: .* is back in the Fell Plan as a pending order with its felling disposition \\(' + dispositionLabel + '\\)\\. Nothing has been cut\\.$'));
    }
    // A set executor is restored too, with the same order key the Work Plan uses (kind Fell, targetKey = tree id).
    freshEngine();
    await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: 'Landowner' });
    assert.deepEqual(sent.map(([path]) => path), ['api/multi/pending/add', 'api/multi/economy/disposition', 'api/multi/economy/executor']);
    assert.deepEqual({ ...sent[2][1], fence: undefined }, { fence: undefined, kind: 'Fell', areaId: 'r1', targetKey: 'P1', executor: 'Landowner' });
    assert.equal(executorOf('r1/P1'), 'Landowner');
    assert.equal(dispositionOf('r1/P1'), 'KeepForUse');
    // The engine defaults (or no captured values) send no disposition and no executor call at all.
    for (const keep of [undefined, { disposition: null, dispositionLabel: null, executor: null },
      { disposition: 'SellAndExtract', dispositionLabel: 'Sell & Extract', executor: 'Contractor' }]) {
      freshEngine();
      await commands.restorePendingFell('r1', 'P1', 'Release C1', keep);
      assert.deepEqual(sent.map(([path]) => path), ['api/multi/pending/add'], 'default: nothing to restore');
      assert.equal(said.length, 1);
      assert.match(said[0], /^Undone: .* is back in the Fell Plan as a pending order\. Nothing has been cut\.$/);
    }
    // The re-add is refused: nothing else is sent and nothing is claimed (run() shows the refusal).
    freshEngine(['api/multi/pending/add']);
    await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: null });
    assert.deepEqual(sent.map(([path]) => path), ['api/multi/pending/add']);
    assert.equal(said.length, 0);
    // The disposition restore is refused: the order is back, but the player is told the disposition was NOT put back.
    freshEngine(['api/multi/economy/disposition']);
    await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition: 'LeaveAsDeadwood', dispositionLabel: 'Leave as Deadwood', executor: null });
    assert.equal(dispositionOf('r1/P1'), 'SellAndExtract');
    assert.equal(said.length, 1);
    assert.ok(!/^Undone:/.test(said[0]), 'never reported as a complete undo');
    assert.match(said[0], /^Partly undone: .* is back in the Fell Plan as a pending order, but the page could not put back its felling disposition \(Leave as Deadwood\)\. Check it in the Work Plan\./);
    // The executor restore is refused (the engine refuses Fell -> Landowner): the restored disposition and the missing executor are both named.
    freshEngine(['api/multi/economy/executor']);
    await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: 'Landowner' });
    assert.match(said[0], /^Partly undone: .* with its felling disposition \(Keep for Own Use\), but the page could not put back its executor \(Landowner\)\./);
    // A command whose outcome is unconfirmed locks the page: no further restore is sent and the undo is not claimed.
    freshEngine();
    const lockingRun = bindings.run;
    bindings.run = async (path, body, what, onCommitted) => {
      if (path === 'api/multi/economy/disposition') { sent.push([path, body]); state.lock = { reason: 'unconfirmed' }; return; }
      return lockingRun(path, body, what, onCommitted);
    };
    await commands.restorePendingFell('r1', 'P1', 'Release C1', { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: 'Landowner' });
    bindings.run = lockingRun;
    assert.deepEqual(sent.map(([path]) => path), ['api/multi/pending/add', 'api/multi/economy/disposition'], 'nothing more is sent once locked');
    assert.match(said[0], /^Partly undone: .*could not put back its felling disposition \(Keep for Own Use\) and its executor \(Landowner\)\./);
    state.lock = null;
  } finally {
    Object.assign(bindings, saved);
    state.lock = null;
  }
});

// ---- panels/fell-draft.js: the Spacebar add keeps focus; every add is recorded for Z ----------------------------------------
checkAsync('F04 addSequence with keepFocus leaves focus on the map; without it focus moves to Add as before; both record the add for Z', async () => {
  const draftUrl = new URL('panels/fell-draft.js?space', multiUrl);
  const stubs = new Map([['../api.js', ['call', 'announce', 'applyPayload', 'refreshMultiStandFrame', 'lockCommands']]]);
  const saved = { ...bindings };
  Object.assign(bindings, {
    call: async (path, body) => ({ kind: 'ok', payload: { view: null, treeId: body.treeId } }),
    applyPayload: () => true,
    lockCommands: record('lockCommands'),
  });
  const loader = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = context.parentURL === draftUrl.href && stubs.has(specifier) && stubFor(stubs, draftUrl, specifier);
      return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
    },
  });
  let draft;
  try { draft = await import(draftUrl.href); } finally { loader.deregister(); }
  const savedHooks = { renderAll: hooks.renderAll, refreshReviewPreview: hooks.refreshReviewPreview };
  try {
    hooks.renderAll = () => {};
    hooks.refreshReviewPreview = () => {};
    for (const keepFocus of [true, false]) {
      freshWoodland();
      state.competitionTarget = null;
      const add = byIdFake('add-button');
      add.focusCalls = 0;
      await draft.addSequence('r1', 'C1', ['K1', 'K2'], 'release', 'competitors', { keepFocus });
      if (keepFocus) {
        assert.equal(add.focusCalls, 0);
        assert.ok(host.contains(fakeDocument.activeElement), 'Space path: focus stays on the map');
      } else {
        assert.equal(fakeDocument.activeElement, add, 'mouse / form path unchanged: focus goes to Add');
      }
      const entry = popMarkUndo();
      assert.deepEqual({ kind: entry.kind, treeIds: entry.treeIds }, { kind: 'fell', treeIds: ['K1', 'K2'] });
    }
  } finally {
    Object.assign(bindings, saved);
    Object.assign(hooks, savedHooks);
  }
});

// ---- panels/time-history.js: Skip to Review and Skip N cycles ask first, on Cancel -----------------------------------------
checkAsync('S01 Skip to Review opens a confirmation on Cancel and sends nothing; Cancel / Esc send nothing; confirm sends one skip', async () => {
  const historyUrl = new URL('panels/time-history.js?skip', multiUrl);
  const stubs = new Map([
    ['../api.js', ['call', 'announce', 'showAlert', 'clearAlert', 'refusedByLock', 'applyPayload', 'refreshMultiStandFrame', 'lockCommands', 'showRefusal',
      'showGuardRefusal', 'showBudgetExceeded', 'showLockAlert']],
    ['../dialogs/saves.js', ['jsonCall', 'noticeOf']],
    ['./work-plan.js', ['showPane']],
  ]);
  const saved = { ...bindings };
  const sent = [];
  let preview = { suggestedTargetYear: 8, reviewYears: 4, currentYear: 4, eligible: true, stopReason: null, suggestedGapYears: 4 };
  Object.assign(bindings, {
    call: async (path, body) => { sent.push([path, body]); return { kind: 'guard', status: 400, error: { code: 'X', message: 'test' } }; },
    jsonCall: async () => ({ kind: 'ok', payload: preview }),
    noticeOf: () => ({ code: 'X', message: 'x' }),
    clearAlert: () => {}, applyPayload: () => true, lockCommands: record('lockCommands'), showRefusal: record('showRefusal'),
    showGuardRefusal: record('showGuardRefusal'), showBudgetExceeded: record('showBudgetExceeded'), showLockAlert: record('showLockAlert'),
  });
  const loader = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = context.parentURL === historyUrl.href && stubs.has(specifier) && stubFor(stubs, historyUrl, specifier);
      return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
    },
  });
  let history;
  try { history = await import(historyUrl.href); } finally { loader.deregister(); }
  const dialog = byIdFake('skip-dialog');
  const savedFocus = hooks.focusMapAfterTimeStep;
  try {
    hooks.focusMapAfterTimeStep = () => main.focusMapViewport();
    // Open, then Cancel.
    freshWoodland();
    await history.onSkipReview();
    assert.equal(dialog.open, true, 'Skip to Review asks first');
    assert.equal(fakeDocument.activeElement, byIdFake('skip-cancel'), 'the confirmation opens on Cancel');
    assert.match(byIdFake('skip-title').textContent, /Skip to Review: Year 4 → Year 8 \(4 years\)/);
    assert.equal(byIdFake('skip-confirm').textContent, 'Skip 4 years');
    assert.equal(sent.length, 0, 'nothing is sent by the first click');
    assert.equal(state.busy, false);
    history.cancelPendingSkip();
    assert.equal(dialog.open, false);
    assert.equal(state.skipPending, null);
    assert.equal(sent.length, 0, 'Cancel sends nothing');
    // Open, then Esc (the native cancel event closes the dialog; main.js wires it to cancelPendingSkip).
    await history.onSkipReview();
    assert.equal(dialog.open, true);
    history.cancelPendingSkip();
    dialog.close();
    assert.equal(sent.length, 0, 'Esc sends nothing');
    history.confirmPendingSkip();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(sent.length, 0, 'a confirm after a cancel finds no pending skip');
    // Open, then confirm: one skip to the year that was shown, with focus handed to the map.
    await history.onSkipReview();
    history.confirmPendingSkip();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(sent.map(([path, body]) => [path, body.targetYear]), [['api/multi/year/skip', 8]]);
    assert.equal(fakeDocument.activeElement, host);
    // The woodland moved on after the dialog opened: nothing is sent.
    sent.length = 0;
    await history.onSkipReview();
    state.view = { ...state.view, source: { ...state.view.source, ecologicalYear: 5 } };
    history.confirmPendingSkip();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(sent.length, 0, 'a stale confirmation never sends');
    // Skip N cycles uses the same dialog, also opening on Cancel.
    freshWoodland();
    state.view.source.ecologicalYear = 24;
    preview = { ...preview, currentYear: 24, suggestedTargetYear: 28, cycleSkips: [{ cycles: 3, years: 12, targetYear: 36 }] };
    await history.onSkipCycles(3);
    assert.equal(dialog.open, true);
    assert.equal(fakeDocument.activeElement, byIdFake('skip-cancel'));
    assert.match(byIdFake('skip-title').textContent, /Skip 3 cycles to Year 36 — 12 years/);
    assert.equal(sent.length, 0);
    history.cancelPendingSkip();
    assert.equal(sent.length, 0);
  } finally {
    Object.assign(bindings, saved);
    hooks.focusMapAfterTimeStep = savedFocus;
  }
});

check('I01 Inspect Stand open: 1-5 tick through the inspection key path, a Preview Fell rank-toggle intent ticks the same way, filters off still feed it', () => {
  freshWoodland();
  main.__setCropInspection({ treeId: 'C1', inerted: [] });
  try {
    for (const key of ['1', '3']) assert.ok(press({ key, code: 'Digit' + key }).defaultPrevented, key + ' ticks while the inspection is open');
    // Shift + T inside the inspection: the stand view's capture-phase window listener takes it (Hover / Ranked tags) and stops it before
    // the page sees it. This harness has no stand view, so only that source contract is checked here.
    const adapterSrc = srcOf('map/view25d/adapter.js');
    assert.match(adapterSrc, /if \(inspectStandKeyAction\(event, typing\) === 'toggle-tags'\) \{\n\s*event\.preventDefault\(\);\n\s*event\.stopPropagation\(\);/);
    assert.match(adapterSrc, /window\.addEventListener\('keydown', onKeyDown, true\);/);
    // The intent the stand view's Preview Fell click emits (inspect-stand-clarity: the click on a drawn rival crown).
    main.handleMapIntent({ kind: 'rank-toggle', areaId: 'r1', treeId: 'K2', rank: 2, pressed: false, disabled: false });
    assert.deepEqual(callsOf('toggleDraft').map(([, id, on]) => [id, on]), [['K1', true], ['K3', true], ['K2', true]]);
    assert.equal(callsOf('setLens').length + callsOf('onAdvance').length + callsOf('sendAdvance').length + callsOf('run').length, 0,
      'no lens switch, no time step, no command');
    // Candidate filters off: the stand view's halos stay empty, while the inspection gets each rack's cached engine candidates.
    state.candidates = { key: store.rootKey(), crop: [{ areaId: 'r1', treeId: 'P1' }, { areaId: 'r2', treeId: 'X9' }], habitat: [{ areaId: 'r1', treeId: 'K5' }] };
    assert.deepEqual(main.candidateHaloLists(), { crop: [], habitat: [] }, 'normal stand view unchanged with the filters off');
    assert.deepEqual(JSON.parse(JSON.stringify(main.inspectCandidatesIn('r1'))), { crop: [{ areaId: 'r1', treeId: 'P1' }], habitat: [{ areaId: 'r1', treeId: 'K5' }] });
    assert.deepEqual(JSON.parse(JSON.stringify(main.inspectCandidatesIn('r3'))), { crop: [], habitat: [] });
  } finally {
    main.__setCropInspection(null);
    state.candidates = null;
  }
});

check('I02 Inspect Stand floor light: each rack carries the engine light cells whatever the page overlay; the painted overlay is unchanged', () => {
  freshWoodland();
  const savedStage4 = state.stage4;
  const savedOverlay = state.overlay;
  const savedScenes = state.scenes;
  const square = (x, z) => [{ xm: x, zm: z }, { xm: x + 2.5, zm: z }, { xm: x + 2.5, zm: z + 2.5 }, { xm: x, zm: z + 2.5 }];
  const ground = [[0, 0, 0.8], [1, 0, 0.3], [2, 0, 0]].map(([column, row, lightIndex]) => ({ column, row, lightIndex, polygon: square(column * 2.5, 0),
    centreU: 0, centreV: 0, centreXM: column * 2.5 + 1.25, centreZM: 1.25, elevationM: 0 }));
  state.stage4 = { areas: [{ areaId: 'r1', ground, trees: [], canopy: { fallenDeadwood: [] } }] };
  state.scenes = { r1: [] };
  const area = { areaId: 'r1', trees: [], extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: square(0, 0), areaM2Exact: 1600, areaHa: 0.16, stand: { livingCount: 0 } };
  const ctx = { dl: null, pendingPlantingsList: [], approvedPlantingsList: [], moistureSite: null };
  try {
    state.overlay = 'off';
    const off = main.buildAreaFrame(area, ctx);
    assert.deepEqual(off.overlayCells, [], 'overlay off: the stand view still paints nothing');
    // Light index 0 gets no paint from the page's light ramp, so it is left out exactly as the Light overlay leaves it out.
    assert.deepEqual(off.inspectLightCells.map((c) => [c.column, c.lightIndex]), [[0, 0.8], [1, 0.3]], 'the inspection gets the engine cells');
    assert.ok(off.inspectLightCells.every((c) => typeof c.colour === 'string' && Number(c.opacity) > 0 && c.polygon.length === 4));
    state.overlay = 'light';
    const lit = main.buildAreaFrame(area, ctx);
    assert.deepEqual(JSON.parse(JSON.stringify(lit.inspectLightCells)), JSON.parse(JSON.stringify(off.inspectLightCells)), 'same cells as with the overlay off');
    assert.deepEqual(JSON.parse(JSON.stringify(lit.overlayCells)), JSON.parse(JSON.stringify(off.inspectLightCells)), 'and exactly the Light overlay\'s own cells');
    state.overlay = 'undergrowth';
    assert.equal(main.buildAreaFrame(area, ctx).inspectLightCells.length, 2, 'another overlay shown: still the light cells');
  } finally {
    state.stage4 = savedStage4;
    state.overlay = savedOverlay;
    state.scenes = savedScenes;
  }
});

// ---- Wave 2 (2026-12-11): Stand Inspection is a camera state; I / middle click open it; panels stay live -------------------
// The real main.js key dispatch runs; the renderer is the recording stub above (openCropInspection etc.).
const announced = () => callsOf('announce').map(([, text]) => String(text));
function readyInspectionTrees() {
  for (const area of state.view.areas) {
    Object.assign(area, { polygon: [], extent: { minXM: 0, minZM: 0, sideM: 40 }, stand: { livingCount: area.trees.length } });
    for (const tree of area.trees) {
      const item = state.scenes[area.areaId]?.find((entry) => entry.treeId === tree.treeId);
      Object.assign(tree, { heightM: 18, xm: 10 });
      Object.assign(item, { heightM: 18, radiusM: 2.2, xM: 10, zM: tree.zm });
    }
  }
}

// Playtest fixes 2026-12-17: Stand Inspection is hidden for this build (store.js STAND_INSPECTION_ENABLED). The checks that
// open an inspection run only while it is enabled; while it is hidden they print SKIP and W2-K00 checks that it stays shut.
const inspectionOn = store.STAND_INSPECTION_ENABLED === true;
const inspectionCheck = (name, body) => (inspectionOn ? check(name, body) : console.log('SKIP ' + name + ' (Stand Inspection hidden for this build)'));
const inspectionCheckAsync = (name, body) => (inspectionOn ? checkAsync(name, body) : console.log('SKIP ' + name + ' (Stand Inspection hidden for this build)'));
if (!inspectionOn) {
  checkAsync('W2-K00 Stand Inspection hidden for this build: I and a middle click do nothing; the ? card has no I or Middle-click row', async () => {
    const rows = new Map(SHORTCUTS);
    assert.ok(!rows.has('I') && !rows.has('Middle-click'));
    assert.ok(![...rows.values()].some((text) => /Stand Inspection/.test(text)));
    freshWoodland();
    readyInspectionTrees();
    state.selected = { r1: 'K1' };
    assert.equal(press({ key: 'i', code: 'KeyI' }).defaultPrevented, false, 'I is left alone');
    await main.handleInspectTreeRequest({ areaId: 'r1', treeId: 'K3' });
    assert.equal(callsOf('openCropInspection').length, 0, 'no inspection opens');
    assert.equal(state.selected.r1, 'K1', 'a middle click does not even select');
  });
}

inspectionCheck('W2-K01 I is the Stand Inspection key: no Ctrl / Meta / Alt chord; the ? card lists I and Middle-click; the right-click row is unchanged', () => {
  assert.deepEqual({ ...shortcutAction({ key: 'i', code: 'KeyI' }) }, { action: 'inspect' });
  assert.deepEqual({ ...shortcutAction({ key: 'I', code: 'KeyI', shiftKey: true }) }, { action: 'inspect' });
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(shortcutAction({ key: 'i', code: 'KeyI', [mod]: true }), null, mod);
  const rows = new Map(SHORTCUTS);
  assert.match(rows.get('I'), /Stand Inspection/);
  assert.match(rows.get('Middle-click'), /Stand Inspection/);
  assert.match(rows.get('Right-click'), /^Right-clicking anywhere on the map toggles a mark on the currently selected tree/);
  assert.match(rows.get('Middle-click'), /Middle-click again to close it, like I/);
  assert.match(rows.get('I'), /keeps your viewing angle/);
});

inspectionCheck('W2-K02 I opens inspection on an unmarked living tree and refuses an empty selection or a stump', () => {
  freshWoodland();
  state.selected = {};
  assert.ok(press({ key: 'i', code: 'KeyI' }).defaultPrevented);
  assert.ok(announced().some((t) => /Select a living tree/.test(t)));
  freshWoodland();
  readyInspectionTrees();
  state.selected = { r1: 'K1' };
  press({ key: 'i', code: 'KeyI' });
  assert.equal(callsOf('openCropInspection')[0][1].model.crop.treeId, 'K1');
  freshWoodland();
  readyInspectionTrees();
  state.selected = { r1: 'K1' };
  state.view.areas[0].trees[1].isLiving = false;
  state.scenes.r1[1].status = 'Felled';
  press({ key: 'i', code: 'KeyI' });
  assert.equal(callsOf('openCropInspection').length, 0);
});

check('W2-K03 I is ignored while typing in a field, with a dialog open, with a chord, and repeats are dropped', () => {
  freshWoodland();
  readyInspectionTrees();
  for (const tag of ['input', 'textarea', 'select']) {
    const field = new FakeEl('', tag);
    assert.ok(!press({ key: 'i', code: 'KeyI' }, field).defaultPrevented, tag);
  }
  const editable = new FakeEl('', 'div');
  editable.isContentEditable = true;
  assert.ok(!press({ key: 'i', code: 'KeyI' }, editable).defaultPrevented, 'contenteditable');
  byIdFake('shortcuts-dialog').showModal();
  assert.ok(!press({ key: 'i', code: 'KeyI' }).defaultPrevented, 'an open dialog blocks the key');
  byIdFake('shortcuts-dialog').close();
  assert.ok(!press({ key: 'i', code: 'KeyI', ctrlKey: true }).defaultPrevented, 'Ctrl+I stays the browser\'s');
  press({ key: 'i', code: 'KeyI', repeat: true });
  assert.equal(callsOf('openCropInspection').length + callsOf('announce').length, 0, 'nothing ran for any of them');
});

check('W2-K04 the open inspection is not a lock: number ticks, Shift+R, Space and Tab reach the page; nothing is made inert', () => {
  freshWoodland();
  main.__setCropInspection({ areaId: 'r1', treeId: 'C1' });
  try {
    assert.ok(press({ key: '2', code: 'Digit2' }).defaultPrevented);
    assert.deepEqual(callsOf('toggleDraft').map(([, id]) => id), ['K2'], '2 ticks competitor 2 inside the inspection');
    press({ key: 'R', code: 'KeyR', shiftKey: true });
    assert.equal(callsOf('closeCropInspection').length, 0, 'Shift+R does not end the inspection');
    const mainSrc = srcOf('main.js');
    assert.ok(!/setAttribute\('inert'/.test(mainSrc) && !/setSurroundingsInert|inertTargetsExcept|inspectionFocusOrder|onCropInspectionKey/.test(mainSrc),
      'no inert surroundings and no inspection focus trap remain in main.js');
  } finally {
    main.__setCropInspection(null);
  }
});

check('W2-K05 Esc ends the inspection with one press and no glide (immediate close); an open menu closes first', () => {
  freshWoodland();
  main.__setCropInspection({ areaId: 'r1', treeId: 'C1' });
  byIdFake('overlays-panel').hidden = false;
  assert.ok(press({ key: 'Escape', code: 'Escape' }).defaultPrevented);
  assert.equal(callsOf('closeCropInspection').length, 0, 'the first Esc closes the open Overlays card');
  assert.equal(byIdFake('overlays-panel').hidden, true);
  press({ key: 'Escape', code: 'Escape' });
  assert.deepEqual(callsOf('closeCropInspection').map(([, o]) => o && o.immediate), [true], 'one immediate close');
  assert.equal(main.__cropInspection(), null, 'the page is free at once, before any renderer callback');
  assert.equal(state.standInspection.open, false);
  press({ key: 'Escape', code: 'Escape' });
  assert.equal(callsOf('closeCropInspection').length, 1, 'a further Esc goes to the layers below');
});

check('W2-K06 arrow keys orbit the open inspection (not the pan pad) unless the focused control uses them; + / - press the zoom buttons', () => {
  freshWoodland();
  main.__setCropInspection({ areaId: 'r1', treeId: 'C1' });
  try {
    assert.ok(press({ key: 'ArrowLeft', code: 'ArrowLeft' }).defaultPrevented);
    assert.deepEqual(callsOf('stepCropInspectionCamera').map(([, k]) => k), ['ArrowLeft']);
    assert.equal(byIdFake('pan-south').clicks, 0, 'the pan pad is not pressed');
    const inPanel = new FakeEl('', 'button');
    inPanel.closestResult = byIdFake('side');
    press({ key: 'ArrowRight', code: 'ArrowRight' }, inPanel);
    assert.equal(callsOf('stepCropInspectionCamera').length, 1, 'an arrow in the side panel stays the panel\'s');
    press({ key: '+', code: 'Equal', shiftKey: true });
    assert.equal(byIdFake('zoom-in').clicks, 1, '+ presses the zoom button, which zooms the inspection camera (adapter setCamera)');
  } finally {
    main.__setCropInspection(null);
  }
});

inspectionCheck('W2-K07 Tab steps the unmarked Crop candidates of the active rack and retargets the open inspection in both directions', () => {
  // Playtest controls pass (2026-12-14): with Show Crop Candidates on, Tab visits only UNMARKED candidates of the active rack
  // (C1 is already a Crop Tree; X9 is in another rack), in the stand view and inside Stand Inspection alike.
  freshWoodland();
  readyInspectionTrees();
  state.candidateFilter.crop = true;
  state.candidates = { key: store.rootKey(), crop: [
    { areaId: 'r1', treeId: 'C1' }, { areaId: 'r1', treeId: 'K1' }, { areaId: 'r1', treeId: 'K2' }, { areaId: 'r2', treeId: 'X9' },
  ], habitat: [] };
  press({ key: 'i', code: 'KeyI' });
  assert.equal(main.__cropInspection().treeId, 'C1');
  assert.ok(press({ key: 'Tab' }).defaultPrevented);
  assert.equal(state.selected.r1, 'K1', 'from the marked C1 (off the list) Tab continues along the rack to K1');
  main.syncCropInspectionToSelection(); // the real render calls this when the selection changes
  assert.ok(press({ key: 'Tab', shiftKey: true }).defaultPrevented);
  assert.equal(state.selected.r1, 'K2', 'Shift+Tab wraps within the unmarked candidates');
  main.syncCropInspectionToSelection();
  assert.ok(press({ key: 'Tab' }).defaultPrevented);
  assert.equal(state.selected.r1, 'K1');
  main.syncCropInspectionToSelection();
  assert.equal(state.areaId, 'r1');
  assert.equal(state.standInspection.treeId, 'K1');
  assert.deepEqual(callsOf('retargetCropInspection'), [
    ['retargetCropInspection', 'K1', true], ['retargetCropInspection', 'K2', true], ['retargetCropInspection', 'K1', true],
  ]);
  assert.equal(callsOf('closeCropInspection').length + callsOf('setCamera').length, 0);
  state.competition = null;
  main.syncCropInspectionToSelection();
  assert.equal(callsOf('retargetCropInspection').length, 3, 'the same tree keeps its model during a report re-read');
});

checkAsync('W2-K09 Tab selects the last unmarked candidate on the active rack and stays there', async () => {
  for (const inspecting of [false, true]) {
    freshWoodland();
    readyInspectionTrees();
    state.selected.r1 = 'K2';
    state.view.areas[0].cropTreeIds = ['C1', 'K3'];
    state.candidateFilter.crop = true;
    state.candidates = { key: store.rootKey(), crop: [
      { areaId: 'r1', treeId: 'C1' }, { areaId: 'r1', treeId: 'K3' }, { areaId: 'r1', treeId: 'K1' }, { areaId: 'r2', treeId: 'X9' },
    ], habitat: [] };
    if (inspecting) press({ key: 'i', code: 'KeyI' });
    resetCalls();
    assert.ok(press({ key: 'Tab' }).defaultPrevented, 'the map keeps the key (focus does not walk off the map)');
    assert.equal(state.selected.r1, 'K1', 'Tab selects the only remaining candidate');
    assert.ok(press({ key: 'Tab' }).defaultPrevented);
    assert.equal(state.selected.r1, 'K1', 'another Tab stays on that candidate');
    assert.equal(state.areaId, 'r1');
    assert.equal(announced().filter((t) => /^Crop candidate 1 of 1: .* in /.test(t)).length, 2);
    assert.equal(callsOf('retargetCropInspection').length + callsOf('setCamera').length, 2, inspecting ? 'inside inspection' : 'stand view');
    if (inspecting) main.__setCropInspection(null);
  }
  // Right after a mark the candidate list is read again: Tab keeps the key and says it is reading, never "no other".
  freshWoodland();
  state.candidateFilter.crop = true;
  state.selected.r1 = 'K2';
  state.candidates = null;
  assert.ok(press({ key: 'Tab' }).defaultPrevented);
  assert.equal(state.selected.r1, 'K2');
  await Promise.resolve(); // Let Tab resume after the stubbed candidate read.
  assert.ok(announced().some((t) => /^Reading the candidates/.test(t)) && !announced().some((t) => /No other unmarked/.test(t)));
});

check('W2-K10 Habitat candidates: Tab visits only unmarked Habitat candidates; with no switch on, the rack\'s Crop Trees (same in inspection)', () => {
  freshWoodland();
  readyInspectionTrees();
  state.view.areas[0].habitatTreeIds = ['K2'];
  state.candidateFilter.habitat = true;
  state.candidates = { key: store.rootKey(), crop: [], habitat: [
    { areaId: 'r1', treeId: 'K2' }, { areaId: 'r1', treeId: 'K4' }, { areaId: 'r1', treeId: 'K5' }, { areaId: 'r1', treeId: 'C1' },
  ] };
  press({ key: 'Tab' });
  assert.equal(state.selected.r1, 'K4', 'K2 (a Habitat Tree) and C1 (a Crop Tree) are skipped');
  press({ key: 'Tab' });
  assert.equal(state.selected.r1, 'K5');
  press({ key: 'Tab' });
  assert.equal(state.selected.r1, 'K4', 'wraps within the two unmarked Habitat candidates');
  for (const inspecting of [false, true]) {
    freshWoodland();
    readyInspectionTrees();
    state.view.areas[0].cropTreeIds = ['C1', 'K3'];
    state.candidates = { key: store.rootKey(), crop: [{ areaId: 'r1', treeId: 'K1' }, { areaId: 'r1', treeId: 'K2' }], habitat: [] };
    if (inspecting) press({ key: 'i', code: 'KeyI' });
    press({ key: 'Tab' });
    assert.equal(state.selected.r1, 'K3', 'no switch on: the next existing Crop Tree' + (inspecting ? ' inside inspection' : ''));
    press({ key: 'Tab' });
    assert.equal(state.selected.r1, 'C1');
    if (inspecting) main.__setCropInspection(null);
  }
});

inspectionCheck('W2-K11 I toggles the Stand Inspection: a second I closes it at once (immediate), like Esc', () => {
  freshWoodland();
  readyInspectionTrees();
  press({ key: 'i', code: 'KeyI' });
  assert.equal(main.__cropInspection().treeId, 'C1');
  press({ key: 'i', code: 'KeyI' });
  assert.deepEqual(callsOf('closeCropInspection').map(([, o]) => o && o.immediate), [true]);
  assert.equal(main.__cropInspection(), null);
  press({ key: 'i', code: 'KeyI' });
  assert.equal(callsOf('openCropInspection').length, 2, 'the third I opens it again');
});

inspectionCheckAsync('W2-K12 middle click toggles like I: closes an open inspection, inspects the selected tree from open ground', async () => {
  freshWoodland();
  readyInspectionTrees();
  await main.handleInspectTreeRequest({ inspecting: false, areaId: 'r1', treeId: 'C1', hit: 'ground' });
  assert.equal(callsOf('openCropInspection')[0][1].model.crop.treeId, 'C1', 'open ground inspects the selected tree');
  await main.handleInspectTreeRequest({ inspecting: true, areaId: null, treeId: null, hit: null });
  assert.deepEqual(callsOf('closeCropInspection').map(([, o]) => o && o.immediate), [true], 'a middle click inside closes it');
  assert.equal(main.__cropInspection(), null);
  freshWoodland();
  readyInspectionTrees();
  state.selected = {};
  await main.handleInspectTreeRequest({ inspecting: false, areaId: null, treeId: null, hit: 'ground' });
  assert.equal(callsOf('openCropInspection').length, 0);
  assert.ok(announced().some((t) => /Select a living tree/.test(t)), 'open ground with nothing selected says what to do');
});

checkAsync('W2-K13 right-click is context-aware: Habitat candidates or the Habitat lens toggle Habitat Tree; Crop candidates or neither toggle Crop Tree; C and H stay direct', async () => {
  const rightClick = () => main.handleQuickMark({ action: 'crop', areaId: 'r1', treeId: state.selected.r1, button: 2 });
  const cases = [
    [{ crop: false, habitat: false }, 'woodland', 'onCrop'],
    [{ crop: true, habitat: false }, 'woodland', 'onCrop'],
    [{ crop: false, habitat: true }, 'woodland', 'onHabitat'],
    [{ crop: false, habitat: false }, 'habitat', 'onHabitat'],
    [{ crop: true, habitat: false }, 'habitat', 'onCrop'],
  ];
  for (const [filter, lens, expected] of cases) {
    freshWoodland();
    state.selected = { r1: 'K1' };
    state.candidateFilter = { ...filter };
    state.lens = lens;
    rightClick();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(callsOf('onCrop').length + callsOf('onHabitat').length, 1, JSON.stringify({ filter, lens }));
    assert.equal(callsOf(expected).length, 1, JSON.stringify({ filter, lens }) + ' -> ' + expected);
  }
  freshWoodland();
  state.selected = { r1: 'K1' };
  state.candidateFilter = { crop: false, habitat: true };
  press({ key: 'c', code: 'KeyC' });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(callsOf('onCrop').length, 1, 'C toggles Crop Tree even while Habitat candidates are shown');
  press({ key: 'h', code: 'KeyH' });
  assert.equal(callsOf('onHabitat').length, 1, 'H toggles Habitat Tree');
  state.lens = 'woodland';
});

checkAsync('W2-K14 Scenario 1 first-Crop-Tree steps refuse a new Rack 2 Crop Tree (button, C, right-click) with the exact notice; other steps and free play do not', async () => {
  const notice = 'For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order.';
  const stepCard = new FakeEl('', 'section');
  const showStep = (rack) => {
    byIdFake('tutorial-dock').setAttribute('data-tutorial-active', 'true');
    stepCard.attrs = rack === null ? { 'data-tutorial-step': 'habitat' } : { 'data-tutorial-step': 'mark', 'data-tutorial-crop-rack': String(rack) };
    byIdFake('learn-step').querySelector = () => stepCard;
  };
  const inRack2 = () => {
    freshWoodland();
    state.view.areas[1].trees = [living('R2A', 1)];
    state.scenes.r2 = [{ treeId: 'R2A', isCrop: false, status: 'Living' }];
    state.areaId = 'r2';
    state.selected = { r1: 'C1', r2: 'R2A' };
  };
  const routes = [
    // The Tree panel's Crop Tree button listener is exactly onCropRequest() (asserted below).
    ['button', async () => main.onCropRequest()],
    ['C', async () => press({ key: 'c', code: 'KeyC' })],
    ['right-click', async () => main.handleQuickMark({ action: 'crop', areaId: 'r2', treeId: 'R2A', button: 2 })],
  ];
  assert.match(srcOf('main.js'), /byId\('crop-button'\)\.addEventListener\('click', \(\) => onCropRequest\(\)\);/);
  try {
    for (const [route, act] of routes) {
      inRack2();
      showStep(1);
      await act();
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(callsOf('onCrop').length, 0, route + ': no Crop mark is sent for a Rack 2 tree');
      const alert = callsOf('showAlert').at(-1);
      assert.ok(alert, route + ': an in-page notice is shown');
      assert.equal(alert[1][1].children.join(''), notice, route + ': exact notice text');
      assert.ok(announced().includes(notice), route + ': the notice is announced too');
    }
    inRack2();
    showStep(1);
    state.view.areas[1].cropTreeIds = ['R2A'];
    state.scenes.r2[0].isCrop = true;
    press({ key: 'c', code: 'KeyC' });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(callsOf('onCrop').length, 1, 'removing an existing Rack 2 mark is never blocked');
    for (const rack of [null]) {
      inRack2();
      showStep(rack);
      press({ key: 'c', code: 'KeyC' });
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(callsOf('onCrop').length, 1, 'a step without the guard marks Rack 2 freely');
    }
    inRack2();
    byIdFake('tutorial-dock').setAttribute('data-tutorial-active', 'false');
    press({ key: 'c', code: 'KeyC' });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(callsOf('onCrop').length, 1, 'free play marks Rack 2 freely');
    inRack2();
    showStep(1);
    state.areaId = 'r1';
    state.selected = { r1: 'K1' };
    press({ key: 'c', code: 'KeyC' });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(callsOf('onCrop').length, 1, 'a Rack 1 tree is marked during the guarded step');
  } finally {
    byIdFake('tutorial-dock').setAttribute('data-tutorial-active', 'false');
    byIdFake('learn-step').querySelector = () => null;
  }
});

inspectionCheckAsync('W2-K08 a middle click selects and inspects a living unmarked tree', async () => {
  freshWoodland();
  readyInspectionTrees();
  await main.handleInspectTreeRequest({ areaId: 'r1', treeId: 'K3' });
  assert.equal(state.selected.r1, 'K3');
  assert.equal(callsOf('openCropInspection')[0][1].model.crop.treeId, 'K3');
  assert.match(announced().at(-1), /^Inspecting tree /);
});

checkAsync('W2-K15 bounce-out root cause: selecting a tree in another rack changes the active rack WITHOUT re-framing the camera', async () => {
  // Playtest controls pass (2026-12-14). Root cause: chooseTree -> commitFocusArea -> renderer focusArea, which re-fitted the
  // camera to the clicked tree's rack (zoom reset to 1, target jumped to the rack centre). Builder mixed stands put the mature
  // oak and beech on the outer racks, so the first click on one of them was usually a click outside the active rack.
  const { MAP_INTENT_KINDS } = await import(new URL('map/contract.js', multiUrl).href);
  freshWoodland();
  state.view.areas[1].trees = [living('R2A', 1)];
  state.scenes.r2 = [{ treeId: 'R2A', isCrop: false, status: 'Living' }];
  await main.handleMapIntent({ kind: MAP_INTENT_KINDS.SELECT_TREE, areaId: 'r2', treeId: 'R2A' });
  assert.equal(state.areaId, 'r2');
  assert.equal(state.selected.r2, 'R2A');
  const focus = callsOf('focusArea');
  assert.ok(focus.length >= 1, 'the renderer is told the active rack changed');
  for (const [, areaId, options] of focus) {
    assert.equal(areaId, 'r2');
    assert.equal(options && options.keepCamera, true, 'a tree selection always keeps the camera');
  }
  assert.equal(callsOf('setCamera').length, 0, 'no camera command either');
  if (inspectionOn) { // a middle click opens Stand Inspection, hidden for this build (W2-K00)
    freshWoodland();
    readyInspectionTrees();
    state.view.areas[1].trees = [living('R2A', 1)];
    state.scenes.r2 = [{ treeId: 'R2A', isCrop: false, status: 'Living', heightM: 18, radiusM: 2.2, xM: 10, zM: 1 }];
    Object.assign(state.view.areas[1].trees[0], { heightM: 18, xm: 10 });
    await main.handleInspectTreeRequest({ inspecting: false, areaId: 'r2', treeId: 'R2A', hit: 'tree' });
    assert.ok(callsOf('focusArea').length >= 1 && callsOf('focusArea').every(([, , options]) => options && options.keepCamera === true),
      'a middle click on another rack keeps the camera too');
  }
  // Deliberate rack changes still frame the rack: Q / E and the rack strip call showArea without keepCamera.
  const main_ = srcOf('main.js');
  assert.match(main_, /function cycleLane\(delta\) \{[\s\S]{0,300}if \(next\) showArea\(next\.areaId\);/);
  assert.match(main_, /if \(areaId !== state\.areaId\) commitFocusArea\(areaId, true\);\n\s*expandInspector\(\);/, 'chooseTree keeps the camera');
  const adapter = srcOf('map/view25d/adapter.js');
  assert.match(adapter, /if \(ab && !keepCamera && !inspection\) frameBounds\(ab, false\);/, 'the renderer only re-frames a deliberate rack change');
  assert.match(adapter, /pendingFocusAreaId = keepCamera \? null : areaId;/);
});

checkAsync('W2-K16 the standalone overhead zoom calculation fits the stand footprint: up to twice as close, with room for an orbited long stand', async () => {
  const { overheadFitZoom, OVERHEAD_MAX_ZOOM_GAIN } = await import(adapterUrl);
  assert.equal(OVERHEAD_MAX_ZOOM_GAIN, 2);
  // Scenario 1 starter (40 x 40 m) and a 3-rack Builder stand (60 x 80 m) at 16:9, with the angled-fit half-heights
  // frameBounds gives them (34.7 m and 61.9 m) and the default 22-degree compass direction.
  const az = (22 * Math.PI) / 180;
  const s1 = overheadFitZoom({ spanX: 40, spanZ: 40 }, 16 / 9, az, 34.7);
  const builder = overheadFitZoom({ spanX: 60, spanZ: 80 }, 16 / 9, az, 61.9);
  for (const z of [s1, builder]) assert.ok(z > 1 && z <= 2, 'closer than the angled fit and within half the distance: ' + z);
  // The footprint (as turned on screen) still fits: visible half-height >= the footprint's half-extent.
  const c = Math.cos(az), s = Math.sin(az);
  assert.ok(34.7 / s1 >= (40 * c + 40 * s) / 2, 'Scenario 1 footprint fits');
  assert.ok(61.9 / builder >= (80 * c + 60 * s) / 2, 'Builder footprint fits');
  assert.equal(overheadFitZoom({ spanX: 4, spanZ: 4 }, 16 / 9, 0, 34.7), 2, 'a tiny stand is capped at half the distance');
  const longFit = overheadFitZoom({ spanX: 160, spanZ: 20 }, 16 / 9, Math.PI / 2, 75);
  assert.ok(75 / longFit >= 80, 'a long stand turned end-on stays in the frame');
  assert.equal(overheadFitZoom(null, 1.6, 0, 30), 1);
});

for (const [name, body] of asyncChecks) {
  try {
    await body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.stack ? error.stack : error).split('\n').slice(0, 8).join('\n  '));
  }
}
console.log('time-safety-shortcuts: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
