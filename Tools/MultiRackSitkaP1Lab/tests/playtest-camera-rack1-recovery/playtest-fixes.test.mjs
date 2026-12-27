import assert from 'node:assert/strict';
import test from 'node:test';
import { captureBaseline, evaluateCheck, newlyMarkedCrop } from '../../src/Ui/multi/tutorial/checks.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { shortcutAction } from '../../src/Ui/multi/store.js';
import {
  STAND_INSPECTION_RING_LEGEND, buildTurntableModel, createInspectionLayer, inspectStandInputsOf,
} from '../../src/Ui/multi/map/view25d/turntable.js';

const cropStep = LESSON.steps.find((step) => step.id === 'crop');
const snapshot = (rack1, rack2, sessionId = 'starter') => ({
  recipe: { ...LESSON.starter, presetId: null },
  economyEnabled: LESSON.starter.economyEnabled,
  view: {
    sessionId,
    source: { areaIds: ['first', 'second'], ecologicalYear: 0, annualRevision: 0, workRevision: 0 },
    woodlandSummary: { cropTreeCount: rack1.length + rack2.length },
    // The woodland order comes from the source even if the fetched scene lists the second rack first.
    areas: [{ areaId: 'second', cropTreeIds: rack2 }, { areaId: 'first', cropTreeIds: rack1 }],
  },
});
const check = { all: [{ id: 'woodlandIsStarter', params: { starter: LESSON.starter } }, cropStep.check.all[1]] };

test('a returned Crop Tree counts in Rack 1 only, with new marks distinguished from earlier marks', () => {
  const baseline = captureBaseline(snapshot(['old-crop'], []));
  assert.equal(evaluateCheck(check, snapshot([], ['rack-2-crop']), baseline), false);
  assert.equal(evaluateCheck(check, snapshot(['old-crop'], ['rack-2-crop']), baseline), true);
  assert.equal(evaluateCheck(check, snapshot(['new-crop'], []), baseline), true);
  assert.equal(newlyMarkedCrop(snapshot(['new-crop'], [], 'other-session').view, baseline, 'first'), null);
  assert.equal(newlyMarkedCrop(snapshot(['old-crop'], []).view, baseline, 'first'), null);
  assert.deepEqual(newlyMarkedCrop(snapshot(['new-crop'], ['rack-2-crop']).view, baseline, 'first'),
    { areaId: 'first', treeId: 'new-crop' });
  assert.match(cropStep.how, /Rack 1/);
});

test('R and Shift+R can reset the camera and open the Work Plan independently', () => {
  assert.equal(shortcutAction({ key: 'r' }).action, 'resetCamera');
  assert.equal(shortcutAction({ key: 'R', shiftKey: true }).action, 'workplan');
});

test('the inspection draws a surrounding gold crop ring only from the active overlay list', () => {
  const tree = (treeId, xM) => ({ treeId, xM, zM: 10, u: xM, v: 10, heightM: 15, crownBaseM: 6,
    dbhCm: 24, radiusM: 2, speciesId: 'sitka-spruce', status: 'Living' });
  const subject = tree('subject', 10);
  const neighbor = tree('neighbor', 15);
  const model = buildTurntableModel({ items: [subject, neighbor] }, subject.treeId);
  const entry = { areaId: 'first', treeId: neighbor.treeId };
  const makeFrame = (crop) => ({
    visibleAreas: [{ areaId: 'first', inspectCandidates: { crop: [entry] } }], candidateHalos: { crop },
  });

  const off = inspectStandInputsOf(makeFrame([]), model);
  const on = inspectStandInputsOf(makeFrame([entry]), model);
  assert.notEqual(on.key, off.key);
  assert.deepEqual([...off.cropIds], []);
  assert.deepEqual([...on.cropIds], [neighbor.treeId]);

  for (const [inputs, count] of [[off, 0], [on, 1]]) {
    const layer = createInspectionLayer({ model, cropCandidateIds: inputs.cropIds });
    try {
      assert.equal(layer.stats().cropCandidateRings, count);
      const rings = layer.group.children.filter((node) => node.material?.name === 'inspection-rim-potentialCrop');
      assert.equal(rings.length, count);
      for (const ring of rings) {
        assert.ok(ring.isLineLoop && !ring.material.isLineDashedMaterial);
        assert.equal('#' + ring.material.color.getHexString(), STAND_INSPECTION_RING_LEGEND.find(({ key }) => key === 'potentialCrop').colour);
      }
    } finally {
      layer.dispose();
    }
  }
});
