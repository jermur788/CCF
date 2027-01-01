// Scenario 1 map entry after a walk or directly on the Stand Map. Native headless Chromium and disposable servers.
// Browser starts on look-around. A returned walk skips that visit, and the next card depends on the real marks.
// Reload, keyboard activation, stale progress, Restart and refused Restart are covered separately.
// node tests/map-welcome-intro/drive-map-welcome.mjs <evidence-dir> [WxH ...] [--only=bridge|browser|refuse]
// --mutant=broken hides the first action. --mutant=twice inserts the obsolete welcome on reload. Both should fail.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const { makeScratch, maskUrl, pause, withPage, withServer } = await import('../tutorial-flow-fix/harness.mjs');

const args = process.argv.slice(2);
const output = resolve(args.find((a) => !a.startsWith('--') && !/^\d+x\d+$/.test(a)) || '.');
const mutant = (args.find((a) => a.startsWith('--mutant=')) || '').slice('--mutant='.length) || null;
assert.ok([null, 'broken', 'twice'].includes(mutant), 'unknown mutant');
const only = (args.find((a) => a.startsWith('--only=')) || '').slice('--only='.length) || null; // one route, for a quick re-run
const sizes = args.filter((a) => /^\d+x\d+$/.test(a));
const viewports = (mutant ? ['1280x720'] : sizes.length ? sizes : ['1920x1080', '1280x720']).map((v) => v.split('x').map(Number));
const FORBIDDEN_PORTS = ['33767', '43649', '46593', '34567'];
const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const S = (value) => JSON.stringify(value);

const lines = [];
const results = { task: 'Scenario 1 direct map entry', mutant, startedUtc: new Date().toISOString(), runs: {} };
let run = null;
const log = (line) => { console.log(line); lines.push(maskUrl(line)); };
function check(ok, label, detail) {
  run.checks[ok ? 'pass' : 'fail'] += 1;
  if (!ok) run.failed.push(label);
  log(`${ok ? 'PASS' : 'FAIL'} [${run.tag}] ${label}${detail === undefined ? '' : ' | ' + S(detail).slice(0, 600)}`);
  return ok;
}

// Record even a short-lived welcome between the briefing, walk, loading screen and first task.
const TIMELINE = `(() => {
  window.__welcomeLog = [];
  const observer = new MutationObserver(() => {
    const step = document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId;
    const entry = document.querySelector('#tutorial-map-welcome') ? 'welcome' : step;
    if (entry && window.__welcomeLog.at(-1) !== entry) window.__welcomeLog.push(entry);
  });
  observer.observe(document, { childList: true, subtree: true });
})();`;
const WEBVIEW = `(() => { window.messages = []; (window.chrome ??= {}).webview = { postMessage: (value) => window.messages.push(value) }; })();`;

