// Targeted /multi check for Standing Deadwood & Gradual Decay Part 2: the Habitat lens deadwood card (Disabled "not recorded"
// state and the recorded Core numbers), snag and log glyphs with decay cues in the Trees, Harvesting and Habitat lenses (each
// glyph's identity and stage matched to Core), the inspector wording, one annual step, and a Save v3 reload through the Saved
// games dialog. Repair cycle 1 adds the New Woodland opt-in: a woodland started with the box left Off records nothing, one
// started with it ticked records standing deadwood (Habitat card, lineage marker, Scots pine wording) and keeps it through a
// Save v3 reload on a fresh server. Native Chromium via CDP.
//
// Usage: node tests/Ui/standing-deadwood-part2/drive-chromium.mjs <evidence-dir>
// Needs: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release and dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../../shared/tutorial-opening.mjs';

const lab = fileURLToPath(new URL('../../../', import.meta.url));
const output = resolve(process.argv[2]);
const dotnet = process.env.DOTNET || '/usr/bin/dotnet';
const chromium = process.env.CHROMIUM || '/usr/bin/chromium';
const uiDll = join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const fixtureWriter = join(lab, 'tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll');
const slot = 'standing-deadwood-fixture';
const newSlot = 'deadwood-new-woodland';
const pinePreset = 'fm-064-scots-pine-sitka-two-zone-v1';
const marker = '+snag-decay-v1';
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
const scratch = await mkdtemp(join(tmpdir(), 'ccf-standing-deadwood-'));
await mkdir(join(scratch, 'fixture'));
const fixture = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
await cp(join(lab, 'fixtures/derived', fixture), join(scratch, 'fixture', fixture));

async function until(test, label, timeout = 30000) {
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
  const server = processFor(dotnet, [uiDll, join(scratch, 'fixture')], { cwd: lab, env: { ...process.env, XDG_DATA_HOME: xdg } });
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
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 15000);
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
    const key = async (name, code) => {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
    };
    const shot = async name => {
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      await writeFile(join(output, tag + '-' + name + '.png'), Buffer.from(image.data, 'base64'));
    };
    await wait("document.querySelector('#year-value') && document.querySelector('#year-value').textContent === '0' && document.querySelector('#tree-caption').textContent.length > 0", 'initial woodland');
    await assertTutorialOpeningClosed(cdp, 'standing-deadwood ' + tag);
    return await work({ js, wait, click, set, key, shot });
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

// The whole-woodland Core read-out and every deadwood record with its lifecycle, from the page's own server.
const coreData = `fetch('api/multi/view').then(async response => {
  const data = await response.json();
  return { status: response.status, year: data.view.source.ecologicalYear, lifecycle: data.stage4.deadwoodLifecycle ?? null,
    areaModel: data.view.source.areaModelVersion, experimentId: data.view.experiment.experimentId,
    hasLifeKey: JSON.stringify(data.stage4).includes('"life"'),
    records: data.stage4.areas.flatMap(area => area.canopy.fallenDeadwood.map(record => ({ areaId: area.areaId, ...record }))) };
})`;
const card = `(() => {
  const slot = document.querySelector('[data-extension-slot="standing-deadwood"]');
  return slot ? { state: slot.dataset.deadwoodState, visible: slot.checkVisibility(), tag: slot.querySelector('.tag')?.textContent,
    lines: Array.from(slot.querySelectorAll('.slot-live li')).map(li => li.textContent), text: slot.textContent } : null;
})()`;
// Snag crowns and log glyphs drawn on the map, by lane, with their decay stage.
const glyphs = `(() => {
  const lanes = Array.from(document.querySelectorAll('[data-lane-border]')).map(n => n.dataset.laneBorder);
  const snags = Array.from(document.querySelectorAll('#crowns use[href="#ccf-standing-dead"]')).map(u => ({
    tree: u.closest('[data-tree-id]')?.dataset.treeId, area: u.closest('[data-area-id]')?.dataset.areaId ?? null,
    stage: u.dataset.decayStage ?? null, cls: u.getAttribute('class') }));
  const logs = Array.from(document.querySelectorAll('#deadwood g.log')).map(g => ({ id: g.dataset.deadwoodId,
    area: g.closest('[data-lane-layer]')?.dataset.laneLayer ?? g.parentElement?.dataset?.laneDeadwood ?? null,
    stage: g.dataset.decayStage ?? null, cls: g.getAttribute('class'), title: g.querySelector('title')?.textContent ?? '' }));
  return { lanes, snags, logs, chips: Array.from(document.querySelectorAll('#legend-compact-items [data-legend-chip]')).map(c => c.dataset.legendChip) };
})()`;

