// Stage 1 playtest polish (2026-12-11): static contracts for the lesson copy, the step order, the paragraph mechanism, the
// sequential release highlight, the competitor strength colours and the tutorial card's font step.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab: node tests/stage1-playtest-polish/stage1-polish.test.mjs
// The rendered behaviour (fonts in pixels, the unclipped tag, five competitors above the fold, the keys, Tab and the ×)
// is checked in a real browser by tests/stage1-playtest-polish/drive-stage1-polish.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON as STAGE_1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4, STAGE_5 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSON as TIMBER } from '../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js';
import { LESSON as CONTROLS } from '../../src/Ui/multi/tutorial/lessons/controls.js';

const src = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
// The same rule as tutorial/runner.js paragraphsOf (a blank line starts a new paragraph); runner.js is checked below to use it.
const paragraphs = (text) => String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const stepOf = (lesson, id) => lesson.steps.find((s) => s.id === id);
const copyOf = (lesson) => [lesson.blurb, lesson.intro, ...lesson.steps.flatMap((s) => [s.prompt, s.note, s.how, s.why])].join(' ');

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
    console.log('  ' + String(error && error.message ? error.message : error).split('\n').join('\n  '));
  }
}

check('P01 Stage 1 proceeds from hand release to Habitat Tree, Stand Inspection, Rack 1 and Rack 2 drafts, one execution, then Year 4', () => {
  // Playtest controls pass (2026-12-14): the first thinning is drafted (one tree, the rest of Rack 1, Rack 2) and then
  // approved and executed once in its own step.
  assert.deepEqual(STAGE_1.steps.map((s) => s.id), ['camera', 'observe', 'trees', 'overlays', 'crop', 'competitors', 'mark', 'habitat',
    'inspect', 'rack1-first-release', 'rack1-framework', 'rack2-thinning', 'thinning-execute', 'advance1', 'historyOpen', 'growthResponse',
    'historyFinale']);
  const overlays = stepOf(STAGE_1, 'overlays');
  assert.equal(overlays.kind, 'read');
  assert.equal('check' in overlays, false);
  assert.equal(overlays.spotlight, 'overlays');
  for (const id of ['rack1-first-release', 'rack1-framework', 'rack2-thinning', 'thinning-execute']) {
    assert.equal(stepOf(STAGE_1, id).baselineFrom, 'crop');
  }
  const main = src('main.js');
  const cues = main.slice(main.indexOf('const NEXT_ACTION_BY_STEP'));
  for (const id of ['overlays', 'mark', 'habitat', 'inspect', "'rack1-first-release'", "'rack1-framework'", "'thinning-execute'"]) {
    assert.ok(cues.split('\n').some((line) => line.trimStart().startsWith(id + ':')), 'next-action cue for ' + id);
  }
});

check('P02 Step 2 is three paragraphs (zoom & pan, the lens view, the top status bar) with + / - and no Woodland-lens reminder', () => {
  const observe = stepOf(STAGE_1, 'observe');
  const parts = paragraphs(observe.note);
  assert.equal(parts.length, 3);
  assert.ok(/zoom/i.test(parts[0]) && /pan pad/.test(parts[0]) && !/status bar/.test(parts[0]), '(a) zooming and panning');
  assert.ok(/Woodland lens is the stand overview/.test(parts[1]), '(b) the lens view');
  assert.ok(/status bar at the top/.test(parts[2]) && /Basal area/.test(parts[2]), '(c) the top status bar');
  assert.ok(/\+ to zoom in/.test(observe.note) && /- to zoom out/.test(observe.note) && /\+ to zoom in/.test(observe.how) && /- to zoom out/.test(observe.how),
    'Step 2 says "+ to zoom in" and "- to zoom out"');
  assert.ok(!/Make sure the Woodland lens is active/.test(observe.how + observe.note));
});

