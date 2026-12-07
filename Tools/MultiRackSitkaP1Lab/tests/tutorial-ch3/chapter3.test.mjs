// Chapter 3 (Timber, Costs & Woodland Habitat) targeted test suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-ch3/chapter3.test.mjs
//
// This checks the lesson data and copy rules, its registration in the curriculum, and the chapter's own check specs evaluated
// through the real checks.js against synthetic engine snapshots (the same pattern as tests/tutorial-planting/chapter2.test.mjs).
// It does NOT run a browser, the C# UI server or the simulation; a rendered, engine-backed playthrough is a separate gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON } from '../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js';
import { LESSON as CHAPTER1 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSONS, isStartable, lessonById } from '../../src/Ui/multi/tutorial/curriculum.js';
import { captureBaseline, evaluateCheck, isCheckable, checkIdsOf } from '../../src/Ui/multi/tutorial/checks.js';

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

const EXPECTED_STEPS = ['stand-economics', 'three-destinations', 'habitat-and-deadwood', 'propose-release', 'review-quote',
  'execute-and-review'];
const MAX_PROMPT = 55;
const ALLOWED_CHECK_IDS = ['woodlandIsStarter', 'cropTreeCountAtLeast', 'pendingFellPresent', 'quoteShown', 'planApproved',
  'fellExecutedSinceBaseline', 'workPlanEmpty', 'yearReachedReviewTarget', 'historyOpened', 'thinningReductionReached',
  'cropTreesMarkedAndReleased'];
const step = (id) => LESSON.steps.find((s) => s.id === id);
const copyOf = (s) => [s.title || '', s.prompt, s.note, s.how, s.why].join(' ');

// ---- 1. lesson card contract -----------------------------------------------------------------------------------------

assert.equal(LESSON.lessonId, '03-timber-habitat');
assert.equal(LESSON.schemaVersion, 1);
assert.equal(LESSON.availability, 'available');
assert.equal(typeof LESSON.title, 'string');
assert.ok(LESSON.title.includes('Chapter 3'));
assert.equal(LESSON.chapterLabel, 'Chapter 3');
for (const field of ['blurb', 'intro']) {
  assert.equal(typeof LESSON[field], 'string', field + ' is a string');
  assert.ok(LESSON[field].trim().length > 0, field + ' is not empty');
}
ok('lesson identity, schema, availability, title, blurb and intro');

assert.equal(LESSON.steps.length, 6);
assert.deepEqual(LESSON.steps.map((s) => s.id), EXPECTED_STEPS);
assert.equal(new Set(LESSON.steps.map((s) => s.id)).size, 6, 'step ids are unique');
for (const s of LESSON.steps) assert.ok(['read', 'action'].includes(s.kind), s.id + ' has a known kind');
assert.deepEqual(LESSON.steps.map((s) => s.kind), ['read', 'read', 'read', 'action', 'action', 'action']);
ok('exactly six steps in the agreed order; steps 1–3 are reads, 4–6 are actions');

// Owner decision D2: Chapter 1's exact starter recipe, Money on.
assert.deepEqual({ ...LESSON.starter }, { ...CHAPTER1.starter });
assert.equal(LESSON.starter.economyEnabled, true);
ok('starter recipe is Chapter 1\'s exact recipe with Money on');

assert.equal('simplify' in LESSON, false);
assert.ok(Array.isArray(LESSON.lenses));
for (const lens of ['woodland', 'trees', 'harvesting', 'habitat']) assert.ok(LESSON.lenses.includes(lens), 'lens ' + lens);
ok('no simplify flag; the lens bar includes Woodland, Trees, Harvesting and Habitat');

// ---- 2. prompts ------------------------------------------------------------------------------------------------------

for (const s of LESSON.steps) {
  assert.equal(typeof s.prompt, 'string');
  assert.ok(s.prompt.length > 0, s.id + ' has a prompt');
  assert.ok(s.prompt.length <= MAX_PROMPT, s.id + ' prompt is <= ' + MAX_PROMPT + ' characters: ' + s.prompt);
}
ok('every step has a non-empty top-bar prompt of at most 55 characters');