function expectedCardLines(dl) {
  const w = dl.woodland;
  return [
    dl.postureLabels.Standing + ' (snags): ' + w.standingCount + ' · ' + w.standingVolumeM3.toFixed(3) + ' m³',
    dl.postureLabels.Fallen + ': ' + w.fallenCount + ' · ' + w.fallenVolumeM3.toFixed(3) + ' m³',
    'Coarse deadwood pieces ' + dl.largeDiameterThresholdCm.toFixed(0) + ' cm across or more: ' + w.largeDiameterCount + ' · ' +
      w.largeDiameterVolumeM3.toFixed(3) + ' m³',
    'Decay stages: ' + dl.activeStages.map((stage, i) => dl.stageLabels[stage] + ' ' + w.stageCounts[i]).join(' · '),
    dl.decayedLabel + ': ' + w.decayedThisYearCount + ' this year (' + w.decayedThisYearVolumeM3.toFixed(3) + ' m³) · ' +
      w.decayedTotalCount + ' so far (' + w.decayedTotalVolumeM3.toFixed(3) + ' m³)',
  ];
}

const plainWording = text => !/\[[CEIT]\]/.test(text) && !/calibration/i.test(text);
// The five active stage names in Core order; a glyph's dw-stage-N class is its stage's index in this list.
const dlStages = data => data.lifecycle.activeStages;

async function disabledState(page, tag) {
  const { js, wait, click, shot } = page;
  await click('[data-lens-btn="habitat"]');
  const shown = await wait(`(() => { const c = ${card}; return c && c.visible && c.state === 'not-recorded' ? c : null; })()`,
    'Disabled deadwood card');
  check(shown.lines.slice(0, 5).every(line => line.endsWith('Not recorded in this woodland')) && shown.tag === 'Not recorded',
    tag + ' Disabled woodland: every deadwood measure reads "Not recorded in this woodland"');
  check(!shown.lines.some(line => /:\s*0(\s|$|\.)/.test(line)) && plainWording(shown.text),
    tag + ' Disabled card shows no measured zero and no evidence tags');
  const data = await js(coreData);
  check(data.status === 200 && data.lifecycle === null && !data.hasLifeKey, tag + ' Disabled payload has no deadwood lifecycle (absent, not zero)');
  check(await js("document.querySelectorAll('[data-decay-stage]').length === 0"), tag + ' Disabled map draws no decay stages');
  await shot('disabled-habitat');
}

const slotText = id => `(() => { const e = document.querySelector('[data-extension-slot="${id}"]');
  return e ? { live: e.getAttribute('data-slot-live'), text: e.textContent } : null; })()`;
const recordedCard = `(() => { const c = ${card}; return c && c.visible && c.state === 'recorded' ? c : null; })()`;

async function reopenHabitat(page) {
  await page.click('[data-lens-btn="woodland"]');
  await page.click('[data-lens-btn="habitat"]');
}

