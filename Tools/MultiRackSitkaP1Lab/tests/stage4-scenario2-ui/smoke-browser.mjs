// Stage 4 light browser smoke check at 1920x1080 and 1280x720 (Windows laptop friendly: one server, one Edge process at a time).
// Uses Edge (CHROMIUM) + CCF_ANGLE=d3d11 over raw CDP (Node 22 built-in WebSocket + fetch; zero npm dependencies).
// Run:
//   CHROMIUM=<path-to-msedge.exe> CCF_ANGLE=d3d11 \
//     node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/smoke-browser.mjs <screenshot-dir>
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const dotnet = process.env.DOTNET || (process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Microsoft', 'dotnet', 'dotnet.exe') : 'dotnet');
const uiDll = process.env.UI_DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const edgeExe = process.env.CHROMIUM || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const angle = process.env.CCF_ANGLE || 'd3d11';
const outDirArg = process.argv[2] || null;
const FIXTURE = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
const PROTECTED_PORTS = new Set(['33767', '43649', '46593', '34567']);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const redact = (t) => String(t).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');

async function until(fn, label, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await fn(); } catch (e) { last = e; }
    if (last && !(last instanceof Error)) return last;
    await pause(100);
  }
  throw new Error('Timeout waiting for ' + label + (last instanceof Error ? ' (' + last.message + ')' : ''));
}

async function stopProc(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((done) => child.once('exit', () => done(true)));
  if (process.platform === 'win32' && child.pid) {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    await Promise.race([exited, pause(3000)]);
    return;
  }
  child.kill('SIGINT');
  const ok = await Promise.race([exited, pause(5000).then(() => false)]);
  if (!ok) {
    child.kill('SIGKILL');
    await Promise.race([exited, pause(3000)]);
  }
}

