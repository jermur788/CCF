// Stand Inspection keyboard focus and Overlays floor-light availability (independent review F-01, F-03, F-04).
// main.js runs the whole page when imported, so this test takes the real functions out of its source and runs them against a
// small DOM stand-in shaped like multi.html's Overlays card, the Overlays button and the inspection pill:
//   - the pure focus helpers between "BEGIN focus-helpers" and "END focus-helpers" (canTakeTabFocus, inspectionFocusOrder,
//     inspectionTabTarget), plus inertTargetsExcept (what setSurroundingsInert makes inert inside the card);
//   - inspectLightAvailable + renderInspectLightChoices, with stand-ins for the page state they read.
// Run: node tests/inspect-focus/inspect-focus.test.mjs (from Tools/MultiRackSitkaP1Lab).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const multiDir = join(here, '..', '..', 'src', 'Ui', 'multi');
const mainSrc = readFileSync(join(multiDir, 'main.js'), 'utf8');
const htmlSrc = readFileSync(join(multiDir, 'multi.html'), 'utf8');
const cssSrc = readFileSync(join(multiDir, 'multi.css'), 'utf8');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('PASS ' + name);
}

// ---- Source extraction ----------------------------------------------------------------------------------------------------
function between(src, begin, end) {
  const a = src.indexOf(begin);
  const b = src.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'main.js has the block ' + begin + ' ... ' + end);
  return src.slice(a, b);
}
// One two-space-indented function of main.js, from "  function name(" to its closing "\n  }\n".
function functionSource(name) {
  const a = mainSrc.indexOf('\n  function ' + name + '(');
  assert.ok(a >= 0, 'main.js defines ' + name);
  const b = mainSrc.indexOf('\n  }\n', a);
  return mainSrc.slice(a, b + 4);
}

const helpers = new Function(between(mainSrc, '// BEGIN focus-helpers', '// END focus-helpers') + '\n' +
  functionSource('inertTargetsExcept') + '\nreturn { canTakeTabFocus, inspectionFocusOrder, inspectionTabTarget, inertTargetsExcept };')();
const { canTakeTabFocus, inspectionFocusOrder, inspectionTabTarget, inertTargetsExcept } = helpers;

// ---- DOM stand-in -------------------------------------------------------------------------------------------------------
// Enough of an element for the helpers: attributes, hidden / disabled, parent links, children, contains, closest for simple
// attribute selectors ("[inert], [hidden]"), and layout (getClientRects is empty under a display: none ancestor).
class Node {
  constructor(tag, id, attrs = {}) {
    this.tag = tag;
    this.id = id || null;
    this.attrs = new Map(Object.entries(attrs));
    this.children = [];
    this.parent = null;
    this.disabled = false;
    this.displayNone = false;
  }
  get hidden() { return this.attrs.has('hidden'); }
  set hidden(v) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null; }
  setAttribute(n, v) { this.attrs.set(n, String(v)); }
  removeAttribute(n) { this.attrs.delete(n); }
  hasAttribute(n) { return this.attrs.has(n); }
  append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } return this; }
  contains(other) { for (let n = other; n; n = n.parent) if (n === this) return true; return false; }
  closest(selector) {
    const names = selector.split(',').map((s) => s.trim().match(/^\[([a-z-]+)\]$/)[1]);
    for (let n = this; n; n = n.parent) if (names.some((a) => n.attrs.has(a))) return n;
    return null;
  }
  getClientRects() {
    for (let n = this; n; n = n.parent) if (n.displayNone || n.attrs.has('hidden')) return [];
    return [{}];
  }
  // Document order of every descendant that matches the page's tabbable selector (buttons and [tabindex]).
  tabbableCandidates() {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (c.tag === 'button' || c.attrs.has('tabindex')) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
}
const button = (id, attrs) => new Node('button', id, attrs);
// main.js tabbableIn(root): the tabbable selector, filtered by canTakeTabFocus.
const tabbableIn = (root) => root.tabbableCandidates().filter(canTakeTabFocus);

