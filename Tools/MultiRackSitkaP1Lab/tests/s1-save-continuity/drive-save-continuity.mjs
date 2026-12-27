// Scenario 1 save continuity across simulated 2D ↔ 3D walks (S1 test cleanup and save continuity, 2026-12-22).
//
// Real parts: the Release UI server (started by the launcher's own Children.StartServerAsync through LauncherHost), the
// /multi page in headless Chromium, the launcher's Preferences.Bootstrap / Preferences.Store and RackWalk.Parse routing for
// every page message, Children.WalkAsync for every walk (hide, scripted player process, registration release on exit) and
// the Unity bridge HTTP contract (lock, rack-snapshot, proposals, unlock). Simulated parts: the Windows WebView2 shell (a
// fresh private browser context per opened view, as ManagementView uses IsInPrivateModeEnabled) and Unity itself (this
// driver calls the bridge routes the 3D player calls, and a small script stands in for CCF.exe).
//
// Flow: Scenario 1 briefing → opening walk → Woodland Map practice → Rack 1 map half → Save before the walk → live-marking 3D
// walk → return toast → Save → Rack 2 by Extend → Save → reopen the view on the same server (Reload) → Continue → stop the server, start a fresh
// one on the same data folder (Fresh Session) → Load → Continue → cancelled and expired walk leases → approve and execute →
// the tutorial advances. Checks Rack 1 and Rack 2 draft marks and the Scenario 1 tutorial progression at every hop, no
// phantom unsaved resume, and that cancelled and expired leases keep every save slot and the authoritative state: the draft,
// and within the same session its plan revision and unsaved flag, checked again after the expired walk's player returns.
//
// Run from the lab after the Release UI build and the LauncherHost build:
//   dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
//   dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release
//   PLAYWRIGHT_MODULE=<path to a playwright package> node tests/s1-save-continuity/drive-save-continuity.mjs <output dir>
// CCF_CONTINUITY_MUTANT=<name> deliberately breaks one preserved/unchanged condition; the run must then fail at the matching
// check (see MUTANTS). CCF_OPENING_MUTANT breaks the way into Scenario 1 instead (tests/shared/opening-flow.mjs).
// An optional width (1920 or 1280) after the output directory plays one window size only. Linux or Windows.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile, chmod, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultChromiumExecutable, DEFAULT_DOTNET, LAB_ROOT } from '../shared/chromium-boot.mjs';
import { applyOpeningMutant, beginFromBriefing, noSidewaysOverflow, returnToast,
  throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
const HOST_DLL = join(LAB_ROOT, 'tests/s1-save-continuity/LauncherHost/bin/Release/net8.0/s1-continuity-launcher-host.dll');
const HOST_OUT = dirname(HOST_DLL);
const UI_OUT = join(LAB_ROOT, 'src/Ui/bin/Release/net8.0');
const WINDOWS = process.platform === 'win32';
const LEASE_SECONDS = 60;
// Each mutant breaks exactly one preserved/unchanged condition. The run must fail with the named check.
export const MUTANTS = Object.freeze({
  'reload-state': 'reload keeps the authoritative draft',
  'phantom-unsaved': 'fresh session: no phantom unsaved resume',
  'progress-file': 'fresh session keeps the tutorial progression',
  'wrong-slot': 'load restores the Rack 1 and Rack 2 draft marks',
  'cancel-slot-bytes': 'cancelled lease keeps every save slot',
  'cancel-state': 'cancelled lease keeps the authoritative state',
  'expired-state': 'expired lease keeps the authoritative state',
  'expired-slot-bytes': 'expired lease keeps every save slot',
  'cancel-session': 'cancelled lease keeps the same-session snapshot (unsaved flag and plan revision)',
  'expired-session': 'expired lease keeps the same-session snapshot (unsaved flag and plan revision)',
  'expired-late-slot-bytes': 'expired lease: every save slot unchanged after the player returns',
  'expired-late-session': 'expired lease: same-session snapshot unchanged after the player returns',
});
const MUTANT = process.env.CCF_CONTINUITY_MUTANT || '';
if (MUTANT) assert.ok(Object.hasOwn(MUTANTS, MUTANT), 'unknown mutant ' + MUTANT);
const mutant = name => MUTANT === name;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const redact = text => String(text).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');

// ---- launcher host (JSON lines) ----------------------------------------------------------------------------------------
export async function startHost(install, data) {
  const child = spawn(DEFAULT_DOTNET, [HOST_DLL, install, data], { cwd: data, stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', d => { stderr += d; });
  const waiting = new Map();
  const events = [];
  const eventWaiters = [];
  let next = 1;
  createInterface({ input: child.stdout }).on('line', line => {
    const message = JSON.parse(line);
    if (message.event) {
      events.push(message);
      for (const w of eventWaiters.splice(0)) w();
      return;
    }
    const resolve = waiting.get(message.id);
    waiting.delete(message.id);
    resolve?.(message);
  });
  const exited = new Promise(resolve => child.once('exit', code => {
    // Answer whoever is waiting, so a host that stops early fails the run at once instead of leaving it hanging.
    for (const reply of waiting.values()) reply({ ok: false, error: 'launcher host exited with ' + code + ' ' + redact(stderr).slice(0, 300) });
    waiting.clear();
    resolve(code);
  }));
  function request(op, fields = {}) {
    const id = next++;
    const reply = new Promise(resolve => waiting.set(id, resolve));
    child.stdin.write(JSON.stringify({ id, op, ...fields }) + '\n');
    return reply;
  }
  async function event(name, from = 0, timeout = 20000) {
    const deadline = Date.now() + timeout;
    for (;;) {
      const found = events.slice(from).find(e => e.event === name);
      if (found) return found;
      assert.ok(Date.now() < deadline, 'launcher event ' + name);
      await Promise.race([new Promise(resolve => eventWaiters.push(resolve)), sleep(200)]);
    }
  }
  async function close() {
    if (child.exitCode !== null) return child.exitCode;
    await request('close');
    child.stdin.end();
    const code = await Promise.race([exited, sleep(15000).then(() => null)]);
    if (code === null) { child.kill('SIGKILL'); await exited; }
    assert.equal(stderr.trim(), '', 'launcher host stderr: ' + redact(stderr).slice(0, 300));
    return code;
  }
  return { request, event, events, close, pid: child.pid };
}

// ---- disposable install + data folders -----------------------------------------------------------------------------------
const PLAYER = `#!/usr/bin/env python3
import json, os, sys, time
# Stand-in for CCF.exe: record our arguments, then wait for the driver to say how to exit.
with open('walk.tmp', 'w') as f: json.dump({'pid': os.getpid(), 'args': sys.argv[1:]}, f)
os.replace('walk.tmp', 'walk')
while not os.path.exists('finish'): time.sleep(.02)
code = int(open('finish').read() or '0')
os.remove('finish')
os.remove('walk')
sys.exit(code)
`;
export async function prepareInstall(root) {
  const install = join(root, 'install');
  const data = join(root, 'data');
  await mkdir(join(install, 'Server', 'fixtures'), { recursive: true });
  await mkdir(join(install, 'UnityPlayer'), { recursive: true });
  await mkdir(data, { recursive: true });
  for (const name of await readdir(UI_OUT)) {
    if ((await stat(join(UI_OUT, name))).isFile()) await cp(join(UI_OUT, name), join(install, 'Server', name));
  }
  await cp(join(LAB_ROOT, 'fixtures', 'derived'), join(install, 'Server', 'fixtures', 'derived'), { recursive: true });
  if (WINDOWS) {
    // Windows cannot start a script under that name: the launcher host's own program plays the same part (Program.cs PlayWalk).
    await cp(HOST_OUT, join(install, 'UnityPlayer'), { recursive: true });
    await rename(join(install, 'UnityPlayer', 's1-continuity-launcher-host.exe'), join(install, 'UnityPlayer', 'CCF.exe'));
    return { install, data };
  }
  await writeFile(join(install, 'UnityPlayer', 'CCF.exe'), PLAYER);
  await chmod(join(install, 'UnityPlayer', 'CCF.exe'), 0o755);
  return { install, data };
}

async function slotHashes(data) {
  const dir = join(data, 'ccf-multi-2d-saves');
  const out = {};
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) await walk(full);
      else out[full.slice(dir.length + 1)] = createHash('sha256').update(await readFile(full)).digest('hex');
    }
  }
  if (existsSync(dir)) await walk(dir);
  return out;
}

