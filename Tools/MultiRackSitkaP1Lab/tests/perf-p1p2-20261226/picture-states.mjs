// Takes whole-page pictures of one stand in a fixed list of states, so a BASE build and a feature build can be compared
// pixel by pixel with compare-screenshots.mjs. Same clicks, same camera, no instrumentation.
// Usage: node picture-states.mjs --stand 2-rack|5-rack|scenario-2|pine-moisture --out <dir> [--ui-dll <dll>] [--viewport WxH]
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from './stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const { chromiumLaunchArgs, defaultChromiumExecutable, findVisibleStandTree, withFreshServer } = await import('../shared/chromium-boot.mjs');
const custom = (speciesMix) => ({
  choice: 'custom', economyEnabled: false, confirmDiscardUnsaved: true,
  recipe: { ...BENCH_STANDS[2].newWoodlandBody.recipe, laneCount: 5, widthM: 80, lengthM: 60, seed: 4242, speciesMix },
});
const standId = opt('stand', '2-rack');
const body = {
  'scenario-2': { choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true },
  'pine-moisture': custom('ScotsPineSitkaTwoZone'),
}[standId] || BENCH_STANDS.find((s) => s.id === standId).newWoodlandBody;
const out = opt('out');
mkdirSync(out, { recursive: true });
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((r) => {
  const s = createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); });
});

