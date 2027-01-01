// CCF Multi 2D — Floating tutorial, yellow-gold next-action highlights and the Crop Tree competitor gate
// (MULTI-2D Floating Tutorial UX, Lane B). Headless native Chromium over CDP at 1920x1080 and 1280x720 (Microsoft Edge is
// not installed on the Linux host). Every viewport gets a fresh sitkap1-ui process (own XDG_DATA_HOME, scratch fixture copy)
// and a fresh browser profile, through the shared tests/tutorial-flow-fix/harness.mjs (imported, not modified).
//
//   G1 Floating tutorial & full-height inspector — Tutorial 1 running with a tree selected: the card floats over the map,
//      entirely left of #side, zero pixel overlap with #tree-panel / #inspector-body; #side holds no tutorial child; the Tree
//      pane fills the whole panel height; elementFromPoint outside the card still hits the map, and a real click there
//      selects a tree; the minimise toggle works and keeps the step visible in its bar.
//   G2 One visible gold outline and its accessible cue through the guided controls, from Crop and Habitat overlays
//      to Work Plan, advance and Stage 2 comparison. No highlight before starting or after pausing.
//   G3 Crop Tree competitor gate — an unmarked living tree: every competitor tick and the competitor Add are disabled, the
//      exact sentence sits above the list, ticking (list or numbered map button) does nothing, "Fell this tree" is enabled and
//      queues exactly one pending Fell order (nothing felled, no plan approved); after marking a tree as a Crop Tree the
//      ticks unlock in the same render and Add works.
//   G4 No page problems — zero console errors, exceptions, CSP violations, 404s or 5xx; server exits cleanly on SIGINT.
//
// Usage: node tests/floating-tutorial-ux/drive-floating-tutorial.mjs [evidence-dir] [1920x1080 1280x720 ...]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release. UI_DLL overrides the DLL.
// Test code may compute oracles from the engine view; the product UI may not. The capability URL is never printed.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { chromiumLaunchArgs, noOverflowExpr } from '../shared/chromium-boot.mjs';

