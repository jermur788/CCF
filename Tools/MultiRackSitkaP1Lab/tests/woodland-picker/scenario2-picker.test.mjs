// Scenario 2 screen picker: the New Woodland dialog offers "Scenario 2 — Working Mixed Forest" and creates it through the
// existing preset path. Runs under plain Linux node with no packages: node tests/woodland-picker/scenario2-picker.test.mjs
// It imports the real src/Ui/multi modules (woodland.js, api.js, store.js), stubs only window.fetch and a minimal DOM, and
// drives the real openWoodlandDialog / onWoodlandFieldChanged / onWoodlandCreate functions.
// Pattern: tests/custom-woodland-ui/compact-frame.test.mjs (same fake DOM idea; this one also models checked/disabled).
import assert from 'node:assert/strict';

const multiRoot = new URL('../../src/Ui/multi/', import.meta.url).href;

class FakeNode {
  constructor(tag) {
    this.dataset = {}; this.tag = tag; this.children = []; this.attrs = {}; this.open = false; this.disabled = false; this.hidden = false;
    this.checked = false; this.className = ''; this.ownText = ''; this.handlers = {}; this.ownValue = undefined;
  }
  get textContent() { return this.ownText + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(value) { this.ownText = String(value); this.children = []; }
  get value() { return this.ownValue !== undefined ? this.ownValue : (this.attrs.value !== undefined ? this.attrs.value : ''); }
  set value(v) { this.ownValue = String(v); }
  get name() { return this.attrs.name; }
  get options() { return this.children.filter((c) => typeof c !== 'string'); }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.ownText = ''; this.children = items; }
  setAttribute(name, value) { this.attrs[name] = value; }
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }
  hasAttribute(name) { return name in this.attrs; }
  removeAttribute(name) { delete this.attrs[name]; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  closest() { return new FakeNode('div'); }
  focus() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  get classList() { return { add() {}, remove() {}, contains: () => false, toggle() {} }; }
}
function descendants(node, out = []) {
  for (const child of node.children) if (typeof child !== 'string') { out.push(child); descendants(child, out); }
  return out;
}

globalThis.Node = FakeNode;
const handles = new Map();
const handle = (id) => { if (!handles.has(id)) handles.set(id, new FakeNode('div')); return handles.get(id); };
// The debounce timer runs immediately unless a test switches to manual mode, where callbacks queue until flushTimers().
const timers = { manual: false, queue: new Map(), next: 1 };
globalThis.window = {
  innerWidth: 1920, innerHeight: 1080,
  setTimeout: (fn) => {
    if (!timers.manual) { fn(); return 0; }
    const id = timers.next++;
    timers.queue.set(id, fn);
    return id;
  },
  clearTimeout: (id) => { timers.queue.delete(id); },
};
const flushTimers = () => { const pending = [...timers.queue.values()]; timers.queue.clear(); for (const fn of pending) fn(); };
globalThis.document = {
  getElementById: (id) => (id === 'alert' ? null : handle(id)),
  createElement: (tag) => new FakeNode(tag),
  createElementNS: (_ns, tag) => new FakeNode(tag),
  documentElement: new FakeNode('html'),
  activeElement: null,
  querySelectorAll: () => [],
  querySelector: (selector) => {
    if (selector === 'input[name="woodland-choice"]:checked') return radios().find((r) => r.checked) || null;
    const exact = /^input\[name="woodland-choice"\]\[value="(.+)"\]$/.exec(selector);
    if (exact) return radios().find((r) => r.value === exact[1]) || null;
    return null;
  },
};
const radios = () => descendants(handle('woodland-choices')).filter((n) => n.tag === 'input' && n.attrs.name === 'woodland-choice');

const woodland = await import(multiRoot + 'dialogs/woodland.js');
const store = await import(multiRoot + 'store.js');
const { state, hooks } = store;
for (const name of Object.keys(hooks)) hooks[name] = () => null;
const followUps = { reviewPreview: 0 };
hooks.refreshReviewPreview = () => { followUps.reviewPreview++; };

