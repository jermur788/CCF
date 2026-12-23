// Playtest Round 2, Phase 2: the one-time "Welcome to the Woodland Map" card before Stage 1 Step 1, on the real /multi page in
// headless native Chromium over CDP (no Playwright). Each viewport runs two fresh sitkap1-ui processes (own XDG_DATA_HOME,
// scratch fixture copy, OS-chosen port) and fresh browser profiles, through tests/tutorial-flow-fix/harness.mjs (imported,
// not modified).
//
//   3D route ("bridge"): the desktop app's message receiver (window.chrome.webview) is simulated and the opening walk is
//     played through the bridge API (three marks in Rack 1). The welcome must stay off screen during the walk and the loading
//     screen, appear on arrival with the 3D-walk wording, be reachable with Tab from the dock bar, start Step 1 of 12 with
//     Enter, and then Step 1's own behaviour must be unchanged (the walk's marks still complete Steps 2-4). A reload after the
//     button, and stored progress that is past the start even with the flag forced back in, never show it again.
//   No-3D route ("browser"): no desktop app, so the opening goes straight to the map. The welcome must not claim marks, must
//     show again after a reload before the button, start Step 1 with Space, stay gone after a reload, and come back once on
//     Restart Scenario 1.
//   Both: no clipping and no inner scrolling of the card, nothing else on top of its button, and zero console errors,
//     exceptions, CSP violations, 404s or 5xx.
//
// Usage (after the Release UI build, from the lab):
//   CHROMIUM=<chromium> DOTNET=<dotnet> node tests/map-welcome-intro/drive-map-welcome.mjs <evidence-dir> [WxH ...]
//   ... --mutant=broken   the page is served with the welcome never drawn (expected: FAIL)
//   ... --mutant=twice    the page is served with the button not clearing the stored flag (expected: FAIL)
// Mutants patch runner.js in flight (CDP Fetch) and run the no-3D route at 1280x720 only. Exit code 0 only when every check
// passes.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const { makeScratch, maskUrl, pause, until, withPage, withServer } = await import('../tutorial-flow-fix/harness.mjs');

const args = process.argv.slice(2);
const output = resolve(args.find((a) => !a.startsWith('--') && !/^\d+x\d+$/.test(a)) || '.');
const mutant = (args.find((a) => a.startsWith('--mutant=')) || '').slice('--mutant='.length) || null;
assert.ok([null, 'broken', 'twice'].includes(mutant), 'unknown mutant');
const sizes = args.filter((a) => /^\d+x\d+$/.test(a));
const viewports = (mutant ? ['1280x720'] : sizes.length ? sizes : ['1920x1080', '1280x720']).map((v) => v.split('x').map(Number));
const FORBIDDEN_PORTS = ['33767', '43649', '46593', '34567'];
const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const S = (value) => JSON.stringify(value);

// Expected copy (curriculum.js CHROME). Kept literal here so a wording change is a deliberate test change.
const TITLE = 'Welcome to the Woodland Map';
const WHAT = 'This is an overhead view of your whole woodland: both extraction racks, every tree crown and ';
const WHAT_3D = WHAT + 'the marks you made on your 3D walk.';
const WHAT_NONE = WHAT + 'any marks you add.';
const DO = 'Here you can check tree measurements and stand figures, plan thinning across a whole rack quickly, extend a treatment to other racks and advance the years to watch the woodland grow.';
const PAIR_DESKTOP = 'Use the map for the big picture and spacing. Take a 3D walk whenever you want to judge trunks and crowns at eye level.';
const PAIR_BROWSER = 'Use the map for the big picture and spacing. In the desktop app, a 3D walk lets you judge trunks and crowns at eye level.';

const lines = [];
const results = { task: 'Playtest Round 2 Phase 2 — Woodland Map welcome', mutant, startedUtc: new Date().toISOString(), runs: {} };
let run = null;
const log = (line) => { console.log(line); lines.push(maskUrl(line)); };
function check(ok, label, detail) {
  run.checks[ok ? 'pass' : 'fail'] += 1;
  if (!ok) run.failed.push(label);
  log(`${ok ? 'PASS' : 'FAIL'} [${run.tag}] ${label}${detail === undefined ? '' : ' | ' + S(detail).slice(0, 600)}`);
  return ok;
}

