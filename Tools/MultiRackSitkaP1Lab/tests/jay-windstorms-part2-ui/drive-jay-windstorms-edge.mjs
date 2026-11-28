// Windows Edge CDP witness for /multi. The WSL runner owns the UI server lifecycle.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const [mode, w, h, url, output] = process.argv.slice(2);
const width = Number(w);
const height = Number(h);
const tag = width + 'x' + height + '-' + mode;
const evidence = name => join(output, tag + '-' + name);
const expected = join(output, width + 'x' + height + '-expected.json');
const edge = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

function check(condition, label) {
  assert.ok(condition, label);
  console.log('PASS ' + tag + ' ' + label);
}

async function until(test, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const value = await test();
    if (value) return value;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label);
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const replies = new Map();
  const issues = [];
  socket.addEventListener('message', ({ data }) => {
    const { id, method, params, error, result } = JSON.parse(data);
    if ((method === 'Network.responseReceived' && params.response.status >= 400) ||
        (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) ||
        method === 'Runtime.exceptionThrown' || (method === 'Log.entryAdded' && params.entry.level === 'error'))
      issues.push({ method, params });
    if (id === undefined) return;
    const reply = replies.get(id);
    replies.delete(id);
    if (error) reply.reject(new Error(error.message));
    else reply.resolve(result);
  });
  socket.addEventListener('close', () => {
    for (const { reject } of replies.values()) reject(new Error('Edge CDP disconnected'));
    replies.clear();
  });
  return {
    issues, close: () => socket.close(),
    send: (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      replies.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    }),
  };
}

async function runPage(cdp, work) {
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const navigation = await cdp.send('Page.navigate', { url });
  if (navigation.errorText) throw new Error('Edge navigation failed: ' + navigation.errorText);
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
    await writeFile(evidence(name + '.png'), Buffer.from(image.data, 'base64'));
  };
  await wait("document.querySelectorAll('#year-value').length && document.querySelector('#year-value').textContent === '0' && document.querySelector('#tree-caption').textContent.length > 0", 'initial woodland');
  const key = async (key, code) => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
  };
  return await work({ js, wait, click, set, shot, key });
}

const slot = 'jay-windstorm-v3';
const viewData = `fetch('api/multi/view').then(async response => {
  const raw = await response.text();
  const data = JSON.parse(raw);
  return { bytes: new TextEncoder().encode(raw).length, status: response.status,
    natural: data.stage4.jayWindstorms,
    deadwood: data.stage4.areas.flatMap(area => area.canopy.fallenDeadwood) };
})`;
const glyph = `(() => {
  const log = document.querySelector('#deadwood [data-wind-bearing]');
  const matrix = log?.querySelector('use')?.getScreenCTM();
  const bounds = log?.getBoundingClientRect();
  return matrix && bounds?.width > 0 && bounds.height > 0 && log.checkVisibility()
    ? { id: log.dataset.deadwoodId, bearing: Number(log.dataset.windBearing), transform: log.getAttribute('transform'),
        screenBearing: (Math.atan2(matrix.b, matrix.a) * 180 / Math.PI + 450) % 360 }
    : null;
})()`;

// Seed 172 (40 × 40 m, two lanes) produces both a storm and good oak mast in year 1.
const expectedBearing = 129.3061065673828;

async function checkLayout(js) {
  const layout = await js("({ width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, columns: getComputedStyle(document.querySelector('#workspace')).gridTemplateColumns.trim().split(/\\s+/).length })");
  check(layout.width === width && layout.height === height && layout.scrollWidth <= width && layout.columns <= 3,
    'viewport has ' + layout.columns + ' workspace columns and no horizontal overflow');
}

async function checkHistory({ js, wait, click, shot }) {
  await click('#history-open');
  await wait("document.querySelector('[data-history-year=\"0\"]')", 'History Year 0');
  await click('[data-history-year="0"]');
  await wait("document.querySelector('[data-history-section=natural-processes]')");
  check(await js(`(() => {
    const card = document.querySelector('[data-history-section=natural-processes]');
    const rows = Array.from(card.querySelectorAll('tbody tr'));
    return rows.length === 2 && rows.some(row => row.textContent.includes('Windstorm')) && rows.some(row => row.textContent.includes('Oak mast'));
  })()`), 'History contains one row per woodland event');
  await shot('history');
  await click('#history-close');
}

