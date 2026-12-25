// Playtest R3 (2026-12-23) browser drive: native Chromium over CDP (tests/tutorial-flow-fix/harness.mjs), one fresh
// sitkap1-ui process on an ephemeral loopback port per viewport, zero Unity launches. The desktop host is a stub
// (window.chrome.webview.postMessage only records), and the 3D side is played by this script through the real bridge HTTP
// API (lock, rack-snapshot, proposals, unlock), exactly as the Unity client calls it.
//
// Proves: the Scenario 1 briefing shows only after Start Scenario 1 (never before, never on a reload, and again after
// Restart); the loading and 3D transition screens carry the Morozov quote on a first launch (localStorage flag); the walk
// registration carries preferences.autoSwitchToFellAfterCropMark (on and off) while the desktop message keeps its shape;
// the return toast fades by itself without blocking clicks; "Check my marks" pins the returned marks, zooms the map to
// them and says what it checked before the step can move on; the Overhead beat card renders.
//
// Run from Tools/MultiRackSitkaP1Lab after a Release build of src/Ui:
//   NODE_OPTIONS=--no-warnings node tests/playtest-r3-20261223/drive.mjs [out-dir] [--no-shots] [--only=1920|1280]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { lab, makeScratch, pause, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';

const args = process.argv.slice(2);
const shotsOn = !args.includes('--no-shots');
const only = args.find(a => a.startsWith('--only='))?.slice(7);
const scratch = await makeScratch();
const out = args.find(a => !a.startsWith('--')) || join(scratch, 'out');
const shotsDir = join(lab, '../../Docs/Handoffs/MultiRack-Simulation-20261223/playtest-r3-2d-ui-quotes/screenshots');
await mkdir(out, { recursive: true });
if (shotsOn) await mkdir(shotsDir, { recursive: true });

const MOROZOV = 'It is the creative task of a silviculturist to figure out how to turn the laws of forest life into the principles of forest management.';
const results = [];
function ok(pass, label, detail) {
  results.push({ pass: Boolean(pass), label });
  console.log((pass ? 'PASS ' : 'FAIL ') + label + (pass || detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 400)));
}

// Recorded from the first script on the page: desktop messages, walk registrations and, on every frame, what is on screen.
const INIT = `
  window.__messages = []; window.__regs = []; window.__frames = []; window.__toast = []; window.__announced = [];
  document.addEventListener('DOMContentLoaded', () => {
    const region = document.getElementById('announce');
    if (region) new MutationObserver(() => { if (region.textContent) window.__announced.push(region.textContent); })
      .observe(region, { childList: true, characterData: true, subtree: true });
  });
  window.chrome = window.chrome || {};
  window.chrome.webview = { postMessage: (value) => window.__messages.push(JSON.parse(JSON.stringify(value))),
    addEventListener() {}, removeEventListener() {} };
  const realFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      const url = String(input && input.url || input);
      if (/unity-bridge\\/walk$/.test(url) && init && init.body) window.__regs.push(JSON.parse(init.body));
    } catch {}
    return realFetch.apply(this, arguments);
  };
  const shown = (node) => Boolean(node && !node.hidden && node.checkVisibility && node.checkVisibility({ visibilityProperty: true }));
  const tick = () => {
    const dialog = document.getElementById('intro-screen');
    const briefing = dialog && dialog.open ? dialog.querySelector('[data-intro-page="3"]') : null;
    const toast = document.getElementById('walk-toast');
    const frame = JSON.stringify([shown(briefing), shown(document.getElementById('opening-veil')), window.__regs.length,
      document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId || null]);
    const last = window.__frames[window.__frames.length - 1];
    if (!last || last.f !== frame) window.__frames.push({ t: Math.round(performance.now()), f: frame });
    const t = (shown(toast) ? 'shown' : 'gone') + (shown(document.getElementById('opening-veil')) ? '+veil' : '');
    const lastToast = window.__toast[window.__toast.length - 1];
    if (!lastToast || lastToast.s !== t) window.__toast.push({ t: Math.round(performance.now()), s: t, text: toast ? toast.textContent : '' });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
`;

