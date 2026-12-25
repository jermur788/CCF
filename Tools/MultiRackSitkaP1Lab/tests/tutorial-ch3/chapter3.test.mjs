// Chapter 3 (Timber, Costs & Woodland Habitat) targeted test suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-ch3/chapter3.test.mjs
//
// This checks the lesson data and copy rules, its registration in the curriculum, and the chapter's own check specs evaluated
// through the real checks.js against synthetic engine snapshots (the same pattern as tests/tutorial-planting/chapter2.test.mjs).
// It does NOT run a browser, the C# UI server or the simulation; a rendered, engine-backed playthrough is a separate gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON, S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND } from '../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js';
import { LESSON as CHAPTER1 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSONS, isStartable, lessonById, lessonsOfScenario } from '../../src/Ui/multi/tutorial/curriculum.js';
import { captureBaseline, evaluateCheck, isCheckable, checkIdsOf } from '../../src/Ui/multi/tutorial/checks.js';

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

const EXPECTED_STEPS = ['stand-economics', 'three-destinations', 'habitat-and-deadwood', 'propose-release', 'review-quote',
  'execute-plan', 'advance-and-review'];
const MAX_PROMPT = 55;
// yearReachedReviewTarget is deliberately absent: Repair R1 moved Step 6 off the engine's review target (it changes when the
// fell is executed), so the chapter must not reintroduce it.
const ALLOWED_CHECK_IDS = ['woodlandIsStarter', 'cropTreeCountAtLeast', 'pendingFellPresent', 'quoteShown', 'planApproved',
  'fellExecutedSinceBaseline', 'workPlanEmpty', 'yearAdvancedSinceBaseline', 'historyOpened', 'thinningReductionReached',
  'cropTreesMarkedAndReleased'];
const step = (id) => LESSON.steps.find((s) => s.id === id);
const copyOf = (s) => [s.title || '', s.prompt, s.note, s.how, s.why].join(' ');

// ---- 1. lesson card contract -----------------------------------------------------------------------------------------

// S1-50YR: Scenario 1 became a 5-stage, Money-off journey, so this Money-on card is parked in the Scenario 2 slot. Its steps,
// checks and copy are kept intact (every assertion below still runs against them).
assert.equal(LESSON.lessonId, '03-timber-habitat');
assert.equal(LESSON.schemaVersion, 1);
assert.equal(LESSON.availability, 'parked');
assert.equal(LESSON.scenarioId, 'scenario-2');
assert.equal(LESSON.title, 'Timber, Costs & Woodland Habitat');
assert.equal(LESSON.chapterLabel, 'Scenario 2');
for (const field of ['blurb', 'intro', 'outline']) {
  assert.equal(typeof LESSON[field], 'string', field + ' is a string');
  assert.ok(LESSON[field].trim().length > 0, field + ' is not empty');
}
assert.ok(/Parked until Scenario 2 opens/.test(LESSON.outline), 'the menu outline says the card is parked');
ok('lesson identity, schema, parked availability in Scenario 2, title, blurb, intro and menu outline');

assert.equal(LESSON.steps.length, 7);
assert.deepEqual(LESSON.steps.map((s) => s.id), EXPECTED_STEPS);
assert.equal(new Set(LESSON.steps.map((s) => s.id)).size, 7, 'step ids are unique');
for (const s of LESSON.steps) assert.ok(['read', 'action'].includes(s.kind), s.id + ' has a known kind');
assert.deepEqual(LESSON.steps.map((s) => s.kind), ['read', 'read', 'read', 'action', 'action', 'action', 'action']);
ok('exactly seven steps in the agreed order; steps 1–3 are reads, 4–7 are actions');

// Owner decision D2: the Scenario 1 starter recipe, with Money on. Scenario 1 itself now runs with Money off (S1-50YR), so the
// two recipes differ in that one field only.
assert.deepEqual({ ...LESSON.starter, economyEnabled: false }, { ...CHAPTER1.starter });
assert.equal(LESSON.starter.economyEnabled, true);
assert.equal(CHAPTER1.starter.economyEnabled, false);
ok('starter recipe is the Scenario 1 starter recipe with Money on (Scenario 1 itself is Money off)');

