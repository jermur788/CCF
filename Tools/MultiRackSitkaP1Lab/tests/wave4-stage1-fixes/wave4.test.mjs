// Wave 4 Stage 1 playtest fixes: unit checks without a browser. Run from the lab:
//   node tests/wave4-stage1-fixes/wave4.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { lessonIcons } from '../../src/Ui/multi/tutorial/runner.js';
import { FAST_RHYTHM, LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { decorateControls, LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { mapWorkspaceOwnsTab, shouldHandleTab } from '../../src/Ui/multi/candidate-cycling.js';
import { toggledCandidateFilter } from '../../src/Ui/multi/store.js';

const src = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
const step = (id) => LESSON.steps.find((s) => s.id === id);

// The same minimal DOM stand-in as the Wave 3 icon checks: decorate one text node and return the drawn icon names.
class Element {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attrs[name] = value; }
}
function icons(text) {
  let parts = [];
  const node = { data: text, parentElement: { closest: () => null }, replaceWith(...values) { parts = values; } };
  const walker = { nextNode() { if (this.currentNode) return null; return this.currentNode = node; } };
  const globals = { Node: Element, NodeFilter: { SHOW_TEXT: 4 }, document: {
    createTreeWalker: () => walker, createElementNS: (_, tag) => new Element(tag), createElement: (tag) => new Element(tag) } };
  const prior = Object.fromEntries(Object.keys(globals).map((key) => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  try { decorateControls({ querySelector: () => null }); } finally { Object.assign(globalThis, prior); }
  return parts.filter((p) => p instanceof Element).flatMap((group) => group.children.filter((item) => item.tag === 'svg'))
    .map((icon) => icon.attrs['data-tutorial-icon']);
}

test('item 1: + and − / - and the arrow keys are drawn as cut-corner keys; Shift + n, ranges and hyphens are not', () => {
  assert.deepEqual(icons('Press the arrow keys, + and − (or + and - )').filter((n) => ['plus', 'minus'].includes(n) || n.startsWith('arrow')),
    ['arrow-up', 'arrow-left', 'arrow-down', 'arrow-right', 'plus', 'minus', 'plus', 'minus']);
  assert.deepEqual(icons('Press + to zoom in and - to zoom out'), ['plus', 'minus']);
  assert.deepEqual(icons('Shift + 3, 5–7 m, a well-formed tree, Shift+Tab'), ['3', 'tab'], 'no + or − badge in any of these');
  const curriculum = src('tutorial/curriculum.js');
  assert.match(curriculum, /\['plus', '\+'\], \['minus', '−'\]/);
  // Every Stage 1 note, how and why is decorated without leaving a bare + or −.
  for (const s of LESSON.steps) for (const field of ['note', 'how']) {
    const names = icons(s[field] || '');
    const bare = (s[field] || '').match(/(?<=^|[\s(])(?<!Shift )[+−-](?=[\s),]|$)/g) || [];
    assert.equal(bare.length, names.filter((n) => n === 'plus' || n === 'minus').length, s.id + '.' + field);
  }
});

test('item 2/3: Tree tab cue, active-rack label, no Rack-tab switches, exclusive Overlays switches', () => {
  const main = src('main.js');
  const html = src('multi.html');
  assert.ok(main.includes("crop: () => viaPane('tree', cropControl())"));
  assert.ok(main.includes("byId('active-rack').textContent = 'Active ' + rackName(state.activeRackId)"));
  assert.match(html, /id="active-rack"/);
  assert.doesNotMatch(main + src('map/view25d/adapter.js'), /flashRackHighlight|updateRackHighlight/);
  assert.ok(!/id="rack-crop"|id="rack-habitat"|rack-switches/.test(html), 'no candidate switches in the Rack tab');
  assert.ok(!/rack-crop|rack-habitat/.test(main + src('panels/work-plan.js')));
  for (const crop of [false, true]) for (const habitat of [false, true]) {
    const f = { crop, habitat };
    const on = toggledCandidateFilter(f, 'crop');
    assert.ok(!(on.crop && on.habitat));
    assert.equal(toggledCandidateFilter(f, 'habitat').crop, false);
  }
  assert.doesNotMatch(JSON.stringify(LESSON), /work independently|switch off Show Crop Candidates and turn on Show Habitat/);
});

test('release and Habitat keys only teach the relevant visible icons', () => {
  const area = { trees: [
    { treeId: 'crop', isLiving: true, heightM: 15, timberQualityClass: 'ClassA' },
    { treeId: 'wolf', isLiving: true, heightM: 15, timberQualityClass: 'ClassC', defectNote: 'Coarse branching' },
    { treeId: 'habitat', isLiving: true, heightM: 12, timberQualityClass: 'ClassC', defectNote: 'Coarse branching', isHabitatCandidate: true },
  ], cropTreeIds: ['crop'], habitatTreeIds: [] };
  const report = { targetTreeId: 'crop', topFive: [{ treeId: 'wolf' }] };
  assert.deepEqual(lessonIcons(step('mark').iconKey, area, 'crop', report), ['straight', 'coarse', 'level']);
  assert.deepEqual(lessonIcons(step('habitat').iconKey, area, 'habitat', report), ['coarse', 'Habitat']);
  assert.deepEqual(lessonIcons('habitat', area, 'crop', report), []);
});

test('item 5: overhead field tags have one compact size and no collision displacement', () => {
  const adapter = src('map/view25d/adapter.js');
  const place = adapter.slice(adapter.indexOf('  function placeFieldTags() {'), adapter.indexOf('  function placeExample('));
  assert.match(adapter, /const FIELD_TAG_MAP_HEIGHT_PX = 20;/);
  assert.match(place, /compactFieldTag\(fieldTag\(entry\.fieldTag\)\)/);
  assert.doesNotMatch(place, /placed\.some|--leader|shift/, 'no displacement or leader lines');
  assert.doesNotMatch(place, /camera\.zoom|pxPerM/, 'tag size never depends on zoom');
  assert.doesNotMatch(src('multi.css'), /width: var\(--leader\)/);
});

test('item 6: Stand Inspection removed from Stage 1; Rack 1 continues in the walk or 2.5D', () => {
  // 7ae5b06a1 brought back rack1-framework (the map half); 852f60af6 added overhead-scan after the walk half.
  // Sub-Job 2B (2026-12-25): two navigation cards first, rack2-habitat split from rack2-thinning, no History card.
  assert.equal(LESSON.steps.length, 17); // S1 reshuffle (2026-12-25): check-marks and rack2-walk
  assert.deepEqual(LESSON.steps.map((s) => s.id), ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop', 'mark', 'habitat',
    'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk',
    'advance1', 'growthResponse']);
  assert.ok(LESSON.steps.every((s) => !s.holdInspection && !s.ringLegend && !JSON.stringify(s.check || {}).includes('standInspectionOpened')));
  assert.doesNotMatch(JSON.stringify(LESSON), /Visit your Habitat Tree|Return to Overhead|visit it in Stand Inspection/);
  assert.match(step('walk-mark').overhead.how, /Overhead/);
  assert.match(src('store.js'), /i: Object\.freeze\(\{ action: 'inspect' \}\)/, 'Stand Inspection stays in free play (I)');
});

test('item 7 + amendment: one Option 1 fast-rhythm block, actions first, single 1–5 pill, no inline styles', () => {
  // 7ae5b06a1 moved the block from the walk step's map fallback to the map half of Rack 1.
  assert.equal(LESSON.steps.flatMap((s) => [s, s.overhead, s.afterWalk]).filter((card) => card?.fastRhythm).length, 1);
  assert.equal(step('rack1-framework').fastRhythm, FAST_RHYTHM);
  assert.deepEqual(FAST_RHYTHM.rows.map((r) => [r.action, r.keys]), [
    ['Step to next candidate', ['Tab']], ['Retain as Crop Tree', ['C', 'or', 'right-click']],
    ['Pick 1 or 2 rivals to fell', ['1–5']], ['Add rivals to draft Work Plan', ['Spacebar']]]);
  for (const s of LESSON.steps) {
    assert.doesNotMatch([s.note, s.how, s.why].join(' '), /Tab → C|Right-click → 1–5|1–5 → Spacebar/, s.id + ' repeats the rhythm');
  }
  const runner = src('tutorial/runner.js');
  const render = runner.slice(runner.indexOf('export function renderFastRhythm('), runner.indexOf('export function lessonIcons'));
  assert.doesNotMatch(render, /style|innerHTML/, 'the block sets no inline styles');
  assert.match(render, /controlIcon\(name\)/, 'badges come from the shared dock renderer');
  assert.match(src('tutorial/curriculum.js'), /name === 'Tab' \|\| name === '1–5' \? 39/, 'the 1–5 pill has the Tab key shape');
  assert.match(src('multi.css'), /\.tutorial-rhythm-keys \{[^}]*margin-left: auto;[^}]*white-space: nowrap;/s);
});

test('item 8: T keeps the zoom and only pans to the selected tree or the woodland centre', () => {
  const adapter = src('map/view25d/adapter.js');
  const snap = adapter.slice(adapter.indexOf('function snapOverhead('), adapter.indexOf('function focusPoint('));
  assert.equal((snap.match(/camera\.zoom\s*=/g) || []).length, 0);
  assert.match(snap, /if \(Number\.isFinite\(cmd\.xM\) && Number\.isFinite\(cmd\.zM\)\) focusPoint\(cmd\);/);
  assert.match(snap, /else centreOnScenePoint\(currentBuild\.bounds\.cx, currentBuild\.bounds\.cy, currentBuild\.bounds\.cz\);/);
});

test('item 9: the map workspace owns Tab except in a modal dialog or a text field', () => {
  const base = { key: 'Tab', mapReady: true };
  for (const focus of [{}, { focusIsControl: true }, { focusInContainer: true }, { focusIsFormControl: true }, { focusOnPageBody: true }]) {
    assert.equal(mapWorkspaceOwnsTab({ ...base, ...focus }), true, JSON.stringify(focus));
  }
  for (const blocked of ['dialogOpen', 'encyclopediaOpen', 'startMenuOpen', 'historyOpen', 'inspection', 'typingContext', 'focusInsideDialog',
    'ctrlKey', 'metaKey', 'altKey', 'defaultPrevented']) {
    assert.equal(mapWorkspaceOwnsTab({ ...base, [blocked]: true }), false, blocked);
  }
  assert.equal(mapWorkspaceOwnsTab({ ...base, mapReady: false }), false);
  assert.equal(mapWorkspaceOwnsTab({ ...base, key: 'Enter' }), false);
  assert.equal(shouldHandleTab({ ...base, focusIsControl: true }), false, 'the older map rule alone gave Tab back to controls');
  const main = src('main.js');
  const branch = main.slice(main.indexOf("    if (key === 'Tab') {"), main.indexOf('    // Every other key goes through the locked left-hand key map'));
  assert.ok(branch.indexOf('candidateTabOwnsFocus(event)') < branch.indexOf('shouldHandleTab(env)') &&
    branch.indexOf('shouldHandleTab(env)') < branch.indexOf('mapWorkspaceOwnsTab(env)'));
  assert.match(main, /function onWorkspaceTab\(event\) \{\n\s*event\.preventDefault\(\);\n\s*focusMapViewport\(\);/);
});

test('item 10: Extend inside the lesson: tab cue, card stays, Rack 1 source, auto-preview, graphic cards, Mean DBH', () => {
  const plan = src('panels/work-plan.js');
  const runner = src('tutorial/runner.js');
  assert.ok(!/id: 'tutorial-extend'|openExtendTreatment|extendFromStep|pausedForExtend/.test(runner), 'no Open Extend Treatment button or lesson pause');
  assert.match(runner, /'data-tutorial-extend': lesson\.extendTreatment \|\| step\.extendTreatment \? 'true' : null,/);
  assert.match(plan, /\(!guidedTutorialActive\(\) \|\| tutorialStepAllowsExtend\(\)\)/);
  assert.match(plan, /return allAreas\(\)\[0\]\?\.areaId \?\? state\.activeRackId;/);
  assert.match(plan, /resetExtend\(defaultSourceRackId\(\)\)/);
  assert.ok(!/resetExtend\(state\.activeRackId\)/.test(plan));
  // Review cleanup F-04: the queued read checks the latest state.extendTreatment when it runs (tests/wave4-cleanup covers it).
  assert.match(plan, /if \(extendNeedsRead\(state\.extendTreatment, rootKey\(\), !state\.busy && !blocked\(\)\)\) void requestExtendPreview\(\);/);
  assert.match(plan, /'data-target-card': 'graphic'/);
  assert.match(src('main.js'), /'rack2-thinning': extendTabControl,/);
  assert.equal(step('rack2-thinning').extendTreatment, true);
  // No "Quadratic" display label is left in the page's own strings (identifiers like quadraticMeanDbhCm may stay).
  for (const file of ['panels/work-plan.js', 'panels/time-history.js', 'main.js', 'multi.html', 'tutorial/runner.js', 'tutorial/curriculum.js']) {
    const strings = src(file).match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`|>[^<]+</g) || [];
    assert.deepEqual(strings.filter((s) => /Quadratic/.test(s)), [], file);
  }
  assert.match(src('panels/work-plan.js'), /tile\('Mean DBH', reading\(stand\.quadraticMeanDbhCm/);
  assert.match(src('panels/work-plan.js'), /' · Mean DBH ' \+/);
});

test('item 11: Execute runs directly; the final step explains the Visual Review Snapshot', () => {
  const html = src('multi.html');
  const main = src('main.js');
  assert.ok(!/id="execute-dialog"|id="execute-confirm"|Confirm felling/.test(html), 'no second confirmation modal');
  assert.match(main, /byId\('execute'\)\.addEventListener\('click', executeApprovedPlan\);/);
  assert.match(main, /'skip-confirm', 'execute'\]\);/, 'a held key cannot repeat Execute');
  const commands = src('commands.js');
  assert.ok(!/openExecuteDialog|onExecuteConfirmed|showModal/.test(commands.slice(commands.indexOf('export function executeApprovedPlan'), commands.indexOf('export function sendAdvance'))));
  const why = step('growthResponse').why;
  assert.match(why, /Recovery Line \(before cut → low point → now\)/);
  assert.match(why, /flat line means the stand is still recovering; a line climbing back near its pre-cut level means the crowns are closing again/);
  assert.match(why, /Mean DBH gain \(\+cm\): the surviving trunks thickening as the released crowns get more light/);
  assert.match(why, /Removing smaller stems also nudges the mean up/);
  assert.match(why, /Crown-space opening and stems removed/);
  assert.match(why, /another light thinning or needs more growing seasons/);
  assert.doesNotMatch(JSON.stringify(LESSONS), /quadratic/i);
});
