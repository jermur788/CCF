// CCF Multi 2D tutorial introduction, Habitat Trees and first thinning acceptance driver
// (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201). Headless native Chromium over CDP at 1920x1080 and 1280x720; Microsoft Edge
// is not installed on the Linux host. Every run gets a fresh sitkap1-ui process and a fresh browser profile.
//
//   intro   painted introduction navigation, Begin to Starting Menu, and replay from the menu.
//   single  Stage 1 through both racks with a single Work Plan execution.
//   multi   two early Rack 1 executions followed by a third on Rack 2.
//
// Usage: node tests/tutorial-flow-fix/drive-tutorial-flow.mjs [evidence-dir] [mode ...]
// Build first: dotnet build src/Ui/SitkaP1.Ui.csproj -c Release (SDK 8.0.133 via global.json).
// Test code may compute oracles from the engine view; the product UI may not.
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromiumVersion, lab, makeScratch, pause, uiDll, withPage, withServer } from './harness.mjs';
import { CURRENT_PLAN_READS, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { noOverflowExpr } from '../shared/chromium-boot.mjs';

const output = resolve(process.argv[2] || join(tmpdir(), 'ccf-tutorial-flow-fix-evidence'));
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
  const domStep = () => js(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') || null`);
  const pane = () => js(`document.getElementById('side').getAttribute('data-pane')`);
  const openLearn = async () => { if ((await pane()) !== 'learn') await click('#learn-open'); };
  const waitStep = (id, timeout = 30000) => wait(`document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') === ${S(id)}`, 'step ' + id, timeout);
  const progressLines = () => js(`Object.fromEntries([...document.querySelectorAll('[data-tutorial-progress] [data-progress-key]')]
    .map((n) => [n.dataset.progressKey, { value: Number(n.dataset.value), target: n.dataset.target === '' ? null : Number(n.dataset.target), text: n.textContent }]))`);
  const progressKind = () => js(`document.querySelector('[data-tutorial-progress]')?.getAttribute('data-tutorial-progress') || null`);
  const waitCompetition = () => wait(`(async () => {
    const { state: s } = await import(new URL('multi/store.js', location.href));
    const { competitionTag } = await import(new URL('multi/panels/fell-draft.js', location.href));
    return !s.busy && !s.lock && !s.batch && !s.queueRunning &&
      (!s.competitionTarget || (s.competition && s.competitionTag === competitionTag()));
  })()`, 'current competition read', 30000);
  const selected = () => js(`import(new URL('multi/store.js', location.href)).then((m) => m.selectedId())`);

  // A real 2.5D stand-canvas click on a living tree near (x, z) of a rack that is not a Crop Tree, Habitat Tree or in the plan.
  // Only trees whose projected point hits the unobstructed WebGL2 canvas and raycasts back to that tree are used.
  const treePoint = (areaId, treeId) => js(`(async () => {
    const d = (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics?.();
    const st = await import(new URL('multi/store.js', location.href).href);
    const canvas = document.querySelector('#view25d-host canvas');
    const tree = st.treeIn(${S(areaId)}, ${S(treeId)});
    if (!d || !canvas || !tree) return null;
    for (const fraction of [0.75, 0.62, 0.86, 0.5, 0.92]) {
      const pt = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
      if (!pt) continue;
      for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        const x = pt.clientX + dx, y = pt.clientY + dy;
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = d.hitTestClientPoint(x, y);
        if (hit && hit.hitKind === 'tree' && hit.areaId === ${S(areaId)} && hit.treeId === ${S(treeId)}) return { x, y };
      }
    }
    return null; })()`);

  async function pickNear(areaId, x, z) {
    const v = (await view()).view;
    const area = v.areas.find((a) => a.areaId === areaId);
    const planned = new Set([...v.pending, ...(v.approved?.orders || [])].map((o) => o.treeId));
    const eligible = area.trees.filter((t) => t.isLiving && !area.cropTreeIds.includes(t.treeId) &&
      !area.habitatTreeIds?.includes(t.treeId) && !planned.has(t.treeId));
    eligible.sort((a, b) => Math.hypot(a.xm - x, a.zm - z) - Math.hypot(b.xm - x, b.zm - z));
    for (const tree of eligible.slice(0, 30)) {
      const point = await treePoint(areaId, tree.treeId);
      if (!point) continue;
      await idle();
      await press(point);
      await idle();
      await wait(`document.getElementById('insp-id').textContent.trim() !== ''`, 'tree selected', 15000);
      await waitCompetition();
      const picked = await selected();
      if (eligible.some((candidate) => candidate.treeId === picked)) return picked;
    }
    throw new Error('no unobstructed eligible crown near ' + S({ areaId, x, z }));
  }

  async function markCrop(treeId) {
    const before = (await view()).view.woodlandSummary.cropTreeCount;
    if ((await selected()) !== treeId) throw new Error('selection moved away from ' + treeId);
    await waitCompetition();
    await click('#crop-button');
    await idle();
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.woodlandSummary.cropTreeCount === ${before + 1})`, 'Crop mark recorded', 15000);
    await wait(`import(new URL('multi/store.js', location.href)).then(({ state: s, rootKey }) =>
      s.competition?.report?.targetTreeId === ${S(treeId)} && !s.busy && !s.lock &&
      (!(s.candidateFilter.crop || s.candidateFilter.habitat) || s.candidates?.key === rootKey()))`, 'current marked tree and competitors', 30000);
  }

  async function addCompetitors(count) {
    await waitCompetition();
    await wait(`document.querySelector('#competition-content input[data-draft]:not(:disabled)')`, 'competitor ranks', 20000);
    // The card can reflow between pointer down and up. Use the displayed rank shortcut
    // and verify the corresponding checkbox and server-side order by tree ID.
    const options = await js(`[...document.querySelectorAll('#competition-content input[data-draft]')]
      .map((n, i) => ({ id: n.dataset.draft, rank: i + 1, enabled: !n.disabled && n.checkVisibility() }))
      .filter((r) => r.enabled)`);
    if (options.length < count) throw new Error('only ' + options.length + ' eligible competitors');
    const chosen = options.slice(0, count);
    for (const { id, rank } of chosen) {
      const shortcut = { key: String(rank), code: 'Digit' + rank, windowsVirtualKeyCode: 48 + rank, nativeVirtualKeyCode: 48 + rank };
      await p.cdp.send('Input.dispatchKeyEvent', { ...shortcut, type: 'rawKeyDown' });
      await p.cdp.send('Input.dispatchKeyEvent', { ...shortcut, type: 'keyUp' });
      const selector = '#competition-content input[data-draft=' + S(id) + ']';
      await wait(`document.querySelector(${S(selector)})?.checked`, 'rank ' + rank + ' checked ' + id, 15000);
    }
    const before = (await view()).view.pending.length;
    await waitCompetition();
    await click('#add-button');
    await idle();
    const ids = chosen.map((c) => c.id);
    await wait(`fetch('api/multi/view').then((r) => r.json()).then((p) => p.view.pending.length === ${before + count} &&
      ${S(ids)}.every(id => p.view.pending.some(order => order.treeId === id)))`, 'Fell orders added for ' + ids, 15000);
    await waitCompetition();
  }

  async function approveAndExecute() {
    // Let reads for the current plan finish before a write changes its fence.
    await wait(`import(new URL('multi/store.js', location.href)).then(({ state: s, rootKey }) =>
      !s.busy && !s.batch && !s.queueRunning && (!(s.candidateFilter.crop || s.candidateFilter.habitat) ||
        s.candidates?.key === rootKey()))`, 'current candidates before Work Plan', 30000);
    await waitCompetition();
    await click('#workplan-open');
    await wait(`!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
    await wait(CURRENT_PLAN_READS, 'current plan and pruning quote before approve', 45000);
    await click('#approve');
    await wait(`!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
    await wait(CURRENT_PLAN_READS, 'current plan and pruning quote before execute', 45000);
    await waitCompetition();
    await click('#execute');
    // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
    await wait(NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
    await wait(`!document.documentElement.classList.contains('busy')`, 'execute done', 30000);
    await waitCompetition();
  }

  return { view, stored, chapter, waitCompetition, domStep, pane, openLearn, waitStep, progressLines, progressKind, treePoint, pickNear, markCrop, addCompetitors, approveAndExecute };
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
  check(await introPage(p) === '2' && (await h.stored())?.activeLessonId == null,
    `${vp}: page 2 opens before any lesson starts`);
  await p.click(BEGIN);
  await waitMenu(p);
  check((await h.stored())?.activeLessonId == null, `${vp}: Continue opens the Starting Menu before any lesson starts`);
  await p.click('#start-guided');
  check(await introPage(p) === '3' && (await h.stored())?.activeLessonId == null, `${vp}: Scenario 1 briefing precedes the lesson`);
  await p.click('[data-briefing-back]');
  await waitMenu(p);
  check(!(await introPage(p)) && (await h.stored())?.activeLessonId == null, `${vp}: briefing Back returns to the menu without starting a lesson`);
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
  await p.click('[data-briefing-begin]');
  await p.wait("document.getElementById('opening-veil').hidden && !document.querySelector('.view25d-veil')", 'starter revealed', 60000);
  await p.wait(`!document.getElementById('woodland-dialog').open && !document.documentElement.classList.contains('busy') && document.getElementById('year-value').textContent === '0'`, 'starter woodland', 40000);
  await p.wait(`Boolean(document.querySelector('#view25d-host canvas'))`, '2.5D stand canvas', 60000);
  await p.wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.scenarioOneWoodland && !m.state.busy)`, 'two-rack starter loaded', 40000);
  await h.waitStep('camera');
  const v = (await h.view()).view;
  check(v.woodlandSummary.livingCount === 252 && v.areas.length === 2, `${vp}: Start Guided Tutorial creates the 2-rack starter (252 living trees) and opens Step 1`, v.woodlandSummary);
  await p.click('#tutorial-continue');
  await h.waitStep('observe');
  await p.click('#tutorial-continue');
  await h.waitStep('trees');
  await p.click('#tutorial-continue');
  await h.waitStep('crop');
  // The starter searches rival reports on the current fence before offering its first example.
  await p.wait("Boolean(document.querySelector('[data-tutorial-step-id=crop] #tutorial-example'))", 'release example ready before marking', 45000);
  return v.areas.map((a) => a.areaId);
}

async function checkRack1DraftProgress(p, h, vp, expectedCount, label) {
  await p.wait(`document.querySelector('[data-tutorial-progress="rack1Draft"]')`, 'rack1Draft progress line', 15000);
  const got = await h.progressLines();
  const line = got['crops-queued'];
  return check(line && line.value === expectedCount && line.target === 4,
    `${vp}: live rack1Draft progress after ${label} matches engine (${line?.value} of ${line?.target})`, got);
}

async function reachRack1Framework(p, h, r1) {
  const first = await h.pickNear(r1, 14, 20);
  await h.markCrop(first);
  await h.waitStep('mark');
  await h.addCompetitors(1);
  await h.waitStep('habitat');
  await p.click('#overlays-toggle');
  await p.click('#cand-habitat-toggle');
  await p.wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.candidateFilter.habitat && m.state.candidates?.key === m.rootKey() && m.state.candidates.habitat.some((e) => e.treeId === m.selectedId()))`, 'habitat candidate selected', 30000);
  await p.click('#overlays-close');
  await h.waitCompetition();
  await p.click('#habitat-button');
  await h.waitStep('rack1-framework', 25000);
  await h.waitCompetition();
  return first;
}

async function runSingle(p, vp, width) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  await reachRack1Framework(p, h, r1);
  check(await h.progressKind() === 'rack1Draft', `${vp}: rack1-framework step card shows the live rack1Draft progress indicator`);
  await checkRack1DraftProgress(p, h, vp, 1, 'entering rack1-framework');
  // Mark a second Rack 1 Crop Tree without queueing a rival yet: count stays 1 of 4.
  const second = await h.pickNear(r1, 26, 12);
  await h.markCrop(second);
  check((await h.domStep()) === 'rack1-framework' && (await h.chapter()).activeStepId === 'rack1-framework',
    `${vp}: second Crop Tree without a chosen removal keeps rack1-framework active`);
  await checkRack1DraftProgress(p, h, vp, 1, 'Crop mark 2 before rival');
  if (width === 1920) {
    await p.wait(`document.querySelector('#learn-step [data-tutorial-progress="rack1Draft"]')?.getBoundingClientRect().height > 0`, 'visible rack1Draft progress', 10000);
    const file = await p.shot(join(output, 'crop-release-progress-1920x1080.png'));
    log('SHOT ' + file);
  }
  await h.addCompetitors(1);
  await checkRack1DraftProgress(p, h, vp, 2, 'Crop Tree 2 rival drafted');
  for (const [x, z] of [[6, 8], [30, 30], [8, 32]]) {
    if ((await h.domStep()) !== 'rack1-framework') break;
    const t = await h.pickNear(r1, x, z);
    await h.markCrop(t);
    await h.addCompetitors(1);
  }
  await h.waitStep('rack2-thinning', 25000);
  await p.click('#extend-tab');
  await p.wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.extendTreatment?.preview && !m.state.extendTreatment.pending && !document.getElementById('extend-accept').disabled)`, 'Extend preview ready', 45000);
  await h.waitCompetition();
  await p.click('#extend-accept');
  await h.waitStep('prune', 30000);
  await p.click('#tutorial-continue');
  await h.waitStep('thinning-execute', 30000);
  check(await h.progressKind() === 'planExecution', `${vp}: thinning-execute shows Work Plan progress`);
  const waiting = await h.progressLines();
  const before = (await h.view()).view;
  check(waiting.waiting?.value === before.pending.length && before.pending.some((o) => o.areaId === r2),
    `${vp}: thinning-execute shows ${before.pending.length} trees waiting in the Work Plan across both racks`, { waiting, pending: before.pending.length });
  check((await h.chapter()).activeStepId === 'thinning-execute', `${vp}: nothing advances before the Work Plan is carried out`);
  await h.approveAndExecute();
  await h.waitStep('advance1', 25000);
  const after = (await h.view()).view;
  const done = await h.chapter();
  check(after.pending.length === 0 && after.approved === null && after.source.workRevision === before.source.workRevision + 1 &&
    ['habitat', 'rack1-framework', 'rack2-thinning', 'prune', 'thinning-execute'].every((id) => done.completedStepIds.includes(id)) && done.activeStepId === 'advance1',
  `${vp}: single-batch direct execution advances past rack1-framework, rack2-thinning and thinning-execute to advance1`, done.completedStepIds);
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

