// Stage 4 live-API contract check: starts the real Release SitkaP1.Ui server on a free non-protected port with a
// temporary save/preferences directory, stops it cleanly in finally, and proves over real HTTP:
//   - fresh profile serves unlocked Scenario 2 + Woodland Builder HTML & JS modules (zero inline styles, 1 module script);
//   - Scenario 2 launches working-mixed-forest-v2 hillside (terrain, contours, slope/moisture/exposure, 2 creation racks);
//   - Scenario 2 guided lesson checks evaluate cleanly against the live API snapshot;
//   - version 1 (working-mixed-forest-v1) still opens and is recognised as Scenario 2;
//   - Woodland Builder (demo1) and Scenario 1 starter remain intact and distinct from Scenario 2.
//
// Run after building Release UI:
//   dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -m:1 -p:UseSharedCompilation=false
//   node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/live-contract.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const multiRoot = new URL('../../src/Ui/multi/', import.meta.url);
const dotnet = process.env.DOTNET || (process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Microsoft', 'dotnet', 'dotnet.exe') : 'dotnet');
const uiDll = process.env.UI_DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const FIXTURE = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
const PROTECTED_PORTS = new Set(['33767', '43649', '46593', '34567']);

const store = await import(new URL('store.js', multiRoot).href);
const checks = await import(new URL('tutorial/checks.js', multiRoot).href);
const curriculum = await import(new URL('tutorial/curriculum.js', multiRoot).href);
const lessons01 = await import(new URL('tutorial/lessons/01-reading-releasing.js', multiRoot).href);
const lessons03 = await import(new URL('tutorial/lessons/03-timber-habitat.js', multiRoot).href);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await fn(); } catch (e) { last = e; }
    if (last && !(last instanceof Error)) return last;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label + (last instanceof Error ? ' (' + last.message + ')' : ''));
}

async function stopServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((done) => child.once('exit', () => done(true)));
  child.kill('SIGINT');
  const clean = await Promise.race([exited, pause(5000).then(() => false)]);
  if (!clean) {
    child.kill('SIGKILL');
    await Promise.race([exited, pause(3000)]);
  }
}

const scratch = await mkdtemp(join(tmpdir(), 'ccf-stage4-contract-'));
const fixtureDir = join(scratch, 'fixture');
const dataDir = join(scratch, 'data');
await mkdir(fixtureDir, { recursive: true });
await mkdir(dataDir, { recursive: true });
await cp(join(lab, 'fixtures/derived', FIXTURE), join(fixtureDir, FIXTURE));

let out = '';
let err = '';
const server = spawn(dotnet, [uiDll, fixtureDir], {
  cwd: lab,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, XDG_DATA_HOME: dataDir, LOCALAPPDATA: dataDir, DOTNET_CLI_TELEMETRY_OPTOUT: '1' },
});
server.stdout.on('data', (d) => { out += d.toString(); });
server.stderr.on('data', (d) => { err += d.toString(); });

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log('PASS ' + name);
  } catch (e) {
    failed += 1;
    console.log('FAIL ' + name + ' — ' + String(e && e.stack ? e.stack : e).split('\n').slice(0, 5).join('\n  '));
  }
}

