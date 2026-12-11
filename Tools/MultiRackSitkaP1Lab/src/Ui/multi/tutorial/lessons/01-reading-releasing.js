// Scenario 1, Stages 1 and 2 lesson data (5-stage, 50-year Scenario 1 journey, S1-50YR). Data only: this module imports
// nothing. Every player-readable string is in this data, so the copy editor and a later language pack can replace it.
//
// Why two lessons share this file: the UI server serves tutorial modules from an explicit route table (src/Ui/MultiRoutes.cs
// and SitkaP1.Ui.csproj embed each one by path, and build/2d-gate/module-graph.mjs enforces that), so the five stages live in
// the registered lesson modules: Stages 1 and 2 (the two thinning stages) here, Stages 3 to 5 in 02-next-generation.js.
// `LESSON` stays Stage 1 under its original lessonId and step ids, so the encyclopedia deep links (encyclopedia/links.js),
// its progressive discovery and any tutorial progress already stored in a browser keep working.
//
// Scenario 1 is pure forestry: the starter woodland is created with Money off, so no quote, cash or contractor fee is taught
// or checked here. Thinning guidance (owner direction for S1-50YR): remove 2–3 direct competitors around each Crop Tree in the
// dense early cycles, easing to 0–2 later; about 20% of basal area is an upper safety guardrail for wind stability, never a
// target. No step grades the player against one "right" cut, and clearfelling is never offered. The 10–12 m spacing, the
// 2–3 rivals and the 20% guardrail are teaching guidance, not engine rules; checks bind only to engine facts (checks.js).
// Steps with no honest read-only check are `read` steps that advance with Continue.
//
// Controls named here were checked against main.js / multi.html / store.js SHORTCUTS at base 74e90a7b (locked left-hand key
// map, 2026-12-10): the 1–5 keys only tick a selected Crop Tree's numbered competitors (Shift + the lens number switches lens), Spacebar
// adds the ticked ones to the Fell Plan and keeps focus on the map, a stationary right-click ANYWHERE on the map toggles the
// Crop Tree mark of the currently selected tree (C does the same; H toggles Habitat Tree; Z undoes the last mark), Q / E
// (or [ / ]) move between racks, History has no key (click History), and + / - (also = and the number-pad + / -) zoom the
// stand view. Stage 1 playtest polish (2026-12-11): the Overlays Next > / < Prev candidate stepper was removed, and Show
// Crop Candidates / Show Habitat Candidates are now one-at-a-time. Tab / Shift+Tab stepping (store.js SHORTCUTS, main.js
// onKeyDown, candidate-cycling.js chooseTabCycleSource / shouldHandleTab): from the map after a click on it, Tab visits the
// next / previous Crop candidate when Show Crop Candidates is on, the Habitat candidate when Show Habitat Candidates is on,
// otherwise the next marked Crop Tree, wrapping at both ends; while a candidate switch is on, Tab from the open Overlays
// box, its button or the page itself also steps through the candidates (main.js candidateTabOwnsFocus); anywhere else Tab
// moves between controls. Wave 2 (2026-12-11): I, or a stationary middle click on a tree, opens the Stand Inspection (a
// close look at the selected Crop Tree, its crown and its numbered competitors; + / - zoom it); every panel and button, Add to Fell plan
// included, keeps working inside it, and Esc or Close returns at once (main.js openOrFocusStandInspection,
// handleInspectTreeRequest). The racks: the stand view shows every rack together, and M switches to one rack.
//
// Paragraphs: a blank line ("\n\n") inside a note, how or why string starts a new paragraph (runner.js paragraphsOf).
//
// Habitat Trees (MultiAreaContinuation.Commands.Habitat.cs, .Fell.cs, .Prune.cs): while marked, the engine refuses to fell or
// prune the tree for timber; the mark can be removed; the tree still grows, competes and can die naturally like any other.

// The Scenario 1 starter woodland: 0.16 ha, two racks, pure Sitka spruce, Money off, storms off. Created through the same
// recipe the New Woodland dialog posts (siteMoisture mirrors the dialog's default; U-05: absent and NeutralLegacy match).
const STARTER = Object.freeze({
  widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: false, siteMoisture: 'NeutralLegacy',
  jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
});
const STARTER_CHECK = Object.freeze({ id: 'woodlandIsStarter' });
// Live counters for the release steps (engine counts: Crop Trees marked, trees chosen to fell). Low "at least" gates that only
// prove the work happened; they never grade how many trees the player chose.
const STAGE1_RELEASE = Object.freeze({ minCrop: 2, minFells: 2 });
const STAGE2_RELEASE = Object.freeze({ minCrop: 4, minFells: 2 });
// The upper safety guardrail for one thinning, in % of basal area. Shown as a caution only (runner.js); never checked.
const GUARDRAIL = Object.freeze({ guardrail: 20 });

