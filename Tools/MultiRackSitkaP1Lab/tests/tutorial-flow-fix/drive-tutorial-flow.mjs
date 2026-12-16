// CCF Multi 2D tutorial introduction, Habitat Trees and first thinning acceptance driver
// (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201). Headless native Chromium over CDP at 1920x1080 and 1280x720; Microsoft Edge
// is not installed on the Linux host. Every run gets a fresh sitkap1-ui process and a fresh browser profile.
//
//   intro   painted introduction navigation, Begin to Starting Menu, and replay from the menu.
//   single  Stage 1 through Habitat Trees and wave1 with two Crop Trees and two removals, then one Work Plan execution.
//   multi   two executions while wave1 is active, then the second Crop mark advances without further execution.
//
// Usage: node tests/tutorial-flow-fix/drive-tutorial-flow.mjs [evidence-dir] [mode ...]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release (SDK 8.0.133 via global.json).
// Test code may compute oracles from the engine view; the product UI may not.
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromiumVersion, lab, makeScratch, pause, uiDll, withPage, withServer } from './harness.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const output = resolve(process.argv[2] || '/home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201');
const modes = process.argv.slice(3).length ? process.argv.slice(3) : ['intro', 'single', 'multi'];
const viewports = [[1920, 1080], [1280, 720]];
const LESSON = '01-reading-releasing';

let passed = 0;
let failed = 0;
const lines = [];
const log = (line) => { console.log(line); lines.push(line); };
function check(ok, label, detail) {
  if (ok) { passed++; log('PASS ' + label); }
  else { failed++; log('FAIL ' + label + (detail === undefined ? '' : ' | ' + JSON.stringify(detail).slice(0, 700))); }
  return ok;
}

// ---- page helpers -------------------------------------------------------------------------------------------------------

