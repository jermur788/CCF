// CCF Multi-2D — UI & map controls (feat/multi-2d-ui-controls-and-floor-assets-v1) verifier over native-Linux Playwright
// Chromium (CDP, SwiftShader WebGL2), on the real page with real clicks and key presses:
//   UC-01  the new controls exist and the page loads with no console error, no 404 and no external request;
//   UC-02  read-only routes: candidates (ordinal by tree ID), tree growth history, batch-prune quote; none changes the plan;
//   UC-03  inspector shows the engine stem form class, crown position and defect note of the selected tree;
//   UC-04  Designate as Habitat Tree: the engine mark lands, the chip says so, the 2.5D ring is drawn, and the N-1 fix
//          makes the tree's prune status ineligible with the engine's own refusal code (no console error);
//   UC-05  the Habitat mark survives a lens switch and a camera snap;
//   UC-06  Crop and Habitat are mutually exclusive (engine);
//   UC-07  Fell this tree on a Habitat Tree opens the explicit warning; Cancel changes nothing; confirm removes the mark and
//          adds exactly one pending Fell;
//   UC-07b when the Fell after the unmark is refused (another client moved the fence in between), the Habitat mark is put
//          back, no Fell is queued and the player is told so (T1); the alert never says "Nothing else changed" while the
//          other client's order is pending (T4, UC-07b-T4);
//   UC-07d (T3) the unmark commits but every rack read after it fails: the Fell is still sent, and the engine ends with the
//          tree either a Habitat Tree again or with a pending Fell (never neither), with a truthful alert;
//   UC-07f (R3-2) the unmark commits and the next two rack reads fail (504): the Fell carries the unmark reply's fence and is
//          queued, with an alert that the racks could not be re-read (never unmarked with no Fell);
//   UC-07g (R3-2) as UC-07f, but a second client moves the fence first so the Fell is refused (PlayerPlanStateStale): the
//          designation is restored with the refusal reply's fence of the same woodland;
//   UC-07h (R4-1) after the unmark a second client marks the SAME tree as a Crop Tree with the post-unmark fence, rack reads
//          fail and the Fell is refused (PlayerPlanStateStale): the recovery reads the tree's state from a fresh GET
//          api/multi/view, sends no habitat/mark, the Crop mark survives and the notice names the Crop conflict;
//   UC-07h2 (R4-1) as UC-07h but the view read fails too: the state comes from the Fell refusal reply's own view and fence;
//   UC-07i (R4-2/R5-1) the Fell commits but its reply is replaced by the host's 503 MultiViewPayloadBudgetExceeded envelope: no
//          habitat/mark, the committed Fell stays pending, and the page reports the pending Fell as the Work Plan's current
//          state without claiming its own request added it (never "no Fell queued", never "Added to the Fell Plan");
//   UC-07i2 (R4-2) as UC-07i but every read after the unmark fails: commands lock with an honest uncertain-outcome notice;
//   UC-07j (R5-1 A) the Fell commits, a second client approves the plan, then the 503: no mark, the approved Fell reported;
//   UC-07k (R5-1 B) the Fell commits, a second client removes it, then the 503: no mark, an unconfirmed outcome, lock;
//   UC-07l (R5-1 C) a second client queues the same tree first, the page's Fell is refused (409) and the reply becomes the
//          503: no mark, no claim that the page added the Fell, the other pending Fell reported;
//   UC-07n (R5-3 E) after a 503 Fell the fresh view omits the tree's row: no mark, lock, "state unavailable" (never dead);
//   UC-07o (R5-1, same-fence non-commit) the page's Fell gets a real 409 WorkReasonRequired (reason blanked at the browser
//          boundary, fence untouched) replaced by the 503: the fresh read has the submitted fence and no Fell, so one fenced
//          Habitat mark restores the tree, and the alert and the batch both say the Fell was not added (never "unconfirmed");
//   UC-07m (R5-2 D) a Crop mark lands between the recovery read and the restore: the restore gets 409, Crop survives, no
//          second mark, the alert says Crop was preserved (never "unmarked");
//   UC-07e (R3-1) a same-recipe, same-seed replacement woodland is started before the first rack read after the unmark
//          answers: the page sends no Fell and no mark, and the replacement equals its creation response;
//   UC-07c (T2) another client starts a new woodland (same recipe and seed, same tree IDs) between the unmark and the Fell:
//          no habitat/mark is sent, the same-ID tree in the new woodland stays unmarked, the new woodland's plan revision,
//          source, orders and designations equal those of its creation, and the alert says the woodland changed;
//   UC-08  candidate filters draw distinct amber (Crop) and green (Habitat) stand rings for exactly the engine candidates of
//          the racks shown, one kind at a time (Stage 1 playtest polish: the switches are exclusive), and the rings never take
//          a map click;
//   UC-09  with Show Crop Candidates on, Tab / Shift+Tab from the Overlays button steps through the Crop candidates (the
//          < Prev | Next > stepper was removed in the Stage 1 playtest polish), selects each, centres the camera on it and
//          opens its inspection card;
//   UC-10  Demo 1 shows the exact engine batch count without prices or hours and one click queues exactly
//          the quoted stems as pending Prune orders;
//   UC-11  T snaps the 2.5D camera to ~90 degrees (each sample waits for the snap's documented end, snap.animating false) and R resets to ~40 degrees with the same selected tree, the same Work Plan
//          marks, selected stem then original fit and no page reload or view re-read; T does nothing while typing or in a modal;
//   UC-11c with the pointer still over a tree whose pixel shows a different tree overhead, the hover pill names the same
//          tree before, during and after T; real pointer movement resumes hit-based hover;
//   UC-12  after an executed thinning the header pill shows the engine delta "(+x.x cm since Thinning 1)" and the inspector
//          growth record gains its thinning checkpoint.
//   Stage B (Sitka floor + extraction rack pack, pure-Sitka Forest Maker woodland):
//   UC-20  the six embedded ground textures decode and the pack is in the scene (relief skins, scatter batches);
//   UC-21  the relief is display-only: the DRAWN skin triangle surface at every stem centre is within 1 um of the engine
//          height, the relief stays within the scaled amplitude, a ground pick still returns the engine elevation, and
//          asset tree bases stay on the engine ground;
//   UC-22  in a fresh woodland the Rack 1 / Rack 2 corridor is derived from the view but no strip module is drawn, because
//          standing trunks touch the 4.0 m strip footprint (the measured gap is reported);
//   UC-23  after the engine fells the trunks of the 3.5 m band (the review's sequence) and then every remaining living trunk
//          touching the 4.0 m footprint, each drawn module's actual mesh rectangle overlaps no standing trunk circle (sides
//          and ends, touching counts), no stem lies inside a drawn module, and the rack strip material renders (capture).
// Usage: node drive-ui-controls.mjs --url <flat /multi URL> --viewport WxH [--out <dir outside repo>] [--chrome <path>]
'use strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, startMenuState } from '../shared/start-menu.mjs';
import { CANVAS, DIAG, STORE, apiCommand, clickEl, evaluate, fetchJson, fenceOf, launchChrome, makeAuditor, mouseMove, newWoodland, renderedFrames,
  reread, saveScreenshot, sleep, wait25DReady, waitFor } from './mg-cdp.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const url = opt('url');
const [vpW, vpH] = opt('viewport', '1280x720').split('x').map(Number);
const outDir = opt('out', null);
const CHROME = opt('chrome', process.env.CHROME || (process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'));
if (!url) { console.error('Usage: node drive-ui-controls.mjs --url <flat /multi URL> --viewport WxH [--out <dir>]'); process.exit(2); }

const vp = `${vpW}x${vpH}`;
const telemetry = { viewport: vp, gates: [] };
let passes = 0;
let failures = 0;
function check(ok, id, title, data) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${id} ${title}`);
  telemetry.gates.push({ id, ok: Boolean(ok), title, data: data === undefined ? null : data });
  if (ok) passes += 1; else failures += 1;
}

const J = JSON.stringify;
// Wave 2 Repair 2 (F-08): back to the 30 s bound. Repair 1 had raised it to 120 s because every stand rebuild released and
// recompiled the ground / line / badge shader programs (65 s busy under ANGLE SwiftShader after the Habitat Fell confirm);
// those materials are now shared per mount. UC-07 reports its measured busy time (uc07BusyMs). UC_IDLE_MS overrides it.
const IDLE_MS = Number(process.env.UC_IDLE_MS) || 30000;
const idle = (cdp) => waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle', IDLE_MS);
const diag = (cdp, expr) => evaluate(cdp, `(async () => { const d = ${DIAG}; return ${expr}; })()`);
async function key(cdp, k, code) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 27 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 27 });
  await sleep(200);
}
// Wave 2 Repair 1 (review F-05): every page load paints the introduction (#intro-screen) and then the Starting Menu
// (#start-menu) over the woodland, and both take the driver's clicks and keys. Pass them the way a player does (the
// introduction's own Next / Begin buttons, then "Back to the woodland") through the shared helpers, after each navigation.
async function enterWorkspace(cdp) {
  await dismissIntroOpening(cdp);
  if ((await startMenuState(cdp)).open) await closeStartMenuToWoodland(cdp);
  await idle(cdp);
}
// The candidate switches live in the Overlays card, which is closed until its button opens it (Stage 1 playtest polish).
async function openOverlays(cdp) {
  if (await evaluate(cdp, `document.getElementById('overlays-panel').hidden`)) await clickEl(cdp, '#overlays-toggle');
  await waitFor(cdp, `!document.getElementById('overlays-panel').hidden`, 'Overlays card open', 5000);
}
// Shift + a number key (code DigitN, as a US layout sends it: key '!', '@', '#'…), the lens switch.
async function shiftDigit(cdp, n) {
  const shifted = { 1: '!', 2: '@', 3: '#', 4: '$', 5: '%' }[n];
  const base = { key: shifted, code: 'Digit' + n, modifiers: 8, windowsVirtualKeyCode: 48 + n, nativeVirtualKeyCode: 48 + n };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: shifted });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await sleep(250);
}
async function blurActive(cdp) { await evaluate(cdp, '(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); return true; })()'); }
// Select a tree through the page's own "Find a tree by its label" box (real typing and Enter).
async function selectByLabel(cdp, treeId) {
  const labelText = await evaluate(cdp, `(async () => (${STORE}).treeLabel(${J(treeId)}))()`);
  await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.scrollIntoView({ block: 'center' }); i.focus(); i.value = ''; return true; })()`);
  await cdp.send('Input.insertText', { text: labelText });
  await key(cdp, 'Enter', 'Enter');
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${J(treeId)})()`, 'select ' + treeId, 10000);
  await idle(cdp);
  await blurActive(cdp);
  await sleep(250);
}
const facts = (cdp, areaId, treeId) => evaluate(cdp, `(async () => {
  const st = ${STORE}; const v = st.state.view; const a = v.areas.find((x) => x.areaId === ${J(areaId)});
  const t = a ? a.trees.find((x) => x.treeId === ${J(treeId)}) : null; const item = st.itemOf(${J(areaId)}, ${J(treeId)});
  const ps = st.pruneStatusOf(${J(areaId)}, ${J(treeId)});
  return { habitat: Boolean(a && a.habitatTreeIds.includes(${J(treeId)})), crop: Boolean(a && a.cropTreeIds.includes(${J(treeId)})),
    status: item ? item.status : null, pending: v.pending.length, planRev: v.planStateRevision, selected: st.selectedId(), lens: st.state.lens,
    prune: ps ? { eligible: ps.eligible, code: ps.refusalCode || null, reason: ps.refusalReason || null, nextYear: ps.nextEligibleYear ?? null } : null,
    s4: (() => { const s = st.s4Tree(${J(areaId)}, ${J(treeId)}); return s ? { eligible: s.pruneEligible, code: s.pruneRefusalCode || null } : null; })(),
    chip: document.getElementById('insp-chip').textContent, chipHidden: document.getElementById('insp-chip').hidden,
    habitatBtn: document.getElementById('habitat-button').textContent, habitatPressed: document.getElementById('habitat-button').getAttribute('aria-pressed'),
    tree: t ? { quality: t.timberQualityClass || null, vigor: t.crownVigor || null, defect: t.defectNote || null, xm: t.xm, zm: t.zm, dbh: t.dbhCm, h: t.heightM } : null,
    alert: (document.getElementById('alert')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 300) };
})()`);

// The whole alert region text (facts() keeps only its first 300 characters).
const alertText = (cdp) => evaluate(cdp, `(document.getElementById('alert')?.textContent || '').replace(/\\s+/g, ' ').trim()`);

async function resetCamera(cdp) {
  const started = Date.now();
  await key(cdp, 'r', 'KeyR');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return !d.camera.overhead && Math.abs(d.camera.polarAngleDeg - 40) < 0.5 &&
    !d.camera.snap.animating && d.camera.zoom === 1; })()`, 'R fits the racks');
  return Date.now() - started;
}

