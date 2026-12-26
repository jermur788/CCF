// 2.5D click-to-paint, rebuild/shadow/renderAll/hidden-panel, cold-load, and pixel-screenshot benchmark.
// Runs identically against BASE and feature builds via --ui-dll.
// Instrumentation is injected ONLY from this test script via CDP Fetch interception (zero cost in product code).
// Aborts immediately if WebGL renderer is SwiftShader/llvmpipe or not Intel UHD 630.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { loadavg, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS, statsOf } from './stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const flag = (name) => args.includes('--' + name);

const uiDll = opt('ui-dll') ? resolve(opt('ui-dll')) : null;
const label = opt('label', 'run');
const runs = Math.max(3, Number(opt('runs', '3')) || 3);
const outPath = opt('out');
const shotsDir = opt('screenshots');
const coldLoadOnly = flag('cold-load');
const onlyStand = opt('stand', '');
const noInstrument = flag('no-instrument') || Boolean(shotsDir);
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);

if (uiDll) process.env.UI_DLL = uiDll;
const { chromiumLaunchArgs, DEFAULT_UI_DLL, defaultChromiumExecutable, findVisibleStandTree, withFreshServer } =
  await import('../shared/chromium-boot.mjs');
if (uiDll && DEFAULT_UI_DLL !== uiDll) {
  throw new Error(`UI_DLL mismatch: requested ${uiDll}, resolved ${DEFAULT_UI_DLL}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

async function launchChromium() {
  const port = await freePort();
  const profile = join(tmpdir(), `ccf-perf25d-${process.pid}-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const exe = defaultChromiumExecutable();
  const launchFlags = chromiumLaunchArgs(vpW, vpH, {
    extra: ['--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + profile],
  });
  const child = spawn(exe, [...launchFlags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString().slice(0, 500); });

  let target = null;
  for (let i = 0; i < 150 && !target; i++) {
    await sleep(100);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* wait */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Chromium CDP target failed to open: ' + stderr.slice(0, 300));
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let seq = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method) {
      const set = listeners.get(msg.method);
      if (set) for (const fn of set) fn(msg.params);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
  };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), new Promise((r) => setTimeout(r, 2000))]); } catch { /* ignore */ } // it may exit without a reply
    try { ws.close(); } catch { /* ignore */ }
    await sleep(300);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  return { send, on, close };
}

