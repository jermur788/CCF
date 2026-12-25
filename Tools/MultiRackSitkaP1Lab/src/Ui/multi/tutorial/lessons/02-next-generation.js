// Scenario 1, Stages 3 to 5 lesson data (5-stage, 50-year Scenario 1 journey, S1-50YR). Data only: this module imports
// nothing. Every player-readable string is in this data, so the copy editor and a later language pack can replace it.
//
// The file keeps the registered 02-next-generation.js name because the UI server serves tutorial modules from an explicit
// route table (src/Ui/MultiRoutes.cs and SitkaP1.Ui.csproj embed each one by path). `LESSON` stays Stage 3 under the
// original lessonId and step ids (formerly Chapter 2), so the encyclopedia deep links, its progressive discovery and any
// stored progress keep working. Stages 4 and 5 are the extra named exports below.
//
// Stages 3 to 5 use the same Scenario 1 woodland as Stages 1 and 2. Stage 3 requires a full review interval
// and leaves the Regeneration lens, Plant and Spot Clear visible.
//
// Engine facts the copy relies on (src/Core/MultiArea/Phase2Models.cs, Phase2Rules.cs; the encyclopedia quotes the same):
// - Light Index 0 (deep shade) to 1 (open ground); the panel's words are < 0.10 Very shaded, 0.10–0.35 Low, 0.35–0.65
//   Moderate, ≥ 0.65 Bright (store.js lightWord).
// - Young European beech: growth 0 below ~0.02, 35% of full at 0.1, 65% at 0.2, full from 0.35; shade death only when growth
//   falls below 15% of full (index below about 0.05); grows into a full tree at 3.5 m whatever the light.
// - Young Sessile oak: growth 30% of full at 0.2, 60% at 0.3, full from 0.5; survival below 100% under 0.2 (90% at 0.15);
//   grows into a full tree at 3.5 m only where the index is at least 0.2.
// - Both grow at most 0.35 m a year before browsing; the shelter lasts 8 years (ShelterEffectiveYears = 8).
// - Bramble and bracken cover drifts towards a level that rises with light (about 8% in deep shade to 80% in full light).
// - Skip to Review jumps to the engine's suggested review year (4 years after the last fell, at most 5 years per press) and
//   stops when the Work Plan is open (MultiAreaTimePacing.cs). Since the time-safety pass it asks for confirmation first, in
//   the same skip dialog as the multi-cycle skip (it opens on Cancel; Esc cancels).
// - Multi-cycle skip (MultiAreaTimePacing.cs AdvanceCycles; multi.html #skip-cycles-2/#skip-cycles-3; panels/time-history.js):
//   two items in More time choices, "Skip 2 cycles to Year N — 8 years" and "Skip 3 cycles to Year N — 12 years". A cycle is
//   the game's 4-year review gap, not a thinning cycle. Each asks for confirmation, then runs normal Advance Year years one
//   after another; it refuses with nothing changed while any Pending or Approved work exists, and it has no Year 50 cap.
//   While a guided lesson is active on the Scenario 1 woodland the items stay hidden until Year 20.
// - History records a year with no executed work as "No work" (panels/time-history.js). There is no "No Work" button: resting
//   a rack means leaving the Work Plan empty and advancing.
// Established forestry knowledge (not an engine rule): heavy early opening of tall, slender conifers raises windthrow risk;
// faster young beech readily overtops oak in mixtures. Storms are off in the Scenario 1 starter, so the copy says the wind risk
// is real and tested in later scenarios rather than claiming the game will blow trees over here.
const PLANT_QUEUED_CHECK = Object.freeze({ id: 'broadleafPlantQueued' });
const PLANT_PLAN_DONE_CHECK = Object.freeze({ id: 'plantingCompletedSinceBaseline' });