// Press T and wait for that snap to reach its documented end state (d.camera.snap.animating === false after the snap count
// moved on), bounded; returns the milliseconds it took, or null if it did not complete in time. The sample afterwards is the end state, not whatever a fixed sleep happened to catch.
async function snapT(cdp, timeoutMs = 5000) {
  const before = await diag(cdp, 'd.camera.snap ? d.camera.snap.snaps : 0');
  const started = Date.now();
  await key(cdp, 't', 'KeyT');
  const completed = await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.camera.snap && d.camera.snap.snaps > ${before} && d.camera.snap.animating === false; })()`,
    'T snap completion', timeoutMs).catch(() => false);
  return completed ? Date.now() - started : null;
}

async function run(cdp, audit) {
  await cdp.send('Page.navigate', { url });
  await sleep(600);
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view25d-host'))", 'first load');
  // Young enough that Crop Trees sit in the batch-prune window (DBH 12-22 cm, height >= 6 m); 3 racks, mixed species.
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 22, stemsPerHa: 900, seed: 20261204, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  await enterWorkspace(cdp);
  await wait25DReady(cdp, 'UI controls stand');
  await evaluate(cdp, 'window.__ucNoReload = 1; true');

  // ---- UC-01 controls present --------------------------------------------------------------------------------------------
  // Wave 2 (Wave 1 F-02): the < Prev | Next > stepper (#cand-prev, #cand-next, #cand-pos) was removed in the Stage 1 playtest
  // polish, so it must be absent now; Tab / Shift+Tab steps the candidates instead (UC-09).
  const present = await evaluate(cdp, `(() => ['cand-crop-toggle', 'cand-habitat-toggle', 'view25d-overhead',
    'habitat-button', 'insp-form', 'insp-growth', 'batch-prune', 'batch-prune-queue', 'habitat-fell-dialog'].filter((id) => !document.getElementById(id)))()`);
  const stepperGone = await evaluate(cdp, `['cand-prev', 'cand-next', 'cand-pos', 'cand-stepper'].every((id) => !document.getElementById(id))`);
  check(present.length === 0 && stepperGone, 'UC-01', 'every control is in the page (candidate toggles, overhead button, Habitat button, form line, growth record, batch prune, Habitat Fell dialog) and the removed Prev / Next stepper is gone', { missing: present, stepperGone });

  // ---- UC-02 read-only routes --------------------------------------------------------------------------------------------
  const v0 = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const cand = await fetchJson(cdp, 'api/multi/candidates', { fence: fenceOf(v0) });
  const quote0 = await fetchJson(cdp, 'api/multi/prune/batch/quote', { fence: fenceOf(v0) });
  const anyTree = v0.areas[0].trees.find((t) => t.isLiving);
  const hist0 = await fetchJson(cdp, 'api/multi/tree/history', { fence: fenceOf(v0), areaId: v0.areas[0].areaId, treeId: anyTree.treeId });
  const wrongArea = await fetchJson(cdp, 'api/multi/tree/history', { fence: fenceOf(v0), areaId: v0.areas[1].areaId, treeId: anyTree.treeId });
  const stale = await fetchJson(cdp, 'api/multi/candidates', { fence: { ...fenceOf(v0), planStateRevision: v0.planStateRevision + 7 } });
  const v0b = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const ordinal = (list) => list.every((c, i) => i === 0 || list[i - 1].treeId < c.treeId);
  const cropC = cand.payload?.crop || [], habC = cand.payload?.habitat || [];
  check(cand.status === 200 && cropC.length > 0 && habC.length > 0 && ordinal(cropC) && ordinal(habC) &&
    quote0.status === 200 && quote0.payload.quote && typeof quote0.payload.display.contractorCostDisplay === 'string' &&
    hist0.status === 200 && hist0.payload.checkpoints.length >= 2 && hist0.payload.checkpoints[0].kind === 'SimulationStart' &&
    hist0.payload.checkpoints.at(-1).kind === 'Current' && wrongArea.status === 409 && wrongArea.payload.refusal.code === 'UnknownTreeId' &&
    stale.status === 409 && stale.payload.refusal.code === 'PlayerPlanStateStale' && v0b.planStateRevision === v0.planStateRevision,
    'UC-02', `read-only routes answer from the committed root: ${cropC.length} Crop / ${habC.length} Habitat candidates (ordinal by tree ID), batch quote (${quote0.payload?.quote?.eligibleCount} eligible, blocked ${quote0.payload?.quote?.blockedCode}), ${hist0.payload?.checkpoints?.length} growth checkpoints; wrong-area and stale-fence reads are 409 refusals; plan revision unchanged`,
    { crop: cropC.length, habitat: habC.length, quoteStatus: quote0.status, histKinds: hist0.payload?.checkpoints?.map((c) => c.kind), wrongArea: wrongArea.payload?.refusal, stale: stale.payload?.refusal });

  // A habitat candidate in the active rack (Class C / habitat structure) that is not a Crop Tree and has no order.
  const activeArea = await evaluate(cdp, `(async () => (${STORE}).state.areaId)()`);
  const H = habC.find((c) => c.areaId === activeArea) || habC[0];
  // ---- UC-03 inspector form line ---------------------------------------------------------------------------------------------
  await selectByLabel(cdp, H.treeId);
  const f3 = await facts(cdp, H.areaId, H.treeId);
  const formLine = await evaluate(cdp, `(() => { const p = document.getElementById('insp-form'); return { hidden: p.hidden, text: p.textContent,
    form: p.querySelector('[data-insp-form]')?.getAttribute('data-insp-form') || null, vigor: p.querySelector('[data-insp-vigor]')?.getAttribute('data-insp-vigor') || null,
    defect: p.querySelector('[data-insp-defect]')?.textContent || null }; })()`);
  const vigorWords = { Dominant: 'Dominant', CoDominant: 'Co-dominant', Subdominant: 'Subdominant', Suppressed: 'Suppressed' };
  check(!formLine.hidden && formLine.form === f3.tree.quality && formLine.vigor === f3.tree.vigor && formLine.defect === f3.tree.defect &&
    formLine.text.includes('Class ' + f3.tree.quality.slice(-1)) && formLine.text.includes(vigorWords[f3.tree.vigor]) && f3.tree.quality === H.quality,
    'UC-03', `inspector shows the engine marteloscope reading of ${H.treeId}: "${formLine.text}" (record ${f3.tree.quality} / ${f3.tree.vigor} / ${f3.tree.defect})`, { formLine, tree: f3.tree });

  // ---- UC-04 Designate as Habitat Tree -----------------------------------------------------------------------------------
  audit.collect();
  const before4 = audit.consoleIssues.length;
  await clickEl(cdp, '#habitat-button');
  await idle(cdp);
  await waitFor(cdp, `(async () => { const a = (${STORE}).areaView(${J(H.areaId)}); return a && a.habitatTreeIds.includes(${J(H.treeId)}); })()`, 'habitat mark', 10000);
  await sleep(300);
  const f4 = await facts(cdp, H.areaId, H.treeId);
  audit.collect();
  const habitatRing = await diag(cdp, `d.management.habitat.some((m) => m.areaId === ${J(H.areaId)} && m.treeId === ${J(H.treeId)})`);
  const pruneOk = !f4.prune || (f4.prune.eligible === false && f4.prune.code === 'HabitatTreePruneExcluded' && f4.prune.nextYear === null);
  const s4Ok = !f4.s4 || (f4.s4.eligible === false);
  check(f4.habitat && f4.chip === 'H · Habitat Tree' && !f4.chipHidden && f4.habitatPressed === 'true' && f4.habitatBtn === 'Remove Habitat Designation' &&
    habitatRing && pruneOk && s4Ok && Boolean(f4.prune || f4.s4) && audit.consoleIssues.length === before4,
    'UC-04', `Designate as Habitat Tree marks ${H.treeId} in the engine (chip "${f4.chip}", stand ring drawn); N-1: its prune status is ineligible with ${f4.prune ? f4.prune.code : f4.s4 && f4.s4.code} (stage4 pruneEligible=${f4.s4 && f4.s4.eligible}); no console error`,
    { f4, habitatRing, consoleIssues: audit.consoleIssues.slice(before4) });

  // ---- UC-08 candidate rings (one kind at a time) ---------------------------------------------------------------------------
  await openOverlays(cdp);
  await clickEl(cdp, '#cand-crop-toggle');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.candidates.crop.length > 0; })()`, 'stand Crop candidate rings', 15000);
  const mgCrop = await diag(cdp, '({ crop: d.management.candidates.crop.map((c) => c.areaId + ":" + c.treeId), habitat: d.management.candidates.habitat.length, meshes: d.meshes.filter((m) => /candidate|habitat-ring/.test(m.name)).map((m) => ({ name: m.name, count: m.count, material: m.material })) })');
  await openOverlays(cdp);
  await clickEl(cdp, '#cand-habitat-toggle');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.candidates.habitat.length > 0 && d.management.candidates.crop.length === 0; })()`, 'stand Habitat candidate rings', 15000);
  const pressed = await evaluate(cdp, `['cand-crop-toggle', 'cand-habitat-toggle'].map((id) => document.getElementById(id).getAttribute('aria-pressed'))`);
  const mgHab = await diag(cdp, '({ habitat: d.management.candidates.habitat.map((c) => c.areaId + ":" + c.treeId), crop: d.management.candidates.crop.length, habitatRings: d.management.habitat.map((c) => c.treeId), meshes: d.meshes.filter((m) => /candidate|habitat-ring/.test(m.name)).map((m) => ({ name: m.name, count: m.count, material: m.material })) })');
  // The halo switches follow the active rack. Re-read after the Habitat mark changed eligibility.
  const current = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const assessed = (await fetchJson(cdp, 'api/multi/candidates', { fence: fenceOf(current) })).payload;
  const rackIds = list => list.filter(c => c.areaId === activeArea && c.treeId !== H.treeId).map(c => c.areaId + ':' + c.treeId).sort();
  const expCrop = rackIds(assessed.crop);
  const expHab = rackIds(assessed.habitat);
  check(mgCrop.crop.length > 0 && J(mgCrop.crop.slice().sort()) === J(expCrop) && mgCrop.habitat === 0 &&
    mgCrop.meshes.some((m) => m.name === 'mg-candidate-crop-halo' && /candidate-crop/.test(m.material)) &&
    mgHab.habitat.length > 0 && J(mgHab.habitat.slice().sort()) === J(expHab) && mgHab.crop === 0 &&
    mgHab.meshes.some((m) => m.name === 'mg-candidate-habitat-halo' && /candidate-habitat/.test(m.material)) &&
    mgHab.habitatRings.includes(H.treeId) && J(pressed) === J(['false', 'true']), 'UC-08b',
    `2.5D: ${mgCrop.crop.length} amber Crop candidate rings, then (switching to Habitat turns Crop off) ${mgHab.habitat.length} green Habitat rings = exactly the engine candidates of the active rack excluding the marked stem; ${H.treeId} carries the Habitat ring; aria-pressed ${J(pressed)}`, { mgCrop, mgHab, pressed });
  await openOverlays(cdp);
  await clickEl(cdp, '#cand-crop-toggle');
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.management.candidates.crop.length > 0; })()`, 'Crop candidate rings again', 15000);
  // Overhead halos never intercept a pick: a click on a halo-covered crown selects the tree beneath.
  const pickThrough = await evaluate(cdp, `(async () => { const d = ${DIAG}; const st = ${STORE}; const c = d.management.candidates.crop[0];
    const a = st.state.view.areas.find((x) => x.areaId === c.areaId); const t = a.trees.find((x) => x.treeId === c.treeId);
    const p = d.projectWorldToClient(t.xm, c.overheadY, t.zm); const h = p ? d.hitTestClientPoint(p.clientX, p.clientY) : null;
    return { hitKind: h ? h.hitKind : null, treeId: h ? h.treeId : null, overheadPickable: (d.meshes || []).filter((m) => /candidate/.test(m.name)).length }; })()`);
  check(pickThrough.hitKind !== null && pickThrough.hitKind !== 'halo', 'UC-08c', `2.5D candidate halos are non-pickable overhead layers (pick at a halo returns ${pickThrough.hitKind} ${pickThrough.treeId || ''})`, pickThrough);
  // Close the Overlays card again (Esc closes an open floating card first) so the sections below see the plain workspace.
  await key(cdp, 'Escape', 'Escape');
  await waitFor(cdp, `document.getElementById('overlays-panel').hidden`, 'Overlays card closed', 5000);

  // ---- UC-05 survives lens switch and camera snap --------------------------------------------------------------------------
  await selectByLabel(cdp, H.treeId);
  // Wave 2 Repair 1: since the locked key map (owner ruling 2026-12-10) the bare number keys only tick competitors and
  // Shift + n picks the n-th lens on the lens bar, so the lens switch is Shift + (Regeneration's place on the bar).
  const lensBar = await evaluate(cdp, `[...document.querySelectorAll('[data-lens-btn]')].filter((b) => b.getClientRects().length).map((b) => b.getAttribute('data-lens-btn'))`);
  await shiftDigit(cdp, lensBar.indexOf('regeneration') + 1);
  const afterLens = await facts(cdp, H.areaId, H.treeId);
  await shiftDigit(cdp, lensBar.indexOf('woodland') + 1);
  await key(cdp, 't', 'KeyT');
  await sleep(700);
  const afterSnap = await facts(cdp, H.areaId, H.treeId);
  const ringAfterSnap = await diag(cdp, 'd.management.habitat.map((c) => c.treeId)');
  check(afterLens.lens === 'regeneration' && afterLens.habitat && afterLens.chip === 'H · Habitat Tree' && afterSnap.habitat && afterSnap.chip === 'H · Habitat Tree' &&
    ringAfterSnap.includes(H.treeId) && afterSnap.selected === H.treeId, 'UC-05',
    `the Habitat mark survives a lens switch (lens ${afterLens.lens}, chip "${afterLens.chip}") and the T camera snap (ring still drawn, ${H.treeId} still selected)`, { afterLens, afterSnap, ringAfterSnap });
  await key(cdp, 't', 'KeyT'); // back to the angled view
  await sleep(700);

  // ---- UC-06 mutual exclusion -------------------------------------------------------------------------------------------------
  await clickEl(cdp, '#crop-button');
  await idle(cdp);
  await sleep(300);
  const f6a = await facts(cdp, H.areaId, H.treeId);
  await clickEl(cdp, '#habitat-button');
  await idle(cdp);
  await sleep(300);
  const f6b = await facts(cdp, H.areaId, H.treeId);
  check(f6a.crop && !f6a.habitat && f6b.habitat && !f6b.crop, 'UC-06',
    `Crop and Habitat are mutually exclusive in the engine: Crop Tree clears the Habitat mark (crop=${f6a.crop}, habitat=${f6a.habitat}); Designate as Habitat Tree clears Crop (crop=${f6b.crop}, habitat=${f6b.habitat})`, { f6a, f6b });

  // ---- UC-07 Habitat Fell confirmation -------------------------------------------------------------------------------------------
  const p0 = f6b.pending;
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  const dlgOpen = await evaluate(cdp, `document.getElementById('habitat-fell-dialog').open`);
  const dlgText = await evaluate(cdp, `document.getElementById('habitat-fell-text').textContent`);
  await clickEl(cdp, '#habitat-fell-cancel');
  await sleep(300);
  const f7a = await facts(cdp, H.areaId, H.treeId);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  const confirmAt = Date.now();
  await clickEl(cdp, '#habitat-fell-confirm');
  await idle(cdp);
  const uc07BusyMs = Date.now() - confirmAt; // confirm click to the page's busy class clearing (bounded by IDLE_MS)
  console.log(`INFO [${vp}] UC-07 Habitat Fell confirm busy ${uc07BusyMs} ms (idle bound ${IDLE_MS} ms)`);
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${J(H.areaId)}, ${J(H.treeId)}).status === 'PendingFell')()`, 'pending fell after confirm', 15000);
  const f7b = await facts(cdp, H.areaId, H.treeId);
  check(dlgOpen && /Habitat Tree/.test(dlgText) && f7a.habitat && f7a.pending === p0 && !f7b.habitat && f7b.status === 'PendingFell' && f7b.pending === p0 + 1,
    'UC-07', `Fell this tree on a Habitat Tree opens the warning ("${dlgText.slice(0, 70)}…"); Cancel keeps it (pending ${f7a.pending}); confirm removes the designation and adds exactly one pending Fell (pending ${p0} -> ${f7b.pending}; busy ${uc07BusyMs} ms)`, { f7a, f7b, uc07BusyMs, idleBoundMs: IDLE_MS });
  // Remove that Fell again so the batch section below starts from a clean plan.
  await apiCommand(cdp, 'api/multi/pending/remove', { areaId: H.areaId, treeId: H.treeId });
  await reread(cdp);

  // ---- UC-07b the Fell after the unmark is refused: the Habitat mark comes back and the player is told -------------------
  // H is a Habitat Tree again (engine command); then, on the page's own Fell request only, a second client queues another
  // tree first with the same fence, so the page's Fell arrives with a stale fence and is refused by the engine.
  await apiCommand(cdp, 'api/multi/habitat/mark', { areaId: H.areaId, treeId: H.treeId });
  await reread(cdp);
  const other = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${J(H.areaId)});
    const t = a.trees.find((t) => t.isLiving && t.treeId !== ${J(H.treeId)} && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId));
    return t ? { areaId: a.areaId, treeId: t.treeId } : null; })()`);
  await selectByLabel(cdp, H.treeId);
  await evaluate(cdp, `(() => { const real = window.fetch; window.__ucRealFetch = real; window.__ucStaleOnce = true;
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (window.__ucStaleOnce && u.includes('api/multi/pending/add')) {
        window.__ucStaleOnce = false;
        const body = JSON.parse(init.body);
        window.__ucOtherClient = (await real('api/multi/pending/add', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fence: body.fence, areaId: ${J(other && other.areaId)}, treeId: ${J(other && other.treeId)}, reason: 'UC-07b second client' }) })).status;
      }
      return real(input, init);
    }; return true; })()`);
  const f7c0 = await facts(cdp, H.areaId, H.treeId);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  await clickEl(cdp, '#habitat-fell-confirm');
  await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, 'habitat fell outcome', 15000).catch(() => {});
  await idle(cdp);
  await sleep(300);
  const outcome7 = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
  const otherStatus = await evaluate(cdp, `window.__ucOtherClient || null`);
  await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
  const f7c = await facts(cdp, H.areaId, H.treeId);
  const alert7 = await alertText(cdp);
  check(f7c0.habitat && other !== null && otherStatus === 200 && outcome7 && outcome7.treeId === H.treeId && outcome7.fellQueued === false && outcome7.restored === true &&
    outcome7.sessionChanged === false && outcome7.fellCode === 'PlayerPlanStateStale' && f7c.habitat && f7c.status === 'Living' && f7c.chip === 'H · Habitat Tree' &&
    /Fell order not queued/.test(f7c.alert) && /designation was restored in this woodland/.test(f7c.alert), 'UC-07b',
    `(T1) a refused Fell after the unmark in the same woodland (second client moved the fence: ${outcome7 && outcome7.fellCode}) restores the Habitat mark (habitat=${f7c.habitat}, status ${f7c.status}, chip "${f7c.chip}") and says the Fell was not added: "${f7c.alert.slice(0, 160)}"`,
    { outcome7, otherStatus, f7c0: { habitat: f7c0.habitat, pending: f7c0.pending }, f7c });
  // T4: the second client's order is pending in the plan, so the alert must not claim nothing else changed, and must say so.
  check(!/Nothing else changed/i.test(alert7) && /changed elsewhere/.test(alert7) && /may still be pending or approved/.test(alert7) &&
    f7c.pending === f7c0.pending + 1, 'UC-07b-T4',
    `(T4) with another client's order pending (pending ${f7c0.pending} -> ${f7c.pending}) the alert never says "Nothing else changed" and says other orders may still be pending or approved`,
    { alert: alert7 });
  // Undo the second client's order and the Habitat mark so the sections below start as before.
  if (other) await apiCommand(cdp, 'api/multi/pending/remove', { areaId: other.areaId, treeId: other.treeId });
  await apiCommand(cdp, 'api/multi/habitat/unmark', { areaId: H.areaId, treeId: H.treeId });
  await reread(cdp);

  // ---- UC-09 Tab stepping (the < Prev | Next > stepper was removed in the Stage 1 playtest polish) ------------------------------
  await reread(cdp);
  const list = await evaluate(cdp, `(async () => { const st = ${STORE}; const c = st.state.candidates; return c && c.crop ? c.crop.map((x) => ({ ...x, kind: 'crop' })) : null; })()`);
  await evaluate(cdp, `(async () => { const st = ${STORE}; if (!st.state.candidateFilter.crop) document.getElementById('cand-crop-toggle').click(); return true; })()`);
  await idle(cdp);
  const tabKey = async (shift) => {
    const base = { key: 'Tab', code: 'Tab', modifiers: shift ? 8 : 0, windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };
  const steps = [];
  for (const shift of [false, false, true]) {
    await evaluate(cdp, `document.getElementById('overlays-toggle').focus(); true`);
    await tabKey(shift);
    await idle(cdp);
    await sleep(450);
    steps.push(await evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; const id = st.selectedId(); const a = st.state.areaId;
      const t = st.treeIn(a, id); return { id, areaId: a, focus: document.activeElement ? document.activeElement.id : null,
      inspectorOpen: !document.getElementById('inspector-body').hidden, inspId: document.getElementById('insp-id').textContent, label: st.treeLabel(id),
      target: d.camera.target, tree: t ? [t.xm, t.zm] : null }; })()`));
  }
  const centred = (s) => s.tree && Math.abs(s.target[0] - s.tree[0]) < 0.6 && Math.abs(s.target[2] - (-s.tree[1])) < 0.6;
  const zSign = await evaluate(cdp, `(async () => { const g = await import(new URL('multi/map/view25d/geometry.js', location.href).href); return g.sceneZFromWorldZ(10); })()`);
  const centredZ = (s) => s.tree && Math.abs(s.target[0] - s.tree[0]) < 0.6 && Math.abs(s.target[2] - (zSign / 10) * s.tree[1]) < 0.6;
  const inList = (s) => Boolean(list && list.some((c) => c.areaId === s.areaId && c.treeId === s.id));
  check(list && list.length >= 2 && steps.every(inList) && steps[1].id !== steps[0].id && steps[2].id === steps[0].id &&
    steps.every((s) => s.focus === 'overlays-toggle') &&
    steps.every((s) => s.inspectorOpen && s.inspId.includes(s.label.split('-').pop())) && steps.every((s) => centred(s) || centredZ(s)), 'UC-09',
    `Tab, Tab, Shift+Tab from the Overlays button step the Crop candidates ${steps.map((s) => s.id).join(' -> ')} (focus stays on the button), each centred (camera target on the tree) with its inspection card open`, { steps, first: list && list.slice(0, 3) });

  // ---- UC-10 batch prune -----------------------------------------------------------------------------------------------------
  // Mark Crop Trees inside the engine window so the quote has eligible stems (setup through the same commands the UI sends).
  const pruneWindow = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    return a.trees.filter((t) => t.isLiving && t.dbhCm >= 13 && t.dbhCm <= 21 && t.heightM >= 6.5 && t.timberQualityClass !== 'ClassC' && !a.habitatTreeIds.includes(t.treeId) && !a.cropTreeIds.includes(t.treeId))
      .slice(0, 5).map((t) => ({ areaId: a.areaId, treeId: t.treeId })); })()`);
  for (const t of pruneWindow) await apiCommand(cdp, 'api/multi/crop/mark', t);
  await reread(cdp);
  await clickEl(cdp, '#workplan-open');
  await waitFor(cdp, `document.getElementById('batch-prune').getAttribute('data-eligible') !== null`, 'batch quote shown', 15000).catch(async (err) => {
    const why = await evaluate(cdp, `(async () => { const st = ${STORE}; return { pane: document.getElementById('side').getAttribute('data-pane'),
      overlay: document.body.getAttribute('data-plan-overlay'), active: document.activeElement && (document.activeElement.id || document.activeElement.localName),
      collapsed: st.state.inspectorCollapsed, stage4: Boolean(st.state.stage4), quote: st.state.batchPruneQuote, hidden: document.getElementById('batch-prune').hidden,
      metrics: document.getElementById('batch-prune-metrics').textContent }; })()`).catch(() => null);
    throw new Error(err.message + ' | ' + JSON.stringify(why));
  });
  const vq = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const q = (await fetchJson(cdp, 'api/multi/prune/batch/quote', { fence: fenceOf(vq) })).payload;
  const shownQ = await evaluate(cdp, `(() => { const b = document.getElementById('batch-prune'); return { hidden: b.hidden, count: b.querySelector('[data-batch-count]')?.getAttribute('data-batch-count'),
    cost: b.querySelector('[data-batch-cost]')?.getAttribute('data-batch-cost'), hours: b.querySelector('[data-batch-hours]')?.getAttribute('data-batch-hours'),
    text: document.getElementById('batch-prune-metrics').textContent, excluded: document.getElementById('batch-prune-excluded').textContent,
    disabled: document.getElementById('batch-prune-queue').disabled }; })()`);
  check(!shownQ.hidden && Number(shownQ.count) === q.quote.eligibleCount && shownQ.cost === undefined && shownQ.hours === undefined &&
    shownQ.text === q.quote.eligibleCount + ' eligible Crop Trees' && q.display.contractorCostDisplay && q.display.landownerTimeDisplay &&
    q.quote.eligibleCount > 0 && !shownQ.disabled, 'UC-10a',
    `Demo 1 shows the eligible count without prices or hours: "${shownQ.text}" (engine ${q.quote.eligibleCount} eligible, ${q.display.contractorCostDisplay}, landowner ${q.display.landownerTimeDisplay}); ${shownQ.excluded}`, { shownQ, quote: { eligible: q.quote.eligibleCount, cents: q.quote.contractorCostCents, landownerMinutes: q.quote.landownerMinutes, blocked: q.quote.blockedCode } });
  const prunesBefore = await evaluate(cdp, `(async () => (${STORE}).state.stage4.pendingPrunes.map((o) => o.treeId))()`);
  await clickEl(cdp, '#batch-prune-queue');
  await idle(cdp);
  await sleep(400);
  const prunesAfter = await evaluate(cdp, `(async () => (${STORE}).state.stage4.pendingPrunes.map((o) => o.areaId + ':' + o.treeId))()`);
  const expected = q.quote.eligible.map((c) => c.areaId + ':' + c.treeId).sort();
  const habitatIds = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.flatMap((a) => a.habitatTreeIds))()`);
  check(prunesBefore.length === 0 && J(prunesAfter.slice().sort()) === J(expected) && !prunesAfter.some((k) => habitatIds.includes(k.split(':')[1])), 'UC-10b',
    `one click on Prune All Eligible Crop Trees queued exactly the ${expected.length} quoted stems as pending Prune orders (no Habitat Tree among them)`, { expected, prunesAfter });
  await clickEl(cdp, '[data-pane-button="tree"]');
  await sleep(300);

  // ---- UC-11 overhead snap ---------------------------------------------------------------------------------------------------
  const S = pruneWindow[0] || { areaId: H.areaId, treeId: H.treeId };
  await selectByLabel(cdp, S.treeId);
  audit.collect();
  const viewReads = () => evaluate(cdp, `performance.getEntriesByType('resource').filter((e) => /api\\/multi\\/(view|stand)/.test(e.name)).length`);
  const reads0 = await viewReads();
  await resetCamera(cdp);
  const selected = await evaluate(cdp, `(async () => { const m = ${STORE}; const t = m.treeIn(m.state.areaId, m.selectedId()); return [t.xm, -t.zm]; })()`);
  const cam0 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead })');
  const snapMs1 = await snapT(cdp);
  const cam1 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead, snap: d.camera.snap })');
  const sel1 = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const pressed1 = await evaluate(cdp, `document.getElementById('view25d-overhead').getAttribute('aria-pressed')`);
  if (outDir) telemetry.overheadShot = await saveScreenshot(cdp, outDir, `uc-overhead-${vp}.png`);
  const snapMs2 = await resetCamera(cdp);
  const cam2 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead })');
  const sel2 = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const reads1 = await viewReads();
  const noReload = await evaluate(cdp, 'window.__ucNoReload === 1');
  const sameTarget = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.05);
  check(snapMs1 !== null && snapMs2 !== null && cam1.el >= 89.9 && cam1.overhead && pressed1 === 'true' && Math.abs(cam2.polar - 40) < 0.5 && !cam2.overhead && sel1 === S.treeId && sel2 === S.treeId &&
    cam1.rings === cam0.rings && cam2.rings === cam0.rings && sameTarget(selected, [cam1.target[0], cam1.target[2]]) && sameTarget(cam2.target, cam0.target) && reads1 === reads0 && noReload,
    'UC-11', `T snaps to overhead (elevation ${cam0.el} -> ${cam1.el} deg) and R resets (polar ${cam2.polar} deg) with ${S.treeId} still selected, ${cam0.rings} Work Plan rings kept, selected target then fit restored, ${reads1 - reads0} view re-reads, no reload`, { cam0, cam1, cam2, sel1, sel2, reads0, reads1, snapMs1, snapMs2 });
  // T is ignored while typing and while the start menu is open.
  await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.focus(); return true; })()`);
  await key(cdp, 't', 'KeyT');
  await sleep(600);
  const typed = await diag(cdp, 'd.camera.overhead');
  await blurActive(cdp);
  await clickEl(cdp, '#menu-open');
  await waitFor(cdp, "!document.getElementById('start-menu').hidden", 'modal menu');
  await sleep(300);
  await key(cdp, 't', 'KeyT');
  await sleep(600);
  const modal = await diag(cdp, 'd.camera.overhead');
  await clickEl(cdp, '#start-resume');
  await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.value = ''; return true; })()`);
  check(typed === false && modal === false, 'UC-11b', 'T does nothing while typing in the tree-label box or while the start menu owns focus', { typed, modal });

  // UC-11c (A5-01): find a pixel over a tree in the angled view whose overhead pixel shows a different tree (or none), hover
  // that tree with a real pointer move, snap without moving the pointer, move to release the hold, then reset.
  await blurActive(cdp);
  const hoverPts = await evaluate(cdp, `(async () => { const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect(); const out = [];
    for (let gy = 0.25; gy <= 0.8 && out.length < 60; gy += 0.05) for (let gx = 0.2; gx <= 0.8 && out.length < 60; gx += 0.04) {
      const x = Math.round(rect.left + rect.width * gx), y = Math.round(rect.top + rect.height * gy);
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const h = d.hitTestClientPoint(x, y); if (h && h.hitKind === 'tree') out.push({ x, y, treeId: h.treeId }); }
    return out; })()`);
  await snapT(cdp);
  const overIds = await evaluate(cdp, `(async () => { const d = ${DIAG}; return ${J(hoverPts)}.map((p) => { const h = d.hitTestClientPoint(p.x, p.y); return h && h.hitKind === 'tree' ? h.treeId : null; }); })()`);
  await resetCamera(cdp);
  const hp = hoverPts.find((p, i) => overIds[i] !== p.treeId) || null;
  let hb = null, ho = null, ha = null, hm = null;
  if (hp) {
    await mouseMove(cdp, hp.x + 4, hp.y + 2);
    await sleep(120);
    await mouseMove(cdp, hp.x, hp.y);
    await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.hover.visible && d.hover.treeId === ${J(hp.treeId)}; })()`, 'hover before snap', 5000).catch(() => {});
    // Hover is resolved in an animation-frame callback: read it only after rendered frames (harness fix B).
    await renderedFrames(cdp, 2);
    hb = await diag(cdp, 'd.hover');
    const snapsBefore = await diag(cdp, 'd.camera.snap ? d.camera.snap.snaps : 0');
    await key(cdp, 't', 'KeyT');
    await sleep(350);
    const mid = await diag(cdp, '({ hover: d.hover, animating: d.camera.snap && d.camera.snap.animating })');
    const overheadDone = await waitFor(cdp, `(async () => { const d = ${DIAG}; return d.camera.snap && d.camera.snap.snaps > ${snapsBefore} && d.camera.snap.animating === false; })()`, 'overhead snap completion', 5000).catch(() => false);
    await renderedFrames(cdp, 2);
    ho = await diag(cdp, '({ hover: d.hover, el: d.camera.elevationDeg, under: (() => { const h = d.hitTestClientPoint(' + hp.x + ', ' + hp.y + '); return h && h.hitKind === "tree" ? h.treeId : null; })() })');
    ho.mid = mid;
    ho.completed = overheadDone;
    await mouseMove(cdp, hp.x + 3, hp.y + 3);
    await sleep(350);
    await renderedFrames(cdp, 2);
    hm = await diag(cdp, 'd.hover');
    ho.returnMs = await resetCamera(cdp);
    await renderedFrames(cdp, 2);
    ha = await diag(cdp, '({ hover: d.hover, polar: d.camera.polarAngleDeg })');
  }
  check(hp !== null && ho.completed === true && ho.returnMs !== null && hb.visible && hb.treeId === hp.treeId && ho.hover.visible && ho.hover.treeId === hp.treeId && ho.hover.held && ho.el >= 89.9 &&
    ho.under !== hp.treeId && ho.mid.hover.treeId === hp.treeId && !ha.hover.held && Math.abs(ha.polar - 40) < 0.5 && !hm.held,
    'UC-11c', `pointer fixed at (${hp && hp.x}, ${hp && hp.y}): hovered ${hb && hb.treeId} before T, visible=${ho && ho.hover.visible}, held=${ho && ho.hover.held} overhead (pixel now shows ${ho && ho.under}, last hide reason=${ho && ho.hover.lastHideReason}), held after movement=${hm && hm.held}, R resets to polar ${ha && ha.polar}`,
    { hp, hb, ho, ha, hm });

  // ---- UC-12 header delta after a thinning -----------------------------------------------------------------------------------
  // Clear the queued prunes, fell two non-Crop stems, approve and execute (setup through the engine commands), then read the
  // header and the growth record of a surviving tree.
  for (const k of prunesAfter) { const [areaId, treeId] = k.split(':'); await apiCommand(cdp, 'api/multi/prune/remove', { areaId, treeId }); }
  await reread(cdp);
  const fellIds = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    return a.trees.filter((t) => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId)).slice(0, 2).map((t) => ({ areaId: a.areaId, treeId: t.treeId })); })()`);
  for (const t of fellIds) await apiCommand(cdp, 'api/multi/pending/add', { ...t, reason: 'UC-12 thinning' });
  const ap = await apiCommand(cdp, 'api/multi/plan/approve', {});
  const plan = ap.payload.view.approved;
  const ex = await apiCommand(cdp, 'api/multi/plan/execute', { planId: plan.planId, executionKey: plan.executionKey });
  await reread(cdp);
  await selectByLabel(cdp, S.treeId);
  await waitFor(cdp, `document.getElementById('insp-growth').getAttribute('data-growth-rows') !== null`, 'growth rows', 10000);
  const hdr = await evaluate(cdp, `(async () => { const st = ${STORE}; const v = st.state.view; const chip = document.getElementById('stand-chip');
    const d = chip.querySelector('[data-delta-dbh]'); return { text: chip.textContent, delta: d ? d.getAttribute('data-delta-dbh') : null,
      engine: v.woodlandSummary.deltaDbhSinceLastThin, has: v.woodlandSummary.hasThinningBaseline, count: v.thinningCount,
      rows: [...document.querySelectorAll('#insp-growth-list .growth-row')].map((r) => r.getAttribute('data-growth-kind')) }; })()`);
  check(ex.ok && hdr.has && hdr.count === 1 && hdr.delta === Number(hdr.engine).toFixed(1).replace(/^-0\.0$/, '0.0') && /since Thinning 1\)/.test(hdr.text) &&
    hdr.rows.includes('PreThinning') && hdr.rows[0] === 'SimulationStart' && hdr.rows.at(-1) === 'Current', 'UC-12',
    `after one executed thinning the header pill reads "${hdr.text}" (engine delta ${hdr.engine}) and the growth record lists ${hdr.rows.join(' / ')}`, { hdr, execute: ex.refusal || null });

  // ---- UC-07d (T3) the unmark commits but the rack refresh after it fails: the Fell is still attempted ---------------------
  // A fresh Habitat Tree X (engine command). The page's own unmark is real; every rack read (GET api/multi/stand) after it
  // fails until the page sends its Fell, so run() cannot publish the post-unmark frame and the Fell carries the stale fence.
  const pickPlain = () => evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const pend = new Set(st.state.view.pending.map((p) => p.areaId + ':' + p.treeId));
    const t = a.trees.find((t) => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId) && !pend.has(a.areaId + ':' + t.treeId));
    return t ? { areaId: a.areaId, treeId: t.treeId } : null; })()`);
  const X = await pickPlain();
  await apiCommand(cdp, 'api/multi/habitat/mark', X);
  await reread(cdp);
  await selectByLabel(cdp, X.treeId);
  await evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real; window.__ucFailStand = false; window.__ucStandFailed = 0;
    window.__ucSeq = [];
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (u.includes('api/multi/pending/add')) window.__ucFailStand = false;
      if (window.__ucFailStand && u.includes('api/multi/stand')) { window.__ucStandFailed++; return new Response('{}', { status: 500, headers: { 'Content-Type': 'application/json' } }); }
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/unmark')) window.__ucFailStand = true;
      return res;
    }; return true; })()`);
  const fd0 = await facts(cdp, X.areaId, X.treeId);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  await clickEl(cdp, '#habitat-fell-confirm');
  await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, 'T3 habitat fell outcome', 20000).catch(() => {});
  await idle(cdp);
  await sleep(300);
  const outcomeD = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
  const seqD = await evaluate(cdp, `({ seq: window.__ucSeq, standFailed: window.__ucStandFailed })`);
  await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
  const alertD = await alertText(cdp);
  // Engine truth, read directly (not from the page): X is either a Habitat Tree again or has a pending Fell — never neither.
  const vD = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const aD = vD.areas.find((a) => a.areaId === X.areaId);
  const engineHabitatD = aD.habitatTreeIds.includes(X.treeId);
  const enginePendingFellD = vD.pending.some((p) => p.areaId === X.areaId && p.treeId === X.treeId);
  const okBranchD = outcomeD && ((outcomeD.fellQueued === true && enginePendingFellD && !engineHabitatD) ||
    (outcomeD.fellQueued === false && outcomeD.restored === true && engineHabitatD && !enginePendingFellD &&
      /could not be re-read/.test(alertD) && /designation was restored in this woodland/.test(alertD) && /may still be pending or approved/.test(alertD)));
  check(fd0.habitat && seqD.standFailed > 0 && seqD.seq[0] === 'habitat/unmark' && seqD.seq.includes('pending/add') && outcomeD && outcomeD.refreshFailed === true &&
    okBranchD && (engineHabitatD || enginePendingFellD) && !/Nothing else changed/i.test(alertD) && !/Rack refresh failed/.test(alertD), 'UC-07d',
    `(T3) unmark committed, ${seqD.standFailed} rack read(s) after it failed; the page still sent the Fell (${seqD.seq.join(' -> ')}): fellQueued=${outcomeD && outcomeD.fellQueued}, fellCode=${outcomeD && outcomeD.fellCode}, restored=${outcomeD && outcomeD.restored}; engine: habitat=${engineHabitatD}, pending Fell=${enginePendingFellD} (never unmarked with no Fell); "${alertD.slice(0, 200)}"`,
    { outcomeD, seqD, engineHabitatD, enginePendingFellD, alertD });
  // Back to a plain tree before the woodland switch below.
  if (enginePendingFellD) await apiCommand(cdp, 'api/multi/pending/remove', X);
  if (engineHabitatD) await apiCommand(cdp, 'api/multi/habitat/unmark', X);
  await reread(cdp);

  // ---- UC-07f / UC-07g (R3-2) the unmark commits and the next TWO rack reads fail ------------------------------------------
  // Every GET api/multi/stand fails with HTTP 504 from the unmark's reply until the page sends habitat/mark (or the case
  // ends), so both the read after the unmark and the read after the Fell fail; mutation endpoints keep answering.
  // UC-07f: nobody else writes, so the Fell (bound to the unmark's reply fence) is queued and the tree is never left with
  //         neither its designation nor a Fell. UC-07g: a second client queues another tree with the same current fence on
  //         the page's Fell request, a known refusal (PlayerPlanStateStale); the designation is restored with the refusal
  //         reply's fence of the same woodland.
  const installTwoReadFailures = (otherTree) => evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real;
    window.__ucFailStand = false; window.__ucStandFailed = 0; window.__ucSeq = []; window.__ucOtherClient = null; window.__ucOtherOnce = ${J(Boolean(otherTree))};
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (u.includes('api/multi/habitat/mark')) window.__ucFailStand = false;
      if (window.__ucFailStand && u.includes('api/multi/stand')) { window.__ucStandFailed++; return new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } }); }
      if (window.__ucOtherOnce && u.includes('api/multi/pending/add')) {
        window.__ucOtherOnce = false;
        const body = JSON.parse(init.body);
        window.__ucOtherClient = (await real('api/multi/pending/add', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fence: body.fence, areaId: ${J(otherTree && otherTree.areaId)}, treeId: ${J(otherTree && otherTree.treeId)}, reason: 'UC-07g second client' }) })).status;
      }
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/unmark')) window.__ucFailStand = true;
      return res;
    }; return true; })()`);
  const runTwoReadFailures = async (T, otherTree, tag) => {
    await apiCommand(cdp, 'api/multi/habitat/mark', T);
    await reread(cdp);
    await selectByLabel(cdp, T.treeId);
    const before = await facts(cdp, T.areaId, T.treeId);
    await installTwoReadFailures(otherTree);
    await clickEl(cdp, '#add-reference');
    await sleep(300);
    await clickEl(cdp, '#habitat-fell-confirm');
    await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, tag + ' habitat fell outcome', 20000).catch(() => {});
    await idle(cdp);
    await sleep(300);
    const outcome = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
    const seq = await evaluate(cdp, `({ seq: window.__ucSeq, standFailed: window.__ucStandFailed, other: window.__ucOtherClient })`);
    await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
    const alert = await alertText(cdp);
    const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
    const a = v.areas.find((x) => x.areaId === T.areaId);
    return { before, outcome, seq, alert, engineHabitat: a.habitatTreeIds.includes(T.treeId),
      enginePendingFell: v.pending.some((p) => p.areaId === T.areaId && p.treeId === T.treeId),
      otherPending: Boolean(otherTree) && v.pending.some((p) => p.areaId === otherTree.areaId && p.treeId === otherTree.treeId) };
  };
  const F = await pickPlain();
  const rf = await runTwoReadFailures(F, null, 'UC-07f');
  check(rf.before.habitat && rf.seq.standFailed >= 2 && JSON.stringify(rf.seq.seq) === '["habitat/unmark","pending/add"]' && rf.outcome && rf.outcome.refreshFailed === true &&
    rf.outcome.fellQueued === true && rf.outcome.frameCurrent === false && rf.enginePendingFell && !rf.engineHabitat &&
    /Added to the Fell Plan/.test(rf.alert) && /could not be re-read/.test(rf.alert), 'UC-07f',
    `(R3-2) unmark committed and ${rf.seq.standFailed} consecutive rack reads failed (504); the page sent ${rf.seq.seq.join(' -> ')} with the unmark reply's fence: fellQueued=${rf.outcome && rf.outcome.fellQueued}, frameCurrent=${rf.outcome && rf.outcome.frameCurrent}; engine: pending Fell=${rf.enginePendingFell}, habitat=${rf.engineHabitat} (never neither); "${rf.alert.slice(0, 200)}"`,
    rf);
  if (rf.enginePendingFell) await apiCommand(cdp, 'api/multi/pending/remove', F);
  if (rf.engineHabitat) await apiCommand(cdp, 'api/multi/habitat/unmark', F);
  await reread(cdp);
  const G = await pickPlain();
  const otherG = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${J(G.areaId)});
    const pend = new Set(st.state.view.pending.map((p) => p.areaId + ':' + p.treeId));
    const t = a.trees.find((t) => t.isLiving && t.treeId !== ${J(G.treeId)} && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId) && !pend.has(a.areaId + ':' + t.treeId));
    return t ? { areaId: a.areaId, treeId: t.treeId } : null; })()`);
  const rg = await runTwoReadFailures(G, otherG, 'UC-07g');
  check(rg.before.habitat && otherG !== null && rg.seq.other === 200 && rg.seq.standFailed >= 2 &&
    JSON.stringify(rg.seq.seq) === '["habitat/unmark","pending/add","habitat/mark"]' && rg.outcome && rg.outcome.refreshFailed === true &&
    rg.outcome.fellQueued === false && rg.outcome.fellCode === 'PlayerPlanStateStale' && rg.outcome.restored === true && rg.outcome.sessionChanged === false &&
    rg.engineHabitat && !rg.enginePendingFell && rg.otherPending &&
    /designation was restored in this woodland/.test(rg.alert) && /may still be pending or approved/.test(rg.alert) && !/Nothing else changed/i.test(rg.alert), 'UC-07g',
    `(R3-2 known refusal) unmark committed, ${rg.seq.standFailed} consecutive rack reads failed, a second client moved the fence (HTTP ${rg.seq.other}); requests ${rg.seq.seq.join(' -> ')}; Fell refused ${rg.outcome && rg.outcome.fellCode} and the designation was ${rg.outcome && rg.outcome.restored ? 'restored' : 'NOT restored'} with the refusal reply's fence; engine: habitat=${rg.engineHabitat}, pending Fell=${rg.enginePendingFell}, other client's order pending=${rg.otherPending}; "${rg.alert.slice(0, 200)}"`,
    rg);
  if (otherG) await apiCommand(cdp, 'api/multi/pending/remove', otherG);
  if (rg.enginePendingFell) await apiCommand(cdp, 'api/multi/pending/remove', G);
  if (rg.engineHabitat) await apiCommand(cdp, 'api/multi/habitat/unmark', G);
  await reread(cdp);

  // ---- UC-07h / UC-07h2 (R4-1) a second client designates the SAME tree a Crop Tree after the unmark -----------------------
  // The page's unmark is real; every GET api/multi/stand after it fails (504). On the page's Fell request a second client
  // marks the SAME tree as a Crop Tree with the fence that Fell carries (the post-unmark fence), so the Fell is refused
  // PlayerPlanStateStale. The recovery must read the tree's state from one authoritative view, see the Crop designation and
  // send NO habitat/mark (the engine's Habitat mark would erase the Crop mark). UC-07h: the page's GET api/multi/view works,
  // so the state comes from that fresh read. UC-07h2: that read fails too (504), so the state comes from the Fell refusal
  // reply's own view and fence.
  const installCropConflict = (T, failView) => evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real;
    window.__ucFail = false; window.__ucStandFailed = 0; window.__ucViewFailed = 0; window.__ucSeq = []; window.__ucCropClient = null; window.__ucCropOnce = true;
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending|crop)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (window.__ucFail && u.includes('api/multi/stand')) { window.__ucStandFailed++; return new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } }); }
      if (window.__ucFail && ${J(Boolean(failView))} && /api\\/multi\\/view(\\?|$)/.test(u)) { window.__ucViewFailed++; return new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } }); }
      if (window.__ucCropOnce && u.includes('api/multi/pending/add')) {
        window.__ucCropOnce = false;
        const body = JSON.parse(init.body);
        const r = await real('api/multi/crop/mark', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fence: body.fence, areaId: ${J(T.areaId)}, treeId: ${J(T.treeId)} }) });
        let p = null; try { p = await r.json(); } catch { p = null; }
        window.__ucCropClient = { status: r.status, fenceRev: body.fence && body.fence.planStateRevision, newRev: p && p.view ? p.view.planStateRevision : null };
      }
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/unmark')) window.__ucFail = true;
      return res;
    }; return true; })()`);
  const runCropConflict = async (T, failView, tag) => {
    await apiCommand(cdp, 'api/multi/habitat/mark', T);
    await reread(cdp);
    await selectByLabel(cdp, T.treeId);
    const before = await facts(cdp, T.areaId, T.treeId);
    await installCropConflict(T, failView);
    await clickEl(cdp, '#add-reference');
    await sleep(300);
    await clickEl(cdp, '#habitat-fell-confirm');
    await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, tag + ' habitat fell outcome', 20000).catch(() => {});
    await idle(cdp);
    await sleep(300);
    const outcome = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
    const locked = await evaluate(cdp, `(async () => Boolean((${STORE}).state.lock))()`);
    const seq = await evaluate(cdp, `({ seq: window.__ucSeq, standFailed: window.__ucStandFailed, viewFailed: window.__ucViewFailed, crop: window.__ucCropClient })`);
    await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
    const alert = await alertText(cdp);
    const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
    const a = v.areas.find((x) => x.areaId === T.areaId);
    return { before, outcome, locked, seq, alert, engineCrop: a.cropTreeIds.includes(T.treeId), engineHabitat: a.habitatTreeIds.includes(T.treeId),
      enginePendingFell: v.pending.some((p) => p.areaId === T.areaId && p.treeId === T.treeId) };
  };
  const cropConflictOk = (r, source) => r.before.habitat && r.seq.crop && r.seq.crop.status === 200 && r.seq.standFailed >= 2 &&
    JSON.stringify(r.seq.seq) === '["habitat/unmark","pending/add"]' && r.outcome && r.outcome.fellQueued === false &&
    r.outcome.fellCode === 'PlayerPlanStateStale' && r.outcome.markCode === 'NotSent' && r.outcome.restored === false && r.outcome.conflict === 'Crop' &&
    r.outcome.stateSource === source && !r.locked && r.engineCrop && !r.engineHabitat && !r.enginePendingFell &&
    /Crop Tree/.test(r.alert) && /was not restored/.test(r.alert) && /Check the Work Plan/.test(r.alert) &&
    !/restored in this woodland/.test(r.alert) && !/made no other change/i.test(r.alert) && !/Nothing else changed/i.test(r.alert);
  const cropConflictText = (r, what) => `(R4-1) unmark committed, ${r.seq.standFailed} rack reads failed${r.seq.viewFailed ? ` and ${r.seq.viewFailed} view read(s) failed` : ''}; a second client marked the same tree Crop with the post-unmark fence (HTTP ${r.seq.crop && r.seq.crop.status}, revision ${r.seq.crop && r.seq.crop.fenceRev} -> ${r.seq.crop && r.seq.crop.newRev}); Fell ${r.outcome && r.outcome.fellCode}; state from ${what} (${r.outcome && r.outcome.stateSource}); page requests ${r.seq.seq.join(' -> ')} — ${r.seq.seq.includes('habitat/mark') ? 'habitat/mark WAS sent' : 'no habitat/mark sent'}; engine: crop=${r.engineCrop}, habitat=${r.engineHabitat}, pending Fell=${r.enginePendingFell}; "${r.alert.slice(0, 220)}"`;
  const cleanCrop = async (T, r) => {
    if (r.enginePendingFell) await apiCommand(cdp, 'api/multi/pending/remove', T);
    if (r.engineCrop) await apiCommand(cdp, 'api/multi/crop/unmark', T);
    if (r.engineHabitat) await apiCommand(cdp, 'api/multi/habitat/unmark', T);
    await reread(cdp);
  };
  const Hc = await pickPlain();
  const rh = await runCropConflict(Hc, false, 'UC-07h');
  check(cropConflictOk(rh, 'view'), 'UC-07h', cropConflictText(rh, 'a fresh GET api/multi/view'), rh);
  await cleanCrop(Hc, rh);
  const Hc2 = await pickPlain();
  const rh2 = await runCropConflict(Hc2, true, 'UC-07h2');
  check(cropConflictOk(rh2, 'reply') && rh2.seq.viewFailed >= 1, 'UC-07h2', cropConflictText(rh2, "the Fell refusal reply's own view (the view read failed too)"), rh2);
  await cleanCrop(Hc2, rh2);

  // ---- UC-07i / UC-07i2 / UC-07j..UC-07n (R4-2, R5-1, R5-3) the Fell's reply is the host's 503 payload-budget envelope ----
  // The page's unmark and Fell reach the real engine; the Fell's real reply (HTTP 200 commit, or a real 409 refusal) is then
  // replaced at the browser boundary by the envelope the host writes when a reply exceeds the payload budget (HTTP 503
  // {code, bytes, budget}), which the host does only after the command ran. A later view cannot attribute an order to this
  // request (R5-1), so the page never claims "Added to the Fell Plan" or "no Fell queued" after it. Every case asserts the
  // exact page mutation trace and engine truth.
  // UC-07i:  the Fell commits, reads work: no mark, the pending Fell is reported as the current state, attribution unconfirmed;
  //          the reason picker gets the ordinary completion cleanup.
  // UC-07i2: as UC-07i but every read after the unmark fails: commands lock with an honest uncertain-outcome notice.
  // UC-07j (A, approval): the Fell commits, a second client approves the plan, then the 503: no mark, the approved Fell reported.
  // UC-07k (B, removal): the Fell commits, a second client removes it, then the 503: no mark, unconfirmed outcome (never
  //          "not added"), commands lock, the custom reason stays.
  // UC-07l (C, second-client add): a second client queues the same tree first, the page's Fell gets a real 409, replaced by
  //          the 503: the page never claims it added the Fell; no mark; the other pending Fell is reported honestly.
  // UC-07n (E, missing row): the Fell commits, the 503, and every GET api/multi/view after the unmark omits the tree's row:
  //          no mark, commands lock, the notice says the state is unavailable, never that the tree is dead.
  const CUSTOM_REASON = 'UC-07 custom reason (R5)';
  const installFellBudget = (T, mode) => evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real;
    const mode = ${J(mode)}; const T = ${J(T)};
    window.__ucFail = false; window.__ucReadsFailed = 0; window.__ucRowsDropped = 0; window.__ucSeq = []; window.__ucSubst = null; window.__ucOther = [];
    window.__ucMarkStatus = []; window.__ucMarkFences = []; window.__ucFellFence = null;
    const post = async (path, body) => { const r = await real(path, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      let p = null; try { p = await r.json(); } catch { p = null; } return { path, status: r.status, code: p && p.refusal ? p.refusal.code : null, rev: p && p.view ? p.view.planStateRevision : null }; };
    const freshFence = async () => { const v = (await (await real('api/multi/view', { cache: 'no-store', credentials: 'omit' })).json()).view;
      return { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision }; };
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending|crop|plan)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (window.__ucFail && mode.failReads && /api\\/multi\\/(stand|view)(\\?|$)/.test(u)) { window.__ucReadsFailed++; return new Response('{}', { status: 504, headers: { 'Content-Type': 'application/json' } }); }
      if (u.includes('api/multi/pending/add') && window.__ucSubst === null && mode.queueSameFirst) {
        window.__ucOther.push(await post('api/multi/pending/add', { fence: await freshFence(), areaId: T.areaId, treeId: T.treeId, reason: 'UC-07l second client' }));
      }
      if (u.includes('api/multi/pending/add') && window.__ucSubst === null) {
        const sent = JSON.parse(init.body); window.__ucFellFence = sent.fence;
        // UC-07o: only the reason is blanked, so the engine refuses the page's own request (WorkReasonRequired) with its fence intact.
        if (mode.blankReason) init = { ...init, body: JSON.stringify({ ...sent, reason: '' }) };
      }
      if (u.includes('api/multi/habitat/mark')) window.__ucMarkFences.push(JSON.parse(init.body).fence);
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/mark')) window.__ucMarkStatus.push(res.status);
      if (u.includes('api/multi/habitat/unmark')) window.__ucFail = true;
      if (window.__ucFail && mode.dropRow && /api\\/multi\\/view(\\?|$)/.test(u) && res.status === 200) {
        const p = await res.json();
        for (const a of (p.view && p.view.areas) || []) if (a.areaId === T.areaId && Array.isArray(a.trees)) { const n = a.trees.length; a.trees = a.trees.filter((t) => t.treeId !== T.treeId); window.__ucRowsDropped += n - a.trees.length; }
        return new Response(JSON.stringify(p), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.includes('api/multi/pending/add') && window.__ucSubst === null) {
        const raw = await res.text();
        window.__ucSubst = { realStatus: res.status, realBytes: raw.length, realCode: (() => { try { const p = JSON.parse(raw); return p.refusal ? p.refusal.code : null; } catch { return null; } })() };
        if (mode.after === 'approve') window.__ucOther.push(await post('api/multi/plan/approve', { fence: await freshFence() }));
        if (mode.after === 'remove') window.__ucOther.push(await post('api/multi/pending/remove', { fence: await freshFence(), areaId: T.areaId, treeId: T.treeId }));
        if ((mode.substStatuses || [200]).includes(res.status)) {
          return new Response(JSON.stringify({ code: 'MultiViewPayloadBudgetExceeded', bytes: raw.length, budget: Math.max(1, raw.length - 1) }),
            { status: 503, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(raw, { status: res.status, headers: { 'Content-Type': 'application/json' } });
      }
      return res;
    }; return true; })()`);
  const engineTree = async (T) => {
    const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
    const a = v.areas.find((x) => x.areaId === T.areaId);
    const t = a.trees.find((x) => x.treeId === T.treeId);
    const ofT = (p) => p.areaId === T.areaId && p.treeId === T.treeId;
    return { engineHabitat: a.habitatTreeIds.includes(T.treeId), engineCrop: a.cropTreeIds.includes(T.treeId), engineLiving: Boolean(t && t.isLiving),
      enginePendingFell: v.pending.some(ofT), enginePendingReasons: v.pending.filter(ofT).map((p) => p.reason ?? null),
      engineApprovedFell: Boolean(v.approved && v.approved.orders && v.approved.orders.some(ofT)), engineApproved: Boolean(v.approved) };
  };
  const runFellBudget = async (T, mode, tag) => {
    await apiCommand(cdp, 'api/multi/habitat/mark', T);
    await reread(cdp);
    await selectByLabel(cdp, T.treeId);
    const before = await facts(cdp, T.areaId, T.treeId);
    await evaluate(cdp, `(() => { document.getElementById('reason').value = ${J(CUSTOM_REASON)}; return true; })()`);
    await installFellBudget(T, mode);
    await clickEl(cdp, '#add-reference');
    await sleep(300);
    await clickEl(cdp, '#habitat-fell-confirm');
    await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, tag + ' habitat fell outcome', 20000).catch(() => {});
    await idle(cdp);
    await sleep(300);
    const outcome = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
    const page = await evaluate(cdp, `(async () => { const st = ${STORE}; const b = st.state.batchResult;
      return { locked: Boolean(st.state.lock), lock: st.state.lock, reason: document.getElementById('reason').value,
        batch: b ? { confirmed: b.confirmed, guard: b.guard, unconfirmed: b.unconfirmed, notCommitted: b.notCommitted || null, byReread: Boolean(b.confirmedByReread), currentState: b.currentState || null } : null,
        batchText: (document.getElementById('batch-result')?.textContent || '').replace(/\\s+/g, ' ').trim() }; })()`);
    const seq = await evaluate(cdp, `({ seq: window.__ucSeq, readsFailed: window.__ucReadsFailed, rowsDropped: window.__ucRowsDropped, subst: window.__ucSubst, other: window.__ucOther,
      mark: window.__ucMarkStatus, markFences: window.__ucMarkFences, fellFence: window.__ucFellFence })`);
    await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
    const alert = await alertText(cdp);
    const lockText = page.lock ? page.lock.title + ' ' + page.lock.detail : '';
    return { before, outcome, page, seq, alert, lockText, ...(await engineTree(T)) };
  };
  const cleanBudget = async (T, r) => {
    await reread(cdp);
    if (r.engineApproved) await apiCommand(cdp, 'api/multi/plan/cancel', {});
    const after = await engineTree(T);
    if (after.enginePendingFell) await apiCommand(cdp, 'api/multi/pending/remove', T);
    if (after.engineHabitat) await apiCommand(cdp, 'api/multi/habitat/unmark', T);
    if (after.engineCrop) await apiCommand(cdp, 'api/multi/crop/unmark', T);
    await evaluate(cdp, `(() => { document.getElementById('reason').value = ''; return true; })()`);
    await reread(cdp);
  };
  // Never a claim that the Fell was not added / not queued, and never the read-only "last good view is kept" message.
  const NO_FELL_CLAIM = /Fell order not queued|did not add the Fell|no Fell order|Fell was not added|not added to the Fell|last good view is kept|could not be restored/i;
  // Never this page's own success claimed from a later view (R5-1), and never an order attributed to another client.
  const OWN_SUCCESS_CLAIM = /Added to the Fell Plan|Added 1 tree|confirms that the Fell|not added by this page|from another window or player|another change/i;
  const TRACE = '["habitat/unmark","pending/add"]';
  const budgetHonest = (r) => r.before.habitat && r.seq.subst && JSON.stringify(r.seq.seq) === TRACE && !r.engineHabitat &&
    !NO_FELL_CLAIM.test(r.alert) && !NO_FELL_CLAIM.test(r.page.batchText) && !OWN_SUCCESS_CLAIM.test(r.alert) && !OWN_SUCCESS_CLAIM.test(r.page.batchText) &&
    !(r.page.batch && r.page.batch.guard) && r.page.batch && r.page.batch.confirmed.length === 0 && !r.page.batch.byReread &&
    r.outcome && r.outcome.markCode === 'NotSent' && r.outcome.restored === false && r.outcome.fellQueued === null;
  const budgetText = (r, what) => `${what}; real Fell reply HTTP ${r.seq.subst && r.seq.subst.realStatus}${r.seq.subst && r.seq.subst.realCode ? ' ' + r.seq.subst.realCode : ''} replaced by the 503 budget envelope; second client ${J((r.seq.other || []).map((o) => o.path.replace('api/multi/', '') + ' ' + o.status + (o.code ? ' ' + o.code : '')))}; page requests ${r.seq.seq.join(' -> ')} (${r.seq.seq.includes('habitat/mark') ? 'habitat/mark WAS sent' : 'no habitat/mark'}); locked=${r.page.locked}; reason="${r.page.reason}"; engine: pending Fell=${r.enginePendingFell}, approved Fell=${r.engineApprovedFell}, habitat=${r.engineHabitat}, crop=${r.engineCrop}; "${(r.page.locked ? r.lockText : r.alert).slice(0, 260)}"`;

  const Ib = await pickPlain();
  const ri = await runFellBudget(Ib, {}, 'UC-07i');
  check(budgetHonest(ri) && ri.seq.subst.realStatus === 200 && ri.enginePendingFell && !ri.engineApprovedFell && JSON.stringify(ri.enginePendingReasons) === J([CUSTOM_REASON]) &&
    ri.outcome.fellPresent === 'Pending' && ri.outcome.attribution === 'Unconfirmed' && !ri.page.locked && ri.page.reason === '' &&
    /pending in the Work Plan/.test(ri.alert) && /exceeded the active size limit/.test(ri.alert) && /cannot confirm whether its own request added/.test(ri.alert) && /Check the Work Plan/.test(ri.alert) &&
    /cannot confirm/.test(ri.page.batchText), 'UC-07i',
    budgetText(ri, '(R4-2/R5-1) the engine committed the Fell; a fresh read shows it pending, reported without attribution, reason picker reset'), ri);
  await cleanBudget(Ib, ri);

  const Ib2 = await pickPlain();
  const ri2 = await runFellBudget(Ib2, { failReads: true }, 'UC-07i2');
  check(budgetHonest(ri2) && ri2.seq.subst.realStatus === 200 && ri2.enginePendingFell && ri2.seq.readsFailed >= 1 && ri2.outcome.stateUnavailable === true &&
    ri2.page.locked && ri2.page.batch.unconfirmed && ri2.page.batch.unconfirmed.budget && ri2.page.reason === CUSTOM_REASON &&
    /may or may not have been added/.test(ri2.alert) && /Work Plan/.test(ri2.alert) && /until a re-read/.test(ri2.alert), 'UC-07i2',
    budgetText(ri2, `(R4-2, state unavailable) the Fell committed and ${ri2.seq.readsFailed} read(s) after the unmark failed`), ri2);
  await cleanBudget(Ib2, ri2);

  const Ja = await pickPlain();
  const rj = await runFellBudget(Ja, { after: 'approve' }, 'UC-07j');
  check(budgetHonest(rj) && rj.seq.subst.realStatus === 200 && rj.seq.other.length === 1 && rj.seq.other[0].status === 200 && rj.engineApprovedFell &&
    rj.outcome.fellPresent === 'Approved' && rj.outcome.attribution === 'Unconfirmed' && !rj.page.locked &&
    /in the approved Work Plan/.test(rj.alert) && /cannot confirm whether its own request added/.test(rj.alert) && /Check the Work Plan/.test(rj.alert), 'UC-07j',
    budgetText(rj, '(R5-1 A, approval) the Fell committed and a second client approved the plan before the 503'), rj);
  await cleanBudget(Ja, rj);

  const Kb = await pickPlain();
  const rk = await runFellBudget(Kb, { after: 'remove' }, 'UC-07k');
  check(budgetHonest(rk) && rk.seq.subst.realStatus === 200 && rk.seq.other.length === 1 && rk.seq.other[0].status === 200 && !rk.enginePendingFell && !rk.engineApprovedFell &&
    !rk.engineCrop && rk.engineLiving && rk.outcome.outcomeUnconfirmed === true && rk.page.locked && rk.page.reason === CUSTOM_REASON &&
    /woodland changed after the request was sent/.test(rk.lockText) && /cannot tell what happened to its own request/.test(rk.lockText) &&
    /was not restored/.test(rk.lockText) && !NO_FELL_CLAIM.test(rk.lockText) && !/restored in this woodland|made no other change/i.test(rk.alert), 'UC-07k',
    budgetText(rk, '(R5-1 B, removal) the Fell committed and a second client removed it before the 503'), rk);
  await cleanBudget(Kb, rk);

  const Lc = await pickPlain();
  const rl = await runFellBudget(Lc, { queueSameFirst: true, substStatuses: [200, 409] }, 'UC-07l');
  check(budgetHonest(rl) && rl.seq.subst.realStatus === 409 && rl.seq.other.length === 1 && rl.seq.other[0].status === 200 && rl.enginePendingFell &&
    JSON.stringify(rl.enginePendingReasons) === J(['UC-07l second client']) && rl.outcome.fellPresent === 'Pending' && rl.outcome.attribution === 'Unconfirmed' &&
    !rl.page.locked && /pending in the Work Plan/.test(rl.alert) && /cannot confirm whether its own request added/.test(rl.alert), 'UC-07l',
    budgetText(rl, '(R5-1 C, second-client add) a second client queued the same tree first and the page\'s Fell was refused for real before the 503'), rl);
  await cleanBudget(Lc, rl);

  const En = await pickPlain();
  const rn = await runFellBudget(En, { dropRow: true }, 'UC-07n');
  check(budgetHonest(rn) && rn.seq.subst.realStatus === 200 && rn.seq.rowsDropped >= 1 && rn.enginePendingFell && rn.engineLiving && rn.outcome.stateUnavailable === true &&
    rn.page.locked && /could not read the tree's current state/.test(rn.lockText) && /may or may not have been added/.test(rn.lockText) &&
    !/no longer a living tree|dead/i.test(rn.alert) && !/no longer a living tree|dead/i.test(rn.lockText), 'UC-07n',
    budgetText(rn, `(R5-3 E, missing row) the Fell committed and ${rn.seq.rowsDropped} fresh view(s) omitted the tree's row`), rn);
  await cleanBudget(En, rn);

  // UC-07o (R5-1, same-fence non-commit): no other client writes; the page's real Fell is refused (WorkReasonRequired) and the
  // reply becomes the 503. The recovery read carries the very fence the Fell was sent with and no Fell of the tree, so the
  // Fell did not commit: one Habitat mark with that fence restores the tree, and the original Add result is resolved as
  // "not added" (the alert and the batch agree; neither says unconfirmed).
  const Os = await pickPlain();
  const ro = await runFellBudget(Os, { blankReason: true, substStatuses: [409] }, 'UC-07o');
  const UNCONFIRMED_BATCH = /unconfirmed|no confirmed result/i;
  const markFenceO = ro.seq.markFences && ro.seq.markFences[0];
  // Key-order independent: the restore must carry the very fence (session, source, plan-state revision) the Fell carried.
  const canon = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(canon) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]))) : v);
  const sameFenceO = Boolean(markFenceO && ro.seq.fellFence) && J(canon(markFenceO)) === J(canon(ro.seq.fellFence));
  check(ro.before.habitat && ro.seq.subst && ro.seq.subst.realStatus === 409 && ro.seq.subst.realCode === 'WorkReasonRequired' && ro.seq.other.length === 0 &&
    JSON.stringify(ro.seq.seq) === '["habitat/unmark","pending/add","habitat/mark"]' && JSON.stringify(ro.seq.mark) === '[200]' &&
    ro.seq.markFences.length === 1 && sameFenceO &&
    ro.engineHabitat && !ro.engineCrop && !ro.enginePendingFell && !ro.engineApprovedFell && ro.engineLiving &&
    ro.outcome && ro.outcome.fellQueued === false && ro.outcome.restored === true && ro.outcome.fellCode === 'MultiViewPayloadBudgetExceeded' && !ro.page.locked &&
    ro.page.batch && ro.page.batch.confirmed.length === 0 && ro.page.batch.unconfirmed === null && ro.page.batch.notCommitted && ro.page.batch.notCommitted.treeId === Os.treeId &&
    /Fell was not added/.test(ro.alert) && /designation was restored in this woodland/.test(ro.alert) && !OWN_SUCCESS_CLAIM.test(ro.alert) &&
    !UNCONFIRMED_BATCH.test(ro.page.batchText) && /not added/i.test(ro.page.batchText) && /Work Plan was unchanged/.test(ro.page.batchText) &&
    !OWN_SUCCESS_CLAIM.test(ro.page.batchText), 'UC-07o',
    `(R5-1, same-fence non-commit) ${budgetText(ro, "the page's Fell was refused for real (reason blanked at the browser boundary, fence kept)")}; restore HTTP ${J(ro.seq.mark)} with the submitted fence=${sameFenceO} (rev ${markFenceO && markFenceO.planStateRevision}); outcome fellQueued=${ro.outcome && ro.outcome.fellQueued} restored=${ro.outcome && ro.outcome.restored}; batch "${ro.page.batchText.slice(0, 200)}"`, ro);
  await cleanBudget(Os, ro);

  // ---- UC-07m (R5-2 D, Crop race) a Crop mark lands between the recovery read and the restore -----------------------------
  // Reads work. On the page's Fell a second client queues another tree with the Fell's own fence, so the Fell is refused for
  // real (PlayerPlanStateStale). The recovery reads the plain tree and sends habitat/mark with that read's fence; just before
  // it is forwarded a second client marks the SAME tree Crop with that fence (HTTP 200), so the restore is refused (409). The
  // Crop mark must survive, no second mark may be sent, and the alert must say Crop was preserved (never "unmarked").
  const installCropRace = (T, otherTree) => evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real;
    window.__ucSeq = []; window.__ucOther = []; window.__ucMarkStatus = [];
    const post = async (path, body) => { const r = await real(path, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      let p = null; try { p = await r.json(); } catch { p = null; } return { path, status: r.status, code: p && p.refusal ? p.refusal.code : null }; };
    let otherOnce = true; let cropOnce = true;
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending|crop)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (otherOnce && u.includes('api/multi/pending/add')) {
        otherOnce = false;
        window.__ucOther.push(await post('api/multi/pending/add', { fence: JSON.parse(init.body).fence, areaId: ${J(otherTree && otherTree.areaId)}, treeId: ${J(otherTree && otherTree.treeId)}, reason: 'UC-07m second client' }));
      }
      if (cropOnce && u.includes('api/multi/habitat/mark')) {
        cropOnce = false;
        window.__ucOther.push(await post('api/multi/crop/mark', { fence: JSON.parse(init.body).fence, areaId: ${J(T.areaId)}, treeId: ${J(T.treeId)} }));
      }
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/mark')) window.__ucMarkStatus.push(res.status);
      return res;
    }; return true; })()`);
  const Md = await pickPlain();
  const otherM = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${J(Md.areaId)});
    const pend = new Set(st.state.view.pending.map((p) => p.areaId + ':' + p.treeId));
    const t = a.trees.find((t) => t.isLiving && t.treeId !== ${J(Md.treeId)} && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId) && !pend.has(a.areaId + ':' + t.treeId));
    return t ? { areaId: a.areaId, treeId: t.treeId } : null; })()`);
  await apiCommand(cdp, 'api/multi/habitat/mark', Md);
  await reread(cdp);
  await selectByLabel(cdp, Md.treeId);
  const beforeM = await facts(cdp, Md.areaId, Md.treeId);
  await installCropRace(Md, otherM);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  await clickEl(cdp, '#habitat-fell-confirm');
  await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, 'UC-07m habitat fell outcome', 20000).catch(() => {});
  await idle(cdp);
  await sleep(300);
  const outcomeM = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
  const lockedM = await evaluate(cdp, `(async () => Boolean((${STORE}).state.lock))()`);
  const seqM = await evaluate(cdp, `({ seq: window.__ucSeq, other: window.__ucOther, mark: window.__ucMarkStatus })`);
  await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
  const alertM = await alertText(cdp);
  const engM = await engineTree(Md);
  const otherPendingM = Boolean(otherM) && (await fetchJson(cdp, 'api/multi/view')).payload.view.pending.some((p) => p.areaId === otherM.areaId && p.treeId === otherM.treeId);
  const rm = { before: beforeM, outcome: outcomeM, locked: lockedM, seq: seqM, alert: alertM, otherPending: otherPendingM, ...engM };
  check(beforeM.habitat && otherM !== null && seqM.other.length === 2 && seqM.other[0].status === 200 && seqM.other[1].status === 200 &&
    JSON.stringify(seqM.seq) === '["habitat/unmark","pending/add","habitat/mark"]' && JSON.stringify(seqM.mark) === '[409]' &&
    outcomeM && outcomeM.fellCode === 'PlayerPlanStateStale' && outcomeM.restored === false && outcomeM.markCode === 'PlayerPlanStateStale' &&
    outcomeM.afterState && outcomeM.afterState.crop === true && outcomeM.afterState.habitat === false && !lockedM &&
    engM.engineCrop && !engM.engineHabitat && !engM.enginePendingFell && otherPendingM &&
    /restore did not apply/.test(alertM) && /Crop Tree designation was preserved/.test(alertM) && !/unmarked/i.test(alertM) &&
    !/restored in this woodland|made no other change/i.test(alertM), 'UC-07m',
    `(R5-2 D, Crop race) Fell refused for real (${outcomeM && outcomeM.fellCode}); second client ${J(seqM.other.map((o) => o.path.replace('api/multi/', '') + ' ' + o.status))}; page requests ${seqM.seq.join(' -> ')}, restore HTTP ${J(seqM.mark)} (${outcomeM && outcomeM.markCode}); state after from ${outcomeM && outcomeM.afterState && outcomeM.afterState.source}; engine: crop=${engM.engineCrop}, habitat=${engM.engineHabitat}, pending Fell=${engM.enginePendingFell}; "${alertM.slice(0, 260)}"`,
    rm);
  if (otherM) await apiCommand(cdp, 'api/multi/pending/remove', otherM);
  await cleanBudget(Md, rm);

  // ---- UC-07e (R3-1) a replacement woodland answers the FIRST rack read after the unmark -----------------------------------
  // Session A: E is a Habitat Tree; the page unmarks it for real. On the first GET api/multi/stand after the unmark replied, a
  // second client starts a new woodland from the SAME recipe and seed (session B: the same tree IDs, E's ID a living
  // unmarked tree) before that read is answered, so the page's consistent overview + lane pair comes from B. The page must
  // send nothing more (no pending/add, no habitat/mark) and B must stay exactly as its creation response described it.
  const E = await pickPlain();
  await apiCommand(cdp, 'api/multi/habitat/mark', E);
  await reread(cdp);
  await selectByLabel(cdp, E.treeId);
  const sessionE = await evaluate(cdp, `(async () => (${STORE}).state.view.sessionId)()`);
  await evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real; window.__ucArmB = false; window.__ucSeq = []; window.__ucOtherWoodland = null;
    window.__ucSnapB = (v) => v ? JSON.stringify({ planStateRevision: v.planStateRevision, source: v.source, pending: v.pending, approved: v.approved || null,
      areas: v.areas.map((a) => ({ areaId: a.areaId, habitat: a.habitatTreeIds, crop: a.cropTreeIds })) }) : null;
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (window.__ucArmB && u.includes('api/multi/stand')) {
        window.__ucArmB = false;
        const cur = await (await real('api/multi/view', { method: 'GET', cache: 'no-store', credentials: 'omit' })).json();
        const fence = { sessionId: cur.view.sessionId, source: cur.view.source, planStateRevision: cur.view.planStateRevision };
        const made = await real('api/multi/woodland/new', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ choice: 'custom', recipe: ${J(recipe)}, standingDeadwood: true, economyEnabled: false, fence, confirmDiscardUnsaved: true }) });
        let p = null; try { p = await made.json(); } catch { p = null; }
        const pv = p && p.view;
        const e = pv && pv.areas.find((a) => a.areaId === ${J(E.areaId)});
        const t = e && e.trees.find((x) => x.treeId === ${J(E.treeId)});
        window.__ucOtherWoodland = { status: made.status, sessionId: pv ? pv.sessionId : null, before: window.__ucSnapB(pv),
          sameId: t ? { living: Boolean(t.isLiving), habitat: e.habitatTreeIds.includes(t.treeId), crop: e.cropTreeIds.includes(t.treeId) } : null };
      }
      const res = await real(input, init);
      if (u.includes('api/multi/habitat/unmark')) window.__ucArmB = true;
      return res;
    }; return true; })()`);
  const fe0 = await facts(cdp, E.areaId, E.treeId);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  await clickEl(cdp, '#habitat-fell-confirm');
  await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, 'UC-07e habitat fell outcome', 20000).catch(() => {});
  await idle(cdp);
  await sleep(1000);
  const outcomeE = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
  const seqE = await evaluate(cdp, `({ seq: window.__ucSeq, other: window.__ucOtherWoodland })`);
  await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
  const alertE = await alertText(cdp);
  const pageSessionE = await evaluate(cdp, `(async () => (${STORE}).state.view.sessionId)()`);
  const vE = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const afterE = await evaluate(cdp, `window.__ucSnapB(${J(vE)})`);
  const unchangedE = Boolean(seqE.other && seqE.other.before) && afterE === seqE.other.before;
  const aE = vE.areas.find((a) => a.areaId === E.areaId);
  check(fe0.habitat && seqE.other && seqE.other.status === 200 && seqE.other.sessionId !== sessionE && vE.sessionId === seqE.other.sessionId && pageSessionE === vE.sessionId &&
    seqE.other.sameId && seqE.other.sameId.living && !seqE.other.sameId.habitat && JSON.stringify(seqE.seq) === '["habitat/unmark"]' && unchangedE &&
    vE.pending.length === 0 && !aE.habitatTreeIds.includes(E.treeId) &&
    outcomeE && outcomeE.fellSent === false && outcomeE.fellQueued === false && outcomeE.sessionChanged === true && outcomeE.restored === false &&
    /Fell order not sent/.test(alertE) && /woodland changed/.test(alertE) && /nothing was changed or marked in the woodland now shown/.test(alertE), 'UC-07e',
    `(R3-1) a replacement woodland (session ${sessionE} -> ${vE.sessionId}, same recipe and seed; ${E.treeId} there living=${seqE.other && seqE.other.sameId && seqE.other.sameId.living}, unmarked) answered the first rack read after the unmark; the page sent only ${seqE.seq.join(' -> ')} (no Fell, no mark); the replacement's revision, source, orders and designations are ${unchangedE ? 'byte-identical to its creation response' : 'CHANGED'} (pending ${vE.pending.length}); "${alertE.slice(0, 220)}"`,
    { outcomeE, seqE, sessionE, sessionB: vE.sessionId, pageSessionE, unchangedE, afterE, alertE });
  await reread(cdp);

  // ---- UC-07c (T2) another client starts a new woodland between the unmark and the Fell ------------------------------------
  // Session A: Y is a Habitat Tree; the page unmarks it for real. On the page's own Fell request only, a second client starts a
  // new woodland from the SAME recipe and seed (session B, the same tree IDs) with the then-current fence, so the page's Fell
  // reaches session B. The recovery must not send habitat/mark: a same-ID tree in session B must stay unmarked.
  const Y = await pickPlain();
  await apiCommand(cdp, 'api/multi/habitat/mark', Y);
  await reread(cdp);
  await selectByLabel(cdp, Y.treeId);
  const sessionA = await evaluate(cdp, `(async () => (${STORE}).state.view.sessionId)()`);
  const sourceKeysA = await evaluate(cdp, `(async () => Object.keys((${STORE}).state.view.source))()`);
  await evaluate(cdp, `(() => { const real = window.__ucRealFetch || window.fetch; window.__ucRealFetch = real; window.__ucNewOnce = true; window.__ucSeq = [];
    window.fetch = async (input, init) => {
      const u = String(input && input.url ? input.url : input);
      if (/api\\/multi\\/(habitat|pending)\\//.test(u)) window.__ucSeq.push(u.replace(/^.*api\\/multi\\//, ''));
      if (window.__ucNewOnce && u.includes('api/multi/pending/add')) {
        window.__ucNewOnce = false;
        const body = JSON.parse(init.body);
        const made = await real('api/multi/woodland/new', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ choice: 'custom', recipe: ${J(recipe)}, standingDeadwood: true, economyEnabled: false, fence: body.fence, confirmDiscardUnsaved: true }) });
        let p = null; try { p = await made.json(); } catch { p = null; }
        // Session B exactly as the second client created it: every order and designation the page must leave untouched.
        const snap = (v) => v ? JSON.stringify({ planStateRevision: v.planStateRevision, source: v.source, pending: v.pending, approved: v.approved || null,
          areas: v.areas.map((a) => ({ areaId: a.areaId, habitat: a.habitatTreeIds, crop: a.cropTreeIds })) }) : null;
        window.__ucSnapB = snap;
        window.__ucOtherWoodland = { status: made.status, sessionId: p && p.view ? p.view.sessionId : null, before: snap(p && p.view) };
      }
      return real(input, init);
    }; return true; })()`);
  const fc0 = await facts(cdp, Y.areaId, Y.treeId);
  await clickEl(cdp, '#add-reference');
  await sleep(300);
  await clickEl(cdp, '#habitat-fell-confirm');
  await waitFor(cdp, `(async () => (${STORE}).state.habitatFellOutcome !== null)()`, 'T2 habitat fell outcome', 20000).catch(() => {});
  await idle(cdp);
  await sleep(300);
  const outcomeC = await evaluate(cdp, `(async () => (${STORE}).state.habitatFellOutcome)()`);
  const seqC = await evaluate(cdp, `({ seq: window.__ucSeq, other: window.__ucOtherWoodland || null })`);
  await evaluate(cdp, `(() => { window.fetch = window.__ucRealFetch; return true; })()`);
  const alertC = await alertText(cdp);
  const pageSessionC = await evaluate(cdp, `(async () => (${STORE}).state.view.sessionId)()`);
  // Engine truth in session B: the tree with Y's ID exists and is not a Habitat Tree, and no Fell of it is pending.
  const vC = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const aC = vC.areas.find((a) => a.areaId === Y.areaId);
  const sameIdInB = aC ? aC.trees.find((t) => t.treeId === Y.treeId) : null;
  const markedInB = Boolean(aC && aC.habitatTreeIds.includes(Y.treeId));
  const habitatCountB = vC.areas.reduce((n, a) => n + a.habitatTreeIds.length, 0);
  const afterB = await evaluate(cdp, `window.__ucSnapB(${J(vC)})`);
  const unchangedB = Boolean(seqC.other && seqC.other.before) && afterB === seqC.other.before;
  check(fc0.habitat && seqC.other && seqC.other.status === 200 && vC.sessionId !== sessionA && seqC.other.sessionId === vC.sessionId && sameIdInB !== null &&
    unchangedB && !markedInB && habitatCountB === 0 && !seqC.seq.includes('habitat/mark') && seqC.seq[0] === 'habitat/unmark' && seqC.seq.includes('pending/add') &&
    outcomeC && outcomeC.sessionChanged === true && outcomeC.restored === false && outcomeC.fellQueued === false && outcomeC.markCode === 'NotSent' &&
    /woodland changed/.test(alertC) && /nothing was marked in the woodland now shown/.test(alertC) && !/Nothing else changed/i.test(alertC), 'UC-07c',
    `(T2) another client started a new woodland between the unmark and the Fell (session ${sessionA} -> ${vC.sessionId}; page now ${pageSessionC}; Fell ${outcomeC && outcomeC.fellCode}); requests ${seqC.seq.join(' -> ')} — ${seqC.seq.includes('habitat/mark') ? 'habitat/mark WAS sent' : 'no habitat/mark sent'}; ${Y.treeId} exists in the new woodland (${sameIdInB ? 'living=' + sameIdInB.isLiving : 'missing'}) and is ${markedInB ? 'MARKED' : 'unmarked'} (${habitatCountB} Habitat Trees in it); the new woodland's plan revision, source, orders and designations are ${unchangedB ? 'byte-identical to its creation' : 'CHANGED since its creation'}; "${alertC.slice(0, 220)}"`,
    { outcomeC, seqC, sessionA, sessionB: vC.sessionId, pageSessionC, sourceKeysA, markedInB, habitatCountB, unchangedB, afterB, alertC });

  await stageB(cdp, audit);

  audit.collect();
  check(audit.bad.length === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0, 'UC-13',
    `whole run: ${audit.bad.length} failed / 404 / external requests, ${audit.consoleIssues.length} console errors, ${audit.csp.length} CSP violations`,
    { bad: audit.bad, console: audit.consoleIssues, csp: audit.csp.slice(0, 5) });
}

