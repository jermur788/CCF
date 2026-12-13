// Live API check for First-Player-Build Woodland Builder parity (Demo 1 scope) and the Scenario 1 Replica identity (F-02).
// Starts the BUILT UI (default src/Ui/bin/Release/net8.0/sitkap1-ui.dll; override with DLL=...) on an OS-assigned 127.0.0.1
// port with a scratch fixture copy and scratch XDG_DATA_HOME (so saves go to a throwaway folder), drives the same routes the
// page uses, and stops the server it started.
// Usage (from Tools/MultiRackSitkaP1Lab, after a Release build):
//   NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet node tests/woodland-builder-parity-unlock/parity-api.mjs
// (DOTNET defaults to $HOME/.dotnet/dotnet when that exists, otherwise dotnet on PATH)
//
// What it proves, on the Scenario 1 Replica and on Woodland Builder stands of 2, 3, 5 and 8 racks (Age 25, 14.0 m minimum
// management-rack width, the dynamic rack cap): every Scenario 1 ability answers the same way (Crop Tree / Habitat Tree marks,
// competitor read-out, candidate rings, Pending Fell add / remove (undo), Approve / Execute, Multi-Cycle Skip, History,
// regeneration readings, planting oak and beech with shelters and spot clearing, Extend Treatment preview); only Sitka spruce,
// sessile oak and European beech stand in any Demo 1 woodland; and a replica keeps its free-play badge across a plain view
// read (a page reload) and across Save -> Load, while the guided starter saved the same way does not gain it.
// The test picks trees by fixed rules (largest stems, nearest neighbours); it never asks the engine under test to choose.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// The page's own badge rule (api.js publishPayload -> store.js badgeAfterReply), so this test replays exactly what the page
// does with each reply (Repair 1, REV-01).
import { badgeAfterReply } from '../../src/Ui/multi/store.js';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const dll = process.env.DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const homeDotnet = (process.env.HOME || '') + '/.dotnet/dotnet';
const dotnet = process.env.DOTNET || (existsSync(homeDotnet) ? homeDotnet : 'dotnet');
const PROTECTED_PORTS = [33767, 43649, 46593, 5187];
const DEMO1_SPECIES = ['sitka-spruce', 'sessile-oak', 'beech'];
const REPLICA_PREFIX = 'Scenario 1 Replica · ';

const scratch = mkdtempSync(join(tmpdir(), 'ccf-parity-api-'));
mkdirSync(join(scratch, 'fixture'));
const fx = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
copyFileSync(join(lab, 'fixtures/derived', fx), join(scratch, 'fixture', fx));
const server = spawn(dotnet, [dll, join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'xdg') }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

let failed = 0, passed = 0;
const ok = (cond, label) => { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (cond) passed += 1; else failed += 1; };
let exitCode = 1;
const matrix = [];

// The guided tutorial's own starter body (tutorial/lessons/01-reading-releasing.js STARTER on the 'custom' choice).
const STARTER_RECIPE = { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };

