// Scenario 1, Stages 1 and 2 lesson data (5-stage, 50-year Scenario 1 journey, S1-50YR). Data only: this module imports
// nothing. Every player-readable string is in this data, so the copy editor and a later language pack can replace it.
//
// Why two lessons share this file: the UI server serves tutorial modules from an explicit route table (src/Ui/MultiRoutes.cs
// and SitkaP1.Ui.csproj embed each one by path, and build/2d-gate/module-graph.mjs enforces that), so the five stages live in
// the registered lesson modules: Stages 1 and 2 (the two thinning stages) here, Stages 3 to 5 in 02-next-generation.js.
// Stage 1 keeps its lesson ID and uses the existing progress migration for steps replaced by the two-rack ladder.
//
// Scenario 1 is pure forestry: the starter woodland is created with Money off, so no quote, cash or contractor fee is taught
// or checked here. Thinning guidance (locked first-thinning framework calibration, 2026-12-13): a Crop Tree framework roughly
// 5–7 m apart across the stand; two direct competitors per Crop Tree is the standard first thinning (about 15–20% of basal
// area), one is a valid lighter cut, easing to 0–2 later; about 20% of basal area is an upper safety guardrail for wind
// stability. No step grades the player against one "right" cut, and clearfelling is never offered. The 5–7 m spacing, the
// two rivals and the 20% guardrail are teaching guidance, not engine rules; checks bind only to engine facts (checks.js).
// The candidate wording follows the engine's candidate rules (src/Core/MultiArea/CropCandidateSpacing.cs).
// Steps with no honest read-only check are `read` steps that advance with Continue.
//
// Stage 1 introduces a hand release and a Habitat Tree before the faster Stand Inspection workflow in Rack 1 and Rack 2.
// Stage 2 reviews and releases existing Crop Trees. Shortcut behavior comes from main.js and store.js.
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
// prove the work happened; they never grade how many trees the player chose. Stage 2 asks for at least one Crop Tree (Repair 1,
// F-04): any framework from Year 0, of whatever size (an older Stage 1 asked for only two), meets it without a new mark, and a
// player who starts Stage 2 with none is told to mark one.
const RACK1_FIRST_RELEASE = Object.freeze({ min: 1 });
const RACK1_FRAMEWORK = Object.freeze({ min: 4 });
// The fast-rhythm step asks for one Crop Tree whose rivals were queued during that step (not the rivals already queued in
// "Propose your first release").
const RACK1_FAST_RHYTHM = Object.freeze({ min: 1, newSinceStepStart: true });
const FIRST_THINNING_DONE = Object.freeze(['execute1', 'advance1', 'historyOpen', 'growthResponse']);
const STAGE2_RELEASE = Object.freeze({ minCrop: 1, minFells: 2 });
// The upper safety guardrail for one thinning, in % of basal area. Shown as a caution only (runner.js); never checked.
const GUARDRAIL = Object.freeze({ guardrail: 20 });
const RACK2_GUIDANCE = Object.freeze({ ...GUARDRAIL, rack: 2 });