// ---- Stage B: Sitka floor + extraction rack pack --------------------------------------------------------------------------
async function stageB(cdp, audit) {
  // Pure Sitka, so every rack carries the Sitka floor (>= 75 % Sitka); Rack 1 and Rack 2 share the edge at x = 20 m.
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 22, stemsPerHa: 900, seed: 20261204, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  await enterWorkspace(cdp);
  await wait25DReady(cdp, 'stage B 2.5D');
  const gnd = await diag(cdp, `({ tex: d.assets.ground ? d.assets.ground.textures.map((t) => ({ key: t.key, decoded: t.decoded, w: t.width })) : null, err: d.assets.ground && d.assets.ground.error,
    areas: d.ground.areas, scatter: d.ground.scatter, scatterTriangles: d.ground.scatterTriangles, corridor: d.ground.corridor, strip: d.ground.rackStrip,
    meshes: d.meshes.filter((m) => /floor-scatter|rack-strip/.test(m.name)).map((m) => m.name) })`);
  const shown = gnd.areas.map((a) => a.areaId);
  check(gnd.tex && gnd.tex.length === 6 && gnd.tex.every((t) => t.decoded) && gnd.areas.length >= 2 && gnd.areas.every((a) => a.surface === 'sitka-floor' && a.relief) &&
    Object.keys(gnd.scatter).length === 5 && Object.values(gnd.scatter).every((c) => c > 0) && gnd.meshes.filter((m) => m.startsWith('floor-scatter')).length === 5,
    'UC-20', `the ground pack is in the scene: ${gnd.tex && gnd.tex.filter((t) => t.decoded).length}/6 embedded textures decoded (${gnd.tex && gnd.tex.map((t) => t.key).join(', ')}), Sitka relief skin on racks ${shown.join(', ')}, scatter ${JSON.stringify(gnd.scatter)} (${gnd.scatterTriangles} triangles)`,
    { tex: gnd.tex, err: gnd.err, areas: gnd.areas });

  const pick = await evaluate(cdp, `(async () => { const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect(); const out = [];
    for (let gy = 0.3; gy <= 0.85 && out.length < 6; gy += 0.05) for (let gx = 0.2; gx <= 0.8 && out.length < 6; gx += 0.05) {
      const h = d.hitTestClientPoint(rect.left + rect.width * gx, rect.top + rect.height * gy); if (h && h.hitKind === 'ground') out.push(h.elevationM); }
    const st = ${STORE}; const trees = d.assetTreeSample(40); return { groundElevations: out, treeBaseY: trees.map((t) => t.trunkTranslation[1]),
      engineElev: trees.map((t) => { const a = st.state.view.areas.find((x) => x.areaId === t.areaId); const tr = a && a.trees.find((x) => x.treeId === t.treeId); return tr ? (tr.elevationM || 0) : null; }) }; })()`);
  const stemTotal = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.filter((a) => ${J(shown)}.includes(a.areaId)).reduce((n, a) => n + a.trees.length, 0))()`);
  check(gnd.areas.every((a) => a.stemBaseMeasure === 'drawn triangle surface at the stem centre' && a.stemBaseMaxOffsetM <= 1e-6 && a.pinnedVertices > 0 &&
      a.maxAbsDisplacementM > 0.01 && a.maxAbsDisplacementM <= 0.08) && gnd.areas.reduce((n, a) => n + a.stemBaseChecked + a.stemBaseUnderStrip, 0) >= stemTotal &&
    pick.groundElevations.length > 0 && pick.groundElevations.every((e) => Math.abs(e) < 1e-6) && pick.treeBaseY.length > 0 &&
    pick.treeBaseY.every((y, i) => Math.abs(y - pick.engineElev[i]) < 1e-6), 'UC-21',
    `the micro-relief is display-only: displayed up to ${Math.max(...gnd.areas.map((a) => a.maxAbsDisplacementM))} m; the drawn skin triangles at ${gnd.areas.reduce((n, a) => n + a.stemBaseChecked, 0)} stem centres (of ${stemTotal} records) are within ${Math.max(...gnd.areas.map((a) => a.stemBaseMaxOffsetM)).toExponential(1)} m of the engine height (${gnd.areas.reduce((n, a) => n + a.pinnedVertices, 0)} vertices pinned under trunks); ${pick.groundElevations.length} ground picks return the engine elevation (${[...new Set(pick.groundElevations)].join(', ')} m) and ${pick.treeBaseY.length} asset tree bases sit at their engine elevation`,
    { pick, stemTotal, areas: gnd.areas.map((a) => ({ areaId: a.areaId, max: a.maxAbsDisplacementM, stem: a.stemBaseMaxOffsetM, checked: a.stemBaseChecked, underStrip: a.stemBaseUnderStrip, pinned: a.pinnedVertices })) });

  const c0 = gnd.corridor;
  check(c0 && c0.available && c0.centreXM === 20 && c0.rack1 === 'MA-A' && c0.rack2 === 'MA-B' && c0.drawnModules === 0 && gnd.strip.modules === 0 &&
    c0.gateHalfWidthM === 2 && c0.nearestTrunkSurfaceM < c0.gateHalfWidthM && c0.modules.length === 3 && c0.modules.map((m) => m.lengthM).join(',') === '20,20,7.5', 'UC-22',
    `fresh woodland: corridor on the Rack 1 / Rack 2 edge x = ${c0 && c0.centreXM} m (modules ${c0 && c0.modules.map((m) => m.lengthM).join(' / ')} m), but the nearest trunk surface is ${c0 && c0.nearestTrunkSurfaceM} m from the centreline (< ${c0 && c0.gateHalfWidthM} m, the drawn strip half-width), so no strip is drawn: "${c0 && c0.reason}"`,
    { corridor: c0 });

  // Phase 1 (the independent review's sequence): fell every living trunk inside the 3.5 m band (engine Fell orders, approve,
  // execute). Phase 2: fell every remaining living trunk touching the 4.0 m strip footprint, as a first thinning cuts a rack.
  // After each phase, every drawn module's ACTUAL mesh rectangle (the vertices its triangles use) is checked against every
  // standing trunk circle of the view (living or dead, felled stumps excluded): touching or overlapping counts as a failure.
  const touches = (t, r) => { const dx = Math.max(r.minX - t.x, 0, t.x - r.maxX), dz = Math.max(r.minZ - t.z, 0, t.z - r.maxZ); return dx * dx + dz * dz <= t.r * t.r; };
  const fellPhase = async (filterSrc, label) => {
    const ids = await evaluate(cdp, `(async () => { const st = ${STORE}; const out = []; const keep = ${filterSrc};
      for (const a of st.state.view.areas) for (const t of a.trees) if (t.isLiving && keep(t)) out.push({ areaId: a.areaId, treeId: t.treeId });
      return out; })()`);
    let refusedN = 0;
    for (const t of ids) { const r = await apiCommand(cdp, 'api/multi/pending/add', { ...t, reason: label }); if (!r.ok) refusedN += 1; }
    const apx = await apiCommand(cdp, 'api/multi/plan/approve', {});
    const pl = apx.payload && apx.payload.view ? apx.payload.view.approved : null;
    const exx = pl ? await apiCommand(cdp, 'api/multi/plan/execute', { planId: pl.planId, executionKey: pl.executionKey }) : { ok: false };
    await reread(cdp);
    await sleep(600);
    const gg = await diag(cdp, '({ corridor: d.ground.corridor, strip: d.ground.rackStrip, meshes: d.meshes.filter((m) => /rack-strip/.test(m.name)).map((m) => m.name) })');
    const standing = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving || (t.death && t.death.lifeState !== 'FelledStump')).map((t) => ({ id: t.treeId, x: t.xm, z: t.zm, r: t.dbhCm / 200 }))))()`);
    const c = gg.corridor;
    const drawnM = c ? c.modules.filter((m) => m.clear) : [];
    const overlapsM = [];
    for (const rect of gg.strip.meshRects || []) for (const t of standing) if (touches(t, rect)) overlapsM.push({ module: rect.module, id: t.id, x: t.x, z: t.z, r: t.r });
    const insideM = standing.filter((t) => drawnM.some((m) => t.z >= m.z0M && t.z <= m.z1M) && Math.abs(t.x - c.centreXM) <= c.gateHalfWidthM + t.r);
    return { felled: ids.length, refused: refusedN, executed: Boolean(exx.ok), corridor: c, strip: gg.strip, meshes: gg.meshes, drawn: drawnM, overlaps: overlapsM, inside: insideM, standing: standing.length };
  };
  const p1 = await fellPhase('(t) => Math.abs(t.xm - 20) - t.dbhCm / 200 < 1.75', 'UC-23 extraction rack (3.5 m band)');
  const p2 = await fellPhase(`(t) => { const dx = Math.max(Math.abs(t.xm - 20) - 2, 0); const dz = Math.max(0 - t.zm, 0, t.zm - 47.5); const r = t.dbhCm / 200; return dx * dx + dz * dz <= r * r; }`,
    'UC-23 extraction rack (4.0 m strip)');
  const rectsOk = (p) => (p.strip.meshRects || []).length === p.strip.modules && (p.strip.meshRects || []).every((r) => Math.abs(r.minX - 18) < 1e-3 && Math.abs(r.maxX - 22) < 1e-3);
  check(p1.felled > 0 && p1.refused === 0 && p1.executed && p1.overlaps.length === 0 && p1.inside.length === 0 && p1.strip.modules === p1.drawn.length && rectsOk(p1), 'UC-23a',
    `after the review's 3.5 m band clearance (${p1.felled} trunks felled) ${p1.drawn.length} module(s) are drawn (${p1.drawn.map((m) => m.z0M + '-' + m.z1M).join(', ') || 'none'}); actual mesh rectangle vs standing trunk overlaps = ${p1.overlaps.length} over ${p1.standing} standing stems; withheld: ${p1.corridor.modules.filter((m) => !m.clear).map((m) => m.index + ' (' + m.blockingTreeIds.join(' ') + ')').join(', ') || 'none'}`,
    { felled: p1.felled, drawn: p1.drawn.map((m) => [m.z0M, m.z1M]), rects: p1.strip.meshRects, overlaps: p1.overlaps, withheld: p1.corridor.modules.filter((m) => !m.clear) });
  const c1 = p2.corridor;
  const drawn = p2.drawn;
  const g1 = { strip: p2.strip, meshes: p2.meshes };
  // Crossings occupy z = 8..12 m and 40..44 m. Match every retained piece, including both ends.
  const pieces = p2.strip.meshRects.map(r => [r.module, r.minZ, r.maxZ]);
  const expectedPieces = [[0, 0, 8], [0, 12, 20], [1, 20, 40], [2, 44, 47.5]];
  check(p2.refused === 0 && p2.executed && drawn.length === 3 && p2.overlaps.length === 0 && p2.inside.length === 0 && J(pieces) === J(expectedPieces) &&
    J(g1.meshes) === J(['rack-strip:0.0', 'rack-strip:0.1', 'rack-strip:1', 'rack-strip:2.0']) && rectsOk(p2) &&
    c1.centreXM === 20 && c1.widthM === 4 && c1.gaugeM === 2 && JSON.stringify(c1.rutCentresM) === '[-1,1]', 'UC-23',
    `after the remaining ${p2.felled} living trunks touching the 4.0 m footprint were felled, ${g1.strip.modules} strip pieces are drawn on x = ${c1 && c1.centreXM} m (mesh x ${(p2.strip.meshRects || []).map((r) => r.minX.toFixed(3) + '..' + r.maxX.toFixed(3)).join(', ')}, ruts at -1 / +1 m = 2.0 m gauge along Z, ${g1.strip.triangles} triangles); actual mesh rectangle vs standing trunk overlaps = ${p2.overlaps.length}, ${p2.inside.length} stems inside a drawn module (inclusive edge)`,
    { felled: p2.felled, drawn: drawn.map((m) => [m.z0M, m.z1M]), rects: p2.strip.meshRects, overlaps: p2.overlaps, inside: p2.inside, withheld: c1.modules.filter((m) => !m.clear), nearest: c1.nearestTrunkSurfaceM });
  if (outDir && drawn.length > 0) {
    await evaluate(cdp, `(async () => { const d = ${DIAG}; return d.frameWorldPoint(20, 0, ${(drawn[0].z0M + drawn[0].z1M) / 2}, { zoom: 2.4, polarDeg: 40, azimuthDeg: 22 }); })()`);
    telemetry.rackShot = await saveScreenshot(cdp, outDir, `uc-rack-strip-${vp}.png`);
    await key(cdp, 't', 'KeyT');
    await sleep(800);
    telemetry.rackShotOverhead = await saveScreenshot(cdp, outDir, `uc-rack-strip-overhead-${vp}.png`);
    await key(cdp, 't', 'KeyT');
    await sleep(800);
  }
  audit.collect();
}

const browser = await launchChrome(CHROME, 'swiftshader', vpW, vpH);
const { cdp } = browser;
let crashed = null;
try {
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
  await seedTutorialOpeningNone(cdp);
  const audit = makeAuditor(cdp);
  await run(cdp, audit);
} catch (error) {
  crashed = String(error && error.stack ? error.stack : error);
  check(false, 'UC-ERR', 'driver error: ' + crashed.split('\n')[0]);
} finally {
  await browser.close();
}
if (outDir) writeFileSync(join(outDir, `ui-controls-${vp}.json`), JSON.stringify(telemetry, null, 2) + '\n');
const code = failures === 0 ? 0 : 1;
process.stdout.write(`UI-CONTROLS-DRIVER [${vp}]: ${code === 0 ? 'PASS' : 'FAIL'} (${passes} passed, ${failures} failed)\n`, () => process.exit(code));
setTimeout(() => process.exit(code), 5000).unref();