// Records, every 30 ms from the first parse, what covers the map and which tutorial card is visible:
// V loading screen, I introduction, W walk dialog, M welcome card visible, then the visible step card's id.
const TIMELINE = `(() => {
  window.__welcomeLog = [];
  const vis = (n) => Boolean(n && n.checkVisibility && n.checkVisibility());
  setInterval(() => {
    const veil = document.getElementById('opening-veil');
    const intro = document.getElementById('intro-screen');
    const walk = document.getElementById('walk-dialog');
    const step = document.querySelector('#learn-step [data-tutorial-step-id]');
    const entry = (veil && !veil.hidden ? 'V' : '-') + (intro && intro.open ? 'I' : '-') + (walk && walk.open ? 'W' : '-') +
      (vis(document.getElementById('tutorial-map-welcome')) ? 'M' : '-') + (vis(step) ? step.getAttribute('data-tutorial-step-id') : '');
    if (window.__welcomeLog[window.__welcomeLog.length - 1] !== entry) window.__welcomeLog.push(entry);
  }, 30);
})();`;
const WEBVIEW = `(() => { window.messages = []; (window.chrome ??= {}).webview = { postMessage: (value) => window.messages.push(value) }; })();`;

// The two mutants: exact source edits of runner.js, applied to the served module in flight.
const MUTATIONS = {
  broken: ['if (welcome) renderMapWelcome(lesson, welcome, st.view);', 'if (false) renderMapWelcome(lesson, welcome, st.view);'],
  twice: ['delete progress.mapWelcomePending;\n  ui.renderKey = null;\n  persist();',
    'delete progress.mapWelcomePending;\n  ui.renderKey = null;\n  save({ ...progress, mapWelcomePending: true });'],
};
let intercepting = false; // the in-flight patch loop runs only while its page is open
async function interceptRunner(cdp) {
  const [from, to] = MUTATIONS[mutant];
  intercepting = true;
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/multi/tutorial/runner.js*', requestStage: 'Response' }] });
  let seen = 0;
  (async function serve() {
    while (intercepting) {
      const events = cdp.events;
      for (; seen < events.length; seen++) {
        const event = events[seen];
        if (event.method !== 'Fetch.requestPaused') continue;
        const { requestId, responseStatusCode, responseHeaders } = event.params;
        try {
          const body = await cdp.send('Fetch.getResponseBody', { requestId });
          const text = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body;
          assert.equal(text.split(from).length, 2, 'mutation anchor found once');
          await cdp.send('Fetch.fulfillRequest', { requestId, responseCode: responseStatusCode, responseHeaders,
            body: Buffer.from(text.replace(from, to), 'utf8').toString('base64') });
          log(`INFO [${run.tag}] served runner.js with mutant "${mutant}"`);
        } catch (error) {
          log(`INFO [${run.tag}] mutant interception failed: ${error.message}`);
          await cdp.send('Fetch.continueRequest', { requestId }).catch(() => {});
        }
      }
      await pause(15);
    }
  })().catch(() => {});
}

