// Timber, Costs & Woodland Habitat (formerly Scenario 1 Chapter 3; same lesson schema as every other card). Data only: this
// module imports nothing.
//
// PARKED for Scenario 2 (S1-50YR): Scenario 1 became a 5-stage, Money-off, pure-forestry journey, so this Money-on card left
// it. It is listed in the Curriculum Menu under Scenario 2 ("Working Mixed Forest") with availability 'parked', which
// curriculum.js isStartable() treats as not startable. Its steps, checks and copy are kept exactly as approved, so plugging it
// into Scenario 2 later needs only data here (availability 'available' and, if the owner wants, a Scenario 2 starter); the
// runner and the menu already handle it (tests/tutorial-ch3/chapter3.test.mjs proves the flip). The copy below still says
// "Chapter 1" and "Chapter 3" in places because it was written for Scenario 1; rewording it is part of plugging it in.
//
// The file keeps the registered 03-timber-habitat.js name because the UI server serves tutorial modules from an explicit
// route table (src/Ui/MultiRoutes.cs and SitkaP1.Ui.csproj embed each one by path); a new filename would not be served.
//
// Owner decisions for this chapter (Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/):
// - Steps 1–3 are reads with no check. No existing engine check reads the active lens, a Fell order's destination or a
//   Habitat Tree, and checks.js is outside this lane, so those steps advance with Continue like Chapter 1's read steps.
//   Steps 4–7 are actions bound only to engine facts already in checks.js. No step shows the shared progress panel (its
//   15–25% band contradicts this chapter's 15–20% guidance).
// - The chapter declares Chapter 1's exact starter recipe (Money on), so it can be started on its own. Starting it from the
//   Learn list does not create a woodland by itself: if the open woodland is not the starter, the runner offers a "Create the
//   starter woodland" button (and asks before discarding unsaved progress); a woodland that already matches the starter
//   recipe is reused as it stands, so its year and cash may differ from the opening values.
// - Execution and the review advance are two steps (Repair R2). Step 6 (execute-plan) proves the fell against the pre-work
//   propose-release baseline. Step 7 (advance-and-review) has no baselineFrom, so its baseline is captured when it opens,
//   i.e. after the fell, and only time advanced after execution counts. It is split because the engine's suggested review
//   year moves when the fell is executed (a probe saw Year 29 become Year 32), so the engine target cannot be used, and any
//   single-step "year > baseline" test can be satisfied by a year advanced BEFORE the work (the R2 review reproduced Year
//   25 -> 26 with the plan kept, then a Year 26 fell completing at once). The copy still points the player at the review
//   year the Advance Year menu shows.
//   Known limitation (R3 finding #10, accepted cost of the post-execution baseline): a year advanced between the fell and
//   step 7 opening (for example an early fell during step 4, or Pause, fell, advance, Resume) is already inside step 7's
//   baseline and does not count, so the player may need to advance one more year. The check fails closed: it can never
//   complete early or credit time advanced before the fell.
// - Destination inspection lives in step 5, not step 4 (Repair R3, finding #9). Step 4 completes the moment three Crop
//   Trees and a pending Fell exist, which can overtake any later sentence in its copy; step 5 ends only on an explicit
//   Approve, so "inspect each Fell row's destination, then read the quote, then Approve" cannot be overtaken.
//
// Engine facts the copy relies on (src/Core/MultiArea/Economy): opening cash €12,000 and 40 landowner hours a year are the
// engine's defaults; every executed felling Work Plan carries a €2,500 minimum contractor job; all three felling
// destinations are felled by the same grouped contractor job at the same rate, so choosing Leave as Deadwood or Keep for Own
// Use never makes the felling itself free. The engine records a fallen-deadwood log for a Leave as Deadwood stem but scores no
// biodiversity value for it, so the copy never claims one. The 15–20% basal-area band is this chapter's teaching guidance,
// not an engine rule; no check gates on net cash because no such check exists.
const STARTER_CHECK = Object.freeze({ id: 'woodlandIsStarter' });

