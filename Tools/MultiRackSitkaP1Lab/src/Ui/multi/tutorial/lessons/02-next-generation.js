// Chapter 2 lesson data: Bringing On the Next Generation (SPEC-multi-2d-tutorial-part1-v1 §5.1 schema, same shape as
// Chapter 1). Data only: this module imports nothing.
//
// The file keeps the registered 02-next-generation.js name because the UI server serves tutorial modules from an explicit
// route table (src/Ui/MultiRoutes.cs and SitkaP1.Ui.csproj embed each one by path). A brand-new lesson filename would not be
// served in the browser without changing those two C# files, which this lane is not allowed to touch. The chapter itself is
// the new "Bringing On the Next Generation" content; the lessonId names it.
//
// This chapter uses the player's CURRENT woodland and deliberately declares no `starter` recipe: starting Chapter 2 must
// never replace the woodland (or the Chapter 1 work) the player is already managing. It also declares no `simplify` flag,
// because the tutorial simplification CSS hides the Regeneration lens button and the Plant / Spot Clear tool buttons while
// they are not already active, and this chapter needs the player to switch lens and choose those tools themselves.
//
// Every `how` names only controls that exist at this base (Regeneration lens, Plant / Spot Clear tools, the Work Plan and
// Advance Year). The 8-year shelter is the engine's existing Phase 2 browse shelter; the optional spot clear is the
// existing ~1 m² selective ring that spares natural seedlings. The copy gives teaching guidance only: it never grades one
// planting spot as correct and never invents a forestry rule. Checks bind only to engine facts (checks.js). Steps with no
// engine check are reads, using the same Continue button as Chapter 1.
//
// PLAYTEST FIXES 20261207 (Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/): the owner's notes asked for
// this chapter to be tied explicitly to ongoing review-cycle thinning rather than reading as planting-only. Felling continues
// across cycles for two reasons — releasing Crop Trees and keeping enough light on the ground for young trees — and the chapter
// now says so, names the two species' different light needs (beech tolerates deeper shade; oak needs a brighter opening), and
// tells a player whose gap still reads as low light after Chapter 1's thinning that a few more crowns can be felled to brighten
// it before planting, instead of being stuck with the opening they have.
const PLANT_QUEUED_CHECK = Object.freeze({ id: 'broadleafPlantQueued' });
const PLANT_PLAN_DONE_CHECK = Object.freeze({ id: 'plantingCompletedSinceBaseline' });

