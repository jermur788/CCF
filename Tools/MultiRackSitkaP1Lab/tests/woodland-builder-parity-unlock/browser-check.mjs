// First-Player-Build Woodland Builder unlock & Scenario 1 Replica identity: headless Chromium check over CDP.
// Self-contained: starts the BUILT UI (DLL=..., default src/Ui/bin/Release/net8.0/sitkap1-ui.dll) on an OS-assigned port with a
// scratch fixture and scratch XDG_DATA_HOME (throwaway saves), launches a fresh Chromium profile, and stops both by PID.
// Usage (from Tools/MultiRackSitkaP1Lab, after a Release build):
//   NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet node tests/woodland-builder-parity-unlock/browser-check.mjs <shots dir> [WxH] [log]
// Env: BROWSER (default /usr/bin/chromium). Chromium runs with --disable-gpu plus ANGLE SwiftShader for software WebGL2.
//
// Per viewport:
//   L  fresh profile: the three-page introduction, then the Starting Menu with the Woodland Builder card locked (calm copy),
//      the Scenario 1 button on "Start Guided Tutorial", and no frame in which the menu showed an unlocked card (no flash);
//      opening the locked builder shows only the lock card and sends no builder request; Back closes it cleanly;
//   U  Scenario 1 completed (stored tutorial progress with all five stages complete; the page's own runner then writes the
//      unlock record): the card unlocks; it stays unlocked after a reload, after Reset Tutorial Progress and after another reload;
//   F  F-02: guided Scenario 1 running (step card on screen, not paused) -> Woodland Builder -> Scenario 1 Replica -> Create:
//      the tutorial stage is paused (no step card, no stored running lesson), the status bar says "Scenario 1 Replica",
//      Extend Treatment is offered, and the Scenario 1 button says Continue; a reload keeps all of that; Save -> another
//      woodland -> Load keeps it; and a reload after the Load keeps it; after the reload and after the Load, a Crop Tree mark and
//      an Advance Year played through the page's own commands keep it too (Repair 1, REV-01);
//   M  the 5-Rack Sitka Plantation preset opens from the builder with Extend Treatment offered;
//   whole run: no horizontal page scroll at any checkpoint, zero console errors / exceptions / CSP violations, zero HTTP 404 / 5xx.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundedCdpCall } from '../shared/cdp-evaluate-timeout.mjs';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const shots = process.argv[2] || mkdtempSync(join(tmpdir(), 'ccf-parity-shots-'));
const [vw, vh] = (process.argv[3] || '1920x1080').split('x').map(Number);
const logFile = process.argv[4] || null;
const dll = process.env.DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const homeDotnet = (process.env.HOME || '') + '/.dotnet/dotnet';
const dotnet = process.env.DOTNET || (existsSync(homeDotnet) ? homeDotnet : 'dotnet');
const chromium = process.env.BROWSER || '/usr/bin/chromium';
const PROTECTED_PORTS = [33767, 43649, 46593, 5187];
const UNLOCK_KEY = 'ccf.multi.demo1.builder-unlock.v1';
const TUTORIAL_KEY = 'ccf.multi.tutorial.v1';
mkdirSync(shots, { recursive: true });

