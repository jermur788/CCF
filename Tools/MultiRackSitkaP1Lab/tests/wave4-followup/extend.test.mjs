import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { hooks, rootKey, state } from '../../src/Ui/multi/store.js';
import { onExtendTargetChange, renderExtendTreatment } from '../../src/Ui/multi/panels/work-plan.js';
import { competitionRaceRig } from './competition-rig.mjs';

test('F-03 an overtaken 409 refreshes the latest included racks, a current refusal stops', async t => {
  competitionRaceRig(t);
  state.woodlandChosen = true;
  state.view = { sessionId: 's', source: { annualRevision: 0, workRevision: 0 }, planStateRevision: 1,
    areas: ['A', 'B', 'C'].map(areaId => ({ areaId, stand: {} })) };
  document.getElementById('side').dataset.pane = 'extend';
  hooks.renderAll = renderExtendTreatment;
  hooks.renderLateData = renderExtendTreatment; // the page draws a late Extend reply through this
  const calls = [];
  const held = Promise.withResolvers();
  const refused = { status: 409, json: async () => ({ refusal: { message: 'No sample' } }) };
  globalThis.fetch = async (_, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.targetRackIds ?? 'all');
    if (calls.length === 3) return held.promise;
    if (calls.length >= 6) return refused;
    return { status: 200, json: async () => ({ previewKey: 'key-' + calls.length,
      targets: (body.targetRackIds ?? ['B', 'C']).map(rackId => ({ rackId, projectedBasalAreaRemovalPercent: '20%',
        cropTreeIds: [], habitatTreeIds: [], removals: [] })) }) };
  };
  renderExtendTreatment();
  await turn();
  assert.deepEqual(calls, ['all', ['B', 'C']]);
  onExtendTargetChange({ target: { checked: false, value: 'B', matches: () => true } });
  state.view.planStateRevision++;
  held.resolve(refused);
  await turn();
  assert.deepEqual(calls, ['all', ['B', 'C'], ['C'], 'all', ['C']]);
  assert.equal(state.extendTreatment.preview.previewKey, 'key-5');
  assert.equal(state.extendTreatment.key, rootKey());
  assert.equal(document.getElementById('extend-preview').hidden, true);

  onExtendTargetChange({ target: { checked: true, value: 'B', matches: () => true } });
  await turn();
  for (let i = 0; i < 10; i++) renderExtendTreatment();
  await turn();
  assert.equal(state.extendTreatment.refusal, 'No sample');
  assert.equal(document.getElementById('extend-preview').hidden, false);
  assert.equal(calls.length, 6);
  state.busy = true;
  state.view.planStateRevision++;
  renderExtendTreatment();
  await turn();
  assert.equal(calls.length, 6);
  state.busy = false;
  await turn();
  assert.equal(calls.length, 7, 'a command published a newer frame while busy');
});
