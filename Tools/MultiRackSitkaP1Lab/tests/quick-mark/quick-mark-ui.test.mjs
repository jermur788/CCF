import assert from 'node:assert/strict';
import test from 'node:test';
import { hooks, resetSessionUiState, state } from '../../src/Ui/multi/store.js';
import { previewQuickMark, refreshPlanProjection, renderQuickMark, stageQuickMark, toggleQuickMark } from '../../src/Ui/multi/panels/work-plan.js';

// Exercise the real readOnlyPost, run and direct view publication with a minimal panel and scripted HTTP replies.
class Element {
  textContent = '';
  setAttribute(name, value) { this[name] = value; }
  getAttribute(name) { return this[name]; }
  append(child) { this.textContent += child.textContent ?? child; }
  replaceChildren(...children) { this.textContent = children.map(c => c.textContent).join('\n'); }
  focus() {}
}

function setup(t) {
  const saved = { ...state };
  const savedHooks = { ...hooks };
  const originalFetch = globalThis.fetch;
  const nodes = Object.fromEntries(['open', 'rack', 'stand', 'result', 'stage', 'done'].map(id => ['quick-mark-' + id, new Element()]));
  const dock = new Element();
  Object.assign(nodes, { 'quick-mark': new Element(), 'tutorial-dock': dock, 'plan-sheet-body': new Element() });
  globalThis.Node = Element;
  globalThis.document = {
    getElementById: id => nodes[id], createElement: () => new Element(),
    documentElement: { classList: { add() {}, remove() {} } },
  };
  globalThis.window = { setTimeout() {} };
  const requests = [];
  const replies = [];
  globalThis.fetch = async (path, init) => {
    requests.push({ path, body: JSON.parse(init.body), method: init.method });
    const data = await replies.shift();
    return { status: data.refusal ? 409 : 200, json: async () => data };
  };
  const fence = { sessionId: 'session', source: { annualRevision: 0, ecologicalYear: 0, workRevision: 0 }, planStateRevision: 2 };
  const areas = ['A', 'B'].map(areaId => ({ areaId, trees: [], polygon: [], extent: { minXM: 0, minZM: 0, sideM: 20 }, stand: {} }));
  Object.assign(state, {
    view: { ...fence, areas, pending: [], events: [], approved: null }, areaId: 'B', woodlandChosen: true,
    recipe: { demo1Rectangular: true }, quickMark: null,
  });
  const updates = [];
  Object.assign(hooks, {
    reconcileDrafts() {}, refreshReviewPreview() {},
    renderAll() { updates.push(state.view.planStateRevision); renderQuickMark(); },
    async reread() { updates.push('reread'); },
  });
  const proposal = {
    cropTreeIds: ['crop'], fellTreeIds: ['fell1', 'fell2'], skippedCount: 3, cappedCount: 1, previewKey: 'key',
    racks: [{ rackIndex: 1, areaId: 'B', projectedRemovalPercent: 38.123456, capNote: 'The 40% limit left out one removal.' }],
  };
  t.after(() => {
    Object.assign(state, saved);
    Object.assign(hooks, savedHooks);
    globalThis.fetch = originalFetch;
    delete globalThis.Node;
    delete globalThis.document;
    delete globalThis.window;
  });
  return { nodes, dock, requests, replies, fence, proposal, updates, result: nodes['quick-mark-result'], stage: nodes['quick-mark-stage'] };
}

test('only Builder and free-play replica stands show Quick-Mark, never guided lessons or read-only surveys', async t => {
  const { nodes, dock, requests } = setup(t);
  const hidden = () => { renderQuickMark(); return nodes['quick-mark-open'].hidden; };
  assert.equal(hidden(), false);
  state.recipe = {};
  assert.equal(hidden(), true);
  state.scenarioOneReplicaSessionId = state.view.sessionId;
  assert.equal(hidden(), false);
  dock.setAttribute('data-tutorial-active', 'true');
  assert.equal(hidden(), true);
  await toggleQuickMark();
  dock.setAttribute('data-tutorial-active', 'false');
  state.inspection = { entry: { canAdvanceTime: false } };
  assert.equal(hidden(), true);
  await toggleQuickMark();
  assert.equal(requests.length, 0);
  state.inspection.entry.canAdvanceTime = true;
  assert.equal(hidden(), false);
});

