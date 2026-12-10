// ---- A small fake DOM (only what the code under test touches) -------------------------------------------------------------
class FakeEl {
  constructor(id, tag) {
    this.id = id || '';
    this.localName = tag || 'div';
    this.hidden = false;
    this.disabled = false;
    this.open = false;
    this.attrs = {};
    this.parentElement = null;
    this.clicks = 0;
    this.focusCalls = 0;
    this.isConnected = true;
    this.isContentEditable = false;
    this.listeners = {};
    this.textContent = '';
    this.value = '';
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    this.onClick = null;
    this.closestResult = null;
  }
  getAttribute(name) { return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  hasAttribute(name) { return Object.hasOwn(this.attrs, name); }
  toggleAttribute(name, on) { if (on) this.attrs[name] = ''; else delete this.attrs[name]; }
  focus() { this.focusCalls += 1; if (!this.hidden) fakeDocument.activeElement = this; }
  blur() {}
  click() { this.clicks += 1; if (this.onClick) this.onClick(); }
  contains(other) { for (let node = other; node; node = node.parentElement) if (node === this) return true; return false; }
  closest() { return this.closestResult; }
  getClientRects() { return this.hidden ? [] : [{}]; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  dispatch(type) { for (const fn of this.listeners[type] || []) fn({ type, target: this }); }
  showModal() { this.open = true; this.setAttribute('open', ''); }
  close() {
    if (!this.open) return;
    this.open = false;
    this.removeAttribute('open');
    this.dispatch('close');
  }
}
const elements = new Map();
const byIdFake = (id) => {
  if (!elements.has(id)) elements.set(id, new FakeEl(id, id.endsWith('dialog') ? 'dialog' : 'button'));
  return elements.get(id);
};
const fakeDocument = {
  body: new FakeEl('', 'body'),
  documentElement: new FakeEl('', 'html'),
  activeElement: null,
  getElementById: byIdFake,
  querySelector(selector) {
    if (String(selector).includes('dialog[open]')) return [...elements.values()].find((node) => node.open) || null;
    return null;
  },
  querySelectorAll: () => [],
  createElement: (tag) => new FakeEl('', tag),
  createElementNS: (ns, tag) => new FakeEl('', tag),
  createTextNode: (text) => ({ textContent: String(text) }),
  addEventListener() {},
};
fakeDocument.activeElement = fakeDocument.body;
globalThis.document = fakeDocument;
globalThis.Node = FakeEl;
globalThis.CSS = { escape: (value) => String(value) };
// ---- commands.js loaded for real; only its ./api.js boundary is replaced (run -> real HTTP, currentFence -> latest reply) ----
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
const multiUrl = new URL('file://' + process.argv[2] + '/src/Ui/multi/');
globalThis.__rt = {};
const bindings = globalThis.__rt;
const apiLine = /^import \{([^}]*)\} from '\.\/api\.js';$/m.exec(readFileSync(new URL('commands.js', multiUrl), 'utf8'));
const apiNames = apiLine[1].split(',').map((s) => s.trim()).filter(Boolean);
const apiStub = 'data:text/javascript,' + encodeURIComponent(apiNames.map((n) =>
  n === 'run' ? 'export const run = (...a) => globalThis.__rt.run(...a);'
    : n === 'announce' ? 'export const announce = (...a) => globalThis.__rt.announce(...a);'
      : n === 'currentFence' ? 'export const currentFence = () => { const v = globalThis.__rt.view; return v ? { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision } : null; };'
        : 'export const ' + n + ' = () => {};').join('\n'));
const commandsUrl = new URL('commands.js?roundtrip', multiUrl);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === commandsUrl.href && specifier === './api.js') return { url: apiStub, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
// ---- Real-engine round trip for Repair 2 (appended after the fake DOM copied from the time-safety test) -----------------
// Starts the built Debug UI on an OS-assigned 127.0.0.1 port, turns Money on, and drives:
//   pending/add -> disposition KeepForUse -> pending/remove -> undo (the REAL restorePendingFell from commands.js, with only
//   its api.js boundary replaced by real HTTP) -> read back the disposition from api/multi/economy/view.
// Also records the pre-repair behaviour (re-add alone) as the baseline. Stops the process at the end.
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const lab = process.argv[2];
const dotnet = process.env.HOME + '/.dotnet/dotnet';
const scratch = mkdtempSync(join(tmpdir(), 'ccf-repair2-rt-'));
mkdirSync(join(scratch, 'fixture'));
const fx = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
copyFileSync(join(lab, 'fixtures/derived', fx), join(scratch, 'fixture', fx));
const server = spawn(dotnet, [join(lab, 'src/Ui/bin/Debug/net8.0/sitkap1-ui.dll'), join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'xdg') }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });
const url = await new Promise((resolve, reject) => {
  const t = setInterval(() => {
    const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(out);
    if (m) { clearInterval(t); resolve(m[0]); }
  }, 100);
  setTimeout(() => { clearInterval(t); reject(new Error('no launch URL: ' + out)); }, 30000);
});
const port = Number(/:(\d+)\//.exec(url)[1]);
const origin = 'http://127.0.0.1:' + port;
console.log('server pid ' + server.pid + ' (spawned by this script), OS-assigned port ' + port);
if ([33767, 43649, 46593, 43031].includes(port)) throw new Error('port collision');

async function http(path, body) {
  const r = await fetch(url + path, body === undefined ? { method: 'GET', headers: { Origin: origin } }
    : { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
  const text = await r.text();
  let payload = null; try { payload = JSON.parse(text); } catch {}
  return { status: r.status, payload, text };
}
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
let failed = 0;
const ok = (cond, label) => { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) failed += 1; };

let exitCode = 1;
try {
  let v = (await http('api/multi/view')).payload.view;
  const sw = await http('api/multi/economy/session', { fence: fenceOf(v), enabled: true, confirmReset: true });
  ok(sw.status === 200 && sw.payload.economyEnabled === true, 'Money turned on (HTTP ' + sw.status + ')');
  v = sw.payload.view;
  const area = v.areas[0];
  const crop = new Set(area.cropTreeIds || []);
  const tree = (area.trees || []).find((t) => (t.isLiving ?? t.status === 'Living') && !crop.has(t.treeId));
  if (!tree) throw new Error('no living tree; first tree keys: ' + JSON.stringify(Object.keys((area.trees || [])[0] || {})));
  const areaId = area.areaId;
  const treeId = tree.treeId;
  const reason = 'Repair 2 round trip: competition release';
  console.log('rack ' + areaId + ', tree ' + treeId);
  const dispOf = async () => {
    const e = (await http('api/multi/economy/view')).payload.economy;
    const d = (e.pendingFellDispositions || []).find((x) => x.areaId === areaId && x.treeId === treeId);
    return d ? d.disposition + ' / ' + d.dispositionLabel : 'SellAndExtract (no explicit choice: engine default)';
  };

  let r = await http('api/multi/pending/add', { fence: fenceOf(v), areaId, treeId, reason });
  ok(r.status === 200, 'pending/add ' + treeId + ' (HTTP ' + r.status + ')'); v = r.payload.view;
  r = await http('api/multi/economy/disposition', { fence: fenceOf(v), areaId, treeId, disposition: 'KeepForUse' });
  ok(r.status === 200, 'disposition KeepForUse (HTTP ' + r.status + ')'); v = r.payload.view;
  let d = await dispOf(); console.log('  read back after setting: ' + d); ok(d.startsWith('KeepForUse'), 'engine holds KeepForUse');
  const rf = await http('api/multi/economy/executor', { fence: fenceOf(v), kind: 'Fell', areaId, targetKey: treeId, executor: 'Landowner' });
  console.log('  Fell -> Landowner executor: HTTP ' + rf.status + ' ' + (rf.payload?.refusal?.code || ''));
  ok(rf.status === 409 && rf.payload.refusal.code === 'EconomyFellContractorOnly', 'engine refuses any non-Contractor Fell executor (nothing to restore)');
  if (rf.payload?.view) v = rf.payload.view;

  // Baseline: what the pre-repair undo did (re-add alone).
  r = await http('api/multi/pending/remove', { fence: fenceOf(v), areaId, treeId }); v = r.payload.view;
  d = await dispOf(); console.log('  read back after remove: ' + d);
  r = await http('api/multi/pending/add', { fence: fenceOf(v), areaId, treeId, reason }); v = r.payload.view;
  d = await dispOf(); console.log('  BASELINE (pre-repair undo = re-add only): ' + d);
  ok(d.startsWith('SellAndExtract'), 'baseline reproduces the defect: re-add alone flips Keep for Own Use to Sell & Extract');
  r = await http('api/multi/economy/disposition', { fence: fenceOf(v), areaId, treeId, disposition: 'KeepForUse' }); v = r.payload.view;

  // Now the real repaired restorePendingFell (commands.js) against this engine.
  r = await http('api/multi/pending/remove', { fence: fenceOf(v), areaId, treeId });
  ok(r.status === 200, 'pending/remove (HTTP ' + r.status + ')'); v = r.payload.view;
  bindings.view = v;
  const sent = [];
  const said = [];
  bindings.run = async (path, body, what, onCommitted) => {
    const res = await http(path, body);
    sent.push(path + ' ' + res.status + (res.payload?.refusal ? ' ' + res.payload.refusal.code : ''));
    if (res.payload && res.payload.view) bindings.view = res.payload.view;
    if (res.status === 200 && onCommitted) onCommitted(res.payload);
  };
  bindings.announce = (text) => said.push(text);
  const { state } = await import(new URL('store.js', multiUrl).href);
  Object.assign(state, { view: v, batch: null, lock: null });
  const commands = await import(commandsUrl.href);
  await commands.restorePendingFell(areaId, treeId, reason, { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: null });
  console.log('  real restorePendingFell sent: ' + JSON.stringify(sent));
  console.log('  announced: ' + JSON.stringify(said));
  d = await dispOf(); console.log('  REPAIRED undo read back: ' + d);
  ok(d === 'KeepForUse / Keep for Own Use', 'after the repaired undo the tree is back as Keep for Own Use, not Sell & Extract');
  const pend = (await http('api/multi/view')).payload.view.pending.find((o) => o.areaId === areaId && o.treeId === treeId);
  ok(Boolean(pend) && pend.reason === reason, 'the order is pending again with the player\'s own reason');
  ok(said.length === 1 && /^Undone: .*with its felling disposition \(Keep for Own Use\)\. Nothing has been cut\.$/.test(said[0]), 'announcement names the restored disposition');

  // LeaveAsDeadwood (needs Stage 4 in the engine): try the same round trip and report whatever the engine says.
  v = (await http('api/multi/view')).payload.view;
  r = await http('api/multi/economy/disposition', { fence: fenceOf(v), areaId, treeId, disposition: 'LeaveAsDeadwood' });
  console.log('  LeaveAsDeadwood on this MA-1 session: HTTP ' + r.status + ' ' + (r.payload?.refusal?.code || ''));
  if (r.status === 200) {
    v = r.payload.view;
    r = await http('api/multi/pending/remove', { fence: fenceOf(v), areaId, treeId }); v = r.payload.view;
    Object.assign(state, { view: v }); bindings.view = v; sent.length = 0; said.length = 0;
    await commands.restorePendingFell(areaId, treeId, reason, { disposition: 'LeaveAsDeadwood', dispositionLabel: 'Leave as Deadwood', executor: null });
    d = await dispOf(); console.log('  LeaveAsDeadwood undo read back: ' + d + ' ' + JSON.stringify(sent));
    console.log('  announced: ' + JSON.stringify(said));
    ok(d.startsWith('LeaveAsDeadwood'), 'LeaveAsDeadwood survives the repaired undo');
  }
  {
    // Real refusal path: remove the order, then make the disposition call fail in the engine by switching Money off first
    // (economy commands refuse with EconomyModelRequired). The re-add commits; the player must be told what was not restored.
    v = (await http('api/multi/view')).payload.view;
    r = await http('api/multi/pending/remove', { fence: fenceOf(v), areaId, treeId }); v = r.payload.view;
    const off = await http('api/multi/economy/session', { fence: fenceOf(v), enabled: false, confirmReset: true });
    console.log('  Money off for the refusal case: HTTP ' + off.status);
    if (off.status === 200) {
      v = off.payload.view;
      const again = v.pending.some((o) => o.areaId === areaId && o.treeId === treeId);
      Object.assign(state, { view: v }); bindings.view = v; sent.length = 0; said.length = 0;
      if (!again) {
        await commands.restorePendingFell(areaId, treeId, reason, { disposition: 'KeepForUse', dispositionLabel: 'Keep for Own Use', executor: null });
        console.log('  refusal case sent: ' + JSON.stringify(sent));
        console.log('  refusal case announced: ' + JSON.stringify(said));
        ok(sent.length === 2 && / 409 /.test(sent[1] + ' ') && said.length === 1 && /^Partly undone: .*could not put back its felling disposition \(Keep for Own Use\)/.test(said[0]),
          'a real engine refusal of the disposition restore is announced as a partial undo, never as complete');
      }
    }
  }
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.log('ERROR ' + (error.stack || error));
} finally {
  server.kill('SIGINT');
  const code = await new Promise((resolve) => { server.on('exit', (c, s) => resolve(c ?? s)); setTimeout(() => { server.kill('SIGKILL'); resolve('killed'); }, 15000); });
  console.log('server stopped (exit ' + code + ')');
  rmSync(scratch, { recursive: true, force: true });
  console.log('roundtrip: ' + (exitCode === 0 ? 'PASS' : 'FAIL') + ', ' + failed + ' failed');
  process.exit(exitCode);
}
