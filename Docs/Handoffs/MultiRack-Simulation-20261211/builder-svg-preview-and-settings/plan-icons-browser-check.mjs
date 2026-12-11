// Real-browser check for the Demo 1 Woodland Builder plan tree icons (packet multi-2d-builder-svg-tree-preview-v1).
// Linux, headless Chromium over CDP; Node built-ins only. It starts the BUILT Release UI itself on an OS-assigned 127.0.0.1
// port with a scratch fixture and scratch XDG_DATA_HOME (never 33767 / 43649 / 46593), runs both viewports, then stops the
// server and closes Chromium.
//   node plan-icons-browser-check.mjs <path to Tools/MultiRackSitkaP1Lab> <screenshot folder outside the repo> [log file]
// Env: DOTNET (default: dotnet on PATH), CHROMIUM (default /usr/bin/chromium).
// Checks per viewport (1280x720, 1920x1080): zero layout overflow in the builder (dialog, both columns, the plan key, no page
// scroll); <use> icons point at #ccf-sitka/#ccf-oak/#ccf-beech and actually render (non-empty boxes); 60/20/20 counts; live
// redraw on a mix slider, mature edge, seed, racks, width and length; icons never cover a rack number; honest aria label.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const lab = process.argv[2] ? resolve(process.argv[2]) : null;
const shots = process.argv[3];
const logFile = process.argv[4] || null;
if (!lab || !shots) { console.error('usage: node plan-icons-browser-check.mjs <lab> <shots> [log]'); process.exit(64); }
mkdirSync(shots, { recursive: true });
const PROTECTED_PORTS = [33767, 43649, 46593];
const lines = [];
const log = (line) => { console.log(line); lines.push(String(line).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
const ok = (cond, label) => { log((cond ? 'PASS ' : 'FAIL ') + label); if (cond) passed += 1; else failed += 1; };

// ---- server ---------------------------------------------------------------------------------------------------------------
const scratch = mkdtempSync(join(tmpdir(), 'ccf-plan-icons-'));
mkdirSync(join(scratch, 'fixture'));
const fx = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
copyFileSync(join(lab, 'fixtures/derived', fx), join(scratch, 'fixture', fx));
const server = spawn(process.env.DOTNET || 'dotnet', [join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll'), join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'xdg') }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });
let browser = null;
const profile = mkdtempSync(join(tmpdir(), 'ccf-plan-icons-chromium-'));

try {
  const base = await new Promise((resolve, reject) => {
    const t = setInterval(() => { const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(out); if (m) { clearInterval(t); resolve(m[0]); } }, 100);
    setTimeout(() => { clearInterval(t); reject(new Error('no launch URL: ' + out)); }, 60000);
  });
  const port = Number(/:(\d+)\//.exec(base)[1]);
  if (PROTECTED_PORTS.includes(port)) throw new Error('protected port collision');
  log('server: OS-assigned port ' + port);

  // ---- browser --------------------------------------------------------------------------------------------------------------
  browser = spawn(process.env.CHROMIUM || '/usr/bin/chromium', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--no-first-run', '--disable-extensions', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
  let cdpPort = null;
  for (let i = 0; i < 150 && !cdpPort; i++) { await sleep(200); const f = join(profile, 'DevToolsActivePort'); if (existsSync(f)) cdpPort = Number(readFileSync(f, 'utf8').split('\n')[0]); }
  const target = (await (await fetch('http://127.0.0.1:' + cdpPort + '/json/list')).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const waitFor = async (expr, ms = 20000) => { for (let t = 0; t < ms; t += 200) { if (await evaluate(expr).catch(() => false)) return true; await sleep(200); } return false; };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); };
  const ready = "document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled";
  // Sets a control the way a player does (input event; change too for boxes / the checkbox).
  const set = (id, v, change = false) => evaluate("(() => { const n = document.getElementById('" + id + "'); if (n.type === 'checkbox') n.checked = " + JSON.stringify(v) +
    "; else n.value = " + JSON.stringify(String(v)) + "; n.dispatchEvent(new Event('input', { bubbles: true })); " + (change ? "n.dispatchEvent(new Event('change', { bubbles: true })); " : '') + "return true; })()");
  const icons = () => evaluate(String.raw`(() => {
    const plan = document.getElementById('demo1-plan');
    const uses = [...plan.querySelectorAll('use[data-d1-tree]')];
    const tally = { 'sitka-spruce': 0, 'sessile-oak': 0, beech: 0 }, edge = { 'sitka-spruce': 0, 'sessile-oak': 0, beech: 0 };
    for (const u of uses) (u.classList.contains('is-edge') ? edge : tally)[u.dataset.d1Tree] += 1;
    const hrefs = [...new Set(uses.map((u) => u.getAttribute('href')))].sort();
    const rendered = uses.every((u) => { const b = u.getBoundingClientRect(); return b.width > 0.5 && b.height > 0.5; });
    // An icon "covers" a rack number when their screen boxes overlap (labels are drawn above icons, this checks the layout).
    const labels = [...plan.querySelectorAll('[data-d1-rack-label]')].map((t) => t.getBoundingClientRect());
    const covers = uses.filter((u) => { const b = u.getBoundingClientRect(); return labels.some((l) => b.left < l.right && b.right > l.left && b.top < l.bottom && b.bottom > l.top); }).length;
    const sig = uses.map((u) => u.getAttribute('href') + '@' + u.getAttribute('x') + ',' + u.getAttribute('y')).join(' ');
    const racks = plan.querySelectorAll('[data-d1-rack]').length;
    const symbolsResolve = ['ccf-sitka', 'ccf-oak', 'ccf-beech'].every((id) => document.getElementById(id) && document.getElementById(id).ownerDocument === plan.ownerDocument);
    return { n: uses.length, tally, edge, hrefs, rendered, covers, sig, racks, symbolsResolve, aria: plan.getAttribute('aria-label'),
      stale: plan.closest('.d1-plan-wrap').classList.contains('is-stale') };
  })()`);
  const layout = () => evaluate(String.raw`(() => {
    const d = document.getElementById('demo1-builder');
    const over = (n) => n ? (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1) : true;
    const key = d.querySelector('.d1-key');
    const keyItems = [...key.children].map((c) => c.getBoundingClientRect());
    const kr = key.getBoundingClientRect();
    const r = d.getBoundingClientRect();
    return { dialog: over(d), left: over(d.querySelector('.d1-left')), right: over(d.querySelector('.d1-right')), key: over(key),
      keyInside: keyItems.every((b) => b.right <= kr.right + 1 && b.left >= kr.left - 1),
      treeKey: Boolean(key.querySelector('[data-d1="tree-key"]')),
      inViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      pageScroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      createVisible: (() => { const b = document.getElementById('demo1-create').getBoundingClientRect(); return b.bottom <= innerHeight && b.height > 0; })(),
      planHeight: Math.round(document.getElementById('demo1-plan').getBoundingClientRect().height) };
  })()`);

  await send('Page.enable'); await send('Runtime.enable');
  for (const [vw, vh] of [[1280, 720], [1920, 1080]]) {
    const tag = vw + 'x' + vh;
    await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: base + 'multi' });
    await waitFor("Boolean(document.getElementById('woodland-open'))");
    await sleep(2500);
    for (let i = 0; i < 8; i++) {
      const done = await evaluate("(() => { const d = document.getElementById('intro-screen'); if (!d || !d.open) return true; const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter(x => !x.closest('[hidden]')); if (b[0]) b[0].click(); return false; })()");
      if (done) break;
      await sleep(700);
    }
    await evaluate("document.getElementById('woodland-open').click()");
    ok(await waitFor(ready), tag + ' builder ready (Preset 1)');

    // Preset 1: 60 x 80 m, 3 racks, 60/20/20, mature edge on.
    let s = await icons();
    ok(s.symbolsResolve && s.hrefs.join(' ') === '#ccf-beech #ccf-oak #ccf-sitka', tag + ' icons use the existing symbols in the same document: ' + s.hrefs.join(' '));
    ok(s.rendered, tag + ' every <use> icon renders a non-empty box (href resolves)');
    const total = s.tally['sitka-spruce'] + s.tally['sessile-oak'] + s.tally.beech;
    ok(total > 0 && total <= 48 && Math.abs(s.tally['sitka-spruce'] - total * 0.6) < 1 && Math.abs(s.tally['sessile-oak'] - total * 0.2) < 1 && Math.abs(s.tally.beech - total * 0.2) < 1,
      tag + ' 60/20/20 counts ' + JSON.stringify(s.tally));
    ok(s.edge['sessile-oak'] === 4 && s.edge.beech === 4 && s.edge['sitka-spruce'] === 0, tag + ' mature edge on: 4 oak + 4 beech edge icons');
    ok(s.covers === 0, tag + ' no icon covers a rack number');
    ok(/illustrative layout, not the actual tree positions\.$/.test(s.aria || ''), tag + ' aria label says the icons are illustrative');
    let l = await layout();
    ok(!l.dialog && !l.left && !l.right && !l.key && l.keyInside && l.treeKey && l.inViewport && !l.pageScroll && l.createVisible,
      tag + ' zero overflow (Preset 1) ' + JSON.stringify(l));
    await shot('plan-icons-preset1-' + tag + '.png');

    // Mix slider: redrawn at once (before Core replies), with the new proportions.
    const before = s.sig;
    await set('demo1-mix-sessile-oak-range', 50);
    s = await icons();
    ok(s.sig !== before && s.stale, tag + ' oak slider 50: redrawn immediately while the preview updates');
    ok(s.tally['sessile-oak'] > s.tally['sitka-spruce'] && s.tally['sessile-oak'] > s.tally.beech, tag + ' oak 50 % leads: ' + JSON.stringify(s.tally));
    await waitFor(ready);

    // Mature edge off -> no edge icons; interior unchanged.
    const interior = (sig) => sig.split(' ').slice(0, -8).join(' ');
    const withEdge = (await icons()).sig;
    await set('demo1-edge', false, true);
    s = await icons();
    ok(s.edge['sessile-oak'] + s.edge.beech === 0, tag + ' mature edge off: no edge icons');
    ok(s.sig === interior(withEdge), tag + ' interior icons unchanged by the edge toggle');
    await waitFor(ready);

    // Seed: same counts, new positions.
    const seedBefore = await icons();
    await set('demo1-seed', 777, true);
    s = await icons();
    ok(s.sig !== seedBefore.sig && JSON.stringify(s.tally) === JSON.stringify(seedBefore.tally), tag + ' seed 777: new layout, same counts');
    await waitFor(ready);

    // Racks, width, length: icons follow Core's new racks once the matching reply arrives.
    await set('demo1-racks-range', 5);
    ok(await waitFor(ready + " && document.querySelectorAll('#demo1-plan [data-d1-rack]').length === 5"), tag + ' 5 racks accepted');
    s = await icons();
    ok(s.racks === 5 && s.covers === 0 && s.rendered, tag + ' icons drawn in 5 racks, no rack number covered (' + s.n + ' icons)');
    for (const [id, v] of [['demo1-width-range', 100], ['demo1-length-range', 40]]) {
      const prev = (await icons()).sig;
      await set(id, v);
      ok(await waitFor(ready), tag + ' ' + id + ' ' + v + ' accepted');
      s = await icons();
      ok(s.sig !== prev && s.covers === 0 && s.rendered && s.n <= 48, tag + ' ' + id + ' ' + v + ': icons re-laid (' + s.n + ')');
    }
    l = await layout();
    ok(!l.dialog && !l.left && !l.right && !l.key && l.keyInside && l.inViewport && !l.pageScroll && l.createVisible, tag + ' zero overflow (100 x 40 / 5) ' + JSON.stringify(l));
    await shot('plan-icons-100x40-5racks-' + tag + '.png');

    // Extremes: 30 x 120 / 8 and 120 x 30 / 2 with the mature edge on, all four themes at the end.
    for (const [w, len, n] of [[30, 120, 8], [120, 30, 2]]) {
      await set('demo1-width', w, true); await set('demo1-length', len, true); await set('demo1-racks', n, true); await set('demo1-edge', true, true);
      ok(await waitFor(ready + " && document.querySelectorAll('#demo1-plan [data-d1-rack]').length === " + n), tag + ' ' + w + 'x' + len + '/' + n + ' accepted');
      s = await icons();
      l = await layout();
      ok(s.rendered && s.covers === 0 && s.n <= 56 && !l.dialog && !l.right && !l.key && !l.pageScroll, tag + ' ' + w + 'x' + len + '/' + n + ': ' + s.n + ' icons, zero overflow ' + JSON.stringify({ rendered: s.rendered, covers: s.covers, ...l }));
      await shot('plan-icons-' + w + 'x' + len + '-' + n + 'racks-' + tag + '.png');
    }
    for (const theme of ['ink', 'dark-graphite', 'spruce-forest', 'mist-ink']) {
      await evaluate("document.documentElement.dataset.theme = '" + theme + "'");
      await sleep(200);
      l = await layout();
      ok(!l.dialog && !l.right && !l.key && !l.pageScroll, tag + ' theme ' + theme + ': zero overflow');
      if (vw === 1920) await shot('plan-icons-theme-' + theme + '-' + tag + '.png');
    }
  }
  ws.close();
} catch (error) {
  failed += 1;
  log('FAIL harness: ' + (error && error.stack ? error.stack : error));
} finally {
  if (browser) browser.kill('SIGTERM');
  server.kill('SIGTERM');
  await sleep(800);
  rmSync(scratch, { recursive: true, force: true });
  rmSync(profile, { recursive: true, force: true });
}
log('plan-icons-browser-check: ' + passed + ' passed, ' + failed + ' failed');
if (logFile) writeFileSync(logFile, lines.join('\n') + '\n');
process.exit(failed ? 1 : 0);
