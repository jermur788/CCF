// CCF Multi 2D — Stage 1 playtest polish (2026-12-11): rendered checks in headless native Chromium over CDP, at 1920x1080 and
// 1280x720. Each viewport gets a fresh sitkap1-ui process (own XDG_DATA_HOME, scratch fixture copy) and a fresh browser
// profile, through the shared tests/tutorial-flow-fix/harness.mjs (imported, not modified).
//
//   R1 tutorial card fonts: exact computed font-size / line-height of every card text element, no clipping, card inside the
//      viewport and clear of the right-hand panel, the status bar and the lens bar.
//   R2/R3 Step 2: three note paragraphs, no "Make sure the Woodland lens is active"; + / = / NumpadAdd and - / NumpadSubtract
//      press the zoom buttons; ignored while a text field has focus or with Ctrl held.
//   R4 Step 3 / 4: the highlighted Tree tab keeps its visible gold outline ring and screen-reader cue with no "Next" tag;
//      the combined Crop and Overlays step follows.
//   R5 Overlays: the × (aria-label "Close overlays") closes the card, as do Esc, an outside click on the map and Overlays
//      again; Crop / Habitat switches are exclusive (store and aria-pressed agree); no Prev / Next stepper in the
//      page; Tab and Shift+Tab with a candidate switch on (card open, focus on the switch) step through that list only and
//      never move focus; with both switches off, Tab moves focus as before.
//   R6 Stage 1 flow: after the Crop Tree is marked the competitor list is highlighted first, Add to Fell plan only once a
//      competitor is ticked; after the Habitat Tree, the wave1 highlight asks for Show Crop Candidates first.
//   R7 competitors: all five ranked competitors visible without scrolling; Strong / Moderate / Low labels use the Stand
//      Inspection rank palette.
//   Zero console errors, exceptions, CSP violations, 404s or 5xx on every page.
//
// Usage: node tests/stage1-playtest-polish/drive-stage1-polish.mjs <evidence-dir> [measure] [WxH ...]
//   measure: only the font, badge and competitor-panel measurements (runs on the unmodified base too, for the before figures).
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release. Test code may compute oracles; the product UI may not.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const { chromium, chromiumVersion, makeScratch, maskUrl, pageProblems, pause, until, withServer } = await import('../tutorial-flow-fix/harness.mjs');