// Non-invasive test-only code wrappers injected via CDP Fetch on BASE and feature identically.
function instrumentModule(urlPath, source) {
  const initPerf = `globalThis.__perf ??= { renderAll: 0, sceneRebuilds: 0, overlayUpdates: 0, shadowRedraws: 0, hoverPicks: 0, panelsMs: {}, minimapMs: 0, cold: {} };`;
  if (urlPath.endsWith('/multi/main.js')) {
    let out = initPerf + '\n' + source;
    out = out.replace(
      'function renderAll() {',
      'function renderAll() { globalThis.__perf.renderAll++;'
    );
    // Measure each panel render call inside renderAll (both hidden and visible).
    const panelCalls = [
      'renderTable()',
      'renderPlan()',
      'renderHistory()',
      'renderDetails()',
      'renderStructure()',
      'renderNavigator()',
      'renderRack()',
      'renderExtendTreatment()',
      'renderExtractionRack()',
      'renderHistoryDrawer()',
    ];
    for (const call of panelCalls) {
      const name = call.slice(0, -2);
      const re = new RegExp(`(?<![A-Za-z0-9_$.])${name}\\(\\)`, 'g');
      // Only replace inside renderAll body? No, timing all invocations of these renderers is even more truthful!
      // Skip function declarations / imports by negative lookbehind for 'function ' and 'export '.
      out = out.replace(re, (match, offset, str) => {
        const prefix = str.slice(Math.max(0, offset - 20), offset);
        if (/(?:function|import|export)\s+$/.test(prefix)) return match;
        return `((__t0) => { const __r = ${match}; const __dt = performance.now() - __t0; globalThis.__perf.panelsMs['${name}'] = (globalThis.__perf.panelsMs['${name}'] || 0) + __dt; return __r; })(performance.now())`;
      });
    }
    out = out.replace(
      'renderMinimap(showArea);',
      '((__t0) => { renderMinimap(showArea); globalThis.__perf.minimapMs += performance.now() - __t0; })(performance.now());'
    );
    return out;
  }
  if (urlPath.endsWith('/multi/map/view25d/adapter.js')) {
    let out = initPerf + '\n' + source;
    out = out.replace(
      'currentBuild = buildStandScene(frame, primitives);',
      '((__t0) => { currentBuild = buildStandScene(frame, primitives); globalThis.__perf.sceneRebuilds++; globalThis.__perf.cold.lastBuildSceneMs = Number((performance.now() - __t0).toFixed(2)); })(performance.now());'
    );
    // Track in-place overlay updates if feature build exposes updateOverlayInPlace / refreshManagement
    out = out.replace(
      'function treePickAt(clientX, clientY) {',
      'function treePickAt(clientX, clientY) { globalThis.__perf.hoverPicks++;'
    );
    out = out.replace(
      'renderer.render(scene, camera);',
      'if (renderer.shadowMap.needsUpdate) globalThis.__perf.shadowRedraws++; renderer.render(scene, camera);'
    );
    // Cold-load phase timings inside prepareView (read-only instrumentation)
    out = out.replace(
      'async function prepareView(names) {',
      'async function prepareView(names) { const __pv0 = performance.now(); globalThis.__perf.cold.prepareStartMs = Number(__pv0.toFixed(2));'
    );
    out = out.replace(
      'installPrimitives();',
      'globalThis.__perf.cold.packsDecodeMs = Number((performance.now() - __pv0).toFixed(2)); const __ip0 = performance.now(); installPrimitives(); globalThis.__perf.cold.installPrimitivesMs = Number((performance.now() - __ip0).toFixed(2));'
    );
    out = out.replace(
      'rebuildSceneIfNeeded(lastFrame, true);',
      'const __rs0 = performance.now(); rebuildSceneIfNeeded(lastFrame, true); globalThis.__perf.cold.rebuildSceneMs = Number((performance.now() - __rs0).toFixed(2));'
    );
    // The shader request, then the first draw: drawNow() in builds up to 6e384710b, render(lastFrame) after a pause since.
    out = out.replace(
      /(pendingZoom = null;\n      \}\n)      (renderer\.compile\(scene, camera\)|compileVisible\(scene\));/,
      '$1      const __rc0 = performance.now(); $2; globalThis.__perf.cold.shaderCompileMs = Number((performance.now() - __rc0).toFixed(2));'
    );
    out = out.replace(
      /      loading = false;\n((?: +\/\/.*\n)*)      (drawNow\(\)|render\(lastFrame\));/,
      '      loading = false; const __d0 = performance.now();\n$1      $2; globalThis.__perf.cold.firstDrawMs = Number((performance.now() - __d0).toFixed(2)); globalThis.__perf.cold.prepareTotalMs = Number((performance.now() - __pv0).toFixed(2));'
    );
    out = out.replace(
      'veil.classList.add(\'is-ready\');',
      'globalThis.__perf.cold.gpuFenceReadyMs = Number(performance.now().toFixed(2)); veil.classList.add(\'is-ready\');'
    );
    // Each moment above must still exist in the page's source, or its number would silently go missing.
    for (const key of ['prepareStartMs', 'packsDecodeMs', 'rebuildSceneMs', 'shaderCompileMs', 'firstDrawMs', 'gpuFenceReadyMs']) {
      if (!out.includes('__perf.cold.' + key)) throw new Error('bench-25d: no place to measure ' + key);
    }
    return out;
  }
  return null;
}

async function setupInstrumentation(cdp) {
  if (noInstrument) return;
  await cdp.send('Fetch.enable', {
    patterns: [
      { urlPattern: '*/multi/main.js', requestStage: 'Response' },
      { urlPattern: '*/multi/map/view25d/adapter.js', requestStage: 'Response' },
    ],
  });
  cdp.on('Fetch.requestPaused', async (ev) => {
    try {
      const bodyRes = await cdp.send('Fetch.getResponseBody', { requestId: ev.requestId });
      const raw = bodyRes.base64Encoded ? Buffer.from(bodyRes.body, 'base64').toString('utf8') : bodyRes.body;
      const modified = instrumentModule(new URL(ev.request.url).pathname, raw);
      if (modified !== null) {
        await cdp.send('Fetch.fulfillRequest', {
          requestId: ev.requestId,
          responseCode: ev.responseStatusCode || 200,
          responseHeaders: (ev.responseHeaders || []).filter((h) => h.name.toLowerCase() !== 'content-length'),
          body: Buffer.from(modified, 'utf8').toString('base64'),
        });
      } else {
        await cdp.send('Fetch.continueRequest', { requestId: ev.requestId });
      }
    } catch (error) {
      if (error.message.startsWith('bench-25d:')) { console.error(error.message); process.exitCode = 1; }
      try { await cdp.send('Fetch.continueRequest', { requestId: ev.requestId }); } catch { /* ignore */ }
    }
  });
}

