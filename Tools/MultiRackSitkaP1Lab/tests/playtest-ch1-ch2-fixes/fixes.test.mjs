import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON as chapter1 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as chapter2 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { lightWord } from '../../src/Ui/multi/store.js';

const source = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
const html = source('multi.html');
const css = source('multi.css');
const main = source('main.js');
const plan = source('panels/work-plan.js');
const adapter = source('map/view25d/adapter.js');
const geometry = source('map/view25d/geometry.js');
const svg = source('map/renderer-svg.js');
const interactive = source('modes/interactive.js');
const runner = source('tutorial/runner.js');

assert.match(html, /id="plan-sheet-body"[^>]*>\s*<h3 class="plan-quote-heading">Quote and impact<\/h3>\s*<dl id="plan-metrics"[^>]*aria-label="Work Plan summary"[^>]*><\/dl>\s*<details class="work-plan-orders-collapse">\s*<summary id="pending-orders-summary">Pending Tree Orders \(0\)<\/summary>\s*<div id="pending-box">[\s\S]*?id="pending-total"[\s\S]*?id="pending-areas"[\s\S]*?<\/details>[\s\S]*?id="approved-box"[\s\S]*?id="approved-areas"/);
assert.match(plan, /const pendingCount = view\.pending\.length \+ pendingP\.length \+ pendingC\.length \+ pendingPl\.length \+ pendingS\.length;/);
assert.match(plan, /byId\('pending-orders-summary'\)\.textContent = 'Pending Tree Orders \(' \+ pendingCount \+ '\)'/);
assert.match(plan, /byId\(plan \? 'approved-box' : 'pending-box'\)/);
assert.match(plan, /basalAreaChange\(p\.before\.basalAreaM2PerHa, p\.after\.basalAreaM2PerHa, 1\)/);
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
assert.ok(chapter1.steps.some((step) => step.id === 'growthResponse'));

