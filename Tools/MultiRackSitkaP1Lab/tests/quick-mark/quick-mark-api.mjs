import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'quick-mark-'));
const fixture = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
mkdirSync(join(scratch, 'fixture'));
copyFileSync(join(lab, 'fixtures/derived', fixture), join(scratch, 'fixture', fixture));
const server = spawn(process.env.DOTNET || 'dotnet', ['src/Ui/bin/Release/net8.0/sitkap1-ui.dll',
  join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'data') } });
const closed = once(server, 'close');
let passed = 0;
function pass(label) { console.log('PASS', label); passed++; }

try {
  const url = await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Server launch timed out')), 30000);
    function read(chunk) {
      output += chunk;
      const match = /http:\/\/127\.0\.0\.1:\d+\/s\/[0-9a-f]{64}\//.exec(output);
      if (match) { clearTimeout(timeout); resolve(new URL(match[0])); }
    }
    server.stdout.on('data', read);
    server.stderr.on('data', read);
    closed.then(() => { clearTimeout(timeout); reject(new Error('Server exited')); });
  });
  assert(![33767, 43649, 46593].includes(Number(url.port)));
  console.log('Ephemeral port', url.port);
  async function api(path, body, expected = 200) {
    const response = await fetch(url + 'api/multi/' + path, {
      method: body ? 'POST' : 'GET', headers: { Origin: url.origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, expected, path + ' ' + JSON.stringify(data.refusal));
    return data;
  }
  const view = async () => (await api('view')).view;
  const fenceOf = ({ sessionId, source, planStateRevision }) => ({ sessionId, source, planStateRevision });
  async function create(options) {
    await api('woodland/new', { fence: fenceOf(await view()), economyEnabled: false, confirmDiscardUnsaved: true, ...options });
    return view();
  }
  // Staging changes the Habitat shortlist as well as Crop advice. Pin both lists for these
  // deterministic presets, including the replacement in Rack 3 of the five-rack stand.
  const habitatAdvice = {
    3: {
      before: ['MA-A-0004', 'MA-A-0188', 'MA-A-0298', 'MA-B-0002', 'MA-B-0253', 'MA-C-0004', 'MA-C-0294', 'MA-C-0298'],
      after: ['MA-A-0004', 'MA-B-0002', 'MA-B-0253', 'MA-C-0004', 'MA-C-0294'],
    },
    5: {
      before: ['MA-A-0001', 'MA-A-0087', 'MA-A-0225', 'MA-B-0001', 'MA-B-0192', 'MA-C-0191',
        'MA-D-0002', 'MA-D-0192', 'MA-E-0002', 'MA-E-0030', 'MA-E-0228'],
      after: ['MA-A-0087', 'MA-A-0225', 'MA-B-0192', 'MA-C-0190', 'MA-D-0002', 'MA-D-0192', 'MA-E-0002', 'MA-E-0030'],
    },
  };
  const habitatIds = view => view.areas.flatMap(a => a.trees.filter(t => t.isHabitatCandidate === true).map(t => t.treeId));
  const presets = (await api('woodland/options')).demo1.presets;
  for (const [count, id] of [[3, 'mixed-showcase-3'], [5, 'sitka-plantation-5']]) {
    const before = await create({ choice: 'demo1', demo1: presets.find(p => p.presetId === id).values });
    const request = { fence: fenceOf(before), scope: 'stand' };
    const p = await api('quick-mark/preview', request);
    assert.deepEqual(p.fence, request.fence);
    assert.equal(p.racks.length, count);
    assert(p.cropTreeIds.length && p.fellTreeIds.length && p.notes.length);
    assert.deepEqual(p.cropTreeIds, p.racks.flatMap(r => r.cropTreeIds));
    assert.deepEqual(p.fellTreeIds, p.racks.flatMap(r => r.fellTreeIds));
    assert(p.racks.every(r => r.projectedRemovalPercent <= 40));
    const rack = await api('quick-mark/preview', { ...request, scope: 'rack', rackIndex: 1 });
    assert.deepEqual(rack.racks, [p.racks[1]]);
    await api('quick-mark/stage', { ...request, scope: 'rack', rackIndex: count }, 409);
    assert.deepEqual(await view(), before);
    pass(count + ' racks, read-only stand and rack previews and invalid index refusal');

    assert.match(p.previewKey, /^[0-9a-f]{64}$/);
    const stage = { ...request, previewKey: p.previewKey };
    for (const mismatch of [request, { ...stage, previewKey: 'invalid' },
      { ...stage, scope: 'rack', rackIndex: 1 },
      { ...stage, scope: 'rack', rackIndex: 0, previewKey: rack.previewKey }]) {
      const refusal = await api('quick-mark/stage', mismatch, 409);
      assert.equal(refusal.refusal.code, 'QuickMarkPreviewStale');
    }
    assert.deepEqual(await view(), before);
    pass(count + ' racks, missing, altered, wrong scope and wrong rack keys refused');

    await api('quick-mark/stage', stage);
    const after = await view();
    assert.deepEqual(after.pending.map(o => o.treeId), p.fellTreeIds);
    assert.equal(after.approved, null);
    assert.deepEqual(after.events, before.events);
    assert.deepEqual(after.source, before.source);
    assert.deepEqual(habitatIds(before), habitatAdvice[count].before);
    assert.deepEqual(habitatIds(after), habitatAdvice[count].after);
    for (const r of p.racks) {
      const area = after.areas[r.rackIndex];
      assert.deepEqual(area.cropTreeIds, r.cropTreeIds);
      assert.deepEqual(area.habitatTreeIds, before.areas[r.rackIndex].habitatTreeIds);
      // Only advice can change on a tree. All measurements, life states and other fields must match.
      const biology = ({ isCropCandidate, isHabitatCandidate, ...tree }) => tree;
      assert.deepEqual(area.trees.map(biology), before.areas[r.rackIndex].trees.map(biology));
    }
    pass(count + ' racks, exact marks and Pending orders with zero execution');
    for (const verb of ['preview', 'stage']) {
      const stale = await api('quick-mark/' + verb, verb === 'stage' ? stage : request, 409);
      assert.equal(stale.refusal.code, 'PlayerPlanStateStale');
    }
    assert.deepEqual(await view(), after);
    pass(count + ' racks, stale preview and stage refused without changes');

    await api('plan/approve', { fence: fenceOf(after) });
    const approved = await view();
    assert.deepEqual(approved.approved.orders.map(o => o.treeId).sort(), [...p.fellTreeIds].sort());
    const { planId, executionKey } = approved.approved;
    await api('plan/execute', { fence: fenceOf(approved), planId, executionKey });
    const executed = await view();
    assert.equal(executed.pending.length, 0);
    assert.equal(executed.approved, null);
    assert.deepEqual(executed.areas.flatMap(a => a.trees.filter(t => !t.isLiving).map(t => t.treeId)).sort(),
      [...p.fellTreeIds].sort());
    pass(count + ' racks, explicit approval and execution fell exactly the staged trees');
  }
  const guided = await create({ choice: 'custom', siteMoisture: 'NeutralLegacy', recipe: {
    widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
    speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0,
  } });
  for (const verb of ['preview', 'stage']) {
    const result = await api('quick-mark/' + verb, { fence: fenceOf(guided), scope: 'stand' }, 409);
    assert.equal(result.refusal.message, 'Quick-Mark is available in Woodland Builder free-play woodlands only.');
  }
  assert.deepEqual(await view(), guided);
  pass('Guided Scenario 1 refuses preview and stage');
  const replica = await create({ choice: 'scenario-1-replica' });
  await api('quick-mark/preview', { fence: fenceOf(replica), scope: 'stand' });
  pass('Free-play Scenario 1 Replica can preview');
  console.log(passed + '/12 passed');
} finally {
  server.kill();
  await closed;
  rmSync(scratch, { recursive: true, force: true });
}
