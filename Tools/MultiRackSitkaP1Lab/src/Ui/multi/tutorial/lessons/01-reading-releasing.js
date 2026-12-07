// Chapter 1 lesson data (SPEC-multi-2d-tutorial-part1-v1 §5.4, §5.5.1, Appendix A.1). Data only: this module imports nothing.
// Lesson-card lane MULTI-2D-TUTORIAL-LESSON-CARDS-20261203 (Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/)
// supersedes the earlier Appendix A.1 wording and the TUTORIAL-POLISH-20261202 revisions: this file now holds the owner-approved
// sequence (one thinning, a 5-year review and a History finale). specs/multi-2d-tutorial-part1-v1/spec.md §5.5.1 and
// Appendix A.1 still describe the earlier 13-step, three-thinning lesson and now lag this file; they need a separate,
// authorised spec sync (the spec is outside this lane's file fence). Every `how` names only controls that exist at this base.
// The UI & map controls lane (feat/multi-2d-ui-controls-and-floor-assets-v1) added "Designate as Habitat Tree", the stem-form
// class, "Prune All Eligible Crop Trees", the top-bar delta and the inspector growth record, and this copy now names them;
// "Advance 5 Years (Review Cycle)" still does not exist, and the copy says plainly that it is a pending follow-up.
// The 10–12 m spacing, 70–100 Crop Trees/ha, 15–25% basal-area reduction and 5-year review are owner-provided teaching
// guidance, not engine rules (spec A-05). Checks bind only to engine facts (checks.js); steps with no engine check are reads.
// `buttonHighlight` (competitors step) is forward-compatible metadata: the runner ignores unknown fields and nothing reads it yet.
const STARTER_CHECK = Object.freeze({ id: 'woodlandIsStarter' });
// Wave 1 targets: the step's "4–6 Crop Trees" lower bound, and at least one chosen removal per Crop Tree (the note asks for
// "1–2 competitors around each"). A tutorial calibration taken from the owner's copy, not an engine rule.
const WAVE1_TARGETS = Object.freeze({ minCrop: 4, minFells: 4 });
const THINNING_TARGET = Object.freeze({ minimum: 15 });