check('P03 Step 3 is about inspecting a tree and names its competitors 1–5 on the map and in the right-hand panel', () => {
  const trees = stepOf(STAGE_1, 'trees');
  assert.equal(trees.prompt, 'Inspect a tree up close.');
  assert.ok(/numbered 1 to 5 around it on the map/.test(trees.note) && /right-hand panel/.test(trees.note));
  assert.ok(!/Overlays|candidate halos|press G/.test(trees.note + trees.how), 'the Overlays passage moved out');
  const overlays = stepOf(STAGE_1, 'overlays');
  assert.ok(/Two more marks appear in the same view when you need them/.test(overlays.note) && /\(or press G\)/.test(overlays.note));
  assert.ok(/Press Esc, click the × at the top right of the box, or click outside it on the map to close the Overlays box/.test(overlays.how));
});

check('P04 Stage 1 asks for one Habitat Tree (no "1–2" / "one or two" form) and notes Tab whenever more than one candidate is shown', () => {
  const s1 = copyOf(STAGE_1);
  assert.ok(!/1[–-]2 Habitat|one or two (trees|Habitat)|Habitat Tree or two|tree or two|Mark one or two/i.test(s1), 'no 1–2 Habitat Tree form left');
  assert.equal(stepOf(STAGE_1, 'habitat').prompt, 'Keep one tree as a Habitat Tree.');
  assert.ok(/Mark one Habitat Tree in this stage/.test(stepOf(STAGE_1, 'habitat').note));
  assert.ok(/keep one Habitat Tree for wildlife/.test(STAGE_1.blurb) && /keep one tree for wildlife/.test(STAGE_1.intro));
  for (const id of ['overlays', 'crop', 'habitat', 'rack1-first-release']) {
    const step = stepOf(STAGE_1, id);
    assert.match(step.note + ' ' + step.how, /press Tab/i, id + ' teaches Tab candidate navigation');
  }
  assert.equal(stepOf(STAGE_1, 'habitat').check.all[1].params.min, 1, 'the check still asks for at least one');
});

check('P05 Rack 1 fast release follows the Habitat Tree step, Tabs through unmarked Crop candidates and only drafts', () => {
  const ids = STAGE_1.steps.map((s) => s.id);
  assert.ok(ids.indexOf('crop') < ids.indexOf('habitat') && ids.indexOf('habitat') < ids.indexOf('rack1-first-release'));
  const fast = stepOf(STAGE_1, 'rack1-first-release');
  // Playtest controls pass: Tab steps only through unmarked candidates while Show Crop Candidates is on (otherwise through the
  // rack's Crop Trees), so the step names the switch.
  assert.match(fast.note, /Focus Rack 1/);
  assert.match(fast.note, /With Show Crop Candidates on, press Tab to step to the next unmarked candidate/);
  assert.doesNotMatch(fast.note + fast.how, /Approve|Execute/, 'one tree never asks for Approve and Execute');
  assert.equal('openPlanAfterRelease' in fast, false, 'the Work Plan no longer opens by itself after one tree');
  const main = src('main.js');
  assert.match(main, /'rack1-first-release': draftingWaveControl,/);
  const drafting = main.slice(main.indexOf('  function draftingWaveControl() {'), main.indexOf('  function advanceControl() {'));
  assert.doesNotMatch(drafting, /approve|execute|planControl/i, 'the drafting cue never points at Approve or Execute');
});

