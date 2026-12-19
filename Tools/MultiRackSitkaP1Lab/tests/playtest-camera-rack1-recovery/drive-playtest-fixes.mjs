import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { chromiumVersion, makeScratch, pause, until, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';
import { TUTORIAL_STORAGE_KEY } from '../shared/tutorial-opening.mjs';

const [directory, size] = process.argv.slice(2);
assert.ok(directory && /^(1920x1080|1280x720)$/.test(size), 'pass an external evidence directory and one supported viewport');
const [width, height] = size.split('x').map(Number);
const output = resolve(directory);
await mkdir(output, { recursive: true });

const json = JSON.stringify;
const store = (expression) => `import('./multi/store.js').then(m => { const s = m.state; return ${expression}; })`;
const diag = (expression) => `import('./multi/map/view25d/adapter.js').then(m => { const d = m.getActiveView25dDiagnostics(); return ${expression}; })`;
const shown = (selector) => `document.querySelector(${json(selector)})?.checkVisibility()`;
const stepIs = (id) => `document.querySelector('[data-tutorial-step-id]')?.dataset.tutorialStepId === ${json(id)}`;
const nav = 'window.playtestNavigation';
const pausePaint = () => pause(260);
const shot = (p, name) => p.shot(join(output, size + '-' + name + '.png'));

async function seed(cdp, entries) {
  const progress = { schemaVersion: 1, opening: 'guided', activeLessonId: null, simplifyOverride: false, lessons: entries };
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (!localStorage.getItem(${json(TUTORIAL_STORAGE_KEY)})) localStorage.setItem(${json(TUTORIAL_STORAGE_KEY)}, ${json(json(progress))});
    ${nav} = 'original page';
  ` });
}

async function begin(p, selector) {
  await p.wait("document.getElementById('intro-screen').open", 'opening introduction');
  for (let i = 0; i < 2; i++) await p.click(`[data-intro-page="${i}"] [data-intro-next]`);
  await p.click('[data-intro-page="2"] [data-intro-begin]');
  await p.click(selector);
  await p.wait(diag('Boolean(d?.mounted && d.camera)'), 'mounted stand', 90000);
  await p.wait("!document.querySelector('.view25d-veil')", 'uncovered stand', 60000);
}

async function key(p, name, shift = false) {
  const code = name === ' ' ? 'Space' : name.length > 1 ? name : /^\d$/.test(name) ? 'Digit' + name : 'Key' + name.toUpperCase();
  const vk = { Tab: 9, Escape: 27, ' ': 32 }[name] ?? name.toUpperCase().charCodeAt(0);
  const event = { key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
  await p.cdp.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
  await p.cdp.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
}

async function mouse(p, button, dx, dy) {
  const point = await p.js(`(() => {
    const canvas = document.querySelector('#view25d-host canvas');
    for (let y = 160; y < innerHeight - 130; y += 30) {
      for (let x = Math.round(innerWidth * .4); x < innerWidth * .68; x += 16) {
        if (document.elementFromPoint(x, y) === canvas && document.elementFromPoint(x + ${dx}, y + ${dy}) === canvas) return { x, y };
      }
    }
    return null;
  })()`);
  assert.ok(point, 'uncovered map point for mouse input');
  const held = button === 'right' ? 2 : 1;
  await p.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button, buttons: held, clickCount: 1 });
  if (dx || dy) await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + dx, y: point.y + dy, buttons: held });
  await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x + dx, y: point.y + dy, button, clickCount: 1 });
  return point;
}

const camera = (p) => p.js(diag('(({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }) => ({ position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead }))(d.camera)'));

async function layout(p) {
  const dimensions = await p.js('[innerWidth, innerHeight, document.documentElement.scrollWidth, document.body.scrollWidth, scrollX]');
  assert.deepEqual(dimensions, [width, height, width, width, 0]);
}

async function overlays(p, selector) {
  await p.click('#overlays-toggle');
  await p.click(selector);
  await p.click('#overlays-close');
}

async function auditViewControls(p, pass, lenses) {
  await p.click('#pan-north');
  await p.click('#zoom-in');
  await mouse(p, 'right', 30, 20);
  const moved = await camera(p);
  for (const lens of lenses) {
    await p.click('[data-lens-btn="' + lens + '"]');
    assert.equal(await p.js(store('s.lens')), lens);
    assert.deepEqual(await camera(p), moved, lens + ' camera tuple');
  }
  for (const selector of ['#cand-crop-toggle', '#cand-habitat-toggle', '#cand-habitat-toggle']) {
    await overlays(p, selector);
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidate list settled');
    await pausePaint();
    assert.deepEqual(await camera(p), moved, selector + ' camera tuple');
  }
  await p.click('#overlays-toggle');
  const groundChoices = await p.js(`[...document.querySelectorAll('[data-overlay-choice], #overlay-moisture')].filter(n => n.checkVisibility() && !n.disabled)
    .map(n => n.dataset.overlayChoice ? '[data-overlay-choice="' + n.dataset.overlayChoice + '"]' : '#' + n.id)`);
  assert.ok(groundChoices.includes('[data-overlay-choice="light"]'), 'Light Guide available for the test woodland');
  for (const selector of groundChoices) {
    await p.click(selector);
    assert.deepEqual(await camera(p), moved, selector + ' camera tuple');
  }
  await p.click('#overlays-close');
  pass(lenses.join(', ') + ' and the Crop, Habitat, and available ground overlays preserve the camera tuple');
}

async function replay(p, pass) {
  await begin(p, '#start-controls');
  const before = await camera(p);
  await mouse(p, 'left', 90, 30);
  assert.notDeepEqual((await camera(p)).target, before.target);
  await p.click('#menu-open');
  await p.click('#woodland-open');
  await p.click('[data-d1-preset="scenario-1-replica"]');
  await p.wait("document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled", 'Builder preview ready');
  await p.click('#demo1-create');
  await p.wait(store('m.isScenarioOneReplica()'), 'Builder woodland mounted', 50000);
  await layout(p);
  const fitted = await camera(p);
  assert.equal(fitted.zoom, 1);
  assert.equal(fitted.polarAngleDeg, 40);
  await auditViewControls(p, pass, ['woodland', 'regeneration']);

  for (let i = 0; i < 4; i++) await p.click('#zoom-in');
  assert.ok((await camera(p)).zoom > 2);
  await key(p, 't');
  await p.wait(diag('d.camera.overhead && !d.camera.snap.animating'), 'overhead snap settled');
  const overhead = await camera(p);
  // The earlier candidate overlay selected a tree without moving the camera.
  const selected = await p.js(store('m.treeIn(s.areaId, m.selectedId())'));
  assert.ok(overhead.polarAngleDeg < 1);
  assert.ok(Math.abs(overhead.target[0] - selected.xm) < 0.01 && Math.abs(overhead.target[2] + selected.zm) < 0.01);
  assert.ok(overhead.zoom > 2);
  await layout(p);
  await shot(p, 'overhead-fit');
  pass('T centres the selected candidate overhead');

  await key(p, 'r');
  assert.deepEqual(await camera(p), fitted);
  await mouse(p, 'left', -72, -28);
  await mouse(p, 'left', 0, 0);
  // Press I with a selected tree to check that the Builder keeps inspection hidden.
  await overlays(p, '#cand-crop-toggle');
  await p.wait(store('Boolean(m.selectedId() && s.competition)'), 'selected Builder tree', 30000);
  await key(p, 'i');
  assert.equal(await p.js(store('m.STAND_INSPECTION_ENABLED || s.standInspection.open')), false);
  assert.equal(await p.js(shown('#crop-inspect-open')), false);
  await p.click('#menu-open');
  assert.equal(await p.js("document.getElementById('start-guided').dataset.scenarioOne"), 'replay');
  await p.click('#start-guided');
  await p.click('[data-briefing-begin]');
  await p.wait("document.querySelector('#view25d-host canvas') && !document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden", 'uncovered starter', 60000);
  await p.wait(store('s.scenarioOneWoodland && !m.isScenarioOneReplica() && !s.standInspection.open'), 'Scenario 1 replay', 50000);
  await p.wait(stepIs('camera'), 'replayed first tutorial step');
  assert.deepEqual(await camera(p), fitted);
  assert.equal(await p.js(diag('d.cropInspection.active')), false);
  await layout(p);
  await shot(p, 'scenario-1-restart');
  pass('Builder to Replay Scenario 1 resets a panned camera to the default overview');
  const displaced = await camera(p);
  await p.click('#pan-east');
  assert.notDeepEqual(await camera(p), displaced);
  await key(p, 'm');
  assert.ok(await p.js(store('s.singleLaneMode')));
  await p.click('#menu-open');
  await p.click('#start-guided');
  assert.equal(await p.js("document.getElementById('start-guided').dataset.scenarioOne"), 'start');
  await p.click('[data-briefing-begin]');
  await p.wait("document.getElementById('intro-screen').open === false && document.getElementById('opening-veil').hidden", 'briefing finished');
  await p.wait(stepIs('camera'), 'resumed first tutorial step');
  assert.deepEqual(await camera(p), fitted);
  assert.equal(await p.js(store('s.singleLaneMode')), false);
  pass('Starting the same lesson in the existing woodland explicitly resets the camera');
}

async function lesson(p, pass) {
  await begin(p, '#start-guided');
  await p.wait(stepIs('crop'), 'early Crop Tree step');
  const [rack1, rack2] = await p.js(store('m.allAreas().map(a => a.areaId)'));
  const selection = () => p.js(store('m.selectedId()'));
  const marks = () => p.js(store('s.view.areas.map(a => a.cropTreeIds)'));
  const rankSelector = '.comp-rows input[data-draft]:not(:disabled)';
  const waitReport = () => p.wait(store('Boolean(m.currentReport())'), 'current competitor report', 30000);
  const next = async (shift = false) => {
    const previous = await selection();
    await key(p, 'Tab', shift);
    return until(async () => {
      const current = await selection();
      return current && current !== previous ? current : null;
    }, 'Tab changed the selected tree', 20000);
  };
  // Playtest controls pass: with Show Crop Candidates on, Tab visits only unmarked candidates, so one step is enough.
  async function nextUnmarked() {
    if (!await p.js(store('s.candidateFilter.crop'))) await overlays(p, '#cand-crop-toggle');
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'Crop choices read for the current stand');
    const [alreadyMarked] = await marks();
    const current = await next();
    assert.ok(!alreadyMarked.includes(current), 'Tab reached an unmarked candidate');
    return current;
  }
  const retain = (id) => p.wait(store(`m.areaView(${json(rack1)}).cropTreeIds.includes(${json(id)}) && !s.busy && !s.lock`), 'Crop mark confirmed', 30000);
  async function selectCandidateInRack(rack) {
    await p.wait(store(`s.areaId === ${json(rack)}`), 'focused rack');
    if (!await p.js(store('s.candidateFilter.crop'))) await overlays(p, '#cand-crop-toggle');
    await p.wait(store('s.candidates?.key === m.rootKey()'), 'candidates on focused rack');
    await p.js("document.getElementById('overlays-toggle').focus()");
    const id = await next();
    assert.ok(await p.js(store(`s.candidates.crop.some(e => e.areaId === ${json(rack)} && e.treeId === ${json(id)})`)));
    return id;
  }
  async function tick() {
    await p.wait(`Boolean(document.querySelector(${json(rankSelector)}))`, 'enabled rival input');
    const rank = await p.js("[...document.querySelectorAll('.comp-rows input[data-draft]')].findIndex(x => !x.disabled) + 1");
    assert.ok(rank >= 1 && rank <= 5, 'numbered rival available');
    await key(p, String(rank));
    await p.wait("Boolean(document.querySelector('.comp-rows input[data-draft]:checked'))", 'rival checked');
  }

  assert.match(await p.js("document.querySelector('[data-tutorial-step-id]').textContent"), /first Crop Tree in Rack 1/);
  await key(p, 'e');
  await selectCandidateInRack(rack2);
  await key(p, 'c');
  assert.deepEqual(await marks(), [[], []]);
  assert.equal(await p.js(stepIs('crop')), true);
  await key(p, 'q');
  const firstCrop = await selectCandidateInRack(rack1);
  await p.click('#crop-button');
  await retain(firstCrop);
  await p.wait(stepIs('mark'), 'competitor report advances the reading step');
  assert.deepEqual(await marks(), [[firstCrop], []]);
  pass('Early Crop Tree step rejects Rack 2 and progresses only after a new mark in Rack 1');

  await waitReport();
  await tick();
  await p.click('#add-button');
  await p.wait(stepIs('habitat'), 'Habitat Tree step');
  await overlays(p, '#cand-crop-toggle');
  await overlays(p, '#cand-habitat-toggle');
  await p.wait(store('s.candidates?.key === m.rootKey() && s.candidates.habitat.some(e => e.treeId === m.selectedId())'), 'Habitat candidate ready', 30000);
  await key(p, 'h');
  await p.wait(stepIs('rack1-framework'), 'fast-rhythm lesson');
  await overlays(p, '#cand-habitat-toggle');
  await key(p, 't');
  await p.wait(store('s.overheadView && !s.standInspection.open'), 'return to Overhead');
  const card = await p.js(`(() => {
    const node = document.querySelector('[data-tutorial-step-id]').cloneNode(true);
    node.querySelectorAll('svg').forEach(icon => icon.remove());
    return node.textContent;
  })()`);
  assert.match(card, /Press T or click Overhead/);
  assert.match(card, /turn on Show Crop Candidates/);
  assert.deepEqual(await p.js("[...document.querySelectorAll('.tutorial-rhythm-action')].map(n => n.textContent)"),
    ['Step to next candidate', 'Retain as Crop Tree', 'Pick rivals to fell', 'Add rivals to draft Work Plan']);
  await layout(p);
  await shot(p, 'fast-rhythm');

  await key(p, 'i');
  assert.equal(await p.js(diag('d.cropInspection.active')), false);
  const ringCount = () => p.js(diag('d.management.candidates.crop.length'));
  assert.equal(await ringCount(), 0);
  await overlays(p, '#cand-crop-toggle');
  await p.wait(diag('d.management.candidates.crop.length > 0'), 'overhead crop rings on', 25000);
  await shot(p, 'crop-rings-on');
  await overlays(p, '#cand-crop-toggle');
  assert.equal(await ringCount(), 0);
  await shot(p, 'crop-rings-off');
  pass('Overhead shows Crop candidate rings only while enabled');

  // Walk the rack's Crop Trees with Tab (no candidate switch on), then test keeping a retained tree via both C and the mouse.
  await mouse(p, 'left', 0, 0);
  let focal = await selection();
  for (let i = 0; focal !== firstCrop && i < 25; i++) focal = await next();
  assert.equal(focal, firstCrop);
  const revision = await p.js(store('s.view.planStateRevision'));
  await key(p, 'c');
  await mouse(p, 'right', 0, 0);
  assert.deepEqual(await marks(), [[firstCrop], []]);
  assert.equal(await p.js(store('s.view.planStateRevision')), revision);
  assert.equal(await p.js(diag("d.quickMark.lastRequest?.treeId")), firstCrop);
  const rightClicked = await nextUnmarked();
  await mouse(p, 'right', 0, 0);
  await retain(rightClicked);
  assert.equal(await p.js(store('s.standInspection.open')), false);
  pass('Fast Rhythm has the new copy, C and right-click keep an existing mark, and right-click retains an unmarked tree overhead');

  // With inspection hidden, Escape on the bare map deselects. Close Overlays with it instead and
  // immediately use C while the original competitor read is still in flight.
  // Fetch instrumentation preserves the server's real results and delays only the first matching read.
  await p.js(`(() => {
    const real = window.fetch;
    window.playtestReads = { held: false, released: false, mark: 0, refresh: 0 };
    window.fetch = async (url, init) => {
      const reads = window.playtestReads;
      const isComp = String(url).endsWith('/competition');
      const shouldHold = isComp && !reads.held;
      if (shouldHold) reads.held = true;
      if (String(url).endsWith('/crop/mark')) reads.mark++;
      if (String(url).endsWith('/view')) reads.refresh++;
      const response = await real(url, init);
      if (shouldHold) await new Promise(resolve => {
        if (reads.released) resolve();
        else window.releasePlaytestRead = resolve;
      });
      return response;
    };
  })()`);
  await p.click('#overlays-toggle');
  const unmarked = await nextUnmarked();
  await p.wait('window.playtestReads.held', 'pre-mark reading held');
  await key(p, 'Escape');
  assert.equal(await selection(), unmarked);
  assert.equal(await p.js(shown('#overlays-panel')), false);
  await key(p, 'c');
  await retain(unmarked);
  await p.js('window.playtestReads.released = true; window.releasePlaytestRead?.()');
  await waitReport();
  assert.equal(await p.js('window.playtestReads.mark'), 1);
  assert.equal(await p.js(store('s.standInspection.open')), false);
  assert.equal(await p.js(store('m.currentReport()?.targetTreeId')), unmarked);
  assert.deepEqual((await marks())[1], []);
  pass('Immediate C after Escape sends one mark and refreshes the selected tree with an older competition read in flight');

  // Discard one real confirmed mutation response. Recovery must discover the engine's committed mark by reading it back.
  await p.click('#overlays-toggle');
  const recovered = await nextUnmarked();
  await p.js(`(() => {
    const real = window.fetch;
    window.playtestNavigation = 'before recovery';
    window.fetch = async (url, init) => {
      const response = await real(url, init);
      if (!String(url).endsWith('/crop/mark')) return response;
      window.fetch = real;
      window.playtestLostStatus = response.status;
      return new Response('reply unavailable in test', { status: 200 });
    };
  })()`);
  await key(p, 'Escape');
  assert.equal(await selection(), recovered);
  assert.equal(await p.js(shown('#overlays-panel')), false);
  await mouse(p, 'right', 0, 0);
  await p.wait(store('Boolean(s.lock && !s.busy)'), 'unconfirmed command lock');
  assert.equal(await p.js('window.playtestLostStatus'), 200);
  assert.equal((await marks())[0].includes(recovered), false);
  const banner = '#alert button[data-focus-key="alert-reread"]';
  assert.match(await p.js("document.getElementById('alert').textContent"), /Outcome unconfirmed.*no confirmed result/s);
  await layout(p);
  await shot(p, 'outcome-unconfirmed');
  const beforeRead = await p.js('window.playtestReads.refresh');
  await p.click(banner);
  await retain(recovered);
  await waitReport();
  assert.ok(await p.js('window.playtestReads.refresh') > beforeRead);
  assert.equal(await p.js(nav), 'before recovery');
  assert.equal(await p.js(`Boolean(document.querySelector(${json(banner)}))`), false);
  assert.equal(await p.js(store('m.currentReport()?.targetTreeId')), recovered);
  assert.equal(await p.js(`Boolean(document.querySelector(${json(rankSelector)}))`), true);
  await layout(p);
  await shot(p, 'outcome-recovered');
  pass('Banner Re-read fetches authoritative state, clears the lock, refreshes the panel and restores controls without navigation');

  await tick();
  const workRevision = await p.js(store('s.view.source.workRevision'));
  await key(p, ' ');
  // Playtest controls pass: one tree's rivals go into the DRAFT Work Plan and the lesson moves on; nothing is approved.
  await p.wait(stepIs('rack1-framework'), 'drafted first release', 40000);
  assert.equal(await p.js(store('s.view.source.workRevision')), workRevision, 'nothing executed');
  assert.equal(await p.js(store('s.view.approved')), null);
  assert.deepEqual((await marks())[1], []);
  await layout(p);
  pass('The restored 1–5 and Spacebar workflow drafts the release and advances the lesson with nothing executed and Rack 2 untouched');
}

// Scenario 2's four-lens configuration is compiled into the same client. Serve that single scope constant with its
// alternate value to test the hidden lens buttons on a real canvas without changing the shipped Demo 1 scope.
async function enableLaterLenses(cdp) {
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/multi/store.js', requestStage: 'Response' }] });
  const interceptor = until(async () => {
    const event = cdp.events.find(({ method }) => method === 'Fetch.requestPaused');
    if (!event) return false;
    const { requestId } = event.params;
    const response = await cdp.send('Fetch.getResponseBody', { requestId });
    const body = response.base64Encoded ? Buffer.from(response.body, 'base64').toString('utf8') : response.body;
    const anchor = "export const ACTIVE_SCENARIO_SCOPE = 'demo1';";
    assert.ok(body.includes(anchor), 'known Demo 1 scope constant');
    await cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'text/javascript; charset=utf-8' }],
      body: Buffer.from(body.replace(anchor, "export const ACTIVE_SCENARIO_SCOPE = 'scenario-2';")).toString('base64') });
    await cdp.send('Fetch.disable');
    return true;
  }, 'Scenario 2 scope applied', 30000);
  interceptor.catch(() => {});
  return { interceptor };
}

const scratch = await makeScratch();
let passed = 0;
let failed = 0;
const pass = (label) => { passed++; console.log('PASS ' + size + ' ' + label); };
console.log(chromiumVersion());
try {
  await withServer(scratch, size, async (url) => {
    assert.ok(!['33767', '43649', '46593'].includes(new URL(url).port), 'server uses an unreserved port');
    const entries = Object.fromEntries(LESSONS.filter(l => l.scenarioId === 'scenario-1').map(l => [l.lessonId,
      { completed: true, completedStepIds: l.steps.map(s => s.id), activeStepId: null, baselines: {}, thenSnapshot: null }]));
    const opening = new URL(url);
    opening.searchParams.set('unlock', 'builder');
    await withPage(scratch, width, height, size + '-replay', opening.href, async p => {
      await replay(p, pass);
      assert.deepEqual(p.problems(), []);
    }, output, { webgl: true, beforeNavigate: cdp => seed(cdp, entries) });

    const early = { completed: false, completedStepIds: LESSON.steps.slice(0, LESSON.steps.findIndex(s => s.id === 'crop')).map(s => s.id),
      activeStepId: 'crop', baselines: {}, thenSnapshot: null };
    await withPage(scratch, width, height, size + '-lesson', url, async p => {
      await lesson(p, pass);
      assert.deepEqual(p.problems(), []);
    }, output, { webgl: true, beforeNavigate: cdp => seed(cdp, { [LESSON.lessonId]: early }) });

    let scope;
    await withPage(scratch, width, height, size + '-lenses', url, async p => {
      await scope.interceptor;
      await begin(p, '#start-controls');
      await auditViewControls(p, pass, ['woodland', 'regeneration', 'habitat', 'harvesting']);
      await layout(p);
      assert.deepEqual(p.problems(), []);
    }, output, { webgl: true, beforeNavigate: async cdp => { scope = await enableLaterLenses(cdp); } });
    pass('Every browser profile has zero page or console errors and fits the viewport');
  }, (ok, label, details) => {
    if (ok) pass(label);
    else { failed++; console.error('FAIL ' + size + ' ' + label, details); }
  });
} catch (error) {
  failed++;
  console.error(error);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
console.log(size + ' browser: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
