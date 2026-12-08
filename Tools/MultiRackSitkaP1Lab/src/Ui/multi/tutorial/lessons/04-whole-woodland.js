// Scenario 3 outline card (S1-50YR curriculum ladder). Data only: this module imports nothing.
//
// The file keeps its registered 04-whole-woodland.js path because the UI server serves tutorial modules by explicit path
// (src/Ui/MultiRoutes.cs, SitkaP1.Ui.csproj, build/2d-gate/module-graph.mjs). The old "Chapter 4: The Whole Woodland" stub was
// never startable, so no stored progress can name it. This card holds the Scenario 3 slot in the Curriculum Menu: planned,
// not startable, no steps, and no ecological content invented. When Scenario 3 is written, its lessons take the same shape as
// the Scenario 1 stages (lessonId, scenarioId, availability 'available', steps) and the menu lists them with no runner change.
export const LESSON = Object.freeze({
  lessonId: 's3-new-farm-woodland',
  schemaVersion: 1,
  availability: 'outline',
  scenarioId: 'scenario-3',
  title: 'New Farm Woodland',
  blurb: '',
  intro: '',
  outline: 'Planting a new woodland on open farmland, from Year 0. Planned—not available yet.',
  steps: Object.freeze([]),
});
