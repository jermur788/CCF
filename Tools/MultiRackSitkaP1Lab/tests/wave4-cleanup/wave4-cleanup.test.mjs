// Wave 4 review cleanup (F-01 to F-05 plus the owner's F6 pane switch): unit checks without a browser. Run from the lab:
//   node tests/wave4-cleanup/wave4-cleanup.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOCUS_PANES, isPaneSwitchKey, mapWorkspaceOwnsTab, nextFocusPane, paneTabWrapIndex } from '../../src/Ui/multi/candidate-cycling.js';
import { onPlantQueue, reread, returnApprovedPlanToDraft } from '../../src/Ui/multi/commands.js';
import { addSequence, clearCompetition, competitionTag, reconcileDrafts, refreshCompetition } from '../../src/Ui/multi/panels/fell-draft.js';
import { coalescedTask, extendNeedsRead } from '../../src/Ui/multi/panels/work-plan.js';
import { hooks, SHORTCUTS, state } from '../../src/Ui/multi/store.js';
import { freshState, isStorageAvailable, load, save, STORAGE_KEY } from '../../src/Ui/multi/tutorial/persistence.js';
import { LESSON as STAGE_1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as CONTROLS } from '../../src/Ui/multi/tutorial/lessons/controls.js';

const multiDir = fileURLToPath(new URL('../../src/Ui/multi/', import.meta.url));
const src = (path) => readFileSync(join(multiDir, path), 'utf8');
// Every first-party page file (the vendored Three.js build is not ours and is skipped).
function pageFiles(dir = multiDir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) { if (name !== 'vendor') out.push(...pageFiles(full)); }
    else if (/\.(js|html|css)$/.test(name)) out.push(full);
  }
  return out;
}
const files = pageFiles();
const lessonModules = readdirSync(join(multiDir, 'tutorial/lessons')).filter((n) => n.endsWith('.js'));

test('F-03: no lesson, help or encyclopedia copy asks for a second Execute confirmation or Tab-to-advance', async () => {
  const stale = [
    /Execute and confirm/i, /Execute,? (and )?then confirm/i, /confirm(ation)? opens on Back/i,
    /Confirm Execute/i, /confirm execution/i, /Execute (is )?(explicitly )?confirmed/i, /carries it out after confirmation/i,
    /deliberately Tab/i, /Tab to (advance|one of those buttons)/i, /Tab moves between controls as usual/i,
  ];
  const copy = [];
  for (const name of lessonModules) copy.push([name, JSON.stringify(await import(new URL('../../src/Ui/multi/tutorial/lessons/' + name, import.meta.url)))]);
  copy.push(['store.js SHORTCUTS', JSON.stringify(SHORTCUTS)]);
  copy.push(['encyclopedia/topics.js', src('encyclopedia/topics.js')]);
  copy.push(['store.js', src('store.js')], ['api.js', src('api.js')]);
  for (const [name, text] of copy) for (const pattern of stale) assert.doesNotMatch(text, pattern, name);
  // The same audit over the whole page tree's player-facing text: string literals in scripts, text nodes in the page
  // (comments, which may describe what was removed, are left out).
  for (const file of files) {
    const raw = readFileSync(file, 'utf8');
    const strings = file.endsWith('.html')
      ? raw.replace(/<!--[\s\S]*?-->/g, '').match(/>[^<]+</g) || []
      : raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1').match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g) || [];
    for (const s of strings) for (const pattern of stale) assert.doesNotMatch(s, pattern, file + ': ' + s.slice(0, 80));
  }
  // Each Execute step still asks for Execute, and says why there is no second step.
  const execSteps = [STAGE_1.steps.find((s) => s.id === 'thinning-execute'), STAGE_2.steps.find((s) => s.id === 'execute'),
    CONTROLS.steps.find((s) => s.id === 'execute')];
  for (const s of execSteps) assert.match(s.note + ' ' + s.how, /Execute/, s.id);
  assert.match(CONTROLS.steps.find((s) => s.id === 'execute').how, /there is no second dialog/);
});

