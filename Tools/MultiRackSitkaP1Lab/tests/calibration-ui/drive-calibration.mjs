#!/usr/bin/env node
// Calibration Workbench browser driver: real mouse input in headless Chromium on a fresh server, with the mock chat only (no
// model is called). It plays the owner's own question in the game page the workbench shows: mark a Crop Tree, look at its
// competitors, fell them, move on four years and again, and see what the rules suggest each time.
//   node tests/calibration-ui/drive-calibration.mjs [--sizes 1920x1080,1280x720] [--shots DIR]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, findVisibleStandTree, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';
import { fakeT3 } from './fake-t3.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const SHOTS = opt('shots', '');
const SIZES = opt('sizes', '1920x1080,1280x720').split(',').map((s) => s.split('x').map(Number));
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const FAKE_MICROPHONE = ['--use-fake-device-for-media-stream']; // Chromium's own beeps

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passes = 0;
const failures = [];
let label = '';
function check(ok, title, detail) {
  if (ok) { passes++; console.log(`PASS [${label}] ${title}`); }
  else { failures.push(`[${label}] ${title}`); console.log(`FAIL [${label}] ${title}${detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 600)}`); }
  return Boolean(ok);
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('websocket failed')), { once: true }); });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const m = JSON.parse(event.data);
      if (m.id && cdp.pending.has(m.id)) {
        const { resolve, reject } = cdp.pending.get(m.id);
        cdp.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method) for (const l of cdp.listeners) l(m);
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch { /* closed */ } }
}

async function freePort() {
  const net = await import('node:net');
  for (;;) {
    const port = await new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
    if (!PROTECTED_PORTS.includes(String(port))) return port;
  }
}

// CHROMIUM (or CHROME / EDGE) wins when set; otherwise the shared default, else the usual Linux install paths, so the driver
// runs without a hand-set variable on machines where Chromium is installed as chromium-browser.
function chromiumExecutable() {
  const preferred = defaultChromiumExecutable();
  if (process.env.CHROMIUM || process.env.CHROME || process.env.EDGE || existsSync(preferred)) return preferred;
  return ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/snap/bin/chromium'].find((path) => existsSync(path)) || preferred;
}

async function launchChromium(width, height) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-calib-chromium-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(chromiumExecutable(), [...chromiumLaunchArgs(width, height), ...FAKE_MICROPHONE, '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
  }
  if (!target) { child.kill('SIGKILL'); throw new Error('Chromium exposed no page target'); }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  const stop = async () => {
    cdp.close();
    child.kill('SIGTERM');
    await new Promise((r) => { const t = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5000); child.once('exit', () => { clearTimeout(t); r(); }); });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chromium's last writes */ }
  };
  return { cdp, stop };
}


const GAME = `document.getElementById('game').contentDocument`;

