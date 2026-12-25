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
// Stage 1 opens with how to move around the stand and the Overhead working view, then a hand release, then a group of new
// marks from the walk or Overhead. No step asks for a number of Crop Trees in either half of Rack 1: the player's own finish
// button ends each half. History waits until Stage 3 (Year 8, after the second review); Stage 1 reads the Review Snapshot only.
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

// Wave 4: the fast marking rhythm, shown exactly once in Stage 1 as the owner-approved Option 1 "numbered action rows"
// (runner.js renderFastRhythm). Each row is the plain-English action, then its keys: control names drawn as the shared
// cut-corner badges (curriculum.js controlIcon); 'or' is a plain word between two alternatives.
export const FAST_RHYTHM = Object.freeze({
  title: 'Fast rhythm',
  back: Object.freeze({ text: 'Go back with', keys: 'Shift+Tab' }),
  rows: Object.freeze([
    Object.freeze({ action: 'Step to next candidate', keys: Object.freeze(['Tab']) }),
    Object.freeze({ action: 'Retain as Crop Tree', keys: Object.freeze(['C', 'or', 'right-click']) }),
    Object.freeze({ action: 'Pick 1 or 2 rivals to fell', keys: Object.freeze(['1–5']) }),
    Object.freeze({ action: 'Add rivals to draft Work Plan', keys: Object.freeze(['Spacebar']) }),
  ]),
});
const FIRST_THINNING_DONE = Object.freeze(['execute1', 'advance1', 'historyOpen', 'growthResponse']);
const pocket = Object.freeze({ CropTree: 1, HabitatTree: 1, PendingFell: 1 });
// The 3D walk's own guide shows its second-half coaching only for a Crop Tree target above 0 (bridge contract 2 fixes the
// members, RackHalf.cs reads the number), so it gets the smallest one. The Woodland Map itself asks for no number.
const replicate = Object.freeze({ CropTree: 1, PendingFell: 1 });
export const POCKET_OBJECTIVE = Object.freeze({ id: 's1-pocket', title: 'Rack 1 · Keep R1-99, mark rival R1-93 and protect R1-122, then return to the Woodland Map', targets: pocket, completeAt: pocket });
export const WALK_OBJECTIVE = Object.freeze({ id: 's1-replicate', title: 'Pass your map marks, then choose Crop Trees in the unmarked half and pick one or two rivals to fell for each', targets: replicate, completeAt: replicate });
const FIRST_HALF = Object.freeze({ half: 'first' });
const SECOND_HALF = Object.freeze({ half: 'second' });
const STAGE2_RELEASE = Object.freeze({ minCrop: 1, minFells: 2 });
// The upper safety guardrail for one thinning, in % of basal area. Shown as a caution only (runner.js); never checked.
const GUARDRAIL = Object.freeze({ guardrail: 20 });
const RACK2_GUIDANCE = Object.freeze({ ...GUARDRAIL, rack: 2 });

// Rack 2 without Extend Treatment, shared by the cards that need it.
const RACK2_BY_HAND_STEPS = 'Press E if you are not in Rack 2.\n\nClick a tree you want to keep and choose Retain as Crop Tree. Then tick one or two rivals that crowd it and choose Add to Fell plan. Or click any other tree and choose Fell this tree. Nothing is cut yet.';
const RACK2_BY_HAND = Object.freeze({
  title: 'Thin Rack 2 by Hand',
  prompt: 'Choose at least one tree to fell in Rack 2.',
  how: 'For suggestions, open Overlays and turn on Show Crop Candidates. If you change your mind about a tree, select it and choose Remove from Fell Plan.',
  why: 'Thinning by hand lets you judge each tree. Fell a tree where it crowds a better one, or where its crown leaves its neighbours short of light.',
  spotlight: 'by-hand',
  showMe: Object.freeze({ pane: 'tree' }),
});
const RACK2_NOT_IN_PLAN = Object.freeze({
  title: 'Add Rack 2 to Your Plan',
  prompt: 'Turn the approved plan back into a draft.',
  note: 'Your Work Plan is approved, but it has no trees to fell in Rack 2. Nothing can be added while it is approved.\n\nOpen the Work Plan and choose Edit plan. The plan becomes a draft again and keeps every tree you chose. Then you can add Rack 2.',
  how: 'Edit plan is near the top of the Work Plan, just above Execute. The trees in the approved plan are still standing.',
  spotlight: 'edit-plan',
  showMe: Object.freeze({ pane: 'plan' }),
});