async function runViewport(width, height) {
  const tag = 'r3-' + width;
  await withServer(scratch, tag, async (url) => {
    const base = url.replace(/multi$/, '');
    const origin = new URL(url).origin;
    async function api(path, body) {
      const response = await fetch(new URL(path, base + 'api/unity-bridge/'), body === undefined ? {} : {
        method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      assert.equal(response.status, 200, path + ' ' + JSON.stringify(data.error || data).slice(0, 200));
      return data;
    }
    await withPage(scratch, width, height, tag, url, async (p) => {
      const shot = (name) => shotsOn ? p.shot(join(shotsDir, name + '-' + width + 'x' + height + '.png')) : null;
      const frames = () => p.js('window.__frames.map(f => [f.t, ...JSON.parse(f.f)])');
      const visible = (sel) => p.js(`(() => { const n = document.querySelector(${JSON.stringify(sel)}); return Boolean(n && !n.hidden && n.checkVisibility({ visibilityProperty: true })); })()`);
      const stepId = () => p.js("document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId || null");
      const quoteBlocks = () => p.js("[...document.querySelectorAll('[data-forestry-quote]')].filter(b => !b.hidden && b.checkVisibility()).map(b => ({ text: b.querySelector('[data-quote-text]').textContent, by: b.querySelector('[data-quote-attribution]').textContent, rect: b.getBoundingClientRect().toJSON() }))");
      const overlaps = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const rectOf = (sel) => p.js(`(() => { const n = document.querySelector(${JSON.stringify(sel)}); if (!n || !n.checkVisibility()) return null; return n.getBoundingClientRect().toJSON(); })()`);

      // ---- 1. First launch: loading screen with the Morozov quote --------------------------------------------------------
      await p.wait("document.querySelector('#intro-screen')?.open && document.querySelector('[data-intro-art=\"0\"]')?.src", 'intro page 0', 30000);
      await pause(900);
      const startupQuotes = await quoteBlocks();
      ok(startupQuotes.length >= 1 && startupQuotes.every(q => q.text === MOROZOV && q.by === 'G. F. Morozov'), width + ' first launch shows the Morozov quote on the loading screen', startupQuotes);
      const memory = await p.js("JSON.parse(localStorage.getItem('ccf.multi.forestry-quotes.v1') || 'null')");
      ok(memory && memory.firstShown === true && memory.last === MOROZOV, width + ' the first-launch flag is stored', memory);
      const page0Quote = startupQuotes.at(-1)?.rect;
      const clash = [];
      for (const sel of ['#intro-screen [data-intro-page="0"] .title0', '#intro-progress', '#intro-screen [data-intro-page="0"] [data-intro-next]', '#walk-dialog']) {
        const r = await rectOf(sel);
        if (overlaps(page0Quote, r)) clash.push(sel);
      }
      ok(page0Quote && page0Quote.right <= width && page0Quote.bottom <= height && !clash.length, width + ' the quote overlaps no title, progress bar or button', { page0Quote, clash });
      await p.wait("document.getElementById('intro-progress-label')?.textContent === 'Ready'", 'loading finished', 60000).catch(() => {});
      await shot('01-loading-quote');

      // ---- 2. Through the opening: no briefing before the Starting Menu ----------------------------------------------------
      for (let i = 0; i < 4 && await p.js("document.querySelector('#intro-screen').open"); i++) {
        await p.click('#intro-screen [data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])');
        await pause(250);
      }
      await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu');
      const beforeStart = await frames();
      ok(!beforeStart.some(f => f[1]), width + ' the briefing never shows before Start Scenario 1', beforeStart.filter(f => f[1]));
      ok((await p.js('window.__regs.length')) === 0 && !(await stepId()), width + ' no walk and no tutorial card before Start');

      // ---- 3. Settings: the auto-Fell toggle ----------------------------------------------------------------------------
      await p.click('#start-settings');
      await p.wait("!document.getElementById('start-menu-settings').hidden", 'settings page');
      const setting = await p.js(`(() => { const box = document.getElementById('auto-fell-toggle'); const label = box.closest('label');
        return { checked: box.checked, type: box.type, role: box.getAttribute('role'), label: label.textContent.trim(),
          note: document.getElementById(box.getAttribute('aria-describedby')).textContent.trim() }; })()`);
      ok(setting.checked === true && setting.type === 'checkbox' && setting.role === 'switch', width + ' auto-Fell setting defaults ON as a switch', setting);
      ok(setting.label === 'Auto-switch to Fell after marking a Crop Tree', width + ' setting label is exact', setting.label);
      ok(setting.note === 'Automatically switches your 3D spray canister to Fell (Orange) after marking a Crop Tree so you can release its rivals right away.', width + ' setting helper is exact', setting.note);
      await p.js("document.getElementById('auto-fell-toggle').scrollIntoView({ block: 'center' })");
      await shot('03-settings-toggle');
      // Keyboard: focus the switch and press Space twice (off, then back on); the stored value follows.
      await p.js("document.getElementById('auto-fell-toggle').focus()");
      const key = async (k, code) => { await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k === ' ' ? ' ' : undefined }); await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code }); await pause(120); };
      await key(' ', 'Space');
      const offByKey = await p.js("[document.getElementById('auto-fell-toggle').checked, localStorage.getItem('ccf-auto-fell-after-crop')]");
      await key(' ', 'Space');
      const onByKey = await p.js("[document.getElementById('auto-fell-toggle').checked, localStorage.getItem('ccf-auto-fell-after-crop')]");
      ok(offByKey[0] === false && offByKey[1] === 'off' && onByKey[0] === true && onByKey[1] === 'on', width + ' the switch works from the keyboard and is stored', { offByKey, onByKey });
      await p.click('#start-settings-back');

      // ---- 4. Start Scenario 1 -> briefing -> Begin -> 3D transition screen with the quote ---------------------------------
      await p.js('window.__frames = []');
      await p.click('#start-guided');
      await p.wait("document.querySelector('#intro-screen').open && !document.querySelector('[data-intro-page=\"3\"]').hidden", 'briefing after Start', 10000);
      const briefing = await p.js(`({ label: document.getElementById('intro-screen').getAttribute('aria-label'), text: document.querySelector('[data-intro-page="3"]').innerText.slice(0, 200),
        focus: document.activeElement?.hasAttribute('data-briefing-begin'), regs: window.__regs.length, veil: !document.getElementById('opening-veil').hidden })`);
      ok(briefing.label === 'Scenario 1 briefing' && briefing.focus && briefing.regs === 0 && !briefing.veil, width + ' the briefing shows after Start, before any walk or loading screen', briefing);
      await shot('02-briefing-after-start');
      // Back leaves the Starting Menu as it was, with no walk.
      await p.click('[data-briefing-back]');
      await p.wait("!document.querySelector('#intro-screen').open && !document.getElementById('start-menu').hidden", 'Back to the menu');
      ok((await p.js('window.__regs.length')) === 0, width + ' briefing Back returns to the Starting Menu without starting');
      await p.click('#start-guided');
      await p.wait("!document.querySelector('[data-intro-page=\"3\"]').hidden", 'briefing again');
      await p.click('[data-briefing-begin]');
      await p.wait('window.__messages.length === 1 && window.__regs.length === 1', 'pocket walk registered', 30000);
      const order = await frames();
      const firstBrief = order.findIndex(f => f[1]);
      const firstReg = order.findIndex(f => f[3] > 0);
      ok(firstBrief >= 0 && firstReg > firstBrief && !order.slice(0, firstBrief).some(f => f[4]), width + ' order: Start -> briefing -> walk; no tutorial card first', order.slice(0, 12));
      const reg = await p.js('window.__regs[0]');
      const message = await p.js('window.__messages[0]');
      ok(reg.preferences && reg.preferences.autoSwitchToFellAfterCropMark === true, width + ' walk registration carries autoSwitchToFellAfterCropMark: true', reg);
      ok(JSON.stringify(Object.keys(message)) === JSON.stringify(['type', 'bridgeUrl', 'rackIndex', 'observeOnly', 'walkKind', 'tutorialStage']) && !JSON.stringify(message).includes('autoSwitch'),
        width + ' the ccf-walk-rack-3d desktop message keeps its shape', message);
      const status = await api('status');
      ok(status.walkPreferences === true, width + ' bridge status announces walkPreferences', status.walkPreferences);
      await p.wait("!document.getElementById('opening-veil').hidden", 'transition screen');
      await pause(600);
      const veilQuotes = await quoteBlocks();
      const walkDialog = await rectOf('#walk-dialog');
      const veilTitle = await rectOf('#opening-veil .title-load');
      ok(veilQuotes.length === 1 && veilQuotes[0].text === MOROZOV && !overlaps(veilQuotes[0].rect, walkDialog) && !overlaps(veilQuotes[0].rect, veilTitle),
        width + ' the 3D transition screen shows the quote clear of the walk dialog and title', { veilQuotes, walkDialog, veilTitle });
      await shot('04-transition-3d-quote');

      // ---- 5. The 3D side: lock, read, mark, unlock (the Unity client's calls) --------------------------------------------
      const { leaseId } = await api('lock', {});
      const snapshot = await api('rack-snapshot?rack=0');
      ok(snapshot.walk && snapshot.walk.preferences && snapshot.walk.preferences.autoSwitchToFellAfterCropMark === true, width + ' rack-snapshot walk.preferences carries the setting', snapshot.walk);
      let fence = snapshot.fence;
      for (const [treeId, mark, rivalOf] of [['MA-A-0099', 'CropTree'], ['MA-A-0093', 'PendingFell', 'MA-A-0099'], ['MA-A-0122', 'HabitatTree']]) {
        const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(), fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1, JSON.stringify(result.results));
        fence = result.fence;
      }
      await api('unlock', { leaseId });
      await p.wait("!document.getElementById('walk-toast').hidden", 'return toast', 20000);
      const toastAt = Date.now();
      const toast = await p.js(`(() => { const t = document.getElementById('walk-toast'); const r = t.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { text: t.textContent, pe: getComputedStyle(t).pointerEvents, hitIsToast: t.contains(hit), focusInToast: t.contains(document.activeElement),
          veil: !document.getElementById('opening-veil').hidden, banner: !document.getElementById('walk-banner').hidden,
          live: document.getElementById('walk-toast-live')?.textContent || '', liveRole: document.getElementById('walk-toast-live')?.getAttribute('aria-live') }; })()`);
      ok(toast.text === '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.', width + ' toast says how many draft marks arrived', toast.text);
      ok(toast.pe === 'none' && !toast.hitIsToast && !toast.focusInToast && !toast.banner, width + ' toast never takes focus or clicks; no manual-dismiss banner', toast);
      ok(!toast.veil, width + ' the toast shows only once the loading screen is down, so the player sees it', toast);
      await pause(150);
      const live = await p.js("({ text: document.getElementById('walk-toast-live').textContent, polite: document.getElementById('walk-toast-live').getAttribute('aria-live'), role: document.getElementById('walk-toast-live').getAttribute('role') })");
      ok(live.text === toast.text && live.polite === 'polite' && live.role === 'status', width + ' toast is announced to screen readers (its own polite live region)', live);

      // ---- 6. Check my marks, while the toast is still up --------------------------------------------------------------
      // Playtest Round 2 Phase 2: the one-time Woodland Map welcome comes before Step 1.
      await p.wait("document.getElementById('tutorial-map-welcome')?.checkVisibility() && document.getElementById('opening-veil').hidden", 'Woodland Map welcome', 30000);
      await p.click('#tutorial-map-welcome-start');
      // The two navigation cards (Sub-Job 2B) and the stand figures (S1 reshuffle, 2026-12-25) come before Check my marks.
      for (const id of ['look-around', 'overhead-view', 'stand-metrics']) {
        await p.wait("document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId === '" + id + "' && document.getElementById('opening-veil').hidden", id + ' card', 30000);
        await p.click('#learn-step #tutorial-continue');
      }
      await p.wait("document.querySelector('#learn-step [data-tutorial-step-id=\"check-marks\"]') && document.getElementById('opening-veil').hidden", 'check-marks card', 30000);
      const checkBtn = await p.js("(() => { const b = document.querySelector('#learn-step [data-tutorial-check-marks]'); return b ? { text: b.textContent.trim(), pins: document.querySelectorAll('.mark-check-pin').length, nav: ['zoom-in', 'zoom-out', 'pan-north', 'pan-south', 'pan-west', 'pan-east'].map(id => document.getElementById(id).disabled) } : null; })()");
      ok(checkBtn && checkBtn.text === 'Check my marks' && checkBtn.pins === 0, width + ' check-marks offers Check my marks, nothing pinned yet', checkBtn);
      await p.click('#learn-step [data-tutorial-check-marks]');
      await p.wait("document.querySelectorAll('.mark-check-pin').length === 3", 'three pins', 10000);
      await pause(700);
      const checked = await p.js(`(() => { const host = document.getElementById('view25d-host').getBoundingClientRect();
        const pins = [...document.querySelectorAll('.mark-check-pin')].map(n => ({ mark: n.dataset.mark, text: n.textContent.trim(), r: n.getBoundingClientRect().toJSON() }));
        const toastNode = document.getElementById('walk-toast');
        return { host: host.toJSON(), pins, toastRect: toastNode.hidden ? null : toastNode.getBoundingClientRect().toJSON(), text: document.querySelector('[data-tutorial-mark-check]')?.textContent || '',
          next: document.querySelector('#learn-step #tutorial-continue')?.textContent.trim(), stillCheck: Boolean(document.querySelector('[data-tutorial-check-marks]')),
          nav: ['zoom-in', 'zoom-out', 'pan-north', 'pan-south', 'pan-west', 'pan-east'].map(id => document.getElementById(id).disabled), step: document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId }; })()`);
      const inside = checked.pins.every(pin => pin.r.left >= checked.host.left && pin.r.right <= checked.host.right && pin.r.top >= checked.host.top && pin.r.bottom <= checked.host.bottom);
      const cx = checked.pins.reduce((s, pin) => s + pin.r.x + pin.r.width / 2, 0) / checked.pins.length;
      const cy = checked.pins.reduce((s, pin) => s + pin.r.y + pin.r.height / 2, 0) / checked.pins.length;
      const centred = Math.abs(cx - (checked.host.left + checked.host.width / 2)) < checked.host.width * 0.3 &&
        Math.abs(cy - (checked.host.top + checked.host.height / 2)) < checked.host.height * 0.25;
      const underToast = checked.pins.filter(pin => overlaps(pin.r, checked.toastRect)).map(pin => pin.text);
      ok(inside && centred && !underToast.length, width + ' the returned marks are pinned, the map is centred on them and the toast hides none', { pins: checked.pins, host: checked.host, cx, cy, underToast });
      // Zoom oracle: pixels per metre between two pinned trees, at the check's camera and after R resets to the whole stand.
      const spread = () => p.js(`(() => { const pins = [...document.querySelectorAll('.mark-check-pin')].map(n => n.getBoundingClientRect());
        let best = 0; for (const a of pins) for (const b of pins) best = Math.max(best, Math.hypot(a.x - b.x, a.y - b.y)); return best; })()`);
      const zoomedSpread = await spread();
      const toastUpAtCheck = await visible('#walk-toast');
      if (shotsOn) await shot('05-toast-check-marks');
      await p.js("document.activeElement?.blur()");
      await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'r', code: 'KeyR', text: 'r' });
      await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR' });
      await pause(900);
      const fitSpread = await spread();
      ok(zoomedSpread > fitSpread * 1.3, width + ' the map zoomed in on the marks (pins spread wider than in the whole-stand view)', { zoomedSpread, fitSpread });
      ok(/R1-99.*Crop Tree/.test(checked.text) && /R1-93.*rival to fell/.test(checked.text) && /R1-122.*Habitat Tree/.test(checked.text) && /3D walk/.test(checked.text),
        width + ' the card says which trees and marks were checked', checked.text);
      ok(checked.step === 'check-marks' && !checked.stillCheck && checked.next === 'Continue', width + ' only after the check does the step offer Continue', checked);
      ok(toastUpAtCheck, width + ' Check my marks worked while the toast was showing (it blocks nothing)', Date.now() - toastAt);
      await until(async () => !(await visible('#walk-toast')), 'toast fades', 6000);
      const toastLog = await p.js('window.__toast');
      const shownAt = toastLog.find(e => e.s === 'shown')?.t;
      const goneAt = toastLog.filter(e => e.s.startsWith('gone')).map(e => e.t).find(t => t > shownAt);
      console.log('toast log', JSON.stringify(toastLog.map(e => [e.t, e.s])));
      ok(shownAt && goneAt && goneAt - shownAt >= 3000 && goneAt - shownAt <= 4600, width + ' the toast fades by itself after about 3–4 s', { shownAt, goneAt, ms: goneAt - shownAt });

      // ---- 7. Reload between return and check: the check still knows the walk ------------------------------------------
      await p.cdp.send('Page.reload', {});
      await p.wait("document.querySelector('#intro-screen')?.open", 'intro after reload', 30000);
      await pause(700);
      const reloadQuote = (await quoteBlocks()).at(-1);
      ok(reloadQuote && reloadQuote.text === MOROZOV, width + ' a one-quote bank shows its quote again after the first launch', reloadQuote);
      for (let i = 0; i < 4 && await p.js("document.querySelector('#intro-screen').open"); i++) {
        await p.click('#intro-screen [data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])');
        await pause(250);
      }
      await p.wait("!document.getElementById('start-menu').hidden", 'Starting Menu after reload');
      // Stage 1 has no finished step yet, so the menu offers Start again (no save to continue); the open woodland is one
      // click away with Back to the woodland. Either way, no briefing appears.
      const continueTitle = await p.js("document.getElementById('start-guided-title').textContent");
      ok(await visible('#start-resume'), width + ' after a reload the menu offers Back to the woodland', continueTitle);
      await p.click('#start-resume');
      await p.wait("document.querySelector('#learn-step [data-tutorial-step-id]')", 'card after Continue', 30000);
      await pause(500);
      const reloadFrames = await frames();
      ok(!reloadFrames.some(f => f[1]), width + ' returning with stored progress never shows the briefing', { continueTitle, frames: reloadFrames.filter(f => f[1]) });
      const afterReload = await stepId();
      if (afterReload === 'check-marks') {
        await p.click('#learn-step [data-tutorial-check-marks]');
        await p.wait("document.querySelector('[data-tutorial-mark-check]')", 'check after reload', 30000).catch(async (error) => {
          console.log('after-reload state', JSON.stringify(await p.js("({ card: document.querySelector('#learn-step')?.innerText.slice(0, 400), pins: document.querySelectorAll('.mark-check-pin').length, ret: sessionStorage.getItem('ccf.multi.walk-return.v1') })")));
          throw error;
        });
        const reloadCheck = await p.js("document.querySelector('[data-tutorial-mark-check]').textContent");
        ok(/came back from your 3D walk/.test(reloadCheck) && /R1-99/.test(reloadCheck), width + ' after a reload, Check my marks still covers the 3D walk', reloadCheck);
      } else ok(false, width + ' reload keeps the check-marks step', afterReload);
      await p.click('#learn-step #tutorial-continue');
      await p.wait("document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId !== 'check-marks'", 'next step', 20000);
      ok(true, width + ' Continue after the check moves the lesson on (now ' + await stepId() + ')');

      // ---- 8. Setting OFF reaches the next walk's registration --------------------------------------------------------
      await p.click('#menu-open');
      await p.wait("!document.getElementById('start-menu').hidden", 'in-game menu');
      await p.click('#start-settings');
      await p.click('#auto-fell-toggle');
      ok((await p.js("localStorage.getItem('ccf-auto-fell-after-crop')")) === 'off', width + ' toggling OFF is stored');
      await p.click('#start-settings-back');
      await p.click('#start-resume');
      await p.wait("document.getElementById('start-menu').hidden", 'menu closed', 8000);
      await p.click('#walk-rack');
      await p.wait("window.__regs.length >= 1 && document.getElementById('walk-dialog').open", 'second registration', 20000).catch(() => {});
      // A confirm step may come first (walk-continue).
      if (await visible('#walk-continue')) await p.click('#walk-continue');
      await p.wait('window.__regs.length >= 1', 'registration with setting off', 20000);
      const offReg = await p.js('window.__regs.at(-1)');
      ok(offReg.preferences && offReg.preferences.autoSwitchToFellAfterCropMark === false, width + ' with the setting OFF the registration carries false', offReg);
      const offSnap = await api('walk');
      ok(offSnap.preferences && offSnap.preferences.autoSwitchToFellAfterCropMark === false, width + ' the bridge walk reply carries false', offSnap.preferences);
      const offMsg = await p.js('window.__messages.at(-1)');
      ok(!JSON.stringify(offMsg).includes('autoSwitch') && !('preferences' in offMsg), width + ' the desktop message still has no preference', offMsg);
      await p.wait("document.getElementById('walk-cancel') && !document.getElementById('walk-cancel').disabled", 'cancel ready', 10000).catch(() => {});
      await p.js("document.getElementById('walk-cancel').click()");
      await p.wait("!document.getElementById('walk-dialog').open", 'walk cancelled', 20000).catch(() => {});
      const cancelled = await p.js("({ banner: !document.getElementById('walk-banner').hidden, text: document.getElementById('walk-banner').textContent.trim().slice(0, 160), toast: !document.getElementById('walk-toast').hidden })");
      ok(cancelled.banner && !cancelled.toast, width + ' a cancelled walk keeps a persistent notice, not a toast', cancelled);
      await p.js("document.getElementById('walk-dismiss')?.click()");

      // ---- 9. Overhead beat: seed stored progress at the step after the second walk, from an older version ----------------
      await p.js(`(() => { const key = 'ccf.multi.tutorial.v1'; const progress = JSON.parse(localStorage.getItem(key));
        const entry = progress.lessons['01-reading-releasing'];
        const before = ['stand-metrics', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark'];
        entry.completedStepIds = [...new Set([...entry.completedStepIds, ...before])].filter(id => id !== 'overhead-scan');
        entry.activeStepId = 'overhead-scan';
        localStorage.setItem(key, JSON.stringify(progress)); })()`);
      await p.cdp.send('Page.reload', {});
      await p.wait("document.querySelector('#intro-screen')?.open", 'intro after second reload', 30000);
      for (let i = 0; i < 4 && await p.js("document.querySelector('#intro-screen').open"); i++) {
        await p.click('#intro-screen [data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])');
        await pause(250);
      }
      await p.wait("!document.getElementById('start-menu').hidden", 'menu before overhead');
      await p.click('#start-guided');
      await p.wait("document.querySelector('#learn-step [data-tutorial-step-id=\"overhead-scan\"]')", 'Overhead beat card', 30000);
      await pause(800);
      const beat = await p.js(`({ text: document.querySelector('#learn-step').innerText, button: document.getElementById('view25d-overhead')?.textContent.trim(),
        cue: document.getElementById('view25d-overhead')?.matches('.next-action, [data-next-action], .tutorial-spotlight') || document.querySelector('[data-next-action-target="view25d-overhead"]') !== null,
        cont: document.querySelector('#learn-step #tutorial-continue')?.textContent.trim() })`);
      ok(/Scan Rack 1 from overhead/.test(beat.text) && /Overhead/.test(beat.text) && /gaps/.test(beat.text) && beat.button === 'Overhead (T)' && beat.cont === 'Continue',
        width + ' the Overhead beat card renders with the real button label', { ...beat, text: beat.text.slice(0, 300) });
      await p.click('#view25d-overhead');
      await pause(700);
      ok((await p.js("document.getElementById('view25d-overhead').getAttribute('aria-pressed')")) === 'true', width + ' Overhead (T) switches the view');
      await shot('06-overhead-beat');
      await p.click('#learn-step #tutorial-continue');
      await p.wait("document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId === 'draft-review'", 'draft-review after the beat', 15000);
      ok(true, width + ' Continue on the Overhead beat leads to the draft review, before Extend Treatment');

      // ---- 10. Restart Scenario 1 shows the briefing again --------------------------------------------------------------
      await p.js('window.__frames = []');
      await p.click('#menu-open');
      await p.wait("!document.getElementById('start-menu').hidden", 'menu for restart');
      if (await visible('#start-restart')) {
        await p.click('#start-restart');
        await p.click('#app-confirm-do');
        await p.wait("document.querySelector('#intro-screen').open && !document.querySelector('[data-intro-page=\"3\"]').hidden", 'briefing after Restart', 10000);
        const regsBefore = await p.js('window.__regs.length');
        await p.click('[data-briefing-back]');
        await pause(500);
        ok((await p.js('window.__regs.length')) === regsBefore && (await stepId()) === 'draft-review', width + ' Restart -> briefing; Back restarts nothing');
      } else ok(false, width + ' Restart Scenario 1 is offered on the in-game menu');

      const problems = p.problems().filter(line => !/favicon/.test(line));
      ok(problems.length === 0, width + ' no console errors, exceptions, CSP or HTTP failures', problems);
    }, out, { beforeNavigate: (cdp) => cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT }), webgl: true });
  });
}

for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  if (only && String(w) !== only) continue;
  try { await runViewport(w, h); } catch (error) { ok(false, w + ' drive stopped: ' + error.message); }
}
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
