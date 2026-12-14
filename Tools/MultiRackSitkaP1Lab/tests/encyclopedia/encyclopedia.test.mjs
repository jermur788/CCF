// UI Redesign Slice 4: In-Game Encyclopedia data, cross-references and progressive discovery. Plain Node ESM, no browser:
// it imports the encyclopedia data modules and the tutorial lesson data directly.
// usage (from Tools/MultiRackSitkaP1Lab): node tests/encyclopedia/encyclopedia.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIES, DEPTHS, ENCYCLOPEDIA_TEXT, TOPICS } from '../../src/Ui/multi/encyclopedia/topics.js';
import { EXPLANATION_TOPICS, GUIDED_UNLOCKS, SPECIES_TOPICS, TUTORIAL_TOPICS } from '../../src/Ui/multi/encyclopedia/links.js';
import { allTopicIds, guidedTopicIds, introducedBy, relatedTopicIds, searchTopics, topicById, topicForExplanation, topicForSpecies, topicForTutorialStep, visibleTopicIds } from '../../src/Ui/multi/encyclopedia/discovery.js';
import { initEncyclopedia, isEncyclopediaOpen, openEncyclopedia } from '../../src/Ui/multi/encyclopedia/panel.js';
import { LESSON as CHAPTER1 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as CHAPTER2 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSON as CONTROLS } from '../../src/Ui/multi/tutorial/lessons/controls.js';

let checks = 0;
function ok(name) { checks += 1; console.log('PASS ' + name); }
const ids = allTopicIds();
const sorted = (list) => list.slice().sort();

// ---- 1. the required topic set ------------------------------------------------------------------------------------------
const LENS_PAGES = ['woodland-lens', 'trees-lens', 'regeneration-lens', 'harvesting-lens', 'habitat-lens'];
const CORE_13 = ['ccf', 'extraction-racks', 'sitka-spruce', 'sessile-oak', 'european-beech', 'crop-trees', 'crown-thinning',
  'average-dbh', 'basal-area', 'stand-stability', 'habitat-trees', 'planting-shelters', 'work-plans'];
for (const id of LENS_PAGES) assert.ok(topicById(id), 'lens page ' + id);
for (const lens of ['Woodland', 'Regeneration', 'Harvesting', 'Habitat']) {
  assert.ok(TOPICS.some((t) => t.title === lens + ' Lens' && t.category === 'lenses'), lens + ' Lens title');
}
// Unified Woodland View (Option 1): no Trees lens; its topic id stays as the stem-detail page inside the Woodland lens.
assert.ok(!TOPICS.some((t) => t.title === 'Trees Lens'), 'no Trees Lens page');
assert.equal(topicById('trees-lens').title, 'Reading a Tree', 'trees-lens id kept as Reading a Tree');
assert.ok(!JSON.stringify(TOPICS).includes('Key 2 switches'), 'no stale Trees lens key copy');
ok('one page for every lens: ' + LENS_PAGES.join(', '));
for (const id of CORE_13) assert.ok(topicById(id), 'core topic ' + id);
assert.equal(CORE_13.length, 13);
ok('all 13 Scenario 1 core topics exist');
assert.equal(new Set(ids).size, ids.length, 'topic ids are unique');
assert.equal(ids.length, LENS_PAGES.length + CORE_13.length, 'exactly the 18 planned topics');
assert.deepEqual(sorted(ids), sorted([...LENS_PAGES, ...CORE_13]));
ok('topic ids are unique and the set is exactly 5 lenses + 13 core topics (18)');
const titles = TOPICS.map((t) => t.title);
for (const title of ['Continuous-Cover Forestry (CCF)', 'Extraction Racks', 'Sitka Spruce', 'Sessile Oak', 'European Beech', 'Crop Trees',
  'Crown Thinning & Competition', 'Average Diameter (DBH)', 'Basal Area', 'Stand Stability & Wind', 'Habitat Trees & Deadwood',
  'Planting, Undergrowth & Tree Shelters', 'Work Plans (Mark → Quote → Approve → Execute)']) assert.ok(titles.includes(title), title);
ok('core topic titles match the brief');

