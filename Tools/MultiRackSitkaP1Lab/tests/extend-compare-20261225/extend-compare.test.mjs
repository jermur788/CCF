// Sub-Job 2C (2026-12-25): what Extend Treatment's Inspect shows, and the Work Plan's comparison with the proposal, which is
// hidden until the player asks for it. The real panel code in a small DOM stand-in; drive-extend-compare.mjs beside this file
// checks the same on the real page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';
import { hooks, resetSessionUiState, state } from '../../src/Ui/multi/store.js';
import * as panel from '../../src/Ui/multi/panels/work-plan.js';

const read = (file) => readFileSync(new URL('../../src/Ui/multi/' + file, import.meta.url), 'utf8');

class FakeNode {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase(); this.attrs = new Map(); this.children = []; this.listeners = new Map();
    this.hidden = false; this.open = false; this.disabled = false; this.checked = false; this.value = ''; this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  set textContent(value) { this.children = [String(value)]; }
  get textContent() { return this.children.map((c) => (c instanceof FakeNode ? c.textContent : String(c))).join(' '); }
  setAttribute(name, value) { this.attrs.set(name, String(value)); if (name === 'data-pane') this.dataset.pane = String(value); }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
  removeAttribute(name) { this.attrs.delete(name); }
  hasAttribute(name) { return this.attrs.has(name); }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(type, handler) { this.listeners.set(type, handler); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  focus() {}
  scrollIntoView() {}
  click() { return this.listeners.get('click')?.(); }
}
const find = (root, match) => {
  if (!(root instanceof FakeNode)) return null;
  if (match(root)) return root;
  for (const child of root.children) { const hit = find(child, match); if (hit) return hit; }
  return null;
};

const FORK = 'MA-B-0013';
// Two racks. The fake engine proposes for every rack but the source: one Crop Tree, the forked Habitat Tree and one removal.
function woodland({ fells = ['MA-A-0093'], areas } = {}) {
  const nodes = new Map();
  const byId = (id) => {
    if (!nodes.has(id)) { const node = new FakeNode(); node.setAttribute('id', id); nodes.set(id, node); }
    return nodes.get(id);
  };
  globalThis.Node = FakeNode;
  globalThis.CSS = { escape: String };
  globalThis.window = { innerWidth: 1280, innerHeight: 720, setTimeout: () => 0, clearTimeout() {} };
  globalThis.document = { body: new FakeNode(), documentElement: new FakeNode(), activeElement: null, getElementById: byId,
    createElement: (tag) => new FakeNode(tag), createElementNS: (_, tag) => new FakeNode(tag), createTextNode: String,
    querySelector: () => null, querySelectorAll: () => [] };
  const rack = (id, treeIds) => ({ areaId: id, stand: {}, cropTreeIds: [], habitatTreeIds: [],
    trees: treeIds.map((treeId) => ({ treeId, isLiving: true, dbhCm: 20, heightM: 12.9, crownRadiusM: 1.9, xm: 1, zm: 1 })) });
  Object.assign(state, { woodlandChosen: true, inspection: null, lock: null, busy: false, standOverview: null, ecology: null, economy: null,
    economyEnabled: false, extendTreatment: null, quickMark: null, planCompare: null, replacedSessionId: null, areaId: 'MA-A', activeRackId: 'MA-A' });
  state.view = { sessionId: 's', planStateRevision: 1, source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 },
    pending: fells.map((treeId) => ({ areaId: treeId.slice(0, 4), treeId, kind: 'Fell' })), approved: null, events: [],
    areas: areas ?? [rack('MA-A', ['MA-A-0093', 'MA-A-0099']), rack('MA-B', [FORK, 'MA-B-0020', 'MA-B-0021'])] };
  const sent = [];
  globalThis.fetch = async (path, init) => {
    const body = JSON.parse(init.body);
    sent.push([path.replace('api/multi/', ''), body.sourceRackId, body.targetRackIds ?? 'all']);
    if (page.refuse || (page.refuseTicked && body.targetRackIds)) return { status: 409, json: async () => ({ refusal: { code: 'X', message: page.refuse || page.refuseTicked } }) };
    return { status: 200, json: async () => ({ previewKey: 'k', source: { cropTreeCount: 1, habitatTreeCount: 0, removedTreeCount: 1 },
      targets: ['MA-A', 'MA-B'].filter((id) => id !== body.sourceRackId).map((rackId) => ({ rackId, comparability: 'Comparable', reasons: [], warnings: [], findings: [],
        cropTreeIds: ['MA-B-0020'], habitatTreeIds: page.suggests ? [FORK] : [], habitatReasons: { [FORK]: 'Forked stem' }, removals: [{ treeId: 'MA-B-0021', reasons: [] }],
        projectedBasalAreaRemovalPercent: '20%', summary: '' })) }) };
  };
  const looks = [];
  hooks.focusProposal = async (...at) => { looks.push(at); return true; };
  hooks.renderAll = () => { panel.renderExtendTreatment(); panel.renderPlanCompare?.(); };
  const page = { byId, sent, looks, refuse: null, refuseTicked: null, suggests: true,
    result: () => byId('extend-result'),
    card: () => find(byId('extend-result'), (n) => n.getAttribute('id') === 'extend-inspection'),
    inspect: () => find(byId('extend-result'), (n) => n.getAttribute('data-inspect-proposal') === FORK),
    openExtend: async (source = 'MA-A') => {
      byId('side').setAttribute('data-pane', 'extend');
      state.extendTreatment = { open: true, sourceRackId: source, ids: [] };
      hooks.renderAll();
      for (let i = 0; i < 6; i++) await turn();
    },
    // Run with the tutorial’s Extend card on screen.
    lesson: () => { globalThis.document.querySelector = (selector) => (/rack2-thinning/.test(selector) ? new FakeNode() : null); },
    tick: async (checked) => {
      panel.onExtendTargetChange({ target: { checked, value: 'MA-B', matches: () => true } });
      for (let i = 0; i < 4; i++) await turn();
    },
    // The woodland changes elsewhere and the racks are read again.
    edit: async (change = {}) => {
      state.view = { ...state.view, planStateRevision: state.view.planStateRevision + 1, ...change };
      hooks.renderAll();
      for (let i = 0; i < 8; i++) await turn();
    },
    locked: () => byId('extend-accept').disabled,
    compare: async () => { panel.togglePlanCompare(); for (let i = 0; i < 4; i++) await turn(); } };
  return page;
}