async function evalCdp(cdp, expr) {
  const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  }
  return res.result?.value;
}

async function waitFor(cdp, expr, what, ms = 45000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const ok = await evalCdp(cdp, `(async () => Boolean(await (${expr})))()`).catch(() => false);
    if (ok) return;
    await sleep(60);
  }
  throw new Error('timeout waiting for ' + what);
}

async function verifyRealGpu(cdp) {
  const info = await evalCdp(cdp, `(() => {
    const c = document.querySelector('#view25d-host canvas.view25d-canvas');
    const gl = c && c.getContext('webgl2');
    if (!gl) return { ok: false, renderer: 'none' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return { ok: true, renderer: String(renderer || '') };
  })()`);
  const r = info?.renderer || '';
  if (!info?.ok || /swiftshader|llvmpipe|software/i.test(r) || !/UHD Graphics 630|Intel/i.test(r)) {
    throw new Error(`GPU CHECK FAILED: expected Intel UHD 630, got "${r}"`);
  }
  return r;
}

async function loadStandOnPage(cdp, baseUrl, stand) {
  const url = baseUrl + 'multi';
  const navStart = performance.now();
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, 'document.readyState === "complete"', 'initial page');
  await dismissIntroOpening(cdp, { appearMs: 1200 }).catch(() => {});
  // Create target stand via API from same origin
  const created = await evalCdp(cdp, `(async () => {
    const v = (await (await fetch('api/multi/view', { cache: 'no-store' })).json()).view;
    const r = await fetch('api/multi/woodland/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...${JSON.stringify(stand.newWoodlandBody)}, fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision } }),
    });
    return r.status;
  })()`);
  if (created !== 200) throw new Error(stand.id + ' woodland/new HTTP ' + created);

  // Reload to measure clean cold load of the stand
  const reloadT0 = performance.now();
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, `(() => {
    const host = document.querySelector('#view25d-host');
    const canvas = host && host.querySelector('canvas.view25d-canvas');
    const veil = host && host.querySelector('.view25d-veil');
    return Boolean(canvas) && !veil;
  })()`, stand.id + ' 2.5D ready + unveiled', 60000);
  const coldTotalMs = performance.now() - reloadT0;
  await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
  await closeStartMenuToWoodland(cdp, { timeoutMs: 10000 }).catch(() => {});
  await sleep(250);
  const renderer = await verifyRealGpu(cdp);
  const coldData = await evalCdp(cdp, `(async () => {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const apiEntries = res.filter((e) => e.name.includes('/api/multi/')).map((e) => ({
      path: e.name.split('/api/multi/')[1].split('?')[0] + (e.name.includes('lanes=') ? '?lanes=...' : ''),
      durationMs: Number(e.duration.toFixed(2)),
      transferKB: Number(((e.transferSize || 0) / 1024).toFixed(2)),
      decodedKB: Number(((e.decodedBodySize || 0) / 1024).toFixed(2)),
    }));
    const packEntries = res.filter((e) => e.name.includes('/packs/')).map((e) => ({
      name: e.name.split('/packs/')[1],
      durationMs: Number(e.duration.toFixed(2)),
      decodedKB: Number(((e.decodedBodySize || 0) / 1024).toFixed(2)),
    }));
    const jsEntries = res.filter((e) => e.name.endsWith('.js'));
    const jsFetchTotalMs = Number(jsEntries.reduce((s, e) => s + e.duration, 0).toFixed(2));
    const jsDecodedKB = Number((jsEntries.reduce((s, e) => s + (e.decodedBodySize || 0), 0) / 1024).toFixed(1));
    const a = await import(new URL('multi/map/view25d/adapter.js', location.href));
    const d = a.getActiveView25dDiagnostics?.();
    return {
      domInteractiveMs: nav ? Number(nav.domInteractive.toFixed(2)) : null,
      domCompleteMs: nav ? Number(nav.domComplete.toFixed(2)) : null,
      apiEntries,
      packCount: packEntries.length,
      packTotalKB: Number(packEntries.reduce((s, e) => s + e.decodedKB, 0).toFixed(1)),
      jsCount: jsEntries.length,
      jsDecodedKB,
      jsFetchTotalMs,
      longestFreezeMs: globalThis.__longTasks?.length ? Math.max(...globalThis.__longTasks) : null,
      longTasks: globalThis.__longTasks || [],
      perfCold: globalThis.__perf?.cold || null,
      assetsDiag: d?.assets ? {
        decodeMs: d.assets.decodeMs,
        textureReadyMs: d.assets.textureReadyMs,
        readyAfterMountMs: d.assets.readyAfterMountMs,
      } : null,
    };
  })()`);
  return { renderer, coldTotalMs: Number(coldTotalMs.toFixed(2)), coldData, navStart };
}

