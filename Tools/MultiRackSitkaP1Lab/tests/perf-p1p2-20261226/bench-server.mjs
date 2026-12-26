// Server & payload benchmark for perf-p1p2-20261226 (2-rack, 5-rack, 8-rack stands).
// Runs identically against BASE and feature builds via --ui-dll.
// Measures: stand?lanes=, tree select (competition), crop/mark+unmark, pending/add+remove, habitat/mark+unmark, candidates.
// Reports cold (first call) and settled (median, worst across >= 3 runs), payload KB, and compaction attempts.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { BENCH_STANDS, statsOf } from './stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};

const uiDll = opt('ui-dll') ? resolve(opt('ui-dll')) : null;
const label = opt('label', 'run');
const runs = Math.max(3, Number(opt('runs', '5')) || 5);
const outPath = opt('out');
const replyMode = opt('reply-mode', 'auto'); // 'auto' | 'full' | 'delta'

if (uiDll) process.env.UI_DLL = uiDll;
const { DEFAULT_UI_DLL, withFreshServer } = await import('../shared/chromium-boot.mjs');
if (uiDll && DEFAULT_UI_DLL !== uiDll) {
  throw new Error(`UI_DLL mismatch: requested ${uiDll}, resolved ${DEFAULT_UI_DLL}`);
}

function fenceOf(view) {
  return { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision };
}

function canonicalHash(obj) {
  const norm = (v) => {
    if (Array.isArray(v)) return v.map(norm);
    if (v && typeof v === 'object') {
      const out = {};
      for (const k of Object.keys(v).sort()) out[k] = norm(v[k]);
      return out;
    }
    return v;
  };
  return createHash('sha256').update(JSON.stringify(norm(obj))).digest('hex').slice(0, 16);
}

async function httpJson(baseUrl, path, body) {
  const origin = new URL(baseUrl).origin;
  const init = body === undefined
    ? { method: 'GET', cache: 'no-store' }
    : {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    };
  const t0 = performance.now();
  const res = await fetch(baseUrl + path, init);
  const buf = await res.arrayBuffer();
  const ms = performance.now() - t0;
  const text = Buffer.from(buf).toString('utf8');
  const json = text ? JSON.parse(text) : null;
  return {
    status: res.status,
    ms,
    bytes: buf.byteLength,
    kb: Number((buf.byteLength / 1024).toFixed(2)),
    headers: {
      softLimit: res.headers.get('x-multi-view-soft-limit'),
      hardLimit: res.headers.get('x-multi-view-hard-limit'),
      compactionAttempts: res.headers.get('x-multi-lane-compaction-attempts'),
      replyMode: res.headers.get('x-multi-reply-mode'),
    },
    json,
  };
}

async function detectDeltaSupport(baseUrl, fence, areaId, treeId) {
  if (replyMode === 'full') return false;
  const probe = await httpJson(baseUrl, 'api/multi/competition', { fence, areaId, treeId, replyMode: 'delta' });
  if (probe.status === 200 && probe.json && probe.json.replyMode === 'delta') return true;
  if (replyMode === 'delta') throw new Error('Requested --reply-mode delta, but server returned HTTP ' + probe.status);
  return false;
}