const labRoot = fileURLToPath(new URL('../../', import.meta.url));
process.env.UI_DLL ||= join(labRoot, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const { chromium, chromiumVersion, makeScratch, maskUrl, pageProblems, pause, uiDll, until, withServer } = await import('../tutorial-flow-fix/harness.mjs');

// Local WebGL2 page launcher (honours CCF_ANGLE=gl by default; never passes --disable-gpu).
async function connectCdp(wsUrl) {
  const socket = new WebSocket(wsUrl);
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
  const browser = spawn(chromium, [...chromiumLaunchArgs(width, height), '--remote-debugging-port=0',
    '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const exited = new Promise((done) => browser.once('exit', done));
  let cdp;
  try {
    const file = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 15000);
    const tabs = await (await fetch('http://127.0.0.1:' + file.split('\n')[0] + '/json/list')).json();
    cdp = await connectCdp(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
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
    const shot = async (filePath) => {
      await pause(200);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(filePath, Buffer.from(image.data, 'base64'));
      return filePath;
    };
    return await work({ cdp, js, wait, idle, press, click, shot, problems: () => pageProblems(cdp.events), width, height, tag });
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

const output = resolve(process.argv[2] || join(tmpdir(), 'ccf-floating-tutorial-evidence'));
const viewportArgs = process.argv.slice(3);
const viewports = (viewportArgs.length ? viewportArgs : ['1920x1080', '1280x720']).map((v) => v.split('x').map(Number));
const LESSON = '01-reading-releasing';
const GATE_TEXT = 'Mark this tree as a Crop Tree first to select and fell its competitors.';
const GOLD_EDGE = 'rgb(241, 213, 142)';
const S = (value) => JSON.stringify(value);

const lines = [];
const summary = { task: 'MULTI-2D Floating Tutorial UX (Lane B)', startedUtc: new Date().toISOString(), viewports: {} };
let current = null; // the viewport record being filled
const log = (line) => { console.log(line); lines.push(line); };
function check(gate, ok, label, detail) {
  const record = current.gates[gate] ||= { pass: 0, fail: 0, checks: [] };
  if (ok) record.pass++; else record.fail++;
  record.checks.push({ ok: Boolean(ok), label, detail: detail === undefined ? undefined : detail });
  log((ok ? 'PASS ' : 'FAIL ') + `[${current.vp} ${gate}] ` + label + (ok || detail === undefined ? '' : ' | ' + JSON.stringify(detail).slice(0, 700)));
  return ok;
}
const info = (label, data) => { current.info[label] = data; log(`INFO [${current.vp}] ${label}: ${JSON.stringify(data).slice(0, 400)}`); };

// ---- page helpers -------------------------------------------------------------------------------------------------------

const helpers = (p) => {
  const { js, wait, click, idle, press } = p;
  const view = () => js(`fetch('api/multi/view', { cache: 'no-store' }).then((r) => r.json()).then((p) => p.view)`);
  const store = (expr) => js(`import(new URL('multi/store.js', location.href)).then((m) => ${expr})`);
  const selected = () => store('m.selectedId()');
  const domStep = () => js(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null`);
  const waitStep = (id, timeout = 30000) => wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === ${S(id)}`, 'step ' + id, timeout);
  const pane = () => js(`document.getElementById('side').getAttribute('data-pane')`);

  // The highlight as the player sees it: every highlighted element, and the computed style of the first one.
  const highlight = () => js(`(() => {
    // A page cue suppresses the lesson outline in CSS. Count every visible outline from either source.
    const nodes = [...document.querySelectorAll('[data-next-action], .next-action, .tutorial-spotlight')]
      .filter(n => n.matches('[data-next-action], .next-action') || getComputedStyle(n).outlineStyle !== 'none');
    const name = (n) => n.id ? '#' + n.id : n.getAttribute('data-pane-button') ? 'tab:' + n.getAttribute('data-pane-button')
      : n.getAttribute('data-batch') ? 'batch:' + n.getAttribute('data-batch')
      : n.getAttribute('data-lens-btn') ? 'lens:' + n.getAttribute('data-lens-btn') : n.localName;
    const first = nodes[0] || null;
    let style = null;
    if (first) {
      const cs = getComputedStyle(first); const after = getComputedStyle(first, '::after'); const before = getComputedStyle(first, '::before'); const r = first.getBoundingClientRect();
      style = { outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, background: cs.backgroundColor,
        boxShadow: cs.boxShadow.slice(0, 120), tag: after.content, beforeTag: before.content, tagBg: after.backgroundColor, cls: first.classList.contains('next-action'),
        guided: first.classList.contains('tutorial-spotlight') && !first.hasAttribute('data-next-action'),
        role: first.getAttribute('data-next-action'), describedBy: first.getAttribute('aria-describedby') || '',
        cue: document.getElementById('next-action-cue')?.textContent || null, visible: r.width > 0 && r.height > 0,
        animation: cs.animationName };
    }
    return { count: nodes.length, names: nodes.map(name), style };
  })()`);

  const treePoint = (areaId, treeId) => js(`(async () => {
    const d = (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics();
    const st = await import(new URL('multi/store.js', location.href).href);
    const canvas = document.querySelector('#view25d-host canvas');
    const tree = st.treeIn(${S(areaId)}, ${S(treeId)});
    if (!d || !canvas || !tree) return null;
    for (const fraction of [0.75, 0.62, 0.86, 0.5, 0.92]) {
      const pt = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
      if (!pt) continue;
      for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        const x = pt.clientX + dx, y = pt.clientY + dy;
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = d.hitTestClientPoint(x, y);
        if (hit && hit.hitKind === 'tree' && hit.areaId === ${S(areaId)} && hit.treeId === ${S(treeId)}) return { x, y };
      }
    }
    return null; })()`);

  async function selectTree(areaId, treeId) {
    const point = await until(() => treePoint(areaId, treeId), 'tree ' + treeId + ' on canvas', 15000);
    await idle();
    await press(point);
    await idle();
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.selectedId() === ${S(treeId)})`, 'tree ' + treeId + ' selected', 15000);
    await pause(250);
  }

  // A real 2.5D canvas click on a living tree near (x, z) that is not a Crop Tree, Habitat Tree or in the plan, and is not
  // covered by a floating panel (the click must reach the stand canvas).
  async function pickNear(areaId, x, z, avoid = []) {
    const v = await view();
    const area = v.areas.find((a) => a.areaId === areaId);
    const planned = new Set([...v.pending, ...(v.approved?.orders || [])].map((o) => o.treeId));
    const habitat = new Set(area.habitatTreeIds || []);
    const eligible = area.trees.filter((t) => t.isLiving && !area.cropTreeIds.includes(t.treeId) && !habitat.has(t.treeId) && !planned.has(t.treeId) && !avoid.includes(t.treeId));
    eligible.sort((a, b) => Math.hypot(a.xm - x, a.zm - z) - Math.hypot(b.xm - x, b.zm - z));
    for (const tree of eligible.slice(0, 30)) {
      const point = await treePoint(areaId, tree.treeId);
      if (!point) continue;
      await idle();
      await press(point);
      await idle();
      await wait(`document.getElementById('insp-id').textContent.trim() !== ''`, 'tree selected', 15000);
      await pause(250);
      const picked = await selected();
      if (eligible.some((candidate) => candidate.treeId === picked)) return picked;
    }
    throw new Error('no unobstructed eligible crown near ' + S({ areaId, x, z }));
  }

  async function markCrop(treeId) {
    const before = (await view()).woodlandSummary.cropTreeCount;
    if ((await selected()) !== treeId) throw new Error('selection moved away from ' + treeId);
    await click('#crop-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.woodlandSummary.cropTreeCount === ${before + 1})`, 'Crop mark recorded', 15000);
  }

  async function addCompetitors(count) {
    await wait(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')`, 'competitor ranks', 20000);
    const ids = await js(`[...document.querySelectorAll('#competition-content input[data-draft]:not(:disabled)')].map((n) => n.dataset.draft)`);
    if (ids.length < count) throw new Error('only ' + ids.length + ' eligible competitors');
    for (const id of ids.slice(0, count)) await click('#competition-content input[data-draft=' + S(id) + ']');
    const before = (await view()).pending.length;
    await click('#add-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${before + count})`, 'Fell orders added', 15000);
    await pause(300);
  }

  // The gate's view of the competitor list for the inspected tree.
  const competitorState = () => js(`(() => {
    const boxes = [...document.querySelectorAll('#competition-content input[data-draft]')];
    const note = document.getElementById('competitor-crop-gate');
    const list = document.querySelector('#competition-content ol.comp-rows');
    const add = document.getElementById('add-button');
    const fell = document.getElementById('add-reference');
    const fellShown = fell && !fell.closest('[hidden]') && fell.getBoundingClientRect().width > 0;
    const noteRect = note ? note.getBoundingClientRect() : null, listRect = list ? list.getBoundingClientRect() : null;
    return { boxes: boxes.length, enabled: boxes.filter((b) => !b.disabled).length, checked: boxes.filter((b) => b.checked).length,
      note: note ? note.textContent : null, noteAbove: Boolean(noteRect && listRect && noteRect.bottom <= listRect.top + 0.5),
      describedBy: list ? list.getAttribute('aria-describedby') : null,
      addDisabled: add.disabled, addShown: !add.closest('[hidden]'),
      fellShown: Boolean(fellShown), fellDisabled: fell ? fell.disabled : null, fellText: fell ? fell.textContent.trim() : null,
      fellClass: fell ? fell.className : null,
      ranks: [...document.querySelectorAll('#rank-layer [data-rank-toggle]')].map((b) => ({ id: b.getAttribute('data-rank-toggle'), disabled: b.getAttribute('aria-disabled') === 'true' })) };
  })()`);

  async function approveAndExecute() {
    await click('[data-pane-button="plan"]');
    await wait(`!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
    await click('#approve');
    await wait(`!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
    await click('#execute');
    // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
    await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
    await wait(`!document.documentElement.classList.contains('busy')`, 'execute done', 30000);
    await pause(500);
  }

  // Advance one year at a time until the step changes away from `stepId` (the review target is 4–5 years out).
  async function advanceUntilStepLeaves(stepId, maxYears = 7) {
    for (let year = 0; year < maxYears; year++) {
      if ((await domStep()) !== stepId) return year;
      const before = (await view()).source.ecologicalYear;
      await click('#advance');
      await pause(300);
      if (await js(`document.getElementById('consent-dialog').open`)) await click('#consent-advance');
      await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.source.ecologicalYear === ${before + 1})`, 'year advanced', 40000);
      await idle();
      await pause(500);
    }
    if ((await domStep()) !== stepId) return maxYears;
    throw new Error('step ' + stepId + ' did not complete after ' + maxYears + ' years');
  }

  return { view, store, selected, domStep, waitStep, pane, highlight, treePoint, selectTree, pickNear, markCrop, addCompetitors, competitorState, approveAndExecute, advanceUntilStepLeaves };
};

// Highlight assertion: exactly one element, the expected one, visible gold outline ring + aria-describedby cue + no "Next" tag.
function checkHighlight(h, state, expected, label) {
  const s = state.style;
  const noNextTag = (c) => (c === 'none' || c === 'normal' || c === '') && c !== '"Next"';
  const ok = state.count === 1 && expected.includes(state.names[0]) && s && (s.guided || (s.cls && ['action', 'tab'].includes(s.role))) && s.visible && s.outlineColor === GOLD_EDGE &&
    s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 3 && /rgba?\(/.test(s.background) &&
    noNextTag(s.tag) && noNextTag(s.beforeTag) &&
    s.describedBy.split(/\s+/).includes('next-action-cue') && s.cue === 'Next tutorial action';
  return check('G2', ok, `${label}: highlight on ${expected.join(' or ')} (gold ${GOLD_EDGE} outline ring, aria-describedby cue, no "Next" tag)`,
    { got: state.names, style: s });
}

// ---- the flow for one viewport --------------------------------------------------------------------------------------------

async function runViewport(scratch, width, height) {
  const vp = `${width}x${height}`;
  current = summary.viewports[vp] = { vp, gates: {}, info: {}, screenshots: [] };
  await withServer(scratch, 'srv-' + vp, (url) => withPage(scratch, width, height, 'ft-' + vp, url, async (p) => {
    const h = helpers(p);
    const { js, wait, click, idle, press, shot } = p;
    const keepShot = async (name) => { const file = await shot(join(output, name)); current.screenshots.push(file); log('SHOT ' + file); return file; };

    // Before any lesson: blank start, no highlight anywhere.
    await wait(`document.getElementById('intro-screen').open`, 'painted introduction', 30000);
    let hl = await h.highlight();
    check('G2', hl.count === 0, 'before a lesson starts, no element carries the highlight', hl);
    check('G1', await js(`document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'false' && getComputedStyle(document.getElementById('tutorial-dock')).display === 'none'`),
      'before a lesson starts, the floating card is hidden (data-tutorial-active="false")');

    // UI Redesign Slice 2: start Tutorial 1 through the painted introduction and the Starting Menu.
    await click('[data-intro-page="0"] [data-intro-next]'); // Continue on the opening title
    await click('[data-intro-page="1"] [data-intro-next]');
    await click('[data-intro-page="2"] [data-intro-begin]');
    await wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
    await click('#start-guided');
    await click('[data-briefing-begin]');
    await wait("document.getElementById('opening-veil').hidden && !document.querySelector('.view25d-veil')", 'starter revealed', 60000);
    await wait(`!document.getElementById('woodland-dialog').open && !document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 40000);
    await wait(`Boolean(document.querySelector('#view25d-host canvas'))`, '2.5D stand canvas', 60000);
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.scenarioOneWoodland && !m.state.busy)`, 'two-rack starter loaded', 40000);
    await h.waitStep('camera');
    await idle();
    await pause(400);
    await click('#tutorial-continue');
    await h.waitStep('observe');
    const areas = (await h.view()).areas.map((a) => a.areaId);
    const [r1, r2] = areas;
    hl = await h.highlight();
    checkHighlight(h, hl, ['#stand-chip'], 'step observe');
    await click('#tutorial-continue');
    await h.waitStep('trees');
    await idle();
    checkHighlight(h, await h.highlight(), ['tab:tree'], 'step trees');
    await click('#tutorial-continue');
    // Crop starts at Overlays, even if the player changes the inspector tab.
    await h.waitStep('crop');
    await idle();
    checkHighlight(h, await h.highlight(), ['#overlays-toggle'], 'step crop initially highlights Overlays');
    await click('[data-pane-button="rack"]');
    await idle();
    checkHighlight(h, await h.highlight(), ['#overlays-toggle'], 'step crop after Rack tab highlights Overlays');
    await click('#overlays-toggle');
    await idle();
    checkHighlight(h, await h.highlight(), ['#cand-crop-toggle'], 'step crop with Overlays open highlights Show Crop Candidates');
    await click('#cand-crop-toggle');
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.crop && m.state.candidates?.key === m.rootKey())`, 'crop candidates loaded', 30000);
    await click('#overlays-close');
    await click('[data-pane-button="tree"]');
    await idle();
    checkHighlight(h, await h.highlight(), ['#inspector-empty', '#crop-button', 'tab:tree', '#inspector-toggle'], 'step crop with Crop candidates on points at the Tree panel or Crop button');

    // ---- G1 + G3 (locked) on an unmarked living tree --------------------------------------------------------------------
    let treeA = await h.pickNear(r1, 14, 20);
    await wait(`document.querySelectorAll('#competition-content input[data-draft]').length > 0`, 'competitor list', 20000);
    await idle();
    await pause(300);
    const layout = await js(`(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
      const meet = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));
      const dock = document.getElementById('tutorial-dock'), side = document.getElementById('side'), map = document.getElementById('map-pane');
      const tabs = side.querySelector('.view-tabs'), paneTree = document.getElementById('pane-tree');
      const d = box(dock), s = box(side), m = box(map), t = box(tabs), pt = box(paneTree);
      const tp = box(document.getElementById('tree-panel')), ib = box(document.getElementById('inspector-body'));
      const cs = getComputedStyle(side); const padTop = parseFloat(cs.paddingTop), padBottom = parseFloat(cs.paddingBottom), gap = parseFloat(cs.rowGap) || 0;
      const available = side.clientHeight - padTop - padBottom - t.h - gap;
      // UI Redesign Slice 2: the card sits at the left margin under the status bar.
      const actionBar = box(document.querySelector('.ov-status'));
      const inspect = box(document.getElementById('mode-cell'));
      const wrapper = dock.parentElement;
      // Points outside the card but over the map: right of it, below it, and inside the overlay wrapper's own box if any.
      const w = box(wrapper);
      const probes = [
        { name: 'right of card', x: d.r + 24, y: d.y + d.h * 0.6 },
        { name: 'map centre-right', x: (d.r + s.x) / 2, y: m.y + m.h / 2 },
      ];
      if (d.b + 24 < m.b - 130) probes.push({ name: 'below card', x: d.x + d.w / 2, y: d.b + 24 });
      if (w.r > d.r + 12) probes.push({ name: 'inside overlay wrapper, beside card', x: d.r + 6, y: d.b - 12 });
      const hits = probes.map((pt) => { const e = document.elementFromPoint(pt.x, pt.y);
        return { ...pt, hit: e ? (e.id || e.getAttribute('class') || e.localName) : null, onMap: Boolean(e && (e.closest('#view25d-host') || e.closest('#map') || e.closest('#rank-layer'))), inDock: Boolean(e && dock.contains(e)),
          // Another overlay control (legend bar, action bar, side panel) legitimately sits at this point; it is not map content.
          otherUi: Boolean(e && !dock.contains(e) && !e.closest('#view25d-host') && !e.closest('#map') && !e.closest('#rank-layer') && e.closest('.ov-pill, #side')) }; });
      const inside = document.elementFromPoint(d.x + d.w / 2, d.y + Math.min(d.h / 2, 30));
      const wrapperPE = getComputedStyle(wrapper).pointerEvents, cardPE = getComputedStyle(dock).pointerEvents;
      return { dock: d, side: s, map: m, tabs: t, paneTree: pt, treePanel: tp, inspectorBody: ib, available, padTop, padBottom, gap,
        overlapTree: meet(d, tp), overlapBody: meet(d, ib), overlapSide: meet(d, s), inSide: side.contains(dock),
        sideTutorialChildren: side.querySelectorAll('.tutorial-dock, #learn-step, [data-tutorial-step-id]').length,
        inMap: map.contains(dock), belowActionBar: d.y >= actionBar.b - 0.5, leftAligned: Math.abs(d.x - actionBar.x) <= 1 && d.y - actionBar.b <= 16 && inspect.w > 0 && d.b < inspect.y,
        fitsViewport: d.x >= 0 && d.y >= 0 && d.r <= innerWidth && d.b <= innerHeight,
        oldSplitDockHeight: Math.min(innerHeight * 0.42, 24 * parseFloat(getComputedStyle(document.documentElement).fontSize)),
        paneScroll: { client: paneTree.clientHeight, scroll: paneTree.scrollHeight },
        hits, insideHit: Boolean(inside && dock.contains(inside)), wrapperPE, cardPE,
        toggle: (() => { const tg = document.getElementById('inspector-toggle'); const b = box(tg); const e = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); return { reachable: Boolean(e && tg.contains(e)), overlapCard: meet(d, b) }; })(),
        step: document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id'),
        selected: document.getElementById('insp-id').textContent.trim() };
    })()`);
    info('G1 layout', layout);
    // UI Redesign Slice 2: 400 px at 1920 x 1080, 300 px at 1280 x 720. Playtest fixes 2026-12-17: narrower, 352 / 276 px.
    const wantW = width >= 1600 ? [350, 354] : [274, 278];
    check('G1', layout.step === 'crop' && layout.selected !== '' && layout.inMap && !layout.inSide && layout.sideTutorialChildren === 0,
      `Tutorial 1 running (step crop) with tree ${layout.selected} selected: the card is inside the map pane and #side holds no tutorial child`, layout);
    check('G1', layout.dock.r <= layout.side.x + 0.5 && layout.overlapSide === 0 && layout.overlapTree === 0 && layout.overlapBody === 0,
      `card entirely left of #side (card right ${layout.dock.r.toFixed(1)} ≤ side left ${layout.side.x.toFixed(1)}), overlap with #tree-panel ${layout.overlapTree} px², #inspector-body ${layout.overlapBody} px²`, layout);
    check('G1', layout.dock.w >= wantW[0] && layout.dock.w <= wantW[1] && layout.belowActionBar && layout.leftAligned && layout.fitsViewport,
      `card ${layout.dock.w.toFixed(0)}x${layout.dock.h.toFixed(0)} at ${layout.dock.x.toFixed(0)},${layout.dock.y.toFixed(0)}: at the left margin below the status bar, width in ${wantW.join('–')} px, inside the viewport`, layout);
    check('G1', Math.abs(layout.paneTree.h - layout.available) <= 2 && layout.paneTree.h > layout.available - layout.oldSplitDockHeight + 40,
      `Tree pane height ${layout.paneTree.h.toFixed(0)} px = full panel height ${layout.available.toFixed(0)} px (the old split dock would have taken up to ${layout.oldSplitDockHeight.toFixed(0)} px of it)`, layout);
    // Probes that land on other legitimate UI (e.g. a wrapped legend bar at narrow widths) are skipped; the rest must hit the map, and none may hit the card.
    const mapProbes = layout.hits.filter((x) => !x.otherUi);
    check('G1', layout.wrapperPE === 'none' && layout.cardPE === 'auto' && layout.insideHit && mapProbes.length >= 2 && mapProbes.every((x) => x.onMap) && layout.hits.every((x) => !x.inDock),
      `click-through: overlay wrapper pointer-events ${layout.wrapperPE}, card ${layout.cardPE}; elementFromPoint outside the card hits the map at ${mapProbes.length} probes (${mapProbes.map((x) => x.name + '→' + x.hit).join(', ')}), ${layout.hits.length - mapProbes.length} skipped over other UI`, layout.hits);
    check('G1', layout.toggle.reachable && layout.toggle.overlapCard === 0, 'the collapse-inspector toggle stays reachable and is not covered by the card', layout.toggle);
    // A real click on a tree outside the card selects that tree (the card does not block the stand canvas).
    const outside = await js(`(async () => {
      const d = (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics();
      const st = await import(new URL('multi/store.js', location.href).href);
      const canvas = document.querySelector('#view25d-host canvas');
      const dockRect = document.getElementById('tutorial-dock').getBoundingClientRect();
      if (!d || !canvas || !st.state.view) return null;
      for (const area of st.state.view.areas) {
        for (const tree of area.trees) {
          if (!tree.isLiving || tree.treeId === ${S(treeA)}) continue;
          const pt = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * 0.72, tree.zm);
          if (!pt || pt.clientX < dockRect.right + 30 || pt.clientY < dockRect.top || pt.clientY > dockRect.bottom) continue;
          if (document.elementFromPoint(pt.clientX, pt.clientY) !== canvas) continue;
          const hit = d.hitTestClientPoint(pt.clientX, pt.clientY);
          if (hit && hit.hitKind === 'tree' && hit.treeId === tree.treeId) return { id: tree.treeId, x: pt.clientX, y: pt.clientY };
        }
      }
      return null; })()`);
    if (outside) {
      await press(outside);
      await idle();
      await pause(300);
      const now = await h.selected();
      check('G1', now === outside.id, `a real click on a crown beside the card (level with it) selects that tree (${now === outside.id ? 'selected' : 'got ' + now})`, outside);
      treeA = await h.pickNear(r1, 14, 20); // back to an unmarked tree for the gate checks
    } else check('G1', false, 'found a crown beside the card for the real click-through check');
    // Minimise toggle.
    await click('#tutorial-dock-toggle');
    await pause(200);
    const mini = await js(`(() => { const d = document.getElementById('tutorial-dock'); const s = document.getElementById('learn-step');
      return { collapsed: d.getAttribute('data-collapsed'), stepShown: getComputedStyle(s).display !== 'none', h: d.getBoundingClientRect().height,
        title: document.getElementById('tutorial-dock-title').textContent, expanded: document.getElementById('tutorial-dock-toggle').getAttribute('aria-expanded'),
        stillStep: document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null,
        stored: (() => { try { return sessionStorage.getItem('ccf.multi.tutorialDockCollapsed'); } catch { return 'ERR'; } })() }; })()`);
    await click('#tutorial-dock-toggle');
    await pause(200);
    const maxi = await js(`(() => { const d = document.getElementById('tutorial-dock'); return { collapsed: d.getAttribute('data-collapsed'),
      stepShown: getComputedStyle(document.getElementById('learn-step')).display !== 'none', h: d.getBoundingClientRect().height }; })()`);
    check('G1', mini.collapsed === 'true' && !mini.stepShown && mini.h < 60 && mini.expanded === 'false' && /Stage 1 · Step 4 of 13 · Pick your first Crop Tree in Rack 1\./.test(mini.title) &&
      mini.stillStep === 'crop' && mini.stored === 'true' && maxi.collapsed === 'false' && maxi.stepShown && maxi.h > mini.h + 60,
    `minimise toggle: collapsed bar ${mini.h.toFixed(0)} px shows "${mini.title}", restored card ${maxi.h.toFixed(0)} px; choice kept in sessionStorage only`, { mini, maxi });
    if (width === 1920) await keepShot('floating-tutorial-full-inspector-1920x1080.png');

    // G3 locked state on tree A.
    let cs = await h.competitorState();
    info('G3 locked state', cs);
    check('G3', cs.boxes > 0 && cs.enabled === 0 && cs.checked === 0, `unmarked living tree: all ${cs.boxes} competitor ticks disabled`, cs);
    check('G3', cs.addDisabled, 'competitor "Add to Work Plan" disabled while the tree is not a Crop Tree', cs);
    check('G3', cs.note === GATE_TEXT && cs.noteAbove && cs.describedBy === 'competitor-crop-gate',
      `#competitor-crop-gate shows the exact sentence directly above the list, wired by aria-describedby`, cs);
    check('G3', cs.ranks.length === 0 || cs.ranks.every((r) => r.disabled), `numbered map buttons (${cs.ranks.length}) are either retired in 2.5D or disabled`, cs.ranks);
    check('G3', cs.fellShown && cs.fellDisabled === false && cs.fellText === 'Fell this tree' && /\bfell-self-button\b/.test(cs.fellClass),
      'a separate, enabled "Fell this tree" button is shown', cs);
    // Real clicks on a disabled tick and on a numbered map button change nothing.
    const tryTick = await js(`(() => { const b = document.querySelector('#competition-content input[data-draft]'); b.scrollIntoView({ block: 'center' });
      const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await press(tryTick);
    const rank = await js(`(() => { const b = document.querySelector('#rank-layer [data-rank-toggle]'); if (!b) return null; const r = b.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2; const e = document.elementFromPoint(x, y); return e && b.contains(e) ? { x, y } : null; })()`);
    if (rank) await press(rank);
    await pause(300);
    const draftAfter = await h.store('m.draftOf(m.state.areaId).length');
    cs = await h.competitorState();
    check('G3', draftAfter === 0 && cs.checked === 0 && cs.addDisabled, `clicking a locked tick${rank ? ' and a numbered map button' : ''} adds nothing to the draft (draft ${draftAfter})`, { draftAfter, rank: Boolean(rank) });
    if (width === 1280) await keepShot('_locked-1280x720.png');

    // "Fell this tree" queues exactly one pending order for tree A; nothing is felled, nothing approved, no event recorded.
    const before = await h.view();
    await click('#add-reference');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${before.pending.length + 1})`, 'one pending Fell order', 15000);
    await pause(300);
    const afterFell = await h.view();
    const ordersForA = afterFell.pending.filter((o) => o.treeId === treeA);
    const statusA = await h.store(`(m.itemOf(m.state.areaId, ${S(treeA)}) || {}).status`);
    check('G3', afterFell.pending.length === before.pending.length + 1 && ordersForA.length === 1 && afterFell.approved === null &&
      afterFell.events.length === before.events.length && afterFell.source.workRevision === before.source.workRevision && statusA === 'PendingFell' &&
      afterFell.areas.every((a) => a.trees.filter((t) => !t.isLiving).length === before.areas.find((b) => b.areaId === a.areaId).trees.filter((t) => !t.isLiving).length),
    `"Fell this tree" queued exactly one pending Fell order for ${treeA} (status ${statusA}); nothing felled, no plan approved, no execution event`, { pending: afterFell.pending.length, ordersForA, statusA });
    // Per-order removal still works; remove it so the tutorial's "mark" step is reached with an empty plan.
    await click('[data-pane-button="plan"]');
    await wait(`document.querySelector('#pending-areas [data-remove]')`, 'per-order remove button', 10000);
    if (await js(`!document.querySelector('.work-plan-orders-collapse')?.open`)) await click('#pending-orders-summary');
    await click('#pending-areas [data-remove]');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${before.pending.length})`, 'pending order removed', 15000);
    check('G3', (await h.view()).pending.length === before.pending.length, 'per-order removal from the Work Plan still works');
    await click('[data-pane-button="tree"]');

    // Tree B (in Rack 1, matching the Stage 1 Rack 1 spotlight): locked, then marked as a Crop Tree → unlocked in the same render, Add works.
    const treeB = await h.pickNear(r1, 30, 20, [treeA]);
    await wait(`document.querySelectorAll('#competition-content input[data-draft]').length > 0`, 'competitor list B', 20000);
    await idle();
    cs = await h.competitorState();
    check('G3', cs.enabled === 0 && cs.note === GATE_TEXT, `second unmarked tree ${treeB}: list locked with the sentence before marking`, cs);
    checkHighlight(h, await h.highlight(), ['#crop-button'], 'step crop with an unmarked Rack 1 tree selected');
    if (width === 1920) await keepShot('crop-tree-button-highlight-1920x1080.png');
    const tMark = Date.now();
    await click('#crop-button');
    await wait(`(() => { const b = [...document.querySelectorAll('#competition-content input[data-draft]')]; return b.length > 0 && b.some((x) => !x.disabled) && !document.getElementById('competitor-crop-gate'); })()`, 'unlocked list', 20000);
    const unlockMs = Date.now() - tMark;
    cs = await h.competitorState();
    const crops = (await h.view()).areas.find((a) => a.areaId === r1).cropTreeIds;
    check('G3', crops.includes(treeB) && cs.enabled > 0 && cs.note === null && cs.describedBy === null && (await h.selected()) === treeB,
      `after marking ${treeB} as a Crop Tree the ticks unlock without reload or re-selection (${cs.enabled} of ${cs.boxes} enabled, ${unlockMs} ms incl. server round trip)`, cs);
    check('G3', !cs.fellShown, '"Fell this tree" is not offered for a retained Crop Tree (the engine refuses to fell one)', cs);
    // Tutorial steps after the mark: competitors (auto) → mark.
    await h.waitStep('mark', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#competition-content'], 'step mark before ticking a competitor');
    const firstId = await js(`document.querySelector('#competition-content input[data-draft]:not(:disabled)').dataset.draft`);
    await click('#competition-content input[data-draft=' + S(firstId) + ']');
    await pause(200);
    cs = await h.competitorState();
    check('G3', cs.checked === 1 && !cs.addDisabled, 'ticking a competitor of the Crop Tree enables "Add to Work Plan"', cs);
    checkHighlight(h, await h.highlight(), ['#add-button'], 'step mark after ticking a competitor');
    if (width === 1280) await keepShot('_unlocked-1280x720.png');
    const pendingBefore = (await h.view()).pending.length;
    await click('#add-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${pendingBefore + 1})`, 'competitor added', 15000);
    check('G3', true, 'the unlocked competitor Add queued its pending Fell order');

    // ---- G2 through habitat / rack1-framework / rack2-thinning / thinning-execute / advance1 / growthResponse / Stage 2
    await h.waitStep('habitat', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#overlays-toggle'], 'step habitat before opening Overlays');
    await click('#overlays-toggle');
    await pause(200);
    // Crop candidates are still on, so turning Habitat on (exclusive) switches them cleanly; verify highlight points at candidate toggle.
    checkHighlight(h, await h.highlight(), ['#cand-habitat-toggle'], 'step habitat with Overlays open');
    await click('#cand-habitat-toggle');
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.habitat && !m.state.candidateFilter.crop && m.state.candidates?.key === m.rootKey() && m.state.candidates.habitat.some((e) => e.treeId === m.selectedId()))`, 'habitat candidate selected', 30000);
    await click('#overlays-close');
    await click('#habitat-button');
    await idle();
    // Wave 4 removed the Stand Inspection step from Stage 1; step 8 is rack1-framework (Finish Rack 1: 4 Crop Trees drafted).
    await h.waitStep('rack1-framework', 20000);
    await idle();
    await pause(200);
    if (!await h.store('m.state.overheadView')) {
      checkHighlight(h, await h.highlight(), ['#view25d-overhead'], 'step rack1-framework before switching to Overhead');
      await click('#view25d-overhead');
      await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.overheadView)`, 'overhead active', 15000);
    }
    checkHighlight(h, await h.highlight(), ['#overlays-toggle'], 'step rack1-framework with Habitat candidates still on');
    await click('#overlays-toggle');
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#cand-habitat-toggle', '#cand-crop-toggle'], 'step rack1-framework with Overlays open');
    await click('#cand-crop-toggle');
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.crop && !m.state.candidateFilter.habitat && m.state.candidates?.key === m.rootKey())`, 'crop candidates active', 30000);
    await click('#overlays-close');
    await pause(300);
    const points = [[r1, 6, 8], [r1, 34, 32], [r1, 6, 32], [r1, 20, 10]];
    let firstWave = true;
    for (const point of points) {
      if ((await h.domStep()) !== 'rack1-framework') break;
      const id = await h.pickNear(...point, [treeA, treeB]);
      await idle();
      if (firstWave) { checkHighlight(h, await h.highlight(), ['#crop-button'], 'step rack1-framework with an unmarked Rack 1 tree inspected'); firstWave = false; }
      await h.markCrop(id);
      await h.addCompetitors(1);
    }
    await h.waitStep('rack2-thinning', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#extend-tab', 'tab:extend'], 'step rack2-thinning highlights Extend tab');
    await click('#extend-tab');
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.extendTreatment?.preview && !m.state.extendTreatment.pending) && !document.getElementById('extend-accept').disabled`, 'Extend preview ready', 45000);
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#extend-accept'], 'step rack2-thinning highlights Apply Marks & Stage Removals once target cards load');
    await click('#extend-accept');
    await h.waitStep('prune', 30000);
    await click('#tutorial-continue');
    await h.waitStep('thinning-execute', 30000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#approve'], 'step thinning-execute opens on Approve after pruning');
    await click('[data-pane-button="tree"]');
    await idle();
    checkHighlight(h, await h.highlight(), ['tab:plan'], 'step thinning-execute guides the player back to Work Plan');
    await click('[data-pane-button="plan"]');
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#approve'], 'step thinning-execute on Work Plan highlights Approve');
    await wait(`!document.getElementById('approve').disabled`, 'Approve enabled', 20000);
    await click('#approve');
    await wait(`!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#execute'], 'step thinning-execute once approved highlights Execute');
    await click('#execute');
    // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
    await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
    await wait(`!document.documentElement.classList.contains('busy')`, 'execute done', 30000);
    await h.waitStep('advance1', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#advance-more'], 'step advance1');
    const years = await h.advanceUntilStepLeaves('advance1');
    await h.waitStep('growthResponse', 20000);
    await idle();
    await pause(200);
    info('years advanced to reach the review', years);
    await click('#tutorial-continue');
    await wait(`Boolean(document.querySelector('#learn-step .tutorial-complete') && document.querySelector('#learn-step button.primary'))`, 'Stage 1 completion card with Start Stage 2', 20000);
    await click('#learn-step button.primary');
    await h.waitStep('review', 20000);
    await click('#tutorial-continue');
    await idle();
    if ((await h.domStep()) === 'competitors') {
      await h.selectTree(r1, treeB);
    }
    await h.waitStep('wave2', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#inspector-empty', '#crop-button', '#competition-content', '#add-button', 'tab:tree', 'tab:plan', '#approve', '#inspector-toggle'],
      'step wave2 (a release control or the tab that opens it)');

    // The History comparison now follows a second thinning, at the beginning of Stage 3.
    if ((await h.selected()) !== treeB) await h.selectTree(r1, treeB);
    await h.addCompetitors(2);
    await h.waitStep('execute');
    await h.approveAndExecute();
    await h.waitStep('advance2');
    check('G2', await h.advanceUntilStepLeaves('advance2') === 4, 'second thinning reaches the Year 8 review');
    await wait("document.querySelector('#learn-step .tutorial-complete') && document.querySelector('#learn-step button.primary')", 'Stage 2 complete');
    await click('#learn-step button.primary');
    await h.waitStep('compare1', 20000);
    await idle();
    await pause(200);
    checkHighlight(h, await h.highlight(), ['#history-open'], 'Stage 3 step compare1 before opening History');
    await click('#history-open');
    await wait(`!document.getElementById('history-then-now').hidden`, 'History Then vs. Now shown', 20000);
    await pause(300);
    const historyThenNow = await js(`(() => { const box = document.getElementById('history-then-now');
      return { visible: Boolean(box && !box.hidden && box.getBoundingClientRect().height > 0),
        graphs: box ? box.querySelectorAll('[data-then-now="graph"]').length : 0,
        text: box ? box.textContent.trim().slice(0, 240) : '' }; })()`);
    check('G2', historyThenNow.visible && historyThenNow.graphs === 1 && /Then|Year 0/i.test(historyThenNow.text) && /cm/.test(historyThenNow.text),
      'Stage 3 compare1 renders Then vs. Now inside History', historyThenNow);
    checkHighlight(h, await h.highlight(), ['#history-then-now'], 'Stage 3 step compare1 with History open (Then vs. Now)');
    await click('#history-close');

    // Pause the lesson: the card hides and every highlight clears.
    // UI Redesign Slice 2: Pause this lesson moved from the card to the Lessons List (top-bar Learn).
    await click('#learn-open');
    await pause(300);
    await click('#tutorial-menu-pause');
    await idle();
    await pause(300);
    hl = await h.highlight();
    const paused = await js(`(() => { const d = document.getElementById('tutorial-dock'); return { active: d.getAttribute('data-tutorial-active'), display: getComputedStyle(d).display,
      spot: document.querySelectorAll('[aria-describedby~="next-action-cue"]').length }; })()`);
    check('G2', hl.count === 0 && paused.spot === 0 && paused.active === 'false' && paused.display === 'none',
      'after "Pause this lesson" the card hides and no highlight (class, attribute or aria cue) remains anywhere in the DOM', { hl, paused });

    const ov = await js(noOverflowExpr(width));
    check('G4', ov.ok, `zero horizontal overflow at ${vp}`, ov);

    // G4 page problems.
    const problems = p.problems();
    check('G4', problems.length === 0, `zero console errors / exceptions / CSP violations / 404s / failed loads (${problems.length})`, problems);
    if (width === 1280) await composite(p);
  }, output), (ok, label, detail) => check('G4', ok, label, detail));
}

// The locked and unlocked competitor panels side by side in one image, drawn on about:blank in the same browser.
async function composite(p) {
  const { readFile } = await import('node:fs/promises');
  const locked = (await readFile(join(output, '_locked-1280x720.png'))).toString('base64');
  const unlocked = (await readFile(join(output, '_unlocked-1280x720.png'))).toString('base64');
  await p.cdp.send('Page.navigate', { url: 'about:blank' });
  await pause(400);
  await p.cdp.send('Emulation.setDeviceMetricsOverride', { width: 2 * 1280 + 24, height: 720 + 56, deviceScaleFactor: 1, mobile: false });
  await p.js(`(() => { document.body.style.cssText = 'margin:0;background:#0b1523;color:#f0d690;font:600 18px sans-serif;display:flex;gap:24px';
    const panel = (title, src) => { const f = document.createElement('figure'); f.style.cssText = 'margin:0;width:1280px';
      const c = document.createElement('figcaption'); c.textContent = title; c.style.cssText = 'height:56px;line-height:56px;padding-left:12px';
      const i = document.createElement('img'); i.src = 'data:image/png;base64,' + src; i.width = 1280; i.height = 720; f.append(c, i); return f; };
    document.body.append(panel('LOCKED — tree not a Crop Tree: ticks and Add disabled, sentence shown, "Fell this tree" available', ${S(locked)}),
      panel('UNLOCKED — same panel after marking a Crop Tree: ticks enabled, a tick enables Add to Work Plan', ${S(unlocked)}));
    return Promise.all([...document.images].map((i) => i.decode())); })()`);
  const file = await p.shot(join(output, 'competitor-gate-locked-vs-unlocked-1280x720.png'));
  current.screenshots.push(file);
  log('SHOT ' + file);
  await rm(join(output, '_locked-1280x720.png'), { force: true });
  await rm(join(output, '_unlocked-1280x720.png'), { force: true });
}

// ---- main -------------------------------------------------------------------------------------------------------------------

await mkdir(output, { recursive: true });
if (!existsSync(uiDll)) { console.error('STOP: build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release'); process.exit(2); }
summary.browser = chromiumVersion();
summary.node = process.version;
log('floating-tutorial-ux · ' + summary.browser + ' · node ' + process.version + ' · lesson ' + LESSON);
const scratch = await makeScratch();
let fatal = null;
try {
  for (const [width, height] of viewports) {
    try { await runViewport(scratch, width, height); }
    catch (error) { fatal = error; current.fatal = String(error.message); log(`FAIL [${current.vp} FATAL] ${error.message}`); current.gates.FATAL = { pass: 0, fail: 1 }; }
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
let pass = 0, fail = 0;
for (const v of Object.values(summary.viewports)) {
  v.totals = { pass: 0, fail: 0 };
  for (const [name, g] of Object.entries(v.gates)) {
    v.totals.pass += g.pass; v.totals.fail += g.fail;
    log(`GATE [${v.vp}] ${name}: ${g.fail === 0 ? 'PASS' : 'FAIL'} (${g.pass} pass / ${g.fail} fail)`);
  }
  pass += v.totals.pass; fail += v.totals.fail;
}
summary.totals = { pass, fail };
summary.result = fail === 0 && !fatal ? 'PASS' : 'FAIL';
summary.finishedUtc = new Date().toISOString();
log(`RESULT ${summary.result} — ${pass} pass / ${fail} fail`);
const mask = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');
await writeFile(join(output, 'floating-tutorial-summary.json'), mask(JSON.stringify(summary, null, 2)) + '\n');
await writeFile(join(output, 'floating-tutorial-run.log'), mask(lines.join('\n')) + '\n');
process.exit(summary.result === 'PASS' ? 0 : 1);