// multi.html (Overlays card, lens dock with the Overlays button, inspection pill), in page order.
function buildPage() {
  const card = new Node('section', 'overlays-panel', { tabindex: '-1', hidden: '' });
  const help = button('overlays-help');
  const head = new Node('header').append(new Node('h2'), help);
  const ground = new Node('div', 'overlay-ground-section').append(
    new Node('div', 'overlay-choices').append(button('ground-off'), button('ground-light'), button('ground-undergrowth')),
    button('overlay-moisture', { hidden: '' }),
    new Node('select', 'overlay-select', { tabindex: '-1', hidden: '', 'aria-hidden': 'true' }));
  const scout = new Node('div', 'candidate-tools').append(button('cand-crop-toggle'), button('cand-habitat-toggle'));
  const racks = new Node('div', 'overlay-view-section').append(button('lane-mode-toggle'));
  const lightOff = button('light-off', { 'data-inspect-light': 'off' });
  const lightMap = button('light-map', { 'data-inspect-light': 'map' });
  const lightShafts = button('light-shafts', { 'data-inspect-light': 'shafts' });
  const note = new Node('p', 'inspect-light-note', { hidden: '' });
  const inspectSection = new Node('div', 'overlay-inspect-section').append(
    new Node('div', 'inspect-light-choices').append(lightOff, lightMap, lightShafts), note);
  card.append(head, ground, scout, racks, inspectSection);
  const toggle = button('overlays-toggle');
  const mapKeyToggle = button('map-key-toggle');
  const dock = new Node('div', 'lens-dock').append(new Node('div', 'lens-bar').append(button('lens-woodland')), toggle, mapKeyToggle);
  const foot = new Node('div', 'ov-foot', { class: 'map-overlay' }).append(new Node('div').append(card), new Node('div').append(dock));
  const close = button('crop-inspect-close');
  const bar = new Node('section', 'crop-inspect-bar').append(new Node('div').append(new Node('h2'), close));
  const pane = new Node('div', 'map-pane').append(foot, bar);
  const body = new Node('body').append(pane);
  return { body, card, help, ground, scout, racks, inspectSection, lightOff, lightMap, lightShafts, note, toggle, mapKeyToggle, close, bar, foot };
}

// What setSurroundingsInert does inside the Overlays card's row: everything except the Overlays button and the floor-light
// section (and what holds them) becomes inert.
function inspect(page) {
  const keep = [page.toggle, page.inspectSection];
  const targets = inertTargetsExcept(page.foot, keep, []);
  for (const el of targets) el.setAttribute('inert', '');
  return targets;
}

// One Tab / Shift+Tab during the inspection, exactly as onCropInspectionKey computes it.
function tab(page, active, backwards = false) {
  const order = inspectionFocusOrder([page.close], page.toggle, page.card, tabbableIn(page.card));
  return inspectionTabTarget(order, active, backwards, page.card, page.toggle);
}

// ---- F-01: focus order ---------------------------------------------------------------------------------------------------
check('inert targets: the card header (with its ? button) and the Ground, Scouting and Racks sections go inert; the floor-light section and the Overlays button stay live', () => {
  const page = buildPage();
  const targets = inspect(page);
  for (const el of [page.ground, page.scout, page.racks, page.mapKeyToggle]) assert.ok(targets.includes(el), (el.id || el.tag) + ' inert');
  assert.ok(targets.includes(page.help.parent), 'the card header (holding the ? button) inert');
  for (const el of [page.inspectSection, page.toggle, page.card]) assert.ok(!el.hasAttribute('inert'), el.id + ' stays live');
});

check('canTakeTabFocus refuses inert, hidden, disabled, tabindex=-1, aria-hidden and unlaid-out elements', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  assert.equal(canTakeTabFocus(page.help), false, 'a button inside an inert header');
  assert.equal(canTakeTabFocus(page.lightOff), true, 'a floor-light choice in the live section');
  const moisture = page.ground.children[1];
  assert.equal(canTakeTabFocus(moisture), false, 'hidden');
  const b = button('x');
  page.inspectSection.append(b);
  b.disabled = true;
  assert.equal(canTakeTabFocus(b), false, 'disabled');
  b.disabled = false;
  b.setAttribute('tabindex', '-1');
  assert.equal(canTakeTabFocus(b), false, 'tabindex -1');
  b.removeAttribute('tabindex');
  b.setAttribute('aria-hidden', 'true');
  assert.equal(canTakeTabFocus(b), false, 'aria-hidden');
  b.removeAttribute('aria-hidden');
  page.inspectSection.displayNone = true;
  assert.equal(canTakeTabFocus(b), false, 'not laid out');
  page.inspectSection.displayNone = false;
  assert.equal(canTakeTabFocus(b), true, 'otherwise focusable');
  assert.equal(canTakeTabFocus(null), false);
});