// Multi-batch execution: executing Rack 1's first release early during rack1-framework still keeps its progress counted,
// and finishing the remaining Rack 1 trees + Rack 2 in a second batch advances cleanly to advance1.
async function runMulti(p, vp) {
  const h = helpers(p);
  const [r1, r2] = await startGuided(p, vp);
  await reachRack1Framework(p, h, r1);
  const startRevision = (await h.view()).view.source.workRevision;
  // Batch 1: execute the first Rack 1 release early while still on rack1-framework.
  await h.approveAndExecute();
  await h.waitStep('rack1-framework');
  await checkRack1DraftProgress(p, h, vp, 1, 'batch 1 executed early (the felled competitor still counts)');

  // Finish the remaining 3 Rack 1 Crop Trees and execute batch 2 before Rack 2.
  for (const [x, z] of [[26, 12], [6, 8], [30, 30], [8, 32]]) {
    if ((await h.domStep()) !== 'rack1-framework') break;
    const t = await h.pickNear(r1, x, z);
    await h.markCrop(t);
    await h.addCompetitors(1);
  }
  await h.waitStep('rack2-thinning', 25000);
  await h.approveAndExecute();
  const afterBatch2 = (await h.view()).view;
  check(afterBatch2.pending.length === 0 && afterBatch2.approved === null &&
    afterBatch2.source.workRevision === startRevision + 2,
    `${vp}: batch 2 executed Rack 1 work cleanly (workRevision +2, empty plan)`, afterBatch2.woodlandSummary);
  // Now extend Rack 1's treatment to Rack 2 and execute batch 3 -> advances to advance1.
  await p.click('#extend-tab');
  await p.wait(`import(new URL('multi/store.js', location.href)).then((m) => m.state.extendTreatment?.preview && !m.state.extendTreatment.pending && !document.getElementById('extend-accept').disabled)`, 'Extend preview after executed Rack 1', 45000);
  await h.waitCompetition();
  await p.click('#extend-accept');
  await h.waitStep('prune', 30000);
  await p.click('#tutorial-continue');
  await h.waitStep('thinning-execute', 30000);
  await h.approveAndExecute();
  await h.waitStep('advance1', 25000);
  const done = await h.chapter();
  const now = (await h.view()).view;
  check(['habitat', 'rack1-framework', 'rack2-thinning', 'prune', 'thinning-execute'].every((id) => done.completedStepIds.includes(id)) &&
    done.activeStepId === 'advance1' && now.source.workRevision === startRevision + 3 && now.pending.length === 0 && now.areas.find((a) => a.areaId === r2).trees.some((t) => !t.isLiving),
  `${vp}: multi-batch execution across 3 batches reaches advance1 with both racks thinned`, done.completedStepIds);
  await learnPaneClean(p, vp, 'after the multi-batch advance');
}