async function initial(page) {
  const { js, wait, click, set, shot, key } = page;
  await click('#woodland-open');
  await wait("document.querySelector('#woodland-dialog').open && document.querySelector('#wc-custom')", 'New Woodland ready');
  check(await js("!document.querySelector('#woodland-jay').checked && !document.querySelector('#woodland-storm').checked && !document.querySelector('#woodland-nearby-oak').checked && document.querySelector('#woodland-nearby-oak').disabled"),
    'preset defaults off and Nearby requires Jay');
  await click('#wc-custom');
  for (const [selector, value] of Object.entries({
    '#fm-width': '40', '#fm-length': '40', '#fm-lanes': '2', '#fm-age': '50', '#fm-stems-ha': '900',
    '#fm-seed': '172', '#fm-species-mix': 'SitkaPlusEdgeBroadleaves',
  })) await set(selector, value);
  await click('#woodland-jay');
  check(await js("!document.querySelector('#woodland-nearby-oak').disabled"), 'Jay enables the Nearby option');
  await click('#woodland-nearby-oak');
  check(await js("document.querySelector('#woodland-nearby-edge').value === '3'"), 'Nearby defaults to West');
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
  'confirmed woodland options reach the committed state');
  await click('#advance');
  await wait("document.querySelector('#year-value').textContent === '1'", 'ecological year 1');
  const storm = await js(viewData);
  check(storm.status === 200 && storm.bytes <= 524288 && storm.natural.latestStorm?.year === 1 &&
    storm.natural.latestOakMast?.year === 1 && storm.natural.latestStorm.fallenStems > 0,
  'storm and mast commit under the 524288 B soft target (' + storm.bytes + ' B)');
  const more = await js("Array.from(document.querySelectorAll('#alert [data-alert-action]')).some(b => b.dataset.alertAction === 'toggle-expand')");
  if (more) await click('#alert [data-alert-action="toggle-expand"]');
  const alerts = await js("document.querySelector('#alert').textContent");
  for (const title of ['Windstorm · Year 1', 'Oak mast · Year 1']) {
    check(alerts.split(title).length === 2, 'one grouped alert for ' + title);
  }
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
    check(await js(`(() => {
      const slot = document.querySelector(${JSON.stringify(target)});
      slot.scrollIntoView({ block: 'nearest' });
      const pane = document.querySelector('#side').getBoundingClientRect();
      const rect = slot.getBoundingClientRect();
      return rect.bottom > pane.top && rect.top < pane.bottom && rect.bottom > 0 && rect.top < innerHeight;
    })()`), lens + ' shows live ' + slotId + ' readout');
    if (lens !== 'habitat') await shot(lens);
  }
  const firstGlyph = await js(glyph);
  const directed = storm.deadwood.find(wood => wood.deadwoodId === firstGlyph?.id);
  await writeFile(evidence('orientation.json'), JSON.stringify({ expectedBearing, glyph: firstGlyph }, null, 2) + '\n');
  check(firstGlyph && firstGlyph.bearing === storm.natural.fallenStemBearings[directed?.deathYear] &&
    firstGlyph.bearing === storm.natural.latestStorm.directionDegrees && Math.fround(firstGlyph.bearing) === expectedBearing &&
    firstGlyph.transform.startsWith('rotate(' + (firstGlyph.bearing - 90) + ' ') &&
    Math.abs(firstGlyph.screenBearing - expectedBearing) < 0.0001,
  'visible fallen SVG stem uses the known blow-towards bearing ' + expectedBearing);
  await checkLayout(js);
  await shot('habitat');
  await checkHistory(page);

  // Keep a different log so the F32 glyph measured above is still present after the plan and reload.
  await click('[data-lens-btn="harvesting"]');
  const salvage = storm.deadwood.find(wood => wood.deadwoodId !== firstGlyph.id &&
    wood.treeId.startsWith('MA-A-') && wood.cause === 'windthrow');
  assert.ok(salvage, 'a second Lane A windthrown stem is available');
  await click('#quick-id');
  await set('#quick-id', salvage.treeId, 'input');
  await key('Enter', 13);
  await wait("document.querySelector('#inspect-salvage-choice')?.checkVisibility()", 'fallen stem salvage inspector');
  check(await js("document.querySelector('#inspect-salvage-choice').value === '0'"), 'windthrow defaults to leave as fallen deadwood');
  await set('#inspect-salvage-choice', '2');
  await wait("(document.querySelector('#plan-summary')?.textContent || '').includes('1 order pending')", 'salvage pending');
  await click('[data-pane-button="plan"]');
  await click('#approve');
  await wait("document.querySelector('#approved-total').textContent.includes('1 approved order')");
  check((await js(viewData)).deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId), 'approval leaves the stem in place');
  await click('#execute');
  await wait("document.querySelector('#execute-dialog').open && document.querySelector('#execute-text').textContent.includes('windthrown stem')");
  await click('#execute-confirm');
  await wait("(document.querySelector('#economy-retained')?.textContent || '').trim() !== '0.000 m³'", 'retained timber');
  const finalView = await js(viewData);
  check(finalView.natural.extractedStems === 1 && !finalView.deadwood.some(wood => wood.deadwoodId === salvage.deadwoodId),
    'approved Keep for use extracts once and increases retained timber');

  await click('#saves-open');
  await wait("document.querySelector('#saves-dialog').open");
  await set('#save-slot', slot, 'input');
  await click('#save-do');
  await wait(`document.querySelector('#saves-status').textContent.includes('Saved "${slot}"')`, 'Save v3 committed');
  await wait(`document.querySelector('[data-load="${slot}"]')?.closest('tr').querySelector('.slot-ver')?.textContent === 'v3'`,
    'saved slot listed as v3');
  check(true, 'Saved games lists the slot as v3');
  await shot('saved-v3');
  return {
    glyph: firstGlyph, natural: finalView.natural, deadwood: finalView.deadwood,
    retained: await js("document.querySelector('#economy-retained').textContent.trim()"),
  };
}

