// Stand Inspection keyboard focus and Overlays floor-light availability (independent review F-01, F-03, F-04).
// main.js runs the whole page when imported, so this test takes the real functions out of its source and runs them against a
// small DOM stand-in shaped like multi.html's Overlays card, the Overlays button and the inspection pill:
//   - the pure focus helper between "BEGIN focus-helpers" and "END focus-helpers" (canTakeTabFocus);
//   - inspectLightAvailable + renderInspectLightChoices, with stand-ins for the page state they read.
// Wave 2 (2026-12-11, owner): the Stand Inspection is no longer modal. Nothing round the map goes inert and Tab is never
// trapped inside it, so the old inert / Tab-cycle checks are replaced by checks that the trap is gone.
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

const helpers = new Function(between(mainSrc, '// BEGIN focus-helpers', '// END focus-helpers') + '\nreturn { canTakeTabFocus };')();
const { canTakeTabFocus } = helpers;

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

// ---- F-01 (Wave 2): no focus trap -----------------------------------------------------------------------------------------
check('canTakeTabFocus refuses inert, hidden, disabled, tabindex=-1, aria-hidden and unlaid-out elements', () => {
  const page = buildPage();
  page.card.hidden = false;
  page.ground.setAttribute('inert', '');
  assert.equal(canTakeTabFocus(page.ground.children[0].children[0]), false, 'a button inside an inert part of the page');
  page.ground.removeAttribute('inert');
  assert.equal(canTakeTabFocus(page.lightOff), true, 'a floor-light choice');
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

check('Wave 2: the inspection makes nothing inert and keeps no Tab cycle of its own', () => {
  for (const gone of ['setSurroundingsInert', 'inertTargetsExcept', 'inspectionKeepsLive', 'inspectionFocusOrder', 'inspectionTabTarget', 'onCropInspectionKey']) {
    assert.ok(!new RegExp('\\b' + gone + '\\b').test(mainSrc), gone + ' is gone from main.js');
  }
  assert.ok(!/setAttribute\('inert'/.test(mainSrc), 'main.js sets no inert attribute');
  const keys = functionSource('cropInspectionKeyHandled');
  assert.ok(!/'Tab'/.test(keys), 'the inspection key path takes no Tab');
  assert.ok(/event\.key === 'Escape'/.test(keys) && /stepCropInspectionCamera\(event\.key, event\)/.test(keys), 'only Esc and the arrow keys');
  const foot = functionSource('wireFootCardFocus');
  assert.equal((foot.match(/isCropInspectionOpen\(\)/g) || []).length, 0, 'the foot-card Tab listeners no longer stand aside for the inspection');
  assert.ok(/\.filter\(canTakeTabFocus\)/.test(functionSource('tabbableIn')), 'tabbableIn still filters through canTakeTabFocus');
});

check('Wave 2: Close and Esc end the inspection at once (immediate), and focus left on Close moves to the opener or the map', () => {
  const close = functionSource('closeCropInspection');
  assert.ok(/mapRenderer\.closeCropInspection\(\{ immediate: true/.test(close), 'no glide back, so no second press is needed');
  assert.ok(/endCropInspectionUi\(\);/.test(close), 'the page is freed in the same call');
  const end = functionSource('endCropInspectionUi');
  assert.ok(/if \(focusWasInBar\) focusAfterInspection\(\);/.test(end));
  const after = functionSource('focusAfterInspection');
  assert.ok(/opener\.focus\(\)/.test(after) && /focusMapViewport\(\)/.test(after));
});

// ---- F-03: disabled overlay choices look switched off (Wave 2: nothing in Overlays is made inert, so no [inert] style) -----
check('multi.css: disabled overlay choices are styled as switched off; no dead .ov-pop [inert] rule remains', () => {
  assert.ok(!/\.ov-pop \[inert\]/.test(cssSrc), 'no .ov-pop [inert] rule (nothing sets inert inside the Overlays card)');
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
  assert.ok(/mapRenderer\.render\(frame\);[\s\S]{0,260}if \(cropInspection\) renderInspectLightChoices\(\);/.test(mainSrc));
});

console.log(`inspect-focus: ${passed} checks PASS`);