// ---- the run ---------------------------------------------------------------------------------------------------------------
export async function run(output, width = 1280, height = 720) {
  const root = await mkdtemp(join(tmpdir(), 'ccf-s1-continuity-'));
  const { install, data } = await prepareInstall(root);
  const host = await startHost(install, data);
  let browser = null;
  const errors = [];
  const counts = { checks: 0 };
  const check = (ok, label) => { assert.ok(ok, label); counts.checks++; console.log('ok', counts.checks, label); };
  const same = (actual, expected, label) => { assert.deepEqual(actual, expected, label); counts.checks++; console.log('ok', counts.checks, label); };
  let address = null;
  let context = null;
  let page = null;
  const walkMessages = [];
  const preferenceReplies = [];

  async function startServer(label) {
    const started = await host.request('start');
    assert.ok(started.ok, label + ' server start: ' + started.error);
    assert.ok(!PROTECTED_PORTS.includes(new URL(started.root).port));
    address = started;
    console.log(label, 'server started by Children.StartServerAsync');
  }
  async function stopServer() {
    const stopped = await host.request('stop');
    assert.ok(stopped.ok);
    address = null;
  }
  // A fresh private view, as ManagementView opens one: the shell's postMessage, then the launcher's own bootstrap script.
  async function openView(label) {
    if (context) await context.close();
    const { script } = await host.request('bootstrap');
    context = await browser.newContext({ viewport: { width, height } });
    await context.exposeBinding('__ccfHostMessage', async ({ frame }, json) => {
      const reply = await host.request('message', { source: frame.url(), json });
      if (reply.kind === 'Walk') walkMessages.push({ json: JSON.parse(json), arguments: reply.arguments });
      if (reply.kind === 'Preferences') preferenceReplies.push(reply.stored);
      return reply.kind;
    });
    await context.addInitScript(() => {
      window.chrome = window.chrome || {};
      window.chrome.webview = { postMessage: value => { window.__ccfHostMessage(JSON.stringify(value)); } };
    });
    await context.addInitScript(script);
    await applyOpeningMutant(context);
    page = await context.newPage();
    page.setDefaultTimeout(45000);
    page.on('response', r => { if (r.status() >= 400) errors.push(label + ' HTTP ' + r.status() + ' ' + redact(r.url())); });
    page.on('pageerror', e => errors.push(label + ' page ' + e.message));
    page.on('console', m => {
      if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push(label + ' console ' + m.text());
    });
    await page.goto(address.page);
    console.log(label, 'view opened with the launcher bootstrap');
  }
  const shot = async name => {
    await page.screenshot({ path: join(output, width + '-' + name + '.png') });
    if (name !== 'failure') await noSidewaysOverflow(page, width, name);
  };
  const click = selector => page.locator(selector).click();

  async function api(path, body, expectStatus = 200) {
    const response = await fetch(new URL(path, address.root + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(address.root).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const json = await response.json();
    assert.equal(response.status, expectStatus, path + ' ' + (json.error?.code || json.refusal?.code || ''));
    return json;
  }
  const viewPayload = () => api('../multi/view');
  const view = async () => (await viewPayload()).view;
  // The authoritative draft: every mark and order, per rack, in a stable order. Comparable across sessions (a load may
  // change the session identity and plan revision while restoring the same draft).
  const draftOf = async () => draftFrom(await view());
  function draftFrom(v) {
    return {
      sessionYear: v.source.ecologicalYear, workRevision: v.source.workRevision, approved: v.approved,
      racks: v.areas.map(a => ({ areaId: a.areaId, crop: [...a.cropTreeIds].sort(), habitat: [...a.habitatTreeIds].sort() })),
      pending: v.pending.map(o => [o.areaId, o.treeId, o.kind]).sort((x, y) => (x.join() < y.join() ? -1 : 1)),
    };
  }
  // The same-session snapshot for a walk that must change nothing: the draft plus the session identity, the source, the
  // plan revision that fences later commands and the server's unsaved flag that drives resume. Only compare it within one
  // session; use draftOf across a restart or load.
  async function sessionOf() {
    const payload = await viewPayload();
    const v = payload.view;
    return { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision,
      hasUnsavedProgress: payload.hasUnsavedProgress, draft: draftFrom(v) };
  }
  // Mutants only: one ordinary server-side mark outside the page, on a free living tree of the given rack.
  async function serverHabitat(rack) {
    const v = await view();
    const area = v.areas[rack];
    const tree = (area.trees || []).find(t => t.isLiving && !area.cropTreeIds.includes(t.treeId) &&
      !area.habitatTreeIds.includes(t.treeId) && !v.pending.some(o => o.treeId === t.treeId));
    assert.ok(tree, 'a free tree for the mutant mark');
    await api('../multi/habitat/mark', { fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision },
      areaId: area.areaId, treeId: tree.treeId });
  }
  // Mutants only: mark then unmark one tree server-side. The draft ends identical, but the session now has unsaved progress
  // and a newer plan revision, which a draft-only comparison cannot see.
  async function serverMarkThenUnmark(rack) {
    const before = await view();
    await serverHabitat(rack);
    const after = await view();
    const area = after.areas[rack];
    const treeId = area.habitatTreeIds.find(id => !before.areas[rack].habitatTreeIds.includes(id));
    await api('../multi/habitat/unmark', { fence: { sessionId: after.sessionId, source: after.source,
      planStateRevision: after.planStateRevision }, areaId: area.areaId, treeId });
  }
  const tutorialProgress = async () => {
    const { values } = await host.request('preferences');
    return values['ccf.multi.tutorial.v1'] ? JSON.parse(values['ccf.multi.tutorial.v1']) : null;
  };
  // What the page itself reads: the launcher bootstrap writes the stored progress into this fresh private origin.
  const pageProgress = async () => JSON.parse(await page.evaluate(() => window.localStorage.getItem('ccf.multi.tutorial.v1')));
  const stageOne = progress => progress?.lessons?.['01-reading-releasing'] ?? null;
  async function step(id) {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    console.log('step', id);
    await noSidewaysOverflow(page, width, id);
  }
  async function loadHelpers() {
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
  }
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);

  async function throughIntroToMenu() {
    await page.locator('#intro-progress, #start-menu:not([hidden])').first().waitFor();
    if (await page.locator('#intro-progress').isVisible().catch(() => false)) await throughIntroduction(page);
    await page.locator('#start-menu').waitFor();
  }

  // Unity's side of one walk: the launcher has started the scripted player; this acquires the lease and reads the rack.
  async function unityWalk(fromEvent) {
    await host.event('hide', fromEvent);
    for (let i = 0; i < 250 && !existsSync(join(data, 'walk')); i++) await sleep(20);
    const player = JSON.parse(await readFile(join(data, 'walk'), 'utf8'));
    const { leaseId } = await api('lock', {});
    const snapshot = await api('rack-snapshot?rack=' + Number(player.args.find(a => a.startsWith('--ccf-bridge-rack=')).split('=')[1]));
    let fence = snapshot.fence;
    async function propose(treeId, mark, rivalOf) {
      const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(), fence,
        proposals: [{ treeId, mark, rivalOf }] });
      assert.equal(result.accepted, 1, result.results?.[0]?.reason);
      fence = result.fence;
      return result.progress;
    }
    async function exitPlayer(code) {
      await writeFile(join(data, 'finish'), String(code));
    }
    return { player, leaseId, snapshot, propose, exitPlayer, fence: () => fence };
  }
  // After a lost lease, both kinds of late 3D request are refused and change nothing: one naming its walk gets WalkChanged,
  // one with only the old lease gets UnityBridgeLeaseInvalid (MultiApi.UnityBridge.Live.cs LiveProposalGateLocked).
  async function staleRefused(unity, label) {
    const target = unity.snapshot.trees.find(free).treeId;
    const named = await api('proposals', { leaseId: unity.leaseId, walkId: unity.snapshot.walk.walkId, requestId: crypto.randomUUID(),
      fence: unity.fence(), proposals: [{ treeId: target, mark: 'CropTree' }] }, 409);
    same(named.error?.code, 'WalkChanged', label + ': a late request naming the old walk is refused');
    const bare = await api('proposals', { leaseId: unity.leaseId, fence: unity.fence(), proposals: [{ treeId: target, mark: 'CropTree' }] }, 409);
    same(bare.error?.code, 'UnityBridgeLeaseInvalid', label + ': a late request with only the old lease is refused');
  }
  async function walkFinished(fromEvent, expected) {
    const result = await host.event('walk', fromEvent);
    same(result.result, expected, 'launcher walk result ' + expected);
    await host.event('restore', fromEvent);
  }

  async function saveSlot(slot) {
    await click('#menu-open');
    await page.locator('#start-menu').waitFor();
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await page.locator('#save-slot').fill(slot);
    await click('#save-do');
    await page.locator('#saves-status.ok').filter({ hasText: 'Saved "' + slot + '"' }).waitFor();
    check(await page.evaluate(() => window.store.state.hasUnsavedProgress) === false, 'save ' + slot + ' clears unsaved progress');
    await click('#saves-close');
    await click('#start-resume');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
  }

  const free = t => !t.inBuffer && t.isLiving && !t.cropTree && !t.habitatTree && !t.pendingFell;
  try {
    // Chromium needs a short TMPDIR for its sockets: run this driver with TMPDIR unset or short (for example /tmp).
    browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
    // ---- Session A: Scenario 1 opening walk, Rack 1 map half, Save before the walk ------------------------------------------
    await startServer('A');
    await openView('A1');
    await throughIntroToMenu();
    await shot('a1-menu');
    await click('#start-guided');
    let mark = host.events.length;
    await beginFromBriefing(page, { onBriefing: () => same(walkMessages.length, 0, 'the briefing starts no walk') });
    {
      const unity = await unityWalk(mark);
      same(walkMessages.at(-1).json.tutorialStage, 'pocket', 'opening walk is the pocket stage');
      check(walkMessages.at(-1).arguments.includes('--ccf-tutorial-stage=pocket') &&
        !walkMessages.at(-1).arguments.includes('--observe-only'), 'launcher arguments allow live marking');
      await unity.propose('MA-A-0099', 'CropTree');
      await unity.propose('MA-A-0093', 'PendingFell', 'MA-A-0099');
      same((await unity.propose('MA-A-0122', 'HabitatTree')).complete, false, 'two practice choices still needed');
      await api('unlock', { leaseId: unity.leaseId });
      await unity.exitPlayer(0);
      await walkFinished(mark, 'Returned');
    }
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    same(await returnToast(page, '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.'),
      '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.', 'opening walk return toast');
    await step('solo-one');
    check(!await page.locator('#tutorial-map-welcome-start, [data-tutorial-check-marks]').count(), 'opening marks recognised without a second welcome');
    await page.locator('#view25d-host canvas').waitFor();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await loadHelpers();
    if (!await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    await click('#cand-crop-toggle');
    await page.waitForFunction(() => window.diag().management.candidates.crop.length > 0);
    if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    await click('#view25d-overhead');
    for (let i = 0; i < 3; i++) {
      const snap = await api('rack-snapshot?rack=0');
      const crop = snap.trees.find(t => free(t) && t.candidate.crop && t.zM >= 20);
      assert.ok(crop, 'a map-half candidate');
      await page.locator('#quick-id').fill('R1-' + Number(crop.treeId.slice(-4)));
      await page.locator('#quick-id').press('Enter');
      await page.waitForFunction(id => window.store.selectedId() === id && !window.store.state.busy, crop.treeId);
      await click('#crop-button');
      await page.waitForFunction(id => window.store.state.view.areas[0].cropTreeIds.includes(id) &&
        window.store.currentReport()?.targetTreeId === id && !window.store.state.busy, crop.treeId);
      const total = (await view()).pending.length + 1;
      await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
      await click('#add-button');
      await page.waitForFunction(n => window.store.state.view.pending.length === n, total);
      await idle();
      if (i === 0) await step('solo-two');
      if (i === 1) {
        await step('marks-above');
        check(/Double gold rings.*double green rings/s.test(await page.locator('#learn-step').innerText()) &&
          (await draftOf()).racks[0].crop.includes('MA-A-0099'), 'the return explains rings and retains the actual Crop Tree');
        await click('#tutorial-continue');
      }
    }
    // Four marked Crop Trees do not finish the step by themselves: the player says so (303bed0c1).
    await page.locator('#tutorial-half-done:enabled').waitFor();
    await step('rack1-framework');
    await click('#tutorial-half-done');
    await step('walk-mark');
    await saveSlot('s1-before-walk');
    const beforeWalk = await draftOf();
    same([beforeWalk.racks[0].crop.length, beforeWalk.pending.length, beforeWalk.racks[0].habitat.length], [4, 4, 1],
      'saved before the walk: 4 Crop Trees, 4 rivals, R1-122 protected');

    // ---- the live-marking walk, return toast, Save, Rack 2 by Extend, Save ------------------------------------------
    mark = host.events.length;
    await click('#walk-rack');
    {
      const unity = await unityWalk(mark);
      same(walkMessages.at(-1).json.tutorialStage, 'replicate', 'second walk is the replicate stage');
      same(unity.snapshot.objective.targets, { CropTree: 1, PendingFell: 1 }, 'replicate objective');
      for (let i = 0; i < 4; i++) {
        const snap = await api('rack-snapshot?rack=0');
        const crop = snap.trees.find(t => free(t) && t.candidate.crop && t.zM < 20);
        assert.ok(crop, 'a walk-half candidate');
        await unity.propose(crop.treeId, 'CropTree');
        const retained = await api('rack-snapshot?rack=0');
        const rival = retained.rivalsOf[crop.treeId].find(r => retained.trees.some(t => t.treeId === r.treeId && free(t)));
        assert.ok(rival, 'a free ranked rival');
        await unity.propose(rival.treeId, 'PendingFell', crop.treeId);
      }
      await api('unlock', { leaseId: unity.leaseId });
      await unity.exitPlayer(0);
      await walkFinished(mark, 'Returned');
    }
    same(await returnToast(page, '8 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.'),
      '8 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.', 'return toast after live marking');
    await shot('a1-toast');
    // What the old receipt counted is the list in the Work Plan, here checked tree by tree against the server's draft.
    {
      const now = await draftOf();
      const added = [...now.racks[0].crop.filter(id => !beforeWalk.racks[0].crop.includes(id)).map(id => [id, 'Crop Tree']),
        ...now.pending.filter(o => !beforeWalk.pending.some(p => p[1] === o[1])).map(o => [o[1], 'Pending Fell'])];
      same(['Crop Tree', 'Pending Fell'].map(kind => added.filter(row => row[1] === kind).length), [4, 4], 'the walk added 4 Crop Trees and 4 rivals');
      same((await page.locator('#walk-marks li').allTextContents()).sort(),
        (await page.evaluate(rows => rows.map(([id, kind]) => window.store.treeLabel(id) + ' · ' + kind), added)).sort(),
        'the Work Plan lists exactly those trees and marks, and no Habitat Tree');
    }
    await step('walk-mark');
    check(await page.locator('#tutorial-half-done').isEnabled(), 'walk opens independent half for review');
    await saveSlot('s1-draft-receipt');
    const afterWalk = await draftOf();
    same([afterWalk.racks[0].crop.length, afterWalk.pending.length], [8, 8], 'walk added 4 Crop Trees and 4 rivals to the draft');
    await click('#tutorial-half-done');
    await step('rack-overview');
    await click('#tutorial-continue');
    await step('rack2-habitat');
    // The card lets the player choose any tree: go to Rack 2 with E, as it says, and take R2-13 from the Tree Table.
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.store.state.areaId === 'MA-B' && !window.store.state.busy);
    await page.evaluate(() => document.querySelector('[data-pane-button="trees"]').click());
    await click('#pane-trees [data-select="' + await page.evaluate(() => window.store.areaView('MA-B').trees.find(t => window.store.treeLabel(t.treeId) === 'R2-13').treeId) + '"]');
    await page.waitForFunction(() => window.store.selectedId() && window.store.treeLabel(window.store.selectedId()) === 'R2-13');
    await click('#habitat-button');
    await step('rack2-thinning');
    await click('#extend-tab');
    await page.locator('#extend-accept:enabled').waitFor();
    same(await page.locator('[data-inspect-proposal]').count(), 0, 'Extend proposes no second Habitat Tree and needs no inspection');
    await click('#extend-accept');
    await step('thinning-execute');
    await saveSlot('s1-draft-both');
    const saved = await draftOf();
    check(saved.racks[1].crop.length > 0 && saved.racks[1].habitat.length === 1 &&
      saved.pending.some(o => o[0] === saved.racks[1].areaId), 'Rack 2 draft marks staged by Extend');
    same(saved.approved, null, 'the draft is not approved');
    const savedProgress = stageOne(await tutorialProgress());
    same(savedProgress.activeStepId, 'thinning-execute', 'launcher preferences hold the active Scenario 1 step');
    const savedCompleted = [...savedProgress.completedStepIds];
    for (const id of ['crop', 'mark', 'habitat', 'solo-one', 'solo-two', 'marks-above', 'rack1-framework', 'walk-mark',
      'look-around', 'rack-overview', 'rack2-habitat', 'rack2-thinning'])
      check(savedCompleted.includes(id), 'completed before saving: ' + id);
    const slotsAfterSaves = await slotHashes(data);
    check(Object.keys(slotsAfterSaves).filter(k => /s1-/.test(k)).length >= 3, 'three slot files on disk');
    check(preferenceReplies.length > 0 && preferenceReplies.every(Boolean), 'every preference snapshot stored by the launcher');

    // ---- Reload: the desktop reopens the view on the same server ---------------------------------------------------------
    if (mutant('reload-state')) await serverHabitat(1);
    await openView('A2');
    await throughIntroToMenu();
    same(await page.locator('#start-guided').getAttribute('data-scenario-one'), 'continue', 'reload: Scenario 1 offers Continue');
    check(!/Load your saved woodland/.test(await page.locator('#start-guided-sub').textContent()), 'reload: the open woodland continues without a load');
    await click('#start-guided');
    await step('thinning-execute');
    same(await draftOf(), saved, MUTANTS['reload-state']);
    same(stageOne(await pageProgress()).completedStepIds, savedCompleted, 'reload keeps the tutorial progression');
    same(stageOne(await tutorialProgress()).completedStepIds, savedCompleted, 'reload: the launcher still stores the same progression');
    await loadHelpers();
    same(await page.evaluate(() => window.store.state.view.pending.length), saved.pending.length, 'reload: the page shows the same draft');
    await shot('a2-continue');

    // ---- Fresh Session: stop the server, start a fresh one on the same data folder -----------------------------------------
    await context.close();
    context = null;
    await stopServer();
    if (mutant('progress-file')) {
      const file = join(data, 'preferences.json');
      const values = JSON.parse(await readFile(file, 'utf8'));
      const progress = JSON.parse(values['ccf.multi.tutorial.v1']);
      progress.lessons['01-reading-releasing'].completedStepIds = progress.lessons['01-reading-releasing'].completedStepIds.slice(0, 4);
      values['ccf.multi.tutorial.v1'] = JSON.stringify(progress);
      await writeFile(file, JSON.stringify(values));
    }
    await startServer('B');
    same(await slotHashes(data), slotsAfterSaves, 'save slots unchanged across the restart');
    if (mutant('phantom-unsaved')) await serverHabitat(0);
    await openView('B1');
    await throughIntroToMenu();
    {
      const fresh = await viewPayload();
      const draft = await draftOf();
      check(fresh.hasUnsavedProgress === false && draft.pending.length === 0 && draft.workRevision === 0 &&
        draft.racks.every(r => r.crop.length === 0 && r.habitat.length === 0), MUTANTS['phantom-unsaved']);
    }
    same(await page.locator('#start-guided').getAttribute('data-scenario-one'), 'continue', 'fresh session: Scenario 1 offers Continue');
    await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland to continue' }).waitFor();
    same(stageOne(await pageProgress()).completedStepIds, savedCompleted, MUTANTS['progress-file']);
    same(stageOne(await pageProgress()).activeStepId, 'thinning-execute', 'fresh session: the page reads the saved active step');
    const walksBeforeContinue = walkMessages.length;
    await click('#start-guided');
    await page.locator('#saves-dialog').waitFor();
    check(walksBeforeContinue === walkMessages.length, 'Continue on a fresh session opens the saved games, never a walk');
    await page.locator('[data-load="s1-draft-both"]').waitFor();
    for (const slot of ['s1-before-walk', 's1-draft-receipt', 's1-draft-both'])
      check(await page.locator('[data-load="' + slot + '"]').isEnabled(), 'slot ' + slot + ' is loadable');
    await click('[data-load="' + (mutant('wrong-slot') ? 's1-draft-receipt' : 's1-draft-both') + '"]');
    await click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    const loaded = await draftOf();
    same({ ...loaded }, { ...saved }, MUTANTS['wrong-slot']);
    check((await viewPayload()).hasUnsavedProgress === false, 'loaded woodland has no unsaved progress');
    await shot('b1-loaded');
    if (await page.locator('#start-menu').isVisible()) await click('#start-guided');
    await step('thinning-execute');
    same(stageOne(await pageProgress()).completedStepIds, savedCompleted, 'load + Continue keeps the tutorial progression');
    same(stageOne(await tutorialProgress()).completedStepIds, savedCompleted, 'load + Continue: the launcher stores the same progression');
    await loadHelpers();
    same(await page.evaluate(() => window.store.state.view.pending.length), saved.pending.length, 'the page shows the loaded draft');
    await shot('b1-continue');

    // ---- Cancelled lease: the 3D player crashes after taking the lock ------------------------------------------------------
    {
      const before = await draftOf();
      const beforeSession = await sessionOf();
      check(typeof beforeSession.sessionId === 'string' && Number.isInteger(beforeSession.planStateRevision) &&
        beforeSession.hasUnsavedProgress === false, 'cancel case: same-session snapshot taken before the walk');
      const slots = await slotHashes(data);
      mark = host.events.length;
      await click('#walk-rack');
      const unity = await unityWalk(mark);
      check((await api('status')).locked, 'cancel case: Unity holds the lock');
      if (mutant('cancel-state')) {
        const tree = unity.snapshot.trees.find(free);
        await unity.propose(tree.treeId, 'HabitatTree');
      }
      if (mutant('cancel-slot-bytes')) await appendFile(join(data, 'ccf-multi-2d-saves', Object.keys(slots)[0]), ' ');
      process.kill(unity.player.pid, 'SIGKILL');
      await walkFinished(mark, 'UnexpectedExit');
      const walk = await api('walk');
      same(walk.state, 'cancelled', 'launcher cancelled exactly the crashed walk');
      same((await api('status')).locked, false, 'cancel case: lock released');
      await staleRefused(unity, 'cancel case');
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      if (mutant('cancel-session')) await serverMarkThenUnmark(1);
      same(await draftOf(), before, MUTANTS['cancel-state']);
      same(await slotHashes(data), slots, MUTANTS['cancel-slot-bytes']);
      await idle();
      same(await sessionOf(), beforeSession, MUTANTS['cancel-session']);
      same(await page.evaluate(() => window.store.state.view.pending.length), before.pending.length, 'cancel case: the page re-read the same draft');
      await shot('b1-cancelled');
      if (await page.locator('#walk-banner').isVisible()) await click('#walk-dismiss');
    }

    // ---- Expired lease: the 3D player stops heartbeating ----------------------------------------------------------------
    {
      const before = await draftOf();
      const beforeSession = await sessionOf();
      check(typeof beforeSession.sessionId === 'string' && Number.isInteger(beforeSession.planStateRevision) &&
        beforeSession.hasUnsavedProgress === false, 'expired case: same-session snapshot taken before the walk');
      const slots = await slotHashes(data);
      mark = host.events.length;
      await click('#walk-rack');
      const unity = await unityWalk(mark);
      if (mutant('expired-state')) await unity.propose(unity.snapshot.trees.find(free).treeId, 'HabitatTree');
      if (mutant('expired-slot-bytes')) await appendFile(join(data, 'ccf-multi-2d-saves', Object.keys(slots)[0]), ' ');
      const remaining = (await api('status')).remainingSeconds;
      check(remaining > 0 && remaining <= LEASE_SECONDS, 'expired case: Unity holds a ' + LEASE_SECONDS + ' s lease');
      console.log('waiting for the', LEASE_SECONDS, 's lease to expire without a heartbeat');
      await sleep((remaining + 2) * 1000);
      same((await api('walk')).state, 'expired', 'the lease expired');
      same((await api('status')).locked, false, 'expired case: lock released');
      await staleRefused(unity, 'expired case');
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      if (mutant('expired-session')) await serverMarkThenUnmark(1);
      same(await draftOf(), before, MUTANTS['expired-state']);
      same(await slotHashes(data), slots, MUTANTS['expired-slot-bytes']);
      same(await sessionOf(), beforeSession, MUTANTS['expired-session']);
      if (mutant('expired-late-slot-bytes')) await appendFile(join(data, 'ccf-multi-2d-saves', Object.keys(slots)[0]), ' ');
      if (mutant('expired-late-session')) await serverMarkThenUnmark(1);
      await unity.exitPlayer(0);
      await walkFinished(mark, 'Returned');
      same((await api('walk')).state, 'expired', 'a late clean exit does not rewrite the expired walk');
      await idle();
      // Again after the player has returned and the page is idle, before approval: nothing may change on the way out.
      same(await slotHashes(data), slots, MUTANTS['expired-late-slot-bytes']);
      same(await sessionOf(), beforeSession, MUTANTS['expired-late-session']);
      same(await page.evaluate(() => window.store.state.view.pending.length), before.pending.length, 'expired case: the page shows the same draft');
      if (await page.locator('#walk-banner').isVisible()) await click('#walk-dismiss');
      await shot('b1-expired');
    }

    // ---- Progression continues after the fresh-session load -------------------------------------------------------------
    await click('#workplan-open');
    await page.locator('#approve').waitFor();
    // The approve label's "0 trees felled" prefix is Core's fixed MultiApprove contract text (MultiAreaContracts.cs), so the
    // live figure checked here is the order count the page appends.
    await page.locator('#approve').filter({ hasText: '· ' + saved.pending.length + ' orders' }).waitFor();
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await step('rack2-walk');
    await idle();
    if (await page.evaluate(() => store.state.areaId !== 'MA-B')) await page.keyboard.press('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    mark = host.events.length;
    await click('#walk-rack');
    {
      const unity = await unityWalk(mark);
      same(unity.snapshot.objective.id, 's1-after-thinning', 'post-work visit is registered for the lesson');
      check(walkMessages.at(-1).json.observeOnly && !walkMessages.at(-1).json.tutorialStage, 'launcher receives only the observation mode');
      await api('unlock', { leaseId: unity.leaseId });
      await unity.exitPlayer(0);
      await walkFinished(mark, 'Returned');
    }
    await step('advance1');
    const executed = await view();
    same([executed.source.workRevision, executed.pending.length, executed.approved], [1, 0, null], 'loaded draft approved and executed');
    same(executed.events.at(-1).areas.flatMap(a => a.fells.map(f => f.treeId)).sort(),
      saved.pending.map(o => o[1]).sort(), 'exactly the saved draft orders were executed');
    check(stageOne(await tutorialProgress()).completedStepIds.includes('thinning-execute'), 'tutorial advanced past thinning-execute');
    await shot('b1-advance');

    // The slot and tutorial progress take different routes through a real server restart.
    await click('#advance-more'); await click('#skip-review'); await click('#skip-confirm');
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await step('follow-up');
    const compare = async () => {
      if (!await page.locator('#quick-id').isVisible()) await click('[data-pane-button="tree"]');
      await page.locator('#quick-id').fill('R1-99');
      await page.locator('#quick-id').press('Enter');
      await page.waitForFunction(() => window.store.selectedId() === 'MA-A-0099' && !window.store.state.busy);
      return page.locator('#tree-comparison').innerText();
    };
    const previous = await compare();
    check(previous.includes('Diameter 26.20') && previous.includes('Crown radius 2.036'), 'real Year 0 evidence before saving Year 4');
    const previousSession = (await view()).sessionId;
    await saveSlot('year-four');
    check(Boolean(stageOne(await tutorialProgress()).savedReadings?.['year-four']), 'launcher stored the Year 4 link');
    await context.close();
    context = null;
    await stopServer();
    await startServer('C');
    await openView('C1');
    await throughIntroToMenu();
    await click('#start-guided');
    await click('[data-load="year-four"]');
    await click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    if (await page.locator('#start-menu').isVisible()) await click('#start-guided');
    await step('follow-up');
    await loadHelpers();
    check((await view()).sessionId !== previousSession, 'fresh server and private view use a renewed session');
    same(await compare(), previous, 'same diameter and crown on opening the Year 4 slot in a fresh process');
    await shot('c1-tree');
    await click('#history-open');
    check(await page.locator('#history-then-now [data-then-now="graph"]').isVisible() &&
      /R1-99/.test(await page.locator('#history-then-now').innerText()), 'History kept the original Crop Tree across a fresh process');
    await shot('c1-history');
    await click('#history-close');

    await noSidewaysOverflow(page, width, 'end');
    same(errors, [], 'zero console, page and HTTP errors');
    console.log('PASS', counts.checks, 'checks');
    return counts.checks;
  } catch (error) {
    if (page) await shot('failure').catch(() => {});
    console.error('FAIL', redact(error.message).split('\n').slice(0, 8).join('\n'));
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
    throw error;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    await host.close();
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows frees a program's files a moment after it ends
  }
}

// The window sizes to play: both, or the one width given after the output directory.
export function chosenSizes(width) {
  const sizes = [[1920, 1080], [1280, 720]].filter(([w]) => !width || w === Number(width));
  assert.ok(sizes.length, 'optional width must be 1920 or 1280');
  return sizes;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  assert.ok(output, 'provide an external screenshot directory');
  await mkdir(output, { recursive: true });
  try {
    for (const [width, height] of chosenSizes(process.argv[3])) {
      const checks = await run(output, width, height);
      console.log('s1-save-continuity ' + width + 'x' + height + ': ' + checks + ' passed, 0 failed' + (MUTANT ? ' (mutant ' + MUTANT + ' SURVIVED)' : ''));
    }
  } catch (error) {
    console.error('s1-save-continuity: FAILED' + (MUTANT ? ' (mutant ' + MUTANT + ')' : '') + ': ' + redact(error.message).split('\n')[0]);
    process.exitCode = 1;
  }
}