function pageTools(p, baseUrl, url) {
  const { cdp, js, wait, click } = p;
  const key = async (name, code, vk, text) => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await pause(150);
  };
  const stored = () => js(`(() => { try { return JSON.parse(localStorage.getItem(${S(STORAGE_KEY)})); } catch { return null; } })()`);
  const welcomeVisible = () => js(`Boolean(document.getElementById('tutorial-map-welcome')?.checkVisibility())`);
  const stepId = () => js(`(() => { const n = document.querySelector('#learn-step [data-tutorial-step-id]'); return n && n.checkVisibility() ? n.getAttribute('data-tutorial-step-id') : null; })()`);
  const timeline = () => js('window.__welcomeLog.slice()');
  async function bridge(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  // The painted introduction (four pages) up to the Starting Menu.
  async function passIntro() {
    for (let n = 0; n <= 3; n++) {
      await wait(`Boolean(document.querySelector('[data-intro-page="${n}"]')?.checkVisibility())`, 'intro page ' + n, 60000);
      await click(`[data-intro-page="${n}"] ${n === 3 ? '[data-intro-begin]' : '[data-intro-next]'}`);
    }
    await wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu', 30000);
  }
  const veilDown = () => wait(`document.getElementById('opening-veil').hidden`, 'loading screen down', 90000);
  async function reloadAndResume() {
    await cdp.send('Page.reload', { ignoreCache: false });
    await pause(500);
    await passIntro();
    await click('#start-resume');
    await wait(`document.getElementById('start-menu').hidden`, 'Starting Menu closed', 15000);
    await veilDown();
    await pause(2500); // long enough for any late card swap
  }
  // Layout of the welcome card: inside the viewport and the dock, no inner scrolling, no clipped text, nothing over its button.
  const layout = () => js(`(() => {
    const dock = document.getElementById('tutorial-dock');
    const box = document.getElementById('learn-step');
    const card = document.getElementById('tutorial-map-welcome');
    const button = document.getElementById('tutorial-map-welcome-start');
    const d = dock.getBoundingClientRect();
    const r = button.getBoundingClientRect();
    const parts = [...card.querySelectorAll('h3, p, button')].map((n) => {
      const b = n.getBoundingClientRect();
      return { tag: n.localName, inDock: b.top >= d.top - 0.5 && b.bottom <= d.bottom + 0.5 && b.left >= d.left - 0.5 && b.right <= d.right + 0.5,
        clipped: n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1 };
    });
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return {
      dock: { top: Math.round(d.top), left: Math.round(d.left), width: Math.round(d.width), height: Math.round(d.height) },
      inViewport: d.top >= 0 && d.left >= 0 && d.bottom <= innerHeight && d.right <= innerWidth,
      boxOverflow: box.scrollHeight - box.clientHeight, dockOverflow: dock.scrollHeight - dock.clientHeight,
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
      parts, buttonOnTop: hit === button || button.contains(hit),
      collapsed: dock.getAttribute('data-collapsed'), active: dock.getAttribute('data-tutorial-active'),
    };
  })()`);
  const copy = () => js(`(() => {
    const card = document.getElementById('tutorial-map-welcome');
    return {
      title: card.querySelector('h3').textContent, notes: [...card.querySelectorAll('.tutorial-step-note')].map((n) => n.textContent),
      button: document.getElementById('tutorial-map-welcome-start').textContent,
      labelledBy: document.getElementById(card.getAttribute('aria-labelledby'))?.textContent || null,
      dockTitle: document.getElementById('tutorial-dock-title').textContent,
      prompt: document.getElementById('tutorial-prompt').hidden,
      stepCards: document.querySelectorAll('#learn-step [data-tutorial-step-id]').length,
      progressLine: document.querySelectorAll('#learn-step .tutorial-progress').length,
      eyebrow: document.querySelector('#learn-step .tutorial-lesson-name')?.textContent,
    };
  })()`);
  const step1Card = () => js(`(() => ({
    id: document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null,
    progress: document.querySelector('#learn-step .tutorial-progress')?.textContent || null,
    total: document.querySelector('#learn-step .tutorial-progress')?.getAttribute('data-step-total') || null,
    dockTitle: document.getElementById('tutorial-dock-title').textContent,
    welcome: Boolean(document.getElementById('tutorial-map-welcome')),
    focused: document.activeElement?.id || null,
  }))()`);
  return { key, stored, welcomeVisible, stepId, timeline, bridge, passIntro, veilDown, reloadAndResume, layout, copy, step1Card };
}

const stage1 = (progress) => progress?.lessons?.['01-reading-releasing'] || null;
// No visible welcome while the loading screen, introduction or walk dialog is up, and no visible step card before the welcome.
function timelineChecks(log, label, { untilPress = true } = {}) {
  const covered = log.filter((e) => e[3] === 'M' && /[VIW]/.test(e.slice(0, 3)));
  check(covered.length === 0, label + ': welcome never visible under the loading screen, introduction or walk', covered);
  if (untilPress) {
    const first = log.findIndex((e) => e[3] === 'M');
    const early = log.slice(0, first < 0 ? log.length : first).filter((e) => e.slice(4) !== '');
    check(first >= 0 && early.length === 0, label + ': no step card visible before the welcome', { first, early: early.slice(0, 6) });
  }
}
function layoutChecks(l, label) {
  check(l.active === 'true' && l.collapsed === 'false', label + ': dock open', l);
  check(l.inViewport, label + ': card fully inside the window', l.dock);
  check(l.boxOverflow <= 1 && l.dockOverflow <= 1, label + ': no inner scrolling', { box: l.boxOverflow, dock: l.dockOverflow });
  check(l.parts.every((p) => p.inDock && !p.clipped), label + ': no clipped text or button', l.parts);
  check(l.buttonOnTop, label + ': nothing covers the button');
  check(l.pageOverflow <= 0, label + ': no sideways page scroll', l.pageOverflow);
}

