// Sub-Job 2C (2026-12-25): Extend Treatment's Inspect and the Work Plan's "Compare with proposed" in a real headless Chromium.
// Run from the lab after the Release UI build:
//   PLAYWRIGHT_MODULE=<playwright or playwright-core package> node tests/extend-compare-20261225/drive-extend-compare.mjs \
//     <output dir> <1920|1280> <fault|guided|free|changes|many|unticked|nomap>
//   fault    the owner's report on its own: open Extend, choose Inspect R2-13, then make Rack 2 the source. It uses nothing that
//            the repair added, so it also runs on a build from before it (UI_DLL=<older sitkap1-ui.dll>), where it must FAIL
//   guided   the lesson starting while the comparison is open, then both inside the Scenario 1 tutorial, by mouse and by
//            keyboard, up to the applied marks
//   free     the same woodland with no lesson running: every map view, the panel scrolled, collapsed and reopened, single-rack
//            focus, Compare by mouse and keyboard
//   changes  what can land in the middle: a second click, an edit, a refused competition reading (a real HTTP 409, expected and
//            counted), a reload and a saved game
//   many     Compare and Extend in a five-rack woodland
//   unticked Rack 2 unticked before anything has been inspected, in the tutorial: Inspect by mouse and by keyboard, and what
//            Apply and the tutorial card say before and after ticking it again; also a failed reading and an approved plan
//   nomap    the same choice in a browser that cannot draw the stand view: the details still open and say so
// The Rack 1 sample is set through the page's own API, and saved lesson progress puts the tutorial on the wanted card, as an older
// save would. Screenshots go to <output dir>.
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { onScreen } from '../shared/on-screen.mjs';
import { beginFromBriefing, noSidewaysOverflow, passFirstCard, throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [output, widthArg, variant] = process.argv.slice(2);
const width = Number(widthArg);
const height = { 1920: 1080, 1280: 720 }[width];
assert.ok(output && height && ['fault', 'guided', 'free', 'changes', 'many', 'unticked', 'nomap'].includes(variant),
  'usage: drive-extend-compare.mjs <output dir> <1920|1280> <fault|guided|free|changes|many|unticked|nomap>');
await mkdir(output, { recursive: true });
const STAGE_1_IDS = LESSON.steps.map(step => step.id);

let passed = 0;
const failed = [];
function check(ok, label, detail) {
  if (ok) passed++; else failed.push(label);
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 500)));
}

