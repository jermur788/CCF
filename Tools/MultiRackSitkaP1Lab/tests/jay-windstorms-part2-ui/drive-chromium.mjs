// Targeted /multi acceptance. Native Chromium via CDP, two viewport sizes, and fresh UI processes on reload.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(process.argv[2]);
const dotnet = '/usr/bin/dotnet';
const chromium = process.env.CHROMIUM || '/usr/bin/chromium';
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
  const server = processFor(dotnet, [join(lab, 'src/Ui/bin/Debug/net8.0/sitkap1-ui.dll'), join(scratch, 'fixture')],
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
  const browser = processFor(chromium, ['--headless=new', '--no-first-run', '--disable-gpu', '--disable-dev-shm-usage',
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
    const wait = (expression, label = expression) => until(() => js(expression), label);
    const click = async selector => {
      await wait("!document.documentElement.classList.contains('busy')", 'UI idle');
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
    await wait("document.querySelectorAll('#year-value').length && document.querySelector('#year-value').textContent === '0' && document.querySelector('#tree-caption').textContent.length > 0", 'initial woodland');
    await assertTutorialOpeningClosed(cdp, 'jay-windstorms ' + tag);
    const key = async (key, code) => {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    };
    return await work({ js, wait, click, set, shot, key });
  } finally {
    const relevant = cdp?.events.filter(({ method, params }) =>
      (method === 'Network.responseReceived' && params.response.status >= 500) ||
      (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) ||
      method === 'Runtime.exceptionThrown' || (method === 'Log.entryAdded' && params.entry.level === 'error'));
    if (cdp) cdp.close();
    await stop(browser, 'SIGTERM');
    if (relevant) {
      await writeFile(join(output, tag + '-browser-errors.json'), maskUrl(JSON.stringify(relevant, null, 2)) + '\n');
      check(relevant.length === 0, tag + ' zero console errors and zero HTTP 5xx');
    }
    await writeFile(join(output, tag + '-chromium.log'), maskUrl(browser.err));
  }
}

const slot = 'jay-windstorm-v3';
const viewData = `fetch('api/multi/view').then(async response => {
  const raw = await response.text();
  const data = JSON.parse(raw);
  return { bytes: new TextEncoder().encode(raw).length, status: response.status,
    source: data.view.source, plan: data.view.approved, natural: data.stage4.jayWindstorms,
    deadwood: data.stage4.areas.flatMap(area => area.canopy.fallenDeadwood) };
})`;
const glyph = `(() => {
  const log = document.querySelector('#deadwood [data-wind-bearing]');
  return log ? { id: log.dataset.deadwoodId, bearing: Number(log.dataset.windBearing), transform: log.getAttribute('transform') } : null;
})()`;

async function initial(page, tag) {
  const { js, wait, click, set, shot, key } = page;
  await click('#woodland-open');
  await wait("document.querySelector('#woodland-dialog').open && document.querySelector('#wc-custom')", 'New Woodland ready');
  check(await js("!document.querySelector('#woodland-jay').checked && !document.querySelector('#woodland-storm').checked && document.querySelector('#woodland-nearby-oak').disabled"),
    tag + ' preset defaults off and Nearby requires Jay');
  await click('#wc-custom');
  for (const [selector, value] of Object.entries({
    '#fm-width': '40', '#fm-length': '40', '#fm-lanes': '2', '#fm-age': '50', '#fm-stems-ha': '900',
    '#fm-seed': '172', '#fm-species-mix': 'SitkaPlusEdgeBroadleaves',
  })) await set(selector, value);
  await click('#woodland-jay');
  await click('#woodland-nearby-oak');
  await set('#woodland-nearby-edge', '2');
  await click('#woodland-storm');
  await click('#woodland-economy');
  await wait("!document.querySelector('#woodland-create').disabled");
  await shot('new-woodland');
  await click('#woodland-create');
  await wait("!document.querySelector('#woodland-dialog').open", 'custom woodland created');
  const initialView = await js(viewData);
  check(initialView.natural.options.jayAcornDispersal && initialView.natural.options.nearbyOakWoodland &&
    initialView.natural.options.nearbyOakWoodlandEdge === 'East' && initialView.natural.options.stormModel === 'WindthrowV1',
  tag + ' confirmed woodland options reach the committed state');
  await click('#advance');
  await wait("document.querySelector('#year-value').textContent === '1'", 'ecological year 1');
  const storm = await js(viewData);
  check(storm.status === 200 && storm.bytes <= 524288 && storm.natural.latestStorm?.year === 1 &&
    storm.natural.latestOakMast?.year === 1 && storm.natural.latestStorm.fallenStems > 0,
  tag + ' storm and mast commit under the 524288 B soft target (' + storm.bytes + ' B)');
  check(await js("document.querySelector('#alert').textContent.includes('Windstorm · Year 1')"), tag + ' one grouped windstorm alert');
  const more = await js("Array.from(document.querySelectorAll('#alert [data-alert-action]')).some(b => b.dataset.alertAction === 'toggle-expand')");
  if (more) await click('#alert [data-alert-action="toggle-expand"]');
  check(await js("document.querySelector('#alert').textContent.includes('Oak mast · Year 1')"), tag + ' one grouped oak mast alert');
  for (const [lens, slotId, expected] of [
    ['regeneration', 'jay-acorn-dispersal', 'East edge'],
    ['harvesting', 'windstorm-salvage', 'Storm Darragh'],
    ['habitat', 'windstorm-deadwood-resilience', 'Stable'],
  ]) {
    await click('[data-lens-btn="' + lens + '"]');
    const target = '[data-extension-slot="' + slotId + '"][data-slot-live=true]';
    await wait(`(() => {
      const slot = document.querySelector(${JSON.stringify(target)});
      return slot?.checkVisibility() && slot.textContent.includes(${JSON.stringify(expected)});
    })()`, lens + ' visible readout');
    check(true, tag + ' ' + lens + ' shows live ' + slotId + ' readout');
  }
  const firstGlyph = await js(glyph);
  const directed = storm.deadwood.find(wood => wood.deadwoodId === firstGlyph?.id);
  check(firstGlyph && firstGlyph.bearing === storm.natural.fallenStemBearings[directed?.deathYear] &&
    firstGlyph.bearing === storm.natural.latestStorm.directionDegrees &&
    firstGlyph.transform.startsWith('rotate(' + (firstGlyph.bearing - 90) + ' '),
  tag + ' fallen SVG stem uses the exact blow-towards bearing');
  await shot('habitat');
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

  // Keep a different log so the F32 glyph measured above is still present after the plan and reload.
  await click('[data-lens-btn="harvesting"]');
  const salvage = storm.deadwood.find(wood => wood.deadwoodId !== firstGlyph.id &&
    wood.treeId.startsWith('MA-A-') && wood.cause === 'windthrow');
  assert.ok(salvage, 'a second Lane A windthrown stem is available');
  await click('#quick-id');
  await set('#quick-id', salvage.treeId, 'input');
  await key('Enter', 13);
  await wait("document.querySelector('#inspect-salvage-choice')?.checkVisibility()", 'fallen stem salvage inspector');
  check(await js("document.querySelector('#inspect-salvage-choice').value === '0'"), tag + ' windthrow defaults to leave as fallen deadwood');
  await set('#inspect-salvage-choice', '2');
  await wait("(document.querySelector('#plan-summary')?.textContent || '').includes('1 order pending')", 'salvage pending');
  await click('[data-pane-button="plan"]');
  await click('#approve');
  await wait("document.querySelector('#approved-total').textContent.includes('1 approved order')");
  check((await js(viewData)).deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId), tag + ' approval leaves the stem in place');
  // Wave 4: the approved Work Plan is the confirmation (it lists the salvage order); Execute then runs at once with no modal.
  check(/1 approved order/.test(await js("document.querySelector('#approved-total').textContent")), tag + ' the approved plan holds the salvage order');
  await click('#execute');
  await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await wait("(document.querySelector('#economy-retained')?.textContent || '').trim() !== '0.000 m³'", 'retained timber');
  const finalView = await js(viewData);
  check(finalView.natural.extractedStems === 1 && !finalView.deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId),
    tag + ' approved Keep for use extracts once and increases retained timber');

  await click('#saves-open');
  await wait("document.querySelector('#saves-dialog').open");
  await set('#save-slot', slot, 'input');
  await click('#save-do');
  await wait(`document.querySelector('#saves-status').textContent.includes('Saved "${slot}"')`, 'Save v3 committed');
  check(true, tag + ' saved through the Saved games dialog');
  return { glyph: firstGlyph, natural: finalView.natural, deadwood: finalView.deadwood };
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
  check(JSON.stringify(data.natural) === JSON.stringify(previous.natural) &&
    JSON.stringify(data.deadwood) === JSON.stringify(previous.deadwood), tag + ' Save v3 restores settings, events, deadwood, and exposure');
  await click('[data-lens-btn="habitat"]');
  check(JSON.stringify(await js(glyph)) === JSON.stringify(previous.glyph), tag + ' reload preserves exact SVG orientation');
  check(await js(`document.documentElement.scrollWidth <= innerWidth + 1 &&
    getComputedStyle(document.querySelector('#workspace')).gridTemplateColumns.trim().split(/\\s+/).length === 2`),
  tag + ' two-column layout with no horizontal overflow');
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