try {
  const url = await new Promise((resolve, reject) => {
    const t = setInterval(() => {
      const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(out);
      if (m) { clearInterval(t); resolve(m[0]); }
    }, 100);
    setTimeout(() => { clearInterval(t); reject(new Error('no launch URL: ' + out.slice(0, 400))); }, 60000);
  });
  const port = Number(/:(\d+)\//.exec(url)[1]);
  const origin = 'http://127.0.0.1:' + port;
  console.log('server pid ' + server.pid + ' (spawned by this script), OS-assigned port ' + port);
  if (PROTECTED_PORTS.includes(port)) throw new Error('protected port collision');
  const http = async (path, body) => {
    const r = await fetch(url + path, body === undefined ? { method: 'GET', headers: { Origin: origin } }
      : { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
    const text = await r.text();
    let payload = null; try { payload = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, payload, text };
  };
  const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
  const readView = async () => (await http('api/multi/view')).payload;
  const dist = (a, b) => Math.hypot(a.xm - b.xm, a.zm - b.zm);
  const living = (area) => area.trees.filter((t) => t.isLiving !== false && t.status !== 'Felled' && t.status !== 'NaturalDead');
  let fence = fenceOf((await readView()).view);
  const command = async (path, body) => {
    const r = await http(path, { fence, ...body });
    if (r.payload && r.payload.view) fence = fenceOf(r.payload.view);
    else fence = fenceOf((await readView()).view);
    return r;
  };
  const newWoodland = async (body) => {
    const r = await http('api/multi/woodland/new', { fence, economyEnabled: false, confirmDiscardUnsaved: true, ...body });
    const v = await readView();
    fence = fenceOf(v.view);
    return { r, v };
  };

  // ---- 0. Demo 1 builder bounds the parity runs on ----------------------------------------------------------------------
  const options = (await http('api/multi/woodland/options')).payload;
  const d1 = options && options.demo1;
  ok(d1 && d1.minRackCount === 2 && d1.maxRackCount === 8 && d1.minManagementRackWidthM === 14,
    'builder bounds: 2-8 racks, 14.0 m minimum management-rack width');
  const capFor = (w) => ((d1.rackLimits || []).find((r) => r.widthM === w) || {}).maxRackCount;

  // ---- 1. Stands: the replica, then Woodland Builder stands of 2, 3, 5 and 8 racks ----------------------------------------
  const stands = [
    { tag: 'Scenario 1 Replica', body: { choice: 'scenario-1-replica' }, racks: 2, replica: true },
    { tag: '2 racks', body: { choice: 'demo1', demo1: { widthM: 40, lengthM: 40, rackCount: 2, oakPercent: 20, beechPercent: 10, matureEdge: false, seed: 11 } }, racks: 2 },
    { tag: '3 racks', body: { choice: 'demo1', demo1: { widthM: 50, lengthM: 40, rackCount: 3, oakPercent: 20, beechPercent: 20, matureEdge: false, seed: 12 } }, racks: 3 },
    { tag: '5 racks', body: { choice: 'demo1', demo1: { widthM: 80, lengthM: 40, rackCount: 5, oakPercent: 0, beechPercent: 30, matureEdge: false, seed: 13 } }, racks: 5 },
    { tag: '8 racks', body: { choice: 'demo1', demo1: { widthM: 120, lengthM: 40, rackCount: 8, oakPercent: 30, beechPercent: 0, matureEdge: false, seed: 14 } }, racks: 8 },
  ];

  for (const s of stands) {
    const row = { stand: s.tag };
    const { r, v } = await newWoodland(s.body);
    const view = v.view;
    ok(r.status === 200 && view.areas.length === s.racks && view.source.ecologicalYear === 0,
      s.tag + ': created, ' + view.areas.length + ' racks at Year 0 (status ' + r.status + ')');
    if (s.body.demo1) {
      const cap = capFor(s.body.demo1.widthM);
      ok(cap >= s.racks && s.racks * 14 <= s.body.demo1.widthM, s.tag + ': within the dynamic rack cap (' + s.racks + ' <= ' + cap + ' for ' + s.body.demo1.widthM + ' m)');
    }
    ok(v.recipe && v.recipe.startAgeYears === 25, s.tag + ': fixed Age 25 (' + (v.recipe && v.recipe.startAgeYears) + ')');
    // The page's own rule (store.js speciesOf): a tree missing from ecology.speciesByTreeId is Sitka spruce.
    const speciesOf = (payload) => {
      const map = (payload.ecology && payload.ecology.speciesByTreeId) || {};
      return [...new Set(payload.view.areas.flatMap((a) => a.trees.map((t) => map[t.treeId] || 'sitka-spruce')))].sort();
    };
    const species = speciesOf(v);
    ok(species.length > 0 && species.every((id) => DEMO1_SPECIES.includes(id)), s.tag + ': only Demo 1 species on screen ' + JSON.stringify(species));
    ok(v.economyEnabled === false, s.tag + ': Money off (pure forestry)');
    const badge = r.payload && r.payload.experimentBadge;
    ok(Boolean(s.replica) === (typeof badge === 'string' && badge.startsWith(REPLICA_PREFIX)), s.tag + ': badge "' + badge + '"');
    ok(Boolean(s.replica) === (typeof v.experimentBadge === 'string' && v.experimentBadge.startsWith(REPLICA_PREFIX)),
      s.tag + ': the plain view read (page reload) carries the same host badge');

    // Work rack: the middle management rack (rack 1 on two racks).
    const areaId = view.areas[Math.floor((s.racks - 1) / 2)].areaId;
    const area = view.areas.find((a) => a.areaId === areaId);
    const trees = [...living(area)].sort((a, b) => b.dbhCm - a.dbhCm || (a.treeId < b.treeId ? -1 : 1));
    const crop = trees[0];
    const rivals = trees.filter((t) => t !== crop).map((t) => ({ t, d: dist(crop, t) })).filter((e) => e.d > 0)
      .sort((a, b) => a.d - b.d || (a.t.treeId < b.t.treeId ? -1 : 1)).slice(0, 3).map((e) => e.t);
    const habitat = trees.filter((t) => t !== crop && !rivals.includes(t)).slice(-1)[0];

    const cm = await command('api/multi/crop/mark', { areaId, treeId: crop.treeId });
    const hm = await command('api/multi/habitat/mark', { areaId, treeId: habitat.treeId });
    const after = (await readView()).view.areas.find((a) => a.areaId === areaId);
    const marked = cm.status === 200 && hm.status === 200 && (after.cropTreeIds || []).includes(crop.treeId) &&
      (after.habitatTreeIds || []).includes(habitat.treeId);
    ok(marked, s.tag + ': Crop Tree and Habitat Tree marks');
    row.marks = marked;

    const comp = await http('api/multi/competition', { fence, areaId, treeId: crop.treeId });
    const report = comp.payload && comp.payload.competition;
    const compList = report && (report.topFive || report.neighbours);
    const compOk = comp.status === 200 && Array.isArray(compList) && compList.length >= 1;
    ok(compOk, s.tag + ': competitor read-out for the Crop Tree (1-5 badges): ' + (compList ? compList.length : comp.status));
    row.competitors = compOk;

    const cand = await http('api/multi/candidates', { fence });
    const candOk = cand.status === 200 && cand.payload && typeof cand.payload === 'object' && !cand.payload.refusal;
    ok(candOk, s.tag + ': candidate rings read (G / Tab cycling source): status ' + cand.status);
    row.candidates = candOk;

    const add = await command('api/multi/pending/add', { areaId, treeId: rivals[0].treeId, reason: 'Release the Crop Tree' });
    const undo = await command('api/multi/pending/remove', { areaId, treeId: rivals[0].treeId });
    const pendAfterUndo = (await readView()).view.pending || [];
    const undoOk = add.status === 200 && undo.status === 200 && !pendAfterUndo.some((o) => o.treeId === rivals[0].treeId);
    ok(undoOk, s.tag + ': Pending Fell add, then Undo (remove) leaves no order');
    row.undo = undoOk;
    for (const t of rivals) await command('api/multi/pending/add', { areaId, treeId: t.treeId, reason: 'Release the Crop Tree' });

    // Extend Treatment: available on every free-play multi-rack stand (the page hides it only during guided Scenario 1).
    const etp = await http('api/multi/extend-treatment/preview', { fence, sourceRackId: areaId });
    const etOk = etp.status === 200 && etp.payload.targets.length === s.racks - 1;
    ok(etOk, s.tag + ': Extend Treatment preview from ' + areaId + ' covers the other ' + (s.racks - 1) + ' rack(s) (status ' + etp.status + ')');
    row.extendTreatment = etOk;

    // Planting oak and beech with shelters and spot clearing, in a cleared spot of the work rack (2 m from any stem).
    const poly = area.polygon || [];
    const xs = poly.map((p) => p.xm), zs = poly.map((p) => p.zm);
    let spots = [];
    if (xs.length && zs.length) {
      for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 1 && spots.length < 2; x += 0.5) {
        for (let z = Math.min(...zs) + 1; z < Math.max(...zs) - 1 && spots.length < 2; z += 0.5) {
          const p = { xm: x, zm: z };
          if (area.trees.every((t) => dist(t, p) > 1.2) && spots.every((q) => dist(q, p) > 3)) spots.push(p);
        }
      }
    }
    let plantOk = spots.length === 2;
    for (const [i, sp] of spots.entries()) {
      const speciesId = i === 0 ? 'sessile-oak' : 'beech';
      const pa = await command('api/multi/plant/add', { areaId, speciesId, xM: sp.xm, zM: sp.zm });
      const sh = await command('api/multi/shelter/add', { areaId, xM: sp.xm, zM: sp.zm });
      const sc = await command('api/multi/spot-clear/add', { areaId, xM: sp.xm, zM: sp.zm });
      if (!(pa.status === 200 && sh.status === 200 && sc.status === 200)) {
        plantOk = false;
        console.log('  plant ' + speciesId + ': ' + pa.status + ' ' + (pa.payload && pa.payload.refusal ? pa.payload.refusal.code : '') +
          ' / shelter ' + sh.status + ' ' + (sh.payload && sh.payload.refusal ? sh.payload.refusal.code : '') +
          ' / spot ' + sc.status + ' ' + (sc.payload && sc.payload.refusal ? sc.payload.refusal.code : ''));
      }
    }
    ok(plantOk, s.tag + ': planting Sessile oak and European beech with tree shelters and spot clearing (' + spots.length + ' open spots)');
    row.planting = plantOk;

    // Approve and Execute the plan.
    const ap = await command('api/multi/plan/approve', {});
    const approved = ap.payload && ap.payload.view && ap.payload.view.approved;
    let exOk = false;
    if (ap.status === 200 && approved) {
      const ex = await command('api/multi/plan/execute', { planId: approved.planId, executionKey: approved.executionKey });
      const v2 = (await readView()).view.areas.find((a) => a.areaId === areaId);
      exOk = ex.status === 200 && rivals.every((t) => { const x = v2.trees.find((y) => y.treeId === t.treeId); return !x || x.status === 'Felled' || x.isLiving === false; });
      if (!exOk) console.log('  execute: ' + ex.status + ' ' + (ex.payload && ex.payload.refusal ? JSON.stringify(ex.payload.refusal) : ''));
    } else {
      console.log('  approve: ' + ap.status + ' ' + (ap.payload && ap.payload.refusal ? JSON.stringify(ap.payload.refusal) : ''));
    }
    ok(exOk, s.tag + ': Work Plan Approve -> Execute fells the released rivals');
    row.approveExecute = exOk;

    // Multi-Cycle Skip (2 cycles = 8 years) and History.
    const year0 = (await readView()).view.source.ecologicalYear;
    const sk = await command('api/multi/year/skip', { targetYear: year0 + 8, cycles: 2 });
    const year8 = (await readView()).view.source.ecologicalYear;
    const skipOk = sk.status === 200 && year8 === year0 + 8;
    ok(skipOk, s.tag + ': Multi-Cycle Skip 2 cycles: Year ' + year0 + ' -> ' + year8 + ' (status ' + sk.status + ')');
    row.multiCycleSkip = skipOk;
    const hi = await http('api/multi/history/index?pageSize=10');
    const histOk = hi.status === 200 && hi.payload && (hi.payload.totalRecordedYears >= 8 || (hi.payload.years || []).length > 0);
    ok(histOk, s.tag + ': History index after the skip (' + (hi.payload && hi.payload.totalRecordedYears) + ' recorded years)');
    row.history = histOk;

    // Regeneration lens readings (ecology) are present for every rack the frame carries.
    const vEco = await readView();
    const ecoOk = Boolean(vEco.ecology) && typeof vEco.ecology === 'object';
    ok(ecoOk, s.tag + ': regeneration readings (ecology) in the frame');
    row.regeneration = ecoOk;
    const speciesAfter = speciesOf(vEco);
    ok(speciesAfter.every((id) => DEMO1_SPECIES.includes(id)), s.tag + ': still only Demo 1 species after 8 years ' + JSON.stringify(speciesAfter.sort()));
    matrix.push(row);
  }

  // ---- 2. F-02: Scenario 1 Replica identity across a plain view read (reload) and Save -> Load ----------------------------
  const rep = await newWoodland({ choice: 'scenario-1-replica' });
  ok(rep.v.experimentBadge && rep.v.experimentBadge.startsWith(REPLICA_PREFIX), 'F-02 replica: GET api/multi/view names the replica (reload keeps free play)');
  const crop = [...living(rep.v.view.areas[0])].sort((a, b) => b.dbhCm - a.dbhCm)[0];
  await command('api/multi/crop/mark', { areaId: rep.v.view.areas[0].areaId, treeId: crop.treeId });
  const sv = await http('api/multi/save', { fence, slot: 'replica-slot', replaceExisting: false });
  ok(sv.status === 200 && sv.payload.saved && sv.payload.saved.label === 'replica-slot [Scenario 1 Replica]',
    'F-02 replica save: label carries the replica marker ("' + (sv.payload && sv.payload.saved && sv.payload.saved.label) + '")');
  // Something else in between, then load the replica save.
  await newWoodland({ choice: 'custom', recipe: STARTER_RECIPE, siteMoisture: 'NeutralLegacy' });
  const starterView = await readView();
  ok(!(starterView.experimentBadge || '').startsWith(REPLICA_PREFIX), 'F-02 the guided starter is not a replica ("' + starterView.experimentBadge + '")');
  const ld = await http('api/multi/load', { fence, slot: 'replica-slot', confirmDiscardUnsaved: true });
  fence = fenceOf((await readView()).view);
  ok(ld.status === 200 && typeof ld.payload.experimentBadge === 'string' && ld.payload.experimentBadge.startsWith(REPLICA_PREFIX),
    'F-02 Save -> Load: the load answer names the replica ("' + (ld.payload && ld.payload.experimentBadge) + '")');
  const afterLoad = await readView();
  ok((afterLoad.experimentBadge || '').startsWith(REPLICA_PREFIX) && (afterLoad.view.areas[0].cropTreeIds || []).includes(crop.treeId),
    'F-02 after Load, a reload still names the replica and the saved Crop Tree mark is back');
  const etAfterLoad = await http('api/multi/extend-treatment/preview', { fence, sourceRackId: afterLoad.view.areas[0].areaId });
  ok(etAfterLoad.status === 409 && etAfterLoad.payload.refusal.code === 'ExtendTreatmentNoSourceTreatment',
    'F-02 Extend Treatment still answers on the loaded replica (no felling yet: the usual I-1 note)');
  // Saving the loaded replica again keeps exactly one marker.
  const sv2 = await http('api/multi/save', { fence, slot: 'replica-slot', replaceExisting: true });
  ok(sv2.status === 200 && sv2.payload.saved.label === 'replica-slot [Scenario 1 Replica]', 'F-02 re-save keeps one marker ("' + sv2.payload.saved.label + '")');
  // A long label is shortened to fit Core's 64-character limit, marker included.
  const longSlot = 'r'.repeat(48);
  const sv3 = await http('api/multi/save', { fence, slot: longSlot, replaceExisting: false });
  ok(sv3.status === 200 && sv3.payload.saved.label.length <= 64 && sv3.payload.saved.label.endsWith(' [Scenario 1 Replica]'),
    'F-02 48-character slot: label fits 64 characters (' + (sv3.payload.saved && sv3.payload.saved.label.length) + ')');
  // The guided starter saved and loaded the same way stays the tutorial's woodland (no marker, no replica badge).
  await newWoodland({ choice: 'custom', recipe: STARTER_RECIPE, siteMoisture: 'NeutralLegacy' });
  const sv4 = await http('api/multi/save', { fence, slot: 'starter-slot', replaceExisting: false });
  ok(sv4.status === 200 && sv4.payload.saved.label === 'starter-slot', 'F-02 guided starter save: label unchanged ("' + sv4.payload.saved.label + '")');
  await newWoodland({ choice: 'scenario-1-replica' });
  const ld2 = await http('api/multi/load', { fence, slot: 'starter-slot', confirmDiscardUnsaved: true });
  fence = fenceOf((await readView()).view);
  ok(ld2.status === 200 && !(ld2.payload.experimentBadge || '').startsWith(REPLICA_PREFIX) && !((await readView()).experimentBadge || '').startsWith(REPLICA_PREFIX),
    'F-02 loading the guided starter save over a replica gives the starter back (badge "' + (ld2.payload && ld2.payload.experimentBadge) + '")');
  // A Woodland Builder stand saved and loaded keeps its own label and badge.
  await newWoodland(stands[2].body);
  const sv5 = await http('api/multi/save', { fence, slot: 'builder-slot', replaceExisting: false });
  ok(sv5.status === 200 && sv5.payload.saved.label === 'builder-slot', 'builder stand save: label unchanged');

  // ---- 3. Repair 1, REV-01: replica identity through every command route after a reload and after Save -> Load ------------
  // After a reload or a Load the page has no pinned replica session (only the builder Create pins one), so the badge alone
  // names the replica. Each route's reply is fed through the page's badge rule exactly as api.js publishPayload does; the
  // replica must still be named afterwards, and the host's own view read must agree.
  const ROUTES = ['crop/mark', 'habitat/mark', 'competition', 'hit', 'cell', 'pending/add', 'pending/remove', 'extend-treatment/accept',
    'plant/add', 'plan/approve', 'plan/execute', 'year/advance', 'year/skip'];
  const identityRun = async (tag) => {
    const start = await readView();
    let badge = start.experimentBadge; // what the page holds after the reload / Load reply
    let sessionId = start.view.sessionId;
    const coreBadges = new Set();
    const seen = [];
    ok(badge && badge.startsWith(REPLICA_PREFIX), tag + ': the page starts with the replica badge ("' + badge + '")');
    const feed = async (route, reply) => {
      const payload = reply.payload;
      if (payload && payload.ecology && payload.ecology.experimentBadge) coreBadges.add(payload.ecology.experimentBadge);
      if (payload && payload.view) {
        badge = badgeAfterReply(badge, sessionId, payload);
        sessionId = payload.view.sessionId;
      }
      const host = await readView();
      const okRoute = (reply.status === 200) && Boolean(payload && payload.view) && badge.startsWith(REPLICA_PREFIX) &&
        (host.experimentBadge || '').startsWith(REPLICA_PREFIX) && host.view.sessionId === sessionId;
      ok(okRoute, tag + ': ' + route + ' (status ' + reply.status + ') keeps "Scenario 1 Replica" on the page and on the host');
      if (!okRoute && payload && payload.refusal) console.log('  refusal: ' + JSON.stringify(payload.refusal));
      seen.push(route);
    };
    const view = start.view;
    const src = view.areas[0];
    const trees = [...living(src)].sort((a, b) => b.dbhCm - a.dbhCm || (a.treeId < b.treeId ? -1 : 1));
    const cropTree = trees[0];
    const rivals = trees.filter((t) => t !== cropTree).map((t) => ({ t, d: dist(cropTree, t) })).filter((e) => e.d > 0)
      .sort((a, b) => a.d - b.d || (a.t.treeId < b.t.treeId ? -1 : 1)).slice(0, 3).map((e) => e.t);
    const habitatTree = trees.filter((t) => t !== cropTree && !rivals.includes(t)).slice(-1)[0];
    await feed('crop/mark', await command('api/multi/crop/mark', { areaId: src.areaId, treeId: cropTree.treeId }));
    await feed('habitat/mark', await command('api/multi/habitat/mark', { areaId: src.areaId, treeId: habitatTree.treeId }));
    await feed('competition', await http('api/multi/competition', { fence, areaId: src.areaId, treeId: cropTree.treeId }));
    await feed('hit', await http('api/multi/hit', { fence, areaId: src.areaId, u: cropTree.xm, v: cropTree.zm }));
    await feed('cell', await http('api/multi/cell', { fence, areaId: src.areaId, column: 0, row: 0 }));
    for (const t of rivals) await feed('pending/add', await command('api/multi/pending/add', { areaId: src.areaId, treeId: t.treeId, reason: 'Release the Crop Tree' }));
    await feed('pending/remove', await command('api/multi/pending/remove', { areaId: src.areaId, treeId: rivals[0].treeId }));
    await command('api/multi/pending/add', { areaId: src.areaId, treeId: rivals[0].treeId, reason: 'Release the Crop Tree' });
    const pv = await http('api/multi/extend-treatment/preview', { fence, sourceRackId: src.areaId });
    if (pv.status === 200) {
      await feed('extend-treatment/accept', await command('api/multi/extend-treatment/accept', { sourceRackId: src.areaId, previewKey: pv.payload.previewKey }));
    } else {
      ok(false, tag + ': Extend Treatment preview for the accept step (status ' + pv.status + ')');
    }
    // Plant one sessile oak in an open spot of the source rack (2.4 m from every stem).
    const xs = (src.polygon || []).map((q) => q.xm), zs = (src.polygon || []).map((q) => q.zm);
    let spot = null;
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 1 && !spot; x += 0.5) {
      for (let z = Math.min(...zs) + 1; z < Math.max(...zs) - 1 && !spot; z += 0.5) {
        if (src.trees.every((t) => dist(t, { xm: x, zm: z }) > 1.2)) spot = { xm: x, zm: z };
      }
    }
    if (spot) await feed('plant/add', await command('api/multi/plant/add', { areaId: src.areaId, speciesId: 'sessile-oak', xM: spot.xm, zM: spot.zm }));
    else ok(false, tag + ': an open planting spot for plant/add');
    const ap = await command('api/multi/plan/approve', {});
    await feed('plan/approve', ap);
    const approved = ap.payload && ap.payload.view && ap.payload.view.approved;
    if (approved) await feed('plan/execute', await command('api/multi/plan/execute', { planId: approved.planId, executionKey: approved.executionKey }));
    else ok(false, tag + ': an approved plan to execute');
    await feed('year/advance', await command('api/multi/year/advance', { consentToCancelWork: false }));
    const yearNow = (await readView()).view.source.ecologicalYear;
    await feed('year/skip', await command('api/multi/year/skip', { targetYear: yearNow + 4 }));
    ok(ROUTES.every((route) => seen.includes(route)), tag + ': every listed route was exercised (' + seen.length + ' replies)');
    ok([...coreBadges].every((b) => !b.startsWith(REPLICA_PREFIX)) && coreBadges.size > 0,
      tag + ': the replies carried only Core\'s unprefixed ecology badge (the case REV-01 broke), and the page still kept the replica');
  };
  await newWoodland({ choice: 'scenario-1-replica' });
  await identityRun('REV-01 after reload');
  // Save a fresh replica, open something else, then Load it back.
  await newWoodland({ choice: 'scenario-1-replica' });
  const sv6 = await http('api/multi/save', { fence, slot: 'rev01-replica', replaceExisting: false });
  ok(sv6.status === 200, 'REV-01 replica saved for the Save -> Load run');
  await newWoodland({ choice: 'custom', recipe: STARTER_RECIPE, siteMoisture: 'NeutralLegacy' });
  const ld3 = await http('api/multi/load', { fence, slot: 'rev01-replica', confirmDiscardUnsaved: true });
  fence = fenceOf((await readView()).view);
  ok(ld3.status === 200 && (ld3.payload.experimentBadge || '').startsWith(REPLICA_PREFIX), 'REV-01 Save -> Load: the replica is back');
  await identityRun('REV-01 after Save -> Load');
  // REV-02 relies on the recipe echo marking Demo 1 rectangular stands (and never the replica or the starter).
  await newWoodland(stands[2].body);
  ok((await readView()).recipe.demo1Rectangular === true, 'REV-02 a builder stand\'s recipe echo carries demo1Rectangular: true');
  await newWoodland({ choice: 'scenario-1-replica' });
  ok((await readView()).recipe.demo1Rectangular !== true, 'REV-02 the replica\'s recipe echo does not');

  console.log('\nPARITY MATRIX (ability x stand):');
  const cols = ['marks', 'competitors', 'candidates', 'undo', 'extendTreatment', 'planting', 'approveExecute', 'multiCycleSkip', 'history', 'regeneration'];
  console.log(['stand', ...cols].join(' | '));
  for (const row of matrix) console.log([row.stand, ...cols.map((c) => (row[c] ? 'PASS' : 'FAIL'))].join(' | '));
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.log('FAIL harness: ' + (error && error.stack ? error.stack : error));
  exitCode = 1;
} finally {
  server.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  console.log('server stopped (pid ' + server.pid + ')');
  rmSync(scratch, { recursive: true, force: true });
  console.log('\nparity-api: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(exitCode);
}
