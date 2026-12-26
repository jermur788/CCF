// End-to-end parity & contract test for P1-A.2 opt-in trimmed delta replies.
// Starts the real SitkaP1.Ui server on an ephemeral loopback port, exercises every routine select and mark action
// through api.js (applyCommandDelta / requireCompetitionDelta / requireCommandDelta / expandCompactLanePayload),
// and proves that merged client state equals a fresh full-stand reply after every single action across:
//   - 2-rack Scenario 1 starter
//   - 5-rack Forest Maker woodland (Money On, lane-filtered C-FENCE frame)
//   - Scenario 2 Working Mixed Forest (Money On, hillside, lane-filtered C-FENCE frame)
// Also proves default full-reply compatibility, 409 refusal full-reply compatibility, 400 validation,
// piggybacked competition parity, and strict refusal to merge onto mismatched session/source/revision.
import assert from 'node:assert/strict';
import { withFreshServer } from '../shared/chromium-boot.mjs';

// Minimal DOM stub so multi/api.js can be imported cleanly in Node.
if (typeof globalThis.window === 'undefined') globalThis.window = { innerWidth: 1920, setTimeout };
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    getElementById: () => null,
    querySelectorAll: () => [],
    documentElement: { classList: { add() {}, remove() {} } },
  };
}

const multiRoot = new URL('../../src/Ui/multi/', import.meta.url);
const store = await import(new URL('store.js', multiRoot).href);
const api = await import(new URL('api.js', multiRoot).href);

store.hooks.renderAll = () => {};
store.hooks.reconcileDrafts = () => '';
store.hooks.clearCompetition = () => {
  store.state.competitionTarget = null;
  store.state.competition = null;
  store.state.competitionTag = null;
};
store.hooks.competitionTag = () => JSON.stringify([store.state.view ? api.currentFence() : null, store.state.competitionTarget]);
store.hooks.refreshCompetition = () => {};
store.hooks.refreshReviewPreview = () => {};
store.hooks.refreshStructure = () => {};

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

function normalizeSceneItem(item) {
  return { ...item, isCrop: Boolean(item.isCrop) };
}

function normalizeScenes(scenes) {
  if (!scenes) return scenes;
  const out = {};
  for (const areaId of Object.keys(scenes).sort()) {
    out[areaId] = scenes[areaId].map(normalizeSceneItem);
  }
  return out;
}

function normalizeStage4AreaTree(tr) {
  const out = { ...tr };
  if (!('prunePlanState' in out)) out.prunePlanState = null;
  if (!('nextPruneEligibleYear' in out)) out.nextPruneEligibleYear = null;
  return out;
}

function normalizeStage4(s4) {
  if (!s4) return s4;
  return {
    ...s4,
    areas: s4.areas.map((a) => ({
      ...a,
      trees: a.trees.map(normalizeStage4AreaTree),
    })),
  };
}

function normalizeEcology(eco) {
  if (!eco || !eco.pruneStatusByTreeId) return eco;
  const pruned = {};
  for (const [id, st] of Object.entries(eco.pruneStatusByTreeId)) {
    const copy = { ...st };
    delete copy.refusalReasonIndex;
    pruned[id] = copy;
  }
  return { ...eco, pruneStatusByTreeId: pruned };
}

function normalizeOverview(ov) {
  if (!ov) return ov;
  return {
    ...ov,
    areas: ov.areas.map((a) => ({ ...a, label: a.displayLabel || a.label })),
  };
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
  const res = await fetch(baseUrl + path, init);
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  return {
    status: res.status,
    bytes: Buffer.byteLength(text, 'utf8'),
    replyModeHeader: res.headers.get('x-multi-reply-mode'),
    json,
  };
}

function setClientStateFromFullView(payload) {
  const copy = clone(payload);
  api.expandCompactLanePayload(copy);
  store.state.view = copy.view;
  store.state.scenes = copy.scenes;
  store.state.stage4 = copy.stage4 || null;
  store.state.ecology = copy.ecology || null;
  store.state.economyEnabled = Boolean(copy.economyEnabled);
  store.state.economy = store.state.economyEnabled ? (copy.economy || null) : null;
  store.state.hasUnsavedProgress = Boolean(copy.hasUnsavedProgress);
  store.state.standOverview = null;
  store.state.areaId = copy.view.areas[0].areaId;
  store.state.competitionTarget = null;
  store.state.competition = null;
  store.state.competitionTag = null;
}

