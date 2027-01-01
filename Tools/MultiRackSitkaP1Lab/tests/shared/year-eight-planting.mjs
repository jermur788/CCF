import assert from 'node:assert/strict';
import { LESSON, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as third } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';

// Use the simulator's year skip and save routes, then resume at the planting card via browser progress.
export async function seedYearEight(page, baseUrl) {
  async function api(route, body) {
    const r = await fetch(baseUrl + 'api/multi/' + route, { method: body ? 'POST' : 'GET',
      headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.ok(r.ok, route + ' HTTP ' + r.status);
    return r.json();
  }
  const fence = async () => (await api('stand')).fence;
  const { economyEnabled, siteMoisture, jayAcornDispersal, stormModel, standingDeadwood, ...recipe } = LESSON.starter;
  await api('woodland/new', { fence: await fence(), choice: 'custom', presetId: null, builder: null, recipe, economyEnabled,
    confirmDiscardUnsaved: false, jayAcornDispersal, nearbyOakWoodland: false, stormModel, standingDeadwood, siteMoisture });
  for (const targetYear of [4, 8]) await api('year/skip', { fence: await fence(), targetYear });
  await api('save', { fence: await fence(), slot: 'year8', replaceExisting: false });
  const lessons = {};
  for (const lesson of [LESSON, STAGE_2, third]) {
    const ids = lesson.steps.map(s => s.id);
    const completed = lesson.stage < 3;
    lessons[lesson.lessonId] = { completed, course: 4, completedStepIds: completed ? ids : ids.slice(0, ids.indexOf('choose-planting')),
      activeStepId: completed ? null : 'choose-planting', baselines: {}, thenSnapshot: null };
  }
  await page.addInitScript(p => localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p)),
    { schemaVersion: 1, opening: 'guided', activeLessonId: third.lessonId, lessons, simplifyOverride: false });
}