check('Overlays closed: Tab and Shift+Tab cycle Close <-> Overlays button and never leave the inspection', () => {
  const page = buildPage();
  inspect(page);
  assert.equal(tab(page, page.close), page.toggle, 'Tab from Close -> Overlays button');
  assert.equal(tab(page, page.toggle), page.close, 'Tab from the Overlays button wraps to Close');
  assert.equal(tab(page, page.close, true), page.toggle, 'Shift+Tab from Close wraps to the Overlays button');
  assert.equal(tab(page, page.toggle, true), page.close, 'Shift+Tab from the Overlays button -> Close');
});

check('Overlays open: Tab from the Overlays button enters the floor-light choices, never the inert ? button', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  const order = inspectionFocusOrder([page.close], page.toggle, page.card, tabbableIn(page.card));
  assert.deepEqual(order.map((n) => n.id), ['crop-inspect-close', 'overlays-toggle', 'light-off', 'light-map', 'light-shafts'],
    'Close, Overlays button, then the live floor-light choices only');
  assert.ok(order.every((n) => !n.closest('[inert]')), 'no inert element in the Tab order');
  assert.equal(tab(page, page.toggle), page.lightOff, 'Tab from the Overlays button -> first floor-light choice');
  assert.notEqual(tab(page, page.toggle), page.help);
});

check('Overlays just opened (focus on the card itself): Tab enters the floor-light choices, Shift+Tab returns to the Overlays button', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  assert.equal(tab(page, page.card), page.lightOff, 'Tab from the card -> first floor-light choice (not ejected to Close)');
  assert.equal(tab(page, page.card, true), page.toggle, 'Shift+Tab from the card -> Overlays button');
  // Focus left on something dead inside the card (e.g. the ? button before the inspection opened) counts as the card.
  assert.equal(tab(page, page.help), page.lightOff);
});

check('Overlays open: the full cycle follows Close -> Overlays -> Off -> Light Map -> Sun Shafts -> Close, both ways', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  const forward = [page.close];
  for (let i = 0; i < 5; i += 1) forward.push(tab(page, forward[forward.length - 1]));
  assert.deepEqual(forward.map((n) => n.id), ['crop-inspect-close', 'overlays-toggle', 'light-off', 'light-map', 'light-shafts', 'crop-inspect-close']);
  const back = [page.close];
  for (let i = 0; i < 5; i += 1) back.push(tab(page, back[back.length - 1], true));
  assert.deepEqual(back.map((n) => n.id), ['crop-inspect-close', 'light-shafts', 'light-map', 'light-off', 'overlays-toggle', 'crop-inspect-close']);
});

check('focus outside the cycle (page body) is brought back in: Tab -> Close, Shift+Tab -> last control; empty order -> null', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  assert.equal(tab(page, page.body), page.close);
  assert.equal(tab(page, page.body, true), page.lightShafts);
  assert.equal(tab(page, null), page.close);
  assert.equal(inspectionTabTarget([], page.close, false, page.card, page.toggle), null);
});

check('disabled floor-light choices (no light data) drop out of the cycle', () => {
  const page = buildPage();
  page.card.hidden = false;
  inspect(page);
  page.lightMap.disabled = true;
  page.lightShafts.disabled = true;
  assert.equal(tab(page, page.lightOff), page.close, 'Tab from Off (the only live choice) wraps to Close');
  assert.equal(tab(page, page.close, true), page.lightOff);
});