await withFreshServer(async ({ url }) => {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height, { noWebgl: variant === 'nomap' }) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(15000);
  const errors = [];
  const previews = [];
  page.on('response', (r) => {
    const route = new URL(r.url()).pathname.split('/api/multi/')[1];
    if (route === 'extend-treatment/preview') previews.push(r.status());
    if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + route);
  });
  page.on('pageerror', (e) => errors.push('page ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console ' + m.text()); });
  let shots = 0;
  const shot = (name) => page.screenshot({ path: join(output, width + '-' + variant + '-' + String(++shots).padStart(2, '0') + '-' + name + '.png') });
  const settle = (ms = 700) => page.waitForTimeout(ms);
  const helpers = () => page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.diagnostics = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  });
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  const view = () => page.evaluate(async () => (await (await fetch('api/multi/view')).json()).view);
  // One command sent beside the page, as another client would.
  const command = (path, body) => page.evaluate(async ([to, more]) => {
    const { sessionId, source, planStateRevision } = (await (await fetch('api/multi/view')).json()).view;
    const response = await fetch('api/multi/' + to, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fence: { sessionId, source, planStateRevision }, ...more }) });
    if (!response.ok) throw Error(to + ' HTTP ' + response.status);
  }, [path, body]);
  const label = (areaIndex, text) => page.evaluate(([i, want]) => window.store.state.view.areas[i].trees
    .find((t) => window.store.treeLabel(t.treeId) === want).treeId, [areaIndex, text]);

  async function open() {
    await page.locator('#view25d-host canvas').waitFor();
    await helpers();
    await idle();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await settle(500);
  }
  // Loads the page again: on the given Stage 1 card, or with no lesson running when there is none.
  async function restart(step) {
    // Rack 2 now requires the two solo choices. Keep the original one-Crop sample for Compare.
    if (step === 'rack2-thinning') {
      const current = await view();
      const rack = current.areas[0];
      const choices = rack.trees.filter(t => t.isLiving && t.isCropCandidate && t.zm >= 20 &&
        !rack.cropTreeIds.includes(t.treeId) && !rack.habitatTreeIds.includes(t.treeId) && !current.pending.some(o => o.treeId === t.treeId));
      for (const tree of choices.slice(0, 3 - rack.cropTreeIds.length))
        await command('crop/mark', { areaId: rack.areaId, treeId: tree.treeId });
    }
    await page.evaluate(([active, ids]) => {
      const key = 'ccf.multi.tutorial.v1';
      const progress = JSON.parse(localStorage.getItem(key));
      const entry = progress.lessons['01-reading-releasing'];
      progress.activeLessonId = active ? '01-reading-releasing' : null;
      if (active) {
        entry.completedStepIds = ids.slice(0, ids.indexOf(active));
        entry.activeStepId = active;
      }
      localStorage.setItem(key, JSON.stringify(progress));
    }, [step ?? null, STAGE_1_IDS]);
    await page.reload();
    await throughIntroduction(page);
    await page.click(step ? '#start-guided' : '#start-resume');
    await open();
    if (step) await page.locator('#learn-step [data-tutorial-step-id="' + step + '"]').waitFor();
  }
  async function scenarioOne() {
    await page.goto(url);
    await throughIntroduction(page);
    await page.click('#start-guided');
    await beginFromBriefing(page);
    await helpers();
    await passFirstCard(page);
    await idle();
    await command('crop/mark', { areaId: 'MA-A', treeId: await label(0, 'R1-99') });
    await command('habitat/mark', { areaId: 'MA-A', treeId: await label(0, 'R1-122') });
    await command('pending/add', { areaId: 'MA-A', treeId: await label(0, 'R1-93'), reason: 'Release' });
  }
  const pane = async (name) => { await page.click(name === 'plan' ? '#workplan-open' : '#extend-tab'); await settle(); };
  const extendState = () => page.locator('#extend-treatment').getAttribute('data-extend-state');
  const extendReady = () => page.waitForFunction(() => document.querySelector('#extend-treatment').dataset.extendState === 'ready');
  const inspectButton = page.locator('[data-inspect-proposal]');
  // Inspection is optional on the current Rack 2 card. It must still be offered for the same tree.
  const readyBeforeInspect = async () => await page.locator('#extend-accept').isEnabled() &&
    await inspectButton.innerText() === 'Inspect R2-13' && /Removals stay pending in Work Plan/.test(await page.innerText('#extend-totals'));
  const inspect = async () => { await inspectButton.click(); await settle(); };

  // A keyboard shortcut, pressed with the keyboard on the map.
  const key = async (name) => { await page.locator('#view25d-host canvas').focus(); await page.keyboard.press(name); await idle(); await settle(); };

  // What the player can see of the inspected tree on the map: its label, over the canvas and clear of every panel, with a ring
  // whose middle is the tree itself.
  const treeOnMap = () => page.evaluate(() => {
    const canvas = document.querySelector('#view25d-host canvas');
    const v = window.store.state.view;
    const tree = v.areas.flatMap((a) => a.trees).find((t) => window.store.treeLabel(t.treeId) === 'R2-13');
    const at = window.diagnostics().projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM, tree.zm);
    const pin = [...document.querySelectorAll('.mark-check-pin')].find((n) => n.textContent.includes('R2-13'));
    const box = pin?.getBoundingClientRect();
    const clear = at ? document.elementFromPoint(at.clientX, at.clientY) === canvas : false;
    return { clear, pin: Boolean(pin?.checkVisibility()), away: box && at ? Math.round(Math.hypot(box.x + box.width / 2 - at.clientX, box.y + box.height / 2 - at.clientY)) : null,
      zoom: Number(window.diagnostics().camera.zoom.toFixed(2)) };
  });
  async function seesTree(where) {
    const found = await treeOnMap();
    check(found.clear && found.pin && found.away <= 60, where + ': R2-13 is on the map, ringed and named', found);
  }
  const cardShown = () => onScreen(page, '#extend-inspection', { inside: '#side' });
  // Still open after using the tick box. That scrolls the panel up to the box, so scroll back down as a player would.
  const cardOpen = async () => {
    if (await page.locator('#extend-inspection').count() !== 1) return false;
    await page.locator('#extend-inspection').scrollIntoViewIfNeeded();
    return cardShown();
  };
  const choices = () => page.evaluate(() => { const e = window.store.state.extendTreatment; return JSON.stringify([e?.sourceRackId, e?.ids, e?.preview?.previewKey]); });

  // Compare: closed, opened, closed again.
  const compareText = () => page.locator('#plan-compare').innerText();
  async function comparisonHidden(where) {
    check(await page.locator('#plan-compare-body').isHidden() && (await compareText()).trim() === 'Compare with proposed' &&
      await page.locator('#plan-compare-toggle').getAttribute('aria-expanded') === 'false', where + ': no comparison is shown, only its button', await compareText());
  }
  const mapPicture = async () => {
    const box = await page.locator('#view25d-host canvas').boundingBox();
    const clip = { x: Math.round(box.x + box.width * .47), y: Math.round(box.y + box.height * .4), width: Math.round(box.width * .16), height: Math.round(box.height * .22) };
    return (await page.screenshot({ clip })).toString('base64');
  };
  // How many pixels differ clearly between two pictures of the same place.
  const changed = (a, b) => page.evaluate(async (pictures) => {
    const [one, two] = await Promise.all(pictures.map(async (p) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(p), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    }));
    let count = 0;
    for (let i = 0; i < one.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(one[i + c] - two[i + c]) > 60)) count++;
    return count;
  }, [a, b]);
  async function comparison(where, press) {
    await comparisonHidden(where);
    const plan = await view();
    const before = await mapPicture();
    const asked = previews.length;
    await press();
    await page.locator('.plan-compare-table').waitFor();
    await settle();
    const text = await compareText();
    check(/Hide comparison[\s\S]*Rack 1[\s\S]*1 Crop[\s\S]*1 Habitat[\s\S]*1 to fell[\s\S]*Copied from here[\s\S]*Rack 2[\s\S]*1 Crop[\s\S]*1 to fell/.test(text) &&
      /one option, not the only right cut/.test(text), where + ': Compare shows my marks beside the proposal, as one option', text);
    check(await onScreen(page, '.plan-compare-table', { inside: '#side' }), where + ': the whole table is on the screen');
    const rings = await changed(before, await mapPicture());
    check(rings > 60, where + ': the proposed trees are ringed on the map', rings);
    check(previews.length === asked + 1, where + ': one read-only question was asked', previews);
    await shot('compare-open');
    await press();
    await settle();
    await comparisonHidden(where + ', closed again');
    const left = await changed(before, await mapPicture());
    check(left < 20, where + ': and the rings are gone', left);
    const after = await view();
    check(JSON.stringify([after.pending, after.areas.map((a) => [a.cropTreeIds, a.habitatTreeIds]), after.planStateRevision]) ===
      JSON.stringify([plan.pending, plan.areas.map((a) => [a.cropTreeIds, a.habitatTreeIds]), plan.planStateRevision]), where + ': my marks and orders are unchanged');
  }
  const byKeyboard = async () => { await page.locator('#plan-compare-toggle').focus(); await page.keyboard.press('Enter'); };
  const byMouse = () => page.click('#plan-compare-toggle');

  async function fault() {
    await scenarioOne();
    await restart('rack2-thinning');
    await pane('extend');
    await extendReady();
    await shot('before');
    check(await readyBeforeInspect(), 'Apply is ready and Inspect R2-13 is offered');
    const still = await page.locator('#extend-result').innerText();
    await inspect();
    await shot('inspected');
    check(await page.locator('#extend-accept').isEnabled(), 'Inspect keeps Apply ready');
    check(await page.locator('#extend-result').innerText() !== still, 'Inspect shows something about R2-13 on the panel');
    await seesTree('Inspect');
    await page.selectOption('#extend-source', { index: 1 });
    await settle(1000);
    await shot('source-rack-2');
    check(/Nothing to copy|no felling/i.test(await page.locator('#extend-result').innerText()), 'with Rack 2 as the source, the panel itself says why nothing is offered',
      await page.locator('#extend-result').innerText());
  }

  async function guided() {
    await scenarioOne();
    // No lesson running, the comparison open, then the lesson picked up again from the menu, without loading the page again.
    await restart();
    await pane('plan');
    await byMouse();
    await page.locator('.plan-compare-table').waitFor();
    await page.click('#menu-open');
    await page.click('#start-guided');
    await page.locator('#learn-step [data-tutorial-step-id]').waitFor();
    await settle();
    await shot('lesson-started');
    if (await page.locator('#side').getAttribute('data-pane') !== 'plan') await pane('plan');
    await comparisonHidden('when the lesson starts');
    previews.length = 0;
    await restart('solo-one');
    await pane('plan');
    await shot('work-plan');
    check(previews.length === 0, 'opening the Work Plan asks for no proposal', previews);
    await comparison('tutorial, by mouse', byMouse);
    await byKeyboard();
    await page.locator('.plan-compare-table').waitFor();
    check(await onScreen(page, '.plan-compare-table', { inside: '#side' }), 'tutorial, by keyboard: Enter opens it too');
    await restart('rack2-thinning');
    await pane('extend');
    await extendReady();
    check(await readyBeforeInspect(), 'Inspect R2-13 is optional and Apply explains the pending removals');
    const before = await choices();
    await inspectButton.focus();
    await page.keyboard.press('Enter');
    await settle(1000);
    await shot('inspected');
    check(await cardShown(), 'by keyboard: the details of R2-13 are on the screen');
    await seesTree('tutorial');
    check(await inspectButton.evaluate(button => button === document.activeElement) && await page.locator('#extend-accept').isEnabled(), 'Inspect retains keyboard focus and Apply stays enabled');
    check(await choices() === before, 'the Rack 2 choices are as they were');
    await inspect();
    check(await cardShown() && await page.locator('#extend-accept').isEnabled(), 'by mouse, a second time: still shown, and Apply stays unlocked');
    await page.click('#extend-accept');
    await page.waitForFunction(() => window.store.state.view.pending.some((o) => o.areaId === 'MA-B') && !window.store.state.busy);
    const v = await view();
    check(v.areas[1].habitatTreeIds.length === 1 && v.areas[1].habitatTreeIds[0] === await label(1, 'R2-13') && v.pending.filter((o) => o.areaId === 'MA-B').length === 1, 'Apply marks R2-13 and stages the Rack 2 felling');
    await settle(1000);
    await shot('applied');
  }

  async function free() {
    await scenarioOne();
    await restart();
    await pane('plan');
    await comparison('no lesson, by mouse', byMouse);
    await comparison('no lesson, by keyboard', byKeyboard);
    await byMouse();
    await page.locator('.plan-compare-table').waitFor();
    await page.click('#extend-tab');
    await extendReady();
    await inspect();
    await shot('inspected');
    check(await cardShown(), 'the details of R2-13 are on the screen');
    await seesTree('angled view');
    await page.click('#view25d-overhead');
    await settle(1000);
    await seesTree('Overhead');
    await shot('overhead');
    const box = await page.locator('#view25d-host canvas').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const drag = async (button, dx, dy) => { await page.mouse.move(x, y); await page.mouse.down({ button }); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up({ button }); await settle(); };
    await drag('right', 160, -90);
    await inspect();
    await seesTree('orbited view');
    await shot('orbited');
    await drag('left', 500, 200);
    check((await treeOnMap()).pin && await cardShown(), 'after moving the map away, the details stay open');
    await inspect();
    await seesTree('after moving the map away, Inspect again');
    // The panel scrolled right down, then collapsed and opened again.
    await page.evaluate(() => { for (const n of document.querySelectorAll('#side, #side *')) if (n.scrollHeight > n.clientHeight) n.scrollTop = 0; });
    await inspectButton.press('Enter');
    await settle();
    check(await cardShown(), 'with the panel scrolled away, Inspect brings the details back into view');
    const kept = await choices();
    await page.click('#inspector-toggle');
    await settle();
    await page.click('#inspector-toggle');
    await settle();
    check(await cardShown() && await choices() === kept, 'collapsed and opened again: the details and the Rack 2 choices are still there');
    // Close, by keyboard: the button it came from gets the keyboard back.
    await page.locator('#extend-inspection button').press('Enter');
    await settle();
    check(await page.locator('#extend-inspection').count() === 0 && await page.evaluate(() => document.activeElement.hasAttribute('data-inspect-proposal')) &&
      !(await treeOnMap()).pin && await extendState() === 'ready' && await choices() === kept, 'Close takes the details and the ring away and keeps the proposal');
    // Only Rack 1 on the map: Inspect brings Rack 2 back.
    await key('m');
    check(await page.evaluate(() => window.store.state.singleLaneMode), 'M shows Rack 1 on its own');
    await inspect();
    await seesTree('from single-rack focus');
    await page.selectOption('#extend-source', { index: 1 });
    await settle();
    await shot('source-rack-2');
    check(/Nothing to copy from Rack 2 yet[\s\S]*Set Source sample to Rack 1/.test(await page.locator('#extend-result').innerText()) &&
      await onScreen(page, '.extend-advice', { inside: '#side' }), 'with Rack 2 as the source, the panel says why nothing is offered and what to do');
    await page.selectOption('#extend-source', { index: 0 });
    await extendReady();
    check(await inspectButton.count() === 1, 'choosing Rack 1 again brings the proposal back');
    await pane('plan');
    await comparisonHidden('back in the Work Plan');
  }

  async function changes() {
    await scenarioOne();
    await restart();
    // A competition reading that is overtaken by an edit gets a real 409 while the player is inspecting.
    let let409 = null;
    let caught = null;
    const waiting = new Promise((done) => { caught = done; });
    await page.route('**/api/multi/competition', async (route) => {
      if (let409) return route.continue();
      await new Promise((done) => { let409 = done; caught(); });
      return route.continue();
    });
    if (!await page.locator('#quick-id').isVisible()) await page.click('[data-pane-button="tree"]');
    await page.locator('#quick-id').fill('R1-99');
    await page.locator('#quick-id').press('Enter');
    const held = await Promise.race([waiting.then(() => true), settle(3000).then(() => false)]);
    check(held, 'a competition reading is on its way');
    await pane('extend');
    await extendReady();
    await inspect();
    const kept = await choices();
    await command('crop/mark', { areaId: 'MA-A', treeId: await page.evaluate(() => window.store.state.view.areas[0].trees.find((t) => t.isLiving && t.isCropCandidate && !window.store.state.view.areas[0].cropTreeIds.includes(t.treeId)).treeId) });
    if (held) let409();
    await settle(1200);
    check(errors.length === 2 && /^HTTP 409 competition$/.test(errors[0]) && /^console .*409/.test(errors[1]), 'the overtaken competition reading is refused with one 409, as expected', errors);
    errors.length = 0;
    check(await cardShown(), 'the details stay open through it');
    await seesTree('after the 409');
    const racks = (saved) => JSON.stringify(JSON.parse(saved).slice(0, 2)); // the edit itself makes a new preview
    check(racks(await choices()) === racks(kept), 'and the source rack and the ticked racks are as they were');
    // The page learns of the edit: the proposal is read again, and the same tree is still being inspected.
    await page.evaluate(() => window.store.hooks.reread(false));
    await extendReady();
    await settle();
    check(await cardShown() && JSON.parse(await choices())[1].join() === 'MA-B', 'after an edit elsewhere the proposal is read again, with Rack 2 still ticked and R2-13 still open');
    const tick = page.locator('[data-include-rack="MA-B"]');
    await tick.click();
    await settle();
    check(await cardOpen() && (await treeOnMap()).pin, 'leaving Rack 2 out keeps the details and the ring');
    await tick.click();
    await extendReady();
    await settle();
    check(await cardOpen() && (await treeOnMap()).pin, 'and so does ticking it again');
    await pane('plan');
    await byMouse();
    await page.locator('.plan-compare-table').waitFor();
    // Another rack chosen: the comparison is for all racks, so it stays. A reload hides it.
    await key('e');
    check(await page.evaluate(() => window.store.state.areaId) === 'MA-B' && await page.locator('.plan-compare-table').isVisible(), 'changing the active rack keeps the comparison, which covers every rack');
    await key('q');
    await restart();
    await pane('plan');
    await comparisonHidden('after a reload');
    await pane('extend');
    await extendReady();
    await inspect();
    await seesTree('after a reload');
    // A saved game, saved and loaded with the comparison open.
    await pane('plan');
    await byMouse();
    await page.locator('.plan-compare-table').waitFor();
    await page.click('#menu-open');
    await page.click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await page.locator('#save-slot').fill('compare');
    await page.click('#save-do');
    await page.locator('#saves-status.ok').waitFor();
    await page.locator('[data-load="compare"]').click();
    await page.click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    if (await page.locator('#start-menu').isVisible()) await page.click('#start-resume');
    await open();
    await pane('plan');
    await comparisonHidden('after loading a save');
    const v = await view();
    check(v.pending.length === 1 && v.areas[0].cropTreeIds.length === 2 && v.areas[0].habitatTreeIds.length === 1, 'and my marks and orders came back with it');
    await pane('extend');
    await extendReady();
    await inspect();
    check(await cardShown(), 'Inspect works in the loaded game');
    await seesTree('loaded game');
  }

  async function many() {
    await page.addInitScript(() => localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {} })));
    await page.goto(url);
    await helpers();
    await command('woodland/new', { choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: false, confirmDiscardUnsaved: true });
    const ids = await page.evaluate(async () => (await (await fetch('api/multi/stand?lanes=MA-C')).json()).view.areas.find((a) => a.areaId === 'MA-C').trees.filter((t) => t.isLiving).slice(0, 4).map((t) => t.treeId));
    await page.reload();
    await throughIntroduction(page);
    await page.click('#start-resume');
    await open();
    await pane('plan');
    await comparisonHidden('five racks');
    await byMouse();
    await settle();
    check(/Nothing is proposed yet[\s\S]*first choose a tree to fell/.test(await compareText()) && previews.length === 0, 'with nothing to fell anywhere, it says so and asks nothing', await compareText());
    await shot('nothing-proposed');
    await byMouse();
    for (const treeId of ids) await command('pending/add', { areaId: 'MA-C', treeId, reason: 'Release' });
    await page.evaluate(() => window.store.hooks.reread(false));
    await idle();
    await byMouse();
    await page.locator('.plan-compare-table').waitFor();
    await settle();
    await shot('five-racks');
    const rows = await page.locator('[data-compare-rack]').allInnerTexts();
    check(/To use it, open the Extend tab and set Source sample to Rack 3\./.test(await compareText()), 'and it names the rack to choose in Extend');
    check(rows.length === 5 && /Rack 3[\s\S]*4 to fell[\s\S]*Copied from here/.test(rows[2]), 'five racks: one row each, copied from the rack that has felling', rows);
    check(await onScreen(page, '#plan-compare-toggle', { inside: '#side' }), 'and Hide comparison is on the screen');
    await pane('extend');
    await settle(1000);
    check(/Nothing to copy from Rack 1 yet[\s\S]*Rack 3 has trees to fell that you can copy\. Set Source sample to Rack 3/.test(await page.locator('#extend-result').innerText()), 'Extend names the rack that can be copied');
    await page.selectOption('#extend-source', 'MA-C');
    await extendReady();
    check(await page.locator('#extend-accept').isEnabled(), 'and offers its proposal once that rack is chosen');
    // One rack on the map, so the page holds no trees for the others. The suggested Habitat Tree is in one of those.
    await pane('plan');
    await key('m');
    const loaded = () => page.evaluate(() => window.store.state.view.areas.filter((a) => a.trees?.length).map((a) => a.areaId));
    const [only] = await loaded();
    check((await loaded()).length === 1, 'M loads one rack on its own', await loaded());
    const trees = await page.evaluate(() => window.store.state.view.areas.find((a) => a.trees?.length).trees.filter((t) => t.isLiving).slice(0, 4).map((t) => t.treeId));
    await command('habitat/mark', { areaId: only, treeId: trees[3] });
    for (const treeId of trees.slice(0, 3)) await command('pending/add', { areaId: only, treeId, reason: 'Release' });
    await page.evaluate(() => window.store.hooks.reread(false));
    await idle();
    await pane('extend');
    await page.selectOption('#extend-source', only);
    await extendReady();
    await settle();
    const id = await inspectButton.last().getAttribute('data-inspect-proposal');
    check(!(await loaded()).includes(id.slice(0, 4)), 'a Habitat Tree is suggested in a rack that is not loaded', id);
    const kept = await choices();
    await inspectButton.last().click();
    await page.waitForFunction((treeId) => [...document.querySelectorAll('.mark-check-pin')].some((n) => n.checkVisibility() && n.textContent.includes(window.store.treeLabel(treeId))), id).catch(() => {});
    await settle(1200);
    await shot('inspect-unloaded-rack');
    const named = await page.evaluate((treeId) => [...document.querySelectorAll('.mark-check-pin')].some((n) => n.checkVisibility() && n.textContent.includes(window.store.treeLabel(treeId))), id);
    check(named && await cardShown() && /cm[\s\S]*Look for the ring/.test(await page.locator('#extend-inspection').innerText()), 'Inspect loads its rack, rings it and shows its details', await page.locator('#extend-inspection').innerText().catch(() => null));
    const racks = (saved) => JSON.stringify(JSON.parse(saved).slice(0, 2));
    check(racks(await choices()) === racks(kept) && await extendState() === 'ready', 'and the source rack and the ticked racks are as they were', [kept, await choices()]);
    // The same tree with its rack left out, after closing it.
    await page.locator('#extend-inspection button').click();
    await page.locator('[data-include-rack="' + id.slice(0, 4) + '"]').click();
    await extendReady();
    await settle();
    check(await page.locator('#extend-inspection').count() === 0 && await page.locator('.mark-check-pin:visible').count() === 0, 'leaving its rack out does not bring the closed details back');
    await page.locator('[data-inspect-proposal="' + id + '"]').click();
    await settle(1200);
    check(await cardShown() && await page.locator('.mark-check-pin:visible').count() === 1 && /is not ticked, so Apply leaves this tree out/.test(await page.locator('#extend-inspection').innerText()),
      'Inspect works with its rack left out, and says Apply leaves the tree out');
  }

  async function unticked() {
    await scenarioOne();
    const tick = page.locator('[data-include-rack="MA-B"]');
    const card = () => page.locator('#learn-step').innerText();
    const applyLocked = () => page.locator('#extend-accept').isDisabled();
    const nothingInspected = async () => await page.locator('#extend-inspection').count() === 0 && !(await treeOnMap()).pin;
    const fresh = async () => { await restart('rack2-thinning'); await pane('extend'); await extendReady(); };
    for (const [how, press] of [['by mouse', (target) => target.click()], ['by keyboard', async (target, name) => { await target.focus(); await page.keyboard.press(name); }]]) {
      await fresh();
      check(await readyBeforeInspect() && await nothingInspected(), how + ': nothing inspected yet, and Apply is ready');
      // Leaving the rack out and back in is not a look at the tree.
      await press(tick, 'Space');
      await settle();
      check(await applyLocked() && /Include Rack 2 in the preview and check the proposed changes/.test(await card()) && await nothingInspected(), how + ', Rack 2 left out: nothing to apply, and the card says to tick it');
      await press(tick, 'Space');
      await extendReady();
      await settle();
      check(await readyBeforeInspect() && /tick Rack 2 as the target/.test(await card()) && await nothingInspected(), how + ', ticked again without a look: Apply is ready and the card names the target', await card());
      await press(tick, 'Space');
      await settle();
      await press(inspectButton, 'Enter');
      await settle(1000);
      check(await cardShown(), how + ', Rack 2 left out: Inspect shows the details of R2-13');
      await seesTree(how + ', Rack 2 left out');
      check(/Rack 2 is not ticked, so Apply leaves this tree out/.test(await page.locator('#extend-inspection').innerText().catch(() => '')) && await applyLocked() &&
        /Include Rack 2 in the preview and check the proposed changes/.test(await card()) && !await tick.isChecked(), how + ': Rack 2 is still left out, and both the panel and the card say so');
      await shot('inspected-unticked');
      if (how === 'by keyboard') await page.locator('#extend-inspection button').press('Enter');
      await press(tick, 'Space');
      await page.locator('#extend-accept:enabled').waitFor();
      await settle();
      check(/Apply\s+Marks & Stage Removals/.test(await card()) && !/Inspect R2-13 in the Extend panel first/.test(await card()), how + ', ticked again after the look: Apply is ready and the card says so', await card());
      if (how === 'by keyboard') check(await nothingInspected(), 'the details closed by hand do not come back');
      else { check(await cardOpen(), 'the details stayed open throughout'); await seesTree('ticked again'); }
      await shot('ticked-again');
    }
    // The reading for the ticked racks fails: a broken answer, so no error is logged. The suggestion is still listed.
    await fresh();
    let broken = true;
    await page.route('**/api/multi/extend-treatment/preview', (route) => (broken && route.request().postDataJSON().targetRackIds
      ? route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }) : route.continue()));
    await tick.click();
    await tick.click();
    await page.waitForFunction(() => document.querySelector('#extend-treatment').dataset.extendState === 'refused');
    await inspect();
    check(await cardShown() && await page.locator('#extend-preview').isVisible() && await applyLocked(), 'after a failed reading Inspect still shows the details, beside Try again');
    await seesTree('after a failed reading');
    await shot('failed-reading');
    broken = false;
    await page.click('#extend-preview');
    await page.locator('#extend-accept:enabled').waitFor();
    check(await cardOpen(), 'Try again keeps them open, and Apply is ready');
    // A new source ends the look, and coming back to Rack 1 offers it again.
    await page.selectOption('#extend-source', { index: 1 });
    await settle();
    check(await inspectButton.count() === 0 && await nothingInspected() && /Select Rack 1 as the source and Rack 2 as the target/.test(await card()), 'with another source there is no Inspect button and no old ring');
    await page.selectOption('#extend-source', { index: 0 });
    await extendReady();
    await settle();
    check(await nothingInspected() && await readyBeforeInspect() && /tick Rack 2 as the target/.test(await card()), 'back on Rack 1 the look is asked for again');
    // An approved plan with nothing inspected.
    await command('plan/approve', {});
    await fresh();
    await inspect();
    check(await cardShown() && await applyLocked() && /Cancel the approved Work Plan/.test(await page.locator('#extend-totals').innerText()), 'with an approved plan Inspect works, and Apply says why it is locked');
    await seesTree('approved plan');
  }

  async function nomap() {
    await page.goto(url);
    await throughIntroduction(page);
    await page.click('#start-guided');
    await beginFromBriefing(page);
    await helpers();
    await idle();
    await settle();
    await shot('opening');
    await command('habitat/mark', { areaId: 'MA-A', treeId: await label(0, 'R1-122') });
    await command('pending/add', { areaId: 'MA-A', treeId: await label(0, 'R1-93'), reason: 'Release' });
    await page.evaluate(() => { const k = 'ccf.multi.tutorial.v1', p = JSON.parse(localStorage.getItem(k)); p.activeLessonId = null; localStorage.setItem(k, JSON.stringify(p)); });
    await page.reload();
    await throughIntroduction(page);
    await page.click('#start-resume');
    await helpers();
    await idle();
    await settle();
    await pane('extend');
    await extendReady();
    for (const name of ['Rack 2 ticked', 'Rack 2 left out']) {
      await inspectButton.click();
      await settle();
      const text = await page.locator('#extend-inspection').innerText().catch(() => '');
      check(await cardShown() && /R2-13[\s\S]*Forked stem[\s\S]*cm[\s\S]*The map can.t show it right now/.test(text), 'no stand view, ' + name + ': the details open and say the map cannot show it', text);
      await shot('details');
      await page.locator('#extend-inspection button').click();
      if (name === 'Rack 2 ticked') { await page.click('[data-include-rack="MA-B"]'); await settle(); }
    }
  }

  try {
    await { fault, guided, free, changes, many, unticked, nomap }[variant]();
    await noSidewaysOverflow(page, width, variant);
    check(!previews.some((status) => status >= 400), 'no Extend request was refused', previews);
    check(errors.length === 0, 'zero console, page and HTTP errors', errors);
  } catch (error) {
    failed.push('aborted');
    console.error('ABORTED', error.stack.split('\n').slice(0, 8).join('\n').replaceAll(process.env.HOME, '~'), errors);
    await shot('aborted').catch(() => {});
  } finally {
    await browser.close();
  }
}, { label: 'extend-compare' });

console.log('extend-compare ' + width + 'x' + height + ' ' + variant + ': ' + passed + ' passed, ' + failed.length + ' failed');
if (failed.length) { console.log(failed.join('\n')); process.exitCode = 1; }
