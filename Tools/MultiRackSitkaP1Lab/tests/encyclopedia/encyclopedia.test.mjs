// UI Redesign Slice 4: In-Game Encyclopedia data, cross-references and progressive discovery. Plain Node ESM, no browser:
// it imports the encyclopedia data modules and the tutorial lesson data directly.
// usage (from Tools/MultiRackSitkaP1Lab): node tests/encyclopedia/encyclopedia.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIES, DEPTHS, ENCYCLOPEDIA_TEXT, TOPICS } from '../../src/Ui/multi/encyclopedia/topics.js';
import { EXPLANATION_TOPICS, GUIDED_UNLOCKS, SPECIES_TOPICS, TUTORIAL_TOPICS } from '../../src/Ui/multi/encyclopedia/links.js';
import { allTopicIds, guidedTopicIds, introducedBy, relatedTopicIds, searchTopics, setTopicScope, topicById, topicForExplanation, topicForSpecies, topicForTutorialStep, visibleTopicIds } from '../../src/Ui/multi/encyclopedia/discovery.js';
import { initEncyclopedia, isEncyclopediaOpen, openEncyclopedia } from '../../src/Ui/multi/encyclopedia/panel.js';
import { LESSON as CHAPTER1, STAGE_2 as STAGE2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as CHAPTER2, STAGE_4 as STAGE4 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSON as CONTROLS } from '../../src/Ui/multi/tutorial/lessons/controls.js';
import { LESSONS, lessonById, scenarioOneLessonIds } from '../../src/Ui/multi/tutorial/curriculum.js';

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
assert.equal(ids.length, LENS_PAGES.length + CORE_13.length + 1, 'core topics and icon guide');
assert.deepEqual(sorted(ids), sorted([...LENS_PAGES, ...CORE_13, 'stem-form-icons']));
ok('topic ids are unique and the set is exactly 5 lenses + 13 core topics + 1 icon guide');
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
// Every "Why does this matter?" of Scenario 1 must deep-link to an encyclopedia topic: section 10 at the end checks that.
assert.equal(topicForTutorialStep('01-reading-releasing', 'crop'), 'crop-trees');
assert.equal(topicForTutorialStep('01-reading-releasing', 'mark'), 'crown-thinning');
assert.equal(topicForTutorialStep('01-reading-releasing', 'habitat'), 'habitat-trees');
assert.equal(topicForTutorialStep('01-reading-releasing', 'rack1-framework'), 'crop-trees', 'Finish Rack 1 links to Crop trees');
assert.equal(topicForTutorialStep('01-reading-releasing', 'rack2-thinning'), 'crown-thinning', 'Carry Across to Rack 2 links to Crown thinning');
assert.equal(topicForTutorialStep('01-reading-releasing', 'thinning-execute'), 'work-plans', 'Review, Approve & Execute links to Work plans');
// The eight cards the four-stage course added (2026-12-27, encyclopedia-links/BUILD-HANDOFF.md).
for (const [key, topicId] of Object.entries({
  '01-reading-releasing/look-around': 'trees-lens',
  '01-reading-releasing/solo-one': 'crop-trees',
  's1-02-second-thinning/follow-up': 'crown-thinning',
  's1-02-second-thinning/review': 'average-dbh',
  's1-02-second-thinning/execute': 'crown-thinning',
  '02-bringing-on-next-generation/gap': 'regeneration-lens',
  's1-04-expanding-light/structure': 'ccf',
  's1-04-expanding-light/independent': 'crown-thinning',
})) assert.equal(topicForTutorialStep(...key.split('/')), topicId, key + ' opens its page');
// The cards are read from the live course, every playable stage of Scenario 1, by the runner's own rule: a step with a `why` shows
// "Why does this matter?", and its page is the links.js mapping or the step's own whyTopic. No list of stages is kept here.
const runnerSource = readFileSync(new URL('../../src/Ui/multi/tutorial/runner.js', import.meta.url), 'utf8');
assert.match(runnerSource, /\n {4}if \(step\.why\) \{\n {6}const why = el\('details', \{ class: 'tutorial-why'/, 'the runner shows a reason on every step that has one');
assert.match(runnerSource, /const topicId = topicForTutorialStep\(lesson\.lessonId, step\.id\) \|\| step\.whyTopic;/, 'the runner finds the page this way');
assert.doesNotMatch(runnerSource, /\bwhy:/, 'and never swaps the reason of a card');
const reasonSteps = scenarioOneLessonIds().map(lessonById).flatMap((lesson) => lesson.steps.filter((step) => step.why).map((step) =>
  ({ lesson, step, key: lesson.lessonId + '/' + step.id, topicId: topicForTutorialStep(lesson.lessonId, step.id) || step.whyTopic || null })));
// S1 card decisions (2026-12-27, s1-2d-playtest-fixes2/IMPLEMENTATION-AND-VERIFICATION.md): only the cards with a forestry
// explanation keep one. This is the approved table, so another stage or another reason fails until it is agreed too.
assert.deepEqual(reasonSteps.map((r) => r.key), [
  ...['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'rack1-framework', 'rack2-thinning', 'thinning-execute'].map((id) => '01-reading-releasing/' + id),
  ...['follow-up', 'review', 'execute'].map((id) => 's1-02-second-thinning/' + id),
  ...['gap', 'inspect-gap', 'choose-planting', 'inspect-young-trees'].map((id) => '02-bringing-on-next-generation/' + id),
  ...['structure', 'independent'].map((id) => 's1-04-expanding-light/' + id)]);
// The controls lesson teaches no forestry and has none.
assert.deepEqual(CONTROLS.steps.filter((s) => s.why), []);
for (const { step, key } of reasonSteps) assert.ok(typeof step.why === 'string' && step.why.trim(), key + ' has a reason to quote');
// A page must exist, and Scenario 1 must be able to show it: its scope hides some pages, and a card gets no link to a hidden one.
for (const [key, topicId] of Object.entries(TUTORIAL_TOPICS)) assert.ok(topicById(topicId), key + ' names a real topic');
setTopicScope('demo1');
assert.equal(topicById('harvesting-lens'), null, 'the Scenario 1 scope is on');
for (const { key, topicId } of reasonSteps) if (topicId) assert.ok(topicById(topicId), key + ' names a page that Scenario 1 can open');
setTopicScope(null);
ok('all four Scenario 1 stages explain exactly the agreed cards, every reason has text, and every page they name can be opened there');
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
const start1 = guidedTopicIds(atStep(CH1, ch1Steps, 'crop'));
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
const atCompetitors = guidedTopicIds(atStep(CH1, ch1Steps, 'mark'));
assert.ok(atCompetitors.includes('stand-stability'), 'Stand Stability & Wind opens at the competitors step');
assert.ok(!atCompetitors.includes('habitat-trees'), 'Habitat Trees stays closed until its own step');
const atHabitat = guidedTopicIds(atStep(CH1, ch1Steps, 'habitat'));
assert.ok(atHabitat.includes('stem-form-icons') && !atCompetitors.includes('stem-form-icons'));
assert.equal(topicById('stem-form-icons').title, 'Stem Form & Habitat Icons');
assert.ok(searchTopics(ids, 'forked stem').includes('stem-form-icons'));
assert.ok(atHabitat.includes('habitat-trees'), 'Habitat Trees opens at the habitat step');
assert.ok(atHabitat.includes('stand-stability'), 'the earlier competitors unlock stays open');
const ch1Done = guidedTopicIds({ lessonId: CH1, activeStepId: null, completedStepIds: ch1Steps, completed: true });
assert.ok(ch1Done.includes('stand-stability') && !ch1Done.includes('regeneration-lens'));
ok('Chapter 1 opens Habitat Trees at its habitat step and Stand Stability & Wind at its competitors step; Chapter 2 topics stay closed');
assert.equal(ch2Steps[0], 'gap');
const start2 = guidedTopicIds(atStep(CH2, ch2Steps, 'gap'));
for (const id of ['regeneration-lens', 'sessile-oak', 'european-beech', 'planting-shelters', 'habitat-trees']) assert.ok(start2.includes(id), 'Chapter 2 opens ' + id);
for (const id of ch1Done) assert.ok(start2.includes(id), 'Chapter 2 keeps Chapter 1 topic ' + id);
assert.ok(!start2.includes('harvesting-lens') && !start2.includes('habitat-lens'), 'Harvesting and Habitat lenses stay outside Scenario 1');
ok('Chapter 2 adds Regeneration lens, Sessile oak, European beech, Planting & Shelters and Habitat Trees on top of Chapter 1');
for (const { lesson, step, key, topicId } of reasonSteps) {
  if (!topicId) continue; // a reason with no link at all fails in section 10
  // As the panel does it: a stage with no unlock rules opens every page.
  const open = visibleTopicIds(guidedTopicIds(atStep(lesson.lessonId, lesson.steps.map((s) => s.id), step.id)));
  assert.ok(open.includes(topicId), key + ' deep-links only to an opened topic');
}
ok('every "Why does this matter?" link points at a topic already open at that step');

// The four-stage course (2026-12-27, UNIFIED-SCRIPT-AND-PICK.md): worked examples, two choices of the player's own, each half of
// Rack 1, then Rack 2, the cut and Year 4. The year comparison is Stage 2's 'review' card.
const ch1Order = CHAPTER1.steps.map(s => s.id);
assert.deepEqual(ch1Order, ['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two', 'marks-above', 'competitor-icons', 'rack1-framework',
  'walk-mark', 'rack-overview', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'advance1']);
const stepOf = id => CHAPTER1.steps.find(s => s.id === id);
const cropStep = stepOf('crop');
assert.doesNotMatch(JSON.stringify(cropStep), /\b(G|Tab)\b|[Hh]alo|[Oo]verlay/);
// The unified script names R1-99 and R1-122 as worked examples again. Each card still lets the player choose another tree.
assert.match(cropStep.how, /Select R1-99 and press C to keep it as a Crop Tree\. You can also choose another promising tree/);
assert.match(stepOf('habitat').how, /Select R1-122 or another suitable tree and press H\..*dashed green ring suggests a tree.*unbroken double ring shows your choice/);
assert.match(stepOf('rack1-framework').how, /^Open Overlays and choose Show Crop Candidates\./);
assert.match(stepOf('rack2-habitat').prompt, /one or more Habitat Trees in Rack 2/);
assert.match(stepOf('rack2-habitat').how, /Select Rack 2.*Overlays, choose Show Habitat Candidates.*use H to keep it/);
assert.doesNotMatch(JSON.stringify(stepOf('rack2-habitat')), /R2-13/);
for (const id of ['rack2-habitat', 'rack2-thinning']) {
  assert.doesNotMatch([stepOf(id).prompt, stepOf(id).how].join(' '), /close[ -]up|from the side|side view/i, id);
}
ok('the worked examples and two free choices lead into the same combined thinning and review');
const copyOf = (s) => [s.prompt, s.note, s.how, s.why, s.overhead?.prompt, s.overhead?.note, s.overhead?.how, s.afterWalk?.prompt, s.afterWalk?.how].filter(Boolean).join(' ');
const chapter1Copy = [CHAPTER1.blurb, ...CHAPTER1.steps.map(copyOf)].join(' ');
// 10–12 m is only ever the guide for maturity, never a spacing to aim for now.
assert.ok(!/10.12 m|10 to 12 m|largest fifth/.test(chapter1Copy.replaceAll('At maturity the guide is about 10–12 m.', '')),
  'no 10–12 m spacing for this thinning and no "largest fifth" wording in Stage 1');
for (const id of ['solo-one', 'rack1-framework']) {
  assert.match(stepOf(id).why, /^Aim for roughly 5–7 m between Crop Trees at first thinning\. At maturity the guide is about 10–12 m\./, id);
}
const markingStep = stepOf('mark');
assert.match(markingStep.how, /Tick one rival in the Tree panel, or two if needed\. Choose Add to Fell Plan\./);
assert.equal(markingStep.iconKey, 'release');
assert.equal(stepOf('habitat').iconKey, 'habitat');
// The marking rhythm is plain text now: the two halves of Rack 1 on the map, and no card before them.
const rhythm = /Tab visits suggestions.*C keeps a tree\. Use 1–5 to tick rivals and Spacebar to add just those ticks/;
assert.deepEqual(CHAPTER1.steps.filter((s) => rhythm.test(copyOf(s))).map((s) => s.id), ['rack1-framework', 'walk-mark'],
  'Stage 1 shows the fast rhythm only on the two halves of Rack 1');
assert.deepEqual(CHAPTER1.steps.filter((s) => /Spacebar|1–5/.test(copyOf(s))).map((s) => s.id), ['rack1-framework', 'walk-mark']);
assert.ok(ch1Order.indexOf('rack1-framework') > ch1Order.indexOf('mark') && ch1Order.indexOf('rack1-framework') > ch1Order.indexOf('habitat'),
  'the fast rhythm step comes after the hand release and the Habitat Tree');
assert.ok(!/CI share/.test(chapter1Copy), 'no "CI share" survives anywhere in the chapter copy');
assert.ok(!/select 4 Crop Trees/i.test(chapter1Copy), 'the "select 4 Crop Trees" instruction is gone');
const thinningGuide = 'About 15–20% removal is a guide for the full first thinning.';
const walkMark = stepOf('walk-mark');
assert.ok(walkMark.overhead.note.endsWith(thinningGuide) && walkMark.afterWalk.how.endsWith(thinningGuide));
assert.doesNotMatch(chapter1Copy.replaceAll(thinningGuide, ''), /\d\s*(%|per ?cent)/i,
  'no thinning percentage outside the full first thinning guide');
const execStep = stepOf('thinning-execute');
assert.match(execStep.how, /Check the effect on the stand and remove unwanted orders\. Choose Approve to lock the plan, then Execute to carry it out\./,
  'the combined thinning step matches direct Execute (no second modal)');
assert.equal(execStep.baselineFrom, 'crop', 'the thinning step counts every execution since the first Crop Tree step');
assert.equal(execStep.check.all.some((part) => part.id === 'thinningReductionReached'), false,
  'the thinning step no longer checks a minimum reduction');
assert.equal(execStep.progress.params.guardrail, 20, 'the thinning step carries the 20% guardrail for its caution');
// Stage 1 ends when the woodland reaches Year 4. The Crop Tree is compared in Stage 2, and History waits for Stage 4.
assert.equal(ch1Order.at(-1), 'advance1');
assert.match(CHAPTER1.completion.note, /Return to your Crop Trees and see how their crowns responded/);
assert.ok(!/History|Then vs|Review Snapshot/.test(chapter1Copy), 'Stage 1 sends nobody to History or to a comparison');
assert.match(STAGE2.steps.find((s) => s.id === 'review').prompt, /Compare a Crop Tree in Then vs\. Now/);
assert.match(STAGE4.steps[0].how, /^Open History\./);
// One link per card, in "Why does this matter?". The instructions carry none.
assert.deepEqual(LESSONS.flatMap((l) => l.steps).filter((s) => s.howTopic).map((s) => s.id), []);
ok('Stage 1 copy: worked examples, delayed overlays, contextual keys, fast rhythm on the two halves, 20% guardrail (no floor), direct Execute and Year 4 as the end');

assert.equal(guidedTopicIds(null), null, 'no lesson: every topic');
assert.equal(guidedTopicIds({ lessonId: CONTROLS.lessonId, activeStepId: CONTROLS.steps[0].id, completedStepIds: [], completed: false }), null, 'controls lesson: every topic');
assert.equal(guidedTopicIds({ lessonId: 'unknown-lesson', activeStepId: null, completedStepIds: [], completed: false }), null);
ok('Free Play (no lesson), Just Show Me the Controls and unknown lessons open every topic (null = no "New" badges)');
for (const lessonId of Object.keys(GUIDED_UNLOCKS)) {
  const chapter = GUIDED_UNLOCKS[lessonId];
  for (const id of [...chapter.atStart, ...Object.values(chapter.atStep).flat()]) assert.ok(topicById(id), lessonId + ' unlock ' + id + ' resolves');
  for (const stepId of Object.keys(chapter.atStep)) {
    const lesson = lessonById(lessonId);
    assert.ok(lesson && lesson.steps.some((s) => s.id === stepId), lessonId + ' unlock step ' + stepId + ' exists');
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
  initEncyclopedia({ readTutorial: () => atStep(CH1, ch1Steps, 'crop') });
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
// fallback, what is never offered, two rivals for the 15–20% band and one as a lighter cut. No
// "largest fifth" jargon, and no promise of the 10 m spacing ring that Wave 2 removed from the stand view.
const topicText = (id) => DEPTHS.flatMap((d) => topicById(id).levels[d.id].map(blockText)).join(' ');
const cropTopics = ['trees-lens', 'crop-trees', 'crown-thinning'].map(topicText).join(' ');
assert.ok(!/largest fifth|70–100 Crop Trees|10 m ring/.test(cropTopics),
  'no "largest fifth", 70–100 per hectare or 10 m ring copy in the Crop Tree topics');
assert.ok(/5 to 7 m apart/.test(topicText('trees-lens')) && /5 to 7 m apart/.test(topicText('crop-trees')), 'both Crop Tree pages suggest a 5–7 m framework');
assert.match(topicText('crop-trees'), /first thinning.*5 to 7 m apart.*course guideline for mature Crop Trees is 10–12 m apart/);
ok('Crop Tree spacing distinguishes first thinning from the mature course guideline');
for (const id of ['average-dbh', 'basal-area', 'ccf']) {
  assert.match(topicText(id), /four-year (review|cycle)/);
  assert.doesNotMatch(topicText(id), /\b(5|five)[ -]years?\b/i);
}
ok('DBH, Basal Area and CCF use the four-year review cycle');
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

// ---- 10. every reason has its page, and links.js names only real steps ---------------------------------------------------
// Last in the file on purpose: a course change that forgets encyclopedia/links.js fails here, and nothing above should stay
// unchecked because of it.
// Both sides come from the live course: every reason in Scenario 1, and every step of every lesson in the registry.
const allLessonSteps = LESSONS.flatMap((l) => l.steps.map((s) => l.lessonId + '/' + s.id));
const linkFaults = { 'a "Why does this matter?" with no encyclopedia page': reasonSteps.filter((r) => !r.topicId).map((r) => r.key),
  'a mapping for a step that no longer exists': Object.keys(TUTORIAL_TOPICS).filter((key) => !allLessonSteps.includes(key)) };
assert.deepEqual(linkFaults, { 'a "Why does this matter?" with no encyclopedia page': [], 'a mapping for a step that no longer exists': [] });
ok('every "Why does this matter?" of Scenario 1 (' + reasonSteps.length + ') deep-links to a topic, and no mapping names a missing step');

console.log('ENCYCLOPEDIA-TEST-SUMMARY checks=' + checks + ' failed=0');