assert.equal('simplify' in LESSON, false);
assert.ok(Array.isArray(LESSON.lenses));
assert.deepEqual([...LESSON.lenses], ['woodland', 'regeneration', 'harvesting', 'habitat'], 'Scenario 2+ lens set');
assert.ok(!LESSON.lenses.includes('trees'), 'no Trees lens');
ok('no simplify flag; the lens bar is Woodland, Regeneration, Harvesting and Habitat (no Trees lens)');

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
assert.ok(/does not rate a felled stem for its wildlife value/.test(step('three-destinations').note), 'no wildlife rating for a felled stem');
assert.ok(!/(gain|earn|increase|raise)s? (biodiversity|habitat)/i.test(allCopy), 'no invented ecological gain');
// Hard ban, no negation exception: these phrasings are fabricated score claims however they are worded around. The review
// showed "The game awards 5 points for each Habitat Tree" slipped past the sentence regex above, so this list must catch it.
const FABRICATED_SCORE = [
  /\bawards?\b[^.]*\bpoints?\b/i,
  /\+\s*\d+\s*points?\b/i,
  /\b\d+\s+(biodiversity |habitat |wildlife )?points?\b/i,
  /\bbiodiversity points?\b/i,
  /\bhabitat score\b/i,
  /\bscores? the habitat\b/i,
  /\bpoints? (for|per) (each |every )?(habitat|deadwood|snag)/i,
];
for (const pattern of FABRICATED_SCORE) assert.ok(!pattern.test(allCopy), 'no fabricated score claim matching ' + pattern);
// Self-test of the guard: the reviewer's mutation, and the other phrasings it names, must each be caught.
for (const claim of ['The game awards 5 points for each Habitat Tree.', 'Each snag earns +5 points.', 'You gain biodiversity points.',
  'The habitat score rises.', 'The game scores the habitat.']) {
  assert.ok(FABRICATED_SCORE.some((pattern) => pattern.test(claim)), 'the guard catches: ' + claim);
}
ok('copy avoids internal tags and URLs and never claims a modelled biodiversity score (negative guard self-tested)');

// The three destinations use the real on-screen labels, and felling is never free.
const destinations = step('three-destinations');
for (const label of ['Sell & Extract', 'Keep for Own Use', 'Leave as Deadwood']) {
  assert.ok(destinations.note.includes(label), 'destinations note names ' + label);
}
// Step 2 is an orientation read that holds whether the Work Plan is empty (fresh starter) or a reused starter already holds
// orders. It scopes the buttons to pending Fell rows, because approved rows show a read-only destination (work-plan.js).
assert.ok(!/inspect its destination/i.test(destinations.prompt + ' ' + destinations.how), 'no impossible inspect-a-destination ask');
assert.ok(!/Work Plan is still empty/.test(destinations.how), 'does not assume every starter has an empty Work Plan');
assert.ok(!/each Fell row in the Work Plan/.test(destinations.how), 'does not claim every Fell row has buttons');
assert.ok(/a Fell row that is still pending shows destination buttons/.test(destinations.how), 'buttons scoped to pending rows');
assert.ok(/If your Work Plan is empty, no Fell row appears until you queue one in step 4/.test(destinations.how), 'empty-plan case');
assert.ok(/If it already holds orders, open it and inspect them/.test(destinations.how), 'reused-plan case');
assert.ok(/once a plan is approved, each Fell row shows its destination read-only/.test(destinations.how), 'approved rows read-only');
assert.ok(/Sell, Keep and Deadwood/.test(destinations.how), 'names the compact labels');
// R3 finding #9: step 4 completes the moment three Crop Trees and a pending Fell exist (runner auto-advance), which can
// overtake any later sentence on a reused starter, so step 4 must not ask the player to inspect a destination. Step 5 ends
// only on an explicit Approve, so the destination inspection lives there and must come before reading the quote and Approve.
const proposeStep = step('propose-release');
assert.ok(!/inspect[^.]*destination/i.test(proposeStep.prompt + ' ' + proposeStep.how),
  'step 4 does not ask the player to inspect a destination (it can be overtaken)');