check('P06 sequential release highlight: Crop Tree button, then the five-competitors list until one is ticked, then Add to Fell plan', () => {
  const main = src('main.js');
  const fn = main.slice(main.indexOf('  function treeReleaseControl() {'), main.indexOf('  function cropControl() {'));
  const crop = fn.indexOf("if (!(area && area.cropTreeIds.includes(id))) return crop;");
  const list = fn.indexOf("inDom(list) && list.querySelector('input[data-draft]:not(:disabled)')) return list;");
  const add = fn.indexOf("return byId('add-button');");
  assert.ok(crop > 0 && list > crop && add > list, 'order: crop button, competitor list, Add button');
  assert.match(fn, /const ticked = draftOf\(state\.areaId\)\.length > 0;/);
  assert.match(fn, /if \(!ticked && /, 'the list keeps the highlight only while nothing is ticked');
  assert.match(main, /mark: \(\) => viaPane\('tree', treeReleaseControl\(\)\),/, 'the first release step (mark) uses it');
});

check('P07 paragraphs: runner.js splits note, Show me how, Why, intro and completion text on blank lines into <p> elements', () => {
  const runner = src('tutorial/runner.js');
  assert.match(runner, /export function paragraphsOf\(text\) \{\n\s*return String\(text \|\| ''\)\.split\(\/\\n\\s\*\\n\/\)/);
  assert.match(runner, /\.\.\.paragraphs\(step\.note, \{ class: 'tutorial-step-note' \}\)/);
  assert.match(runner, /const how = el\('div', \{ id: 'tutorial-how', class: 'tutorial-how' \}, \.\.\.howParts\);/);
  assert.match(runner, /\.\.\.paragraphs\(step\.why\)\);/);
  assert.match(runner, /\.\.\.paragraphs\(lesson\.intro\)/);
  assert.match(runner, /historyTip\.textContent = step\?\.historyTip \? plainText\(step\.note\) \+ ' ' \+ plainText\(step\.how\) : '';/);
  assert.ok(!/innerHTML/.test(runner), 'built with DOM calls, never HTML strings');
});

check('P08 the paragraph sweep: no dense block left in any lesson (each paragraph under ~600 characters or two sentences)', () => {
  const dense = [];
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5, TIMBER, CONTROLS]) {
    for (const step of lesson.steps) for (const field of ['note', 'how', 'why']) {
      for (const p of paragraphs(step[field])) {
        const sentences = p.split(/(?<=[.!?])\s+(?=[A-Z“"(])/).length;
        if (p.length > 600 || (p.length > 420 && sentences >= 4)) dense.push(lesson.lessonId + '/' + step.id + '.' + field + ' (' + p.length + ')');
      }
    }
  }
  assert.deepEqual(dense, []);
  assert.ok(paragraphs(stepOf(STAGE_5, 'long-view').note).length >= 3, 'the longest block (Stage 5 long view) is split three ways');
});

check('P09 no Prev / Next candidate stepper in any tutorial copy; Stage 1 teaches Tab as the way to step', () => {
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5, TIMBER, CONTROLS]) {
    assert.ok(!/Next >|< Prev|Previous candidate|candidate stepper|stepper appears/.test(copyOf(lesson)), lesson.lessonId);
  }
  // Playtest UI pass 2026-12-12: the candidate walk-through moved from Stage 2 into Stage 1 (Overlays step and quick keys);
  // Stage 2 uses Tab to step through the Crop Trees already marked.
  assert.ok(/press Tab to step through them/.test(stepOf(STAGE_1, 'overlays').how));
  assert.match(stepOf(STAGE_1, 'rack1-first-release').note, /press Tab to step to the next unmarked candidate, or Shift\+Tab to go back/);
  assert.ok(/press Tab to step through your Crop Trees/.test(stepOf(STAGE_2, 'review').how));
});

