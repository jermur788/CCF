// The same starter remains in use for all four stages. Lesson rules only read engine results.
export const STARTER = Object.freeze({
  widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: false, siteMoisture: 'NeutralLegacy',
  jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
});

const pocket = { CropTree: 3, HabitatTree: 1, PendingFell: 1 };
export const POCKET_OBJECTIVE = Object.freeze({ id: 's1-pocket', title: 'Rack 1 objectives · Keep 3 Crop Trees, protect 1 Habitat Tree and mark 1 rival to fell. Try R1-99 and R1-122.', targets: pocket, completeAt: pocket });
export const WALK_OBJECTIVE = Object.freeze({ id: 's1-replicate', title: 'Finish the second half of Rack 1. Leave a tree alone if its crown has room. There is no set number of groups.', targets: { CropTree: 1, PendingFell: 1 } });

export function read(id, prompt, how, why, options = {}) {
  return Object.freeze({ id, kind: 'read', prompt, how, why, ...options });
}

export function action(id, check, prompt, how, why, options = {}) {
  const tests = check ? [{ id: 'woodlandIsStarter' }, check] : [{ id: 'woodlandIsStarter' }];
  return read(id, prompt, how, why, { kind: 'action', check: { all: tests }, ...options });
}

export function visit(id, stage, rack, prompt, how, why, mapPrompt, mapHow, options = {}) {
  return read(id, prompt, how, why, { visit: stage, walkRack: rack, spotlight: 'walk',
    overhead: { prompt: mapPrompt, how: mapHow, spotlight: null }, ...options });
}

export function decision(id, baselineFrom) {
  return action(id, { id: 'cycleExecuted' }, 'Carry out your plan or leave the woodland to grow.',
    'Review both racks in Work Plan. Choose Approve and Execute for work you want. With an empty plan, choose No work needed this time.',
    'If the crown has room to grow, you can leave its neighbours in place.', { decision: true, baselineFrom });
}

const keys = 'Open Overlays and choose Show Crop Candidates. Tab visits suggestions in this rack. With none showing, it visits marked Crop Trees. Shift+Tab goes back. C keeps a tree. Use 1–5 to tick rivals and Spacebar to add just those ticks.';
const checkHalf = 'Look for roughly 5–7 m between Crop Trees. Is your Habitat Tree still protected? In Work Plan, check Basal area before → after. It covers both racks. About 15–20% removal is a guide for the full first thinning.';
const spread = 'Aim for roughly 5–7 m between Crop Trees at first thinning. At maturity the guide is about 10–12 m. Let the trees and site guide you.';
const half = which => ({
  confirmWhenReady: true, confirmLabel: 'I’ve finished the ' + which + ' half',
  confirmReadyNote: 'You can leave suggestions unused.', confirmNoneNote: 'Leave this group alone if it has enough room.',
  progress: { kind: 'rackHalf', params: { half: which } }, cropRackOnly: 1, baselineFrom: 'crop',
});
const extend = 'Open the Extend tab. Use Rack 1 as the source and tick Rack 2 as the target. Check the preview, then choose Apply Marks & Stage Removals.';
const whenExtend = {
  rack2Left: { how: 'Include Rack 2 in the preview and check the proposed changes.' },
  otherSource: { how: 'Select Rack 1 as the source and Rack 2 as the target.' },
  nothing: { how: 'Extend suggests no removals for Rack 2. Check the crowns yourself and choose rivals only where a tree needs room.' },
};
const first = { cropRackOnly: 1, baselineFrom: 'crop' };
const base = { schemaVersion: 1, availability: 'available', scenarioId: 'scenario-1', starter: STARTER, lenses: ['woodland'] };