assert.ok(!/switch a small, poor stem/i.test(proposeStep.how), 'the destination choice is not in step 4');
assert.ok(/3–5 Crop Trees/.test(proposeStep.note) && /1–2 direct crown competitors/.test(proposeStep.note) &&
  /Sell & Extract/.test(proposeStep.note), 'keeps the marking goal and the Sell & Extract volume');
assert.ok(/Retain as Crop Tree/.test(proposeStep.how) && /Add to Fell plan/.test(proposeStep.how), 'step 4 still teaches marking');
const quoteHow = step('review-quote').how;
const destAt = quoteHow.indexOf('First inspect the destination on each Fell row (Sell, Keep or Deadwood)');
const readQuoteAt = quoteHow.indexOf('Then read the quote');
const approveAt = quoteHow.indexOf('click Approve');
assert.ok(destAt >= 0 && readQuoteAt >= 0 && approveAt >= 0, 'step 5 names the destinations, the quote and Approve');
assert.ok(destAt < readQuoteAt && readQuoteAt < approveAt, 'step 5: destinations first, then the quote, then Approve');
assert.ok(/switch a small, poor stem to Deadwood or Keep/.test(quoteHow), 'step 5 carries the optional destination switch');
assert.ok(/same grouped contractor job/.test(destinations.note) && /same rate/.test(destinations.note) &&
  /€2,500 minimum/.test(destinations.note), 'every destination shares the contractor job, rate and floor');
assert.ok(/felling is never free/.test(destinations.note));
assert.ok(!/\b(Sell and Extract|Keep for Use|Leave as Dead Wood)\b/.test(allCopy), 'no off-screen variant labels');
ok('destinations use the real labels and teach the shared contractor job, rate and €2,500 floor');

const economics = step('stand-economics');
assert.ok(/€12,000/.test(economics.note) && /40 landowner hours/.test(economics.note), 'opening cash and hours');
assert.ok(/€2,500 minimum/.test(economics.note), 'the €2,500 floor');
const habitat = step('habitat-and-deadwood');
// Engine truth (MultiAreaContinuation.Commands.Habitat.cs, .Plan.cs): the designation is removable; Fell and Prune are
// refused on the marked stem only while it is designated; neighbours are not protected automatically.
assert.ok(/While a tree is designated as a Habitat Tree, the game refuses to fell or prune that stem/.test(habitat.note));
assert.ok(/you can remove the designation/.test(habitat.note));
assert.ok(/cannot also be a Crop Tree/.test(habitat.note));
assert.ok(/does not automatically protect the trees around it/.test(habitat.note));
assert.ok(/Remove Habitat Designation/.test(habitat.how), 'names the real removal button');
assert.ok(!/permanent/i.test(habitat.note + ' ' + habitat.how), 'never claims the designation is permanent');
assert.ok(!/competitors are not thinned/i.test(allCopy), 'never claims neighbours are exempt from thinning');
assert.ok(/Leave as Deadwood/.test(habitat.note) && /Designate as Habitat Tree/.test(habitat.how));
// Starting the chapter: the runner offers to create the starter and reuses a matching one; it never always replaces it.
assert.ok(!/replaces the woodland/i.test(allCopy), 'never claims starting the chapter always replaces the woodland');
assert.ok(/offers a button to create it/.test(LESSON.intro) && /used as it is/.test(LESSON.intro) &&
  /may already differ/.test(LESSON.intro), 'the intro describes the offer-to-create and reuse paths');
assert.ok(/Create the starter woodland/.test(economics.how), 'step 1 names the create button');
assert.ok(/newly created starter woodland opens with/.test(economics.note) && /cash may be different/.test(economics.note),
  'step 1 ties €12,000 to a newly created starter and warns a reused one may differ');
