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
// Stage 1 introduces a hand release and a Habitat Tree, then faster marking from Overhead (Wave 4: no Stand Inspection visit;
// Stand Inspection stays available in free play). Stage 2 reviews and releases existing Crop Trees. Shortcut behavior comes
// from main.js and store.js.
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
// Wave 4: the fast marking rhythm, shown exactly once in Stage 1 as the owner-approved Option 1 "numbered action rows"
// (runner.js renderFastRhythm). Each row is the plain-English action, then its keys: control names drawn as the shared
// cut-corner badges (curriculum.js controlIcon); 'or' is a plain word between two alternatives.
export const FAST_RHYTHM = Object.freeze({
  title: 'Fast rhythm',
  back: Object.freeze({ text: 'Go back with', keys: 'Shift+Tab' }),
  rows: Object.freeze([
    Object.freeze({ action: 'Step to next candidate', keys: Object.freeze(['Tab']) }),
    Object.freeze({ action: 'Retain as Crop Tree', keys: Object.freeze(['C', 'or', 'right-click']) }),
    Object.freeze({ action: 'Pick rivals to fell', keys: Object.freeze(['1–5']) }),
    Object.freeze({ action: 'Add rivals to draft Work Plan', keys: Object.freeze(['Spacebar']) }),
  ]),
});
const FIRST_THINNING_DONE = Object.freeze(['execute1', 'advance1', 'historyOpen', 'growthResponse']);
// Practice targets shared with the bridge objective. These are tutorial goals only.
const WALK_MARKS = Object.freeze({ rack: 1, crop: 1, habitat: 1, rivals: 2 });
const targets = Object.freeze({ CropTree: WALK_MARKS.crop, HabitatTree: WALK_MARKS.habitat, PendingFell: WALK_MARKS.rivals });
export const WALK_OBJECTIVE = Object.freeze({ id: 's1-walk-mark', title: 'Mark Rack 1 at Eye Level', targets, completeAt: targets });
const OVERHEAD_MARKS = 'In Overhead, select Rack 1. Retain one more Crop Tree, designate another Habitat Tree and add two new rivals of your Crop Tree to the Fell plan. Leave the plan in draft.';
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
  blurb: 'Year 0 to 4. Choose Crop Trees, protect a Habitat Tree, practise marking Rack 1 at eye level or in Overhead and thin both racks in one Work Plan. Read the woodland’s response in the Review Snapshot.',
  intro: 'Follow this 0.16-hectare Sitka spruce plantation for 50 years in five stages. Start with two racks of a uniform, even-aged plantation whose trees compete for space and light.\n\nChoose what to keep, then draft the remaining releases from Overhead. Aim for Crop Trees roughly 5 to 7 metres apart. You choose the trees.',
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
      note: 'Use the pan pad, W A S D or the arrow keys to move around the stand. Use the + and − buttons (or the + and - keys) to zoom, or ⤢ to fit the racks shown.\n\nDrag with the left mouse button to pan, drag with the right button to orbit, and roll the scroll wheel to zoom.\n\nPress T or click Overhead to centre straight above the selected tree. With none selected, it frames the whole woodland.',
      how: 'Press Q or E (or [ and ]) to move the focus between racks, and M to switch between one rack and all racks. R resets it to the angled overview, and ? opens the full list of keys.\n\nNothing here changes the woodland: lenses and the camera only change what you see.',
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
      note: 'Left-click a tree in the Woodland view. Read diameter (DBH), height and stem form in the Tree tab.\n\nMatch competitors numbered 1 to 5 around it on the map with the right-hand panel.',
      how: 'Compare the crown and defect notes. Class A is straight, Class B has minor sweep or branching and Class C may be coarse, forked or damaged.',
      why: 'These readings help you choose which stems to keep for timber.',
      spotlight: 'tree-tab',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 'crop',
      kind: 'action',
      prompt: 'Pick your first Crop Tree in Rack 1.',
      note: 'Rack 1 is already active. If you switched racks, press Q to return. Open Overlays and turn on Show Crop Candidates.\n\nPress Tab to inspect a candidate. Selecting a tree opens the Tree tab on the right, where you do all individual marking. Choose Retain as Crop Tree for a straight stem with a strong crown.',
      how: 'G cycles candidate halos one type at a time. Only one candidate switch is on at a time: turning one on turns the other off. With Show Crop Candidates on, press Tab to step through them and Shift+Tab to go back, even inside Overlays. Close with Esc, × or a click outside.\n\nCheck stem form, height and crown in the Tree tab. Press T or click Overhead to centre straight above the selected tree or frame the whole woodland if none is selected.',
      why: 'Look for vigorous, straight stems with strong crowns—giving them room puts their growth into high-quality, profitable timber.',
      releaseExample: true,
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased', params: Object.freeze({ rack: 1 }) })]) }),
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
      note: 'Select your retained Rack 1 Crop Tree. Match each Field Tag on the map with the same rank in the Tree tab.',
      how: 'Press T or click Overhead to centre straight above the selected tree. Without a selection it frames the whole woodland.',
      why: 'The panel ranks the five strongest competitors. Check their stem form and crown position before choosing.',
      releaseExample: true,
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'competition-content' }),
      explainId: 'hegyi-ci',
      cropRackOnly: 1,
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Propose your first release',
      note: '1. Read the field tags around your Rack 1 Crop Tree. Do not just take the top-ranked rival: look for a wolf tree (the big bad wolf), a coarse, aggressive rival with a poor stem and a broad crown level with (●) or above (▲) its neighbours. Wolf trees are rare here; most rivals are straight neighbours near its size. Check shields and stem form, then choose the rival whose crown crowds your Crop Tree’s crown the most.\n\n2. Spare shielded Crop and Habitat candidates and suppressed stems. A slightly shorter rival (▼) can still crowd the crown. Tick a rival and choose Add 1 to Fell plan.',
      how: 'Press T or click Overhead to centre straight above the selected tree, or frame the whole woodland if none is selected.\n\nCompare the ranked tags with the Tree tab. Choose one rival for a lighter release or two for a stronger one. Your Work Plan stays in draft.',
      why: 'Give the retained crown room while keeping its valuable neighbours and wind shelter. The highest rank alone does not tell you what to cut.',
      releaseExample: true,
      baselineFrom: 'crop',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsQueued', params: RACK1_FIRST_RELEASE })]) }),
      // Wave 4: an inline key to the field tags (runner.js renderFieldTagKey draws it with the map's own tag artwork).
      fieldTagKey: true,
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
      note: 'Open Overlays and turn on Show Habitat Candidates. Show Crop Candidates switches off. Press Tab to inspect a tree with a green halo.\n\nTo keep one Habitat Tree, press H or click Designate as Habitat Tree in the right-hand panel. Leave its neighbours alone.',
      how: 'Choose a forked or coarse stem. It cannot also be a Crop Tree, so this removes any Crop Tree mark. Fell or Prune orders must be removed from the Work Plan first. Use Remove Habitat Designation to undo.\n\nYou do not thin competitors around it. While it is selected, competitor selection stays locked.',
      why: 'While a tree is marked as a Habitat Tree, the game will not fell it or prune it for timber; to fell it you would have to remove the mark first. That is the only protection it gets: it still grows, competes, ages and can die naturally like any other tree.\n\nKeeping Habitat Trees gives up some timber in exchange for structure and shelter, and in real woodlands old Habitat Trees eventually become valuable deadwood.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'habitatTreeCountAtLeast', params: Object.freeze({ min: 1 }) })]) }),
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree', focusId: 'habitat-button' }),
    }),
    Object.freeze({
      id: 'walk-mark',
      kind: 'action',
      title: WALK_OBJECTIVE.title,
      prompt: 'Walk Rack 1 in 3D and spray your marks.',
      note: 'Select Rack 1 and choose Walk This Rack in 3D. For this exercise, spray a blue ring on a straight stem with a full crown, a white triangle on a forked or heavily branched stem and orange slashes on two neighbours crowding your Crop Tree. Your draft awaits approval. Nothing is cut.\n\nPrefer the map? ' + OVERHEAD_MARKS,
      how: 'Aim at a trunk within about 4 metres. Press C for Crop Tree, H for Habitat Tree or X for Fell. Repeat to remove the mark. With a spray colour selected, left-click another trunk to spray it. Right-click, Backspace or U clears a mark. Press E to inspect. Press Esc and choose Return to Management.\n\n' + OVERHEAD_MARKS,
      overhead: Object.freeze({
        spotlight: null,
        title: 'Mark Rack 1 in Overhead',
        prompt: 'Practise marking in Rack 1.',
        note: 'The 3D walk isn’t available here. The same marks count on the map.\n\n' + OVERHEAD_MARKS,
        how: 'Use Overlays to find candidates. If no new Habitat candidate is highlighted, select another unmarked tree directly. Press C for Crop Tree or H for Habitat Tree. Select the Crop Tree again, tick two competitors in the Tree tab and add them to the Fell plan.',
        showMe: Object.freeze({ pane: 'tree' }),
      }),
      why: 'Look from trunk to crown for a fork, a heavy side branch or a crown pushed to one side. The numbers here are practice targets for this exercise.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rackMarksSinceBaseline', params: WALK_MARKS })]) }),
      progress: Object.freeze({ kind: 'rackMarks', params: WALK_MARKS }),
      spotlight: 'walk-rack',
      showMe: Object.freeze({ focusId: 'walk-rack' }),
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'walk-review',
      kind: 'read',
      title: 'Read Your Marks in the Work Plan',
      prompt: 'Check your marks in the Work Plan.',
      note: 'Open the Work Plan and check Pending Tree Orders. Look for your Crop and Habitat Tree marks on the map.\n\nYour draft is awaiting your approval. You can remove orders before you approve.',
      walkNote: 'Fell proposals from your walk are labelled “Proposed in the 3D view” or name the Crop Tree they compete with.',
      how: 'Press Shift+R or choose Work Plan. Select a tree on the map to see its mark in the Tree tab.',
      why: 'Reviewing the plan before approval lets you check how much basal area you would remove and where you would keep shelter.',
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'rack1-framework',
      kind: 'action',
      title: 'Finish Rack 1',
      prompt: 'Draft releases across the rest of Rack 1.',
      note: 'Press T or click Overhead. In Overlays, turn on Show Crop Candidates.\n\nWork along the whole rack. Aim for roughly 5 to 7 metres between Crop Trees and give each one room by queuing one or two of its main rivals. Move on once four Crop Trees in Rack 1 have rivals in the draft Work Plan. Rivals marked in 3D count too. Finish in Overhead or walk Rack 1 again.',
      how: 'Use the 5 m marks on the map ruler to judge the gaps between Crop Trees, and check the count here as you go. Open the Work Plan (Shift+R) whenever you want to look over the draft, but leave Approve and Execute for the last step of this thinning.',
      // Wave 4: the one place in Stage 1 that shows the fast marking rhythm (runner.js renderFastRhythm).
      fastRhythm: FAST_RHYTHM,
      why: 'Spreading the work gives more crowns room to grow and avoids leaving one big opening in the canopy.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsQueued', params: RACK1_FRAMEWORK })]) }),
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'rack1Draft', params: RACK1_FRAMEWORK }),
      cropRackOnly: 1,
      showMe: Object.freeze({ pane: 'tree' }),
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'rack2-thinning',
      kind: 'action',
      title: 'Carry Across to Rack 2',
      prompt: 'Add Rack 2 to the same draft Work Plan.',
      note: '1. Click the highlighted Extend tab on the right. Rack 1, your draft, is already the source sample.\n\n2. Read the Rack 2 target card that appears: the Crop and Habitat Trees it would keep, the trees it would fell and how much basal area that takes out.\n\n3. If it looks sensible, choose Apply Marks & Stage Removals to add Rack 2 to the same draft Work Plan.',
      how: 'Prefer to do it by hand? Stay in Overhead, press Q or E for Rack 2, turn on Show Crop Candidates and repeat the marking rhythm.\n\nLeave the plan in draft so you can add pruning before approval.',
      why: 'Both choices give the trees in Rack 2 room to grow, and keeping both racks in one plan lets you check the whole stand before anything is cut.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack2FellsQueued' })]) }),
      baselineFrom: 'crop',
      showMe: Object.freeze({ pane: 'extend' }),
      extendTreatment: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'prune',
      extendTreatment: true,
      kind: 'read',
      prompt: 'Optional pruning in the Work Plan',
      note: 'Open the Work Plan. Removing lower branches helps retained Crop Trees grow cleaner, knot-free timber of higher quality over time.\n\nChoose Prune All Eligible Crop Trees to add pruning to this plan. Click Continue when you’re ready, even if the button is unavailable or you skip pruning.',
      how: 'Press Shift+R to open the Work Plan. Look below Pending Tree Orders. Pruning only happens when you execute the plan.',
      why: 'Once a branch is gone, new wood can grow over the knot it leaves behind.',
      spotlight: 'prune',
      whyTopic: 'crop-trees',
      showMe: Object.freeze({ pane: 'plan', focusId: 'batch-prune-queue' }),
      migrateDoneIf: FIRST_THINNING_DONE,
      skipIfAlreadyPast: true,
    }),
    Object.freeze({
      id: 'thinning-execute',
      extendTreatment: true,
      kind: 'action',
      title: 'Review, Approve & Execute',
      prompt: 'Approve and execute both racks at once.',
      note: 'Open the Work Plan and review the combined thinning for Rack 1 and Rack 2. Include any marks you sprayed in 3D in your review. Check how much of the stand’s basal area will come out: about 15–20% is a guide for a standard first thinning, or about 7–12% for a lighter pass.\n\nWhen you’re happy with it, choose Approve, then Execute, once for both racks. Approve is your confirmation: Execute carries out the approved plan straight away.',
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
      extendTreatment: true,
      kind: 'action',
      prompt: 'Advance to Year 4 to let the woodland respond.',
      note: 'Click the small drop-down arrow beside Advance Year. Choose Skip to Review · Year 4 and confirm to jump forward 4 years in one go. At Year 4 the review panel opens automatically on the right.\n\nYour released Crop Trees now have time to put on diameter and spread their crowns.',
      how: 'The arrow opens More time choices. Skip to Review takes you to the suggested review year. Finish any outstanding Work Plan orders first.',
      why: 'Returning on a regular review cycle lets crowns grow into the new space and shows how stand density recovers before the next thinning.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year: 4 }) })]) }),
      spotlight: 'advance-more',
      showMe: Object.freeze({ focusId: 'advance-more' }),
    }),
    Object.freeze({
      id: 'growthResponse',
      extendTreatment: true,
      kind: 'read',
      prompt: 'Read the Visual Review Snapshot.',
      note: 'The review panel has opened automatically on the right, with a Review Snapshot for each rack. Follow the Recovery Line chart from before the cut through the drop in basal area to Year 4.\n\nCompare Mean DBH gain and stems removed. How much crown space has opened up?',
      how: 'If you closed the panel, choose More, then Results. Read the crown-space bar alongside the chart. History stays in the top bar. Compare trends there after two or three cycles.',
      why: 'Recovery Line (before cut → low point → now): the drop from before the cut to the low point shows how heavy your thinning was. A steady rise since then shows the remaining trees growing into the space. A flat line means the stand is still recovering; a line climbing back near its pre-cut level means the crowns are closing again.\n\nMean DBH gain (+cm): the surviving trunks thickening as the released crowns get more light. Removing smaller stems also nudges the mean up at the moment of the cut, so look for the gain that builds up in the years after it.\n\nCrown-space opening and stems removed: how much canopy room you opened and how many trees came out. Together they tell you whether the stand is ready for another light thinning or needs more growing seasons first.',
      continueLabel: 'Finish Stage 1',
      showMe: Object.freeze({ pane: 'history', focusId: 'year-heading' }),
    }),
  ]),
});

