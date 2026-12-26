// Wave 4 review cleanup: one focused headless Chromium journey per viewport. Build the Release UI first. Usage (from the lab):
//   CCF_ANGLE=gl node tests/wave4-cleanup/drive-wave4-cleanup.mjs OUT 1920x1080 1280x720
// It resumes Stage 1 at Finish Rack 1 (the stored progress of a returning player, as the Stage 1 ladder does) on a fresh
// server, fresh browser profile and fresh starter woodland, then checks:
//   F6     F6 / Shift+F6 move focus map → tutorial card → inspector → map and back; Tab stays locked to tree cycling on the
//          map, moves between buttons (and wraps) inside a pane reached with F6; a collapsed inspector is skipped; the page
//          takes F6 (preventDefault) only when it handles it (never with a dialog open).
//   F-04   Extend reads the engine's proposal on every open (three re-opens), on a source switch and back, and when the
//          source is replaced twice in one task (the old microtask guard dropped the second); no request storm.
//   F-02   The highlighted "Apply Marks & Stage Removals" label against its own background is at least 4.5:1 (WCAG AA).
//   Exec   Approve → Execute runs directly: no modal, and a double click executes exactly once.
// Plus zero page or console errors and no horizontal overflow. Screenshots and logs go to OUT (outside the repository).
import { prepareStarter } from '../shared/starter-session.mjs';
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { chromiumVersion, makeScratch, pause, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { TUTORIAL_STORAGE_KEY } from '../shared/tutorial-opening.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const [directory, ...requested] = process.argv.slice(2);
assert.ok(directory, 'provide a directory for screenshots and browser logs');
const sizes = requested.length ? requested : ['1920x1080', '1280x720'];
const json = JSON.stringify;
const moduleAt = (name) => `await import(new URL(${json('multi/' + name)}, location.href))`;
const readStore = (body) => `(async () => { const m = ${moduleAt('store.js')}; const s = m.state; return ${body}; })()`;
const stepSelector = '#learn-step [data-tutorial-step-id]';
const START = 'rack1-framework';

async function seedProgress(cdp) {
  const seed = { schemaVersion: 1, opening: 'guided', activeLessonId: null, simplifyOverride: false, lessons: {
    [LESSON.lessonId]: { completedStepIds: LESSON.steps.slice(0, LESSON.steps.findIndex((s) => s.id === START)).map((s) => s.id),
      completed: false, activeStepId: START, baselines: {}, thenSnapshot: null } } };
  const key = json(TUTORIAL_STORAGE_KEY);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `if (!localStorage.getItem(${key})) localStorage.setItem(${key}, ${json(json(seed))});`,
  });
}

// WCAG 2.x contrast of an element's text against its painted background (translucent layers composited over ancestors).
const CONTRAST = (selector) => `(() => {
  const node = document.querySelector(${json(selector)});
  const parse = (c) => { const v = c.match(/[\\d.]+/g).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  let bg = { r: 0, g: 0, b: 0, a: 0 };
  const layers = [];
  for (let n = node; n; n = n.parentElement) layers.push(parse(getComputedStyle(n).backgroundColor));
  let base = parse(getComputedStyle(document.body).backgroundColor);
  if (base.a < 1) base = { r: 255, g: 255, b: 255, a: 1 };
  bg = base;
  for (const layer of layers.reverse()) if (layer.a > 0) bg = over(layer, bg);
  const fg = over(parse(getComputedStyle(node).color), bg);
  const lum = ({ r, g, b }) => [r, g, b].map((c) => c / 255).map((c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  const rgb = (c) => 'rgb(' + [c.r, c.g, c.b].map(Math.round).join(', ') + ')';
  return { ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, color: rgb(fg), background: rgb(bg),
    rawColor: getComputedStyle(node).color, rawBackground: getComputedStyle(node).backgroundColor };
})()`;

