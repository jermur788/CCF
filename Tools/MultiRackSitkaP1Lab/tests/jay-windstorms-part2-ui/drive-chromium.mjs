// Targeted /multi acceptance. Native Chromium via CDP, two viewport sizes, and fresh UI processes on reload.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from '../shared/start-menu.mjs';
import { DEFAULT_DOTNET, DEFAULT_UI_DLL, defaultChromiumExecutable, chromiumLaunchArgs, noOverflowExpr } from '../shared/chromium-boot.mjs';
import { CURRENT_PLAN_READS, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics()";
const lab = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(process.argv[2] || '.');
const dotnet = DEFAULT_DOTNET;
const chromium = defaultChromiumExecutable();
const pause = ms => new Promise(done => setTimeout(done, ms));
const maskUrl = text => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/');
let passed = 0;
let failed = 0;
function check(condition, label) {
  assert.ok(condition, label);
  console.log('PASS ' + label);
  passed++;
}

await mkdir(output, { recursive: true });
console.log(execFileSync(chromium, ['--version'], { encoding: 'utf8' }).trim());
const scratch = await mkdtemp(join(tmpdir(), 'ccf-jay-windstorms-'));
await mkdir(join(scratch, 'fixture'));
const fixture = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
await cp(join(lab, 'fixtures/derived', fixture), join(scratch, 'fixture', fixture));

async function until(test, label, timeout = 20000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await test();
    if (value) return value;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label);
}