// ---- 3. copy ---------------------------------------------------------------------------------------------------------

for (const s of LESSON.steps) {
  for (const field of ['note', 'how', 'why']) {
    assert.equal(typeof s[field], 'string', s.id + ' has ' + field);
    assert.ok(s[field].trim().length > 0, s.id + ' ' + field + ' is not empty');
  }
}
ok('every step has a note, a how and a why');

const allCopy = [LESSON.title, LESSON.blurb, LESSON.intro, ...LESSON.steps.map(copyOf)].join(' ');
assert.ok(!/\bSPEC-|\bTUT-|https?:\/\/|www\.|§/.test(allCopy), 'no internal tags, section signs or URLs');
// The engine models no biodiversity or habitat score; the copy must never claim one (it may say that there is none). Read
// whole sentences of the body copy; the step headlines are short labels, not claims, and are checked by exact text below.
const bodyCopy = [LESSON.blurb, LESSON.intro, ...LESSON.steps.map((s) => [s.note, s.how, s.why].join(' '))].join(' ');
const scoreClaims = bodyCopy.match(/[^.]*\b(biodiversity|habitat|ecolog\w*)\s+(score|points|rating|value)\b[^.]*\./gi) || [];
for (const sentence of scoreClaims) {
  assert.ok(/\b(not|no|never|does not|doesn't)\b/i.test(sentence), 'a score is mentioned only to say there is none: ' + sentence);
}
assert.ok(/does not score biodiversity/.test(step('habitat-and-deadwood').note), 'the habitat step says biodiversity is not scored');
assert.ok(/does not give a felled stem a habitat score/.test(step('three-destinations').note), 'no habitat score for a felled stem');
assert.ok(!/(gain|earn|increase|raise)s? (biodiversity|habitat)/i.test(allCopy), 'no invented ecological gain');
ok('copy avoids internal tags and URLs and never claims a modelled biodiversity score');

// The three destinations use the real on-screen labels, and felling is never free.
const destinations = step('three-destinations');
for (const label of ['Sell & Extract', 'Keep for Own Use', 'Leave as Deadwood']) {
  assert.ok(destinations.note.includes(label), 'destinations note names ' + label);
}
assert.ok(destinations.how.includes('Left on site as fallen deadwood'), 'names the Work Plan\'s deadwood wording');
assert.ok(/same grouped contractor job/.test(destinations.note) && /same rate/.test(destinations.note) &&
  /€2,500 minimum/.test(destinations.note), 'every destination shares the contractor job, rate and floor');
assert.ok(/felling is never free/.test(destinations.note));
assert.ok(!/\b(Sell and Extract|Keep for Use|Leave as Dead Wood)\b/.test(allCopy), 'no off-screen variant labels');
ok('destinations use the real labels and teach the shared contractor job, rate and €2,500 floor');

const economics = step('stand-economics');
assert.ok(/€12,000/.test(economics.note) && /40 landowner hours/.test(economics.note), 'opening cash and hours');
assert.ok(/€2,500 minimum/.test(economics.note), 'the €2,500 floor');
const habitat = step('habitat-and-deadwood');
assert.ok(/permanently exempt from commercial felling and pruning/.test(habitat.note));
assert.ok(/cannot also be a Crop Tree/.test(habitat.note));
assert.ok(/competitors are not thinned around it/.test(habitat.note));
assert.ok(/Leave as Deadwood/.test(habitat.note) && /Designate as Habitat Tree/.test(habitat.how));
const quote = step('review-quote');
assert.ok(/15–20%/.test(quote.note) && /not a rule the game enforces/.test(quote.note), 'the 15–20% band is labelled guidance');
assert.ok(/net cash/.test(quote.note) && /contractor fee/.test(quote.note) && /estimated income/.test(quote.note));
ok('economics, habitat and quote copy carry the agreed engine facts and label the 15–20% band as guidance');

assert.equal(step('stand-economics').title, 'The Economics of Continuous Cover');
assert.equal(step('three-destinations').title, 'Three Ways to Use Felled Timber');
assert.equal(step('habitat-and-deadwood').title, 'Ecological Value & Standing Snags');
assert.equal(step('propose-release').title, 'Balancing Timber Income & Contractor Fees');
assert.equal(step('review-quote').title, 'Checking Income, Costs & Basal Area');
assert.equal(step('execute-and-review').title, 'Financial Settlement & Stand Response');
assert.deepEqual(step('stand-economics').showMe, { pane: 'plan' });
assert.deepEqual(step('habitat-and-deadwood').showMe, { lens: 'habitat' });
ok('step headlines and Show me how targets');

// ---- 4. engine checks ------------------------------------------------------------------------------------------------

for (const id of ['stand-economics', 'three-destinations', 'habitat-and-deadwood']) {
  assert.equal('check' in step(id), false, id + ' has no check (owner decision D1)');
}
for (const s of LESSON.steps) {
  if (!s.check) continue;
  assert.equal(isCheckable(s.check), true, s.id + ' check is known');
  for (const id of checkIdsOf(s.check)) assert.ok(ALLOWED_CHECK_IDS.includes(id), s.id + ' uses an allowed check id: ' + id);
  assert.ok(checkIdsOf(s.check).includes('woodlandIsStarter'), s.id + ' is bound to the starter woodland');
}
const propose = step('propose-release');
const review = step('review-quote');
const execute = step('execute-and-review');
assert.deepEqual(checkIdsOf(propose.check), ['woodlandIsStarter', 'cropTreeCountAtLeast', 'pendingFellPresent']);
assert.deepEqual(checkIdsOf(review.check), ['woodlandIsStarter', 'quoteShown', 'planApproved']);
assert.deepEqual(checkIdsOf(execute.check), ['woodlandIsStarter', 'fellExecutedSinceBaseline', 'yearReachedReviewTarget', 'historyOpened']);
assert.equal(execute.baselineFrom, 'propose-release');
assert.equal(execute.progress.kind, 'planExecution');
ok('steps 1–3 have no check; steps 4–6 use only allowed, known, starter-bound check ids');

// The runner injects the lesson's starter into woodlandIsStarter (runner.js bindCheck); mirror that here.
const bind = (spec) => (Array.isArray(spec.all) ? { all: spec.all.map(bind) }
  : spec.id === 'woodlandIsStarter' ? { id: spec.id, params: { starter: LESSON.starter } } : spec);

const RECIPE = { presetId: null, ...LESSON.starter };
const viewOf = (over = {}) => ({
  sessionId: 'session-a',
  planStateRevision: 0,
  source: { ecologicalYear: 25, annualRevision: 1, workRevision: 3, areaIds: 'MA-A,MA-B' },
  areas: [{ areaId: 'MA-A', cropTreeIds: [], trees: [] }],
  woodlandSummary: { cropTreeCount: 0, basalAreaM2PerHa: 50 },
  pending: [],
  approved: null,
  events: [],
  ...over,
});
const snapshotOf = (over = {}, extra = {}) => ({ view: viewOf(over), ecology: null, wholeWoodland: null, economyEnabled: true,
  economy: null, recipe: RECIPE, reviewPreview: null, historyOpen: false, ...extra });
const fell = (treeId) => ({ areaId: 'MA-A', treeId, kind: 'Fell' });

// Step 4: three Crop Trees and at least one pending Fell, on the starter woodland.
const proposeSpec = bind(propose.check);
const ready = { woodlandSummary: { cropTreeCount: 3, basalAreaM2PerHa: 50 }, pending: [fell('T1')] };
assert.equal(evaluateCheck(proposeSpec, snapshotOf(ready), null), true);
assert.equal(evaluateCheck(proposeSpec, snapshotOf({ ...ready, woodlandSummary: { cropTreeCount: 2 } }), null), false, 'two Crop Trees');
assert.equal(evaluateCheck(proposeSpec, snapshotOf({ ...ready, pending: [] }), null), false, 'nothing queued to fell');
assert.equal(evaluateCheck(proposeSpec, snapshotOf(ready, { recipe: { ...RECIPE, seed: 1 } }), null), false, 'another woodland');
assert.equal(evaluateCheck(proposeSpec, snapshotOf(ready, { economyEnabled: false }), null), false, 'Money off');
assert.equal(evaluateCheck(propose.check, snapshotOf(ready), null), false, 'an unbound starter check fails closed');
ok('propose-release passes only with 3+ Crop Trees and a pending Fell on the Money-on starter woodland');

// Step 5: quoteShown needs Money on and an engine quote; planApproved needs an approved plan.
const reviewSpec = bind(review.check);
const approvedPlan = { approved: { orders: [fell('T1')], source: { ecologicalYear: 25 } }, pending: [] };
assert.equal(evaluateCheck({ id: 'quoteShown' }, snapshotOf({}, { economyEnabled: false, economy: { activeQuote: { total: 1 } } }), null),
  false, 'no quote with Money off');
assert.equal(evaluateCheck({ id: 'quoteShown' }, snapshotOf({}, { economy: { activeQuote: { total: 1 } } }), null), true);
assert.equal(evaluateCheck({ id: 'quoteShown' }, snapshotOf({}, { economy: { approvedQuoteFrozen: true } }), null), true);
assert.equal(evaluateCheck({ id: 'quoteShown' }, snapshotOf({}, { economy: {} }), null), false, 'no quote yet');
assert.equal(evaluateCheck({ id: 'planApproved' }, snapshotOf(approvedPlan), null), true);
assert.equal(evaluateCheck({ id: 'planApproved' }, snapshotOf({ pending: [fell('T1')] }), null), false, 'draft only');
assert.equal(evaluateCheck(reviewSpec, snapshotOf(approvedPlan, { economy: { approvedQuoteFrozen: true } }), null), true);
assert.equal(evaluateCheck(reviewSpec, snapshotOf({ pending: [fell('T1')] }, { economy: { activeQuote: { total: 1 } } }), null), false,
  'quoted but not approved');
assert.equal(evaluateCheck(reviewSpec, snapshotOf(approvedPlan, { economy: null }), null), false, 'approved but never quoted');
// quoteShown is latched in the step baseline once seen, so a quote that disappears on approval still counts.
assert.equal(evaluateCheck(reviewSpec, snapshotOf(approvedPlan, { economy: null }), { seen: { quoteShown: true } }), true);
ok('review-quote: quoteShown false with Money off, true with an engine quote; planApproved needs an approved plan');

// Step 6: an execution after the step-4 baseline, the captured review year, and History open.
const executeSpec = bind(execute.check);
const baseline = { ...captureBaseline(snapshotOf()), reviewTargetYear: 30 };
assert.equal(baseline.workRevision, 3);
assert.equal(baseline.year, 25);
const felledEvent = (workRevision, fells = [fell('T1')]) => ({ workRevision, areas: [{ areaId: 'MA-A', fells }] });
const after = (year, workRevision, events) => ({ source: { ecologicalYear: year, annualRevision: 2, workRevision, areaIds: 'MA-A,MA-B' }, events });
const done = snapshotOf(after(30, 4, [felledEvent(4)]), { historyOpen: true });

assert.equal(evaluateCheck({ id: 'fellExecutedSinceBaseline' }, snapshotOf(after(25, 3, [felledEvent(3)])), baseline), false,
  'work revision has not moved past the baseline');
assert.equal(evaluateCheck({ id: 'fellExecutedSinceBaseline' }, snapshotOf(after(25, 4, [])), baseline), false, 'no fell recorded');
assert.equal(evaluateCheck({ id: 'fellExecutedSinceBaseline' }, snapshotOf(after(25, 4, [felledEvent(4, [])])), baseline), false,
  'an execution that felled nothing');
assert.equal(evaluateCheck({ id: 'fellExecutedSinceBaseline' }, snapshotOf(after(25, 4, [felledEvent(4)])), baseline), true);
assert.equal(evaluateCheck({ id: 'fellExecutedSinceBaseline' }, snapshotOf(after(25, 4, [felledEvent(4)])), null), false, 'no baseline');
ok('fellExecutedSinceBaseline passes only after the work revision moves past the baseline with a recorded fell');

assert.equal(evaluateCheck({ id: 'yearReachedReviewTarget' }, snapshotOf(after(29, 4, [])), baseline), false, 'before the review year');
assert.equal(evaluateCheck({ id: 'yearReachedReviewTarget' }, snapshotOf(after(30, 4, [])), baseline), true, 'at the review year');
assert.equal(evaluateCheck({ id: 'yearReachedReviewTarget' }, snapshotOf(after(31, 4, [])), baseline), true, 'past the review year');
assert.equal(evaluateCheck({ id: 'yearReachedReviewTarget' }, snapshotOf(after(30, 4, [])), { ...baseline, reviewTargetYear: null }), false,
  'no captured review year');
ok('yearReachedReviewTarget compares against the captured reviewTargetYear');

assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: true }), null), true);
assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: false }), null), false);
assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: 'yes' }), null), false);
ok('historyOpened is true only while History is open');

