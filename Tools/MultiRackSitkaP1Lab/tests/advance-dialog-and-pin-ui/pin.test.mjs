import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinPoint } from '../../src/Ui/multi/modes/interactive.js';

const polygon = pairs => pairs.map(([xm,zm]) => ({xm,zm}));
const rack = {areaId:'second', polygon:polygon([[20,0],[40,0],[40,40],[20,40]])};
const square = {areaId:rack.areaId, centreXM:21.25, centreZM:1.25, polygon:polygon([[20,0],[22.5,0],[22.5,2.5],[20,2.5]])};
test('pin uses the woodland centre, stays inside a clipped edge and rejects another rack', () => {
  assert.deepEqual(pinPoint(square,rack), {x:21.25,z:1.25,rackId:'second'});
  const clipped = {...square, polygon:polygon([[20,0],[20.75,0],[20,2.5]])};
  const {x,z} = pinPoint(clipped,rack);
  assert.ok(x > 20 && z > 0 && (x-20)/.75 + z/2.5 < 1);
  assert.equal(pinPoint(square,{...rack,areaId:'first'}),null);
  assert.equal(pinPoint(square,{...rack,polygon:polygon([[0,0],[10,0],[10,10],[0,10]])}),null);
});