// The shared harness starts Chromium with --disable-gpu, so the 2.5D stand view never draws (no WebGL2) and the map, its
// zoom buttons and Tab cycling are inert. This driver opens its page the same way but with headless WebGL2
// (ANGLE SwiftShader, as tests/view25d-management-graphics/mg-cdp.mjs does), so the stand view is really there.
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
    '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1', '--use-gl=angle', '--use-angle=' + (process.env.CCF_ANGLE || 'swiftshader'),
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
        node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), selector + ' visible and usable', 15000);
      await press(point);
    };
    const shot = async (path) => {
      await pause(250);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(path, Buffer.from(image.data, 'base64'));
      return path;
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

const args = process.argv.slice(2);
const output = resolve(args[0] || '.');
const measureOnly = args.includes('measure');
const viewports = (args.filter((a) => /^\d+x\d+$/.test(a)).length ? args.filter((a) => /^\d+x\d+$/.test(a)) : ['1920x1080', '1280x720'])
  .map((v) => v.split('x').map(Number));
const S = (value) => JSON.stringify(value);
// Stand Inspection rival colours (src/Ui/multi/map/view25d/turntable.js RIVAL_CODING): Strong #e2603e, Moderate #e9a83b,
// Low #86c3cc.
const RANK_RGB = ['rgb(217, 72, 72)', 'rgb(230, 108, 55)', 'rgb(240, 147, 54)', 'rgb(242, 184, 75)', 'rgb(238, 210, 104)'];

const lines = [];
const summary = { task: 'MULTI-2D Stage 1 playtest polish', mode: measureOnly ? 'measure' : 'full', startedUtc: new Date().toISOString(), viewports: {} };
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
  const { cdp, js, wait, click, idle } = p;
  const store = (expr) => js(`import(new URL('multi/store.js', location.href)).then((m) => ${expr})`);
  const domStep = () => js(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null`);
  const waitStep = (id, timeout = 30000) => wait(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === ${S(id)}`, 'step ' + id, timeout);
  const highlight = () => js(`[...document.querySelectorAll('[data-next-action]')].map((n) => n.id ? '#' + n.id
    : n.getAttribute('data-pane-button') ? 'tab:' + n.getAttribute('data-pane-button') : n.localName)`);
  // A real key press through the browser's input pipeline (so Tab really moves focus when the page does not take it).
  async function key(keyName, { code, shift = false, ctrl = false, vk } = {}) {
    const modifiers = (shift ? 8 : 0) | (ctrl ? 2 : 0);
    const text = keyName.length === 1 && !ctrl ? keyName : undefined;
    const base = { key: keyName, code: code || keyName, modifiers, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await pause(120);
  }
  const tab = (shift = false) => key('Tab', { code: 'Tab', shift, vk: 9 });
  const activeName = () => js(`(() => { const a = document.activeElement; return !a || a === document.body ? 'body' : a.id ? '#' + a.id : a.localName + (a.className ? '.' + String(a.className).split(' ')[0] : ''); })()`);
  // Card fit at the step on screen: height, whether the body scrolls, and clearance from the lens bar and the right panel.
  const cardFit = async () => {
    const fit = await js(`(() => { const d = document.getElementById('tutorial-dock').getBoundingClientRect(), b = document.getElementById('learn-step');
      const lens = document.getElementById('lens-dock').getBoundingClientRect(), side = document.getElementById('side').getBoundingClientRect();
      const step = b.querySelector('[data-tutorial-step]');
      return { step: step && step.getAttribute('data-tutorial-step'), top: Math.round(d.top), bottom: Math.round(d.bottom), height: Math.round(d.height),
        scrollsBy: Math.max(0, b.scrollHeight - b.clientHeight), clearOfLensBar: d.bottom <= lens.top || d.right <= lens.left, clearOfPanel: d.right <= side.left,
        inViewport: d.top >= 0 && d.bottom <= innerHeight }; })()`);
    (current.cardSteps = current.cardSteps || []).push(fit);
    return fit;
  };
  // Click a specific living tree on the 2.5D stand canvas using the stand renderer's own projection and hit test.
  const selectTreeOnCanvas = async (areaId, treeId) => {
    const pt = await until(() => js(`(async () => {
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
      return null; })()`), 'tree ' + treeId + ' on canvas', 15000);
    await p.press(pt);
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.selectedId() === ${S(treeId)})`, 'tree ' + treeId + ' selected', 15000);
    await idle();
  };
  // The card is measured as each step arrives (Show me how and Why closed).
  const continueStep = async (from, to) => { await waitStep(from); await click('#tutorial-continue'); await waitStep(to); await idle(); await pause(250); await cardFit(); };
  return { cardFit, store, domStep, waitStep, highlight, key, tab, activeName, selectTreeOnCanvas, continueStep, click, idle, wait, js };
}

// Computed font metrics of each tutorial card text element that is on screen now.
const FONT_PROBE = `(() => {
  const pick = (sel) => document.querySelector(sel);
  const probes = {
    kicker: '#tutorial-dock-title', heading: '#learn-step .tutorial-step-prompt', note: '#learn-step .tutorial-step-note',
    showMeHow: '#tutorial-show-how', whySummary: '#learn-step .tutorial-why > summary', whyText: '#learn-step .tutorial-why > p',
    howText: '#tutorial-how > p, p#tutorial-how', continueButton: '#tutorial-continue', status: '#learn-step .tutorial-check-status',
    introSummary: '#learn-step .tutorial-intro > summary', dockToggle: '#tutorial-dock-toggle',
  };
  const out = {};
  for (const [name, sel] of Object.entries(probes)) {
    const n = pick(sel);
    if (!n || !n.getClientRects().length) continue;
    const cs = getComputedStyle(n);
    out[name] = { fontSize: cs.fontSize, lineHeight: cs.lineHeight, family: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
      clippedX: n.scrollWidth > n.clientWidth + 1 && cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis', };
  }
  return out;
})()`;

const CARD_PROBE = `(() => {
  const box = (n) => { if (!n) return null; const r = n.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const meet = (a, b) => a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y)) : 0;
  const dock = document.getElementById('tutorial-dock'), body = document.getElementById('learn-step');
  const d = box(dock), side = box(document.getElementById('side')), status = box(document.querySelector('.ov-status')), lens = box(document.getElementById('lens-dock'));
  // Any card text element wider than the card body (horizontal overflow) counts as clipping.
  const wide = [...body.querySelectorAll('p, h3, summary, button, li')].filter((n) => n.getClientRects().length && n.getBoundingClientRect().right > body.getBoundingClientRect().right + 1).map((n) => n.className || n.localName);
  return { dock: d, side, status, lens, overlapSide: meet(d, side), overlapStatus: meet(d, status), overlapLens: meet(d, lens),
    inViewport: d.x >= 0 && d.y >= 0 && d.r <= innerWidth && d.b <= innerHeight, bodyScrollH: body.scrollHeight, bodyClientH: body.clientHeight,
    bodyScrollW: body.scrollWidth, bodyClientW: body.clientWidth, wide };
})()`;

// The highlighted element's gold outline ring, aria-describedby cue and absence of the removed "Next" pseudo-element tag.
const HIGHLIGHT_PROBE = (selector) => `(() => {
  const n = document.querySelector(${S(selector)});
  if (!n) return { found: false };
  const r = n.getBoundingClientRect();
  const cs = getComputedStyle(n);
  const after = getComputedStyle(n, '::after');
  const before = getComputedStyle(n, '::before');
  return {
    found: true,
    visible: r.width > 0 && r.height > 0,
    outlineColor: cs.outlineColor,
    outlineStyle: cs.outlineStyle,
    outlineWidth: cs.outlineWidth,
    outlineOffset: cs.outlineOffset,
    role: n.getAttribute('data-next-action'),
    describedBy: n.getAttribute('aria-describedby') || '',
    cue: document.getElementById('next-action-cue')?.textContent || null,
    afterContent: after.content,
    beforeContent: before.content,
  };
})()`;

const COMPETITOR_PROBE = `(() => {
  const rows = [...document.querySelectorAll('#competition-content li.comp-row')];
  const clipBottom = (n) => { let b = innerHeight, t = 0; for (let p = n.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p);
    if (cs.overflowY !== 'visible') { const r = p.getBoundingClientRect(); b = Math.min(b, r.bottom); t = Math.max(t, r.top); } } return { b, t }; };
  // The sticky Add foot covers the bottom of the scrolling pane, so it is a clip too.
  const foot = document.querySelector('.add-dock'); const footTop = foot && foot.getClientRects().length ? foot.getBoundingClientRect().top : innerHeight;
  const scrollers = []; for (let p = rows[0]?.parentElement; p; p = p.parentElement) { if (p.scrollTop > 0) scrollers.push({ el: p.id || p.className, scrollTop: p.scrollTop }); }
  const out = rows.map((li, i) => { const r = li.getBoundingClientRect(); const c = clipBottom(li); const s = li.querySelector('.comp-strength');
    return { rank: i + 1, top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.top >= c.t - 0.5 && r.bottom <= Math.min(c.b, footTop) + 0.5,
      strength: s ? s.textContent.trim() : null, colour: s ? getComputedStyle(s).color : null, cls: s ? s.className : null }; });
  return { count: rows.length, rows: out, footTop: Math.round(footTop), scrollers };
})()`;

async function runViewport(scratch, width, height) {
  const vp = `${width}x${height}`;
  current = summary.viewports[vp] = { vp, gates: {}, info: {}, screenshots: [] };
  await withServer(scratch, 'srv-' + vp, (url) => withPage(scratch, width, height, 's1pp-' + vp, url, async (p) => {
    const h = helpers(p);
    const { js, wait, click, idle, shot } = p;
    const keepShot = async (name) => { const file = await shot(join(output, name + '-' + vp + '.png')); current.screenshots.push(file); log('SHOT ' + file); };

    await wait(`document.getElementById('intro-screen').open`, 'painted introduction', 30000);
    await click('[data-intro-page="0"] [data-intro-next]');
    await click('[data-intro-page="1"] [data-intro-next]');
    await click('[data-intro-page="2"] [data-intro-next]');
    await click('[data-intro-page="3"] [data-intro-begin]');
    await wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
    await click('#start-guided');
    await wait(`!document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 60000);
    await h.waitStep('camera');
    await wait("document.querySelector('.view25d-canvas') && !document.querySelector('.view25d-veil')", 'stand revealed', 60000);
    await idle();
    await pause(600);
    await h.cardFit();
    const webgl = await js(`(() => { const host = document.getElementById('view25d-host'); return { standView: Boolean(host && !host.hidden && host.querySelector('canvas')),
      noWebglNotice: /WebGL2 is required/.test(document.body.textContent) }; })()`);
    info('stand view', webgl);
    check('R0', webgl.standView && !webgl.noWebglNotice, 'the 2.5D stand view is drawn (WebGL2)', webgl);
    await h.continueStep('camera', 'observe');

    // ---- R1 fonts + card fit, on Step 2 (read step: Continue button), how and why opened for their text ---------------------
    const closed = await js(CARD_PROBE);
    info('card (Step 2, how and why closed)', closed);
    await keepShot('step2-card');
    await click('#tutorial-show-how');
    await js(`(() => { const d = document.querySelector('#learn-step .tutorial-why'); if (d) d.open = true; return true; })()`);
    await pause(250);
    const fonts = await js(FONT_PROBE);
    const opened = await js(CARD_PROBE);
    info('fonts (Step 2)', fonts);
    info('card (Step 2, how and why open)', opened);
    await keepShot('step2-card-how-why-open');
    current.fonts = fonts;
    current.card = { closed, opened };
    check('R1', closed.inViewport && closed.overlapSide === 0 && closed.overlapStatus === 0 && closed.overlapLens === 0,
      'Step 2 card inside the viewport, zero overlap with the right-hand panel, status bar and lens bar', closed);
    check('R1', closed.bodyScrollH <= closed.bodyClientH + 1, 'Step 2 card (how/why closed) needs no vertical scrolling', { scrollH: closed.bodyScrollH, clientH: closed.bodyClientH });
    check('R1', closed.wide.length === 0 && opened.wide.length === 0 && closed.bodyScrollW <= closed.bodyClientW + 1 && opened.bodyScrollW <= opened.bodyClientW + 1,
      'no card text runs past the card edge (no horizontal overflow)', { closed: closed.wide, opened: opened.wide });
    check('R1', Object.values(fonts).every((f) => !f.clippedX), 'no card text element is clipped', fonts);

    if (!measureOnly) {
      // ---- R2 / R3 Step 2 copy and keyboard zoom ------------------------------------------------------------------------------
      const step2 = await js(`(() => ({ notes: [...document.querySelectorAll('#learn-step .tutorial-step-note')].map((n) => n.textContent),
        how: document.getElementById('tutorial-how').textContent, card: document.getElementById('learn-step').textContent }))()`);
      check('R2', step2.notes.length === 3, 'Step 2 note renders as three paragraphs', step2.notes.map((t) => t.slice(0, 60)));
      check('R2', /zoom/i.test(step2.notes[0] || '') && /Woodland lens/.test(step2.notes[1] || '') && /status bar/.test(step2.notes[2] || ''),
        'paragraphs are (a) zooming and panning, (b) the lens view, (c) the top status bar');
      check('R3', !/Make sure the Woodland lens is active/.test(step2.card), 'Step 2 has no "Make sure the Woodland lens is active"');
      check('R3', /\+ to zoom in/.test(step2.notes[0]) && /- to zoom out/.test(step2.notes[0]) && /\+ to zoom in/.test(step2.how) && /- to zoom out/.test(step2.how),
        'Step 2 says "+ to zoom in" and "- to zoom out" (note and Show me how)');
      await js(`(() => { window.__zoomClicks = { in: 0, out: 0 }; document.getElementById('zoom-in').addEventListener('click', () => window.__zoomClicks.in++);
        document.getElementById('zoom-out').addEventListener('click', () => window.__zoomClicks.out++); document.activeElement?.blur?.(); return true; })()`);
      const zoomCount = () => js('({ ...window.__zoomClicks })');
      for (const [k, code, shift] of [['+', 'Equal', true], ['=', 'Equal', false], ['+', 'NumpadAdd', false]]) {
        const before = await zoomCount();
        await h.key(k, { code, shift });
        const after = await zoomCount();
        check('R3', after.in === before.in + 1 && after.out === before.out, `key ${k} (${code}${shift ? ', Shift' : ''}) zooms in once`, after);
      }
      for (const [k, code] of [['-', 'Minus'], ['-', 'NumpadSubtract']]) {
        const before = await zoomCount();
        await h.key(k, { code });
        const after = await zoomCount();
        check('R3', after.out === before.out + 1 && after.in === before.in, `key ${k} (${code}) zooms out once`, after);
      }
      {
        const before = await zoomCount();
        await h.key('=', { code: 'Equal', ctrl: true });
        await h.key('-', { code: 'Minus', ctrl: true });
        // A text field the test adds for the moment (the page's own search boxes sit in panes that may be closed).
        await js(`(() => { const s = document.createElement('input'); s.type = 'search'; s.id = 's1pp-typing-probe'; document.getElementById('side').prepend(s); s.focus(); return document.activeElement === s; })()`);
        const typing = await h.activeName();
        await h.key('+', { code: 'Equal', shift: true });
        await h.key('-', { code: 'Minus' });
        const value = await js(`document.getElementById('s1pp-typing-probe').value`);
        await js(`(() => { document.getElementById('s1pp-typing-probe').remove(); return true; })()`);
        const after = await zoomCount();
        check('R3', typing === '#s1pp-typing-probe' && after.in === before.in && after.out === before.out && value === '+-',
          'Ctrl+= / Ctrl+- and + / - typed in a text field (focus ' + typing + ') do not zoom; the field receives the characters', { before, after, typed: value });
      }
    }

    // ---- R4 Step 3: the highlighted Tree tab shows the gold outline ring and cue, with no "Next" tag ------------------------
    await h.continueStep('observe', 'trees');
    await pause(400);
    const hlTrees = await h.highlight();
    const badge = await js(HIGHLIGHT_PROBE('[data-next-action]'));
    info('Step 3 highlight', { hl: hlTrees, badge });
    current.badge = badge;
    const noNextTag = (c) => (c === 'none' || c === 'normal' || c === '') && c !== '"Next"';
    check('R4', badge.found && badge.visible && badge.outlineColor === 'rgb(241, 213, 142)' && badge.outlineStyle === 'solid' &&
      parseFloat(badge.outlineWidth) >= 3 && badge.describedBy.split(/\s+/).includes('next-action-cue') &&
      badge.cue === 'Next tutorial action' && noNextTag(badge.afterContent) && noNextTag(badge.beforeContent),
    'Step 3 highlight carries a visible gold outline ring and aria-describedby cue, with no "Next" badge', badge);
    await keepShot('step3-tree-tab-tag');

    if (!measureOnly) {
      const step3 = await js(`document.getElementById('learn-step').textContent`);
      check('R4', /Match competitors numbered/.test(step3) && /right-hand panel/.test(step3) && !/Show Crop Candidates/.test(step3.split('Show me how')[0]),
        'Step 3 is about inspecting a tree, names competitors 1–5 on the map and in the right-hand panel, and no longer carries the Overlays passage');
      await h.continueStep('trees', 'crop');
      const overlaysCopy = await js(`(() => { document.getElementById('tutorial-show-how').click(); return document.getElementById('learn-step').textContent; })()`);
      check('R4', /Show Crop Candidates/.test(overlaysCopy) && /cycles candidate halos/.test(overlaysCopy), 'Step 4 is the Overlays (G) and candidate-halos step');
      check('R5', /Esc/.test(overlaysCopy) && /×/.test(overlaysCopy) && /click(ing)? outside/.test(overlaysCopy), 'Step 4 says Esc, × or clicking outside closes the box', overlaysCopy.slice(0, 120));
      const progress = await js(`(() => { const d = document.querySelector('#learn-step .tutorial-progress').dataset;
        return 'Step ' + d.stepIndex + ' of ' + d.stepTotal; })()`);
      info('Step 4 progress line', progress);
      check('R4', /Step 4 of 12/.test(progress || ''), 'the combined Crop step is Step 4 of 12', progress);

      // ---- R5 Overlays card: ×, Esc, outside click, Overlays again ----------------------------------------------------------
      check('R5', await js(`!document.getElementById('cand-prev') && !document.getElementById('cand-next') && !document.getElementById('cand-stepper') && !/Next >|< Prev/.test(document.getElementById('overlays-panel').textContent)`),
        'no Prev / Next candidate stepper in the page');
      const open = () => js(`!document.getElementById('overlays-panel').hidden`);
      await click('#overlays-toggle');
      await wait(`!document.getElementById('overlays-panel').hidden`, 'Overlays open');
      const closeBtn = await js(`(() => { const b = document.getElementById('overlays-close'); const p = document.getElementById('overlays-panel').getBoundingClientRect(); const r = b.getBoundingClientRect();
        return { label: b.getAttribute('aria-label'), text: b.textContent.trim(), topRight: r.right > p.right - 60 && r.top < p.top + 60, inside: r.left >= p.left && r.right <= p.right && r.top >= p.top }; })()`);
      check('R5', closeBtn.label === 'Close overlays' && closeBtn.text === '×' && closeBtn.topRight && closeBtn.inside, '× close button at the top right of the Overlays card, aria-label "Close overlays"', closeBtn);
      await keepShot('overlays-open-close-button');
      await click('#overlays-close');
      check('R5', !(await open()) && (await h.activeName()) === '#overlays-toggle', '× closes the card and returns focus to Overlays');
      await click('#overlays-toggle');
      await h.key('Escape', { code: 'Escape', vk: 27 });
      check('R5', !(await open()), 'Esc closes the card');
      await click('#overlays-toggle');
      // A point on the bare stand canvas (not under any floating control), found by hit-testing a few candidates.
      const mapPoint = await js(`(() => { const host = document.getElementById('view25d-host'); const d = document.getElementById('tutorial-dock').getBoundingClientRect();
        const side = document.getElementById('side').getBoundingClientRect();
        for (const fy of [0.35, 0.5, 0.25, 0.6]) for (const fx of [0.5, 0.4, 0.6]) {
          const x = Math.round(d.right + (side.left - d.right) * fx), y = Math.round(innerHeight * fy);
          const hit = document.elementFromPoint(x, y);
          if (hit && host.contains(hit) && hit.localName === 'canvas') return { x, y, hit: hit.localName };
        } return null; })()`);
      await js(`(() => { window.__s1ppClicks = []; document.addEventListener('click', (e) => window.__s1ppClicks.push(e.target.localName + (e.target.id ? '#' + e.target.id : '')), { capture: true }); return true; })()`);
      if (mapPoint) await p.press(mapPoint);
      await pause(300);
      const clicks = await js('window.__s1ppClicks');
      check('R5', Boolean(mapPoint) && !(await open()), 'a click outside the card on the map closes it', { mapPoint, clicks });
      await click('#overlays-toggle');
      await click('#overlays-toggle');
      check('R5', !(await open()), 'clicking Overlays again closes it');

      // The outside click can activate Rack 2. Follow the lesson back to Rack 1 for the candidate checks.
      await click('[data-pane-button="rack"]');
      await click('#rack-selector [data-rack-focus]');
      await idle();
      await click('[data-pane-button="tree"]');
      await idle();

      // ---- R5 exclusive switches ----------------------------------------------------------------------------------
      await click('#overlays-toggle');
      const filterState = () => js(`import(new URL('multi/store.js', location.href)).then((m) => ({ store: { ...m.state.candidateFilter },
        crop: document.getElementById('cand-crop-toggle').getAttribute('aria-pressed'), habitat: document.getElementById('cand-habitat-toggle').getAttribute('aria-pressed') }))`);
      await click('#cand-crop-toggle');
      let f = await filterState();
      check('R5', f.store.crop === true && f.store.habitat === false && f.crop === 'true' && f.habitat === 'false', 'Show Crop Candidates on: Habitat off (store and switches agree)', f);
      await click('#cand-habitat-toggle');
      f = await filterState();
      check('R5', f.store.crop === false && f.store.habitat === true && f.crop === 'false' && f.habitat === 'true', 'Habitat switches Crop off', f);
      await click('#cand-crop-toggle');
      f = await filterState();
      check('R5', f.store.crop === true && f.store.habitat === false && f.crop === 'true' && f.habitat === 'false', 'Crop switches Habitat off', f);
      await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidates && Array.isArray(m.state.candidates.crop) && m.selectedId())`, 'candidates read and first candidate selected', 20000);

      // ---- R5 Tab with the card open and focus on the switch: candidates only, focus stays ------------------------------------
      const tabProbe = async (shift, kind) => {
        const before = await h.store('m.selectedId()');
        const focusBefore = await h.activeName();
        await h.tab(shift);
        await h.idle();
        await pause(350);
        const after = await h.store('m.selectedId()');
        const list = await h.store(`(m.state.candidates.${kind} || []).map((e) => e.treeId)`);
        const focusAfter = await h.activeName();
        return { before, after, inList: list.includes(after), moved: before !== after, focusBefore, focusAfter, open: await open(), listLength: list.length };
      };
      await js(`document.getElementById('cand-crop-toggle').focus()`);
      const visits = [];
      for (let i = 0; i < 3; i++) visits.push(await tabProbe(false, 'crop'));
      check('R5', visits.every((v) => v.inList && v.moved && v.focusAfter === '#cand-crop-toggle' && v.open), 'Tab with Crop candidates on and the card open selects the next Crop candidate each time; focus stays on the switch, the card stays open', visits);
      const back = await tabProbe(true, 'crop');
      check('R5', back.inList && back.after === visits[visits.length - 2].after && back.focusAfter === '#cand-crop-toggle', 'Shift+Tab goes back to the previous Crop candidate', back);
      await click('#cand-crop-toggle');
      await click('#cand-habitat-toggle');
      await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.habitat)`, 'habitat on');
      await pause(400);
      await js(`document.getElementById('cand-habitat-toggle').focus()`);
      const hv = [await tabProbe(false, 'habitat'), await tabProbe(false, 'habitat')];
      check('R5', hv.every((v) => v.inList && v.focusAfter === '#cand-habitat-toggle'), 'Tab with Habitat candidates on steps through Habitat candidates only', hv);
      await js(`document.getElementById('overlays-toggle').focus()`);
      const fromButton = await tabProbe(false, 'habitat');
      check('R5', fromButton.inList && fromButton.focusAfter === '#overlays-toggle', 'Tab from the Overlays button (card open) also steps candidates, never into the card', fromButton);
      await keepShot('overlays-tab-habitat');
      // Both off: Tab moves focus through the card as before (switch -> next control), and the selection stays.
      await click('#cand-habitat-toggle');
      await wait(`import(new URL('multi/store.js', location.href)).then((m) => !m.state.candidateFilter.habitat && !m.state.candidateFilter.crop)`, 'both off');
      await js(`document.getElementById('cand-crop-toggle').focus()`);
      const selBefore = await h.store('m.selectedId()');
      await h.tab(false);
      const offFocus = await h.activeName();
      check('R5', offFocus !== '#cand-crop-toggle' && (await h.store('m.selectedId()')) === selBefore, 'with both switches off, Tab moves focus on (normal behaviour) and selects nothing', { offFocus });
      await h.key('Escape', { code: 'Escape', vk: 27 });
    } else {
      await click('#tutorial-continue');
      await h.waitStep('crop');
      await idle();
    }

    // ---- Stage 1 crop: Crop candidates on (selects the first), mark it ------------------------------------------------------
    const filterOn = await js(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.crop)`);
    if (!filterOn) {
      await click('#overlays-toggle');
      await click('#cand-crop-toggle');
    }
    // Wait for the switch's own first-candidate pick to land (the selection may still be a tree from an earlier check).
    await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidates && Array.isArray(m.state.candidates.crop) &&
      m.state.candidates.crop.some((e) => e.treeId === m.selectedId()))`, 'a Crop candidate selected', 20000);
    await idle();
    await pause(400);
    await h.key('Escape', { code: 'Escape', vk: 27 });
    await wait(`document.getElementById('overlays-panel').hidden`, 'Overlays closed');
    if (!measureOnly) {
      const status = await js(FONT_PROBE);
      info('fonts (Step 4, action step status line)', status.status || null);
      current.fonts.status = status.status || null;
    }
    await h.cardFit();
    await wait(`!document.getElementById('crop-button').disabled && document.getElementById('crop-button').getClientRects().length`, 'crop button', 20000);
    await click('#crop-button');
    await idle();
    await wait(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')`, 'competitor ticks unlocked', 20000);
    await pause(600);
    const step = await h.domStep();
    info('step after the Crop mark', step);
    if (step === 'competitors') {
      await wait(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === 'mark'`, 'mark step', 15000).catch(() => null);
    }
    await pause(400);

    // ---- R7 competitors visible above the fold, colours ----------------------------------------------------------------------
    await js(`(() => { for (let p = document.querySelector('#competition-content'); p; p = p.parentElement) p.scrollTop = 0; return true; })()`);
    await pause(200);
    const comp = await js(COMPETITOR_PROBE);
    info('competitors panel', comp);
    current.competitors = comp;
    check('R7', comp.count === 5 && comp.rows.every((r) => r.visible) && comp.scrollers.length === 0, 'all five ranked competitors are visible without scrolling', comp.rows.map((r) => [r.rank, r.top, r.bottom, r.visible]));
    if (!measureOnly) {
      const colours = comp.rows.map(r => r.colour);
      check('R7', colours.length === 5 && colours.every((colour, i) => colour === RANK_RGB[i]),
        'each strength label uses the Stand Inspection colour for its rank', colours);
      check('R7', comp.rows.every(r => ['Strong', 'Moderate', 'Low'].includes(r.strength) &&
        r.cls.includes('strength-' + r.strength.toLowerCase())), 'strength words and their classes agree', comp.rows);
    }
    await keepShot('competitors-panel');

    if (!measureOnly) {
      // ---- R6 sequential highlight: list first, then Add after a tick ---------------------------------------------------------
      const stepNow = await h.domStep();
      const first = await h.highlight();
      check('R6', ['competitors', 'mark'].includes(stepNow) && first.length === 1 && first[0] === '#competition-content', 'right after the Crop mark the five-competitors list is highlighted (not Add)', { stepNow, first });
      if (stepNow === 'competitors') {
        await wait(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === 'mark'`, 'mark step', 15000);
        const onMark = await h.highlight();
        check('R6', onMark.length === 1 && onMark[0] === '#competition-content', 'on the mark step, before any tick, the list keeps the highlight', onMark);
      }
      await click('#competition-content input[data-draft]:not(:disabled)');
      await pause(400);
      const second = await h.highlight();
      check('R6', second.length === 1 && second[0] === '#add-button', 'after one competitor is ticked the highlight moves to Add to Fell plan', second);
      await keepShot('step-mark-add-highlight');
      await click('#add-button');
      await idle();
      await h.waitStep('habitat', 30000);
      await h.cardFit();
      const habitatCopy = await js(`document.getElementById('learn-step').textContent`);
      check('R6', /one tree as a Habitat Tree/.test(habitatCopy) && !/1–2 Habitat|one or two/.test(habitatCopy) && /Tab/.test(habitatCopy), 'the Habitat step asks for one Habitat Tree and mentions Tab', habitatCopy.slice(0, 160));
      // Habitat candidates on, mark the selected one.
      await click('#overlays-toggle');
      await click('#cand-crop-toggle');
      await click('#cand-habitat-toggle');
      await wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.habitat && m.state.candidates && m.state.candidates.habitat.some((e) => e.treeId === m.selectedId()))`, 'habitat candidate selected', 20000);
      await h.key('Escape', { code: 'Escape', vk: 27 });
      await click('#habitat-button');
      await idle();
      // Visit the Habitat Tree and close Stand Inspection before the fast release.
      await h.waitStep('rack1-framework', 30000);
      await h.cardFit();
      await wait(`!document.getElementById('crop-inspect-open').hidden`, 'Inspect in the stand button', 15000);
      await h.key('i', { code: 'KeyI', vk: 73 });
      await wait("!document.getElementById('crop-inspect-bar').hidden", 'optional inspection');
      await h.waitStep('rack1-framework');
      await h.key('Escape', { code: 'Escape', vk: 27 });
      await h.waitStep('rack1-framework');
      await wait("document.getElementById('crop-inspect-bar').hidden", 'inspection closed');
      if (!(await h.store('m.state.overheadView'))) await h.key('t', { code: 'KeyT', vk: 84 });
      await pause(400);
      await h.cardFit();
      const wave = await h.highlight();
      const waveCopy = await js(`document.getElementById('learn-step').textContent`);
      check('R6', wave.length === 1 && wave[0] === '#overlays-toggle', 'wave1 with Habitat candidates still on highlights Overlays first', wave);
      check('R6', /turn on Show Crop Candidates/.test(waveCopy) && /Overhead/.test(waveCopy), 'Finish Rack 1 asks for Overhead and Crop candidates', waveCopy.slice(0, 200));
      await click('#overlays-toggle');
      await pause(250);
      await click('#cand-habitat-toggle');
      await pause(250);
      const inside = await h.highlight();
      check('R6', inside.length === 1 && inside[0] === '#cand-crop-toggle', 'with Overlays open the highlight is on Show Crop Candidates', inside);
      await keepShot('wave1-switch-back-to-crop');
      await click('#cand-crop-toggle');
      await pause(500);
      const after = await h.highlight();
      check('R6', after.length <= 1 && after[0] !== '#cand-crop-toggle' && after[0] !== '#overlays-toggle', 'once Crop candidates are on, the usual release highlight returns', after);
    }

    const fits = current.cardSteps || [];
    info('card fit per step', fits);
    check('R1', fits.length > 0 && fits.every((f) => f.inViewport && f.clearOfLensBar && f.clearOfPanel), 'every visited step card stays inside the viewport, clear of the lens bar and the right-hand panel', fits.map((f) => [f.step, f.bottom, f.scrollsBy]));
    const observeFit = fits.find((f) => f.step === 'observe');
    check('R1', Boolean(observeFit) && observeFit.scrollsBy === 0, 'Step 2 card fits without scrolling', observeFit);
    const problems = p.problems();
    check('R0', problems.length === 0, 'zero console errors, exceptions, CSP violations, 404s or 5xx', problems.slice(0, 10));
  }, output), (ok, label, detail) => check('R0', ok, label, detail));
}

await mkdir(output, { recursive: true });
summary.browser = chromiumVersion();
log('stage1-playtest-polish driver · mode ' + summary.mode + ' · ' + summary.browser + ' · node ' + process.version);
const scratch = await makeScratch();
let fatal = 0;
for (const [w, hgt] of viewports) {
  try { await runViewport(scratch, w, hgt); } catch (error) { fatal += 1; current.fatal = String(error.stack || error); log(`FAIL [${w}x${hgt}] FATAL ${error.message}`); }
}
const passed = lines.filter((l) => l.startsWith('PASS')).length;
const failed = lines.filter((l) => l.startsWith('FAIL')).length;
summary.finishedUtc = new Date().toISOString();
summary.passed = passed;
summary.failed = failed;
const mask = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');
await writeFile(join(output, 'stage1-polish-' + summary.mode + '.json'), mask(JSON.stringify(summary, null, 2)) + '\n');
await writeFile(join(output, 'stage1-polish-' + summary.mode + '.log'), mask(lines.join('\n')) + '\n');
console.log(`OVERALL: ${failed === 0 && fatal === 0 ? 'PASS' : 'FAIL'} (${passed} passed, ${failed} failed)`);
process.exit(failed === 0 && fatal === 0 ? 0 : 1);