// Stage 2 counts releases from the start of review, including work done before the marking step.
export const STAGE_2 = Object.freeze({
  lessonId: 's1-02-second-thinning',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 2,
  extendTreatment: true,
  title: 'Stage 2: Growth Review & Follow-up Thinning',
  chapterLabel: 'Stage 2',
  blurb: 'Year 4 to 8. Check how your Crop Trees have grown and give crowded crowns a little more room.',
  intro: 'Four years on, some crowns may be closing in again. Check one or two of your Crop Trees, then thin where a rival is crowding a crown. If you have no Crop Trees yet, mark one first. Advance to Year 8 after the second thinning.',
  starter: STARTER,
  simplify: Object.freeze({ chapter: 1 }),
  lenses: Object.freeze(['woodland']),
  completion: Object.freeze({
    title: 'Stage 2 complete',
    note: 'At Year 8, check both thinnings in History. Then read the light on the forest floor and plant young broadleaves under the Sitka.',
    nextLessonId: '02-bringing-on-next-generation',
    nextLabel: 'Start Stage 3',
    pauseLabel: 'Explore this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'review',
      kind: 'read',
      prompt: 'Check diameter growth on one or two Crop Trees.',
      note: 'Show Crop Candidates and Show Habitat Candidates start switched off because you’re checking the Crop Trees you’ve already marked.\n\nPress Tab to step through your Crop Trees. Read Diameter growth for one or two in the Tree tab. Are any numbered rivals pressing into their crowns again?',
      how: 'With both candidate switches off in Overlays, click the map and press Tab to step through your Crop Trees. Shift+Tab goes back.',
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
      note: 'Check both racks. Where a crown is crowded again, tick one or two rivals in the Tree tab and click Add to Fell plan. Leave crowns with plenty of room alone.\n\nYou can turn Show Crop Candidates back on in Overlays. It’s only a guide. It can flag standalone candidates and existing Crop Trees. Check the rivals to see which crowns are under pressure again. You can still mark a Crop Tree in an open gap even if it has no halo.',
      how: 'With candidates off, press Tab for marked Crop Trees. With Show Crop Candidates on, Tab visits unmarked candidates. Once none remain in this rack, it visits your marked Crop Trees. Press C or right-click to retain a new Crop Tree.\n\nFrom the map, press 1 to 5 to tick rivals, then Spacebar to add them. (When a tick box has focus, Spacebar ticks or unticks it.) Press Q or E to switch racks. Z undoes your last mark.\n\nTo carry a Rack 1 release across to Rack 2, open the Extend tab on the right.',
      why: 'Releasing the crowded Crop Trees again keeps their crowns growing, and a light second thinning builds a wind-firm stand, because each Crop Tree grows a wider crown and a sturdier stem as its rivals go.',
      // Counts from the stage's first step, so rivals queued (or executed) on the earlier steps count too. The Crop Tree count
      // is whole-woodland and only needs one: any framework from Year 0 meets it, so no new Crop Tree is required.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreesMarkedAndReleased', params: STAGE2_RELEASE })]) }),
      baselineFrom: 'review',
      progress: Object.freeze({ kind: 'cropRelease', params: STAGE2_RELEASE }),
      spotlight: 'release',
      showMe: Object.freeze({ pane: 'tree' }),
      explainId: 'work-plan-gate',
      howTopic: 'crown-thinning',
      ringWhileSelecting: true,
      // Playtest 2026-12-17: Extend stays available in Stage 2 (panels/work-plan.js extendTreatmentAvailable reads this flag).
      extendTreatment: true,
    }),
    Object.freeze({
      id: 'execute',
      kind: 'action',
      prompt: 'Review, approve and execute the follow-up thinning.',
      note: 'Finish marking in the Tree tab. Open the Work Plan and check the trees and the planned basal-area reduction. If it is above about 20%, take a few trees back out. There is no lower limit: a lighter thinning is never wrong.',
      how: 'Click View Work Plan below the rivals or press Shift+R. Click Approve, then Execute. Execute carries out the approved plan straight away.',
      why: 'Thinning lightly and often keeps the stand sheltered while the Crop Trees widen their crowns.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'review',
      progress: Object.freeze({ kind: 'planExecution', params: GUARDRAIL }),
      spotlight: 'follow-up',
      showMe: Object.freeze({ pane: 'plan' }),
      extendTreatment: true,
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance2',
      kind: 'action',
      prompt: 'Advance to Year 8.',
      note: 'Step forward to the next review at Year 8 and let the released crowns spread. The review panel opens automatically on the right.',
      how: 'Click Advance Year at the top right, or open More time choices (the arrow beside it), choose Skip to Review and confirm.\n\nTo carry your Rack 1 release across to Rack 2 first, open the Extend tab on the right.',
      why: 'Four years is long enough for crowns to respond and short enough to catch them before they crowd each other again.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year: 8 }) })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
      // Repair round 1 (B2): after the Rack 1 plan is executed the card moves here, and Extend must stay open so that the
      // executed Rack 1 release can still be carried across to Rack 2 before the year moves on. Core decides what qualifies.
      extendTreatment: true,
    }),
  ]),
});