// The starter is created storms-off. At this base the engine omits the setting when storms are off, so the page
// payload cannot reliably distinguish a storms-on woodland.
// Identical to the Stage 1 starter in 01-reading-releasing.js (lesson modules import nothing, so it is repeated here).
const STARTER = Object.freeze({
  widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: false, siteMoisture: 'NeutralLegacy',
  jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
});
const STARTER_CHECK = Object.freeze({ id: 'woodlandIsStarter' });
const OAK = Object.freeze({ speciesId: 'sessile-oak' });
const GUARDRAIL = Object.freeze({ guardrail: 20 });
const LENSES = Object.freeze(['woodland', 'regeneration']);
const yearCheck = (year) => Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year }) })]) });

export const LESSON = Object.freeze({
  lessonId: '02-bringing-on-next-generation',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 3,
  extendTreatment: true,
  thenNowFrom: '01-reading-releasing',
  starter: STARTER,
  title: 'Stage 3: Early Underplanting with Shade-Tolerant Beech',
  // Locked owner rule (UI Redesign Slice 2): Stage 3 adds the Regeneration lens; Harvesting and Habitat stay hidden in
  // Scenario 1. This limits lenses only; Plant and Spot Clear stay available.
  chapterLabel: 'Stage 3',
  lenses: LENSES,
  blurb: 'Year 8 to 12. Review both thinnings in History, read the light on the forest floor, plant a few young European beech with tree shelters in dappled pockets, and weigh up why oak waits for brighter light.',
  intro: 'A continuous-cover woodland keeps its cover by growing the next generation underneath the old one. In this stage you will read how much light reaches the forest floor, then plant a couple of young European beech—a tree that copes with shade—with 8-year tree shelters against deer. Sessile oak needs far brighter light. You can still plant oak now if you find a bright enough spot, but opening a wide gap for it this early has real drawbacks, which this stage explains. Oak gets its own turn in Stage 4. Continue with your Scenario 1 starter woodland.',
  completion: Object.freeze({
    title: 'Stage 3 complete',
    note: 'In Stage 4 you will widen the light gradually over three review cycles and bring in Sessile oak.',
    nextLessonId: 's1-04-expanding-light',
    nextLabel: 'Start Stage 4',
    pauseLabel: 'Explore this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      // The first History prompt in Scenario 1: Year 8, after two full review cycles (Stages 1 and 2 read the Review Snapshot).
      id: 'compare1',
      kind: 'read',
      prompt: 'Open History, then carry out the third thinning.',
      note: 'You have finished two review cycles, so there is now real change to look back on. Open History and review both thinnings. Under Then vs. Now, see how your first Crop Tree has grown since Year 0.\n\nThen close History and check your Crop Trees with Tab. Where crowns are crowded, tick the rivals to remove and add them to the Work Plan. Use Extend Treatment for the other rack if appropriate. Approve and Execute before you check the light for planting.',
      how: 'Click History at the top right. On the Overview charts, gold bands mark each thinning. Follow basal area and Mean DBH through the recorded years. By Year 8, look for the effects of both thinnings. Close History when you’re done.',
      why: 'One tree shows how a crown responded to release. The charts show how the whole woodland responded.',
      spotlight: 'history',
      // Shown inside the History drawer, which covers the tutorial card's map.
      historyTip: 'Gold bands mark each thinning. Follow basal area and Mean DBH from Year 0 to now. Under Then vs. Now, see how your first Crop Tree has grown.',
      whyTopic: 'average-dbh',
      showMe: Object.freeze({ focusId: 'history-open' }),
      skipIfAlreadyPast: true,
    }),
    Object.freeze({
      id: 'regen-lens',
      kind: 'read',
      prompt: 'Switch to the Regeneration lens.',
      note: 'Lenses change what you see, not the woodland. The Regeneration lens shows ground light, undergrowth and natural seedlings, and it opens on safe Select Tree inspection.\n\nIf Show Crop Candidates is still on, open Overlays and switch it off: the candidate rings make the ground harder to read. Your map position, selected tree and any Work Plan draft stay as they were.',
      how: 'Choose Regeneration in the lens bar at the foot of the map (or hold Shift and press 2). Then open Overlays and switch off Show Crop Candidates. Nothing is planted until you choose the Plant tool yourself.',
      why: 'The next generation starts on the forest floor, and the thinnings you have already done decide how much light reaches it. Seeing light, bramble, bracken and existing seedlings together tells you where young trees have a reasonable chance.',
      spotlight: 'lens:regeneration',
      showMe: Object.freeze({ lens: 'regeneration' }),
      explainId: 'lenses-tools',
    }),
    Object.freeze({
      id: 'inspect-gap',
      kind: 'read',
      prompt: 'Read the light on the forest floor.',
      note: 'The game scores ground light with a Light Index from 0 (deep shade) to 1 (open ground); the panel calls under 0.10 Very shaded, 0.10–0.35 Low, 0.35–0.65 Moderate and 0.65 or more Bright. The two broadleaves respond very differently.\n\nYoung European beech reaches its full growth rate from an index of about 0.35, still manages about two-thirds of it at 0.2 and about a third at 0.1.\n\nYoung Sessile oak needs about 0.5 for full growth, manages only about 30% at 0.2, starts losing trees to shade below 0.2, and only grows on into a full tree where the index is at least 0.2. So dappled pockets of Low to Moderate light suit beech now; oak needs much brighter light.',
      how: 'Open Overlays and choose the Light Guide overlay, then choose Inspect Cell in the tools rail on the left. Click a ground square to read one planting patch at a time.\n\nThe panel shows the light index, bramble and bracken cover, browse pressure and any natural seedlings. Look for dappled pockets under a break in the canopy: not the darkest ground, and not a wide-open hole.',
      why: 'Planting into deep shade wastes nursery stock, and planting into a wide-open gap invites bramble. Reading the ground first is cheaper than finding out years later that a sapling never had a chance.',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-cell' }),
      explainId: 'modelled-light',
    }),
    Object.freeze({
      id: 'choose-planting',
      kind: 'action',
      prompt: 'Plant a couple of young beech with tree shelters.',
      note: 'Choose the Plant tool, pick European beech and tick Add 8-year shelter: young broadleaves are a favourite food of deer, and the shelter protects each one for its first 8 years. Two or three beech in separate dappled pockets are plenty. The oak trade-off: you can choose Sessile oak instead—the game never stops you—but oak needs much brighter light than this canopy gives.\n\nCutting a wide gap for it now would leave the tall, slender Sitka around the gap exposed to wind (storms are switched off in this scenario, but windthrow is a real risk, and later scenarios test it), and the sudden light would let bramble and bracken grow thick around the young trees.',
      how: 'In the Regeneration lens choose Plant in the tools rail on the left, then click a planting point in a dappled pocket.\n\nPick European beech, tick Add 8-year shelter (and Spot-clear ~1 m² if the ground is weedy), then click Queue to Work Plan. Repeat for one or two more spots. Nothing changes in the woodland until the plan is executed.',
      why: 'Underplanting shade-tolerant beech makes use of the light your thinnings have already made, without opening the stand to wind. Shelters matter because deer browsing is one of the commonest reasons young broadleaves fail.',
      // Either broadleaf completes this step: oak is never locked out, only explained.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, PLANT_QUEUED_CHECK]) }),
      spotlight: 'lens:regeneration',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-plant' }),
    }),
    Object.freeze({
      id: 'review-plant-plan',
      kind: 'action',
      prompt: 'Review your Work Plan, approve, and execute.',
      note: 'Open the Work Plan and check the planting lines and any shelter or spot-clear lines. Approve it, then Execute. Only Execute plants the saplings, fits the shelters and clears the spots; until then the woodland is unchanged.',
      how: 'Open the Work Plan tab and expand Pending Tree Orders to check the planting and any extras. Click Approve, then click Execute: Approve is your confirmation, and Execute carries out the plan straight away. Look for the new saplings and their shelters on the map once the work is carried out.',
      why: 'Planning, approval and execution are separate so you can check the weight of the work before committing. The same gate applies to planting as to felling.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, PLANT_PLAN_DONE_CHECK]) }),
      baselineFrom: 'choose-planting',
      progress: Object.freeze({ kind: 'plantExecution' }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance-regen',
      kind: 'action',
      prompt: 'Advance four full years before Stage 4.',
      note: 'Advance from Year 8 to Year 12. If you planted later, allow four years from planting. If Skip to Review stops early, use Advance Year to finish.',
      how: 'Click Advance Year at the top right once for each year, or open More time choices (the arrow beside it) and choose Skip to Review, then confirm. Skip to Review stops early if the Work Plan still has orders in it.',
      why: 'A review cycle shows whether the young trees survived, grew and stayed protected. Checking too soon tells you very little; waiting too long lets competition close over them.',
      // A suggested review can be fewer than four years away.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'stageThreeReviewComplete' })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'inspect-young-trees',
      kind: 'read',
      prompt: 'Return and inspect your planted trees and seedlings.',
      note: 'Select a planted sapling on the map and read its species, height, age, browse record and shelter state. Then look around it: has bramble or bracken grown back, and are natural seedlings present? Broadleaves establish slowly under spruce.\n\nAdvancing time allowed your saplings to take root, but a review cycle belongs to the whole woodland. In practice, this is when a forester checks whether overstorey Crop Trees have closed their crowns and need another light release to keep both their timber growing and light feeding the young broadleaves below.',
      how: 'Choose Select Tree in the tools rail and click the sapling to open its panel. Check whether the shelter is active or expired and when it was last browsed. Use Inspect Cell to check light and undergrowth in a nearby planting patch. To inspect a planting that died or became an adult, select its record under Planted saplings in the tree list. Then click one of your original Crop Trees on the map and look at its crown.\n\nLook at how closely neighbouring crowns press against it and consider whether another release is due.',
      why: 'Survival is not the same as success. A sapling can be alive but repeatedly browsed, or alive but losing the race with undergrowth. Looking honestly at both tells you whether to weed, shelter, plant again—or thin again to let more light in.',
      spotlight: 'mode-tree',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-tree' }),
    }),
    Object.freeze({
      id: 'chapter2-complete',
      kind: 'read',
      prompt: 'Finish Stage 3 and look ahead.',
      note: 'You have planted and reviewed the first of the next generation. The species, the shelters and the spots were your choices.\n\nKeep thinning on your review cycle, lightly: each pass releases your Crop Trees and keeps enough light reaching these young trees. In Stage 4 you will widen the light gradually and bring in oak.',
      how: 'Choose Finish Stage 3 to see what comes next, or pick another stage from the lessons list (Learn, top right).',
      why: 'Continuous-cover forestry is a repeated cycle: observe, decide, carry out the work, then come back and judge the result. Thinning and regeneration are two halves of that cycle—felling across successive cycles both releases your best trees and opens the light the next generation needs.',
      continueLabel: 'Finish Stage 3',
    }),
  ]),
});