const lines = [];
const log = (line) => { const s = String(line).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/\/home\/[^/\s]+/g, '<home>'); lines.push(s); process.stdout.write(s + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = vw + 'x' + vh;
let failed = 0, passed = 0;
const ok = (cond, label) => { log((cond ? 'PASS ' : 'FAIL ') + tag + ' ' + label); if (cond) passed += 1; else failed += 1; };

// ---- server ----------------------------------------------------------------------------------------------------------------
const scratch = mkdtempSync(join(tmpdir(), 'ccf-parity-browser-'));
mkdirSync(join(scratch, 'fixture'));
const fx = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
copyFileSync(join(lab, 'fixtures/derived', fx), join(scratch, 'fixture', fx));
const server = spawn(dotnet, [dll, join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'xdg') }, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOut = '';
server.stdout.on('data', (d) => { serverOut += d; });
server.stderr.on('data', (d) => { serverOut += d; });
let browser = null;
let exitCode = 1;

try {
  const base = await new Promise((resolve, reject) => {
    const t = setInterval(() => { const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(serverOut); if (m) { clearInterval(t); resolve(m[0]); } }, 100);
    setTimeout(() => { clearInterval(t); reject(new Error('no launch URL')); }, 60000);
  });
  const port = Number(/:(\d+)\//.exec(base)[1]);
  if (PROTECTED_PORTS.includes(port)) throw new Error('protected port collision');
  log('server pid ' + server.pid + ' on OS-assigned port ' + port);
  const url = base + 'multi';

  // ---- browser -------------------------------------------------------------------------------------------------------------
  const profile = join(scratch, 'profile');
  browser = spawn(chromium, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--window-size=' + vw + ',' + vh, 'about:blank'], { stdio: 'ignore' });
  log('chromium pid ' + browser.pid + ' (fresh profile)');
  let cdpPort = null;
  for (let i = 0; i < 150 && !cdpPort; i++) { await sleep(200); const f = join(profile, 'DevToolsActivePort'); if (existsSync(f)) cdpPort = Number(readFileSync(f, 'utf8').split('\n')[0]); }
  if (!cdpPort) throw new Error('no DevTools port');
  const target = (await (await fetch('http://127.0.0.1:' + cdpPort + '/json/list')).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0; const pending = new Map();
  const consoleErrors = [], httpBad = [], requests = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'assert'))
      consoleErrors.push('console.' + m.params.type + ': ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') consoleErrors.push('log: ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    if (m.method === 'Network.responseReceived' && (m.params.response.status === 404 || m.params.response.status >= 500))
      httpBad.push(m.params.response.status + ' ' + m.params.response.url);
  });
  // Page evaluations get a per-call time limit (tests/shared/cdp-evaluate-timeout.mjs); a timed-out call leaves no pending
  // entry behind. Other methods are unchanged.
  const send = (method, params = {}, options = {}) => {
    const id = ++seq;
    const reply = new Promise((resolve) => { pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
    return boundedCdpCall(method, params, reply, { timeoutMs: options.timeoutMs, onTimeout: () => pending.delete(id) });
  };
  const evaluate = async (expression, { timeoutMs } = {}) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, { timeoutMs });
    if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  // Bounded by elapsed time: each poll gets at most what is left of the wait, so a lost reply cannot outlive it.
  const waitFor = async (expr, ms = 20000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      if (await evaluate(expr, { timeoutMs: Math.max(1000, deadline - Date.now()) }).catch(() => false)) return true;
      await sleep(250);
    }
    return false;
  };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name + '-' + tag + '.png'), Buffer.from(r.result.data, 'base64')); log('screenshot ' + name + '-' + tag + '.png'); };
  const MOD = (path) => "(await import(new URL('multi/' + '" + path + "', location.href.replace(/multi(\\?.*)?$/, '')).href))";
  const STORE = MOD('store.js');

  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
  // Flash watch: records any animation frame where the Starting Menu is visible with the builder card in the wrong state for
  // the stored unlock (unlocked while not earned, or locked once earned): a flash of the wrong state, on any page load.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__menuFlash = [];
    (function watch() {
      try {
        const menu = document.getElementById('start-menu'), tile = document.getElementById('woodland-open');
        const earned = (() => { try { return localStorage.getItem('${UNLOCK_KEY}') === 'scenario-1-complete'; } catch { return false; } })();
        if (menu && tile && !menu.hidden && tile.getAttribute('data-locked') !== String(!earned)) window.__menuFlash.push(performance.now());
      } catch {}
      requestAnimationFrame(watch);
    })();` });

  const noHorizontalScroll = async (where) => {
    const r = await evaluate(`(() => { const d = document.documentElement; const side = document.getElementById('side');
      return { page: d.scrollWidth <= d.clientWidth, pageW: d.scrollWidth + '/' + d.clientWidth,
        side: !side || side.scrollWidth <= side.clientWidth + 1 }; })()`);
    ok(r.page && r.side, where + ': no horizontal scroll (page ' + r.pageW + ')');
  };
  const introOpen = "(() => { const d = document.getElementById('intro-screen'); return Boolean(d && d.open); })()";
  const dismissIntro = async () => {
    for (let i = 0; i < 12; i++) {
      const done = await evaluate("(() => { const d = document.getElementById('intro-screen'); if (!d || !d.open) return true; const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter(x => !x.closest('[hidden]')); if (b[0]) b[0].click(); return false; })()");
      if (done) return;
      await sleep(700);
    }
  };
  // A page load always opens the painted introduction first (the game's startup presentation); its Begin opens the Starting
  // Menu, which is then checked for a flash and closed with "Back to the woodland" so the woodland itself is on screen.
  let flashTotal = 0;
  const boot = async () => {
    await send('Page.navigate', { url });
    await waitFor("Boolean(document.getElementById('woodland-open')) && document.readyState === 'complete'");
    await waitFor(`(async () => Boolean((${STORE}).state.view))()`, 60000);
    await sleep(1500);
    await dismissIntro();
    await waitFor("!document.getElementById('start-menu').hidden", 8000);
    await sleep(700);
    flashTotal += await evaluate('window.__menuFlash.length');
    await closeMenu();
    await sleep(400);
  };
  const menuState = () => evaluate(`(() => ({ menu: !document.getElementById('start-menu').hidden,
    locked: document.getElementById('woodland-open').getAttribute('data-locked'), lockShown: !document.getElementById('woodland-open-lock').hidden,
    sub: document.getElementById('woodland-open-sub').textContent, guided: document.getElementById('start-guided-title').textContent,
    earned: localStorage.getItem('${UNLOCK_KEY}') }))()`);
  const openMenu = async () => { await evaluate("document.getElementById('menu-open').click()"); await waitFor("!document.getElementById('start-menu').hidden", 5000); };
  const closeMenu = () => evaluate("(() => { const m = document.getElementById('start-menu'); const b = document.getElementById('start-resume'); if (!m.hidden && b && !b.hidden) b.click(); return m.hidden; })()");
  const statusName = () => evaluate("document.getElementById('status-woodland-name').textContent");
  const dockActive = () => evaluate("document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true'");
  const storedActiveLesson = () => evaluate(`(() => { try { return JSON.parse(localStorage.getItem('${TUTORIAL_KEY}') || '{}').activeLessonId || null; } catch { return 'unreadable'; } })()`);
  const extendOffered = async () => {
    await evaluate("(() => { const b = document.querySelector('[data-pane-button=\"plan\"]'); if (b) b.click(); return true; })()");
    await sleep(500);
    return evaluate("(() => { const b = document.getElementById('extend-treatment'); return Boolean(b) && !b.hidden; })()");
  };
  // Repair 1, REV-01: after a reload or a Load the page has no pinned replica session, and every command reply carries only
  // Core's unprefixed badge. This step plays two real commands through the page's own command path (a Crop Tree mark, then
  // Advance Year) and checks the replica is still named, Extend Treatment is still offered and the tutorial dock stays off.
  const COMMANDS = MOD('commands.js');
  const commandsKeepReplica = async (T) => {
    const before = await evaluate(`(async () => { const s = (${STORE}).state; const a = s.view.areas[0];
      const t = a.trees.filter((x) => x.isLiving !== false && x.status !== 'Felled' && !(a.cropTreeIds || []).includes(x.treeId))
        .sort((p, q) => q.dbhCm - p.dbhCm || (p.treeId < q.treeId ? -1 : 1))[0];
      return { areaId: a.areaId, treeId: t.treeId, year: s.view.source.ecologicalYear, pinned: s.scenarioOneReplicaSessionId }; })()`);
    await evaluate(`(async () => { await (${COMMANDS}).sendCropMark('${before.areaId}', '${before.treeId}', true, false); return true; })()`);
    const marked = await waitFor(`(async () => { const s = (${STORE}).state; const a = s.view.areas.find((x) => x.areaId === '${before.areaId}');
      return Boolean(a && (a.cropTreeIds || []).includes('${before.treeId}')) && !s.busy; })()`, 20000);
    const afterMark = { name: await statusName(), dock: await dockActive(), extend: await extendOffered() };
    ok(marked && afterMark.name === 'Scenario 1 Replica' && !afterMark.dock && afterMark.extend,
      T + ': a Crop Tree mark keeps the replica (pin ' + (before.pinned === null ? 'none' : 'set') + '): ' + JSON.stringify(afterMark));
    await evaluate(`(async () => { (${COMMANDS}).sendAdvance(false); return true; })()`);
    const advanced = await waitFor(`(async () => { const s = (${STORE}).state; return s.view.source.ecologicalYear === ${before.year + 1} && !s.busy; })()`, 30000);
    await sleep(800);
    const afterYear = await evaluate(`(async () => { const st = (${STORE}); return { replica: st.isScenarioOneReplica(), tutorialWoodland: Boolean(st.state.scenarioOneWoodland),
      badge: String(st.state.experimentBadge || '').slice(0, 21) }; })()`);
    const y = { name: await statusName(), dock: await dockActive(), extend: await extendOffered(), ...afterYear };
    ok(advanced && y.name === 'Scenario 1 Replica' && !y.dock && y.extend && y.replica && !y.tutorialWoodland,
      T + ': Advance Year (Year ' + before.year + ' -> ' + (before.year + 1) + ') keeps the replica: ' + JSON.stringify(y));
    await noHorizontalScroll(T + ' after commands');
  };
  const builderReady = "document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled";
  const createFromBuilder = async (presetId, T) => {
    await openMenu();
    await evaluate("document.getElementById('woodland-open').click()");
    ok(await waitFor(builderReady, 20000), T + ' builder open (unlocked)');
    await evaluate("document.querySelector('[data-d1-preset=\"" + presetId + "\"]').click()");
    ok(await waitFor(builderReady + " && document.querySelector('[data-d1-preset=\"" + presetId + "\"]').getAttribute('aria-checked') === 'true'", 20000), T + ' ' + presetId + ' previewed');
    await noHorizontalScroll(T + ' builder');
    await evaluate("document.getElementById('demo1-create').click()");
    await sleep(800);
    if (await evaluate("!document.getElementById('demo1-unsaved').hidden")) await evaluate("document.getElementById('demo1-replace').click()");
    ok(await waitFor("!document.getElementById('demo1-builder').open", 40000), T + ' woodland created');
    await sleep(2500);
  };

  // ---- L: fresh profile, locked ---------------------------------------------------------------------------------------------
  await send('Page.navigate', { url });
  ok(await waitFor(introOpen, 30000), 'L fresh profile opens the three-page introduction');
  await waitFor(`(async () => Boolean((${STORE}).state.view))()`, 60000);
  await dismissIntro();
  ok(await waitFor("!document.getElementById('start-menu').hidden", 10000), 'L Begin opens the Starting Menu');
  await sleep(500);
  const l = await menuState();
  ok(l.menu && l.locked === 'true' && l.lockShown && l.earned === null, 'L Woodland Builder card locked: ' + JSON.stringify(l));
  ok(l.sub === 'Finish Scenario 1 once to unlock for good' && l.guided === 'Start Guided Tutorial', 'L calm copy and "Start Guided Tutorial"');
  const flashes = await evaluate('window.__menuFlash.length');
  ok(flashes === 0, 'L no frame showed the menu with an unlocked card (' + flashes + ')');
  await noHorizontalScroll('L Starting Menu');
  await shot('unlock-l-menu-locked');
  const optionsBefore = requests.filter((r) => r.includes('api/multi/woodland/options')).length;
  await evaluate("document.getElementById('woodland-open').click()");
  await sleep(800);
  const lc = await evaluate(`(() => ({ open: document.getElementById('demo1-builder').open, lockCard: !document.getElementById('demo1-locked').hidden,
    body: !document.getElementById('demo1-body').hidden, chip: !document.getElementById('demo1-unlock-chip').hidden,
    focus: document.activeElement && document.activeElement.id, text: document.getElementById('demo1-locked').innerText }))()`);
  ok(lc.open && lc.lockCard && !lc.body && !lc.chip && lc.focus === 'demo1-locked-back', 'L locked builder shows only the lock card, focus on Back: ' + JSON.stringify({ ...lc, text: undefined }));
  ok(/Complete Scenario 1 once/.test(lc.text) && /stays available permanently/.test(lc.text), 'L lock card copy: ' + lc.text.replace(/\s+/g, ' ').slice(0, 160));
  ok(requests.filter((r) => r.includes('api/multi/woodland/options')).length === optionsBefore, 'L no builder request while locked');
  await shot('unlock-l-lock-card');
  await evaluate("document.getElementById('demo1-locked-back').click()");
  await sleep(500);
  ok(await evaluate("!document.getElementById('demo1-builder').open && !document.getElementById('start-menu').hidden"), 'L Back closes the lock card; the Starting Menu stays');

  // ---- U: Scenario 1 completed -> permanent unlock --------------------------------------------------------------------------
  // Five 50-year stages cannot be played in a check like this, so the stored tutorial progress is set to "all five stages
  // complete" (exactly what the runner stores at the end of Stage 5); the page's own runner then writes the unlock record.
  // Every real step id of every Scenario 1 stage is recorded, so the runner's revised-lesson check keeps the stages complete.
  const CURRICULUM = MOD('tutorial/curriculum.js');
  const seeded = await evaluate(`(async () => { const c = ${CURRICULUM}; const ids = c.scenarioOneLessonIds();
    const lessons = Object.fromEntries(ids.map((id) => [id, { completedStepIds: c.lessonById(id).steps.map((s) => s.id), completed: true,
      activeStepId: null, baselines: {}, thenSnapshot: null }]));
    localStorage.setItem('${TUTORIAL_KEY}', JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: null, lessons, simplifyOverride: false }));
    return ids.length; })()`);
  ok(seeded === 5, 'U stored tutorial progress: all ' + seeded + ' Scenario 1 stages complete');
  await boot();
  ok(await waitFor(`localStorage.getItem('${UNLOCK_KEY}') === 'scenario-1-complete'`, 15000), 'U the runner wrote the separate unlock record after Scenario 1 was complete');
  await openMenu();
  let u = await menuState();
  ok(u.locked === 'false' && !u.lockShown && u.guided === 'Replay Scenario 1', 'U card unlocked, Scenario 1 button "Replay": ' + JSON.stringify(u));
  await shot('unlock-u-menu-unlocked');
  await boot();
  await openMenu();
  u = await menuState();
  ok(u.locked === 'false', 'U still unlocked after a reload');
  // Reset Tutorial Progress (Learn tab -> Reset -> confirm).
  await closeMenu();
  await evaluate("(() => { const b = document.querySelector('[data-pane-button=\"learn\"]'); if (b) b.click(); return true; })()");
  await sleep(500);
  const resetShown = await waitFor("Boolean(document.getElementById('tutorial-reset'))", 5000);
  if (resetShown) { await evaluate("document.getElementById('tutorial-reset').click()"); await sleep(300); await evaluate("document.getElementById('tutorial-reset-do').click()"); await sleep(800); }
  const progressAfterReset = await evaluate(`localStorage.getItem('${TUTORIAL_KEY}')`);
  ok(resetShown && (progressAfterReset === null || !/"completed":true/.test(progressAfterReset)), 'U Reset Tutorial Progress cleared the stage records');
  await openMenu();
  u = await menuState();
  ok(u.locked === 'false' && u.guided === 'Start Guided Tutorial' && u.earned === 'scenario-1-complete', 'U after Reset: still unlocked, Scenario 1 back to Start: ' + JSON.stringify(u));
  await boot();
  await openMenu();
  u = await menuState();
  ok(u.locked === 'false', 'U after Reset + reload: still unlocked');
  await closeMenu();

  // ---- F: F-02 running guided tutorial -> Scenario 1 Replica ----------------------------------------------------------------
  await openMenu();
  await evaluate("document.getElementById('start-guided').click()");
  ok(await waitFor("document.querySelector('[data-briefing-begin]')?.getClientRects().length", 5000), 'F Scenario 1 briefing shown');
  await evaluate("document.querySelector('[data-briefing-begin]').click()");
  if (await waitFor("!document.getElementById('woodland-confirm-box').hidden", 4000)) await evaluate("document.getElementById('woodland-confirm-discard').click()");
  ok(await waitFor(`(async () => { const s = (${STORE}).state; return Boolean(s.view && s.scenarioOneWoodland) && document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true'; })()`, 60000),
    'F guided Scenario 1 running on the tutorial woodland (step card on screen)');
  ok(await statusName() === 'Tutorial woodland' && await storedActiveLesson() === '01-reading-releasing', 'F stored running stage: 01-reading-releasing');
  await createFromBuilder('scenario-1-replica', 'F');
  let f = { name: await statusName(), dock: await dockActive(), lesson: await storedActiveLesson(), extend: await extendOffered() };
  ok(f.name === 'Scenario 1 Replica' && !f.dock && f.lesson === null && f.extend, 'F replica created: tutorial paused, free play, Extend Treatment offered: ' + JSON.stringify(f));
  await openMenu();
  u = await menuState();
  // The button follows the kept progress exactly (Start until a Stage 1 step is done, then Continue); the stage records stay.
  const expected = await evaluate(`(async () => { const c = ${CURRICULUM}; const p = JSON.parse(localStorage.getItem('${TUTORIAL_KEY}'));
    return { title: c.scenarioOneButton(p).title, kept: Boolean(p.lessons && p.lessons['01-reading-releasing']) }; })()`);
  ok(u.guided === expected.title && expected.kept && u.guided !== 'Replay Scenario 1',
    'F the Scenario 1 button follows the kept progress: "' + u.guided + '" (stage record kept: ' + expected.kept + ')');
  await noHorizontalScroll('F Starting Menu');
  await closeMenu();
  await shot('replica-f-created');
  await boot();
  f = { name: await statusName(), dock: await dockActive(), lesson: await storedActiveLesson(), extend: await extendOffered() };
  ok(f.name === 'Scenario 1 Replica' && !f.dock && f.extend, 'F after reload: still the free-play replica with Extend Treatment: ' + JSON.stringify(f));
  await noHorizontalScroll('F replica after reload');
  await shot('replica-f-reloaded');
  await commandsKeepReplica('F after reload, commands');
  await shot('replica-f-reloaded-after-commands');
  // Save -> another woodland -> Load.
  await openMenu();
  await evaluate("document.getElementById('saves-open').click()");
  await waitFor("document.getElementById('saves-dialog').open", 5000);
  await evaluate("(() => { const i = document.getElementById('save-slot'); i.value = 'replica-check'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
  await sleep(300);
  await evaluate("document.getElementById('save-do').click()");
  ok(await waitFor("/Saved \"replica-check\"/.test(document.getElementById('saves-status').textContent)", 15000), 'F saved the replica to slot replica-check');
  await evaluate("document.getElementById('saves-dialog').close()");
  await sleep(300);
  await createFromBuilder('mixed-showcase-3', 'F other woodland');
  ok(await statusName() !== 'Scenario 1 Replica', 'F another woodland is open: ' + await statusName());
  await openMenu();
  await evaluate("document.getElementById('saves-open').click()");
  await waitFor("Boolean(document.querySelector('[data-load=\"replica-check\"]'))", 10000);
  await evaluate("document.querySelector('[data-load=\"replica-check\"]').click()");
  await sleep(300);
  await evaluate("document.getElementById('load-do').click()");
  ok(await waitFor("!document.getElementById('saves-dialog').open", 30000), 'F loaded slot replica-check');
  await sleep(2000);
  f = { name: await statusName(), dock: await dockActive(), extend: await extendOffered() };
  ok(f.name === 'Scenario 1 Replica' && !f.dock && f.extend, 'F after Save -> Load: still the free-play replica with Extend Treatment: ' + JSON.stringify(f));
  await shot('replica-f-loaded');
  await commandsKeepReplica('F after Save -> Load, commands');
  await shot('replica-f-loaded-after-commands');
  await boot();
  f = { name: await statusName(), dock: await dockActive(), extend: await extendOffered() };
  ok(f.name === 'Scenario 1 Replica' && !f.dock && f.extend, 'F after Load + reload: still the replica: ' + JSON.stringify(f));
  await noHorizontalScroll('F replica after Load + reload');

  // ---- M: a multi-rack preset ---------------------------------------------------------------------------------------------------
  await createFromBuilder('sitka-plantation-5', 'M');
  const m = await evaluate(`(async () => ({ racks: (${STORE}).state.view ? ((${STORE}).state.standOverview || (${STORE}).state.view).areas.length : 0 }))()`);
  ok(await extendOffered() && m.racks >= 5, 'M 5-Rack Sitka Plantation: Extend Treatment offered on ' + m.racks + ' racks');
  await noHorizontalScroll('M 5-rack woodland');
  await shot('builder-m-sitka-5');

  ok(flashTotal === 0 && !(await evaluate(introOpen)), 'no Starting Menu flash on any of the reloads (' + flashTotal + '), introduction closed');
  ok(consoleErrors.length === 0, 'zero console errors / exceptions / CSP violations' + (consoleErrors.length ? ': ' + consoleErrors.slice(0, 5).join(' || ') : ''));
  ok(httpBad.length === 0, 'zero HTTP 404 / 5xx' + (httpBad.length ? ': ' + httpBad.slice(0, 5).join(' || ') : ''));
  const gl = await evaluate("(() => { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2')); })()");
  log('note: WebGL2 available in this headless profile: ' + gl);
  ws.close();
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  log('FAIL ' + tag + ' harness: ' + (error && error.stack ? error.stack : error));
  exitCode = 1;
} finally {
  if (browser) { browser.kill('SIGTERM'); log('chromium stopped (pid ' + browser.pid + ')'); }
  server.kill('SIGTERM');
  await sleep(500);
  log('server stopped (pid ' + server.pid + ')');
  rmSync(scratch, { recursive: true, force: true });
  log('browser-check ' + tag + ': ' + passed + ' passed, ' + failed + ' failed');
  if (logFile) writeFileSync(logFile, lines.join('\n') + '\n');
  process.exit(exitCode);
}