function processFor(exe, args, options) {
  const child = spawn(exe, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const proc = { child, out: '', err: '' };
  child.stdout.on('data', data => { proc.out += data.toString(); });
  child.stderr.on('data', data => { proc.err += data.toString(); });
  proc.exited = new Promise(done => {
    child.once('exit', (code, signal) => done({ code, signal }));
    child.once('error', error => done({ error }));
  });
  return proc;
}

async function stop(proc, signal) {
  proc.child.kill(signal);
  let timer;
  const result = await Promise.race([proc.exited, new Promise(done => { timer = setTimeout(() => done(null), 5000); })]);
  clearTimeout(timer);
  if (result) return result;
  proc.child.kill('SIGKILL');
  await proc.exited;
  throw new Error('Process did not exit after ' + signal);
}

async function withServer(tag, xdg, work) {
  const server = processFor(dotnet, [DEFAULT_UI_DLL, join(scratch, 'fixture')],
    { cwd: lab, env: { ...process.env, XDG_DATA_HOME: xdg } });
  try {
    const url = await until(() => server.out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL');
    return await work(url + 'multi');
  } finally {
    const exit = await stop(server, 'SIGINT');
    await writeFile(join(output, tag + '-server.log'), maskUrl(server.out + server.err));
    check(exit.code === 0 && !server.err.trim(), tag + ' server stopped cleanly on SIGINT with empty stderr');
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
  socket.addEventListener('message', ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id === undefined) {
      events.push(packet);
      return;
    }
    const retry = replies.get(packet.id);
    replies.delete(packet.id);
    if (packet.error) retry.reject(new Error(packet.error.message));
    else retry.done(packet.result);
  });
  return {
    events, close: () => socket.close(),
    send: (method, params = {}) => new Promise((done, reject) => {
      const id = ++sequence;
      replies.set(id, { done, reject });
      socket.send(JSON.stringify({ id, method, params }));
    }),
  };
}

async function withPage(width, height, tag, url, work) {
  const profile = join(scratch, tag + '-profile');
  const browser = processFor(chromium, [...chromiumLaunchArgs(width, height),
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {});
  let cdp;
  try {
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 10000);
    const port = file.split('\n')[0];
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    cdp = await connect(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url });
    const js = async expression => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const wait = (expression, label = expression, timeout = 30000) => until(() => js(expression).catch(() => false), label, timeout);
    const click = async selector => {
      await wait("!document.documentElement.classList.contains('busy')", 'UI idle');
      await revealFor(cdp, selector);
      const point = await js(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node || node.disabled) return null;
        node.scrollIntoView({ block: 'center' });
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`);
      assert.ok(point, selector + ' is visible and usable');
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
      await pause(120);
    };
    const reread = async () => {
      await click('#reread');
      await wait("!document.documentElement.classList.contains('busy')", 'idle after reread');
      if (await js("Boolean(document.getElementById('details-dialog')?.open)")) {
        await click('#details-close');
        await wait("!document.getElementById('details-dialog')?.open", 'details closed');
      }
    };
    const set = (selector, value, type = 'change') => js(`(() => {
      const node = document.querySelector(${JSON.stringify(selector)});
      node.value = ${JSON.stringify(value)};
      node.dispatchEvent(new Event(${JSON.stringify(type)}, { bubbles: true }));
    })()`);
    const shot = async name => {
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      await writeFile(join(output, tag + '-' + name + '.png'), Buffer.from(image.data, 'base64'));
    };
    await dismissIntroOpening(cdp);
    await assertTutorialOpeningClosed(cdp, 'jay-windstorms ' + tag);
    await enterDefaultWoodland(cdp);
    await wait("document.querySelectorAll('#year-value').length && document.querySelector('#year-value').textContent === '0' && Boolean(document.querySelector('#view25d-host canvas'))", 'initial 2.5D woodland');
    const key = async (key, code) => {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
      await pause(120);
    };
    const result = await work({ js, wait, click, reread, set, shot, key });
    check((await js(noOverflowExpr(width))).ok, tag + ' no horizontal overflow');
    return result;
  } finally {
    const relevant = cdp?.events.filter(({ method, params }) =>
      (method === 'Network.responseReceived' && params.response.status >= 400) ||
      (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) ||
      method === 'Runtime.exceptionThrown' || (method === 'Log.entryAdded' && params.entry.level === 'error'));
    if (cdp) cdp.close();
    await stop(browser, 'SIGTERM');
    if (relevant) {
      await writeFile(join(output, tag + '-browser-errors.json'), maskUrl(JSON.stringify(relevant, null, 2)) + '\n');
      check(relevant.length === 0, tag + ' zero console errors and zero HTTP errors');
    }
    await writeFile(join(output, tag + '-chromium.log'), maskUrl(browser.err));
  }
}

const slot = 'jay-windstorm-v3';
const viewData = `fetch('api/multi/view').then(async response => {
  const raw = await response.text();
  const data = JSON.parse(raw);
  return { bytes: new TextEncoder().encode(raw).length, status: response.status,
    view: data.view, source: data.view.source, plan: data.view.approved, natural: data.stage4.jayWindstorms,
    deadwood: data.stage4.areas.flatMap(area => area.canopy.fallenDeadwood) };
})`;
const standLogs = `(async () => {
  const d = ${DIAG};
  return { fallenLogs: d.counts.fallenLogs,
    workshopLogs: d.counts.workshopLogs || 0, living: d.counts.living || 0 };
})()`;

async function initial(page, tag) {
  const { js, wait, click, reread, set, shot, key } = page;
  // Demo 1 user-facing boundary: Jay / Windstorms creation controls and Harvesting / Habitat lenses are gated in Demo 1.
  const boundary = await js(`(() => {
    const hidden = (sel) => { const e = document.querySelector(sel); return !e || getComputedStyle(e).display === 'none'; };
    return {
      scope: document.body.getAttribute('data-scope'),
      naturalHidden: hidden('#woodland-natural'),
      harvestingHidden: hidden('[data-lens-btn="harvesting"]'),
      habitatHidden: hidden('[data-lens-btn="habitat"]'),
      slotsCount: document.querySelectorAll('#lens-slots-list [data-extension-slot]').length,
    };
  })()`);
  check(boundary.scope === 'demo1' && boundary.naturalHidden && boundary.harvestingHidden && boundary.habitatHidden && boundary.slotsCount === 0,
    tag + ' Demo 1 scope boundary hides Jay/Windstorms builder controls and Harvesting/Habitat lenses');

  // Create custom woodland with Jay + Nearby East Oak + WindthrowV1 + Money On via supported API fixture.
  const before = await js(viewData);
  const made = await js(`fetch('api/multi/woodland/new', {
    method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fence: { sessionId: ${JSON.stringify(before.view.sessionId)}, source: ${JSON.stringify(before.view.source)}, planStateRevision: ${before.view.planStateRevision} },
      choice: 'custom',
      recipe: { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 50, stemsPerHa: 900, seed: 172, speciesMix: 'SitkaPlusEdgeBroadleaves' },
      economyEnabled: true, confirmDiscardUnsaved: true,
      jayAcornDispersal: true, nearbyOakWoodland: true, nearbyOakWoodlandEdge: 2, stormModel: 1,
    }),
  }).then(async r => ({ status: r.status, payload: await r.json() }))`);
  check(made.status === 200, tag + ' custom Jay + Windstorms woodland fixture created (HTTP ' + made.status + ')');
  await reread();
  await wait(`Boolean(document.querySelector('#view25d-host canvas')) && !document.documentElement.classList.contains('busy')`, 'custom woodland rendered');
  const initialView = await js(viewData);
  check(initialView.natural.options.jayAcornDispersal && initialView.natural.options.nearbyOakWoodland &&
    initialView.natural.options.nearbyOakWoodlandEdge === 'East' && initialView.natural.options.stormModel === 'WindthrowV1',
  tag + ' confirmed woodland options reach the committed state');
  await shot('new-woodland');
  await click('#advance');
  await wait("document.querySelector('#year-value').textContent === '1'", 'ecological year 1');
  const storm = await js(viewData);
  check(storm.status === 200 && storm.bytes <= 524288 && storm.natural.latestStorm?.year === 1 &&
    storm.natural.latestOakMast?.year === 1 && storm.natural.latestStorm.fallenStems > 0,
  tag + ' storm and mast commit under the 524288 B soft target (' + storm.bytes + ' B)');
  check(await js("document.querySelector('#alert').textContent.includes('Windstorm · Year 1')"), tag + ' one grouped windstorm alert');
  if (!(await js("document.querySelector('#alert').checkVisibility()"))) await click('#alert-badge');
  await wait("document.querySelector('#alert').checkVisibility()", 'visible woodland alerts');
  const more = await js("Array.from(document.querySelectorAll('#alert [data-alert-action]')).some(b => b.dataset.alertAction === 'toggle-expand')");
  if (more) await click('#alert [data-alert-action="toggle-expand"]');
  check(await js("document.querySelector('#alert').textContent.includes('Oak mast · Year 1')"), tag + ' one grouped oak mast alert');

  if (await js("document.querySelector('#alert-badge').getAttribute('aria-expanded') === 'true'")) await click('#alert-badge');
  const directed = storm.deadwood.find(wood => wood.cause === 'windthrow');
  const bearing = directed ? storm.natural.fallenStemBearings[directed.deathYear] : null;
  const logs0 = await js(standLogs);
  check(Boolean(directed) && bearing === storm.natural.latestStorm.directionDegrees && logs0.fallenLogs > 0,
    tag + ' windthrown fallen stem carries exact blow-towards bearing (' + bearing + ' deg) and 2.5D renders ' + logs0.fallenLogs + ' fallen logs');
  await shot('stand-after-storm');
  await click('#history-open');
  await wait("document.querySelector('[data-history-year=\"0\"]')", 'History Year 0');
  await click('[data-history-year="0"]');
  await wait("document.querySelector('[data-history-section=natural-processes]')");
  check(await js(`(() => {
    const card = document.querySelector('[data-history-section=natural-processes]');
    const rows = Array.from(card.querySelectorAll('tbody tr'));
    return rows.length === 2 && rows.some(row => row.textContent.includes('Windstorm')) && rows.some(row => row.textContent.includes('Oak mast'));
  })()`), tag + ' History contains one row per woodland event');
  await shot('history');
  await click('#history-close');

  // Salvage a windthrown stem in Rack 1 (MA-A) through the Work Plan.
  const salvage = storm.deadwood.find(wood => wood.deadwoodId !== directed.deadwoodId &&
    wood.treeId.startsWith('MA-A-') && wood.cause === 'windthrow');
  assert.ok(salvage, 'a second Rack 1 windthrown stem is available');
  // Salvage choice belongs to the gated Harvesting lens. Verify the default before queuing a supported choice.
  check(!storm.natural.pendingSalvage.length && !storm.natural.approvedSalvage.length &&
    await js("!document.querySelector('#inspect-salvage-choice')"), tag + ' no salvage by default or gated inspector control');
  const queued = await js(`fetch('api/multi/salvage/set', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fence: ${JSON.stringify({ sessionId: storm.view.sessionId, source: storm.source, planStateRevision: storm.view.planStateRevision })},
      deadwoodId: ${JSON.stringify(salvage.deadwoodId)}, choice: 2 })
  }).then(async r => ({ status: r.status, data: await r.json() }))`);
  check(queued.status === 200 && queued.data.stage4.jayWindstorms.pendingSalvage.some(o =>
    o.deadwoodId === salvage.deadwoodId && o.choice === 'KeepForUse'), tag + ' one identified windthrown stem queued for retention');
  await reread();
  await click('[data-pane-button="plan"]');
  await wait(CURRENT_PLAN_READS, 'current plan and pruning quote before approve', 45000);
  await click('#approve');
  await wait("document.querySelector('#approved-total').textContent.includes('1 approved order')");
  check((await js(viewData)).deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId), tag + ' approval leaves the stem in place');
  check(/1 approved order/.test(await js("document.querySelector('#approved-total').textContent")), tag + ' the approved plan holds the salvage order');
  await wait(CURRENT_PLAN_READS, 'current plan and pruning quote before execute', 45000);
  await click('#execute');
  await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await wait("document.getElementById('approved-box').hidden && !document.documentElement.classList.contains('busy') && parseFloat(document.querySelector('#economy-retained').textContent) > 0", 'retained timber');
  const finalView = await js(viewData);
  check(finalView.natural.extractedStems === 1 && !finalView.deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId),
    tag + ' approved Keep for use extracts once and increases retained timber');

  await click('#saves-open');
  await wait("document.querySelector('#saves-dialog').open");
  await set('#save-slot', slot, 'input');
  await click('#save-do');
  await wait(`document.querySelector('#saves-status').textContent.includes('Saved "${slot}"')`, 'Save v3 committed');
  await wait(`document.querySelector('[data-load="${slot}"]')`, 'committed slot list refresh');
  check(await js(`document.querySelector('[data-load="${slot}"]').closest('tr').querySelector('.num').textContent.trim() === '1'`), tag + ' saved and listed in the Saved games dialog');
  return { natural: finalView.natural, deadwood: finalView.deadwood, bearing };
}

async function reload(page, tag, previous) {
  const { js, wait, click, shot } = page;
  await click('#saves-open');
  await wait(`document.querySelector('[data-load="${slot}"]')`, 'slot listed by fresh server');
  await click('[data-load="' + slot + '"]');
  await wait("!document.querySelector('#load-confirm').hidden");
  await click('#load-do');
  await wait("!document.querySelector('#saves-dialog').open && document.querySelector('#year-value').textContent === '1'", 'saved woodland reloaded');
  const data = await js(viewData);
  // The new year is published before its fallen-log meshes finish loading.
  await wait(`(async () => { const d = ${DIAG}; return d?.assets?.ready && !document.querySelector('.view25d-veil') &&
    d.counts.fallenLogs > 0; })()`, 'restored stand and deadwood meshes');
  const logs1 = await js(standLogs);
  check(JSON.stringify(data.natural) === JSON.stringify(previous.natural) &&
    JSON.stringify(data.deadwood) === JSON.stringify(previous.deadwood), tag + ' Save v3 restores settings, events, deadwood, and exposure');
  check(logs1.fallenLogs > 0 && data.natural.fallenStemBearings[1] === previous.bearing,
    tag + ' reload preserves windthrow bearing (' + data.natural.fallenStemBearings[1] + ' deg) and 2.5D fallen logs (' + logs1.fallenLogs + ')');
  check(await js(`${noOverflowExpr('window.innerWidth')}.ok && document.querySelector('#workspace').classList.contains('fullscreen')`),
    tag + ' fullscreen layout with zero horizontal overflow');
  await shot('reloaded');
}

try {
  for (const [width, height] of [[1920, 1080], [1280, 720]]) {
    const tag = width + 'x' + height;
    try {
      const xdg = join(scratch, tag + '-data');
      await mkdir(xdg);
      const previous = await withServer(tag + '-fresh', xdg,
        url => withPage(width, height, tag + '-fresh', url, page => initial(page, tag)));
      await withServer(tag + '-reload', xdg, url => withPage(width, height, tag + '-reload', url, page => reload(page, tag, previous)));
    } catch (error) {
      console.error('FAIL ' + tag + ' ' + maskUrl(error.stack));
      failed++;
    }
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
}