export const LESSON = Object.freeze({
  ...base, openingTargets: POCKET_OBJECTIVE.targets, lessonId: '01-reading-releasing', stage: 1, title: 'Stage 1 · First Thinning', chapterLabel: 'Stage 1',
  blurb: 'Year 0 to 4. Choose Crop Trees, protect habitat and plan a first thinning across two racks.',
  simplify: { chapter: 1 }, tracksRackReleases: true,
  completion: { title: 'Stage 1 complete', note: 'Return to your Crop Trees and see how their crowns responded.',
    nextLessonId: 's1-02-second-thinning', nextLabel: 'Start Stage 2', pauseLabel: 'Pause this lesson' },
  steps: [
    visit('look-around', 'pocket', 1, 'Take a moment to look up into the crowns in Rack 1.',
      'Choose Walk This Rack in 3D. Look for a strong tree and a neighbour that crowds its crown. Return to the Stand Map when ready.',
      'The shape of the trunk gives clues to timber quality. The crown shows how much room the tree has.',
      'Welcome to the Stand Map.',
      'These two racks are your stand. Start in Rack 1. Overhead (O) shows where crowns meet. Click a tree to see its details in the Tree panel.'),
    action('crop', { id: 'rackOneCrops', params: { min: 1 } }, 'Find R1-99. Look up the straight trunk to its crown.',
      'Select R1-99 and press C to keep it as a Crop Tree. You can also choose another promising tree in Rack 1.',
      'A Crop Tree is one you choose to grow on for timber. Nothing is cut yet.',
      { cropRackOnly: 1, capturesThen: true, captureThenRack: 1, exampleTree: { rack: 1, label: 'R1-99', button: 'Find R1-99' } }),
    action('mark', { id: 'rack1CropsQueued', params: { min: 1 } }, 'Which crowns crowd your Crop Tree?',
      'Select the marked tree. Tick one rival in the Tree panel, or two if needed. Choose Add to Fell Plan.',
      'Removing a competing neighbour to give the crown room is called releasing it. You decide which side needs space.', { ...first, iconKey: 'release' }),
    action('habitat', { id: 'rackHasHabitat', params: { rack: 1 } }, 'Look at the branches of R1-122. Keep a tree for wildlife.',
      'Select R1-122 or another suitable tree and press H. On the map a dashed green ring suggests a tree. The unbroken double ring shows your choice.',
      'Heavy branches and unusual features can provide shelter.', { ...first, iconKey: 'habitat', habitatExample: 'R1-122',
        exampleTree: { rack: 1, label: 'R1-122', button: 'Find R1-122' } }),
    action('solo-one', { id: 'rackOneCrops', params: { min: 2 } }, 'Choose a Crop Tree of your own.',
      'In Overlays, turn on Show Crop Candidates. Look for a strong crown and a straight trunk. Select it and press C.', spread, first),
    action('solo-two', { id: 'rackOneCrops', params: { min: 3 } }, 'Keep one more Crop Tree. Does it need room?',
      'Select a tree and press C. Compare the rivals. Tick any you would remove, or move on if there’s room already.',
      null, first),
    read('marks-above', 'Find your marks on the Stand Map.', 'Choose Overhead (O). Double gold rings show Crop Trees and double green rings show Habitat Trees. Dashed amber rings show pending work. Click any marked tree to take a closer look.'),
    read('competitor-icons', 'Read Competitors for Fell in the Tree panel.',
      'Shields flag candidates and marked trees.', null, {
        guide: { pane: 'tree', focusId: 'competition-content' },
        iconRows: [
          { keys: ['straight', 'sweep'], text: 'Stem form · Straight or slightly bent.' },
          { keys: ['upper', 'level', 'below'], text: 'Crown height · Up means taller, down means shorter. A circle means within a metre in height.' },
          { keys: ['Crop', 'Habitat'], text: 'Gold for Crop, green for Habitat.' },
        ],
      }),
    action('rack1-framework', null, 'Finish the first half of Rack 1. Leave the shaded half for later.', keys, spread, half('first')),
    action('walk-mark', null, 'You’ve finished the first half of Rack 1.',
      "Return to the 3D woodland to finish marking the second half of Rack 1. After that, you'll use the Extend tool to carry your Rack 1 treatment straight over to Rack 2.",
      null,
      { ...half('second'), visit: 'replicate', walkRack: 1, secondHalfAfterWalk: true, spotlight: 'walk',
        mapInsteadLabel: 'Work on the Stand Map', overhead: { prompt: 'Review the second half of Rack 1 on the Stand Map.', note: checkHalf, how: keys, spotlight: null },
        afterWalk: { prompt: 'Check the second half of Rack 1.', how: checkHalf, spotlight: null } }),
    read('rack-overview', 'Compare the two racks.', 'Open the Rack tab. Compare living trees, trunk size and basal area side by side. Look at the Crop and Habitat marks you made in Rack 1. Use the mini-map to switch racks.'),
    action('rack2-habitat', { id: 'rackHasHabitat', params: { rack: 2 } }, 'Protect one or more Habitat Trees in Rack 2.',
      'Select Rack 2 on the map. In Overlays, choose Show Habitat Candidates. Select a tree and use H to keep it for wildlife.',
      null, { spotlight: 'overlays' }),
    action('rack2-thinning', { id: 'rack2FellsQueued' }, 'Plan the thinning in Rack 2.',
      'Extend Treatment uses your Rack 1 marks to suggest trees to keep and fell in Rack 2. On larger stands, this saves you marking each rack from scratch. ' + extend,
      'Look for crowns that already have room in Rack 2. You can leave their neighbours in place.', { extendTreatment: true, whenExtend, baselineFrom: 'crop',
        whenNoSample: { how: 'There’s no Rack 1 sample to extend. Check your Crop Trees and add a rival where a crown needs more room.' } }),
    action('thinning-execute', { id: 'firstThinningDone' }, 'Review the Work Plan for both racks.',
      'Open Work Plan (Shift+R). Check the effect on the stand and remove unwanted orders. Choose Approve to lock the plan, then Execute to carry it out.',
      'Pruning removes branches. Felling removes the whole tree.',
      { extendTreatment: true, baselineFrom: 'crop', progress: { kind: 'planExecution', params: { guardrail: 20 } } }),
    action('advance1', { id: 'yearAtLeast', params: { year: 4 } }, 'Let the woodland grow to Year 4.',
      'Beside Advance Year, open More time choices. Choose Skip to Review for Year 4 and confirm, or advance one year at a time.',
      null, { time: true }),
  ],
});

