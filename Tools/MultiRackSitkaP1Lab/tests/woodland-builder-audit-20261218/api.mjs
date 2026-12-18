import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { makeScratch, withServer } from '../tutorial-flow-fix/harness.mjs';

const scratch = await makeScratch();
let checks = 0;
function check(condition, name) {
  assert.ok(condition, name);
  console.log('PASS', name);
  checks++;
}
try {
  await withServer(scratch, 'builder-api', async url => {
    const { origin, port } = new URL(url);
    assert(![33767,43649,46593].includes(Number(port)));
    const api = async (path, body) => {
      const r = await fetch(new URL('api/multi/' + path, url), {
        method: body ? 'POST' : 'GET', headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      assert.equal(r.status, 200, path + ' ' + JSON.stringify(data.refusal || data.error));
      return data;
    };
    const defaults = (await api('woodland/options')).builder.defaultRecipe;
    const fence = ({ sessionId, source, planStateRevision }) => ({ sessionId, source, planStateRevision });
    const current = async () => fence((await api('view')).view);
    for (const [laneCount, seed] of [[3, 26], [8, 9]]) {
      const builder = { ...defaults, laneCount, seed };
      const { custom } = await api('woodland/preview', { builder });
      check(custom.livingStems === 720 && !custom.extractionCorridors, laneCount + ' racks legacy seating');
      const repeat = await api('woodland/preview', { builder });
      assert.deepEqual(repeat.custom, custom);
    }
    for (const laneCount of [3, 5]) {
      const builder = { ...defaults, depthM: 70, laneCount, clearRacks: true, seed: 26, edgeSeedTreeCount: 15 };
      const { custom } = await api('woodland/preview', { builder });
      const created = await api('woodland/new', {
        choice: 'custom', builder, fence: await current(), economyEnabled: true, confirmDiscardUnsaved: true,
      });
      const areas = created.view.areas;
      const count = areas.reduce((total, area) => total + area.trees.length, 0);
      check(created.economyEnabled && areas.length === laneCount && count === custom.livingStems &&
        count === custom.plantedStems + custom.edgeSeedTrees, laneCount + ' racks Money On and accurate preview');
      assert.deepEqual(created.recipe.surroundAnchors.extractionCorridors, custom.extractionCorridors);
      const strips = custom.extractionCorridors;
      check(strips.length === laneCount - 1 && strips.every((c, i) => {
        const z = Math.max(...custom.lanes[i].polygon.map(p => p.zm));
        return z === Math.min(...custom.lanes[i+1].polygon.map(p => p.zm)) &&
          c.centreZM === z && c.southAreaId === areas[i].areaId && c.northAreaId === areas[i+1].areaId &&
          c.westXM === 0 && c.eastXM === builder.widthM && Math.abs(c.southZM - z + 2) < 1e-8 &&
          Math.abs(c.northZM - z - 2) < 1e-8 &&
          areas.every(a => a.trees.every(t => t.zm < c.southZM || t.zm > c.northZM));
      }), '4 m clear along each shared rack edge including edge trees');
      const gate = created.recipe.surroundAnchors.gateway;
      const strip = strips[gate.corridorIndex];
      check(gate.centre.x === strip.westXM && gate.outwardDirection === 'West' &&
        Math.abs(gate.centre.y - strip.southZM - 2) < 1e-8, 'gate opens straight onto a cleared rack');
      const { treeId } = areas[0].trees[0];
      const added = await api('pending/add', { fence: fence(created.view), areaId: areas[0].areaId, treeId, reason: 'Audit' });
      const { quote } = await api('economy/quote', { fence: fence(added.view) });
      check(quote.isEligible && quote.totalExternalCostCents > 0 && added.view.pending.length === 1, 'eligible Work Plan quote');
      const approved = await api('plan/approve', { fence: fence(added.view) });
      const { planId, executionKey } = approved.view.approved;
      const executed = await api('plan/execute', { fence: fence(approved.view), planId, executionKey });
      const cash = created.economy.cashBalanceCents + quote.netCashDeltaCents;
      const settled = data => data.economyEnabled && data.economy.cashBalanceCents === cash &&
        !data.view.approved && !data.view.pending.length &&
        data.view.areas.flatMap(a => a.trees).filter(t => !t.isLiving).map(t => t.treeId).join() === treeId;
      check(settled(executed), 'one fell and exact cash settlement');
      const slot = 'audit-' + laneCount;
      const saved = await api('save', { fence: fence(executed.view), slot, replaceExisting: false });
      check(saved.saved.slot === slot, 'saved');
      const off = await api('economy/session', { fence: fence(executed.view), enabled: false, confirmReset: true });
      assert.deepEqual(off.recipe, created.recipe);
      check(!off.economyEnabled && off.view.areas.every(a => a.trees.every(t => t.isLiving)), 'Money Off fresh session');
      const loaded = await api('load', { fence: fence(off.view), slot, confirmDiscardUnsaved: true });
      assert.deepEqual(loaded.recipe, created.recipe);
      check(settled(loaded), 'Money On, cleared racks, cash and fell restored');

      const request = { fence: fence(loaded.view), scope: 'rack', rackIndex: 0 };
      const proposal = await api('quick-mark/preview', request);
      const countStaged = proposal.cropTreeIds.length + proposal.fellTreeIds.length;
      assert(countStaged > 1 && proposal.fellTreeIds.length > 0);
      const staged = await api('quick-mark/stage', { ...request, previewKey: proposal.previewKey });
      const draft = await api('save', { fence: fence(staged.view), slot: slot + '-draft', replaceExisting: false });
      check(draft.saved && staged.view.planStateRevision === request.fence.planStateRevision + countStaged,
        'Quick-Mark draft saves with one revision per staged change');
      const plan = (await api('plan/approve', { fence: fence(staged.view) })).view;
      const done = await api('plan/execute', { fence: fence(plan), planId: plan.approved.planId, executionKey: plan.approved.executionKey });
      const batch = await api('save', { fence: fence(done.view), slot: slot + '-batch', replaceExisting: false });
      const reload = await api('load', { fence: fence(done.view), slot: batch.saved.slot, confirmDiscardUnsaved: true });
      check(reload.economy.cashBalanceCents === done.economy.cashBalanceCents &&
        reload.view.areas.flatMap(a => a.trees).filter(t => !t.isLiving).length === proposal.fellTreeIds.length + 1,
        'executed Quick-Mark batch saves and reloads');
    }
    for (const [widthM, depthM, laneCount, expected] of [[60,40,3,0], [112,40,8,0], [40,120,3,2], [40,112,8,7]]) {
      const builder = { ...defaults, widthM, depthM, laneCount, clearRacks: true };
      const { custom } = await api('woodland/preview', { builder });
      check((custom.extractionCorridors?.length ?? 0) === expected, widthM + ' × ' + depthM + ' m rack eligibility');
    }
  });
  console.log(checks, 'API checks passed');
} finally { await rm(scratch, { recursive: true, force: true }); }
