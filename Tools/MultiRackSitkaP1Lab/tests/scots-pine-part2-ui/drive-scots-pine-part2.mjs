// Scots pine and site moisture. Demo 1 gates later choices, so use the public woodland and planting routes for those fixtures.
import { readFileSync, writeFileSync } from 'node:fs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { noOverflowExpr } from '../shared/chromium-boot.mjs';
import {
  check, evaluate, waitFor, click, shot, sleep, fetchJson, fenceOf, makeAuditor, listenerCount, standLane,
  setLens, selectSpecies, brightPlantingPoint, pressKey, typeInto, leaveStartMenu, rereadAndClose, DIAG, STORE,
  expectedPath, width, saveSlot, runSpeciesTests,
} from '../shared/species-browser.mjs';

const slotName = saveSlot('scots-pine-v3');
const TWO_ZONE = 'Two-Zone (Dry Ridge & Moist Slope)';
const PRESET = 'fm-064-scots-pine-sitka-two-zone-v1';

async function runMainPhase(cdp) {
  const audit = makeAuditor(cdp);
  audit.collect(true);
  check(audit.initialOk() >= 18 && audit.badNetwork.length === 0 && audit.consoleIssues.length === 0,
    `SP2-UI-01 initial /multi load clean (${audit.initialOk()} HTTP 200 assets, console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);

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
    `SP2-UI-02 Demo 1 scope boundary hides Part 2 birch/alder/pine builder & planting controls and later lenses (${JSON.stringify(boundary)})`);

  const opts = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;

  const choices = opts.siteMoistureOptions;
  const neutral = choices.filter(c => c.isDefault);
  check(choices.length === 6 && neutral.length === 1 && neutral[0].value === 'NeutralLegacy' &&
    opts.presets.some(p => p.presetId === 'fm-064-pure-sitka-v1' && !p.siteFixed),
    'SP2-UI-03 six moisture options with a neutral default and a non-fixed pure Sitka preset');
  const bog = choices.find(c => c.value === 'StagnantPoorBog');
  check(bog.habitatCaution && /Habitat protection caution/.test(bog.cautionText) && /never implies planting approval/.test(bog.cautionText),
    'SP2-UI-04 bog option carries the habitat-protection caution');
  check(choices.filter(c => !c.habitatCaution).length === 5 && !neutral[0].habitatCaution,
    'SP2-UI-05 the five non-bog options do not carry the bog caution');
  const preset = opts.presets.find(p => p.presetId === PRESET);
  check(preset.siteFixed && preset.siteLabel === TWO_ZONE && preset.totalStems === 1344 &&
    preset.recipe.laneCount === 5 && preset.recipe.speciesMix === 'ScotsPineSitkaTwoZone',
    'SP2-UI-06 fixed Dry Ridge & Moist Slope site, five racks, 1,344 stems');
  const v0 = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made = await fetchJson(cdp, 'api/multi/woodland/new', {
    choice: 'preset', presetId: PRESET, economyEnabled: true, fence: fenceOf(v0), confirmDiscardUnsaved: true,
  });
  check(made.status === 200, `SP2-UI-06b created ${PRESET} woodland fixture (HTTP ${made.status})`);
  await rereadAndClose(cdp);
  await waitFor(cdp, `(async () => (${STORE}).allAreas().length === 5 && ${DIAG}.counts.living > 0)()`, 'new pine 2.5D woodland rendered', 60000);
  await sleep(400);
  await shot(cdp, 'pine-year0');

  // 2. Year 0: pine and Sitka, the Core site label, 2.5D rendering, moisture zones and fullscreen layout.
  const laneA = await standLane(cdp, 'MA-A');
  const sp = laneA.ecology?.scotsPine;
  const speciesA = laneA.ecology?.speciesByTreeId || {};
  const treesA = laneA.view.areas[0].trees.filter((t) => t.isLiving);
  const pineA = treesA.filter((t) => speciesA[t.treeId] === 'scots-pine').length;
  check(Boolean(sp) && sp.site.wholeStandLabel === TWO_ZONE && sp.site.dominantByAreaClass === 'DryFreeDraining' && sp.livingPineAdults > 0 &&
    pineA > 0 && treesA.length - pineA > 0,
    `SP2-UI-07 Year 0 has Scots pine (${sp?.livingPineAdults} woodland, ${pineA} in lane A) and Sitka (${treesA.length - pineA} in lane A); label "${sp?.site.wholeStandLabel}" never collapses to the dry tie winner`);
  const overview = (await fetchJson(cdp, 'api/multi/stand')).payload;
  const totalStems = (overview?.areas || []).reduce((s, a) => s + (a.minimapStems ? a.minimapStems.length : 0), 0);
  const minimapPine = (overview?.areas || []).reduce((s, a) => s + (a.minimapStems || []).filter((st) => st.s === 3).length, 0);
  check(totalStems === 1344 && minimapPine === sp.livingPineAdults,
    `SP2-UI-08 whole woodland ${totalStems} stems (1,344 expected); minimap codes ${minimapPine} pine distinctly`);

  await waitFor(cdp, `(async () => ${DIAG}.assets?.pine?.state === 'ready')()`, 'pine textures decoded');
  const stand = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    return { pine: d.assets.treeLayer.bySpecies['scots-pine'], sitka: d.counts.bySpecies['sitka-spruce'],
      zones: d.management.moisture.zones, errors: d.webglErrors,
      chips: [...document.querySelectorAll('#legend-compact-items [data-legend-chip]')].map(e => e.dataset.legendChip) };
  })()`);
  check(stand.pine.trees === minimapPine && stand.pine.drawnBatches > 0 && stand.sitka === 1344 - minimapPine && !stand.errors,
    `SP2-UI-09 ${stand.pine.trees} pine asset trees alongside ${stand.sitka} Sitka`);
  check(stand.zones >= 2 && stand.chips.includes('pine') && stand.chips.includes('moisture-zones'),
    `SP2-UI-10 moisture tints and pine legend ${JSON.stringify(stand)}`);
  check(sp.livingPineAdults > 600 && sp.evidence.includes('2.5/5.5 m lifts'), 'SP2-UI-11 adult count and both pruning lifts');
  const dry = id => sp.site.modifiers.find(m => m.speciesId === id && m.moistureClass === 'DryFreeDraining');
  check(dry('scots-pine').establishment === 1 && dry('scots-pine').growth === 1 &&
    dry('sitka-spruce').establishment === 0.7 && dry('sitka-spruce').growth === 0.35 &&
    typeof sp.nextYearIsGoodSeedYear === 'boolean', 'SP2-UI-12 separate establishment, growth and seed-year readings');
  check(sp.timber.sawlogEurPerTonne === 68 && sp.timber.smallRoundwoodEurPerTonne === 45 &&
    sp.timber.pulpChipEurPerTonne === 38 && sp.timber.greenDensityTPerM3 === 1.02, 'SP2-UI-13 pine grade prices and green density');
  check(!sp.site.habitatCaution && sp.pineDeadwood === 0, 'SP2-UI-14 no bog caution or initial pine deadwood');
  // Compare finished scenes. The mounting screen has its own temporary listener.
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d?.assets?.ready &&
    !document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden; })()`, 'settled pine stand');
  const listenersBefore = await listenerCount(cdp);
  let slowest = 0;
  for (const lens of ['regeneration', 'woodland', 'regeneration', 'woodland']) {
    const t0 = Date.now();
    await setLens(cdp, lens);
    slowest = Math.max(slowest, Date.now() - t0);
  }
  const listenersAfter = await listenerCount(cdp);
  check(listenersAfter === listenersBefore,
    `SP2-UI-15 no leaked listeners across Demo 1 lens cycles (${listenersBefore} → ${listenersAfter}; slowest ${slowest} ms)`);

  check(slowest < 2500, `SP2-UI-15b lens switch under 2500 ms (${slowest} ms)`);
  const pineId = await selectSpecies(cdp, 'MA-A', 'scots-pine', 'Scots pine');
  await waitFor(cdp, "document.getElementById('insp-facts').textContent.includes('Timber grade now')", 'pine inspector Core detail');
  const insp = await evaluate(cdp, "document.getElementById('insp-facts').textContent");
  check(insp.includes('Site moisture') && (insp.includes('Dry free-draining') || insp.includes('Fresh moist mineral')) &&
    insp.includes('GROWFOR growth') && insp.includes('Pine pruning') && insp.includes('Timber grade now') && insp.includes('[Calibration]'),
    `SP2-UI-16 inspector shows ${pineId} site moisture, separate modifiers, GROWFOR growth, pruning and timber grade from Core`);
  await shot(cdp, 'pine-inspector');


  const point = await brightPlantingPoint(cdp, 'MA-A');
  check(point && sp.plant.saplingMaterialEur === 0.45 && sp.plant.shelterYears === 8 && sp.plant.spotClearM2 === 1,
    'SP2-UI-17 Scots pine sapling price, eight-year shelter and spot clear');
  let view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  async function queue(path, values) {
    const result = await fetchJson(cdp, 'api/multi/' + path, { areaId: 'MA-A', fence: fenceOf(view), ...values });
    if (result.status !== 200) throw new Error(path + ' refused: ' + JSON.stringify(result.payload.refusal));
    view = result.payload.view;
  }
  await queue('pending/add', { treeId: pineId, reason: 'Retain the felled pine as deadwood' });
  const position = { xM: point.xM, zM: point.zM };
  await queue('plant/add', { ...position, speciesId: 'scots-pine' });
  await queue('shelter/add', position);
  await queue('spot-clear/add', position);
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="plan"]');
  const disposition = `[data-disposition-tree="${pineId}"][data-disposition-value="LeaveAsDeadwood"]`;
  await waitFor(cdp, `document.querySelector('${disposition}')`, 'pine disposition');
  if (await evaluate(cdp, `document.querySelector('${disposition}').closest('details')?.open === false`)) {
    await click(cdp, '#pending-orders-summary');
  }
  await click(cdp, disposition);
  await waitFor(cdp, `document.querySelector('${disposition}')?.getAttribute('aria-pressed') === 'true' && !document.documentElement.classList.contains('busy')`, 'pine deadwood disposition');
  check(await evaluate(cdp, "document.querySelectorAll('#side [data-planting-remove]').length === 3"),
    'SP2-UI-18 Plant, Shelter and SpotClear orders removable in Work Plan');
  const quote = await evaluate(cdp, "document.getElementById('economy-quote-body').textContent");
  check(quote.includes('Scots pine sapling (€0.45)'), 'SP2-UI-19 Economy quote shows "Scots pine sapling (€0.45)" (Core EUR 0.45/tree)');

  // 6. Approve, Execute, Advance a year.
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden", 'plan approved', 30000);
  await click(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, "document.getElementById('approved-box').hidden && document.getElementById('receipt').textContent.length > 0", 'executed', 40000);
  const ledgerText = await evaluate(cdp, "document.getElementById('side').textContent");
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1'", 'advanced to Year 1', 60000);
  await sleep(500);
  const lane1 = await standLane(cdp, 'MA-A');
  const sp1 = lane1.ecology.scotsPine;
  const plantedPine = (lane1.ecology.planted || []).find((j) => j.speciesId === 'scots-pine');
  const dw = lane1.stage4.areas[0].canopy.fallenDeadwood.find((d) => d.treeId === pineId);
  // The Core juvenile year is truthful: in light >= 0.20 a pine juvenile grows (shelter blocks browse); in deeper shade it dies.
  const assessed = Boolean(plantedPine) && plantedPine.lastAssessmentYear === 1;
  const truthful = assessed && (plantedPine.isActive ? plantedPine.heightM > 0.6 : ['light', 'vegetation', 'establishment'].includes(plantedPine.deathCause));
  const brightEnough = Number(point.light) >= 0.25;
  check(truthful && (!brightEnough || plantedPine.isActive) && Boolean(dw) && lane1.ecology.speciesByTreeId[pineId] === 'scots-pine' &&
    sp1.pineDeadwood >= 1 && sp1.accounts.length === 1 && ledgerText.length > 0,
    `SP2-UI-20 Year 1: planted pine ${plantedPine?.juvenileId} (cell light ${Number(point.light).toFixed(3)}) ${plantedPine?.isActive
      ? 'grew 0.60 → ' + plantedPine.heightM.toFixed(2) + ' m' : 'died: ' + plantedPine?.deathCause}; felled pine ${pineId} is Scots pine deadwood ${dw?.deadwoodId}; first pine account recorded`);
  const drawn = await evaluate(cdp, `(async () => ${DIAG}.management.planted)()`);
  check(drawn === Number(plantedPine.isActive) && sp1.pineDeadwood === sp.pineDeadwood + 1,
    `SP2-UI-21 ${drawn} active saplings rendered, one additional pine log`);

  // 7. History: the Year 0 → 1 Scots pine card.
  await click(cdp, '#history-open');
  await waitFor(cdp, "document.querySelector('[data-history-year=\"0\"]') !== null", 'history index', 30000);
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.querySelector('[data-history-section=\"scots-pine-year\"]') !== null", 'Scots pine history card', 30000);
  const historyCard = await evaluate(cdp, "document.querySelector('[data-history-section=\"scots-pine-year\"]').textContent");
  check(historyCard.includes('Scots pine — Year 0 → 1') && historyCard.includes(TWO_ZONE) && historyCard.includes('seed year'),
    'SP2-UI-22 History drawer shows the recorded Scots pine Year 0 → 1 account and site');
  await shot(cdp, 'history-card');
  // Esc dismisses the History drawer (documented layer order); it can overlap the header at 1280x720.
  for (let i = 0; i < 4; i++) {
    if (await evaluate(cdp, "document.getElementById('history-open').getAttribute('aria-expanded') !== 'true'")) break;
    await pressKey(cdp, 'Escape');
  }
  await waitFor(cdp, "document.getElementById('history-open').getAttribute('aria-expanded') !== 'true'", 'History drawer closed');
  await sleep(200);

  // 8. Save v3 through the UI.
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open", 'saves dialog');
  await typeInto(cdp, '#save-slot', slotName);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.getElementById('saves-status').textContent.includes(${JSON.stringify('Saved "' + slotName + '"')})`, 'Save v3 committed', 30000);
  await click(cdp, '#saves-close');
  await leaveStartMenu(cdp);
  const slots = (await fetchJson(cdp, 'api/multi/saves')).payload;
  check(slots.slots.some(row => row.slot === slotName && row.economyEnabled), 'SP2-UI-23 Money-on pine slot listed');
  writeFileSync(expectedPath, JSON.stringify({
    livingPineAdults: sp1.livingPineAdults, plantedPineId: plantedPine.juvenileId, plantedActive: plantedPine.isActive,
    plantedHeightM: plantedPine.heightM, plantedDeathCause: plantedPine.deathCause || null, felledPine: pineId, deadwoodId: dw.deadwoodId,
    pineDeadwood: sp1.pineDeadwood, recruits: sp1.recruits.length, accounts: sp1.accounts.length,
  }, null, 2));

  const end = await evaluate(cdp, `({ noHScroll: ${noOverflowExpr(width)}.ok,
    fullscreen: document.getElementById('workspace').classList.contains('fullscreen') })`);
  audit.collect();
  check(end.noHScroll && end.fullscreen && audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `SP2-UI-24 main phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}, net=${audit.badNetwork.length}), zero horizontal overflow, fullscreen=${end.fullscreen}`);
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
  const sp = lane.ecology.scotsPine;
  const planted = (lane.ecology.planted || []).find((j) => j.juvenileId === expected.plantedPineId);
  const dw = lane.stage4.areas[0].canopy.fallenDeadwood.find((d) => d.treeId === expected.felledPine);
  check(Boolean(sp) && sp.site.wholeStandLabel === TWO_ZONE && sp.livingPineAdults === expected.livingPineAdults,
    `SP2-UI-25 after restart: Two-Zone site and ${sp?.livingPineAdults} living Scots pine (expected ${expected.livingPineAdults})`);
  check(Boolean(planted) && planted.speciesId === 'scots-pine' && planted.isActive === expected.plantedActive &&
    planted.heightM === expected.plantedHeightM && (planted.deathCause || null) === expected.plantedDeathCause && Boolean(dw) && dw.deadwoodId === expected.deadwoodId &&
    lane.ecology.speciesByTreeId[expected.felledPine] === 'scots-pine' && sp.pineDeadwood === expected.pineDeadwood &&
    sp.recruits.length === expected.recruits && sp.accounts.length === expected.accounts,
    `SP2-UI-26 after restart: planted pine ${planted?.juvenileId}, pine deadwood ${dw?.deadwoodId} (${sp?.pineDeadwood}), ${sp?.recruits.length} recruits and ${sp?.accounts.length} account(s) persist`);
  await setLens(cdp, 'regeneration');
  const restored = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    return { zones: d.management.moisture.zones, pine: d.counts.bySpecies['scots-pine'], planted: d.management.planted,
      overflow: !${noOverflowExpr(width)}.ok };
  })()`);
  check(restored.zones >= 2 && restored.pine === expected.livingPineAdults &&
    restored.planted === Number(expected.plantedActive) && !restored.overflow,
    `SP2-UI-27 restored Regeneration lens ${JSON.stringify(restored)}`);
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `SP2-UI-28 load phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);
}

await runSpeciesTests(runMainPhase, runLoadPhase);