export const LESSON = Object.freeze({
  lessonId: '03-timber-habitat',
  schemaVersion: 1,
  availability: 'parked',
  scenarioId: 'scenario-2',
  title: 'Timber, Costs & Woodland Habitat',
  chapterLabel: 'Scenario 2',
  // Shown in the Curriculum Menu while the card is parked (curriculum.js shows `outline` for a card that cannot start).
  outline: 'Money on: weigh timber income against the contractor’s fee, choose what happens to each felled stem and keep habitat in the woodland. Parked until Scenario 2 opens.',
  // Harvesting and Habitat are this chapter's new lenses; Regeneration stays visible for continuity with Chapter 2. No
  // `simplify` flag: this chapter asks the player to use the full Work Plan and both new lenses.
  lenses: Object.freeze(['woodland', 'regeneration', 'harvesting', 'habitat']),
  blurb: 'Turn Money on and weigh timber income against the contractor\'s fee, choose what happens to each felled stem—Sell & Extract, Keep for Own Use or Leave as Deadwood—and keep habitat in the woodland while still paying for the visit.',
  intro: 'Continuous-cover forestry earns income from periodic thinnings while the best trees keep growing on site. Every thinning is also a business decision: a contractor fells the trees, the visit has a minimum fee, and the timber you sell has to pay for it. Not every felled stem has to be sold, though. In this chapter you will read your budget and hours, learn the three things that can happen to a felled stem, look at the trees kept for wildlife, then plan, check and carry out a thinning and read the money and the stand in History. This chapter uses the same small Sitka starter woodland as Chapter 1, with Money on. If the woodland you have open is not that starter, the chapter offers a button to create it; if you already have a matching starter woodland open, it is used as it is, so its year and cash may already differ from the opening values.',
  // Chapter 1's exact starter recipe (owner decision D2). The woodlandIsStarter check compares the server's recipe echo
  // with these values.
  starter: Object.freeze({
    widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
    speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: true, siteMoisture: 'NeutralLegacy',
    jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 'stand-economics',
      kind: 'read',
      title: 'The Economics of Continuous Cover',
      prompt: 'Inspect your starting budget and available hours.',
      note: 'Continuous-cover forestry earns income from periodic thinnings while keeping the growing trees—your capital—on site. Before planning any work, read the top bar: your cash, your landowner hours and how dense the stand is.\n\nA newly created starter woodland opens with the game\'s default €12,000 of cash and 40 landowner hours a year; if you are reusing a starter woodland you have already worked in, your cash may be different, so read the figure that is actually there. Felling trees of this size is contractor work, not a job for the landowner, and every felling Work Plan you execute carries the contractor\'s €2,500 minimum job fee.',
      how: 'If the panel offers Create the starter woodland, click it first (the game asks before discarding unsaved work). Look at the top bar for cash and landowner hours, and at the stand numbers beside them.\n\nThen open the Work Plan tab (top right): with nothing marked yet it is empty, but this is where the contractor quote will appear once you choose trees to fell.',
      why: 'Knowing your budget before you mark a single tree keeps the thinning honest. Landowner hours pay for jobs you can do yourself; felling is always paid for in cash, and a small cut can cost more than the timber it brings in.',
      showMe: Object.freeze({ pane: 'plan' }),
    }),
    Object.freeze({
      id: 'three-destinations',
      kind: 'read',
      title: 'Three Ways to Use Felled Timber',
      prompt: 'Read the three destinations for a felled stem.',
      note: 'Not every felled stem leaves on a lorry. Each tree in the Work Plan can be set to one of three destinations. Sell & Extract sells the timber at the price book, with extraction included in the contractor job.\n\nKeep for Own Use keeps the engine-graded timber for yourself: it brings no cash. Leave as Deadwood earns nothing and keeps no timber; the stem stays in the woodland as fallen deadwood.\n\nWhichever you choose, every stem is felled by the same grouped contractor job at the same rate and under the same €2,500 minimum—felling is never free. The game does not rate a felled stem for its wildlife value.',
      how: 'This step is a read. Choose Harvesting in the lens bar (or hold Shift and press 3), select a tree and look at its timber in the Tree panel.\n\nIn the Work Plan tab, a Fell row that is still pending shows destination buttons, compactly labelled Sell, Keep and Deadwood (the full names are read out by a screen reader and appear as tooltips). A new Fell order starts on Sell & Extract.\n\nIf your Work Plan is empty, no Fell row appears until you queue one in step 4. If it already holds orders, open it and inspect them; once a plan is approved, each Fell row shows its destination read-only instead of as buttons.',
      why: 'The destination changes what the thinning earns, not what it costs. Selling contributes towards the visit; keeping timber or leaving deadwood gives up that income for your own use or for the woodland, so decide which stems are worth more where they lie.',
      showMe: Object.freeze({ pane: 'plan', lens: 'harvesting' }),
    }),
    Object.freeze({
      id: 'habitat-and-deadwood',
      kind: 'read',
      title: 'Ecological Value & Standing Snags',
      prompt: 'Switch to Habitat and identify an ecological stem.',
      note: 'Dead and dying wood supports insects, fungi and nesting birds. While a tree is designated as a Habitat Tree, the game refuses to fell or prune that stem; you can remove the designation later. A Habitat Tree cannot also be a Crop Tree.\n\nThe game does not automatically protect the trees around it: release is planned around Crop Trees, so a forester decides deliberately which neighbours of a Habitat Tree to leave.\n\nYou have a range of options: designate a poor-form stem as a Habitat Tree, or set a small competitor in the Work Plan to Leave as Deadwood. This starter woodland may show little or no deadwood yet. The game records deadwood but does not score biodiversity, so the choice is yours to weigh.',
      how: 'Choose Habitat in the lens bar (or hold Shift and press 4) and look over the stand. Open Overlays and turn on Show Habitat Candidates to find coarse, forked or damaged stems, then select one and read its stem form in the Tree panel.\n\nDesignate as Habitat Tree is in the Tree panel if you decide to keep it, and the same button becomes Remove Habitat Designation once it is marked.',
      why: 'Keeping some poor timber trees and some deadwood is a deliberate trade: you give up that wood\'s value in exchange for structure and shelter in the woodland. Choosing those stems on purpose is better than leaving it to chance.',
      showMe: Object.freeze({ lens: 'habitat' }),
    }),
    Object.freeze({
      id: 'propose-release',
      kind: 'action',
      title: 'Balancing Timber Income & Contractor Fees',
      prompt: 'Mark a thinning that covers contractor costs.',
      note: 'A handful of stems will rarely clear the €2,500 minimum, so a tiny thinning loses money. Group the work into one worthwhile visit: mark 3–5 Crop Trees, add their 1–2 direct crown competitors each to the Work Plan, and keep the commercial volume on Sell & Extract so the timber contributes towards the visit.',
      how: 'Select a strong tree and choose Retain as Crop Tree, then press 1 to 5 to tick its strongest rivals (or tick their boxes in the Tree tab) and click Add to Fell plan. Repeat for the other Crop Trees until at least three are marked.\n\nNew Fell rows start on Sell & Extract; you will choose each row\'s destination in the next step, before you approve. This step ends as soon as three Crop Trees are marked and a Fell is queued.',
      why: 'One grouped thinning shares the contractor\'s minimum fee across every stem in it. Whether this plan actually earns more than it costs is something the quote shows you in the next step: read the net cash there before you approve.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'cropTreeCountAtLeast', params: Object.freeze({ min: 3 }) }),
        Object.freeze({ id: 'pendingFellPresent' })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
    }),
    Object.freeze({
      id: 'review-quote',
      kind: 'action',
      title: 'Checking Income, Costs & Basal Area',
      prompt: 'Review the financial quote and approve the plan.',
      note: 'Open the Work Plan, decide where each felled stem goes, and then read the quote as a whole: the number of stems, the timber volume, the contractor fee, the estimated income, the net cash and the basal-area reduction.\n\nIn this chapter, aim to keep the reduction within about 15–20%—that is teaching guidance for a steady thinning, not a rule the game enforces. When the numbers make sense to you, approve the plan.',
      how: 'Open the Work Plan tab (top right). First inspect the destination on each Fell row (Sell, Keep or Deadwood): switch a small, poor stem to Deadwood or Keep if you wish, and leave the rest on Sell.\n\nThen read the quote and the projected basal-area reduction. If the net cash looks poor, add or remove trees or change destinations. Only then click Approve.',
      why: 'Approving freezes the quote, so this is the moment to check that the visit is worth paying for and that the cut is not too heavy for the stand. Changing the plan is easy now and impossible once the work is done.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'quoteShown' }), Object.freeze({ id: 'planApproved' })]) }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    // Steps 6 and 7 are split on purpose (Repair R2): the engine's suggested review year moves when the fell is executed
    // (29 -> 32), and any single-step "year > baseline" test can be satisfied by time advanced before the work. So the
    // execution is proven against the pre-work baseline here, and the advance is measured from after execution in step 7.
    Object.freeze({
      id: 'execute-plan',
      kind: 'action',
      title: 'Financial Settlement & Stand Response',
      prompt: 'Execute the approved plan and settle the money.',
      note: 'Execute the approved plan to carry out the thinning and settle the money: the timber marked Sell & Extract is sold, timber marked Keep for Own Use is kept, stems marked Leave as Deadwood are left on site, and the contractor is paid.',
      how: 'In the Work Plan, click Execute: the approved plan is carried out straight away, with no second confirmation. Watch cash and basal area change in the top bar as the work is settled.',
      why: 'Executing turns the frozen quote into real money and a real change in the stand. Watching both numbers move shows what the thinning cost and how much of the stand it removed.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' })]) }),
      // Reads the pre-work revision captured at propose-release, so a fell executed during step 4 or 5 is still proven.
      baselineFrom: 'propose-release',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance-and-review',
      kind: 'action',
      title: 'Reading the Results in History',
      prompt: 'Advance to the review year and open History.',
      note: 'The quote was an estimate; History records what actually happened. Move time on to the review year after the thinning, then read the financial record and how the stand has responded.',
      how: 'Open the Advance Year menu (top right): it names the review year after the thinning ("Skip to Review · Year …"). Advance to that year, then click History and read the year of the thinning and the years after it.',
      why: 'Reading the money and the stand together tells you whether this thinning paid its way and whether the trees you kept are using the space.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'yearAdvancedSinceBaseline' }),
        Object.freeze({ id: 'historyOpened' })]) }),
      // No baselineFrom: this step's own baseline is captured when it opens, after the fell, so only a year advanced after
      // execution counts.
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
  ]),
});