export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing',
  schemaVersion: 1,
  availability: 'available',
  title: 'Transforming a Small Plantation (First Thinning & Review)',
  blurb: 'Choose your first Crop Trees and a Habitat Tree across a small Sitka plot, carry out one thinning, and watch average trunk width and stand density respond over a 5-year review.',
  intro: 'This 0.16-hectare Sitka spruce plot has two racks and about 288 trees. A good rule of thumb for conifers is to space Crop Trees roughly 10 to 12 metres apart—which works out to about 12 to 16 Crop Trees here (6–8 per rack) once the stand is mature. In this lesson you will work through your first release step by step, extend Thinning 1 across both racks, then advance one 5-year review and read the response in the top bar and History. You choose the trees—there is no single right cut.',
  // Created through the existing New Woodland dialog (custom rectangle). siteMoisture mirrors the dialog's default option
  // (U-05: absent and NeutralLegacy build identical woodlands).
  starter: Object.freeze({
    widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
    speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: true, siteMoisture: 'NeutralLegacy',
    jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
  }),
  simplify: Object.freeze({ chapter: 1 }),
  // UI Redesign Slice 2 (locked owner rule): Chapter 1 shows only the lenses it teaches. The observe step teaches Woodland and
  // the trees step teaches Trees; Regeneration arrives in Chapter 2; Harvesting and Habitat stay hidden in Scenario 1.
  chapterLabel: 'Chapter 1',
  completion: Object.freeze({
    title: 'Chapter 1 complete',
    note: 'In Chapter 2, you’ll bring on the next generation by planting oak and beech in this woodland.',
    nextLessonId: '02-bringing-on-next-generation',
    nextLabel: 'Start Chapter 2',
    pauseLabel: 'Explore this woodland',
  }),
  lenses: Object.freeze(['woodland', 'trees']),
  steps: Object.freeze([
    Object.freeze({
      id: 'observe',
      kind: 'read',
      prompt: 'Walk the plot and read the stand numbers.',
      note: 'Start by observing the woodland from above in the Woodland lens, which shows the whole stand and its ground. In the status bar at the top left, Avg diameter (cm) is the average trunk width at chest height (about 1.3 m up), and Basal area (m²/ha) is how tightly packed the stand is: the trunk cross-sections in one hectare added together. Use the 5 m / 10 m border ruler to judge distances across both racks.',
      how: 'Keep Woodland selected in the lens bar at the foot of the map (lenses only change what you see). Note Avg diameter and Basal area in the status bar at the top left. View both racks, then click any tree on the map.',
      why: 'Reading both numbers before cutting gives you a clear baseline for judging Thinning 1. Average DBH climbs as released trees grow. An unthinned Sitka plantation often starts high, around 40–55 m²/ha or even higher; Basal Area steps down at a thinning (taking it down gradually keeps the stand stable) and creeps back up as the trees grow.',
      showMe: Object.freeze({ lens: 'woodland', focusId: 'stand-chip' }),
    }),
    Object.freeze({
      id: 'trees',
      kind: 'read',
      prompt: 'Inspect a tree up close.',
      note: 'Lenses only change what you see—they never alter the woodland. Switch to Trees to compare trunk diameters, heights and stem form.',
      how: 'Choose Trees in the lens bar at the foot of the map and click a few tall, healthy trees. Read each one\'s diameter (DBH) and height in the right-hand panel, and look at its stem form: the Tree panel shows the engine\'s stem-form class (Class A straight and clean, Class B minor sweep or branching, Class C forked, coarse or damaged), its crown position and its defect note.',
      why: 'Strong, straight, well-formed dominant trees make the best long-term Crop Trees because their crowns respond best once given room.',
      spotlight: 'lens:trees',
      showMe: Object.freeze({ lens: 'trees' }),
      explainId: 'lenses-tools',
    }),
    Object.freeze({
      id: 'crop',
      kind: 'action',
      prompt: 'Pick one strong, healthy tree in Rack 1 as your first Crop Tree.',
      note: 'Continuous-cover forestry starts by choosing what to keep. Spacing Crop Trees roughly 10–12 m apart sets up the final mature stocking of about 70–100 Crop Trees per hectare. Today you only need to fell the 1–2 neighbours pressing directly into this tree\'s crown, not clear the whole gap to the next Crop Tree.',
      how: 'With a vigorous living tree selected, choose Retain as Crop Tree in the Tree panel. Notice the faint 10 m spacing ring showing roughly how far to leave before your next Crop Tree.',
      why: 'Spacing conifer Crop Trees roughly 10 to 12 metres apart works on any size of woodland: it leads to about 70–100 well-grown Crop Trees per hectare at maturity, protects your best stems and gives every thinning a clear purpose. Releasing only the 1–2 immediate crown competitors now keeps the stand sheltered while the Crop Tree responds.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased' })]) }),
      spotlight: 'lens:woodland',
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
      ringWhileSelecting: true,
      capturesThen: true,
    }),
    Object.freeze({
      id: 'habitat',
      kind: 'read',
      prompt: 'Designate one tree as a permanent Habitat Tree.',
      note: 'Continuous-cover forestry balances commercial timber with living ecology. Stems with forks, heavy branches or trunk scars will not make prime sawlogs, but they provide essential shelter for wildlife, nesting birds, bats and lichens.',
      how: 'Open Overlays (the layers button in the lens bar at the foot of the map) and turn on Show Habitat Candidates: forest-green halos mark the trees the engine suggests (coarse, forked or damaged stems). Use Next > to step through them, check the stem-form class in the Tree panel (Class C stems never make good sawlogs), then click Designate as Habitat Tree. A Habitat Tree cannot also be a Crop Tree, and a tree that already has a Fell or Prune order must be removed from the Work Plan first.',
      why: 'Habitat trees are permanently exempt from commercial felling and timber pruning. Keeping them maintains structural diversity in the stand and provides future standing deadwood.',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 'competitors',
      kind: 'action',
      prompt: 'Read the neighbours competing with your Crop Tree.',
      note: 'Look at the ranked neighbours crowding your timber Crop Tree. In a first crown thinning, removing 1 to 2 direct crown rivals usually gives a strong release without opening a wind-prone hole.',
      how: 'Keep your Crop Tree selected and read its ranked competitors in the panel. Check where each numbered neighbour stands on the map.',
      why: 'Crown thinning removes main-canopy rivals rather than small suppressed stems, freeing light directly around your best crowns.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
      // Scaffolded action-button highlight for this step only (forward-compatible metadata; not yet read by the runner).
      buttonHighlight: true,
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Propose your first release: add 1–2 competitors to the Work Plan.',
      note: 'Choose which direct crown competitors around this first Crop Tree should go. Look first at the larger, closer main-canopy trees pressing into its upper crown, not the small suppressed understorey stems beneath it, which take little of its light. Nothing is cut yet—you are only drafting a Work Plan.',
      how: 'Read the crowding share (the CI share % beside each neighbour) as a helpful clue: it combines how big a neighbour is and how close it stands, but it is not an order to cut #1. Tick 1–2 chosen competitors in the list (or use the numbered map buttons) and click Add to Fell plan at the foot of the Tree tab (the button shows how many you have ticked).',
      why: 'Removing direct rivals lets your Crop Tree expand its crown. Balance that against wind shelter: avoid opening every side of it at once. Keep valuable neighbours too, such as strong straight stems, rare species and your Habitat Tree. There is no single right tree.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'wave1',
      kind: 'action',
      prompt: 'Expand Thinning 1 across both racks: mark 4–6 Crop Trees.',
      note: 'One tree is just a start. Use the border ruler and 10 m spacing ring to pick 4 to 6 well-spaced Crop Trees across Rack 1 and Rack 2, and select 1–2 direct crown competitors around each for your Work Plan.',
      how: 'Repeat across both racks: mark a Crop Tree roughly 10–12 m from existing ones, check its top competitors, and add 1–2 chosen removals to the Work Plan.',
      why: 'Releasing Crop Trees across both racks opens the canopy evenly and creates enough timber volume to justify a contractor visit, without over-thinning on the first pass.',
      // Flow fix (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201): marks AND releases, in any order, one or several plans.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: WAVE1_TARGETS })]) }),
      progress: Object.freeze({ kind: 'cropRelease', params: WAVE1_TARGETS }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree' }),
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'reviewPlan',
      kind: 'read',
      prompt: 'Review your Work Plan, prune crop trees, and check the quote.',
      note: 'Before anything is cut, check that the thinning is balanced. A good first thinning usually aims to reduce basal area by about 15–25%: enough to let light in around your Crop Trees without destabilising the stand.',
      how: 'Open the Work Plan tab (the Work Plan button at the top right) and read the listed trees and the contractor quote. Prune All Eligible Crop Trees shows how many of your Crop Trees the engine would prune now, the contractor cost and the landowner hours; one click queues all of them and leaves out Habitat Trees, Class C stems and trees outside the size window. You can still prune a single tree from its Pruning box with Add to Prune plan.',
      why: 'Pruning removes the lower branches of a Crop Tree so the wood it grows from now on is knot-free, producing higher-value sawlogs. Checking the plan as a whole lets you judge the weight of the cut before you commit to it.',
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
    }),
    Object.freeze({
      id: 'execute1',
      kind: 'action',
      prompt: 'Approve and execute the felling in your Work Plan.',
      note: 'In the Work Plan, check the listed trees, contractor quote, and timber value one last time. When it looks right, approve the plan and execute it to carry out Thinning 1.',
      how: 'Open the Work Plan and check the projected basal area. Aim for at least 15% reduction across the woodland. Review the quote, click Approve, then click Execute and confirm. Watch Avg diameter and Basal area update in the status bar.',
      why: 'Keeping planning, approval, and execution separate lets you check both the weight of the cut and the real harvesting cost before any tree comes down.',
      // Flow fix: releases already approved and executed during wave1 count (baseline and quote latch carried from wave1),
      // and the step waits until no chosen Fell is left unexecuted in the plan.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'quoteShown' }), Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' }), Object.freeze({ id: 'thinningReductionReached', params: THINNING_TARGET })]) }),
      baselineFrom: 'wave1',
      progress: Object.freeze({ kind: 'planExecution', params: THINNING_TARGET }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance1',
      kind: 'action',
      prompt: 'Advance 5 years to let the woodland respond.',
      note: 'Trees respond over growing seasons, not days. Woodlands like this are reviewed on a 5-year cycle, so step forward to your first review and give your newly released Crop Trees time to put on diameter and crown width. A single "Advance 5 Years (Review Cycle)" button is planned as a follow-up.',
      how: 'Click Advance Year (the butter button at the top right), once for each year, until you reach the review year. Skip to Review is in the arrow menu beside Advance Year after you choose Show all controls.',
      why: 'Returning on a regular review cycle lets crowns grow into the new space and shows how stand density recovers before the next thinning.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearReachedReviewTarget' })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'compare1',
      kind: 'read',
      prompt: 'Inspect your Crop Tree\'s growth curve and top-bar deltas.',
      note: 'Look at how Avg diameter (cm) and Basal area (m²/ha) in the status bar have shifted since Thinning 1. The status bar now shows the change since that thinning beside Avg diameter, for example "Avg diameter 24.3 cm (+1.8 cm since Thinning 1)".',
      how: 'Click your original Crop Tree on the map and read Diameter growth in its Tree panel (its DBH at the start, at the thinning and now), then open History (More → Results) and read the Then vs. Now panel under Growth & Response, which sets its earlier trunk diameter, height and crown radius beside today\'s.',
      why: 'Watching both individual Crop Trees and stand-wide Average DBH tells you whether your first thinning gave enough room—or if crowns are already closing back in.',
      showMe: Object.freeze({ pane: 'history', focusId: 'learn-then-now' }),
    }),
    Object.freeze({
      id: 'historyOpen',
      kind: 'action',
      prompt: 'Open Woodland History.',
      note: 'History brings together the readings recorded each year.',
      how: 'Click History at the top right of the map.',
      why: 'The yearly records show how the stand changed after your first thinning.',
      check: Object.freeze({ id: 'historyOpened' }),
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'historyFinale',
      kind: 'read',
      prompt: 'See how the woodland responded.',
      note: 'In Overview charts, compare basal area and average diameter year by year. Look for the drop in basal area at thinning and how both readings changed as the trees grew.',
      how: 'Pick a recorded year to see its readings. When you’re ready, close History and choose Finish Chapter 1.',
      why: 'Comparing several years shows how the stand responded to thinning as well as how it looks today.',
      historyTip: true,
      continueLabel: 'Finish Chapter 1',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
  ]),
});
