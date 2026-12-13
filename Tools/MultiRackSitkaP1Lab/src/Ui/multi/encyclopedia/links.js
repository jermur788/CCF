// In-Game Encyclopedia cross-references and discovery rules (UI Redesign Slice 4). Pure data: this module imports nothing.
// It is the single source of truth for which encyclopedia topic a tutorial step, a pinned explanation (store.js EXPLANATIONS)
// or a species belongs to, and for when a topic first appears in the guided Scenario 1 chapters. The topic text itself lives
// in topics.js; nothing here repeats it.

// Tutorial "Why does this matter?" deep links: '<lessonId>/<stepId>' -> topic id. The tutorial card quotes the step's own
// `why` text at the top of the page, so the reason is never written twice.
export const TUTORIAL_TOPICS = Object.freeze({
  // Chapter 1: Transforming a Small Plantation (tutorial/lessons/01-reading-releasing.js). Playtest fixes 20261207 reordered the
  // opening: a camera step, then the stand read, Crop Tree, its competitors, its first release and its Habitat Tree, then one
  // thinning step and one review. `compare1` and `reviewPlan` were merged away, so their keys are gone.
  '01-reading-releasing/camera': 'woodland-lens',
  '01-reading-releasing/observe': 'basal-area',
  '01-reading-releasing/trees': 'trees-lens',
  // Stage 1 playtest polish (Wave 1 O-1, added in Wave 2): the Overlays step reads about the Woodland view's overlays.
  '01-reading-releasing/overlays': 'woodland-lens',
  '01-reading-releasing/crop': 'crop-trees',
  '01-reading-releasing/competitors': 'crown-thinning',
  // Wave 2: the Stand Inspection step looks at the rivals crowding the Crop Tree's crown.
  '01-reading-releasing/inspect': 'crown-thinning',
  '01-reading-releasing/mark': 'crown-thinning',
  '01-reading-releasing/habitat': 'habitat-trees',
  '01-reading-releasing/wave1': 'crown-thinning',
  '01-reading-releasing/thin20': 'basal-area',
  '01-reading-releasing/execute1': 'work-plans',
  '01-reading-releasing/advance1': 'basal-area',
  '01-reading-releasing/growthResponse': 'average-dbh',
  '01-reading-releasing/historyOpen': 'ccf',
  '01-reading-releasing/historyFinale': 'ccf',
  // Chapter 2: Bringing On the Next Generation (tutorial/lessons/02-next-generation.js)
  '02-bringing-on-next-generation/regen-lens': 'regeneration-lens',
  '02-bringing-on-next-generation/inspect-gap': 'regeneration-lens',
  '02-bringing-on-next-generation/choose-planting': 'planting-shelters',
  '02-bringing-on-next-generation/review-plant-plan': 'work-plans',
  '02-bringing-on-next-generation/advance-regen': 'planting-shelters',
  '02-bringing-on-next-generation/inspect-young-trees': 'planting-shelters',
  '02-bringing-on-next-generation/chapter2-complete': 'ccf',
  // Just Show Me the Controls (tutorial/lessons/controls.js)
  'controls/select-rack': 'extraction-racks',
  'controls/lenses-tools': 'woodland-lens',
  'controls/crop-and-competitors': 'crop-trees',
  'controls/review-approve': 'work-plans',
  'controls/execute': 'work-plans',
  'controls/advance-history': 'average-dbh',
});

// Pinned explanation popover "More about this": EXPLANATIONS key (store.js) -> topic id.
export const EXPLANATION_TOPICS = Object.freeze({
  'lenses-tools': 'woodland-lens',
  'hegyi-ci': 'crown-thinning',
  'crop-tree': 'crop-trees',
  'work-plan-gate': 'work-plans',
  'harvest-floor': 'work-plans',
  'felling-choices': 'harvesting-lens',
  'modelled-light': 'regeneration-lens',
  'navigator-scope': 'extraction-racks',
});

// The Tree panel's species link: engine species id -> topic id. Species without a page show plain text instead of a link.
export const SPECIES_TOPICS = Object.freeze({
  'sitka-spruce': 'sitka-spruce',
  'sessile-oak': 'sessile-oak',
  'beech': 'european-beech',
});

// Progressive discovery in the guided Scenario 1 chapters, read only from the tutorial's own progress (no engine field, no
// save). A chapter lists the topics open from its start (`atStart`) and the topics a step opens once it is reached, that is
// once it is the active step or completed (`atStep`). `after` names earlier chapters whose topics are all open too. A lesson
// that is not listed here (the controls lesson, or no lesson at all) opens every topic. Harvesting and Habitat lenses are not
// used in Scenario 1, so they appear only with "Show all topics" or outside the guided chapters.
export const GUIDED_UNLOCKS = Object.freeze({
  '01-reading-releasing': Object.freeze({
    label: 'Chapter 1',
    after: Object.freeze([]),
    atStart: Object.freeze(['woodland-lens', 'trees-lens', 'ccf', 'extraction-racks', 'sitka-spruce', 'crop-trees',
      'crown-thinning', 'average-dbh', 'basal-area', 'work-plans']),
    atStep: Object.freeze({
      // The habitat step asks the player to designate a Habitat Tree, so its page opens there.
      habitat: Object.freeze(['habitat-trees']),
      // The competitors step first warns about opening a wind-prone hole.
      competitors: Object.freeze(['stand-stability']),
      // Playtest fixes 20261207: the crowding page is open from the start of the chapter, and the competitor-marking step also
      // links to it from "Show me how". Naming it here documents that the two are the same step, and keeps the page open if
      // the chapter's start set is ever trimmed.
      mark: Object.freeze(['crown-thinning']),
    }),
  }),
  '02-bringing-on-next-generation': Object.freeze({
    label: 'Chapter 2',
    after: Object.freeze(['01-reading-releasing']),
    atStart: Object.freeze(['regeneration-lens', 'sessile-oak', 'european-beech', 'planting-shelters', 'habitat-trees']),
    atStep: Object.freeze({}),
  }),
});