export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 1,
  title: 'Stage 1: First Thinning & Habitat Trees',
  chapterLabel: 'Stage 1',
  blurb: 'Year 0 to 4. Read both racks, choose your first Crop Tree and fell its rivals by hand, keep one Habitat Tree for wildlife, then use Stand Inspection to draft the thinning for Rack 1, carry it across to Rack 2, execute it once and watch the woodland respond.',
  intro: 'Scenario 1 follows one small Sitka spruce plantation for 50 years, in five stages. This 0.16-hectare plot has two racks and a few hundred trees, all planted together and now crowded. This scenario is pure forestry, so every choice here is about the trees.\n\nIn this first stage you will learn to move around the map, read the stand numbers, pick a first Crop Tree and fell the rivals crowding it by hand, and keep one tree for wildlife. Then you will learn the quick keys in Stand Inspection, draft the thinning for Rack 1, carry it across to Rack 2, approve and execute it once, and step forward to Year 4.\n\nAs a rough guide, aim for a well-spaced framework of Crop Trees roughly 5 to 7 metres apart across the whole stand, so no part of it is left unworked. You choose the trees: there is no single right cut.',
  starter: STARTER,
  simplify: Object.freeze({ chapter: 1 }),
  tracksRackReleases: true,
  // Locked owner rule (UI Redesign Slice 2): the thinning stages show only the lenses they teach.
  lenses: Object.freeze(['woodland']),
  completion: Object.freeze({
    title: 'Stage 1 complete',
    note: 'In Stage 2 you will see how your Crop Trees have grown since Year 0 and give the ones that are crowded again a follow-up release.',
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
      how: 'Press Q or E (or [ and ]) to move the focus between racks, and M to switch between one rack and all racks. T fits the stand from straight overhead. R resets it to the angled overview, and ? opens the full list of keys.\n\nNothing here changes the woodland: lenses and the camera only change what you see.',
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
      prompt: 'Pick your first Crop Tree in Rack 1.',
      note: 'Continuous-cover forestry starts by choosing what to keep. Before you choose, open Overlays (the layers button in the lens bar) and turn on Show Crop Candidates: halos mark the trees the game suggests—the biggest, straightest trees with strong crowns—because those are the ones that respond best to being given room.\n\nWhere a patch of the stand has no tree that good, it suggests the best eligible tree in that patch when one is available, rather than offering an unsuitable stem. It never suggests a forked or badly formed stem, a tree shaded out under the canopy, a Habitat Tree or a tree already in the Fell plan.\n\nShow Habitat Candidates is the opposite shortlist: forks, heavy branching or coarse stems that are worth keeping for wildlife instead.\n\nYou will use both in this stage, one at a time.',
      how: 'Focus Rack 1, open Overlays and switch on Show Crop Candidates. Click a suggested tree in Rack 1 or press Tab to step through the candidates there. Check its diameter, height, stem form and crown position in the Tree panel.\n\nChoose Retain as Crop Tree. Leave Rack 2 for the later thinning step.',
      why: 'A well-spaced framework of Crop Trees, roughly 5 to 7 metres apart across the whole stand, protects your best stems and gives every thinning a clear purpose.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased', params: Object.freeze({ rack: 1 }) })]) }),
      // Point at the Overlays button (#overlays-toggle) this step asks the player to open.
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
      ringWhileSelecting: true,
      capturesThen: true,
      captureThenRack: 1,
      // Playtest controls pass: a new Crop Tree outside Rack 1 is refused with an in-page notice (main.js), so the
      // first Crop Tree, its rivals and its release all stay in Rack 1 and the steps follow in order.
      cropRackOnly: 1,
    }),
    Object.freeze({
      id: 'competitors',
      kind: 'action',
      prompt: 'Read the neighbours crowding your Crop Tree.',
      note: 'Your Crop Tree is still selected, so stay with it. The panel ranks the five neighbours crowding it most, numbered 1 to 5 on the map.\n\nIn this first thinning, removing the two rivals pressing hardest into its crown usually gives a strong release without opening a wind-prone hole; removing just one is a lighter release, and that is fine too. Each rival\'s crowding share tells you how much of the total crowding it accounts for: the bigger and closer the neighbour, the larger its share.',
      how: 'With your Crop Tree selected, read its ranked competitors in the panel and find each numbered neighbour on the map. Each one is labelled Strong, Moderate or Low by its crowding share.\n\nCompare how each one stands against your tree: a large trunk close by takes far more of the light than a small stem further off. You are reading, not cutting—nothing is queued yet.',
      why: 'Crown thinning removes main-canopy rivals rather than small suppressed stems, freeing light directly around your best crowns. Size and distance together are what make a neighbour costly to keep.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
      // Scaffolded action-button highlight for this step only (forward-compatible metadata; not yet read by the runner).
      buttonHighlight: true,
      cropRackOnly: 1,
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Propose your first release: add 1 or 2 rivals to the plan.',
      note: 'Now choose which rivals should go. Look first at the larger, closer main-canopy trees pressing into your Crop Tree\'s upper crown, not the small suppressed stems beneath it, which take little of its light.\n\nNothing is cut yet—you are only drafting a Work Plan.',
      how: 'Read each neighbour\'s crowding share as a clue, not an order to cut number 1: it combines how big a neighbour is and how close it stands.\n\nIn the Tree panel, tick the boxes of the two competitors you choose (one is a lighter release and is fine too), then click Add to Fell plan at the foot of the Tree tab (the button shows how many you have ticked). Quicker keyboard controls come later in this stage.',
      why: 'Removing direct rivals lets your Crop Tree expand its crown. Balance that against wind shelter: avoid opening every side of it at once.\n\nKeep valuable neighbours too, such as strong straight stems and any tree you mean to keep for wildlife. There is no single right tree.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
      // A second, direct way into the crowded-competition reading, beside "Show me how" (see runner.js).
      howTopic: 'crown-thinning',
      cropRackOnly: 1,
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
      id: 'inspect',
      kind: 'action',
      title: 'Step Inside the Stand',
      prompt: 'Open Stand Inspection on a living tree.',
      note: 'Select any living tree and press I, middle-click the tree, or choose Inspect in the Tree panel. Stand Inspection takes you down to eye level. Use the ground rings to see which trees you’re looking at and which rivals crowd the crown.',
      how: 'Press + or − to zoom and use the arrow keys to look around. Press Esc or choose Close to go back to the stand view.',
      why: 'From inside the stand, you can see which crowns press against each other.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'standInspectionOpened' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-inspect-open' }),
      ringLegend: true,
      migrateDoneIf: Object.freeze(['wave1', ...FIRST_THINNING_DONE]),
    }),
    // Playtest controls pass (2026-12-14): the first thinning is built in the DRAFT Work Plan in three steps (one tree, the
    // rest of Rack 1, then Rack 2) and approved and executed once, in a fourth step. No step before the last one asks the
    // player to approve or execute.
    Object.freeze({
      id: 'rack1-first-release',
      kind: 'action',
      title: 'Try the Fast Rhythm on One Tree',
      prompt: 'Draft one Crop Tree’s release in Rack 1.',
      note: 'Focus Rack 1 and open Stand Inspection. With Show Crop Candidates on, press Tab to step to the next unmarked candidate, or Shift+Tab to go back. Stand Inspection stays open.\n\nRight-click anywhere on the map or press C to retain the selected tree as a Crop Tree. If it’s already a Crop Tree, keep it selected. Press 1–5 or click the numbered badges to pick one or two rivals, then press Spacebar to add them to the draft Work Plan.\n\nNothing is cut yet: you will approve and execute the whole thinning once, at the end.',
      how: 'If you’re in Rack 2, press Q or E or click Rack 1 first. Keep the same tree selected while you tick its rivals. You can also use Add to Fell plan in the Tree panel. With no candidate switch on, Tab steps through the Crop Trees you have already chosen in this rack.',
      why: 'Practising on one tree lets you learn the rhythm before you work through a whole rack.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsQueued', params: RACK1_FAST_RHYTHM })]) }),
      baselineFrom: 'crop',
      spotlight: 'focal-crop',
      showMe: Object.freeze({ pane: 'tree' }),
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'rack1-framework',
      kind: 'action',
      title: 'Finish Rack 1',
      prompt: 'Draft releases across the rest of Rack 1.',
      note: 'Look along the whole rack. Aim for roughly 5 to 7 metres between Crop Trees, and give each one room by queuing one or two of its main rivals with the same rhythm: Tab, right-click or C, 1–5, Spacebar.\n\nMove on once four Crop Trees in Rack 1 have rivals in the draft Work Plan. Choose the trees that make sense to you.',
      how: 'Use the 5 m marks on the map ruler to judge the gaps between Crop Trees, and check the count here as you go. Open the Work Plan (Shift+R) whenever you want to look over the draft, but leave Approve and Execute for the last step of this thinning.',
      why: 'Spreading the work gives more crowns room to grow and avoids leaving one big opening in the canopy.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsQueued', params: RACK1_FRAMEWORK })]) }),
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'rack1Draft', params: RACK1_FRAMEWORK }),
      showMe: Object.freeze({ pane: 'tree' }),
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'rack2-thinning',
      kind: 'action',
      title: 'Carry Across to Rack 2',
      prompt: 'Add Rack 2 to the same draft Work Plan.',
      note: 'By hand. Press Q or E, or click Rack 2, then choose its Crop Trees and queue their rivals the same way.\n\nExtend Treatment. Use your Rack 1 draft as a sample. Preview a matching treatment for Rack 2, then accept the suggestions into the same draft Work Plan. The lesson resumes as soon as Rack 2 has trees in the plan.',
      how: 'For Extend Treatment, choose Rack 1 as the sample, then choose Preview and Accept into Work Plan. Don’t approve yet: the next step reviews both racks together. You can return to this step through Scenario 1 in the start menu.',
      why: 'Both choices give the trees in Rack 2 room to grow, and keeping both racks in one plan lets you check the whole stand before anything is cut.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack2FellsQueued' })]) }),
      baselineFrom: 'crop',
      showMe: Object.freeze({ pane: 'plan' }),
      extendTreatment: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'thinning-execute',
      kind: 'action',
      title: 'Review, Approve & Execute',
      prompt: 'Approve and execute both racks at once.',
      note: 'Open the Work Plan and review the combined thinning for Rack 1 and Rack 2. Check how much of the stand’s basal area will come out: about 15–20% is a guide for a standard first thinning, or about 7–12% for a lighter pass.\n\nWhen you’re happy with it, choose Approve, then Execute, once for both racks.',
      how: 'Press Shift+R or choose Work Plan to open it. Take out any order you have second thoughts about before you approve. No key presses Approve or Execute: they are buttons only.',
      why: 'Reviewing the whole stand in one plan shows its total effect before anything is cut and leaves shelter across both racks.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsReleased', params: RACK1_FIRST_RELEASE }),
        Object.freeze({ id: 'rack2ThinningExecuted' }), Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'planExecution', params: RACK2_GUIDANCE }),
      showMe: Object.freeze({ pane: 'plan' }),
      migrateDoneIf: FIRST_THINNING_DONE,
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

