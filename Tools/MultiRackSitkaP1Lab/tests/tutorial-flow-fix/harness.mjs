// Shared CDP/server harness for the tutorial-flow-fix suite (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201).
// Native Chromium over CDP (Microsoft Edge is not installed on the Linux host), one fresh sitkap1-ui process and one fresh
// browser profile per run. Test code may compute oracles; the product UI may not.
import { spawn, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundedCdpCall } from '../shared/cdp-evaluate-timeout.mjs';
import { STOP_LABEL, serverStoppedCleanly } from '../shared/server-stop.mjs';

export const lab = fileURLToPath(new URL('../../', import.meta.url));
export const dotnet = process.env.DOTNET || '/usr/bin/dotnet';
export const chromium = process.env.CHROMIUM || '/usr/bin/chromium';
export const uiDll = process.env.UI_DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
export const pause = (ms) => new Promise((done) => setTimeout(done, ms));
export const maskUrl = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/');
const FIXTURE = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';

export function chromiumVersion() {
  return execFileSync(chromium, ['--version'], { encoding: 'utf8' }).trim();
}

export async function until(test, label, timeout = 25000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await test(); } catch (error) { last = error; }
    if (last && !(last instanceof Error)) return last;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label + (last instanceof Error ? ' (' + last.message + ')' : ''));
}

function processFor(exe, args, options) {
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

async function stop(proc, signal) {
  proc.child.kill(signal);
  let timer;
  const result = await Promise.race([proc.exited, new Promise((done) => { timer = setTimeout(() => done(null), 8000); })]);
  clearTimeout(timer);
  if (result) return result;
  proc.child.kill('SIGKILL');
  return { ...(await proc.exited), killed: true };
}

export async function makeScratch() {
  const scratch = await mkdtemp(join(tmpdir(), 'ccf-tutflow-'));
  await mkdir(join(scratch, 'fixture'));
  await cp(join(lab, 'fixtures/derived', FIXTURE), join(scratch, 'fixture', FIXTURE));
  return scratch;
}

// Starts a fresh UI process with its own XDG data dir, runs work(url), then stops it with SIGINT.
export async function withServer(scratch, tag, work, report) {
  const xdg = join(scratch, 'xdg-' + tag);
  await mkdir(xdg, { recursive: true });
  const server = processFor(dotnet, [uiDll, join(scratch, 'fixture')], { cwd: lab, env: { ...process.env, XDG_DATA_HOME: xdg } });
  try {
    const url = await until(() => server.out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL', 30000);
    return await work(url + 'multi');
  } finally {
    const exit = await stop(server, 'SIGINT');
    if (report) report(serverStoppedCleanly(exit, server.err), tag + ' ' + STOP_LABEL,
      { exit, err: maskUrl(server.err).slice(0, 400) });
  }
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
  socket.addEventListener('close', () => {
    for (const reply of replies.values()) reply.reject(new Error('Chromium CDP connection closed'));
    replies.clear();
  });
  socket.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id === undefined) { events.push(packet); return; }
    const reply = replies.get(packet.id);
    if (!reply) return; // a reply that arrives after its call timed out
    replies.delete(packet.id);
    if (packet.error) reply.reject(new Error(packet.error.message));
    else reply.done(packet.result);
  });
  return {
    events,
    close: () => socket.close(),
    // Page evaluations get a per-call time limit (tests/shared/cdp-evaluate-timeout.mjs); options.timeoutMs overrides it.
    send: (method, params = {}, options = {}) => {
      const id = ++sequence;
      const reply = new Promise((done, reject) => {
        replies.set(id, { done, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
      return boundedCdpCall(method, params, reply, { timeoutMs: options.timeoutMs, onTimeout: () => replies.delete(id) });
    },
  };
}

// Problems the page itself caused: console errors, uncaught exceptions, CSP violations, 404s and 5xx, failed loads.
export function pageProblems(events) {
  const problems = [];
  for (const { method, params } of events) {
    if (method === 'Runtime.exceptionThrown') problems.push('exception: ' + (params.exceptionDetails?.exception?.description || params.exceptionDetails?.text));
    else if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) problems.push('console.' + params.type + ': ' + JSON.stringify(params.args.map((a) => a.value ?? a.description)));
    else if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push('log: ' + params.entry.text);
    else if (method === 'Network.responseReceived' && (params.response.status === 404 || params.response.status >= 500)) problems.push('http ' + params.response.status + ' ' + params.response.url);
    else if (method === 'Network.loadingFailed' && !params.canceled) problems.push('load failed: ' + params.errorText);
    if (method === 'Log.entryAdded' && /Content Security Policy/i.test(params.entry.text || '')) problems.push('csp: ' + params.entry.text);
  }
  return problems.map(maskUrl);
}

// Opens /multi in a fresh profile (no tutorial seed: the opening introduction must appear) and runs work(page).
export async function withPage(scratch, width, height, tag, url, work, output, options = {}) {
  const profile = join(scratch, tag + '-profile');
  const graphics = options.webgl ? ['--use-gl=angle', '--use-angle=' + (process.env.CCF_ANGLE || 'swiftshader'),
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu'];
  const browser = processFor(chromium, ['--headless=new', '--no-first-run', '--no-default-browser-check', ...graphics,
    '--disable-dev-shm-usage', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${width},${height}`, '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {});
  let cdp;
  try {
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 15000);
    const port = file.split('\n')[0];
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    cdp = await connect(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    if (options.beforeNavigate) await options.beforeNavigate(cdp);
    await cdp.send('Page.navigate', { url });
    const js = async (expression, { timeoutMs } = {}) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, { timeoutMs });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    // Each poll is bounded by what is left of the wait, so a hung evaluation ends with this wait's own label.
    const wait = (expression, label = expression, timeout = 25000) => {
      const deadline = Date.now() + timeout;
      return until(async () => Boolean(await js(expression, { timeoutMs: Math.max(1000, deadline - Date.now()) })), label, timeout);
    };
    const idle = () => wait("!document.documentElement.classList.contains('busy')", 'UI idle', 30000);
    const press = async (point) => {
      const base = { ...point, button: 'left', clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
      await pause(140);
    };
    const click = async (selector) => {
      await idle();
      const point = await until(() => js(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node || node.disabled || !node.checkVisibility({ visibilityProperty: true })) return null;
        node.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), selector + ' visible and usable', 15000);
      await press(point);
    };
    const shot = async (file) => {
      await pause(200);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(file, Buffer.from(image.data, 'base64'));
      return file;
    };
    const problems = () => pageProblems(cdp.events);
    return await work({ cdp, js, wait, idle, press, click, shot, problems, width, height, tag });
  } finally {
    if (cdp) {
      await writeFile(join(output, tag + '-events.json'), maskUrl(JSON.stringify(pageProblems(cdp.events), null, 2)) + '\n').catch(() => {});
      cdp.close();
    }
    await stop(browser, 'SIGTERM');
  }
}