// Repair finding 4: start a Scots pine preset woodland through New Woodland with the standing deadwood box left Off or ticked.
async function startWoodland(page, tag, standingDeadwood) {
  const { js, wait, click, shot } = page;
  // The dialog rebuilds its choices (and resets every box) when its options arrive from Core, so mark the previous opening's
  // radios and wait for freshly built ones before clicking anything.
  await js("document.querySelectorAll('#woodland-choices input').forEach(input => { input.dataset.stale = '1'; })");
  await click('#woodland-open');
  await wait(`(() => { const r = document.querySelector('#wc-preset-${pinePreset}');
    return document.querySelector('#woodland-dialog').open && r && !r.dataset.stale; })()`, 'New Woodland options loaded');
  const box = await js(`(() => { const b = document.querySelector('#woodland-standing-deadwood');
    return b ? { checked: b.checked, visible: b.checkVisibility(), label: b.closest('label').textContent.trim() } : null; })()`);
  check(box && box.visible && !box.checked && box.label === 'Standing deadwood and gradual decay (experimental)' && plainWording(box.label),
    tag + ' New Woodland offers "Standing deadwood and gradual decay (experimental)", Off when the dialog opens');
  await click('#wc-preset-' + pinePreset);
  if (standingDeadwood) await click('#woodland-standing-deadwood');
  check(await js(`document.querySelector('#wc-preset-${pinePreset}').checked`) &&
    await js("document.querySelector('#woodland-standing-deadwood').checked") === standingDeadwood,
    tag + ' Scots pine preset chosen and the standing deadwood box ' + (standingDeadwood ? 'ticked' : 'left Off'));
  await wait("!document.querySelector('#woodland-create').disabled", 'woodland preview');
  if (standingDeadwood) await shot('new-woodland-opt-in');
  await click('#woodland-create');
  await wait("!document.querySelector('#woodland-dialog').open || !document.querySelector('#woodland-confirm-box').hidden", 'woodland started');
  if (await js("document.querySelector('#woodland-dialog').open")) await click('#woodland-confirm-discard');
  await wait("!document.querySelector('#woodland-dialog').open && document.querySelector('#year-value').textContent === '0'", 'new woodland at Year 0');
  const data = await js(coreData);
  check(data.year === 0 && data.experimentId.includes('scots-pine'), tag + ' the new Scots pine woodland is the active session (' + data.experimentId + ')');
  return data;
}

async function optIn(page, tag, xdg) {
  const { js, wait, click, set, shot } = page;
  // Left Off (the default): nothing is recorded and the Scots pine card keeps its unchanged log wording.
  const off = await startWoodland(page, tag, false);
  check(off.status === 200 && off.lifecycle === null && !off.hasLifeKey && !off.areaModel.includes('snag-decay'),
    tag + ' a woodland started with the box Off records no standing deadwood (no state, no read-out, no lineage marker)');
  await reopenHabitat(page);
  const offCard = await wait(`(() => { const c = ${card}; return c && c.visible && c.state === 'not-recorded' ? c : null; })()`, 'Off card');
  check(offCard.lines.slice(0, 5).every(line => line.endsWith('Not recorded in this woodland')),
    tag + ' its Habitat card reads "Not recorded in this woodland"');
  const offPine = await wait(`(() => { const s = ${slotText('sensitive-wet-ground')}; return s && s.live === 'true' ? s : null; })()`, 'pine slot');
  check(offPine.text.includes('Scots pine deadwood logs: 0'), tag + ' without standing deadwood the Scots pine card keeps "Scots pine deadwood logs"');

  // Ticked: the woodland records standing deadwood from Year 0; the Habitat card shows the Core figures, never "Not recorded".
  const on = await startWoodland(page, tag, true);
  check(on.status === 200 && on.lifecycle && on.lifecycle.model === 'SnagDecayV1' && on.lifecycle.ecologicalYear === 0 &&
    on.areaModel.endsWith(marker), tag + ' a woodland started with the box ticked records standing deadwood (SnagDecayV1, Year 0, ' + marker + ')');
  await reopenHabitat(page);
  const onCard = await wait(recordedCard, 'recorded card');
  check(JSON.stringify(onCard.lines.slice(0, 5)) === JSON.stringify(expectedCardLines(on.lifecycle)) && plainWording(onCard.text),
    tag + ' its Habitat card shows the Core standing deadwood figures');
  const onPine = await wait(`(() => { const s = ${slotText('sensitive-wet-ground')}; return s && s.live === 'true' ? s : null; })()`, 'pine slot');
  check(onPine.text.includes('Scots pine deadwood records: ') && !onPine.text.includes('deadwood logs'),
    tag + ' with standing deadwood recorded the Scots pine card says "Scots pine deadwood records" (finding 6)');
  await shot('opt-in-habitat');
  // Money On starts a fresh Year-0 session of the same stand (MultiSessionHost.BuildFreshFromActive): it keeps the choice.
  await click('#economy-toggle');
  await wait("document.querySelector('#economy-toggle-dialog').open", 'Money dialog');
  await click('#economy-toggle-confirm');
  const money = await until(async () => {
    const d = await js(coreData);
    return d.areaModel.includes('+economy-v1') ? d : null;
  }, 'Money On session');
  check(money.year === 0 && money.experimentId === on.experimentId && money.lifecycle && money.lifecycle.model === 'SnagDecayV1' &&
    money.areaModel.endsWith('+economy-v1' + marker), tag + ' turning Money On (a fresh Year-0 session of the same stand) keeps standing deadwood recorded');
  await wait("/Money:\\s*On/.test(document.querySelector('#economy-toggle').textContent) && " +
    "document.querySelector('#year-value').textContent === '0'", 'Money On applied in the page');
  for (let year = 1; year <= 3; year++) {
    await click('#advance');
    await wait(`document.querySelector('#year-value').textContent === '${year}'`, 'ecological year ' + year);
  }
  const later = await js(coreData);
  await reopenHabitat(page);
  const laterCard = await wait(`(() => { const c = ${recordedCard}; return c && c.lines.length >= 5 &&
    ${JSON.stringify(JSON.stringify(expectedCardLines(later.lifecycle)))} === JSON.stringify(c.lines.slice(0, 5)) ? c : null; })()`, 'card after 3 years');
  check(later.lifecycle.ecologicalYear === 3 && laterCard, tag + ' three years on the card shows the new Core figures exactly');
  await click('#saves-open');
  await wait("document.querySelector('#saves-dialog').open");
  await set('#save-slot', newSlot, 'input');
  await click('#save-do');
  await wait(`document.querySelector('#saves-status').textContent.includes('Saved "${newSlot}"')`, 'opt-in Save v3 committed');
  await click('#saves-close').catch(() => {});
  const file = await readFile(join(xdg, 'ccf-multi-2d-saves', newSlot + '.ccf2d.json'), 'utf8');
  check(file.includes('"schemaVersion":3') && file.includes(marker + '"') && file.includes('"standingDeadwood":{"blockVersion":1,"data":{"model":"SnagDecayV1"'),
    tag + ' the Save v3 file records the opt-in in its header lineage and carries the standingDeadwood block');
  return later;
}