test('owner decision: F6 / Shift+F6 cycle map → dock → inspector, skipping hidden panes; Tab stays locked on the map', () => {
  assert.deepEqual([...FOCUS_PANES], ['map', 'dock', 'inspector']);
  const all = { dock: true, inspector: true };
  assert.equal(nextFocusPane('map', all, false), 'dock');
  assert.equal(nextFocusPane('dock', all, false), 'inspector');
  assert.equal(nextFocusPane('inspector', all, false), 'map');
  assert.equal(nextFocusPane('map', all, true), 'inspector');
  assert.equal(nextFocusPane('inspector', all, true), 'dock');
  assert.equal(nextFocusPane('dock', all, true), 'map');
  // Hidden panes are never a stop; the map always is.
  assert.equal(nextFocusPane('map', { dock: false, inspector: true }, false), 'inspector');
  assert.equal(nextFocusPane('map', { dock: true, inspector: false }, false), 'dock');
  assert.equal(nextFocusPane('dock', { dock: true, inspector: false }, false), 'map');
  assert.equal(nextFocusPane('map', { dock: false, inspector: false }, false), 'map');
  assert.equal(nextFocusPane('map', { dock: false, inspector: false }, true), 'map');
  assert.equal(nextFocusPane('inspector', { dock: true, inspector: false }, false), 'dock', 'a hidden current pane counts as the map');
  assert.equal(nextFocusPane('nowhere', all, false), 'dock');

  const ready = { key: 'F6', mapReady: true };
  assert.equal(isPaneSwitchKey(ready), true);
  assert.equal(isPaneSwitchKey({ ...ready, shiftKey: true }), true, 'Shift+F6 too');
  for (const blocked of ['ctrlKey', 'metaKey', 'altKey', 'defaultPrevented', 'dialogOpen', 'encyclopediaOpen', 'startMenuOpen', 'historyOpen', 'inspection']) {
    assert.equal(isPaneSwitchKey({ ...ready, [blocked]: true }), false, blocked + ' leaves F6 to the browser');
  }
  assert.equal(isPaneSwitchKey({ key: 'F6', mapReady: false }), false, 'no woodland: the browser keeps F6');
  assert.equal(isPaneSwitchKey({ key: 'F5', mapReady: true }), false);
  assert.equal(isPaneSwitchKey({ key: 'Tab', mapReady: true }), false);

  // Inside a pane reached with F6, Tab wraps at the ends; in the middle (or from an unlisted element) the browser moves focus.
  assert.equal(paneTabWrapIndex(4, 5, false), 0);
  assert.equal(paneTabWrapIndex(0, 5, true), 4);
  assert.equal(paneTabWrapIndex(2, 5, false), -1);
  assert.equal(paneTabWrapIndex(2, 5, true), -1);
  assert.equal(paneTabWrapIndex(-1, 5, false), -1);
  assert.equal(paneTabWrapIndex(0, 0, false), -1);
  assert.equal(paneTabWrapIndex(0, 1, false), 0, 'a one-control pane keeps focus');

  // The Wave 4 lock: Tab belongs to the map everywhere in the workspace, except inside a pane entered with F6.
  const workspace = { key: 'Tab', mapReady: true, focusIsControl: true };
  assert.equal(mapWorkspaceOwnsTab(workspace), true);
  assert.equal(mapWorkspaceOwnsTab({ ...workspace, paneFocusFromF6: true }), false);
  assert.equal(mapWorkspaceOwnsTab({ ...workspace, paneFocusFromF6: false, shiftKey: true }), true);

  const main = src('main.js');
  const keydown = main.slice(main.indexOf('  function onKeyDown(event) {'), main.indexOf('  // Buttons that move time'));
  const f6 = keydown.indexOf('isPaneSwitchKey(paneSwitchEnv(event))');
  assert.ok(f6 > 0 && f6 < keydown.indexOf('if (isTypingContext(event.target)) return;'), 'F6 works from a text box too');
  assert.ok(keydown.indexOf("if (event.key === 'Tab' && paneTabActive())") < keydown.indexOf("if (key === 'Tab') {"), 'pane Tab comes before the Tab lock');
  assert.ok(keydown.indexOf("if (document.querySelector('dialog[open]')) return;") < f6, 'an open dialog keeps F6 and Tab');
  const onPaneSwitch = main.slice(main.indexOf('  function onPaneSwitch(event) {'), main.indexOf('  function onPaneTab(event) {'));
  assert.match(onPaneSwitch, /^ {2}function onPaneSwitch\(event\) \{\n {4}event\.preventDefault\(\);/, 'preventDefault only once the page takes F6');
  assert.match(main, /if \(pane === 'dock'\) return byId\('tutorial-dock'\);/);
  assert.match(main, /if \(pane === 'inspector'\) return byId\('side'\);/);
  assert.match(main, /closest\('details:not\(\[open\]\)'\)/, 'controls inside closed <details> are excluded from pane Tab wrapping');
  assert.match(main, /paneFocusFromF6: paneTabActive\(\),/);
  assert.match(main, /document\.addEventListener\('focusin', onPaneFocusIn\)/, 'focus leaving the pane restores the lock');
  // Documented in the keyboard help and the Controls lesson.
  const help = new Map(SHORTCUTS).get('F6 / Shift + F6');
  assert.match(help, /map, the tutorial card .* and the right-hand panel/);
  assert.match(help, /hidden panes are skipped/);
  assert.match(new Map(SHORTCUTS).get('Tab / Shift + Tab'), /after F6/);
  assert.match(CONTROLS.steps.find((s) => s.id === 'select-rack').how, /F6 moves keyboard focus to the tutorial card, then the right-hand panel, then back to the map \(Shift\+F6 goes the other way\)/);
  assert.equal(CONTROLS.steps.length, 6, 'the Controls lesson keeps its six steps');
});

test('F-04: Extend auto-preview coalesces same-tick requests and always reads the latest state', () => {
  // A hand-driven microtask queue so the test controls exactly when the queued read runs.
  const queue = [];
  const flush = () => { while (queue.length) queue.shift()(); };
  const state = { extendTreatment: null };
  const reads = [];
  const key = 'root-1';
  const request = coalescedTask((run) => queue.push(run), () => {
    if (extendNeedsRead(state.extendTreatment, key, true)) reads.push(state.extendTreatment.sourceRackId);
  });

  // The F-04 race: a render queues a read for one source, then the source is replaced in the same tick.
  state.extendTreatment = { open: true, sourceRackId: 'MA-A', ids: [] };
  assert.equal(request(), true, 'the first render queues a read');
  state.extendTreatment = { open: true, sourceRackId: 'MA-B', ids: [] };
  assert.equal(request(), false, 'a second render in the same tick is coalesced');
  flush();
  assert.deepEqual(reads, ['MA-B'], 'the queued read uses the newest source, so the replacement is not dropped');

  // After it runs, a new request queues again (nothing stays latched).
  state.extendTreatment = { open: true, sourceRackId: 'MA-A', ids: [] };
  assert.equal(request(), true);
  assert.equal(request(), false);
  assert.equal(request(), false);
  flush();
  assert.deepEqual(reads, ['MA-B', 'MA-A'], 'many renders in one tick make one read (no request storm)');

  // No read while one is in flight, after a refusal, for a current key, while the page is busy, or with Extend closed.
  assert.equal(extendNeedsRead({ open: true, pending: true }, key, true), false);
  assert.equal(extendNeedsRead({ open: true, refusal: 'no' }, key, true), false);
  assert.equal(extendNeedsRead({ open: true, key }, key, true), false);
  assert.equal(extendNeedsRead({ open: true }, key, false), false);
  assert.equal(extendNeedsRead(null, key, true), false);
  assert.equal(extendNeedsRead({ open: false }, key, true), false);
  // A stale key (the woodland changed) or no key yet does read.
  assert.equal(extendNeedsRead({ open: true, key: 'root-0' }, key, true), true);
  assert.equal(extendNeedsRead({ open: true }, key, true), true);

  const plan = src('panels/work-plan.js');
  assert.doesNotMatch(plan, /autoPreviewQueued/, 'the drop-prone guard is gone');
  assert.match(plan, /if \(extendNeedsRead\(et, rootKey\(\), !state\.busy && !blocked\(\)\)\) queueExtendAutoPreview\(\);/);
  assert.match(plan, /if \(extendNeedsRead\(state\.extendTreatment, rootKey\(\), !state\.busy && !blocked\(\)\)\) void requestExtendPreview\(\);/,
    'the queued read checks state.extendTreatment when it runs, never a captured object');
  // A read that comes back for a woodland that changed meanwhile is dropped and read again, not turned into a refusal.
  assert.match(plan, /if \(outcome\.kind === 'ok' && et\.key !== rootKey\(\)\) \{\n\s*hooks\.renderAll\(\);\n\s*return;\n\s*\}/);
  // The engine call itself is unchanged: one preview endpoint, no new maths.
  assert.equal((plan.match(/api\/multi\/extend-treatment\/preview/g) || []).length, 1);
});

test('F-05: no dead "Confirm felling" dialog wiring is left in the page', () => {
  const dead = /execute-dialog|execute-economy-summary|execute-back|execute-text|execute-areas|confirmationStillShown|withdrawConfirmation|state\.confirmation\b|Confirm felling/;
  for (const file of files) {
    // The module keeps its file name (dialogs/execute-confirm.js) so the module graph and routes are unchanged.
    // Comments may explain what was removed; only code and markup count.
    const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1')
      .replace(/['"]\.\.?\/dialogs\/execute-confirm\.js['"]/g, '').replace(/dialogs\/execute-confirm\.js/g, '');
    assert.doesNotMatch(text, dead, file);
    assert.doesNotMatch(text, /['"#]execute-confirm\b/, file);
  }
  const module = src('dialogs/execute-confirm.js');
  assert.deepEqual([...module.matchAll(/export function (\w+)/g)].map((m) => m[1]), ['confirmationOf'], 'only the request snapshot is left');
  // The snapshot still carries everything the server's fence and the receipt need.
  for (const field of ['sessionId', 'source', 'planStateRevision', 'planId', 'executionKey', 'clears', 'plantings']) assert.match(module, new RegExp(field + ':'));
  const commands = src('commands.js');
  const execute = commands.slice(commands.indexOf('export function executeApprovedPlan'), commands.indexOf('export function sendAdvance'));
  assert.match(execute, /if \(!view \|\| !view\.approved \|\| state\.batch \|\| state\.queueRunning \|\| refusedByLock\(label\('MultiExecute'\)\)\) return;/);
  assert.match(execute, /if \(state\.busy\) \{ announce\('Still waiting for the local session process\. Nothing was sent\.'\); return; \}/, 'a double click sends once');
  assert.match(execute, /fence: \{ sessionId: confirmation\.sessionId, source: confirmation\.source, planStateRevision: confirmation\.planStateRevision \},/, 'a stale plan is refused by the fence');
  assert.match(src('main.js'), /'skip-confirm', 'execute'\]\);/, 'a held key never repeats Execute');
  assert.doesNotMatch(src('store.js'), /confirmation: null/);
  // The legacy single-area page is untouched and keeps its own dialog.
  assert.match(readFileSync(fileURLToPath(new URL('../../src/Ui/wwwroot/index.html', import.meta.url)), 'utf8'), /id="execute-dialog"/);
});

test('CSP: zero inline style attributes and exactly one module script tag in multi.html; F-02 contrast rule in multi.css', () => {
  const html = src('multi.html');
  assert.equal((html.match(/\sstyle\s*=/gi) || []).length, 0, 'no inline style attributes');
  assert.equal((html.match(/<style\b/gi) || []).length, 0, 'no inline style element');
  const scripts = html.match(/<script\b[^>]*>/gi) || [];
  assert.deepEqual(scripts, ['<script type="module" src="multi/main.js">'], 'exactly one module script tag');
  // The new F6 code sets no inline style either.
  const main = src('main.js');
  const f6 = main.slice(main.indexOf('  let paneFocusFromF6 = null;'), main.indexOf('  // ---- UI Redesign Slice 3: the Overlays menu'));
  assert.doesNotMatch(f6, /\.style\b|setAttribute\('style'/);
  // F-02: the highlighted Extend button keeps its solid butter fill and dark ink (computed contrast is measured in the browser).
  assert.match(src('multi.css'), /#extend-accept\[data-next-action\] \{ background-color: var\(--s2-butter\) !important; color: var\(--s2-butter-ink\); \}/);
  const css = src('multi.css');
  const hex = (name) => css.match(new RegExp('--' + name + ': (#[0-9A-Fa-f]{6})'))[1];
  const lum = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(hex('s2-butter')), lum(hex('s2-butter-ink'))].sort((x, y) => y - x);
  assert.ok((a + 0.05) / (b + 0.05) >= 4.5, 'butter on butter-ink passes WCAG AA');
});

test('owner decision: Step 6 stem form key matches engine timber classes A, B and C variants with no D', () => {
  const runner = src('tutorial/runner.js');
  const stemsBlock = runner.slice(runner.indexOf('const FIELD_TAG_STEMS'), runner.indexOf('const FIELD_TAG_CROWNS'));
  for (const label of ['A · straight', 'B · sweep', 'C · coarse wolf', 'C · forked', 'C · cavity', 'C · other defect']) {
    assert.ok(stemsBlock.includes(label), 'stem form key lists ' + label);
  }
  assert.doesNotMatch(stemsBlock, /\bD\s*·|Class D/i, 'no invented Class D in stem form key');
  const step6 = STAGE_1.steps.find((s) => s.id === 'mark');
  assert.equal(step6.fieldTagKey, true, 'Step 6 displays the inline field tag key');
  assert.doesNotMatch(step6.prompt + ' ' + step6.note + ' ' + step6.how, /Class D|A–D|A-D/, 'Step 6 copy has no Class D');
});

test('MG08-02: the moisture switch invalidates the map scene independently of lens changes', () => {
  const deps = src('main.js').match(/const sceneRevision = nextMapSceneRevision\(\[([\s\S]*?)\]\);/);
  assert.ok(deps, 'map scene revision inputs');
  assert.match(deps[1], /\bstate\.moistureHidden\b/);
});

test('R06: reads cannot clear a failed tutorial write, and each operation can recover', (t) => {
  const previousWindow = globalThis.window;
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });
  let raw = '{';
  let canRead = true;
  let canWrite = false;
  globalThis.window = { localStorage: {
    getItem(key) {
      if (!canRead) throw new Error('Storage blocked');
      return key === STORAGE_KEY ? raw : null;
    },
    setItem(key, value) {
      if (!canWrite) throw new Error('Quota exceeded');
      if (key === STORAGE_KEY) raw = value;
    },
  } };

  const progress = { ...freshState(), opening: 'controls' };
  assert.deepEqual(load(), freshState());
  assert.equal(isStorageAvailable(), true, 'malformed JSON alone does not mean storage is blocked');
  save(progress);
  assert.equal(isStorageAvailable(), false);
  assert.equal(raw, '{');
  for (const value of ['{', null, JSON.stringify(freshState())]) {
    raw = value;
    assert.deepEqual(load(), freshState());
    assert.equal(isStorageAvailable(), false, 'reading a corrupt, missing or valid key cannot prove a save succeeded');
  }
  canWrite = true;
  save(progress);
  assert.equal(isStorageAvailable(), true);
  assert.deepEqual(load(), progress);

  canRead = false;
  assert.deepEqual(load(), freshState());
  assert.equal(isStorageAvailable(), false);
  save(progress);
  assert.equal(isStorageAvailable(), false, 'a successful write cannot unblock reads');
  canRead = true;
  assert.deepEqual(load(), progress);
  assert.equal(isStorageAvailable(), true);
});

// A one-rack woodland behind a fake server that checks the plan-state revision like the real one. A competition read reaches
// it a little after an edit sent at the same moment, which is the order that gave the unexpected 409s in the browser.
function competitionRaceRig(t) {
  const node = () => ({
    value: '', checked: false, hidden: false, disabled: false, open: false, textContent: '', dataset: {}, style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    append() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, focus() {}, scrollIntoView() {},
    getAttribute: () => null, hasAttribute: () => false, querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    contains: () => false, getClientRects: () => [],
  });
  const saved = { state: { ...state }, hooks: { ...hooks } };
  for (const name of ['Node', 'window', 'document', 'fetch']) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => { if (before) Object.defineProperty(globalThis, name, before); else delete globalThis[name]; });
  }
  t.after(() => { Object.assign(state, saved.state); Object.assign(hooks, saved.hooks); });
  const nodes = new Map();
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('Node', class {});
  set('window', { innerWidth: 1280, innerHeight: 720, setTimeout: () => 0, clearTimeout() {} });
  set('document', {
    getElementById: (id) => { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); },
    createElement: node, createElementNS: node, createTextNode: node, documentElement: node(), body: node(), activeElement: null,
    querySelector: () => null, querySelectorAll: () => [],
  });

  const server = { revision: 10, pending: [], planting: [], approved: null, fail: null, log: [], refusedReads: 0, queueDuringRead: 0 };
  const view = () => ({
    sessionId: 's1', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: ['MA-A'] }, planStateRevision: server.revision,
    pending: server.pending.slice(), approved: server.approved, events: [], annualHistory: [],
    areas: [{
      areaId: 'MA-A', label: 'A', polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
      extent: { minXM: 0, minZM: 0, sideM: 10, areaHa: 0.01 }, stand: { livingCount: 4 }, cropTreeIds: ['T1'], habitatTreeIds: [],
      trees: ['T1', 'T2', 'T3', 'T4'].map((treeId) => ({ treeId, isLiving: true })),
    }],
  });
  const frame = () => ({
    view: view(),
    scenes: { 'MA-A': ['T1', 'T2', 'T3', 'T4'].map((treeId, i) => ({ treeId, u: i, v: i, radiusM: 1, paintOrder: i, status: 'Living' })) },
    ecology: {
      areas: [{ areaId: 'MA-A' }], cellsCompact: [], approvedClear: [], approvedPlanting: [], pendingClear: [],
      pendingPlanting: server.planting.slice(), planted: [], shelters: [], patches: [],
    },
  });
  const reply = (status, body) => ({ status, json: async () => structuredClone(body) });
  const refuse = (code) => reply(409, { ...frame(), refusal: { code, message: code } });
  set('fetch', async (path, init) => {
    if (path === 'api/multi/view') return reply(200, frame());
    const body = JSON.parse(init.body);
    const name = path.replace('api/multi/', '');
    server.log.push(name);
    if (name === 'competition') {
      if (state.queueRunning) server.queueDuringRead += 1;
      await new Promise((done) => setTimeout(done, 2));
    }
    if (body.fence.planStateRevision !== server.revision) {
      if (name === 'competition') server.refusedReads += 1;
      return refuse('StaleFence');
    }
    if (name === 'competition') {
      return reply(200, { view: view(), areaId: body.areaId, competition: { targetTreeId: body.treeId, readAtRevision: server.revision, topFive: [], neighbours: [] } });
    }
    const fail = server.fail && server.fail.path === name && (!server.fail.treeId || server.fail.treeId === body.treeId) ? server.fail.kind : null;
    if (fail === 'refused') return refuse('TestRefusal');
    if (fail === 'guard') return reply(400, { error: { code: 'TestGuard', message: 'TestGuard' } });
    server.revision += 1;
    if (name === 'plan/cancel') { server.approved = null; server.pending = []; }
    else if (name === 'pending/add') server.pending.push({ areaId: body.areaId, treeId: body.treeId });
    else server.planting.push({ orderId: 'P' + server.revision, kind: name === 'plant/add' ? 'Plant' : 'Shelter', areaId: body.areaId, u: 1, v: 1 });
    if (fail === 'lost') throw new Error('connection lost');
    return reply(200, fail === 'unreadable' ? { ...frame(), view: { ...view(), areas: null } } : frame());
  });

  for (const name of Object.keys(hooks)) hooks[name] = () => null;
  Object.assign(hooks, { clearCompetition, competitionTag, reconcileDrafts, refreshCompetition });
  const settle = () => new Promise((done) => setTimeout(done, 25));

  // Runs one queue from a settled page with a current reading of T1, and returns what the server saw.
  async function run(start, { approved = null, fail = null } = {}) {
    Object.assign(server, { revision: server.revision + 10, pending: [], planting: [], approved, fail: null });
    const first = frame();
    Object.assign(state, {
      view: first.view, scenes: first.scenes, ecology: first.ecology, stage4: null, standOverview: null, areaId: 'MA-A', economyEnabled: false, economy: null,
      selected: { 'MA-A': 'T1' }, drafts: {}, busy: false, batch: null, queueRunning: false, lock: null, inspection: null,
      competition: null, competitionTag: null, competitionTarget: { areaId: 'MA-A', treeId: 'T1' },
      plantDraft: { areaId: 'MA-A', xM: 1, zM: 1 },
    });
    await refreshCompetition();
    assert.equal(state.competition.report.readAtRevision, server.revision, 'rig: the reading is current before the queue starts');
    Object.assign(server, { fail, log: [], refusedReads: 0, queueDuringRead: 0 });
    await start();
    await settle();
    const seen = {
      edits: server.log.filter((name) => name !== 'competition'),
      reads: server.log.filter((name) => name === 'competition').length,
      duringQueue: server.queueDuringRead, refused: server.refusedReads,
      current: Boolean(state.competition) && state.competition.report.readAtRevision === server.revision && state.competitionTag === competitionTag(),
      locked: state.lock !== null, released: !state.queueRunning && !state.busy,
    };
    // Where the queue leaves the reading to the alert's Re-read, that Re-read brings it back with one accepted read.
    if (!seen.current) {
      server.log = [];
      await reread(false);
      await settle();
      assert.deepEqual([server.log, server.refusedReads - seen.refused], [['competition'], 0], 'Re-read asks for one current reading');
      assert.equal(state.competition.report.readAtRevision, server.revision, 'Re-read restores the reading');
    }
    return seen;
  }
  return run;
}