const quote = step('review-quote');
assert.ok(/15–20%/.test(quote.note) && /not a rule the game enforces/.test(quote.note), 'the 15–20% band is labelled guidance');
assert.ok(/net cash/.test(quote.note) && /contractor fee/.test(quote.note) && /estimated income/.test(quote.note));
// Selling contributes towards the visit; only the quote establishes whether it covers it.
assert.ok(/contributes towards the visit/.test(step('propose-release').note));
assert.ok(!/(timber|selling|sale)[^.]*\bpays for the visit\b/i.test(allCopy), 'no claim that a sale pays for the visit by itself');
ok('economics, habitat and quote copy carry the agreed engine facts and label the 15–20% band as guidance');

assert.equal(step('stand-economics').title, 'The Economics of Continuous Cover');
assert.equal(step('three-destinations').title, 'Three Ways to Use Felled Timber');
assert.equal(step('habitat-and-deadwood').title, 'Ecological Value & Standing Snags');
assert.equal(step('propose-release').title, 'Balancing Timber Income & Contractor Fees');
assert.equal(step('review-quote').title, 'Checking Income, Costs & Basal Area');
assert.equal(step('execute-plan').title, 'Financial Settlement & Stand Response');
assert.equal(step('advance-and-review').title, 'Reading the Results in History');
assert.deepEqual(step('stand-economics').showMe, { pane: 'plan' });
assert.deepEqual(step('execute-plan').showMe, { pane: 'plan' });
assert.equal(step('execute-plan').explainId, 'work-plan-gate');
assert.deepEqual(step('advance-and-review').showMe, { focusId: 'advance' });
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
const execute = step('execute-plan');
const advance = step('advance-and-review');
assert.deepEqual(checkIdsOf(propose.check), ['woodlandIsStarter', 'cropTreeCountAtLeast', 'pendingFellPresent']);
assert.deepEqual(checkIdsOf(review.check), ['woodlandIsStarter', 'quoteShown', 'planApproved']);
assert.deepEqual(checkIdsOf(execute.check), ['woodlandIsStarter', 'fellExecutedSinceBaseline']);
assert.deepEqual(checkIdsOf(advance.check), ['woodlandIsStarter', 'yearAdvancedSinceBaseline', 'historyOpened']);
for (const s of LESSON.steps) {
  if (s.check) assert.ok(!checkIdsOf(s.check).includes('yearReachedReviewTarget'), s.id + ' does not use the pre-fell review target');
}
assert.equal(execute.baselineFrom, 'propose-release');
// advance-and-review must NOT inherit a baseline: its own, captured when it opens after the fell, proves the advance came after
// execution.
assert.equal('baselineFrom' in advance, false, 'advance-and-review uses its own post-execution baseline');
// The shared planExecution panel teaches a 15–25% band that contradicts this chapter's 15–20% guidance, so no step shows it.
for (const s of LESSON.steps) assert.equal('progress' in s, false, s.id + ' has no progress panel');
// Wave 4 review cleanup F-03: Execute runs at once (Approve is the confirmation), so the copy asks for Execute and never for a
// second confirmation.
assert.ok(/click Execute/.test(execute.how) && !/and confirm|confirmation dialog/i.test(execute.how), 'step 6 asks the player to execute');
assert.ok(/Advance Year menu/.test(advance.how) && /Skip to Review/.test(advance.how), 'step 7 points at the review year in the menu');
assert.ok(/click History/.test(advance.how), 'step 7 asks the player to open History');
ok('steps 1–3 have no check; steps 4–7 use only allowed, known, starter-bound check ids; no progress panel');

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
// pendingFellPresent checks only that the pending list is non-empty (checks.js); the engine puts Fell orders in that list and
// carries other work separately, but this fixture test does not prove the row's kind.
ok('propose-release passes only with 3+ Crop Trees and a non-empty pending list on the Money-on starter woodland');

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