async function bridgeRoute(scratch, width, height, tag) {
  return withServer(scratch, tag, async (url) => {
    const baseUrl = url.replace(/multi$/, '');
    assert.ok(!FORBIDDEN_PORTS.includes(new URL(url).port));
    return withPage(scratch, width, height, tag, url, async (p) => {
      const t = pageTools(p, baseUrl, url);
      await t.passIntro();
      await p.click('#start-guided');
      await p.wait('window.messages.length === 1', 'desktop walk message', 60000);
      check(!(await t.welcomeVisible()), 'welcome not visible while the opening walk is open');
      await p.shot(join(output, tag + '-0-during-walk.png'));
      // The opening walk: R1-99 kept, its rival R1-93 marked, R1-122 protected.
      const { leaseId } = await t.bridge('lock', {});
      const snapshot = await t.bridge('rack-snapshot?rack=0');
      let fence = snapshot.fence;
      for (const [treeId, mark, rivalOf] of [['MA-A-0099', 'CropTree'], ['MA-A-0093', 'PendingFell', 'MA-A-0099'], ['MA-A-0122', 'HabitatTree']]) {
        const result = await t.bridge('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(), fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1);
        fence = result.fence;
      }
      await t.bridge('unlock', { leaseId });
      await p.wait(`!document.getElementById('walk-dialog').open`, 'walk dialog closed', 60000);
      await t.veilDown();
      await p.wait(`Boolean(document.getElementById('tutorial-map-welcome')?.checkVisibility())`, 'welcome on arrival', 20000);
      if (await p.js(`!document.getElementById('walk-banner').hidden`)) await p.click('#walk-dismiss');
      await pause(800);
      const c = await t.copy();
      check(c.title === TITLE && c.labelledBy === TITLE, 'title and accessible name', c.title);
      check(S(c.notes) === S([WHAT_3D, DO, PAIR_DESKTOP]), '3D-route copy (marks made on the walk)', c.notes);
      check(c.button === 'Start Step 1', 'button label', c.button);
      check(c.stepCards === 0 && c.progressLine === 0 && !/Step/.test(c.dockTitle) && c.dockTitle === 'Stage 1', 'no step card, no "Step n of 12" yet', c);
      check(c.prompt === true, 'floating step prompt hidden behind the welcome');
      layoutChecks(await t.layout(), 'welcome (3D)');
      await p.shot(join(output, tag + '-1-welcome.png'));
      const before = await t.stored();
      const entry = stage1(before);
      check(before?.mapWelcomePending === true && entry && entry.completedStepIds.length === 0 && entry.activeStepId === 'stand-metrics',
        'stored: flag set, Step 1 active, nothing completed behind the welcome', { flag: before?.mapWelcomePending, entry: entry && { done: entry.completedStepIds, active: entry.activeStepId } });
      check(Boolean(entry?.baselines?.['stand-metrics']?.sessionId), 'Step 1 baseline captured behind the welcome');
      // Keyboard, the same way as every tutorial card: F6 moves focus from the map into the tutorial card (main.js pane
      // switch; inside the workspace Tab steps trees by design), then Tab walks the card's own controls to the button.
      await p.js(`document.getElementById('view25d-host').focus()`);
      await t.key('F6', 'F6', 117);
      const path = [await p.js('document.activeElement?.id || document.activeElement?.localName')];
      for (let i = 0; i < 6 && path[path.length - 1] !== 'tutorial-map-welcome-start'; i++) {
        await t.key('Tab', 'Tab', 9);
        path.push(await p.js('document.activeElement?.id || document.activeElement?.localName'));
      }
      check(path[path.length - 1] === 'tutorial-map-welcome-start' && (await p.js(`document.getElementById('tutorial-dock').contains(document.activeElement)`)),
        'F6 then Tab reaches the welcome button inside the card', path);
      await t.key('Enter', 'Enter', 13, '\r');
      await p.wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === 'stand-metrics'`, 'Step 1 after Enter', 10000);
      await pause(600);
      const s1 = await t.step1Card();
      check(s1.progress === 'Step 1 of 12' && s1.total === '12' && !s1.welcome, 'Enter goes to Step 1 of 12', s1);
      check(s1.dockTitle === 'Stage 1 · Step 1 of 12', 'dock bar shows Step 1 of 12', s1.dockTitle);
      check(s1.focused === 'tutorial-continue', 'focus moves to Step 1\'s own button', s1.focused);
      check(!('mapWelcomePending' in (await t.stored())), 'stored flag cleared by the button');
      await p.shot(join(output, tag + '-2-step1.png'));
      timelineChecks(await t.timeline(), 'arrival (3D)');
      // Step 1 behaves as before: Continue, then the walk's Crop Tree, rival and Habitat Tree complete Steps 2-4 at once.
      await p.click('#tutorial-continue');
      await p.wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === 'rack1-framework'`, 'walk marks complete Steps 2-4', 30000);
      const after = stage1(await t.stored());
      check(['stand-metrics', 'crop', 'mark', 'habitat'].every((id) => after.completedStepIds.includes(id)), 'opening-walk marks still count (Steps 1-4 done)', after.completedStepIds);
      // Reload after the button: progress without the flag loads unchanged and never shows the welcome.
      await t.reloadAndResume();
      check(!(await t.welcomeVisible()) && (await t.stepId()) === 'rack1-framework', 'reload after the button: no welcome, same step', await t.stepId());
      // A player past the start with the flag forced back in is not sent back; the stale flag is dropped.
      await p.js(`(() => { const v = JSON.parse(localStorage.getItem(${S(STORAGE_KEY)})); v.mapWelcomePending = true; localStorage.setItem(${S(STORAGE_KEY)}, JSON.stringify(v)); })()`);
      await t.reloadAndResume();
      const forced = await t.stored();
      check(!(await t.welcomeVisible()) && (await t.stepId()) === 'rack1-framework' && !('mapWelcomePending' in forced),
        'mid-lesson progress with a stale flag: no welcome, flag dropped', { step: await t.stepId(), flag: forced.mapWelcomePending });
      timelineChecks(await t.timeline(), 'whole 3D run', { untilPress: false });
      const problems = p.problems();
      check(problems.length === 0, 'zero console errors, exceptions, CSP, 404 or 5xx (3D run)', problems);
    }, output, { webgl: true, beforeNavigate: async (cdp) => {
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: TIMELINE });
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: WEBVIEW });
    } });
  }, (ok, label, detail) => check(ok, label, detail));
}

