// Stage 1 playtest polish (2026-12-11): static contracts for the lesson copy, the step order, the paragraph mechanism, the
// sequential release highlight, the competitor rank colours and the tutorial card's font step.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab: node tests/stage1-playtest-polish/stage1-polish.test.mjs
// The rendered behaviour (fonts in pixels, the unclipped tag, five competitors above the fold, the keys, Tab and the ×)
// is checked in a real browser by tests/stage1-playtest-polish/drive-stage1-polish.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON as STAGE_1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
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

check('P01 two assisted choices precede the overview, both halves and a single execution', () => {
  assert.deepEqual(STAGE_1.steps.map(s => s.id), ['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two',
    'marks-above', 'competitor-icons', 'rack1-framework', 'walk-mark', 'rack-overview', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'advance1']);
});
check('P02 the opening has a desktop and a map orientation', () => {
  const opening = STAGE_1.steps[0];
  assert.match(opening.how, /Walk This Rack in 3D.*Stand Map/);
  assert.doesNotMatch(opening.how, /WASD|Field Lens|tablet/i);
  assert.equal(opening.overhead.how, 'These two racks are your stand. Start in Rack 1. Overhead (O) shows where crowns meet. Click a tree to see its details in the Tree panel.');
});
check('P03 marking teaches a decision about a rival', () => {
  assert.match(stepOf(STAGE_1, 'mark').how, /Tick one rival.*or two.*Add to Fell/);
  assert.doesNotMatch(copyOf(STAGE_1), /R1-93/);
});
check('P04 Habitat Trees use real keys and the visible overlay', () => {
  assert.match(stepOf(STAGE_1, 'habitat').how, /press H/);
  assert.match(stepOf(STAGE_1, 'rack2-habitat').how, /Show Habitat Candidates/);
});
check('P05 the map half uses visible suggestions and draft actions only', () => {
  const main = src('main.js');
  assert.match(stepOf(STAGE_1, 'rack1-framework').how, /Show Crop Candidates/);
  assert.match(main, /'rack1-framework': draftingWaveControl,/);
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

check('P07 paragraphs: runner.js splits note, guidance, Why, intro and completion text on blank lines into <p> elements', () => {
  const runner = src('tutorial/runner.js');
  assert.match(runner, /export function paragraphsOf\(text\) \{\n\s*return String\(text \|\| ''\)\.split\(\/\\n\\s\*\\n\/\)/);
  assert.match(runner, /\.\.\.paragraphs\(step\.note, \{ class: 'tutorial-step-note' \}\)/);
  assert.match(runner, /const how = el\('div', \{ id: 'tutorial-how', class: 'tutorial-how' \}, \.\.\.howParts\);/);
  assert.match(runner, /\.\.\.paragraphs\(step\.why\)\);/);
  assert.match(runner, /\.\.\.paragraphs\(lesson\.intro\)/);
  // Sub-Job 2B (2026-12-25): the History drawer tip is its own short lesson text, because the card's note also covers later work.
  assert.match(runner, /historyTip\.textContent = step\?\.historyTip \|\| '';/);
  assert.ok(!/innerHTML/.test(runner), 'built with DOM calls, never HTML strings');
});

check('P08 the paragraph sweep: no dense block left in any lesson (each paragraph under ~600 characters or two sentences)', () => {
  const dense = [];
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3, STAGE_4, TIMBER, CONTROLS]) {
    for (const step of lesson.steps) for (const field of ['note', 'how', 'why']) {
      for (const p of paragraphs(step[field])) {
        const sentences = p.split(/(?<=[.!?])\s+(?=[A-Z“"(])/).length;
        if (p.length > 600 || (p.length > 420 && sentences >= 4)) dense.push(lesson.lessonId + '/' + step.id + '.' + field + ' (' + p.length + ')');
      }
    }
  }
  assert.deepEqual(dense, []);
});

check('P09 no Prev / Next candidate stepper in any tutorial copy; Stage 1 teaches Tab as the way to step', () => {
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3, STAGE_4, TIMBER, CONTROLS]) {
    assert.ok(!/Next >|< Prev|Previous candidate|candidate stepper|stepper appears/.test(copyOf(lesson)), lesson.lessonId);
  }
  // Playtest UI pass 2026-12-12: the candidate walk-through moved from Stage 2 into Stage 1 (Overlays step and quick keys);
  // Stage 2 uses Tab to step through the Crop Trees already marked.
  assert.ok(/Tab visits suggestions/.test(stepOf(STAGE_1, 'rack1-framework').how));
  assert.ok(/Tab visits the next marked tree/.test(stepOf(STAGE_2, 'review').how));
});

check('P10 competitor strength labels keep their words and use the exact Stand Inspection rank palette', () => {
  const turntable = src('map/view25d/turntable.js');
  const css = src('multi.css');
  const draft = src('panels/fell-draft.js');
  assert.ok(src('map/contract.js').includes("COMPETITOR_COLOURS = Object.freeze(['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268'])"));
  assert.ok(turntable.includes('const colour = COMPETITOR_COLOURS[rival.rank - 1]'));
  assert.ok(draft.includes("row.style.setProperty('--rank-colour', COMPETITOR_COLOURS[index])"));
  assert.match(css, /\.comp-row \.comp-strength \{ color: var\(--rank-colour\);/);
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
    [/\.tutorial-dock \.tutorial-why > summary \{ min-height: 32px;[^}]*font-size: \.94rem;/, 'Why .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-step \.actions button \{ min-height: 32px; font-size: \.96rem; \}/, 'card buttons .86 -> .96rem'],
    [/\.tutorial-dock \.tutorial-why\[open\] > p \{[^}]*font-size: \.94rem; \}/, 'why text .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-how \{[^}]*font-size: \.94rem; \}/, 'how text .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-check-status \{[^}]*font-size: \.9rem; \}/, 'status line .8 -> .9rem'],
    [/\.tutorial-dock \.tutorial-intro \{ margin: 0 0 \.1rem; font-size: \.9rem; \}/, 'intro .8 -> .9rem'],
    [/button\.tutorial-dock-toggle \{[^}]*font-size: \.86rem; \}/, 'dock toggle .76 -> .86rem'],
    [/  \.tutorial-dock \.tutorial-step-prompt \{ font-size: 1\.18rem; \}\n  \.tutorial-dock \.tutorial-step-note \{ font-size: \.85rem; line-height: 1\.45; \}/, '< 1600 px (playtest 2026-12-17: slightly smaller so a step fits the narrower card): heading 1.18rem, note .85rem'],
  ];
  for (const [pattern, label] of want) assert.match(css, pattern, label);
  // Playtest UI pass 2026-12-12: the gold "Next" tag (a ::after pill) is gone everywhere; the outline ring and the
  // screen-reader cue (#next-action-cue) stay.
  assert.ok(!/\[data-next-action\]::after|\[data-next-action\]::before/.test(css), 'no "Next" tag pseudo-element on the highlight');
  assert.match(css, /\[data-next-action\] \{ outline: 3px solid var\(--gold-edge\) !important;/, 'the highlight keeps its gold outline');
  assert.ok(src('multi.html').includes('<span id="next-action-cue" class="sr-only">Next tutorial action</span>'), 'screen-reader cue kept');
  assert.match(css, /\.workspace\.fullscreen \.side \.view-tabs > \[data-next-action\] \{ outline-offset: -3px; \}/);
  // A definite height cap, so a long step scrolls inside the card instead of running over the lens bar.
  assert.match(css, /\.ov-left > \.tutorial-dock \{ width: var\(--s2-card-w\); max-width: none; max-height: calc\(100vh - var\(--s2-card-top\) - var\(--foot-space\)\);/);
  assert.ok(!/style=/.test(src('multi.html').slice(src('multi.html').indexOf('<section id="overlays-panel"'), src('multi.html').indexOf('<section id="map-key-panel"'))));
});

console.log('stage1-polish: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