// ---- 1. Extend Treatment: Inspect ----------------------------------------------------------------------------------------
test('Inspect opens the suggested tree’s details on the panel and asks the map for that tree', async () => {
  const page = woodland();
  await page.openExtend();
  assert.equal(page.card(), null, 'nothing is inspected before the click');
  await page.inspect().click();
  const card = page.card();
  assert.ok(card, 'the click opens the inspection card');
  assert.match(card.textContent, /Inspecting R2-13[\s\S]*Forked stem[\s\S]*20\.0 cm[\s\S]*12\.9 m[\s\S]*1\.9 m/);
  assert.match(card.textContent, /Look for the ring labelled R2-13 on the map\.[\s\S]*Nothing is marked until you choose Apply\./);
  assert.deepEqual(page.looks, [['MA-B', FORK]]);
  assert.deepEqual({ ...panel.extendInspection() }, { areaId: 'MA-B', treeId: FORK });
});

test('Inspect keeps the source rack, the ticked racks and the proposal; a second click goes back to the tree', async () => {
  const page = woodland();
  await page.openExtend();
  const { preview, ids, sourceRackId } = state.extendTreatment;
  await page.inspect().click();
  await page.inspect().click();
  assert.equal(page.looks.length, 2);
  assert.ok(page.card());
  assert.equal(state.extendTreatment.preview, preview);
  assert.deepEqual([state.extendTreatment.sourceRackId, state.extendTreatment.ids], [sourceRackId, ids]);
  assert.equal(page.sent.length, 2, 'inspecting asks the engine for nothing new');
  assert.equal(page.byId('extend-treatment').dataset.extendState, 'ready');
});

test('Close ends the inspection; an edit elsewhere keeps it', async () => {
  const page = woodland();
  await page.openExtend();
  await page.inspect().click();
  await page.edit();
  assert.ok(page.card(), 'still open after the woodland changed and was read again');
  find(page.card(), (n) => n.tagName === 'BUTTON').click();
  assert.equal(page.card(), null);
  assert.equal(panel.extendInspection(), null);
  await page.edit();
  assert.equal(page.card(), null, 'and it stays closed');
});