const S = (value) => JSON.stringify(value);
const helpers = (p) => {
  const { js, wait, click, idle, press } = p;
  const view = () => js(`fetch('api/multi/view', { cache: 'no-store' }).then((r) => r.json())`);
  const stored = () => js(`(() => { try { return JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); } catch { return 'ERR'; } })()`);
  const chapter = async () => (await stored())?.lessons?.[LESSON] || null;
  const domStep = () => js(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null`);
  const pane = () => js(`document.getElementById('side').getAttribute('data-pane')`);
  const openLearn = async () => { if ((await pane()) !== 'learn') await click('#learn-open'); };
  const waitStep = (id, timeout = 30000) => wait(`document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === ${S(id)}`, 'step ' + id, timeout);
  const progressLines = () => js(`Object.fromEntries([...document.querySelectorAll('[data-tutorial-progress] [data-progress-key]')]
    .map((n) => [n.dataset.progressKey, { value: Number(n.dataset.value), target: n.dataset.target === '' ? null : Number(n.dataset.target), text: n.textContent }]))`);
  const progressKind = () => js(`document.querySelector('[data-tutorial-progress]')?.getAttribute('data-tutorial-progress') || null`);
  const selected = () => js(`import(new URL('multi/store.js', location.href)).then((m) => m.selectedId())`);

  // A real crown click on a living tree near (x, z) of a rack that is not a Crop Tree or in the plan. Only crowns whose
  // centre is not covered by a floating panel are used, so the click reaches the map.
  async function pickNear(areaId, x, z) {
    const v = (await view()).view;
    const area = v.areas.find((a) => a.areaId === areaId);
    const planned = new Set([...v.pending, ...(v.approved?.orders || [])].map((o) => o.treeId));
    const eligible = area.trees.filter((t) => t.isLiving && !area.cropTreeIds.includes(t.treeId) &&
      !area.habitatTreeIds?.includes(t.treeId) && !planned.has(t.treeId));
    eligible.sort((a, b) => Math.hypot(a.xm - x, a.zm - z) - Math.hypot(b.xm - x, b.zm - z));
    for (const tree of eligible.slice(0, 14)) {
      const point = await js(`(() => {
        const g = document.querySelector('#crowns [data-tree-id=${S(tree.treeId)}]'); if (!g) return null;
        const r = g.querySelector('circle.crown').getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const hit = document.elementFromPoint(x, y); return hit && g.contains(hit) ? { x, y } : null; })()`);
      if (!point) continue;
      await idle();
      await press(point);
      await idle();
      await wait(`document.getElementById('insp-id').textContent.trim() !== ''`, 'tree selected', 15000);
      await pause(250);
      const picked = await selected();
      if (eligible.some((candidate) => candidate.treeId === picked)) return picked;
    }
    throw new Error('no unobstructed eligible crown near ' + S({ areaId, x, z }));
  }

  async function markCrop(treeId) {
    const before = (await view()).view.woodlandSummary.cropTreeCount;
    if ((await selected()) !== treeId) throw new Error('selection moved away from ' + treeId);
    await click('#crop-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.woodlandSummary.cropTreeCount === ${before + 1})`, 'Crop mark recorded', 15000);
    await pause(300);
  }

  async function addCompetitors(count) {
    await wait(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')`, 'competitor ranks', 20000);
    const ids = await js(`[...document.querySelectorAll('#competition-content input[data-draft]:not(:disabled)')].map((n) => n.dataset.draft)`);
    if (ids.length < count) throw new Error('only ' + ids.length + ' eligible competitors');
    for (const id of ids.slice(0, count)) await click('#competition-content input[data-draft=' + S(id) + ']');
    const before = (await view()).view.pending.length;
    await click('#add-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${before + count})`, 'Fell orders added', 15000);
    await pause(300);
  }

  async function approveAndExecute() {
    await click('#workplan-open');
    await wait(`!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
    await click('#approve');
    await wait(`!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
    await click('#execute');
    // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
    await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
    await wait(`!document.documentElement.classList.contains('busy')`, 'execute done', 30000);
    await pause(500);
  }

  return { view, stored, chapter, domStep, pane, openLearn, waitStep, progressLines, progressKind, pickNear, markCrop, addCompetitors, approveAndExecute };
};

const INTRO = '#intro-screen';
const NEXT = INTRO + ' [data-intro-page]:not([hidden]) [data-intro-next]';
const BACK = INTRO + ' [data-intro-page]:not([hidden]) [data-intro-back]';
const BEGIN = INTRO + ' [data-intro-page]:not([hidden]) [data-intro-begin]';

const introPage = (p) => p.js(`document.querySelector('#intro-screen[open] [data-intro-page]:not([hidden])')?.dataset.introPage`);
const waitIntro = (p) => p.wait(`document.getElementById('intro-screen').open`, 'introduction');
const waitMenu = (p) => p.wait(`!document.getElementById('start-menu').hidden`, 'Starting Menu');

async function beginFromIntro(p) {
  await waitIntro(p);
  await p.click(NEXT); // Continue on the opening title
  await p.click(NEXT);
  await p.click(NEXT);
  await p.click(BEGIN);
  await waitMenu(p);
}

async function runIntro(p, vp, width) {
  const h = helpers(p);
  await waitIntro(p);
  check(await introPage(p) === '0', `${vp}: introduction starts on the opening title (page 0)`);
  await p.click(NEXT);
  check(await introPage(p) === '1', `${vp}: Continue opens page 1`);
  if (width === 1920) log('SHOT ' + await p.shot(join(output, 'intro-page1-1920x1080.png')));
  await p.click(NEXT);
  check(await introPage(p) === '2', `${vp}: Next opens page 2`);
  await p.click(BACK);
  check(await introPage(p) === '1', `${vp}: Back returns to page 1`);
  await p.click(NEXT);
  await p.click(NEXT);
  check(await introPage(p) === '3' && (await h.stored())?.activeLessonId == null,
    `${vp}: page 3 opens before any lesson starts`);
  await p.click(BACK);
  check(await introPage(p) === '2', `${vp}: Back from page 3 returns to page 2`);
  await p.click(NEXT);
  await p.click(BEGIN);
  await waitMenu(p);
  check((await h.stored())?.activeLessonId == null, `${vp}: Begin opens the Starting Menu before any lesson starts`);
  await p.click('#start-replay-intro');
  await waitIntro(p);
  check(await introPage(p) === '0', `${vp}: replay starts on the opening title (page 0)`);
  await beginFromIntro(p);
}

async function startGuided(p, vp) {
  const h = helpers(p);
  await beginFromIntro(p);
  check((await h.stored())?.activeLessonId == null, `${vp}: the guided tutorial waits for the menu choice`);
  await p.click('#start-guided');
  await p.wait(`!document.getElementById('woodland-dialog').open && !document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 40000);
  await h.openLearn();
  await h.waitStep('camera');
  const v = (await h.view()).view;
  check(v.woodlandSummary.livingCount === 288 && v.areas.length === 2, `${vp}: Start Guided Tutorial creates the 2-rack starter and opens Step 1`, v.woodlandSummary);
  await p.click('#tutorial-continue');
  await h.waitStep('observe');
  await p.click('#tutorial-continue');
  await h.waitStep('trees');
  await p.click('#tutorial-continue');
  await h.waitStep('crop');
  return v.areas.map((a) => a.areaId);
}

// Engine oracle for the wave1 progress lines: Crop Tree count from the C# summary, and distinct trees pending, approved,
// or felled by an event after the wave1 baseline's work revision.
async function expectedRelease(h) {
  const v = (await h.view()).view;
  const base = (await h.chapter())?.baselines?.wave1;
  const ids = new Set([...v.pending, ...(v.approved?.orders || [])].map((o) => o.areaId + '/' + o.treeId));
  for (const event of v.events) {
    if (base && event.workRevision > base.workRevision) for (const area of event.areas) for (const f of area.fells) ids.add(f.areaId + '/' + f.treeId);
  }
  return { crops: v.woodlandSummary.cropTreeCount, fells: ids.size };
}

async function checkWaveProgress(p, h, vp, label) {
  await p.wait(`document.querySelector('[data-tutorial-progress="cropRelease"]')`, 'wave1 progress lines', 10000).catch(() => null);
  const want = await expectedRelease(h);
  const got = await h.progressLines();
  const tick = (n) => (n >= 2 ? ' ✓' : '');
  return check(got.crops?.value === want.crops && got.fells?.value === want.fells && got.crops?.target === 2 && got.fells?.target === 2 &&
    got.crops.text === 'Crop Trees marked: ' + want.crops + ' of 2' + tick(want.crops) &&
    got.fells.text === 'Trees chosen to fell (in the Work Plan or already felled): ' + want.fells + ' of 2' + tick(want.fells),
  `${vp}: live progress after ${label} matches the engine (Crop Trees ${want.crops}, chosen to fell ${want.fells})`, { want, got });
}

async function reachWave1(p, h, r1, r2) {
  const first = await h.pickNear(r1, 6, 8);
  await h.markCrop(first);
  await h.waitStep('mark');
  await h.addCompetitors(1);
  await h.waitStep('habitat');
  await h.pickNear(r2, 34, 20);
  await p.click('#habitat-button');
  await h.waitStep('wave1');
  return first;
}

async function runSingle(p, vp, width) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  await reachWave1(p, h, r1, r2);
  check(await h.progressKind() === 'cropRelease', `${vp}: wave1 step card shows the live progress indicator`);
  await checkWaveProgress(p, h, vp, 'entering wave1');
  const second = await h.pickNear(r2, 26, 8);
  await h.markCrop(second);
  check((await h.domStep()) === 'wave1' && (await h.chapter()).activeStepId === 'wave1',
    `${vp}: two Crop Trees with one chosen removal keep wave1 active`);
  await checkWaveProgress(p, h, vp, 'Crop mark 2');
  if (width === 1920) {
    await h.openLearn();
    await p.wait(`document.querySelector('#learn-step [data-tutorial-progress="cropRelease"]')?.getBoundingClientRect().height > 0`, 'visible wave1 progress', 10000);
    const file = await p.shot(join(output, 'crop-release-progress-1920x1080.png'));
    log('SHOT ' + file);
  }
  await reselect(p, second);
  await h.addCompetitors(1);
  await h.waitStep('execute1', 15000);
  check(await h.progressKind() === 'planExecution', `${vp}: execute1 shows Work Plan progress`);
  const waiting = await h.progressLines();
  const before = (await h.view()).view;
  check(waiting.waiting?.value === before.pending.length && before.woodlandSummary.cropTreeCount === 2,
    `${vp}: execute1 shows ${before.pending.length} trees waiting in the Work Plan with two Crop Trees marked`, { waiting, pending: before.pending.length });
  check((await h.chapter()).activeStepId === 'execute1', `${vp}: nothing advances before the Work Plan is carried out`);
  await h.approveAndExecute();
  await h.openLearn();
  await h.waitStep('advance1', 20000);
  const after = (await h.view()).view;
  const done = await h.chapter();
  check(after.pending.length === 0 && after.approved === null && after.source.workRevision === before.source.workRevision + 1 &&
    ['habitat', 'wave1', 'execute1'].every((id) => done.completedStepIds.includes(id)) && done.activeStepId === 'advance1',
  `${vp}: single-batch execution advances past wave1 and execute1 to advance1`, done.completedStepIds);
  await learnPaneClean(p, vp, 'after the single-batch advance');
  if (width === 1920) {
    const file = await p.shot(join(output, 'crop-release-step-advanced-1920x1080.png'));
    log('SHOT ' + file);
  }
  await alreadyStarterGuided(p, h, vp);
}

// Starting the guided tutorial again from the menu keeps an existing starter woodland and its progress.
async function alreadyStarterGuided(p, h, vp) {
  const before = (await h.view()).view;
  await p.click('#menu-open');
  await waitMenu(p);
  await p.click('#start-replay-intro');
  await beginFromIntro(p);
  await p.click('#start-guided');
  await pause(1500);
  await p.wait(`!document.documentElement.classList.contains('busy')`, 'idle after guided', 15000);
  const after = (await h.view()).view;
  const chapter = await h.chapter();
  check(after.sessionId === before.sessionId && after.source.workRevision === before.source.workRevision &&
    after.source.ecologicalYear === before.source.ecologicalYear && after.woodlandSummary.cropTreeCount === before.woodlandSummary.cropTreeCount &&
    after.woodlandSummary.livingCount === before.woodlandSummary.livingCount && chapter.activeStepId === 'advance1' &&
    !(await introPage(p)),
  `${vp}: Start Guided Tutorial from the reopened introduction keeps the existing starter woodland and the current step`,
  { before: [before.sessionId, before.source.workRevision, before.source.ecologicalYear, before.woodlandSummary], after: [after.sessionId, after.source.workRevision, after.source.ecologicalYear, after.woodlandSummary], step: chapter.activeStepId });
}

async function runMulti(p, vp) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  const first = await reachWave1(p, h, r1, r2);
  const startRevision = (await h.view()).view.source.workRevision;
  await h.approveAndExecute();
  await h.openLearn();
  await h.waitStep('wave1');
  await checkWaveProgress(p, h, vp, 'batch 1 (the felled tree still counts)');

  // Competitor controls require a Crop Tree. Queue the second batch around the first Crop Tree too, so both batches
  // can finish before the second Crop mark.
  await reselect(p, first);
  await h.addCompetitors(1);
  await checkWaveProgress(p, h, vp, 'the second removal is queued');
  await h.approveAndExecute();
  const afterBatch2 = (await h.view()).view;
  check(afterBatch2.pending.length === 0 && afterBatch2.approved === null &&
    afterBatch2.woodlandSummary.cropTreeCount === 1 && afterBatch2.source.workRevision === startRevision + 2,
    `${vp}: both batches executed with one Crop Tree and an empty plan`, afterBatch2.woodlandSummary);
  await h.openLearn();
  await h.waitStep('wave1');
  await checkWaveProgress(p, h, vp, 'batch 2 (both felled trees still count)');
  const second = await h.pickNear(r2, 26, 8);
  await h.markCrop(second);
  await h.openLearn();
  await h.waitStep('advance1', 15000);
  const done = await h.chapter();
  const now = (await h.view()).view;
  check(['habitat', 'wave1', 'execute1'].every((id) => done.completedStepIds.includes(id)) && done.activeStepId === 'advance1' &&
    now.source.workRevision === afterBatch2.source.workRevision && now.woodlandSummary.cropTreeCount === 2,
  `${vp}: multi-batch — the second Crop mark after the last execution advances past wave1 and execute1 with no further execution`, done.completedStepIds);
  await learnPaneClean(p, vp, 'after the multi-batch advance');
}

async function learnPaneClean(p, vp, where) {
  const text = await p.js(`document.querySelector('.learn-panel')?.innerText || ''`);
  return check(text.length > 0 && !/\b(null|undefined|NaN)\b/.test(text), `${vp}: Learn pane shows no "null", "undefined" or "NaN" text ${where}`, text.match(/.{0,40}\b(null|undefined|NaN)\b.{0,20}/));
}

// Re-selects a known tree by a real click on its crown (it may now be felled-around and is no longer "eligible").
async function reselect(p, treeId) {
  const point = await p.js(`(() => {
    const g = document.querySelector('#crowns [data-tree-id=${S(treeId)}]'); if (!g) return null;
    const r = g.querySelector('circle.crown').getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const hit = document.elementFromPoint(x, y); return hit && g.contains(hit) ? { x, y } : null; })()`);
  if (!point) throw new Error('crown of ' + treeId + ' is not clickable');
  await p.idle();
  await p.press(point);
  await p.idle();
  await pause(300);
  const picked = await p.js(`import(new URL('multi/store.js', location.href)).then((m) => m.selectedId())`);
  if (picked !== treeId) throw new Error('re-selected ' + picked + ' instead of ' + treeId);
}

// ---- main -------------------------------------------------------------------------------------------------------------------

await mkdir(output, { recursive: true });
if (!existsSync(uiDll)) { console.error('STOP: build first (' + uiDll + ')'); process.exit(2); }
log('BROWSER ' + chromiumVersion() + ' (Microsoft Edge is not installed on this host; native Chromium substitutes)');
log('NODE ' + process.version + ' LAB ' + lab);
const scratch = await makeScratch();
try {
  for (const [width, height] of viewports) {
    const vp = `[${width}x${height}]`;
    for (const mode of modes) {
      const tag = `${mode}-${width}x${height}`;
      log(`RUN ${tag}`);
      try {
        await withServer(scratch, tag, (url) => withPage(scratch, width, height, tag, url, async (p) => {
          if (mode === 'intro') await runIntro(p, vp, width);
          else if (mode === 'single') await runSingle(p, vp, width);
          else if (mode === 'multi') await runMulti(p, vp, width);
          else throw new Error('unknown mode ' + mode);
          await pause(300);
          const problems = p.problems();
          check(problems.length === 0, `${vp} ${mode}: zero console errors, CSP violations, 404s or failed loads`, problems);
        }, output), (ok, label, detail) => check(ok, label, detail));
      } catch (error) {
        check(false, `${vp} ${mode}: FATAL ${error.message}`);
      }
    }
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
log(`OVERALL: ${failed === 0 ? 'PASS' : 'FAIL'} (${passed} passed, ${failed} failed)`);
await writeFile(join(output, 'drive-tutorial-flow.log'), lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);