// Marking is locked while a plan is approved, in 3D and on the map alike.
const RACK1_PLAN_APPROVED = Object.freeze({
  title: 'Reopen Your Plan First',
  prompt: 'Turn the approved plan back into a draft.',
  note: 'Your Work Plan is approved already, so you can’t mark any more trees, in 3D or on the map.\n\nOpen the Work Plan and choose Edit plan. It becomes a draft again and keeps every tree you chose. Then you can finish Rack 1.',
  how: 'Edit plan is near the top of the Work Plan, just above Execute.',
  spotlight: 'edit-plan',
  showMe: Object.freeze({ pane: 'plan' }),
});
// Which stem shapes the Tree tab and the competitor rows draw (map/map-key.js FIELD_ICONS), introduced once, on the card where
// the player first chooses trees on their own.
const STEM_ICONS = Object.freeze({
  title: 'Read the stem icons',
  text: 'The Tree tab and each numbered rival show a small picture of the trunk. Straight stems make good Crop Trees. A “wolf tree” is a rough tree with thick, spreading branches or a fork: poor timber, but it can be good for wildlife.',
  icons: Object.freeze([
    Object.freeze({ key: 'straight', text: 'Straight' }),
    Object.freeze({ key: 'sweep', text: 'Slight bend' }),
    Object.freeze({ key: 'coarse', text: 'Thick branches' }),
    Object.freeze({ key: 'forked', text: 'Forked' }),
    Object.freeze({ key: 'cavity', text: 'Hollow' }),
  ]),
  more: 'stem-form-icons',
});