// Stage 2 (Year 4 to 8): review the growth of the Crop Trees the player already has and give the crowded ones a follow-up
// release (playtest UI pass 2026-12-12). The quick keys moved to Stage 1, so this stage no longer asks for a brand-new Crop
// Tree: its release check asks for at least one Crop Tree (STAGE2_RELEASE), met by any Year-0 framework. Step ids
// that main.js maps to a next-action highlight (compare1, competitors, wave2, execute, advance2) are reused where the step
// does the same job. Steps of the older list (candidates, crop, mark) are gone; runner.js reopens stored progress at the first
// unfinished step. No encyclopedia deep link is keyed to this lesson yet, so its cards show no "Read in the Encyclopedia" link.
export const STAGE_2 = Object.freeze({
  lessonId: 's1-02-second-thinning',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 2,
  title: 'Stage 2: Growth Review & Follow-up Thinning',
  chapterLabel: 'Stage 2',
  blurb: 'Year 4 to 8. See how your Crop Trees have grown since Year 0, find the ones whose crowns are closing in again, and give them a gentle follow-up release before stepping forward to Year 8.',
  intro: 'Four years on, the canopy is closing in again. In this stage you will compare your first Crop Tree with how it started, review the growth of every Crop Tree you chose in Year 0, and remove the one or two rivals that have grown back into the crowded ones. If you marked Crop Trees in Year 0, your framework is already in place and there is nothing new to mark unless you see a real gap; if you start this stage without any, mark at least one first. Then you will step forward to Year 8.',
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
    // Then vs. Now is drawn in History (the drawer opened by the History button): runner.js fills #history-then-now there,
    // and the same comparison also stays in Results (Growth & Response).
    Object.freeze({
      id: 'compare1',
      kind: 'read',
      prompt: 'Compare your first Crop Tree, then and now, in History.',
      note: 'When you marked your first Crop Tree, the tutorial saved a “Then” picture of it. Open History: Then vs. Now, under the recorded years, sets that picture beside the same tree today: trunk diameter, crowding and the woodland’s basal area.\n\nThe Overview charts beside it show the whole woodland year by year, including the drop in basal area at your first thinning and how it has crept back up since.',
      how: 'Click History at the top right of the map and read Then vs. Now under the list of recorded years. Then look at the Overview charts: how basal area and quadratic mean DBH have moved since Year 0. Close History when you are done.',
      why: 'Comparing one tree’s own record with the woodland’s shows whether your release worked—and whether the crowns around it are already closing in again, which is what makes a follow-up thinning due.',
      showMe: Object.freeze({ focusId: 'history-open' }),
    }),
    Object.freeze({
      id: 'review',
      kind: 'read',
      prompt: 'Review the growth of each of your Crop Trees.',
      note: 'Now look at every Crop Tree you chose in Year 0, not just the first. With Show Crop Candidates and Show Habitat Candidates both off, click the map and press Tab: it jumps from one of your marked Crop Trees to the next (Shift+Tab goes back).\n\nFor each one, read Diameter growth in the Tree panel and look at its numbered competitors: has its crown filled the space you gave it, and is a rival pressing back into it?',
      how: 'Open Overlays and make sure both candidate switches are off, click the map, then press Tab to step through your Crop Trees. Read each tree’s Diameter growth and its ranked competitors in the Tree panel. Press I for a closer look in Stand Inspection.',
      why: 'A Crop Tree that grew well and still has room needs nothing this time. One whose crown is closing in again is the one to release: later thinnings are lighter and more selective than the first.',
      showMe: Object.freeze({ pane: 'tree' }),
      // Stored progress from the older Stage 2 list (which stepped through candidates instead): already past this point.
      migrateDoneIf: Object.freeze(['candidates', 'competitors', 'wave2', 'execute', 'advance2']),
    }),
    Object.freeze({
      id: 'competitors',
      kind: 'action',
      prompt: 'Weigh the rivals around one of your Crop Trees.',
      note: 'Choose one of your Crop Trees whose crown looks crowded again and read its numbered 1–5 competitors.\n\nEach one’s crowding share combines how big it is with how close it stands, so weigh both: a big tree standing a little way off may be barely competing and can be worth keeping as shelter, while a medium tree pressing right into the crown can take a large share. Number 1 is a clue, not an order to cut.',
      how: 'Select one of your Crop Trees (Tab steps through them), find each numbered competitor on the map and read its size and crowding share in the panel before you decide anything.',
      why: 'Removing the rivals that really crowd the crown gives the most release for the fewest trees cut, and keeps the rest of the canopy as wind shelter.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
    }),
    Object.freeze({
      id: 'wave2',
      kind: 'action',
      prompt: 'Give your crowded Crop Trees a follow-up release.',
      note: 'Work round your Crop Trees across both racks. Where a crown is closing in, tick the 1 or 2 rivals pressing hardest (press 1 to 5) and press Spacebar to add them to the Fell Plan. Leave a Crop Tree alone if its crown still has room.\n\nIf you already have Crop Trees from Year 0, you do not need any new ones: only mark one (right-click or C) if you find a real gap in your framework, with no Crop Tree within about 7 m, or if you have none yet. Keep an eye on the planned basal-area reduction in the Work Plan tab: about 20% is a safe upper limit for one thinning, and this one will usually be lighter.',
      how: 'Click the map and press Tab to step to each Crop Tree, press 1 to 5 to tick its rivals, then Spacebar. Press Q or E (or [ and ]) to move between racks. Z undoes your last mark.',
      why: 'Releasing the crowded Crop Trees again keeps their crowns growing, and a light second thinning builds a wind-firm stand, because each Crop Tree grows a wider crown and a sturdier stem as its rivals go.',
      // Counts from the stage's first step, so rivals queued (or executed) on the earlier steps count too. The Crop Tree count
      // is whole-woodland and only needs one: any framework from Year 0 meets it, so no new Crop Tree is required.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: STAGE2_RELEASE })]) }),
      baselineFrom: 'compare1',
      progress: Object.freeze({ kind: 'cropRelease', params: STAGE2_RELEASE }),
      showMe: Object.freeze({ pane: 'tree' }),
      explainId: 'work-plan-gate',
      howTopic: 'crown-thinning',
      ringWhileSelecting: true,
    }),
    Object.freeze({
      id: 'execute',
      kind: 'action',
      prompt: 'Review, approve and execute the follow-up thinning.',
      note: 'Open the Work Plan and check the trees and the planned basal-area reduction. If it is above about 20%, take a few trees back out. There is no lower limit: a lighter thinning is never wrong.',
      how: 'Open the Work Plan (top right), click Approve, then Execute and confirm.',
      why: 'Thinning lightly and often keeps the stand sheltered while the Crop Trees widen their crowns.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'compare1',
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
