// CCF Multi-2D — Angled 2.5D Stand View (Three.js) First Playable Slice verifier over real Windows Edge CDP.
// Proves: lazy-load, Scenario 1 loop on 0.16 ha / 2-rack Sitka plot, orbit/pan/zoom/rack focus, raycast picking,
// flat + CCF_TEST_SYNTHETIC_SLOPE ground-pick accuracy, WebGL2 fallback, WebGL disposal across switches,
// 0.64 ha / ~1,344-tree telemetry, and 3 real PNG screenshots.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};

const flatUrl = opt('url');
const slopeUrl = opt('slope-url');
const outDir = opt('out', '.');
const vpArg = opt('viewport', '1920x1080');
const saveShots = opt('save-screenshots', '0') === '1';
const [vpW, vpH] = vpArg.split('x').map(Number);
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

if (!flatUrl || !slopeUrl || !Number.isFinite(vpW) || !Number.isFinite(vpH)) {
  console.error('Usage: node drive-view25d-slice.mjs --url <flatUrl> --slope-url <slopeUrl> --out <dir> --viewport <WxH> [--save-screenshots 1]');
  process.exit(2);
}

let failures = 0;
const vpTag = `[${vpW}x${vpH}]`;
const log = (msg) => console.log(msg);
function check(ok, title) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vpTag} ${title}`);
  if (!ok) failures += 1;
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { resolve, reject } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        cdp.events.push(msg);
      }
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function launchEdge(w, h) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-view25d-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    '--headless=new',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${w},${h}`,
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    'about:blank',
  ], { stdio: 'ignore', detached: false });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* retry */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Edge did not expose a CDP page target');
  }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  }
  return res.result.value;
}

async function waitFor(cdp, expr, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expr + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  const alert = await evaluate(cdp, "document.getElementById('alert')?.textContent?.slice(0, 200) || ''").catch(() => '');
  throw new Error('timed out waiting for ' + what + ' | alert=' + alert);
}

async function clickEl(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 15000);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(60);
  const pt = await evaluate(cdp, `(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 };
  })()`);
  if (!pt || !pt.ok) throw new Error('cannot click ' + selector);
  await clickPoint(cdp, pt.x, pt.y);
}

async function clickPoint(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  await sleep(220);
}

async function dragPoints(cdp, x0, y0, x1, y1, button = 'left', steps = 8) {
  const buttons = button === 'right' ? 2 : 1;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button, buttons, clickCount: 1, pointerType: 'mouse' });
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button, buttons, pointerType: 'mouse' });
    await sleep(25);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(200);
}

async function wheelAt(cdp, x, y, deltaY) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY, pointerType: 'mouse' });
  await sleep(200);
}