async function loadMultiLaneFrame(baseUrl, lanes) {
  const ovRes = await httpJson(baseUrl, 'api/multi/stand');
  assert.equal(ovRes.status, 200);
  const f = ovRes.json.fence;
  const qs = 'lanes=' + encodeURIComponent(lanes.join(',')) +
    '&sessionId=' + encodeURIComponent(f.sessionId) +
    '&planStateRevision=' + encodeURIComponent(String(f.planStateRevision)) +
    '&ecologicalYear=' + encodeURIComponent(String(f.source.ecologicalYear)) +
    '&annualRevision=' + encodeURIComponent(String(f.source.annualRevision)) +
    '&workRevision=' + encodeURIComponent(String(f.source.workRevision));
  const lnRes = await httpJson(baseUrl, 'api/multi/stand?' + qs);
  assert.equal(lnRes.status, 200);
  const lanesCopy = clone(lnRes.json);
  api.expandCompactLanePayload(lanesCopy);
  return { overview: normalizeOverview(clone(ovRes.json)), lanesPayload: lanesCopy };
}

function setClientStateFromLaneFrame(frame) {
  store.state.standOverview = clone(frame.overview);
  store.state.view = clone(frame.lanesPayload.view);
  store.state.scenes = clone(frame.lanesPayload.scenes);
  store.state.stage4 = clone(frame.lanesPayload.stage4);
  store.state.ecology = clone(frame.lanesPayload.ecology);
  store.state.economyEnabled = Boolean(frame.lanesPayload.economyEnabled);
  store.state.economy = store.state.economyEnabled ? (clone(frame.lanesPayload.economy) || null) : null;
  store.state.hasUnsavedProgress = Boolean(frame.lanesPayload.hasUnsavedProgress);
  store.state.areaId = store.state.view.areas[0].areaId;
  store.state.competitionTarget = null;
  store.state.competition = null;
  store.state.competitionTag = null;
}

async function assertMatchesFreshFull(baseUrl, mode, lanes, label) {
  if (mode === 'two-area') {
    const freshRes = await httpJson(baseUrl, 'api/multi/view');
    assert.equal(freshRes.status, 200, label + ': fresh GET view failed');
    const fresh = clone(freshRes.json);
    api.expandCompactLanePayload(fresh);
    assert.deepEqual(store.state.view, fresh.view, label + ': view mismatch');
    assert.deepEqual(normalizeScenes(store.state.scenes), normalizeScenes(fresh.scenes), label + ': scenes mismatch');
    assert.deepEqual(normalizeStage4(store.state.stage4), normalizeStage4(fresh.stage4), label + ': stage4 mismatch');
    assert.deepEqual(normalizeEcology(store.state.ecology), normalizeEcology(fresh.ecology), label + ': ecology mismatch');
    assert.deepEqual(store.state.economy, fresh.economy ?? null, label + ': economy mismatch');
    assert.equal(store.state.economyEnabled, Boolean(fresh.economyEnabled), label + ': economyEnabled mismatch');
    assert.equal(store.state.hasUnsavedProgress, Boolean(fresh.hasUnsavedProgress), label + ': hasUnsavedProgress mismatch');
  } else {
    const fresh = await loadMultiLaneFrame(baseUrl, lanes);
    assert.deepEqual(store.state.view, fresh.lanesPayload.view, label + ': lane view mismatch');
    assert.deepEqual(normalizeScenes(store.state.scenes), normalizeScenes(fresh.lanesPayload.scenes), label + ': lane scenes mismatch');
    assert.deepEqual(normalizeStage4(store.state.stage4), normalizeStage4(fresh.lanesPayload.stage4), label + ': lane stage4 mismatch');
    assert.deepEqual(normalizeEcology(store.state.ecology), normalizeEcology(fresh.lanesPayload.ecology), label + ': lane ecology mismatch');
    assert.deepEqual(store.state.economy, fresh.lanesPayload.economy ?? null, label + ': lane economy mismatch');
    assert.equal(store.state.economyEnabled, Boolean(fresh.lanesPayload.economyEnabled), label + ': lane economyEnabled mismatch');
    assert.equal(store.state.hasUnsavedProgress, Boolean(fresh.lanesPayload.hasUnsavedProgress), label + ': lane hasUnsavedProgress mismatch');
    assert.deepEqual(store.state.standOverview, fresh.overview, label + ': standOverview mismatch');
  }
}