async function learnPaneClean(p, vp, where) {
  const text = await p.js(`document.querySelector('#tutorial-dock')?.innerText || document.querySelector('.learn-panel')?.innerText || ''`);
  return check(text.length > 0 && !/\b(null|undefined|NaN)\b/.test(text), `${vp}: tutorial card shows no "null", "undefined" or "NaN" text ${where}`, text.match(/.{0,40}\b(null|undefined|NaN)\b.{0,20}/));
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
          const ov = await p.js(noOverflowExpr(width));
          check(ov.ok, `${vp} ${mode}: zero horizontal overflow`, ov);
          const problems = p.problems();
          const traffic = [];
          for (const { method, params } of p.cdp.events) {
            if (method === 'Network.requestWillBeSent' && params.request.url.includes('/api/multi/')) {
              traffic.push([params.requestId, params.request.url.split('/api/multi/').pop().split('?')[0]]);
            }
            if (method === 'Network.responseReceived' && params.response.url.includes('/api/multi/')) {
              traffic.push([params.requestId, params.response.status]);
            }
            if (method === 'Network.responseReceived' && params.response.status >= 400) {
              problems.push('HTTP ' + params.response.status + ' ' + new URL(params.response.url).pathname.split('/api/').pop());
            }
          }
          await writeFile(join(output, tag + '-traffic.json'), JSON.stringify(traffic, null, 2));
          check(problems.length === 0, `${vp} ${mode}: zero console errors, CSP violations, 404s or failed loads`, problems);
        }, output, { webgl: true }), (ok, label, detail) => check(ok, label, detail));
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