await withFreshServer(async ({ baseUrl }) => {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-pictures-' + process.pid);
  mkdirSync(profile, { recursive: true });
  const browser = spawn(defaultChromiumExecutable(), [...chromiumLaunchArgs(W, H, {
    extra: ['--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + profile],
  }), 'about:blank'], { stdio: 'ignore' });
  const errors = [];
  try {
    let page = null;
    for (let i = 0; i < 100 && !page; i++) {
      await sleep(100);
      page = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    let seq = 0;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
      const m = JSON.parse(event.data);
      if (m.id) { const [ok, no] = pending.get(m.id); pending.delete(m.id); if (m.error) no(new Error(m.error.message)); else ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    });
    const send = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; pending.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
    const cdp = { send };
    const js = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const mod = (x) => js(`(async () => { const s = await import(new URL('multi/store.js', location.href));
      const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics?.(); return (${x}); })()`);
    const until = async (probe, what, ms = 30000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await probe().catch(() => false)) return;
      throw new Error('timed out: ' + what);
    };
    const settled = async () => {
      await until(() => mod(`!s.state.busy && s.state.view && !document.querySelector('.view25d-veil') && !s.state.treeHistory?.pending &&
        (!s.state.competitionTarget || s.currentReport()?.targetTreeId === s.state.competitionTarget.treeId)`), 'settled');
      await sleep(350);
    };
    const mouse = async (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
    const camera = (x, z, zoom) => mod(`d.frameWorldPoint(${x}, 0, ${z}, { polarDeg: 42, azimuthDeg: 22, zoom: ${zoom} })`);
    let n = 0;
    const shot = async (name) => {
      await settled();
      await mouse('mouseMoved', W - 3, H - 3);
      await sleep(450);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(out, `${standId}-${W}-${String(++n).padStart(2, '0')}-${name}.png`), Buffer.from(data, 'base64'));
    };
    const usable = (selector) => js(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); return Boolean(b) && !b.disabled && b.getClientRects().length > 0; })()`);
    const button = async (selector) => {
      const ok = await js(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b || b.disabled || b.hidden) return false; b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; })()`);
      if (!ok) throw new Error('no usable button ' + selector);
      await sleep(30);
      await settled();
    };
    const pick = async (lane, test) => {
      const t = await findVisibleStandTree(cdp, lane, test);
      if (!t) throw new Error('no visible tree in ' + lane + ' for ' + test);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(type, t.x, t.y);
      await until(() => mod(`s.selectedId() === ${JSON.stringify(t.treeId)}`), 'selected');
      await settled();
      return t;
    };
    // Far from the selected tree: a click on a Crop Tree's competitor ticks it instead of selecting it.
    const free = (areaTree) => `t.isLiving && (() => { const q = area.trees.find((x) => x.treeId === s.selectedId()); return !q || Math.hypot(t.xm - q.xm, t.zm - q.zm) > 9; })() && !area.cropTreeIds.includes(t.treeId) && !area.habitatTreeIds.includes(t.treeId) && !view.pending.some((p) => p.treeId === t.treeId)${areaTree}`;

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await until(() => js(`document.readyState === 'complete'`), 'page');
    const status = await js(`(async () => { const v = (await (await fetch('api/multi/view')).json()).view;
      return (await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...${JSON.stringify(body)},
        fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision } }) })).status; })()`);
    if (status !== 200) throw new Error('woodland/new ' + status);
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await until(() => js(`Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`), '2.5D view');
    const gpu = await js(`(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2'); return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`);
    if (!/intel.*uhd.*630/i.test(gpu)) throw new Error('unexpected renderer ' + gpu);
    await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
    await closeStartMenuToWoodland(cdp, { timeoutMs: 8000 }).catch(() => {});

    await shot('start');
    const a = await pick('MA-A', free(''));
    await camera(a.xm, a.zm, 1.8);
    await shot('selected');
    await button('#crop-button');
    await shot('crop');
    await js(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')?.click()`);
    await shot('draft-tick');
    const b = await pick('MA-A', free(` && Math.hypot(t.xm - ${a.xm}, t.zm - ${a.zm}) > 5`));
    await button('#add-reference');
    await shot('fell-selected');
    await pick('MA-A', free(` && Math.hypot(t.xm - ${b.xm}, t.zm - ${b.zm}) > 3`));
    if (await js(`!document.getElementById('habitat-button').hidden`)) await button('#habitat-button');
    await shot('habitat');
    for (const lens of ['regeneration', 'harvesting', 'habitat', 'woodland']) {
      if (!(await usable(`[data-lens-btn="${lens}"]`))) continue;
      await button(`[data-lens-btn="${lens}"]`);
      await shot('lens-' + lens);
    }
    if (await js(`!document.getElementById('overlay-moisture').hidden`)) {
      await button('#overlay-moisture');
      await shot('moisture-off');
      await button('#overlay-moisture');
      await shot('moisture-on');
    }
    for (const pane of ['plan', 'trees', 'history', 'details', 'tree']) {
      await button(`[data-pane-button="${pane}"]`);
      await shot('pane-' + pane);
    }
    await button('[data-minimap-lane="MA-B"]');
    await shot('rack-b');
    const c = await pick('MA-B', free(''));
    await camera(c.xm, c.zm, 1.4);
    await shot('rack-b-selected');
    await button('#crop-button');
    await shot('rack-b-crop');
    await pick('MA-A', 'area.cropTreeIds.includes(t.treeId)').catch(() => pick('MA-A', 't.isLiving'));
    await shot('other-rack-click');
    const lanes = await js(`document.querySelectorAll('[data-minimap-lane]').length`);
    if (lanes > 3) {
      await button('[data-minimap-lane="MA-D"]');
      await shot('rack-d');
      await pick('MA-D', free(''));
      await button('#crop-button');
      await shot('rack-d-crop');
      await button('[data-minimap-lane="MA-A"]');
    }
    await button('#workplan-open');
    await button('#approve');
    await shot('approved');
    await button('#execute');
    await shot('worked');
    await button('#advance');
    await until(() => mod('s.state.view.source.ecologicalYear > 0'), 'next year');
    await shot('next-year');
    await pick('MA-A', free(''));
    await button('#crop-button');
    await shot('next-year-crop');
    if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
    console.log(`[pictures] ${standId} ${W}x${H}: ${n} pictures, 0 page errors, renderer ${gpu}`);
    ws.close();
  } finally {
    browser.kill('SIGKILL');
    await sleep(300);
    rmSync(profile, { recursive: true, force: true });
  }
}, { label: 'pictures' });
