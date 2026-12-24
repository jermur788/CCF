import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { test } from 'node:test';
import { makeScratch, withServer } from '../tutorial-flow-fix/harness.mjs';
import { releaseExample } from '../../src/Ui/multi/tutorial/runner.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

export async function woodland(url, options) {
  async function api(path, body) {
    const response = await fetch(new URL('api/multi/' + path, url), {
      method: body ? 'POST' : 'GET', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, path);
    return response.json();
  }
  const fenceOf = ({ sessionId, source, planStateRevision }) => ({ sessionId, source, planStateRevision });
  await api('woodland/new', { fence: fenceOf((await api('view')).view), confirmDiscardUnsaved: true, ...options });
  const { view } = await api('view');
  const fence = fenceOf(view);
  const { crop } = await api('candidates', { fence });
  return { view, crop, api, fenceOf, competition: async ({ areaId, treeId }) =>
    (await api('competition', { fence, areaId, treeId })).competition };
}

async function stand(options, check) {
  const scratch = await makeScratch();
  try {
    await withServer(scratch, 'stand', async url => check(await woodland(url, options), url));
  } finally { await rm(scratch, { recursive: true }); }
}

const { widthM, lengthM, laneCount, startAgeYears, stemsPerHa, seed, speciesMix, oakPercent, beechPercent } = LESSON.starter;
const recipe = { widthM, lengthM, laneCount, startAgeYears, stemsPerHa, seed, speciesMix, oakPercent, beechPercent };
test('starter guide beats every competitor by 5% DBH, including those outside the top five', () =>
  stand({ choice: 'custom', recipe, economyEnabled: false, siteMoisture: 'NeutralLegacy' }, async ({ view, crop, competition }) => {
    const area = view.areas[0];
    const reports = [];
    for (const candidate of crop.filter(c => c.areaId === area.areaId)) reports.push(await competition(candidate));
    const example = releaseExample(area, reports, view.pending);
    assert.ok(example);
    const tree = area.trees.find(t => t.treeId === example.treeId);
    const neighbours = view.areas.flatMap(a => a.trees).filter(t => t !== tree && t.isLiving &&
      Math.hypot(tree.xm - t.xm, tree.zm - t.zm) <= 8);
    assert.ok(neighbours.length > 5);
    assert.ok(neighbours.every(t => tree.dbhCm >= 1.05 * t.dbhCm), tree.treeId);
    console.log(tree.treeId, tree.dbhCm, 'cm vs max', Math.max(...neighbours.map(t => t.dbhCm)), 'cm');
  }));

test('Working Mixed Forest proposals and map flags agree across all racks and avoid larger clean neighbours', () =>
  stand({ choice: 'preset', presetId: 'working-mixed-forest-v1', economyEnabled: true, standingDeadwood: true,
    jayAcornDispersal: true, nearbyOakWoodland: false, stormModel: 0 }, ({ view, crop }) => {
    const trees = view.areas.flatMap(a => a.trees);
    assert.equal(trees.length, 720);
    assert.equal(new Set(crop.map(t => t.areaId)).size, 3);
    const proposed = trees.filter(t => t.isCropCandidate);
    assert.deepEqual(proposed.map(t => t.treeId).sort(), crop.map(t => t.treeId).sort());
    const bad = proposed.filter(t => trees.some(n => n.isLiving && !n.isHabitatTree &&
      !n.isHabitatCandidate && n.defectNote === 'Straight bole' && n.dbhCm >= 1.1 * t.dbhCm &&
      Math.hypot(n.xm - t.xm, n.zm - t.zm) <= 3));
    assert.deepEqual(bad.map(t => t.treeId), []);
    console.log(proposed.length, 'proposals checked');
  }));

test('Working Mixed Forest shows sound choices by defective stems and preserves Rack A gaps', () =>
  stand({ choice: 'preset', presetId: 'working-mixed-forest-v1', economyEnabled: true, standingDeadwood: true,
    jayAcornDispersal: true, nearbyOakWoodland: false, stormModel: 0 }, async ({ view, api, fenceOf }) => {
    const gaps = area => {
      const runs = [[]];
      const living = area.trees.filter(t => t.isLiving).sort((a, b) => a.zm - b.zm || a.treeId.localeCompare(b.treeId));
      for (const tree of living) {
        if (tree.isCropCandidate) runs.push([]);
        else runs.at(-1).push(tree.treeId);
      }
      return runs.filter(run => run.length >= 8).map(run => [run[0], run.at(-1), run.length]);
    };
    for (const year of [0, 5, 10]) {
      while (view.source.ecologicalYear < year) {
        view = (await api('year/advance', { fence: fenceOf(view), consentToCancelWork: false })).view;
      }
      const { crop } = await api('candidates', { fence: fenceOf(view) });
      const ids = crop.map(t => t.treeId);
      assert.deepEqual(view.areas.flatMap(a => a.trees.filter(t => t.isCropCandidate).map(t => t.treeId)).sort(), ids.sort());
      assert.equal(ids.length, [141, 115, 100][year / 5]);
      assert.deepEqual(gaps(view.areas[0]), year === 0 ? [
        ['MA-A-0039', 'MA-A-0047', 9], ['MA-A-0098', 'MA-A-0106', 9], ['MA-A-0217', 'MA-A-0226', 10],
      ] : [[year === 5 ? 'MA-A-0183' : 'MA-A-0181', 'MA-A-0192', 8]]);
      assert.deepEqual(gaps(view.areas[2]), []);
      assert.ok(ids.includes(year === 0 ? 'MA-A-0019' : 'MA-C-0234'));
      assert.ok(!ids.includes(year === 0 ? 'MA-A-0013' : 'MA-C-0240'));
      console.log('Year', year, ids.length, 'displayed, Rack A gaps preserved, no long Rack C gap');
    }
  }));

test('Year 4 walk snapshot keeps a harvested stump and the retained crop, with no phantom standing stem', () =>
  stand({ choice: 'custom', recipe, economyEnabled: false, siteMoisture: 'NeutralLegacy' }, async (stand, url) => {
    let { view } = stand;
    const command = async (path, body = {}) => {
      view = (await stand.api(path, { fence: stand.fenceOf(view), ...body })).view;
    };
    const { areaId, trees } = view.areas[0];
    const [cut, kept] = trees;
    await command('crop/mark', { areaId, treeId: kept.treeId });
    await command('pending/add', { areaId, treeId: cut.treeId, reason: 'Release' });
    await command('plan/approve');
    const { planId, executionKey } = view.approved;
    await command('plan/execute', { planId, executionKey });
    for (let year = 1; year <= 4; year++) await command('year/advance', { consentToCancelWork: false });
    const read = rack => fetch(new URL('api/unity-bridge/rack-snapshot?rack=' + rack, url)).then(r => r.json());
    const snapshot = await read(0);
    assert.equal(snapshot.stand.year, 4);
    assert.ok(snapshot.trees.some(t => t.treeId === kept.treeId && t.cropTree));
    assert.ok(!snapshot.trees.some(t => t.treeId === cut.treeId));
    const stump = { treeId: cut.treeId, areaId, rackIndex: 0, inBuffer: false, xM: cut.xm, yM: 0, zM: cut.zm,
      dbhCm: cut.dbhCm, fellYear: 0, speciesId: 'sitka-spruce' }; // speciesId on stumps: dcc84475b
    assert.deepEqual(snapshot.stumps, [stump]);
    assert.deepEqual((await read(1)).stumps, [{ ...stump, inBuffer: true }]);
  }));
