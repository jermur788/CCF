// Chapter 3 lesson data: Timber, Costs & Woodland Habitat (same lesson schema as Chapters 1 and 2). Data only: this module
// imports nothing.
//
// The file keeps the registered 03-timber-habitat.js name because the UI server serves tutorial modules from an explicit
// route table (src/Ui/MultiRoutes.cs and SitkaP1.Ui.csproj embed each one by path); a new filename would not be served.
//
// Owner decisions for this chapter (Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/):
// - Steps 1–3 are reads with no check. No existing engine check reads the active lens, a Fell order's destination or a
//   Habitat Tree, and checks.js is outside this lane, so those steps advance with Continue like Chapter 1's read steps.
//   Steps 4–6 bind only to engine facts already in checks.js.
// - The chapter declares Chapter 1's exact starter recipe (Money on), so it can be started on its own. Starting it from the
//   Learn list does not create a woodland by itself: if the open woodland is not the starter, the runner offers a "Create the
//   starter woodland" button (and asks before discarding unsaved progress); a woodland that already matches the starter
//   recipe is reused as it stands, so its year and cash may differ from the opening values.
// - Step 6 completes on "time has moved past the year the thinning was planned in" (yearAdvancedSinceBaseline against the
//   propose-release baseline), not on the engine's review target. The engine's suggested review year moves when the fell is
//   executed (a probe saw it move from Year 29 to Year 32), so a target captured before the work could stall the step or
//   credit the wrong year. The copy still points the player at the review year the Advance Year menu shows.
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
  availability: 'available',
  title: 'Chapter 3: Timber, Costs & Woodland Habitat',
  chapterLabel: 'Chapter 3',
  // Harvesting and Habitat are this chapter's new lenses; Regeneration stays visible for continuity with Chapter 2. No
  // `simplify` flag: this chapter asks the player to use the full Work Plan and both new lenses.
  lenses: Object.freeze(['woodland', 'trees', 'regeneration', 'harvesting', 'habitat']),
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
      note: 'Continuous-cover forestry earns income from periodic thinnings while keeping the growing trees—your capital—on site. Before planning any work, read the top bar: your cash, your landowner hours and how dense the stand is. A newly created starter woodland opens with the game\'s default €12,000 of cash and 40 landowner hours a year; if you are reusing a starter woodland you have already worked in, your cash may be different, so read the figure that is actually there. Felling trees of this size is contractor work, not a job for the landowner, and every felling Work Plan you execute carries the contractor\'s €2,500 minimum job fee.',
      how: 'If the panel offers Create the starter woodland, click it first (the game asks before discarding unsaved work). Look at the top bar for cash and landowner hours, and at the stand numbers beside them. Then open the Work Plan tab (top right): with nothing marked yet it is empty, but this is where the contractor quote will appear once you choose trees to fell.',
      why: 'Knowing your budget before you mark a single tree keeps the thinning honest. Landowner hours pay for jobs you can do yourself; felling is always paid for in cash, and a small cut can cost more than the timber it brings in.',
      showMe: Object.freeze({ pane: 'plan' }),
    }),
    Object.freeze({
      id: 'three-destinations',
      kind: 'read',
      title: 'Three Ways to Use Felled Timber',
      prompt: 'Read the three destinations for a felled stem.',
      note: 'Not every felled stem leaves on a lorry. Each tree in the Work Plan can be set to one of three destinations. Sell & Extract sells the timber at the price book, with extraction included in the contractor job. Keep for Own Use keeps the engine-graded timber for yourself: it brings no cash. Leave as Deadwood earns nothing and keeps no timber; the stem stays in the woodland as fallen deadwood. Whichever you choose, every stem is felled by the same grouped contractor job at the same rate and under the same €2,500 minimum—felling is never free. The game does not rate a felled stem for its wildlife value.',
      how: 'This step is a read: your Work Plan is still empty, so there is no Fell row to change yet. Choose Harvesting in the lens bar (or press 4), select a tree and look at its timber in the Tree panel. The destination buttons live on each Fell row in the Work Plan tab, shown compactly as Sell, Keep and Deadwood (the full names are read out by a screen reader and appear as tooltips). A new Fell order starts on Sell & Extract. You will queue real Fell rows and set their destinations in step 4.',
      why: 'The destination changes what the thinning earns, not what it costs. Selling contributes towards the visit; keeping timber or leaving deadwood gives up that income for your own use or for the woodland, so decide which stems are worth more where they lie.',
      showMe: Object.freeze({ pane: 'plan', lens: 'harvesting' }),
    }),
    Object.freeze({
      id: 'habitat-and-deadwood',
      kind: 'read',
      title: 'Ecological Value & Standing Snags',
      prompt: 'Switch to Habitat and identify an ecological stem.',
      note: 'Dead and dying wood supports insects, fungi and nesting birds. While a tree is designated as a Habitat Tree, the game refuses to fell or prune that stem; you can remove the designation later. A Habitat Tree cannot also be a Crop Tree. The game does not automatically protect the trees around it: release is planned around Crop Trees, so a forester decides deliberately which neighbours of a Habitat Tree to leave. You have a range of options: designate a poor-form stem as a Habitat Tree, or set a small competitor in the Work Plan to Leave as Deadwood. This starter woodland may show little or no deadwood yet. The game records deadwood but does not score biodiversity, so the choice is yours to weigh.',
      how: 'Choose Habitat in the lens bar (or press 5) and look over the stand. Open Overlays and turn on Show Habitat Candidates to find coarse, forked or damaged stems, then select one and read its stem form in the Tree panel. Designate as Habitat Tree is in the Tree panel if you decide to keep it, and the same button becomes Remove Habitat Designation once it is marked.',
      why: 'Keeping some poor timber trees and some deadwood is a deliberate trade: you give up that wood\'s value in exchange for structure and shelter in the woodland. Choosing those stems on purpose is better than leaving it to chance.',
      showMe: Object.freeze({ lens: 'habitat' }),
    }),
    Object.freeze({
      id: 'propose-release',
      kind: 'action',
      title: 'Balancing Timber Income & Contractor Fees',
      prompt: 'Mark a thinning that covers contractor costs.',
      note: 'A handful of stems will rarely clear the €2,500 minimum, so a tiny thinning loses money. Group the work into one worthwhile visit: mark 3–5 Crop Trees, add their 1–2 direct crown competitors each to the Work Plan, and keep the commercial volume on Sell & Extract so the timber contributes towards the visit.',
      how: 'Select a strong tree and choose Retain as Crop Tree, then press 1 to 5 to tick its strongest rivals (or tick their boxes in the Tree tab) and click Add to Fell plan. Repeat for at least three Crop Trees. Now open the Work Plan tab: each Fell row has its destination buttons (Sell, Keep, Deadwood). Inspect one row, and switch a small, poor stem to Deadwood or Keep if you want to; leave the rest on Sell.',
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
      note: 'Open the Work Plan and read the quote as a whole: the number of stems, the timber volume, the contractor fee, the estimated income, the net cash and the basal-area reduction. In this chapter, aim to keep the reduction within about 15–20%—that is teaching guidance for a steady thinning, not a rule the game enforces. When the numbers make sense to you, approve the plan.',
      how: 'Open the Work Plan tab (top right). Read the quote, check each Fell row\'s destination, and look at the projected basal-area reduction. If the net cash looks poor, add or remove trees or change destinations first. Then click Approve.',
      why: 'Approving freezes the quote, so this is the moment to check that the visit is worth paying for and that the cut is not too heavy for the stand. Changing the plan is easy now and impossible once the work is done.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'quoteShown' }), Object.freeze({ id: 'planApproved' })]) }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'execute-and-review',
      kind: 'action',
      title: 'Financial Settlement & Stand Response',
      prompt: 'Execute, advance to the review year, open History.',
      note: 'Execute the approved plan to carry out the thinning and settle the money: the timber is sold or kept, deadwood is left on site, and the contractor is paid. Then advance to the review year and open History to read the financial record and how the stand has responded.',
      how: 'In the Work Plan, click Execute and confirm. Watch cash and basal area change in the top bar. Open the Advance Year menu (top right): it names the review year after the thinning ("Skip to Review · Year …"). Advance to that year, then click History and read the year of the thinning and the years after it.',
      why: 'The quote was an estimate; History shows what actually happened. Reading the money and the stand together tells you whether this thinning paid its way and whether the trees you kept are using the space.',
      check: Object.freeze({ all: Object.freeze([STARTER_CHECK, Object.freeze({ id: 'fellExecutedSinceBaseline' }),
        Object.freeze({ id: 'yearAdvancedSinceBaseline' }), Object.freeze({ id: 'historyOpened' })]) }),
      // Both the execution evidence and the year compare against the pre-work state captured at propose-release. The year
      // check only requires time to have moved past that year; see the header note on why the engine target is not used.
      baselineFrom: 'propose-release',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
  ]),
});