export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 1,
  title: 'Stage 1: First Thinning & Habitat Trees',
  chapterLabel: 'Stage 1',
  blurb: 'Year 0 to 4. Read both racks, choose your first Crop Trees and the rivals crowding them, keep one Habitat Tree for wildlife, carry out a first gentle thinning and watch the woodland respond.',
  intro: 'Scenario 1 follows one small Sitka spruce plantation for 50 years, in five stages. This 0.16-hectare plot has two racks and a few hundred trees, all planted together and now crowded. This scenario is pure forestry, so every choice here is about the trees.\n\nIn this first stage you will learn to move around the map, read the stand numbers, pick a first Crop Tree and the rivals crowding it, keep one tree for wildlife, then carry out one gentle thinning and step forward to Year 4.\n\nAs a rough guide, conifer Crop Trees end up about 10 to 12 metres apart, which is about 12 to 16 Crop Trees here once the stand is mature. You choose the trees: there is no single right cut.',
  starter: STARTER,
  simplify: Object.freeze({ chapter: 1 }),
  // Locked owner rule (UI Redesign Slice 2): the thinning stages show only the lenses they teach.
  lenses: Object.freeze(['woodland']),
  completion: Object.freeze({
    title: 'Stage 1 complete',
    note: 'In Stage 2 you will see how your first Crop Tree has grown, learn the quick marking keys and carry out a second gentle thinning across both racks.',
    nextLessonId: 's1-02-second-thinning',
    nextLabel: 'Start Stage 2',
    pauseLabel: 'Explore this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'camera',
      kind: 'read',
      prompt: 'Learn to move around the woodland.',
      note: 'Use the N, S, E and W buttons on the pan pad, or the W A S D and arrow keys, to move around the stand. Use the + and − buttons (or the + and - keys) to zoom, or ⤢ to fit the racks shown.\n\nDrag with the left mouse button to pan, drag with the right button to orbit, and roll the scroll wheel to zoom.',
      how: 'Press Q or E (or [ and ]) to move the focus between racks, and M to switch between one rack and all racks. T tilts between the angled view and straight overhead, and ? opens the full list of keys.\n\nNothing here changes the woodland: lenses and the camera only change what you see.',
      why: 'Knowing where you are in the stand makes every later decision easier: you can compare both racks, judge the spacing between Crop Trees and look into a gap from whichever angle shows it best.',
      showMe: Object.freeze({ focusId: 'map-nav' }),
      explainId: 'lenses-tools',
    }),
    Object.freeze({
      id: 'observe',
      kind: 'read',
      // The only step with a separate Learn-card headline (runner.js stepHeadline).
      title: 'Observe Your Woodland & Read Stand Numbers',
      prompt: 'Check the stand numbers and select a tree.',
      // Three paragraphs (playtest polish 2026-12-11): zooming and panning, the lens view, the top status bar.
      note: 'Look across the woodland from above to see how crowded the canopy is. Press + to zoom in and - to zoom out (or roll the scroll wheel), and use the pan pad or W A S D to look around both racks.\n\nThe Woodland lens is the stand overview: canopy cover, how crowded each rack is and the stand-level numbers. Use the 5 m / 10 m border ruler to judge distances.\n\nThe status bar at the top left holds your baseline. Avg diameter (cm) is the average trunk width at chest height (about 1.3 m up); Basal area (m²/ha) is how tightly packed the stand is: the trunk cross-sections in one hectare added together.',
      how: 'Check the baseline numbers in the top bar, then click any tree on the map. Press + to zoom in and - to zoom out, and use the pan pad (or W A S D) to look around both racks.',
      why: 'Reading both numbers before cutting gives you a clear baseline for judging your first thinning. Average DBH climbs as released trees grow.\n\nAn unthinned Sitka plantation often starts high, around 40–55 m²/ha or even higher; Basal Area steps down at a thinning (taking it down gradually keeps the stand stable) and creeps back up as the trees grow.',
      showMe: Object.freeze({ lens: 'woodland', focusId: 'stand-chip' }),
    }),
    Object.freeze({
      id: 'trees',
      kind: 'read',
      prompt: 'Inspect a tree up close.',
      note: 'Everything happens in the one Woodland view: click any tree and its details fill the Tree tab on the right, with a bright reticle round it on the map. You read each tree\'s diameter (DBH), height and stem form there.\n\nThe tree\'s nearby competitors, the five neighbours crowding it most, are numbered 1 to 5 around it on the map and listed in the same order in the right-hand panel.',
      how: 'Click a few tall, healthy trees on the map. Read each one\'s diameter (DBH) and height in the Tree tab on the right, and find its numbered competitors 1 to 5 around it on the map and in the panel.\n\nLook at its stem form too: the Tree tab shows the engine\'s stem-form class (Class A straight and clean, Class B minor sweep or branching, Class C forked, coarse or damaged), its crown position and its defect note.',
      why: 'Strong, straight, well-formed dominant trees make the best long-term Crop Trees because their crowns respond best once given room.',
      spotlight: 'tree-tab',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    // Playtest polish 2026-12-11: the Overlays (G) and candidate-halo passage moved here from 'trees' as its own step.
    Object.freeze({
      id: 'overlays',
      kind: 'read',
      prompt: 'See candidate halos in the Overlays box.',
      note: 'Two more marks appear in the same view when you need them: candidate halos when you switch on Show Crop Candidates or Show Habitat Candidates in Overlays (or press G), and numbered competitor marks around a Crop Tree while it is selected.\n\nOnly one kind of halo is shown at a time: turning on Show Crop Candidates turns Show Habitat Candidates off, and the other way round. Whenever more than one candidate is shown, press Tab to step to the next one and Shift+Tab to go back, even while the Overlays box is open.',
      how: 'Open Overlays (the layers button in the lens bar at the foot of the map) and switch on Show Crop Candidates to see the halos, then press Tab to step through them.\n\nPress Esc, click the × at the top right of the box, or click outside it on the map to close the Overlays box (clicking Overlays again closes it too). The halos stay on until you switch them off.',
      why: 'Halos and competitor numbers only change what you see, never the woodland, so you can switch them on whenever they help you choose and off again when the map gets busy.',
      spotlight: 'overlays',
      showMe: Object.freeze({ focusId: 'overlays-toggle' }),
    }),
    Object.freeze({
      id: 'crop',
      kind: 'action',
      prompt: 'Pick one strong, healthy tree as your first Crop Tree.',
      note: 'Continuous-cover forestry starts by choosing what to keep. Before you choose, open Overlays (the layers button in the lens bar) and turn on Show Crop Candidates: the engine marks the stems it suggests—Class A trees in the largest fifth of the stand by diameter, with dominant or co-dominant crowns—because those are the ones that respond best to being given room.\n\nShow Habitat Candidates is the opposite shortlist: forks, heavy branching or coarse stems that are worth keeping for wildlife instead.\n\nYou will use both in this stage, one at a time.',
      how: 'Open Overlays and switch on Show Crop Candidates, then click a suggested tree (whenever more than one is shown, press Tab to step through them) and confirm its diameter, height, stem form and crown position in the Tree panel on the right.\n\nWith a vigorous living tree selected, choose Retain as Crop Tree in that panel.',
      why: 'Spacing conifer Crop Trees roughly 10 to 12 metres apart leads to about 70–100 well-grown Crop Trees per hectare at maturity, protects your best stems and gives every thinning a clear purpose.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased' })]) }),
      // Point at the Overlays button (#overlays-toggle) this step asks the player to open.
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
      note: 'Your Crop Tree is still selected, so stay with it. The panel ranks the five neighbours crowding it most, numbered 1 to 5 on the map.\n\nIn these dense early thinnings, removing the 2 or 3 rivals pressing hardest into its crown usually gives a strong release without opening a wind-prone hole. Each rival\'s crowding share tells you how much of the total crowding it accounts for: the bigger and closer the neighbour, the larger its share.',
      how: 'With your Crop Tree selected, read its ranked competitors in the panel and find each numbered neighbour on the map. Each one is labelled Strong, Moderate or Low by its crowding share.\n\nCompare how each one stands against your tree: a large trunk close by takes far more of the light than a small stem further off. You are reading, not cutting—nothing is queued yet.',
      why: 'Crown thinning removes main-canopy rivals rather than small suppressed stems, freeing light directly around your best crowns. Size and distance together are what make a neighbour costly to keep.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
      // Scaffolded action-button highlight for this step only (forward-compatible metadata; not yet read by the runner).
      buttonHighlight: true,
    }),
    // Wave 2 (2026-12-11): Stand Inspection, a close look at the Crop Tree before choosing its rivals. Kept short so the card
    // fits at 1280 x 720 (Wave 1 O-2).
    Object.freeze({
      id: 'inspect',
      kind: 'action',
      prompt: 'Look at your Crop Tree up close.',
      note: 'Press I, or middle-click your Crop Tree on the map, to open Stand Inspection. It brings out the tree\'s crown and its numbered competitors, so you can see which ones press into it.\n\nIt is only a closer look: every panel and button keeps working while you are in it.',
      how: 'With your Crop Tree selected, press I (or middle-click it). Press + to zoom in on it, and use the arrow keys to walk round it.\n\nStay in this view for the next step. Esc or Close takes you back at once.',
      why: 'Seeing the crowns side by side shows which rivals really crowd your Crop Tree, which the numbers alone cannot.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'standInspectionOpened' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-inspect-open' }),
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Propose your first release: add 2–3 rivals to the plan.',
      note: 'Now choose which rivals should go. Look first at the larger, closer main-canopy trees pressing into your Crop Tree\'s upper crown, not the small suppressed stems beneath it, which take little of its light.\n\nYou can do this straight from the Stand Inspection view. Nothing is cut yet—you are only drafting a Work Plan.',
      how: 'Read each neighbour\'s crowding share as a clue, not an order to cut number 1: it combines how big a neighbour is and how close it stands.\n\nIn the Tree panel, tick the boxes of the 2 or 3 competitors you choose, then click Add to Fell plan at the foot of the Tree tab (the button shows how many you have ticked). Quicker keyboard controls come in Stage 2.',
      why: 'Removing direct rivals lets your Crop Tree expand its crown. Balance that against wind shelter: avoid opening every side of it at once.\n\nKeep valuable neighbours too, such as strong straight stems and any tree you mean to keep for wildlife. There is no single right tree.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
      // A second, direct way into the crowded-competition reading, beside "Show me how" (see runner.js).
      howTopic: 'crown-thinning',
    }),
    Object.freeze({
      id: 'habitat',
      kind: 'action',
      prompt: 'Keep one tree as a Habitat Tree.',
      note: 'Continuous-cover forestry balances timber with living ecology. Stems with forks, heavy branches or trunk scars will not make good sawlogs, but they give shelter to nesting birds, bats, insects and lichens.\n\nA Habitat Tree is kept for that value rather than for its timber.\n\nRelease is planned around Crop Trees, so you do not thin competitors around it to speed its growth, and competitor selection stays locked while a Habitat Tree is selected: the ticks and Add to Fell plan only open for a Crop Tree. Mark one Habitat Tree in this stage.',
      how: 'Open Overlays (the layers button in the lens bar at the foot of the map) and turn on Show Habitat Candidates (this switches Show Crop Candidates off): forest-green halos mark the trees the engine suggests (coarse, forked or damaged stems). Whenever more than one is shown, press Tab to step through them (Shift+Tab goes back).\n\nCheck the stem-form class in the Tree panel (Class C stems never make good sawlogs), then click Designate as Habitat Tree.\n\nA Habitat Tree cannot also be a Crop Tree, and a tree that already has a Fell or Prune order must be removed from the Work Plan first. The same button becomes Remove Habitat Designation if you change your mind.',
      why: 'While a tree is marked as a Habitat Tree, the game will not fell it or prune it for timber; to fell it you would have to remove the mark first. That is the only protection it gets: it still grows, competes, ages and can die naturally like any other tree.\n\nKeeping Habitat Trees gives up some timber in exchange for structure and shelter, and in real woodlands old Habitat Trees eventually become valuable deadwood.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'habitatTreeCountAtLeast', params: Object.freeze({ min: 1 }) })]) }),
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 'wave1',
      kind: 'action',
      prompt: 'Release a second Crop Tree, in the other rack.',
      note: 'One Crop Tree is only a start. First switch the overlay back: in Overlays, turn Show Crop Candidates on again (this switches Show Habitat Candidates off), so the halos mark promising Crop Trees once more.\n\nThen choose a second well-spaced Crop Tree, this time in the other rack, about 10–12 m from your first, and add its 2 or 3 closest crown rivals to the Work Plan the same way.\n\nWhenever more than one candidate is shown, Tab steps through them. You may release more Crop Trees across both racks if you like.\n\nKeep the thinning gentle: about 20% of basal area is a sensible upper limit for one thinning in a stand this crowded, because taking more at once leaves tall, thin Sitka exposed to wind.',
      how: 'Open Overlays and switch from Show Habitat Candidates back to Show Crop Candidates. Select a suggested tree in the other rack, choose Retain as Crop Tree, tick its strongest rivals\' boxes in the Tree tab and click Add to Fell plan.\n\nThen open the Work Plan tab (top right) and read the projected basal-area reduction for everything you have chosen so far.',
      why: 'Releasing Crop Trees in both racks opens the canopy evenly. Wind finds the weakest edge, so a light, even first thinning is safer than one big hole.',
      // Marks AND releases, in any order, in one plan or several (flow fix MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201).
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: STAGE1_RELEASE })]) }),
      progress: Object.freeze({ kind: 'cropRelease', params: STAGE1_RELEASE }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree' }),
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'execute1',
      kind: 'action',
      prompt: 'Review, approve and execute your first thinning.',
      note: 'Open the Work Plan and read the listed trees and the projected basal-area reduction together. In this scenario the Work Plan is all about the trees: read them and their effect on the stand.\n\nIf the reduction is above about 20%, take a few trees back out; anything gentler is fine. Nothing is cut until you execute.',
      how: 'Open the Work Plan (top right), check the projected basal area, click Approve, then Execute and confirm. Watch Avg diameter and Basal area update in the status bar.',
      why: 'Checking the plan as a whole lets you judge the weight of the cut before you commit. Approving is a pause to check; only Execute fells a tree.',
      // Releases already approved and executed during wave1 count (the step reads wave1's baseline), and the step waits until
      // no chosen Fell is left unexecuted in the plan. The 20% caution beside this step is drawn by runner.js; it never blocks.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'wave1',
      progress: Object.freeze({ kind: 'planExecution', params: GUARDRAIL }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance1',
      kind: 'action',
      prompt: 'Advance to Year 4 to let the woodland respond.',
      note: 'Trees respond over growing seasons, not days. The game suggests a review 4 years after each thinning, so step forward to Year 4 and give your released Crop Trees time to put on diameter and crown width.',
      how: 'Click Advance Year at the top right once for each year until the status bar reads Year 4.\n\nThe arrow beside it opens More time choices, where Skip to Review jumps straight to the suggested review year once you confirm; it stops early if the Work Plan still has orders in it.',
      why: 'Returning on a regular review cycle lets crowns grow into the new space and shows how stand density recovers before the next thinning.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year: 4 }) })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'historyOpen',
      kind: 'action',
      prompt: 'Open Woodland History.',
      note: 'History charts basal area and quadratic mean DBH year by year.',
      how: 'Click History at the top right of the map.',
      why: 'The yearly records show how the stand changed after your first thinning.',
      check: Object.freeze({ id: 'historyOpened' }),
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'growthResponse',
      kind: 'read',
      prompt: 'Read the growth and response in History.',
      note: 'With History open, read what the thinning actually did. Overview charts compare basal area and quadratic mean DBH year by year.\n\nA recorded year adds its observed outcome, with living stems and basal area before → after the year, the light and undergrowth on the ground, and the deaths that occurred. Together they are the growth and response of the stand since your first thinning.',
      how: 'In History, keep Overview charts selected and look for the drop in basal area at the thinning, then how both readings moved as the trees grew.\n\nClick a recorded year to read its observed outcome, then click your original Crop Tree on the map and read Diameter growth in its Tree panel (its DBH at the start, at the thinning and now).',
      why: 'Watching both individual Crop Trees and the stand-wide readings tells you whether your first thinning gave enough room—or whether crowns are already closing back in. That answer is what sets up the next thinning.',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'historyFinale',
      kind: 'read',
      prompt: 'See how the woodland responded.',
      note: 'Compare basal area and quadratic mean DBH year by year, and read a recorded year\'s observed outcome. Look for the drop in basal area at the thinning and how both readings changed as the trees grew.',
      how: 'Pick a recorded year to see its readings. When you’re ready, close History and choose Finish Stage 1.',
      why: 'Comparing several years shows how the stand responded to thinning as well as how it looks today.',
      historyTip: true,
      continueLabel: 'Finish Stage 1',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
  ]),
});