async function connectCdp(wsUrl) {
  const socket = new WebSocket(wsUrl);
  await new Promise((done, reject) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let seq = 0;
  const replies = new Map();
  const events = [];
  socket.addEventListener('close', () => {
    for (const r of replies.values()) r.reject(new Error('CDP closed'));
    replies.clear();
  });
  socket.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id === undefined) { events.push(packet); return; }
    const r = replies.get(packet.id);
    if (!r) return;
    replies.delete(packet.id);
    if (packet.error) r.reject(new Error(packet.error.message));
    else r.done(packet.result);
  });
  return {
    events,
    close: () => socket.close(),
    send: (method, params = {}, timeoutMs = 20000) => {
      const id = ++seq;
      return new Promise((done, reject) => {
        const timer = setTimeout(() => { replies.delete(id); reject(new Error('CDP timeout: ' + method)); }, timeoutMs);
        replies.set(id, { done: (v) => { clearTimeout(timer); done(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

function collectProblems(events) {
  const problems = [];
  for (const { method, params } of events) {
    if (method === 'Runtime.exceptionThrown') problems.push('exception: ' + (params.exceptionDetails?.exception?.description || params.exceptionDetails?.text));
    else if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) problems.push('console.' + params.type + ': ' + JSON.stringify(params.args.map((a) => a.value ?? a.description)));
    else if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push('log: ' + params.entry.text);
    else if (method === 'Network.responseReceived' && params.response.status >= 400) problems.push('HTTP ' + params.response.status + ' ' + params.response.url);
    else if (method === 'Network.loadingFailed' && !params.canceled) problems.push('load failed: ' + params.errorText);
    if (method === 'Log.entryAdded' && /Content Security Policy/i.test(params.entry.text || '')) problems.push('CSP: ' + params.entry.text);
  }
  return problems.map(redact);
}

async function runViewport(scratch, outDir, pageUrl, width, height, check) {
  const tag = width + 'x' + height;
  const profile = join(scratch, 'profile-' + tag);
  await mkdir(profile, { recursive: true });
  const browser = spawn(edgeExe, [
    '--headless=new', '--no-first-run', '--no-default-browser-check',
    '--use-gl=angle', '--use-angle=' + angle, '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage', '--disable-extensions', '--hide-scrollbars',
    '--force-device-scale-factor=1', `--window-size=${width},${height}`,
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let cdp = null;
  try {
    const portFile = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Edge CDP port', 20000);
    const debugPort = portFile.trim().split(/\r?\n/)[0];
    const tabs = await (await fetch('http://127.0.0.1:' + debugPort + '/json/list')).json();
    cdp = await connectCdp(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: pageUrl });

    const js = async (expression) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const wait = (expr, label, timeout = 25000) => until(() => js('Boolean(' + expr + ')'), label, timeout);
    const click = async (selector) => {
      await wait("!document.documentElement.classList.contains('busy')", 'idle before ' + selector);
      await until(() => js(`(() => {
        const n = document.querySelector(${JSON.stringify(selector)});
        if (!n || n.disabled || n.hidden || n.closest('[hidden]')) return null;
        n.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? true : null;
      })()`), 'visible ' + selector, 20000);
      await pause(80);
      const pt = await until(() => js(`(() => {
        const n = document.querySelector(${JSON.stringify(selector)});
        if (!n || n.disabled || n.hidden || n.closest('[hidden]')) return null;
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), 'clickable ' + selector, 20000);
      const base = { x: pt.x, y: pt.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
      await pause(180);
    };
    const selectLivingTree = async (index) => {
      await js(`(async () => {
        const store = await import('./multi/store.js');
        const area = store.state.view.areas[0];
        const trees = area.trees.filter((t) => t.isLiving);
        const tree = trees[${index}];
        const inp = document.getElementById('quick-id');
        inp.value = store.treeLabel(tree.treeId);
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      })()`);
      await wait("!document.getElementById('inspector-body').hidden", 'inspector body for tree ' + index);
      await pause(180);
    };
    const shot = async (filename) => {
      await pause(300);
      const img = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78, captureBeyondViewport: false });
      await writeFile(join(outDir, filename), Buffer.from(img.data, 'base64'));
    };

    // Walk through intro pages 0..2 to Starting Menu (fresh profile).
    await wait("document.querySelector('[data-intro-page=\"0\"] [data-intro-next]') || (document.getElementById('start-menu') && !document.getElementById('start-menu').hidden)", 'intro or menu');
    for (const n of [0, 1, 2]) {
      const shown = await js(`Boolean(document.querySelector('[data-intro-page="${n}"]:not([hidden])'))`);
      if (shown) {
        await click(n === 2 ? '[data-intro-page="2"] [data-intro-begin]' : `[data-intro-page="${n}"] [data-intro-next]`);
        await pause(220);
      }
    }
    await wait("document.getElementById('start-menu') && !document.getElementById('start-menu').hidden", 'start menu');
    await pause(300);

    // 1. Fresh profile: Scenario 1, Scenario 2, Woodland Builder unlocked, no horizontal scroll.
    const menuCheck = await js(`(() => {
      const wb = document.getElementById('woodland-open');
      const lock = document.getElementById('woodland-open-lock');
      const s2 = document.getElementById('start-scenario-two');
      const s1 = document.getElementById('start-guided');
      return {
        s1Shown: Boolean(s1 && s1.getBoundingClientRect().height > 0),
        s2Shown: Boolean(s2 && s2.getBoundingClientRect().height > 0),
        s2Text: s2 ? s2.innerText : '',
        s2SubHeight: s2?.querySelector('.start-primary-sub')?.getBoundingClientRect().height || 0,
        wbLocked: wb ? wb.getAttribute('data-locked') : null,
        lockHidden: lock ? lock.hidden : null,
        wbSub: document.getElementById('woodland-open-sub')?.textContent || '',
        noHScroll: document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth,
      };
    })()`);
    check(menuCheck.s1Shown && menuCheck.s2Shown && menuCheck.wbLocked === 'false' && menuCheck.lockHidden === true && menuCheck.noHScroll,
      tag + ' fresh profile: Scenario 1, Scenario 2 & Woodland Builder unlocked, no horizontal scroll');
    check(menuCheck.s2SubHeight > 0 && menuCheck.s2SubHeight <= 24,
      tag + ' Scenario 2 menu subtitle fits cleanly on one line (height ' + Math.round(menuCheck.s2SubHeight) + ' px)');
    check(!/no tutorial|Locked until/i.test(menuCheck.s2Text + ' ' + menuCheck.wbSub),
      tag + ' menu copy has no stale lock or no-tutorial wording');
    if (width === 1920) await shot('01-start-menu-1920x1080.jpg');

    // 2. Open Scenario 2 -> hillside v2 with contours.
    await click('#start-scenario-two');
    await pause(300);
    if (await js("Boolean(document.getElementById('app-confirm-dialog')?.open)")) {
      await click('#app-confirm-do');
    }
    await wait("document.getElementById('start-menu').hidden", 'menu closed');
    await wait("(() => { const s = document.getElementById('status-woodland-name'); const b = document.getElementById('view25d-contours'); return Boolean(s && /Working Mixed Forest/.test(s.textContent || '') && b && !b.hidden && !b.disabled); })()", 'Scenario 2 hillside + Contours ready', 30000);
    // The stand can be ready before the loading screen releases the controls.
    await wait(`(() => {
      const button = document.getElementById('view25d-contours');
      const r = button.getBoundingClientRect();
      return document.getElementById('opening-veil').hidden &&
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button;
    })()`, 'Contours clickable');

    // 3. Angled view starts with Contours off. Toggle on and back off.
    const c0 = await js("document.getElementById('view25d-contours').getAttribute('aria-pressed')");
    await click('#view25d-contours');
    const c1 = await js("document.getElementById('view25d-contours').getAttribute('aria-pressed')");
    await click('#view25d-contours');
    const c2 = await js("document.getElementById('view25d-contours').getAttribute('aria-pressed')");
    check(c0 === 'false' && c1 === 'true' && c2 === 'false',
      tag + ' Contours button toggles on and back off (' + [c0, c1, c2].join(' -> ') + ')');

    // Inspect the same hillside cell as the Core route test. Overhead projects its centre without needing its height.
    await click('#view25d-overhead');
    await until(() => js(`import('./multi/map/view25d/adapter.js').then(a => {
      const d = a.getActiveView25dDiagnostics();
      return d.camera.overhead && !d.camera.snap.animating && d.contours.drawnInScene;
    })`), 'overhead contours');
    await click('#mode-cell');
    const point = await js(`(async () => {
      const { state } = await import('./multi/store.js');
      const d = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics();
      const cells = state.stage4.areas[0].ground;
      const cell = cells[Math.floor(cells.length / 2)];
      return d.projectWorldToClient(cell.centreXM, 0, cell.centreZM);
    })()`);
    const mouse = { x: point.clientX, y: point.clientY, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', { ...mouse, type: 'mousePressed', buttons: 1 });
    await cdp.send('Input.dispatchMouseEvent', { ...mouse, type: 'mouseReleased', buttons: 0 });
    await wait("document.querySelector('[data-cell-elevation]')", 'Inspect Cell elevation');
    const cell = await js(`import('./multi/store.js').then(({ state }) => {
      const { centreXM, centreZM, elevationM } = state.cellDetail;
      return { centreXM, centreZM, elevationM, shown: document.querySelector('[data-cell-elevation]').textContent };
    })`);
    check(Number.isFinite(cell.elevationM) && cell.shown === cell.elevationM.toFixed(1) + ' m',
      tag + ' hillside cell ' + JSON.stringify(cell));
    await shot('inspect-hillside-' + tag + '.jpg');
    await click('#cell-close');
    await click('#zoom-fit');

    // 4. Open Rack tab -> Scenario 2 hillside & site readouts.
    await click('[data-pane-button="rack"]');
    await wait("Boolean(document.querySelector('[data-s2-ground]'))", 'Scenario 2 ground readouts', 15000);
    await pause(300);
    const rackInfo = await js(`(() => {
      const box = document.querySelector('[data-scenario-two-site]');
      return {
        text: box ? box.innerText : '',
        noHScroll: document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth,
      };
    })()`);
    check(/Made-up woodland, not a surveyed Irish site/.test(rackInfo.text) &&
      /Hillside falling east/.test(rackInfo.text) &&
      /Scots pine/.test(rackInfo.text) &&
      /20 m from west edge/.test(rackInfo.text) &&
      /40 m from west edge/.test(rackInfo.text) &&
      rackInfo.noHScroll,
      tag + ' Rack panel shows disclosure, elevation/slope/exposure/moisture, starting racks & no horizontal scroll');
    await shot('02-scenario2-rack-' + tag + '.jpg');

    // 5. Work Plan -> Cut New Extraction Rack -> starting racks & 54 m candidate slope access.
    await click('#workplan-open');
    await click('#rack-cut-toggle');
    await wait("Boolean(document.querySelector('[data-rack-cut-centre=\"54\"]'))", '54 m candidate', 15000);
    await click('[data-rack-cut-centre="54"]');
    await wait("Boolean(document.querySelector('[data-rack-cut-access]'))", '54 m slope access');
    const cutInfo = await js(`({
      starting: document.querySelector('[data-rack-cut-starting]')?.innerText || '',
      access: document.querySelector('[data-rack-cut-access]')?.innerText || '',
      noHScroll: document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth,
    })`);
    check(/20 m from the west edge/.test(cutInfo.starting) && /40 m from the west edge/.test(cutInfo.starting) &&
      cutInfo.access.length > 0 && cutInfo.noHScroll,
      tag + ' Cut New Extraction Rack shows starting racks and slope access for 54 m');
    if (width === 1280) await shot('03-scenario2-workplan-1280x720.jpg');

    // 6. Guided lessons in Learn -> walk Lessons 1, 2 and 3 to completion at 1920x1080 through real controls.
    await click('#learn-open');
    await wait("Boolean(document.querySelector('[data-tutorial-start=\"s2-01-hillside-ground\"]'))", 'Scenario 2 lessons in Learn');
    const s2Count = await js("document.querySelectorAll('[data-tutorial-scenario=\"scenario-2\"] [data-tutorial-start]').length");
    check(s2Count === 3, tag + ' Learn menu lists 3 startable Scenario 2 lessons');

    if (width === 1920) {
      // Lesson 1: Reading the Hillside & Extraction Racks
      await click('[data-tutorial-start="s2-01-hillside-ground"]');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-hillside-overview\"]'))", 'Lesson 1 step 1');
      await shot('04-scenario2-lesson-1920x1080.jpg');
      for (const id of ['s2-hillside-overview', 's2-contours-and-slope', 's2-starting-racks']) {
        await wait(`Boolean(document.querySelector('[data-tutorial-step-id="${id}"]'))`, 'step ' + id);
        await click('#tutorial-continue');
      }
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-first-crop-mark\"]'))", 'step 4 Crop Tree');
      await click('[data-pane-button="tree"]');
      await selectLivingTree(0);
      // B2 live check: Tree record Ground elevation matches server tree.elevationM at 1 decimal.
      const elevMatch = await js(`(async () => {
        const store = await import('./multi/store.js');
        const tree = store.state.view.areas[0].trees.filter((t) => t.isLiving)[0];
        const expected = tree.elevationM.toFixed(1) + ' m';
        const text = document.getElementById('insp-facts')?.textContent || '';
        return { expected, ok: text.includes('Ground elevation') && text.includes(expected) };
      })()`);
      check(elevMatch.ok, tag + ' Tree record shows server tree.elevationM (' + elevMatch.expected + ')');
      await click('#crop-button');
      await wait("Boolean(document.querySelector('[data-tutorial-state=\"complete\"]'))", 'Lesson 1 completed', 15000);
      check(true, tag + ' Lesson 1 walked through and completed via real Crop Tree mark');

      // Lesson 2: Balancing Conifers & Broadleaves (through completion)
      await click('[data-tutorial-state="complete"] button.primary');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-species-pace\"]'))", 'Lesson 2 step 1');
      await click('#tutorial-continue');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-inspect-competitors\"], [data-tutorial-step-id=\"s2-stage-release\"]'))", 'Lesson 2 step 2 or 3');
      if (await js("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-inspect-competitors\"]'))")) {
        await selectLivingTree(0);
      }
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-stage-release\"]'))", 'Lesson 2 step 3 stage release', 15000);
      await selectLivingTree(1);
      await click('#crop-button');
      await selectLivingTree(2);
      await click('#add-reference');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-habitat-trade\"]'))", 'Lesson 2 step 4 habitat', 15000);
      await click('#tutorial-continue');
      await wait("Boolean(document.querySelector('[data-tutorial-state=\"complete\"]'))", 'Lesson 2 completed', 15000);
      check(true, tag + ' Lesson 2 walked through and completed via real marks and Fell order');

      // Lesson 3: Timber Sorting, Quotes & Comparable Racks (Approve -> Execute -> Advance Year -> History -> Complete)
      await click('[data-tutorial-state="complete"] button.primary');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-timber-destinations\"]'))", 'Lesson 3 step 1');
      await click('#tutorial-continue');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-extend-comparable\"]'))", 'Lesson 3 step 2');
      await click('#tutorial-continue');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-review-quote-approve\"]'))", 'Lesson 3 step 3 approve');
      await click('#workplan-open');
      await click('#approve');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-execute-and-settle\"]'))", 'Lesson 3 step 4 execute', 15000);
      await click('#execute');
      await wait("Boolean(document.querySelector('[data-tutorial-step-id=\"s2-advance-and-history\"]'))", 'Lesson 3 step 5 advance & history', 15000);
      await click('#advance');
      await wait("document.getElementById('year-value')?.textContent?.trim() === '1'", 'advanced to Year 1', 20000);
      await click('#history-open');
      await wait("Boolean(document.querySelector('[data-tutorial-state=\"complete\"]'))", 'Lesson 3 completed', 15000);
      const l3Done = await js("document.querySelector('[data-tutorial-state=\"complete\"]')?.innerText || ''");
      check(/Scenario 2 lessons complete/.test(l3Done), tag + ' Lesson 3 walked through Approve, Execute, Advance Year and History to completion');
      if (await js("Boolean(document.getElementById('history-drawer') && !document.getElementById('history-drawer').hidden)")) {
        await click('#history-close');
      }
    }

    // 7. Starting Menu -> Woodland Builder (unlocked!).
    await click('#menu-open');
    await wait("document.getElementById('start-menu') && !document.getElementById('start-menu').hidden", 'start menu reopened');
    await click('#woodland-open');
    await wait("Boolean(document.getElementById('demo1-builder')?.open && !document.getElementById('demo1-create')?.disabled)", 'Woodland Builder preview ready', 15000);
    const wbOpen = await js(`({
      bodyShown: !document.getElementById('demo1-body').hidden,
      lockedHidden: document.getElementById('demo1-locked').hidden,
      chip: document.getElementById('demo1-unlock-chip')?.textContent || '',
      noHScroll: document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth,
    })`);
    check(wbOpen.bodyShown && wbOpen.lockedHidden && wbOpen.noHScroll,
      tag + ' Woodland Builder opens unlocked with live preview (' + wbOpen.chip + ')');
    if (width === 1280) await shot('05-woodland-builder-1280x720.jpg');
    await click('#demo1-cancel');

    // 8. Scenario 1 still starts cleanly.
    await click('#start-guided');
    await pause(300);
    if (await js("Boolean(document.getElementById('app-confirm-dialog')?.open)")) {
      await click('#app-confirm-do');
    }
    await wait("Boolean(document.querySelector('[data-intro-page=\"3\"]:not([hidden]) [data-briefing-begin]'))", 'Scenario 1 briefing', 15000);
    await click('[data-intro-page="3"] [data-briefing-begin]');
    await wait(`(async () => {
      const store = await import('./multi/store.js');
      return Boolean(store.state.scenarioOneWoodland && store.state.view && store.state.view.areas.length === 2);
    })()`, 'Scenario 1 2-rack starter loaded', 25000);
    check(true, tag + ' Scenario 1 still starts cleanly into its 2-rack starter woodland');

    const problems = collectProblems(cdp.events);
    check(problems.length === 0, tag + ' zero console, page, CSP or HTTP errors' + (problems.length ? ' — ' + problems.join('; ') : ''));
  } finally {
    if (cdp) {
      await cdp.send('Browser.close', {}, 4000).catch(() => {});
      cdp.close();
    }
    await stopProc(browser);
    await pause(1000);
  }
}

const scratch = await mkdtemp(join(tmpdir(), 'ccf-stage4-smoke-'));
const outDir = outDirArg || join(scratch, 'shots');
await mkdir(outDir, { recursive: true });
const fixtureDir = join(scratch, 'fixture');
const dataDir = join(scratch, 'data');
await mkdir(fixtureDir, { recursive: true });
await mkdir(dataDir, { recursive: true });
await cp(join(lab, 'fixtures/derived', FIXTURE), join(fixtureDir, FIXTURE));

let serverOut = '';
let serverErr = '';
const server = spawn(dotnet, [uiDll, fixtureDir], {
  cwd: lab,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, XDG_DATA_HOME: dataDir, LOCALAPPDATA: dataDir, DOTNET_CLI_TELEMETRY_OPTOUT: '1' },
});
server.stdout.on('data', (d) => { serverOut += d.toString(); });
server.stderr.on('data', (d) => { serverErr += d.toString(); });

const results = { passed: 0, failed: [] };
function check(ok, msg) {
  if (ok) { results.passed += 1; console.log('PASS ' + msg); }
  else { results.failed.push(msg); console.log('FAIL ' + msg); }
}

try {
  const baseUrl = await until(() => serverOut.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL', 30000);
  const port = new URL(baseUrl).port;
  assert.ok(!PROTECTED_PORTS.has(port), 'non-protected port: ' + port);
  const pageUrl = baseUrl + 'multi';
  await runViewport(scratch, outDir, pageUrl, 1920, 1080, check);
  await runViewport(scratch, outDir, pageUrl, 1280, 720, check);
} finally {
  await stopProc(server);
  await rm(scratch, { recursive: true, force: true }).catch(() => {});
}

if (serverErr.trim()) console.log('server stderr: ' + serverErr.trim().slice(0, 200));
console.log('STAGE4-BROWSER-SMOKE passed=' + results.passed + ' failed=' + results.failed.length);
process.exit(results.failed.length === 0 ? 0 : 1);