async function benchStand(baseUrl, stand) {
  // Start from current view fence and create the requested stand.
  const initView = await httpJson(baseUrl, 'api/multi/view');
  if (initView.status !== 200) throw new Error('initial view HTTP ' + initView.status);
  const made = await httpJson(baseUrl, 'api/multi/woodland/new', {
    ...stand.newWoodlandBody,
    fence: fenceOf(initView.json.view),
  });
  if (made.status !== 200) throw new Error(stand.id + ' woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.json));

  const overview = await httpJson(baseUrl, 'api/multi/stand');
  if (overview.status !== 200) throw new Error(stand.id + ' stand overview HTTP ' + overview.status);
  let fence = overview.json.fence;
  const lanes = stand.expectedLanes;
  const qs = 'lanes=' + encodeURIComponent(lanes.join(',')) +
    '&sessionId=' + encodeURIComponent(fence.sessionId) +
    '&planStateRevision=' + encodeURIComponent(String(fence.planStateRevision)) +
    '&ecologicalYear=' + encodeURIComponent(String(fence.source.ecologicalYear)) +
    '&annualRevision=' + encodeURIComponent(String(fence.source.annualRevision)) +
    '&workRevision=' + encodeURIComponent(String(fence.source.workRevision));

  // 1. GET api/multi/stand?lanes=
  const laneTimes = [];
  let laneKb = 0;
  let laneTablesCompacted = false;
  let laneAttempts = null;
  let lanePayloadSample = null;
  for (let i = 0; i < runs + 1; i++) {
    const r = await httpJson(baseUrl, 'api/multi/stand?' + qs);
    if (r.status !== 200) throw new Error(stand.id + ' stand?lanes HTTP ' + r.status);
    laneTimes.push(r.ms);
    laneKb = r.kb;
    laneTablesCompacted = Boolean(r.json.tablesCompacted);
    if (r.headers.compactionAttempts !== null) laneAttempts = Number(r.headers.compactionAttempts);
    if (i === 0) lanePayloadSample = r.json;
  }

  // Pick a living tree in lane 0 (MA-A) from full view (or expanded lane payload).
  const fullViewRes = await httpJson(baseUrl, 'api/multi/view');
  if (fullViewRes.status !== 200) throw new Error(stand.id + ' view HTTP ' + fullViewRes.status);
  const fullView = fullViewRes.json.view;
  const area0 = fullView.areas[0];
  const living = area0.trees.filter((t) => t.isLiving);
  const targetA = living[0];
  const targetB = living[1];
  const areaId = area0.areaId;
  fence = fenceOf(fullView);

  const useDelta = await detectDeltaSupport(baseUrl, fence, areaId, targetA.treeId);
  const optMode = useDelta ? { replyMode: 'delta' } : {};
  // A short-reply mark carries the selected tree, as the screen sends it (api.js run), so its reply also holds the
  // competitors that a full-reply screen fetches with a second request. The steps below use a selected tree each time.
  const markMode = (treeId) => (useDelta ? { ...optMode, competitionTarget: { areaId, treeId } } : {});

  // 2. POST api/multi/competition (select tree) — full AND client mode
  const compFullTimes = [];
  let compFullKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const tid = i % 2 === 0 ? targetA.treeId : targetB.treeId;
    const r = await httpJson(baseUrl, 'api/multi/competition', { fence, areaId, treeId: tid });
    if (r.status !== 200) throw new Error(stand.id + ' competition full HTTP ' + r.status);
    compFullTimes.push(r.ms);
    compFullKb = r.kb;
  }

  const compClientTimes = [];
  let compClientKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const tid = i % 2 === 0 ? targetA.treeId : targetB.treeId;
    const r = await httpJson(baseUrl, 'api/multi/competition', { fence, areaId, treeId: tid, ...optMode });
    if (r.status !== 200) throw new Error(stand.id + ' competition client HTTP ' + r.status);
    compClientTimes.push(r.ms);
    compClientKb = r.kb;
  }

  // 3. POST api/multi/candidates (back-to-back on same revision to exercise Marteloscope cache)
  const candTimes = [];
  let candKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const r = await httpJson(baseUrl, 'api/multi/candidates', { fence });
    if (r.status !== 200) throw new Error(stand.id + ' candidates HTTP ' + r.status);
    candTimes.push(r.ms);
    candKb = r.kb;
  }

  // 4. POST api/multi/crop/mark + crop/unmark (client mode)
  const cropMarkTimes = [];
  let cropMarkKb = 0;
  const cropUnmarkTimes = [];
  let cropUnmarkKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const m = await httpJson(baseUrl, 'api/multi/crop/mark', { fence, areaId, treeId: targetA.treeId, ...markMode(targetA.treeId) });
    if (m.status !== 200) throw new Error(stand.id + ' crop/mark HTTP ' + m.status + ' ' + JSON.stringify(m.json?.refusal));
    cropMarkTimes.push(m.ms);
    cropMarkKb = m.kb;
    fence = m.json.fence || fenceOf(m.json.view);

    const u = await httpJson(baseUrl, 'api/multi/crop/unmark', { fence, areaId, treeId: targetA.treeId, ...markMode(targetA.treeId) });
    if (u.status !== 200) throw new Error(stand.id + ' crop/unmark HTTP ' + u.status);
    cropUnmarkTimes.push(u.ms);
    cropUnmarkKb = u.kb;
    fence = u.json.fence || fenceOf(u.json.view);
  }

  // 5. POST api/multi/pending/add + pending/remove (client mode)
  const fellAddTimes = [];
  let fellAddKb = 0;
  const fellRemTimes = [];
  let fellRemKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const a = await httpJson(baseUrl, 'api/multi/pending/add', {
      fence, areaId, treeId: targetB.treeId, reason: 'Benchmark release cut', ...markMode(targetB.treeId),
    });
    if (a.status !== 200) throw new Error(stand.id + ' pending/add HTTP ' + a.status + ' ' + JSON.stringify(a.json?.refusal));
    fellAddTimes.push(a.ms);
    fellAddKb = a.kb;
    fence = a.json.fence || fenceOf(a.json.view);

    const r = await httpJson(baseUrl, 'api/multi/pending/remove', { fence, areaId, treeId: targetB.treeId, ...markMode(targetB.treeId) });
    if (r.status !== 200) throw new Error(stand.id + ' pending/remove HTTP ' + r.status);
    fellRemTimes.push(r.ms);
    fellRemKb = r.kb;
    fence = r.json.fence || fenceOf(r.json.view);
  }

  // 6. POST api/multi/habitat/mark + habitat/unmark (client mode)
  const habMarkTimes = [];
  let habMarkKb = 0;
  for (let i = 0; i < runs + 1; i++) {
    const m = await httpJson(baseUrl, 'api/multi/habitat/mark', { fence, areaId, treeId: targetA.treeId, ...markMode(targetA.treeId) });
    if (m.status !== 200) throw new Error(stand.id + ' habitat/mark HTTP ' + m.status + ' ' + JSON.stringify(m.json?.refusal));
    habMarkTimes.push(m.ms);
    habMarkKb = m.kb;
    fence = m.json.fence || fenceOf(m.json.view);

    const u = await httpJson(baseUrl, 'api/multi/habitat/unmark', { fence, areaId, treeId: targetA.treeId, ...markMode(targetA.treeId) });
    if (u.status !== 200) throw new Error(stand.id + ' habitat/unmark HTTP ' + u.status);
    fence = u.json.fence || fenceOf(u.json.view);
  }

  return {
    id: stand.id,
    label: stand.label,
    racks: fullView.areas.length,
    livingStems: fullView.woodlandSummary?.livingCount ?? living.length,
    clientReplyMode: useDelta ? 'delta' : 'full',
    standOverviewKb: overview.kb,
    standLanes: {
      ms: statsOf(laneTimes),
      kb: laneKb,
      tablesCompacted: laneTablesCompacted,
      compactionAttempts: laneAttempts,
      rawWireDigest: canonicalHash({
        requestedLanes: lanePayloadSample.requestedLanes,
        tablesCompacted: lanePayloadSample.tablesCompacted,
        historyTruncated: lanePayloadSample.historyTruncated,
        projectionCompacted: lanePayloadSample.projectionCompacted,
        stage4Compacted: lanePayloadSample.stage4Compacted,
      }),
    },
    competitionFull: { ms: statsOf(compFullTimes), kb: compFullKb },
    competitionClient: { ms: statsOf(compClientTimes), kb: compClientKb },
    candidates: { ms: statsOf(candTimes), kb: candKb },
    cropMark: { ms: statsOf(cropMarkTimes), kb: cropMarkKb },
    cropUnmark: { ms: statsOf(cropUnmarkTimes), kb: cropUnmarkKb },
    pendingAdd: { ms: statsOf(fellAddTimes), kb: fellAddKb },
    pendingRemove: { ms: statsOf(fellRemTimes), kb: fellRemKb },
    habitatMark: { ms: statsOf(habMarkTimes), kb: habMarkKb },
  };
}