export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-1',
  stage: 1,
  title: 'Stage 1: First Thinning & Habitat Trees',
  chapterLabel: 'Stage 1',
  blurb: 'Year 0 to 4. Choose Crop Trees, protect a Habitat Tree, mark Rack 1 at eye level or in 2.5D and thin both racks in one Work Plan. Read the woodland’s response in the Review Snapshot.',
  intro: 'Follow this 0.16-hectare Sitka spruce plantation for 50 years in five stages. Start with two racks of a uniform, even-aged plantation whose trees compete for space and light.\n\nChoose what to keep, then mark the next group in Rack 1 and compare Rack 2. Aim for Crop Trees roughly 5 to 7 metres apart. You choose the trees.',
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
    // First of all: how to move, then the Overhead working view. Older progress past this point skips both (runner.js
    // migrateLessonEntry); progress that had only just opened the old first card starts here.
    Object.freeze({
      id: 'look-around',
      kind: 'read',
      prompt: 'Move around the stand.',
      note: 'You are looking at the stand from an angle. This view is good for an overview.\n\nTry it now. Drag with the left mouse button to move across the stand. Roll the mouse wheel to zoom in and out. Drag with the right button to orbit, which turns the view around the trees.',
      how: 'You can also move with W A S D or the arrow keys, and zoom with + and −. Press Q or E to go from one rack to the other. If you get lost, press R to come back to this angled view.',
      why: 'Foresters look at a stand from several sides before they choose any trees. A tree that seems to have plenty of room from one side can be crowded on the other.',
      whyTopic: 'woodland-lens',
      skipIfAlreadyPast: true,
    }),
    Object.freeze({
      id: 'overhead-view',
      kind: 'read',
      prompt: 'Switch to Overhead, your working view.',
      note: 'Choose Overhead (T) or press T. Now you look straight down on the stand.\n\nUse Overhead for most of your work: choosing trees, judging the space between crowns and finding gaps. Go back to the angled view when you want an overview or want to compare tree heights. Press R to go back.',
      how: 'If a tree is selected, Overhead centres on that tree. If not, it shows the whole stand. You can drag and zoom in the same way as before.',
      why: 'From an angle, tall trees hide the ones behind them. From straight above you can see how far apart the crowns are, and it is easier to click the tree you want.',
      whyTopic: 'woodland-lens',
      spotlight: 'overhead',
      showMe: Object.freeze({ focusId: 'view25d-overhead' }),
      skipIfAlreadyPast: true,
    }),
    // Two cards since 2026-12-25: the readouts that stay at the top of the page, then the one-off check of the marks so far.
    Object.freeze({
      id: 'stand-metrics',
      kind: 'read',
      prompt: 'Read the two figures at the top of the map.',
      note: 'Avg diameter and Basal area stay at the top of the page all the time, so you can check them whenever you like.\n\nAverage DBH is the average width of the trunks at breast height. Basal Area adds up their cross sections at that height per hectare. It gives you a sense of how crowded the stand is.',
      how: 'Look for Avg diameter and Basal area at the top left. Compare these readings again after thinning: basal area drops when trees are felled.',
      why: 'Two stands can have the same average trunk width but very different numbers of trees sharing the space.',
      skipIfAlreadyPast: true,
    }),
    Object.freeze({
      id: 'check-marks',
      kind: 'read',
      prompt: 'Check your 3D paint marks from above.',
      note: 'Choose Check my marks. The map zooms to the trees you painted on your 3D walk of Rack 1 and pins each one, so you can see how they are spaced. They are still a draft.\n\nThis button is only here for the tutorial. If you haven’t marked any trees yet, that’s fine: you will do it next.',
      how: 'Each pin names the tree and its mark: Crop Tree, Habitat Tree or rival to fell. The pins go when you continue. The rings stay.',
      why: 'At eye level you judge one tree at a time. From above you can see whether the trees you kept are spread out, and which neighbours still crowd them.',
      whyTopic: 'woodland-lens',
      continueLabel: 'Check my marks',
      // Playtest R3: the button really checks (runner.js markCheckDone) before it becomes Continue.
      checkMarks: true,
      skipIfAlreadyPast: true,
    }),
    Object.freeze({
      id: 'crop',
      kind: 'action',
      prompt: 'Choose your first Crop Tree in Rack 1.',
      note: 'A Crop Tree is one you keep to grow for timber. Click the highlighted tree in Rack 1. In the Tree tab on the right, read its diameter, stem form and crown. Choose Retain as Crop Tree.',
      how: 'Click the example link to centre the tree. Roll the mouse wheel to zoom and drag with the left button to pan.',
      why: 'Foresters often look for three signs in a Crop Tree: a straight stem, a place among the tallest trees around it (dominant height) and a full, balanced crown. A straight trunk can yield long logs. Giving a strong crown room helps the trunk grow thicker.\n\nThere is rarely one right tree. Weigh these signs against each other: choosing is a forester’s judgement.',
      releaseExample: true,
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'cropTreeCountIncreased', params: Object.freeze({ rack: 1 }) })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
      capturesThen: true,
      captureThenRack: 1,
      // Playtest controls pass: a new Crop Tree outside Rack 1 is refused with an in-page notice (main.js), so the
      // first Crop Tree, its rivals and its release all stay in Rack 1 and the steps follow in order.
      cropRackOnly: 1,
    }),
    Object.freeze({
      id: 'mark',
      kind: 'action',
      prompt: 'Give your Crop Tree room.',
      note: 'A Competitor is a rival for space and light. On the Woodland Map, your Crop Tree’s rivals get numbered rings: red for the strongest, then orange and yellow. Look for a crown that touches or overlaps yours. Here the strongest rival, number 1, is the one to start with. Tick #1 in Competitors and choose Add 1 to Fell plan.',
      how: 'Choose one rival for a lighter release or two for a stronger one. If you chose a different Crop Tree, compare its own unshielded rivals. Match each numbered tag to its row. The trunk icon shows stem form. The symbol beside it compares crown height with your selected tree.',
      why: 'Rivals in the main canopy, about as tall as your Crop Tree, compete with it most directly for light. To judge one, weigh how close it stands (crowding distance), how much its crown overlaps yours and how much it shades your tree.\n\nHere the strongest rival crowds your tree from the side. Foresters can disagree about which rival to remove first: it is a judgement, not one right answer. Your Work Plan stays in draft.',
      releaseExample: true,
      iconKey: 'release',
      baselineFrom: 'crop',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1CropsQueued', params: RACK1_FIRST_RELEASE })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'add-form' }),
      explainId: 'work-plan-gate',
      // A second, direct way into the crowded-competition reading, beside "Show me how" (see runner.js).
      howTopic: 'crown-thinning',
      cropRackOnly: 1,
    }),
    Object.freeze({
      id: 'habitat',
      kind: 'action',
      prompt: 'Protect the suggested Habitat Tree for wildlife.',
      note: 'A Habitat Tree is kept for wildlife, not for timber. Open Overlays and turn on Show Habitat Candidates. One tree in Rack 1 gets a dashed green ring: the simulator suggests it as a Habitat Tree. Click it, then choose Designate as Habitat Tree or press H. Its dashed ring then turns into an unbroken double ring.\n\nFrom above you can’t see bark, branches or holes in the trunk. The Woodland Map is good at something else: it shows where each tree stands and how much room its crown has. You will look at trees up close on a 3D walk.',
      how: 'Optional tip: Tab centres the highlighted candidate. You can also type its label, R1-122, into the tree search: the Tree tab shows the same label. To undo a mark, choose Remove Habitat Designation.',
      why: 'While marked, the game will not fell it or prune it for timber. For either action, remove the mark first. It still grows, competes, ages and can die naturally like any other tree.\n\nTrees with forks, heavy branches or damage often give wildlife more places to live than a straight timber tree, so keeping a few of them is part of looking after a woodland.',
      iconKey: 'habitat',
      habitatExample: 'R1-122',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack1Habitat' })]) }),
      spotlight: 'overlays',
      showMe: Object.freeze({ pane: 'tree', focusId: 'overlays-toggle' }),
    }),
    Object.freeze({
      id: 'rack1-framework',
      kind: 'action',
      prompt: 'Choose Crop Trees across the first half of Rack 1.',
      note: 'Choose Crop Trees spread evenly over the untinted half of Rack 1, roughly 5 to 7 metres apart. For each one, pick one or two competitors to fell. When you’re happy with this half, choose I’ve finished the first half.',
      how: 'Choose Overhead to see the strip. Open Overlays and turn on Show Crop Candidates: amber rings mark the trees the simulator suggests. Click a candidate or press Tab to step through them and Shift+Tab to go back, even inside Overlays. Retain the tree, tick one or two competitors and add them to the Fell plan.\n\nIf a crown already has room on every side, you can leave its neighbours alone. Rings very close to a tree you mark disappear, because its crown needs that room.',
      why: 'Spacing Crop Trees evenly shares out the light, so every chosen crown can keep growing. In a first thinning, one or two competitors for each Crop Tree is enough: taking many more at once can leave the stand exposed to wind.\n\nThe Woodland Map is the best place to judge spacing, crown size and gaps across a whole rack. It can’t show a tree’s stem or branches up close: a 3D walk is better for that. These marks are only a draft, and there is no set number of Crop Trees to reach.',
      stemIcons: STEM_ICONS,
      confirmWhenReady: true,
      confirmLabel: 'I’ve finished the first half',
      confirmReadyNote: 'You decide when this half is finished. The remaining amber rings are only suggestions.',
      confirmNoneNote: 'You can finish with none. This half will then have no Crop Trees to release. You can choose some at a later review.',
      baselineFrom: 'crop',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK]) }),
      progress: Object.freeze({ kind: 'rackHalf', params: FIRST_HALF }),
      fastRhythm: FAST_RHYTHM,
      showMe: Object.freeze({ pane: 'tree' }),
      cropRackOnly: 1,
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'walk-mark',
      baselineFrom: 'crop',
      kind: 'action',
      prompt: 'Walk Rack 1 in 3D and finish the second half.',
      note: 'Choose Walk This Rack in 3D. You will see your map marks painted on the real trunks. Walk past them to the unmarked second half, choose Crop Trees there and pick one or two competitors to fell for each.',
      how: 'At eye level you can see what the map can’t: each tree’s stem, forks and heavy branches. Keep your Habitat Tree protected. If a walk was cancelled or didn’t open, you can choose Walk This Rack in 3D again. If you’d rather not walk now, choose Mark it on the Woodland Map instead.',
      whenPlanApproved: RACK1_PLAN_APPROVED,
      // Shown once the second half is open on the map (a walk that brought back no marks for it, or Mark it on the Woodland Map
      // instead): runner.js stepCard. A walk that returns with marks there goes straight on to the next card.
      afterWalk: Object.freeze({
        spotlight: null,
        prompt: 'Finish the second half of Rack 1.',
        note: 'The second half of Rack 1 is open now, with its own amber rings. Add Crop Trees where there are gaps, spread evenly, roughly 5 to 7 metres apart, and pick one or two competitors to fell for each. Keep your Habitat Tree protected.\n\nWhen you’re happy with this half, choose I’ve finished the second half. If you don’t see the rings, open Overlays and turn on Show Crop Candidates.',
        how: 'Mark from the map: click each tree or use Tab, then C to retain it. Tick one or two rivals and add them to the Fell plan. You can still walk Rack 1 in 3D: choose Walk This Rack in 3D.',
        showMe: Object.freeze({ pane: 'tree' }),
      }),
      firstHalfRecap: true,
      // Only for a page with no desktop app behind it (runner.js walkCard).
      overhead: Object.freeze({
        spotlight: null,
        prompt: 'Mark the second half of Rack 1 in 2.5D.',
        note: 'The second half of Rack 1 is open now, with its own amber rings. Choose Crop Trees spread evenly, roughly 5 to 7 metres apart, and pick one or two competitors to fell for each. Keep your Habitat Tree protected. When you’re happy with this half, choose I’ve finished the second half.\n\nWithout a 3D walk you can’t check stems and branches up close, so use what the map shows well: crown size, spacing and gaps.',
        how: 'Choose Overhead and Show Crop Candidates. Click each tree or use Tab, then C to retain it. Tick one or two rivals and add them to the Fell plan.',
        showMe: Object.freeze({ pane: 'tree' }),
      }),
      why: 'Use the two views together. The Woodland Map shows spacing and crown room across the whole rack. The 3D walk shows each tree’s stem and branches. These marks change the draft. No trees have been cut.',
      secondHalfAfterWalk: true,
      mapInsteadLabel: 'Mark it on the Woodland Map instead',
      confirmWhenReady: true,
      confirmLabel: 'I’ve finished the second half',
      confirmReadyNote: 'You decide when this half is finished. The remaining amber rings are only suggestions.',
      confirmNoneNote: 'You can finish with none. This half will then have no Crop Trees to release. You can choose some at a later review.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK]) }),
      progress: Object.freeze({ kind: 'rackHalf', params: SECOND_HALF }),
      cropRackOnly: 1,
      spotlight: 'walk-rack',
      showMe: Object.freeze({ focusId: 'walk-rack' }),
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'overhead-scan',
      kind: 'read',
      prompt: 'Scan Rack 1 from overhead.',
      note: 'Go back to your working view: choose Overhead (T) or press T. Follow Rack 1 from one end to the other. Your marks from both halves are here now. Look for gaps where no Crop Tree has been chosen, and for Crop Trees with no competitor marked.\n\nIf you spot one, you can fix it now: click the tree and mark it. Everything is still a draft.',
      how: 'Drag to pan along the rack and roll the mouse wheel to zoom. Press R to reset the view.',
      why: 'At eye level it is easy to lose track of spacing. From straight above, gaps and crowded crowns along the whole rack are easier to compare.',
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'draft-review',
      kind: 'read',
      prompt: 'Review your full Rack 1 plan.',
      note: 'Open Work Plan. It lists your marks from both halves of Rack 1: the trees to keep and the competitors to fell. Check that each crowded Crop Tree has one or two competitors marked. Leave the plan in draft: Rack 2 comes next.',
      how: 'Choose Work Plan or press Shift+R. The marks identify trees to keep and trees to fell.',
      why: 'You can still change this draft before you approve it.',
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      continueLabel: 'Go to Rack 2',
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    // Two separate lessons for Rack 2: first its Habitat Tree, marked by hand, then Extend Treatment. In this order Extend
    // finds a Habitat Tree already there and proposes no other, so its R2-13 inspection (panels/work-plan.js) never blocks Apply.
    Object.freeze({
      id: 'rack2-habitat',
      kind: 'action',
      title: 'A Habitat Tree for Rack 2',
      prompt: 'Protect a Habitat Tree in Rack 2.',
      note: 'Rack 2 has no Habitat Tree yet. Choose Show me R2-13 to go to a good example. The Tree tab lists it as a forked stem: its trunk splits into two leaders instead of one.\n\nA fork makes a poor saw log, but it can be useful to wildlife. Choose Designate as Habitat Tree or press H.',
      how: 'You can protect a different tree in Rack 2 if you prefer. You can’t see a fork from above, so look for it if you walk Rack 2 in 3D. To undo a mark, choose Remove Habitat Designation.',
      why: 'Your Habitat Tree in Rack 1 and this one have different shapes. Different trunks and branches give wildlife a wider choice of places to live, so it helps to keep more than one kind.',
      whyTopic: 'habitat-trees',
      iconKey: 'habitat',
      exampleTree: Object.freeze({ rack: 2, label: 'R2-13', button: 'Show me R2-13' }),
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rackHasHabitat', params: Object.freeze({ rack: 2 }) })]) }),
      spotlight: 'example-tree',
      showMe: Object.freeze({ pane: 'tree', focusId: 'habitat-button' }),
      skipIfAlreadyPast: true,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    Object.freeze({
      id: 'rack2-thinning',
      kind: 'action',
      title: 'Carry Across to Rack 2',
      prompt: 'Extend your Rack 1 treatment into Rack 2.',
      note: 'Open Extend Treatment. It uses your Rack 1 marks as a sample and suggests a matching thinning for Rack 2: Crop Trees to keep and trees to fell.\n\nLook at the suggestions on the map, and check how much basal area would come out. When you’re happy, choose Apply Marks & Stage Removals. Nothing is cut yet.',
      how: 'If the panel asks you to inspect R2-13 first, choose Inspect R2-13, then apply. You can also mark Rack 2 by hand instead: press E to go there.',
      // Shown instead while Extend cannot help (runner.js stepCard). All of them follow the woodland and the panel as they change.
      whenPlanApproved: RACK2_NOT_IN_PLAN,
      whenNoSample: Object.freeze({
        ...RACK2_BY_HAND,
        note: 'Rack 2 needs at least one tree chosen to fell. ' + RACK2_BY_HAND_STEPS + '\n\nExtend Treatment can’t help yet, because Rack 1 has no felling this year to copy. To use it instead, first choose a tree to fell in Rack 1.',
      }),
      // What the Extend panel says when Apply cannot finish this step (runner.js extendOffer).
      whenExtend: Object.freeze({
        nothing: Object.freeze({
          ...RACK2_BY_HAND,
          note: 'Rack 2 needs at least one tree chosen to fell. ' + RACK2_BY_HAND_STEPS + '\n\nExtend Treatment has no trees to fell to suggest for Rack 2 right now. If you change your marks, you can open it and look again.',
        }),
        inspect: Object.freeze({
          prompt: 'Inspect R2-13 in the Extend panel first.',
          note: 'Extend Treatment suggests R2-13 as a Habitat Tree. Look at that tree before you apply anything.\n\nIn the Extend panel, choose Inspect R2-13. The map moves to the tree. After that you can choose Apply Marks & Stage Removals. Nothing is cut yet.',
          how: 'Inspect R2-13 is with the suggestions for Rack 2. You can also mark Rack 2 by hand instead: press E to go there.',
        }),
        rack2Left: Object.freeze({
          prompt: 'Tick Rack 2 in the Extend panel.',
          note: 'Rack 2 is not ticked in the Extend panel, so there is nothing to apply.\n\nTick the box beside Rack 2 to bring its suggestions back. Nothing is cut yet.',
          how: 'Rack 2 is under Source sample in the Extend panel. You can also mark Rack 2 by hand instead: press E to go there.',
        }),
        otherSource: Object.freeze({
          prompt: 'Choose Rack 1 as the source sample.',
          note: 'Extend Treatment is not looking at Rack 1. That is the rack you have thinned, so it is the one to copy.\n\nIn the Extend panel, set Source sample to Rack 1. Then check the suggestions for Rack 2. Nothing is cut yet.',
          how: 'Source sample is at the top of the Extend panel. You can also mark Rack 2 by hand instead: press E to go there.',
        }),
      }),
      why: 'Extend saves you marking every rack tree by tree. It is only a suggestion: the preview lets you check it first, and you can change any mark before you approve the plan.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack2FellsQueued' })]) }),
      baselineFrom: 'crop',
      showMe: Object.freeze({ pane: 'extend' }),
      extendTreatment: true,
      migrateDoneIf: FIRST_THINNING_DONE,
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
      // Asks only that the plan was carried out: a player who left Rack 1 with nothing to fell is not held here.
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'rack2ThinningExecuted' }), Object.freeze({ id: 'workPlanEmpty' })]) }),
      baselineFrom: 'crop',
      progress: Object.freeze({ kind: 'planExecution', params: RACK2_GUIDANCE }),
      showMe: Object.freeze({ pane: 'plan' }),
      // Shown instead when the last tree to fell in Rack 2 was taken out before anything was cut there (runner.js stepCard).
      whenRack2Dropped: Object.freeze({
        ...RACK2_BY_HAND,
        title: 'Rack 2 Needs a Tree to Fell',
        note: 'Your Work Plan has no trees to fell in Rack 2 now. Choose one there, and this card will go back to approving the plan. ' + RACK2_BY_HAND_STEPS,
      }),
      whenRack2DroppedApproved: RACK2_NOT_IN_PLAN,
      migrateDoneIf: FIRST_THINNING_DONE,
    }),
    // The last act of the first thinning: Rack 2 on foot, after the cut. A read card, so Continue always works, with or without
    // the desktop app, and a cancelled walk can simply be tried again.
    Object.freeze({
      id: 'rack2-walk',
      kind: 'read',
      title: 'Walk Rack 2',
      prompt: 'Walk Rack 2 in 3D.',
      note: 'Both racks are thinned. Choose Show me R2-13 to go to Rack 2, then choose Walk This Rack in 3D.\n\nLook for the new space around your Crop Trees. Then find R2-13: its trunk forks into two, quite unlike your thick-branched Habitat Tree in Rack 1.',
      how: 'Walk This Rack in 3D opens the rack you are in, so go to Rack 2 first: you can also press E. The walk is optional. If it doesn’t open, try again or choose Continue.',
      overhead: Object.freeze({
        title: 'Look over Rack 2',
        prompt: 'Look over Rack 2 from above.',
        note: 'Both racks are thinned. Choose Show me R2-13 to go to Rack 2 and see the new space around your Crop Trees.\n\nA 3D walk needs the desktop app, so read R2-13 in the Tree tab instead: its stem icon shows the fork you can’t see from above.',
        how: 'Press E to go to Rack 2. Choose Overhead (T) to look straight down.',
        spotlight: 'example-tree',
      }),
      why: 'Walking a rack after the cut is how foresters check their work: whether each Crop Tree got the room it needed, and whether the trees left standing still shelter one another.',
      whyTopic: 'habitat-trees',
      walkRack: 2,
      extendTreatment: true,
      exampleTree: Object.freeze({ rack: 2, label: 'R2-13', button: 'Show me R2-13' }),
      spotlight: 'walk-rack-2',
      showMe: Object.freeze({ focusId: 'walk-rack' }),
      skipIfAlreadyPast: true,
      migrateDoneIf: Object.freeze(['advance1', 'historyOpen', 'growthResponse']),
    }),
    Object.freeze({
      id: 'advance1',
      extendTreatment: true,
      kind: 'action',
      prompt: 'Advance to Year 4 to let the woodland respond.',
      note: 'Click the small drop-down arrow beside Advance Year. Choose Skip to Review · Year 4 and confirm to jump forward 4 years in one go. At Year 4 the Review Snapshot opens automatically on the right.\n\nYour released Crop Trees now have time to put on diameter and spread their crowns.',
      how: 'The arrow opens More time choices. Skip to Review takes you to the suggested review year. Finish any outstanding Work Plan orders first.',
      why: 'Returning on a regular review cycle lets crowns grow into the new space and shows how stand density recovers before the next thinning.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAtLeast', params: Object.freeze({ year: 4 }) })]) }),
      spotlight: 'advance-more',
      showMe: Object.freeze({ focusId: 'advance-more' }),
    }),
    // The first review reads the Review Snapshot only. The History card that used to come before it is gone: progress saved on
    // that card opens here. Stage 3 opens History for the first time, after the second review.
    Object.freeze({
      id: 'growthResponse',
      extendTreatment: true,
      kind: 'read',
      prompt: 'Read your first Review Snapshot.',
      note: 'The trees have had a few years to grow, and this is your first review. The Review Snapshot is open in Results on the right. If you closed it, choose Show me how to open it again.\n\nFollow the Recovery Line chart from before the cut, through the drop in basal area, to this year.\n\nThen compare Mean DBH gain and stems removed. How much crown space has opened up?',
      how: 'Read the crown-space bar alongside the chart. A few years is a short time for trees, so expect small changes.',
      why: 'Recovery Line (before cut → low point → now): the drop from before the cut to the low point shows how heavy your thinning was. A steady rise since then shows the remaining trees growing into the space. A flat line means the stand is still recovering; a line climbing back near its pre-cut level means the crowns are closing again.\n\nMean DBH gain (+cm): the surviving trunks thickening as the released crowns get more light. Removing smaller stems also nudges the mean up at the moment of the cut, so look for the gain that builds up in the years after it.\n\nCrown-space opening and stems removed: how much canopy room you opened and how many trees came out. Together they tell you whether the stand is ready for another light thinning or needs more growing seasons first.',
      continueLabel: 'Finish Stage 1',
      spotlight: 'snapshot',
      showMe: Object.freeze({ pane: 'history', focusId: 'year-heading' }),
    }),
  ]),
});

// Shown on the first two cards of Stage 2 while the woodland has no Crop Tree at all (runner.js stepCard): Tab has none to visit.
const NO_CROP_TREES = Object.freeze({
  prompt: 'Choose a Crop Tree first.',
  note: 'You have no Crop Trees yet, so choose one now. In either rack, click a tree with a straight stem and a good-sized crown. Then choose Retain as Crop Tree in the Tree tab.',
  how: 'Press Q or E to switch racks. For suggestions, open Overlays and turn on Show Crop Candidates.',
  showMe: Object.freeze({ pane: 'tree' }),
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
    note: 'You have reached your second review. Read the Review Snapshot on the right to see how the stand has responded.\n\nIn Stage 3 you will look back over both cycles, read the light on the forest floor and plant young broadleaves under the Sitka.',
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
      whenNoCropTrees: NO_CROP_TREES,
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
      whenNoCropTrees: NO_CROP_TREES,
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
      note: 'Step forward to your second review at Year 8 and let the released crowns spread. The Review Snapshot opens automatically on the right.',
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
