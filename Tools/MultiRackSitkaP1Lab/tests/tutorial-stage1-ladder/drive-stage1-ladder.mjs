// Build the Release UI first. Run with an external evidence directory and, optionally, one or both viewports.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { chromiumVersion, makeScratch, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { TUTORIAL_STORAGE_KEY } from '../shared/tutorial-opening.mjs';

const [directory, ...requested] = process.argv.slice(2);
assert.ok(directory, 'provide a directory for screenshots and browser logs');
const output = resolve(directory);
const sizes = requested.length ? requested : ['1920x1080', '1280x720'];
// Playtest controls pass (2026-12-14): the ladder drafts the whole first thinning (B one tree, C the rest of Rack 1, D Rack 2)
// and E approves and executes it once.
const stepIds = ['inspect', 'rack1-first-release', 'rack1-framework', 'rack2-thinning', 'thinning-execute'];
const stepSelector = '[data-tutorial-step]';
const json = JSON.stringify;
const moduleAt = (name) => `await import(new URL(${json('multi/' + name)}, location.href))`;
const readStore = (body) => `(async () => { const m = ${moduleAt('store.js')}; const s = m.state; return ${body}; })()`;

// Start at the ladder using the exact persisted shape for a returning player. All four steps then use the real session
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

async function play(p, extended, pass) {
  const { click, js, wait, idle, cdp } = p;
  const step = () => js(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStep`);
  const waitStep = (id) => wait(`document.querySelector(${json(stepSelector)})?.dataset.tutorialStep === ${json(id)}`, 'tutorial step ' + id, 30000);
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
    await wait(readStore('!(s.candidateFilter.crop || s.candidateFilter.habitat) || s.candidates?.key === m.rootKey()'), 'current candidate list', 30000);
    const before = await selected();
    await key('Tab');
    return until(async () => {
      const current = await selected();
      return current && current !== before ? current : null;
    }, 'Tab selects the next candidate', 15000);
  }
  const overlays = () => click('#overlays-toggle');
  async function showCandidates() {
    await overlays();
    await click('#cand-crop-toggle');
    await wait(readStore('s.candidateFilter.crop && Boolean(m.selectedId()) && s.candidates?.key === m.rootKey()'), 'crop candidates ready', 35000);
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
    await click('#execute-confirm');
    await wait(readStore(`!s.busy && s.view.source.workRevision === ${before + 1}`), 'new work execution recorded', 40000);
  }

  await wait(`document.getElementById('intro-screen').open`, 'opening introduction');
  for (let page = 0; page < 3; page++) await click(`[data-intro-page="${page}"] [data-intro-next]`);
  await click('[data-intro-page="3"] [data-intro-begin]');
  await click('#start-guided');
  await waitStep(stepIds[0]);
  await wait(`document.querySelector('#view25d-host canvas')`, 'live stand canvas', 90000);
  await wait(readStore('s.scenarioOneWoodland && s.view.areas.length === 2'), 'two-rack starter', 40000);
  const [rack1, rack2] = await js(readStore('m.allAreas().map((rack) => rack.areaId)'));
  assert.equal(await focus(), rack1);
  const legend = await js(`(async () => { const m = ${moduleAt('map/view25d/turntable.js')};
    return m.STAND_INSPECTION_RING_LEGEND.map(({ key, label, colour, dashed }) => [key, label, colour, dashed ? 'dashed' : 'solid']); })()`);
  const swatches = await js(`[...document.querySelectorAll('[data-tutorial-ring]')].map((row) => {
    const ring = row.firstElementChild, css = getComputedStyle(ring);
    return [row.dataset.tutorialRing, row.textContent, ring.style.getPropertyValue('--tutorial-ring-colour'), css.borderTopStyle];
  })`);
  assert.deepEqual(swatches, legend);
  assert.equal(await js(`[...document.querySelectorAll('[data-tutorial-ring] span')].every((ring) => ring.checkVisibility() && getComputedStyle(ring).borderRadius === '50%')`), true);
  pass(`A shows all ${legend.length} Stand Inspection swatches with exact colours and line styles`);
  await verifyLayout('A');
  await screenshot('a-ring-key');
  await showCandidates();
  assert.equal(await js(readStore('m.livingIn(s.areaId, m.selectedId()) && !s.view.areas[0].cropTreeIds.includes(m.selectedId())')), true);
  if (extended) await click('#crop-inspect-open');
  else await key('i');
  await waitStep(stepIds[1]);
  assert.equal(await inspectionOpen(), true);
  pass('A advances after inspecting a living tree without a Crop Tree mark');
  await verifyLayout('B');
  await key('Escape');
  await wait(`document.getElementById('crop-inspect-bar').hidden`, 'inspection closed for the tutorial card capture');
  await screenshot('b-fast-rhythm');
  await key('i');
  await wait(readStore('s.standInspection.open'), 'inspection reopened to practise');

  const startRevision = await rev();
  const firstCrop = await tab();
  assert.equal(await inspectionOpen(), true);
  assert.equal(await focus(), rack1);
  const firstRival = await queueOneRival(rack1, firstCrop);
  await waitStep(stepIds[2]);
  assert.equal(await inspectionOpen(), true);
  assert.equal(await rev(), startRevision, 'nothing executed');
  assert.notEqual(await js(`document.getElementById('side').dataset.pane`), 'plan', 'the Work Plan does not open after one tree');
  assert.equal(await js(`Boolean(document.querySelector('#approve.next-action, #execute.next-action'))`), false, 'nothing points at Approve or Execute');
  assert.ok((await pending()).some((order) => order.treeId === firstRival), 'the rival waits in the draft Work Plan');
  pass('B keeps inspection open through Tab, C, rank and Spacebar, and advances on the drafted release without Approve or Execute');
  if (await inspectionOpen()) await key('Escape');
  await wait(`document.getElementById('crop-inspect-bar').hidden`, 'inspection closed');
  const saved = await js(`JSON.parse(localStorage.getItem(${json(TUTORIAL_STORAGE_KEY)})).lessons[${json(LESSON.lessonId)}]`);
  assert.ok(saved.completedStepIds.includes(stepIds[0]));
  assert.equal(await step(), stepIds[2]);
  pass('Closing inspection leaves A completed');
  assert.equal(await progressValue('crops-queued'), 1);
  await verifyLayout('C');
  await screenshot('c-rack1-progress');

  // Tab with the overlay button focused uses the normal candidate navigation outside inspection.
  for (let i = 0; i < 3; i++) {
    await js(`document.getElementById('overlays-toggle').focus()`);
    const crop = await tab();
    await queueOneRival(rack1, crop);
  }
  await waitStep(stepIds[3]);
  assert.equal(await rev(), startRevision, 'still nothing executed');
  assert.equal((await pending()).filter((order) => order.areaId === rack1).length, 4);
  pass('C counts four distinct drafted Rack 1 Crop Trees and advances without an execution');

  const choice = await js(`document.querySelector(${json(stepSelector)}).textContent`);
  assert.match(choice, /Q or E/);
  assert.match(choice, /Extend Treatment.*Rack 1 draft as a sample/);
  assert.match(choice, /same draft Work Plan/);
  pass('D presents both choices and the sample-rack workflow on the draft');
  await verifyLayout('D');
  await screenshot('d-rack2-choices');
  if (extended) {
    await click('#tutorial-extend');
    await wait(shown('#extend-preview'), 'existing Extend Treatment panel is open');
    assert.equal(await js(`document.getElementById('extend-source').value`), rack1);
    await click('#extend-preview');
    await wait(shown('#extend-accept'), 'Rack 2 receives a proposal', 45000);
    await screenshot('d-extend-preview');
    const before = await rev();
    await click('#extend-accept');
    await wait(readStore(`s.view.pending.some((order) => order.areaId === ${json(rack2)})`), 'Rack 2 orders accepted', 30000);
    assert.equal(await rev(), before);
  } else {
    if (await js(`document.getElementById('side').dataset.pane === 'plan'`)) await key('r');
    await key('e');
    await wait(readStore(`s.areaId === ${json(rack2)}`), 'E switches to Rack 2');
    await js(`document.getElementById('overlays-toggle').focus()`);
    await queueOneRival(rack2, await tab());
  }
  await waitStep(stepIds[4]);
  assert.equal(await rev(), startRevision, 'Rack 2 joined the same draft; nothing executed yet');
  pass(`D adds Rack 2 to the same draft via ${extended ? 'Extend Treatment' : 'manual release'} and moves to the single review step`);

  const review = await js(`document.querySelector(${json(stepSelector)}).textContent`);
  assert.match(review, /Review, Approve & Execute/);
  assert.match(review, /15–20%.*7–12%/);
  await verifyLayout('E');
  await screenshot('e-review-execute');
  const queuedRack1 = (await pending()).filter((order) => order.areaId === rack1).map((order) => order.treeId).sort();
  await approveAndExecute(async () => assert.equal(await step(), stepIds[4]));
  await waitStep('advance1');
  assert.equal(await rev(), startRevision + 1, 'exactly one execution');
  assert.deepEqual((await executedIn(rack1)).map((fell) => fell.treeId).sort(), queuedRack1, 'the one execution carried all of Rack 1');
  assert.ok((await executedIn(rack2)).length > 0, 'and Rack 2');
  pass('E approves and executes both racks once and advances to Year 4');
  await verifyLayout('Year 4');
  assert.deepEqual(p.problems(), []);
  pass('zero page or console errors');
}

await mkdir(output, { recursive: true });
console.log(chromiumVersion());
let failures = 0;
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number);
  assert.ok(width && height, 'expected a viewport in WIDTHxHEIGHT form');
  const scratch = await makeScratch();
  let passed = 0;
  let failed = 0;
  const pass = (message) => { passed++; console.log(`PASS [${size}] ${message}`); };
  try {
    await withServer(scratch, size, (url) => withPage(scratch, width, height, size, url,
      (p) => play(p, width === 1280, pass), output, { webgl: true, beforeNavigate: seedProgress }),
    (ok, message, detail) => { if (ok) pass(message); else { failed++; console.error(`FAIL [${size}] ${message}`, detail); } });
  } catch (error) {
    failed++;
    console.error(`FAIL [${size}] ${error.stack || error}`);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  failures += failed;
  console.log(`${size}: ${passed} passed, ${failed} failed`);
}
process.exitCode = failures ? 1 : 0;