assert.equal(evaluateCheck(executeSpec, done, baseline), true);
assert.equal(evaluateCheck(executeSpec, { ...done, historyOpen: false }, baseline), false, 'History not opened');
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(29, 4, [felledEvent(4)]), { historyOpen: true }), baseline), false, 'too early');
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(30, 3, []), { historyOpen: true }), baseline), false, 'never executed');
assert.equal(evaluateCheck(executeSpec, { ...done, recipe: { ...RECIPE, widthM: 80 } }, baseline), false, 'another woodland');
ok('execute-and-review passes only after execution, at the review year, with History open, on the starter woodland');

// ---- 5. registration -------------------------------------------------------------------------------------------------

assert.equal(lessonById('03-timber-habitat'), LESSON);
assert.equal(isStartable(LESSON), true);
assert.equal(LESSONS.filter((lesson) => lesson.lessonId === '03-timber-habitat').length, 1);
const ch2Index = LESSONS.findIndex((lesson) => lesson.lessonId === '02-bringing-on-next-generation');
assert.ok(ch2Index >= 0, 'Chapter 2 is registered');
assert.equal(LESSONS[ch2Index + 1], LESSON, 'Chapter 3 comes immediately after Chapter 2');
const curriculumSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/curriculum.js', import.meta.url), 'utf8');
assert.ok(curriculumSrc.includes("from './lessons/03-timber-habitat.js'"), 'curriculum imports the chapter module');
// The UI server serves tutorial modules by explicit path, so the module must already be in both registrations.
const routes = readFileSync(new URL('../../src/Ui/MultiRoutes.cs', import.meta.url), 'utf8');
const csproj = readFileSync(new URL('../../src/Ui/SitkaP1.Ui.csproj', import.meta.url), 'utf8');
assert.ok(routes.includes('multi/tutorial/lessons/03-timber-habitat.js'), 'route table serves the chapter module');
assert.ok(csproj.includes('multi/tutorial/lessons/03-timber-habitat.js'), 'csproj embeds the chapter module');
const lessonSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js', import.meta.url), 'utf8');
assert.ok(!/^\s*import\b/m.test(lessonSrc), 'the lesson module imports nothing');
ok('registered once, startable, immediately after Chapter 2, imported and served by path');

console.log('PASS chapter3: ' + n + ' assertion groups');
