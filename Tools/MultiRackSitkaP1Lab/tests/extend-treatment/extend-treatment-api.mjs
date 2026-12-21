// Live API contract for Extend Treatment (extrapolation Part 2) and the Scenario 1 Replica builder card.
// Starts the BUILT UI (default src/Ui/bin/Release/net8.0/sitkap1-ui.dll; override with DLL=...) on an OS-assigned 127.0.0.1
// port with a scratch fixture copy and scratch XDG_DATA_HOME, drives api/multi/woodland/*, api/multi/extend-treatment/* and
// the ordinary mark / Work Plan commands, and stops the server it started.
// Usage (from Tools/MultiRackSitkaP1Lab, after a Release build):
//   NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/extend-treatment/extend-treatment-api.mjs
// (needs dotnet 8; set DOTNET to override, otherwise $HOME/.dotnet/dotnet when executable, otherwise dotnet on PATH)
//
// The sample treatments below are chosen by fixed test rules from the session's own trees (largest stems at least 8 m apart
// as Crop Trees, their strongest neighbours within 4 m as Pending Fells), never by the engine under test.
import { spawn } from 'node:child_process';
import { accessSync, constants as fsConstants, copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const dll = process.env.DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
// DOTNET resolution, in order: $DOTNET, then $HOME/.dotnet/dotnet when it is an executable file, then `dotnet` on PATH
// (for example /usr/bin/dotnet).
function resolveDotnet() {
  if (process.env.DOTNET?.trim()) return process.env.DOTNET;
  const home = process.env.HOME;
  if (home) {
    const homeDotnet = join(home, '.dotnet', 'dotnet');
    try { accessSync(homeDotnet, fsConstants.X_OK); if (statSync(homeDotnet).isFile()) return homeDotnet; } catch { /* not there */ }
  }
  return 'dotnet';
}
const dotnet = resolveDotnet();
console.log('dotnet: ' + dotnet);
const PROTECTED_PORTS = [34567, 33767, 43649, 46593, 5187];

const scratch = mkdtempSync(join(tmpdir(), 'ccf-extend-api-'));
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

// The guided tutorial's own starter body (tutorial/lessons/01-reading-releasing.js STARTER, sent by woodland.js
// createStarterWoodland on the 'custom' choice).
const STARTER_RECIPE = { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };

try {
  const url = await new Promise((resolve, reject) => {
    const t = setInterval(() => {
      const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(out);
      if (m) { clearInterval(t); resolve(m[0]); }
    }, 100);
    setTimeout(() => { clearInterval(t); reject(new Error('no launch URL: ' + out)); }, 60000);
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
  const livingIn = (view, areaId) => view.areas.find((a) => a.areaId === areaId).trees.filter((t) => t.isLiving !== false);
  const habitatOf = (area) => area.habitatTreeIds || [];
  // The state Extend Treatment must never change on a preview: the whole view and Stage 4 read-out, byte for byte.
  const stateKey = (payload) => JSON.stringify({ view: payload.view, stage4: payload.stage4 });
  let fence = fenceOf((await readView()).view);

  const command = async (path, body) => {
    const r = await http(path, { fence, ...body });
    if (r.payload && r.payload.view) fence = fenceOf(r.payload.view);
    return r;
  };
  const newWoodland = async (body) => {
    const r = await http('api/multi/woodland/new', { fence, economyEnabled: false, confirmDiscardUnsaved: true, ...body });
    const v = await readView();
    fence = fenceOf(v.view);
    return { r, v };
  };

  // Test-only sample: Crop Trees greedy by DBH at least 8 m apart, each with its strongest neighbours within 4 m as Pending Fells.
  async function markSample(areaId, crops, rivalsPerCrop, habitat) {
    const v = (await readView()).view;
    const trees = livingIn(v, areaId);
    const cropList = [];
    for (const t of [...trees].sort((a, b) => b.dbhCm - a.dbhCm || (a.treeId < b.treeId ? -1 : 1))) {
      if (cropList.length === crops) break;
      if (cropList.every((o) => dist(o, t) >= 8)) cropList.push(t);
    }
    for (const c of cropList) await command('api/multi/crop/mark', { areaId, treeId: c.treeId });
    const pending = await markRivals(areaId, trees, cropList, rivalsPerCrop, 4);
    let habitatId = null;
    if (habitat) {
      const h = trees.filter((t) => !cropList.includes(t) && !pending.includes(t.treeId))
        .sort((a, b) => Math.min(...cropList.map((o) => dist(o, b))) - Math.min(...cropList.map((o) => dist(o, a))) || (a.treeId < b.treeId ? -1 : 1))[0];
      await command('api/multi/habitat/mark', { areaId, treeId: h.treeId });
      habitatId = h.treeId;
    }
    return { crops: cropList.map((t) => t.treeId), pending, habitatId };
  }
  async function markRivals(areaId, trees, cropList, rivalsPerCrop, radius) {
    const pending = [];
    for (const c of cropList) {
      const rivals = trees.filter((t) => !cropList.includes(t) && !pending.includes(t.treeId))
        .map((t) => ({ t, d: dist(c, t) })).filter((e) => e.d > 0 && e.d <= radius)
        .sort((a, b) => b.t.dbhCm / b.d - a.t.dbhCm / a.d || (a.t.treeId < b.t.treeId ? -1 : 1)).slice(0, rivalsPerCrop);
      for (const { t } of rivals) {
        await command('api/multi/pending/add', { areaId, treeId: t.treeId, reason: 'Sample release around a Crop Tree' });
        pending.push(t.treeId);
      }
    }
    return pending;
  }
  const previewBody = (sourceRackId, targetRackIds) => ({ fence, sourceRackId, ...(targetRackIds ? { targetRackIds } : {}) });
  const proposedIds = (p) => p.targets.flatMap((t) => [...t.cropTreeIds, ...t.habitatTreeIds, ...t.removals.map((r) => r.treeId)]);
  const inStrip = (t, c) => t.xm >= c.westXM && t.xm <= c.eastXM && t.zm >= c.southZM && t.zm <= c.northZM;
  // Every proposed tree, located in the view, is outside every cleared extraction rack.
  const proposalsOutside = (view, preview, corridors) => {
    const all = view.areas.flatMap((a) => a.trees);
    return proposedIds(preview).filter((id) => { const t = all.find((x) => x.treeId === id); return !t || corridors.some((c) => inStrip(t, c)); });
  };
  // "basal area" is the forestry measure, not a name for a rack; every other "area" / "lane" is banned in player copy.
  const BANNED = /\blanes?\b|\bareas?\b|\[E\]|\[C\]/i;
  const copyOf = (p) => [p.note, p.source.windowText, p.source.tendencyText,
    ...p.targets.flatMap((t) => [t.rackLabel, t.classificationLabel, t.summary, ...t.warnings, ...t.reasons])].join(' | ')
    .replace(/basal area/gi, 'basal-measure');

  // ---- 1. Scenario 1 Replica: options card, preview, identical stand in free play ----------------------------------------
  const options = (await http('api/multi/woodland/options')).payload;
  const replica = options && options.demo1 && options.demo1.scenarioOneReplica;
  ok(options.demo1.presets.length === 3, 'the three Demo 1 presets are unchanged (' + options.demo1.presets.length + ')');
  ok(replica && replica.presetId === 'scenario-1-replica' && replica.title === 'Scenario 1 Replica' && replica.livingTrees === 246 &&
    replica.values.widthM === 40 && replica.values.lengthM === 40 && replica.values.rackCount === 2 && replica.values.seed === 20261130,
  'options.demo1.scenarioOneReplica: 40 x 40 m, 2 racks, seed 20261130, ' + (replica && replica.livingTrees) + ' living trees');
  const rp = (await http('api/multi/woodland/preview', { scenarioOneReplica: true })).payload;
  const rpd = rp && rp.demo1;
  ok(rp && rp.valid && rpd && rpd.livingTrees === 246 && rpd.racks.length === 2 && rpd.startAgeYears === 25 && rpd.scenarioOneReplica === true &&
    rpd.oakTrees === 0 && rpd.beechTrees === 0 && rpd.sitkaTrees === 246,
  'replica preview: 246 living pure Sitka trees in 2 racks at Age 25');
  const starterStrip = (rpd && rpd.extractionCorridors) || [];
  ok(starterStrip.length === 1 && starterStrip[0].westXM === 18 && starterStrip[0].eastXM === 22 && starterStrip[0].southZM === 0 && starterStrip[0].northZM === 40,
    'replica preview carries the central cleared extraction rack x 18-22 m: ' + JSON.stringify(starterStrip.map((c) => [c.westXM, c.eastXM])));

  const guided = await newWoodland({ choice: 'custom', recipe: STARTER_RECIPE, siteMoisture: 'NeutralLegacy' });
  const guidedTrees = guided.v.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving !== false).map((t) => [a.areaId, t.treeId, t.xm, t.zm, t.dbhCm, t.heightM]));
  ok(guided.r.status === 200 && guidedTrees.length === 246, 'guided Scenario 1 starter (tutorial body on the custom choice): ' + guidedTrees.length + ' living trees');
  ok(guided.v.view.areas.length === 2 && guided.v.view.areas.every(a => livingIn(guided.v.view, a.areaId).length === 123),
    'guided starter has 123 living trees in each rack');
  // The guided hand release and the blocked target exercise the real structural reason and shortfall DTOs.
  await command('api/multi/crop/mark', { areaId: 'MA-A', treeId: 'MA-A-0099' });
  await command('api/multi/pending/add', { areaId: 'MA-A', treeId: 'MA-A-0093', reason: 'Release' });
  await command('api/multi/habitat/mark', { areaId: 'MA-A', treeId: 'MA-A-0122' });
  const previewTarget = async () => (await http('api/multi/extend-treatment/preview', previewBody('MA-A'))).payload.targets[0];
  const matched = await previewTarget();
  ok(matched.habitatTreeIds.join() === 'MA-B-0013' && matched.habitatReasons['MA-B-0013'] === 'Forked stem' &&
    matched.habitatShortfall === 0, 'R2-13 is proposed with a structural reason');
  for (const tree of livingIn(guided.v.view, 'MA-B').filter(t => t.isHabitatCandidate)) {
    await command('api/multi/pending/add', { areaId: 'MA-B', treeId: tree.treeId, reason: 'Reserve structural candidate' });
  }
  const short = await previewTarget();
  ok(!short.habitatTreeIds.length && !Object.keys(short.habitatReasons).length && short.habitatShortfall === 1,
    'without an available structural candidate the target reports a shortfall of one');
  const guidedBadge = guided.r.payload && guided.r.payload.experimentBadge;
  const made = await newWoodland({ choice: 'scenario-1-replica' });
  const replicaTrees = made.v.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving !== false).map((t) => [a.areaId, t.treeId, t.xm, t.zm, t.dbhCm, t.heightM]));
  ok(made.r.status === 200 && made.v.view.areas.length === 2 && made.v.view.source.ecologicalYear === 0, 'replica created: 2 racks at Year 0');
  ok(replicaTrees.length === 246 && JSON.stringify(replicaTrees) === JSON.stringify(guidedTrees),
    'replica stand is identical to the guided starter: same 246 tree IDs, positions, DBH and heights');
  ok(made.v.view.sessionId !== guided.v.view.sessionId, 'the replica is a fresh session (not the tutorial session)');
  const rr = made.v.recipe;
  ok(rr && ['widthM', 'lengthM', 'laneCount', 'startAgeYears', 'stemsPerHa', 'seed', 'speciesMix'].every((k) => rr[k] === STARTER_RECIPE[k]) &&
    rr.presetId === null && made.v.economyEnabled === false,
  'replica recipe echo equals the Scenario 1 starter recipe, Money off');
  const replicaBadge = made.r.payload && made.r.payload.experimentBadge;
  ok(typeof replicaBadge === 'string' && replicaBadge.startsWith('Scenario 1 Replica · ') && typeof guidedBadge === 'string' &&
    !guidedBadge.startsWith('Scenario 1 Replica') && replicaBadge.slice('Scenario 1 Replica · '.length) === guidedBadge,
  'replica badge "' + replicaBadge + '" = "Scenario 1 Replica · " + guided badge "' + guidedBadge + '"');
  const currentOpt = (await http('api/multi/woodland/options')).payload.current;
  ok(currentOpt && currentOpt.experimentBadge === replicaBadge && currentOpt.areaCount === 2, 'options.current names the open woodland as the replica');
  const scopeRefused = await http('api/multi/woodland/new', { fence, choice: 'scenario-1-replica', economyEnabled: true, confirmDiscardUnsaved: true });
  ok(scopeRefused.status === 409 && scopeRefused.payload.refusal.code === 'Demo1BuilderScope', 'replica with Money on is refused (pure forestry)');
  fence = fenceOf((await readView()).view);

  // ---- 2. I-1 refusal: no current-year felling in the sample rack --------------------------------------------------------
  let before = await readView();
  const refusedPreview = await http('api/multi/extend-treatment/preview', previewBody('MA-A'));
  ok(refusedPreview.status === 409 && refusedPreview.payload.refusal.code === 'ExtendTreatmentNoSourceTreatment' &&
    /^Rack 1 has no felling this year to copy\./.test(refusedPreview.payload.refusal.message),
  'no felling in Rack 1: clean refusal "' + (refusedPreview.payload && refusedPreview.payload.refusal.message) + '"');
  ok(stateKey(await readView()) === stateKey(before), 'the refused preview changed nothing');
  const unknown = await http('api/multi/extend-treatment/preview', previewBody('MA-Z'));
  ok(unknown.status === 409 && unknown.payload.refusal.code === 'ExtendTreatmentUnknownRack', 'unknown sample rack refused: ' + unknown.payload.refusal.message);
  const stale = await http('api/multi/extend-treatment/preview', { ...previewBody('MA-A'), fence: { ...fence, planStateRevision: fence.planStateRevision + 7 } });
  ok(stale.status === 409 && stale.payload.refusal.code === 'PlayerPlanStateStale', 'a stale fence is refused on preview');

  // ---- 3. Rack 1 -> Rack 2 before felling (pending marks), with manual Rack 2 marks --------------------------------------
  const sample = await markSample('MA-A', 3, 2, true);
  ok(sample.crops.length === 3 && sample.pending.length >= 3 && sample.habitatId, 'sample in Rack 1: 3 Crop Trees, ' + sample.pending.length + ' Pending Fells, 1 Habitat Tree');
  const r2 = livingIn((await readView()).view, 'MA-B');
  const manualCrop = [...r2].sort((a, b) => b.dbhCm - a.dbhCm)[0].treeId;
  const manualHabitat = [...r2].sort((a, b) => a.dbhCm - b.dbhCm)[0].treeId;
  await command('api/multi/crop/mark', { areaId: 'MA-B', treeId: manualCrop });
  await command('api/multi/habitat/mark', { areaId: 'MA-B', treeId: manualHabitat });
  before = await readView();
  const pv = await http('api/multi/extend-treatment/preview', previewBody('MA-A'));
  const p = pv.payload;
  const t2 = p && p.targets && p.targets[0];
  ok(pv.status === 200 && p.source.rackId === 'MA-A' && p.source.window === 'BeforeFelling' && p.targets.length === 1 && t2.rackId === 'MA-B',
    'preview Rack 1 -> Rack 2 before felling: 200, window BeforeFelling, one target (Rack 2)');
  ok(t2 && t2.classification === 'Comparable' && t2.classificationLabel === 'Comparable' && t2.reasons.length === 0,
    'Rack 2 is Comparable (' + (t2 && t2.classification) + ')');
  ok(t2 && t2.cropTreeIds.length > 0 && t2.removals.length > 0,
    'proposals: ' + (t2 && t2.cropTreeIds.length) + ' Crop, ' + (t2 && t2.habitatTreeIds.length) + ' Habitat, ' + (t2 && t2.removals.length) + ' removals');
  ok(t2 && t2.manualCropMarksKept === 1 && t2.manualHabitatMarksKept === 1 && !proposedIds(p).includes(manualCrop) && !proposedIds(p).includes(manualHabitat),
    'manual Rack 2 marks are counted as kept (1 Crop, 1 Habitat) and never proposed');
  ok(t2 && /^\d+%$/.test(t2.projectedBasalAreaRemovalPercent) && Number(t2.projectedBasalAreaRemovalPercent.slice(0, -1)) <= 40 &&
    Number.isFinite(t2.residualBasalAreaM2PerHa) && t2.residualBasalAreaM2PerHa > 0,
  'basal area: ' + (t2 && t2.projectedBasalAreaRemovalPercent) + ' removed (<= 40%), ' + (t2 && t2.residualBasalAreaM2PerHa) + ' m2/ha left');
  ok(proposalsOutside((await readView()).view, p, starterStrip).length === 0, 'no proposed tree stands in the cleared extraction rack');
  ok(!BANNED.test(copyOf(p)), 'preview copy uses "rack", never "lane" / "area" / [E] / [C]: ' + copyOf(p).slice(0, 160));
  ok(stateKey(await readView()) === stateKey(before), 'state isolation: the whole view and Stage 4 read-out are byte-identical after the preview');
  const again = await http('api/multi/extend-treatment/preview', previewBody('MA-A', ['MA-B']));
  ok(again.status === 200 && again.payload.previewKey === p.previewKey, 'the preview is deterministic (same key with explicit target Rack 2)');
  // Dismiss is page-only: no request; the state stays exactly as it was.
  ok(stateKey(await readView()) === stateKey(before), 'Dismiss (no request) leaves the state untouched');

  // ---- 4. Accept: stale preview refused; valid Accept stages normal Pending orders atomically -----------------------------
  const staleKey = await http('api/multi/extend-treatment/accept', { ...previewBody('MA-A'), previewKey: 'f'.repeat(32) });
  ok(staleKey.status === 409 && staleKey.payload.refusal.code === 'ExtendTreatmentPreviewStale', 'Accept with a stale preview key is refused');
  const staleFence = await http('api/multi/extend-treatment/accept', { ...previewBody('MA-A'), fence: { ...fence, planStateRevision: fence.planStateRevision - 1 }, previewKey: p.previewKey });
  ok(staleFence.status === 409 && staleFence.payload.refusal.code === 'ExtendTreatmentPreviewStale', 'Accept with a stale fence is refused');
  ok(stateKey(await readView()) === stateKey(before), 'refused Accepts changed nothing');
  const beforeAccept = (await readView()).view;
  const acc = await http('api/multi/extend-treatment/accept', { ...previewBody('MA-A'), previewKey: p.previewKey });
  const after = (await readView()).view;
  fence = fenceOf(after);
  const r2After = after.areas.find((a) => a.areaId === 'MA-B');
  const newPending = after.pending.filter((o) => !beforeAccept.pending.some((b) => b.treeId === o.treeId));
  ok(acc.status === 200 && !acc.payload.refusal, 'Accept into Work Plan: 200');
  ok(newPending.length === t2.removals.length && newPending.every((o) => o.areaId === 'MA-B' && o.action === 'Fell') &&
    JSON.stringify(newPending.map((o) => o.treeId).sort()) === JSON.stringify(t2.removals.map((r) => r.treeId).sort()),
  'exactly the ' + t2.removals.length + ' proposed removals were added as Pending Fell orders in Rack 2');
  ok(newPending.every((o) => /^Extend Treatment from Rack 1: /.test(o.reason)), 'each new order carries a plain reason: "' + (newPending[0] && newPending[0].reason) + '"');
  ok(after.approved === null && after.events.length === beforeAccept.events.length && after.source.ecologicalYear === beforeAccept.source.ecologicalYear,
    'nothing was approved or executed; the year did not change');
  ok(beforeAccept.pending.every((b) => after.pending.some((o) => o.treeId === b.treeId && o.reason === b.reason)), 'every existing order is kept unchanged');
  ok(r2After.cropTreeIds.includes(manualCrop) && habitatOf(r2After).includes(manualHabitat), 'manual Rack 2 Crop and Habitat marks are kept');
  ok(t2.cropTreeIds.every((id) => r2After.cropTreeIds.includes(id)) && t2.habitatTreeIds.every((id) => habitatOf(r2After).includes(id)),
    'proposed Crop and Habitat marks were applied in Rack 2');
  const replay = await http('api/multi/extend-treatment/accept', { ...previewBody('MA-A'), previewKey: p.previewKey });
  ok(replay.status === 409 && replay.payload.refusal.code === 'ExtendTreatmentPreviewStale', 'the same preview cannot be accepted twice');

  // ---- 5. Same-year executed felling as the sample (fresh replica) --------------------------------------------------------
  await newWoodland({ choice: 'scenario-1-replica' });
  await markSample('MA-A', 3, 2, false);
  const approve = await command('api/multi/plan/approve', {});
  const approved = approve.payload.view.approved;
  const exec = await command('api/multi/plan/execute', { planId: approved.planId, executionKey: approved.executionKey });
  const postExec = (await readView()).view;
  fence = fenceOf(postExec);
  ok(exec.status === 200 && postExec.approved === null && postExec.pending.length === 0 && postExec.events.length > 0 && postExec.source.ecologicalYear === 0,
    'sample executed this year: ' + postExec.events.length + ' felled in Rack 1, still Year 0');
  const beforeExecPreview = await readView();
  const pe = await http('api/multi/extend-treatment/preview', previewBody('MA-A'));
  const te = pe.payload && pe.payload.targets && pe.payload.targets[0];
  ok(pe.status === 200 && pe.payload.source.window === 'AfterFelling' && te && te.classification === 'Comparable' && te.cropTreeIds.length > 0 && te.removals.length > 0,
    'preview after same-year execution: window AfterFelling, Rack 2 Comparable, ' + (te && te.cropTreeIds.length) + ' Crop / ' + (te && te.removals.length) + ' removals');
  ok(stateKey(await readView()) === stateKey(beforeExecPreview), 'state isolation after execution: preview changed nothing');
  const accExec = await http('api/multi/extend-treatment/accept', { ...previewBody('MA-A'), previewKey: pe.payload.previewKey });
  const afterExec = (await readView()).view;
  fence = fenceOf(afterExec);
  ok(accExec.status === 200 && afterExec.pending.length === te.removals.length && afterExec.approved === null,
    'Accept after execution stages ' + afterExec.pending.length + ' Pending orders (not approved)');

  // ---- 6. Multi-rack Woodland Builder stands: all N - 1 extraction racks respected ---------------------------------------
  const d1 = options.demo1;
  const stands = [
    ['2-Rack Practice Wood', d1.presets.find((x) => x.presetId === 'practice-wood-2').values, 2],
    ['3-Rack Mixed Showcase', d1.presets.find((x) => x.presetId === 'mixed-showcase-3').values, 3],
    ['5-Rack Sitka Plantation', d1.presets.find((x) => x.presetId === 'sitka-plantation-5').values, 5],
    ['8-rack 112 x 120 m Sitka', { widthM: 112, lengthM: 120, rackCount: 8, oakPercent: 0, beechPercent: 0, matureEdge: false, seed: 418203 }, 8],
  ];
  for (const [name, values, n] of stands) {
    const { r, v } = await newWoodland({ choice: 'demo1', demo1: values });
    const corridors = (v.stage4 && v.stage4.extractionCorridors) || [];
    ok(r.status === 200 && v.view.areas.length === n && corridors.length === n - 1, name + ': ' + n + ' racks, ' + corridors.length + ' cleared extraction racks');
    const src = n >= 5 ? v.view.areas[1].areaId : v.view.areas[0].areaId;
    await markSample(src, 3, 2, true);
    const pre = await readView();
    const res = await http('api/multi/extend-treatment/preview', previewBody(src));
    const q = res.payload;
    const management = v.view.areas.map((a) => a.areaId);
    ok(res.status === 200 && q.targets.length === n - 1 && q.targets.every((t) => management.includes(t.rackId) && t.rackId !== src) &&
      q.extractionRackCount === n - 1,
    name + ': preview from ' + q.source.rackLabel + ' covers all ' + (n - 1) + ' other management racks; engine saw ' + q.extractionRackCount + ' extraction racks');
    const outside = proposalsOutside(pre.view, q, corridors);
    ok(outside.length === 0, name + ': ' + proposedIds(q).length + ' proposed trees, none inside any of the ' + corridors.length + ' extraction racks');
    ok(q.targets.every((t) => ['Comparable', 'PartiallyComparable', 'NotComparable'].includes(t.classification) &&
      (t.classification !== 'NotComparable' || (t.reasons.length > 0 && t.cropTreeIds.length + t.removals.length === 0)) &&
      (t.classification !== 'PartiallyComparable' || t.warnings.length > 0)),
    name + ': classes ' + q.targets.map((t) => t.rackLabel + '=' + t.classification).join(', '));
    ok(!BANNED.test(copyOf(q)), name + ': copy says "rack" only');
    ok(stateKey(await readView()) === stateKey(pre), name + ': preview changed nothing');
    if (n >= 5) {
      ok(q.targets.filter((t) => t.cropTreeIds.length + t.removals.length > 0).length >= 2, name + ': proposals on several target racks');
      const a = await http('api/multi/extend-treatment/accept', { ...previewBody(src), previewKey: q.previewKey });
      const av = (await readView()).view;
      fence = fenceOf(av);
      const added = av.pending.filter((o) => !pre.view.pending.some((b) => b.treeId === o.treeId));
      ok(a.status === 200 && added.length === q.proposedRemovalCount && av.approved === null &&
        new Set(added.map((o) => o.areaId)).size >= 2 && added.every((o) => o.areaId !== src),
      name + ': Accept added ' + added.length + ' Pending orders across ' + new Set(added.map((o) => o.areaId)).size + ' target racks, none approved');
    }
  }

  // ---- 7. Repeat the same treatment after execution, growth and a real Save/Load ----------------------------------------
  await newWoodland({ choice: 'scenario-1-replica' });
  const first = await markSample('MA-A', 3, 2, false);
  const extendPreview = async () => (await http('api/multi/extend-treatment/preview', previewBody('MA-A'))).payload;
  for (const year of [0, 5, 10]) {
    if (year === 5) {
      const session = fence.sessionId;
      const slot = 'later-thinning';
      const saved = await command('api/multi/save', { slot, replaceExisting: false });
      const loaded = await command('api/multi/load', { slot, confirmDiscardUnsaved: true });
      fence = fenceOf((await readView()).view);
      ok(saved.status === 200 && loaded.status === 200 && fence.sessionId !== session, 'Year 5 restored into a new session');
    }
    const start = (await readView()).view;
    const target = start.areas.find((a) => a.areaId === 'MA-B');
    if (year > 0) {
      const trees = livingIn(start, 'MA-A');
      await markRivals('MA-A', trees, trees.filter((t) => first.crops.includes(t.treeId)), 2, 6);
    }
    const proposal = await extendPreview();
    const rack = proposal.targets[0];
    ok(start.source.ecologicalYear === year && proposal.source.competitorRemovalCount === 6 &&
      rack.rackId === 'MA-B' && rack.classification === 'Comparable', 'Year ' + year + ': six sample rivals, Rack 2 comparable');
    if (year === 0) {
      // Recorded on 4e9f838d, including proposal order and which Crop Tree each cut releases.
      ok(rack.cropTreeIds.join() === 'MA-B-0038,MA-B-0085,MA-B-0006' && rack.habitatTreeIds.length === 0 &&
        rack.removals.every((r) => r.kind === 'Competitor') &&
        rack.removals.map((r) => r.treeId + '>' + r.releasesCropTreeId).join() ===
        'MA-B-0031>MA-B-0038,MA-B-0040>MA-B-0038,MA-B-0083>MA-B-0085,MA-B-0092>MA-B-0085,MA-B-0005>MA-B-0006,MA-B-0011>MA-B-0006',
      'first thinning matches the recorded Crop Trees and releases');
    } else {
      ok(rack.cropTreeIds.length === 0 && rack.removals.length > 0 && rack.removals.every((r) =>
        r.kind === 'Competitor' && target.cropTreeIds.includes(r.releasesCropTreeId) && !target.cropTreeIds.includes(r.treeId)),
      'Year ' + year + ': ' + rack.removals.length + ' removals around existing Rack 2 Crop Trees');
    }
    ok(proposalsOutside(start, proposal, starterStrip).length === 0, 'Year ' + year + ': extraction rack protected');
    const accepted = await command('api/multi/extend-treatment/accept', { sourceRackId: 'MA-A', previewKey: proposal.previewKey });
    const staged = (await readView()).view;
    fence = fenceOf(staged);
    const orders = staged.pending.filter((o) => o.areaId === 'MA-B');
    ok(accepted.status === 200 && !staged.approved && staged.events.length === start.events.length &&
      orders.length === rack.removals.length && rack.removals.every((r) => orders.some((o) =>
        o.action === 'Fell' && o.treeId === r.treeId && (year === 0 || o.reason.includes('existing Crop Tree')))),
    'Year ' + year + ': Accept stages only the proposed Pending Fells');
    if (year > 0) {
      const repeat = await extendPreview();
      ok(repeat.proposedRemovalCount === 0 && /this year's cuts/i.test(repeat.targets[0].summary),
        'Year ' + year + ': repeat preview explains why no more cuts are needed');
    }
    if (year === 10) break;
    const plan = (await command('api/multi/plan/approve', {})).payload.view.approved;
    const executed = await command('api/multi/plan/execute', { planId: plan.planId, executionKey: plan.executionKey });
    ok(executed.status === 200, 'Year ' + year + ': approved and executed');
    for (let i = 0; i < 5; i++) {
      const advanced = await command('api/multi/year/advance', { consentToCancelWork: false });
      if (advanced.status !== 200) throw new Error('Advance failed: ' + advanced.text.slice(0, 300));
    }
  }

  // Replay Year 5, manually retaining two trees that Extend would otherwise remove.
  await command('api/multi/load', { slot: 'later-thinning', confirmDiscardUnsaved: true });
  const restored = (await readView()).view;
  fence = fenceOf(restored);
  const sourceTrees = livingIn(restored, 'MA-A');
  await markRivals('MA-A', sourceTrees, sourceTrees.filter((t) => first.crops.includes(t.treeId)), 2, 6);
  const [crop, habitat] = (await extendPreview()).targets[0].removals;
  await command('api/multi/crop/mark', { areaId: 'MA-B', treeId: crop.treeId });
  await command('api/multi/habitat/mark', { areaId: 'MA-B', treeId: habitat.treeId });
  const revised = await extendPreview();
  ok(revised.proposedRemovalCount > 0 && !proposedIds(revised).includes(crop.treeId) && !proposedIds(revised).includes(habitat.treeId),
    'later thinning excludes manually retained Crop and Habitat Trees');
  const stagedAgain = await command('api/multi/extend-treatment/accept', { sourceRackId: 'MA-A', previewKey: revised.previewKey });
  const retained = (await readView()).view.areas.find((a) => a.areaId === 'MA-B');
  ok(stagedAgain.status === 200 && restored.source.ecologicalYear === 5 && retained.cropTreeIds.includes(crop.treeId) &&
    habitatOf(retained).includes(habitat.treeId), 'later Accept preserves both manual marks');

  console.log(`\n${passed} passed, ${failed} failed`);
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.log('FAIL harness: ' + (error && error.stack ? error.stack : error));
  exitCode = 1;
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = new Promise(resolve => server.once('exit', resolve));
    server.kill('SIGINT');
    const timeout = setTimeout(() => server.kill('SIGKILL'), 8000);
    await stopped;
    clearTimeout(timeout);
  }
  if (server.exitCode !== 0) { console.error('Server failed to shut down cleanly'); exitCode = 1; }
  rmSync(scratch, { recursive: true, force: true });
}
process.exit(exitCode);