async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => {
    const r = await fetch(${JSON.stringify(path)}, ${body === undefined
      ? `{ method: 'GET', cache: 'no-store' }`
      : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text();
    let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, payload: p };
  })()`);
}

const STORE = "(await import(new URL('multi/store.js', location.href).href))";
const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";

function makeAuditor(cdp) {
  const bad = [], consoleIssues = [], csp = [], view25dReqs = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') {
        consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      }
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') {
        consoleIssues.push(JSON.stringify(e.params.args).slice(0, 300));
      }
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) consoleIssues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        const u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL ' + u);
        if (!u.startsWith('data:') && /\/multi\/map\/view25d\/|three(?:\.core|\.module)?\.min\.js|OrbitControls\.js/i.test(u)) {
          view25dReqs.push(st + ' ' + u.replace(/^.*\/multi\//, 'multi/'));
        }
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) {
        bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
      }
      if (e.method === 'Network.requestWillBeSent') {
        const u = e.params.request?.url || '';
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL-REQ ' + u);
      }
    }
    cdp.events.length = 0;
  };
  return { collect, bad, consoleIssues, csp, view25dReqs };
}

async function wait2DReady(cdp, label) {
  await waitFor(cdp, "document.getElementById('crowns') && document.querySelectorAll('#crowns use').length > 0 && !document.documentElement.classList.contains('busy')", label, 40000);
}

async function wait25DReady(cdp, label) {
  await waitFor(cdp, "Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && document.getElementById('view-mode-25d')?.getAttribute('aria-pressed') === 'true'", label, 20000);
  await sleep(300);
}

async function saveScreenshot(cdp, filename) {
  await sleep(300);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(res.data, 'base64');
  const fullPath = join(outDir, filename);
  writeFileSync(fullPath, buf);
  const size = statSync(fullPath).size;
  log(`SHOT ${filename} (${size} bytes)`);
  return { path: fullPath, size };
}

async function createPlot(cdp, targetUrl, body, label) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision };
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence, confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error(label + ' woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 300));
  await cdp.send('Page.navigate', { url: targetUrl });
  await sleep(300);
  await wait2DReady(cdp, label);
}

const telemetry = { viewport: `${vpW}x${vpH}` };

(async () => {
  const { cdp, child, profile } = await launchEdge(vpW, vpH);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const audit = makeAuditor(cdp);

    // ---- Phase A: Fresh 2D lazy-load check & 0.16 ha / 2-rack Sitka Scenario 1 loop ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fresh 2D load');
    audit.collect();
    const hasCanvas2D = await evaluate(cdp, "Boolean(document.querySelector('#view25d-host canvas'))");
    check(audit.view25dReqs.length === 0 && !hasCanvas2D,
      `A01 fresh 2D session loads zero view25d/Three.js modules and creates zero WebGL canvas (reqs=${JSON.stringify(audit.view25dReqs)})`);

    // Build 0.16 ha / 2-rack Pure Sitka plot (40m x 40m = 0.16 ha, 2 racks, Sitka 100%).
    const opts = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
    const speciesList = opts.builder.species.map((s) => s.value);
    const sitkaTwoRackBuilder = {
      ...opts.builder.defaultRecipe,
      template: 'Rectangle',
      widthM: 40,
      depthM: 40,
      southWest: 0,
      southEast: 0,
      northEast: 0,
      northWest: 0,
      laneCount: 2,
      moisturePattern: 'Uniform',
      uniformClass: 'FreshMoistMineral',
      paintOverrides: [],
      deerBrowsing: 'Standard',
      speciesMix: speciesList.map((s) => ({ speciesId: s, percent: s === 'sitka-spruce' ? 100 : 0 })),
      startAgeYears: 30,
      stockingStemsPerHectare: 1600,
      edgeSeedTreeCount: 0,
      seed: 20261201,
    };
    await createPlot(cdp, flatUrl, { choice: 'custom', builder: sitkaTwoRackBuilder }, '0.16 ha 2-rack Sitka plot');
    audit.collect();
    const plotInfo = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const sum = st.state.view.woodlandSummary;
      const areas = st.allAreas();
      return { areaHa: Number(sum.areaHa.toFixed(4)), rackCount: areas.length, totalLiving: sum.livingCount, areaIds: areas.map((a) => a.areaId) };
    })()`);
    check(Math.abs(plotInfo.areaHa - 0.16) < 0.005 && plotInfo.rackCount === 2 && audit.view25dReqs.length === 0,
      `A02 0.16 ha / 2-rack Sitka plot ready in 2D (areaHa=${plotInfo.areaHa}, racks=${plotInfo.rackCount}, living=${plotInfo.totalLiving}, view25dReqs=${audit.view25dReqs.length})`);

    // Capture extreme N/S/E/W living tree IDs and their real rendered 2D SVG screen coordinates on the FLAT serve
    // before switching to 2.5D so we can verify non-mirrored screen-space orientation on identical tree IDs.
    const orient2D = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const allLiving = [];
      for (const area of st.allAreas()) {
        for (const tr of area.trees) {
          if (tr.isLiving) allLiving.push({ areaId: area.areaId, treeId: tr.treeId, xm: tr.xm, zm: tr.zm, elev: tr.elevationM || 0 });
        }
      }
      const north = allLiving.reduce((best, t) => (t.zm > best.zm ? t : best), allLiving[0]);
      const south = allLiving.reduce((best, t) => (t.zm < best.zm ? t : best), allLiving[0]);
      const east = allLiving.reduce((best, t) => (t.xm > best.xm ? t : best), allLiving[0]);
      const west = allLiving.reduce((best, t) => (t.xm < best.xm ? t : best), allLiving[0]);
      const svgPt = (t) => {
        const el = document.querySelector('#crowns g[data-tree-id="' + t.treeId + '"] circle.crown')
          || document.querySelector('#crowns g[data-tree-id="' + t.treeId + '"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          treeId: t.treeId,
          xm: Number(t.xm.toFixed(3)),
          zm: Number(t.zm.toFixed(3)),
          clientX: Number((r.left + r.width / 2).toFixed(2)),
          clientY: Number((r.top + r.height / 2).toFixed(2)),
        };
      };
      return {
        north: svgPt(north),
        south: svgPt(south),
        east: svgPt(east),
        west: svgPt(west),
      };
    })()`);

    // Switch to 2.5D Stand.
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, '2.5D mount');
    audit.collect();
    const diagInit = await evaluate(cdp, `(async () => {
      const mod = ${ADAPTER};
      const d = mod.getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const gl = canvas.getContext('webgl2');
      const px = new Uint8Array(4 * 4 * 4);
      const cw = canvas.width, ch = canvas.height;
      gl.readPixels(Math.floor(cw / 2) - 2, Math.floor(ch / 2) - 2, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const nonBg = [...px].some((v, idx) => idx % 4 !== 3 && v !== 11 && v !== 21 && v !== 35);
      return {
        mounted: d.mounted,
        camType: d.camera.type,
        polar: d.camera.polarAngleDeg,
        azimuth: d.camera.azimuthAngleDeg,
        zoom: d.camera.zoom,
        counts: d.counts,
        memory: d.memory,
        renderInfo: d.renderInfo,
        lastRenderMs: d.lastRenderMs,
        webglErrors: d.webglErrors,
        canvasW: cw,
        canvasH: ch,
        nonBg,
      };
    })()`);
    check(diagInit.mounted && diagInit.camType === 'OrthographicCamera' && diagInit.polar >= 35 && diagInit.polar <= 45 &&
      diagInit.counts.living === plotInfo.totalLiving && diagInit.counts.groundAreas === 2 && diagInit.webglErrors === 0 &&
      audit.view25dReqs.length >= 4 && audit.bad.length === 0 && audit.csp.length === 0 && audit.consoleIssues.length === 0,
      `A03 2.5D WebGL2 mounted cleanly (ortho polar=${diagInit.polar} deg, living=${diagInit.counts.living}, racks=${diagInit.counts.groundAreas}, calls=${diagInit.renderInfo.calls}, nonBg=${diagInit.nonBg}, reqs=${audit.view25dReqs.length})`);

    // Screen-space non-mirrored orientation assertion on FLAT server (FR-7 right-handed handedness):
    // northmost tree must project HIGHER (smaller clientY) than southmost tree,
    // eastmost tree must project FURTHER RIGHT (larger clientX) than westmost tree,
    // and both relative orderings must match the 2D SVG map for the exact same tree IDs.
    const orient25D = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const ids = ${JSON.stringify(orient2D)};
      const projPt = (t) => {
        const p = d.projectWorldToClient(t.xm, 0, t.zm);
        return p ? {
          treeId: t.treeId,
          xm: t.xm,
          zm: t.zm,
          clientX: Number(p.clientX.toFixed(2)),
          clientY: Number(p.clientY.toFixed(2)),
        } : null;
      };
      return {
        north: projPt(ids.north),
        south: projPt(ids.south),
        east: projPt(ids.east),
        west: projPt(ids.west),
      };
    })()`);
    const ok2DN = Boolean(orient2D.north && orient2D.south && orient2D.north.clientY < orient2D.south.clientY);
    const ok2DE = Boolean(orient2D.east && orient2D.west && orient2D.east.clientX > orient2D.west.clientX);
    const ok25DN = Boolean(orient25D.north && orient25D.south && orient25D.north.clientY < orient25D.south.clientY);
    const ok25DE = Boolean(orient25D.east && orient25D.west && orient25D.east.clientX > orient25D.west.clientX);
    telemetry.screenOrientation = { svg2D: orient2D, view25D: orient25D };
    check(ok2DN && ok2DE && ok25DN && ok25DE,
      `A03b flat screen-space orientation matches 2D (north-up/east-right, non-mirrored): ` +
      `2.5D N(${orient25D.north?.treeId} z=${orient25D.north?.zm}) clientY=${orient25D.north?.clientY} < S(${orient25D.south?.treeId} z=${orient25D.south?.zm}) clientY=${orient25D.south?.clientY}, ` +
      `E(${orient25D.east?.treeId} x=${orient25D.east?.xm}) clientX=${orient25D.east?.clientX} > W(${orient25D.west?.treeId} x=${orient25D.west?.xm}) clientX=${orient25D.west?.clientX} | ` +
      `2D N clientY=${orient2D.north?.clientY} < S clientY=${orient2D.south?.clientY}, E clientX=${orient2D.east?.clientX} > W clientX=${orient2D.west?.clientX}`);

    if (saveShots) {
      await saveScreenshot(cdp, '25d-two-rack-overview.png');
    }

    // Orbit, pan, bounded zoom, rack focus (confirming drag > 5 px never selects a tree).
    const canvasRect = await evaluate(cdp, "(() => { const r = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()");
    const midX = canvasRect.x + canvasRect.w * 0.55;
    const midY = canvasRect.y + canvasRect.h * 0.50;

    // Orbit drag (> 5 px)
    await dragPoints(cdp, midX, midY, midX + 90, midY - 40, 'left', 8);
    const afterOrbit = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const sel = (${STORE}).selectedId();
      return { polar: d.camera.polarAngleDeg, azimuth: d.camera.azimuthAngleDeg, sel };
    })()`);
    check(Math.abs(afterOrbit.azimuth - diagInit.azimuth) > 5 && afterOrbit.sel === null,
      `A04 left-drag orbits camera (az ${diagInit.azimuth} -> ${afterOrbit.azimuth} deg, polar ${afterOrbit.polar} deg) without selecting a tree (sel=${afterOrbit.sel})`);

    // Pan drag (right mouse button)
    const beforePan = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.target)()`);
    await dragPoints(cdp, midX, midY, midX - 70, midY + 45, 'right', 6);
    const afterPan = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      return { target: d.camera.target, pos: d.camera.position };
    })()`);
    const panDist = Math.hypot(afterPan.target[0] - beforePan[0], afterPan.target[2] - beforePan[2]);
    check(panDist > 1.0 && afterPan.target[1] >= -0.05 && afterPan.pos[1] > 10,
      `A05 right-drag pans along ground plane (shift=${panDist.toFixed(2)} m, targetY=${afterPan.target[1]}, camY=${afterPan.pos[1]} never underground)`);

    // Scroll zoom (zoom in then zoom out, bounded)
    await wheelAt(cdp, midX, midY, -360);
    const zIn = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.zoom)()`);
    await wheelAt(cdp, midX, midY, 1200);
    await wheelAt(cdp, midX, midY, 1200);
    const zOut = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.zoom)()`);
    check(zIn > diagInit.zoom && zOut >= 0.44 && zOut < zIn,
      `A06 bounded scroll zoom works (fit=${diagInit.zoom} -> in=${zIn} -> out=${zOut}, stays within [0.45, 8.0])`);

    // Fit & Rack focus (Rack 2 -> Rack 1)
    await clickEl(cdp, '#zoom-fit');
    await sleep(150);
    const rack2Id = plotInfo.areaIds[1];
    const rack1Id = plotInfo.areaIds[0];
    await clickEl(cdp, `#area-switch [data-area="${rack2Id}"]`);
    await sleep(250);
    const focusR2 = await evaluate(cdp, `(async () => ({ areaId: (${STORE}).state.areaId, target: (${ADAPTER}).getActiveView25dDiagnostics().camera.target }))()`);
    await clickEl(cdp, `#area-switch [data-area="${rack1Id}"]`);
    await sleep(250);
    const focusR1 = await evaluate(cdp, `(async () => ({ areaId: (${STORE}).state.areaId, target: (${ADAPTER}).getActiveView25dDiagnostics().camera.target }))()`);
    check(focusR2.areaId === rack2Id && focusR1.areaId === rack1Id && Math.hypot(focusR2.target[0] - focusR1.target[0], focusR2.target[2] - focusR1.target[2]) > 5,
      `A07 rack focus switches camera cleanly (${rack2Id} target=${JSON.stringify(focusR2.target)} -> ${rack1Id} target=${JSON.stringify(focusR1.target)})`);

    // Reframe to Fit and pick a real tree via raycast click on its 3D crown!
    await clickEl(cdp, '#zoom-fit');
    await sleep(200);
    const targetTree = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(st.state.areaId);
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      // Find a living tree near the south-facing front of Rack 1 whose projected upper crown raycasts cleanly to itself,
      // so the Crop Tree double gold ring, pending competitor ring, and resulting cut stump are clearly visible.
      const candidates = area.trees.filter((tr) => tr.isLiving).sort((a, b) => (a.zm - b.zm) || (Math.abs(a.xm - 20) - Math.abs(b.xm - 20)));
      for (const tr of candidates) {
        if (tr.xm < 10 || tr.xm > 30) continue;
        const yProbe = (tr.elevationM || 0) + tr.heightM * 0.72;
        const proj = d.projectWorldToClient(tr.xm, yProbe, tr.zm);
        if (!proj || proj.clientX < rect.left + 120 || proj.clientX > rect.right - 120 || proj.clientY < rect.top + 80 || proj.clientY > rect.bottom - 80) continue;
        const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === tr.treeId) {
          return {
            areaId: area.areaId,
            treeId: tr.treeId,
            dbhCm: tr.dbhCm,
            heightM: tr.heightM,
            species: st.speciesLabel(st.speciesOf(tr.treeId)),
            clientX: proj.clientX,
            clientY: proj.clientY,
          };
        }
      }
      return null;
    })()`);
    check(Boolean(targetTree), `A08 located unoccluded 3D tree crown for real raycast click (${targetTree ? targetTree.treeId : 'none'})`);

    await clickPoint(cdp, targetTree.clientX, targetTree.clientY);
    await waitFor(cdp, `document.getElementById('insp-id')?.textContent === ${JSON.stringify(targetTree.treeId)}`, 'inspector shows clicked tree');
    const inspCheck = await evaluate(cdp, `(() => ({
      id: document.getElementById('insp-id')?.textContent || '',
      role: document.getElementById('insp-role')?.textContent || '',
      keyText: document.getElementById('insp-key')?.textContent || '',
    }))()`);
    const dbhStr = targetTree.dbhCm.toFixed(1);
    const heightStr = targetTree.heightM.toFixed(1);
    check(inspCheck.id === targetTree.treeId && inspCheck.role.includes(targetTree.species) &&
      inspCheck.keyText.includes(dbhStr) && inspCheck.keyText.includes(heightStr),
      `A09 3D tree click populates inspector with matching species/DBH/height (${inspCheck.id}, "${inspCheck.role}", "${inspCheck.keyText.replace(/\s+/g, ' ').trim()}")`);

    // Mark Crop Tree -> double gold marker.
    await clickEl(cdp, '#crop-button');
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView(${JSON.stringify(targetTree.areaId)}).cropTreeIds.includes(${JSON.stringify(targetTree.treeId)}); })()`, 'Crop Tree marked');
    const afterCrop = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterCrop.solidRings >= 2 && afterCrop.collars >= 2,
      `A10 Mark Crop Tree adds double gold ring + collar in 3D (solidRings=${afterCrop.solidRings}, collars=${afterCrop.collars})`);

    // Wait for competition panel -> tick top competitor -> Add to Work Plan -> pending fell dashed amber marker.
    await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'competitor checkboxes');
    const compId = await evaluate(cdp, "document.querySelector('#competition-content [data-draft]').getAttribute('data-draft')");
    await clickEl(cdp, `#competition-content [data-draft="${compId}"]`);
    await waitFor(cdp, "!document.getElementById('add-form').hidden", 'Add to Fell plan button');
    await clickEl(cdp, '#add-button');
    await waitFor(cdp, `(async () => (${STORE}).state.view.pending.some((o) => o.treeId === ${JSON.stringify(compId)}))()`, 'Pending Fell queued');
    const afterPending = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterPending.dashedRings >= 1,
      `A11 competitor ${compId} queued to Work Plan shows dashed amber Pending ring in 3D (dashedRings=${afterPending.dashedRings})`);

    if (saveShots) {
      await saveScreenshot(cdp, '25d-selected-crop-and-pending.png');
    }

    // Work Plan -> Approve -> Execute -> felled competitor becomes stump in 3D.
    await clickEl(cdp, '[data-pane-button="plan"]');
    await waitFor(cdp, "!document.getElementById('approve').disabled", 'Approve button enabled');
    await clickEl(cdp, '#approve');
    await waitFor(cdp, "!document.getElementById('execute').disabled", 'Execute button enabled');
    const afterApprove = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterApprove.dashedRings === 0 && afterApprove.solidRings >= 3,
      `A12 Approve transitions Pending dashed ring to solid pale-blue Approved ring in 3D (dashed=${afterApprove.dashedRings}, solid=${afterApprove.solidRings})`);

    await clickEl(cdp, '#execute');
    await waitFor(cdp, "document.getElementById('execute-dialog')?.open === true", 'Execute confirm dialog');
    await clickEl(cdp, '#execute-confirm');
    await waitFor(cdp, `(async () => !(${STORE}).state.view.approved && (${STORE}).state.view.events.length === 1)()`, 'Work Plan executed');
    const afterExec = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const st = ${STORE};
      const tr = st.treeIn(${JSON.stringify(targetTree.areaId)}, ${JSON.stringify(compId)});
      return { counts: d.counts, isLiving: tr.isLiving, deathCause: tr.death?.cause, webglErrors: d.webglErrors };
    })()`);
    check(!afterExec.isLiving && afterExec.deathCause === 'fell' && afterExec.counts.stumps >= 1 && afterExec.webglErrors === 0,
      `A13 Execute converts felled competitor ${compId} into 3D cut stump (stumps=${afterExec.counts.stumps}, living=${afterExec.counts.living})`);

    // Advance 1 Year -> clean update, zero WebGL errors.
    await clickEl(cdp, '#advance');
    await waitFor(cdp, "document.getElementById('year-value')?.textContent?.trim() === '1'", 'Advance to Year 1');
    await sleep(300);
    const afterAdvance = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const st = ${STORE};
      return {
        year: st.state.view.source.ecologicalYear,
        counts: d.counts,
        webglErrors: d.webglErrors,
        cropIds: st.areaView(${JSON.stringify(targetTree.areaId)}).cropTreeIds.slice(),
        selected: st.selectedId(),
        livingCount: st.state.view.woodlandSummary.livingCount,
      };
    })()`);
    check(afterAdvance.year === 1 && afterAdvance.counts.stumps >= 1 && afterAdvance.webglErrors === 0,
      `A14 Advance 1 Year updates 3D stand cleanly (year=${afterAdvance.year}, living=${afterAdvance.livingCount}, stumps=${afterAdvance.counts.stumps}, snags=${afterAdvance.counts.snags}, logs=${afterAdvance.counts.fallenLogs}, webglErrors=${afterAdvance.webglErrors})`);

    if (saveShots) {
      await saveScreenshot(cdp, '25d-after-fell-and-advance.png');
    }

    // Switch back to 2D Map -> identical tree IDs, marks, woodland state, and zero lingering 2.5D canvas.
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'return to 2D Map');
    const afterBack2D = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(${JSON.stringify(targetTree.areaId)});
      const felledTree = st.treeIn(${JSON.stringify(targetTree.areaId)}, ${JSON.stringify(compId)});
      return {
        diag: d,
        hasCanvas: Boolean(document.querySelector('#view25d-host canvas')),
        year: st.state.view.source.ecologicalYear,
        cropIds: area.cropTreeIds.slice(),
        selected: st.selectedId(),
        livingCount: st.state.view.woodlandSummary.livingCount,
        felledStillDead: !felledTree.isLiving,
      };
    })()`);
    check(afterBack2D.diag === null && !afterBack2D.hasCanvas &&
      afterBack2D.year === afterAdvance.year &&
      JSON.stringify(afterBack2D.cropIds) === JSON.stringify(afterAdvance.cropIds) &&
      afterBack2D.selected === afterAdvance.selected &&
      afterBack2D.livingCount === afterAdvance.livingCount &&
      afterBack2D.felledStillDead,
      `A15 switch back to 2D Map preserves identical state (year=${afterBack2D.year}, selected=${afterBack2D.selected}, crops=${JSON.stringify(afterBack2D.cropIds)}, living=${afterBack2D.livingCount})`);

    // View-switch WebGL resource disposal check (3 cycles 2D <-> 2.5D).
    const switchGeos = [];
    for (let i = 0; i < 3; i++) {
      await clickEl(cdp, '#view-mode-25d');
      await wait25DReady(cdp, 'switch cycle ' + i);
      const mem = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().memory)()`);
      switchGeos.push(mem.geometries);
      await clickEl(cdp, '#view-mode-2d');
      await wait2DReady(cdp, 'switch cycle back ' + i);
    }
    telemetry.switchGeometries = switchGeos;
    const stableGeos = switchGeos.every((g) => g === switchGeos[0]);
    check(stableGeos && switchGeos[0] > 0,
      `A16 WebGL geometry count stays strictly constant across repeated view switches (${JSON.stringify(switchGeos)}, zero leak)`);

    // ---- Phase B: Ground-pick accuracy on flat ground AND CCF_TEST_SYNTHETIC_SLOPE ----
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'flat ground pick 2.5D');
    await clickEl(cdp, '[data-lens-btn="regeneration"]');
    await clickEl(cdp, '#mode-plant');
    await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant mode drawer');
    const flatPickProbe = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(st.state.areaId);
      const ext = area.extent;
      const testX = ext.minXM + 10.5;
      const testZ = ext.minZM + 18.25;
      const proj = d.projectWorldToClient(testX, 0, testZ);
      const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
      const roundTrip = hit ? d.projectWorldToClient(hit.xM, hit.elevationM, hit.zM) : null;
      return { testX, testZ, proj, hit, roundTrip };
    })()`);
    await clickPoint(cdp, flatPickProbe.proj.clientX, flatPickProbe.proj.clientY);
    await waitFor(cdp, `(async () => Boolean((${STORE}).state.plantDraft))()`, 'flat plantDraft populated');
    const flatDraft = await evaluate(cdp, `(async () => ({ draft: (${STORE}).state.plantDraft, hitElev: ${flatPickProbe.hit ? flatPickProbe.hit.elevationM : 'null'} }))()`);
    const flatErr = Math.hypot(flatDraft.draft.xM - flatPickProbe.testX, flatDraft.draft.zM - flatPickProbe.testZ);
    const flatRtPx = flatPickProbe.roundTrip
      ? Math.hypot(flatPickProbe.roundTrip.clientX - flatPickProbe.proj.clientX, flatPickProbe.roundTrip.clientY - flatPickProbe.proj.clientY)
      : Infinity;
    check(flatErr <= 0.25 && Math.abs(flatPickProbe.hit.elevationM) < 1e-4 && flatRtPx <= 0.5,
      `B01 flat ground-pick accurate (want=(${flatPickProbe.testX.toFixed(2)},${flatPickProbe.testZ.toFixed(2)}), got=(${flatDraft.draft.xM.toFixed(2)},${flatDraft.draft.zM.toFixed(2)}), err=${flatErr.toFixed(3)} m, elev=${flatPickProbe.hit.elevationM.toFixed(3)} m, roundTrip=${flatRtPx.toFixed(3)} px)`);

    // Record flat MA-1 horizontal metrics for slope invariance comparison.
    await createPlot(cdp, flatUrl, { choice: 'ma-1' }, 'flat MA-1 metrics baseline');
    const flatMa1 = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return st.state.view.areas.map((a) => ({
        areaId: a.areaId,
        areaM2Exact: a.areaM2Exact,
        living: a.stand.livingCount,
        t0: { id: a.trees[0].treeId, xm: a.trees[0].xm, zm: a.trees[0].zm, elev: a.trees[0].elevationM || 0 },
      }));
    })()`);

    // Navigate to sloped server (CCF_TEST_SYNTHETIC_SLOPE="slopeX=0.15,slopeZ=0.05,base=10").
    await cdp.send('Page.navigate', { url: slopeUrl });
    await sleep(300);
    await wait2DReady(cdp, 'sloped server 2D load');
    const slopeMa1 = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return st.state.view.areas.map((a) => ({
        areaId: a.areaId,
        areaM2Exact: a.areaM2Exact,
        living: a.stand.livingCount,
        t0: { id: a.trees[0].treeId, xm: a.trees[0].xm, zm: a.trees[0].zm, elev: a.trees[0].elevationM || 0 },
      }));
    })()`);
    const horizMatch = flatMa1.length === slopeMa1.length && flatMa1.every((f, i) =>
      f.areaId === slopeMa1[i].areaId && f.areaM2Exact === slopeMa1[i].areaM2Exact && f.living === slopeMa1[i].living &&
      f.t0.id === slopeMa1[i].t0.id && f.t0.xm === slopeMa1[i].t0.xm && f.t0.zm === slopeMa1[i].t0.zm);
    check(horizMatch && slopeMa1[0].t0.elev > 5.0,
      `B02 CCF_TEST_SYNTHETIC_SLOPE carries non-zero elevationM (${slopeMa1[0].t0.elev} m) while horizontal metrics stay bit-identical`);

    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'sloped server 2.5D mount');
    await clickEl(cdp, '[data-lens-btn="regeneration"]');
    await clickEl(cdp, '#mode-plant');
    await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant mode on sloped stand');
    const slopeProbe = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const s4 = st.s4Area(st.state.areaId);
      const cell = s4.ground[Math.floor(s4.ground.length / 2)];
      const testX = cell.centreXM;
      const testZ = cell.centreZM;
      const expectedY = cell.elevationM;
      const proj = d.projectWorldToClient(testX, expectedY, testZ);
      const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
      const roundTrip = hit ? d.projectWorldToClient(hit.xM, hit.elevationM, hit.zM) : null;
      return { testX, testZ, expectedY, proj, hit, roundTrip };
    })()`);
    await clickPoint(cdp, slopeProbe.proj.clientX, slopeProbe.proj.clientY);
    await waitFor(cdp, `(async () => Boolean((${STORE}).state.plantDraft))()`, 'sloped plantDraft populated');
    const slopeDraft = await evaluate(cdp, `(async () => (${STORE}).state.plantDraft)()`);
    const slopeXZErr = Math.hypot(slopeDraft.xM - slopeProbe.testX, slopeDraft.zM - slopeProbe.testZ);
    const slopeYErr = Math.abs(slopeProbe.hit.elevationM - slopeProbe.expectedY);
    const slopeRtPx = slopeProbe.roundTrip
      ? Math.hypot(slopeProbe.roundTrip.clientX - slopeProbe.proj.clientX, slopeProbe.roundTrip.clientY - slopeProbe.proj.clientY)
      : Infinity;
    check(slopeXZErr <= 0.25 && slopeYErr <= 0.15 && slopeProbe.hit.elevationM > 5.0 && slopeRtPx <= 0.5,
      `B03 sloped ground-pick accurate (want=(${slopeProbe.testX.toFixed(2)},${slopeProbe.testZ.toFixed(2)}, y=${slopeProbe.expectedY.toFixed(2)}), got=(${slopeDraft.xM.toFixed(2)},${slopeDraft.zM.toFixed(2)}, y=${slopeProbe.hit.elevationM.toFixed(2)}), xzErr=${slopeXZErr.toFixed(3)} m, yErr=${slopeYErr.toFixed(3)} m, roundTrip=${slopeRtPx.toFixed(3)} px)`);

    // ---- Phase C: Automatic fallback when WebGL2 context creation is unavailable ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fallback test load');
    // Select a tree in 2D before attempting 2.5D switch.
    const preSel = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const firstId = st.areaView(st.state.areaId).trees.find((t) => t.isLiving).treeId;
      document.getElementById('quick-id').value = firstId;
      document.getElementById('quick-id').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return firstId;
    })()`);
    await waitFor(cdp, `document.getElementById('insp-id')?.textContent === ${JSON.stringify(preSel)}`, 'pre-fallback tree selected');
    // Override canvas.getContext('webgl2') to return null.
    await evaluate(cdp, `(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, opts) {
        if (type === 'webgl2') return null;
        return orig.call(this, type, opts);
      };
    })()`);
    await clickEl(cdp, '#view-mode-25d');
    await sleep(400);
    const fb = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const notice = document.getElementById('view25d-notice');
      return {
        btn2dPressed: document.getElementById('view-mode-2d')?.getAttribute('aria-pressed'),
        btn25dPressed: document.getElementById('view-mode-25d')?.getAttribute('aria-pressed'),
        noticeVisible: Boolean(notice && !notice.hidden && notice.textContent.trim().length > 0),
        noticeText: notice ? notice.textContent.trim() : '',
        selected: st.selectedId(),
        svgVisible: getComputedStyle(document.getElementById('map')).display !== 'none',
        hasCanvas: Boolean(document.querySelector('#view25d-host canvas')),
      };
    })()`);
    check(fb.btn2dPressed === 'true' && fb.btn25dPressed === 'false' && fb.noticeVisible && fb.svgVisible && !fb.hasCanvas && fb.selected === preSel,
      `C01 WebGL2-unavailable cleanly falls back to 2D SVG with inline notice ("${fb.noticeText}") and zero lost selection (${fb.selected})`);

    // ---- Phase D: 0.64 ha / ~1,344-tree multi-rack stand telemetry ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fresh page before 0.64 ha telemetry');
    await createPlot(cdp, flatUrl, { choice: 'preset', presetId: 'fm-064-pure-sitka-v1' }, '0.64 ha ~1,344-tree stand');
    const bigInfo = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return {
        areaHa: Number(st.state.view.woodlandSummary.areaHa.toFixed(4)),
        totalLiving: st.state.view.woodlandSummary.livingCount,
        racks: st.allAreas().length,
      };
    })()`);
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, '0.64 ha 2.5D mount');
    const bigTel = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      const renderTimes = [];
      for (let i = 0; i < 10; i++) {
        d.setCamera({ kind: 'pan', east: i % 2 === 0 ? 0.2 : -0.2, south: 0 });
        renderTimes.push((${ADAPTER}).getActiveView25dDiagnostics().lastRenderMs);
      }
      d.setCamera({ kind: 'fit' });
      const pickTimes = [];
      for (let i = 0; i < 10; i++) {
        const x = rect.left + rect.width * (0.25 + 0.05 * i);
        const y = rect.top + rect.height * (0.30 + 0.04 * i);
        d.hitTestClientPoint(x, y);
        pickTimes.push((${ADAPTER}).getActiveView25dDiagnostics().lastPickMs);
      }
      const fin = (${ADAPTER}).getActiveView25dDiagnostics();
      const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
      return {
        renderMedianMs: Number(median(renderTimes).toFixed(3)),
        renderMaxMs: Number(Math.max(...renderTimes).toFixed(3)),
        pickMedianMs: Number(median(pickTimes).toFixed(3)),
        pickMaxMs: Number(Math.max(...pickTimes).toFixed(3)),
        memory: fin.memory,
        renderInfo: fin.renderInfo,
        counts: fin.counts,
        webglErrors: fin.webglErrors,
      };
    })()`);
    telemetry.largeStand = { ...bigInfo, ...bigTel };
    check(Math.abs(bigInfo.areaHa - 0.64) < 0.01 && bigInfo.totalLiving >= 1200 && bigTel.webglErrors === 0 && bigTel.renderInfo.calls < 40,
      `D01 0.64 ha / ${bigInfo.totalLiving}-tree (${bigInfo.racks}-rack) telemetry: visibleLiving=${bigTel.counts.living}, renderMedian=${bigTel.renderMedianMs} ms (max ${bigTel.renderMaxMs} ms), pickMedian=${bigTel.pickMedianMs} ms (max ${bigTel.pickMaxMs} ms), geos=${bigTel.memory.geometries}, calls=${bigTel.renderInfo.calls}, tris=${bigTel.renderInfo.triangles}`);

    // Final clean audit check.
    audit.collect();
    check(audit.bad.length === 0 && audit.csp.length === 0 && audit.consoleIssues.length === 0,
      `Z01 zero 404/5xx/external/CSP/console errors across entire run (bad=${JSON.stringify(audit.bad)}, csp=${audit.csp.length}, console=${JSON.stringify(audit.consoleIssues)})`);

    writeFileSync(join(outDir, `telemetry-${vpW}x${vpH}.json`), JSON.stringify(telemetry, null, 2) + '\n');
  } catch (err) {
    check(false, 'driver error: ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)));
  } finally {
    try { await cdp.send('Browser.close'); } catch { /* ignore */ }
    cdp.close();
    await sleep(500);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  log(`DRIVER ${vpTag}: ${failures === 0 ? 'PASS' : 'FAIL'} (${failures} failed)`);
  process.exit(failures === 0 ? 0 : 1);
})();