// ---- Scenario 2 — Working Mixed Forest (hillside v2): three guided lessons (Stage 4) ----------------------------------------
// Plain everyday forestry language, short and honest. Every action step checks only facts the engine reports; read steps
// advance with Continue. No single "right" thinning cut is graded, clearfelling is never offered, and every rack wording
// uses rack / extraction rack. This is a made-up woodland, not a surveyed Irish site.
const SCENARIO_TWO_STARTER = Object.freeze({
  presetId: 'working-mixed-forest-v2',
  choice: 'scenario-2',
  economyEnabled: true,
});

export const S2_HILLSIDE_GROUND = Object.freeze({
  lessonId: 's2-01-hillside-ground',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-2',
  stage: 1,
  extendTreatment: true,
  title: 'Lesson 1: Reading the Hillside & Extraction Racks',
  chapterLabel: 'Scenario 2 · 1',
  starter: SCENARIO_TWO_STARTER,
  blurb: 'Read uneven ground from the drier upper ridge to the moister lower slope, switch contour lines off and on, and check the starting extraction racks.',
  intro: 'Scenario 2 is a made-up 0.48 ha mixed woodland on a hillside — not a surveyed Irish site. The west edge sits on a drier, more exposed ridge, and the ground falls about 11 m east and south onto a moister lower slope. Two 4 m extraction racks are already cleared along the slope. In this lesson you will read the ground, toggle the contours, inspect the starting extraction racks and mark your first Crop Tree.',
  completion: Object.freeze({
    title: 'Lesson 1 complete',
    note: 'You have read the hillside ground, checked the starting extraction racks and marked a Crop Tree. Next, compare faster conifers with slower broadleaves across the slope.',
    nextLessonId: 's2-02-mixed-species',
    nextLabel: 'Start Lesson 2',
    pauseLabel: 'Keep managing this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 's2-hillside-overview',
      kind: 'read',
      title: 'Ridge to Lower Slope',
      prompt: 'Read the hillside zones in the Rack panel.',
      note: 'This is a made-up woodland, not a surveyed Irish site. The ground falls east and south from a drier, more exposed west ridge down to a moister lower slope.\n\nScots pine stands mostly on the drier upper ridge, sessile oak and European beech sit lower down on fresher, moister ground, and Sitka spruce fills the middle. Open the Rack panel to read the server\'s elevation, slope, exposure and moisture summary for each species.',
      how: 'Open the Rack panel on the right-hand side and read the Scenario 2 · Hillside & site section. It lists the ground fall, each species\' average elevation, slope, exposure and dry or wet share, and which systems are switched on.',
      why: 'Reading the ground before marking trees stops you treating a dry, exposed ridge the same way as a sheltered, moist lower slope.',
      showMe: Object.freeze({ pane: 'rack' }),
    }),
    Object.freeze({
      id: 's2-contours-and-slope',
      kind: 'read',
      title: 'Contours & Ground Cells',
      prompt: 'Toggle contours and inspect a ground cell.',
      note: 'Contour lines show where the ground rises and falls across the three racks. They are a display aid only: switch them off whenever you want a cleaner view of the crowns, and back on to check the slope.\n\nUse Inspect Cell on the tools rail to read any 2.5 m spot\'s elevation, slope, exposure, moisture and simulated light, or toggle Soil Moisture inside Overlays.',
      how: 'Click Contours in the bar at the bottom of the map to hide or show the contour lines. Then choose Inspect Cell in the left tools rail and click once near the high west edge and once lower down on the east side to compare slope, exposure and moisture. Press Esc to return to Select Tree.',
      why: 'Ground shape controls where water sheds or gathers and which trees catch the wind, so checking both contours and individual cells grounds every marking choice.',
      showMe: Object.freeze({ focusId: 'view25d-contours' }),
    }),
    Object.freeze({
      id: 's2-starting-racks',
      kind: 'read',
      title: 'Extraction Racks on a Slope',
      prompt: 'Check the starting extraction racks and access.',
      note: 'Racks 1–3 are the 20 m management strips you plan by. Extraction racks are the 4 m cleared tracks that follow the slope so harvesting machines can reach the timber.\n\nTwo starting extraction racks are already cleared at 20 m and 40 m from the west edge. Check their slope access in the Rack panel or in Work Plan → Cut New Extraction Rack: the 20 m track has good going, while the 40 m track has a slower stretch, and any new extraction rack must stay at least 14 m from an existing one.',
      how: 'Open the Work Plan tab and expand Cut New Extraction Rack to see the starting extraction racks, the allowed new positions (6 m and 54 m) and the slope access advice for each.',
      why: 'On sloping ground, machine access depends on slope along and across the track as well as rack spacing. Checking access early avoids planning timber extraction where machines struggle.',
      showMe: Object.freeze({ pane: 'plan' }),
    }),
    Object.freeze({
      id: 's2-first-crop-mark',
      kind: 'action',
      title: 'Choose a First Crop Tree',
      prompt: 'Mark at least one Crop Tree on the hillside.',
      note: 'Select any well-formed living tree you want to grow on — whether a pine on the upper ridge, a Sitka spruce mid-slope, or an oak or beech lower down — and retain it as a Crop Tree.\n\nThere is no single right tree or single right cut here; judge stem form, crown position and the ground beneath it for yourself.',
      how: 'With Select Tree active, click a living tree on the map (or turn on Show Crop Candidates in Overlays) and click Retain as Crop Tree (or press C).',
      why: 'Marking your chosen Crop Trees first gives the thinning a clear framework before you decide which neighbours to remove.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'cropTreeCountAtLeast', params: Object.freeze({ min: 1 }) })]) }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
    }),
  ]),
});