// Stage 4 (Year 12 to 24): faded guidance across three review cycles. Step ids that main.js maps to a gold next-action cue
// (wave3, advance1, advance2, finalReview) are reused where the step does the same job.
export const STAGE_4 = Object.freeze({
  lessonId: 's1-04-expanding-light',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 4,
  extendTreatment: true,
  title: 'Stage 4: Expanding Light & Introducing Oak',
  chapterLabel: 'Stage 4',
  lenses: LENSES,
  starter: STARTER,
  blurb: 'Year 12 to 24. Work through three review cycles with lighter guidance: widen a few brighter patches with light thinnings, plant Sessile oak in its own spots away from the beech, and learn when to leave the woodland alone.',
  intro: 'From here the tutorial says less and you decide more. Over three 4-year review cycles you will widen a few brighter patches with light thinnings, plant Sessile oak where the light has risen, and decide at each review whether any work is needed at all. In these later thinnings most Crop Trees need only 0 to 2 rivals removed. Keep each thinning under about 20% of basal area.',
  completion: Object.freeze({
    title: 'Stage 4 complete',
    note: 'In Stage 5 you will carry the woodland on to Year 50 and compare it with where you started.',
    nextLessonId: 's1-05-fifty-year-woodland',
    nextLabel: 'Start Stage 5',
    pauseLabel: 'Explore this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'cycle-rhythm',
      kind: 'read',
      prompt: 'Plan your rhythm for the next three reviews.',
      note: 'Each review follows the same rhythm: read the stand numbers, check your Crop Trees’ crowns, read the ground light, then decide—thin lightly, plant, or leave it be.\n\nTo check the Crop Trees you have already marked one by one, turn the candidate overlays off, click the map and press Tab / Shift+Tab: each press selects the next / previous marked Crop Tree, wrapping round at either end. Next crop → and ← Prev crop in the Woodland Navigator do the same with the mouse.',
      how: 'With both candidate overlays off, click the map and press Tab to step through your Crop Trees (Shift+Tab to go back). Or open More at the top of the right-hand panel and choose Navigator; under Marked Crop Trees, click Next crop →.',
      why: 'Coming back on a steady cycle, and cutting only when the trees need it, is what keeps a continuous-cover woodland steady.',
    }),
    Object.freeze({
      id: 'wave3',
      kind: 'action',
      prompt: 'Widen a brighter patch with a light thinning.',
      note: 'Pick one or two places where the light is already Moderate and remove a few more crowns around them, so each patch grows gradually rather than all at once.\n\nAround your Crop Trees, take out only the 0 to 2 rivals still pressing into their crowns. Keep the whole thinning under about 20% of basal area. Execute this thinning before you plant, so the light has risen when the oak goes in.',
      how: 'Select the trees around the patch and add them to the Work Plan (Fell this tree, or a Crop Tree’s ticked rivals with Spacebar), then open the Work Plan, Approve and Execute. Afterwards check the planting patch again with Inspect Cell in the Regeneration lens.',
      why: 'Light, gradual opening raises the light on the ground without exposing the stand to wind or flooding the patch with bramble.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' })]) }),
      progress: Object.freeze({ kind: 'planExecution', params: GUARDRAIL }),
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'plant-oak',
      kind: 'action',
      prompt: 'Plant Sessile oak in its own bright spots.',
      note: 'Now plant a few Sessile oak, with 8-year shelters, in the brightest patches—ideally a light index of about 0.5 or more, where young oak grows at its full rate. Keep the oak in separate spots, away from your beech.\n\nBeech reaches its full young growth in much less light (about 0.35, against oak’s 0.5), so in a shared, half-shaded patch the beech would gain height faster, and in real mixed woods young beech readily overtops oak.',
      how: 'In the Regeneration lens, use Inspect Cell to find a bright planting patch away from your beech, then choose Plant, pick Sessile oak, tick Add 8-year shelter and click Queue to Work Plan.',
      why: 'Giving oak its own light means it does not have to win a race it is built to lose in shade.',
      // An oak queued now, or one already planted since the thinning step began (planted together with the thinning).
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ any: Object.freeze([
        Object.freeze({ id: 'broadleafPlantQueued', params: OAK }),
        Object.freeze({ id: 'plantingCompletedSinceBaseline', params: OAK })]) })]) }),
      baselineFrom: 'wave3',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-plant' }),
    }),
    Object.freeze({
      id: 'execute-oak',
      kind: 'action',
      prompt: 'Approve and execute the oak planting.',
      note: 'Open the Work Plan, check the oak and shelter lines, then approve and execute. Only Execute plants the oak.',
      how: 'Open the Work Plan tab, click Approve, then click Execute. Approve is your confirmation: Execute carries out the plan straight away.',
      why: 'The same plan-approve-execute gate applies to every job in the woodland.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'plantingCompletedSinceBaseline', params: OAK })]) }),
      baselineFrom: 'wave3',
      progress: Object.freeze({ kind: 'plantExecution', params: OAK }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance1',
      kind: 'action',
      prompt: 'Advance to the Year 16 review.',
      note: 'Step forward to the next review.',
      how: 'Click Advance Year, or choose Skip to Review in More time choices.',
      why: 'The oak and beech need time; so do the crowns you released.',
      check: yearCheck(16),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'quiet-review',
      kind: 'read',
      prompt: 'Decide whether this review needs any work.',
      note: 'Not every review needs a cut. If the crowns in a rack still have room and its young trees have light, the right decision can be no work at all: leave the Work Plan empty and advance.\n\nHistory then records that year as “No work”—a choice, not a missed task. If crowns are closing in again, thin lightly as before.',
      how: 'Read the stand numbers and check a few Crop Trees (Next crop → in the Navigator). If nothing needs doing, simply advance. If something does, add it to the Work Plan, then approve and execute it first.',
      why: 'Resting a rack lets the stand put on wood and lets young trees settle without disturbance. Restraint is part of continuous-cover forestry.',
    }),
    Object.freeze({
      id: 'advance2',
      kind: 'action',
      prompt: 'Advance to the Year 20 review.',
      note: 'Same rhythm: look, decide, act only if needed, then advance.',
      how: 'Advance Year, or Skip to Review in More time choices.',
      why: 'A steady rhythm matters more than any single review.',
      check: yearCheck(20),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'finalReview',
      kind: 'action',
      prompt: 'Advance to Year 24.',
      note: 'One more cycle on your own. At Year 24 you are about halfway through Scenario 1.',
      how: 'Advance Year, or Skip to Review in More time choices. From Year 20 that menu also lists longer skips of 2 and 3 cycles; Stage 5 explains them, and one 4-year cycle is all you need here.',
      why: 'By now the young broadleaves and the released Crop Trees are both building on the light you have managed.',
      check: yearCheck(24),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
  ]),
});

