import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { STARTER } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

function client(baseUrl, prefix = 'multi/') {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(baseUrl).port));
  return async (route, body, status = 200) => {
    const r = await fetch(baseUrl + 'api/' + prefix + route, body ? { method: 'POST',
      headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    const data = await r.json();
    assert.equal(r.status, status, route + ' ' + JSON.stringify(data.refusal ?? data.error));
    return data;
  };
}

test('embedded Year 8 save, isolation, refusals and explicit recovery', async () => {
  await withFreshServer(async ({ baseUrl, xdg }) => {
    const api = client(baseUrl);
    const mine = 'my-stage3';
    const agent = 'agent-stage3';
    const fence = async () => (await api('stand')).fence;
    const load = async (slot, status, confirmDiscardUnsaved = false) =>
      api('checkpoints/load', { fence: await fence(), slot, confirmDiscardUnsaved }, status);
    const save = async (slot, replaceExisting, status) =>
      api('checkpoints/save', { fence: await fence(), slot, replaceExisting }, status);
    const original = await fence();
    await load(mine, 409);
    await save(mine, false, 409);
    await save(agent, true, 409);
    assert.deepEqual(await fence(), original);
    const first = await load(agent);
    assert.equal(first.view.source.ecologicalYear, 8);
    assert.deepEqual(first.view.events.map(e => [e.ecologicalYear, ...e.areas.map(a => a.fells.length)]), [[0, 3, 3], [4, 2, 2]]);
    assert.deepEqual(first.view.annualHistory.map(row => row.yearAfter), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(first.economyEnabled, false);
    for (const key of ['seed', 'widthM', 'lengthM', 'laneCount', 'startAgeYears', 'speciesMix', 'stemsPerHa'])
      assert.equal(first.recipe[key], STARTER[key], key);
    assert.ok(first.view.areas.every(a => a.cropTreeIds.length && a.habitatTreeIds.length));
    assert.deepEqual(first.view.pending, []);
    assert.equal(first.view.approved, null);
    await save(agent, true, 409);
    const saved = await save(mine, false);
    assert.equal(saved.saved.ecologicalYear, 8);
    await save(mine, false, 409);
    assert.deepEqual((await api('saves')).slots, []);
    const folder = join(xdg, 'ccf-multi-2d-saves');
    const file = join(folder, 'checkpoints', mine + '.ccf2d.json');
    const bytes = await readFile(file);
    await api('save', { fence: await fence(), slot: mine, replaceExisting: false });
    const ordinary = await readFile(join(folder, mine + '.ccf2d.json'));
    assert.equal((await api('saves')).slots.length, 1);
    assert.deepEqual(await readFile(file), bytes);
    await api('year/skip', { fence: await fence(), targetYear: 12 });
    const changed = await fence();
    await load(agent, 409);
    await load(mine, 409);
    assert.deepEqual(await fence(), changed);
    await save(mine, true);
    assert.deepEqual(await readFile(join(folder, mine + '.ccf2d.json')), ordinary);
    assert.equal((await load(mine)).view.source.ecologicalYear, 12);
    const current = await fence();
    await writeFile(file, 'damaged');
    await load(mine, 409);
    assert.equal(await readFile(file, 'utf8'), 'damaged');
    assert.deepEqual(await fence(), current);
    assert.ok((await api('checkpoints')).recoverable);
    await api('checkpoints/recover', { slot: mine });
    assert.deepEqual(await readFile(file), bytes);
    assert.equal((await load(mine)).view.source.ecologicalYear, 8);
    await api('woodland/new', { fence: await fence(), choice: 'scenario-1-replica', economyEnabled: false, confirmDiscardUnsaved: true });
    for (const targetYear of [4, 8]) await api('year/skip', { fence: await fence(), targetYear });
    await save(mine, true, 409);
    assert.deepEqual(await readFile(file), bytes);
    const again = await load(agent, 200, true);
    assert.equal(again.restored.checksum, first.restored.checksum);
    assert.notEqual(again.view.sessionId, first.view.sessionId);
  });
});

test('Year 8 after bridge marks, Extend Treatment and batch pruning reloads from both save routes', async () => {
  await withFreshServer(async ({ baseUrl, xdg }) => {
    const api = client(baseUrl);
    const bridge = client(baseUrl, 'unity-bridge/');
    const command = async (route, body = {}) => api(route, { fence: (await api('stand')).fence, ...body });
    const { economyEnabled, jayAcornDispersal, stormModel, standingDeadwood, siteMoisture, ...recipe } = STARTER;
    await command('woodland/new', { choice: 'custom', recipe, economyEnabled, jayAcornDispersal,
      stormModel, standingDeadwood, siteMoisture, confirmDiscardUnsaved: false });

    // The golden Stand Map choices, sent through the walk's real lease and proposals endpoint.
    const marks = (mark, ...ids) => ids.map(id => ({ treeId: 'MA-A-' + id, mark }));
    for (const targetYear of [4, 8]) {
      const proposals = targetYear === 4 ? [
        ...marks('CropTree', '0099', '0015', '0004', '0001', '0069'),
        ...marks('HabitatTree', '0122'), ...marks('PendingFell', '0093', '0002', '0071'),
      ] : marks('PendingFell', '0095', '0096');
      const { leaseId } = await bridge('lock', {});
      try {
        const { fence } = await bridge('rack-snapshot?rack=0');
        const result = await bridge('proposals', { leaseId, fence, proposals });
        assert.equal(result.accepted, proposals.length);
      } finally {
        await bridge('unlock', { leaseId });
      }
      if (targetYear === 4) await command('habitat/mark', { areaId: 'MA-B', treeId: 'MA-B-0013' });
      const sourceRackId = 'MA-A';
      const { previewKey } = await command('extend-treatment/preview', { sourceRackId });
      const { view } = await command('extend-treatment/accept', { sourceRackId, previewKey });
      assert.ok(view.areas.every(a => view.pending.some(order => order.areaId === a.areaId)));
      if (targetYear === 4) {
        const { quote } = await command('prune/batch/quote');
        assert.equal(quote.eligibleCount, 4);
        await command('prune/batch/queue');
      }
      const { planId, executionKey } = (await command('plan/approve')).view.approved;
      await command('plan/execute', { planId, executionKey });
      await command('year/skip', { targetYear });
    }

    const folder = join(xdg, 'ccf-multi-2d-saves');
    const read = async slot => JSON.parse(await readFile(join(folder, slot + '.ccf2d.json'), 'utf8'));
    const original = (await api('view')).view;
    assert.equal(original.source.ecologicalYear, 8);
    assert.deepEqual(original.events.map(e => e.ecologicalYear), [0, 4]);
    const saves = [];
    for (const [prefix, slot] of [['', 'year8'], ['checkpoints/', 'my-stage3']]) {
      const { saved } = await command(prefix + 'save', { slot, replaceExisting: false });
      assert.equal(saved.ecologicalYear, 8);
      saves.push({ prefix, slot, saved });
    }
    for (const { prefix, slot, saved } of saves) {
      await command('year/skip', { targetYear: 12 });
      const loaded = await command(prefix + 'load', { slot, confirmDiscardUnsaved: true });
      assert.equal(loaded.restored.checksum, saved.checksum);
      assert.notEqual(loaded.view.sessionId, original.sessionId);
      assert.equal(loaded.view.source.ecologicalYear, 8);
      assert.equal(loaded.view.planStateRevision, original.planStateRevision);
      assert.deepEqual(loaded.view.areas, original.areas);
      assert.deepEqual(loaded.view.events, original.events);
      const copy = slot + '-reloaded';
      await command('save', { slot: copy, replaceExisting: false });
      const before = await read(prefix + slot);
      const after = await read(copy);
      assert.equal(before.payload.stage4.pruneLog.length, 4);
      assert.deepEqual(after.payload, before.payload);
      assert.deepEqual(after.blocks, before.blocks);
    }
  });
});
