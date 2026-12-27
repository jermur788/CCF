import { STARTER, action, decision, read, visit } from './01-reading-releasing.js';

const base = { schemaVersion: 1, availability: 'available', scenarioId: 'scenario-1', starter: STARTER,
  extendTreatment: true, thenNowFrom: '01-reading-releasing', lenses: ['woodland', 'regeneration'] };

export const LESSON = Object.freeze({
  ...base, lessonId: '02-bringing-on-next-generation', stage: 3, chapterLabel: 'Stage 3',
  title: 'Stage 3 · Regeneration and Underplanting',
  blurb: 'From Year 8. Compare patches of light and shade, try a sheltered planting and follow its progress.',
  completion: { title: 'Stage 3 complete', note: 'Step back and consider the woodland as a whole.',
    nextLessonId: 's1-04-expanding-light', nextLabel: 'Start Stage 4', pauseLabel: 'Explore this woodland' },
  steps: [
    visit('gap', 'gap', null, 'Find an opening in the canopy. Look down at the brighter ground and under a nearby crown.',
      'Choose a rack with a gap and Walk This Rack in 3D. Look for seedlings and low plants. Check the patch on the Field Tablet and return to Woodland Map. This visit is for looking only.',
      'Light can change over a few steps.', 'Find an opening on the Woodland Map.',
      'Choose a rack with a gap. In Regeneration, use Light Guide and Inspect Cell to look for seedlings and low plants.'),
    read('inspect-gap', 'Compare a bright patch with a shaded one.',
      'Choose Regeneration (Shift+2). In Overlays, choose Light Guide. Use Inspect Cell to read the light, seedlings, bramble and bracken.',
      'A gap may already have young trees. Other plants can compete for the same space.'),
    action('choose-planting', { id: 'shelteredPlantQueued' }, 'Try a sheltered planting in a suitable patch.',
      'Choose Plant and a planting point. Select Sessile oak or European beech, tick Add 8-year shelter and choose Queue to Work Plan. If the point is unsuitable, compare another patch or return at a later review.',
      'In this model oak needs a brighter place. Beech tolerates more shade. A shelter helps protect a young tree from browsing.'),
    action('review-plant-plan', { id: 'shelteredPlantExecuted' }, 'Check the planting and its shelter.',
      'Review Work Plan. Choose Approve and Execute. Find the new planting in Regeneration. If a sapling has no shelter, select it to add one.'),
    action('advance-regen', { id: 'stageThreeReviewComplete' }, 'Give the young trees a growing period.',
      'Advance to the next four-year review.', null, { time: true }),
    read('inspect-young-trees', 'What happened to the young trees?',
      'In Regeneration, select a sapling or open More, then Tree list and Planted saplings. Check height, shelter and browsing. Inspect the patch again.',
      'A young tree can grow, struggle or die. All three outcomes tell you something about the place you chose.'),
  ],
});

export const STAGE_4 = Object.freeze({
  ...base, lessonId: 's1-04-expanding-light', stage: 4, chapterLabel: 'Stage 4',
  title: 'Stage 4 · Multi-Cycle Transformation Review',
  blurb: 'Read the woodland’s history, manage an independent cycle and take a closing walk.',
  completion: { title: 'Scenario 1 complete', note: 'The woodland is yours to manage. Save it if you’d like to come back.', pauseLabel: 'Continue in free play' },
  steps: [
    action('cycle-rhythm', { id: 'historyOpened' }, 'Look back across the years. How has the woodland changed?',
      'Open History. Compare early and recent readings in Overview. Look at the years when you carried out work.',
      null, { spotlight: 'history' }),
    read('structure', 'Are the trees becoming more varied in size or species?',
      'Close History. Open More, then Details and Woodland structure. Compare young growth in Regeneration with the crowns across both racks.',
      'Large trees and young growth tell different parts of the story. The 10–12 m guide is for maturity.',
      { historyTip: 'Compare early and recent readings. Close History, then use More and Details to check Woodland structure.' }),
    decision('independent', 'cycle-rhythm'),
    action('cycle-review', { id: 'independentReview' }, 'Let one more cycle pass.',
      'Advance to the next four-year review.', null, { time: true, decisionId: 'independent' }),
    action('final-history', { id: 'historyOpened' }, 'What changed after your decision?',
      'Open History and compare the last two reviews.', null, { spotlight: 'history' }),
    visit('closing', 'closing', null, 'Take a last walk through a rack you remember. What layers can you see?',
      'Choose Walk This Rack in 3D. Look up, between the trunks and down at younger growth. Use the tablet to revisit a familiar place. Return to Woodland Map.',
      null, 'Take one last look across a familiar rack.',
      'Compare History with the canopy in Overhead (O) and the young growth in Regeneration. What layers can you see?',
      { historyTip: 'Compare the last two reviews. Then close History and revisit a familiar rack.' }),
    read('finish', 'The woodland is yours to manage.', 'Choose Finish Scenario 1 to continue in free play. Save your woodland if you’d like to come back.',
      null, { continueLabel: 'Finish Scenario 1' }),
  ],
});