const loadBefore = loadavg().map((x) => Number(x.toFixed(2)));
const report = {
  label,
  runs,
  replyMode,
  loadBefore,
  loadAfter: null,
  stands: {},
};

await withFreshServer(async ({ baseUrl }) => {
  for (const stand of BENCH_STANDS) {
    const r = await benchStand(baseUrl, stand);
    report.stands[stand.id] = r;
    console.log(
      `[server:${label}] ${stand.id} (${r.livingStems} stems, mode=${r.clientReplyMode}) | ` +
      `stand?lanes=${r.standLanes.ms.median}ms (cold ${r.standLanes.ms.cold}, max ${r.standLanes.ms.worst}) ${r.standLanes.kb}KB compact=${r.standLanes.tablesCompacted} attempts=${r.standLanes.compactionAttempts ?? 'n/a'} | ` +
      `select=${r.competitionClient.ms.median}ms (cold ${r.competitionClient.ms.cold}, max ${r.competitionClient.ms.worst}) ${r.competitionClient.kb}KB | ` +
      `cropMark=${r.cropMark.ms.median}ms (max ${r.cropMark.ms.worst}) ${r.cropMark.kb}KB | ` +
      `fellAdd=${r.pendingAdd.ms.median}ms (max ${r.pendingAdd.ms.worst}) ${r.pendingAdd.kb}KB | ` +
      `cand=${r.candidates.ms.median}ms (cold ${r.candidates.ms.cold})`
    );
  }
}, { label: 'bench-server-' + label });

report.loadAfter = loadavg().map((x) => Number(x.toFixed(2)));
console.log(`[server:${label}] load before=${report.loadBefore.join(',')} after=${report.loadAfter.join(',')}`);
if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