test('ticking Rack 2 enables Apply with or without a voluntary inspection', async () => {
  const page = woodland();
  page.lesson();
  await page.openExtend();
  await page.tick(false);
  await page.tick(true);
  assert.equal(page.locked(), false, 'a valid proposal needs no inspection');
  assert.equal(page.card(), null);
  await page.tick(false);
  await page.inspect().click();
  assert.ok(page.card(), 'the details are shown');
  assert.ok(panel.extendInspection(), 'and the ring');
  assert.match(page.card().textContent, /Rack 2 is not ticked, so Apply leaves this tree out\./);
  assert.equal(page.locked(), true, 'there is nothing to apply yet');
  assert.deepEqual(state.extendTreatment.ids, [], 'looking does not tick the rack');
  await page.tick(true);
  assert.equal(page.locked(), false);
  assert.ok(page.card(), 'still open: it was never hidden');
  assert.match(page.card().textContent, /Nothing is marked until you choose Apply\./);
});

test('an open inspection stays open while its rack is unticked and ticked; a closed one does not come back', async () => {
  const page = woodland();
  await page.openExtend();
  await page.inspect().click();
  for (const checked of [false, true, false]) {
    await page.tick(checked);
    assert.ok(page.card() && panel.extendInspection(), 'ticked: ' + checked);
  }
  find(page.card(), (n) => n.tagName === 'BUTTON').click();
  await page.tick(true);
  assert.equal(page.card(), null);
  assert.equal(panel.extendInspection(), null);
});

test('wherever the Inspect button is, choosing it shows the details and the ring', async () => {
  const states = {
    ready: async () => {},
    unticked: (page) => page.tick(false),
    'being read again': async () => { globalThis.fetch = () => new Promise(() => {}); panel.requestExtendPreview(); await turn(); },
    'reading failed, Try again offered': async (page) => { page.refuseTicked = 'No answer.'; await page.tick(true); assert.equal(page.byId('extend-preview').hidden, false); },
    'approved plan': (page) => page.edit({ approved: { orders: state.view.pending }, pending: [] }),
    'no map': async () => { hooks.focusProposal = async () => false; },
    'rack not loaded': async () => { hooks.focusProposal = async () => false; state.view.areas[1].trees = []; hooks.renderAll(); },
  };
  for (const [name, enter] of Object.entries(states)) {
    const page = woodland();
    await page.openExtend();
    await enter(page);
    assert.ok(page.inspect(), name + ': the button is there');
    assert.equal(page.card(), null, name);
    await page.inspect().click();
    assert.ok(page.card(), name + ': details');
    assert.ok(panel.extendInspection(), name + ': ring');
  }
});

test('there is no Inspect button, and no old inspection, while the woodland is stale, unread or read from another rack', async () => {
  const page = woodland();
  await page.openExtend();
  await page.inspect().click();
  state.view = { ...state.view, planStateRevision: 2 };
  panel.renderExtendTreatment();
  assert.equal(page.inspect(), null, 'stale');
  assert.equal(panel.extendInspection(), null);
  for (let i = 0; i < 8; i++) await turn();
  assert.ok(page.card(), 'read again: the same look goes on');
  panel.onExtendSourceChange({ target: { value: 'MA-B' } });
  for (let i = 0; i < 8; i++) await turn();
  assert.equal(page.inspect(), null, 'another source');
  panel.onExtendSourceChange({ target: { value: 'MA-A' } });
  for (let i = 0; i < 8; i++) await turn();
  assert.ok(page.inspect());
  assert.equal(page.card(), null, 'choosing Rack 1 again does not bring the old inspection back');
});

test('a click that can show nothing counts for nothing', async () => {
  const page = woodland();
  page.lesson();
  await page.openExtend();
  const old = page.inspect();
  state.view = { ...state.view, planStateRevision: 2 }; // the page has not been drawn again yet
  await old.click();
  assert.equal(page.card(), null);
  assert.deepEqual(page.looks, [], 'the map does not move either');
  for (let i = 0; i < 8; i++) await turn();
  assert.equal(page.card(), null);
  assert.equal(page.locked(), false, 'the fresh proposal is ready without inspection');
});

