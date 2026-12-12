#!/usr/bin/env node
// Startup-race regression check for the opening introduction (title + three pages; plain Node, no npm packages).
//   node tests/intro-three-page/run-intro-race.mjs [evidenceDir]
// The painted intro opens before the simulator's first render. If the player presses Begin before that render arrives
// (a slow api/multi/stand), the older #tutorial-opening dialog must NOT open and steal focus afterwards. This test holds
// the stand request with CDP Fetch, runs Continue -> Next -> Next -> Begin while it is held, releases it, and checks the older opening
// stayed closed. It then checks the explicit Learn route still opens the tutorial introduction.
// Needs the built UI (dotnet build src/Ui/SitkaP1.Ui.csproj -c Release; this test never builds) and the Playwright
// Chromium on this machine (override with CHROME). Starts the built DLL on an OS-assigned loopback port from a scratch
// directory outside the repository, runs at 1280x720 and removes everything it created.
// Prints INTRO-RACE PASS checks=<n> on success.
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const uiDll = join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const dotnet = process.env.DOTNET || join(process.env.DOTNET_ROOT || '/home/jer/.dotnet', 'dotnet');
const chrome = process.env.CHROME || '/home/jer/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const evidenceDir = resolve(process.argv[2] || process.env.EVIDENCE_DIR || '/tmp/intro-three-page-evidence');
const FIXTURE = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
const STAND_PATTERN = '*api/multi/stand*';

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
let checks = 0;
const failures = [];
function check(name, ok, detail) {
  checks += 1;
  if (!ok) failures.push(name);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || detail === undefined ? '' : ' :: ' + JSON.stringify(detail)}`);
}
const maskUrl = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/');

async function until(test, label, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await test(); } catch (error) { last = error; }
    if (last && !(last instanceof Error)) return last;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label + (last instanceof Error ? ' (' + last.message + ')' : ''));
}

function startProcess(exe, args, options) {
  const child = spawn(exe, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const proc = { child, out: '', err: '' };
  child.stdout.on('data', (data) => { proc.out += data.toString(); });
  child.stderr.on('data', (data) => { proc.err += data.toString(); });
  proc.exited = new Promise((done) => {
    child.once('exit', (code, signal) => done({ code, signal }));
    child.once('error', (error) => done({ error }));
  });
  return proc;
}

async function stopProcess(proc, signal) {
  proc.child.kill(signal);
  let timer;
  const result = await Promise.race([proc.exited, new Promise((done) => { timer = setTimeout(() => done(null), 8000); })]);
  clearTimeout(timer);
  if (result) return result;
  proc.child.kill('SIGKILL');
  return proc.exited;
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((done, reject) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const replies = new Map();
  const events = [];
  socket.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id === undefined) { events.push(packet); return; }
    const reply = replies.get(packet.id);
    replies.delete(packet.id);
    if (packet.error) reply.reject(new Error(packet.error.message));
    else reply.done(packet.result);
  });
  return {
    events,
    close: () => socket.close(),
    send: (method, params = {}) => new Promise((done, reject) => {
      const id = ++sequence;
      replies.set(id, { done, reject });
      socket.send(JSON.stringify({ id, method, params }));
    }),
  };
}

// What the page looks like right now, in one evaluate call.
const SNAPSHOT = `(() => {
  const intro = document.getElementById('intro-screen');
  const opening = document.getElementById('tutorial-opening');
  const workspace = document.getElementById('workspace');
  const active = document.activeElement;
  return {
    introOpen: Boolean(intro && intro.open),
    introActive: intro ? intro.dataset.introActive : null,
    introShown: intro ? intro.dataset.introShown : null,
    openDialogs: [...document.querySelectorAll('dialog[open]')].map((node) => node.id || node.tagName),
    openingOpen: Boolean(opening && opening.open),
    startMenuOpen: Boolean(document.getElementById('start-menu') && !document.getElementById('start-menu').hidden),
    focusId: active ? active.id : null,
    focusInWorkspace: Boolean(active && workspace && workspace.contains(active)),
    workspaceSize: workspace ? workspace.innerHTML.length : -1,
    blankStart: Boolean(workspace && workspace.hasAttribute('data-blank-start')),
  };
})()`;

async function main() {
  await stat(uiDll).catch(() => { throw new Error(`built UI not found: ${uiDll} (build it first; this test does not build)`); });
  await mkdir(evidenceDir, { recursive: true });
  const scratch = await mkdtemp(join(tmpdir(), 'ccf-intro-race-'));
  let server;
  let browser;
  let cdp;
  try {
    await mkdir(join(scratch, 'fixtures/derived'), { recursive: true });
    await cp(join(lab, 'fixtures/derived', FIXTURE), join(scratch, 'fixtures/derived', FIXTURE));
    const xdg = join(scratch, 'xdg');
    await mkdir(xdg);
    server = startProcess(dotnet, [uiDll, join(scratch, 'fixtures/derived'), '--multi-experiment=ma-1'],
      { cwd: scratch, env: { ...process.env, XDG_DATA_HOME: xdg } });
    const base = await until(() => server.out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL', 30000);
    console.log('server up at ' + maskUrl(base));

    const profile = join(scratch, 'profile');
    browser = startProcess(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
      '--disable-dev-shm-usage', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=1280,720', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {});
    const portFile = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 20000);
    const tabs = await (await fetch('http://127.0.0.1:' + portFile.split('\n')[0] + '/json/list')).json();
    cdp = await connect(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    const js = async (expression) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const waitFor = (expression, label, timeout) => until(() => js('Boolean(' + expression + ')'), label, timeout);
    const click = async (selector) => {
      const point = await until(() => js(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node || !node.checkVisibility({ visibilityProperty: true })) return null;
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), selector + ' visible', 10000);
      const at = { ...point, button: 'left', clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at, button: 'none' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
      await pause(150);
    };
    const shot = async (name) => {
      await pause(250);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const file = join(evidenceDir, name);
      await writeFile(file, Buffer.from(image.data, 'base64'));
      console.log('screenshot ' + file);
    };
    const visibleSelector = (inner) => `#intro-screen [data-intro-page]:not([hidden]) ${inner}`;

    // Hold the simulator's first state request at the request stage so it cannot arrive until we release it.
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: STAND_PATTERN, requestStage: 'Request' }] });
    await cdp.send('Page.navigate', { url: base + 'multi' });
    await waitFor("document.getElementById('intro-screen') && document.getElementById('intro-screen').open", 'intro dialog open', 30000);
    const held = await until(() => cdp.events.find((event) => event.method === 'Fetch.requestPaused'), 'stand request paused', 30000);
    check('the api/multi/stand request is held at the request stage (no first render can happen yet)',
      /api\/multi\/stand/.test(held.params.request.url), maskUrl(held.params.request.url));
    await waitFor("document.querySelector('[data-intro-art=\"0\"]').src.startsWith('data:image/webp') && document.querySelector('[data-intro-art=\"0\"]').complete", 'opening title painting loaded', 30000);

    // Continue -> Next -> Next -> Begin while the first render is still outstanding.
    const open = await js(SNAPSHOT);
    check('intro is open with introActive=true and introShown=true while the stand request is held',
      open.introOpen && open.introActive === 'true' && open.introShown === 'true', open);
    await click(visibleSelector('[data-intro-next]')); // Continue on the opening title
    await click(visibleSelector('[data-intro-next]'));
    await click(visibleSelector('[data-intro-next]'));
    await click(visibleSelector('[data-intro-begin]'));
    await pause(600);
    const before = await js(SNAPSHOT);
    await shot('intro-race-before-release.png');
    check('before release: intro is closed and introActive=false', before.introOpen === false && before.introActive === 'false', before);
    check('before release: introShown stays true after Begin (durable marker)', before.introShown === 'true', before);
    check('before release: no dialog is open', before.openDialogs.length === 0 && before.openingOpen === false, before);
    // UI Redesign Slice 2: Begin opens the Starting Menu (not a dialog), which takes focus on its main choice.
    check('before release: the Starting Menu is shown with focus on Start Guided Tutorial', before.startMenuOpen === true && before.focusId === 'start-guided', before);
    check('before release: the stand request is still held (nothing has responded)',
      !cdp.events.some((event) => event.method === 'Network.responseReceived' && /api\/multi\/stand/.test(event.params.response.url)),
      cdp.events.filter((event) => event.method === 'Network.responseReceived').map((event) => maskUrl(event.params.response.url)));

    // Release it and wait for the first render to land.
    await cdp.send('Fetch.continueRequest', { requestId: held.params.requestId });
    await cdp.send('Fetch.disable');
    const stand = await until(() => cdp.events.find((event) => event.method === 'Network.responseReceived' && /api\/multi\/stand/.test(event.params.response.url)),
      'stand response after release', 30000);
    check('after release: the stand request completed with HTTP 200', stand.params.response.status === 200, stand.params.response.status);
    await until(() => js(`document.getElementById('workspace').innerHTML.length !== ${before.workspaceSize}`), 'first render changes the workspace', 15000);
    await pause(1200); // the legacy opening used to appear within one tick of the first render; give it ample time
    const after = await js(SNAPSHOT);
    await shot('intro-race-after-release.png');
    check('after release: the first render has arrived (workspace content changed)', after.workspaceSize !== before.workspaceSize, { before: before.workspaceSize, after: after.workspaceSize });
    check('after release: #tutorial-opening is still closed', after.openingOpen === false, after);
    check('after release: no dialog is open', after.openDialogs.length === 0, after);
    check('after release: focus is not on tutorial-intro-next', after.focusId !== 'tutorial-intro-next', after);
    check('after release: the Starting Menu is still shown and nothing replaced it', after.startMenuOpen === true && after.openDialogs.length === 0, after);

    // UI Redesign Slice 2: the Starting Menu replaced the old start-choice dialog. Its lesson choices are the guided tutorial
    // and the controls lesson; Woodland Builder (the tile once titled "New Woodland") and Load Saved Woodland replace "Explore
    // on My Own". No pagination exists.
    const choice = await js(`(() => { const m = document.getElementById('start-menu');
      return { guided: m.querySelector('#start-guided')?.textContent.replace(/\\s+/g, ' ').trim(), tiles: [...m.querySelectorAll('.start-tile .btn-title')].map((b) => b.textContent.trim()),
        legacy: Boolean(document.getElementById('tutorial-opening')),
        pager: Boolean(document.getElementById('tutorial-intro-page') || document.getElementById('tutorial-intro-next') || document.getElementById('tutorial-intro-back')) }; })()`);
    await shot('intro-race-start-menu.png');
    check('Starting Menu: Start Guided Tutorial and the four tiles, no legacy dialog and no pagination',
      /^Start Guided Tutorial/.test(choice.guided || '') && choice.tiles.join('|') === 'Woodland Builder|Load Saved Woodland|Just Show Me the Controls|Encyclopedia' &&
      !choice.legacy && !choice.pager, choice);
  } finally {
    if (cdp) cdp.close();
    if (browser) await stopProcess(browser, 'SIGTERM');
    if (server) {
      const exit = await stopProcess(server, 'SIGINT');
      check('server stopped cleanly on SIGINT', exit.code === 0, { exit, err: maskUrl(server.err).slice(0, 300) });
    }
    await rm(scratch, { recursive: true, force: true });
  }
}

let exitCode = 0;
try {
  await main();
  if (failures.length === 0) {
    console.log(`INTRO-RACE PASS checks=${checks}`);
  } else {
    console.log(`INTRO-RACE FAIL failed=${failures.length} of ${checks}: ${failures.join(' | ')}`);
    exitCode = 1;
  }
} catch (error) {
  console.log('INTRO-RACE ERROR ' + maskUrl(error && error.stack ? error.stack : error));
  exitCode = 1;
}
await new Promise((done) => process.stdout.write('', done));
process.exit(exitCode);
