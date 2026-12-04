#!/usr/bin/env node
// Deterministic guard test for the Edge driver's Scots pine phase (repair 2, R2 finding 2; task
// mrk-multi-2d-scots-pine-25d-v1). The real helper source of drive-view25d-slice.mjs (check(), waitPineAssetsReady,
// pineGateProblems, pineAssetState, runPinePhase) is evaluated in a vm context with mocked CDP calls and mocked live
// 2.5D diagnostics, so the precondition logic is exercised without Edge. Adapted from the R2 reviewer's probe G.
// Asserts: failed / unsettled / invisible / procedural pine is rejected by the readiness gate; a failed E10 throws before
// any camera, click or screenshot; a precondition failure after a remount aborts E13 before its sample; a valid stand runs
// E10-E14 with E13 sampling before orbit, after each orbit (in 2.5D) and after each remount.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'drive-view25d-slice.mjs'), 'utf8');
const clip = (a, b) => {
  const s = src.indexOf(a);
  const e = src.indexOf(b, s);
  assert.ok(s >= 0 && e > s, 'driver source anchors present: ' + a);
  return src.slice(s, e);
};
const helperSource = clip('function check(', 'class Cdp') +
  clip('// ---- Scots pine supplied-asset helpers', 'async function frameWorldPoint') +
  '\n({ check, waitPineAssetsReady, pineGateProblems, pineAssetState, runPinePhase })';

const validDiag = () => ({
  assets: {
    ready: true, readyAfterMountMs: 12,
    pine: { state: 'ready', error: null, textures: [{ decoded: true }, { decoded: true }] },
    lod: { lodCounts: [0, 0, 20], bySpecies: { 'scots-pine': { trees: 20, drawnBatches: 8, pickBatches: 27, variants: ['mature', 'dominant', 'suppressed'] } } },
  },
  species: [{ speciesId: 'scots-pine', renderPath: 'asset', crownBuilder: 'asset:scots-pine:Crown', trunkBuilder: 'asset:scots-pine:Trunk',
    assetVariantsUsed: ['mature', 'dominant', 'suppressed'] }],
  counts: { bySpecies: { 'scots-pine': 20 } },
  meshes: [{ name: 'asset-tree:scots-pine:mature:lod2:p0:Trunk/scots-pine-bark' }, { name: 'crown:pine:0:pick-proxy', role: 'pick-proxy' }],
  webglErrors: 0,
  memory: { geometries: 140, textures: 30 },
});

function harness(initialDiag, opts = {}) {
  const calls = { camera: 0, clicks: 0, shots: 0, orbits: 0, lods: [], remounts: 0 };
  const logs = [];
  let diag = initialDiag;
  let tris = 30000;
  const ctx = {
    telemetry: {}, vpTag: '[mock]', vpW: 1920, vpH: 1080, saveShots: true, failures: 0,
    log: (s) => logs.push(s), ADAPTER: 'mock', STORE: 'mockStore',
    sleep: async () => {},
    median: (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)],
    evaluate: async (_cdp, expr) => {
      if (expr.includes('setCamera')) { calls.camera += 1; return null; }
      if (expr.includes('forceAssetLod(null)')) return null;
      const m = expr.match(/forceAssetLod\((\d)\)/);
      if (m) { calls.lods.push(Number(m[1])); tris = Math.floor(tris / 3); return { lodCounts: [0, 0, 20], frames: [10, 11, 12], renderInfo: { triangles: tris, calls: 40 }, webglErrors: 0 }; }
      if (expr.includes('speciesOf')) return { x: 10, y: 8, z: 10 };
      if (expr.includes('insp-')) return '';
      return runInNewContext(expr, { mock: { getActiveView25dDiagnostics: () => diag } });
    },
    waitFor: async (_cdp, expr, label) => { if (!(await ctx.evaluate(null, expr))) throw new Error('timeout: ' + label); },
    findPickableTree: async () => null,
    clickPoint: async () => { calls.clicks += 1; },
    clearTreeSelection: async () => true,
    saveScreenshot: async () => { calls.shots += 1; },
    frameWorldPoint: async (_c, _x, _y, _z, o) => { if (o && Number.isFinite(o.azimuthDeg)) calls.orbits += 1; },
    clickEl: async (_c, sel) => { if (sel === '#view-mode-25d') { calls.remounts += 1; if (opts.onRemount) diag = opts.onRemount(calls.remounts, diag); } },
    wait2DReady: async () => {}, wait25DReady: async () => {},
  };
  const api = runInNewContext(helperSource, ctx);
  return { api, ctx, calls, logs, setDiag: (d) => { diag = d; } };
}