async function reloadOptIn(page, tag, previous) {
  const { js, wait } = page;
  await loadSlot(page, newSlot, 3);
  const data = await js(coreData);
  check(JSON.stringify(data.lifecycle) === JSON.stringify(previous.lifecycle) && data.areaModel === previous.areaModel &&
    data.areaModel.endsWith(marker), tag + ' a fresh server reloads the opted-in woodland with its standing deadwood and lineage');
  await reopenHabitat(page);
  const shown = await wait(recordedCard, 'reloaded opt-in card');
  check(JSON.stringify(shown.lines.slice(0, 5)) === JSON.stringify(expectedCardLines(previous.lifecycle)), tag + ' and the same Habitat card');
}

async function loadSlot(page, name, year) {
  const { wait, click } = page;
  await click('#saves-open');
  await wait(`document.querySelector('[data-load="${name}"]')`, 'slot listed');
  await click('[data-load="' + name + '"]');
  await wait("!document.querySelector('#load-confirm').hidden");
  await click('#load-do');
  await wait(`!document.querySelector('#saves-dialog').open && document.querySelector('#year-value').textContent === '${year}'`, 'woodland loaded');
}

async function checkMap(page, tag, lens, data) {
  const { js, wait, click } = page;
  await click('[data-lens-btn="' + lens + '"]');
  await wait(`document.querySelector('#workspace').getAttribute('data-lens') === '${lens}'`);
  const drawn = await js(glyphs);
  const lanes = new Set(drawn.lanes);
  const standing = data.records.filter(r => lanes.has(r.areaId) && r.life && r.life.posture === 'Standing' && r.life.stage !== 'CompleteBreakdown');
  const fallen = data.records.filter(r => lanes.has(r.areaId) && r.life && r.life.posture === 'Fallen' && r.life.stage !== 'CompleteBreakdown');
  // Repair finding 7: every snag crown is matched to its own Core stem (lane, tree and decay stage), not only counted.
  const sorted = rows => rows.map(row => JSON.stringify(row)).sort();
  const drawnSnags = sorted(drawn.snags.map(s => [s.area, s.tree, s.stage]));
  const coreSnags = sorted(standing.map(r => [r.areaId, r.treeId, r.life.stage]));
  check(drawn.snags.length === standing.length && standing.length > 0 && drawn.snags.every(s => s.area && s.tree && s.stage) &&
    JSON.stringify(drawnSnags) === JSON.stringify(coreSnags) &&
    drawn.snags.every(s => s.cls.includes('dw-stage-' + dlStages(data).indexOf(s.stage))),
  tag + ' ' + lens + ' lens: one bare snag crown per standing stem in the visible lanes (' + standing.length +
    '), each on its own tree with its Core decay stage');
  const drawnLogs = sorted(drawn.logs.map(l => [l.id, l.stage]));
  const coreLogs = sorted(fallen.map(r => [r.deadwoodId, r.life.stage]));
  check(JSON.stringify(drawnLogs) === JSON.stringify(coreLogs) && fallen.length > 0 &&
    drawn.logs.every(l => l.cls.includes('dw-stage-' + dlStages(data).indexOf(l.stage)) && plainWording(l.title)),
  tag + ' ' + lens + ' lens: exactly the fallen, still-decaying stems are logs (' + fallen.length + '), each with its Core decay stage');
  const stages = new Set([...drawn.snags.map(s => s.stage), ...drawn.logs.map(l => l.stage)]);
  check(stages.size >= 3, tag + ' ' + lens + ' lens: decay cues span ' + stages.size + ' stages');
  check(drawn.chips.includes('standing-dead') && drawn.chips.includes('fallen-log'), tag + ' ' + lens + ' lens key lists snags and logs');
  return { standing, fallen };
}

