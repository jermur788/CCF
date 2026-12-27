// The same starter remains in use for all four stages. Lesson rules only read engine results.
export const STARTER = Object.freeze({
  widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: false, siteMoisture: 'NeutralLegacy',
  jayAcornDispersal: false, stormModel: 0, standingDeadwood: false,
});

const pocket = { CropTree: 3, HabitatTree: 1, PendingFell: 1 };
export const POCKET_OBJECTIVE = Object.freeze({ id: 's1-pocket', title: 'Find R1-99, choose a rival and protect R1-122. Keep two more Crop Trees.', targets: pocket, completeAt: pocket });
export const WALK_OBJECTIVE = Object.freeze({ id: 's1-replicate', title: 'Review the second half of Rack 1. Leave groups alone where there is room.', targets: { CropTree: 1, PendingFell: 1 } });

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
    'A crown with enough room can wait. You decide when to intervene.', { decision: true, baselineFrom });
}

const keys = 'Open Overlays and choose Show Crop Candidates. On the map, Tab visits suggestions, or marked Crop Trees when one is selected. Shift+Tab goes back. C keeps a tree. Use 1–5 to tick rivals and Spacebar to add just those ticks.';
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
  nothing: { how: 'There are no usable proposals. Inspect Rack 2 yourself and choose removals only where crowns need room.' },
};
const first = { cropRackOnly: 1, baselineFrom: 'crop' };
const base = { schemaVersion: 1, availability: 'available', scenarioId: 'scenario-1', starter: STARTER, lenses: ['woodland'] };

export const LESSON = Object.freeze({
  ...base, lessonId: '01-reading-releasing', stage: 1, title: 'Stage 1 · First Thinning', chapterLabel: 'Stage 1',
  blurb: 'Year 0 to 4. Choose Crop Trees, protect habitat and plan a first thinning across two racks.',
  simplify: { chapter: 1 }, tracksRackReleases: true,
  completion: { title: 'Stage 1 complete', note: 'Return to your Crop Trees and see how their crowns responded.',
    nextLessonId: 's1-02-second-thinning', nextLabel: 'Start Stage 2', pauseLabel: 'Explore this woodland' },
  steps: [
    visit('look-around', 'pocket', 1, 'Take a moment to look up into the crowns in Rack 1.',
      'Choose Walk This Rack in 3D. Move with WASD. Find R1-99 and use F for the Field Lens. Return to Woodland Map when ready.',
      'The stem tells you about timber quality. The crown shows how much room the tree has.',
      'You’re taking over two racks of Sitka spruce. Start in Rack 1.',
      'Use Overhead (O) to see where crowns meet. Use Select Tree to read a stem in the Tree panel. Choose some to grow on and keep others for wildlife.'),
    action('crop', { id: 'rackOneCrops', params: { min: 1 } }, 'Find R1-99. Look at its straight stem and upper crown.',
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
      'In Overlays, turn on Show Crop Candidates. Look for a strong crown and a promising stem. Select it and press C.', spread, first),
    action('solo-two', { id: 'rackOneCrops', params: { min: 3 } }, 'Keep one more Crop Tree. Does it need room?',
      'Select a tree and press C. Compare the rivals. Tick any you would remove, or move on if there’s room already.',
      'An amber suggestion is a place to look. You can prefer a different tree.', first),
    read('marks-above', 'Find your marks from above.', 'Use Overhead (O) if you like. Select a marked tree to see its crown and rivals.',
      'The plan is still a draft. You can change it before approval.'),
    action('rack1-framework', null, 'Finish the first half of Rack 1. Leave the shaded half for later.', keys, spread, half('first')),
    action('walk-mark', null, 'Walk the other half of Rack 1. Decide what to keep or leave alone.',
      'Choose Walk This Rack in 3D. Use T for the Field Tablet, WASD to move and F for the Field Lens. Use E to inspect. Choose C, H or X and left-click to mark. Esc lowers the tablet.',
      'Check both halves to avoid leaving a large gap or doing too much in one place.',
      { ...half('second'), visit: 'replicate', walkRack: 1, secondHalfAfterWalk: true, spotlight: 'walk',
        mapInsteadLabel: 'Work on the Woodland Map', overhead: { prompt: 'Review the second half of Rack 1 on the Woodland Map.', how: keys, spotlight: null },
        afterWalk: { prompt: 'Are you happy with the second half?', how: 'Look across Rack 1. Change any marks you wish, then finish the second half.', spotlight: null } }),
    read('rack-overview', 'Compare the two racks.', 'Open the Rack tab at the top right. Select Rack 1 or Rack 2, or press Q / E to switch. Compare the number of living trees and how many you’ve marked for timber or habitat.'),
    action('rack2-habitat', { id: 'rackHasHabitat', params: { rack: 2 } }, 'Protect one or more Habitat Trees in Rack 2.',
      'Select Rack 2 on the map. In Overlays, choose Show Habitat Candidates. Select a tree and use H to keep it for wildlife.',
      'Protecting it first keeps it in view when you judge the proposal.', { spotlight: 'overlays' }),
    action('rack2-thinning', { id: 'rack2FellsQueued' }, 'Use Rack 1 as a starting point for Rack 2.', extend,
      'Conditions can differ between racks. Adjust your draft to suit what you see.', { extendTreatment: true, whenExtend, baselineFrom: 'crop',
        whenNoSample: { how: 'There’s no Rack 1 sample to extend. Check your Crop Trees and add a rival where a crown needs more room.' } }),
    action('thinning-execute', { id: 'firstThinningDone' }, 'Review the Work Plan for both racks.',
      'Open Work Plan (Shift+R). Check the effect on the stand and remove unwanted orders. Choose Approve to lock the plan, then Execute to carry it out.',
      'Approval covers the whole plan. Pruning removes branches. A Fell order removes a tree. Nothing is cut until you execute.',
      { extendTreatment: true, baselineFrom: 'crop', progress: { kind: 'planExecution', params: { guardrail: 20 } } }),
    visit('rack2-walk', 'after-thinning', 2, 'Find a stump in Rack 2 and look up. Which crowns have more space?',
      'Select Rack 2 and choose Walk This Rack in 3D. This visit is for looking only. Return to Woodland Map when ready.',
      'From beneath the canopy you can see the opening your choices made.', 'Look for the opening in Rack 2.',
      'Select Rack 2 and use Overhead (O). Find a stump and compare the crowns around it.'),
    action('advance1', { id: 'yearAtLeast', params: { year: 4 } }, 'Let the woodland grow to Year 4.',
      'Beside Advance Year, open More time choices. Choose Skip to Review for Year 4 and confirm, or advance one year at a time.',
      'Trees need time to respond. You’ll come back to these crowns.', { time: true }),
  ],
});