assert.equal(chapter1.steps.find((step) => step.id === 'habitat').spotlight, 'overlays');
assert.match(runner, /if \(step\.id !== 'habitat'\) paintInlineSpotlight\(btn\)/);
assert.match(css, /body:has\(\[data-next-action\]\) \.tutorial-spotlight:not\(\[data-next-action\]\) \{ outline: none/);
assert.match(main, /habitat: \(\) => action\(byId\(byId\('overlays-panel'\)\.hidden \? 'overlays-toggle' : 'cand-habitat-toggle'\)\)/);
assert.match(main, /if \(popupId === 'overlays-panel'\) refreshNextAction\(\);/);
assert.match(main, /'inspect-gap': inspectGapControl/);
assert.match(main, /function inspectGapControl\(\) \{\s*if \(state\.lens !== 'regeneration'\) return regenerationControl\(\);\s*if \(state\.overlay !== 'light' && state\.overlay !== 'undergrowth'\) return action\(byId\('overlays-toggle'\)\);\s*return action\(byId\('mode-cell'\)\);/);
assert.match(main, /function regenerationControl\(\) \{\s*return action\(document\.querySelector\('\[data-lens-btn="regeneration"\]'\)\)/);

// S1-50YR: Stage 3 (formerly Chapter 2) states the engine's own light figures (Phase2Models.cs growth tables, Phase2Rules.cs
// promotion, store.js lightWord) instead of the earlier invented 0.20–0.40 / 0.40–0.60 planting ranges, and teaches finding
// dappled pockets for beech rather than felling a wide gap; turning off Crop Candidates moved to the lens step.
const gap = chapter2.steps.find((step) => step.id === 'inspect-gap');
assert.match(gap.note, /Light Index from 0 \(deep shade\) to 1 \(open ground\).*under 0\.10 Very shaded, 0\.10–0\.35 Low, 0\.35–0\.65 Moderate and 0\.65 or more Bright/);
assert.match(gap.note, /European beech reaches its full growth rate from an index of about 0\.35.*two-thirds of it at 0\.2.*a third at 0\.1/);
assert.match(gap.note, /Sessile oak needs about 0\.5 for full growth.*about 30% at 0\.2.*losing trees to shade below 0\.2.*full tree where the index is at least 0\.2/);
assert.ok(!/0\.20–0\.40|0\.40–0\.60/.test(gap.note), 'no invented planting ranges');
assert.match(gap.how, /Light Guide overlay.*Inspect Cell/);
const lensStep = chapter2.steps.find((step) => step.id === 'regen-lens');
assert.ok(/switch off Show Crop Candidates/.test(lensStep.how) && /candidate rings make the ground harder to read/.test(lensStep.note),
  'the lens step turns Crop Candidates off so ground light reads clearly');
const planting = chapter2.steps.find((step) => step.id === 'choose-planting');
assert.match(planting.note, /pick European beech and tick Add 8-year shelter.*first 8 years/);
assert.match(planting.note, /you can choose Sessile oak instead—the game never stops you/);
assert.match(planting.note, /exposed to wind \(storms are switched off in this scenario, but windthrow is a real risk, and later scenarios test it\)/);
assert.match(planting.note, /bramble and bracken grow thick/);
assert.deepEqual(planting.check, { all: [{ id: 'woodlandIsStarter' }, { id: 'broadleafPlantQueued' }] }, 'either broadleaf completes the planting step: oak is never locked out');
assert.deepEqual([.099, .10, .349, .35, .649, .65, 1].map(lightWord),
  ['Very shaded', 'Low', 'Low', 'Moderate', 'Moderate', 'Bright', 'Bright']);
assert.match(interactive, /Simulated light \(Light Index 0\.0–1\.0\) · < 0\.10 Very shaded · 0\.10–< 0\.35 Low · 0\.35–< 0\.65 Moderate · ≥ 0\.65 Bright/);

const young = chapter2.steps.find((step) => step.id === 'inspect-young-trees');
assert.ok(young.note.includes('Advancing time allowed your saplings to take root, but a review cycle belongs to the whole woodland. In practice, this is when a forester checks whether overstorey Crop Trees have closed their crowns and need another light release to keep both their timber growing and light feeding the young broadleaves below.'));
assert.match(young.how, /Select Tree.*click the sapling.*switch briefly to the Trees lens and inspect an original Crop Tree’s crown/);
assert.deepEqual(young.showMe, { lens: 'regeneration', focusId: 'mode-tree' });

const radius = Number(adapter.match(/const SAPLING_PICK_RADIUS_PX = (\d+);/)[1]);
assert.ok(radius >= 12 && radius <= 16);
assert.match(geometry, /plantedPickStems\.push\(\{\s*areaId: aid, juvenileId: pj\.juvenileId,[\s\S]*?topY: Math\.max\(/);
assert.match(adapter, /if \(distance > SAPLING_PICK_RADIUS_PX\) continue;/);
assert.match(adapter, /distancePx === bestDistancePx && depth >= bestDepth/);
assert.match(adapter, /pickableTreeMeshes[\s\S]*?if \(!result && mapMode === 'tree'\) \{\s*const stem = pickPlantedSapling[\s\S]*?if \(!result && currentBuild\.pickableGroundMeshes/);
assert.match(adapter, /hit\.hitKind === 'juvenile' && mapMode === 'tree'\) \{\s*emitIntent\(createMapIntent\(MAP_INTENT_KINDS\.JUVENILE_PICK, \{\s*areaId: hit\.areaId,\s*juvenileId: hit\.juvenileId/);
assert.match(svg, /const mpp = 1 \/ box\.scale;/);
assert.ok(svg.includes('const hitRadius = Math.max(0.45, sSize * 0.6, ' + radius + ' * mpp);'));
assert.match(svg, /class: 'pj-hit', [^\n]+r: hitRadius/);
assert.match(svg, /lastFrame\.mapMode === 'tree' && hit\.juvenileId[\s\S]*?MAP_INTENT_KINDS\.JUVENILE_PICK/);
assert.ok(css.includes(radius + ' CSS px minimum radius'));
assert.match(css, /\.planted-layer \.pj-hit \{[^}]*fill-opacity: 0;[^}]*pointer-events: fill/);
assert.match(main, /intent\.kind === MAP_INTENT_KINDS\.JUVENILE_PICK\) \{\s*chooseJuvenile\(intent\.areaId, intent\.juvenileId\);/);
assert.match(main, /const btn = event\.target\.closest\('\[data-pj-select\]'\);\s*if \(btn\) chooseJuvenile/);
assert.match(plan, /const pjs = plantedIn\(area\.areaId\);[\s\S]*?j\.promotedTreeId \? 'Promoted '[\s\S]*?data-pj-select/);
for (const label of ['Species', 'Height', 'Age', 'Planting year', 'Last browse']) {
  assert.ok(interactive.includes("pair('" + label + "',"), label);
}
assert.match(interactive, /byId\('pj-shelter-state'\)\.textContent = shelter \? 'Expired/);

console.log('PASS — Chapter 1–2 playtest static contracts (2.1–2.6)');
