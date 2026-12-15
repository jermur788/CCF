import assert from 'node:assert/strict';
import test from 'node:test';
import { state, resetSessionUiState } from '../../src/Ui/multi/store.js';
import { buildTurntableModel, createInspectionLayer, inspectStandKeyAction, tagSpecOf } from '../../src/Ui/multi/map/view25d/turntable.js';
import { competitorBadgeRecords } from '../../src/Ui/multi/map/view25d/competitor-badges.js';

test('rack focus uses one value and is cleared before a replacement woodland arrives', () => {
  state.areaId = 'rack-two';
  assert.equal(state.activeRackId, 'rack-two');
  state.activeRackId = 'rack-three';
  assert.equal(state.areaId, 'rack-three');
  resetSessionUiState();
  assert.equal(state.activeRackId, null);
});

test('inspection leaves T for Overhead and only takes Shift+T for tags', () => {
  assert.equal(inspectStandKeyAction({ key: 't' }), null);
  assert.equal(inspectStandKeyAction({ key: 'T', shiftKey: true }), 'toggle-tags');
  assert.equal(inspectStandKeyAction({ key: 'T', shiftKey: true }, true), null);
});

test('approval, preview and missing anchors preserve engine ranks and tag colours', () => {
  const topFive = [1, 2, 3, 4, 5].map(rank => ({ treeId: 'tree-' + rank }));
  const anchors = new Map(['approved', 'pending', 'draft', 'competitor'].map((state, index) =>
    [topFive[index + 1].treeId, { state, x: index, z: 0, topY: 15 }]));
  const badges = competitorBadgeRecords({ topFive, targetTreeId: 'crop' }, anchors);
  assert.deepEqual(badges.map(b => [b.rank, b.state]), [[2, 'approved'], [3, 'pending'], [4, 'draft'], [5, 'competitor']]);
  for (const felled of [true, false]) {
    assert.deepEqual(topFive.map((_, i) => tagSpecOf({ role: 'rival', rank: i + 1, felled }).colour),
      ['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268']);
  }
});

test('retained competitors keep separate crop or habitat and rank rings', () => {
  const items = ['subject', 'crop', 'habitat'].map((treeId, i) => ({
    treeId, xM: 4 * i, zM: 2, status: 'Living', radiusM: 2, heightM: 15, dbhCm: 21,
    isCrop: i === 1, isHabitat: i === 2,
  }));
  const competition = { targetTreeId: 'subject', topFive: [{ treeId: 'crop' }, { treeId: 'habitat' }] };
  const layer = createInspectionLayer({ model: buildTurntableModel({ items, competition }, 'subject') });
  try {
    const rings = key => layer.group.children.filter(o => o.material?.name === 'inspection-rim-' + key)
      .map(o => o.material.color.getHexString());
    assert.deepEqual(rings('crop'), ['f5d57a', 'f5d57a']);
    assert.deepEqual(rings('habitat'), ['6fbf73']);
    assert.deepEqual(rings('competitor-1'), ['d94848']);
    assert.deepEqual(rings('competitor-2'), ['e66c37']);
  } finally { layer.dispose(); }
});
