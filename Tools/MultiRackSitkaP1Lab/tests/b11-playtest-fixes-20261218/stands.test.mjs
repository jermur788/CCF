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
  return { view, crop, competition: async ({ areaId, treeId }) =>
    (await api('competition', { fence, areaId, treeId })).competition };
}

async function stand(options, check) {
  const scratch = await makeScratch();
  try {
    await withServer(scratch, 'stand', async url => check(await woodland(url, options)));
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

test('Working Mixed Forest proposals and map flags agree across all racks and avoid larger neighbours', () =>
  stand({ choice: 'preset', presetId: 'working-mixed-forest-v1', economyEnabled: true, standingDeadwood: true,
    jayAcornDispersal: true, nearbyOakWoodland: false, stormModel: 0 }, ({ view, crop }) => {
    const trees = view.areas.flatMap(a => a.trees);
    assert.equal(trees.length, 720);
    assert.equal(new Set(crop.map(t => t.areaId)).size, 3);
    const proposed = trees.filter(t => t.isCropCandidate);
    assert.deepEqual(proposed.map(t => t.treeId).sort(), crop.map(t => t.treeId).sort());
    const bad = proposed.filter(t => trees.some(n => n.isLiving && n.dbhCm >= 1.1 * t.dbhCm &&
      Math.hypot(n.xm - t.xm, n.zm - t.zm) <= 3));
    assert.deepEqual(bad.map(t => t.treeId), []);
    console.log(proposed.length, 'proposals checked');
  }));