async function browserRoute(scratch, width, height, tag) {
  return withServer(scratch, tag, async (url) => {
    assert.ok(!FORBIDDEN_PORTS.includes(new URL(url).port));
    return withPage(scratch, width, height, tag, url, async (p) => {
      const t = pageTools(p, url.replace(/multi$/, ''), url);
      await t.passIntro();
      await p.click('#start-guided');
      await t.veilDown();
      await p.wait(`Boolean(document.getElementById('tutorial-map-welcome')?.checkVisibility())`, 'welcome on arrival (no 3D)', 20000);
      await pause(800);
      const c = await t.copy();
      check(S(c.notes) === S([WHAT_NONE, DO, PAIR_BROWSER]), 'no-3D copy claims no marks and names the desktop app', c.notes);
      check(c.stepCards === 0 && c.dockTitle === 'Stage 1', 'no step card yet (no 3D)', c);
      layoutChecks(await t.layout(), 'welcome (no 3D)');
      await p.shot(join(output, tag + '-1-welcome.png'));
      timelineChecks(await t.timeline(), 'arrival (no 3D)');
      // Reload before the button: the welcome shows again and Step 1 is still untouched.
      await t.reloadAndResume();
      const again = await t.stored();
      check(await t.welcomeVisible(), 'reload before the button: welcome shows again');
      check(again?.mapWelcomePending === true && stage1(again).completedStepIds.length === 0 && (await t.stepId()) === null,
        'reload before the button: flag kept, nothing completed, no step card', { flag: again?.mapWelcomePending, done: stage1(again)?.completedStepIds });
      // Space on the focused button starts Step 1.
      await p.js(`document.getElementById('tutorial-map-welcome-start').focus()`);
      await t.key(' ', 'Space', 32, ' ');
      await p.wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === 'stand-metrics'`, 'Step 1 after Space', 10000);
      await pause(600);
      const s1 = await t.step1Card();
      check(s1.progress === 'Step 1 of 12' && !s1.welcome, 'Space goes to Step 1 of 12', s1);
      check(stage1(await t.stored()).completedStepIds.length === 0, 'Step 1 not completed by the welcome button');
      await p.shot(join(output, tag + '-2-step1.png'));
      // Reload after the button: Step 1 again, no welcome.
      await t.reloadAndResume();
      check(!(await t.welcomeVisible()) && (await t.stepId()) === 'stand-metrics', 'reload after the button: no welcome, Step 1 card', await t.stepId());
      // Restart Scenario 1 (needs a finished step to be offered): the welcome comes back exactly once.
      await p.click('#tutorial-continue');
      await p.wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === 'crop'`, 'Step 2', 15000);
      const mark = (await t.timeline()).length;
      await p.click('#menu-open');
      await p.click('#start-restart');
      await p.click('#app-confirm-do');
      await t.veilDown();
      await p.wait(`Boolean(document.getElementById('tutorial-map-welcome')?.checkVisibility())`, 'welcome after Restart', 30000);
      const restarted = await t.stored();
      check(restarted?.mapWelcomePending === true && stage1(restarted).completedStepIds.length === 0, 'Restart: fresh Stage 1 with the welcome armed');
      const sinceRestart = (await t.timeline()).slice(mark);
      const firstM = sinceRestart.findIndex((e) => e[3] === 'M');
      check(!sinceRestart.slice(0, firstM).some((e) => e.endsWith('stand-metrics')), 'Restart: Step 1 never shown before the welcome', sinceRestart.slice(0, 8));
      await p.shot(join(output, tag + '-3-restart-welcome.png'));
      await p.click('#tutorial-map-welcome-start');
      await p.wait(`document.querySelector('#learn-step .tutorial-progress')?.textContent === 'Step 1 of 12'`, 'Step 1 after Restart', 10000);
      await pause(1500);
      check(!(await t.welcomeVisible()), 'Restart: welcome shown once, then Step 1');
      timelineChecks(await t.timeline(), 'whole no-3D run', { untilPress: false });
      const problems = p.problems();
      check(problems.length === 0, 'zero console errors, exceptions, CSP, 404 or 5xx (no-3D run)', problems);
    }, output, { webgl: true, beforeNavigate: async (cdp) => {
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: TIMELINE });
      if (mutant) await interceptRunner(cdp);
    } });
  }, (ok, label, detail) => check(ok, label, detail));
}