export const LESSON = Object.freeze({
  lessonId: '02-bringing-on-next-generation',
  schemaVersion: 1,
  availability: 'available',
  title: 'Chapter 2: Bringing On the Next Generation',
  // UI Redesign Slice 2 (locked owner rule): Chapter 2 adds the Regeneration lens (taught by the regen-lens step) to Woodland and
  // Trees; Harvesting and Habitat stay hidden in Scenario 1. This limits lenses only; Plant and Spot Clear stay available.
  chapterLabel: 'Chapter 2',
  lenses: Object.freeze(['woodland', 'trees', 'regeneration']),
  blurb: 'Use the Regeneration lens to read light and undergrowth, plant Sessile oak or European beech with an optional tree shelter and spot clear, carry the Work Plan through approval and execution, then return after a review cycle to judge survival, browsing and growth.',
  intro: 'A woodland only keeps its cover if new trees establish beneath the old ones, and that is the other half of thinning: the trees you fell do not only release your Crop Trees, they also open light for the next generation. Thinning therefore continues across review cycles—each pass releases more Crop Trees and keeps enough light reaching the ground. In this chapter you will look for a bright enough opening, add oak or beech planting to the Work Plan, approve and execute it, and step forward a few years to judge how the young trees have fared. If a gap still reads as low light after Chapter 1\'s thinning, you are not stuck with it: fell a few more crowns around it first, then plant. Sessile oak and European beech are both offered here as 3-year-old nursery saplings about 0.6 m tall, and their light needs differ—beech tolerates deeper shade, while oak needs a brighter canopy opening. You decide the species, whether to add an 8-year shelter, and whether a small spot clear is worth it: there is no single right planting spot.',
  steps: Object.freeze([
    Object.freeze({
      id: 'regen-lens',
      kind: 'read',
      prompt: 'Switch to the Regeneration lens.',
      note: 'Lenses change what you see, not the woodland. The Regeneration lens shows ground light, undergrowth and natural seedlings, and it opens on safe Select Tree inspection. Your map position, selected tree and any Work Plan draft stay as they were.',
      how: 'Choose Regeneration in the lens bar at the foot of the map, or press 3. The lens starts on Select Tree inspection; nothing is planted until you choose the Plant tool yourself.',
      why: 'The next generation starts on the forest floor, and it is the thinning you have already done that decides how much light reaches it. Seeing light, bramble, bracken and existing seedlings together tells you where new trees have a reasonable chance.',
      spotlight: 'lens:regeneration',
      showMe: Object.freeze({ lens: 'regeneration' }),
      explainId: 'lenses-tools',
    }),
    Object.freeze({
      id: 'inspect-gap',
      kind: 'read',
      prompt: 'Inspect a bright opening on the forest floor.',
      note: 'To reach Moderate light on the forest floor, you usually need a true canopy gap. Start by thinning 2–4 adjacent crowns. A single isolated fell will often leave the ground shaded by neighbouring crowns. If the gap still reads as low light after thinning, mark a few more crowns around the gap and fell them first. Tip: If candidate rings clutter your view of the forest floor, open Overlays and turn off Show Crop Candidates to read ground brightness clearly.',
      how: 'Open Overlays in the lens bar and choose the Light Guide or Undergrowth overlay, then choose Inspect Cell in the tools rail on the left and click a patch of ground. The panel shows the simulated light index, bramble and bracken cover, browse pressure and any natural seedlings already there. If it reads Low or Very shaded, leave Inspect Cell, select the trees crowding that patch and queue them to fell: light rises once those crowns are down and the work is executed.',
      why: 'Planting into deep shade or heavy competition wastes nursery stock. Reading the ground first is cheaper than finding out years later that a sapling never had a chance, and a few more felled crowns are usually cheaper than a failed planting.',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-cell' }),
      explainId: 'modelled-light',
    }),
    Object.freeze({
      id: 'choose-planting',
      kind: 'action',
      prompt: 'Plan oak or beech planting in a suitable spot.',
      note: 'Choose the Plant tool, pick Sessile oak or European beech, and decide whether to add an 8-year tree shelter and an optional ~1 m² spot clear. Match the species to the simulated 0.0–1.0 Light Index. Shade-tolerant European beech tolerates deeper shade and can establish and thrive in Low to Moderate light. Use roughly 0.20–0.40 as a guide. Light-demanding Sessile oak needs a brighter canopy opening with Moderate to Bright light. Look for roughly 0.40–0.60 or higher. These are planting guides. The simulator does not enforce these ranges as species thresholds. Add the order to the Work Plan; nothing in the woodland changes yet. Without nearby parent oak or beech, neither species will appear here naturally, so planting is the way to bring them in.',
      how: 'In the Regeneration lens choose Plant in the tools rail on the left, then click a planting point on the map. Pick Sessile oak for the brighter opening or European beech where it is a little shadier, tick Add 8-year shelter for deer protection and/or Spot-clear ~1 m² if you want the ground weeded around the point, then click Queue to Work Plan. The spot clear spares natural seedlings; a planted sapling is drawn as its own marker. There is no single right spot: a bright gap away from heavy bramble is a reasonable start.',
      why: 'An 8-year shelter protects a young broadleaf from deer browsing while it is small, and a spot clear reduces competition from bramble and bracken without killing nearby natural seedlings. Both are choices with a cost, so decide what this spot needs.',
      check: PLANT_QUEUED_CHECK,
      spotlight: 'lens:regeneration',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-plant' }),
    }),
    Object.freeze({
      id: 'review-plant-plan',
      kind: 'action',
      prompt: 'Review your Work Plan, approve, and execute.',
      note: 'Open the Work Plan and check the planting line, any shelter or spot-clear lines, and the quote. Approve it, then Execute. Only Execute creates the sapling, installs the shelter and clears the spot; until then the woodland is unchanged.',
      how: 'Open the Work Plan tab, read the quote, and expand Pending Tree Orders to check the planting and any extras. Click Approve, then click Execute and confirm. Watch for the new sapling and any shelter on the map once the work is carried out.',
      why: 'Planning, approval and execution are separate so you can check the cost and the weight of the work before committing. The same gate applies to planting as to felling.',
      check: PLANT_PLAN_DONE_CHECK,
      baselineFrom: 'choose-planting',
      progress: Object.freeze({ kind: 'plantExecution' }),
      spotlight: 'workplan',
      showMe: Object.freeze({ pane: 'plan' }),
      explainId: 'work-plan-gate',
    }),
    Object.freeze({
      id: 'advance-regen',
      kind: 'action',
      prompt: 'Advance a review cycle to let young trees establish.',
      note: 'Young broadleaves respond over years, not days. Step forward about 4 to 5 years with the existing time controls so the planted saplings can establish, any shelter can take effect, and natural seedlings can respond to the extra light.',
      how: 'Click Advance Year (the butter button at the top right) once for each year until you reach the review year. Skip to Review is also in the arrow menu beside Advance Year.',
      why: 'A review cycle shows whether the young trees survived, grew and stayed protected. Checking too soon tells you very little; waiting too long lets competition close over them.',
      check: Object.freeze({ id: 'yearReachedReviewTarget' }),
      showMe: Object.freeze({ focusId: 'advance' }),
    }),
    Object.freeze({
      id: 'inspect-young-trees',
      kind: 'read',
      prompt: 'Return and inspect your planted trees and seedlings.',
      note: 'Select your planted sapling on the map and read its species, height, age, browse record and shelter state. Then look around it: is the shelter still active, has bramble or bracken grown back, and are natural seedlings present? Broadleaves establish slowly under spruce, and unprotected saplings can be heavily browsed by deer. Advancing time allowed your saplings to take root, but a review cycle belongs to the whole woodland. In practice, this is when a forester checks whether overstorey Crop Trees have closed their crowns and need another light release to keep both their timber growing and light feeding the young broadleaves below.',
      how: 'Choose Select Tree in the tools rail and click the sapling to open its panel. Check whether the shelter is active or expired and when it was last browsed. Use Inspect Cell nearby to read light, bramble and bracken. Compare a sheltered tree with an unprotected one if you planted both. To inspect a planting that died or became an adult, select its record under Planted saplings in the tree list. Then switch briefly to the Trees lens and inspect an original Crop Tree’s crown. Look at how closely neighbouring crowns press against it and consider whether another release is due.',
      why: 'Survival is not the same as success. A sapling can be alive but repeatedly browsed, or alive but losing the race with undergrowth. Looking honestly at both tells you whether to weed, shelter, plant again—or thin again to let more light in.',
      showMe: Object.freeze({ lens: 'regeneration', focusId: 'mode-tree' }),
    }),
    Object.freeze({
      id: 'chapter2-complete',
      kind: 'read',
      prompt: 'Continue managing or try another chapter.',
      note: 'You have planned, planted and reviewed a new generation. The species, the shelter and the spot clear were your choices, and there was no single right answer. Keep thinning on your review cycle: each pass releases your Crop Trees and keeps enough light reaching these young trees. Continue managing this woodland, or open the Learn list to choose another chapter.',
      how: 'Choose Continue to finish this chapter and keep managing the woodland, or pick another chapter from the lessons list (Learn, top right).',
      why: 'Continuous-cover forestry is a repeated cycle: observe, decide, carry out the work, then come back and judge the result. Thinning and regeneration are two halves of that cycle—felling across successive cycles both releases your best trees and opens the light the next generation needs.',
    }),
  ]),
});