// Stage 2 (Year 4 to 8). Step ids that main.js already maps to a gold next-action cue (compare1, crop, competitors, mark,
// wave2, execute, advance2) are reused where the step does the same job; no encyclopedia deep link is keyed to this lesson
// yet (encyclopedia/links.js is outside the tutorial lane), so its cards simply show no "Read in the Encyclopedia" link.
export const STAGE_2 = Object.freeze({
  lessonId: 's1-02-second-thinning',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 2,
  title: 'Stage 2: Second Thinning & Building Stability',
  chapterLabel: 'Stage 2',
  blurb: 'Year 4 to 8. See how your first Crop Tree has grown, learn the quick marking controls, and carry out a second gentle crown thinning that spreads Crop Trees across both racks.',
  intro: 'Four years on, the canopy is closing in again. In this stage you will compare your first Crop Tree with how it started, then learn a faster way to work: step through the engine’s suggested trees, mark the selected tree as a Crop Tree with a right-click anywhere on the map, tick its rivals with the number keys and add them to the Fell Plan with Spacebar. You will then spread your Crop Trees across both racks with a second gentle thinning and step forward to Year 8.',
  starter: STARTER,
  simplify: Object.freeze({ chapter: 1 }),
  lenses: Object.freeze(['woodland']),
  // Then vs. Now shows the picture Stage 1 took of the first Crop Tree (runner.js reads that lesson's stored snapshot).
  thenNowFrom: '01-reading-releasing',
  completion: Object.freeze({
    title: 'Stage 2 complete',
    note: 'In Stage 3 you will read the light on the forest floor and plant the first young broadleaves under the Sitka.',
    nextLessonId: '02-bringing-on-next-generation',
    nextLabel: 'Start Stage 3',
    pauseLabel: 'Explore this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'compare1',
      kind: 'read',
      prompt: 'Compare your first Crop Tree, then and now.',
      note: 'When you marked your first Crop Tree, the tutorial saved a “Then” picture of it. Then vs. Now, in the Learn panel, sets that picture beside the same tree today: trunk diameter, crowding and the woodland’s basal area.\n\nHistory shows the whole woodland year by year, including the drop in basal area at your first thinning and how it has crept back up since.',
      how: 'Open Learn (top right) and read Then vs. Now. Then click History at the top right of the map and look at how basal area and quadratic mean DBH have moved since Year 0.',
      why: 'Comparing one tree’s own record with the woodland’s shows whether your release worked—and whether the crowns around it are already closing in again, which is what makes a second thinning due.',
      showMe: Object.freeze({ focusId: 'learn-then-now' }),
    }),
    Object.freeze({
      id: 'candidates',
      kind: 'read',
      prompt: 'Step through the suggested Crop Trees.',
      note: 'A faster way to find good stems: open Overlays and switch on Show Crop Candidates. Tab then jumps from one suggested tree to the next across the whole woodland, selects it and centres the view on it, so you never have to hunt across the map for it.\n\nClick the map first (or keep the Overlays box open), then press Tab / Shift+Tab to move to the next / previous Crop candidate while Show Crop Candidates is on, the Habitat candidate while Show Habitat Candidates is on (only one of the two is on at a time), or, with both off, the next marked Crop Tree.\n\nTab wraps round at either end. Anywhere else on the page, Tab still moves between controls as usual.',
      how: 'Open Overlays in the lens bar and switch on Show Crop Candidates: the first suggestion is selected for you, so read it in the Tree panel.\n\nThen press Tab to jump to the next suggestion (Shift+Tab to go back). If Tab moves between buttons instead, click the map and press Tab again.',
      why: 'Stepping through the engine’s shortlist keeps you on the strongest, best-formed stems and saves time on a bigger woodland. The shortlist is only a suggestion: you still decide which trees to keep.',
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 'crop',
      kind: 'action',
      prompt: 'Mark a new Crop Tree straight from the map.',
      note: 'With a suggested tree selected you can mark it without reaching for the panel: right-clicking anywhere on the map toggles Crop Tree on the currently selected tree, so you never have to aim at it.\n\nRight-click the selected tree without dragging, or anywhere else on the map, to make it a Crop Tree; right-click it again to remove the mark. A right-click that drags rotates the camera instead.\n\nThis pairs cleanly with Tab / Shift+Tab: click the map, press Tab to step to the next candidate, then right-click to keep it. C does the same from the keyboard, and Retain as Crop Tree in the Tree panel also changes the mark.',
      how: 'Select a suggested tree (press Tab with Show Crop Candidates on), then right-click anywhere on the map without moving the mouse (or press C). Choose a tree well spaced from your other Crop Trees.',
      why: 'Marking from the map keeps your eyes on the canopy, where the decision really is.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'competitors',
      kind: 'action',
      prompt: 'Weigh the numbered rivals around your Crop Tree.',
      note: 'Inspect a Crop Tree and its numbered 1–5 competitors.\n\nEach one’s crowding share combines how big it is with how close it stands, so weigh both: a big tree standing a little way off may be barely competing and can be worth keeping as shelter, while a medium tree pressing right into the crown can take a large share. Number 1 is a clue, not an order to cut.',
      how: 'With your new Crop Tree selected, find each numbered competitor on the map and read its size and crowding share in the panel before you decide anything.',
      why: 'Removing the rivals that really crowd the crown gives the most release for the fewest trees cut, and keeps the rest of the canopy as wind shelter.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Tick 2–3 strong rivals and press Spacebar.',
      note: 'Now the quick keys. With the Crop Tree still selected, press 1 to 5 to tick or untick its numbered competitors, then press Spacebar to add every ticked competitor to the Fell Plan in one go.\n\nKeyboard focus stays on the map, so Tab carries straight on to the next tree. Choose the 2 or 3 that press hardest into the crown—fewer if it already has room. Z undoes your last mark if you change your mind.',
      how: 'Press the number of each competitor you choose (press it again to untick it), then press Spacebar. Add to Fell plan at the foot of the Tree tab does the same with the mouse.\n\nThe number keys only ever tick competitors, and only while a Crop Tree with numbered competitors is selected; to switch lens, hold Shift and press the lens number shown on its button.',
      why: 'Ticking and adding from the keyboard lets you work through a whole rack quickly while still deciding tree by tree.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
      howTopic: 'crown-thinning',
    }),
    Object.freeze({
      id: 'wave2',
      kind: 'action',
      prompt: 'Spread your Crop Trees across both racks.',
      note: 'Repeat the quick routine until both racks have well-spaced Crop Trees, about 10–12 m apart—at least four across the woodland—each with its 2 or 3 strongest rivals in the Fell Plan.\n\nLeave a Crop Tree’s rivals alone if its crown already has room. Keep an eye on the projected basal-area reduction in the Work Plan tab: about 20% is a safe upper limit for one thinning.',
      how: 'Press Tab (after clicking the map) to step to a suggested tree, right-click anywhere on the map to make the selected tree a Crop Tree (or press C, or choose Retain as Crop Tree), press 1 to 5 to tick its rivals, then Spacebar. Press Q or E (or [ and ]) to move between racks.',
      why: 'Spreading Crop Trees across both racks keeps the canopy even. A second gentle thinning builds a wind-firm stand, because each Crop Tree grows a wider crown and a sturdier stem as its rivals go.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: STAGE2_RELEASE })]) }),
      // Counts from the stage's first marking step, so rivals queued (or executed) on the earlier steps count too.
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'cropRelease', params: STAGE2_RELEASE }),
      showMe: Object.freeze({ pane: 'tree' }),
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'execute',
      kind: 'action',
      prompt: 'Review, approve and execute the second thinning.',
      note: 'Open the Work Plan and check the trees and the projected basal-area reduction. If it is above about 20%, take a few trees back out. There is no lower limit: a lighter thinning is never wrong.',
      how: 'Open the Work Plan (top right), click Approve, then Execute and confirm.',
      why: 'Thinning lightly and often keeps the stand sheltered while the Crop Trees widen their crowns.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'planExecution', params: GUARDRAIL }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance2',
      kind: 'action',
      prompt: 'Advance to Year 8.',
      note: 'Step forward to the next review at Year 8 and let the released crowns spread.',
      how: 'Click Advance Year at the top right, or open More time choices (the arrow beside it), choose Skip to Review and confirm.',
      why: 'Four years is long enough for crowns to respond and short enough to catch the canopy before it closes again.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year: 8 }) })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
  ]),
});
