// CCF Multi 2D — Wave 2 (2026-12-11): targeted rendered checks in a headless Chromium-family browser over CDP with WebGL2
// (ANGLE with the requested backend), at 1920x1080 and 1280x720. Each viewport gets a fresh
// sitkap1-ui process (own XDG_DATA_HOME, scratch fixture copy) through tests/tutorial-flow-fix/harness.mjs (imported, not
// modified) and a fresh browser profile. The page launcher follows tests/stage1-playtest-polish/drive-stage1-polish.mjs.
//
//   With inspection hidden, verify that I and middle-click leave the bar closed. Keep the inspection-specific
//   checks below for builds that expose it. The candidate, tutorial and free-play checks run in either case.
//   W1 candidate rings: with Show Crop Candidates on, the stand draws the candidate ring layer and no 10 m spacing ring
//      (the outer dashed ring) even on the tutorial Crop Tree step that used to ask for it; screenshot for the look.
//   W2 tutorial: mark -> habitat -> Finish Rack 1 on real actions; inspection is optional.
//   W3 I opens Stand Inspection; nothing on the page is inert; a competitor tick and Add to Fell plan work inside it and
//      the inspection stays open; Esc closes it with one press, the bar hiding in the same task as the key.
//   W4 a middle click on the Crop Tree opens it again with no page scroll; one click on Close ends it at once.
//   W5 a camera button (Fit) inside the inspection ends it with one click and still runs.
//   W6 a stationary right-click still toggles Crop Tree on the selected tree (on, then off again).
//   W7 a 4-rack woodland shows all 4 racks in the angled view.
//   Zero console errors, exceptions, CSP violations, 404s or 5xx.
//   Repair 1 (review F-02, F-03, F-07), run in every mode:
//   R1 the Overlays candidate switches show solid, unfilled rings in the stand view's own candidate colours;
//   R3 with the inspection open, its centred bar overlaps none of the top-centre pills (Reference / draft choices);
//   R2 a middle click on an unmarked tree opens inspection. The inspector button opens it on a Habitat Tree.
//   T2 the ring key matches the drawn colours and Tab wraps in the active rack without closing inspection.
//   --repair1 runs only up to R2 (W0-W3 + R1-R3) and skips W4-W7.
//
// Usage: node tests/wave2-stand-inspection/drive-wave2.mjs <evidence-dir> [WxH ...] [--repair1 | --task2]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release (the page modules are embedded in the UI assembly).
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const { chromium, chromiumVersion, makeScratch, maskUrl, pageProblems, pause, until, withServer } = await import('../tutorial-flow-fix/harness.mjs');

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