// Step 6 (execute-plan): a fell executed after the step-4 (pre-work) baseline. Step 7 (advance-and-review): the year moved past
// its OWN baseline, captured after the fell, and History open. Baselines come straight from captureBaseline: no hand-inserted
// reviewTargetYear, because neither step reads it.
const executeSpec = bind(execute.check);
const baseline = captureBaseline(snapshotOf());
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

assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(25, 4, [])), baseline), false, 'still the thinning year');
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(24, 4, [])), baseline), false, 'an earlier year');
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(26, 4, [])), baseline), true, 'one year on');
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(32, 4, [])), baseline), true, 'at a later review year');
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(26, 4, [])), null), false, 'no baseline');
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, snapshotOf(after(26, 4, [])), { ...baseline, year: null }), false,
  'no captured year');
ok('yearAdvancedSinceBaseline passes only once the year has moved past the pre-work baseline year');

assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: true }), null), true);
assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: false }), null), false);
assert.equal(evaluateCheck({ id: 'historyOpened' }, snapshotOf({}, { historyOpen: 'yes' }), null), false);
ok('historyOpened is true only while History is open');

// execute-plan: a fell executed since the pre-work baseline; neither a year advance nor History is required.
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(25, 4, [felledEvent(4)])), baseline), true, 'executed in the thinning year');
assert.equal(evaluateCheck(executeSpec, done, baseline), true, 'executed, later year, History open');
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(25, 3, [])), baseline), false, 'nothing executed yet');
// Advanced past the baseline year but NOT executed since the baseline: time alone must not complete execute-plan.
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(26, 3, []), { historyOpen: true }), baseline), false,
  'advanced a year with the plan kept, no execution');
assert.equal(evaluateCheck(executeSpec, snapshotOf(after(30, 3, []), { historyOpen: true }), baseline), false, 'never executed');
assert.equal(evaluateCheck(executeSpec, { ...done, recipe: { ...RECIPE, widthM: 80 } }, baseline), false, 'another woodland');
assert.equal(evaluateCheck(executeSpec, done, null), false, 'no baseline');
ok('execute-plan passes only after a fell executed since the pre-work baseline, on the starter woodland');

// advance-and-review: the runner captures this step's own baseline when it opens (activateStep), from the snapshot that
// completed execute-plan. R2 reproduction: Year 25 baseline at propose-release, advance to Year 26 with the plan kept, then
// execute the fell in Year 26.
const advanceSpec = bind(advance.check);
const preWorkBaseline = captureBaseline(snapshotOf());                     // propose-release opens, Year 25
const advancedFirst = snapshotOf(after(26, 3, []), { historyOpen: true }); // Year 26, plan kept, not executed
assert.equal(evaluateCheck(executeSpec, advancedFirst, preWorkBaseline), false, 'the pre-fell advance does not complete step 6');
const felledLate = snapshotOf(after(26, 4, [felledEvent(4)]));              // fell executed in Year 26
assert.equal(evaluateCheck(executeSpec, felledLate, preWorkBaseline), true, 'the Year 26 fell completes step 6');
const postExecBaseline = captureBaseline(felledLate);                       // advance-and-review opens here
assert.equal(postExecBaseline.year, 26);
assert.equal(postExecBaseline.workRevision, 4);
// Unchanged year since the fell, History open: the advance made before the fell (25 -> 26) must NOT count.
const unchangedYear = snapshotOf(after(26, 4, [felledEvent(4)]), { historyOpen: true });
assert.equal(evaluateCheck(advanceSpec, unchangedYear, postExecBaseline), false, 'a year advanced before the fell is not credited');
// The rejected single-step design (pre-work baseline, Year 26 > 25) would have credited it: this is why the step is split.
assert.equal(evaluateCheck({ id: 'yearAdvancedSinceBaseline' }, unchangedYear, preWorkBaseline), true,
  'the pre-work baseline alone mis-credits the early advance');
