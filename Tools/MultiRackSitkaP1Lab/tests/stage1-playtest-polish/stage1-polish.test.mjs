// Stage 1 playtest polish (2026-12-11): static contracts for the lesson copy, the step order, the paragraph mechanism, the
// sequential release highlight, the competitor rank colours and the tutorial card's font step.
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

// Stage 1 was rewritten after this pass, so the checks below follow the live 15 steps: e1c8f8ccd (six early steps became three,
// numbered-ring icons), 4b2fdf2f2 (stand-metrics, draft-review and History cards, no pruning card), 7ae5b06a1 (Rack 1 in a map
// half and a walk half), 303bed0c1 (Woodland Map wording) and 852f60af6 (Check my marks and the Overhead scan).
// Sub-Job 2B (2026-12-25) adds the two navigation cards and Rack 2's Habitat Tree card and removes the History card.
check('P01 Stage 1 proceeds from hand release to Habitat Tree, Rack 1 halves, Overhead scan and Rack 2 drafts, one execution, then Year 4', () => {
  // Playtest controls pass (2026-12-14): the first thinning is drafted and then approved and executed once in its own step.
  assert.deepEqual(STAGE_1.steps.map((s) => s.id), ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark',
    'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk', 'advance1', 'growthResponse']);
  const crop = stepOf(STAGE_1, 'crop');
  assert.equal(crop.kind, 'action');
  assert.equal(crop.releaseExample, true, 'the highlighted example tree replaces the Overlays spotlight');
  assert.equal(crop.spotlight, undefined);
  for (const id of ['rack1-framework', 'walk-mark', 'rack2-thinning', 'thinning-execute']) {
    assert.equal(stepOf(STAGE_1, id).baselineFrom, 'crop');
  }
  const main = src('main.js');
  const cues = main.slice(main.indexOf('const NEXT_ACTION_BY_STEP'));
  for (const id of ["'stand-metrics'", 'crop', 'mark', 'habitat', "'rack1-framework'", "'walk-mark'", "'overhead-scan'", "'rack2-thinning'",
    "'thinning-execute'"]) {
    assert.ok(cues.split('\n').some((line) => line.trimStart().startsWith(id + ':')), 'next-action cue for ' + id);
  }
});

check('P02 the stand-figures card is two paragraphs (where they are, what they mean) and the marks have their own card; zoom and pan come with the first tree; no Woodland-lens reminder', () => {
  const metrics = stepOf(STAGE_1, 'stand-metrics');
  const parts = paragraphs(metrics.note);
  assert.equal(parts.length, 2);
  assert.ok(/^Avg diameter and Basal area stay at the top of the page all the time/.test(parts[0]) && !/Check my marks/.test(metrics.note), '(a) the figures are always there');
  assert.match(stepOf(STAGE_1, 'check-marks').note, /^Choose Check my marks\./, 'the marks have their own card (S1 reshuffle, 2026-12-25)');
  assert.ok(/^Average DBH is the average width of the trunks at breast height\. Basal Area adds up their cross sections/.test(parts[1]), '(b) the two figures');
  assert.match(metrics.how, /^Look for Avg diameter and Basal area at the top left\./, 'where the figures are');
  assert.match(stepOf(STAGE_1, 'crop').how, /Roll the mouse wheel to zoom and drag with the left button to pan\./);
  assert.match(stepOf(STAGE_1, 'overhead-scan').how, /^Drag to pan along the rack and roll the mouse wheel to zoom\. Press R to reset the view\.$/);
  assert.match(stepOf(CONTROLS, 'select-rack').how, /zoom with its/, 'the zoom buttons are taught by the controls lesson');
  assert.ok(!/Make sure the Woodland lens is active/.test(copyOf(STAGE_1)));
});