test('This Rack uses the full stand index and Whole Stand omits it, showing the engine figures (removal % at one decimal)', async t => {
  const { replies, requests, proposal, fence, result, stage } = setup(t);
  state.standOverview = { areas: state.view.areas };
  state.view = { ...state.view, areas: [state.view.areas[1]] };
  replies.push(proposal, { ...proposal, racks: [{ areaId: 'A', projectedRemovalPercent: 0 }, ...proposal.racks] });
  await toggleQuickMark();
  assert.deepEqual(requests[0], { path: 'api/multi/quick-mark/preview', method: 'POST', body: { fence, scope: 'rack', rackIndex: 1 } });
  assert.match(result.textContent, /Proposed Crop Trees 1\nStrong competitors to queue 2/);
  assert.match(result.textContent, /Skipped .* 3\nLeft out by the 40% limit 1/);
  // Review F-01: the engine's 38.123456 is shown rounded to one decimal; the engine figure itself is unchanged.
  assert.match(result.textContent, /Rack 2 38\.1%\nThe 40% limit left out one removal/);
  assert.doesNotMatch(result.textContent, /38\.12/);
  assert.equal(proposal.racks[0].projectedRemovalPercent, 38.123456);
  assert.equal(stage.disabled, false);
  await previewQuickMark('stand');
  assert.deepEqual(requests[1].body, { fence, scope: 'stand' });
  assert.match(result.textContent, /Rack 1 0\.0%\nRack 2 38\.1%/);
});

test('empty scope cannot stage, but a proposal with only crops can', async t => {
  const { replies, requests, proposal, result, stage } = setup(t);
  replies.push({ ...proposal, cropTreeIds: [], fellTreeIds: [] }, { ...proposal, fellTreeIds: [] });
  await toggleQuickMark();
  assert.match(result.textContent, /Nothing new to stage in this scope/);
  assert.equal(stage.disabled, true);
  await stageQuickMark();
  assert.equal(requests.length, 1);
  await previewQuickMark('rack');
  assert.equal(stage.disabled, false);
});

test('stage echoes the key and scope, publishes the refreshed view and confirms Pending work', async t => {
  const { replies, requests, proposal, fence, updates, nodes } = setup(t);
  const view = { ...state.view, planStateRevision: 3, pending: proposal.fellTreeIds.map(treeId => ({ areaId: 'B', treeId })) };
  replies.push(proposal, { view });
  await toggleQuickMark();
  await stageQuickMark();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1], { path: 'api/multi/quick-mark/stage', method: 'POST',
    body: { fence, scope: 'rack', rackIndex: 1, previewKey: proposal.previewKey } });
  assert.equal(state.view, view);
  assert.deepEqual(updates, [3]);
  assert.equal(nodes['quick-mark'].hidden, true);
  assert.match(nodes['quick-mark-done'].textContent, /Marked 1 Crop Tree and added 2 Pending removals/);
});

test('stale preview rereads the stand, refusals stay readable and stage can be retried after preview', async t => {
  const { replies, proposal, result, stage, updates } = setup(t);
  replies.push({ refusal: { code: 'PlayerPlanStateStale' } }, { refusal: { code: 'WorkPlanAlreadyApproved', message: 'Cancel the approved plan.' } },
    proposal, { view: state.view, refusal: { code: 'QuickMarkPreviewStale', message: 'Preview this selection again.' } }, proposal);
  await toggleQuickMark();
  assert.match(result.textContent, /woodland changed/);
  assert.deepEqual(updates, ['reread']);
  await previewQuickMark('stand');
  assert.equal(result.textContent, 'Cancel the approved plan.');
  await previewQuickMark('stand');
  await stageQuickMark();
  assert.ok(state.manualAlert.parts.some(part => part.textContent === 'Preview this selection again.'));
  assert.equal(state.lock, null);
  assert.equal(state.busy, false);
  assert.equal(stage.disabled, true);
  await previewQuickMark('stand');
  assert.equal(stage.disabled, false);
});

test('scope changes, closing, new fences and active rack changes invalidate older previews', async t => {
  const { replies, requests, proposal, stage, result } = setup(t);
  const slow = Promise.withResolvers();
  replies.push(slow.promise, { ...proposal, previewKey: 'new' }, proposal, proposal);
  const first = toggleQuickMark();
  await previewQuickMark('stand');
  slow.resolve(proposal);
  await first;
  assert.equal(state.quickMark.preview.previewKey, 'new');
  await toggleQuickMark();
  assert.equal(state.quickMark, null);
  await toggleQuickMark();
  state.areaId = 'A';
  renderQuickMark();
  assert.equal(stage.disabled, true);
  assert.match(result.textContent, /active rack changed/);
  await stageQuickMark();
  await previewQuickMark('stand');
  state.view.planStateRevision++;
  await stageQuickMark();
  renderQuickMark();
  assert.equal(stage.disabled, true);
  assert.equal(requests.length, 4);
});

test('switching woodland cancels pending previews and avoids quote reads against the replaced session', async t => {
  const { requests, replies, proposal, nodes } = setup(t);
  const slow = Promise.withResolvers();
  replies.push(slow.promise);
  const reading = toggleQuickMark();
  resetSessionUiState();
  renderQuickMark();
  await refreshPlanProjection();
  slow.resolve(proposal);
  await reading;
  assert.equal(requests.length, 1);
  assert.equal(state.quickMark, null);
  assert.equal(nodes['quick-mark-open'].hidden, true);
  state.view = { ...state.view, sessionId: 'new-session' };
  state.recipe = { demo1Rectangular: true };
  renderQuickMark();
  assert.equal(nodes['quick-mark-open'].hidden, false);
});