// Stage 5 (Year 24 to 50). Introduces the multi-cycle skip (2 cycles = 8 years, 3 cycles = 12 years) alongside Advance Year
// and Skip to Review. Skip 3 cycles from Year 24 lands exactly on the Year 36 check; neither skip stops at Year 50 by itself.
export const STAGE_5 = Object.freeze({
  lessonId: 's1-05-fifty-year-woodland',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 5,
  thenNowFrom: '01-reading-releasing',
  extendTreatment: true,
  title: 'Stage 5: Reaching the 50-Year Woodland',
  chapterLabel: 'Stage 5',
  lenses: LENSES,
  starter: STARTER,
  blurb: 'Year 24 to 50. Move through the decades with Advance Year, Skip to Review and the multi-cycle skips (2 cycles = 8 years, 3 cycles = 12 years), step in lightly when crowns close, watch your broadleaves climb, and compare Year 0 with Year 50 in History.',
  intro: 'The last stage covers 26 years. Advance Year moves the woodland on one year. The arrow beside it opens More time choices, which holds two kinds of skip. Skip to Review jumps to the next suggested review year (up to 5 years per press) and stops early if the Work Plan still has orders in it. The multi-cycle skips, Skip 2 cycles (8 years) and Skip 3 cycles (12 years), cover two or three of the game’s 4-year review cycles in one go. Between reviews, step in lightly only when the crowns close back in.',
  completion: Object.freeze({
    title: 'Scenario 1 complete',
    note: 'You have managed this woodland for 50 years. Keep managing it, or start any stage again from the lessons list. Scenarios 2 and 3 are planned.\n\nThe Woodland Builder is now unlocked for good. Open it from the Starting Menu to build your own woodland with the same tools and the same three species. Replaying Scenario 1 or resetting tutorial progress never locks it again.',
    nextLessonId: null,
    nextLabel: '',
    pauseLabel: 'Keep managing this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'long-view',
      kind: 'read',
      prompt: 'Plan how to cover the next 26 years.',
      note: 'Use Skip to Review to move from one review to the next, about 4 years at a time, or a multi-cycle skip to cover a quiet stretch in one go: Skip 3 cycles from Year 24 lands exactly on Year 36. A multi-cycle skip runs ordinary years one after another, just as if you pressed Advance Year 8 or 12 times.\n\nThe trees grow, shade and undergrowth change, and some trees may die, but nothing is marked, approved or carried out for you, and you get no review in between. Crowns can therefore close further than they would on a 4-year rhythm before you next look. A cycle here is the game’s 4-year review interval, not a completed thinning.\n\nAt each review, glance at basal area: when it has climbed back towards where it was before your last thinning, the crowns are closing and a light thinning is due. In these later decades most Crop Trees need 0 to 2 rivals removed, and some reviews need nothing at all.',
      how: 'Open More time choices (the arrow beside Advance Year). Skip to Review, Skip 2 cycles and Skip 3 cycles each show the year they will reach and ask you to confirm; the confirmation opens on Cancel, and Esc cancels it.\n\nSkip to Review stops early if the Work Plan still has orders. The cycle skips will not start at all while the Work Plan holds pending or approved work, so execute or clear that work first. In a guided lesson they appear in the menu once this woodland reaches Year 20.',
      why: 'Light, regular attention keeps the canopy steady and the young trees in light, without ever opening the stand all at once.',
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'advance1',
      kind: 'action',
      prompt: 'Manage through the reviews to Year 36.',
      note: 'Review, decide, act lightly if needed, and move on.',
      how: 'Skip 3 cycles in More time choices, or Skip to Review and Advance Year review by review.',
      why: 'Each review is a small decision; together they shape the woodland.',
      check: yearCheck(36),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'understorey',
      kind: 'read',
      prompt: 'Look in on the young broadleaves.',
      note: 'Switch to the Regeneration lens and select some of your planted beech and oak, and any natural seedlings. Read their height and age, and whether their shelters have expired: an 8-year shelter does not last for ever, and the panel says when it has.\n\nA sapling that reaches 3.5 m becomes a full tree on the map (an oak only where the light index is at least 0.2).',
      how: 'Choose Regeneration in the lens bar, then Select Tree, and click a planted sapling—or pick one under Planted saplings in the tree list, where a sapling that has grown into a tree is listed as Promoted.',
      why: 'The young broadleaves are the woodland’s next canopy, so how they are doing should guide your next thinnings.',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-tree' }),
    }),
    Object.freeze({
      id: 'finalReview',
      kind: 'action',
      prompt: 'Carry on to Year 50.',
      note: 'Keep the same rhythm through the last 14 years. From Year 36, Skip 3 cycles reaches Year 48 and Skip 2 cycles Year 44, so take one more look at the crowns when you arrive.\n\nNeither multi-cycle skip stops at Year 50 for you. Finish the last few years with Advance Year so you arrive on Year 50.',
      how: 'Skip 2 cycles or Skip 3 cycles in More time choices for the long stretch, then Advance Year until the status bar reads Year 50.',
      why: 'Fifty years is the end of this scenario, not of the woodland.',
      check: yearCheck(50),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'historyOpen',
      kind: 'action',
      prompt: 'Open Woodland History.',
      note: 'History holds the readings recorded every year since Year 0.',
      how: 'Click History at the top right of the map.',
      why: 'Fifty years of records show the woodland you have shaped.',
      check: Object.freeze({ id: 'historyOpened' }),
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'compare-0-50',
      kind: 'read',
      prompt: 'Compare Year 0 with Year 50.',
      note: 'Compare basal area, Mean DBH and living trees across the charts. Gold bands mark thinnings. Under the year list, check how your first Crop Tree fared in Then vs. Now.\n\nSome trees may have died. Surviving beech and oak can form a developing understorey. These are young trees, not yet great mature oaks.',
      how: 'Read the Overview charts from Year 0 to Year 50. Open All readings under Then vs. Now for the numbers. Choose Finish Scenario 1 when ready.',
      why: 'Continuous-cover forestry is judged over decades. Seeing where the woodland started, and how slowly its next generation grows, is what sets your expectations for the decades still to come.',
      continueLabel: 'Finish Scenario 1',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
  ]),
});
