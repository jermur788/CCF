// CCF Multi 2D — Tutorial 1 opening introduction + "Mark & release 4–6 Crop Trees" flow fix acceptance driver
// (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201). Headless native Chromium over CDP at 1920x1080 and 1280x720; Microsoft Edge
// is not installed on the Linux host. Every run gets a fresh sitkap1-ui process and a fresh browser profile.
//
//   intro   three-page introduction: Page 1 of 3 → 2 of 3 → 3 of 3, Back, no lesson before page 3, "rack" not "lane",
//           revisitable from Learn, opening:'none' keeps it closed after reload.
//   single  Tutorial 1 through wave1 with 6 Crop Trees and 1–2 removals each, live progress checked against the engine
//           after every mark and add, one Work Plan execution, tutorial advances past wave1 and execute1.
//   multi   the same with two executions, where the 4th Crop mark lands AFTER the last execution (the path that stalled
//           on the base build), tutorial advances without any further execution.
//
// Usage: node tests/tutorial-flow-fix/drive-tutorial-flow.mjs [evidence-dir] [mode ...]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release (SDK 8.0.133 via global.json).
// Test code may compute oracles from the engine view; the product UI may not.
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromiumVersion, lab, makeScratch, pause, uiDll, withPage, withServer } from './harness.mjs';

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
  const openLearn = async () => { if ((await pane()) !== 'learn') await click('[data-pane-button="learn"]'); };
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
    const eligible = area.trees.filter((t) => t.isLiving && !area.cropTreeIds.includes(t.treeId) && !planned.has(t.treeId));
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
    await click('[data-pane-button="plan"]');
    await wait(`!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
    await click('#approve');
    await wait(`!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
    await click('#execute');
    await wait(`document.getElementById('execute-dialog').open`, 'execute dialog');
    await click('#execute-confirm');
    await wait(`!document.getElementById('execute-dialog').open && !document.documentElement.classList.contains('busy')`, 'execute done', 30000);
    await pause(500);
  }

  return { view, stored, chapter, domStep, pane, openLearn, waitStep, progressLines, progressKind, pickNear, markCrop, addCompetitors, approveAndExecute };
};

const introState = (p) => p.js(`(() => {
  const d = document.getElementById('tutorial-opening');
  const r = d.getBoundingClientRect();
  return { open: d.open, page: document.getElementById('tutorial-intro-page')?.textContent || null,
    title: document.getElementById('tutorial-opening-title').textContent,
    back: Boolean(d.querySelector('#tutorial-intro-back')), next: Boolean(d.querySelector('#tutorial-intro-next')),
    choices: [...d.querySelectorAll('[data-tutorial-opening]')].map((b) => b.textContent.trim()),
    text: d.innerText, focused: document.activeElement?.id || document.activeElement?.getAttribute('data-tutorial-opening') || null,
    fits: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5,
    pageScroll: document.documentElement.scrollWidth > innerWidth,
    lessonStep: Boolean(document.querySelector('#learn-step [data-tutorial-step]')),
    promptShown: !document.getElementById('tutorial-prompt').hidden };
})()`);

const noLaneWording = (text) => !/\blanes?\b/i.test(text) && !/\bareas?\b/i.test(text);

// Walks the introduction to page 3 from page 1, checking each page. Returns the concatenated text of all three pages.
async function walkIntro(p, vp, where) {
  const pages = [];
  let s = await introState(p);
  check(s.open && s.page === 'Page 1 of 3' && !s.back && s.next && s.choices.length === 0,
    `${vp} ${where}: introduction opens at Page 1 of 3 with Next, no Back and no start choices`, s);
  check(!s.lessonStep && !s.promptShown, `${vp} ${where}: no lesson step is entered on page 1`, s);
  check(s.fits && !s.pageScroll, `${vp} ${where}: page 1 fits the viewport without horizontal scroll`, s);
  pages.push(s.text);
  await p.click('#tutorial-intro-next');
  s = await introState(p);
  check(s.page === 'Page 2 of 3' && s.back && s.next && s.choices.length === 0 && s.focused === 'tutorial-intro-next',
    `${vp} ${where}: Next shows Page 2 of 3 with Back and Next`, s);
  check(s.fits, `${vp} ${where}: page 2 fits the viewport`, s);
  pages.push(s.text);
  await p.click('#tutorial-intro-back');
  s = await introState(p);
  check(s.page === 'Page 1 of 3' && !s.back, `${vp} ${where}: Back from page 2 returns to Page 1 of 3`, s);
  await p.click('#tutorial-intro-next');
  await p.click('#tutorial-intro-next');
  s = await introState(p);
  check(s.page === 'Page 3 of 3' && s.back && !s.next &&
    JSON.stringify(s.choices) === JSON.stringify(['Start Guided Tutorial', 'Just Show Me the Controls', 'Explore on My Own']),
  `${vp} ${where}: Page 3 of 3 offers the three start choices and Back`, s);
  check(s.fits, `${vp} ${where}: page 3 fits the viewport`, s);
  check(!s.lessonStep && !s.promptShown, `${vp} ${where}: still no lesson step before a page-3 choice`, s);
  pages.push(s.text);
  await p.click('#tutorial-intro-back');
  s = await introState(p);
  check(s.page === 'Page 2 of 3', `${vp} ${where}: Back from page 3 returns to Page 2 of 3`, s);
  await p.click('#tutorial-intro-next');
  const all = pages.join('\n');
  check(/\brack/i.test(all) && noLaneWording(all), `${vp} ${where}: introduction says "rack" and never "lane" or "area"`, all.match(/\b(lanes?|areas?)\b/gi));
  return all;
}