async function resetCounters(cdp) {
  return evalCdp(cdp, `(async () => {
    const a = await import(new URL('multi/map/view25d/adapter.js', location.href));
    const d = a.getActiveView25dDiagnostics?.();
    globalThis.__perf = { renderAll: 0, sceneRebuilds: 0, overlayUpdates: 0, shadowRedraws: 0, hoverPicks: 0, panelsMs: {}, minimapMs: 0, cold: globalThis.__perf?.cold || {} };
    return { pickCount: d ? d.pickCount : 0, renderCount: d ? d.renderCount : 0 };
  })()`);
}

async function readCounters(cdp, before) {
  return evalCdp(cdp, `(async () => {
    const a = await import(new URL('multi/map/view25d/adapter.js', location.href));
    const d = a.getActiveView25dDiagnostics?.();
    const p = globalThis.__perf || { renderAll: 0, sceneRebuilds: 0, shadowRedraws: 0, hoverPicks: 0, panelsMs: {}, minimapMs: 0 };
    const hiddenPanels = ['renderTable', 'renderPlan', 'renderHistory', 'renderDetails', 'renderStructure', 'renderNavigator', 'renderRack', 'renderExtendTreatment', 'renderExtractionRack', 'renderHistoryDrawer'];
    const hiddenMs = hiddenPanels.reduce((s, k) => s + (p.panelsMs[k] || 0), 0);
    return {
      renderAll: p.renderAll,
      sceneRebuilds: p.sceneRebuilds,
      shadowRedraws: p.shadowRedraws,
      hoverPicks: p.hoverPicks || 0,
      renderCountDelta: (d ? d.renderCount : 0) - ${before.renderCount},
      pickCountDelta: (d ? d.pickCount : 0) - ${before.pickCount},
      hiddenPanelMs: Number(hiddenMs.toFixed(2)),
      treeTableMs: Number((p.panelsMs.renderTable || 0).toFixed(2)),
      minimapMs: Number((p.minimapMs || 0).toFixed(2)),
      panelsMs: Object.fromEntries(Object.entries(p.panelsMs).map(([k, v]) => [k, Number(v.toFixed(2))])),
    };
  })()`);
}

async function waitNextPaint(cdp) {
  await evalCdp(cdp, 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
}

async function waitSettleAndPaint(cdp, settleExpr, ms = 15000) {
  const ok = await evalCdp(cdp, `(async () => {
    const s = await import(new URL('multi/store.js', location.href));
    const check = () => (${settleExpr});
    const deadline = performance.now() + ${ms};
    while (performance.now() < deadline) {
      if (check()) {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return true;
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
    return false;
  })()`);
  if (!ok) {
    const diag = await evalCdp(cdp, `(async () => {
      const s = await import(new URL('multi/store.js', location.href));
      const addBtn = document.getElementById('add-reference');
      const alertEl = document.getElementById('alert');
      return {
        busy: s.state.busy, batch: Boolean(s.state.batch), lock: s.state.lock,
        selected: s.selectedId(), areaId: s.state.areaId,
        pending: s.state.view?.pending?.map((o) => o.treeId),
        compTarget: s.currentReport()?.targetTreeId || null,
        addDisabled: addBtn?.disabled, addHidden: addBtn?.closest('[hidden]') !== null,
        alert: alertEl?.textContent?.slice(0, 200) || '',
      };
    })()`).catch((e) => String(e));
    throw new Error('timeout waiting for action settle: ' + JSON.stringify(diag));
  }
}

async function clickPoint(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, buttons: 0 });
}

