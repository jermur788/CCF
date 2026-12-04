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
//   UC-08  candidate filters draw distinct amber (Crop) and forest-green (Habitat) halos in 2D and 2.5D for exactly the engine
//          candidates of the racks shown, and the halos never take a map click;
//   UC-09  < Prev | Next > steps through the engine candidates in order, selects each, centres the camera on it and opens
//          its inspection card;
//   UC-10  the Work Plan shows the engine batch quote (count, contractor cost, landowner hours) and one click queues exactly
//          the quoted stems as pending Prune orders;
//   UC-11  T snaps the 2.5D camera to ~90 degrees and back to ~40 degrees with the same selected tree, the same Work Plan
//          marks, the same camera target and no page reload or view re-read; T does nothing while typing or in a modal;
//   UC-12  after an executed thinning the header pill shows the engine delta "(+x.x cm since Thinning 1)" and the inspector
//          growth record gains its thinning checkpoint.
//   Stage B (Sitka floor + extraction rack pack, pure-Sitka Forest Maker woodland):
//   UC-20  the six embedded ground textures decode and the pack is in the scene (relief skins, scatter batches);
//   UC-21  the relief is display-only: 0 m at every stem base, within the scaled amplitude, and a ground pick still returns
//          the engine elevation; asset tree bases stay on the engine ground;
//   UC-22  in a fresh woodland the Rack 1 / Rack 2 corridor is derived from the view but no strip module is drawn, because
//          standing trunks sit inside the 3.5 m clearance band (the measured gap is reported);
//   UC-23  after the engine fells the trunks in that band, strip modules are drawn on the shared edge, no stem of the view
//          lies inside a drawn module, and the rack strip material renders (rendered capture for review).
// Usage: node drive-ui-controls.mjs --url <flat /multi URL> --viewport WxH [--out <dir outside repo>] [--chrome <path>]
'use strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { CANVAS, DIAG, STORE, apiCommand, clickEl, evaluate, fetchJson, fenceOf, launchChrome, makeAuditor, newWoodland, reread,
  saveScreenshot, sleep, wait25DReady, waitFor } from './mg-cdp.mjs';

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
const idle = (cdp) => waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle', 30000);
const diag = (cdp, expr) => evaluate(cdp, `(async () => { const d = ${DIAG}; return ${expr}; })()`);
async function key(cdp, k, code) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 27 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 27 });
  await sleep(200);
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