async function inspect(page, treeId) {
  const { js, wait, click, set, key } = page;
  await click('[data-lens-btn="habitat"]');
  await click('#quick-id');
  await set('#quick-id', treeId, 'input');
  await key('Enter', 13);
  await wait(`document.querySelector('#insp-id')?.textContent === ${JSON.stringify(treeId)}`, 'inspected ' + treeId);
  return js("document.querySelector('#insp-facts').textContent");
}

async function recorded(page, tag) {
  const { js, wait, click, set, shot } = page;
  await loadSlot(page, slot, 51);
  const data = await js(coreData);
  const dl = data.lifecycle;
  check(data.status === 200 && dl && dl.model === 'SnagDecayV1' && dl.ecologicalYear === 51, tag + ' loaded woodland records standing deadwood (Year 51)');
  await click('[data-lens-btn="habitat"]');
  const shown = await wait(`(() => { const c = ${card}; return c && c.visible && c.state === 'recorded' ? c : null; })()`, 'recorded card');
  const expected = expectedCardLines(dl);
  check(JSON.stringify(shown.lines.slice(0, 5)) === JSON.stringify(expected),
    tag + ' Habitat card shows the Core standing, fallen, >= 20 cm, five-stage and decayed-into-forest-floor figures exactly');
  check(dl.woodland.standingCount > 0 && dl.woodland.fallenCount > 0 && dl.woodland.largeDiameterCount > 0 &&
    dl.woodland.decayedTotalCount > 0 && dl.woodland.stageCounts.filter(n => n > 0).length >= 4,
  tag + ' the woodland holds snags, logs, coarse pieces, four or more stages and stems already decayed into the forest floor');
  check(plainWording(shown.text) && shown.text.includes('Standing deadwood') && shown.text.includes('Fallen deadwood') &&
    shown.text.includes('Decayed into forest floor'), tag + ' plain natural wording, zero evidence tags or calibration terms');
  await shot('recorded-habitat');
  const maps = {};
  for (const lens of ['habitat', 'trees', 'harvesting']) maps[lens] = await checkMap(page, tag, lens, data);
  await shot('recorded-harvesting');

  // Inspector wording for a standing snag, a fallen log and a stem already decayed into the forest floor.
  const snag = maps.habitat.standing.find(r => r.cause === 'DensitySuppression');
  const log = maps.habitat.fallen.find(r => r.cause === 'DensitySuppression' && r.life.fallYear > r.deathYear) || maps.habitat.fallen[0];
  const gone = data.records.find(r => r.life && r.life.stage === 'CompleteBreakdown');
  const snagFacts = await inspect(page, snag.treeId);
  check(snagFacts.includes('Standing deadwood · ' + dl.stageLabels[snag.life.stage]) && snagFacts.includes('Died from overcrowding'),
    tag + ' inspector: a snag reads "Standing deadwood · ' + dl.stageLabels[snag.life.stage] + '" and "Died from overcrowding"');
  const logFacts = await inspect(page, log.treeId);
  check(logFacts.includes('Fallen deadwood · ' + dl.stageLabels[log.life.stage]) && logFacts.includes(log.life.remainingVolumeM3.toFixed(3) + ' m³ left') &&
    log.life.entryKind === 'NaturalDeath' && logFacts.includes('Snag fell') && logFacts.includes('year ' + log.life.fallYear),
  tag + ' inspector: a fallen snag reads "Fallen deadwood · ' + dl.stageLabels[log.life.stage] + '", its remaining volume and the year it fell');
  const goneFacts = await inspect(page, gone.treeId);
  check(goneFacts.includes('Decayed into forest floor in year ' + gone.life.decayedYear) && plainWording(snagFacts + logFacts + goneFacts),
    tag + ' inspector: a broken-down stem reads "Decayed into forest floor in year ' + gone.life.decayedYear + '"');
  await shot('inspector');

  // One annual step: the card follows the new Core figures and the fresh felled log decays for the first time.
  const felled = data.records.find(r => r.cause === 'fell' && r.deathYear === 51);
  check(felled && felled.life.posture === 'Fallen' && felled.life.stage === 'Fresh' && felled.life.remainingVolumeM3 === felled.estimatedVolumeM3,
    tag + ' the stem felled and left this year is already shown as fresh fallen deadwood');
  await click('#advance');
  await wait("document.querySelector('#year-value').textContent === '52'", 'ecological year 52');
  const next = await js(coreData);
  await click('[data-lens-btn="woodland"]');
  await click('[data-lens-btn="habitat"]');
  const after = await wait(`(() => { const c = ${card}; return c && c.visible && c.state === 'recorded' ? c : null; })()`, 'card after advance');
  check(next.lifecycle.ecologicalYear === 52 && JSON.stringify(after.lines.slice(0, 5)) === JSON.stringify(expectedCardLines(next.lifecycle)),
    tag + ' after one year the card shows the new Core figures exactly');
  const decayed = next.records.find(r => r.deadwoodId === felled.deadwoodId);
  check(decayed.life.remainingVolumeM3 < felled.life.remainingVolumeM3 && Math.abs(decayed.life.remainingVolumeM3 / felled.estimatedVolumeM3 - 0.94) < 0.002,
    tag + ' the felled log lost about 6% of its volume in its first year on the ground');

  // Save v3 through the Saved games dialog for the reload check.
  await click('#saves-open');
  await wait("document.querySelector('#saves-dialog').open");
  await set('#save-slot', 'deadwood-year-52', 'input');
  await click('#save-do');
  await wait(`document.querySelector('#saves-status').textContent.includes('Saved "deadwood-year-52"')`, 'Save v3 committed');
  check(true, tag + ' saved the recorded woodland through the Saved games dialog');
  await click('#saves-close').catch(() => {});
  return next.lifecycle;
}