export const STAGE_2 = Object.freeze({
  ...base, lessonId: 's1-02-second-thinning', stage: 2, title: 'Stage 2 · Follow-Up Thinning', chapterLabel: 'Stage 2',
  blurb: 'Year 4 to 8. Revisit your Crop Trees and decide where another release would help.',
  thenNowFrom: LESSON.lessonId, extendTreatment: true,
  completion: { title: 'Stage 2 complete', note: 'Look beneath the canopy for the next generation.',
    nextLessonId: '02-bringing-on-next-generation', nextLabel: 'Start Stage 3', pauseLabel: 'Pause this lesson' },
  steps: [
    // Compare first, then look at the same trees in 3D, then come back to the map for Rack 1 and Rack 2.
    read('review', 'Compare a Crop Tree in Then vs. Now.', 'Select an earlier Crop Tree on the Stand Map. Results compares its diameter and crown radius for the two years. With candidate rings off, Tab visits the next marked tree. To find Results again, open More.',
      'A stand average can hide what happened to a particular crown.'),
    visit('follow-up', 'follow-up', 1, 'Walk Rack 1 again. Which crowns have grown into the space?',
      'Choose Walk Rack 1 in 3D. Leave a tree alone if its crown has room. Where it is crowded, choose one or two rivals. Keep at most one new tree in a genuine gap.',
      'A crown that needed help four years ago may have enough light now.',
      'Revisit the marked Crop Trees in Rack 1.', 'Use Overhead (O) and click a tree. If a tool is on, press Esc to switch it off. Turn off candidate rings to Tab through your Crop Trees. Check rivals in the Tree panel. Leave a tree alone if its crown has room. Otherwise choose one or two rivals. Keep at most one new tree in a suggested gap.'),
    read('rack1-check', 'Check Rack 1 on the Stand Map.', 'Look over your Rack 1 marks before you copy them. Dashed amber rings show trees marked for Fell. Select a tree to change its mark. If the crowns have room, leave Rack 1 as it is.',
      null),
    read('wave2', 'How much of this treatment belongs in Rack 2?', extend, null,
      { whenNoSample: { how: 'There’s no new Rack 1 sample to extend. Check Rack 2 yourself. Leave uncrowded groups alone.' }, whenExtend }),
    read('stand-scan', 'Scan both racks from above. Does anything stand out?', 'Check protected trees, crowded patches and larger openings. Review any draft in Work Plan.',
      null),
    decision('execute', 'follow-up'),
    action('advance2', { id: 'yearAtLeast', params: { year: 8 } }, 'Come back at Year 8.', 'Choose Skip to Review for Year 8 or advance one year at a time.',
      null, { time: true, decisionId: 'execute' }),
  ],
});