// 1. Gate rejects failed, unsettled, invisible and procedural pine.
{
  const failed = validDiag(); failed.assets.pine = { state: 'failed', error: 'embedded texture scots-pine-bark failed to decode', textures: [] };
  const h = harness(failed);
  await assert.rejects(h.api.waitPineAssetsReady(null, 'g1'), /precondition failed.*pine asset state failed.*scots-pine-bark/);
  ok(true, 'gate: a failed pine group is rejected with its recorded error');
}
{
  const pending = validDiag(); pending.assets.pine.state = 'pending';
  await assert.rejects(harness(pending).api.waitPineAssetsReady(null, 'g2'), /timeout: g2 \(asset groups settled\)/);
  const noRebuild = validDiag(); noRebuild.assets.readyAfterMountMs = null;
  await assert.rejects(harness(noRebuild).api.waitPineAssetsReady(null, 'g2b'), /asset groups settled/);
  ok(true, 'gate: pending pine, or ready pine before the settle rebuild ran, keeps waiting (never passes)');
}
{
  // The R2 mock: ready textures + asset summary, but zero visible batches and one drawn procedural pine crown.
  const r2 = validDiag();
  r2.assets.lod.bySpecies['scots-pine'].drawnBatches = 0;
  r2.meshes.push({ name: 'crown:pine:0', role: 'living' });
  await assert.rejects(harness(r2).api.waitPineAssetsReady(null, 'g3'), (err) =>
    /no visible asset-tree:scots-pine batches/.test(err.message) && /1 drawn procedural pine crown/.test(err.message));
  ok(true, 'gate: the R2 mock (asset summary, 0 visible batches, 1 procedural crown) is rejected by the readiness gate itself');
}
{
  const hidden = validDiag(); hidden.species[0] = { ...hidden.species[0], renderPath: 'hidden', crownBuilder: null, trunkBuilder: null };
  const partial = validDiag(); partial.assets.lod.bySpecies['scots-pine'].trees = 19;
  const undecoded = validDiag(); undecoded.assets.pine.textures = [{ decoded: true }, { decoded: false }];
  for (const [d, re] of [[hidden, /renderPath hidden/], [partial, /asset-layer pines 19 != standing 20/], [undecoded, /textures not all decoded/]]) {
    await assert.rejects(harness(d).api.waitPineAssetsReady(null, 'g4'), re);
  }
  ok(true, 'gate: hidden pine, pines missing from the asset layer and undecoded pine textures are each rejected');
}

// 2. runPinePhase on invalid states: nothing after the gate runs.
{
  const r2 = validDiag(); r2.assets.lod.bySpecies['scots-pine'].drawnBatches = 0; r2.meshes.push({ name: 'crown:pine:0', role: 'living' });
  const h = harness(r2);
  await assert.rejects(h.api.runPinePhase(null, 'fm-test'), /precondition failed/);
  ok(h.calls.camera === 0 && h.calls.clicks === 0 && h.calls.shots === 0 && h.calls.lods.length === 0 && h.calls.orbits === 0,
    'runPinePhase: the R2 mock aborts at the gate; no camera command, click, screenshot, LOD forcing or orbit');
}
{
  const glErr = validDiag(); glErr.webglErrors = 2;
  const h = harness(glErr);
  await assert.rejects(h.api.runPinePhase(null, 'fm-test'), /E10 failed; E11-E14 not run.*2 WebGL errors/);
  ok(h.ctx.failures === 1 && h.logs.some((l) => /^FAIL .*E10 /.test(l)) && h.calls.camera === 0 && h.calls.clicks === 0 && h.calls.shots === 0,
    'runPinePhase: a failed E10 is logged as FAIL and throws before E11 (no camera, click or screenshot)');
}

// 3. A precondition failure after a remount aborts E13 before its sample.
{
  const h = harness(validDiag(), { onRemount: (n, d) => {
    if (n !== 2) return d;
    const bad = validDiag(); bad.assets.lod.bySpecies['scots-pine'].drawnBatches = 0; return bad;
  } });
  await assert.rejects(h.api.runPinePhase(null, 'fm-test'), /pine leak cycle 1 remount: Scots pine supplied-asset precondition failed.*no visible asset-tree:scots-pine batches/);
  ok(h.logs.some((l) => /^PASS .*E10 /.test(l)) && h.logs.some((l) => /^PASS .*E12 /.test(l)) && !h.logs.some((l) => / E13 /.test(l)) &&
    h.ctx.telemetry.scotsPine.leakSamples === undefined && h.calls.remounts === 2,
    'remount: invisible pine after the second remount aborts the phase; E13 is never logged and no leak samples are kept');
}

// 4. A valid stand runs E10-E14; E13 samples baseline, after each orbit (2.5D) and after each remount.
{
  const h = harness(validDiag());
  await h.api.runPinePhase(null, 'fm-test');
  const samples = h.ctx.telemetry.scotsPine.leakSamples;
  ok(h.ctx.failures === 1 && h.logs.filter((l) => l.startsWith('PASS')).map((l) => l.match(/ (E1\d) /)[1]).join(',') === 'E10,E12,E13,E14' &&
    h.logs.some((l) => /^FAIL .*E11 /.test(l)),
    'valid stand: E10, E12, E13, E14 pass (E11 fails only because the mock offers no clickable crown)');
  ok(samples.length === 7 && samples[0].label === 'baseline before orbit' &&
    samples.filter((s) => /after orbit \(still 2\.5D\)/.test(s.label)).length === 3 && samples.filter((s) => /after remount/.test(s.label)).length === 3 &&
    h.calls.orbits === 12 && h.calls.remounts === 3 && JSON.stringify(h.calls.lods) === '[0,1,2]',
    'E13 evidence: 1 pre-orbit baseline + 3 post-orbit (in 2.5D) + 3 post-remount samples; 3 x 4 orbit azimuths, 3 remounts');
}
{
  // Memory drift during orbit (before leaving 2.5D) fails E13.
  const h = harness(validDiag());
  let n = 0;
  const orig = h.ctx.frameWorldPoint;
  h.ctx.frameWorldPoint = async (...a) => { await orig(...a); if (a[4] && Number.isFinite(a[4].azimuthDeg) && ++n === 4) { const d = validDiag(); d.memory.geometries = 141; h.setDiag(d); } };
  await h.api.runPinePhase(null, 'fm-test');
  ok(h.logs.some((l) => /^FAIL .*E13 .*cycle 0 after orbit/.test(l)),
    'E13 fails when the geometry counter changes during the orbit (sampled before leaving 2.5D)');
}

console.log(`SCOTS-PINE-DRIVER-GUARD PASS: ${passed} assertions`);