async function runDeltaCommandAndAssertParity(baseUrl, path, body, mode, lanes, label, compTarget = null) {
  const fullBody = { ...body, fence: api.currentFence(), replyMode: 'delta' };
  if (compTarget) {
    fullBody.competitionTarget = compTarget;
    store.state.competitionTarget = compTarget;
  }
  const res = await httpJson(baseUrl, path, fullBody);
  assert.equal(res.status, 200, label + ': HTTP ' + res.status + ' ' + JSON.stringify(res.json));
  assert.equal(res.replyModeHeader, 'delta', label + ': expected X-Multi-Reply-Mode: delta');
  assert.equal(res.json.replyMode, 'delta', label + ': expected replyMode delta');
  assert.equal(res.json.view, undefined, label + ': delta reply must omit full view');

  const applied = api.applyCommandDelta(res.json, { skipRender: true, skipCompetitionRefresh: true });
  assert.equal(applied, true, label + ': applyCommandDelta returned false');

  await assertMatchesFreshFull(baseUrl, mode, lanes, label);

  if (compTarget) {
    assert.ok(store.state.competition, label + ': expected piggybacked competition');
    const freshComp = await httpJson(baseUrl, 'api/multi/competition', {
      fence: api.currentFence(),
      areaId: compTarget.areaId,
      treeId: compTarget.treeId,
    });
    assert.equal(freshComp.status, 200);
    assert.deepEqual(store.state.competition.report, freshComp.json.competition, label + ': piggybacked competition mismatch');
  }
  return res;
}

function findEligiblePruneTree(area) {
  const s4Area = store.state.stage4.areas.find((a) => a.areaId === area.areaId);
  for (const tr of area.trees) {
    if (!tr.isLiving) continue;
    const s4t = s4Area.trees.find((t) => t.treeId === tr.treeId);
    if (s4t && s4t.pruneEligible) return tr;
  }
  return null;
}

// Every delta must also carry the same next-review preview a full reply would.
async function assertReviewPreviewParity(baseUrl, delta, label) {
  const fresh = await httpJson(baseUrl, 'api/multi/view');
  assert.deepEqual(delta.reviewPreview ?? null, fresh.json.reviewPreview ?? null, label + ': reviewPreview mismatch');
}

