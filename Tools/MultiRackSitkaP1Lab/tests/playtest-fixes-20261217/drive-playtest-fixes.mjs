// CCF Management/Launcher playtest fix pass (2026-12-17): rendered checks in headless Chromium over CDP.
// Each viewport gets a fresh sitkap1-ui process (own XDG_DATA_HOME, scratch fixture copy, shared tests/tutorial-flow-fix
// harness) and a fresh browser profile. The 2.5D stand view is drawn with ANGLE SwiftShader so Tab cycling is real.
//
//   I1  title: THE starts over the C of Continuous on the opening title screen.
//   I3  stale Scenario 1 progress with no saved game: the Starting Menu offers Start Guided Tutorial (no phantom Continue,
//       no Restart link) and drops only the Scenario 1 records.
//   I2  no desktop app: both Quit buttons stay hidden.
//   I6  the briefing describes a uniform, even-aged plantation, with no "dark" or "closed canopy".
//   I5  Begin Scenario 1: the opening veil is up before the Starting Menu closes, so the 2D map never flashes.
//   I7  Stand Inspection hidden: no Inspect button, no Stand Inspection rows in the controls card, I does nothing.
//   I9  tutorial card: narrower (276 / 352 px), its height cap ends above the lens bar, compact text; Ctrl+wheel and
//       Ctrl+= are taken from the browser (no page zoom).
//   I10 Skip to Review asks in one short line, no small print, focus on Cancel.
//   I12 Stage 2: after Skip to Review (4 years) Show Crop Candidates steps with Tab; after a click on a competitor tick box,
//       Tab stays in the panel. Returning to the map resumes tree cycling.
//   I13 Stage 2 wave2: the Extend tab is enabled and opens.
//   I4  Restart Scenario 1: confirmation (focus on Cancel), then the briefing, then Stage 1 Step 1 at Year 0.
//   I2  with a stubbed desktop bridge: Quit and Settings → Quit the game are shown; with nothing unsaved (the server's word)
//       Quit posts {type:'ccf-quit-app'} at once.
// Repair round 1 (2026-12-18):
//   B1  desktop app: Begin Scenario 1, return from the opening walk, Skip to Review on Step 1 (Year 4), Menu → Quit asks
//       first (page and server both say unsaved), Cancel posts nothing.
//   B4  same page: Restart Scenario 1 is offered on Step 1 after the skip, and Start Guided Tutorial → Begin opens the
//       opening walk on a fresh Year-0 woodland, never on the Year-4 one.
//   B2  Stage 2: Extend proposes Rack 2 removals from scheduled Rack 1 removals, and after Execute (advance2) the tab stays
//       enabled and proposes from the executed ones, and from executed plus new pending ones (mixed).
//   B3  the tutorial card, with Show me how and Why open, never shares pixels with the 2.5D toolbar (#view25d-tools), an
//       open Overlays card or the lens bar: Stage 1 with Overhead on and Overlays open (Habitat Candidates on) and closed,
//       and Stage 2 with Overlays open and closed.
// Repair round 2 (2026-12-18; pass rules in predicates.mjs, proved by playtest-fixes.test.mjs):
//   F1  desktop app, clean woodland: Quit while the unsaved-work check's reply is held back asks within 16 s (the check
//       times out), and so does a second Quit; after an edit (a Crop Tree) the held replies are released and nothing closes
//       the app or clears the page's unsaved flag; an ordinary Quit then asks.
//   F2  the same page: the edited woodland is saved to a named slot; Restart is offered; Start → Begin builds a fresh,
//       untouched starter (new session, Year 0, plan revision 0) with no question, and the named save stays loadable.
//   F3  (B2 mixed) the preview counts the executed removals plus the new pending one and says it read both.
//   F4  (B4) Begin over the unsaved Year-4 woodland stops at Scenario 1's own question; Cancel keeps the woodland; accepting
//       gives a fresh starter.
// Repair round 3 (2026-12-18):
//   G1  desktop app, clean woodland, each check reply held back and released inside the 5 s timeout: Quit then back to the
//       woodland closes and asks nothing; so does Quit, back, menu opened again; two quick Quit clicks close exactly once.
//   G2  (B4) the second Begin, after Cancel, must ask the same question again before the driver accepts it.
//   Zero console errors, exceptions, CSP violations, 404s or 5xx on every page.
//
// Usage (from Tools/MultiRackSitkaP1Lab, after a Release build of src/Ui/SitkaP1.Ui.csproj):
//   CHROMIUM=<chromium> DOTNET=<dotnet> TMPDIR=<short path> node tests/playtest-fixes-20261217/drive-playtest-fixes.mjs <out-dir> [desktop|repair|round2|round3] [WxH[@scale] ...]
// desktop runs only the I2 desktop-app page; repair only the B1/B4 desktop-app page; round2 only the F1/F2 desktop-app page;
// round3 only the G1 desktop-app page; with none of them, everything. <out-dir> comes first and must be given.
// TMPDIR must be short (Chromium's profile socket path has a length limit).
// Default viewports: 1280x720 1920x1080 1280x720@1.5 (the last is a 150% display: 1920x1080 physical pixels).
import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const { chromium, makeScratch, maskUrl, pageProblems, pause, until, withServer } = await import('../tutorial-flow-fix/harness.mjs');
const { beginCancelBeginAsked, beginOverUnsavedAsked, cancelKeptWoodland, extendMixedOk, freshStarterWalk, quitAbandoned, quitNotStacked, quitStayedSafe } = await import('./predicates.mjs');

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((done, reject) => { socket.addEventListener('open', done, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let sequence = 0;
  const replies = new Map();
  const events = [];
  socket.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id === undefined) { events.push(packet); return; }
    const reply = replies.get(packet.id);
    replies.delete(packet.id);
    if (packet.error) reply.reject(new Error(packet.error.message)); else reply.done(packet.result);
  });
  return { events, close: () => socket.close(), send: (method, params = {}) => new Promise((done, reject) => {
    const id = ++sequence; replies.set(id, { done, reject }); socket.send(JSON.stringify({ id, method, params }));
  }) };
}