test('an inspection whose tree is no longer suggested, or whose reading failed, does not come back by itself', async () => {
  const lose = {
    'no longer suggested': [(page) => { page.suggests = false; return page.edit(); }, (page) => { page.suggests = true; return page.edit(); }],
    'nothing left to copy': [(page) => page.edit({ pending: [] }), (page) => page.edit({ pending: [{ areaId: 'MA-A', treeId: 'MA-A-0093', kind: 'Fell' }] })],
    'reading failed': [(page) => { page.refuse = 'No answer.'; return page.edit(); }, async (page) => { page.refuse = null; await panel.requestExtendPreview(); await turn(); }],
  };
  for (const [name, [gone, back]] of Object.entries(lose)) {
    const page = woodland();
    await page.openExtend();
    await page.inspect().click();
    await gone(page);
    assert.equal(page.card(), null, name);
    await back(page);
    assert.ok(page.inspect(), name + ': suggested again');
    assert.equal(page.card(), null, name + ': and not inspected');
    assert.equal(panel.extendInspection(), null, name);
  }
});

test('Inspect says so when the map cannot show the tree', async () => {
  const page = woodland();
  hooks.focusProposal = async () => false;
  await page.openExtend();
  await page.inspect().click();
  assert.match(page.card().textContent, /The map can’t show it right now\./);
});

test('a source rack with no felling is explained on the panel, and no request is sent to be refused', async () => {
  const page = woodland();
  await page.openExtend('MA-B');
  assert.deepEqual(page.sent, []);
  assert.equal(page.byId('extend-treatment').dataset.extendState, 'refused', 'the state the tutorial card reads');
  assert.equal(page.byId('extend-accept').disabled, true);
  assert.equal(page.byId('extend-preview').hidden, true, 'trying again would change nothing');
  assert.match(page.result().textContent, /Nothing to copy from Rack 2 yet[\s\S]*Set Source sample to Rack 1\./);
  const none = woodland({ fells: [] });
  await none.openExtend();
  assert.deepEqual(none.sent, []);
  assert.match(none.result().textContent, /First choose a tree to fell in Rack 1, then come back here\./);
});

test('the engine is still asked when the page cannot be sure', async () => {
  const page = woodland({ fells: [], areas: [{ areaId: 'MA-A', stand: {} }, { areaId: 'MA-B', stand: {}, trees: [] }] });
  page.refuse = 'Rack 1 has no felling this year to copy.';
  await page.openExtend();
  assert.deepEqual(page.sent, [['extend-treatment/preview', 'MA-A', 'all']]);
  assert.equal(page.byId('extend-preview').hidden, false, 'Try again is offered');
});

test('felling this year counts whether it is ordered, approved or done; other deaths and other years do not', () => {
  const page = woodland({ fells: [] });
  const has = () => panel.rackHasFelling('MA-A');
  assert.equal(has(), false);
  state.view.pending = [{ areaId: 'MA-B', treeId: FORK }];
  assert.equal(has(), false, 'another rack’s order');
  state.view.approved = { orders: [{ areaId: 'MA-A', treeId: 'MA-A-0093' }] };
  assert.equal(has(), true);
  state.view.approved = null;
  const tree = state.view.areas[0].trees[0];
  for (const [year, cause, want] of [[0, 'fell', true], [0, 'wind', false], [-1, 'fell', false]]) {
    Object.assign(tree, { isLiving: false, death: { ecologicalYear: year, cause } });
    assert.equal(has(), want, cause + ' in year ' + year);
  }
  assert.ok(page);
});

// ---- 2. Work Plan: Compare with proposed ----------------------------------------------------------------------------------
test('the comparison is hidden in the page itself, with a plain button that opens it', () => {
  const html = read('multi.html');
  assert.match(html, /<button type="button" id="plan-compare-toggle"[^>]*aria-expanded="false" aria-controls="plan-compare-body">Compare with proposed<\/button>\s*<div id="plan-compare-body"[^>]* hidden><\/div>/);
  assert.equal(state.planCompare, null, 'and closed in the page state');
});

test('the Work Plan asks for no proposal and shows none until Compare is chosen', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  hooks.renderAll();
  await turn();
  assert.deepEqual(page.sent, []);
  assert.equal(page.byId('plan-compare-body').hidden, true);
  assert.equal(page.byId('plan-compare-body').children.length, 0);
  assert.equal(panel.planCompareHighlights(), null);
  assert.equal(page.byId('plan-compare-toggle').textContent, 'Compare with proposed');
});