check('P03 Steps 2 and 3 read a tree in the Tree tab, then name its numbered competitors on the map and in the panel', () => {
  const crop = stepOf(STAGE_1, 'crop');
  assert.equal(crop.prompt, 'Choose your first Crop Tree in Rack 1.');
  assert.match(crop.note, /In the Tree tab on the right, read its diameter, stem form and crown\./);
  assert.ok(!/Overlays|candidate halos|press G/.test(crop.note + crop.how), 'no Overlays passage before Step 4');
  const mark = stepOf(STAGE_1, 'mark');
  assert.equal(mark.prompt, 'Give your Crop Tree room.');
  assert.ok(/On the Woodland Map, your Crop Tree’s rivals get numbered rings/.test(mark.note) && /Tick #1 in Competitors/.test(mark.note));
  assert.match(mark.how, /Match each numbered tag to its row\./);
  assert.match(stepOf(CONTROLS, 'lenses-tools').how, /G cycles the candidate rings/);
  assert.ok(crop.note.length < 200);
});

check('P04 Stage 1 asks for one Habitat Tree (no "1–2" / "one or two" form) and notes Tab whenever more than one candidate is shown', () => {
  const s1 = copyOf(STAGE_1);
  assert.ok(!/1[–-]2 Habitat|one or two (trees|Habitat)|Habitat Tree or two|tree or two|Mark one or two/i.test(s1), 'no 1–2 Habitat Tree form left');
  assert.equal(stepOf(STAGE_1, 'habitat').prompt, 'Protect the suggested Habitat Tree for wildlife.');
  assert.ok(/One tree in Rack 1 gets a dashed green ring/.test(stepOf(STAGE_1, 'habitat').note));
  assert.ok(/protect a Habitat Tree/.test(STAGE_1.blurb) && !/look inside the stand/.test(STAGE_1.intro), 'Wave 4: no inspection visit');
  // Step 2 shows one example tree and Step 4 one ringed candidate. Every later marking card shows several, so each names Tab.
  assert.match(stepOf(STAGE_1, 'habitat').how, /Tab centres the highlighted candidate/);
  const walk = stepOf(STAGE_1, 'walk-mark');
  for (const [id, card] of [['rack1-framework', stepOf(STAGE_1, 'rack1-framework')], ['walk-mark on the map', walk.overhead], ['walk-mark after the walk', walk.afterWalk]]) {
    assert.match(card.how, /Click a candidate or press Tab to step through them|click each tree or use Tab/i, id + ' teaches Tab candidate navigation');
  }
  assert.deepEqual(stepOf(STAGE_1, 'rack1-framework').fastRhythm.rows[0].keys, ['Tab'], 'the fast rhythm starts with Tab');
  assert.deepEqual(stepOf(STAGE_1, 'habitat').check.all.map((c) => ({ ...c })), [{ id: 'woodlandIsStarter' }, { id: 'rack1Habitat' }],
    'the check asks for the one suggested tree');
});

check('P05 Finish Rack 1 follows the Habitat Tree step in Overhead, names Show Crop Candidates and only drafts', () => {
  const ids = STAGE_1.steps.map((s) => s.id);
  assert.equal(ids.indexOf('rack1-framework'), ids.indexOf('habitat') + 1, 'Wave 4: straight on from the Habitat Tree');
  const fast = stepOf(STAGE_1, 'rack1-framework');
  // Tab steps only through unmarked candidates while Show Crop Candidates is on (otherwise through the rack's Crop Trees),
  // so the step names the switch; the rhythm itself is the Option 1 block.
  assert.match(fast.how, /^Choose Overhead to see the strip\./);
  assert.match(fast.how, /Show Crop Candidates/);
  assert.equal(fast.fastRhythm.back.keys, 'Shift+Tab');
  assert.equal('openPlanAfterRelease' in fast, false, 'the Work Plan never opens by itself');
  const main = src('main.js');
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

check('P07 paragraphs: runner.js splits note, Show me how, Why, intro and completion text on blank lines into <p> elements', () => {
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
  assert.ok(/press Tab to step through them/.test(stepOf(STAGE_1, 'rack1-framework').how));
  assert.equal(stepOf(STAGE_1, 'rack1-framework').fastRhythm.rows[0].action, 'Step to next candidate');
  assert.ok(/press Tab to step through your Crop Trees/.test(stepOf(STAGE_2, 'review').how));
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
    [/\.tutorial-dock \.tutorial-why > summary \{ min-height: 32px;[^}]*font-size: \.94rem;/, 'Show me how / Why .84 -> .94rem'],
    [/\.tutorial-dock \.tutorial-step \.actions:not\(\.tutorial-step-actions\) button \{ min-height: 32px; font-size: \.96rem; \}/, 'card buttons .86 -> .96rem'],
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
  assert.match(css, /\.ov-left > \.tutorial-dock \{ width: var\(--s2-card-w\); max-width: none; max-height: calc\(100vh - var\(--s2-rail-top\) - var\(--s2-foot-h\) - 2 \* var\(--s2-gap\)\);/);
  assert.ok(!/style=/.test(src('multi.html').slice(src('multi.html').indexOf('<section id="overlays-panel"'), src('multi.html').indexOf('<section id="map-key-panel"'))));
});

console.log('stage1-polish: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
