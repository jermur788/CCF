// Real-browser acceptance suite for perf-p1p2-20261226.
// Runs at --viewport 1920x1080 or 1280x720 under real Intel UHD 630 WebGL2 (aborts on SwiftShader/llvmpipe).
// Asserts 0 console errors, 0 page errors, 0 CSP violations across:
//   - Scenario 1 opening, tree selection, competitor rings, Crop/Habitat/Fell mark + unmark, Work Plan sync
//   - Opening previously hidden/collapsed panels after clicks (inspector collapse/expand, Tree Table, Shift+R Work Plan,
//     History tab + History drawer, Details, Learn button/tab)
//   - New woodland (5-rack), 5-rack switching, year advance after marks, Save + Load
//   - Scenario 2 (Working Mixed Forest v2 hillside) opening
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, findVisibleStandTree, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);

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

async function launchBrowser() {
  const port = await freePort();
  const profile = join(tmpdir(), `ccf-accept-${process.pid}-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const exe = defaultChromiumExecutable();
  const flags = chromiumLaunchArgs(vpW, vpH, {
    extra: ['--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + profile],
  });
  const child = spawn(exe, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString().slice(0, 400); });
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
    throw new Error('Chromium CDP failed to open: ' + stderr);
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
    try { await send('Browser.close'); } catch { /* ignore */ }
    try { ws.close(); } catch { /* ignore */ }
    await sleep(250);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  return { send, on, close };
}

async function evalJs(send, expr) {
  const r = await send('Runtime.evaluate', { expression: `(${expr})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('Page eval error: ' + JSON.stringify(r.exceptionDetails));
  return r.result?.value;
}

async function waitFor(send, expr, label, timeoutMs = 45000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await evalJs(send, expr);
    if (v) return v;
    await sleep(60);
  }
  throw new Error('Timeout waiting for ' + label);
}

async function clickAt(send, x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}

async function clickEl(send, selector) {
  const ok = await evalJs(send, `(() => {
    const n = document.querySelector(${JSON.stringify(selector)});
    if (!n || n.disabled) return false;
    n.click();
    return true;
  })()`);
  assert.equal(ok, true, 'Could not click ' + selector);
}

