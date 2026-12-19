import assert from 'node:assert/strict';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

// Progress alone on a blank session is deliberately discarded. Give the returning player the actual starter.
export async function prepareStarter(url) {
  const headers = { Origin: new URL(url).origin, 'Content-Type': 'application/json' };
  const { view: { sessionId, source, planStateRevision } } = await (await fetch(new URL('api/multi/view', url), { headers })).json();
  const { widthM, lengthM, laneCount, startAgeYears, stemsPerHa, seed, speciesMix, oakPercent, beechPercent } = LESSON.starter;
  const recipe = { widthM, lengthM, laneCount, startAgeYears, stemsPerHa, seed, speciesMix, oakPercent, beechPercent };
  const created = await fetch(new URL('api/multi/woodland/new', url), { method: 'POST', headers,
    body: JSON.stringify({ fence: { sessionId, source, planStateRevision }, choice: 'custom', confirmDiscardUnsaved: true,
      recipe, economyEnabled: false, siteMoisture: 'NeutralLegacy' }) });
  assert.equal(created.status, 200, await created.text());
}