check('main.js wiring: onCropInspectionKey takes every plain Tab through the helpers; the foot-card Tab listeners stand aside during an inspection', () => {
  const key = functionSource('onCropInspectionKey');
  const tabPart = key.slice(key.indexOf("event.key !== 'Tab'"));
  assert.ok(/event\.preventDefault\(\);[\s\S]*inspectionFocusOrder\(/.test(tabPart), 'Tab is always prevented, then routed by inspectionFocusOrder');
  assert.ok(/inspectionTabTarget\(order, document\.activeElement, event\.shiftKey, card, toggle\)/.test(tabPart));
  assert.ok(/tabbableIn\(card\)/.test(tabPart), 'the card controls come from tabbableIn (inert-aware)');
  assert.ok(/\.filter\(canTakeTabFocus\)/.test(functionSource('tabbableIn')), 'tabbableIn filters through canTakeTabFocus');
  const foot = functionSource('wireFootCardFocus');
  assert.equal((foot.match(/isCropInspectionOpen\(\)/g) || []).length, 3, 'all three foot-card Tab listeners return early during an inspection');
});

// ---- F-03: inert Overlays sections look switched off ---------------------------------------------------------------------
check('multi.css: inert parts of the Overlays card and disabled overlay choices are styled as switched off', () => {
  assert.ok(/\.ov-pop \[inert\]\s*\{[^}]*opacity:\s*\.4/.test(cssSrc), '.ov-pop [inert] dims');
  assert.ok(/\.ov-pop \.overlay-choice:disabled[^{]*\{[^}]*cursor:\s*not-allowed/.test(cssSrc), 'disabled choice looks disabled');
});

// ---- F-04: floor-light choices follow light availability -----------------------------------------------------------------
// renderInspectLightChoices + inspectLightAvailable from main.js, with the page state they read passed in.
const lightFns = new Function('document', 'byId', 'mapRenderer', 'getInspection', 'inspectFloorLight',
  functionSource('inspectLightAvailable').replace(/\bcropInspection\b/g, 'getInspection()') + '\n' +
  functionSource('renderInspectLightChoices') + '\nreturn { inspectLightAvailable, renderInspectLightChoices };');

function lightPage() {
  const page = buildPage();
  page.card.hidden = false;
  for (const b of [page.lightOff, page.lightMap, page.lightShafts]) b.focus = () => { doc.activeElement = b; };
  const doc = {
    activeElement: null,
    querySelectorAll: (sel) => (sel === '[data-inspect-light]' ? [page.lightOff, page.lightMap, page.lightShafts] : []),
  };
  const byId = (id) => (id === 'inspect-light-note' ? page.note : null);
  return { page, doc, byId };
}

check('multi.html: the floor-light section carries a hidden "No light data for this stand" note', () => {
  const section = between(htmlSrc, '<div id="overlay-inspect-section"', '</section>');
  assert.ok(/<p id="inspect-light-note" class="pop-empty" hidden>No light data for this stand[^<]*<\/p>/.test(section));
});

check('no light data in an open inspection: Light Map and Sun Shafts disabled with a reason, Off shown chosen, note shown; light back: all enabled again', () => {
  const { page, doc, byId } = lightPage();
  let lightAvailable = false;
  const renderer = { getCropInspectionState: () => ({ active: true, lightAvailable }) };
  const fns = lightFns(doc, byId, renderer, () => ({ treeId: 'T' }), 'shafts');
  doc.activeElement = page.lightShafts;
  fns.renderInspectLightChoices();
  assert.ok(page.lightMap.disabled && page.lightShafts.disabled && !page.lightOff.disabled);
  assert.equal(page.lightMap.title, 'No light data for this stand');
  assert.equal(page.lightOff.getAttribute('aria-checked'), 'true');
  assert.equal(page.lightShafts.getAttribute('aria-checked'), 'false');
  assert.equal(page.note.hidden, false, 'the note says why');
  assert.equal(doc.activeElement, page.lightOff, 'focus on a choice that went disabled moves to Off, not the page');
  lightAvailable = true;
  fns.renderInspectLightChoices();
  assert.ok(!page.lightMap.disabled && !page.lightShafts.disabled && page.lightMap.title === '');
  assert.equal(page.lightShafts.getAttribute('aria-checked'), 'true', 'the kept preference shows again');
  assert.equal(page.note.hidden, true);
});

check('outside an inspection the floor-light choice stays available (it is the preference for the next one)', () => {
  const { page, doc, byId } = lightPage();
  const renderer = { getCropInspectionState: () => ({ active: false, lightAvailable: false }) };
  const fns = lightFns(doc, byId, renderer, () => null, 'map');
  fns.renderInspectLightChoices();
  assert.ok(fns.inspectLightAvailable() && !page.lightMap.disabled && page.note.hidden);
  assert.equal(page.lightMap.getAttribute('aria-checked'), 'true');
});

check('main.js re-checks light availability when an inspection opens, closes and after each stand render', () => {
  assert.ok(/renderInspectLightChoices\(\);/.test(functionSource('openCropInspection')));
  assert.ok(/renderInspectLightChoices\(\);/.test(functionSource('endCropInspectionUi')));
  assert.ok(/mapRenderer\.render\(frame\);\n\s*if \(cropInspection\) renderInspectLightChoices\(\);/.test(mainSrc));
});

console.log(`inspect-focus: ${passed} checks PASS`);