test('competition race: neither order queue reads competition while it runs, and each reads it once when it ends', async (t) => {
  const run = competitionRaceRig(t);
  document.getElementById('plant-species').value = 'sessile-oak';
  document.getElementById('plant-opt-shelter').checked = true;
  const approved = { orders: ['T2', 'T3', 'T4'].map((treeId) => ({ areaId: 'MA-A', treeId, reason: 'Thin' })) };
  const once = { reads: 1, duringQueue: 0, refused: 0, current: true, locked: false, released: true };
  // The planting queue stops at step 1 with nothing changed: the reading on screen is still the current one, so it stays.
  const kept = { ...once, reads: 0 };
  // Locked, or the new frame could not be read: the shown fence is known to be old, so nothing is read before a Re-read.
  const none = { ...once, reads: 0, current: false };
  const locked = { ...none, locked: true };
  const restore = ['plan/cancel', 'pending/add', 'pending/add', 'pending/add'];
  const plant = ['plant/add', 'shelter/add'];
  const cases = [
    ['draft restore, complete', returnApprovedPlanToDraft, { approved }, restore, once],
    ['draft restore, order refused', returnApprovedPlanToDraft, { approved, fail: { path: 'pending/add', treeId: 'T3', kind: 'refused' } }, restore.slice(0, 3), once],
    ['draft restore, order stopped by the host', returnApprovedPlanToDraft, { approved, fail: { path: 'pending/add', treeId: 'T3', kind: 'guard' } }, restore.slice(0, 3), once],
    ['draft restore, reply lost', returnApprovedPlanToDraft, { approved, fail: { path: 'pending/add', treeId: 'T3', kind: 'lost' } }, restore.slice(0, 3), locked],
    ['draft restore, frame unreadable', returnApprovedPlanToDraft, { approved, fail: { path: 'pending/add', treeId: 'T3', kind: 'unreadable' } }, restore.slice(0, 3), none],
    ['planting queue, complete', onPlantQueue, {}, plant, once],
    ['planting queue, shelter refused', onPlantQueue, { fail: { path: 'shelter/add', kind: 'refused' } }, plant, once],
    ['planting queue, shelter stopped by the host', onPlantQueue, { fail: { path: 'shelter/add', kind: 'guard' } }, plant, once],
    ['planting queue, first order refused', onPlantQueue, { fail: { path: 'plant/add', kind: 'refused' } }, plant.slice(0, 1), kept],
    ['planting queue, reply lost', onPlantQueue, { fail: { path: 'shelter/add', kind: 'lost' } }, plant, locked],
    ['planting queue, frame unreadable', onPlantQueue, { fail: { path: 'shelter/add', kind: 'unreadable' } }, plant, none],
    // Unchanged behaviour: the Fell batch already read once at its end.
    ['fell batch, complete', () => addSequence('MA-A', 'T1', ['T2', 'T3'], 'Thin', 'competitors'), {}, ['pending/add', 'pending/add'], once],
  ];
  for (const [name, start, options, edits, expected] of cases) {
    await t.test(name, async () => {
      const { edits: sent, ...seen } = await run(start, options);
      assert.deepEqual(sent, edits, 'orders sent');
      assert.deepEqual(seen, expected);
    });
  }
});