async function runSize(width, height) {
  label = `${width}x${height}`;
  const casebook = await mkdtemp(join(tmpdir(), 'ccf-calib-cb-'));
  const emptyBin = await mkdtemp(join(tmpdir(), 'ccf-calib-bin-'));
  const t3 = await fakeT3(emptyBin);
  try {
    await withFreshServer(async ({ baseUrl }) => {
      const { cdp, stop } = await launchChromium(width, height);
      const errors = [];
      const contexts = new Map(); // frame ID -> its page's own script context
      try {
        cdp.on((m) => {
          const hide = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<cap>/');
          if (m.method === 'Runtime.executionContextCreated' && m.params.context.auxData?.isDefault) contexts.set(m.params.context.auxData.frameId, m.params.context.id);
          if (m.method === 'Runtime.exceptionThrown') errors.push('exception ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
          if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
          if (m.method === 'Log.entryAdded' && (m.params.entry.level === 'error' || /Content Security Policy/i.test(m.params.entry.text))) errors.push('log ' + hide(m.params.entry.text));
          if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push('http ' + m.params.response.status + ' ' + hide(m.params.response.url));
        });
        for (const domain of ['Runtime', 'Log', 'Page', 'Network']) await cdp.send(domain + '.enable');
        const run = async (expression, extra = {}) => {
          const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, ...extra });
          if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
          return r.result.value;
        };
        const gameContext = async () => {
          const child = (await cdp.send('Page.getFrameTree')).frameTree.childFrames?.[0];
          return contexts.get(child.frame.id);
        };
        const inGame = async (expression) => run(expression, { contextId: await gameContext() });
        const waitFor = async (expression, what, timeoutMs = 25000, evaluate = run) => {
          const deadline = Date.now() + timeoutMs;
          while (Date.now() < deadline) {
            if (await evaluate(expression).catch(() => false)) return;
            await sleep(100);
          }
          await shot('stopped');
          check(false, 'waited for ' + what, errors.slice(0, 5));
          throw new Error('stopped at: ' + what); // later steps depend on this one
        };
        const shot = async (name) => {
          if (!SHOTS) return;
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
          await writeFile(join(SHOTS, `${label}-${name}.png`), Buffer.from(data, 'base64'));
        };
        const mouse = async (x, y) => {
          const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
          await cdp.send('Input.dispatchMouseEvent', { ...base, type: 'mouseMoved', button: 'none' });
          await cdp.send('Input.dispatchMouseEvent', { ...base, type: 'mousePressed', buttons: 1 });
          await cdp.send('Input.dispatchMouseEvent', { ...base, type: 'mouseReleased', buttons: 0 });
        };
        // A real click on the middle of a control that must be the top element there. In the game it is offset by the frame.
        const click = async (selector, game = false) => {
          const find = `(() => { const doc = ${game ? GAME : 'document'}; const e = doc.querySelector(${JSON.stringify(selector)}); if (!e) return null;
            e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
            const top = doc.elementFromPoint(x, y); const f = ${game ? "document.getElementById('game').getBoundingClientRect()" : '{ x: 0, y: 0 }'};
            return { x: x + f.x, y: y + f.y, ok: r.width > 0 && !e.disabled && Boolean(top && (e.contains(top) || top.contains(e))) }; })()`;
          await waitFor(`(${find} || {}).ok`, 'control ' + selector);
          const at = await run(find);
          await mouse(at.x, at.y);
        };
        const text = (selector) => run(`(document.querySelector(${JSON.stringify(selector)}) || {}).textContent || ''`);
        const gameText = (selector) => run(`(${GAME}.querySelector(${JSON.stringify(selector)}) || {}).textContent || ''`);
        const state = () => run(`fetch('api/calibration/state').then((r) => r.json())`);
        const gameState = (expression) => inGame(`import(new URL('multi/store.js', location.href)).then(({ state, selectedId }) => (${expression}))`);
        const ready = () => waitFor(`document.body.dataset.ready === 'true'`, 'the game page on the test stand', 60000);
        // A real click on a tree of the 2.5D map.
        const clickTree = async (predicate) => {
          const contextId = await gameContext();
          // The map may still be drawing its first frames on a busy machine, so look again for a while.
          let tree = null;
          for (let i = 0; i < 40 && !tree; i++) {
            if (i > 0) await sleep(500);
            tree = await findVisibleStandTree({ send: (method, params) => cdp.send(method, { ...params, contextId }) }, null, predicate);
          }
          if (!tree) throw new Error('no visible tree for ' + predicate.slice(0, 80));
          const f = await run(`(() => { const r = document.getElementById('game').getBoundingClientRect(); return { x: r.x, y: r.y }; })()`);
          await mouse(tree.x + f.x, tree.y + f.y);
          return tree;
        };
        const fits = async (what) => {
          const page = await run(noOverflowExpr(width));
          const side = await run(`(() => { const s = document.querySelector('.side-body'); return s.scrollWidth <= s.clientWidth + 1; })()`);
          check(page.ok && side, what + ': nothing runs off the page or the panel', { page, side });
        };
        // Rows of the game's competitor list that show whole, as the player first sees them: not under the Fell foot, not scrolled.
        const rowsInView = () => run(`(() => { const doc = ${GAME}; const rows = [...doc.querySelectorAll('#competition-content .comp-row')];
          return { rows: rows.length, whole: rows.filter((row) => { const r = row.getBoundingClientRect();
            return [r.top + 2, r.bottom - 2].every((y) => row.contains(doc.elementFromPoint(r.x + r.width / 2, y))); }).length }; })()`);
        await journey({ rowsInView, cdp, baseUrl, run, inGame, waitFor, shot, click, clickTree, text, gameText, state, gameState, ready, fits, casebook, t3 });
        // The journey types one wrong tree name on purpose: that one refusal, and Chromium's own line about it, are expected.
        const wrongName = errors.filter((e) => /^http 409 .*compare\?a=.*&b=R9-99$/.test(e)).length;
        // The compared competitor is felled in the journey; a read already on its way for it may be refused (the page copes).
        const felled = (e) => /^http 409 .*compare\?a=MA-A-0001&b=MA-A-0002$/.test(e);
        let refusals = wrongName + errors.filter(felled).length;
        const real = errors.filter((e) => !/favicon/.test(e) && !/b=R9-99$/.test(e) && !felled(e) && !(/status of 409/.test(e) && refusals-- > 0));
        check(wrongName === 1, 'only the wrong tree name was refused', wrongName);
        check(real.length === 0, 'no console, network or policy error in the whole run', real.slice(0, 6));
      } finally { await stop(); }
    }, { label: 'calib', env: { SITKAP1_CALIBRATION_TEST_MODE: 'mock-chat-provider', SITKAP1_CALIBRATION_TEST_CLI_PATH: emptyBin, SITKAP1_CALIBRATION_TEST_T3_FOLDER: t3.folder, CCF_BUILD_PROJECT: t3.folder, CCF_BUILD_BASE: 'b'.repeat(40), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', CCF_CALIBRATION_CASEBOOK_DIR: join(casebook, 'book') } });
  } finally {
    rmSync(casebook, { recursive: true, force: true });
    rmSync(emptyBin, { recursive: true, force: true });
  }
}

async function journey(t) {
  const { rowsInView, cdp, baseUrl, run, waitFor, shot, click, clickTree, text, gameText, state, gameState, ready, fits, casebook, t3 } = t;
  await cdp.send('Page.navigate', { url: baseUrl + 'calibration' });
  await ready();
  check(await gameState('state.candidateFilter.crop && state.view.areas.length === 2 && !document.getElementById("intro-screen").open && document.getElementById("start-menu").hidden'),
    'opens straight on the test stand in the game’s own map, with the Crop candidate rings on');
  await waitFor(`/Crop and/.test(document.getElementById('status').textContent)`, 'the first summary');
  await fits('start');
  check(await run(`new Set([...document.querySelectorAll('.tab')].map((t) => Math.round(t.getBoundingClientRect().top))).size === 1`), 'all the tabs sit on one line');
  await sleep(1500);
  await shot('1-start');

  // Mark a Crop Tree on the map; the game shows its competitors.
  const first = await state();
  const candidates = first.snapshot.trees.filter((x) => x.cropCandidate).map((x) => x.treeId);
  const crop = await clickTree(`${JSON.stringify(candidates)}.includes(t.treeId)`);
  const cropLabel = first.snapshot.trees.find((x) => x.treeId === crop.treeId).label;
  await waitFor(`(document.getElementById('inspect-title') || {}).textContent?.startsWith(${JSON.stringify(cropLabel + ' ')})`, 'the panel to follow the tree clicked on the map');
  check(/main competitors/.test(await text('#bigger-competitors')), 'the panel says at a glance whether its competitors are bigger', await text('#bigger-competitors'));
  check(/Crop candidate\? Yes/.test(await text('#crop-verdict')), 'the panel says why the clicked tree is a candidate');
  await waitFor(`${GAME}.querySelectorAll('#competition-content .comp-row').length > 0`, 'the competitors before marking');
  await sleep(800);
  await shot('1b-selected');
  const clicked = await rowsInView();
  check(clicked.rows === 5 && clicked.whole === 5, 'a tree just clicked shows its five competitors without scrolling', clicked);
  await click('#crop-button', true);
  await waitFor(`document.getElementById('latest').textContent.includes(${JSON.stringify('Marked ' + cropLabel + ' as a Crop Tree')})`, 'the mark made in the game reported by the panel');
  await waitFor(`${GAME}.querySelectorAll('#competition-content input[data-draft]').length > 0`, 'the competitor list');
  await sleep(1200);
  await shot('2-crop-and-competitors');
  const marked = await rowsInView();
  check(marked.rows === 5 && marked.whole === 5, 'a marked Crop Tree shows its five competitors without scrolling', marked);
  check((await text('#latest')).length < 160, 'what just changed fits in a short card, not a paragraph', await text('#latest'));

  // Compare it with one of its own numbered competitors: on the map, in the game's list, as a chip and by name. On the map and
  // in the list the same click normally ticks the tree for Fell; while comparing it must not.
  const five = await run(`[...${GAME}.querySelectorAll('#competition-content input[data-draft]')].map((b) => b.dataset.draft)`);
  const labelOf = (id) => first.snapshot.trees.find((x) => x.treeId === id).label;
  const compared = (id) => waitFor(`(document.getElementById('compare-title') || {}).textContent === ${JSON.stringify(cropLabel + ' vs ')} + ${JSON.stringify(labelOf(id))}`, 'the comparison with ' + labelOf(id));
  const untouched = async () => (await gameState('selectedId()')) === crop.treeId && (await run(`${GAME}.querySelectorAll('#competition-content input[data-draft]:checked').length`)) === 0;
  await click('.tab[data-panel="tree"]');
  await click('#compare-with');
  await t.waitFor(`document.body.classList.contains('calibration-picking')`, 'the map to wait for a tree', 10000, t.inGame);
  await fits('Compare chooser');
  await shot('2b-compare-chooser');
  const rival = await clickTree(`${JSON.stringify(five)}.includes(t.treeId)`);
  await compared(rival.treeId);
  check(await untouched(), 'compare: clicking a numbered competitor on the map compares it, and neither ticks nor selects it');
  await click('#compare-again');
  await click('#compare-pick');
  await t.waitFor(`document.body.classList.contains('calibration-picking')`, 'the map to wait again', 10000, t.inGame);
  await click('#competition-content .comp-row[data-rank="2"] .comp-id', true);
  await compared(five[1]);
  check(await untouched(), 'compare: a row of the game’s competitor list works too, without ticking it');
  await click('#compare-again');
  await click(`[data-compare="${five[0]}"]`);
  await compared(five[0]);
  await click('#compare-again');
  await run(`document.getElementById('compare-name').value = 'R9-99'`);
  await click('#compare-form button');
  await waitFor(`/no living tree/.test((document.getElementById('compare-error') || {}).textContent || '')`, 'an unknown name to be refused');
  await run(`document.getElementById('compare-name').value = ${JSON.stringify(labelOf(five[0]).toLowerCase())}`);
  await click('#compare-form button');
  await compared(five[0]);
  const live = await state();
  check(live.compareA === crop.treeId && live.compareB === five[0], 'compare: a typed name works, a wrong one is said, and the server has both trees');
  check((await run(`${GAME}.body.classList.contains('calibration-picking')`)) === false, 'compare: map clicks are normal again afterwards');

  // Fell its competitors through the game's own Fell plan.
  const rivals = await run(`[...${GAME}.querySelectorAll('#competition-content input[data-draft]')].filter((b) => !b.disabled).slice(0, 2).map((b) => b.dataset.draft)`);
  for (const id of rivals) await click(`#competition-content input[data-draft="${id}"]`, true);
  await click('#add-button', true);
  await waitFor(`document.getElementById('latest').textContent.includes('to the Fell plan')`, 'the Fell plan reported by the panel');
  await run(`${GAME}.querySelector('[data-pane-button="plan"]').click()`);
  await click('#approve', true);
  await click('#execute', true);
  await waitFor(`/Felled/.test(document.getElementById('latest').textContent)`, 'the felling reported by the panel');
  check((await state()).snapshot.livingCount === first.snapshot.livingCount - rivals.length, 'the ticked competitors were really felled on the test stand');

  // Four years, and four more.
  for (const [n, year] of [[1, 4], [2, 8]]) {
    await run(`${GAME}.getElementById('skip-review').click()`);
    await click('#skip-confirm', true);
    await waitFor(`document.getElementById('latest').textContent.includes('Year ${year}')`, 'Year ' + year, 45000);
    await waitFor(`(${GAME}.getElementById('skip-dialog') || {}).open !== true`, 'the year step to finish');
    const now = await state();
    check(now.snapshot.trees.some((x) => x.treeId === crop.treeId && x.cropMark), `year ${year}: the Crop Tree is still marked`);
    check(/Marked as a Crop Tree/.test(await text('#crop-verdict')), `year ${year}: the panel still describes it as the marked Crop Tree`);
    check((await gameState('state.view.source.ecologicalYear')) === year, `year ${year}: the map and the panel agree on the year`);
    await sleep(1200);
    await shot(`${n + 2}-year-${year}`);
    await run(`${GAME}.querySelector('[data-pane-button="tree"]').click()`);
    await sleep(500);
    await shot(`${n + 2}-year-${year}-tree`);
    const later = await rowsInView();
    check(later.rows > 0 && later.whole === later.rows, `year ${year}: its competitors still all show without scrolling`, later);
  }
  await click('.tab[data-panel="log"]');
  check((await run(`document.querySelectorAll('#panel-log .history').length`)) >= 5, 'Changes lists every step so far');
  const chip = await run(`(document.querySelector('#panel-log .chip.in, #panel-log .chip.out') || { dataset: {} }).dataset.tree || ''`);
  if (chip) {
    await click('#panel-log button.chip');
    check((await text('#panel-log .chip-reason')).length > 10, 'a tree chip gives its reason when clicked');
  }
  await fits('Changes');
  await shot('5-changes');

  // Start again, then the mixed wood with a What-If rule.
  await click('#reset-stand');
  await click('#reset-confirm');
  await waitFor(`document.body.dataset.ready !== 'true'`, 'the game page to start again');
  await ready();
  check((await state()).snapshot.livingCount === first.snapshot.livingCount && (await gameState('state.view.source.ecologicalYear')) === 0, 'Reset stand gives the full Year 0 wood back');
  await run(`(() => { const s = document.getElementById('stand-select'); s.value = 'scenario2-working-mixed-forest'; s.dispatchEvent(new Event('change')); })()`);
  await waitFor(`document.body.dataset.ready !== 'true'`, 'the second stand to load');
  await ready();
  check((await gameState('state.view.areas.length')) === 3 && (await state()).snapshot.species.length === 4, 'the mixed stand shows three racks and four species');
  const rings = `state.candidates && !state.candidates.pending ? state.candidates.crop.length : -1`;
  await t.waitFor(`import(new URL('multi/store.js', location.href)).then(({ state }) => (${rings}) >= 0)`, 'the candidate rings', 25000, t.inGame);
  const liveRings = await gameState(rings);
  await click('.tab[data-panel="whatif"]');
  await run(`(() => { const s = document.getElementById('whatif-coverageRadiusM'); s.value = '4'; s.dispatchEvent(new Event('input')); })()`);
  await waitFor(`document.getElementById('whatif-state').classList.contains('active')`, 'the What-If rules');
  await t.waitFor(`import(new URL('multi/store.js', location.href)).then(({ state }) => (${rings}) >= 0 && (${rings}) !== ${liveRings})`, 'the rings on the map to follow the slider', 25000, t.inGame);
  check((await gameState(rings)) === (await state()).snapshot.cropCandidateCount, 'the game’s rings and the panel count the same candidates under the What-If rule');
  await sleep(1500);
  await fits('What-If');
  await shot('6-mixed-what-if');
  await click('#whatif-reset');
  await t.waitFor(`import(new URL('multi/store.js', location.href)).then(({ state }) => (${rings}) === ${liveRings})`, 'the live rules back on the map', 25000, t.inGame);
  check(!(await run(`document.getElementById('whatif-state').classList.contains('active')`)), 'Reset to Live Rules');

  // Compare two trees clicked on the map; an oak and a spruce.
  await click('.tab[data-panel="tree"]');
  const oak = await clickTree(`/oak/i.test(view.treeSpecies?.[t.treeId] || t.speciesId || '')`).catch(() => clickTree('t.isLiving'));
  await waitFor(`Boolean(document.getElementById('compare-with'))`, 'the first tree');
  await click('#compare-with');
  await clickTree(`t.isLiving && t.treeId !== ${JSON.stringify(oak.treeId)}`);
  await waitFor(`/ vs /.test((document.getElementById('compare-title') || {}).textContent || '')`, 'the comparison');
  check(true, 'two trees clicked on the map are compared');
  await fits('Compare');
  await shot('7-compare');

  // Notes, casebook, mock chat, hide the panel.
  await click('.tab[data-panel="tags"]');
  await click('[data-tag="should-be-crop"]');
  await waitFor(`document.querySelectorAll('#tags-list .tag-entry').length === 1`, 'the note');
  await click('#save-casebook');
  await click('#casebook-confirm');
  await waitFor(`/^Saved /.test(document.getElementById('status').textContent)`, 'the casebook');
  check((await readdir(join(casebook, 'book'))).length === 2, 'Save to Casebook writes its two files');
  await click('.tab[data-panel="chat"]');
  await run(`document.getElementById('chat-input').value = 'Why is this tree not a candidate?'`);
  // The picture sent with a message is what is really on screen: compared with a true screenshot, dot by dot.
  const likeness = async () => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    return run(`(async () => { const { captureView } = await import(new URL('calibration/view.js', location.href)); const made = await captureView();
      const dots = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 480; c.height = 270;
        const g = c.getContext('2d'); g.drawImage(i, 0, 0, 480, 270); return g.getImageData(0, 0, 480, 270).data; };
      const [a, b] = [await dots(made.url), await dots(${JSON.stringify('data:image/png;base64,' + data)})];
      let sum = 0, off = 0; for (let k = 0; k < a.length; k += 4) { const d = (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])) / 3; sum += d; if (d > 40) off++; }
      return { mean: sum / (a.length / 4), offPercent: 400 * off / a.length, bytes: made.blob.size, url: made.url }; })()`);
  };
  const like = await likeness();
  if (SHOTS) await writeFile(join(SHOTS, `${label}-8-sent-picture.jpg`), Buffer.from(like.url.split(',')[1], 'base64'));
  delete like.url;
  check(like.mean < 6 && like.offPercent < 3 && like.bytes > 50000, 'the picture for the assistant matches the real screen', like);
  check(/^MOCK$/.test(await text('#chat-badge')), 'only the mock model is offered to this test');
  await click('#chat-send-screen');
  await waitFor(`/MOCK REPLY/.test(document.getElementById('chat-thread').textContent)`, 'the mock reply');
  check(/Screen: \d{5,} bytes/.test(await text('#chat-thread')) && /with your screen/.test(await text('#chat-thread')) &&
    (await run(`document.querySelectorAll('.turn-screen img').length`)) === 1, 'Send with my screen adds the picture, and the chat shows what was sent');
  await run(`document.getElementById('chat-input').value = 'And without a picture?'`);
  await click('#chat-send');
  await waitFor(`document.querySelectorAll('.turn.assistant').length === 2`, 'the second mock reply');
  check(/Screen: none/.test(await text('.turn.assistant:last-child')), 'the ordinary Send button sends no picture');
  await fits('Chat');
  await shot('8-chat');
  // Speak: the words join what is already typed, and nothing is sent.
  await run(`document.getElementById('chat-input').value = 'Typed first.'; document.getElementById('chat-input').setSelectionRange(12, 12)`);
  await cdp.send('Browser.grantPermissions', { origin: new URL(baseUrl).origin, permissions: ['audioCapture'] });
  await click('#chat-mic');
  await waitFor(`document.getElementById('chat-mic').getAttribute('aria-pressed') === 'true' && document.getElementById('chat-mic-level').value > 0.01`, 'the microphone level');
  await sleep(1500);
  await fits('Listening');
  await shot('9-listening');
  await click('#chat-mic');
  await waitFor(`/heard/.test(document.getElementById('chat-input').value)`, 'the spoken words');
  const spoken = await run(`document.getElementById('chat-input').value`);
  const seconds = Number((/^Typed first\. heard ([\d.]+) seconds, with sound/.exec(spoken) || [])[1]);
  check(seconds >= 1.2 && seconds < 10 && (await run(`document.getElementById('chat-mic-level').hidden && document.querySelectorAll('.turn.user').length`)) === 2,
    'Speak adds the words to the message box and sends nothing', spoken);
  // Build: only the newest reply offers it, the owner can change the words, and it starts after a second press.
  check((await run(`document.querySelectorAll('.turn-build button').length`)) === 1, 'the newest reply offers Build this');
  await click('.turn-build button');
  check(/MOCK REPLY/.test(await run(`document.getElementById('build-request').value`)), 'Build this opens with the reply, ready to edit');
  await run(`document.getElementById('build-request').value = 'Make the panel wider'`);
  await shot('10-build');
  check(!(await t3.thread().catch(() => null)), 'nothing starts before the owner confirms');
  await click('#build-confirm');
  await waitFor(`/Workbench: Make the panel wider/.test(document.getElementById('chat-thread').textContent)`, 'the build message');
  check((await t3.thread()).brief.includes('Make the panel wider') && !(await run(`document.getElementById('build-dialog').open`)), 'Start building hands over the edited request and says where to look');
  await fits('Build');
  await shot('11-started');
  const before = await run(`document.getElementById('game').clientWidth`);
  await click('#panel-toggle');
  check((await run(`document.getElementById('game').clientWidth`)) > before + 300, 'Hide panel gives the map the whole window');
  check((await gameText('#map-heading')).length >= 0, 'the game page is still there');
}

for (const [w, h] of SIZES) {
  try { await runSize(w, h); } catch (error) { failures.push(`[${label}] ${error.message}`); console.log(`FAIL [${label}] ${error.stack}`); }
}
console.log(`CALIBRATION-UI passed=${passes} failed=${failures.length}`);
for (const f of failures) console.log('  - ' + f);
process.exit(failures.length === 0 ? 0 : 1);