check('P10 competitor strength labels: Strong / Moderate / Low classes with the exact Stand Inspection colours', () => {
  const turntable = src('map/view25d/turntable.js');
  const css = src('multi.css');
  const coding = {};
  for (const name of ['Strong', 'Moderate', 'Low']) coding[name] = turntable.match(new RegExp('  ' + name + ": Object\\.freeze\\(\\{ colour: '(#[0-9a-f]{6})'"))[1];
  assert.deepEqual(coding, { Strong: '#e2603e', Moderate: '#e9a83b', Low: '#86c3cc' }, 'RIVAL_CODING in the Stand Inspection');
  assert.match(css, new RegExp(':root \\{ --rival-strong: ' + coding.Strong + '; --rival-moderate: ' + coding.Moderate + '; --rival-low: ' + coding.Low + '; \\}'));
  assert.match(css, /\.comp-strength\.strength-strong \{ color: var\(--rival-strong\);/);
  assert.match(css, /\.comp-strength\.strength-moderate \{ color: var\(--rival-moderate\);/);
  assert.match(css, /\.comp-strength\.strength-low \{ color: var\(--rival-low\);/);
  const draft = src('panels/fell-draft.js');
  assert.match(draft, /el\('span', \{ class: 'comp-strength' \+ strengthClass\(n\.strength\) \}, n\.strength\)/, 'the label word stays, with its class');
  assert.match(draft, /\['Strong', 'Moderate', 'Low'\]\.includes\(strength\) \? ' strength-' \+ strength\.toLowerCase\(\) : ''/);
  // The engine's own bands match the inspection's (share < 5 Low, < 10 Moderate, else Strong).
  const engine = readFileSync(new URL('../../src/Core/PlayerCompetitionDiagnostics.cs', import.meta.url), 'utf8');
  assert.ok(engine.includes('share < 5.0 ? "Low" : share < 10.0 ? "Moderate" : "Strong"'));
});

check('P11 tutorial card fonts are one step up (+.1rem body, +.12rem heading); no "Next" tag; a highlighted side tab keeps its ring inside the panel', () => {
  const css = src('multi.css');
  const want = [
    [/\.tutorial-dock \.tutorial-dock-title \{ color: var\(--s2-butter\); font-size: \.82rem;/, 'kicker .72 -> .82rem'],
    [/\.tutorial-dock \.tutorial-step-prompt \{[^}]*font-size: 1\.54rem; font-weight: 500; line-height: 1\.2; \}/, 'heading 1.42 -> 1.54rem'],
    [/\.tutorial-dock \.tutorial-step-note \{ color: var\(--muted\); font-size: \.96rem; line-height: 1\.5; \}/, 'note .86 -> .96rem'],
    [/\.tutorial-dock \.tutorial-why > summary \{ min-height: 32px;[^}]*font-size: \.94rem;/, 'Show me how / Why .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-step \.actions:not\(\.tutorial-step-actions\) button \{ min-height: 32px; font-size: \.96rem; \}/, 'card buttons .86 -> .96rem'],
    [/\.tutorial-dock \.tutorial-why\[open\] > p \{[^}]*font-size: \.94rem; \}/, 'why text .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-how \{[^}]*font-size: \.94rem; \}/, 'how text .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-check-status \{[^}]*font-size: \.9rem; \}/, 'status line .8 -> .9rem'],
    [/\.tutorial-dock \.tutorial-intro \{ margin: 0 0 \.1rem; font-size: \.9rem; \}/, 'intro .8 -> .9rem'],
    [/button\.tutorial-dock-toggle \{[^}]*font-size: \.86rem; \}/, 'dock toggle .76 -> .86rem'],
    [/  \.tutorial-dock \.tutorial-step-prompt \{ font-size: 1\.3rem; \}\n  \.tutorial-dock \.tutorial-step-note \{ font-size: \.9rem; line-height: 1\.45; \}/, '< 1600 px: heading 1.18 -> 1.3rem, note .8 -> .9rem'],
  ];
  for (const [pattern, label] of want) assert.match(css, pattern, label);
  // Playtest UI pass 2026-12-12: the gold "Next" tag (a ::after pill) is gone everywhere; the outline ring and the
  // screen-reader cue (#next-action-cue) stay.
  assert.ok(!/\[data-next-action\]::after|\[data-next-action\]::before/.test(css), 'no "Next" tag pseudo-element on the highlight');
  assert.match(css, /\[data-next-action\] \{ outline: 3px solid var\(--gold-edge\) !important;/, 'the highlight keeps its gold outline');
  assert.ok(src('multi.html').includes('<span id="next-action-cue" class="sr-only">Next tutorial action</span>'), 'screen-reader cue kept');
  assert.match(css, /\.workspace\.fullscreen \.side \.view-tabs > \[data-next-action\] \{ outline-offset: -3px; \}/);
  // A definite height cap, so a long step scrolls inside the card instead of running over the lens bar.
  assert.match(css, /\.ov-left > \.tutorial-dock \{ width: var\(--s2-card-w\); max-width: none; max-height: calc\(100vh - var\(--s2-rail-top\) - var\(--s2-foot-h\) - 2 \* var\(--s2-gap\)\);/);
  assert.ok(!/style=/.test(src('multi.html').slice(src('multi.html').indexOf('<section id="overlays-panel"'), src('multi.html').indexOf('<section id="map-key-panel"'))));
});

console.log('stage1-polish: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
