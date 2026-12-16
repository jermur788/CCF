// CCF Multi 2D — Downy Birch & Common Alder Part 2 real-browser acceptance driver (Chromium over CDP).
import { readFileSync, writeFileSync } from 'node:fs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { noOverflowExpr } from '../shared/chromium-boot.mjs';
import {
  check, evaluate, waitFor, click, shot, sleep, fetchJson, fenceOf, makeAuditor, listenerCount, standLane,
  setLens, selectSpecies, brightPlantingPoint, typeInto, leaveStartMenu, rereadAndClose, DIAG, STORE,
  expectedPath, width, saveSlot, runSpeciesTests,
} from '../shared/species-browser.mjs';

const slotName = saveSlot('birch-alder-v3');
const WET_VALLEY = 'Two-Zone (Wet Valley & Slope)';
const PRESET = 'fm-064-wet-valley-birch-alder-v1';

async function runMainPhase(cdp) {
  const audit = makeAuditor(cdp);
  audit.collect(true);
  check(audit.initialOk() >= 18 && audit.badNetwork.length === 0 && audit.consoleIssues.length === 0,
    `BA2-UI-01 initial /multi load clean (${audit.initialOk()} HTTP 200 assets, console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);

  // 1. Demo 1 scope boundary + options contract: legacy preset/site/species controls are hidden in Demo 1, while options API still advertises the wet-valley preset.
  const boundary = await evaluate(cdp, `(() => {
    const hidden = (sel) => { const e = document.querySelector(sel); return !e || getComputedStyle(e).display === 'none'; };
    return {
      scope: document.body.getAttribute('data-scope'),
      choicesHidden: hidden('#woodland-choices'),
      siteHidden: hidden('#woodland-site'),
      birchPlantHidden: hidden('#plant-species-birch'),
      alderPlantHidden: hidden('#plant-species-alder'),
      pinePlantHidden: hidden('#plant-species-pine'),
      harvestingHidden: hidden('[data-lens-btn="harvesting"]'),
      habitatHidden: hidden('[data-lens-btn="habitat"]'),
      slotsCount: document.querySelectorAll('#lens-slots-list [data-extension-slot]').length,
    };
  })()`);
  check(boundary.scope === 'demo1' && boundary.choicesHidden && boundary.siteHidden &&
    boundary.birchPlantHidden && boundary.alderPlantHidden && boundary.pinePlantHidden &&
    boundary.harvestingHidden && boundary.habitatHidden && boundary.slotsCount === 0,
    `BA2-UI-02 Demo 1 scope boundary hides Part 2 birch/alder/pine builder & planting controls and later lenses (${JSON.stringify(boundary)})`);

  const opts = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
  const wetPreset = (opts?.presets || []).find((p) => p.presetId === PRESET);
  check(Boolean(wetPreset) && wetPreset.title.includes('Wet Valley') && wetPreset.title.includes('Birch') && wetPreset.title.includes('Alder'),
    `BA2-UI-03 woodland options catalogue still exposes ${PRESET} ("${wetPreset?.title || 'missing'}")`);

  // Create the wet-valley preset with Money On via supported API fixture and sync the live UI.
  const v0 = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made = await fetchJson(cdp, 'api/multi/woodland/new', {
    choice: 'preset', presetId: PRESET, economyEnabled: true, fence: fenceOf(v0), confirmDiscardUnsaved: true,
  });
  check(made.status === 200, `BA2-UI-03b created ${PRESET} woodland fixture (HTTP ${made.status})`);
  await rereadAndClose(cdp);
  await waitFor(cdp, `(async () => (${STORE}).allAreas().length === 5 && ${DIAG}.counts.living > 0)()`, 'new wet-valley 2.5D woodland rendered', 60000);
  await sleep(400);
  await shot(cdp, 'wet-valley-year0');

  // 2. Year 0: both species, the Core site label, 2.5D rendering, moisture zones and fullscreen layout.
  const laneA = await standLane(cdp, 'MA-A');
  const ba = laneA.ecology?.birchAlder;
  const speciesA = laneA.ecology?.speciesByTreeId || {};
  const treesA = laneA.view.areas[0].trees.filter((t) => t.isLiving);
  const birchA = treesA.filter((t) => speciesA[t.treeId] === 'downy-birch').length;
  const alderA = treesA.filter((t) => speciesA[t.treeId] === 'common-alder').length;
  check(Boolean(ba) && ba.site.wholeStandLabel === WET_VALLEY && ba.site.mode === 'WetValleyAndSlope' &&
    ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults > 0 &&
    ba.species.find((s) => s.speciesId === 'common-alder').livingAdults > 0,
    `BA2-UI-04 Year 0 has Downy birch (${ba?.species.find((s) => s.speciesId === 'downy-birch').livingAdults} woodland) and Common alder ` +
    `(${ba?.species.find((s) => s.speciesId === 'common-alder').livingAdults}); site "${ba?.site.wholeStandLabel}"`);
  check(birchA > 0 && alderA > 0, `BA2-UI-05 Rack 1 carries ${birchA} birch and ${alderA} alder crowns`);
  const overview = (await fetchJson(cdp, 'api/multi/stand')).payload;
  const totalStems = (overview?.areas || []).reduce((s, a) => s + (a.minimapStems ? a.minimapStems.length : 0), 0);
  const minimap = (overview?.areas || []).flatMap((a) => (a.minimapStems || []).map((s) => s.s));
  const birchCodes = minimap.filter((code) => code === 4).length;
  const alderCodes = minimap.filter((code) => code === 5).length;
  const otherCodes = minimap.filter((code) => code !== 0 && code !== 4 && code !== 5).length;
  check(totalStems === 1344 && birchCodes === ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults &&
    alderCodes === ba.species.find((s) => s.speciesId === 'common-alder').livingAdults && otherCodes === 0,
    `BA2-UI-05b whole woodland ${totalStems} stems (1,344 expected); the minimap codes ${birchCodes} birch and ${alderCodes} alder stems distinctly, ${otherCodes} other`);

  const stand25d = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    return {
      bySpecies: d.counts.bySpecies || {},
      living: d.counts.living || 0,
      moistureZones: d.management?.moisture?.zones || 0,
      siteLabel: document.querySelector('[data-site-label]')?.textContent || '',
      chips: [...document.querySelectorAll('#legend-compact-items [data-legend-chip]')].map((c) => c.getAttribute('data-legend-chip')),
      fullscreen: document.getElementById('workspace').classList.contains('fullscreen'),
    };
  })()`);
  check(stand25d.bySpecies['downy-birch'] > 0 && stand25d.bySpecies['common-alder'] > 0 && stand25d.living === 1344,
    `BA2-UI-06 2.5D stand renders ${stand25d.bySpecies['downy-birch']} birch and ${stand25d.bySpecies['common-alder']} alder stems (${stand25d.living} total living)`);
  check(stand25d.moistureZones >= 2 && stand25d.fullscreen,
    `BA2-UI-07 Woodland lens draws ${stand25d.moistureZones} Two-Zone moisture bands in 2.5D (fullscreen=${stand25d.fullscreen})`);
  check(stand25d.chips.includes('birch') && stand25d.chips.includes('alder') && stand25d.chips.includes('moisture-zones'),
    `BA2-UI-08 legend chips include birch, alder, and moisture-zones [${stand25d.chips.join(', ')}]`);

  // 3. Demo 1 lenses (Woodland <-> Regeneration): switching adds zero event listeners and stays fullscreen.
  const listenersBefore = await listenerCount(cdp);
  let slowest = 0;
  for (const lens of ['regeneration', 'woodland', 'regeneration', 'woodland']) {
    const t0 = Date.now();
    await setLens(cdp, lens);
    slowest = Math.max(slowest, Date.now() - t0);
  }
  const listenersAfter = await listenerCount(cdp);
  check(listenersAfter === listenersBefore,
    `BA2-UI-12 no leaked listeners across Demo 1 lens cycles (${listenersBefore} → ${listenersAfter}; slowest ${slowest} ms)`);

  // 4. The birch inspector: Core growth window, pruning and the EUR 42/t bulk grade.
  const birchId = await selectSpecies(cdp, 'MA-A', 'downy-birch', 'Downy birch');
  await waitFor(cdp, "document.getElementById('insp-facts').textContent.includes('Timber grade now') && document.getElementById('insp-facts').textContent.includes('Moisture modifiers')", 'birch inspector Core detail');
  const insp = await evaluate(cdp, "document.getElementById('insp-facts').textContent");
  const siteDetail = await fetchJson(cdp, 'api/multi/scots-pine/tree', {
    fence: fenceOf(laneA.view), areaId: 'MA-A', treeId: birchId,
  });
  check(siteDetail.status === 200 && insp.includes('Site moisture' + siteDetail.payload.tree.moistureLabel) && insp.includes('Downy birch growth') &&
    insp.includes('Timber grade now') && /€42\/t/.test(insp),
    `BA2-UI-13 inspector shows ${birchId} site moisture, growth window and the EUR 42/t bulk grade from Core (${siteDetail.payload.tree.moistureLabel})`);
  await shot(cdp, 'birch-inspector');

  // 5. Plant mixed Downy birch (+8-yr Shelter + SpotClear), Scots pine, and Common alder via supported API & verify Core sapling quote in Work Plan.
  const point = await brightPlantingPoint(cdp, 'MA-A');
  if (!point) throw new Error('no free planting point in MA-A');
  let curV = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  curV = (await fetchJson(cdp, 'api/multi/plant/add', { fence: fenceOf(curV), areaId: 'MA-A', speciesId: 'downy-birch', xM: point.xM, zM: point.zM })).payload.view;
  curV = (await fetchJson(cdp, 'api/multi/shelter/add', { fence: fenceOf(curV), areaId: 'MA-A', xM: point.xM, zM: point.zM })).payload.view;
  curV = (await fetchJson(cdp, 'api/multi/spot-clear/add', { fence: fenceOf(curV), areaId: 'MA-A', xM: point.xM, zM: point.zM })).payload.view;
  const used = [point];
  for (const [id, label] of [['scots-pine', 'Scots pine'], ['common-alder', 'Common alder']]) {
    const next = await brightPlantingPoint(cdp, 'MA-A', used);
    if (!next) throw new Error('no free planting point for ' + label);
    used.push(next);
    const pr = await fetchJson(cdp, 'api/multi/plant/add', { fence: fenceOf(curV), areaId: 'MA-A', speciesId: id, xM: next.xM, zM: next.zM });
    check(pr.status === 200, `BA2-UI-15 queued ${label} planting in Rack 1 cell ${next.cell}`);
    curV = pr.payload.view;
  }
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="plan"]');
  if (await evaluate(cdp, `(() => { const s = document.getElementById('pending-orders-summary'); const d = s?.closest('details'); return Boolean(s && d && !d.open && s.getBoundingClientRect().height > 0); })()`)) {
    await click(cdp, '#pending-orders-summary');
  }
  const mixedOrders = await evaluate(cdp, "document.getElementById('side').querySelectorAll('[data-planting-remove]').length");
  check(mixedOrders >= 5, `BA2-UI-15b Scots pine, Downy birch (+Shelter+SpotClear) and Common alder listed in Work Plan (${mixedOrders} removable orders)`);
  await waitFor(cdp, "document.getElementById('economy-quote-body').textContent.includes('Downy birch sapling')", 'economy quote lists birch sapling', 20000);
  const quote = await evaluate(cdp, "document.getElementById('economy-quote-body').textContent");
  check(['Downy birch sapling (€0.95)', 'Common alder sapling (€0.95)', 'Scots pine sapling (€0.45)'].every((line) => quote.includes(line)),
    'BA2-UI-16 Economy quote carries all three species-specific Core sapling material lines');

  // 6. Approve, Execute (direct, no modal), Advance 1 Year via real UI buttons.
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden", 'plan approved', 30000);
  await click(cdp, '#execute');
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, "document.getElementById('approved-box').hidden && document.getElementById('receipt').textContent.length > 0", 'executed', 40000);
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1'", 'advanced to Year 1', 60000);
  await sleep(500);
  const lane1 = await standLane(cdp, 'MA-A');
  const ba1 = lane1.ecology.birchAlder;
  const planted = (lane1.ecology.planted || []).find((j) => j.speciesId === 'downy-birch');
  const mixedSaplings = (lane1.ecology.planted || []).filter((j) => ['scots-pine', 'downy-birch', 'common-alder'].includes(j.speciesId));
  check(mixedSaplings.length === 3 && mixedSaplings.every((j) => j.lastAssessmentYear === 1) &&
    lane1.ecology.scotsPine.accounts.length === 1 && lane1.ecology.scotsPine.site.wholeStandLabel === ba1.site.wholeStandLabel,
    'BA2-UI-17b Year 1 assessed all three planted species and both readouts show the same site');
  const assessed = Boolean(planted) && planted.lastAssessmentYear === 1;
  const truthful = assessed && (planted.isActive ? planted.heightM > 0.6 : ['light', 'vegetation', 'establishment'].includes(planted.deathCause));
  check(truthful && ba1.accounts.length === 1 && ba1.site.wholeStandLabel === WET_VALLEY,
    `BA2-UI-17 Year 1: planted birch ${planted?.juvenileId} (cell light ${Number(point.light).toFixed(3)}) ` +
    `${planted?.isActive ? 'grew 0.60 → ' + planted.heightM.toFixed(2) + ' m' : 'died: ' + planted?.deathCause}; first native account recorded`);
  if (planted && planted.isActive) {
    const drawnPlanted = await evaluate(cdp, `(async () => ${DIAG}.management?.planted || 0)()`);
    check(drawnPlanted >= 1, `BA2-UI-17c active planted saplings rendered in 2.5D (${drawnPlanted})`);
  }

  // 7. Save v3 through the UI.
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open", 'saves dialog');
  await typeInto(cdp, '#save-slot', slotName);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.getElementById('saves-status').textContent.includes(${JSON.stringify('Saved "' + slotName + '"')})`, 'Save v3 committed', 30000);
  await click(cdp, '#saves-close');
  await leaveStartMenu(cdp);
  // The slot is listed on reopening: the save is discoverable, not just a status line.
  await click(cdp, '#saves-open');
  await waitFor(cdp, `document.getElementById('saves-dialog').open && document.querySelector('[data-load="${slotName}"]') !== null`,
    'the saved slot is listed again', 20000);
  const slotRow = await evaluate(cdp, `Boolean(document.querySelector('[data-load="${slotName}"]'))`);
  check(slotRow, `BA2-UI-18 Save v3 slot ${slotName} committed and listed by this process`);
  await click(cdp, '#saves-close');
  await leaveStartMenu(cdp);

  writeFileSync(expectedPath, JSON.stringify({
    birchAdults: ba1.species.find((s) => s.speciesId === 'downy-birch').livingAdults,
    alderAdults: ba1.species.find((s) => s.speciesId === 'common-alder').livingAdults,
    plantedBirchId: planted.juvenileId, plantedActive: planted.isActive, plantedHeightM: planted.heightM,
    plantedDeathCause: planted.deathCause || null, accounts: ba1.accounts.length, recruits: ba1.recruits.length,
    mixedSaplings: mixedSaplings.map((j) => [j.juvenileId, j.speciesId, j.lastAssessmentYear, j.isActive, j.heightM]),
  }, null, 2));

  const end = await evaluate(cdp, `({ noHScroll: ${noOverflowExpr(width)}.ok,
    fullscreen: document.getElementById('workspace').classList.contains('fullscreen') })`);
  audit.collect();
  check(end.noHScroll && end.fullscreen && audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `BA2-UI-19 main phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}, net=${audit.badNetwork.length}), zero horizontal overflow, fullscreen=${end.fullscreen}`);
}

async function runLoadPhase(cdp) {
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  const audit = makeAuditor(cdp);
  audit.collect(true);
  await click(cdp, '#saves-open');
  await waitFor(cdp, `document.getElementById('saves-dialog').open && document.querySelector('[data-load="${slotName}"]') !== null`, 'fresh server lists the slot');
  await click(cdp, `[data-load="${slotName}"]`);
  await waitFor(cdp, "!document.getElementById('load-confirm').hidden", 'load confirmation');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('year-value').textContent.trim() === '1'", 'Save v3 restored in a new process', 60000);
  await sleep(500);
  const lane = await standLane(cdp, 'MA-A');
  const ba = lane.ecology.birchAlder;
  const planted = (lane.ecology.planted || []).find((j) => j.juvenileId === expected.plantedBirchId);
  check(Boolean(ba) && ba.site.wholeStandLabel === WET_VALLEY &&
    ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults === expected.birchAdults &&
    ba.species.find((s) => s.speciesId === 'common-alder').livingAdults === expected.alderAdults,
    `BA2-UI-20 after restart: the wet-valley site and ${ba?.species.find((s) => s.speciesId === 'downy-birch').livingAdults} birch / ` +
    `${ba?.species.find((s) => s.speciesId === 'common-alder').livingAdults} alder adults persist`);
  check(Boolean(planted) && planted.speciesId === 'downy-birch' && planted.isActive === expected.plantedActive &&
    planted.heightM === expected.plantedHeightM && (planted.deathCause || null) === expected.plantedDeathCause &&
    ba.accounts.length === expected.accounts && ba.recruits.length === expected.recruits,
    `BA2-UI-21 after restart: planted birch ${planted?.juvenileId}, ${ba?.accounts.length} account(s) and ${ba?.recruits.length} recruit(s) persist`);
  const restoredSaplings = (lane.ecology.planted || []).filter((j) => ['scots-pine', 'downy-birch', 'common-alder'].includes(j.speciesId))
    .map((j) => [j.juvenileId, j.speciesId, j.lastAssessmentYear, j.isActive, j.heightM]);
  check(JSON.stringify(restoredSaplings) === JSON.stringify(expected.mixedSaplings) &&
    lane.ecology.scotsPine.site.wholeStandLabel === ba.site.wholeStandLabel && lane.ecology.scotsPine.accounts.length === 1,
    'BA2-UI-21b all three sapling outcomes and the shared site survive a fresh-process load');
  const restored25d = await evaluate(cdp, `(async () => ({
    birch: ${DIAG}.counts.bySpecies?.['downy-birch'] || 0,
    alder: ${DIAG}.counts.bySpecies?.['common-alder'] || 0,
    zones: ${DIAG}.management?.moisture?.zones || 0,
    noHScroll: ${noOverflowExpr(width)}.ok,
  }))()`);
  check(restored25d.birch > 0 && restored25d.alder > 0 && restored25d.zones >= 2 && restored25d.noHScroll,
    `BA2-UI-22 restored 2.5D stand draws ${restored25d.birch} birch, ${restored25d.alder} alder, ${restored25d.zones} moisture zones with zero overflow`);
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `BA2-UI-24 load phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);
}

await runSpeciesTests(runMainPhase, runLoadPhase);