// ---- mode: intro ----------------------------------------------------------------------------------------------------------

async function runIntro(p, vp, width) {
  const h = helpers(p);
  await p.wait(`document.getElementById('tutorial-opening').open`, 'introduction dialog on first open');
  if (width === 1920) {
    const file = await p.shot(join(output, 'intro-page1-1920x1080.png'));
    log('SHOT ' + file);
  }
  const text = await walkIntro(p, vp, 'first open');
  check(/continuous-cover forestry/i.test(text) && /Crop Trees/.test(text) && /Work Plan/.test(text) && /Sitka spruce/.test(text),
    `${vp}: pages cover CCF, the cycle and this Sitka woodland with its Work Plan`);
  // Escape closes without a choice; Learn shows the introduction again from page 1.
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(300);
  let s = await introState(p);
  check(!s.open && ((await h.stored())?.opening ?? null) === null, `${vp}: Escape closes the introduction without recording a choice`, s);
  await p.click('[data-pane-button="learn"]');
  await pause(300);
  s = await introState(p);
  check(s.open && s.page === 'Page 1 of 3', `${vp}: choosing Learn before any choice shows the introduction at Page 1 of 3`, s);
  // The top-bar Learn button is the second trigger for the same behaviour.
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(300);
  check(!(await introState(p)).open && ((await h.stored())?.opening ?? null) === null, `${vp}: Escape closes it again without a choice`);
  await p.click('#learn-open');
  await pause(300);
  s = await introState(p);
  check(s.open && s.page === 'Page 1 of 3', `${vp}: the top-bar Learn button before any choice also shows the introduction at Page 1 of 3`, s);
  await p.click('#tutorial-intro-next');
  await p.click('#tutorial-intro-next');
  await p.click('[data-tutorial-opening="none"]');
  s = await introState(p);
  const progress = await h.stored();
  check(!s.open && progress?.opening === 'none' && progress.activeLessonId === null, `${vp}: Explore on My Own closes it, records 'none' and starts nothing`, { s, progress });
  // Revisit from the Learn menu at any time.
  await h.openLearn();
  check(await p.js(`Boolean(document.querySelector('[data-tutorial-intro-entry] #tutorial-intro-open'))`), `${vp}: Learn menu offers "Read the introduction"`);
  await p.click('#tutorial-intro-open');
  await walkIntro(p, vp, 'reopened from Learn');
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(300);
  check((await h.stored())?.opening === 'none', `${vp}: closing a revisit keeps the recorded choice`);
  // The shared seed for non-tutorial drivers is opening:'none'; after a reload the introduction must stay closed.
  await p.cdp.send('Page.reload');
  await p.wait(`document.getElementById('year-value') && document.getElementById('year-value').textContent !== '–'`, 'reloaded view', 30000);
  await pause(800);
  s = await introState(p);
  check(!s.open, `${vp}: with opening 'none' stored, the introduction stays closed after reload`, s);
}

// ---- modes: single / multi ------------------------------------------------------------------------------------------------