async function withPage(scratch, vp, url, work, out, beforeNavigate) {
  const { width, height, scale, tag } = vp;
  const profile = join(scratch, tag + '-profile');
  const browser = spawn(chromium, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-dev-shm-usage',
    '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=' + scale,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--use-gl=angle',
    '--use-angle=' + (process.env.CCF_ANGLE || 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    `--window-size=${width},${height}`, '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const exited = new Promise((done) => browser.once('exit', done));
  let cdp;
  try {
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 20000);
    const tabs = await (await fetch('http://127.0.0.1:' + file.split('\n')[0] + '/json/list')).json();
    cdp = await connect(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    if (beforeNavigate) await beforeNavigate(cdp);
    await cdp.send('Page.navigate', { url });
    const js = async (expression) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const wait = (expression, label = expression, timeout = 25000) => until(() => js('(async () => Boolean(await (' + expression + ')))()'), label, timeout);
    const idle = () => wait("!document.documentElement.classList.contains('busy')", 'UI idle', 30000);
    const press = async (point, modifiers = 0) => {
      const base = { ...point, button: 'left', clickCount: 1, pointerType: 'mouse', modifiers };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
      await pause(160);
    };
    const pointOf = (selectorExpr) => js(`(() => {
      const node = ${selectorExpr};
      if (!node || node.disabled || !node.checkVisibility({ visibilityProperty: true })) return null;
      node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y);
      // A click must land on the control itself, not on something drawn over it.
      if (!hit || !(hit === node || node.contains(hit))) { window.__covered = hit ? (hit.id || hit.className || hit.localName) + ' in #' + (hit.closest('[id]')?.id || '?') : 'nothing'; return null; }
      return { x, y };
    })()`);
    const clickNode = async (selectorExpr, label, { skipIdle = false } = {}) => {
      if (!skipIdle) await idle();
      const point = await until(() => pointOf(selectorExpr), label + ' visible and usable', 20000)
        .catch(async (error) => { throw new Error(error.message + ' (covered by ' + await js('window.__covered || null') + ')'); });
      await press(point);
    };
    const click = (selector, options) => clickNode(`document.querySelector(${JSON.stringify(selector)})`, selector, options);
    const key = async (keyName, { code, vk, modifiers = 0, text } = {}) => {
      const base = { key: keyName, code: code || keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers };
      await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await pause(160);
    };
    const shot = async (name) => {
      await pause(250);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(join(out, tag + '-' + name + '.png'), Buffer.from(image.data, 'base64'));
    };
    return await work({ cdp, js, wait, idle, press, click, clickNode, key, shot, problems: () => pageProblems(cdp.events) });
  } finally {
    if (cdp) {
      await writeFile(join(out, tag + '-events.json'), maskUrl(JSON.stringify(pageProblems(cdp.events), null, 2)) + '\n').catch(() => {});
      cdp.close();
    }
    browser.kill('SIGTERM');
    await Promise.race([exited, pause(8000)]);
    if (browser.exitCode === null) browser.kill('SIGKILL');
  }
}

const args = process.argv.slice(2);
const output = resolve(args[0] || '.');
const sizes = args.filter((a) => /^\d+x\d+(@[\d.]+)?$/.test(a));
// desktop: only the Quit checks with the stand-in bridge (a fresh page, fast); repair: only the B1/B4 desktop page; the full
// journey otherwise.
const desktopOnly = args.includes('desktop');
const repairOnly = args.includes('repair');
const round2Only = args.includes('round2');
const round3Only = args.includes('round3');
const viewports = (sizes.length ? sizes : ['1280x720', '1920x1080', '1280x720@1.5']).map((v) => {
  const [size, scale] = v.split('@');
  const [width, height] = size.split('x').map(Number);
  return { width, height, scale: Number(scale || 1), tag: v.replace('@', '-at-') };
});
const S = (value) => JSON.stringify(value);
const lines = [];
let current = null;
const totals = { pass: 0, fail: 0 };
const log = (line) => { console.log(line); lines.push(line); };
function check(gate, ok, label, detail) {
  totals[ok ? 'pass' : 'fail'] += 1;
  log(`${ok ? 'PASS' : 'FAIL'} [${current}] ${gate} ${label}${detail === undefined ? '' : ' | ' + S(detail).slice(0, 600)}`);
  return ok;
}
const info = (label, data) => log(`INFO [${current}] ${label}: ${S(data).slice(0, 800)}`);

const STORE = "import(new URL('multi/store.js', location.href))";
const S1_IDS = ['01-reading-releasing', 's1-02-second-thinning', '02-bringing-on-next-generation', 's1-04-expanding-light', 's1-05-fifty-year-woodland'];
const lesson = (done, completed = false) => ({ completedStepIds: done, completed, activeStepId: null, baselines: {}, thenSnapshot: null });
// Stage 1 finished and Stage 2 under way, left over from an earlier session; the controls lesson is not Scenario 1 and stays.
const STALE_PROGRESS = { schemaVersion: 1, opening: 'guided', activeLessonId: 's1-02-second-thinning', simplifyOverride: false,
  lessons: { '01-reading-releasing': lesson(['camera'], true), 's1-02-second-thinning': lesson(['review']), controls: lesson(['pan']) } };

async function introThrough(p) {
  // The painted introduction: Next on each page, then Begin. Returns the title alignment measured on the first page.
  await p.wait("document.getElementById('intro-screen')?.open", 'intro open', 30000);
  await pause(600);
  const title = await p.js(`(() => {
    const first = (sel) => { const n = document.querySelector('#intro-screen ' + sel); const t = n && [...n.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim());
      if (!t) return null; const r = document.createRange(); const i = t.textContent.search(/\\S/); r.setStart(t, i); r.setEnd(t, i + 1); const b = r.getBoundingClientRect(); return { left: b.left, top: b.top }; };
    return { the: first('.t-kick'), c: first('.t-continuous'), vw: innerWidth };
  })()`);
  for (let guard = 0; guard < 8; guard++) {
    const open = await p.js("document.getElementById('intro-screen')?.open === true");
    if (!open) break;
    await p.clickNode(`[...document.querySelectorAll('#intro-screen [data-intro-page]')].find((n) => !n.hidden)?.querySelector('[data-intro-begin], [data-intro-next]')`, 'intro button', { skipIdle: true });
    await pause(500);
  }
  await p.wait("document.getElementById('intro-screen')?.open !== true && !document.getElementById('start-menu').hidden", 'Starting Menu after the intro', 30000);
  return title;
}

async function beginScenarioOne(p) {
  // Records, at the moment the Starting Menu closes, whether the opening veil was already up (item 5: no 2D flash).
  await p.js(`(() => { window.__veil = { seen: false, menuClosedUnderVeil: null };
    const veil = document.getElementById('opening-veil'), menu = document.getElementById('start-menu');
    new MutationObserver(() => { if (!veil.hidden) window.__veil.seen = true; }).observe(veil, { attributes: true });
    new MutationObserver(() => { if (menu.hidden && window.__veil.menuClosedUnderVeil === null) window.__veil.menuClosedUnderVeil = !veil.hidden; })
      .observe(menu, { attributes: true }); })()`);
  await p.clickNode("document.querySelector('#intro-screen [data-briefing-begin]')", 'Begin Scenario 1', { skipIdle: true });
  await p.wait("document.querySelector('#learn-step [data-tutorial-step-id]') && document.getElementById('opening-veil').hidden", 'Stage 1 card, veil down', 60000);
  await p.idle();
  return p.js('window.__veil');
}

// Headless Chromium draws the 2.5D stand with ANGLE SwiftShader on the CPU. On a busy machine a frame of the Year-4 stand
// can take several seconds, so requestAnimationFrame callbacks (the tutorial's queued redraw, runner.js queueRender) can
// starve for longer than a check waits. When a queued frame has not run within 3 s, the driver runs the page's own
// renderAll once, as that frame would. It never changes woodland or tutorial state itself.
async function settleRender(p) {
  const frame = await p.js(`Promise.race([new Promise((r) => requestAnimationFrame(() => r('frame'))), new Promise((r) => setTimeout(() => r('starved'), 3000))])`);
  if (frame === 'starved') {
    info('animation frames starved (software WebGL); ran the queued renderAll once', true);
    await p.js(`${STORE}.then((s) => { s.hooks.renderAll(); return true; })`);
  }
  await p.idle();
}

// Clicks one living tree on the 2.5D stand canvas (the stand renderer's own projection and hit test) and waits for it.
async function selectOnCanvas(p, treeId) {
  const pt = await until(() => p.js(`(async () => {
    const d = (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics();
    const st = await ${STORE};
    const area = st.areaOfTree(${S(treeId)});
    const canvas = document.querySelector('#view25d-host canvas');
    const tree = area && st.treeIn(area.areaId, ${S(treeId)});
    if (!d || !canvas || !tree) return null;
    for (const fraction of [0.75, 0.62, 0.86, 0.5, 0.92]) {
      const at = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
      if (!at) continue;
      for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        const x = at.clientX + dx, y = at.clientY + dy;
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = d.hitTestClientPoint(x, y);
        if (hit && hit.hitKind === 'tree' && hit.treeId === ${S(treeId)}) return { x, y };
      }
    }
    return null; })()`), 'tree ' + treeId + ' on the canvas', 20000);
  await p.press(pt);
  await p.wait(`${STORE}.then((s) => s.selectedId() === ${S(treeId)})`, 'tree ' + treeId + ' selected', 20000);
  await p.idle();
}

async function selected(p) { return p.js(`${STORE}.then((s) => s.selectedId())`); }
async function realTab(p) { await p.key('Tab', { code: 'Tab', vk: 9 }); await p.idle(); await pause(500); }

// I2 in the desktop app: a second, fresh page on the same server with a stand-in for the WebView2 bridge installed before any
// page script runs (a reload of the first page is too slow under software WebGL). The stand-in only records messages.
async function desktopQuit(scratch, vp, url) {
  const tag = vp.tag + '-desktop';
  await withPage(scratch, { ...vp, tag }, url, async (p) => {
    await introThrough(p);
    check('I2', await p.js("document.getElementById('start-quit').checkVisibility()"), 'desktop app: the Starting Menu shows Quit');
    await p.click('#start-settings');
    check('I2', await p.js("document.getElementById('start-settings-quit').checkVisibility()"), 'desktop app: Settings shows Quit the game');
    await p.clickNode("document.querySelector('#start-settings-panel [data-start-back], #start-settings-back, #start-menu .start-back')", 'Settings back');
    const unsaved = await p.js(`${STORE}.then((s) => s.state.hasUnsavedProgress === true)`);
    info('I2 unsaved work before Quit', unsaved);
    await p.click('#start-quit');
    if (unsaved) {
      await p.wait("document.getElementById('app-confirm-dialog').open", 'quit confirmation');
      check('I2', await p.js("document.activeElement.id === 'app-confirm-cancel'"), 'unsaved work: Quit asks first, on Cancel');
      await p.click('#app-confirm-cancel', { skipIdle: true });
      await pause(300);
      check('I2', await p.js("!window.__posted.some((m) => m && m.type === 'ccf-quit-app')"), 'Cancel posts nothing');
      await p.click('#start-quit');
      await p.wait("document.getElementById('app-confirm-dialog').open", 'quit confirmation again');
      await p.click('#app-confirm-do', { skipIdle: true });
    }
    await pause(300);
    const posted = await p.js("window.__posted.filter((m) => m && m.type === 'ccf-quit-app')");
    check('I2', S(posted) === S([{ type: 'ccf-quit-app' }]), 'Quit posts exactly {type:"ccf-quit-app"} to the desktop app', posted);
    const problems = p.problems();
    check('PAGE', problems.length === 0, 'desktop page: no console errors, exceptions, CSP violations, 404s or 5xx', problems);
  }, output, desktopBridge);
}

// A stand-in for the WebView2 bridge, installed before any page script runs. It only records what the page posts.
async function desktopBridge(cdp) {
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__posted = []; window.chrome = window.chrome || {};
    window.chrome.webview = { postMessage: (m) => window.__posted.push(m), addEventListener() {}, removeEventListener() {} };` });
}

// The opening walk in the desktop app: with no Unity behind the stand-in bridge it stays "opening", so Cancel stands in for
// the return from 3D. Returns the woodland the walk was opened on.
async function openingWalkThenReturn(p) {
  await p.wait("document.getElementById('walk-dialog').open", 'opening walk dialog', 60000);
  const walked = await p.js(`${STORE}.then((s) => ({ sessionId: s.state.view.sessionId, year: s.state.view.source.ecologicalYear,
    plan: s.state.view.planStateRevision, title: document.getElementById('walk-title').textContent }))`);
  await p.click('#walk-cancel', { skipIdle: true });
  await p.wait("!document.getElementById('walk-dialog').open && document.getElementById('opening-veil').hidden && document.querySelector('#learn-step [data-tutorial-step-id]')",
    'back from the opening walk, Stage 1 card', 60000);
  await p.idle();
  return walked;
}

// B1 + B4 on a fresh desktop-app page (fresh browser profile, so Scenario 1 starts from the beginning).
async function repairDesktop(scratch, vp, url) {
  const tag = vp.tag + '-repair';
  await withPage(scratch, { ...vp, tag }, url, async (p) => {
    await introThrough(p);
    await p.click('#start-guided');
    await p.wait("document.querySelector('#intro-screen [data-briefing-begin]')?.checkVisibility()", 'briefing', 15000);
    await p.clickNode("document.querySelector('#intro-screen [data-briefing-begin]')", 'Begin Scenario 1', { skipIdle: true });
    const first = await openingWalkThenReturn(p);
    info('B4 first opening walk', first);
    // Skip to Review straight from Stage 1 Step 1, without pressing Continue.
    await p.click('#advance-more');
    await p.click('#skip-review');
    await p.wait("document.getElementById('skip-dialog').open", 'skip dialog');
    await p.click('#skip-confirm', { skipIdle: true });
    await p.wait(`${STORE}.then((s) => s.state.view.source.ecologicalYear === 4)`, 'Year 4', 90000);
    await p.idle();
    const skipped = await p.js(`${STORE}.then(async (s) => {
      const options = await (await fetch('api/multi/woodland/options', { cache: 'no-store', credentials: 'omit' })).json();
      return { page: s.state.hasUnsavedProgress, server: options.current.hasUnsavedProgress, sessionId: s.state.view.sessionId,
        step: document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null,
        lesson: document.getElementById('tutorial-dock-lessons').textContent };
    })`);
    check('B1', skipped.server === true && skipped.page === true, 'after Skip to Review the page agrees with the server: unsaved work', skipped);
    await p.click('#menu-open');
    await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu');
    const menu = await p.js("({ restart: document.getElementById('start-restart').checkVisibility(), guided: document.getElementById('start-guided-title').textContent })");
    check('B4', menu.restart, 'Restart Scenario 1 is offered on Stage 1 Step 1 after the skip (no step completed)', { ...menu, lesson: skipped.lesson });
    await p.click('#start-quit');
    const quitAnswer = await until(() => p.js("document.getElementById('app-confirm-dialog').open ? 'asked' : window.__posted.some((m) => m && m.type === 'ccf-quit-app') ? 'posted' : null"),
      'Quit answer', 15000).catch(() => 'nothing');
    check('B1', quitAnswer === 'asked', 'Year 4 after a skip: Quit asks before closing', quitAnswer);
    if (quitAnswer === 'asked') {
      const ask = await p.js("({ focus: document.activeElement.id, title: document.getElementById('app-confirm-title').textContent, text: document.getElementById('app-confirm-text').textContent })");
      check('B1', ask.focus === 'app-confirm-cancel' && /not saved/.test(ask.text), 'the question names the unsaved changes and opens on Keep playing', ask);
      await p.click('#app-confirm-cancel', { skipIdle: true });
      await pause(300);
    }
    check('B1', await p.js("!window.__posted.some((m) => m && m.type === 'ccf-quit-app')"), 'Keep playing posts nothing to the desktop app');
    // B4 / F4: Start Guided Tutorial → Begin over the unsaved Year-4 woodland must stop at Scenario 1's own question. Cancel
    // keeps the woodland; accepting gives the opening walk on a fresh Year-0 starter.
    const before4 = { sessionId: skipped.sessionId, year: 4, walks: await walkCount(p) };
    const next = await beginFromMenu(p, 'Begin over the Year-4 woodland');
    check('B4', beginOverUnsavedAsked(next), 'Begin over unsaved Year-4 progress asks first, in Scenario 1\'s words', { next, question: await confirmText(p) });
    if (next === 'discard') {
      await p.click('#app-confirm-cancel', { skipIdle: true });
      await pause(1500);
      await p.idle();
      const kept = await p.js(`${STORE}.then((s) => ({ sessionId: s.state.view.sessionId, year: s.state.view.source.ecologicalYear, unsaved: s.state.hasUnsavedProgress,
        walks: window.__posted.filter((m) => m && m.type === 'ccf-walk-rack-3d').length, walkOpen: document.getElementById('walk-dialog').open,
        menu: !document.getElementById('start-menu').hidden }))`);
      check('B4', cancelKeptWoodland(before4, kept) && kept.menu, 'Cancel keeps the Year-4 woodland, its session and the Starting Menu; no walk opens', { before4, kept });
      const again = await beginFromMenu(p, 'Begin again, accepting');
      // Repair round 3 (G2): the second Begin must ask again before anything is accepted; a walk here is a silent discard.
      check('B4', beginCancelBeginAsked(next, again), 'after Cancel, the second Begin asks the same Scenario 1 question again', { next, again, question: await confirmText(p) });
      if (again === 'discard') await p.click('#app-confirm-do', { skipIdle: true });
    } else if (next === 'generic') {
      await p.click('#woodland-confirm-discard', { skipIdle: true });
    }
    const second = await openingWalkThenReturn(p);
    check('B4', freshStarterWalk(before4, second), 'accepted: the opening walk is on a fresh, untouched Year-0 starter, not the Year-4 one', { second, before4 });
    const walks = await p.js("window.__posted.filter((m) => m && m.type === 'ccf-walk-rack-3d').map((m) => m.walkKind)");
    const end = await p.js(`${STORE}.then((s) => ({ year: s.state.view.source.ecologicalYear, lesson: document.getElementById('tutorial-dock-lessons').textContent }))`);
    check('B4', S(walks) === S(['intro', 'intro']) && end.year === 0 && /Stage 1 · Step 1/.test(end.lesson), 'two opening walks in all; Stage 1 Step 1 at Year 0', { walks, end });
    const problems = p.problems();
    check('PAGE', problems.length === 0, 'repair page: no console errors, exceptions, CSP violations, 404s or 5xx', problems);
  }, output, desktopBridge);
}

// Start Guided Tutorial → briefing → Begin, from the open Starting Menu. Returns what Begin led to: 'walk' (the opening walk
// opened at once), 'discard' (Scenario 1's own "Restart Scenario 1? … unsaved progress (Year N)" question) or 'generic'
// (the New Woodland discard question).
async function beginFromMenu(p, label) {
  if (await p.js("document.getElementById('start-menu').hidden")) {
    await p.click('#menu-open');
    await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu (' + label + ')');
  }
  await p.click('#start-guided');
  await p.wait("document.querySelector('#intro-screen [data-briefing-begin]')?.checkVisibility()", 'briefing (' + label + ')', 15000);
  await p.clickNode("document.querySelector('#intro-screen [data-briefing-begin]')", label, { skipIdle: true });
  return until(() => p.js(`document.getElementById('walk-dialog').open ? 'walk'
    : document.getElementById('app-confirm-dialog').open && /^Restart Scenario 1\\?$/.test(document.getElementById('app-confirm-title').textContent)
      && /^Your unsaved progress \\(Year \\d+\\) will be lost\\.$/.test(document.getElementById('app-confirm-text').textContent) ? 'discard'
    : document.getElementById('woodland-dialog').open && document.getElementById('woodland-confirm-discard')?.checkVisibility() ? 'generic' : null`),
  label + ': walk or a question', 60000);
}
const walkCount = (p) => p.js("window.__posted.filter((m) => m && m.type === 'ccf-walk-rack-3d').length");
const confirmText = (p) => p.js("document.getElementById('app-confirm-dialog').open ? { title: document.getElementById('app-confirm-title').textContent, text: document.getElementById('app-confirm-text').textContent, focus: document.activeElement.id } : null");
const woodlandNow = (p) => p.js(`${STORE}.then(async (s) => {
  const options = await (await fetch('api/multi/woodland/options', { cache: 'no-store', credentials: 'omit' })).json();
  return { sessionId: s.state.view.sessionId, year: s.state.view.source.ecologicalYear, plan: s.state.view.planStateRevision,
    page: s.state.hasUnsavedProgress === true, server: options.current.hasUnsavedProgress,
    quitPosts: window.__posted.filter((m) => m && m.type === 'ccf-quit-app').length };
})`);
// Waits up to `ms` for the shared question dialog; returns its title and text, or null.
const askedWithin = (p, ms) => until(() => confirmText(p), 'a question', ms).catch(() => null);

// Repair round 3 (G1) on a fresh desktop-app page with a clean Scenario 1 woodland. Each Quit's check reply is held back,
// the player leaves the Starting Menu (and, in the second case, comes back), and the reply is released well inside the 5 s
// timeout. Nothing may close or ask. Then two quick Quit clicks with both replies released: at most one close.
async function round3Desktop(scratch, vp, url) {
  const tag = vp.tag + '-round3';
  await withPage(scratch, { ...vp, tag }, url, async (p) => {
    await introThrough(p);
    const first = await beginFromMenu(p, 'first Begin (G1)');
    if (first !== 'walk') throw new Error('round3: the first Begin did not open the walk: ' + first);
    await openingWalkThenReturn(p);
    const clean = await woodlandNow(p);
    check('G1', clean.page === false && clean.server === false && clean.quitPosts === 0, 'a clean Scenario 1 woodland to quit from', clean);
    const held = [];
    const released = [];
    const watcher = setInterval(() => {
      for (const e of p.cdp.events) if (e.method === 'Fetch.requestPaused' && !e.__seen) { e.__seen = true; held.push(e.params.requestId); }
    }, 25);
    const release = async () => {
      let count = 0;
      for (const id of held.splice(0)) {
        released.push(id);
        const ok = await p.cdp.send('Fetch.continueResponse', { requestId: id }).then(() => true,
          () => p.cdp.send('Fetch.continueRequest', { requestId: id }).then(() => true, () => false));
        if (ok) count += 1;
      }
      return count;
    };
    // While replies are held, read only the page itself: any options fetch from the driver would be held too and never
    // return. Quit's own request is the one held after the click (the menu may make requests of its own when it opens).
    const clickQuit = async () => {
      const seen = held.length + released.length;
      await p.js("document.getElementById('start-quit').click()");
      await until(() => held.length + released.length > seen || null, 'held Quit check reply', 3000);
    };
    // Each case counts only the closes posted since it began.
    let postsBefore = 0;
    const outcome = async () => {
      const now = await p.js("({ posts: window.__posted.filter((m) => m && m.type === 'ccf-quit-app').length, dialog: document.getElementById('app-confirm-dialog').open })");
      const result = { quitPosts: now.posts - postsBefore, dialog: now.dialog };
      postsBefore = now.posts;
      return result;
    };
    const openMenu = async (label) => {
      await p.js("document.getElementById('menu-open').click()");
      await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu (' + label + ')');
    };
    await p.cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/multi/woodland/options*', requestStage: 'Response' }] });
    try {
      // Case 1: Quit, back to the woodland, release.
      await openMenu('G1 close');
      await clickQuit();
      const t0 = Date.now();
      await p.js("document.getElementById('start-resume').click()");
      await p.wait("document.getElementById('start-menu').hidden", 'back to the woodland (G1)');
      await pause(360);
      const released1 = await release();
      const ms1 = Date.now() - t0;
      await pause(1500);
      const after1 = await outcome();
      check('G1', quitAbandoned(after1) && ms1 < 4000, 'Quit, then back to the woodland, then the clean reply arrives: nothing closes, nothing asks', { after1, released1, ms1 });
      // Case 2: Quit, back to the woodland, open the menu again, release.
      await openMenu('G1 close-reopen');
      await clickQuit();
      const t1 = Date.now();
      await p.js("document.getElementById('start-resume').click()");
      await p.wait("document.getElementById('start-menu').hidden", 'back to the woodland (G1 reopen)');
      await openMenu('G1 reopened');
      const released2 = await release();
      const ms2 = Date.now() - t1;
      await pause(1500);
      const after2 = await outcome();
      check('G1', quitAbandoned(after2) && ms2 < 4000, 'Quit, back to the woodland, menu opened again, then the reply arrives: nothing closes, nothing asks', { after2, released2, ms2 });
      // Case 3: two quick Quit clicks while both replies are held, then release both. The older check must not add a close.
      await clickQuit();
      await clickQuit();
      const released3 = await release();
      await pause(1500);
      const after3 = await outcome();
      check('G1', quitNotStacked(after3) && after3.quitPosts === 1, 'two quick Quit clicks, both replies released: exactly one close, from the newer click', { after3, released3 });
    } finally {
      clearInterval(watcher);
      await release().catch(() => 0);
      await p.cdp.send('Fetch.disable').catch(() => {});
    }
    const problems = p.problems();
    check('PAGE', problems.length === 0, 'round 3 page: no console errors, exceptions, CSP violations, 404s or 5xx', problems);
  }, output, desktopBridge);
}

// F1 + F2 on a fresh desktop-app page.
async function round2Desktop(scratch, vp, url) {
  const tag = vp.tag + '-round2';
  await withPage(scratch, { ...vp, tag }, url, async (p) => {
    await introThrough(p);
    const first = await beginFromMenu(p, 'first Begin');
    check('F2', first === 'walk', 'a first Begin goes straight to the opening walk, with no question', first);
    const s0 = await openingWalkThenReturn(p);
    // ---- F1: hold every unsaved-work check reply until the end ----------------------------------------------------------
    const held = [];
    const watcher = setInterval(() => {
      for (const e of p.cdp.events) if (e.method === 'Fetch.requestPaused' && !e.__seen) { e.__seen = true; held.push(e.params.requestId); }
    }, 100);
    // Response stage: the server answers at once (the woodland is clean), and that answer is held back from the page.
    await p.cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/multi/woodland/options*', requestStage: 'Response' }] });
    try {
      await p.click('#menu-open');
      await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu (F1)');
      await p.click('#start-quit');
      const ask1 = await askedWithin(p, 16000);
      check('F1', Boolean(ask1) && /could not check/.test(ask1.text) && ask1.focus === 'app-confirm-cancel', 'Quit with the check reply held back: asks within 16 s (the check times out), on Keep playing', { ask1, held: held.length });
      if (ask1) await p.click('#app-confirm-cancel', { skipIdle: true });
      await p.click('#start-quit');
      const ask2 = await askedWithin(p, 16000);
      check('F1', Boolean(ask2), 'a second Quit with its reply held back asks too', { ask2, held: held.length });
      if (ask2) await p.click('#app-confirm-cancel', { skipIdle: true });
    } finally { /* the held replies are released below, after the edit */ }
    // Back to the woodland; mark a Crop Tree so the woodland now has unsaved work.
    await p.click('#start-resume');
    await p.wait("document.getElementById('start-menu').hidden", 'back to the woodland');
    await p.click('#overlays-toggle');
    await p.click('#cand-crop-toggle');
    await p.wait(`${STORE}.then((s) => s.state.candidateFilter.crop)`, 'crop candidates on (F1)');
    await realTab(p);
    await p.click('#crop-button');
    await p.wait(`${STORE}.then((s) => s.state.hasUnsavedProgress === true && s.state.view.planStateRevision > 0)`, 'Crop Tree marked (F1)', 60000);
    if (!(await p.js("document.getElementById('overlays-panel').hidden"))) await p.click('#overlays-toggle');
    // Release the held replies (they describe the clean woodland), then stop holding.
    let released = 0;
    for (const id of held) {
      const ok = await p.cdp.send('Fetch.continueResponse', { requestId: id }).then(() => true,
        () => p.cdp.send('Fetch.continueRequest', { requestId: id }).then(() => true, () => false));
      if (ok) released += 1;
    }
    info('F1 held replies / released (a reply the page already gave up on cannot be released)', { held: held.length, released });
    await p.cdp.send('Fetch.disable');
    clearInterval(watcher);
    await pause(3000);
    const afterRelease = await woodlandNow(p);
    check('F1', quitStayedSafe(afterRelease) && !(await p.js("document.getElementById('app-confirm-dialog').open")),
      'after an edit, the released old replies close nothing and leave the page and server both saying unsaved', { afterRelease, held: held.length });
    await p.click('#menu-open');
    await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu (F1 end)');
    await p.click('#start-quit');
    const ask3 = await askedWithin(p, 16000);
    check('F1', Boolean(ask3) && /not saved/.test(ask3.text), 'an ordinary Quit with unsaved work asks', ask3);
    if (ask3) await p.click('#app-confirm-cancel', { skipIdle: true });
    check('F1', (await woodlandNow(p)).quitPosts === 0, 'Keep playing: still nothing posted to close the app');
    // ---- F2: save the edited Year-0 woodland under a name, then Begin again ---------------------------------------------
    await p.click('#saves-open');
    await p.wait("document.getElementById('saves-dialog').open", 'saved games');
    await p.click('#save-slot', { skipIdle: true });
    await p.cdp.send('Input.insertText', { text: 'f2-edited' });
    await p.click('#save-do', { skipIdle: true });
    await p.wait("/Saved .f2-edited./.test(document.getElementById('saves-status').textContent)", 'saved f2-edited', 30000);
    await p.click('#saves-close', { skipIdle: true });
    const edited = await woodlandNow(p);
    info('F2 edited and saved', edited);
    check('F2', edited.sessionId === s0.sessionId && edited.year === 0 && edited.plan > 0 && edited.page === false && edited.server === false,
      'the edited Year-0 woodland is saved: nothing unsaved, plan revision above 0', edited);
    if (!(await p.js("document.getElementById('start-menu').hidden"))) await p.click('#start-resume');
    await p.click('#menu-open');
    await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu (F2)');
    check('F2', await p.js("document.getElementById('start-restart').checkVisibility()"), 'Restart Scenario 1 is offered for the edited, saved Year-0 woodland');
    const next = await beginFromMenu(p, 'Begin over the edited, saved woodland');
    check('F2', next === 'walk', 'nothing unsaved, so Begin asks nothing', next);
    if (next === 'discard') await p.click('#app-confirm-do', { skipIdle: true });
    if (next === 'generic') await p.click('#woodland-confirm-discard', { skipIdle: true });
    await p.wait("document.getElementById('walk-dialog').open", 'opening walk (F2)', 60000);
    const walked = await woodlandNow(p);
    check('F2', freshStarterWalk(edited, walked), 'Begin builds a fresh, untouched starter (new session, Year 0, plan revision 0) for the opening walk', { edited, walked });
    await openingWalkThenReturn(p);
    const saves = await p.js("fetch('api/multi/saves', { cache: 'no-store', credentials: 'omit' }).then((r) => r.json()).then((j) => j.slots.filter((x) => x.slot === 'f2-edited').map((x) => ({ canLoad: x.canLoad, year: x.ecologicalYear })))");
    check('F2', S(saves) === S([{ canLoad: true, year: 0 }]), 'the named save is still there and loadable', saves);
    const problems = p.problems();
    check('PAGE', problems.length === 0, 'round 2 page: no console errors, exceptions, CSP violations, 404s or 5xx', problems);
  }, output, desktopBridge);
}

// B3: the tutorial card must not share pixels with the 2.5D toolbar, an open foot card (Overlays, Map Key) or the lens bar.
async function cardClear(p, where) {
  const m = await p.js(`(() => {
    const box = (n) => { if (!n || !n.checkVisibility()) return null; const b = n.getBoundingClientRect(); return b.width && b.height ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
    const dock = box(document.querySelector('.ov-left > .tutorial-dock'));
    const others = { tools: box(document.getElementById('view25d-tools')), lens: box(document.querySelector('.lens-dock')) };
    for (const pop of document.querySelectorAll('.ov-foot-pops > .ov-pop')) { const b = box(pop); if (b) others[pop.id] = b; }
    const hit = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    return { dock, others, overlaps: Object.keys(others).filter((k) => hit(dock, others[k])) };
  })()`);
  check('B3', Boolean(m.dock && m.others.tools) && m.overlaps.length === 0, where + ': the tutorial card clears the 2.5D toolbar, open foot cards and the lens bar', m);
  return m;
}
async function openCardExtras(p) {
  // Show me how and Why does this matter? make the card as long as the step allows.
  if (await p.js("document.getElementById('tutorial-show-how')?.getAttribute('aria-expanded') === 'false'")) await p.click('#tutorial-show-how');
  await p.js("document.querySelectorAll('#learn-step details.tutorial-why').forEach((d) => { d.open = true; })");
  await pause(300);
}

async function run(scratch, vp) {
  current = vp.tag;
  await withServer(scratch, vp.tag, async (url) => {
    const only = desktopOnly || repairOnly || round2Only || round3Only;
    if (!only) await mainJourney(scratch, vp, url);
    if (!only || desktopOnly) await desktopQuit(scratch, vp, url);
    if (!only || repairOnly) await repairDesktop(scratch, vp, url);
    if (!only || round2Only) await round2Desktop(scratch, vp, url);
    if (!only || round3Only) await round3Desktop(scratch, vp, url);
  }, (ok, label, detail) => check('SERVER', ok, label, detail));
}

async function mainJourney(scratch, vp, url) {
  await withPage(scratch, vp, url, async (p) => {
    // ---- I3 + I1 + I2(browser) -------------------------------------------------------------------------------------------
    const title = await introThrough(p);
    info('I1 first-glyph boxes (THE, C)', title);
    // The lockup is sized in container units, so the allowance is too: half of 1% of the width (6.4 px at 1280).
    check('I1', title.the && title.c && Math.abs(title.the.left - title.c.left) <= title.vw * 0.005 && title.the.top < title.c.top,
      'THE starts over the C of Continuous (within 0.5% of the width)', title);
    const menu = await p.js(`(() => { let stored = null; try { stored = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); } catch {}
      const vis = (id) => { const n = document.getElementById(id); return Boolean(n && !n.hidden && n.checkVisibility()); };
      return { guided: document.getElementById('start-guided').textContent.replace(/\\s+/g, ' ').trim(), restart: vis('start-restart'),
        quit: vis('start-quit'), lessons: Object.keys(stored?.lessons || {}) }; })()`);
    check('I3', /^Start Guided Tutorial/.test(menu.guided) && !/Continue/.test(menu.guided), 'stale progress, no save: Start Guided Tutorial, no Continue', menu.guided);
    check('I3', !menu.restart, 'no Restart Scenario 1 link without a Scenario 1 woodland');
    check('I3', S1_IDS.every((id) => !menu.lessons.includes(id)) && menu.lessons.includes('controls'), 'only the Scenario 1 records were dropped', menu.lessons);
    check('I2', !menu.quit, 'plain browser: the Starting Menu Quit button stays hidden');
    await p.click('#start-settings');
    check('I2', !(await p.js("document.getElementById('start-settings-quit').checkVisibility()")), 'plain browser: Settings Quit the game stays hidden');
    await p.clickNode("document.querySelector('#start-settings-panel [data-start-back], #start-settings-back, #start-menu .start-back')", 'Settings back');

    // ---- I6 + I5 -----------------------------------------------------------------------------------------------------------
    await p.click('#start-guided');
    await p.wait("document.querySelector('#intro-screen [data-briefing-begin]')?.checkVisibility()", 'briefing', 15000);
    const briefing = await p.js("[...document.querySelectorAll('#intro-screen [data-intro-page]')].find((n) => !n.hidden)?.innerText || ''");
    check('I6', /uniform, even-aged Sitka spruce plantation whose trees compete for space and light/.test(briefing) && !/\bdark\b|closed canopy/i.test(briefing),
      'briefing: uniform, even-aged plantation; no "dark" or "closed canopy"');
    const veil = await beginScenarioOne(p);
    check('I5', veil.seen && veil.menuClosedUnderVeil === true, 'the opening veil was up before the Starting Menu closed (no 2D map flash)', veil);
    const s1 = await p.js(`${STORE}.then((s) => ({ year: s.state.view.source.ecologicalYear, lesson: document.getElementById('tutorial-dock-lessons').textContent }))`);
    check('I5', s1.year === 0 && /Stage 1 · Step 1/.test(s1.lesson), 'Stage 1 Step 1 at Year 0', s1);

    // ---- I7 ----------------------------------------------------------------------------------------------------------------
    const shortcuts = await p.js(`${STORE}.then((s) => ({ flag: s.STAND_INSPECTION_ENABLED, rows: s.SHORTCUTS.filter(([k, t]) => /Stand Inspection/.test(k + t) || k === 'I' || k === 'Middle-click').length }))`);
    check('I7', shortcuts.flag === false && shortcuts.rows === 0, 'controls card has no Stand Inspection rows; flag off', shortcuts);
    check('I7', await p.js("document.getElementById('overlay-inspect-section').hidden && document.getElementById('inspect-contrast-range').closest('.start-setting').hidden"),
      'Overlays and Settings hide the Stand Inspection controls');

    // ---- I9 ----------------------------------------------------------------------------------------------------------------
    const layout = await p.js(`(() => {
      const r = (s) => { const n = document.querySelector(s); if (!n || !n.getClientRects().length) return null; const b = n.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      const dock = document.querySelector('.ov-left > .tutorial-dock');
      return { vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, dock: r('.ov-left > .tutorial-dock'), lens: r('.lens-dock'), zoom: r('.zoom-stack'),
        maxH: parseFloat(getComputedStyle(dock).maxHeight), prompt: parseFloat(getComputedStyle(document.querySelector('#learn-step .tutorial-step-prompt')).fontSize),
        note: parseFloat(getComputedStyle(document.querySelector('#learn-step .tutorial-step-note')).fontSize),
        scroll: [document.getElementById('learn-step').scrollHeight, document.getElementById('learn-step').clientHeight] };
    })()`);
    info('I9 layout', layout);
    const compact = layout.vw < 1600;
    check('I9', Math.round(layout.dock.r - layout.dock.l) === (compact ? 276 : 352), 'card width ' + (compact ? 276 : 352) + ' px');
    check('I9', layout.dock.t + layout.maxH <= layout.lens.t - 8 && layout.dock.b <= layout.lens.t - 8, 'card and its height cap end above the lens bar');
    check('I9', layout.dock.r < layout.lens.l || layout.dock.b < layout.lens.t, 'card clear of the lens bar');
    check('I9', layout.dock.r < layout.zoom.l, 'card clear of the zoom buttons');
    check('I9', compact ? Math.abs(layout.prompt - 18.88) < 0.1 && Math.abs(layout.note - 13.6) < 0.1 : layout.prompt > 24, 'card text size for this viewport', { prompt: layout.prompt, note: layout.note });
    await p.js(`window.__zoom = []; window.addEventListener('wheel', (e) => { if (e.ctrlKey) window.__zoom.push('wheel:' + e.defaultPrevented); }, { passive: false });
      window.addEventListener('keydown', (e) => { if (e.ctrlKey) window.__zoom.push(e.key + ':' + e.defaultPrevented); });`);
    const dockMid = { x: (layout.dock.l + layout.dock.r) / 2, y: layout.dock.t + 40 };
    await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...dockMid, deltaX: 0, deltaY: -120, modifiers: 2 });
    await p.key('=', { code: 'Equal', vk: 187, modifiers: 2 });
    await p.key('-', { code: 'Minus', vk: 189, modifiers: 2 });
    await pause(400);
    const zoom = await p.js('({ log: window.__zoom, scale: visualViewport.scale, vw: innerWidth, dpr: devicePixelRatio })');
    check('I9', S(zoom.log) === S(['wheel:true', '=:true', '-:true']) && zoom.scale === 1 && zoom.vw === layout.vw && zoom.dpr === layout.dpr,
      'Ctrl+wheel, Ctrl+= and Ctrl+- are taken from the browser; the page keeps its size', zoom);
    await p.shot('stage1-card');

    // ---- B3 Stage 1: the long card beside the 2.5D toolbar (Overhead on), with Overlays open (Habitat Candidates on) and shut
    await openCardExtras(p);
    await p.click('#view25d-overhead');
    await p.wait("document.getElementById('view25d-overhead').getAttribute('aria-pressed') === 'true'", 'Overhead on');
    await p.click('#overlays-toggle');
    await p.wait("!document.getElementById('overlays-panel').hidden", 'Overlays open');
    await p.click('#cand-habitat-toggle');
    await p.wait(`${STORE}.then((s) => s.state.candidateFilter.habitat)`, 'Habitat Candidates on');
    await cardClear(p, 'Stage 1, Overhead on, Overlays open');
    await p.shot('b3-stage1-overlays');
    await p.click('#cand-habitat-toggle');
    await p.wait(`${STORE}.then((s) => !s.state.candidateFilter.habitat)`, 'Habitat Candidates off');
    if (!(await p.js("document.getElementById('overlays-panel').hidden"))) await p.click('#overlays-toggle');
    await p.wait("document.getElementById('overlays-panel').hidden", 'Overlays closed');
    await cardClear(p, 'Stage 1, Overhead on, Overlays shut');
    // Overhead is one-way; Fit (the zoom pill) returns the normal stand view.
    await p.click('#zoom-fit');
    await p.wait("document.getElementById('view25d-overhead').getAttribute('aria-pressed') === 'false'", 'Overhead off');

    // ---- Stage 2: I10, I12, I13 ---------------------------------------------------------------------------------------------
    await p.click('button.tutorial-dock-lessons');
    await p.click('[data-tutorial-start="s1-02-second-thinning"]');
    await p.wait("/Stage 2 · Step 1/.test(document.getElementById('tutorial-dock-lessons').textContent) && document.querySelector('#learn-step [data-tutorial-step-id=\"review\"]')", 'Stage 2 review step', 60000);
    await p.idle();
    // I10: Skip to Review asks in one line.
    await p.click('#advance-more');
    await p.click('#skip-review');
    await p.wait("document.getElementById('skip-dialog').open", 'skip dialog');
    const skip = await p.js(`({ text: document.getElementById('skip-text').textContent, noteHidden: document.getElementById('skip-note').hidden,
      noteVisible: document.getElementById('skip-note').checkVisibility(), focus: document.activeElement.id, confirm: document.getElementById('skip-confirm').textContent,
      buttons: [...document.querySelectorAll('#skip-dialog button')].filter((b) => b.checkVisibility()).map((b) => b.textContent) })`);
    check('I10', skip.noteHidden && !skip.noteVisible && skip.text.length < 120 && !/game setting|Nothing is marked/.test(skip.text), 'one short line, no small print', skip);
    check('I10', skip.focus === 'skip-cancel' && S(skip.buttons) === S(['Cancel', 'Skip 4 years']), 'Cancel (focused) and Skip 4 years only', skip);
    await p.shot('skip-dialog');
    await p.click('#skip-confirm', { skipIdle: true });
    await p.wait(`${STORE}.then((s) => s.state.view.source.ecologicalYear === 4)`, 'Year 4', 90000);
    await p.idle();
    const results = await p.js("document.getElementById('side').dataset.pane");
    check('I11', results === 'history', 'after the skip the review panel (Results) is open on the right', results);
    // I12: Show Crop Candidates after the 4-year advance, then Tab.
    await p.click('#overlays-toggle');
    await p.click('#cand-crop-toggle');
    await p.wait(`${STORE}.then((s) => s.state.candidateFilter.crop)`, 'crop candidates on');
    const c0 = await selected(p);
    await realTab(p);
    const c1 = await selected(p);
    await realTab(p);
    const c2 = await selected(p);
    check('I12', c1 && c2 && c1 !== c0 && c2 !== c1, 'Year 4: Show Crop Candidates on, Tab steps through candidates', { c0, c1, c2 });
    // Mark this one and tick a rival (a real click), then Tab.
    await p.click('#crop-button');
    await p.wait("/Remove Crop/.test(document.getElementById('crop-button').textContent)", 'Crop Tree marked');
    // An outside click (here on Retain as Crop Tree) already closes the Overlays card; close it only if it is still open.
    if (!(await p.js("document.getElementById('overlays-panel').hidden"))) await p.click('#overlays-toggle');
    await p.wait("document.getElementById('overlays-panel').hidden", 'Overlays closed');
    await p.click('[data-pane-button="tree"]');
    await p.clickNode("document.querySelector('#competition-content input[type=checkbox]:not(:checked):not(:disabled)')", 'first competitor tick box');
    await p.idle();
    const ticked = await p.js("({ key: document.activeElement?.getAttribute('data-focus-key'), checked: document.activeElement?.checked })");
    info('I12 focus after the tick', ticked);
    const t0 = await selected(p);
    await realTab(p);
    check('I12', await selected(p) === t0 && await p.js("document.getElementById('side').contains(document.activeElement)"),
      'Tab in the Tree panel moves between controls');
    await p.js("document.getElementById('view25d-host').focus()");
    await realTab(p);
    const t1 = await selected(p);
    const inMap = await p.js("document.getElementById('view25d-host').contains(document.activeElement)");
    check('I12', /^draft:/.test(ticked.key || '') && t1 && t1 !== t0 && inMap, 'once back on the map, Tab steps to the next tree', { ticked, t0, t1, inMap });
    // Mark, tick, Add to Fell plan, then Tab.
    await p.click('#crop-button');
    await p.wait("/Remove Crop/.test(document.getElementById('crop-button').textContent)", 'second Crop Tree marked');
    await p.clickNode("document.querySelector('#competition-content input[type=checkbox]:not(:checked):not(:disabled)')", 'competitor tick box');
    await p.click('#add-button');
    await p.idle();
    await pause(400);
    const a0 = await selected(p);
    await p.js("document.getElementById('view25d-host').focus()");
    await realTab(p);
    const a1 = await selected(p);
    check('I12', a1 && a1 !== a0, 'after Add to Fell plan, Tab steps to the next tree', { a0, a1 });
    // I13: Continue past review; mark a Crop Tree (competitors step), then wave2 has Extend.
    await p.click('#tutorial-continue');
    await settleRender(p);
    const stepNow = () => p.js("document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null");
    await until(async () => ['competitors', 'wave2', 'execute'].includes(await stepNow()) || (await settleRender(p), false), 'competitors, wave2 or execute step', 60000);
    if (await p.js("Boolean(document.querySelector('#learn-step [data-tutorial-step-id=\"competitors\"]'))")) {
      await p.click('#crop-button');
      await p.click('[data-pane-button="tree"]');
    }
    // The rivals already added above may meet wave2's own check, so the card can be on wave2 or execute; both teach Extend.
    await until(async () => ['wave2', 'execute'].includes(await stepNow()) || (await settleRender(p), false), 'wave2 or execute step', 60000);
    info('I13 Stage 2 step', await stepNow());
    const extend = await p.js("({ flag: Boolean(document.querySelector('#learn-step [data-tutorial-extend=\"true\"]')), disabled: document.getElementById('extend-tab').disabled })");
    check('I13', extend.flag && !extend.disabled, 'Stage 2 (wave2 / execute): the Extend tab is enabled', extend);
    await p.click('#extend-tab');
    await p.wait("document.getElementById('side').dataset.pane === 'extend'", 'Extend pane open');
    check('I13', true, 'Stage 2: the Extend tab opens');
    await p.shot('stage2-extend');

    // ---- B2: Extend from scheduled, executed and mixed Rack 1 work, before the year moves on ------------------------------
    const readExtend = async (label) => {
      await until(async () => ['ready', 'refused'].includes(await p.js("document.getElementById('extend-treatment').dataset.extendState")) || (await settleRender(p), false), label + ': Extend read', 90000);
      return p.js(`${STORE}.then((s) => { const et = s.state.extendTreatment; const src = et && et.catalogue && et.catalogue.source;
        return { state: document.getElementById('extend-treatment').dataset.extendState, refusal: et && et.refusal || null,
          source: src ? { removed: src.removedTreeCount, crop: src.cropTreeCount, window: src.windowText } : null,
          removals: Number((document.querySelector('#extend-totals [data-subtotal="removal"]')?.textContent || '0').trim().split(' ')[0]),
          pending: s.state.view.pending.length, approved: Boolean(s.state.view.approved), year: s.state.view.source.ecologicalYear }; })`);
    };
    // As in the review's repro: two competitors in Rack 1 (Stage 2's wave2 asks for two), so the card moves on to execute.
    // The first Crop Tree marked for I12 still holds a ticked rival in its draft; add it (or tick one) to the Fell plan.
    await p.click('[data-pane-button="tree"]');
    await selectOnCanvas(p, c2);
    if (!(await p.js("Boolean(document.querySelector('#competition-content input[type=checkbox]:checked'))"))) {
      await p.clickNode("document.querySelector('#competition-content input[type=checkbox]:not(:checked):not(:disabled)')", 'second competitor tick box');
    }
    await p.click('#add-button');
    await p.wait(`${STORE}.then((s) => s.state.view.pending.filter((o) => o.areaId === s.allAreas()[0].areaId).length >= 2)`, 'two Rack 1 removals in the plan', 60000);
    await until(async () => (await stepNow()) === 'execute' || (await settleRender(p), false), 'execute step', 60000);
    await p.click('#extend-tab');
    await p.wait("document.getElementById('side').dataset.pane === 'extend'", 'Extend pane open (scheduled)');
    const scheduled = await readExtend('scheduled');
    check('B2', scheduled.state === 'ready' && scheduled.source && scheduled.source.removed > 0 && scheduled.removals > 0, 'scheduled Rack 1 removals: Extend proposes Rack 2 removals', scheduled);
    await p.click('[data-pane-button="plan"]');
    await p.click('#approve');
    await p.wait(`${STORE}.then((s) => Boolean(s.state.view.approved))`, 'plan approved', 60000);
    await p.click('#execute');
    await p.wait(`${STORE}.then((s) => !s.state.view.approved && s.state.view.pending.length === 0 && Boolean(s.state.lastExecution))`, 'plan executed', 90000);
    await settleRender(p);
    await until(async () => (await stepNow()) === 'advance2' || (await settleRender(p), false), 'advance2 step after Execute', 60000);
    const afterExec = await p.js("({ step: document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id'), flag: Boolean(document.querySelector('#learn-step [data-tutorial-extend=\"true\"]')), disabled: document.getElementById('extend-tab').disabled })");
    check('B2', afterExec.step === 'advance2' && afterExec.flag && !afterExec.disabled, 'after Execute (advance2, still Year 4) the Extend tab stays enabled', afterExec);
    await p.click('#extend-tab');
    await p.wait("document.getElementById('side').dataset.pane === 'extend'", 'Extend pane open after Execute');
    const executed = await readExtend('executed');
    check('B2', executed.state === 'ready' && executed.year === 4 && executed.pending === 0 && executed.source && executed.source.removed > 0 && executed.removals > 0,
      'executed Rack 1 removals: Extend proposes Rack 2 removals', executed);
    // Mixed: one more Rack 1 rival waits in the plan beside the executed ones. The Crop Trees marked for I12 are picked on the
    // stand canvas with the renderer's own projection and hit test (a real click).
    await p.click('[data-pane-button="tree"]');
    for (const cropId of [t1, c2]) {
      await selectOnCanvas(p, cropId);
      if (await p.js("Boolean(document.querySelector('#competition-content input[type=checkbox]:not(:checked):not(:disabled)'))")) break;
    }
    info('B2 mixed: selected Crop Tree', await selected(p));
    await p.clickNode("document.querySelector('#competition-content input[type=checkbox]:not(:checked):not(:disabled)')", 'mixed: competitor tick box');
    await p.click('#add-button');
    await p.wait(`${STORE}.then((s) => s.state.view.pending.length === 1)`, 'mixed: exactly one new pending removal', 60000);
    await p.click('#extend-tab');
    await p.wait("document.getElementById('side').dataset.pane === 'extend'", 'Extend pane open (mixed)');
    const mixed = await readExtend('mixed');
    check('B2', extendMixedOk(executed, mixed, 1),
      'executed plus one new pending Rack 1 removal: the source counts both (one more than executed), reads both kinds, and Extend proposes Rack 2 removals', { executed, mixed });

    // ---- B3 Stage 2: the long card with Overlays open and shut --------------------------------------------------------------
    await openCardExtras(p);
    await p.click('#overlays-toggle');
    await p.wait("!document.getElementById('overlays-panel').hidden", 'Overlays open (Stage 2)');
    await cardClear(p, 'Stage 2, Overlays open');
    await p.shot('b3-stage2-overlays');
    await p.click('#overlays-toggle');
    await p.wait("document.getElementById('overlays-panel').hidden", 'Overlays closed (Stage 2)');
    await cardClear(p, 'Stage 2, Overlays shut');

    // ---- I4 Restart Scenario 1 ----------------------------------------------------------------------------------------------
    await p.click('#menu-open');
    await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu');
    const restartShown = await p.js("document.getElementById('start-restart').checkVisibility()");
    check('I4', restartShown, 'Restart Scenario 1 is offered while Scenario 1 is under way');
    await p.click('#start-restart');
    await p.wait("document.getElementById('app-confirm-dialog').open", 'restart confirmation');
    const confirm = await p.js("({ focus: document.activeElement.id, title: document.getElementById('app-confirm-title').textContent, do: document.getElementById('app-confirm-do').textContent })");
    check('I4', confirm.focus === 'app-confirm-cancel', 'the confirmation opens on Cancel', confirm);
    await p.click('#app-confirm-do', { skipIdle: true });
    await p.wait("document.querySelector('#intro-screen [data-briefing-begin]')?.checkVisibility()", 'briefing after Restart', 15000);
    const veil2 = await beginScenarioOne(p);
    const again = await p.js(`${STORE}.then((s) => ({ year: s.state.view.source.ecologicalYear, lesson: document.getElementById('tutorial-dock-lessons').textContent }))`);
    check('I4', veil2.menuClosedUnderVeil === true && again.year === 0 && /Stage 1 · Step 1/.test(again.lesson), 'Restart: briefing, veil, then Stage 1 Step 1 at Year 0', { veil2, again });

    const problems = p.problems();
    check('PAGE', problems.length === 0, 'no console errors, exceptions, CSP violations, 404s or 5xx', problems);
  }, output, async (cdp) => {
    const value = JSON.stringify(JSON.stringify(STALE_PROGRESS));
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { try { if (localStorage.getItem('ccf.multi.tutorial.v1') === null) localStorage.setItem('ccf.multi.tutorial.v1', ${value}); } catch {} })();` });
  });
}

await mkdir(output, { recursive: true });
for (const vp of viewports) {
  const scratch = await makeScratch();
  try { await run(scratch, vp); } catch (error) { check('FATAL', false, String(error && error.stack || error).split('\n').slice(0, 3).join(' / ')); }
  finally { await rm(scratch, { recursive: true, force: true }).catch(() => {}); }
}
log(`playtest-fixes-20261217 driver: ${totals.pass} passed, ${totals.fail} failed`);
await writeFile(join(output, 'results.txt'), maskUrl(lines.join('\n')) + '\n');
process.exitCode = totals.fail === 0 ? 0 : 1;