async function findNVisibleTrees(cdp, areaId, count, excludeIds = []) {
  const picked = [];
  const excluded = new Set(excludeIds);
  for (let i = 0; i < count; i++) {
    const exList = JSON.stringify([...excluded]);
    const tree = await findVisibleStandTree(cdp, areaId, `t.isLiving && !${exList}.includes(t.treeId)`);
    if (!tree) break;
    picked.push(tree);
    excluded.add(tree.treeId);
  }
  return picked;
}

async function measureAction(cdp, netLog, actionFn, settleExpr) {
  netLog.length = 0;
  const before = await resetCounters(cdp);
  const t0 = performance.now();
  await actionFn();
  await waitSettleAndPaint(cdp, settleExpr, 20000);
  const ms = performance.now() - t0;
  await sleep(80); // let any trailing async microtasks / stray renders or hover picks surface
  const counts = await readCounters(cdp, before);
  const net = netLog.map((e) => ({ path: e.path, kb: Number((e.bytes / 1024).toFixed(2)), status: e.status }));
  return { ms: Number(ms.toFixed(2)), ...counts, net };
}

async function benchStand25d(cdp, baseUrl, stand, netLog) {
  const loaded = await loadStandOnPage(cdp, baseUrl, stand);
  if (coldLoadOnly) {
    return {
      id: stand.id,
      label: stand.label,
      renderer: loaded.renderer,
      coldTotalMs: loaded.coldTotalMs,
      coldData: loaded.coldData,
    };
  }

  // Ensure the side pane is on 'tree' (Table, Plan, History, Details, Learn are hidden/closed).
  const activeAreaId = await evalCdp(cdp, `(async () => {
    const s = await import(new URL('multi/store.js', location.href));
    return s.state.areaId;
  })()`);
  const otherAreaId = await evalCdp(cdp, `(async () => {
    const s = await import(new URL('multi/store.js', location.href));
    const areas = s.state.view.areas;
    const other = areas.find((a) => a.areaId !== s.state.areaId);
    return other ? other.areaId : null;
  })()`);

  const trees = await findNVisibleTrees(cdp, activeAreaId, 2);
  if (trees.length < 2) throw new Error(stand.id + ': could not find 2 visible trees in ' + activeAreaId);

  // Measure same-rack clicks (cold + settled runs)
  const sameRackSamples = [];
  for (let i = 0; i < runs + 1; i++) {
    const t = trees[i % 2];
    const sample = await measureAction(
      cdp,
      netLog,
      () => clickPoint(cdp, t.x, t.y),
      `!s.state.busy && s.selectedId() === ${JSON.stringify(t.treeId)} && s.currentReport()?.targetTreeId === ${JSON.stringify(t.treeId)}`
    );
    sameRackSamples.push(sample);
  }

  // Measure Crop mark + unmark (on currently selected tree)
  const cropMarkSamples = [];
  for (let i = 0; i < runs + 1; i++) {
    const targetId = await evalCdp(cdp, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId())()`);
    const sampleMark = await measureAction(
      cdp,
      netLog,
      () => evalCdp(cdp, 'document.getElementById("crop-button").click()'),
      `!s.state.busy && s.areaView(s.state.areaId).cropTreeIds.includes(${JSON.stringify(targetId)}) && s.currentReport()?.targetTreeId === ${JSON.stringify(targetId)}`
    );
    cropMarkSamples.push(sampleMark);
    // Unmark to reset for next iteration
    await measureAction(
      cdp,
      netLog,
      () => evalCdp(cdp, 'document.getElementById("crop-button").click()'),
      `!s.state.busy && !s.areaView(s.state.areaId).cropTreeIds.includes(${JSON.stringify(targetId)}) && s.currentReport()?.targetTreeId === ${JSON.stringify(targetId)}`
    );
  }

  // Measure Fell mark (Fell this tree -> pending/add, then remove)
  const fellMarkSamples = [];
  for (let i = 0; i < runs + 1; i++) {
    const targetId = await evalCdp(cdp, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId())()`);
    const sampleAdd = await measureAction(
      cdp,
      netLog,
      () => evalCdp(cdp, 'document.getElementById("add-reference").click()'),
      `!s.state.busy && !s.state.batch && s.state.view.pending.some((o) => o.treeId === ${JSON.stringify(targetId)}) && s.currentReport()?.targetTreeId === ${JSON.stringify(targetId)}`
    );
    fellMarkSamples.push(sampleAdd);
    await measureAction(
      cdp,
      netLog,
      () => evalCdp(cdp, 'document.getElementById("insp-remove").click()'),
      `!s.state.busy && !s.state.view.pending.some((o) => o.treeId === ${JSON.stringify(targetId)}) && s.currentReport()?.targetTreeId === ${JSON.stringify(targetId)}`
    );
  }

  // Measure cross-rack tree click (alternating between activeAreaId and otherAreaId)
  const crossRackSamples = [];
  if (otherAreaId) {
    for (let i = 0; i < runs + 1; i++) {
      const destArea = i % 2 === 0 ? otherAreaId : activeAreaId;
      const destTree = await findVisibleStandTree(cdp, destArea, 't.isLiving');
      if (!destTree) break;
      const sample = await measureAction(
        cdp,
        netLog,
        () => clickPoint(cdp, destTree.x, destTree.y),
        `!s.state.busy && s.state.areaId === ${JSON.stringify(destArea)} && s.selectedId() === ${JSON.stringify(destTree.treeId)} && s.currentReport()?.targetTreeId === ${JSON.stringify(destTree.treeId)}`
      );
      crossRackSamples.push(sample);
    }
  }

  const summarize = (samples) => {
    const settled = samples.length > 1 ? samples.slice(1) : samples;
    const med = (fn) => statsOf(samples.map(fn));
    return {
      ms: med((s) => s.ms),
      sceneRebuilds: med((s) => s.sceneRebuilds),
      shadowRedraws: med((s) => s.shadowRedraws),
      renderAll: med((s) => s.renderAll),
      pickCountDelta: med((s) => s.pickCountDelta),
      hoverPicks: med((s) => s.hoverPicks),
      hiddenPanelMs: med((s) => s.hiddenPanelMs),
      treeTableMs: med((s) => s.treeTableMs),
      minimapMs: med((s) => s.minimapMs),
      sampleNet: settled[0]?.net || samples[0]?.net || [],
    };
  };

  // Optional pixel screenshot capture (fixed camera, Crop Tree + competitor rings + pending Fell mark)
  if (shotsDir) {
    mkdirSync(shotsDir, { recursive: true });
    // Select first tree in MA-A, mark Crop, tick competitor 1, add pending Fell on competitor 1, frame camera deterministically
    const shotTree = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving');
    if (shotTree) {
      await clickPoint(cdp, shotTree.x, shotTree.y);
      await waitFor(cdp, `(async () => {
        const s = await import(new URL('multi/store.js', location.href));
        return !s.state.busy && s.currentReport()?.targetTreeId === ${JSON.stringify(shotTree.treeId)};
      })()`, 'shot select');
      await evalCdp(cdp, 'document.getElementById("crop-button").click()');
      await waitFor(cdp, `(async () => {
        const s = await import(new URL('multi/store.js', location.href));
        return !s.state.busy && s.areaView("MA-A").cropTreeIds.includes(${JSON.stringify(shotTree.treeId)}) && s.currentReport()?.targetTreeId === ${JSON.stringify(shotTree.treeId)};
      })()`, 'shot crop');
      // Tick competitor 1 and add to Fell plan so pending rings + competitor rings + Crop ring all show
      await evalCdp(cdp, `(() => {
        const cb = document.querySelector('#competition-content input[data-draft]:not(:disabled)');
        if (cb) cb.click();
      })()`);
      await waitNextPaint(cdp);
      await evalCdp(cdp, `(async () => {
        const a = await import(new URL('multi/map/view25d/adapter.js', location.href));
        const d = a.getActiveView25dDiagnostics();
        d.frameWorldPoint(${shotTree.xm}, 0, ${shotTree.zm}, { polarDeg: 40, azimuthDeg: 22, zoom: 1.8 });
      })()`);
      await waitNextPaint(cdp);
      await sleep(150);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(shotsDir, `${stand.id}-${label}.png`), Buffer.from(shot.data, 'base64'));
    }
  }

  return {
    id: stand.id,
    label: stand.label,
    renderer: loaded.renderer,
    coldTotalMs: loaded.coldTotalMs,
    coldData: loaded.coldData,
    sameRackSelect: summarize(sameRackSamples),
    cropMark: summarize(cropMarkSamples),
    fellMark: summarize(fellMarkSamples),
    crossRackSelect: crossRackSamples.length ? summarize(crossRackSamples) : null,
  };
}