export const STAGE_2 = Object.freeze({
  ...base, lessonId: 's1-02-second-thinning', stage: 2, title: 'Stage 2 · Follow-Up Thinning', chapterLabel: 'Stage 2',
  blurb: 'Year 4 to 8. Revisit your Crop Trees and decide where another release would help.',
  thenNowFrom: LESSON.lessonId, extendTreatment: true,
  completion: { title: 'Stage 2 complete', note: 'Look beneath the canopy for the next generation.',
    nextLessonId: '02-bringing-on-next-generation', nextLabel: 'Start Stage 3', pauseLabel: 'Explore this woodland' },
  steps: [
    visit('follow-up', 'follow-up', 1, 'Walk Rack 1 again. Which crowns have grown into the space?',
      'Choose Walk This Rack in 3D. Use T to find earlier marks. Face a blue Crop Tree nearby and press F. Use E to inspect. Leave a free crown alone. For a crowded one, choose one or two rivals with X and left-click. Keep at most one new tree in a genuine gap.',
      'A crown that needed help four years ago may have enough light now.',
      'Revisit the marked Crop Trees in Rack 1.', 'Use Overhead and Select Tree. Tab through your marked trees. Check rivals in the Tree panel. Leave free crowns alone or choose one or two rivals. Keep at most one new tree in a suggested gap.'),
    read('review', 'Compare a Crop Tree in Then vs. Now.', 'Select an earlier Crop Tree. Compare diameter and crown radius for the two years. Tab visits the next marked tree.',
      'A stand average can hide what happened to a particular crown.'),
    read('wave2', 'How much of this treatment belongs in Rack 2?', extend, 'The second rack may need less work, or none.',
      { whenNoSample: { how: 'There’s no new Rack 1 sample to extend. Check Rack 2 yourself. Leave uncrowded groups alone.' }, whenExtend }),
    read('stand-scan', 'Scan both racks from above. Does anything stand out?', 'Check protected trees, crowded patches and larger openings. Review any draft in Work Plan.',
      'Looking across the stand can reveal a pattern you missed on foot.'),
    decision('execute', 'follow-up'),
    action('advance2', { id: 'yearAtLeast', params: { year: 8 } }, 'Come back at Year 8.', 'Choose Skip to Review for Year 8 or advance one year at a time.',
      'The next visit starts on the woodland floor.', { time: true, decisionId: 'execute' }),
  ],
});