try {
  const baseUrl = await until(() => out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL', 30000);
  const port = new URL(baseUrl).port;
  assert.ok(!PROTECTED_PORTS.has(port), 'ephemeral server port is not protected: ' + port);
  const origin = new URL(baseUrl).origin;

  async function api(path, body, expectStatus = 200) {
    const res = await fetch(new URL(path, baseUrl), body === undefined
      ? { cache: 'no-store' }
      : { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    if (expectStatus !== null) assert.equal(res.status, expectStatus, path + ' expected ' + expectStatus + ', got ' + res.status);
    return { status: res.status, json };
  }
  const fenceOf = (v) => ({ sessionId: v.sessionId, planStateRevision: v.planStateRevision, source: v.source });
  const currentFence = async () => fenceOf((await api('api/multi/view')).json.view);

  await check('L01 /multi HTML and served Stage 4 JS modules return 200, CSP-safe, unlocked on fresh profile', async () => {
    const res = await fetch(new URL('multi', baseUrl));
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(!/\sstyle\s*=/i.test(html), 'no inline style attributes in served multi.html');
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
    assert.deepEqual(scripts, ['<script type="module" src="multi/main.js"></script>'], 'exactly one module script tag');
    assert.ok(html.includes('id="start-scenario-two"') && html.includes('id="woodland-open"') && html.includes('id="view25d-contours"'));
    assert.ok(!/Locked until Scenario 1 is complete/.test(html), 'no stale lock text served');
    for (const mod of ['multi/store.js', 'multi/api.js', 'multi/main.js', 'multi/dialogs/woodland.js',
      'multi/panels/extraction-rack.js', 'multi/panels/work-plan.js', 'multi/modes/interactive.js',
      'multi/panels/inspector.js', 'multi/tutorial/curriculum.js', 'multi/tutorial/checks.js',
      'multi/tutorial/runner.js', 'multi/tutorial/lessons/03-timber-habitat.js']) {
      const mRes = await fetch(new URL(mod, baseUrl));
      assert.equal(mRes.status, 200, 'served ' + mod);
    }
    assert.equal(store.DEMO1_BUILDER_TESTING_UNLOCK, true);
    assert.equal(store.builderUnlockState(null).unlocked, true);
  });

  await check('L02 Scenario 2 v2 hillside launches with terrain, contours, slope/moisture/exposure, 2 creation racks and lessons', async () => {
    const launch = await api('api/multi/woodland/new', {
      fence: await currentFence(),
      choice: 'scenario-2',
      presetId: store.SCENARIO_TWO_PRESET_ID,
      economyEnabled: false,
      confirmDiscardUnsaved: true,
    });
    const viewPayload = (await api('api/multi/view')).json;
    assert.equal(viewPayload.recipe.presetId, 'working-mixed-forest-v2');
    assert.equal(store.isScenarioTwoWoodland(viewPayload.recipe), true);
    assert.equal(viewPayload.economyEnabled, true);
    assert.equal(viewPayload.view.areas.length, 3);
    assert.ok(viewPayload.view.terrain && viewPayload.view.terrain.reliefM > 10, 'view.terrain relief present');
    assert.ok(Array.isArray(viewPayload.view.terrain.contours) && viewPayload.view.terrain.contours.length > 0, 'contours present');

    const s2 = (await api('api/multi/scenario-two')).json;
    assert.equal(s2.version, 2);
    assert.equal(s2.presetId, 'working-mixed-forest-v2');
    assert.equal(s2.startingStems, 584);
    assert.equal(s2.creationRacks.length, 2);
    assert.deepEqual(s2.creationRacks.map((r) => r.centreXM), [20, 40]);
    assert.ok(s2.creationRacks.every((r) => r.access && typeof r.access.label === 'string' && r.access.advice), 'creation racks carry access');
    assert.ok(s2.ground && s2.ground.reliefM > 10 && s2.ground.moisture.length === s2.ground.cols * s2.ground.rows);
    assert.equal(s2.species.length, 4);
    assert.ok(s2.species.every((sp) => sp.site && Number.isFinite(sp.site.meanHeightM) && Number.isFinite(sp.site.meanSlopePercent) && Number.isFinite(sp.site.meanExposure)));

    // Verify client thin-display cell lookup on the live ridge vs lower east slope, and per-tree elevationM.
    const westRidge = store.scenarioTwoGroundCellAt(s2.ground, 5, 40);
    const eastLower = store.scenarioTwoGroundCellAt(s2.ground, 55, 40);
    assert.equal(westRidge.moistureCode, 'D', 'west ridge cell is dry');
    assert.ok(westRidge.exposurePercent > eastLower.exposurePercent, 'west ridge more exposed than lower east');
    const allLivingTrees = viewPayload.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving));
    assert.ok(allLivingTrees.length > 0 && allLivingTrees.every((t) => typeof t.elevationM === 'number' && Number.isFinite(t.elevationM)),
      'every living hillside tree carries finite tree.elevationM from the server');

    const westTree = allLivingTrees.find((t) => t.xm < 10 && t.zm > 35 && t.zm < 45);
    const eastTree = allLivingTrees.find((t) => t.xm > 50 && t.zm > 35 && t.zm < 45);
    assert.ok(westTree && eastTree && westTree.elevationM > eastTree.elevationM, 'server tree elevations put the west ridge above the east slope');

    // Extraction rack options carry atCreation and candidate access.
    const opts = (await api('api/multi/extraction-rack/options', { fence: fenceOf(viewPayload.view) })).json;
    assert.equal(opts.racks.atCreation.length, 2);
    const allowed = opts.sections.flatMap((sec) => sec.candidates).filter((c) => c.allowed);
    assert.deepEqual(allowed.map((c) => c.centreXM), [6, 54]);
    assert.ok(allowed.every((c) => c.access && c.access.advice), 'allowed candidates carry slope access advice');

    // Mark a Crop Tree on the real server and verify Scenario 2 Lesson 1 action check passes on live state.
    const firstLiving = viewPayload.view.areas[0].trees.find((t) => t.isLiving);
    await api('api/multi/crop/mark', { fence: fenceOf(viewPayload.view), areaId: viewPayload.view.areas[0].areaId, treeId: firstLiving.treeId });
    const afterCrop = (await api('api/multi/view')).json;
    const step = lessons03.S2_HILLSIDE_GROUND.steps.find((s) => s.id === 's2-first-crop-mark');
    const bind = (sp) => (Array.isArray(sp.all) ? { all: sp.all.map(bind) }
      : sp.id === 'woodlandIsStarter' ? { id: sp.id, params: { starter: lessons03.S2_HILLSIDE_GROUND.starter } } : sp);
    assert.equal(checks.evaluateCheck(bind(step.check), { view: afterCrop.view, recipe: afterCrop.recipe, economyEnabled: afterCrop.economyEnabled }, null), true,
      'Lesson 1 Crop Tree check passes on live hillside v2 server state');
    assert.equal(curriculum.lessonsOfScenario('scenario-2').length, 3);
    assert.ok(launch.json.view);
  });

  await check('L03 version 1 Scenario 2 woodland still opens and is recognised as Scenario 2', async () => {
    await api('api/multi/woodland/new', {
      fence: await currentFence(),
      choice: 'scenario-2',
      economyEnabled: false,
      confirmDiscardUnsaved: true,
    });
    const v1 = (await api('api/multi/view')).json;
    assert.equal(v1.recipe.presetId, 'working-mixed-forest-v1');
    assert.equal(store.isScenarioTwoWoodland(v1.recipe), true, 'v1 still treated as Scenario 2');
    const s2v1 = (await api('api/multi/scenario-two')).json;
    assert.equal(s2v1.version, 1);
    assert.equal(s2v1.startingStems, 720);
  });

  await check('L04 Woodland Builder (demo1) and Scenario 1 starter stay intact and separate from Scenario 2', async () => {
    const opts = (await api('api/multi/woodland/options')).json;
    const preset = opts.demo1.presets[0].values;
    await api('api/multi/woodland/new', {
      fence: await currentFence(),
      choice: 'demo1',
      demo1: { widthM: preset.widthM, lengthM: preset.lengthM, rackCount: preset.rackCount, oakPercent: preset.oakPercent, beechPercent: preset.beechPercent, matureEdge: preset.matureEdge, seed: preset.seed },
      economyEnabled: false,
      confirmDiscardUnsaved: true,
    });
    const builderView = (await api('api/multi/view')).json;
    assert.equal(store.isScenarioTwoWoodland(builderView.recipe), false);
    await api('api/multi/scenario-two', undefined, 409);

    const s1 = lessons01.LESSON.starter;
    await api('api/multi/woodland/new', {
      fence: await currentFence(),
      choice: 'custom',
      presetId: null,
      recipe: { widthM: s1.widthM, lengthM: s1.lengthM, laneCount: s1.laneCount, startAgeYears: s1.startAgeYears, stemsPerHa: s1.stemsPerHa, seed: s1.seed, speciesMix: s1.speciesMix, oakPercent: s1.oakPercent, beechPercent: s1.beechPercent },
      builder: null,
      economyEnabled: false,
      confirmDiscardUnsaved: true,
      siteMoisture: s1.siteMoisture,
    });
    const s1View = (await api('api/multi/view')).json;
    assert.equal(s1View.view.areas.length, 2);
    assert.equal(s1View.economyEnabled, false);
    assert.equal(checks.CHECKS.woodlandIsStarter({ recipe: s1View.recipe, economyEnabled: s1View.economyEnabled, scenarioOneReplica: false }, { starter: s1 }), true,
      'Scenario 1 starter check passes on live Scenario 1 woodland');
    await api('api/multi/scenario-two', undefined, 409);
  });
} finally {
  await stopServer(server);
  await rm(scratch, { recursive: true, force: true }).catch(() => {});
}

if (err.trim()) console.log('server stderr (trimmed): ' + err.trim().slice(0, 200));
console.log('STAGE4-LIVE-CONTRACT passed=' + passed + ' failed=' + failed);
process.exit(failed === 0 ? 0 : 1);
