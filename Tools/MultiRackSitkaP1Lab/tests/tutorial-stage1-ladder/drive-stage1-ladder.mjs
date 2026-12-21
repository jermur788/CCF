// Build the Release UI first. Run with an external evidence directory and, optionally, one or both viewports.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { chromiumVersion, makeScratch, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { prepareStarter } from '../shared/starter-session.mjs';
import { TUTORIAL_STORAGE_KEY } from '../shared/tutorial-opening.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const [directory, ...requested] = process.argv.slice(2);
assert.ok(directory, 'provide a directory for screenshots and browser logs');

const sizes = requested.length ? requested : ['1920x1080', '1280x720'];
// Playtest controls pass (2026-12-14): the ladder drafts the whole first thinning and approves and executes it once.
// Wave 4 review cleanup (F-01): Stage 1 now has 15 steps. There is no Stand Inspection visit and no separate first-release step,
// so the ladder is now B = Finish Rack 1 (four drafted Crop Trees, Overhead), D = Rack 2 (Extend tab with automatic target
// cards, or a manual release) and E = one direct Approve → Execute (no confirmation dialog).
const stepIds = ['rack1-framework', 'rack2-thinning', 'thinning-execute'];
const stepSelector = '[data-tutorial-step-id]';
const json = JSON.stringify;
const moduleAt = (name) => `await import(new URL(${json('multi/' + name)}, location.href))`;
const readStore = (body) => `(async () => { const m = ${moduleAt('store.js')}; const s = m.state; return ${body}; })()`;

// Start at the ladder using the exact persisted shape for a returning player. The resumed steps use the real session
// and UI, through the Scenario 1 menu entry. Earlier lesson work is outside this focused fixture.
async function seedProgress(cdp) {
  const seed = { schemaVersion: 1, opening: 'guided', activeLessonId: null, simplifyOverride: false, lessons: {
    [LESSON.lessonId]: { completedStepIds: LESSON.steps.slice(0, LESSON.steps.findIndex((step) => step.id === stepIds[0])).map((step) => step.id),
      completed: false, activeStepId: stepIds[0], baselines: {}, thenSnapshot: null },
  } };
  const key = json(TUTORIAL_STORAGE_KEY);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `if (!localStorage.getItem(${key})) localStorage.setItem(${key}, ${json(json(seed))});`,
  });
}