// Seeded walk over random routine actions on random trees, in loaded and unloaded racks, including combinations no one
// would pick by hand (Fell on a Crop, Habitat or pruned tree, Crop on a felled one). The merged state must equal a fresh
// full stand after every accepted action, and a refused action must change nothing.
async function randomWalk(baseUrl, mode, lanes, seed, steps, label) {
  let x = seed >>> 0;
  const rnd = (n) => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return Math.floor((x / 2 ** 32) * n); };
  const stand = (await httpJson(baseUrl, 'api/multi/view')).json;
  api.expandCompactLanePayload(stand);
  // A small pool makes the same tree collect several marks.
  const pool = [];
  for (const area of stand.view.areas) {
    const living = area.trees.filter((t) => t.isLiving);
    for (let i = 0; i < 4 && living.length; i++) pool.push({ areaId: area.areaId, treeId: living[rnd(living.length)].treeId });
  }
  const eligible = findEligiblePruneTree(store.state.view.areas[0]);
  if (eligible) pool.push({ areaId: store.state.view.areas[0].areaId, treeId: eligible.treeId });
  const seen = {};
  const marks = Object.fromEntries(stand.view.areas.map((a) => [a.areaId, a]));
  for (let i = 0; i < steps; i++) {
    const t = pool[rnd(pool.length)];
    const target = rnd(2) ? t : pool[rnd(pool.length)];
    const money = store.state.economyEnabled;
    const has = {
      crop: marks[t.areaId].cropTreeIds.includes(t.treeId), habitat: marks[t.areaId].habitatTreeIds.includes(t.treeId),
      fell: store.state.view.pending.some((o) => o.treeId === t.treeId), prune: store.state.stage4.pendingPrunes.some((o) => o.treeId === t.treeId),
    };
    const actions = [
      ['crop/' + (has.crop ? 'unmark' : 'mark')], ['habitat/' + (has.habitat ? 'unmark' : 'mark')],
      ['prune/' + (has.prune ? 'remove' : 'add')], ...(has.fell ? [['pending/remove']] : [['pending/add', { reason: 'Walk' }], ['pending/add', { reason: 'Walk' }]]),
      ...(has.fell && money ? [['economy/disposition', { disposition: 'KeepForUse' }], ['economy/executor', null]] : []),
    ];
    const [name, extra] = actions[rnd(actions.length)];
    const body = name === 'economy/executor'
      ? { kind: 'Fell', areaId: t.areaId, targetKey: t.treeId, executor: 'Contractor' }
      : { ...t, ...extra };
    const before = clone(store.state.view);
    store.state.competitionTarget = target;
    const res = await httpJson(baseUrl, 'api/multi/' + name, { ...body, fence: api.currentFence(), replyMode: 'delta', competitionTarget: target });
    const step = `${label} #${i} ${name}`;
    if (res.status === 409) {
      assert.ok(res.json.view && res.json.refusal, step + ': a refusal keeps the full reply');
      assert.deepEqual(store.state.view, before);
      seen.refused = (seen.refused || 0) + 1;
    } else {
      assert.equal(res.status, 200, step + ': ' + JSON.stringify(res.json));
      assert.equal(api.applyCommandDelta(res.json, { skipRender: true, skipCompetitionRefresh: true }), true, step + ': not merged');
      for (const m of res.json.areaMarks || []) marks[m.areaId] = m;
      seen[name] = (seen[name] || 0) + 1;
    }
    await assertMatchesFreshFull(baseUrl, mode, lanes, step);
    if (res.status === 200) await assertReviewPreviewParity(baseUrl, res.json, step);
  }
  console.log(`${label}: ${steps} steps`, JSON.stringify(seen));
}