// Minimal server-shaped answers. The options reply mirrors api/multi/woodland/options as far as this dialog reads it: four
// server presets (never Scenario 2), two built-ins, and the site-moisture list. No builder block is needed for presets.
const fence = { sessionId: 's-1', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 }, planStateRevision: 1 };
const preset = (presetId, title) => ({ presetId, title, totalStems: 10, cellCount: 5, experimentId: 'exp-' + presetId, recipe: { laneCount: 2 }, siteFixed: false });
const optionsReply = {
  presets: [
    preset('fm-064-sitka-edge-broadleaves-v1', 'Sitka edge'), preset('fm-064-pure-sitka-v1', 'Pure Sitka'),
    preset('fm-p3', 'Third'), preset('fm-p4', 'Fourth'),
  ],
  builtIns: [{ key: 'ma-1', title: 'Built-in A', badge: 'badge A' }, { key: 'ma-1-mixed', title: 'Built-in B', badge: 'badge B' }],
  siteMoistureOptions: [{ value: 'Neutral', label: 'Neutral', isDefault: true }, { value: 'Wet', label: 'Wet' }],
  current: { economyEnabled: false, hasUnsavedProgress: false },
};
const laneArea = (areaId) => ({
  areaId, label: areaId, polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
  extent: { minXM: 0, minZM: 0, sideM: 10 }, trees: [{ treeId: 'T1' }], stand: { livingCount: 1 },
});
const threeAreaView = () => ({
  sessionId: 's-2', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 }, planStateRevision: 2,
  experiment: { experimentId: 'mad-fm-working-mixed-forest-v2' }, pending: [], events: [],
  areas: ['MA-A', 'MA-B', 'MA-C'].map(laneArea),
});
const newFence = { sessionId: 's-2', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 }, planStateRevision: 2 };

const log = [];
let createReply = null;
// While active, preview POSTs wait until the test resolves them, so a reply can arrive after a later selection.
const previewGate = { active: false, pending: [] };
globalThis.fetch = async (url, init) => {
  const method = (init && init.method) || 'GET';
  log.push({ method, url, body: init && init.body ? JSON.parse(init.body) : null });
  const reply = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(body)) });
  if (url === 'api/multi/woodland/options') return reply(200, optionsReply);
  if (url === 'api/multi/woodland/new') return createReply();
  if (url === 'api/multi/woodland/preview' && previewGate.active) {
    return new Promise((resolve) => previewGate.pending.push((status, body) => resolve(reply(status, body))));
  }
  if (url === 'api/multi/stand') return reply(200, { fence: newFence, areas: ['MA-A', 'MA-B', 'MA-C'].map((areaId) => ({ areaId, label: areaId })), labels: {} });
  if (url.startsWith('api/multi/stand?')) return reply(200, { fence: newFence, view: threeAreaView(), scenes: {
    'MA-A': [{ treeId: 'T1' }], 'MA-B': [{ treeId: 'T1' }], 'MA-C': [{ treeId: 'T1' }] } });
  throw new Error('test: unexpected request ' + method + ' ' + url);
};
const postsTo = (path) => log.filter((entry) => entry.method === 'POST' && entry.url === path);