async function startGuided(p, vp) {
  const h = helpers(p);
  await p.wait(`document.getElementById('tutorial-opening').open`, 'introduction dialog');
  await p.click('#tutorial-intro-next');
  await p.click('#tutorial-intro-next');
  check((await h.stored())?.activeLessonId == null, `${vp}: Tutorial 1 has not started before the page-3 choice`);
  await p.click('[data-tutorial-opening="guided"]');
  await p.wait(`!document.getElementById('woodland-dialog').open && !document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 40000);
  await h.openLearn();
  await h.waitStep('observe');
  const v = (await h.view()).view;
  check(v.woodlandSummary.livingCount === 288 && v.areas.length === 2, `${vp}: Start Guided Tutorial creates the 2-rack starter and opens Step 1`, v.woodlandSummary);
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
  const tick = (n) => (n >= 4 ? ' ✓' : '');
  return check(got.crops?.value === want.crops && got.fells?.value === want.fells && got.crops?.target === 4 && got.fells?.target === 4 &&
    got.crops.text === 'Crop Trees marked: ' + want.crops + ' of 4' + tick(want.crops) &&
    got.fells.text === 'Trees chosen to fell (in the Work Plan or already felled): ' + want.fells + ' of 4' + tick(want.fells),
  `${vp}: live progress after ${label} matches the engine (Crop Trees ${want.crops}, chosen to fell ${want.fells})`, { want, got });
}

const POINTS = (r1, r2) => [[r1, 6, 8], [r2, 26, 8], [r1, 14, 20], [r2, 34, 20], [r1, 6, 32], [r2, 26, 32]];

async function runSingle(p, vp, width) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  const points = POINTS(r1, r2);
  // Opening steps: first Crop Tree, its competitors, 1 removal.
  const first = await h.pickNear(...points[0]);
  await h.markCrop(first);
  await h.waitStep('mark');
  await h.addCompetitors(1);
  await h.waitStep('wave1');
  check(await h.progressKind() === 'cropRelease', `${vp}: wave1 step card shows the live progress indicator`);
  await checkWaveProgress(p, h, vp, 'entering wave1');
  // Crop Trees 2 and 3 with one removal each: progress increments per tree, the step waits.
  for (const n of [1, 2]) {
    const id = await h.pickNear(...points[n]);
    await h.markCrop(id);
    await checkWaveProgress(p, h, vp, `Crop mark ${n + 1}`);
    await h.addCompetitors(1);
    await checkWaveProgress(p, h, vp, `removal for Crop Tree ${n + 1}`);
  }
  // In-progress evidence: the wave1 step card with its live progress lines at 3 of 4 Crop Trees.
  if (width === 1920) {
    await h.openLearn();
    await p.wait(`document.querySelector('#learn-step [data-tutorial-progress="cropRelease"]')?.getBoundingClientRect().height > 0`, 'visible wave1 progress', 10000);
    const shown = await h.progressLines();
    check(shown.crops?.value === 3 && shown.fells?.value === 3, `${vp}: progress card visible at 3 of 4 Crop Trees for the in-progress screenshot`, shown);
    const file = await p.shot(join(output, 'crop-release-progress-1920x1080.png'));
    log('SHOT ' + file);
  }
  // Crop Tree 4: four marked but only three removals chosen — the step must NOT advance on the mark alone (the base did).
  const fourth = await h.pickNear(...points[3]);
  await h.markCrop(fourth);
  await pause(600);
  check((await h.domStep()) === 'wave1' && (await h.chapter()).activeStepId === 'wave1',
    `${vp}: 4 Crop Trees with 3 chosen removals keeps wave1 active (no advance on Crop marks alone)`);
  await checkWaveProgress(p, h, vp, 'Crop mark 4');
  await h.addCompetitors(1);
  await h.waitStep('execute1', 15000);
  check(true, `${vp}: wave1 completes once 4 Crop Trees and 4 chosen removals exist in the engine`);
  check(await h.progressKind() === 'planExecution', `${vp}: execute1 shows Work Plan progress`);
  // Crop Trees 5 and 6, two removals each, then one Work Plan execution for everything.
  for (const n of [4, 5]) {
    const id = await h.pickNear(...points[n]);
    await h.markCrop(id);
    await h.addCompetitors(2);
  }
  const waiting = await h.progressLines();
  const before = (await h.view()).view;
  check(waiting.waiting?.value === before.pending.length && before.woodlandSummary.cropTreeCount === 6,
    `${vp}: execute1 shows ${before.pending.length} trees waiting in the Work Plan with 6 Crop Trees marked`, { waiting, pending: before.pending.length });
  check((await h.chapter()).activeStepId === 'execute1', `${vp}: nothing advances before the Work Plan is carried out`);
  await h.approveAndExecute();
  await h.openLearn();
  await h.waitStep('advance1', 20000);
  const after = (await h.view()).view;
  const done = await h.chapter();
  check(after.pending.length === 0 && after.approved === null && after.source.workRevision === before.source.workRevision + 1 &&
    done.completedStepIds.includes('wave1') && done.completedStepIds.includes('execute1') && done.activeStepId === 'advance1',
  `${vp}: single-batch execution advances past "Mark & release" and execute1 to "Advance 4–5 years"`, done.completedStepIds);
  await learnPaneClean(p, vp, 'after the single-batch advance');
  if (width === 1920) {
    const file = await p.shot(join(output, 'crop-release-step-advanced-1920x1080.png'));
    log('SHOT ' + file);
  }
  await alreadyStarterGuided(p, h, vp);
}

// Reopening the introduction from Learn and choosing Start Guided Tutorial while already in the starter woodland keeps
// the woodland and the player's progress instead of creating a new one.
async function alreadyStarterGuided(p, h, vp) {
  const before = (await h.view()).view;
  await h.openLearn();
  await p.click('#tutorial-intro-open');
  await p.wait(`document.getElementById('tutorial-opening').open`, 'introduction reopened');
  await p.click('#tutorial-intro-next');
  await p.click('#tutorial-intro-next');
  await p.click('[data-tutorial-opening="guided"]');
  await pause(1500);
  await p.wait(`!document.documentElement.classList.contains('busy')`, 'idle after guided', 15000);
  const after = (await h.view()).view;
  const chapter = await h.chapter();
  check(after.sessionId === before.sessionId && after.source.workRevision === before.source.workRevision &&
    after.source.ecologicalYear === before.source.ecologicalYear && after.woodlandSummary.cropTreeCount === before.woodlandSummary.cropTreeCount &&
    after.woodlandSummary.livingCount === before.woodlandSummary.livingCount && chapter.activeStepId === 'advance1' &&
    !(await introState(p)).open,
  `${vp}: Start Guided Tutorial from the reopened introduction keeps the existing starter woodland and the current step`,
  { before: [before.sessionId, before.source.workRevision, before.source.ecologicalYear, before.woodlandSummary], after: [after.sessionId, after.source.workRevision, after.source.ecologicalYear, after.woodlandSummary], step: chapter.activeStepId });
}

async function runMulti(p, vp) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  const points = POINTS(r1, r2);
  const first = await h.pickNear(...points[0]);
  await h.markCrop(first);
  await h.waitStep('mark');
  await h.addCompetitors(2);
  await h.waitStep('wave1');
  const second = await h.pickNear(...points[1]);
  await h.markCrop(second);
  await h.addCompetitors(1);
  await checkWaveProgress(p, h, vp, 'Crop Tree 2 and its removal');
  // Batch 1 while still in wave1.
  await h.approveAndExecute();
  await h.openLearn();
  check((await h.chapter()).activeStepId === 'wave1', `${vp}: batch 1 (2 Crop Trees) executed, wave1 still active`);
  await checkWaveProgress(p, h, vp, 'batch 1 (felled trees still count)');
  const third = await h.pickNear(...points[2]);
  await h.markCrop(third);
  await h.addCompetitors(1);
  // Release two more trees BEFORE marking them as Crop Trees, and execute that batch: the 4th Crop mark then lands
  // after the last execution. On the base build this left the tutorial waiting for an execution that could never come.
  const fourth = await h.pickNear(...points[3]);
  await h.addCompetitors(1);
  const fifth = await h.pickNear(...points[4]);
  await h.addCompetitors(1);
  await h.approveAndExecute();
  const afterBatch2 = (await h.view()).view;
  check(afterBatch2.pending.length === 0 && afterBatch2.approved === null && afterBatch2.woodlandSummary.cropTreeCount === 3,
    `${vp}: batch 2 executed, plan empty, 3 Crop Trees so far`, afterBatch2.woodlandSummary);
  await h.openLearn();
  check((await h.chapter()).activeStepId === 'wave1', `${vp}: wave1 waits for the 4th Crop Tree`);
  const workRevision = afterBatch2.source.workRevision;
  // Real crown clicks re-select the released trees, then mark them as Crop Trees.
  await reselect(p, h, fourth);
  await h.markCrop(fourth);
  await h.openLearn();
  await h.waitStep('advance1', 15000);
  const done = await h.chapter();
  const now = (await h.view()).view;
  check(done.completedStepIds.includes('wave1') && done.completedStepIds.includes('execute1') && done.activeStepId === 'advance1' &&
    now.source.workRevision === workRevision,
  `${vp}: multi-batch — the 4th Crop mark after the last execution advances past wave1 and execute1 with no further execution`, done.completedStepIds);
  await learnPaneClean(p, vp, 'after the multi-batch advance');
  await reselect(p, h, fifth);
  await h.markCrop(fifth);
  const final = (await h.view()).view;
  check(final.woodlandSummary.cropTreeCount === 5 && (await h.chapter()).activeStepId === 'advance1',
    `${vp}: 5 Crop Trees marked and released across two executions; tutorial stays on "Advance 4–5 years"`, final.woodlandSummary);
}

async function learnPaneClean(p, vp, where) {
  const text = await p.js(`document.querySelector('.learn-panel')?.innerText || ''`);
  return check(text.length > 0 && !/\b(null|undefined|NaN)\b/.test(text), `${vp}: Learn pane shows no "null", "undefined" or "NaN" text ${where}`, text.match(/.{0,40}\b(null|undefined|NaN)\b.{0,20}/));
}

// Re-selects a known tree by a real click on its crown (it may now be felled-around and is no longer "eligible").
async function reselect(p, h, treeId) {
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