test('Compare shows the player’s marks beside the proposal, on the panel and the map, and changes nothing; Hide removes both', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  state.view.areas[1].cropTreeIds = ['MA-B-0020'];
  const before = JSON.stringify(state.view);
  await page.compare();
  const body = page.byId('plan-compare-body');
  assert.deepEqual(page.sent, [['extend-treatment/preview', 'MA-A', 'all']], 'one read-only question');
  assert.equal(body.hidden, false);
  assert.equal(page.byId('plan-compare-toggle').textContent, 'Hide comparison');
  assert.equal(page.byId('plan-compare-toggle').getAttribute('aria-expanded'), 'true');
  const cell = (rackId, which) => find(find(body, (n) => n.getAttribute('data-compare-rack') === rackId), (n) => n.getAttribute('data-compare') === which).textContent.trim().replace(/\s+/g, ' ');
  assert.equal(cell('MA-A', 'yours'), '1 to fell');
  assert.equal(cell('MA-A', 'proposed'), 'Copied from here');
  assert.equal(cell('MA-B', 'yours'), '1 Crop');
  assert.equal(cell('MA-B', 'proposed'), '1 Crop 1 Habitat 1 to fell');
  assert.match(body.textContent, /It is one option, not the only right cut\. It is not in your plan/);
  assert.deepEqual(panel.planCompareHighlights().removal, [{ areaId: 'MA-B', treeId: 'MA-B-0021' }]);
  assert.equal(JSON.stringify(state.view), before);
  await page.compare();
  assert.equal(body.hidden, true);
  assert.equal(panel.planCompareHighlights(), null);
  assert.equal(page.sent.length, 1);
});

test('an open comparison follows the plan; with nothing to copy it says so and sends nothing', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  await page.compare();
  state.view = { ...state.view, planStateRevision: 2, pending: [] };
  assert.equal(panel.planCompareHighlights(), null, 'an old proposal is never drawn over a newer plan');
  hooks.renderAll();
  await turn();
  assert.equal(page.sent.length, 1);
  assert.match(page.byId('plan-compare-body').textContent, /Nothing is proposed yet\.[\s\S]*first choose a tree to fell\./);
});

test('leaving the Work Plan or opening another woodland hides the comparison again', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  await page.compare();
  assert.ok(state.planCompare);
  panel.showPane('rack');
  assert.equal(state.planCompare, null);
  await page.compare();
  resetSessionUiState();
  assert.equal(state.planCompare, null);
});

test('finishing either guided half clears the comparison, its rings and any late reply', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  for (const [half, next] of [['first', 'none'], ['first', 'second'], ['second', null]]) {
    await page.compare();
    assert.ok(panel.planCompareHighlights());
    assert.equal(panel.closeCompareAfterHalf(half, half), false);
    assert.ok(state.planCompare);
    assert.equal(panel.closeCompareAfterHalf(half, next), true);
    assert.equal(state.planCompare, null);
    assert.equal(panel.planCompareHighlights(), null);
    assert.equal(page.byId('plan-compare-body').hidden, true);
    assert.equal(page.byId('plan-compare-body').textContent, '');
    assert.equal(page.byId('plan-compare-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(page.byId('side').dataset.pane, 'plan');
  }
  panel.togglePlanCompare();
  panel.closeCompareAfterHalf('second', null);
  await turn();
  assert.equal(state.planCompare, null);
  assert.equal(panel.planCompareHighlights(), null);
});

test('a refused proposal gives the reason, and does not ask again by itself', async () => {
  const page = woodland();
  page.refuse = 'The woodland changed.';
  page.byId('side').setAttribute('data-pane', 'plan');
  await page.compare();
  for (let i = 0; i < 5; i++) { hooks.renderAll(); await turn(); }
  assert.equal(page.sent.length, 1);
  assert.match(page.byId('plan-compare-body').textContent, /The woodland changed\./);
});

test('Compare names the rack to choose in Extend when that is not the one Extend starts on', async () => {
  const page = woodland();
  page.byId('side').setAttribute('data-pane', 'plan');
  await page.compare();
  assert.match(page.byId('plan-compare-body').textContent, /To use it, open the Extend tab\./);
  const other = woodland({ fells: ['MA-B-0021'] });
  other.byId('side').setAttribute('data-pane', 'plan');
  await other.compare();
  assert.match(other.byId('plan-compare-body').textContent, /To use it, open the Extend tab and set Source sample to Rack 2\./);
});