async function reload(page, previous) {
  const { js, wait, click, shot } = page;
  await click('#saves-open');
  await wait(`document.querySelector('[data-load="${slot}"]')`, 'slot listed by fresh server');
  await click('[data-load="' + slot + '"]');
  await wait("!document.querySelector('#load-confirm').hidden");
  await click('#load-do');
  await wait("!document.querySelector('#saves-dialog').open && document.querySelector('#year-value').textContent === '1'", 'saved woodland reloaded');
  const data = await js(viewData);
  check(JSON.stringify(data.natural) === JSON.stringify(previous.natural) &&
    JSON.stringify(data.deadwood) === JSON.stringify(previous.deadwood) &&
    await js("document.querySelector('#economy-retained').textContent.trim()") === previous.retained,
    'Save v3 restores settings, events, deadwood, exposure, and retained timber');
  await click('[data-lens-btn="habitat"]');
  const restoredGlyph = await js(glyph);
  check(restoredGlyph?.id === previous.glyph.id && restoredGlyph.bearing === previous.glyph.bearing &&
    restoredGlyph.transform === previous.glyph.transform && Math.abs(restoredGlyph.screenBearing - expectedBearing) < 0.0001,
    'reload preserves the rendered SVG orientation');
  await checkLayout(js);
  await shot('reloaded');
  await checkHistory(page);
}

async function run() {
  assert.ok(['save', 'load'].includes(mode), 'use save or load');
  // WSL's Windows localhost relay can become reachable just after the WSL listener starts.
  await until(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (!response) return false;
    await response.body?.cancel();
    assert.equal(response.status, 200, 'WSL UI launch URL responds on Windows');
    return true;
  }, 'Windows localhost relay to the WSL UI');
  const profile = await mkdtemp(join(tmpdir(), 'ccf-jay-edge-'));
  const browser = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {
    windowsHide: true, stdio: 'ignore',
  });
  let result;
  const exited = new Promise(resolve => {
    browser.once('exit', (code, signal) => { result = { code, signal }; resolve(result); });
    browser.once('error', error => { result = { error }; resolve(result); });
  });
  let cdp;
  try {
    const file = await until(async () => {
      if (result) throw result.error ?? new Error('Edge exited at startup: ' + result.code);
      return readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null);
    }, 'Edge DevTools port');
    const port = file.trim().split(/\r?\n/)[0];
    const origin = 'http://127.0.0.1:' + port;
    const version = await (await fetch(origin + '/json/version')).json();
    assert.match(version['User-Agent'], / Edg\//, 'DevTools reports Microsoft Edge');
    console.log(tag + ' ' + version['User-Agent'].match(/Edg\/[\d.]+/)[0]);
    const tabs = await (await fetch(origin + '/json/list')).json();
    cdp = await connect(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
    if (mode === 'save') {
      const previous = await runPage(cdp, initial);
      await writeFile(expected, JSON.stringify(previous));
    } else {
      const previous = JSON.parse(await readFile(expected, 'utf8'));
      await runPage(cdp, page => reload(page, previous));
    }
  } finally {
    if (cdp) {
      // The DevTools connection can close before it replies to Browser.close.
      void cdp.send('Browser.close').catch(() => {});
      await Promise.race([exited, pause(5000, null, { ref: false })]);
      cdp.close();
    }
    const exitedCleanly = result?.code === 0;
    if (!result) { browser.kill(); await exited; }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    if (cdp) {
      const issues = JSON.stringify(cdp.issues, null, 2).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/');
      await writeFile(evidence('browser-errors.json'), issues + '\n');
      check(cdp.issues.length === 0, 'zero console errors and zero HTTP 4xx/5xx');
      check(exitedCleanly, 'Edge closed cleanly');
    }
  }
}

try {
  await run();
} catch (error) {
  console.error('FAIL ' + tag + ' ' + error.stack);
  process.exitCode = 1;
}