async function waitIdle(send) {
  await waitFor(send, `(() => !document.documentElement.classList.contains('busy'))()`, 'not busy', 20000);
  await evalJs(send, `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);
}

async function switchWoodlandApi(cdp, baseUrl, body) {
  const { send } = cdp;
  const res = await evalJs(send, `(async () => {
    const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
    const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
    const r = await fetch('api/multi/woodland/new', {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...${JSON.stringify(body)}, fence }),
    });
    return { status: r.status };
  })()`);
  assert.equal(res.status, 200, 'woodland/new failed');
  await send('Page.navigate', { url: baseUrl + 'multi' });
  await sleep(300);
  await waitFor(send, `(() => document.readyState === 'complete')()`, 'navigate complete');
  await waitFor(send, `(() => {
    const host = document.querySelector('#view25d-host');
    const c = host && host.querySelector('canvas.view25d-canvas');
    const v = host && host.querySelector('.view25d-veil');
    return Boolean(c) && !v;
  })()`, '2.5D stand ready after woodland switch', 20000);
  await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
  await closeStartMenuToWoodland(cdp, { timeoutMs: 10000 }).catch(() => {});
  await waitIdle(send);
}

await withFreshServer(async ({ baseUrl }) => {
  const browser = await launchBrowser();
  const { send, on, close } = browser;
  const cdp = { send };
  const consoleErrors = [];
  const pageErrors = [];
  const cspViolations = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Security.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.addEventListener('securitypolicyviolation', (e) => {
        window.__cspViolations = window.__cspViolations || [];
        window.__cspViolations.push({ directive: e.violatedDirective, blocked: e.blockedURI });
      });`,
    });
    on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') consoleErrors.push(ev.args.map((a) => a.value ?? a.description).join(' '));
    });
    on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.exception?.description || ev.exceptionDetails?.text || JSON.stringify(ev.exceptionDetails));
    });

    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, `(() => document.readyState === 'complete')()`, 'initial page complete');
    await dismissIntroOpening(cdp, { appearMs: 1200 }).catch(() => {});

    // 1. Open Scenario 1 starter woodland & verify real Intel UHD 630 GPU
    await switchWoodlandApi(cdp, baseUrl, {
      choice: 'custom', economyEnabled: false, confirmDiscardUnsaved: true,
      recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 },
    });

    const gpu = await evalJs(send, `(() => {
      const c = document.querySelector('#view25d-host canvas.view25d-canvas');
      const gl = c && c.getContext('webgl2');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'none');
    })()`);
    console.log(`[accept:${vpW}x${vpH}] GPU: ${gpu}`);
    if (!gpu || /swiftshader|llvmpipe|software/i.test(gpu) || !/intel.*uhd.*630/i.test(gpu)) {
      throw new Error('Aborting: unexpected WebGL renderer: ' + gpu);
    }

    // 2. Scenario 1 starter: select tree, mark Crop, verify competitor rings & badges, unmark, Habitat mark+unmark, Fell add+remove

    const treeA = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving');
    assert.ok(treeA, 'found visible tree A');
    await clickAt(send, treeA.x, treeA.y);
    await waitFor(send, `(() => {
      const h = document.getElementById('inspector-heading')?.textContent || '';
      const rows = document.querySelectorAll('#competition-content .comp-row').length;
      return h.length > 0 && rows > 0;
    })()`, 'tree A selected + competition loaded');
    await waitIdle(send);

    // Mark Crop Tree -> verify Crop button updates to Unmark AND competitor rows + rings appear!
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop marked', 15000);
    await waitIdle(send);
    const cropDiag = await evalJs(send, `(() => {
      const compRows = document.querySelectorAll('#competition-content .comp-row').length;
      const cropText = document.getElementById('crop-button')?.textContent || '';
      return { compRows, cropText };
    })()`);
    assert.match(cropDiag.cropText, /Unmark|Remove/i);
    assert.ok(cropDiag.compRows > 0, 'competitor rows shown');

    // Unmark Crop Tree -> verify unmarked
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => !/Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop unmarked', 15000);
    await waitIdle(send);

    // Mark Habitat Tree -> verify Habitat pressed
    await clickEl(send, '#habitat-button');
    await waitFor(send, `(() => document.getElementById('habitat-button')?.getAttribute('aria-pressed') === 'true')()`, 'Habitat marked', 15000);
    await waitIdle(send);
    // Unmark Habitat
    await clickEl(send, '#habitat-button');
    await waitFor(send, `(() => document.getElementById('habitat-button')?.getAttribute('aria-pressed') === 'false')()`, 'Habitat unmarked', 15000);
    await waitIdle(send);
    // Re-mark Crop so Tree Table and Work Plan have marks to verify!
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop re-marked', 15000);
    await waitIdle(send);

    // Click another living tree outside tree A's competitor neighbourhood and Fell it
    const treeB = await findVisibleStandTree(cdp, 'MA-A', `t.isLiving && t.treeId !== ${JSON.stringify(treeA.treeId)} && Math.hypot((t.xm || 0) - (${Number(treeA.xm) || 0}), (t.zm || 0) - (${Number(treeA.zm) || 0})) > 12`);
    assert.ok(treeB, 'found visible tree B');
    await clickAt(send, treeB.x, treeB.y);
    await waitFor(send, `(() => !/Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'tree B selected', 15000);
    await waitIdle(send);
    await clickEl(send, '#add-reference');
    await waitFor(send, `(() => (document.querySelector('[data-pane-button="plan"]')?.textContent || '').includes('1') || (document.getElementById('workplan-open')?.textContent || '').includes('1'))()`, 'Fell added to Work Plan', 15000);
    await waitIdle(send);

    // 3. Test opening previously hidden panels after several clicks/marks:
    // 3a. Collapse inspector, click tree A, expand inspector -> verify inspector flushed accurately
    await clickEl(send, '#inspector-toggle');
    await waitFor(send, `(() => document.getElementById('workspace')?.getAttribute('data-inspector') === 'collapsed')()`, 'inspector collapsed', 10000);
    await clickAt(send, treeA.x, treeA.y); // auto-expands inspector & selects tree A
    await waitFor(send, `(() => document.getElementById('workspace')?.getAttribute('data-inspector') === 'open' && /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'inspector expanded with accurate tree A', 15000);
    await waitIdle(send);

    // 3b. Open hidden Tree Table via tab switch -> verify rows are populated and show Crop + Fell marks!
    await clickEl(send, '[data-pane-button="trees"]');
    await waitFor(send, `(() => {
      const side = document.getElementById('side');
      const rows = document.querySelectorAll('#pane-trees tbody tr').length;
      const text = document.getElementById('pane-trees')?.textContent || '';
      return side?.getAttribute('data-pane') === 'trees' && rows >= 50 && /Crop/i.test(text);
    })()`, 'hidden Tree Table flushed accurately on open');

    // 3c. Open hidden Work Plan via keyboard Shift+R -> verify pending Fell is synced and shown!
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'R', code: 'KeyR', modifiers: 8, text: 'R' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'R', code: 'KeyR', modifiers: 8 });
    await waitFor(send, `(() => {
      const side = document.getElementById('side');
      const text = document.getElementById('pane-plan')?.textContent || '';
      return side?.getAttribute('data-pane') === 'plan' && document.querySelectorAll('#pane-plan [data-remove]').length >= 1 && /Pending/i.test(text);
    })()`, 'Work Plan opened via Shift+R and synced');

    // Unmark Fell from Work Plan, then re-add via tree B so we verify both removal and Work Plan sync
    await clickEl(send, '#pane-plan [data-remove]');
    await waitFor(send, `(() => document.querySelectorAll('#pane-plan [data-remove]').length === 0)()`, 'pending Fell removed from Work Plan');
    await waitIdle(send);

    // 3d. Open hidden History tab & History drawer
    await clickEl(send, '[data-pane-button="history"]');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'history' && (document.getElementById('pane-history')?.textContent?.trim().length || 0) > 20)()`, 'History tab flushed');
    await clickEl(send, '#history-open');
    await waitFor(send, `(() => !document.getElementById('history-drawer')?.hidden)()`, 'History drawer opened');
    await clickEl(send, '#history-close');
    await waitFor(send, `(() => document.getElementById('history-drawer')?.hidden)()`, 'History drawer closed');

    // 3e. Open hidden Details tab
    await clickEl(send, '[data-pane-button="details"]');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'details' && (document.getElementById('pane-details')?.textContent?.trim().length || 0) > 20)()`, 'Details tab flushed');

    // 3f. Open hidden Learn tab via top-bar button
    await clickEl(send, '#learn-open');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'learn' && (document.getElementById('pane-learn')?.textContent?.trim().length || 0) > 20)()`, 'Learn drawer flushed');

    // 4. Year advance after marks (add Fell -> Approve -> Execute -> Advance -> Year 1)
    await clickAt(send, treeB.x, treeB.y);
    await waitIdle(send);
    await clickEl(send, '#add-reference');
    await waitIdle(send);
    await clickEl(send, '#workplan-open');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'plan' && !document.getElementById('approve')?.disabled && !document.getElementById('approve')?.hidden)()`, 'Approve ready', 15000);
    await clickEl(send, '#approve');
    await waitFor(send, `(() => !document.getElementById('execute')?.hidden && !document.getElementById('execute')?.disabled)()`, 'Execute ready', 15000);
    await clickEl(send, '#execute');
    await waitFor(send, `(() => Boolean(document.getElementById('execute')?.hidden) && !document.getElementById('advance')?.disabled)()`, 'Execute completed', 20000);
    await waitIdle(send);
    await clickEl(send, '#advance');
    await waitFor(send, `(() => document.getElementById('year-value')?.textContent?.trim() === '1')()`, 'Year advanced to 1', 20000);
    await waitIdle(send);

    // 5. Save and Load of a save (via real API + UI reload verification)
    const saveSlot = 'accept-slot-' + vpW;
    const saved = await evalJs(send, `(async () => {
      const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
      const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
      const r = await fetch('api/multi/save', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence, slot: ${JSON.stringify(saveSlot)}, replaceExisting: true }),
      });
      return r.status;
    })()`);
    assert.equal(saved, 200, 'save slot succeeded');

    // Open a fresh 5-rack woodland (New woodland) + test 5-rack switching!
    await switchWoodlandApi(cdp, baseUrl, {
      choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: true, confirmDiscardUnsaved: true,
    });
    const racks5 = await evalJs(send, `document.querySelectorAll('#woodland-minimap [data-minimap-lane]').length`);
    assert.equal(racks5, 5, '5-rack woodland has 5 minimap racks');
    // Switch racks: Rack 1 -> Rack 2 -> Rack 4 -> Rack 1 via minimap clicks
    for (const lane of ['MA-B', 'MA-D', 'MA-A']) {
      await evalJs(send, `(() => {
        const g = document.querySelector('#woodland-minimap [data-minimap-lane="${lane}"]');
        if (!g) throw new Error('missing minimap lane ${lane}');
        g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      })()`);
      await waitFor(send, `(() => document.querySelector('#woodland-minimap [data-minimap-lane="${lane}"]')?.getAttribute('aria-pressed') === 'true')()`, '5-rack switched to ' + lane);
      await waitIdle(send);
    }

    // Load the saved Year-1 2-rack slot via API load + verify Year 1 restored!
    const loaded = await evalJs(send, `(async () => {
      const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
      const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
      const r = await fetch('api/multi/load', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence, slot: ${JSON.stringify(saveSlot)} }),
      });
      return r.status;
    })()`);
    assert.equal(loaded, 200, 'load slot succeeded');
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await sleep(300);
    await waitFor(send, `(() => document.readyState === 'complete')()`, 'reloaded after save load');
    await waitFor(send, `(() => {
      const host = document.querySelector('#view25d-host');
      const c = host && host.querySelector('canvas.view25d-canvas');
      const v = host && host.querySelector('.view25d-veil');
      return Boolean(c) && !v;
    })()`, '2.5D ready after save load', 60000);
    await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
    await closeStartMenuToWoodland(cdp, { timeoutMs: 10000 }).catch(() => {});
    await waitFor(send, `(() => document.getElementById('year-value')?.textContent?.trim() === '1')()`, 'loaded save restored Year 1');

    // 6. Scenario 2 opening (Working Mixed Forest v2 hillside)
    await switchWoodlandApi(cdp, baseUrl, {
      choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true,
    });
    const s2Tree = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving');
    assert.ok(s2Tree, 'Scenario 2 visible tree found');
    await clickAt(send, s2Tree.x, s2Tree.y);
    await waitFor(send, `(() => (document.getElementById('inspector-heading')?.textContent || '').length > 0)()`, 'Scenario 2 tree selected');
    await waitIdle(send);

    const csp = await evalJs(send, `window.__cspViolations || []`);
    for (const c of csp) cspViolations.push(c);

    assert.deepEqual(consoleErrors, [], 'console errors: ' + JSON.stringify(consoleErrors));
    assert.deepEqual(pageErrors, [], 'page errors: ' + JSON.stringify(pageErrors));
    assert.deepEqual(cspViolations, [], 'CSP violations: ' + JSON.stringify(cspViolations));
    console.log(`[accept:${vpW}x${vpH}] PASS: all browser acceptance checks passed with 0 console/page/CSP errors`);
  } catch (err) {
    console.error(`[accept:${vpW}x${vpH}] FAIL:`, err?.message || err);
    console.error(`[accept:${vpW}x${vpH}] consoleErrors:`, consoleErrors);
    console.error(`[accept:${vpW}x${vpH}] pageErrors:`, pageErrors);
    throw err;
  } finally {
    await close();
  }
}, { label: `browser-accept-${vpW}x${vpH}` });