export const S2_MIXED_SPECIES = Object.freeze({
  lessonId: 's2-02-mixed-species',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-2',
  stage: 2,
  extendTreatment: true,
  title: 'Lesson 2: Balancing Conifers & Broadleaves',
  chapterLabel: 'Scenario 2 · 2',
  starter: SCENARIO_TWO_STARTER,
  blurb: 'Weigh faster conifers (Sitka spruce and Scots pine) against slower broadleaves (sessile oak and European beech) and plan a selective release.',
  intro: 'At age 30, faster-growing Sitka spruce and Scots pine stand taller and wider on average than sessile oak and European beech, though individual trees overlap. Keeping a genuine mixed woodland means noticing where fast conifers crowd slower broadleaves, without losing the conifer timber that helps pay for each thinning visit.',
  completion: Object.freeze({
    title: 'Lesson 2 complete',
    note: 'You have compared conifer and broadleaf competition and staged a selective release. Next, check mixed-species timber sorting, contractor quotes and when to extend a treatment across racks.',
    nextLessonId: 's2-03-timber-quotes-extend',
    nextLabel: 'Start Lesson 3',
    pauseLabel: 'Keep managing this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 's2-species-pace',
      kind: 'read',
      title: 'Fast Conifers, Slower Broadleaves',
      prompt: 'Compare conifer and broadleaf pace on the slope.',
      note: 'Sitka spruce and Scots pine put on height and diameter faster on average than sessile oak and European beech. On the moister lower slope, vigorous spruce crowns can quickly overtop oak and beech pockets unless you give promising broadleaves crown space.\n\nUp on the drier west ridge, light-demanding Scots pine also needs overhead room to keep a healthy crown. You decide how much of the stand to favour for conifers and how much for broadleaves.',
      how: 'Click a Sitka spruce or Scots pine and then a sessile oak or European beech on the map. Compare their DBH, height, crown radius and ground elevation in the Tree panel.',
      why: 'A mixed woodland stays mixed only when thinning balances the faster growth of conifers against the slower pace of oak and beech.',
      showMe: Object.freeze({ pane: 'tree' }),
    }),
    Object.freeze({
      id: 's2-inspect-competitors',
      kind: 'action',
      title: 'Read Crown Competitors',
      prompt: 'Select a Crop Tree to inspect its rivals.',
      note: 'Select one of your marked Crop Trees — for example a sessile oak or European beech crowded by Sitka spruce, or a ridge Scots pine — and look at its numbered 1–5 competitors in the Tree panel.',
      how: 'Click a marked Crop Tree on the map (or mark one now with C) so the Tree panel lists its ranked 1–5 competitors and crowding score.',
      why: 'Looking at each Crop Tree\'s immediate crown rivals shows whether a fast conifer is pinching a slower broadleaf or another crop stem.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'competitionShownForCropTree' })]) }),
      showMe: Object.freeze({ pane: 'tree' }),
      explainId: 'hegyi-ci',
    }),
    Object.freeze({
      id: 's2-stage-release',
      kind: 'action',
      title: 'Stage a Selective Release',
      prompt: 'Mark two Crop Trees and queue a selective release.',
      note: 'Keep at least two Crop Trees across the hillside and queue a few crowding rivals to the Work Plan. Take only selective rivals around your chosen trees — never strip a rack bare.\n\nThere is no single right cut: choose whichever mix of conifer and broadleaf release fits the stand you want to build.',
      how: 'Mark at least two Crop Trees (C), tick one or two direct rivals (keys 1 to 5 or checkboxes) and click Add to Fell plan (or press Spacebar). Nothing is cut until you approve and execute.',
      why: 'Selective thinning releases the trees you want to keep while maintaining continuous canopy cover across the slope.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'cropTreeCountAtLeast', params: Object.freeze({ min: 2 }) }),
        Object.freeze({ id: 'pendingFellPresent' })]) }),
      whenPlanApproved: Object.freeze({
        prompt: 'Unlock the approved plan to stage a release.',
        note: 'Your Work Plan is already approved, so new draft marks are locked until you unlock it. Open Work Plan and click Edit plan (or Cancel approved plan) to return orders to draft, then keep at least two Crop Trees and stage a selective Fell order of your choice.',
        how: 'Open Work Plan, click Edit plan (or Cancel approved plan), mark at least two Crop Trees (C) if needed, and queue a rival or any living tree you choose to fell.',
      }),
      showMe: Object.freeze({ pane: 'tree', focusId: 'crop-button' }),
      explainId: 'crop-tree',
    }),
    Object.freeze({
      id: 's2-habitat-trade',
      kind: 'read',
      title: 'Habitat Trees & Deadwood',
      prompt: 'Check the Habitat lens and wildlife stems.',
      note: 'Switch to the Habitat lens to read deadwood records and sensitive ground. Designating a coarse, forked or cavity stem as a Habitat Tree protects it from felling and pruning while the mark stays on, and you can remove the mark later.\n\nStanding deadwood and natural old-age death are on in Scenario 2; standing snags appear only as trees die naturally over time, and the simulator records deadwood without assigning a biodiversity score.',
      how: 'Choose Habitat in the lens bar (or Shift + 4). Open Overlays → Show Habitat Candidates if you want to mark a defective tree with Designate as Habitat Tree (H).',
      why: 'Keeping a few ecological stems and fallen logs on the slope is a deliberate management choice alongside timber production.',
      showMe: Object.freeze({ lens: 'habitat' }),
    }),
  ]),
});