async function withPage(scratch, width, height, tag, url, work, out) {
  const profile = join(scratch, tag + '-profile');
  const browser = spawn(chromium, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-dev-shm-usage',
    '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1', '--use-gl=angle', '--use-angle=' + (process.env.WAVE2_ANGLE || process.env.CCF_ANGLE || 'swiftshader'),
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${width},${height}`, '--remote-debugging-port=0',
    '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const exited = new Promise((done) => browser.once('exit', done));
  let cdp;
  try {
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 15000);
    const tabs = await (await fetch('http://127.0.0.1:' + file.split('\n')[0] + '/json/list')).json();
    cdp = await connect(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url });
    const js = async (expression) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const wait = (expression, label = expression, timeout) => until(() => js('(async () => Boolean(await (' + expression + ')))()'), label, timeout);
    const idle = () => wait("!document.documentElement.classList.contains('busy')", 'UI idle', 30000);
    const mouse = async (point, button = 'left') => {
      const buttons = { left: 1, right: 2, middle: 4 }[button];
      const base = { ...point, clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none', buttons: 0 });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, button, buttons });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, button, buttons: 0 });
      await pause(160);
    };
    const click = async (selector) => {
      await idle();
      const point = await until(() => js(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node || node.disabled || !node.checkVisibility({ visibilityProperty: true })) return null;
        node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), selector + ' visible and usable', 15000);
      await mouse(point);
    };
    const shot = async (path) => {
      await pause(300);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(path, Buffer.from(image.data, 'base64'));
      return path;
    };
    return await work({ cdp, js, wait, idle, mouse, click, shot, problems: () => pageProblems(cdp.events), width, height, tag });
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
const TASK2_ONLY = args.includes('--task2');
const REPAIR1_ONLY = args.includes('--repair1');
const output = resolve(args.filter((a) => !a.startsWith('--'))[0] || '.');
const viewports = (args.filter((a) => /^\d+x\d+$/.test(a)).length ? args.filter((a) => /^\d+x\d+$/.test(a)) : ['1920x1080', '1280x720'])
  .map((v) => v.split('x').map(Number));
const S = (value) => JSON.stringify(value);
const STORE = "(await import(new URL('multi/store.js', location.href).href))";
const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics()";

const lines = [];
const summary = { task: 'MULTI-2D Wave 2 Stand Inspection', startedUtc: new Date().toISOString(), viewports: {} };
let current = null;
const log = (line) => { console.log(line); lines.push(line); };
function check(gate, ok, label, detail) {
  current.gates[gate] = current.gates[gate] || { pass: 0, fail: 0 };
  current.gates[gate][ok ? 'pass' : 'fail'] += 1;
  log(`${ok ? 'PASS' : 'FAIL'} [${current.vp}] ${gate} ${label}${detail === undefined ? '' : ' | ' + S(detail).slice(0, 700)}`);
  return ok;
}
const info = (label, data) => { current.info[label] = data; log(`INFO [${current.vp}] ${label}: ${S(data).slice(0, 900)}`); };

function helpers(p) {
  const { cdp, js, wait, click, idle, mouse } = p;
  const domStep = () => js(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null`);
  const waitStep = (id, timeout = 30000) => wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === ${S(id)}`, 'step ' + id, timeout);
  const highlight = () => js(`[...document.querySelectorAll('[data-next-action]')].map((n) => n.id ? '#' + n.id
    : n.getAttribute('data-pane-button') ? 'tab:' + n.getAttribute('data-pane-button') : n.localName)`);
  async function key(keyName, { code, shift = false, vk } = {}) {
    const modifiers = shift ? 8 : 0;
    const text = keyName.length === 1 ? keyName : undefined;
    const base = { key: keyName, code: code || keyName, modifiers, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await pause(120);
  }
  const cardFit = () => js(`(() => { const d = document.getElementById('tutorial-dock').getBoundingClientRect(), b = document.getElementById('learn-step');
    const step = b.querySelector('[data-tutorial-step-id]');
    return { step: step && step.getAttribute('data-tutorial-step-id'), bottom: Math.round(d.bottom), height: Math.round(d.height),
      scrollsBy: Math.max(0, b.scrollHeight - b.clientHeight), inViewport: d.top >= 0 && d.bottom <= innerHeight }; })()`);
  const continueStep = async (from, to) => { await waitStep(from); await click('#tutorial-continue'); await waitStep(to); await idle(); await pause(200); };
  const inspection = () => js(`(async () => { const d = ${DIAG}; const st = ${STORE}; const ci = d ? d.cropInspection : null;
    const bar = document.getElementById('crop-inspect-bar');
    return { active: Boolean(ci && ci.active), phase: ci ? ci.phase : null, treeId: ci ? ci.cropTreeId || null : null, cycles: ci ? ci.cycles : null,
      barShown: !bar.hidden, pageOpen: st.state.standInspection.open, inert: document.querySelectorAll('[inert]').length,
      selected: st.selectedId(), areaId: st.state.areaId }; })()`);
  // A visible point on the canvas that the stand's own hit test maps to the tree (as mg-cdp.mjs standTreePoint).
  const treePoint = (areaId, treeId) => js(`(async () => { const d = ${DIAG}; const st = ${STORE};
    const canvas = document.querySelector('#view25d-host canvas'); const tree = st.treeIn(${S(areaId)}, ${S(treeId)});
    if (!d || !canvas || !tree) return null;
    for (const fraction of [0.75, 0.62, 0.86, 0.5, 0.92]) {
      const p = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
      if (!p) continue;
      for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        const x = p.clientX + dx, y = p.clientY + dy;
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = d.hitTestClientPoint(x, y);
        if (hit && hit.hitKind === 'tree' && hit.areaId === ${S(areaId)} && hit.treeId === ${S(treeId)}) return { x, y };
      }
    }
    return null; })()`);
  // Records when the inspection bar is hidden relative to the next keydown / pointerdown, inside the page.
  const armExitTimer = () => js(`(() => { const bar = document.getElementById('crop-inspect-bar'); window.__w2exit = { input: null, hidden: null };
    const mark = () => { if (window.__w2exit.input === null) window.__w2exit.input = performance.now(); };
    window.addEventListener('keydown', mark, { capture: true, once: true }); window.addEventListener('pointerdown', mark, { capture: true, once: true });
    new MutationObserver((records, obs) => { if (bar.hidden && window.__w2exit.hidden === null) { window.__w2exit.hidden = performance.now(); obs.disconnect(); } })
      .observe(bar, { attributes: true, attributeFilter: ['hidden'] }); return true; })()`);
  const exitLagMs = () => js(`window.__w2exit && window.__w2exit.input !== null && window.__w2exit.hidden !== null ? Number((window.__w2exit.hidden - window.__w2exit.input).toFixed(1)) : null`);
  return { domStep, waitStep, highlight, key, cardFit, continueStep, inspection, treePoint, armExitTimer, exitLagMs, click, idle, wait, js, mouse };
}

async function createFourRackWoodland(js) {
  const made = await js(`(async () => { const v = (await (await fetch('api/multi/view', { cache: 'no-store' })).json()).view;
    const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision }; // as mg-cdp.mjs fenceOf
    const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 4,
      startAgeYears: 22, stemsPerHa: 900, seed: 20261211, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };
    const r = await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ choice: 'custom', recipe, economyEnabled: false, fence, confirmDiscardUnsaved: true }) });
    const raw = await r.text(); return { status: r.status, body: r.status === 200 ? null : raw.slice(0, 300) }; })()`);
  return made;
}

async function checkHiddenInspection(p, h, point) {
  const hidden = async () => {
    const state = await h.inspection();
    return !state.active && !state.barShown && !state.pageOpen && await p.js("!document.getElementById('crop-inspect-open').checkVisibility()");
  };
  check('W3', await hidden(), 'Inspect in the stand stays hidden');
  await h.key('i', { code: 'KeyI', vk: 73 });
  check('W3', await hidden(), 'I keeps inspection closed');
  await p.mouse(point, 'middle');
  check('W4', await hidden(), 'Middle-click keeps inspection closed');
}

async function task2Checks(p, url) {
  const h = helpers(p);
  const { js, wait, click, idle } = p;
  const made = await createFourRackWoodland(js);
  if (!check('T2', made.status === 200, 'four-rack woodland created', made)) return;
  await p.cdp.send('Page.navigate', { url });
  await wait(`document.getElementById('intro-screen').open || !document.getElementById('start-menu').hidden || Boolean(document.querySelector('#view25d-host canvas'))`,
    'opening screen after creating the woodland', 30000);
  if (await js(`document.getElementById('intro-screen').open`)) {
    for (const selector of ['[data-intro-page="0"] [data-intro-next]', '[data-intro-page="1"] [data-intro-next]',
      '[data-intro-page="2"] [data-intro-begin]']) await click(selector);
  }
  if (await js(`!document.getElementById('start-menu').hidden`)) await h.key('Escape', { vk: 27 });
  await wait(`(async () => { const m = ${STORE}; return m.state.woodlandChosen && m.state.view?.areas.length === 4 && (${DIAG})?.mounted; })()`,
    'the four-rack stand is drawn', 90000);
  await idle();

  const ids = await js(`(async () => { const m = ${STORE}; return { rack: m.state.areaId, other: m.allAreas().at(-1).areaId }; })()`);
  async function pickableTree(areaId) {
    const trees = await js(`(async () => { const m = ${STORE}; return m.areaView(${S(areaId)}).trees
      .filter((tree) => tree.isLiving && !m.itemOf(${S(areaId)}, tree.treeId)?.isCrop && !m.itemOf(${S(areaId)}, tree.treeId)?.isHabitat)
      .map((tree) => tree.treeId); })()`);
    for (const id of trees) {
      const point = await h.treePoint(areaId, id);
      if (point) return { id, point };
    }
    throw new Error('No visible living unmarked tree in ' + areaId);
  }
  const waitInspection = (id) => wait(`(async () => { const d = ${DIAG};
    return d.cropInspection.phase === 'open' && d.cropInspection.cropTreeId === ${S(id)}; })()`, 'inspection open on ' + id, 45000);
  const plain = await pickableTree(ids.rack);
  if (!await js(`(async () => (${STORE}).STAND_INSPECTION_ENABLED)()`)) {
    await p.mouse(plain.point, 'left');
    await wait(`(async () => (${STORE}).selectedId() === ${S(plain.id)})()`, 'plain tree selected');
    await checkHiddenInspection(p, h, plain.point);
    check('T2', p.problems().length === 0, 'no page errors', p.problems());
    return;
  }
  await p.mouse(plain.point, 'middle');
  await waitInspection(plain.id);
  let ins = await h.inspection();
  check('T2', ins.active && ins.pageOpen && ins.barShown && ins.treeId === plain.id && ins.areaId === ids.rack,
    'middle-click selects and inspects a living unmarked tree', ins);
  await h.key('Escape', { vk: 27 });
  await h.key('i', { code: 'KeyI', vk: 73 });
  await waitInspection(plain.id);
  ins = await h.inspection();
  check('T2', ins.active && ins.treeId === plain.id, 'I inspects the same unmarked tree', ins);
  await h.key('Escape', { vk: 27 });

  await click('#habitat-button');
  await idle();
  await wait(`(async () => { const m = ${STORE}; return m.isHabitatTree(${S(ids.rack)}, ${S(plain.id)}); })()`, 'Habitat Tree marked', 30000);
  await click('#crop-inspect-open');
  await waitInspection(plain.id);
  const habitat = await h.inspection();
  check('T2', habitat.active && habitat.treeId === plain.id && await js(`document.getElementById('crop-inspect-subject').textContent.startsWith('Habitat Tree ')`),
    'the Tree Inspector button inspects a Habitat Tree', habitat);
  await h.key('Escape', { vk: 27 });

  await click('#zoom-fit');
  const other = await pickableTree(ids.other);
  await p.mouse(other.point);
  await wait(`(async () => { const m = ${STORE}; return m.state.areaId === ${S(ids.other)} && m.selectedId() === ${S(other.id)}; })()`,
    'click selects the other rack', 20000);
  check('T2', true, 'clicking a tree in another rack deliberately changes the active rack');

  async function markCrop(id) {
    await click('#crop-button');
    await idle();
    await wait(`(async () => { const m = ${STORE}; return m.itemOf(m.state.areaId, ${S(id)})?.isCrop; })()`,
      'Crop Tree marked', 30000);
  }
  await markCrop(other.id);
  await click('#zoom-fit');
  const firstMark = await pickableTree(ids.rack);
  await p.mouse(firstMark.point, 'middle');
  await waitInspection(firstMark.id);
  await h.key('Escape', { vk: 27 });
  await markCrop(firstMark.id);
  await click('#zoom-fit');
  const secondMark = await pickableTree(ids.rack);
  await p.mouse(secondMark.point, 'middle');
  await waitInspection(secondMark.id);
  await h.key('Escape', { vk: 27 });
  await markCrop(secondMark.id);
  const cycle = await js(`(async () => {
    const m = ${STORE};
    const area = m.state.areaId;
    const marks = m.areaView(area).cropTreeIds.map((id) => m.treeIn(area, id))
      .sort((a, b) => a.zm - b.zm || a.treeId.localeCompare(b.treeId));
    const sample = (t) => ({ id: t.treeId, xm: t.xm, zm: t.zm });
    return { area, start: m.selectedId(), count: marks.length, others: m.areaView(${S(ids.other)}).cropTreeIds.length,
      first: sample(marks[0]), last: sample(marks.at(-1)) };
  })()`);
  check('T2', cycle.others === 1 && cycle.count === 2, 'the fixture has marked Crop Trees in two racks', cycle);
  await click('#crop-inspect-open');
  await waitInspection(cycle.start);
  if (cycle.start !== cycle.first.id) {
    await h.key('Tab', { vk: 9 });
    await waitInspection(cycle.first.id);
  }
  const initial = await h.inspection();
  const opened = await js(`(async () => (${STORE}).state.standInspection.opens)()`);
  await js(`(() => { const bar = document.getElementById('crop-inspect-bar'); window.__inspectionHides = 0;
    window.__inspectionBarObserver = new MutationObserver((changes) => { window.__inspectionHides += changes.length; });
    window.__inspectionBarObserver.observe(bar, { attributes: true, attributeFilter: ['hidden'] }); })()`);
  for (const [shift, expected] of [[true, cycle.last], [false, cycle.first]]) {
    await h.key('Tab', { shift, vk: 9 });
    await wait(`(async () => { const d = ${DIAG}; return d.cropInspection.phase === 'open' && d.cropInspection.cropTreeId === ${S(expected.id)}; })()`,
      'inspection retargeted to ' + expected.id, 20000);
    const next = await h.inspection();
    const camera = await js(`(async () => { const d = ${DIAG}; const m = ${STORE};
      return { target: d.camera.target, overhead: d.camera.overhead, hides: window.__inspectionHides, opens: m.state.standInspection.opens }; })()`);
    check('T2', next.active && next.pageOpen && next.barShown && next.areaId === cycle.area && next.selected === expected.id &&
      next.cycles === initial.cycles && camera.hides === 0 && camera.opens === opened && !camera.overhead &&
      Math.abs(camera.target[0] - expected.xm) < 0.02 && Math.abs(camera.target[2] + expected.zm) < 0.02,
    (shift ? 'Shift+Tab wraps to the last marked Crop Tree' : 'Tab wraps to the first marked Crop Tree') + ' in the same rack and retargets the open camera',
    { next, camera, expected });
  }
  {
    const screenshot = await p.shot(join(output, 'inspection-after-rack-locked-tab-' + current.vp + '.png'));
    current.screenshots.push(screenshot);
  }
  await wait(`(async () => (${DIAG}).management.competitorBadges.length > 0)()`, 'ranked competitor badges drawn', 30000);
  const key = await js(`(async () => {
    const t = await import(new URL('multi/map/view25d/turntable.js', location.href).href);
    const d = ${DIAG};
    const m = ${STORE};
    const key = document.getElementById('stand-inspection-ring-key');
    const bar = document.getElementById('crop-inspect-bar').getBoundingClientRect();
    const b = key.getBoundingClientRect();
    const tree = m.treeIn(m.state.areaId, m.selectedId());
    const top = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM, tree.zm);
    const entries = [...key.querySelectorAll('li')].map((li) => ({ label: li.textContent, colour: li.querySelector('circle')?.getAttribute('stroke') }));
    return { entries, matches: entries.every((n) => t.STAND_INSPECTION_RING_LEGEND.some((e) => e.label === n.label && e.colour === n.colour)),
      visible: key.checkVisibility() && b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
      crownClear: top.clientY > bar.bottom || top.clientX < bar.left || top.clientX > bar.right,
      crop: entries.some((n) => n.label === 'Crop Tree'), rivals: entries.some((n) => /^Rival /.test(n.label)),
      badges: d.management.competitorBadges.map((r) => r.rank),
      outlines: document.querySelectorAll('[data-rim]').length }; })()`);
  check('T2', key.visible && key.matches && key.crownClear && key.crop && key.rivals && key.badges.join(',') === '1,2,3,4,5' && key.outlines === 0,
    'the key clears the inspected crown and matches the live rings, with all five badges and no crown outline', key);
  current.screenshots.push(await p.shot(join(output, 'stand-inspection-ring-key-' + current.vp + '.png')));
  await h.key('e', { code: 'KeyE', vk: 69 });
  await wait(`(async () => (${STORE}).state.areaId !== ${S(cycle.area)})()`, 'E changes rack', 20000);
  await idle();
  await h.key('q', { code: 'KeyQ', vk: 81 });
  await wait(`(async () => (${STORE}).state.areaId === ${S(cycle.area)})()`, 'Q returns to the original rack', 20000);
  check('T2', true, 'E and Q still change the active rack deliberately');
  const problems = p.problems();
  check('T2', problems.length === 0, 'zero console errors, exceptions, CSP violations, 404s or 5xx', problems.slice(0, 10));
}

async function runViewport(scratch, width, height) {
  const vp = `${width}x${height}`;
  current = summary.viewports[vp] = { vp, gates: {}, info: {}, screenshots: [] };
  await withServer(scratch, 'srv-' + vp, (url) => withPage(scratch, width, height, 'w2-' + vp, url, async (p) => {
    if (TASK2_ONLY) return task2Checks(p, url);
    const h = helpers(p);
    const { js, wait, click, idle, shot } = p;
    const keepShot = async (name) => { const file = await shot(join(output, name + '-' + vp + '.png')); current.screenshots.push(file); log('SHOT ' + file); };

    await wait(`document.getElementById('intro-screen').open`, 'painted introduction', 30000);
    await click('[data-intro-page="0"] [data-intro-next]');
    await click('[data-intro-page="1"] [data-intro-next]');
    await click('[data-intro-page="2"] [data-intro-begin]');
    await wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
    await click('#start-guided');
    await click('[data-briefing-begin]');
    await wait(`!document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 60000);
    await h.waitStep('camera');
    await wait("document.querySelector('.view25d-canvas') && !document.querySelector('.view25d-veil')", 'stand revealed', 60000);
    await idle();
    await pause(600);
    const webgl = await js(`(() => { const host = document.getElementById('view25d-host'); return { standView: Boolean(host && !host.hidden && host.querySelector('canvas')),
      noWebglNotice: /WebGL2 is required/.test(document.body.textContent) }; })()`);
    check('W0', webgl.standView && !webgl.noWebglNotice, 'the 2.5D stand view is drawn (WebGL2)', webgl);
    await h.continueStep('camera', 'observe');
    await h.continueStep('observe', 'trees');
    await h.continueStep('trees', 'crop');

    // ---- W1 candidate rings ---------------------------------------------------------------------------------------------
    await click('#overlays-toggle');
    await click('#cand-crop-toggle');
    await wait(`(async () => { const m = ${STORE}; return m.state.candidates && Array.isArray(m.state.candidates.crop) &&
      m.state.candidates.crop.some((e) => e.treeId === m.selectedId()); })()`, 'a Crop candidate selected', 20000);
    await idle();
    await h.key('Escape', { code: 'Escape', vk: 27 });
    await wait(`document.getElementById('overlays-panel').hidden`, 'Overlays closed');
    await pause(500);
    const rings = await js(`(async () => { const d = ${DIAG}; const st = ${STORE};
      return { candidates: d.management.candidates.crop.length, ringMesh: (d.meshes || []).filter((m) => /candidate/.test(m.name)).map((m) => m.name + ':' + m.material),
        spacingMeshes: (d.meshes || []).filter((m) => /spacing/.test(m.name)).length, spacingRing: d.management.spacingRing,
        tutorialRingStep: st.state.tutorialRingWhileSelecting, selected: st.selectedId() }; })()`);
    info('candidate rings', rings);
    check('W1', rings.candidates > 0 && rings.ringMesh.some((m) => /^mg-candidate-crop-halo:mg-overhead-candidate-crop-halo$/.test(m)),
      'Show Crop Candidates draws the candidate ring layer for the engine candidates', rings);
    // ---- R1 (Repair 1, F-03) the Overlays switch swatches match the stand view's solid candidate rings ------------------
    await click('#overlays-toggle');
    await wait(`!document.getElementById('overlays-panel').hidden`, 'Overlays open for the swatches');
    const swatches = await js(`(async () => { const g = await import(new URL('multi/map/view25d/geometry.js', location.href).href);
      const rgb = (n) => 'rgb(' + ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ')';
      const one = (id) => { const cs = getComputedStyle(document.querySelector('#' + id + ' .pop-switch-text'), '::before');
        return { color: cs.borderTopColor, style: cs.borderTopStyle, width: cs.borderTopWidth, fill: cs.backgroundColor }; };
      return { crop: one('cand-crop-toggle'), habitat: one('cand-habitat-toggle'),
        expected: { crop: rgb(g.MG_COLOURS.candidateAmber), habitat: rgb(0x6fbf73) } }; })()`);
    info('candidate switch swatches', swatches);
    const unfilled = (f) => f === 'rgba(0, 0, 0, 0)' || f === 'transparent';
    check('R1', swatches.crop.color === swatches.expected.crop && swatches.crop.style === 'solid' && unfilled(swatches.crop.fill) &&
      swatches.habitat.color === swatches.expected.habitat && swatches.habitat.style === 'solid' && unfilled(swatches.habitat.fill),
      'the Overlays candidate switches show solid, unfilled rings in the stand ring colours (amber Crop, bright green Habitat)', swatches);
    await keepShot('overlays-swatches');
    await h.key('Escape', { code: 'Escape', vk: 27 });
    await wait(`document.getElementById('overlays-panel').hidden`, 'Overlays closed after the swatches');
    await pause(300);
    check('W1', rings.tutorialRingStep === true && rings.spacingMeshes === 0 && rings.spacingRing === null,
      'no outer dashed 10 m spacing ring, even on the tutorial Crop Tree step that used to ask for it', rings);
    await keepShot('candidate-rings');

    // ---- W2 tutorial: mark the Crop Tree, complete hand release (mark) and Habitat Tree, then inspect -> first release ------------
    await wait(`!document.getElementById('crop-button').disabled && document.getElementById('crop-button').getClientRects().length`, 'crop button', 20000);
    const cropId = await js(`(async () => (${STORE}).selectedId())()`);
    const areaId = await js(`(async () => (${STORE}).state.areaId)()`);
    await click('#crop-button');
    await idle();
    await h.waitStep('mark', 30000);
    await wait(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')`, 'competitor ticks unlocked', 20000);
    await click('#competition-content input[data-draft]:not(:disabled)');
    await pause(300);
    await click('#add-button');
    await idle();
    await h.waitStep('habitat', 30000);
    await click('#overlays-toggle');
    await click('#cand-habitat-toggle');
    await wait(`(async () => { const m = ${STORE}; return m.state.candidateFilter.habitat && m.state.candidates &&
      m.state.candidates.habitat.some((e) => e.treeId === m.selectedId()); })()`, 'habitat candidate selected', 20000);
    await h.key('Escape', { code: 'Escape', vk: 27 });
    await wait(`document.getElementById('overlays-panel').hidden`, 'Overlays closed after habitat candidate');
    await click('#habitat-button');
    await idle();
    await h.waitStep('rack1-framework', 30000);
    const lesson = await js("document.getElementById('learn-step').textContent");
    const fit = await h.cardFit();
    check('W2', /Finish Rack 1/.test(lesson) && /Overhead/.test(lesson) && !/Stand Inspection/.test(lesson) &&
      !/\blane\b/i.test(lesson), 'Habitat goes directly to Finish Rack 1 in Overhead', lesson.slice(0, 200));
    check('W2', fit.inViewport, 'Finish Rack 1 stays inside the viewport', fit);
    check('W2', !(await h.inspection()).active && !(await h.highlight()).includes('#crop-inspect-open'),
      'no inspection or inspection cue is forced on the player');
    const habitatId = await js(`(async () => (${STORE}).selectedId())()`);
    // At 720p the first candidate is behind the lesson card. Minimise it to make the physical pick.
    if (width === 1280) await click('#tutorial-dock-toggle');
    const cropPointForInspect = await until(() => h.treePoint(areaId, cropId), 'Crop Tree on screen for inspect', 15000);
    await p.mouse(cropPointForInspect, 'left');
    await wait(`(async () => (${STORE}).selectedId() === ${S(cropId)})()`, 'Crop Tree re-selected', 15000);
    if (!await js(`(async () => (${STORE}).STAND_INSPECTION_ENABLED)()`)) {
      await checkHiddenInspection(p, h, cropPointForInspect);
      if (REPAIR1_ONLY) {
        check('W0', p.problems().length === 0, 'no page errors', p.problems());
        return;
      }
    } else {
      await wait(`!document.getElementById('crop-inspect-open').hidden`, 'Inspect in the stand button shown', 15000);
      // ---- W3 I opens the inspection; the page stays live --------------------------------------------------------------------
      await h.key('i', { code: 'KeyI', vk: 73 });
      await wait(`(async () => { const d = ${DIAG}; return d.cropInspection.active && d.cropInspection.phase === 'open'; })()`, 'inspection open after I', 20000);
      let ins = await h.inspection();
      check('W3', ins.active && ins.barShown && ins.pageOpen && ins.treeId === cropId, 'I opens the Stand Inspection on the selected Crop Tree', ins);
      check('W2', await js(`(() => {
        const c = document.getElementById('branch-controls');
        const b = c.getBoundingClientRect(), dock = document.getElementById('tutorial-dock').getBoundingClientRect();
        return b.width > 0 && b.bottom <= innerHeight && c.scrollHeight === c.clientHeight &&
          (b.left >= dock.right || b.top >= dock.bottom || b.right <= dock.left);
      })()`), 'inspection controls fit without scrolling and clear the lesson');
      check('W3', ins.inert === 0, 'nothing on the page is inert while the inspection is open', ins);
      check('W2', (await h.domStep()) === 'rack1-framework' && await js(`(async () => {
        const ci = (${DIAG}).cropInspection;
        return ci.blowUp === 1 && ci.layer.clarity.movedTrees === 0 && ci.neighbourRadiusM === 8;
      })()`), 'optional inspection opens at true positions and keeps the tutorial step');
      const key = await js(`(async () => {
        const t = await import(new URL('multi/map/view25d/turntable.js', location.href).href);
        const d = ${DIAG};
        const key = document.getElementById('stand-inspection-ring-key');
        const b = key.getBoundingClientRect();
        const names = [...key.querySelectorAll('li')].map((li) => ({ label: li.textContent, colour: li.querySelector('circle')?.getAttribute('stroke') }));
        return { names, matches: names.every((n) => t.STAND_INSPECTION_RING_LEGEND.some((e) => e.label === n.label && e.colour === n.colour)),
          visible: key.checkVisibility() && b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
          crop: names.some((n) => n.label === 'Crop Tree'), rivals: names.some((n) => /^Rival /.test(n.label)),
          badges: d.management.competitorBadges.map((r) => r.rank),
          outlines: document.querySelectorAll('[data-rim]').length }; })()`);
      check('T2', key.visible && key.matches && key.crop && key.rivals && key.badges.join(',') === '1,2,3,4,5' && key.outlines === 0,
        'the visible key matches the solid floor rings, the five rank badges remain, and the crown outlines are gone', key);
      await keepShot('inspection-open-via-I');
      // Keep the lesson open while measuring the hover box, including at the narrow viewport.
      if (width === 1280) await click('#tutorial-dock-toggle');
      const rival = await js(`(async () => {
        const d = ${DIAG}, st = ${STORE};
        const t = st.treeIn(st.state.areaId, d.management.competitorBadges[0].treeId);
        return d.projectWorldToClient(t.xm, (t.elevationM || 0) + 2.5, t.zm);
      })()`);
      await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rival.clientX, y: rival.clientY });
      await pause(300);
      const hoverClear = await js(`(() => {
        const box = document.querySelector('[data-readout] rect')?.getBoundingClientRect();
        return Boolean(box && document.querySelector('[data-readout]').textContent.includes('Rival') &&
          box.bottom <= innerHeight && [...document.querySelectorAll('#tutorial-dock,#branch-controls,#side,#crop-inspect-bar,#stand-inspection-ring-key,#woodland-minimap,[data-map-mode],#lens-dock,#view25d-tools,.ov-top-centre > *')]
            .every(el => {
              const b = el.getBoundingClientRect();
              return !b.width || !b.height || box.left >= b.right || box.right <= b.left || box.top >= b.bottom || box.bottom <= b.top;
            }));
      })()`);
      check('W3', hoverClear, 'rival details clear the open lesson, controls and stand overlays');
      await keepShot('inspection-lesson-hover');
      if (width === 1280) await click('#tutorial-dock-toggle');
      const pendingBefore = await js(`(async () => (${STORE}).state.view.pending.length)()`);
      await click('#competition-content input[data-draft]:not(:disabled)');
      await pause(400);
      // ---- R3 (Repair 1, F-07) the centred inspection bar covers none of the top-centre pills -------------------------------
      const overlap = await js(`(() => { const bar = document.getElementById('crop-inspect-bar').getBoundingClientRect();
        const pills = [...document.querySelectorAll('.ov-top-centre > *')].filter((n) => !n.hidden && n.getClientRects().length)
          .map((n) => { const r = n.getBoundingClientRect(); return { id: n.id || n.className, text: n.textContent.trim().slice(0, 60),
            rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
            hit: r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top }; });
        return { bar: [Math.round(bar.left), Math.round(bar.top), Math.round(bar.right), Math.round(bar.bottom)], pills }; })()`);
      info('inspection bar vs top-centre pills', overlap);
      check('R3', overlap.pills.length > 0 && overlap.pills.every((q) => !q.hit),
        'the inspection bar overlaps none of the top-centre pills (the Reference / draft choices pill is shown)', overlap);
      await click('#add-button');
      await idle();
      await wait(`(async () => (${STORE}).state.view.pending.length === ${pendingBefore + 1})()`, 'second competitor added inside inspection', 20000);
      const pending = await js(`(async () => (${STORE}).state.view.pending.length)()`);
      ins = await h.inspection();
      check('W3', pending === pendingBefore + 1 && ins.active && ins.barShown && ins.treeId === cropId,
        'a competitor tick and Add to Fell plan work inside the inspection, which stays open', { pendingBefore, pending, ins });
      await keepShot('inspection-after-add-to-fell-plan');
      await h.armExitTimer();
      await h.key('Escape', { code: 'Escape', vk: 27 });
      ins = await h.inspection();
      const escLag = await h.exitLagMs();
      check('W3', !ins.active && !ins.barShown && !ins.pageOpen && escLag !== null && escLag < 50,
        'one Esc ends the inspection at once (bar hidden within the key task, renderer inactive)', { ins, escLagMs: escLag });

      await click('#zoom-fit');
      const habitatPoint = await until(() => h.treePoint(areaId, habitatId), 'Habitat Tree on screen', 15000);
      await p.mouse(habitatPoint, 'left');
      await wait(`(async () => (${STORE}).selectedId() === ${S(habitatId)})()`, 'Habitat Tree selected', 15000);
      await click('#crop-inspect-open');
      await wait(`(async () => (${DIAG}).cropInspection.phase === 'open')()`, 'inspection open on Habitat Tree', 20000);
      const habitat = await h.inspection();
      check('T2', habitat.active && habitat.treeId === habitatId &&
        await js(`document.getElementById('crop-inspect-subject').textContent.startsWith('Habitat Tree ')`),
        'the Tree Inspector button opens Stand Inspection on the Habitat Tree', habitat);
      await h.key('Escape', { vk: 27 });
      await click('#zoom-fit');

      // ---- R2 (Repair 1, F-02) middle click on an unselected tree that is not a Crop Tree -----------------------------------
      const plain = await js(`(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${S(areaId)});
        const pend = new Set(st.state.view.pending.map((o) => o.treeId));
        return a.trees.filter((t) => t.isLiving && t.treeId !== st.selectedId() && !a.cropTreeIds.includes(t.treeId) && !(a.habitatTreeIds || []).includes(t.treeId) && !pend.has(t.treeId) && t.heightM > 8)
          .map((t) => t.treeId); })()`);
      let plainTarget = null;
      for (const id of plain.slice(0, 40)) { const pt = await h.treePoint(areaId, id); if (pt) { plainTarget = { id, pt }; break; } }
      if (check('R2', Boolean(plainTarget), 'found an unselected tree that is not a Crop Tree on screen', plainTarget)) {
        await p.mouse(plainTarget.pt, 'middle');
        await wait(`(async () => (${DIAG}).cropInspection.phase === 'open')()`, 'inspection open on the unmarked tree', 20000);
        ins = await h.inspection();
        check('R2', ins.active && ins.barShown && ins.treeId === plainTarget.id && ins.selected === plainTarget.id,
          'middle-click selects and inspects a living unmarked tree', ins);
        await h.key('Escape', { vk: 27 });
        await h.key('i', { code: 'KeyI', vk: 73 });
        await wait(`(async () => (${DIAG}).cropInspection.phase === 'open')()`, 'unmarked tree inspected with I', 20000);
        ins = await h.inspection();
        check('T2', ins.active && ins.treeId === plainTarget.id, 'I inspects the same unmarked tree', ins);
        await h.key('Escape', { vk: 27 });
        await click('#zoom-fit');
      }
      if (REPAIR1_ONLY) {
        const problemsR1 = p.problems();
        check('W0', problemsR1.length === 0, 'zero console errors, exceptions, CSP violations, 404s or 5xx (repair run)', problemsR1.slice(0, 10));
        return;
      }

      // ---- W4 middle click opens; Close ends with one click -----------------------------------------------------------------
      const point = await until(() => h.treePoint(areaId, cropId), 'Crop Tree on screen', 15000);
      const scrollBefore = await js(`[scrollX, scrollY, document.scrollingElement.scrollTop]`);
      await p.mouse(point, 'middle');
      await wait(`(async () => { const d = ${DIAG}; return d.cropInspection.active; })()`, 'inspection open after middle click', 20000);
      ins = await h.inspection();
      const middle = await js(`(async () => (${DIAG}).middleInspect)()`);
      const scrollAfter = await js(`[scrollX, scrollY, document.scrollingElement.scrollTop]`);
      check('W4', ins.active && ins.treeId === cropId && middle.lastOutcome === 'requested' && S(scrollBefore) === S(scrollAfter),
        'a middle click on the Crop Tree opens the inspection; the page does not scroll', { ins, middle, scrollBefore, scrollAfter });
      await keepShot('inspection-open-via-middle-click');
      await h.armExitTimer();
      await click('#crop-inspect-close');
      ins = await h.inspection();
      const closeLag = await h.exitLagMs();
      check('W4', !ins.active && !ins.barShown && closeLag !== null && closeLag < 50, 'one click on Close ends the inspection at once', { ins, closeLagMs: closeLag });

      // ---- W5 a workspace button and a camera button inside the inspection -------------------------------------------------
      await p.mouse(await until(() => h.treePoint(areaId, cropId), 'Crop Tree on screen after close', 15000), 'middle');
      await wait(`(async () => (${DIAG}).cropInspection.active)()`, 'inspection open again', 20000);
      await click('[data-pane-button="plan"]');
      await pause(300);
      const pane = await js(`document.getElementById('side').getAttribute('data-pane')`);
      ins = await h.inspection();
      check('W5', pane === 'plan' && ins.active, 'the Work Plan tab works inside the inspection and the inspection stays open', { pane, ins });
      await click('[data-pane-button="tree"]');
      const camBefore = await js(`(async () => (${DIAG}).camera.target)()`);
      await h.armExitTimer();
      await click('#zoom-fit');
      ins = await h.inspection();
      const fitLag = await h.exitLagMs();
      check('W5', !ins.active && !ins.barShown && fitLag !== null && fitLag < 50, 'one click on Fit ends the inspection at once and returns to the stand view', { ins, fitLagMs: fitLag, camBefore });
    }

    // Right-click follows the active candidate type. Leave the Habitat overlay before testing Crop.
    if (await js(`(async () => (${STORE}).state.candidateFilter.habitat)()`)) {
      await click('#overlays-toggle');
      await click('#cand-habitat-toggle');
      await click('#overlays-close');
    }
    let problems = p.problems();
    check('W0', problems.length === 0, 'zero console errors, exceptions, CSP violations, 404s or 5xx (tutorial run)', problems.slice(0, 10));

    // ---- W7 all racks in the angled view, then cycle and switch racks ----------------------------------------------
    {
      // A server-side fixture swap alone keeps the saved tutorial step and its retain-only rule.
      await click('#learn-open');
      await click('#tutorial-menu-pause');
      await wait("document.getElementById('tutorial-dock').dataset.tutorialActive !== 'true'", 'lesson paused');
      const made = await createFourRackWoodland(js);
      info('4-rack woodland', made);
      await p.cdp.send('Page.navigate', { url });
      await wait(`document.getElementById('intro-screen').open || !document.getElementById('start-menu').hidden || Boolean(document.querySelector('#view25d-host canvas'))`, 'page back', 30000);
      const racks = await until(() => js(`(async () => { const st = ${STORE}; const d = ${DIAG};
        if (!st.state.view || !st.state.standOverview || !d || !d.mounted) return null;
        return { overview: st.state.standOverview.areas.length, loaded: st.state.view.areas.length, visible: st.visibleLaneIds(st.allAreas(), st.state.areaId, st.state.singleLaneMode, innerWidth).length,
          drawnAreas: d.management && d.management.crop ? null : null, single: st.state.singleLaneMode }; })()`), 'woodland loaded', 60000).catch((e) => ({ error: String(e) }));
      info('racks', racks);
      check('W7', made.status === 200 && racks.overview === 4 && racks.loaded === 4 && racks.visible === 4 && racks.single === false,
        'a 4-rack woodland loads and shows all 4 racks together in the angled view', racks);
      if (racks.loaded === 4) {
        // The reload may paint the introduction again: step through it so the screenshot shows the stand.
        if (await js(`Boolean(document.getElementById('intro-screen').open)`)) {
          for (const sel of ['[data-intro-page="0"] [data-intro-next]', '[data-intro-page="1"] [data-intro-next]', '[data-intro-page="2"] [data-intro-begin]']) await click(sel);
        }
        if (await js(`!document.getElementById('start-menu').hidden`).catch(() => false)) await h.key('Escape', { code: 'Escape', vk: 27 });
        await idle();
        await pause(1500);
        await wait("document.querySelector('.view25d-canvas') && !document.querySelector('.view25d-veil')", 'all racks revealed', 60000);
        await keepShot('all-racks-4');
        // Finish Rack 1 retains a Crop Tree on repeat clicks. Exercise the full toggle in free play.
        // ---- W6 right-click Crop toggle unchanged -----------------------------------------------------------------------------
        const areaId = await js(`(async () => (${STORE}).state.areaId)()`);
        const other = await js(`(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${S(areaId)});
          const pend = new Set(st.state.view.pending.map((o) => o.treeId));
          return a.trees.filter((t) => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !(a.habitatTreeIds || []).includes(t.treeId) && !pend.has(t.treeId) && t.heightM > 8)
            .map((t) => t.treeId); })()`);
        let target = null;
        for (const id of other.slice(0, 40)) { const pt = await h.treePoint(areaId, id); if (pt) { target = { id, pt }; break; } }
        if (check('W6', Boolean(target), 'found an unmarked tree on screen to right-click', target)) {
          await p.mouse(target.pt, 'left');
          await wait(`(async () => (${STORE}).selectedId() === ${S(target.id)})()`, 'tree selected', 10000);
          await idle();
          await p.mouse(target.pt, 'right');
          await idle();
          const on = await until(() => js(`(async () => { const st = ${STORE}; return st.areaView(${S(areaId)}).cropTreeIds.includes(${S(target.id)}) || null; })()`), 'crop mark on', 15000).catch(() => false);
          await p.mouse(target.pt, 'right');
          await idle();
          const off = await until(() => js(`(async () => { const st = ${STORE}; return !st.areaView(${S(areaId)}).cropTreeIds.includes(${S(target.id)}) || null; })()`), 'crop mark off', 15000).catch(() => false);
          check('W6', on === true && off === true, 'a stationary right-click toggles Crop Tree on the selected tree (on, then off)', { tree: target.id, on, off });
        }
      }
      problems = p.problems();
      check('W0', problems.length === 0, 'zero console errors, exceptions, CSP violations, 404s or 5xx (whole page life)', problems.slice(0, 10));
    }
  }, output), (ok, label, detail) => check('W0', ok, label, detail));
}

await mkdir(output, { recursive: true });
summary.browser = chromiumVersion();
log('wave2-stand-inspection driver · ' + summary.browser + ' · node ' + process.version);
const scratch = await makeScratch();
let fatal = 0;
for (const [w, hgt] of viewports) {
  try { await runViewport(scratch, w, hgt); } catch (error) { fatal += 1; current.fatal = String(error.stack || error); log(`FAIL [${w}x${hgt}] FATAL ${error.message}`); }
}
let pass = 0;
let fail = 0;
for (const v of Object.values(summary.viewports)) for (const g of Object.values(v.gates)) { pass += g.pass; fail += g.fail; }
summary.totals = { pass, fail, fatal };
summary.finishedUtc = new Date().toISOString();
log(`WAVE2-DRIVER ${fail === 0 && fatal === 0 ? 'PASS' : 'FAIL'}: ${pass} passed, ${fail} failed, ${fatal} fatal`);
await writeFile(join(output, 'wave2-driver.json'), maskUrl(JSON.stringify(summary, null, 2)) + '\n');
await writeFile(join(output, 'wave2-driver.log'), maskUrl(lines.join('\n')) + '\n');
process.exitCode = fail === 0 && fatal === 0 ? 0 : 1;
