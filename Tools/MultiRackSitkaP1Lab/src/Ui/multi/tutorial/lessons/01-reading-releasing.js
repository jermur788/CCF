// Chapter 1 lesson data (SPEC-multi-2d-tutorial-part1-v1 §5.4, §5.5.1, Appendix A.1). Data only: this module imports nothing.
// Lesson-card lane MULTI-2D-TUTORIAL-LESSON-CARDS-20261203 (Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/)
// supersedes the earlier Appendix A.1 wording and the TUTORIAL-POLISH-20261202 revisions: this file now holds the owner-approved
// sequence (one thinning, a 5-year review and a History finale). specs/multi-2d-tutorial-part1-v1/spec.md §5.5.1 and
// Appendix A.1 still describe the earlier 13-step, three-thinning lesson and now lag this file; they need a separate,
// authorised spec sync (the spec is outside this lane's file fence). Every `how` names only controls that exist at this base.
//
// PLAYTEST FIXES 20261207 (Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/): the owner's playtest notes
// reshaped this sequence. A short camera step now opens the chapter; the opening order is Crop Tree → its competitors → its
// Habitat Tree, so the competitors are read and marked while that Crop Tree is still open; the two fragments of first-thinning
// bookkeeping (Review the plan, then Approve and execute) are one step with a single goal, a 15–25% basal-area reduction; and
// the post-advance read points at History rather than at Learn's Then vs. Now. Ticking is 1–5 (or the Tree-tab boxes), queued with
// Add to Fell plan; there is no spacebar tick. A stationary right-click on the selected tree in the 2.5D Stand view toggles
// its Crop Tree mark; the middle-button queue was removed in the 2026-12-07 playtest. 2.5D camera panning is available from
// the keyboard (WASD / arrow keys); the 2D map uses the on-screen pad.
//
// The 10–12 m spacing, 70–100 Crop Trees/ha, 15–25% basal-area reduction and 5-year review are owner-provided teaching
// guidance, not engine rules (spec A-05). Checks bind only to engine facts (checks.js); steps with no engine check are reads.
const STARTER_CHECK = Object.freeze({ id: 'woodlandIsStarter' });
// Wave 1 release targets: the step's live counters stay engine counts (Crop Trees marked, trees chosen to fell), so the card
// shows the player's own progress. The thinning's real target is the 15–25% basal-area reduction taught on this step and
// measured on the next one, where the plan draft and the warning below 15.0% are shown. A tutorial calibration taken from the
// owner's copy, not an engine rule.
const WAVE1_TARGETS = Object.freeze({ minCrop: 4, minFells: 4 });
const THINNING_TARGET = Object.freeze({ minimum: 15 });