async function reload(page, tag, previous) {
  const { js, wait, click } = page;
  await loadSlot(page, 'deadwood-year-52', 52);
  const data = await js(coreData);
  check(JSON.stringify(data.lifecycle) === JSON.stringify(previous), tag + ' a fresh server reloads the identical standing deadwood read-out');
  await click('[data-lens-btn="habitat"]');
  const shown = await wait(`(() => { const c = ${card}; return c && c.visible && c.state === 'recorded' ? c : null; })()`, 'reloaded card');
  check(JSON.stringify(shown.lines.slice(0, 5)) === JSON.stringify(expectedCardLines(previous)), tag + ' and the same Habitat card');
  check(await js(`document.documentElement.scrollWidth <= innerWidth + 1`), tag + ' no horizontal overflow');
}

try {
  const writer = execFileSync(dotnet, [fixtureWriter, '--write-standing-deadwood-fixture', join(scratch, 'seed')], { encoding: 'utf8' });
  console.log(writer.trim());
  for (const [width, height] of [[1920, 1080], [1280, 720]]) {
    const tag = width + 'x' + height;
    try {
      const xdg = join(scratch, tag + '-data');
      await mkdir(join(xdg, 'ccf-multi-2d-saves'), { recursive: true, mode: 0o700 });
      await cp(join(scratch, 'seed', slot + '.ccf2d.json'), join(xdg, 'ccf-multi-2d-saves', slot + '.ccf2d.json'));
      let opted = null;
      const previous = await withServer(tag + '-fresh', xdg, url => withPage(width, height, tag + '-fresh', url, async page => {
        await disabledState(page, tag);
        opted = await optIn(page, tag, xdg);
        return recorded(page, tag);
      }));
      await withServer(tag + '-reload', xdg, url => withPage(width, height, tag + '-reload', url, async page => {
        await reload(page, tag, previous);
        await reloadOptIn(page, tag, opted);
      }));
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