function pageTools(p, baseUrl, url) {
  const { cdp, js, wait, click } = p;
  let welcomes = 0;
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
  // The painted introduction (pages 0 to 2) up to the Starting Menu. Page 3 is the Scenario 1 briefing (playtest R3).
  async function passIntro() {
    for (let n = 0; n <= 2; n++) {
      await wait(`Boolean(document.querySelector('[data-intro-page="${n}"]')?.checkVisibility())`, 'intro page ' + n, 60000);
      await click(`[data-intro-page="${n}"] :is([data-intro-next],[data-intro-begin])`);
    }
    await wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu', 30000);
    await veilDown(); // the loading screen can still cover the menu when the pages are clicked through quickly
  }
  // Playtest R3: a fresh Start or a Restart opens the briefing first; its Begin starts Scenario 1.
  async function beginFromBriefing() {
    await wait(`Boolean(document.querySelector('[data-intro-page="3"]')?.checkVisibility())`, 'Scenario 1 briefing', 15000);
    await click('[data-briefing-begin]');
  }
  const veilDown = () => wait(`document.getElementById('opening-veil').hidden`, 'loading screen down', 90000);
  async function reloadAndResume() {
    welcomes = 0;
    await cdp.send('Page.reload', { ignoreCache: false });
    await pause(500);
    await passIntro();
    await click('#start-resume');
    await wait(`document.getElementById('start-menu').hidden`, 'Starting Menu closed', 15000);
    await veilDown();
    await pause(2500); // long enough for any late card swap
  }
  // Check visible content and the actual action for this step.
  const layout = () => js(`(() => {
    const dock = document.getElementById('tutorial-dock');
    const box = document.getElementById('learn-step');
    const card = box.querySelector('[data-tutorial-step-id]');
    const button = card.querySelector('#tutorial-continue');
    const d = dock.getBoundingClientRect();
    const r = button.getBoundingClientRect();
    const parts = [...card.querySelectorAll('h3, p, button')].filter(n => n.checkVisibility()).map((n) => {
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
  async function welcome() {
    await veilDown();
    const card = await js(`(() => {
      const dialog = document.querySelector('#tutorial-map-welcome[open]');
      if (!dialog) return null;
      const r = dialog.getBoundingClientRect();
      return { title: dialog.querySelector('h2').innerText, body: dialog.querySelector('p').innerText,
        focused: dialog.querySelector('button:focus')?.innerText,
        centred: Math.abs(r.left + r.right - innerWidth) <= 2 && Math.abs(r.top + r.bottom - innerHeight) <= 2,
        fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
    })()`);
    assert.deepEqual(card, { title: 'Welcome to the Stand Map.',
      body: 'Here you can get an overview of the whole property as well as manage the individual racks.',
      focused: 'Continue', centred: true, fits: true });
    check(!await stepId(), 'the welcome comes before the next task');
    welcomes++;
  }
  async function continueWelcome() {
    await welcome();
    await key('Enter', 'Enter', 13, '\r');
    check(await js("document.querySelector('#tutorial-dock').contains(document.activeElement)"), 'Enter returns focus to the lesson');
  }
  async function expectCard(id) {
    await veilDown();
    await wait(`document.querySelector('#learn-step [data-tutorial-step-id="${id}"]')?.checkVisibility()`, id, 30000);
    const progress = stage1(await stored());
    check(progress.activeStepId === id && await stepId() === id, 'visible and saved step agree on ' + id, progress.activeStepId);
    const history = await timeline();
    check(!await welcomeVisible() && history.filter(item => item === 'welcome').length === welcomes, 'no repeat welcome before ' + id, history);
    check(await js("document.querySelector('#learn-step').innerText.includes('Welcome to the Stand Map.')") === (id === 'look-around'),
      'only the direct map route has a greeting on its first task');
    if (id === 'crop') check(await js("!document.querySelector('#learn-step .tutorial-why')"), 'no empty Why control on Find R1-99');
    check(await js("document.querySelectorAll('#learn-step [data-tutorial-step-id]').length === 1 && !document.querySelector('[data-tutorial-check-marks]')"),
      'one task and no duplicate mark check');
  }
  return { key, stored, welcomeVisible, welcome, continueWelcome, stepId, bridge, passIntro, beginFromBriefing, expectCard, veilDown, reloadAndResume, layout };
}

const stage1 = progress => progress?.lessons?.['01-reading-releasing'];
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
      await t.beginFromBriefing();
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
      await t.continueWelcome();
      await t.expectCard('solo-one');
      const done = stage1(await t.stored()).completedStepIds;
      check(['look-around', 'crop', 'mark', 'habitat'].every(id => done.includes(id)) && !done.includes('solo-one'),
        'the walk completes the visit and the three guided choices only', done);
      check(await p.js("import('./multi/store.js').then(({state}) => state.view.areas[0].cropTreeIds.includes('MA-A-0099') && state.view.areas[0].habitatTreeIds.includes('MA-A-0122') && state.view.pending.some(o => o.treeId === 'MA-A-0093'))"),
        'the actual returned marks are present');
      await p.shot(join(output, tag + '-1-practice.png'));
      await p.js(`(() => { const v = JSON.parse(localStorage.getItem(${S(STORAGE_KEY)})); v.mapWelcomePending = true; localStorage.setItem(${S(STORAGE_KEY)}, JSON.stringify(v)); })()`);
      await t.reloadAndResume();
      await t.expectCard('solo-one');
      check(!('mapWelcomePending' in await t.stored()), 'reload discards a stale welcome flag without losing practice progress');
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
      await t.beginFromBriefing();
      await t.veilDown();
      await t.expectCard('look-around');
      const first = await p.js(`({ text: document.querySelector('#learn-step').innerText,
        step: document.querySelector('.tutorial-progress').dataset.stepIndex,
        total: document.querySelector('.tutorial-progress').dataset.stepTotal })`);
      check(first.step === '1' && first.total === '15' && /Overhead/.test(first.text) && first.text.includes('Click a tree to see its details in the Tree panel.'),
        'the first of 15 tasks explains the available map controls', first);
      check(await p.js("!document.getElementById('walk-dialog').open && document.getElementById('tutorial-continue').checkVisibility() && !document.getElementById('tutorial-continue').disabled"),
        'browser route has an enabled map action without a walk');
      if (mutant === 'broken') await p.js("document.getElementById('tutorial-continue').hidden = true");
      layoutChecks(await t.layout(), 'opening map task');
      await p.shot(join(output, tag + '-1-look-around.png'));
      await t.reloadAndResume();
      if (mutant === 'twice') await p.js("document.body.append(Object.assign(document.createElement('button'), { id: 'tutorial-map-welcome' }))");
      await t.expectCard('look-around');
      check(stage1(await t.stored()).completedStepIds.length === 0, 'reload leaves the first task unfinished');
      await p.js("document.getElementById('tutorial-continue').focus()");
      await t.key(' ', 'Space', 32, ' ');
      await t.expectCard('crop');
      check(stage1(await t.stored()).completedStepIds.join() === 'look-around', 'Space completes just the map visit');
      await p.shot(join(output, tag + '-2-crop.png'));
      await t.reloadAndResume();
      await t.expectCard('crop');
      await p.click('#menu-open');
      await p.click('#start-restart');
      await p.click('#app-confirm-do');
      await t.beginFromBriefing();
      await t.expectCard('look-around');
      check(!stage1(await t.stored()).completedStepIds.length, 'Restart returns to an uncompleted map visit');
      await p.shot(join(output, tag + '-3-restart.png'));
      const problems = p.problems();
      check(problems.length === 0, 'zero console errors, exceptions, CSP, 404 or 5xx (no-3D run)', problems);
    }, output, { webgl: true, beforeNavigate: async (cdp) => {
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: TIMELINE });

    } });
  }, (ok, label, detail) => check(ok, label, detail));
}

// Repair round (B-1, N-1, N-2). Only woodland/new is touched, and only while window.__new is set: 'slow' delays the real request,
// '500' / 'budget' / 'transport' answer in the page without reaching the server. window.__newLog records each create.
const NEW_WOODLAND = `(() => { const real = window.fetch; window.__newLog = []; window.fetch = async (u, o) => {
  if (!String(u).includes('api/multi/woodland/new')) return real(u, o);
  const mode = window.__new || 'real';
  try {
    if (mode === 'transport') throw new TypeError('Failed to fetch');
    if (mode === '500') return new Response(JSON.stringify({ error: { code: 'ServerError', message: 'test' } }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    if (mode === 'budget') return new Response(JSON.stringify({ code: 'MultiViewPayloadBudgetExceeded' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    if (mode === 'slow') await new Promise((done) => setTimeout(done, 3000));
    const response = await real(u, o);
    window.__newLog.push(mode + ':' + response.status);
    return response;
  } catch (error) { window.__newLog.push(mode + ':error'); throw error; }
  finally { if (mode !== 'slow' && mode !== 'real') window.__newLog.push(mode + ':answered'); } }; })();`;
const REFUSED_409 = /^log: Failed to load resource: the server responded with a status of 409/;

async function refuseRoute(scratch, width, height, tag) {
  return withServer(scratch, tag, async (url) => {
    const baseUrl = url.replace(/multi$/, '');
    assert.ok(!FORBIDDEN_PORTS.includes(new URL(url).port));
    return withPage(scratch, width, height, tag, url, async (p) => {
      const t = pageTools(p, baseUrl, url);
      const seen = async (expr, ms) => { try { await p.wait(expr, expr, ms); return true; } catch { return false; } };
      const USABLE = `document.querySelector('#learn-step [data-tutorial-step-id="mark"]')?.checkVisibility() &&
        !document.querySelector('#tutorial-map-welcome') && !document.querySelector('#woodland-dialog').open`;
      const mark = async (treeId) => {
        await p.js(`window.__cmd.sendCropMark(window.__store.state.areaId, ${S(treeId)}, true, false).then(() => 1)`);
        await p.idle(); await pause(700);
      };
      const walkBackEmpty = async () => {
        const { leaseId } = await t.bridge('lock', {});
        await t.bridge('rack-snapshot?rack=0');
        await t.bridge('unlock', { leaseId });
        await p.wait(`!document.getElementById('walk-dialog').open`, 'walk dialog closed', 60000);
        await t.veilDown();
      };
      const restart = async () => { await p.click('#menu-open'); await pause(200); await p.click('#start-restart'); await p.click('#app-confirm-do'); await t.beginFromBriefing(); };
      const creates = () => p.js('window.__newLog.length');

      await t.passIntro();
      await p.js(`(async () => { window.__store = await import('./multi/store.js'); window.__cmd = await import('./multi/commands.js'); return 1; })()`);
      await p.click('#start-guided');
      await t.beginFromBriefing();
      await p.wait('window.messages.length === 1', 'desktop walk message', 60000);
      await walkBackEmpty();
      await t.continueWelcome();
      await t.expectCard('crop');
      check(stage1(await t.stored()).completedStepIds.join() === 'look-around', 'an empty walk completes only the visit');
      if (await p.js(`!document.getElementById('walk-banner').hidden`)) await p.click('#walk-dismiss');
      await mark('MA-A-0099');
      await t.expectCard('mark');
      check(await p.js("window.__store.state.view.areas[0].cropTreeIds.includes('MA-A-0099')"), 'the map choice counts after the empty walk');
      await p.js("document.getElementById('woodland-dialog').showModal()");
      await p.js('window.__store.hooks.renderAll()');
      await p.click('#woodland-cancel');
      check(await seen(USABLE, 15000), 'the rival task remains after closing New Woodland');

      // B-1: Restart refused by the real server. Another tab changes the woodland, so this page's fence is out of date.
      const outside = await p.js(`import('./multi/api.js').then((a) => fetch('api/multi/crop/mark', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence: a.currentFence(), areaId: window.__store.state.areaId, treeId: 'MA-A-0101' }) })).then((r) => r.status)`);
      check(outside === 200, 'outside change accepted', outside);
      let n = await creates();
      await restart();
      await p.wait(`window.__newLog.length > ${n}`, 'Restart create answered', 30000);
      await p.idle(); await t.veilDown();
      const refusedStatus = (await p.js('window.__newLog.slice(-1)[0]'));
      check(refusedStatus === 'real:409', 'Restart refused by the real server (409)', refusedStatus);
      check(await seen(USABLE, 10000), 'a refused Restart leaves the rival task available', await t.stepId());
      check(stage1(await t.stored()).activeStepId === 'mark', 'the refusal preserves course progress');
      await p.shot(join(output, tag + '-1-refused-409.png'));
      // The same with replies made in the page: server error, view too large, lost connection.
      for (const mode of ['500', 'budget', 'transport']) {
        await p.js(`window.__new = ${S(mode)}`);
        n = await creates();
        await restart();
        await p.wait(`window.__newLog.length > ${n}`, mode + ' create answered', 30000);
        await p.idle(); await t.veilDown();
        check(await seen(USABLE, 10000), 'Restart create ' + mode + ' leaves the rival task available', await t.stepId());
        await p.shot(join(output, tag + '-2-failed-' + mode + '.png'));
      }

      await p.js("window.__new = 'slow'");
      await restart();
      await p.wait('window.messages.length === 2', 'Restart walk message', 60000);
      check(!await t.welcomeVisible(), 'no welcome during the restarted walk');
      await walkBackEmpty();
      await t.welcome();
      check(stage1(await t.stored()).activeStepId === 'crop', 'the walk is saved before dismissing the greeting');
      await t.reloadAndResume();
      await t.expectCard('crop');
      check(stage1(await t.stored()).completedStepIds.join() === 'look-around' &&
        await p.js("import('./multi/store.js').then(({ state }) => state.view.areas[0].cropTreeIds.length === 0)"), 'successful Restart clears the old mark and starts a fresh course');
      await p.shot(join(output, tag + '-3-restart.png'));
      const problems = p.problems();
      const provoked = problems.filter((x) => REFUSED_409.test(x));
      check(provoked.length === 1 && problems.length === 1, 'zero page problems except the one 409 provoked on purpose', problems);
    }, output, { webgl: true, beforeNavigate: async (cdp) => {
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: TIMELINE });
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: WEBVIEW });
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: NEW_WOODLAND });
    } });
  }, (ok, label, detail) => check(ok, label, detail));
}

await mkdir(output, { recursive: true });
const scratch = await makeScratch();
for (const [width, height] of viewports) {
  const routes = mutant ? [['browser', browserRoute]] : [['bridge', bridgeRoute], ['browser', browserRoute], ['refuse', refuseRoute]].filter(([name]) => !only || name === only);
  assert.ok(routes.length, 'unknown route');
  for (const [name, route] of routes) {
    const tag = (mutant ? 'mutant-' + mutant + '-' : '') + width + 'x' + height + '-' + name;
    run = results.runs[tag] = { tag, checks: { pass: 0, fail: 0 }, failed: [] };
    try {
      await route(scratch, width, height, tag);
    } catch (error) {
      check(false, 'run completed (' + maskUrl(error.message).slice(0, 300) + ')');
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