const loadBefore = loadavg().map((x) => Number(x.toFixed(2)));
const tServer0 = performance.now();
let serverStartMs = 0;

const uiDllSha256 = createHash('sha256').update(readFileSync(DEFAULT_UI_DLL)).digest('hex');

const report = {
  label,
  uiDllSha256,
  runs,
  viewport: `${vpW}x${vpH}`,
  instrumented: !noInstrument,
  coldLoadOnly,
  loadBefore,
  loadAfter: null,
  serverStartMs: null,
  renderer: null,
  stands: {},
};

await withFreshServer(async ({ baseUrl }) => {
  serverStartMs = Number((performance.now() - tServer0).toFixed(2));
  report.serverStartMs = serverStartMs;
  const cdp = await launchChromium();
  const netLog = [];
  const reqMap = new Map();
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `globalThis.__longTasks = []; try { new PerformanceObserver((list) => { for (const e of list.getEntries()) globalThis.__longTasks.push(Number(e.duration.toFixed(1))); }).observe({ entryTypes: ['longtask'] }); } catch {}`,
    });
    await setupInstrumentation(cdp);

    cdp.on('Network.responseReceived', (ev) => {
      if (ev.response.url.includes('/api/multi/')) {
        const path = ev.response.url.split('/api/multi/')[1];
        reqMap.set(ev.requestId, { path, status: ev.response.status, bytes: 0 });
      }
    });
    cdp.on('Network.loadingFinished', (ev) => {
      const entry = reqMap.get(ev.requestId);
      if (entry) {
        entry.bytes = ev.encodedDataLength;
        netLog.push(entry);
        reqMap.delete(ev.requestId);
      }
    });

    const targetStands = BENCH_STANDS.filter((s) => {
      if (onlyStand && s.id !== onlyStand) return false;
      if (coldLoadOnly && s.id === '8-rack') return false;
      return true;
    });

    for (const stand of targetStands) {
      const res = await benchStand25d(cdp, baseUrl, stand, netLog);
      report.stands[stand.id] = res;
      report.renderer = res.renderer;
      if (coldLoadOnly) {
        console.log(`[cold:${label}] ${stand.id} renderer="${res.renderer}" serverStart=${serverStartMs}ms coldTotal=${res.coldTotalMs}ms prepare=${JSON.stringify(res.coldData.perfCold)}`);
      } else {
        const sr = res.sameRackSelect;
        const cm = res.cropMark;
        const fm = res.fellMark;
        const cr = res.crossRackSelect;
        console.log(
          `[25d:${label}] ${stand.id} | ` +
          `select=${sr.ms.median}ms (cold ${sr.ms.cold}, max ${sr.ms.worst}) reb=${sr.sceneRebuilds.median} sh=${sr.shadowRedraws.median} rAll=${sr.renderAll.median} pick=${sr.pickCountDelta.median} hpick=${sr.hoverPicks.median} hid=${sr.hiddenPanelMs.median}ms tbl=${sr.treeTableMs.median}ms mm=${sr.minimapMs.median}ms | ` +
          `crop=${cm.ms.median}ms (max ${cm.ms.worst}) reb=${cm.sceneRebuilds.median} sh=${cm.shadowRedraws.median} rAll=${cm.renderAll.median} | ` +
          `fell=${fm.ms.median}ms (max ${fm.ms.worst}) reb=${fm.sceneRebuilds.median} sh=${fm.shadowRedraws.median} rAll=${fm.renderAll.median}` +
          (cr ? ` | xrack=${cr.ms.median}ms reb=${cr.sceneRebuilds.median} sh=${cr.shadowRedraws.median}` : '')
        );
      }
    }
  } finally {
    await cdp.close();
  }
}, { label: 'bench-25d-' + label });

report.loadAfter = loadavg().map((x) => Number(x.toFixed(2)));
console.log(`[25d:${label}] renderer="${report.renderer}" load before=${report.loadBefore.join(',')} after=${report.loadAfter.join(',')}`);
if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