export const S2_TIMBER_QUOTES_EXTEND = Object.freeze({
  lessonId: 's2-03-timber-quotes-extend',
  schemaVersion: 1,
  availability: 'available',
  scenarioId: 'scenario-2',
  stage: 3,
  extendTreatment: true,
  title: 'Lesson 3: Timber Sorting, Quotes & Comparable Racks',
  chapterLabel: 'Scenario 2 · 3',
  starter: SCENARIO_TWO_STARTER,
  blurb: 'Sort mixed-species felled timber, read contractor quotes and the €2,500 minimum fee, extend a treatment only across comparable racks, and review results in History.',
  intro: 'In a working mixed forest, every thinning visit is also a real cost. Species sort into different timber grades, every felled stem can be sold, kept for your own use, or left as fallen deadwood, and extending a thinning across racks only makes sense where the racks share comparable ground and species.',
  completion: Object.freeze({
    title: 'Scenario 2 lessons complete',
    note: 'You have read the hillside ground, balanced conifers and broadleaves, weighed mixed-species contractor quotes and checked when racks are comparable. Keep managing this made-up hillside woodland for as many cycles as you like, or try Cut New Extraction Rack when your Work Plan is empty.',
    nextLessonId: null,
    nextLabel: '',
    pauseLabel: 'Keep managing this woodland',
  }),
  steps: Object.freeze([
    Object.freeze({
      id: 's2-timber-destinations',
      kind: 'read',
      title: 'Mixed-Species Timber Sorting',
      prompt: 'Inspect timber grades and the three destinations.',
      note: 'Switch to the Harvesting lens and compare a Sitka spruce, a Scots pine and a broadleaf in the Tree panel to see how the engine grades each species.\n\nIn a pending Work Plan, each felled stem can be set to Sell & Extract, Keep for Own Use, or Leave as Fallen Deadwood. Every stem shares the same contractor visit and the €2,500 minimum call-out fee — felling is never free, and choosing Keep or Fallen Deadwood gives up cash revenue for timber you keep or wood left on the slope.',
      how: 'Choose Harvesting in the lens bar (Shift + 3), click a tree to check its grade, then open the Work Plan tab and inspect the Sell, Keep and Deadwood buttons on each pending Fell row.',
      why: 'Sorting which stems go to roadside sale, own use or fallen deadwood lets you balance cash flow against domestic timber and deadwood.',
      showMe: Object.freeze({ pane: 'plan', lens: 'harvesting' }),
      explainId: 'felling-choices',
    }),
    Object.freeze({
      id: 's2-extend-comparable',
      kind: 'read',
      title: 'Extend Only Across Comparable Racks',
      prompt: 'Check rack differences in Extend Treatment.',
      note: 'Extend Treatment copies a thinning pattern from one rack to others, but on uneven ground racks are not alike. Here, Rack 1 carries the drier upper Scots pine ridge, while Racks 2 and 3 carry more of the moister lower slope with oak and beech.\n\nBefore accepting an Extend proposal, compare the racks and untick any rack whose ground or species mix does not match your source rack. Extend only across comparable racks, and mark contrasting racks by hand.',
      how: 'Open the Extend tab on the right-hand panel. Check the Source sample rack and read each target rack\'s card; untick any rack that does not match before deciding whether to apply.',
      why: 'Copying a ridge-pine cut blindly onto a moist oak-and-beech lower slope can strip the wrong species or open ground unevenly.',
      extendTreatment: true,
      showMe: Object.freeze({ pane: 'extend' }),
    }),
    Object.freeze({
      id: 's2-review-quote-approve',
      kind: 'action',
      title: 'Read the Contractor Quote & Approve',
      prompt: 'Check the quote and approve a Fell Work Plan.',
      note: 'Open the Work Plan, make sure it holds at least one Fell order of your choice, confirm each felled stem\'s destination and read the server\'s contractor quote: stem count, volume, contractor cost (and whether the €2,500 minimum call-out fee applies), estimated timber income, net cash and basal-area change.\n\nIf you started Lesson 3 directly with an empty plan, select any living tree you want to remove (or a Crop Tree\'s rival) and queue a Fell order first — the choice of tree is yours. There is no single right thinning cut; approve when the plan makes sense to you.',
      how: 'If no Fell order is queued yet, click any living non-Crop tree on the map and click Fell this tree (or select a Crop Tree, tick a rival and click Add to Fell plan). If your Work Plan is already approved without a Fell order, open Work Plan and click Edit plan (or Cancel approved plan) first. Then inspect Quote details, check destinations and click Approve.',
      why: 'Approving freezes the contractor quote for your felling visit before a single tree is cut, so you can judge whether the thinning serves both the stand and the budget.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'quoteShown' }),
        Object.freeze({ id: 'approvedFellPlanPresent' })]) }),
      whenPlanApproved: Object.freeze({
        prompt: 'Edit the approved plan to include a Fell order.',
        note: 'Your approved Work Plan has no Fell order in it yet (for example, it holds only pruning or clearing). A thinning quote and settlement need at least one tree marked to fell — the choice of tree is yours.',
        how: 'Open the Work Plan tab and click Edit plan (or Cancel approved plan) to unlock editing. Select any living non-Crop tree on the map and click Fell this tree (or queue a Crop Tree rival with Add to Fell plan), review the contractor quote and click Approve.',
      }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 's2-execute-and-settle',
      kind: 'action',
      title: 'Execute & Settle the Visit',
      prompt: 'Execute the approved Work Plan.',
      note: 'Execute carries out the approved thinning and settles the money: sold stems are credited, kept timber is added to Retained in the top bar, fallen deadwood stays on the slope, and the contractor is paid.',
      how: 'In the Work Plan tab, click Execute. Watch cash, retained timber and the stand update from the engine. (If you cancelled the approved plan or have no approved Fell order open, queue a Fell order on any living tree you choose, click Approve and then Execute.)',
      why: 'Separating Approve from Execute ensures work happens only when you choose it, and lets you watch the settled cash and stand change together.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'fellExecutedSinceBaseline' })]) }),
      baselineFrom: 's2-review-quote-approve',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 's2-advance-and-history',
      kind: 'action',
      title: 'Review Results in History',
      prompt: 'Advance at least one year and open History.',
      note: 'The quote was an estimate; History records what actually happened to cash, timber and the hillside stand. Advance one or more years after the thinning, then open History to inspect the thinning year and the stand\'s response.',
      how: 'Click Advance Year (or Skip to Review in More time choices when the Work Plan is empty) to move at least one year forward, then click History at the top right. (If History is already open, close it first, advance a year and open History again.)',
      why: 'Comparing settled outcomes with your original quote and watching how conifers and broadleaves respond over time is how you calibrate the next thinning.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK,
        Object.freeze({ id: 'yearAdvancedSinceBaseline' }),
        Object.freeze({ id: 'historyOpened' })]) }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
  ]),
});