async function run(cdp, audit) {
  await cdp.send('Page.navigate', { url });
  await sleep(600);
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view-switch'))", 'first load');
  // Young enough that Crop Trees sit in the batch-prune window (DBH 12-22 cm, height >= 6 m); 3 racks, mixed species.
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 22, stemsPerHa: 900, seed: 20261204, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  await evaluate(cdp, 'window.__ucNoReload = 1; true');

  // ---- UC-01 controls present --------------------------------------------------------------------------------------------
  const present = await evaluate(cdp, `(() => ['cand-crop-toggle', 'cand-habitat-toggle', 'cand-prev', 'cand-next', 'view25d-overhead',
    'habitat-button', 'insp-form', 'insp-growth', 'batch-prune', 'batch-prune-queue', 'habitat-fell-dialog'].filter((id) => !document.getElementById(id)))()`);
  check(present.length === 0, 'UC-01', 'every new control is in the page (candidate toggles + stepper, overhead button, Habitat button, form line, growth record, batch prune, Habitat Fell dialog)', { missing: present });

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

  // ---- UC-04 Designate as Habitat Tree (2D) -----------------------------------------------------------------------------------
  audit.collect();
  const before4 = audit.consoleIssues.length;
  await clickEl(cdp, '#habitat-button');
  await idle(cdp);
  await waitFor(cdp, `(async () => { const a = (${STORE}).areaView(${J(H.areaId)}); return a && a.habitatTreeIds.includes(${J(H.treeId)}); })()`, 'habitat mark', 10000);
  await sleep(300);
  const f4 = await facts(cdp, H.areaId, H.treeId);
  audit.collect();
  const ring2d = await evaluate(cdp, `Boolean(document.querySelector('#candidate-halos [data-habitat-ring="${H.treeId}"]'))`);
  const pruneOk = !f4.prune || (f4.prune.eligible === false && f4.prune.code === 'HabitatTreePruneExcluded' && f4.prune.nextYear === null);
  const s4Ok = !f4.s4 || (f4.s4.eligible === false);
  check(f4.habitat && f4.chip === 'H · Habitat Tree' && !f4.chipHidden && f4.habitatPressed === 'true' && f4.habitatBtn === 'Remove Habitat Designation' &&
    ring2d && pruneOk && s4Ok && Boolean(f4.prune || f4.s4) && audit.consoleIssues.length === before4,
    'UC-04', `Designate as Habitat Tree marks ${H.treeId} in the engine (chip "${f4.chip}", 2D ring drawn); N-1: its prune status is ineligible with ${f4.prune ? f4.prune.code : f4.s4 && f4.s4.code} (stage4 pruneEligible=${f4.s4 && f4.s4.eligible}); no console error`,
    { f4, ring2d, consoleIssues: audit.consoleIssues.slice(before4) });

  // ---- UC-08 (2D part) candidate halos --------------------------------------------------------------------------------------
  await clickEl(cdp, '#cand-crop-toggle');
  await clickEl(cdp, '#cand-habitat-toggle');
  await waitFor(cdp, `document.querySelectorAll('#candidate-halos .cand-halo-crop').length > 0 && document.querySelectorAll('#candidate-halos .cand-halo-habitat').length > 0`, '2D candidate halos', 15000);
  const halo2d = await evaluate(cdp, `(async () => {
    const st = ${STORE}; const crop = [...document.querySelectorAll('#candidate-halos .cand-halo-crop')]; const hab = [...document.querySelectorAll('#candidate-halos .cand-halo-habitat')];
    const cs = (e) => getComputedStyle(e); const shown = new Set(st.allAreas().filter((a) => st.areaView(a.areaId)).map((a) => a.areaId));
    const h = crop[0]; const r = h.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + 2);
    return { crop: crop.length, habitat: hab.length, cropStroke: cs(crop[0]).stroke, habStroke: cs(hab[0]).stroke,
      pe: [cs(crop[0]).pointerEvents, cs(hab[0]).pointerEvents], topIsHalo: Boolean(top && top.classList && top.classList.contains('cand-halo')),
      shownAreas: [...shown], cropIds: crop.map((e) => e.getAttribute('data-tree')), habIds: hab.map((e) => e.getAttribute('data-tree')),
      pressed: [document.getElementById('cand-crop-toggle').getAttribute('aria-pressed'), document.getElementById('cand-habitat-toggle').getAttribute('aria-pressed')] };
  })()`);
  check(halo2d.crop > 0 && halo2d.habitat > 0 && halo2d.cropStroke !== halo2d.habStroke && halo2d.pe.every((p) => p === 'none') && !halo2d.topIsHalo &&
    halo2d.pressed.every((p) => p === 'true'), 'UC-08a',
    `2D: Show Crop / Habitat Candidates draw ${halo2d.crop} amber (${halo2d.cropStroke}) and ${halo2d.habitat} forest-green (${halo2d.habStroke}) halos; toggles aria-pressed; halos pointer-events none and never the hit target`, halo2d);

  // ---- switch to 2.5D --------------------------------------------------------------------------------------------------------
  await clickEl(cdp, '#view-mode-25d');
  await wait25DReady(cdp, 'ui controls 2.5D');
  const mg = await diag(cdp, '({ crop: d.management.candidates.crop.map((c) => c.areaId + ":" + c.treeId), habitat: d.management.candidates.habitat.map((c) => c.areaId + ":" + c.treeId), habitatRings: d.management.habitat.map((c) => c.treeId), counts: d.counts, meshes: d.meshes.filter((m) => /candidate|habitat-ring/.test(m.name)).map((m) => ({ name: m.name, count: m.count, material: m.material })) })');
  const shownAreas = await evaluate(cdp, `(async () => { const d = ${DIAG}; return [...new Set([...d.management.candidates.crop, ...d.management.candidates.habitat].map((c) => c.areaId))]; })()`);
  const expCrop = cropC.filter((c) => shownAreas.includes(c.areaId)).map((c) => c.areaId + ':' + c.treeId).sort();
  const expHab = habC.filter((c) => shownAreas.includes(c.areaId)).map((c) => c.areaId + ':' + c.treeId).sort();
  check(mg.crop.length > 0 && mg.habitat.length > 0 && J(mg.crop.slice().sort()) === J(expCrop) && J(mg.habitat.slice().sort()) === J(expHab) &&
    mg.meshes.some((m) => m.name === 'mg-candidate-crop-halo' && /candidate-crop/.test(m.material)) && mg.meshes.some((m) => m.name === 'mg-candidate-habitat-halo' && /candidate-habitat/.test(m.material)) &&
    mg.habitatRings.includes(H.treeId), 'UC-08b',
    `2.5D: ${mg.crop.length} amber Crop and ${mg.habitat.length} forest-green Habitat candidate halos = exactly the engine candidates of the racks shown; ${H.treeId} carries the Habitat ring`, mg);
  // Overhead halos never intercept a pick: a click on a halo-covered crown selects the tree beneath.
  const pickThrough = await evaluate(cdp, `(async () => { const d = ${DIAG}; const st = ${STORE}; const c = d.management.candidates.crop[0];
    const a = st.state.view.areas.find((x) => x.areaId === c.areaId); const t = a.trees.find((x) => x.treeId === c.treeId);
    const p = d.projectWorldToClient(t.xm, c.overheadY, t.zm); const h = p ? d.hitTestClientPoint(p.clientX, p.clientY) : null;
    return { hitKind: h ? h.hitKind : null, treeId: h ? h.treeId : null, overheadPickable: (d.meshes || []).filter((m) => /candidate/.test(m.name)).length }; })()`);
  check(pickThrough.hitKind !== null && pickThrough.hitKind !== 'halo', 'UC-08c', `2.5D candidate halos are non-pickable overhead layers (pick at a halo returns ${pickThrough.hitKind} ${pickThrough.treeId || ''})`, pickThrough);

  // ---- UC-05 survives lens switch and camera snap --------------------------------------------------------------------------
  await selectByLabel(cdp, H.treeId);
  await key(cdp, '3', 'Digit3');
  const afterLens = await facts(cdp, H.areaId, H.treeId);
  await key(cdp, '1', 'Digit1');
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
  await clickEl(cdp, '#habitat-fell-confirm');
  await idle(cdp);
  await waitFor(cdp, `(async () => (${STORE}).itemOf(${J(H.areaId)}, ${J(H.treeId)}).status === 'PendingFell')()`, 'pending fell after confirm', 15000);
  const f7b = await facts(cdp, H.areaId, H.treeId);
  check(dlgOpen && /Habitat Tree/.test(dlgText) && f7a.habitat && f7a.pending === p0 && !f7b.habitat && f7b.status === 'PendingFell' && f7b.pending === p0 + 1,
    'UC-07', `Fell this tree on a Habitat Tree opens the warning ("${dlgText.slice(0, 70)}…"); Cancel keeps it (pending ${f7a.pending}); confirm removes the designation and adds exactly one pending Fell (pending ${p0} -> ${f7b.pending})`, { f7a, f7b });
  // Remove that Fell again so the batch section below starts from a clean plan.
  await apiCommand(cdp, 'api/multi/pending/remove', { areaId: H.areaId, treeId: H.treeId });
  await reread(cdp);

  // ---- UC-09 stepper ---------------------------------------------------------------------------------------------------------
  await reread(cdp);
  const list = await evaluate(cdp, `(async () => { const st = ${STORE}; const c = st.state.candidates; return c && c.crop ? [...c.crop.map((x) => ({ ...x, kind: 'crop' })), ...c.habitat.map((x) => ({ ...x, kind: 'habitat' }))] : null; })()`);
  const steps = [];
  for (const dir of ['next', 'next', 'prev']) {
    await clickEl(cdp, '#cand-' + dir);
    await idle(cdp);
    await sleep(350);
    steps.push(await evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; const id = st.selectedId(); const a = st.state.areaId;
      const t = st.treeIn(a, id); return { id, areaId: a, cursor: st.state.candidateCursor, pos: document.getElementById('cand-pos').textContent,
      inspectorOpen: !document.getElementById('inspector-body').hidden, inspId: document.getElementById('insp-id').textContent, label: st.treeLabel(id),
      target: d.camera.target, tree: t ? [t.xm, t.zm] : null }; })()`));
  }
  const centred = (s) => s.tree && Math.abs(s.target[0] - s.tree[0]) < 0.6 && Math.abs(s.target[2] - (-s.tree[1])) < 0.6;
  const zSign = await evaluate(cdp, `(async () => { const g = await import(new URL('multi/map/view25d/geometry.js', location.href).href); return g.sceneZFromWorldZ(10); })()`);
  const centredZ = (s) => s.tree && Math.abs(s.target[0] - s.tree[0]) < 0.6 && Math.abs(s.target[2] - (zSign / 10) * s.tree[1]) < 0.6;
  check(list && list.length >= 2 && steps[0].id === list[0].treeId && steps[1].id === list[1].treeId && steps[2].id === list[0].treeId &&
    steps.every((s) => s.inspectorOpen && s.inspId.includes(s.label.split('-').pop())) && steps.every((s) => centred(s) || centredZ(s)) &&
    steps[0].pos.startsWith('1 / ') && steps[1].pos.startsWith('2 / '), 'UC-09',
    `< Prev | Next > follows the engine order (${list && list.slice(0, 2).map((c) => c.treeId).join(', ')}…): Next, Next, Prev selected ${steps.map((s) => s.id).join(' -> ')}, each centred (camera target on the tree) with its inspection card open ("${steps[0].pos}", "${steps[1].pos}")`, { steps, first: list && list.slice(0, 3) });

  // ---- UC-10 batch prune -----------------------------------------------------------------------------------------------------
  // Mark Crop Trees inside the engine window so the quote has eligible stems (setup through the same commands the UI sends).
  const pruneWindow = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    return a.trees.filter((t) => t.isLiving && t.dbhCm >= 13 && t.dbhCm <= 21 && t.heightM >= 6.5 && t.timberQualityClass !== 'ClassC' && !a.habitatTreeIds.includes(t.treeId) && !a.cropTreeIds.includes(t.treeId))
      .slice(0, 5).map((t) => ({ areaId: a.areaId, treeId: t.treeId })); })()`);
  for (const t of pruneWindow) await apiCommand(cdp, 'api/multi/crop/mark', t);
  await reread(cdp);
  await key(cdp, 'w', 'KeyW');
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
  check(!shownQ.hidden && Number(shownQ.count) === q.quote.eligibleCount && shownQ.cost === q.display.contractorCostDisplay && shownQ.hours === q.display.landownerTimeDisplay &&
    q.quote.eligibleCount > 0 && !shownQ.disabled, 'UC-10a',
    `Work Plan shows the engine batch quote: "${shownQ.text}" (engine ${q.quote.eligibleCount} eligible, ${q.display.contractorCostDisplay}, landowner ${q.display.landownerTimeDisplay}); ${shownQ.excluded}`, { shownQ, quote: { eligible: q.quote.eligibleCount, cents: q.quote.contractorCostCents, landownerMinutes: q.quote.landownerMinutes, blocked: q.quote.blockedCode } });
  const prunesBefore = await evaluate(cdp, `(async () => (${STORE}).state.stage4.pendingPrunes.map((o) => o.treeId))()`);
  await clickEl(cdp, '#batch-prune-queue');
  await idle(cdp);
  await sleep(400);
  const prunesAfter = await evaluate(cdp, `(async () => (${STORE}).state.stage4.pendingPrunes.map((o) => o.areaId + ':' + o.treeId))()`);
  const expected = q.quote.eligible.map((c) => c.areaId + ':' + c.treeId).sort();
  const habitatIds = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.flatMap((a) => a.habitatTreeIds))()`);
  check(prunesBefore.length === 0 && J(prunesAfter.slice().sort()) === J(expected) && !prunesAfter.some((k) => habitatIds.includes(k.split(':')[1])), 'UC-10b',
    `one click on Prune All Eligible Crop Trees queued exactly the ${expected.length} quoted stems as pending Prune orders (no Habitat Tree among them)`, { expected, prunesAfter });
  await key(cdp, 'Escape', 'Escape');
  await sleep(300);

  // ---- UC-11 overhead snap ---------------------------------------------------------------------------------------------------
  const S = pruneWindow[0] || { areaId: H.areaId, treeId: H.treeId };
  await selectByLabel(cdp, S.treeId);
  audit.collect();
  const viewReads = () => evaluate(cdp, `performance.getEntriesByType('resource').filter((e) => /api\\/multi\\/(view|stand)/.test(e.name)).length`);
  const reads0 = await viewReads();
  const cam0 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead })');
  await key(cdp, 't', 'KeyT');
  await sleep(800);
  const cam1 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead, snap: d.camera.snap })');
  const sel1 = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const pressed1 = await evaluate(cdp, `document.getElementById('view25d-overhead').getAttribute('aria-pressed')`);
  if (outDir) telemetry.overheadShot = await saveScreenshot(cdp, outDir, `uc-overhead-${vp}.png`);
  await key(cdp, 't', 'KeyT');
  await sleep(800);
  const cam2 = await diag(cdp, '({ el: d.camera.elevationDeg, polar: d.camera.polarAngleDeg, target: d.camera.target, rings: d.management.workRings.length, overhead: d.camera.overhead })');
  const sel2 = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  const reads1 = await viewReads();
  const noReload = await evaluate(cdp, 'window.__ucNoReload === 1');
  const sameTarget = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.05);
  check(cam1.el >= 89.9 && cam1.overhead && pressed1 === 'true' && Math.abs(cam2.polar - 40) < 0.5 && !cam2.overhead && sel1 === S.treeId && sel2 === S.treeId &&
    cam1.rings === cam0.rings && cam2.rings === cam0.rings && sameTarget(cam1.target, cam0.target) && sameTarget(cam2.target, cam0.target) && reads1 === reads0 && noReload,
    'UC-11', `T snaps to overhead (elevation ${cam0.el} -> ${cam1.el} deg) and back (polar ${cam2.polar} deg) with ${S.treeId} still selected, ${cam0.rings} Work Plan rings kept, camera target unchanged, ${reads1 - reads0} view re-reads, no reload`, { cam0, cam1, cam2, sel1, sel2, reads0, reads1 });
  // T is ignored while typing and while the Work Plan overlay (a modal) is open.
  await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.focus(); return true; })()`);
  await key(cdp, 't', 'KeyT');
  await sleep(600);
  const typed = await diag(cdp, 'd.camera.overhead');
  await blurActive(cdp);
  await key(cdp, 'w', 'KeyW');
  await sleep(300);
  await key(cdp, 't', 'KeyT');
  await sleep(600);
  const modal = await diag(cdp, 'd.camera.overhead');
  await key(cdp, 'Escape', 'Escape');
  await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.value = ''; return true; })()`);
  check(typed === false && modal === false, 'UC-11b', 'T does nothing while typing in the tree-label box or while the Work Plan overlay owns focus', { typed, modal });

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
  await clickEl(cdp, '#view-mode-25d');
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
  check(gnd.areas.every((a) => a.stemBaseMaxOffsetM === 0 && a.maxAbsDisplacementM > 0.01 && a.maxAbsDisplacementM <= 0.08) &&
    pick.groundElevations.length > 0 && pick.groundElevations.every((e) => Math.abs(e) < 1e-6) && pick.treeBaseY.length > 0 &&
    pick.treeBaseY.every((y, i) => Math.abs(y - pick.engineElev[i]) < 1e-6), 'UC-21',
    `the micro-relief is display-only: displayed up to ${Math.max(...gnd.areas.map((a) => a.maxAbsDisplacementM))} m, exactly 0 m at every stem base; ${pick.groundElevations.length} ground picks return the engine elevation (${[...new Set(pick.groundElevations)].join(', ')} m) and ${pick.treeBaseY.length} asset tree bases sit at their engine elevation`,
    { pick, areas: gnd.areas.map((a) => ({ areaId: a.areaId, max: a.maxAbsDisplacementM, stem: a.stemBaseMaxOffsetM })) });

  const c0 = gnd.corridor;
  check(c0 && c0.available && c0.centreXM === 20 && c0.rack1 === 'MA-A' && c0.rack2 === 'MA-B' && c0.drawnModules === 0 && gnd.strip.modules === 0 &&
    c0.nearestTrunkSurfaceM < c0.clearHalfWidthM && c0.modules.length === 3 && c0.modules.map((m) => m.lengthM).join(',') === '20,20,7.5', 'UC-22',
    `fresh woodland: corridor on the Rack 1 / Rack 2 edge x = ${c0 && c0.centreXM} m (modules ${c0 && c0.modules.map((m) => m.lengthM).join(' / ')} m), but the nearest trunk surface is ${c0 && c0.nearestTrunkSurfaceM} m from the centreline (< ${c0 && c0.clearHalfWidthM} m), so no strip is drawn: "${c0 && c0.reason}"`,
    { corridor: c0 });

  // Fell every standing trunk inside the 3.5 m band (engine Fell orders, approve, execute), as a first thinning cuts a rack.
  const band = await evaluate(cdp, `(async () => { const st = ${STORE}; const out = [];
    for (const a of st.state.view.areas) for (const t of a.trees) if (t.isLiving && Math.abs(t.xm - 20) - t.dbhCm / 200 < 1.75) out.push({ areaId: a.areaId, treeId: t.treeId });
    return out; })()`);
  let refused = 0;
  for (const t of band) { const r = await apiCommand(cdp, 'api/multi/pending/add', { ...t, reason: 'UC-23 extraction rack' }); if (!r.ok) refused += 1; }
  const ap = await apiCommand(cdp, 'api/multi/plan/approve', {});
  const plan = ap.payload && ap.payload.view ? ap.payload.view.approved : null;
  const ex = plan ? await apiCommand(cdp, 'api/multi/plan/execute', { planId: plan.planId, executionKey: plan.executionKey }) : { ok: false };
  await reread(cdp);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d && d.ground && d.ground.corridor && d.ground.corridor.drawnModules > 0; })()`, 'strip drawn', 30000).catch(() => {});
  const g1 = await diag(cdp, '({ corridor: d.ground.corridor, strip: d.ground.rackStrip, meshes: d.meshes.filter((m) => /rack-strip/.test(m.name)).map((m) => m.name) })');
  const viewTrees = await evaluate(cdp, `(async () => (${STORE}).state.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving || (t.death && t.death.lifeState !== 'FelledStump')).map((t) => ({ id: t.treeId, x: t.xm, z: t.zm, r: t.dbhCm / 200 }))))()`);
  const c1 = g1.corridor;
  const drawn = c1 ? c1.modules.filter((m) => m.clear) : [];
  const insideStrip = viewTrees.filter((t) => drawn.some((m) => t.z >= m.z0M && t.z <= m.z1M) && Math.abs(t.x - c1.centreXM) <= c1.clearHalfWidthM + t.r);
  check(band.length > 0 && refused === 0 && ex.ok && drawn.length > 0 && g1.strip.modules === drawn.length && g1.meshes.length === drawn.length &&
    insideStrip.length === 0 && c1.centreXM === 20 && c1.widthM === 4 && c1.gaugeM === 2 && JSON.stringify(c1.rutCentresM) === '[-1,1]', 'UC-23',
    `after the engine felled the ${band.length} trunks in the 3.5 m band, ${g1.strip.modules} strip module(s) are drawn on x = ${c1 && c1.centreXM} m (4.0 m wide, ruts at -1 / +1 m = 2.0 m gauge along Z, ${g1.strip.triangles} triangles); ${insideStrip.length} standing stems of the view fall inside a drawn module`,
    { band: band.length, refused, execute: ex.refusal || null, corridor: c1 && { drawn: drawn.map((m) => [m.z0M, m.z1M]), reason: c1.reason, nearest: c1.nearestTrunkSurfaceM }, insideStrip });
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
