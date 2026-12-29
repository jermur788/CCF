import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON as chapter1 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as chapter2, STAGE_4 as stage4 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { TOPICS } from '../../src/Ui/multi/encyclopedia/topics.js';
import { CHECKS } from '../../src/Ui/multi/tutorial/checks.js';
import { lightWord } from '../../src/Ui/multi/store.js';

const source = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
const html = source('multi.html');
const css = source('multi.css');
const main = source('main.js');
const plan = source('panels/work-plan.js');
const adapter = source('map/view25d/adapter.js');
const geometry = source('map/view25d/geometry.js');
const interactive = source('modes/interactive.js');
const runner = source('tutorial/runner.js');

assert.match(html, /id="plan-metrics"[^>]*aria-label="Work Plan summary"[\s\S]*?id="plan-sheet-body"[\s\S]*?id="plan-money"[\s\S]*?<details class="work-plan-orders-collapse" open>\s*<summary id="pending-orders-summary">Pending Tree Orders \(0\)<\/summary>\s*<div id="pending-box">[\s\S]*?id="pending-total"[\s\S]*?id="pending-areas"[\s\S]*?<\/details>[\s\S]*?id="approved-box"[\s\S]*?id="approved-areas"/);
assert.match(plan, /const pendingCount = view\.pending\.length \+ pendingP\.length \+ pendingC\.length \+ pendingPl\.length \+ pendingS\.length;/);
assert.match(plan, /byId\('pending-orders-summary'\)\.textContent = 'Pending Tree Orders \(' \+ pendingCount \+ '\)'/);
assert.match(plan, /byId\(plan \? 'approved-box' : 'pending-box'\)/);
assert.match(plan, /const before = p\.before\.basalAreaM2PerHa;\s*const after = p\.after\.basalAreaM2PerHa;\s*const reduction = basalAreaReduction\(before, after\);/);
assert.match(plan, /metric\('Before', fixed\(before, 1\)\), metric\('After', fixed\(after, 1\)\),[\s\S]*?percentForThreshold\(Math.abs\(reduction\)\)/);
for (const metric of ['fells', 'volume', 'basal', 'contractor', 'income', 'net']) {
  assert.ok(plan.includes("'data-metric': '" + metric + "'"), metric);
}
assert.match(css, /\.work-plan-orders-collapse > summary \{[^}]*cursor: pointer/);
assert.match(css, /\.work-plan-orders-collapse > summary:focus-visible \{[^}]*outline:/);
assert.match(css, /#pane-plan \.plan-metric-value \{ white-space: normal; overflow-wrap: anywhere;/);

assert.match(css, /body:has\(#history-drawer:not\(\[hidden\]\)\):has\(#tutorial-dock\[data-tutorial-active="true"\]\) \.ov-left \{\s*z-index: auto;/);
const dockRule = css.match(/body:has\(#history-drawer:not\(\[hidden\]\)\) \.ov-left > #tutorial-dock\[data-tutorial-active="true"\] \{([^}]+)\}/)[1];
assert.match(dockRule, /position: fixed/);
assert.ok(Number(dockRule.match(/z-index: (\d+)/)[1]) > Number(css.match(/\.history-drawer \{[^}]+z-index: (\d+)/)[1]));
assert.match(css, /#history-drawer:not\(\[hidden\]\) \{\s*left: max\(calc\(var\(--history-tutorial-width\) \+ 1\.5rem\)/);
assert.match(css, /@media \(max-width: 68rem\) \{[\s\S]*?height: var\(--history-tutorial-height\);[\s\S]*?#history-drawer:not\(\[hidden\]\) \{\s*top: calc\(var\(--history-tutorial-height\) \+ 1\.5rem\)/);
// 0fa08e261: History is compared at the start of a stage, not on a last Stage 1 card. Stage 4 opens the drawer beside its card.
assert.equal(chapter1.steps.at(-1).id, 'advance1');
assert.deepEqual(LESSONS.flatMap((lesson) => lesson.steps.filter((step) => step.spotlight === 'history').map((step) => lesson.lessonId + '/' + step.id)),
  [stage4.lessonId + '/cycle-rhythm', stage4.lessonId + '/final-history']);

// The first Habitat Tree card names R1-122 and points at its Find button; Rack 2's card, with no example, lights Overlays.
assert.equal(chapter1.steps.find((step) => step.id === 'habitat').exampleTree.button, 'Find R1-122');
assert.equal(chapter1.steps.find((step) => step.id === 'rack2-habitat').spotlight, 'overlays');
assert.match(runner, /const PAGE_CUE_OVERRIDES = \['overlays'/);
assert.match(runner, /if \(show && hasGuidedControl\(step\)\) paintGuidedControl\(step\)/);
assert.match(css, /body:has\(\[data-next-action\]\) \.tutorial-spotlight:not\(\[data-next-action\]\) \{ outline: none/);
assert.match(main, /habitat: \(\) => inspectedLivingTree\(\) \? viaPane\('tree', byId\('habitat-button'\)\) : action\(byId\('tutorial-find-example'\)\),/);
assert.match(runner, /if \(spot === 'overlays' && !state\.candidateFilter\?\.\[filter\][\s\S]{0,80}byId\('overlays-panel'\)\.hidden \? 'overlays-toggle' : 'cand-' \+ filter \+ '-toggle'/);
assert.match(main, /if \(popupId === 'overlays-panel'\) \{[^}]*refreshNextAction\(\);/);
assert.match(main, /'inspect-gap': inspectGapControl/);
const lightCue = main.slice(main.indexOf('function inspectGapControl()'), main.indexOf('const NEXT_ACTION_BY_STEP'));
assert.match(lightCue, /state\.overlay !== 'light'[\s\S]*data-overlay-choice="light"[\s\S]*byId\('overlays-panel'\)\.hidden \? byId\('overlays-toggle'\) : choice[\s\S]*byId\('mode-cell'\)/);
assert.doesNotMatch(lightCue, /regeneration|undergrowth/);
assert.match(main, /'choose-planting': .*state\.lens !== 'regeneration'.*data-lens-btn="regeneration"/);

// Stage 3 of the four-stage course (0fa08e261) compares patches with the Light Guide and says in plain words which species needs
// more light. The engine's own light figures (Phase2Models.cs growth tables, Phase2Rules.cs promotion) are in the two
// encyclopedia topics, so they are checked there. No planting range is invented anywhere.
const topicText = (id) => JSON.stringify(TOPICS.find((topic) => topic.id === id).levels.technical);
assert.match(topicText('european-beech'), /about 35 % of full growth at 0\.1, 65 % at 0\.2 and full growth from 0\.35 upwards/);
assert.match(topicText('european-beech'), /full tree on the map at 3\.5 m tall, with no minimum light/);
assert.match(topicText('sessile-oak'), /about 30 % of full growth at 0\.2, 60 % at 0\.3 and full growth from 0\.5 upwards/);
assert.match(topicText('sessile-oak'), /with no loss to shade from 0\.2 upwards/);
assert.match(topicText('sessile-oak'), /3\.5 m tall and its spot has a light index of at least 0\.2/);
const lessonText = JSON.stringify(chapter2);
assert.ok(!/0\.20–0\.40|0\.40–0\.60/.test(lessonText + topicText('european-beech') + topicText('sessile-oak')), 'no invented planting ranges');
assert.doesNotMatch(lessonText, /\b0\.\d/, 'the cards leave the index figures to the Light Guide and the encyclopedia');
const gap = chapter2.steps.find((step) => step.id === 'inspect-gap');
assert.equal(gap.how, 'Open Overlays and choose Light Guide. The colours show how much light reaches each ground square.');
const planting = chapter2.steps.find((step) => step.id === 'choose-planting');
assert.match(planting.how, /Select Sessile oak or European beech, tick Add 8-year shelter/, 'oak is never locked out');
assert.match(planting.how, /Moderate or Bright for sessile oak.*European beech.*Low light.*Moderate light.*Very shaded.*try a sheltered beech/);
assert.equal(planting.why, 'A shelter helps protect a young tree from browsing. It cannot give the tree more light.');
assert.deepEqual(planting.check, { all: [{ id: 'woodlandIsStarter' }, { id: 'shelteredPlantQueued' }] }, 'the check names no species');
for (const speciesId of ['sessile-oak', 'beech']) {
  const at = { areaId: 'MA-A', xm: 1, zm: 2 };
  assert.equal(CHECKS.shelteredPlantQueued({ ecology: { pendingPlanting: [{ kind: 'Plant', speciesId, ...at }, { kind: 'Shelter', ...at }] } }), true,
    speciesId + ' completes the planting step');
}
assert.deepEqual([.099, .10, .349, .35, .649, .65, 1].map(lightWord),
  ['Very shaded', 'Low', 'Low', 'Moderate', 'Moderate', 'Bright', 'Bright']);
assert.match(interactive, /Simulated light \(Light Index 0\.0–1\.0\) · < 0\.10 Very shaded · 0\.10–< 0\.35 Low · 0\.35–< 0\.65 Moderate · ≥ 0\.65 Bright/);

const young = chapter2.steps.find((step) => step.id === 'inspect-young-trees');
assert.equal(young.how, 'In Regeneration, select a sapling or open More, then Tree list and Planted saplings. Check height, shelter and browsing. Inspect the patch again.');
assert.equal(young.why, 'A young tree can grow, struggle or die. All three outcomes tell you something about the place you chose.');
// The review belongs to the whole woodland: the stage hands on to the course's own overstorey review.
assert.equal(chapter2.completion.note, 'Step back and consider the woodland as a whole.');
assert.match(stage4.steps.find((step) => step.id === 'structure').how, /Compare young growth in Regeneration with the crowns across both racks\./);
assert.doesNotMatch(young.how, /Trees lens/, 'Unified Woodland View: no Trees lens prompt');

const radius = Number(adapter.match(/const SAPLING_PICK_RADIUS_PX = (\d+);/)[1]);
assert.ok(radius >= 12 && radius <= 16);
assert.match(geometry, /plantedPickStems\.push\(\{\s*areaId: aid, juvenileId: pj\.juvenileId,[\s\S]*?topY: Math\.max\(/);
assert.match(adapter, /if \(distance > SAPLING_PICK_RADIUS_PX\) continue;/);
assert.match(adapter, /distancePx === bestDistancePx && depth >= bestDepth/);
assert.match(adapter, /pickableTreeMeshes[\s\S]*?if \(!result && mapMode === 'tree'\) \{\s*const stem = pickPlantedSapling[\s\S]*?if \(!result && currentBuild\.pickableGroundMeshes/);
assert.match(adapter, /hit\.hitKind === 'juvenile' && mapMode === 'tree'\) \{\s*emitIntent\(createMapIntent\(MAP_INTENT_KINDS\.JUVENILE_PICK, \{\s*areaId: hit\.areaId,\s*juvenileId: hit\.juvenileId/);
assert.match(main, /intent\.kind === MAP_INTENT_KINDS\.JUVENILE_PICK\) \{\s*chooseJuvenile\(intent\.areaId, intent\.juvenileId\);/);
assert.match(main, /const btn = event\.target\.closest\('\[data-pj-select\]'\);\s*if \(btn\) chooseJuvenile/);
assert.match(plan, /const pjs = plantedIn\(area\.areaId\);[\s\S]*?j\.promotedTreeId \? 'Promoted '[\s\S]*?data-pj-select/);
for (const label of ['Species', 'Height', 'Age', 'Planted', 'Browse status']) {
  assert.ok(interactive.includes("pair('" + label + "',"), label);
}
assert.match(interactive, /const status = byId\('pj-shelter-state'\);[\s\S]*?status\.textContent = 'Active · Expires Year ' \+ shelter\.expiryYear;[\s\S]*?status\.textContent = 'Unsheltered'/);

console.log('PASS — Chapter 1–2 playtest static contracts (2.1–2.6)');