async function play(p, check, output) {
  const { click, js, wait, idle, cdp } = p;
  const shot = (label) => p.shot(join(output, p.tag + '-' + label + '.png'));
  const step = () => js(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId`);
  const waitStep = (id) => wait(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId === ${json(id)}`, 'tutorial step ' + id, 40000);
  const selected = () => js(readStore('m.selectedId()'));
  const pending = () => js(readStore('s.view.pending'));
  const rev = () => js(readStore('s.view.source.workRevision'));
  const paneOf = () => js(`(() => { const a = document.activeElement;
    if (!a || a === document.body) return 'body';
    if (a.closest('#tutorial-dock')) return 'dock';
    if (a.closest('#side')) return 'inspector';
    if (a.closest('#view25d-host')) return 'map';
    return 'other:' + (a.id || a.localName); })()`);
  async function key(name, shift = false) {
    const code = name === ' ' ? 'Space' : name.length > 1 ? name : /^\d$/.test(name) ? 'Digit' + name : 'Key' + name.toUpperCase();
    const vk = { Tab: 9, Escape: 27, ' ': 32, F6: 117 }[name] ?? name.toUpperCase().charCodeAt(0);
    const event = { key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
    await pause(120);
  }
  async function noOverflow(label) {
    const d = await js(`({ width: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, scroll: scrollX })`);
    assert.deepEqual(d, { width: p.width, doc: p.width, body: p.width, scroll: 0 }, label + ' horizontal overflow');
  }
  async function candidatesReady() {
    await idle();
    await wait(readStore('!s.busy && !s.batch && !s.queueRunning && s.candidateFilter.crop && s.candidates?.key === m.rootKey()'), 'candidates ready', 45000);
  }
  async function tabStepsTree(label) {
    await candidatesReady();
    const before = await selected();
    await key('Tab');
    const now = await until(async () => { const id = await selected(); return id && id !== before ? id : null; }, label, 35000);
    assert.equal(await paneOf(), 'map', label + ': focus stays on the map');
    return now;
  }
  async function draftOne() {
    const crop = await tabStepsTree('Tab selects the next candidate');
    await key('c');
    await wait(readStore(`s.view.areas[0].cropTreeIds.includes(${json(crop)})`), 'Crop Tree marked', 30000);
    await wait(`document.querySelector('.comp-rows input[data-draft]:not(:disabled)')`, 'selectable rivals', 30000);
    const rank = await js(`[...document.querySelectorAll('.comp-rows input[data-draft]')].findIndex((i) => !i.disabled) + 1`);
    await key(String(rank));
    const count = (await pending()).length;
    await key(' ');
    await wait(readStore(`!s.batch && !s.busy && s.view.pending.length === ${count + 1}`), 'Spacebar drafted the rival', 30000);
  }

  // ---- open the stored Stage 1 at Finish Rack 1 ----
  await wait(`document.getElementById('intro-screen').open`, 'opening introduction');
  for (let page = 0; page < 2; page++) await click(`[data-intro-page="${page}"] [data-intro-next]`);
  await click('[data-intro-page="2"] [data-intro-begin]');
  await click('#start-guided');
  await waitStep(START);
  await wait(`document.querySelector('#view25d-host canvas')`, 'live stand canvas', 90000);
  await wait("!document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden", 'uncovered stand', 60000);
  await wait(readStore('s.scenarioOneWoodland && s.view.areas.length === 2'), 'two-rack starter', 40000);
  const [rack1, rack2] = await js(readStore('m.allAreas().map((rack) => rack.areaId)'));
  if (!await js(readStore('s.overheadView'))) await key('t');
  await click('#overlays-toggle');
  await click('#cand-crop-toggle');
  await click('#overlays-close');
  await candidatesReady();
  await js(`(() => { window.__f6 = []; window.addEventListener('keydown', (e) => { if (e.key === 'F6') window.__f6.push(e.defaultPrevented); }); })()`);
  const f6Log = () => js('window.__f6.slice()');

  // ---- F6 / Shift+F6 pane switching; Tab locked on the map ----
  const host = await js(`(() => { const r = document.getElementById('view25d-host').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await p.press(host);
  await wait(`Boolean(document.activeElement?.closest('#view25d-host'))`, 'map focused by a press');
  await tabStepsTree('Tab on the map steps trees');
  const landing = async (pane) => {
    const r = await js(`(() => { const a = document.activeElement; return { visible: a.checkVisibility({ visibilityProperty: true }),
      disabled: Boolean(a.disabled), tag: a.localName, id: a.id || a.getAttribute('data-pane-button') || a.className }; })()`);
    assert.ok(r.visible && !r.disabled, pane + ' landing ' + json(r));
    return r;
  };
  await key('F6');
  assert.equal(await paneOf(), 'dock', 'F6 from the map lands in the tutorial card');
  const dockLanding = await landing('dock');
  const treeInPane = await selected();
  // Normal Tab inside the card: focus moves between its controls and never leaves the card; no tree is stepped.
  const dockCount = await js(`[...document.querySelectorAll('#tutorial-dock button, #tutorial-dock [href], #tutorial-dock summary, #tutorial-dock [tabindex]')]
    .filter((n) => !n.disabled && n.tabIndex >= 0 && n.checkVisibility({ visibilityProperty: true })).length`);
  const visitedDock = new Set();
  for (let i = 0; i < dockCount + 2; i++) {
    await key('Tab');
    assert.equal(await paneOf(), 'dock', 'Tab stays inside the card (press ' + (i + 1) + ')');
    visitedDock.add(await js(`document.activeElement.id || document.activeElement.className || document.activeElement.textContent.trim().slice(0, 20)`));
  }
  assert.ok(visitedDock.size >= Math.min(2, dockCount), 'Tab moved between card controls ' + json([...visitedDock]));
  await key('Tab', true);
  assert.equal(await paneOf(), 'dock', 'Shift+Tab stays inside the card');
  assert.equal(await selected(), treeInPane, 'Tab inside the card never steps a tree');
  await shot('f6-dock');
  await key('F6');
  assert.equal(await paneOf(), 'inspector', 'F6 from the card lands in the inspector');
  const inspectorLanding = await landing('inspector');
  await key('Tab');
  assert.equal(await paneOf(), 'inspector', 'Tab moves within the inspector');
  assert.equal(await selected(), treeInPane, 'Tab inside the inspector never steps a tree');
  await shot('f6-inspector');
  await key('F6');
  assert.equal(await paneOf(), 'map', 'F6 from the inspector returns to the map');
  await tabStepsTree('back on the map, Tab steps trees again (lock restored)');
  await key('F6', true);
  assert.equal(await paneOf(), 'inspector', 'Shift+F6 from the map goes back to the inspector');
  await key('F6', true);
  assert.equal(await paneOf(), 'dock', 'Shift+F6 from the inspector goes back to the card');
  await key('F6', true);
  assert.equal(await paneOf(), 'map', 'Shift+F6 from the card goes back to the map');
  // Card controls keep normal Tab navigation after a mouse click too.
  await click('#tutorial-show-how');
  const beforeTab = await selected();
  await key('Tab');
  assert.equal(await selected(), beforeTab);
  assert.equal(await paneOf(), 'dock');
  // Hidden panes are skipped in both directions: collapse the inspector, restore focus to the map without clicking a tree
  // (which would auto-expand the inspector), then verify F6 and Shift+F6 both go map ↔ card and skip the collapsed inspector.
  await click('#inspector-toggle');
  await wait(`document.getElementById('workspace').dataset.inspector === 'collapsed'`, 'inspector collapsed');
  await js(`document.getElementById('view25d-host').focus({ preventScroll: true })`);
  await wait(`Boolean(document.activeElement?.closest('#view25d-host'))`, 'map focused');
  assert.equal(await js(`document.getElementById('workspace').dataset.inspector`), 'collapsed', 'inspector stayed collapsed');
  await key('F6');
  assert.equal(await paneOf(), 'dock');
  await key('F6');
  assert.equal(await paneOf(), 'map', 'the collapsed inspector is skipped (forward)');
  await key('F6', true);
  assert.equal(await paneOf(), 'dock', 'the collapsed inspector is skipped (reverse)');
  await key('F6', true);
  assert.equal(await paneOf(), 'map', 'Shift+F6 from card returns to map with inspector collapsed');
  await click('#inspector-toggle');
  await wait(`document.getElementById('workspace').dataset.inspector === 'open'`, 'inspector open again');
  // The page takes F6 only when it handles it: with a dialog open (the ? keyboard guide) the browser keeps it.
  const handled = await f6Log();
  assert.ok(handled.length === 10 && handled.every(Boolean), 'all 10 handled F6/Shift+F6 presses were preventDefault-ed ' + json(handled));
  await key('?', true);
  await wait(`Boolean(document.querySelector('dialog[open]'))`, 'keyboard guide open');
  const help = await js(`document.querySelector('dialog[open]').innerText`);
  assert.match(help, /F6 \/ Shift \+ F6/);
  await key('F6');
  assert.equal((await f6Log()).at(-1), false, 'F6 with a dialog open is left to the browser');
  await key('Escape');
  await wait(`!document.querySelector('dialog[open]')`, 'keyboard guide closed');
  await noOverflow('F6');
  check(`F6 map → card (${dockLanding.id}) → inspector (${inspectorLanding.id}) → map, Shift+F6 back; Tab wraps inside panes, stays locked on the map; collapsed inspector skipped; preventDefault only when handled`);

  // ---- draft four Rack 1 Crop Trees (the step's goal) ----
  await p.press(host);
  // A centre click can pick a tree across the rack boundary. The lesson only accepts Rack 1.
  if (await js(readStore(`s.areaId === ${json(rack2)}`))) await key('q');
  await wait(readStore(`s.areaId === ${json(rack1)}`), 'drafting on Rack 1');
  const startRevision = await rev();
  for (let i = 0; i < 6 && (await step()) === START; i++) await draftOne();
  await waitStep('rack2-thinning');
  assert.equal(await rev(), startRevision, 'nothing executed while drafting');

  // ---- F-04: Extend auto-refresh on every entry path ----
  const previewRequests = () => js('0').then(() => cdp.events.filter((e) => e.method === 'Network.requestWillBeSent' &&
    e.params.request.url.includes('/extend-treatment/preview')).map((e) => JSON.parse(e.params.request.postData)));
  const ready = (source) => readStore(`s.extendTreatment?.open && s.extendTreatment.sourceRackId === ${json(source)} && !s.extendTreatment.pending && ` +
    `s.extendTreatment.key === m.rootKey() && (s.extendTreatment.preview || s.extendTreatment.catalogue || s.extendTreatment.refusal)`);
  const cardsShown = `document.querySelectorAll('[data-target-card="graphic"] .extend-stats').length > 0`;
  const opens = [];
  for (let i = 0; i < 3; i++) {
    const before = (await previewRequests()).length;
    await click('#extend-tab');
    await wait(ready(rack1), 'Extend read on open ' + (i + 1), 45000);
    await wait(cardsShown, 'target cards on open ' + (i + 1), 45000);
    const sent = (await previewRequests()).length - before;
    assert.ok(sent >= 1 && sent <= 2, 'open ' + (i + 1) + ' sent ' + sent + ' preview request(s) (catalogue + selection)');
    opens.push(sent);
    await click('[data-pane-button="rack"]');
    await wait(readStore('!s.extendTreatment'), 'Extend closed');
  }
  await click('#extend-tab');
  await wait(ready(rack1), 'Extend open again', 45000);
  // Source switch through the real select to empty Rack 2 (engine legitimately returns HTTP 409 refusal, stopping auto-retry),
  // then back to Rack 1 (which clears the refusal and auto-reads target cards cleanly).
  const switchSource = (value) => js(`(() => { const s = document.getElementById('extend-source'); s.value = ${json(value)};
    s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const beforeRack2 = cdp.events.length;
  await switchSource(rack2);
  await wait(ready(rack2), 'Extend read for the Rack 2 source', 45000);
  const rack2Refusal = await js(readStore('s.extendTreatment?.refusal || ""'));
  assert.ok(rack2Refusal.length > 0, 'empty Rack 2 reports a plain-English refusal rather than looping');
  const rack2Statuses = cdp.events.slice(beforeRack2)
    .filter((e) => e.method === 'Network.responseReceived' && e.params.response.url.includes('/extend-treatment/preview'))
    .map((e) => e.params.response.status);
  assert.deepEqual(rack2Statuses, [409], 'empty Rack 2 switch produced exactly one expected HTTP 409 refusal');
  await switchSource(rack1);
  await wait(ready(rack1), 'Extend read back on Rack 1', 45000);
  await wait(cardsShown, 'cards for Rack 1 again', 45000);
  // The F-04 race: the source is replaced twice in one task. The old guard queued a read for the first and dropped the second.
  const beforeRace = (await previewRequests()).length;
  await js(`(() => { const s = document.getElementById('extend-source');
    s.value = ${json(rack2)}; s.dispatchEvent(new Event('change', { bubbles: true }));
    s.value = ${json(rack1)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await wait(ready(rack1), 'the latest source (Rack 1) is read after a same-task replacement', 45000);
  await wait(cardsShown, 'cards after the same-task replacement', 45000);
  await pause(1500);
  const raceRequests = (await previewRequests()).slice(beforeRace);
  assert.ok(raceRequests.length >= 1 && raceRequests.length <= 3, 'no request storm: ' + raceRequests.length);
  assert.ok(raceRequests.every((r) => r.sourceRackId === rack1), 'only the latest source is read ' + json(raceRequests.map((r) => r.sourceRackId)));
  await noOverflow('Extend');
  await shot('extend-cards');
  check(`F-04 Extend read on 3 opens (${opens.join('/')} requests), a source switch and back, and a same-task replacement (${raceRequests.length} request(s), latest source only)`);

  // ---- F-02: highlighted Apply Marks & Stage Removals contrast ----
  await wait(`document.getElementById('extend-accept').dataset.nextAction === 'action' && !document.getElementById('extend-accept').disabled`, 'Apply carries the cue', 30000);
  await pause(400);
  const contrast = await js(CONTRAST('#extend-accept[data-next-action]'));
  console.log(`  [${p.tag}] #extend-accept[data-next-action] ${json(contrast)}`);
  assert.ok(contrast.ratio >= 4.5, 'WCAG AA contrast ' + json(contrast));
  await shot('extend-accept-contrast');
  check(`F-02 highlighted Apply Marks & Stage Removals contrast ${contrast.ratio}:1 (${contrast.color} on ${contrast.background}) ≥ 4.5:1`);

  // ---- direct Execute: no modal, a double click executes once ----
  await click('#extend-accept');
  await wait(readStore(`s.view.pending.some((o) => o.areaId === ${json(rack2)})`), 'Rack 2 orders accepted', 30000);
  await waitStep('prune');
  await click('#tutorial-continue');
  await waitStep('thinning-execute');
  if (!await js(`document.getElementById('approve')?.checkVisibility()`)) await click('#workplan-open');
  await click('#approve');
  await wait(`document.getElementById('execute')?.checkVisibility() && !document.getElementById('execute').disabled`, 'Execute available');
  assert.ok(await js(NO_EXECUTE_MODAL), 'no confirmation dialog in the page');
  const before = await rev();
  const point = await js(`(() => { const r = document.getElementById('execute').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  assert.ok(await js(NO_EXECUTE_MODAL), NO_EXECUTE_MODAL_LABEL);
  await wait(readStore(`!s.busy && s.view.source.workRevision >= ${before + 1}`), 'executed', 40000);
  await pause(1500);
  assert.equal(await rev(), before + 1, 'a double click executes exactly once');
  const executes = cdp.events.filter((e) => e.method === 'Network.requestWillBeSent' && e.params.request.url.includes('/plan/execute')).length;
  assert.equal(executes, 1, 'one Execute request');
  await waitStep('advance1');
  await noOverflow('Execute');
  await shot('executed');
  check('Execute on the approved plan runs directly: no modal, one request and one execution on a double click');

  // Chromium logs every HTTP 409 response to DevTools Log; only the single intentional empty-Rack-2 Extend preview 409 is allowed.
  const problems = p.problems();
  const expected409 = 'log: Failed to load resource: the server responded with a status of 409 (Conflict)';
  const expectedCount = problems.filter((entry) => entry === expected409).length;
  const unexpected = problems.filter((entry) => entry !== expected409);
  assert.equal(expectedCount, 1, 'exactly one expected 409 browser log from the empty-Rack-2 Extend switch: ' + json(problems));
  assert.deepEqual(unexpected, [], 'zero unexpected page or console errors');
  check('zero unexpected page or console errors (1 intentional HTTP 409 verified on empty-Rack-2 Extend switch)');
}

await mkdir(resolve(directory), { recursive: true });
console.log(chromiumVersion());
let failures = 0;
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number);
  const scratch = await makeScratch();
  let passed = 0;
  const check = (label) => console.log(`PASS [${size}] ${++passed} ${label}`);
  try {
    await withServer(scratch, size, async (url) => {
      await prepareStarter(url);
      return withPage(scratch, width, height, size, url, async (p) => {
        try { await play(p, check, resolve(directory)); }
        catch (error) {
          await p.shot(join(resolve(directory), size + '-failure.png'));
          console.error(p.problems());
          throw error;
        }
      }, resolve(directory), { webgl: true, beforeNavigate: seedProgress });
    },
    (ok, label, detail) => { if (ok) check(label); else { failures++; console.error(`FAIL [${size}] ${label}`, detail); } });
  } catch (error) {
    failures++;
    console.error(`FAIL [${size}] ${error.stack || error}`);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  console.log(`${size}: ${passed} checks passed`);
}
if (failures) process.exitCode = 1;