// Advancing after the fell, then opening History, completes it.
const reviewed = snapshotOf(after(30, 4, [felledEvent(4)]), { historyOpen: true });
assert.equal(evaluateCheck(advanceSpec, reviewed, postExecBaseline), true, 'advanced after the fell with History open');
assert.equal(evaluateCheck(advanceSpec, { ...reviewed, historyOpen: false }, postExecBaseline), false, 'History not opened');
assert.equal(evaluateCheck(advanceSpec, { ...reviewed, recipe: { ...RECIPE, widthM: 80 } }, postExecBaseline), false,
  'another woodland');
assert.equal(evaluateCheck(advanceSpec, reviewed, null), false, 'no baseline');
// A late or changed engine review target cannot stall or mis-credit the step: the result is the same whatever the baseline
// carries as reviewTargetYear (absent, the pre-fell Year 29, or the post-fell Year 32).
for (const reviewTargetYear of [null, 29, 32]) {
  assert.equal(evaluateCheck(advanceSpec, reviewed, { ...postExecBaseline, reviewTargetYear }), true,
    'independent of target ' + reviewTargetYear);
  assert.equal(evaluateCheck(advanceSpec, unchangedYear, { ...postExecBaseline, reviewTargetYear }), false,
    'still no credit for the early advance with target ' + reviewTargetYear);
}
ok('advance-and-review passes only for a year advanced after execution (its own post-fell baseline), with History open');

// ---- 5. registration -------------------------------------------------------------------------------------------------

assert.equal(isStartable(LESSON), false, 'parked card itself stays non-startable');
// Stage 4: Scenario 2 is now live with three hillside lessons carried by this same registered module.
assert.deepEqual(lessonsOfScenario('scenario-2'), [S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND],
  'Scenario 2 slot holds the three live hillside lessons');
for (const l of [S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND]) {
  assert.equal(lessonById(l.lessonId), l, l.lessonId + ' registered');
  assert.equal(isStartable(l), true, l.lessonId + ' startable');
}
const stage5Index = LESSONS.findIndex((lesson) => lesson.lessonId === 's1-05-fifty-year-woodland');
assert.ok(stage5Index >= 0, 'Scenario 1 Stage 5 is registered');
assert.equal(LESSONS[stage5Index + 1], S2_HILLSIDE_GROUND, 'Scenario 2 lessons come straight after the last Scenario 1 stage');
// Plugging it into Scenario 2 is a data change only: the same card with availability 'available' is startable, and every one
// of its check specs is known to the unchanged checks.js.
const plugged = { ...LESSON, availability: 'available' };
assert.equal(isStartable(plugged), true, 'flipping availability makes the parked card startable without other changes');
for (const s of plugged.steps) if (s.check) assert.equal(isCheckable(s.check), true, s.id + ' stays checkable when plugged in');
const curriculumSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/curriculum.js', import.meta.url), 'utf8');
assert.ok(curriculumSrc.includes("from './lessons/03-timber-habitat.js'"), 'curriculum imports the chapter module');
// The UI server serves tutorial modules by explicit path, so the module must already be in both registrations. These are
// registration-by-inspection substring checks on MultiRoutes.cs and the csproj; they do not start the server or fetch the
// served page.
const routes = readFileSync(new URL('../../src/Ui/MultiRoutes.cs', import.meta.url), 'utf8');
const csproj = readFileSync(new URL('../../src/Ui/SitkaP1.Ui.csproj', import.meta.url), 'utf8');
assert.ok(routes.includes('multi/tutorial/lessons/03-timber-habitat.js'), 'route table serves the chapter module');
assert.ok(csproj.includes('multi/tutorial/lessons/03-timber-habitat.js'), 'csproj embeds the chapter module');
const lessonSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js', import.meta.url), 'utf8');
assert.ok(!/^\s*import\b/m.test(lessonSrc), 'the lesson module imports nothing');
ok('registered once, parked in Scenario 2 (startable by a data flip), after Scenario 1, imported and served by path');

console.log('PASS chapter3: ' + n + ' assertion groups');