// ---- 2. categories, depths, shape ---------------------------------------------------------------------------------------
assert.deepEqual(CATEGORIES.map((c) => c.label), ['Map Lenses', 'Tree Species', 'Measurements & Reading the Stand', 'Silviculture & Work Plans']);
const categoryIds = CATEGORIES.map((c) => c.id);
for (const t of TOPICS) assert.ok(categoryIds.includes(t.category), t.id + ' has a valid category');
for (const id of LENS_PAGES) assert.equal(topicById(id).category, 'lenses');
for (const id of ['sitka-spruce', 'sessile-oak', 'european-beech']) assert.equal(topicById(id).category, 'species');
ok('every topic has one of the four categories; lenses and species are grouped correctly');
assert.deepEqual(DEPTHS.map((d) => d.label), ['Everyday', 'Practical', 'Technical']);
const blockText = (block) => (typeof block === 'string' ? block : block.h ? block.h : block.list.join(' '));
for (const t of TOPICS) {
  assert.ok(typeof t.title === 'string' && t.title.trim(), t.id + ' title');
  assert.ok(typeof t.summary === 'string' && t.summary.trim(), t.id + ' summary');
  assert.ok(Array.isArray(t.keywords) && t.keywords.length >= 3, t.id + ' keywords');
  for (const depth of DEPTHS) {
    const blocks = t.levels[depth.id];
    assert.ok(Array.isArray(blocks) && blocks.length > 0, t.id + ' ' + depth.id + ' is non-empty');
    for (const block of blocks) {
      const valid = (typeof block === 'string' && block.trim()) || (block && typeof block.h === 'string' && block.h.trim()) ||
        (block && Array.isArray(block.list) && block.list.length > 0 && block.list.every((item) => typeof item === 'string' && item.trim()));
      assert.ok(valid, t.id + ' ' + depth.id + ' block shape');
    }
  }
  assert.deepEqual(Object.keys(t.levels).sort(), ['everyday', 'practical', 'technical'], t.id + ' has exactly three depths');
  // Everyday: two or three plain sentences.
  const everyday = t.levels.everyday.map(blockText).join(' ');
  const sentences = everyday.split(/(?<=[.!?])\s+/).filter((s) => s.trim()).length;
  assert.ok(sentences >= 2 && sentences <= 3, t.id + ' everyday has 2-3 sentences (found ' + sentences + ')');
}
ok('every entry has non-empty Everyday / Practical / Technical text; Everyday is 2-3 sentences');

// ---- 3. guardrail 7: no raw engine labels, calibration tags or placeholders in player-facing copy ------------------------
const FORBIDDEN = ['GAMEPLAY CALIBRATION', 'ENGINE READOUT', 'Modelled light · not calibrated PAR', 'Hegyi Competition Index (CI)',
  'Hegyi CI', 'Hegyi', 'Part 2 slot', 'StormModel', 'WorkPlanOpen', 'StandCannotAdvance', 'TRANSFER', 'SIMULATION ABSTRACTION',
  'ORDINAL', 'NEW OWNER RULE', 'k10a10', 'PAR', 'calibrat', 'to be confirmed', 'TBC', 'TODO', '[C]', '[G]', 'D-050', 'D-061',
  'D-094', 'D-095', 'GrowingSpace', 'CropCandidate', 'ReachedReviewYear'];