export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing',
  schemaVersion: 1,
  availability: 'available',
  title: 'Transforming a Small Plantation (First Thinning & Review)',
  blurb: 'Choose your first Crop Trees and a Habitat Tree across a small Sitka plot, carry out one thinning, and watch average trunk width and stand density respond over a 5-year review.',
  intro: 'This 0.16-hectare Sitka spruce plot has two racks and about 288 trees. A good rule of thumb for conifers is to space Crop Trees roughly 10 to 12 metres apart—which works out to about 12 to 16 Crop Trees here (6–8 per rack) once the stand is mature. In this lesson you will learn how to move around the map, pick a first Crop Tree and the rivals crowding it, keep one tree for wildlife, then carry out one thinning that takes basal area down by 15–25%. Finally you advance one 5-year review and read the response in the top bar and in History. You choose the trees—there is no single right cut.',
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
      id: 'camera',
      kind: 'read',
      prompt: 'Learn to move around the woodland.',
      note: 'The woodland is wider than the screen, and you will move around it constantly. On the 2D map, use the pad below the map (W, N, S and E) to slide the view, and +, − and ⤢ to zoom in, out or fit both racks. Choose 2.5D Stand in the lens bar to see the trees standing up: drag with the left mouse button to pan, sliding the view across the woodland floor; drag with the right button to rotate, orbiting the camera around the point you are looking at; and roll the scroll wheel to zoom in and out.',
      how: 'Press [ or ] to move the focus between racks, and M to switch between one rack and its neighbours. In the 2.5D Stand view, T tilts between the angled view and straight overhead, and ? opens the full list of keys. Nothing here changes the woodland: lenses and the camera only change what you see.',
      why: 'Knowing where you are in the stand makes every later decision easier: you can compare both racks, judge the spacing between Crop Trees and look into a gap from whichever angle shows it best.',
      showMe: Object.freeze({ focusId: 'map-nav' }),
      explainId: 'lenses-tools',
    }),
    Object.freeze({
      id: 'observe',
      kind: 'read',
      // Playtest polish 20261207: the only step with a separate Learn-card headline (runner.js stepHeadline).
      title: 'Observe Your Woodland & Read Stand Numbers',
      prompt: 'Check the stand numbers and select a tree.',
      note: 'Look across the woodland from above to get a feel for how crowded the canopy is and check the top bar for your baseline Average DBH and Basal Area. Zoom in first with the + button (or the scroll wheel in the 2.5D Stand view) before you pan: on the 2D map the W, N, S and E pad cannot pan while the view is fitted to the whole stand. The Woodland lens is the stand overview: canopy cover, how crowded each rack is and the stand-level numbers. In the status bar at the top left, Avg diameter (cm) is the average trunk width at chest height (about 1.3 m up), and Basal area (m²/ha) is how tightly packed the stand is: the trunk cross-sections in one hectare added together. Use the 5 m / 10 m border ruler to judge distances across both racks.',
      how: 'Make sure the Woodland lens is active, check the baseline numbers in the top bar, then click any tree on the map. To look around both racks, zoom in first with + (or the scroll wheel in the 2.5D Stand view), then pan with the W, N, S and E pad on the 2D map: it stays disabled there while the view is fitted to the whole stand.',
      why: 'Reading both numbers before cutting gives you a clear baseline for judging Thinning 1. Average DBH climbs as released trees grow. An unthinned Sitka plantation often starts high, around 40–55 m²/ha or even higher; Basal Area steps down at a thinning (taking it down gradually keeps the stand stable) and creeps back up as the trees grow.',
      showMe: Object.freeze({ lens: 'woodland', focusId: 'stand-chip' }),
    }),
    Object.freeze({
      id: 'trees',
      kind: 'read',
      prompt: 'Inspect a tree up close.',
      note: 'Lenses only change what you see—they never alter the woodland. Woodland gave you the stand overview; Trees is the stem-by-stem view: each tree\'s diameter (DBH), height and stem form, with the selected tree and prune markers in its map key. Two other stem marks can appear in any lens, in both the 2D and 2.5D views: candidate halos when you switch on Show Crop Candidates or Show Habitat Candidates in Overlays, and numbered competitor marks around a Crop Tree while it is selected.',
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
      note: 'Continuous-cover forestry starts by choosing what to keep. Spacing Crop Trees roughly 10–12 m apart sets up the final mature stocking of about 70–100 Crop Trees per hectare. Before you choose, open Overlays (the layers button in the lens bar) and turn on Show Crop Candidates: the engine marks the stems it suggests—Class A trees in the largest fifth of the stand by diameter, with dominant or co-dominant crowns—because those are the ones that respond best to being given room. Show Habitat Candidates is the opposite shortlist: forks, heavy branching or coarse stems that are worth keeping for wildlife instead.',
      how: 'Open Overlays and switch on Show Crop Candidates, then click a suggested tree and confirm its diameter, height, stem form and crown position in the Tree panel. With a vigorous living tree selected, choose Retain as Crop Tree. Notice the faint 10 m spacing ring showing roughly how far to leave before your next Crop Tree.',
      why: 'Spacing conifer Crop Trees roughly 10 to 12 metres apart works on any size of woodland: it leads to about 70–100 well-grown Crop Trees per hectare at maturity, protects your best stems and gives every thinning a clear purpose. Releasing only the 1–2 immediate crown competitors now keeps the stand sheltered while the Crop Tree responds.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased' })]) }),
      // Playtest polish 20261207: point at the Overlays button (#overlays-toggle) this step asks the player to open.
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
      ringWhileSelecting: true,
      capturesThen: true,
    }),
    Object.freeze({
      id: 'competitors',
      kind: 'action',
      prompt: 'Read the neighbours crowding your Crop Tree.',
      note: 'Your Crop Tree is still selected, so stay with it. The panel ranks the five neighbours crowding it most. In a first crown thinning, removing 1 to 2 direct crown rivals usually gives a strong release without opening a wind-prone hole. Each rival\'s crowding share tells you how much of the total crowding it accounts for: the bigger and closer the neighbour, the larger its share.',
      how: 'With your Crop Tree selected, read its ranked competitors in the panel and find each numbered neighbour on the map. Compare how each one stands against your tree: a large trunk close by takes far more of the light than a small stem further off. You are reading, not cutting—nothing is queued yet.',
      why: 'Crown thinning removes main-canopy rivals rather than small suppressed stems, freeing light directly around your best crowns. Size and distance together are what make a neighbour costly to keep.',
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
      note: 'Now choose which rivals should go. Look first at the larger, closer main-canopy trees pressing into your Crop Tree\'s upper crown, not the small suppressed understorey stems beneath it, which take little of its light. Nothing is cut yet—you are only drafting a Work Plan.',
      how: 'Read each neighbour\'s crowding share as a clue, not an order to cut number 1: it combines how big a neighbour is and how close it stands. Press 1 to 5 to tick or untick the numbered competitors (or tick their boxes in the Tree tab), then click Add to Fell plan at the foot of the Tree tab to queue the ones you ticked (the button shows how many you have ticked).',
      why: 'Removing direct rivals lets your Crop Tree expand its crown. Balance that against wind shelter: avoid opening every side of it at once. Keep valuable neighbours too, such as strong straight stems, rare species and your Habitat Tree. There is no single right tree.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
      // A second, direct way into the crowded-competition reading, beside "Show me how" (see runner.js).
      howTopic: 'crown-thinning',
    }),
    Object.freeze({
      id: 'habitat',
      kind: 'read',
      prompt: 'Designate one tree as a permanent Habitat Tree.',
      note: 'Continuous-cover forestry balances commercial timber with living ecology. Stems with forks, heavy branches or trunk scars will not make prime sawlogs, but they provide essential shelter for wildlife, nesting birds, bats and lichens. Unlike a commercial Crop Tree, a Habitat Tree is left untouched inside the surrounding woodland to provide structure, microclimate shelter and, in time, deadwood, so foresters do not thin competitors around it. That is why competitor selection stays locked while a Habitat Tree is selected: the ticks and Add to Fell plan only open for a Crop Tree.',
      how: 'Open Overlays (the layers button in the lens bar at the foot of the map) and turn on Show Habitat Candidates: forest-green halos mark the trees the engine suggests (coarse, forked or damaged stems). Use Next > to step through them, check the stem-form class in the Tree panel (Class C stems never make good sawlogs), then click Designate as Habitat Tree. A Habitat Tree cannot also be a Crop Tree, and a tree that already has a Fell or Prune order must be removed from the Work Plan first.',
      why: 'Habitat trees are permanently exempt from commercial felling and timber pruning. Keeping them maintains structural diversity in the stand and provides future standing deadwood. It is a deliberate trade: you give up that stem\'s timber value in exchange for structure, shelter and deadwood.',
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 'wave1',
      kind: 'action',
      prompt: 'Release Crop Trees until basal area falls by 15%.',
      note: 'One tree is only a start. Your first thinning should take the whole woodland\'s basal area down by at least 15%, and 15–25% is a sound first pass: enough to release your Crop Trees without destabilising the stand. Work across both racks, marking well-spaced Crop Trees about 10–12 m apart and choosing the 1–2 rivals pressing into each crown. If you switched off Show Crop Candidates, turn it back on in Overlays to find promising stems as you work toward the 15% basal-area reduction.',
      how: 'Repeat across both racks: select a Crop Tree, tick its strongest rivals with 1 to 5 (or their boxes in the Tree tab) and click Add to Fell plan. Then open the Work Plan tab (top right) to read the projected basal-area reduction for everything you have chosen so far, and keep releasing until it reaches the target. Workflow tip: once the panel flow feels familiar, right-click a selected tree without dragging in the 2.5D Stand view to toggle its Crop Tree mark: it marks an unmarked tree and unmarks a Crop Tree.',
      why: 'Releasing Crop Trees across both racks opens the canopy evenly and builds enough timber volume to justify a contractor visit, without over-thinning on the first pass.',
      // Flow fix (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201): marks AND releases, in any order, one or several plans.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: WAVE1_TARGETS })]) }),
      progress: Object.freeze({ kind: 'cropRelease', params: WAVE1_TARGETS }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree' }),
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'execute1',
      kind: 'action',
      prompt: 'Review, approve and execute your first thinning.',
      note: 'Open the Work Plan and read the listed trees, the contractor quote and the basal-area reduction together. Aim for at least 15% (15–25% is a good first thinning). Prune All Eligible Crop Trees shows how many of your Crop Trees the engine would prune now, with the cost and landowner hours; one click queues all of them and leaves out Habitat Trees, Class C stems and trees outside the size window.',
      how: 'Open the Work Plan (top right), check the quote and the projected basal area, click Approve, then Execute and confirm. Watch Avg diameter and Basal area update in the status bar.',
      why: 'Checking the plan as a whole lets you judge the weight of the cut before you commit. One well-sized thinning is cheaper than two small visits, because every visit carries the contractor\'s minimum fee. Pruning also removes the lower branches of a Crop Tree so the wood it grows from now on is knot-free, producing higher-value sawlogs.',
      // Flow fix: releases already approved and executed during wave1 count (baseline and quote latch carried from wave1),
      // and the step waits until no chosen Fell is left unexecuted in the plan. The under-15.0% warning beside this step is
      // drawn by runner.js from the same engine projection; the check itself is unchanged.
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
      id: 'growthResponse',
      kind: 'read',
      prompt: 'Read the growth and response in History.',
      note: 'With History open, read what the thinning actually did. Overview charts compare basal area and average diameter year by year; a recorded year adds its observed outcome, with living stems and basal area before → after the year, the light and undergrowth on the ground, and the deaths that occurred. Together they are the growth and response of the stand since Thinning 1.',
      how: 'In History, keep Overview charts selected and look for the drop in basal area at the thinning, then how both readings moved as the trees grew. Click a recorded year to read its observed outcome, then click your original Crop Tree on the map and read Diameter growth in its Tree panel (its DBH at the start, at the thinning and now).',
      why: 'Watching both individual Crop Trees and the stand-wide readings tells you whether your first thinning gave enough room—or whether crowns are already closing back in. That answer is what sets up the next thinning.',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'historyFinale',
      kind: 'read',
      prompt: 'See how the woodland responded.',
      note: 'Compare basal area and average diameter year by year, and read a recorded year\'s observed outcome. Look for the drop in basal area at the thinning and how both readings changed as the trees grew.',
      how: 'Pick a recorded year to see its readings. When you’re ready, close History and choose Finish Chapter 1.',
      why: 'Comparing several years shows how the stand responded to thinning as well as how it looks today.',
      historyTip: true,
      continueLabel: 'Finish Chapter 1',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
  ]),
});