let checks = 0;
let failed = 0;
async function check(name, body) {
  checks++;
  try { await body(); console.log('PASS ' + name); } catch (err) { failed++; console.log('FAIL ' + name + ' — ' + ((err && err.message) || err)); }
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

const TITLE = 'Scenario 2 — Working Mixed Forest';
const DESCRIPTION = 'A 60×80 m (0.48 ha) 3-rack hillside mixed stand falling east from an upper ridge: 50% Sitka spruce, 20% Scots pine, ' +
  '15% Sessile oak, and 15% European beech, with two 4 m extraction racks already cleared.';
const VALUE = 'preset:working-mixed-forest-v2';

function selectCard(value) {
  for (const radio of radios()) radio.checked = radio.value === value;
  const chosen = radios().find((r) => r.value === value);
  for (const fn of chosen.handlers.change || []) fn();
}
const flag = (id) => handle(id).checked;

async function openDialog() {
  state.view = { sessionId: 's-1', source: fence.source, planStateRevision: 1, areas: [], experiment: { experimentId: 'old' } };
  state.busy = false; state.batch = null; state.queueRunning = false;
  await woodland.openWoodlandDialog();
}

const expectedBody = () => ({
  fence: { sessionId: 's-1', source: fence.source, planStateRevision: 1 },
  choice: 'preset',
  presetId: 'working-mixed-forest-v2',
  recipe: null,
  builder: null,
  economyEnabled: true,
  confirmDiscardUnsaved: false,
  jayAcornDispersal: true,
  nearbyOakWoodland: false,
  stormModel: 0,
  standingDeadwood: true,
});

await openDialog();

await check('A1 the picker lists the four server presets, the two built-ins and Custom in their original order', async () => {
  assert.deepEqual(radios().map((r) => r.value),
    ['preset:fm-064-sitka-edge-broadleaves-v1', 'preset:fm-064-pure-sitka-v1', 'preset:fm-p3', 'preset:fm-p4', VALUE, 'ma-1', 'ma-1-mixed', 'custom']);
});

await check('A1 the Scenario 2 radio carries the exact title and description', async () => {
  const radio = radios().find((r) => r.value === VALUE);
  assert.ok(radio, 'radio input[name="woodland-choice"][value="' + VALUE + '"] exists');
  assert.ok(document.querySelector('input[name="woodland-choice"][value="' + VALUE + '"]'));
  const label = descendants(handle('woodland-choices')).find((n) => n.tag === 'label' && n.children.includes(radio));
  const strong = descendants(label).find((n) => n.tag === 'strong');
  assert.equal(strong.textContent, TITLE);
  assert.ok(descendants(label).some((n) => n.tag === 'span' && n.textContent === DESCRIPTION), 'description text present');
  assert.equal(radio.checked, false, 'not selected by default');
});

await check('A2 selecting the card sets the five switch values and locks the site', async () => {
  log.length = 0; // the opening preview of the default Sitka preset is not part of this card
  selectCard(VALUE);
  await tick();
  assert.equal(flag('woodland-economy'), true, 'economy');
  assert.equal(flag('woodland-standing-deadwood'), true, 'standing deadwood');
  assert.equal(flag('woodland-jay'), true, 'jay acorn dispersal');
  assert.equal(flag('woodland-nearby-oak'), false, 'nearby oak woodland off');
  assert.equal(flag('woodland-storm'), false, 'windstorms off');
  assert.equal(handle('woodland-site-moisture').disabled, true, 'site select locked');
  assert.match(handle('woodland-site-note').textContent, /^Site fixed by this preset/, 'truthful lock note');
});

await check('A3 the preview is static: no preview request, no "Requesting server preview", Create enabled', async () => {
  assert.equal(postsTo('api/multi/woodland/preview').length, 0, 'no preview POST was sent for this card');
  const box = handle('woodland-preview');
  assert.ok(!box.textContent.includes('Requesting server preview'), 'no pending text');
  assert.ok(box.textContent.includes(TITLE) && box.textContent.includes(DESCRIPTION), 'title and description shown');
  assert.ok(box.textContent.includes('The engine generates the hillside stand deterministically from the preset.'), 'engine note shown');
  assert.ok(box.textContent.includes('SYNTHETIC FOREST-MAKER STAND.'), 'existing disclosure reused');
  assert.equal(handle('woodland-create').disabled, false, 'Create enabled');
});

await check('A2 a switch the player turns off stays off (defaults apply on selection change only)', async () => {
  handle('woodland-storm').checked = true;
  handle('woodland-economy').checked = false;
  // Any later field event while the card stays selected must not re-apply the defaults.
  woodland.onWoodlandFieldChanged();
  await tick();
  assert.equal(flag('woodland-economy'), false, 'economy stays off');
  assert.equal(flag('woodland-storm'), true, 'storm stays on');
  // Re-selecting the card from another choice applies the defaults again.
  selectCard('custom');
  selectCard(VALUE);
  await tick();
  assert.equal(flag('woodland-economy'), true, 'economy defaulted again on a new selection');
  assert.equal(flag('woodland-storm'), false, 'storm defaulted again on a new selection');
});

await check('A3 onWoodlandCreate posts exactly one preset body with no recipe, builder or siteMoisture', async () => {
  createReply = () => ({ status: 200, ok: true, json: async () => ({ view: threeAreaView(), fence: newFence }) });
  log.length = 0;
  await woodland.onWoodlandCreate();
  const posts = postsTo('api/multi/woodland/new');
  assert.equal(posts.length, 1, 'exactly one create POST');
  assert.deepEqual(posts[0].body, expectedBody());
  assert.equal(posts[0].body.recipe, null);
  assert.equal(posts[0].body.builder, null);
  assert.ok(!('siteMoisture' in posts[0].body), 'no siteMoisture member');
  console.log('  POST body: ' + JSON.stringify(posts[0].body));
});

await check('A3 a 3-area success takes the 3+-area frame route and shows 3 racks', async () => {
  assert.ok(log.some((e) => e.method === 'GET' && e.url === 'api/multi/stand'), 'overview read (frame path ran)');
  assert.ok(log.some((e) => e.method === 'GET' && e.url.startsWith('api/multi/stand?lanes=')), 'lane read (frame path ran)');
  assert.deepEqual(state.view.areas.map((a) => a.areaId), ['MA-A', 'MA-B', 'MA-C'], 'three areas published');
  assert.equal(store.isMultiLaneStand(), true);
  assert.equal(handle('woodland-dialog').open, false, 'dialog closed');
  assert.match(handle('announce').textContent, /^Started new woodland: mad-fm-working-mixed-forest-v2\.$/, 'usual announcement');
  assert.equal(followUps.reviewPreview, 1, 'post-create follow-up ran');
});

await check('A5 refusal for this card shows the notice and does not announce a new woodland', async () => {
  await openDialog();
  selectCard(VALUE);
  await tick();
  handle('announce').textContent = '';
  followUps.reviewPreview = 0;
  const before = state.view;
  createReply = () => ({ status: 409, ok: false, json: async () => ({ refusal: { code: 'TestRefusal', message: 'test refusal text' } }) });
  log.length = 0;
  await woodland.onWoodlandCreate();
  assert.equal(postsTo('api/multi/woodland/new').length, 1);
  // Playtest UI review repair (no raw codes in player-visible text): the refusal message is shown without its engine code.
  assert.equal(handle('woodland-status').textContent, 'Refused: test refusal text');
  assert.ok(!/TestRefusal/.test(handle('woodland-status').textContent), 'no raw refusal code reaches the player');
  assert.match(handle('woodland-status').className, /bad/);
  assert.equal(handle('announce').textContent, '', 'nothing announced');
  assert.equal(followUps.reviewPreview, 0, 'no success follow-up');
  assert.ok(state.view === before, 'last good view kept');
  assert.equal(state.busy, false, 'busy released');
});

await check('A6 re-opening resets the defaults and leaves no Scenario 2 state behind', async () => {
  await openDialog();
  assert.equal(radios().find((r) => r.checked).value, 'preset:fm-064-sitka-edge-broadleaves-v1', 'default radio restored');
  assert.equal(radios().some((r) => r.value === VALUE), true, 'card still offered');
  assert.equal(flag('woodland-jay'), false);
  assert.equal(flag('woodland-standing-deadwood'), false);
  assert.equal(flag('woodland-storm'), false);
  assert.equal(flag('woodland-economy'), false, 'economy follows the session value again');
  assert.equal(handle('woodland-site-moisture').disabled, false, 'site select not locked for a non-Scenario-2 choice with no fixed site');
  // The next choice that is not Scenario 2 posts its own body, not Scenario 2's.
  createReply = () => ({ status: 409, ok: false, json: async () => ({ refusal: { code: 'X', message: 'x' } }) });
  log.length = 0;
  await woodland.onWoodlandCreate();
  const body = postsTo('api/multi/woodland/new')[0].body;
  assert.equal(body.presetId, 'fm-064-sitka-edge-broadleaves-v1');
  assert.equal(body.jayAcornDispersal, false);
});

const refuseCreate = () => ({ status: 409, ok: false, json: async () => ({ refusal: { code: 'X', message: 'x' } }) });

await check('F1 switching away from Scenario 2 restores the earlier switches and posts the other preset\'s own body', async () => {
  await openDialog(); // economy, jay, standing deadwood and storm are all off after a fresh open
  selectCard(VALUE);
  await tick();
  assert.equal(flag('woodland-economy'), true, 'Scenario 2 defaults applied');
  selectCard('preset:fm-064-pure-sitka-v1'); // no switch is edited by hand
  await tick();
  assert.equal(flag('woodland-economy'), false, 'economy restored');
  assert.equal(flag('woodland-jay'), false, 'jay restored');
  assert.equal(flag('woodland-standing-deadwood'), false, 'standing deadwood restored');
  assert.equal(flag('woodland-nearby-oak'), false, 'nearby oak restored');
  assert.equal(flag('woodland-storm'), false, 'storm restored');
  createReply = refuseCreate;
  log.length = 0;
  await woodland.onWoodlandCreate();
  const posts = postsTo('api/multi/woodland/new');
  assert.equal(posts.length, 1);
  assert.deepEqual(posts[0].body, {
    fence: { sessionId: 's-1', source: fence.source, planStateRevision: 1 },
    choice: 'preset', presetId: 'fm-064-pure-sitka-v1', recipe: null, builder: null,
    economyEnabled: false, confirmDiscardUnsaved: false, jayAcornDispersal: false, nearbyOakWoodland: false,
    stormModel: 0, standingDeadwood: false, siteMoisture: 'Neutral',
  });
  console.log('  POST body: ' + JSON.stringify(posts[0].body));
});

await check('F1 re-entering Scenario 2 snapshots again and restores the values then in effect', async () => {
  await openDialog();
  handle('woodland-storm').checked = true;
  selectCard(VALUE);
  assert.equal(flag('woodland-storm'), false, 'defaults applied');
  selectCard('custom');
  assert.equal(flag('woodland-storm'), true, 'first snapshot restored');
  handle('woodland-storm').checked = false;
  handle('woodland-economy').checked = true;
  selectCard(VALUE);
  selectCard('preset:fm-064-pure-sitka-v1');
  assert.equal(flag('woodland-storm'), false, 'second snapshot restored');
  assert.equal(flag('woodland-economy'), true, 'second snapshot restored');
});

await check('F2 nearby oak is unchecked and disabled while Scenario 2 is selected, and follows the jay rule elsewhere', async () => {
  await openDialog();
  handle('woodland-jay').checked = true;
  selectCard('preset:fm-064-pure-sitka-v1');
  assert.equal(handle('woodland-nearby-oak').disabled, false, 'jay on: nearby oak usable for another preset');
  handle('woodland-nearby-oak').checked = true;
  selectCard(VALUE);
  assert.equal(flag('woodland-jay'), true, 'jay is on in Scenario 2');
  assert.equal(handle('woodland-nearby-oak').checked, false, 'unchecked');
  assert.equal(handle('woodland-nearby-oak').disabled, true, 'disabled although jay is on');
  woodland.onWoodlandFieldChanged();
  assert.equal(handle('woodland-nearby-oak').disabled, true, 'still disabled after another field event');
  selectCard('preset:fm-064-pure-sitka-v1');
  assert.equal(flag('woodland-jay'), true, 'jay restored on');
  assert.equal(handle('woodland-nearby-oak').disabled, false, 'disabled state back to the jay rule');
  handle('woodland-jay').checked = false;
  selectCard('custom');
  assert.equal(handle('woodland-nearby-oak').disabled, true, 'jay off: disabled by the existing rule');
});

await check('F3 a stale preview refusal arriving after Scenario 2 is selected is ignored', async () => {
  await openDialog(); // opening preview runs before the gate is closed
  previewGate.active = true; previewGate.pending.length = 0; timers.manual = true;
  try {
    selectCard('preset:fm-064-pure-sitka-v1'); // queues the debounced preview
    flushTimers(); // the preview request is now in flight, not answered
    assert.equal(previewGate.pending.length, 1, 'one preview in flight');
    selectCard(VALUE);
    // No timer was flushed after selecting Scenario 2: the static box and Create must already be in place.
    assert.ok(handle('woodland-preview').textContent.includes(TITLE), 'static preview shown synchronously');
    assert.equal(handle('woodland-create').disabled, false, 'Create enabled synchronously');
    previewGate.pending[0](409, { refusal: { code: 'StaleRefusal', message: 'stale refusal text' } });
    await tick(); await tick();
    const box = handle('woodland-preview');
    assert.ok(box.textContent.includes(TITLE) && box.textContent.includes(DESCRIPTION), 'static preview still shown');
    assert.ok(!box.textContent.includes('Refused by Core') && !box.textContent.includes('stale refusal text'), 'no refusal text');
    assert.ok(!/bad/.test(box.className), 'box not styled as refusal');
    assert.equal(handle('woodland-create').disabled, false, 'Create stays enabled');
    assert.equal(timers.queue.size, 0, 'no debounce pending for this card');
    createReply = refuseCreate;
    log.length = 0;
    await woodland.onWoodlandCreate();
    const posts = postsTo('api/multi/woodland/new');
    assert.equal(posts.length, 1);
    assert.deepEqual(posts[0].body, expectedBody());
    assert.ok(!('siteMoisture' in posts[0].body), 'create body still omits siteMoisture');
  } finally {
    previewGate.active = false; timers.manual = false; timers.queue.clear();
  }
});

console.log('SCENARIO2-PICKER-SUMMARY checks=' + checks + ' failed=' + failed);
process.exit(failed === 0 ? 0 : 1);