const allCopy = [JSON.stringify(TOPICS), JSON.stringify(ENCYCLOPEDIA_TEXT), JSON.stringify(CATEGORIES), JSON.stringify(DEPTHS)].join('\n');
for (const word of FORBIDDEN) {
  const hit = word === 'PAR' ? /\bPAR\b/.test(allCopy) : word === 'calibrat' ? /calibrat/i.test(allCopy) : allCopy.includes(word);
  assert.ok(!hit, 'forbidden text in encyclopedia copy: ' + word);
}
ok('no Guardrail 7 strings, calibration tags, decision ids or "to be confirmed" markers in any copy (' + FORBIDDEN.length + ' patterns)');
assert.ok(!/https?:\/\//.test(allCopy) && !/\bet al\b|\(\d{4}\)/.test(allCopy), 'no web addresses or invented citations');
ok('no web addresses or citation-style references in the copy');
assert.ok(!/\b(color|center|meter|organize|behavior|favor)\b/i.test(allCopy), 'UK English spellings');
ok('UK English spellings (no color/center/meter/organize/behavior/favor)');
// The H/D cut-offs the design mock-up guessed (80 and 100) are not engine thresholds; the copy must not present them as such.
assert.ok(!/\b(above|over|exceeds?|beyond)\s+(80|100)\b/i.test(allCopy) && !/\b80\s*(–|-|to)\s*100\b/.test(allCopy), 'no invented H/D thresholds');
ok('no invented slenderness thresholds (80 / 100) in the copy');

// ---- 4. cross-links resolve ---------------------------------------------------------------------------------------------
for (const t of TOPICS) {
  assert.ok(Array.isArray(t.related) && t.related.length > 0, t.id + ' has related topics');
  for (const other of t.related) {
    assert.ok(topicById(other), t.id + ' related ' + other + ' resolves');
    assert.notEqual(other, t.id, t.id + ' does not relate to itself');
  }
  assert.equal(new Set(t.related).size, t.related.length, t.id + ' related ids are unique');
}
ok('every related-topic id resolves (and none points to itself)');

// ---- 5. single-source mappings: tutorial steps, explanations, species ---------------------------------------------------
const storeSource = readFileSync(new URL('../../src/Ui/multi/store.js', import.meta.url), 'utf8');
const explanationBlock = storeSource.slice(storeSource.indexOf('export const EXPLANATIONS'), storeSource.indexOf('export const SHORTCUTS'));
const explanationKeys = [...explanationBlock.matchAll(/^\s{4}'([a-z-]+)': Object\.freeze\(/gm)].map((m) => m[1]);
assert.ok(explanationKeys.length >= 8, 'read the EXPLANATIONS keys from store.js');
assert.deepEqual(sorted(Object.keys(EXPLANATION_TOPICS)), sorted(explanationKeys), 'every pinned explanation maps to a topic');
for (const [key, topicId] of Object.entries(EXPLANATION_TOPICS)) {
  assert.ok(topicById(topicId), key + ' -> ' + topicId);
  assert.equal(topicForExplanation(key), topicId);
}
ok('every pinned explanation (' + explanationKeys.length + ') maps to an existing topic');
// Wave 2 (2026-12-11): the Overlays step's topic mapping now exists, so the temporary NO_TOPIC_YET exemption is gone and every
// step of Chapter 1, Chapter 2 and the controls lesson must deep-link to a topic.
assert.equal(topicForTutorialStep('01-reading-releasing', 'overlays'), 'woodland-lens', 'the Overlays step links to the Woodland lens page');
assert.equal(topicForTutorialStep('01-reading-releasing', 'inspect'), 'crown-thinning', 'the Stand Inspection step links to Crown thinning');
for (const lesson of [CHAPTER1, CHAPTER2, CONTROLS]) {
  for (const step of lesson.steps) {
    const topicId = topicForTutorialStep(lesson.lessonId, step.id);
    assert.ok(topicId && topicById(topicId), lesson.lessonId + '/' + step.id + ' has a "Why does this matter?" topic');
    assert.ok(typeof step.why === 'string' && step.why.trim(), lesson.lessonId + '/' + step.id + ' has a reason to quote');
  }
}
for (const key of Object.keys(TUTORIAL_TOPICS)) {
  const [lessonId, stepId] = key.split('/');
  const lesson = [CHAPTER1, CHAPTER2, CONTROLS].find((l) => l.lessonId === lessonId);
  assert.ok(lesson && lesson.steps.some((s) => s.id === stepId), key + ' names a real tutorial step');
}
ok('every tutorial step of Chapter 1, Chapter 2 and the controls lesson deep-links to a topic, and no mapping names a missing step');
assert.equal(topicForSpecies('sitka-spruce'), 'sitka-spruce');
assert.equal(topicForSpecies('sessile-oak'), 'sessile-oak');
assert.equal(topicForSpecies('beech'), 'european-beech');
assert.equal(topicForSpecies('scots-pine'), null);
assert.equal(topicForSpecies('toString'), null, 'prototype keys never match');
assert.equal(topicForTutorialStep('constructor', 'x'), null);
for (const topicId of Object.values(SPECIES_TOPICS)) assert.ok(topicById(topicId));
ok('species links: Sitka, oak and beech open their pages; species without a page and prototype keys return null');

// ---- 6. progressive discovery --------------------------------------------------------------------------------------------
const CH1 = CHAPTER1.lessonId;
const CH2 = CHAPTER2.lessonId;
const ch1Steps = CHAPTER1.steps.map((s) => s.id);
const ch2Steps = CHAPTER2.steps.map((s) => s.id);
const atStep = (lesson, stepIds, active) => ({ lessonId: lesson, activeStepId: active, completedStepIds: stepIds.slice(0, stepIds.indexOf(active)), completed: false });
const CH1_START = ['woodland-lens', 'trees-lens', 'extraction-racks', 'sitka-spruce', 'crop-trees', 'crown-thinning', 'average-dbh', 'basal-area', 'work-plans'];
const start1 = guidedTopicIds(atStep(CH1, ch1Steps, 'observe'));
for (const id of CH1_START) assert.ok(start1.includes(id), 'Chapter 1 start opens ' + id);
for (const id of ['stand-stability', 'habitat-trees', 'regeneration-lens', 'sessile-oak', 'european-beech', 'planting-shelters', 'harvesting-lens', 'habitat-lens']) {
  assert.ok(!start1.includes(id), 'Chapter 1 start keeps ' + id + ' for later');
}
ok('Chapter 1 start opens Woodland and Trees lenses, Racks, Sitka, Crop Trees, Crown Thinning, Average DBH, Basal Area and Work Plans (' + start1.length + ' topics), and nothing from later');
const chapter1Visible = visibleTopicIds(start1).slice();
const woodlandLens = topicById('woodland-lens');
const workPlans = topicById('work-plans');
assert.deepEqual(relatedTopicIds(woodlandLens, chapter1Visible), ['trees-lens', 'extraction-racks', 'basal-area']);
assert.deepEqual(relatedTopicIds(workPlans, chapter1Visible), ['crown-thinning', 'crop-trees', 'extraction-racks']);
ok('guided related links omit Regeneration and Harvesting at the Chapter 1 start');
const browsingAll = visibleTopicIds(start1, true);
assert.deepEqual(relatedTopicIds(woodlandLens, browsingAll), woodlandLens.related);
assert.deepEqual(relatedTopicIds(workPlans, browsingAll), workPlans.related);
assert.deepEqual(visibleTopicIds(start1), chapter1Visible, 'Show all never alters the reached set');
ok('Show all topics exposes every related link without altering guided discovery');
// PLAYTEST FIXES 20261207 reordered the opening: the competitors step now comes before the habitat step, so Stand Stability
// & Wind is already open by the time the habitat step is reached.
const atCompetitors = guidedTopicIds(atStep(CH1, ch1Steps, 'competitors'));
assert.ok(atCompetitors.includes('stand-stability'), 'Stand Stability & Wind opens at the competitors step');
assert.ok(!atCompetitors.includes('habitat-trees'), 'Habitat Trees stays closed until its own step');
const atHabitat = guidedTopicIds(atStep(CH1, ch1Steps, 'habitat'));
assert.ok(atHabitat.includes('habitat-trees'), 'Habitat Trees opens at the habitat step');
assert.ok(atHabitat.includes('stand-stability'), 'the earlier competitors unlock stays open');
const ch1Done = guidedTopicIds({ lessonId: CH1, activeStepId: null, completedStepIds: ch1Steps, completed: true });
assert.ok(ch1Done.includes('stand-stability') && !ch1Done.includes('regeneration-lens'));
ok('Chapter 1 opens Habitat Trees at its habitat step and Stand Stability & Wind at its competitors step; Chapter 2 topics stay closed');
const start2 = guidedTopicIds(atStep(CH2, ch2Steps, 'regen-lens'));
for (const id of ['regeneration-lens', 'sessile-oak', 'european-beech', 'planting-shelters', 'habitat-trees']) assert.ok(start2.includes(id), 'Chapter 2 opens ' + id);
for (const id of ch1Done) assert.ok(start2.includes(id), 'Chapter 2 keeps Chapter 1 topic ' + id);
assert.ok(!start2.includes('harvesting-lens') && !start2.includes('habitat-lens'), 'Harvesting and Habitat lenses stay outside Scenario 1');
ok('Chapter 2 adds Regeneration lens, Sessile oak, European beech, Planting & Shelters and Habitat Trees on top of Chapter 1');
for (const lesson of [CHAPTER1, CHAPTER2]) {
  for (const step of lesson.steps) {
    const open = guidedTopicIds(atStep(lesson.lessonId, lesson.steps.map((s) => s.id), step.id));
    assert.ok(open.includes(topicForTutorialStep(lesson.lessonId, step.id)), lesson.lessonId + '/' + step.id + ' deep-links only to an opened topic');
  }
}
ok('every "Why does this matter?" link points at a topic already open at that step');

// ---- 6b. Chapter 1 playtest-fix flow and copy (PLAYTEST FIXES 20261207) ---------------------------------------------------
// The owner's notes asked for: camera controls early; Crop Tree → its competitors → its Habitat Tree; one crowding wording;
// one first-thinning goal of at least 15 %; and a post-advance read that points at History rather than Learn.
const ch1Order = CHAPTER1.steps.map((s) => s.id);
// Stage 1 playtest polish 2026-12-11: the Overlays step sits between the inspect step and the first Crop Tree. Playtest UI
// pass 2026-12-12: the hand release (crop, competitors, mark) and the Habitat Tree come first, then the fast workflow
// (inspect: Stand Inspection; wave1: the quick keys), then the restored "up to about 20%" step (thin20) before execute.
assert.deepEqual(ch1Order, ['camera', 'observe', 'trees', 'overlays', 'crop', 'competitors', 'mark', 'habitat', 'inspect', 'wave1', 'thin20',
  'execute1', 'advance1', 'historyOpen', 'growthResponse', 'historyFinale']);
ok('Chapter 1 opens with a camera step and keeps the crop → competitors → mark → habitat order');

const stepOf = (id) => CHAPTER1.steps.find((s) => s.id === id);
const camera = stepOf('camera');
// Locked key map 2026-12-10: the pad's buttons are named as buttons, and the pan keys are W A S D and the arrows (E is next rack).
assert.ok(/N, S, E and W buttons on the pan pad/.test(camera.note) && /W A S D and arrow keys/.test(camera.note),
  'camera step names the on-screen pan pad and the pan keys');
// Playtest polish 20261207: map/view25d/adapter.js maps left-drag to pan and right-drag to orbit (CAMERA_MOUSE_BUTTONS).
assert.ok(/left mouse button to pan/.test(camera.note) && /right button to orbit/.test(camera.note) &&
  /scroll wheel to zoom/.test(camera.note), 'camera step names the 2.5D drag directions and wheel zoom');
assert.ok(/Q or E/.test(camera.how) && /\[ and \]/.test(camera.how) && /\bM\b/.test(camera.how) && /\bT\b/.test(camera.how) && /\?/.test(camera.how),
  'camera step names the real keyboard shortcuts (Q / E and [ ] rack focus, M single rack, T overhead, ? keys)');
const cropStep = stepOf('crop');
assert.ok(/Show Crop Candidates/.test(cropStep.note) && /Show Habitat Candidates/.test(cropStep.note),
  'the first Crop Tree step introduces both candidate overlays');
// Candidate Crop Tree coverage (engine CropCandidateSpacing): plain wording for the base rule, the patch fallback (only
// when an eligible stem is available) and what is never offered; the old "Class A in the largest fifth" jargon is gone.
assert.ok(/biggest, straightest trees with strong crowns/.test(cropStep.note) &&
  /best eligible tree in that patch when one is available/.test(cropStep.note) &&
  !/no wide gap is left unworked|covers the whole stand with no wide gaps/.test(cropStep.note) &&
  /never suggests a forked or badly formed stem, a tree shaded out under the canopy, a Habitat Tree or a tree already in the Fell plan/.test(cropStep.note) &&
  !/largest fifth/.test(cropStep.note) && /forks, heavy branching/.test(cropStep.note),
  'the candidate reason matches the engine rule in plain words (best stems, patch fallback when eligible stem available, never poor form / suppressed / Habitat / fell-queued) and the habitat shortlist names forks');
assert.ok(!/10.12 m|10 to 12 m|largest fifth/.test(CHAPTER1.intro + ' ' + CHAPTER1.steps.map((s) => [s.note, s.how, s.why].join(' ')).join(' ')),
  'no 10–12 m spacing or "largest fifth" wording survives in Stage 1');
assert.ok(/5 to 7 metres apart/.test(CHAPTER1.intro) && /5 to 7 metres apart/.test(cropStep.why), 'Stage 1 suggests a roughly 5 to 7 m Crop Tree framework');
const markingStep = stepOf('mark');
assert.ok(/crowding share/.test(markingStep.how) && !/\bCI share\b/.test(markingStep.how), 'the marking step says crowding share');
// S1-50YR: Stage 1 teaches the first release through the right-hand panel (tick the boxes, Add to Fell plan). Playtest UI pass
// 2026-12-12: the 1–5 keys, Spacebar and right-click moved from Stage 2 into Stage 1, taught only in the quick-keys step
// (wave1), after the hand release.
assert.ok(/tick the boxes/.test(markingStep.how) && /Add to Fell plan/.test(markingStep.how),
  'the Stage 1 marking step names the panel route (tick boxes, Add to Fell plan)');
assert.deepEqual(CHAPTER1.steps.filter((s) => /Press 1 to 5|Spacebar|right-click/i.test(s.how + ' ' + s.note)).map((s) => s.id), ['wave1'],
  'Stage 1 teaches the release shortcuts (1–5, Spacebar, right-click) only in the quick-keys step');
assert.ok(ch1Order.indexOf('wave1') > ch1Order.indexOf('mark') && ch1Order.indexOf('wave1') > ch1Order.indexOf('habitat'),
  'the quick keys come after the hand release and the Habitat Tree');
// Wave 2: the middle click's only job now is opening the Stand Inspection, taught in the one 'inspect' step.
assert.deepEqual(CHAPTER1.steps.filter((s) => /middle-click/i.test([s.prompt, s.note, s.how, s.why].join(' '))).map((s) => s.id), ['inspect'],
  'only the Stand Inspection step teaches the middle-click');
assert.equal(markingStep.howTopic, 'crown-thinning');
assert.equal(topicForTutorialStep(CH1, 'mark'), markingStep.howTopic, 'the how link and the reason link agree');
const chapter1Copy = CHAPTER1.steps.map((s) => [s.prompt, s.note, s.how, s.why].join(' ')).join(' ');
assert.ok(!/CI share/.test(chapter1Copy), 'no "CI share" survives anywhere in the chapter copy');
assert.ok(!/select 4 Crop Trees/i.test(chapter1Copy), 'the "select 4 Crop Trees" instruction is gone');
const waveStep = stepOf('wave1');
// S1-50YR replaced the old "at least 15%" first-thinning goal: about 20% is an upper guardrail for wind, and nothing is
// asked for below it. No step checks a minimum reduction.
assert.ok(!/at least 15%|15–25%|15\.0%/.test(chapter1Copy), 'no 15% thinning floor anywhere in the Stage 1 copy');
assert.ok(/about 20%/.test(waveStep.note) && /upper limit/.test(waveStep.note) && /wind/.test(waveStep.note),
  'the release step frames about 20% as an upper limit for wind');
// Locked first-thinning framework calibration (2026-12-13): two rivals per Crop Tree is the suggested first thinning (about
// 15–20% of basal area) and one is a valid lighter cut, distinct from the step gate (at least 4 Crop Trees and 4 fells).
assert.ok(/1 or 2 rivals/.test(markingStep.prompt), 'the hand-release prompt allows 1 or 2 rivals (matching its lighter-cut note)');
assert.ok(/at least 4 Crop Trees and 4 fells in total/.test(waveStep.note) && !/each with its two strongest rivals in the Work Plan/.test(waveStep.note) &&
  /two strongest rivals/.test(waveStep.note) && /15–20% of the basal area/.test(waveStep.note) &&
  /just one is a valid lighter thinning/.test(waveStep.note) && /5–7 m apart/.test(waveStep.note),
  'the release step separates the 4 Crop Trees / 4 fells gate from the suggested two rivals (about 15–20%), one as a lighter cut, roughly 5–7 m apart');
assert.ok(waveStep.progress && waveStep.progress.kind === 'cropRelease', 'the release step keeps its engine-count progress');
assert.equal(stepOf('execute1').baselineFrom, 'crop', 'the thinning step counts every execution since the first Crop Tree step');
assert.equal(stepOf('thin20').baselineFrom, 'crop', 'the restored ~20% step reads the same baseline');
assert.equal(stepOf('thin20').progress.params.guardrail, 20, 'the restored ~20% step shows the 20% guardrail live');
assert.equal(stepOf('execute1').check.all.some((part) => part.id === 'thinningReductionReached'), false,
  'the thinning step no longer checks a minimum reduction');
assert.equal(stepOf('execute1').progress.params.guardrail, 20, 'the thinning step carries the 20% guardrail for its caution');
const growth = stepOf('growthResponse');
assert.ok(/History/.test(growth.how) && !/Then vs\. Now/.test(growth.note + growth.how + growth.why),
  'the post-advance read points at History, not at Learn\'s Then vs. Now');
assert.deepEqual(growth.showMe, { focusId: 'history-open' }, 'Show me how opens the History control');
for (const step of CHAPTER1.steps) {
  if (!step.howTopic) continue;
  const open = guidedTopicIds(atStep(CH1, ch1Steps, step.id));
  assert.ok(open.includes(step.howTopic), 'Chapter 1/' + step.id + ' how link points at an opened topic');
}
ok('Stage 1 copy: camera controls early, candidate overlays, crowding wording, panel-only release, a 20% upper guardrail (no floor) and a History pointer');

assert.equal(guidedTopicIds(null), null, 'no lesson: every topic');
assert.equal(guidedTopicIds({ lessonId: CONTROLS.lessonId, activeStepId: CONTROLS.steps[0].id, completedStepIds: [], completed: false }), null, 'controls lesson: every topic');
assert.equal(guidedTopicIds({ lessonId: 'unknown-lesson', activeStepId: null, completedStepIds: [], completed: false }), null);
ok('Free Play (no lesson), Just Show Me the Controls and unknown lessons open every topic (null = no "New" badges)');
for (const lessonId of Object.keys(GUIDED_UNLOCKS)) {
  const chapter = GUIDED_UNLOCKS[lessonId];
  for (const id of [...chapter.atStart, ...Object.values(chapter.atStep).flat()]) assert.ok(topicById(id), lessonId + ' unlock ' + id + ' resolves');
  for (const stepId of Object.keys(chapter.atStep)) {
    const lesson = [CHAPTER1, CHAPTER2].find((l) => l.lessonId === lessonId);
    assert.ok(lesson.steps.some((s) => s.id === stepId), lessonId + ' unlock step ' + stepId + ' exists');
  }
}
assert.equal(introducedBy('habitat-trees'), 'Chapter 1');
assert.equal(introducedBy('sessile-oak'), 'Chapter 2');
assert.equal(introducedBy('harvesting-lens'), null);
ok('unlock rules name real topics and steps; introducedBy labels later topics with their chapter');
// Discovery is read-only: the input object is not changed.
const input = atStep(CH1, ch1Steps, 'mark');
const frozenCopy = JSON.stringify(input);
guidedTopicIds(input);
assert.equal(JSON.stringify(input), frozenCopy);
ok('discovery never mutates the tutorial progress it reads');

// A refused direct request must exit before it needs the rest of the panel DOM.
const closedPanel = { hidden: true };
globalThis.document = { getElementById: (id) => id === 'encyclopedia' ? closedPanel : null };
try {
  initEncyclopedia({ readTutorial: () => atStep(CH1, ch1Steps, 'observe') });
  assert.equal(openEncyclopedia({ topicId: 'regeneration-lens' }), false);
  assert.equal(isEncyclopediaOpen(), false);
  assert.equal(closedPanel.hidden, true);
} finally {
  delete globalThis.document;
}
ok('a direct request for a locked topic is refused before opening the panel');

// ---- 7. live search -----------------------------------------------------------------------------------------------------
assert.deepEqual(searchTopics(ids, 'basal'), ['basal-area']);
assert.deepEqual(searchTopics(ids, 'BASAL'), ['basal-area'], 'case-insensitive');
assert.ok(searchTopics(ids, 'oak').includes('sessile-oak'));
assert.ok(searchTopics(ids, 'deer').includes('planting-shelters'), 'keyword match');
assert.ok(searchTopics(ids, 'windthrow').includes('stand-stability'), 'keyword match (windthrow)');
assert.deepEqual(searchTopics(ids, ''), ids);
assert.deepEqual(searchTopics(ids, 'zzzz-nothing'), []);
assert.deepEqual(searchTopics(['crop-trees'], 'basal'), [], 'search stays within the visible set');
ok('search filters by title and keywords, case-insensitively, within the visible set');

// ---- 8. served-module registration ---------------------------------------------------------------------------------------
const routes = readFileSync(new URL('../../src/Ui/MultiRoutes.cs', import.meta.url), 'utf8');
const csproj = readFileSync(new URL('../../src/Ui/SitkaP1.Ui.csproj', import.meta.url), 'utf8');
for (const name of ['topics', 'links', 'discovery', 'panel']) {
  const path = 'multi/encyclopedia/' + name + '.js';
  assert.equal(routes.split('("' + path + '"').length - 1, 1, path + ' has exactly one route');
  assert.equal(csproj.split('Include="' + path + '"').length - 1, 1, path + ' has exactly one EmbeddedResource');
}
ok('each encyclopedia module has exactly one route tuple and one EmbeddedResource');
for (const name of ['topics', 'links']) {
  const source = readFileSync(new URL('../../src/Ui/multi/encyclopedia/' + name + '.js', import.meta.url), 'utf8');
  assert.ok(!/^\s*import\s/m.test(source), name + '.js imports nothing (pure data)');
  assert.ok(!/document\.|window\.|localStorage|fetch\(|=>/.test(source.replace(/^\s*\/\/.*$/gm, '')), name + '.js has no DOM, storage, network or functions');
}
ok('topics.js and links.js are pure data (no imports, functions, DOM, storage or network)');

// ---- 9. Crop Tree copy tidy (locked first-thinning framework calibration, 2026-12-13) --------------------------------------
// Plain wording that matches the engine's candidate coverage rules (CropCandidateSpacing): a 5–7 m framework, the patch
// fallback, what is never offered, two rivals for the 15–20% band and one as a lighter cut. No 10–12 m spacing, no
// "largest fifth" jargon, and no promise of the 10 m spacing ring that Wave 2 removed from the stand view.
const topicText = (id) => DEPTHS.flatMap((d) => topicById(id).levels[d.id].map(blockText)).join(' ');
const cropTopics = ['trees-lens', 'crop-trees', 'crown-thinning'].map(topicText).join(' ');
assert.ok(!/10 to 12 m|10–12 m|largest fifth|70–100 Crop Trees|10 m ring/.test(cropTopics),
  'no 10–12 m spacing, "largest fifth", 70–100 per hectare or 10 m ring copy in the Crop Tree topics');
assert.ok(/5 to 7 m apart/.test(topicText('trees-lens')) && /5 to 7 m apart/.test(topicText('crop-trees')), 'both Crop Tree pages suggest a 5–7 m framework');
for (const id of ['trees-lens', 'crop-trees']) {
  const text = topicText(id);
  assert.ok(/biggest, straightest trees with strong crowns/.test(text), id + ' names the base candidate rule plainly');
  assert.ok(/best eligible tree in that patch when one is available/.test(text) &&
    !/no wide gap is left unworked|covers the whole stand with no wide gaps/.test(text),
    id + ' explains the patch fallback only when an eligible stem is available');
  assert.ok(/Class C stem, a suppressed tree/.test(text) && /Habitat Tree or a tree already (in the Fell plan|queued to fell)/.test(text),
    id + ' says poor-form, suppressed, Habitat and fell-queued trees are never offered');
}
for (const id of ['crop-trees', 'crown-thinning']) {
  const text = topicText(id);
  assert.ok(/two strongest direct rivals/.test(text) && /15–20 % of the basal area/.test(text) && /just one is a lighter cut/.test(text),
    id + ' gives two rivals (about 15–20 %) and one as a lighter cut');
}
assert.ok(/15–20 % of the basal area/.test(topicText('basal-area')) && !/15–25\s*%/.test(allCopy),
  'Basal Area aligns with the 15–20 % first-thinning band and no 15–25 % survives in any topic');
assert.ok(!/\blanes?\b/i.test(TOPICS.map((t) => DEPTHS.flatMap((d) => t.levels[d.id].map(blockText)).join(' ')).join(' ')),
  'no player-facing "lane" in any topic (extraction corridors are racks)');
ok('Crop Tree copy: 5–7 m framework, plain candidate rule with patch fallback, two rivals for 15–20 %, one as a lighter cut, racks only');

console.log('ENCYCLOPEDIA-TEST-SUMMARY checks=' + checks + ' failed=0');