await mkdir(output, { recursive: true });
const scratch = await makeScratch();
for (const [width, height] of viewports) {
  const routes = mutant ? [['browser', browserRoute]] : [['bridge', bridgeRoute], ['browser', browserRoute]];
  for (const [name, route] of routes) {
    const tag = (mutant ? 'mutant-' + mutant + '-' : '') + width + 'x' + height + '-' + name;
    run = results.runs[tag] = { tag, checks: { pass: 0, fail: 0 }, failed: [] };
    try {
      await route(scratch, width, height, tag);
    } catch (error) {
      check(false, 'run completed (' + maskUrl(error.message).slice(0, 300) + ')');
    } finally {
      intercepting = false;
    }
  }
}
const totals = Object.values(results.runs).reduce((sum, r) => ({ pass: sum.pass + r.checks.pass, fail: sum.fail + r.checks.fail }), { pass: 0, fail: 0 });
results.totals = totals;
results.finishedUtc = new Date().toISOString();
const name = mutant ? 'mutant-' + mutant : 'results';
await writeFile(join(output, name + '.json'), JSON.stringify(results, null, 2) + '\n');
await writeFile(join(output, name + '.log'), lines.join('\n') + '\n');
log(`TOTAL ${mutant ? '(mutant ' + mutant + ') ' : ''}pass=${totals.pass} fail=${totals.fail}`);
process.exitCode = totals.fail === 0 ? 0 : 1;