async function play(p, extended, pass, full, assert, output) {
  const icons = new Set();
  async function audit(id) {
    await waitStep(id);
    const result = await js(`(() => {
      const dock = document.querySelector('#tutorial-dock');
      const icons = Array.from(dock.querySelectorAll('svg[data-tutorial-icon]'));
      const broken = icons.filter(i => {
        const [,,width,height] = i.getAttribute('viewBox').split(' ').map(Number);
        const box = i.getBoundingClientRect();
        return i.getAttribute('aria-hidden') !== 'true' || i.getAttribute('focusable') !== 'false' ||
          !i.parentElement.querySelector('span')?.textContent.trim() || height !== 20 ||
          (i.checkVisibility() && (box.height !== 20 || Math.abs(box.width-width) > .01)) ||
          i.querySelector('path')?.getAttribute('stroke') !== '#f5d57a';
      });
      const raw = [];
      const walker = document.createTreeWalker(dock, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        // Wave 4: the fast-rhythm rows label actions in plain words beside their own key badges ([data-no-controls]).
        if (!node.parentElement.closest('svg, .tutorial-control, [data-no-controls]') &&
          /\\b(Tab|G|(?<!Class )C|H|1–5|Spacebar|T|Q|E|W A S D|[Rr]ight-click|[Ll]eft-click|wheel|Overlays|Rack(?= tab)|Retain as Crop Tree|Extend Treatment|Work Plan|Advance Year)\\b/.test(node.data)) raw.push(node.data);
      }
      const overflow = [...dock.querySelectorAll('.tutorial-step, #learn-step, .tutorial-control, .tutorial-step-note')]
        .filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1);
      return { raw, names: icons.map(i=>i.dataset.tutorialIcon), broken: broken.map(i=>i.outerHTML),
        overflow: overflow.map(n=>n.className), total: +dock.querySelector('.tutorial-progress').dataset.stepTotal,
        index: +dock.querySelector('.tutorial-progress').dataset.stepIndex };
    })()`);
    assert.deepEqual(result.broken, []);
    assert.deepEqual(result.raw, []);
    assert.deepEqual(result.overflow, []);
    assert.equal(result.total, LESSON.steps.length);
    assert.equal(result.index, LESSON.steps.findIndex(s=>s.id===id)+1);
    result.names.forEach(name => icons.add(name));
    await verifyLayout(id);
  }
  const { click, js, wait, idle, cdp } = p;
  const step = () => js(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId`);
  const waitStep = (id) => wait(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStepId === ${json(id)}`, 'tutorial step ' + id, 30000);
  const shown = (selector) => `document.querySelector(${json(selector)})?.checkVisibility()`;
  const inspectionOpen = () => js(readStore('s.standInspection.open'));
  const focus = () => js(readStore('s.areaId'));
  const selected = () => js(readStore('m.selectedId()'));
  const pending = () => js(readStore('s.view.pending'));
  const rev = () => js(readStore('s.view.source.workRevision'));
  const progressValue = (key) => js(`Number(document.querySelector('[data-progress-key="${key}"]')?.dataset.value)`);
  const executedIn = (rack) => js(readStore(`s.view.events.at(-1)?.areas.find((rack) => rack.areaId === ${json(rack)})?.fells || []`));
  async function key(name) {
    const code = name === ' ' ? 'Space' : name.length > 1 ? name : /^\d$/.test(name) ? 'Digit' + name : 'Key' + name.toUpperCase();
    const vk = { Tab: 9, Escape: 27, ' ': 32 }[name] ?? name.toUpperCase().charCodeAt(0);
    const event = { key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
    await cdp.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
  }
  async function verifyLayout(label) {
    const dimensions = await js(`({ width: innerWidth, height: innerHeight, doc: document.documentElement.scrollWidth,
      body: document.body.scrollWidth, scroll: scrollX })`);
    assert.deepEqual(dimensions, { width: p.width, height: p.height, doc: p.width, body: p.width, scroll: 0 });
    pass(label + ' fits the viewport without page-wide horizontal scroll');
  }
  async function screenshot(label) {
    await p.shot(join(output, p.tag + '-' + label + '.png'));
  }
  async function tab() {
    await idle();
    // The candidate list is read again after every mark; Tab steps once it is current (before that it says "Reading").
    await wait(readStore('!s.busy && !s.batch && !s.queueRunning && s.candidateFilter.crop && s.candidates?.key === m.rootKey()'), 'ready for candidate input', 45000);
    await wait("document.activeElement === document.body || document.activeElement?.closest('#overlays-toggle, #overlays-panel')", 'focus on candidate controls');
    const before = await selected();
    await key('Tab');
    return until(async () => {
      const current = await selected();
      return current && current !== before ? current : null;
    }, 'Tab selects the next candidate', 35000);
  }
  const overlays = () => click('#overlays-toggle');
  async function showCandidates() {
    await overlays();
    if (!await js(readStore('s.candidateFilter.crop'))) await click('#cand-crop-toggle');
    await wait(readStore('s.candidateFilter.crop && s.candidates?.key === m.rootKey()'), 'crop candidates ready', 35000);
    if (!await selected()) await tab();
    assert.ok(await js(readStore('s.candidates.crop.some(c => c.areaId === s.areaId && c.treeId === m.selectedId())')));
    await click('#overlays-close');
  }
  async function queueOneRival(rack, tree) {
    await key('c');
    await wait(readStore(`s.view.areas.find((rack) => rack.areaId === ${json(rack)})?.cropTreeIds.includes(${json(tree)})`), 'Crop Tree marked', 30000);
    await wait(`document.querySelector('.comp-rows input[data-draft]:not(:disabled)')`, 'selectable rivals', 30000);
    const rank = await js(`[...document.querySelectorAll('.comp-rows input[data-draft]')].findIndex((input) => !input.disabled) + 1`);
    const rival = await js(`document.querySelectorAll('.comp-rows input[data-draft]')[${rank - 1}].dataset.draft`);
    await key(String(rank));
    await wait(`document.querySelector('.comp-rows input[data-draft="${rival}"]')?.checked`, 'ranking shortcut ticked its rival', 20000);
    const count = (await pending()).length;
    await key(' ');
    await wait(readStore(`!s.batch && !s.busy && s.view.pending.length === ${count + 1}`), 'Spacebar added the rival', 30000);
    assert.ok((await pending()).some((order) => order.areaId === rack && order.treeId === rival));
    return rival;
  }
  async function approveAndExecute(verifyApproved = async () => {}) {
    if (!await js(shown('#approve'))) await click('#workplan-open');
    const before = await rev();
    await click('#approve');
    await wait(shown('#execute'), 'Execute available');
    await verifyApproved();
    await click('#execute');
    await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
    await wait(readStore(`!s.busy && s.view.source.workRevision === ${before + 1}`), 'new work execution recorded', 40000);
  }

  await wait(`document.getElementById('intro-screen').open`, 'opening introduction');
  for (let page = 0; page < 2; page++) await click(`[data-intro-page="${page}"] [data-intro-next]`);
  await click('[data-intro-page="2"] [data-intro-begin]');
  await click('#start-guided');
  if (full) await click('[data-briefing-begin]');
  await waitStep(full ? 'camera' : stepIds[0]);
  await wait(`document.querySelector('#view25d-host canvas')`, 'live stand canvas', 90000);
  await wait("!document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden", 'uncovered stand', 60000);
  await wait(readStore('s.scenarioOneWoodland && s.view.areas.length === 2'), 'two-rack starter', 40000);
  const [rack1, rack2] = await js(readStore('m.allAreas().map((rack) => rack.areaId)'));
  assert.equal(await focus(), rack1);
  if (full) {
    await audit('camera');
    await click('#tutorial-show-how');
    await screenshot('01-camera');
    await key('t');
    await wait(readStore('s.overheadView && !m.selectedId()'), 'whole woodland overhead');
    for (const id of ['observe', 'trees', 'crop']) {
      await click('#tutorial-continue');
      await audit(id);
      await screenshot(id);
    }
    await wait(shown('#tutorial-example'), 'live example');
    await audit('crop');
    assert.equal(await js("document.getElementById('active-rack').innerText"), 'Active Rack 1');
    assert.equal(await js("document.querySelector('.tutorial-spotlight').id"), 'overlays-toggle');
    await screenshot('crop-with-example');
    await key('e');
    await wait(readStore('s.areaId === ' + json(rack2)), 'Rack 2');
    await showCandidates();
    await key('c');
    await wait("document.getElementById('alert').textContent.includes('Crop Tree not marked')", 'Rack 2 rejection');
    assert.equal(await step(), 'crop');
    assert.deepEqual(await js(readStore('s.view.areas[1].cropTreeIds')), []);
    await screenshot('wrong-rack');
    if (await js(shown('#alert .alert-dismiss'))) await click('#alert .alert-dismiss');
    await key('q');
    await wait(readStore('s.areaId === ' + json(rack1)), 'Rack 1');
    await showCandidates();
    await click('#tutorial-example');
    await wait(readStore('s.overheadView && m.selectedId() && s.tutorialHalo?.treeId === m.selectedId()'), 'example centred');
    const example = await selected();
    assert.equal(await js(readStore('s.view.areas[0].trees.some(t=>t.treeId===m.selectedId() && t.isCropCandidate)')), true);
    assert.equal(await js(shown('.tutorial-example-marker')), true);
    await wait("import('./multi/map/view25d/adapter.js').then(m=>m.getActiveView25dDiagnostics().camera.elevationDeg>89.9)", 'straight overhead');
    assert.equal(await js("document.querySelector('.tutorial-example-marker').textContent"), 'Good first example');
    await screenshot('good-first-example');
    await click('#overlays-toggle');
    // Step past the candidate whose five rivals are all below it on this starter.
    await tab();
    const alternate = await tab();
    await click('#overlays-close');
    assert.notEqual(alternate, example);
    await click('#crop-button');
    await audit('mark');
    await wait(shown('.field-tags button'), 'alternative Field Tags');
    assert.equal(await selected(), alternate);
    await wait(shown('#tutorial-example'), 'example remains optional after retaining a different tree');
    assert.equal(await js(readStore('s.tutorialHalo.treeId')), example);
    await screenshot('propose');
    await click('.comp-rows input[data-draft]:not(:disabled)');
    await click('#add-button');
    await audit('habitat');
    assert.equal((await pending()).length, 1);
    assert.equal(await js(readStore('s.view.areas[0].cropTreeIds.includes('+json(alternate)+')')), true);
    pass('Rack 2 rejected, live Rack 1 spotlight and alternate release via Tree tab');
    await screenshot('habitat');
    await click('#overlays-toggle');
    await click('#cand-crop-toggle');
    await wait(readStore('!s.candidateFilter.crop'), 'crop halos off');
    await click('#cand-habitat-toggle');
    await wait(readStore('s.candidateFilter.habitat && s.candidates?.habitat?.some(t=>t.treeId===m.selectedId())'), 'habitat candidate');
    await click('#overlays-close');
    await key('h');
    await waitStep('walk-mark');
    // No host. Pick another available stem directly when the highlighted Habitat Tree is already retained.
    await js(readStore(`(() => {
      const area = s.view.areas[0];
      const tree = area.trees.find(t => t.isLiving && !t.isCropCandidate && !area.habitatTreeIds.includes(t.treeId) &&
        !area.cropTreeIds.includes(t.treeId) && !s.view.pending.some(o => o.treeId === t.treeId));
      m.hooks.focusTutorialExample({ areaId: area.areaId, treeId: tree.treeId });
    })()`));
    await click('#habitat-button');
    await showCandidates();
    await click('#crop-button');
    for (let n = 0; n < 2; n++) await click('.comp-rows input[data-draft]:enabled:not(:checked)');
    await click('#add-button');
    await waitStep('walk-review');
    await click('#tutorial-continue');
    await waitStep(stepIds[0]);
  } else {
    await showCandidates();
    assert.equal(await js(readStore('m.livingIn(s.areaId, m.selectedId()) && !s.view.areas[0].cropTreeIds.includes(m.selectedId())')), true);
  }
  assert.equal(await js(shown('#tutorial-next')), undefined);
  // Wave 4: Finish Rack 1 follows the practice review in Overhead: no Stand Inspection visit, no ring key.
  assert.equal(await step(), stepIds[0]);
  assert.equal(await inspectionOpen(), false);
  assert.equal(await js(`document.querySelectorAll('[data-tutorial-ring]').length`), 0, 'no Stand Inspection ring key on the card');
  assert.equal(await js(shown('[data-tutorial-rhythm]')), true, 'the fast-rhythm rows are on Finish Rack 1');
  await audit(stepIds[0]);
  pass('A reaches Finish Rack 1 with no Stand Inspection visit');
  await screenshot('a-finish-rack1');
  if (!await js(readStore('s.overheadView'))) {
    if (full) await click('#view25d-overhead');
    else await key('t');
  }
  await wait(readStore('s.overheadView'), 'overhead');
  await wait("import('./multi/map/view25d/adapter.js').then(m=>{const c=m.getActiveView25dDiagnostics().camera;return c.overhead && !c.snap.animating && c.elevationDeg>89.9})", 'settled overhead camera');
  await click('#overlays-toggle');
  const startRevision = await rev();
  const firstCrop = await tab();
  await click('#overlays-close');
  assert.equal(await inspectionOpen(), false);
  assert.equal(await focus(), rack1);
  const firstRival = await queueOneRival(rack1, firstCrop);
  assert.equal(await js(readStore('s.overheadView && !s.standInspection.open')), true);
  assert.equal(await rev(), startRevision, 'nothing executed');
  assert.notEqual(await js(`document.getElementById('side').dataset.pane`), 'plan', 'the Work Plan does not open after one tree');
  assert.equal(await js(`Boolean(document.querySelector('#approve.next-action, #execute.next-action'))`), false, 'nothing points at Approve or Execute');
  assert.ok((await pending()).some((order) => order.treeId === firstRival), 'the rival waits in the draft Work Plan');
  pass('B stays Overhead through Tab, C, rank and Spacebar, and drafts the release without Approve or Execute');
  const saved = await js(`JSON.parse(localStorage.getItem(${json(TUTORIAL_STORAGE_KEY)})).lessons[${json(LESSON.lessonId)}]`);
  assert.ok(saved.completedStepIds.includes('habitat'), 'the steps before Finish Rack 1 are stored as completed');
  assert.equal(await progressValue('crops-queued'), full ? 3 : 1);
  await verifyLayout('B');
  await screenshot('b-rack1-progress');

  // Tab with the overlay button focused uses the normal candidate navigation.
  for (let i = 0; i < 6 && (await step()) === stepIds[0]; i++) {
    const crop = await tab();
    await queueOneRival(rack1, crop);
  }
  await audit(stepIds[1]);
  assert.equal(await rev(), startRevision, 'still nothing executed');
  assert.equal((await pending()).filter((order) => order.areaId === rack1).length, full ? 5 : 4);
  pass('C counts four distinct drafted Rack 1 Crop Trees and advances without an execution');

  const choice = await js(`(() => {const node=document.querySelector(${json(stepSelector)}).cloneNode(true); node.querySelectorAll('svg').forEach(i=>i.remove()); return node.textContent})()`);
  assert.match(choice, /Extend tab/);
  assert.match(choice, /Rack 1, your draft, is already the source sample/);
  assert.match(choice, /same draft Work Plan/);
  assert.equal(await js(`Boolean(document.getElementById('tutorial-extend'))`), false, 'no Open Extend Treatment button on the card (Wave 4)');
  pass('D presents the Extend tab and the sample-rack workflow on the draft');
  await verifyLayout('D');
  await screenshot('d-rack2-choices');
  if (extended) {
    await click('#extend-tab');
    await wait(`document.getElementById('side').dataset.pane === 'extend'`, 'Extend Treatment panel is open');
    assert.equal(await js(`document.getElementById('extend-source').value`), rack1);
    // Wave 4: the proposal is read at once; Preview returns only as Try again after a refusal.
    await wait(readStore("s.extendTreatment?.preview && !s.extendTreatment.pending"), 'Rack 2 receives a proposal', 45000);
    assert.equal(await js(`document.getElementById('extend-preview').hidden`), true);
    assert.equal(await js("document.getElementById('side').dataset.pane"), 'extend');
    await screenshot('d-extend-preview');
    const before = await rev();
    await click('#extend-accept');
    await wait(readStore(`s.view.pending.some((order) => order.areaId === ${json(rack2)})`), 'Rack 2 orders accepted', 30000);
    assert.equal(await rev(), before);
  } else {
    if (await js(`document.getElementById('side').dataset.pane === 'plan'`)) await key('r');
    await key('e');
    await wait(readStore(`s.areaId === ${json(rack2)}`), 'E switches to Rack 2');
    await showCandidates();
    await click('#overlays-toggle');
    const tree = await tab();
    await click('#overlays-close');
    await queueOneRival(rack2, tree);
  }
  await audit('prune');
  assert.equal(await js("document.querySelector('.tutorial-why .tutorial-ency-link').dataset.encyclopediaTopic"), 'crop-trees');
  assert.equal(await rev(), startRevision, 'the optional prune step leaves execution to the player');
  await click('#tutorial-continue');
  await audit(stepIds[2]);
  assert.equal(await rev(), startRevision, 'Rack 2 joined the same draft; nothing executed yet');
  pass(`D adds Rack 2 to the same draft via ${extended ? 'Extend Treatment' : 'manual release'} and moves to the single review step`);

  const review = await js(`document.querySelector(${json(stepSelector)}).textContent`);
  assert.match(review, /Review, Approve & Execute/);
  assert.match(review, /15–20%.*7–12%/);
  await verifyLayout('E');
  await screenshot('e-review-execute');
  const queuedRack1 = (await pending()).filter((order) => order.areaId === rack1).map((order) => order.treeId).sort();
  await approveAndExecute(async () => assert.equal(await step(), stepIds[2]));
  await waitStep('advance1');
  assert.equal(await rev(), startRevision + 1, 'exactly one execution');
  assert.deepEqual((await executedIn(rack1)).map((fell) => fell.treeId).sort(), queuedRack1, 'the one execution carried all of Rack 1');
  assert.ok((await executedIn(rack2)).length > 0, 'and Rack 2');
  pass('E approves and executes both racks once, directly (no confirmation dialog), and moves on to Year 4');
  await audit('advance1');
  await screenshot('advance');
  if (full) {
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await audit('growthResponse');
    assert.equal(await js(readStore('s.view.source.ecologicalYear')), 4);
    assert.equal(await js(readStore('s.historyOpen')), false);
    await wait(shown('#history .recovery-line'), 'Results chart');
    assert.equal(await js("document.querySelectorAll('#history .recovery-line').length"), 2);
    const copy = await js("document.querySelector('#learn-step').innerText + document.querySelector('#history').innerText");
    assert.match(copy, /Mean DBH gain/);
    assert.match(copy, /Stems removed/);
    assert.match(copy, /crown space/i);
    assert.doesNotMatch(copy, /quadratic|MA-[AB]-/i);
    assert.equal(await js(shown('#history-open')), true);
    await screenshot('snapshot');
    await click('#tutorial-continue');
    await wait(shown('.tutorial-complete'), 'Stage 1 complete');
    assert.equal(await js(readStore('s.historyOpen')), false);
    assert.doesNotMatch(await js("document.querySelector('#history').innerText"), /quadratic|MA-[AB]-/i);
    await screenshot('complete');
    // Rack 1 is named in the instructions. The spotlight points straight to Overlays. Check the key and action icons in the cards separately.
    const required = 'tab g c h 1 2 3 4 5 spacebar t q e w a s d plus minus arrow-up arrow-left arrow-down arrow-right left-click right-click wheel drag-orbit overlays retain-as-crop-tree work-plan advance-year'.split(' ');
    assert.deepEqual(required.filter(name=>!icons.has(name)), []);
    pass(`All ${required.length} control variants, Year 4 Review Snapshot and completion without History`);
  }
  assert.deepEqual(p.problems(), []);
  pass('zero page or console errors');
}

export async function drive(full, output = resolve(directory)) {
  await mkdir(output, { recursive: true });
  console.log(chromiumVersion());
  let failures = 0;
  const results = new Map();
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    assert.ok(width && height, 'expected a viewport in WIDTHxHEIGHT form');
    const scratch = await makeScratch();
    let assertions = 0;
    const counted = new Proxy(assert, { get(target, name) {
      return (...args) => { target[name](...args); assertions++; };
    } });
    let passed = 0;
    let failed = 0;
    const pass = (message) => { passed++; console.log(`PASS [${size}] ${message}`); };
    try {
      await withServer(scratch, size, async (url) => {
        if (!full) await prepareStarter(url);
        return withPage(scratch, width, height, size, url, async (p) => {
          try { await play(p, full || width === 1280, pass, full, counted, output); }
          catch (error) {
            await p.shot(join(output, size + '-failure.png'));
            console.error(await p.js("document.querySelector('#learn-step').innerText"), p.problems());
            throw error;
          }
        }, output, { webgl: true, beforeNavigate: full ? undefined : seedProgress });
      },
      (ok, message, detail) => { if (ok) pass(message); else { failed++; console.error(`FAIL [${size}] ${message}`, detail); } });
    } catch (error) {
      failed++;
      console.error(`FAIL [${size}] ${error.stack || error}`);
    } finally {
      await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
    }
    failures += failed;
    results.set(size, { assertions, passed, failed });
    console.log(`${size}: ${assertions} assertions, ${passed} groups passed, ${failed} failed`);
  }
  if (failures) process.exitCode = 1;
  return results;
}

if (import.meta.main) await drive(false);
