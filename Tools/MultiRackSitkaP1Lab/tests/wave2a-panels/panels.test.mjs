import test from 'node:test';
import assert from 'node:assert/strict';
import { state, resetSessionUiState, toggledCandidateFilter, nextCandidateRings } from '../../src/Ui/multi/store.js';
import { crownOpening, proposalLists, selectedTargets, recoveryTrace } from '../../src/Ui/multi/panels/work-plan.js';
import { createExtendTreatmentOverlay } from '../../src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js';

// Wave 4 (2026-12-15): the Rack tab copies of the switches are gone and the Overlays switches are mutually exclusive.
test('Overlays switches follow the active rack, remain exclusive, cycle with G and reset on a new session', () => {
  state.areaId = 'a';
  state.candidateFilter = toggledCandidateFilter(state.candidateFilter, 'crop');
  assert.deepEqual(state.candidateFilter, { crop: true, habitat: false });
  state.candidateFilter = toggledCandidateFilter(state.candidateFilter, 'habitat');
  assert.deepEqual(state.candidateFilter, { crop: false, habitat: true }, 'Habitat on turns Crop off');
  state.candidateFilter = toggledCandidateFilter(state.candidateFilter, 'crop');
  assert.deepEqual(state.candidateFilter, { crop: true, habitat: false }, 'Crop on turns Habitat off');
  assert.deepEqual(toggledCandidateFilter(state.candidateFilter, 'crop'), { crop: false, habitat: false }, 'turning one off leaves both off');
  state.areaId = 'b';
  assert.deepEqual(state.candidateFilter, { crop: true, habitat: false });
  state.candidateFilter = nextCandidateRings(state.candidateFilter);
  state.activeRackId = 'a';
  assert.deepEqual(state.candidateFilter, { crop: false, habitat: true });
  assert.deepEqual(nextCandidateRings(state.candidateFilter), { crop: false, habitat: false });
  resetSessionUiState();
  state.areaId = 'a';
  assert.deepEqual(state.candidateFilter, { crop: false, habitat: false });
});

test('missing canopy remains unavailable and recorded zero cover is fully open', () => {
  for (const value of [undefined, null, NaN]) assert.equal(crownOpening(value), null);
  assert.equal(crownOpening(0), 100);
  assert.equal(crownOpening(1), 0);
  assert.equal(crownOpening(.75), 25);
});

test('three through eight racks keep engine order and exclude targets without proposals', () => {
  for (let n = 3; n <= 8; n++) {
    const targets = Array.from({ length: n - 1 }, (_, i) => ({
      rackId: String(i), projectedBasalAreaRemovalPercent: i === 1 ? null : '0%',
      cropTreeIds: ['c'], habitatTreeIds: ['h'], removals: [{ treeId: 'r' }]
    }));
    const ids = targets.map(t => t.rackId).reverse();
    const included = selectedTargets(targets, ids);
    assert.deepEqual(included.map(t => t.rackId), targets.filter(t => t.rackId !== '1').map(t => t.rackId));
    assert.deepEqual(proposalLists(selectedTargets(targets, [])), { crop: [], habitat: [], removal: [] });
    const lists = proposalLists(included);
    for (const [kind, treeId] of Object.entries({ crop: 'c', habitat: 'h', removal: 'r' })) {
      assert.deepEqual(lists[kind], included.map(t => ({ areaId: t.rackId, treeId })));
    }
  }
});

test('proposal plug-in uses shared dashed rings, green and gold, and a solid orange ring', () => {
  const overlay = createExtendTreatmentOverlay();
  const materials = {};
  const anchors = [];
  const extendPreview = {};
  for (const kind of ['crop', 'habitat', 'removal']) {
    materials['extend' + kind[0].toUpperCase() + kind.slice(1) + 'RingTop'] = { color: { set(value) { this.value = value; } } };
    anchors.push({ key: 'a\0' + kind, areaId: 'a', treeId: kind, markR: 1, insetPx: 0, overheadY: 10 });
    extendPreview[kind] = [{ areaId: 'a', treeId: kind }];
  }
  const batches = [];
  overlay.sync({ frame: { extendPreview }, anchors, primitives: { materials, geometries: { unitDashedRing: 'dash', unitRemovalRing: 'solid' } },
    addOverhead(g, m, rows) { batches.push([g, m.color.value, rows.length]); } });
  assert.deepEqual(batches, [['solid', '#ff8238', 1], ['dash', '#6fbf73', 1], ['dash', '#ffc23d', 1]]);
  overlay.dispose();
  assert.equal(overlay.stats().disposed, true);
});

const stand = (basalAreaM2PerHa, quadraticMeanDbhCm) => ({ basalAreaM2PerHa, quadraticMeanDbhCm });
const area = { areaId: 'a', stand: stand(42, 26) };
const event = (ecologicalYear, areaId, count) => ({ ecologicalYear, areas: [{ areaId, before: stand(55, 24),
  after: stand(38, 23), fells: Array(count).fill({ treeId: 'private' }) }] });

test('recovery skips non-cut events and other racks, preserves raw readings and excludes duplicate current year', () => {
  const events = [event(1, 'a', 1), event(3, 'a', 2), event(4, 'b', 5), event(4, 'a', 0)];
  const annual = [2, 3, 4, 5].map(yearAfter => ({ yearAfter, areas: [{ areaId: 'a', after: stand(40.127, 25) }] }));
  const trace = recoveryTrace(area, events, annual, 5);
  assert.equal(trace.year, 3);
  assert.equal(trace.removed, 2);
  assert.equal(trace.gain, 2);
  assert.deepEqual(trace.points.map(p => p.value), [55, 38, 40.127, 42]);
  assert.ok(!JSON.stringify(trace).includes('private'));
});

test('unrecorded cuts and missing diameter never create fictitious gains', () => {
  assert.equal(recoveryTrace(area, [event(0, 'b', 1), event(1, 'a', 0)], [], 2), null);
  assert.equal(recoveryTrace({ ...area, stand: stand(43) }, [event(1, 'a', 3)], [], 1).gain, null);
});
