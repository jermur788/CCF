#!/usr/bin/env node
// Real-server, real-browser check of the opening introduction: the opening title screen (page 0) and the three painted pages
// (plain Node, no npm packages).
//   node tests/intro-three-page/run-intro-three-page.mjs [evidenceDir]
// Needs the built UI (dotnet build src/Ui/SitkaP1.Ui.csproj -c Release; this test never builds) and the Playwright
// Chromium on this machine (override with CHROME). It starts the built DLL on an OS-assigned loopback port from a scratch
// directory outside the repository, drives headless Chromium over CDP at 1920x1080 and 1280x720, saves one screenshot per
// page per viewport, and removes everything it created. Prints INTRO-THREE-PAGE PASS viewports=2 pages=4 on success.
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const uiDll = join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
const dotnet = process.env.DOTNET || join(process.env.DOTNET_ROOT || join(homedir(), '.dotnet'), 'dotnet');
const chrome = process.env.CHROME || join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const evidenceDir = resolve(process.argv[2] || process.env.EVIDENCE_DIR || '/tmp/intro-three-page-evidence');
const FIXTURE = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
const VIEWPORTS = [[1920, 1080], [1280, 720]];
const ART = [
  { route: 'multi/intro/art/ccf-intro-page-0-title-2560x1440.webp', bytes: 799962 },
  { route: 'multi/intro/art/ccf-intro-page-1-2560x1440.webp?v=20261229', bytes: 3922640 },
  { route: 'multi/intro/art/ccf-intro-page-2-2560x1440.webp?v=20261229', bytes: 3826688 },
  { route: 'multi/intro/art/ccf-intro-page-3-2560x1440.webp?v=20261229', bytes: 3623896 },
];
const FONTS = [
  { route: 'multi/intro/fonts/newsreader-latin-roman.woff2', bytes: 132000 },
  { route: 'multi/intro/fonts/newsreader-latin-italic.woff2', bytes: 146872 },
  { route: 'multi/intro/fonts/figtree-latin.woff2', bytes: 20156 },
];

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
let checks = 0;
const failures = [];
function check(name, ok, detail) {
  checks += 1;
  if (!ok) failures.push(name);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || detail === undefined ? '' : ' :: ' + JSON.stringify(detail)}`);
}
const maskUrl = (text) => String(text).replace(/\/s\/[0-9a-f]{64}\//gi, '/s/<capability>/');

async function until(test, label, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await test(); } catch (error) { last = error; }
    if (last && !(last instanceof Error)) return last;
    await pause(80);
  }
  throw new Error('Timeout waiting for ' + label + (last instanceof Error ? ' (' + last.message + ')' : ''));
}

function startProcess(exe, args, options) {
  const child = spawn(exe, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const proc = { child, out: '', err: '' };
  child.stdout.on('data', (data) => { proc.out += data.toString(); });
  child.stderr.on('data', (data) => { proc.err += data.toString(); });
  proc.exited = new Promise((done) => {
    child.once('exit', (code, signal) => done({ code, signal }));
    child.once('error', (error) => done({ error }));
  });
  return proc;
}

async function stopProcess(proc, signal) {
  proc.child.kill(signal);
  let timer;
  const result = await Promise.race([proc.exited, new Promise((done) => { timer = setTimeout(() => done(null), 8000); })]);
  clearTimeout(timer);
  if (result) return result;
  proc.child.kill('SIGKILL');
  return proc.exited;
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
    if (packet.id === undefined) { events.push(packet); return; }
    const reply = replies.get(packet.id);
    replies.delete(packet.id);
    if (packet.error) reply.reject(new Error(packet.error.message));
    else reply.done(packet.result);
  });
  return {
    events,
    close: () => socket.close(),
    send: (method, params = {}) => new Promise((done, reject) => {
      const id = ++sequence;
      replies.set(id, { done, reject });
      socket.send(JSON.stringify({ id, method, params }));
    }),
  };
}

// Everything the page measures about itself, in one evaluate call. `pageNumber` is the page expected to be showing.
const INSPECT = (pageNumber) => `(() => {
  const dialog = document.getElementById('intro-screen');
  const pages = [...dialog.querySelectorAll('[data-intro-page]')];
  const visible = pages.filter((page) => !page.hidden);
  const page = visible[0];
  const rect = (node) => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
  const stage = dialog.querySelector('.intro-stage');
  const art = page ? page.querySelector('.art') : null;
  const title = page ? page.querySelector('.title, .title0') : null;
  const body = page ? page.querySelector('.body') : null;
  const ln = page ? page.querySelector('.ln') : null;
  const active = document.activeElement;
  const loaded = [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family.replace(/"/g, '') + '/' + face.style);
  return {
    open: dialog.open,
    introActive: dialog.dataset.introActive,
    introError: dialog.dataset.introError || null,
    visiblePages: visible.map((node) => node.dataset.introPage),
    pageNumber: ${pageNumber},
    art: art && { complete: art.complete, naturalWidth: art.naturalWidth, naturalHeight: art.naturalHeight, src: art.src.slice(0, 22), rect: rect(art) },
    stage: rect(stage),
    inner: { width: window.innerWidth, height: window.innerHeight, scrollWidth: document.documentElement.scrollWidth },
    feet: page ? [...page.querySelectorAll('.foot')].map(rect) : [],
    titleRect: title ? rect(title) : null,
    // The title shade is the page's ::before; its used bottom offset in px (page 0 only has one).
    shadeBottom: page && page.classList.contains('title-screen') ? parseFloat(getComputedStyle(page, '::before').bottom) : null,
    titleText: title ? title.textContent.replace(/\\s+/g, ' ').trim() : null,
    titleClass: title ? title.className : null,
    titleTag: title ? title.tagName : null,
    titleOverflow: title ? { scrollWidth: title.scrollWidth, clientWidth: title.clientWidth } : null,
    buttonRects: page ? [...page.querySelectorAll('button')].map(rect) : [],
    paragraphs: page ? page.querySelectorAll('p').length : -1,
    scrOverflow: page ? { scrollWidth: page.scrollWidth, clientWidth: page.clientWidth } : null,
    stepCount: page ? page.querySelectorAll('.steps li .n').length : 0,
    // INTRO-LAUNCH-FIX-20261204: page 2's dotted loop line and return arrow were removed; any svg/path/polygon counts.
    loopShapes: page ? page.querySelectorAll('svg, path, polygon').length : -1,
    plan3: page ? Boolean(page.querySelector('.plan3')) : false,
    lnHeight: ln ? ln.getBoundingClientRect().height : 0,
    buttons: page ? [...page.querySelectorAll('button')].map((button) => button.textContent.trim()) : [],
    pageCount: page?.querySelector('.page-count')?.textContent || '',
    pips: page ? [...page.querySelectorAll('.pips i')].map((pip) => pip.classList.contains('on')) : [],
    fontChecks: {
      newsreader: document.fonts.check('500 40px Newsreader'),
      newsreaderItalic: document.fonts.check('italic 500 40px Newsreader'),
      figtree: document.fonts.check('500 16px Figtree'),
      figtreeBold: document.fonts.check('700 16px Figtree'),
    },
    loadedFaces: loaded,
    titleFamily: title ? getComputedStyle(title).fontFamily : null,
    titleOpsz: title ? getComputedStyle(title).fontVariationSettings : null,
    titleParts: title && title.classList.contains('title0') ? [...title.children].map((part) => ({ cls: part.className, family: getComputedStyle(part).fontFamily, upper: getComputedStyle(part).textTransform === 'uppercase', rect: rect(part) })) : null,
    bodyFamily: body ? getComputedStyle(body).fontFamily : null,
    scrOpsz: page ? getComputedStyle(page).fontVariationSettings : null,
    activeIs: active ? (active.hasAttribute('data-intro-next') ? 'next' : active.hasAttribute('data-intro-back') ? 'back'
      : active.hasAttribute('data-briefing-begin') ? 'briefing' : active.hasAttribute('data-intro-begin') ? 'begin' : active.id || active.tagName) : null,
    modalCount: document.querySelectorAll('dialog[open]').length,
    tutorialOpen: Boolean(document.getElementById('tutorial-opening') && document.getElementById('tutorial-opening').open),
  };
})()`;

function stageChecks(label, s, width, height) {
  const ratio = s.stage.width / s.stage.height;
  check(`${label}: stage is 16:9`, Math.abs(ratio - 16 / 9) < 0.01, ratio);
  check(`${label}: stage is within the viewport`, s.stage.x >= -0.5 && s.stage.y >= -0.5 && s.stage.right <= width + 0.5 && s.stage.bottom <= height + 0.5, s.stage);
  check(`${label}: stage is centred`, Math.abs(s.stage.x - (width - s.stage.width) / 2) < 1 && Math.abs(s.stage.y - (height - s.stage.height) / 2) < 1, s.stage);
  check(`${label}: stage fills the viewport at 16:9`, Math.abs(s.stage.width - width) < 1 && Math.abs(s.stage.height - height) < 1, s.stage);
  const a = s.art.rect;
  check(`${label}: painting rect equals the stage rect within 1px`,
    ['x', 'y', 'width', 'height'].every((key) => Math.abs(a[key] - s.stage[key]) <= 1), { art: a, stage: s.stage });
  check(`${label}: every .foot is inside the stage`,
    s.feet.length > 0 && s.feet.every((f) => f.x >= s.stage.x - 1 && f.y >= s.stage.y - 1 && f.right <= s.stage.right + 1 && f.bottom <= s.stage.bottom + 1), s.feet);
  check(`${label}: no horizontal overflow`, s.inner.scrollWidth <= s.inner.width + 1 && s.scrOverflow.scrollWidth <= s.scrOverflow.clientWidth + 1, { inner: s.inner, scr: s.scrOverflow });
}

function paintingChecks(label, s, n) {
  check(`${label}: only page ${n} is visible`, s.visiblePages.length === 1 && s.visiblePages[0] === String(n), s.visiblePages);
  check(`${label}: painting ${n} is a loaded data:image/webp 2560x1440`,
    s.art && s.art.complete && s.art.naturalWidth === 2560 && s.art.naturalHeight === 1440 && s.art.src.startsWith('data:image/webp'), s.art);
  // Only the two introduction pages carry the counter.
  if (n === 0 || n === 3) check(`${label}: no page counter`, !s.pageCount && s.pips.length === 0, s.pips);
  else check(`${label}: pips match page ${n}`, s.pageCount === n + ' of 2' && s.pips.length === 2 && s.pips.every((on, index) => on === (index === n - 1)), s.pips);
}

// Page 0: the live title lockup (owner-chosen option 3), stacked down the left, Continue alone at the lower right.
function titleScreenChecks(label, s) {
  const st = s.stage;
  const t = s.titleRect;
  check(`${label}: the live title reads "The Continuous Cover Forester" in a <h2 class="title0">`,
    s.titleText === 'The Continuous Cover Forester' && s.titleTag === 'H2' && s.titleClass === 'title0', { text: s.titleText, tag: s.titleTag, cls: s.titleClass });
  check(`${label}: the title is stacked down the left (left 11cqw, bottom 17cqw above the stage bottom, inside the left 60%, below the top 25%)`,
    t && Math.abs(t.x - st.x - st.width * 0.11) <= 2 && Math.abs(st.bottom - st.width * 0.17 - t.bottom) <= 2 &&
    t.y >= st.y + st.height * 0.25 && t.right <= st.x + st.width * 0.6, { title: t, stage: st });
  const parts = s.titleParts || [];
  check(`${label}: the title is a four-part lockup: "THE" and "FORESTER" in tracked Figtree capitals around "Continuous Cover" in Newsreader`,
    parts.map((p) => p.cls).join() === 't-kick,t-main t-continuous,t-main t-cover,t-sub' && /Figtree/.test(parts[0].family) && parts[0].upper &&
    /Newsreader/.test(parts[1].family) && !parts[1].upper && /Newsreader/.test(parts[2].family) && !parts[2].upper &&
    /Figtree/.test(parts[3].family) && parts[3].upper && Math.abs(parts[2].rect.x - parts[1].rect.x - st.width * 0.042) <= 2, parts);
  // 8.64cqw is the owner's "about 10% smaller" (was 9.6cqw). Two lines at line-height .9 is 15.55cqw and the whole
  // lockup is about 22.8cqw; the old size (17.28 / 24.5cqw) falls outside both bounds.
  check(`${label}: "Continuous Cover" is two lines at 8.64cqw (line-height .9) and the lockup is about 23cqw tall`,
    parts.length === 4 && parts.slice(1, 3).every(p => Math.abs(p.rect.height - st.width * 0.0864 * 0.9) <= 2) &&
    t && t.height > st.width * 0.21 && t.height < st.width * 0.24, { main: parts[1] && parts[1].rect, title: t });
  check(`${label}: the title does not overflow its box`, s.titleOverflow && s.titleOverflow.scrollWidth <= s.titleOverflow.clientWidth + 1, s.titleOverflow);
  const b = s.buttonRects[0];
  check(`${label}: only Continue is offered, it has focus, and there is no subtitle or tagline`,
    s.buttons.join() === 'Continue' && s.activeIs === 'next' && s.paragraphs === 0, { buttons: s.buttons, active: s.activeIs, paragraphs: s.paragraphs });
  check(`${label}: the title shade sits 3cqw below the stage bottom`,
    s.shadeBottom !== null && Math.abs(s.shadeBottom - st.width * -0.03) <= 2, { shadeBottom: s.shadeBottom, expected: st.width * -0.03 });
  // V3b: on page 0 only, the 6cqw foot bar is lifted 2.4cqw, so Continue is centred 5.4cqw above the stage bottom and
  // its bottom edge is about 3.7cqw clear (about 1.3cqw before). Pages 1-3 are checked in sharedFooterChecks.
  const f = s.feet[0];
  check(`${label}: the Continue bar is lifted 2.4cqw off the stage bottom (page 0 only)`,
    s.feet.length === 1 && Math.abs(st.bottom - st.width * 0.024 - f.bottom) <= 2 && Math.abs(f.height - st.width * 0.06) <= 2, { foot: f, stage: st });
  check(`${label}: Continue sits at the lower right (right edge at 5cqw, centred 5.4cqw up, bottom edge at least 3.5cqw clear)`,
    b && Math.abs(st.right - st.width * 0.05 - b.right) <= 2 && Math.abs(st.bottom - st.width * 0.054 - (b.y + b.height / 2)) <= 2 &&
    st.bottom - b.bottom >= st.width * 0.035 && b.y >= st.bottom - st.width * 0.084 - 1 &&
    b.x > st.x + st.width * 0.6, { button: b, stage: st, gap: st.bottom - b.bottom });
  check(`${label}: title and Continue do not overlap`, t && b && (t.bottom < b.y || t.right < b.x), { title: t, button: b });
}

// Pages 1-3 keep the shared footer: the 6cqw foot bar flush with the stage bottom and its buttons centred 3cqw up
// (bottom edges about 1.3cqw clear). `page0Button` is page 0's Continue rect in the same viewport, which must sit 2.4cqw
// higher than these buttons.
function sharedFooterChecks(label, s, page0Button) {
  const st = s.stage;
  check(`${label}: the shared foot bar is flush with the stage bottom (6cqw tall)`,
    s.feet.length === 1 && Math.abs(s.feet[0].bottom - st.bottom) <= 1 && Math.abs(s.feet[0].height - st.width * 0.06) <= 2, { feet: s.feet, stage: st });
  check(`${label}: footer buttons are centred 3cqw above the stage bottom (bottom edge under 2.5cqw clear)`,
    s.buttonRects.length > 0 && s.buttonRects.every((b) => Math.abs(st.bottom - st.width * 0.03 - (b.y + b.height / 2)) <= 2 && st.bottom - b.bottom < st.width * 0.025),
    { buttons: s.buttonRects, stage: st });
  check(`${label}: page 0's Continue sits 2.4cqw higher than this page's footer buttons`,
    page0Button && s.buttonRects.every((b) => Math.abs(b.bottom - page0Button.bottom - st.width * 0.024) <= 2),
    { page0: page0Button, buttons: s.buttonRects, expected: st.width * 0.024 });
}

function fontChecks(label, s, n) {
  check(`${label}: document.fonts.check passes for Newsreader, Newsreader italic and Figtree`,
    s.fontChecks.newsreader && s.fontChecks.newsreaderItalic && s.fontChecks.figtree && s.fontChecks.figtreeBold, s.fontChecks);
  check(`${label}: the three bundled faces are loaded`,
    ['Newsreader/normal', 'Newsreader/italic', 'Figtree/normal'].every((face) => s.loadedFaces.includes(face)), s.loadedFaces);
  if (n === 0) {
    check(`${label}: .title0 is Newsreader with opsz 72 (the page has no body text)`,
      /Newsreader/.test(s.titleFamily) && /"opsz" 72/.test(s.titleOpsz) && s.bodyFamily === null && /"opsz" 17/.test(s.scrOpsz), { title: s.titleFamily, opsz: s.titleOpsz, body: s.bodyFamily });
    return;
  }
  check(`${label}: .title is Newsreader and .body is Figtree`, /Newsreader/.test(s.titleFamily) && /Figtree/.test(s.bodyFamily), { title: s.titleFamily, body: s.bodyFamily });
  check(`${label}: opsz 38 on .title and opsz 17 on .scr`, /"opsz" 38/.test(s.titleOpsz) && /"opsz" 17/.test(s.scrOpsz), { title: s.titleOpsz, scr: s.scrOpsz });
}

async function main() {
  await stat(uiDll).catch(() => { throw new Error(`built UI not found: ${uiDll} (build it first; this test does not build)`); });
  await mkdir(evidenceDir, { recursive: true });
  const scratch = await mkdtemp(join(tmpdir(), 'ccf-intro-'));
  let server;
  let browser;
  let cdp;
  try {
    await mkdir(join(scratch, 'fixtures/derived'), { recursive: true });
    await cp(join(lab, 'fixtures/derived', FIXTURE), join(scratch, 'fixtures/derived', FIXTURE));
    const xdg = join(scratch, 'xdg');
    await mkdir(xdg);
    server = startProcess(dotnet, [uiDll, join(scratch, 'fixtures/derived'), '--multi-experiment=ma-1'],
      { cwd: scratch, env: { ...process.env, XDG_DATA_HOME: xdg } });
    const base = await until(() => server.out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//)?.[0], 'UI server URL', 30000);
    const origin = new URL(base).origin;
    console.log('server up at ' + maskUrl(base));

    // ---- routes ----
    for (const { route, bytes } of ART) {
      const response = await fetch(base + route);
      const body = Buffer.from(await response.arrayBuffer());
      check(`route ${route}: 200 image/webp, ${bytes} bytes`,
        response.status === 200 && response.headers.get('content-type') === 'image/webp' && body.length === bytes,
        { status: response.status, type: response.headers.get('content-type'), length: body.length });
    }
    for (const { route, bytes } of FONTS) {
      const response = await fetch(base + route);
      const body = Buffer.from(await response.arrayBuffer());
      check(`route ${route}: 200 font/woff2, ${bytes} bytes`,
        response.status === 200 && response.headers.get('content-type') === 'font/woff2' && body.length === bytes,
        { status: response.status, type: response.headers.get('content-type'), length: body.length });
    }
    for (const [route, type] of [['multi/intro/intro.js', 'text/javascript'], ['multi/intro/intro.css', 'text/css']]) {
      const response = await fetch(base + route);
      check(`route ${route}: 200 ${type}`, response.status === 200 && (response.headers.get('content-type') || '').startsWith(type), { status: response.status, type: response.headers.get('content-type') });
    }
    for (const route of ['multi/intro/art/nope.webp', 'multi/intro/fonts/nope.woff2']) {
      const response = await fetch(base + route);
      check(`route ${route}: 404`, response.status === 404, response.status);
    }

    // ---- browser ----
    const profile = join(scratch, 'profile');
    browser = startProcess(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
      '--disable-dev-shm-usage', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=1920,1080', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {});
    const portFile = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium CDP', 20000);
    const tabs = await (await fetch('http://127.0.0.1:' + portFile.split('\n')[0] + '/json/list')).json();
    cdp = await connect(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cdp.send(domain + '.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "window.__csp = []; document.addEventListener('securitypolicyviolation', (event) => window.__csp.push(event.violatedDirective + ' ' + event.blockedURI));",
    });

    const js = async (expression) => {
      const answer = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
      return answer.result.value;
    };
    const inspect = (n) => js(INSPECT(n));
    const waitFor = (expression, label, timeout) => until(() => js('Boolean(' + expression + ')'), label, timeout);
    const click = async (selector) => {
      const point = await until(() => js(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node || !node.checkVisibility({ visibilityProperty: true })) return null;
        const r = node.getBoundingClientRect();
        return r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      })()`), selector + ' visible', 10000);
      const base = { ...point, button: 'left', clickCount: 1, pointerType: 'mouse' };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
      await pause(150);
    };
    const escape = async () => {
      for (const type of ['rawKeyDown', 'keyUp']) {
        await cdp.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      }
      await pause(150);
    };
    // Enter on whatever has focus, as a keyboard player would press it (keyDown carries text, so the button activates).
    const enter = async () => {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await pause(150);
    };
    const shot = async (name) => {
      await pause(250);
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const file = join(evidenceDir, name);
      await writeFile(file, Buffer.from(image.data, 'base64'));
      console.log('screenshot ' + file);
    };
    const visibleSelector = (inner) => `#intro-screen [data-intro-page]:not([hidden]) ${inner}`;

    let pagesChecked = 0;
    for (const [width, height] of VIEWPORTS) {
      const tag = `${width}x${height}`;
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await cdp.send('Page.navigate', { url: base + 'multi' });
      await waitFor("document.getElementById('intro-screen') && document.getElementById('intro-screen').open", `${tag}: intro dialog open`, 30000);
      await waitFor("document.querySelector('[data-intro-art=\"0\"]').src.startsWith('data:image/webp') && document.querySelector('[data-intro-art=\"0\"]').complete", `${tag}: opening title painting loaded`, 30000);
      await waitFor("[...document.fonts].filter((f) => f.status === 'loaded').length >= 3", `${tag}: fonts loaded`, 30000);
      await waitFor("document.querySelector('[data-intro-art=\"3\"]').src.startsWith('data:image/webp')", `${tag}: all paintings loaded`, 30000);
      await pause(600); // let the simulator finish its first render behind the modal

      // page 0: the opening title
      let s = await inspect(0);
      check(`${tag}: the dialog is open on load with introActive=true and no asset error`, s.open && s.introActive === 'true' && s.introError === null, s);
      check(`${tag}: the older tutorial opening dialog is not stacked on the intro`, s.modalCount === 1 && !s.tutorialOpen, { modalCount: s.modalCount, tutorialOpen: s.tutorialOpen });
      paintingChecks(`${tag} page 0`, s, 0);
      titleScreenChecks(`${tag} page 0`, s);
      const page0Button = s.buttonRects[0];
      stageChecks(`${tag} page 0`, s, width, height);
      fontChecks(`${tag} page 0`, s, 0);
      await shot(`intro-${tag}-page-0-title.png`);
      pagesChecked += 1;
      await escape();
      s = await inspect(0);
      check(`${tag} page 0: Escape does not close the dialog or leave the opening title`, s.open && s.visiblePages.join() === '0', s);

      // page 1
      await click(visibleSelector('[data-intro-next]'));
      s = await inspect(1);
      paintingChecks(`${tag} page 1`, s, 1);
      check(`${tag} page 1: only Next is offered and it has focus`, s.buttons.join() === 'Next' && s.activeIs === 'next', { buttons: s.buttons, active: s.activeIs });
      sharedFooterChecks(`${tag} page 1`, s, page0Button);
      stageChecks(`${tag} page 1`, s, width, height);
      fontChecks(`${tag} page 1`, s, 1);
      await shot(`intro-${tag}-page-1.png`);
      pagesChecked += 1;
      await escape();
      s = await inspect(0);
      check(`${tag} page 1: Escape goes Back to the opening title without closing the dialog`, s.open && s.visiblePages.join() === '0', s);
      await click(visibleSelector('[data-intro-next]'));

      // page 2, and Back
      await click(visibleSelector('[data-intro-next]'));
      s = await inspect(2);
      paintingChecks(`${tag} page 2`, s, 2);
      check(`${tag} page 2: five numbered steps`, s.stepCount === 5, s.stepCount);
      check(`${tag} page 2: no dotted loop line or return arrow (zero svg/path/polygon)`, s.loopShapes === 0, { shapes: s.loopShapes });
      check(`${tag} page 2: Back and Starting Menu offered, Starting Menu has focus`, s.buttons.join() === 'Back,Starting Menu' && s.activeIs === 'begin', { buttons: s.buttons, active: s.activeIs });
      sharedFooterChecks(`${tag} page 2`, s, page0Button);
      stageChecks(`${tag} page 2`, s, width, height);
      fontChecks(`${tag} page 2`, s, 2);
      await shot(`intro-${tag}-page-2.png`);
      pagesChecked += 1;
      await click(visibleSelector('[data-intro-back]'));
      s = await inspect(1);
      check(`${tag}: Back returns to page 1`, s.open && s.visiblePages.join() === '1', s.visiblePages);

      await click(visibleSelector('[data-intro-next]'));
      await escape();
      s = await inspect(1);
      check(`${tag} page 2: Escape goes Back to page 1`, s.open && s.visiblePages.join() === '1', s.visiblePages);
      await click(visibleSelector('[data-intro-next]'));

      // Begin: the intro only hides itself
      const blankBefore = await js("document.getElementById('workspace').hasAttribute('data-blank-start')");
      const requestsBefore = cdp.events.filter((event) => event.method === 'Network.requestWillBeSent').length;
      await click(visibleSelector('[data-intro-begin]'));
      await pause(600);
      s = await js(`(() => {
        const dialog = document.getElementById('intro-screen');
        const workspace = document.getElementById('workspace');
        const active = document.activeElement;
        return {
          open: dialog.open, introActive: dialog.dataset.introActive, anyOpen: document.querySelector('dialog[open]') !== null,
          workspaceHidden: workspace.hidden || !workspace.checkVisibility(), blankStart: workspace.hasAttribute('data-blank-start'),
          focusId: active ? active.id : null, focusInWorkspace: Boolean(active && workspace.contains(active)),
          tutorialOpen: Boolean(document.getElementById('tutorial-opening') && document.getElementById('tutorial-opening').open),
          startMenuOpen: Boolean(document.getElementById('start-menu') && !document.getElementById('start-menu').hidden),
          focusInStartMenu: Boolean(active && document.getElementById('start-menu') && document.getElementById('start-menu').contains(active)),
          csp: window.__csp,
        };
      })()`);
      check(`${tag} Begin: #intro-screen is closed and introActive=false`, s.open === false && s.introActive === 'false', s);
      check(`${tag} Begin: no dialog is open (the old tutorial opening did not take over)`, s.anyOpen === false && s.tutorialOpen === false, s);
      // UI Redesign Slice 2: Begin opens the Starting Menu (a section over the workspace, not a dialog) and focuses its main choice.
      check(`${tag} Begin: the Starting Menu is shown and holds focus`, s.startMenuOpen === true && s.focusInStartMenu === true, s);
      check(`${tag} Begin: #workspace is visible`, s.workspaceHidden === false, s);
      const afterBegin = cdp.events.filter((event) => event.method === 'Network.requestWillBeSent').slice(requestsBefore)
        .map((event) => event.params.request.method + ' ' + maskUrl(event.params.request.url)).filter((entry) => !entry.includes(' data:'));
      check(`${tag} Begin: sends no network request at all`, afterBegin.length === 0, afterBegin);
      check(`${tag}: no CSP violation event in the page`, s.csp.length === 0, s.csp);
      await shot(`intro-${tag}-after-begin.png`);
      // The packet asked for "no longer has data-blank-start", but a fresh server has no chosen woodland, so the simulator
      // itself keeps that attribute until New / Load / a tutorial woodland. The intro must leave it exactly as it was.
      check(`${tag} Begin: #workspace data-blank-start is exactly as before the intro closed (the intro changes no simulator state)`,
        s.blankStart === blankBefore, { before: blankBefore, after: s.blankStart });
      console.log(`${tag}: data-blank-start on #workspace before/after Begin = ${blankBefore}/${s.blankStart}`);

      // The briefing opens only on choosing Scenario 1.
      await click('#start-guided');
      s = await inspect(3);
      paintingChecks(`${tag} page 3`, s, 3);
      check(`${tag} page 3: .plan3 present and the .ln arrow has height`, s.plan3 && s.lnHeight > 0, { plan3: s.plan3, ln: s.lnHeight });
      check(`${tag} page 3: Back and Begin offered, Begin has focus`, s.buttons.join() === 'Back,Begin Scenario 1' && s.activeIs === 'briefing', { buttons: s.buttons, active: s.activeIs });
      sharedFooterChecks(`${tag} page 3`, s, page0Button);
      stageChecks(`${tag} page 3`, s, width, height);
      fontChecks(`${tag} page 3`, s, 3);
      await shot(`intro-${tag}-page-3.png`);
      pagesChecked += 1;
      await escape();
      await waitFor("!document.getElementById('intro-screen').open && document.activeElement.id === 'start-guided'", 'briefing returns focus to menu');

      // Replay the opening by keyboard alone.
      await click('#start-replay-intro');
      s = await inspect(0);
      check(`${tag} replay: the introduction reopens on the opening title with Continue focused`,
        s.open && s.introActive === 'true' && s.visiblePages.join() === '0' && s.activeIs === 'next' && s.modalCount === 1, s);
      const keyed = [];
      for (let step = 0; step < 2; step++) {
        await enter();
        const k = await inspect(step + 1);
        keyed.push({ page: k.visiblePages.join(), active: k.activeIs });
      }
      check(`${tag} keyboard: Enter moves 0 -> 1 -> 2 with the primary button focused on each page`,
        JSON.stringify(keyed) === JSON.stringify([{ page: '1', active: 'next' }, { page: '2', active: 'begin' }]), keyed);
      await enter();
      await pause(400);
      s = await js(`(() => {
        const dialog = document.getElementById('intro-screen');
        const menu = document.getElementById('start-menu');
        return { open: dialog.open, introActive: dialog.dataset.introActive, introShown: dialog.dataset.introShown,
          startMenuOpen: Boolean(menu && !menu.hidden), focusInStartMenu: Boolean(menu && menu.contains(document.activeElement)) };
      })()`);
      check(`${tag} keyboard: Enter on Begin closes the replay and returns to the Starting Menu (introShown stays true)`,
        s.open === false && s.introActive === 'false' && s.introShown === 'true' && s.startMenuOpen && s.focusInStartMenu, s);
    }

    // ---- whole-run network and console hygiene ----
    const consoleErrors = [];
    const exceptions = [];
    const cspLogs = [];
    const notFound = [];
    const external = [];
    for (const { method, params } of cdp.events) {
      if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) consoleErrors.push(JSON.stringify(params.args.map((a) => a.value ?? a.description)));
      else if (method === 'Runtime.exceptionThrown') exceptions.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text);
      else if (method === 'Log.entryAdded') {
        if (/Content Security Policy/i.test(params.entry.text || '')) cspLogs.push(params.entry.text);
        if (params.entry.level === 'error') consoleErrors.push('log: ' + params.entry.text);
      } else if (method === 'Network.responseReceived' && params.response.status === 404) notFound.push(maskUrl(params.response.url));
      else if (method === 'Network.requestWillBeSent') {
        const url = params.request.url;
        if (!url.startsWith('data:') && !url.startsWith('about:') && new URL(url).origin !== origin) external.push(maskUrl(url));
      }
    }
    check('zero console errors', consoleErrors.length === 0, consoleErrors.map(maskUrl));
    check('zero Runtime.exceptionThrown', exceptions.length === 0, exceptions);
    check('zero CSP-violation log entries', cspLogs.length === 0, cspLogs.map(maskUrl));
    check('zero 404 responses', notFound.length === 0, notFound);
    check('zero requests outside the test server origin (data: ignored)', external.length === 0, external);
    check('four screens (opening title + three pages) were checked at each of two viewports', pagesChecked === 8, pagesChecked);

  } finally {
    if (cdp) cdp.close();
    if (browser) await stopProcess(browser, 'SIGTERM');
    if (server) {
      const exit = await stopProcess(server, 'SIGINT');
      check('server stopped cleanly on SIGINT', exit.code === 0, { exit, err: maskUrl(server.err).slice(0, 300) });
    }
    await rm(scratch, { recursive: true, force: true });
  }
}

let exitCode = 0;
try {
  await main();
  if (failures.length === 0) {
    console.log(`INTRO-THREE-PAGE PASS viewports=${VIEWPORTS.length} pages=4 checks=${checks}`);
  } else {
    console.log(`INTRO-THREE-PAGE FAIL failed=${failures.length} of ${checks}: ${failures.join(' | ')}`);
    exitCode = 1;
  }
} catch (error) {
  console.log('INTRO-THREE-PAGE ERROR ' + maskUrl(error && error.stack ? error.stack : error));
  exitCode = 1;
}
await new Promise((done) => process.stdout.write('', done));
process.exit(exitCode);