await withFreshServer(async ({ baseUrl }) => {
  // ---- 1. 2-rack Scenario 1 starter -----------------------------------------------------------------------
  const initView = await httpJson(baseUrl, 'api/multi/view');
  assert.equal(initView.status, 200);
  const madeS1 = await httpJson(baseUrl, 'api/multi/woodland/new', {
    choice: 'custom',
    economyEnabled: false,
    confirmDiscardUnsaved: true,
    recipe: {
      generatorId: 'ccf-2d-forest-maker',
      generatorVersion: 1,
      presetId: null,
      widthM: 40,
      lengthM: 40,
      laneCount: 2,
      startAgeYears: 25,
      stemsPerHa: 1800,
      seed: 20261130,
      speciesMix: 'PureSitka',
      oakPercent: 0,
      beechPercent: 0,
    },
    fence: api.fenceOfView(initView.json.view),
  });
  assert.equal(madeS1.status, 200);
  const s1View = await httpJson(baseUrl, 'api/multi/view');
  assert.equal(s1View.status, 200);
  setClientStateFromFullView(s1View.json);

  const area0 = store.state.view.areas[0];
  const living0 = area0.trees.filter((t) => t.isLiving);
  const tA = living0[0];
  const tB = living0[1];
  const tPrune = findEligiblePruneTree(area0) || living0[2];

  // Backward compatibility: default competition returns full view + competition
  const compFull = await httpJson(baseUrl, 'api/multi/competition', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId,
  });
  assert.equal(compFull.status, 200);
  assert.ok(compFull.json.view, 'default competition must still include full view');
  assert.equal(compFull.json.replyMode, undefined);

  // Opt-in delta competition: tiny payload, exact competition report match
  const compDelta = await httpJson(baseUrl, 'api/multi/competition', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId, replyMode: 'delta',
  });
  assert.equal(compDelta.status, 200);
  assert.equal(compDelta.replyModeHeader, 'delta');
  assert.equal(compDelta.json.view, undefined);
  assert.ok(compDelta.bytes < 16_384, 'competition delta should be < 16 KB, got ' + compDelta.bytes);
  api.requireCompetitionDelta(compDelta.json);
  assert.deepEqual(compDelta.json.competition, compFull.json.competition);

  // Validation: invalid replyMode -> 400; invalid competitionTarget -> 400
  const badMode = await httpJson(baseUrl, 'api/multi/competition', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId, replyMode: 'bogus',
  });
  assert.equal(badMode.status, 400);
  const badTarget = await httpJson(baseUrl, 'api/multi/crop/mark', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId, replyMode: 'delta',
    competitionTarget: { areaId: '', treeId: tA.treeId },
  });
  assert.equal(badTarget.status, 400);

  // Stale fence refusal with replyMode: 'delta' STILL returns full 409 refusal with view + refusal
  const staleFence = { ...api.currentFence(), planStateRevision: api.currentFence().planStateRevision + 99 };
  const staleRes = await httpJson(baseUrl, 'api/multi/crop/mark', {
    fence: staleFence, areaId: area0.areaId, treeId: tA.treeId, replyMode: 'delta',
  });
  assert.equal(staleRes.status, 409);
  assert.ok(staleRes.json.view && staleRes.json.refusal, '409 refusal must keep full payload');
  assert.equal(staleRes.json.replyMode, undefined);

  // Default caller without replyMode on crop/mark still gets full reply
  const fullCrop = await httpJson(baseUrl, 'api/multi/crop/mark', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId,
  });
  assert.equal(fullCrop.status, 200);
  assert.ok(fullCrop.json.view && fullCrop.json.scenes && fullCrop.json.stage4, 'default crop/mark must return full reply');
  setClientStateFromFullView(fullCrop.json);

  // Now run EVERY routine action in delta mode on 2-rack Scenario 1 and verify exact parity:
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/unmark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:crop/unmark', { areaId: area0.areaId, treeId: tA.treeId });
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/mark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:crop/mark', { areaId: area0.areaId, treeId: tA.treeId });
  // Directly mark a Crop tree as Habitat (switches Crop -> Habitat + updates Habitat prune exclusion!)
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/mark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:habitat/mark-from-crop');
  // Directly mark a Habitat tree back to Crop (switches Habitat -> Crop + restores prune eligibility!)
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/mark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:crop/mark-from-habitat');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/unmark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:crop/unmark-2');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/mark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:habitat/mark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/unmark',
    { areaId: area0.areaId, treeId: tA.treeId }, 'two-area', null, 's1:habitat/unmark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/add',
    { areaId: area0.areaId, treeId: tB.treeId, reason: 'Delta parity fell' }, 'two-area', null, 's1:pending/add', { areaId: area0.areaId, treeId: tA.treeId });
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/remove',
    { areaId: area0.areaId, treeId: tB.treeId }, 'two-area', null, 's1:pending/remove', { areaId: area0.areaId, treeId: tA.treeId });
  if (tPrune) {
    await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/prune/add',
      { areaId: area0.areaId, treeId: tPrune.treeId }, 'two-area', null, 's1:prune/add');
    await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/prune/remove',
      { areaId: area0.areaId, treeId: tPrune.treeId }, 'two-area', null, 's1:prune/remove');
  }

  // Fell on the selected tree itself: the server then has no "if this tree were felled" total (null), and the competitor
  // report must still be accepted, not cleared.
  const fellSelf = await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/add',
    { areaId: area0.areaId, treeId: tB.treeId, reason: 'Fell the selected tree' }, 'two-area', null, 's1:pending/add-selected',
    { areaId: area0.areaId, treeId: tB.treeId });
  assert.equal(fellSelf.json.competition.hypotheticalTotal, null);
  api.requireCompetitionDelta({ replyMode: 'delta', fence: fellSelf.json.fence, areaId: area0.areaId, competition: fellSelf.json.competition });
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/remove',
    { areaId: area0.areaId, treeId: tB.treeId }, 'two-area', null, 's1:pending/remove-selected', { areaId: area0.areaId, treeId: tB.treeId });

  // ---- 2. Strict fence / session / revision mismatch & malformed delta rejection --------------------------
  const snapshotBeforeReject = clone(store.state.view);
  const validDeltaRes = await httpJson(baseUrl, 'api/multi/crop/mark', {
    fence: api.currentFence(), areaId: area0.areaId, treeId: tA.treeId, replyMode: 'delta',
  });
  assert.equal(validDeltaRes.status, 200);
  const goodDelta = validDeltaRes.json;

  // Wrong sessionId
  assert.equal(api.applyCommandDelta({ ...clone(goodDelta), fence: { ...clone(goodDelta.fence), sessionId: 'other-session' } }, { skipRender: true }), false);
  assert.deepEqual(store.state.view, snapshotBeforeReject, 'mismatched sessionId must not mutate state');
  // Wrong source annualRevision
  assert.equal(api.applyCommandDelta({
    ...clone(goodDelta),
    fence: { ...clone(goodDelta.fence), source: { ...clone(goodDelta.fence.source), annualRevision: 999 } },
  }, { skipRender: true }), false);
  assert.deepEqual(store.state.view, snapshotBeforeReject, 'mismatched source must not mutate state');
  // Wrong previousPlanStateRevision
  assert.equal(api.applyCommandDelta({ ...clone(goodDelta), previousPlanStateRevision: goodDelta.previousPlanStateRevision + 1 }, { skipRender: true }), false);
  assert.deepEqual(store.state.view, snapshotBeforeReject, 'mismatched previousPlanStateRevision must not mutate state');
  // Malformed delta (candidatesChanged true without candidate lists)
  assert.equal(api.applyCommandDelta({ ...clone(goodDelta), candidatesChanged: true, cropCandidateIds: null }, { skipRender: true }), false);
  assert.deepEqual(store.state.view, snapshotBeforeReject, 'malformed delta must not mutate state');
  // Invalid competition delta throws
  assert.throws(() => api.requireCompetitionDelta({ replyMode: 'full', fence: goodDelta.fence, areaId: area0.areaId, competition: {} }));
  // Valid delta still applies cleanly!
  assert.equal(api.applyCommandDelta(goodDelta, { skipRender: true }), true);
  await assertMatchesFreshFull(baseUrl, 'two-area', null, 's1:post-reject-valid-merge');

  await randomWalk(baseUrl, 'two-area', null, 11, 50, 'walk 2-rack');

  // ---- 3. 5-rack Forest Maker stand with Money On (lane-filtered C-FENCE frame) ---------------------------
  const made5 = await httpJson(baseUrl, 'api/multi/woodland/new', {
    choice: 'preset',
    presetId: 'fm-064-sitka-edge-broadleaves-v1',
    economyEnabled: true,
    confirmDiscardUnsaved: true,
    fence: api.currentFence(),
  });
  assert.equal(made5.status, 200);
  const lanes5 = ['MA-A', 'MA-B', 'MA-C'];
  setClientStateFromLaneFrame(await loadMultiLaneFrame(baseUrl, lanes5));
  const area5 = store.state.view.areas[0];
  const living5 = area5.trees.filter((t) => t.isLiving);
  const fA = living5[0];
  const fB = living5[1];
  const fPrune = findEligiblePruneTree(area5);

  const r5Comp = await httpJson(baseUrl, 'api/multi/competition', {
    fence: api.currentFence(), areaId: area5.areaId, treeId: fA.treeId, replyMode: 'delta',
  });
  assert.equal(r5Comp.status, 200);
  assert.ok(r5Comp.bytes < 16_384, '5-rack competition delta should be < 16 KB, got ' + r5Comp.bytes);

  const r5Crop = await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/mark',
    { areaId: area5.areaId, treeId: fA.treeId }, 'multi-lane', lanes5, '5r:crop/mark', { areaId: area5.areaId, treeId: fA.treeId });
  assert.ok(r5Crop.bytes < 32_768, '5-rack crop/mark delta should be < 32 KB, got ' + r5Crop.bytes);

  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/unmark',
    { areaId: area5.areaId, treeId: fA.treeId }, 'multi-lane', lanes5, '5r:crop/unmark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/mark',
    { areaId: area5.areaId, treeId: fA.treeId }, 'multi-lane', lanes5, '5r:habitat/mark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/unmark',
    { areaId: area5.areaId, treeId: fA.treeId }, 'multi-lane', lanes5, '5r:habitat/unmark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/add',
    { areaId: area5.areaId, treeId: fB.treeId, reason: '5-rack fell delta' }, 'multi-lane', lanes5, '5r:pending/add', { areaId: area5.areaId, treeId: fA.treeId });
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/economy/disposition',
    { areaId: area5.areaId, treeId: fB.treeId, disposition: 'KeepForUse' }, 'multi-lane', lanes5, '5r:economy/disposition');
  if (fPrune) {
    await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/prune/add',
      { areaId: area5.areaId, treeId: fPrune.treeId }, 'multi-lane', lanes5, '5r:prune/add');
    await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/economy/executor',
      { kind: 'Prune', areaId: area5.areaId, targetKey: fPrune.treeId, executor: 'Contractor' }, 'multi-lane', lanes5, '5r:economy/executor');
    await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/prune/remove',
      { areaId: area5.areaId, treeId: fPrune.treeId }, 'multi-lane', lanes5, '5r:prune/remove');
  }
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/remove',
    { areaId: area5.areaId, treeId: fB.treeId }, 'multi-lane', lanes5, '5r:pending/remove');

  // standOverview mismatch guard on multi-lane
  const ovMismatch = await httpJson(baseUrl, 'api/multi/crop/mark', {
    fence: api.currentFence(), areaId: area5.areaId, treeId: fA.treeId, replyMode: 'delta',
  });
  assert.equal(ovMismatch.status, 200);
  const origOvRev = store.state.standOverview.fence.planStateRevision;
  store.state.standOverview.fence.planStateRevision = origOvRev + 1;
  assert.equal(api.applyCommandDelta(ovMismatch.json, { skipRender: true }), false, 'standOverview rev mismatch must reject delta');
  store.state.standOverview.fence.planStateRevision = origOvRev;
  assert.equal(api.applyCommandDelta(ovMismatch.json, { skipRender: true }), true);
  await assertMatchesFreshFull(baseUrl, 'multi-lane', lanes5, '5r:post-ov-restore-merge');

  await randomWalk(baseUrl, 'multi-lane', lanes5, 22, 40, 'walk 5-rack');

  // ---- 4. Scenario 2 Working Mixed Forest (Money On, hillside, CropCandidateDisplay.Filter) ----------------
  const madeS2 = await httpJson(baseUrl, 'api/multi/woodland/new', {
    choice: 'preset',
    presetId: 'working-mixed-forest-v2',
    economyEnabled: true,
    confirmDiscardUnsaved: true,
    fence: api.currentFence(),
  });
  assert.equal(madeS2.status, 200);
  const ovS2 = await httpJson(baseUrl, 'api/multi/stand');
  assert.equal(ovS2.status, 200);
  const lanesS2 = ovS2.json.areas.slice(0, 3).map((a) => a.areaId);
  setClientStateFromLaneFrame(await loadMultiLaneFrame(baseUrl, lanesS2));
  const areaS2 = store.state.view.areas[0];
  const livingS2 = areaS2.trees.filter((t) => t.isLiving);
  // Pick a clean non-planned tree for Crop/Habitat/Fell parity on Scenario 2
  const s2A = livingS2.find((t) => t.defectNote === 'Straight bole') || livingS2[0];
  const s2B = livingS2.find((t) => t.treeId !== s2A.treeId && !store.state.view.pending.some((p) => p.treeId === t.treeId)) || livingS2[1];

  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/crop/mark',
    { areaId: areaS2.areaId, treeId: s2A.treeId }, 'multi-lane', lanesS2, 's2:crop/mark', { areaId: areaS2.areaId, treeId: s2A.treeId });
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/mark',
    { areaId: areaS2.areaId, treeId: s2A.treeId }, 'multi-lane', lanesS2, 's2:habitat/mark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/habitat/unmark',
    { areaId: areaS2.areaId, treeId: s2A.treeId }, 'multi-lane', lanesS2, 's2:habitat/unmark');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/add',
    { areaId: areaS2.areaId, treeId: s2B.treeId, reason: 'Scenario 2 delta fell' }, 'multi-lane', lanesS2, 's2:pending/add');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/economy/disposition',
    { areaId: areaS2.areaId, treeId: s2B.treeId, disposition: 'LeaveAsDeadwood' }, 'multi-lane', lanesS2, 's2:economy/disposition');
  await runDeltaCommandAndAssertParity(baseUrl, 'api/multi/pending/remove',
    { areaId: areaS2.areaId, treeId: s2B.treeId }, 'multi-lane', lanesS2, 's2:pending/remove');

  await randomWalk(baseUrl, 'multi-lane', lanesS2, 33, 40, 'walk Scenario 2');

  console.log('DELTA-MERGE PARITY PASS: all routine select/mark actions verified identical across 2-rack S1, 5-rack Money On, and Scenario 2');
}, { label: 'delta-merge-test' });
