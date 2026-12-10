// Phase 2A-2 / Full Custom Woodland Builder Part 2: New Woodland modal (spec §7.1–§7.2; D-020).
// Every option, bound, lane polygon, 2.5 m cell, preview count, area, stem list and refusal message comes verbatim from
// the Core server. This module chooses no forestry values and derives no geometry: it reads inputs, posts them for
// validation, and draws the server's polygons and cells.
import { announce, applyPayload, clearAlert, currentFence, refreshMultiStandFrame, showBudgetExceeded } from '../api.js';
import { openDialog } from '../commands.js';
import { el, fixed } from '../dom.js';
import { byId, hooks, isMultiLaneStand, rackText, resetSessionUiState, state } from '../store.js';
import { jsonCall, noticeOf } from './saves.js';

let previewTimer = 0;
let previewSeq = 0;
let pendingCreate = null;
let builderOptions = null;
// Tutorial starter woodland only (TUT-P1-R18): the legacy Forest Maker rectangle recipe sent through the 'custom' choice.
// Custom Woodland Builder Part 2 replaced the rectangle form, but Core still accepts this recipe on the same create path.
// Any player edit in the dialog, and every fresh open, clears it so the normal builder is used again.
let starterRecipe = null;
let starterSiteMoisture = null;
const builderState = { overrides: [], shapeValues: {} };

const SHAPE_LABELS = {
  widthM: 'Width (m)',
  depthM: 'Length (m)',
  armWidthM: 'Arm width (m)',
  armDepthM: 'Arm depth (m)',
  southWidthM: 'South width (m)',
  northWidthM: 'North width (m)',
  streamSlantM: 'Stream slant (m)',
};

// Rack terminology (TUT-P1-R19, DR-05). The server keeps its own strings unchanged in the API; the dialog displays these
// instead, keyed by preset ID or by the preview path, never by matching server prose.
// Two preset titles from api/multi/woodland/options end "(5 lanes)"; the rack count shown is the preset recipe's laneCount.
const RACK_PRESET_TITLES = Object.freeze({
  'fm-064-sitka-edge-broadleaves-v1': '0.64 ha Sitka + edge broadleaves',
  'fm-064-pure-sitka-v1': '0.64 ha pure Sitka control',
});
// Every Forest Maker preview carries ForestMakerBounds.Disclosure (ForestMakerRecipe.cs). This is that statement word for
// word, except that "LANES" and "PER LANE" read "RACKS" and "PER RACK".
const FOREST_MAKER_DISCLOSURE =
  'SYNTHETIC FOREST-MAKER STAND. NOT A SURVEYED IRISH FOREST. SITE UNKNOWN. STARTING SIZES ARE TRANSFERRED/CALIBRATED ' +
  'GAMEPLAY VALUES, NOT A YIELD TABLE. CONNECTED WOODLAND: GROWTH, CROWNS AND SEED RAIN USE ALL RACKS; DENSITY MORTALITY, ' +
  'WORK PLANS AND SUMMARIES STAY PER RACK. NOT UNITY NUMERICAL OR GEOMETRY PARITY.';

// Scenario 2 — Working Mixed Forest. Core's preset list (ForestMakerPresets.All, which feeds api/multi/woodland/options)
// deliberately leaves this preset out and there is no preview route that takes a preset id, so this card is described here
// and shows a static preview. Creation still posts choice 'preset' + the preset id and the engine builds the stand; the
// dialog computes no forestry values for it (D-020).
const SCENARIO2 = Object.freeze({
  presetId: 'working-mixed-forest-v1',
  choiceValue: 'preset:working-mixed-forest-v1',
  title: 'Scenario 2 — Working Mixed Forest',
  description:
    'A 60×80 m (0.48 ha) 3-rack developing mixed stand: 50% Sitka spruce, 20% Scots pine, 15% Sessile oak, and 15% ' +
    'European beech arranged in realistic spatial pockets.',
  siteNote: 'Site fixed by this preset: Dry Ridge 25 % / Moist Slope 75 %.',
  previewNote: 'The engine generates the stand deterministically from the preset.',
});
// True while the Scenario 2 card is the selected choice, so its switch defaults are applied once per selection change
// and the player can still turn a switch off afterwards.
let scenario2Applied = false;
// The switch values in effect just before Scenario 2 was entered, put back when the selection leaves Scenario 2 so its
// defaults never leak into another preset's create body.
let scenario2Saved = null;

function isScenario2Selected() {
  return selectedChoice() === SCENARIO2.choiceValue;
}

const SCENARIO2_SWITCH_IDS = ['woodland-economy', 'woodland-standing-deadwood', 'woodland-jay', 'woodland-nearby-oak', 'woodland-storm'];

function saveSwitchesBeforeScenario2() {
  scenario2Saved = {};
  for (const id of SCENARIO2_SWITCH_IDS) scenario2Saved[id] = byId(id).checked;
}

function restoreSwitchesAfterScenario2() {
  if (!scenario2Saved) return;
  for (const id of SCENARIO2_SWITCH_IDS) byId(id).checked = scenario2Saved[id];
  scenario2Saved = null;
}

// Static card: no server preview exists for it. Bumping previewSeq first makes any server reply still in flight for an
// earlier choice stale, so it can neither replace this box nor disable Create.
function showScenario2Preview() {
  previewSeq++;
  renderPreviewBox(null, null, null, SCENARIO2);
  byId('woodland-create').disabled = false;
}

function applyScenario2Defaults() {
  byId('woodland-economy').checked = true;
  byId('woodland-standing-deadwood').checked = true;
  byId('woodland-jay').checked = true;
  byId('woodland-nearby-oak').checked = false;
  byId('woodland-storm').checked = false;
}

function presetTitle(preset) {
  const base = RACK_PRESET_TITLES[preset.presetId];
  return base && preset.recipe ? base + ' (' + preset.recipe.laneCount + ' racks)' : preset.title;
}

function setWoodlandStatus(text, kind) {
  const box = byId('woodland-status');
  if (!box) return;
  box.textContent = text || '';
  box.className = 'save-status' + (kind ? ' ' + kind : '');
}

function selectedChoice() {
  const checked = document.querySelector('input[name="woodland-choice"]:checked');
  return checked ? checked.value : 'preset:fm-064-sitka-edge-broadleaves-v1';
}

function parseChoiceValue(val) {
  if (val === 'ma-1' || val === 'ma-1-mixed') return { choice: val, presetId: null };
  if (val === 'custom') return { choice: 'custom', presetId: null };
  if (val.startsWith('preset:')) return { choice: 'preset', presetId: val.slice('preset:'.length) };
  return { choice: 'ma-1', presetId: null };
}

function numberValue(id) {
  const node = byId(id);
  if (!node) return null;
  const raw = (node.value || '').trim();
  if (raw === '' || !/^-?\d+(\.\d+)?$/.test(raw)) return null;
  return Number(raw);
}

function intValue(id) {
  const value = numberValue(id);
  return value === null || !Number.isInteger(value) ? null : value;
}

function setValue(id, value) {
  const node = byId(id);
  if (node && value !== undefined && value !== null) node.value = String(value);
}

function selectedTemplateOption() {
  const selected = byId('cwb-template').value;
  return (builderOptions && (builderOptions.templates || []).find((option) => option.value === selected)) || null;
}

function readShapeValues() {
  const values = {};
  const option = selectedTemplateOption();
  for (const field of (option && option.fields) || []) {
    values[field] = numberValue('cwb-shape-' + field);
  }
  return values;
}

function renderShapeFields() {
  const host = byId('cwb-shape-fields');
  if (!host) return;
  const option = selectedTemplateOption();
  const previous = Object.assign({}, builderState.shapeValues, readShapeValues());
  const rows = [];
  for (const field of (option && option.fields) || []) {
    const input = el('input', {
      type: 'number',
      step: field === 'streamSlantM' ? '0.5' : '1',
      id: 'cwb-shape-' + field,
    });
    if (builderOptions) {
      input.min = String(field === 'streamSlantM' ? -builderOptions.maxSideM : builderOptions.minSideM);
      input.max = String(builderOptions.maxSideM);
    }
    if (previous[field] !== undefined && previous[field] !== null) input.value = String(previous[field]);
    input.addEventListener('input', onWoodlandFieldChanged);
    rows.push(el('div', { class: 'field' }, el('label', { for: 'cwb-shape-' + field }, SHAPE_LABELS[field] || field), input));
  }
  host.replaceChildren(...rows);
  builderState.shapeValues = previous;
}

function readCustomRecipeInput() {
  const option = selectedTemplateOption();
  const shape = readShapeValues();
  const values = {
    template: option ? option.value : null,
    widthM: shape.widthM ?? null,
    depthM: shape.depthM ?? null,
    armWidthM: shape.armWidthM ?? null,
    armDepthM: shape.armDepthM ?? null,
    southWidthM: shape.southWidthM ?? null,
    northWidthM: shape.northWidthM ?? null,
    streamSlantM: shape.streamSlantM ?? null,
    southWest: numberValue('cwb-corner-sw') ?? 0,
    southEast: numberValue('cwb-corner-se') ?? 0,
    northEast: numberValue('cwb-corner-ne') ?? 0,
    northWest: numberValue('cwb-corner-nw') ?? 0,
    laneCount: intValue('cwb-lanes'),
    moisturePattern: byId('cwb-pattern').value,
    uniformClass: byId('cwb-uniform').value,
    corridorWidthM: numberValue('cwb-corridor'),
    hollowRadiusM: numberValue('cwb-hollow'),
    paintOverrides: builderState.overrides.slice(),
    deerBrowsing: (document.querySelector('input[name="cwb-deer"]:checked') || {}).value || null,
    speciesMix: ((builderOptions && builderOptions.species) || []).map((species) => ({
      speciesId: species.value,
      percent: numberValue('cwb-mix-' + species.value),
    })),
    startAgeYears: intValue('cwb-age'),
    stockingStemsPerHectare: intValue('cwb-stocking'),
    edgeSeedTreeCount: intValue('cwb-edge'),
    seed: intValue('cwb-seed'),
  };
  return values;
}

function renderPatternVisibility() {
  const pattern = byId('cwb-pattern').value;
  const option = (builderOptions && (builderOptions.patterns || []).find((entry) => entry.value === pattern)) || null;
  byId('cwb-uniform').closest('.field').hidden = !(option && option.showsUniformClass);
  byId('cwb-corridor').closest('.field').hidden = !(option && option.showsCorridorWidth);
  byId('cwb-hollow').closest('.field').hidden = !(option && option.showsHollowRadius);
}

function renderCustomVisibility() {
  const { choice } = parseChoiceValue(selectedChoice());
  byId('woodland-custom-fields').hidden = choice !== 'custom' || starterRecipe !== null;
  byId('woodland-site').hidden = choice === 'custom';
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  renderSiteControls();
  byId('woodland-natural').hidden = choice !== 'preset' && choice !== 'custom';
  const jay = byId('woodland-jay').checked;
  const nearby = byId('woodland-nearby-oak');
  // Scenario 2 keeps nearby oak off and locked; every other choice follows the jay rule.
  const lockNearby = isScenario2Selected() || !jay;
  nearby.disabled = lockNearby;
  if (lockNearby) nearby.checked = false;
  byId('woodland-nearby-choice').hidden = !nearby.checked;
  renderPatternVisibility();
}

// The whole-woodland class picker is for presets and the legacy rectangle. A custom woodland carries its own 2.5 m grid.
function siteLock() {
  const opts = state.woodlandOptions;
  const { choice, presetId } = parseChoiceValue(selectedChoice());
  if (choice === 'custom') return 'Custom woodlands use their own painted 2.5 m moisture grid.';
  if (choice === 'ma-1' || choice === 'ma-1-mixed') return 'Built-in stands keep NeutralLegacy (frozen Save v2 has no moisture class).';
  if (choice === 'preset') {
    if (presetId === SCENARIO2.presetId) return SCENARIO2.siteNote;
    const preset = opts && (opts.presets || []).find((p) => p.presetId === presetId);
    if (preset && preset.siteFixed) return 'Site fixed by this preset: ' + preset.siteLabel + '.';
  }
  return null;
}

function renderSiteControls() {
  const select = byId('woodland-site-moisture');
  if (!select) return;
  const opts = state.woodlandOptions;
  const options = (opts && opts.siteMoistureOptions) || [];
  const lock = siteLock();
  select.disabled = Boolean(lock);
  if (lock) {
    const neutral = options.find((o) => o.isDefault);
    if (neutral) select.value = neutral.value;
  }
  const chosen = options.find((o) => o.value === select.value) || null;
  byId('woodland-site-note').textContent = lock || (options.length ? 'This setting changes the simulated site moisture.' : '');
  const caution = byId('woodland-site-caution');
  caution.hidden = !(chosen && chosen.habitatCaution && !lock);
  caution.textContent = chosen && chosen.habitatCaution ? chosen.cautionText || '' : '';
}

function selectedSiteMoisture() {
  if (starterRecipe) return starterSiteMoisture;
  if (parseChoiceValue(selectedChoice()).choice === 'custom') return null;
  const select = byId('woodland-site-moisture');
  return select && !select.disabled && select.value ? select.value : null;
}

function renderPreviewBox(preview, refusal, builtIn, staticCard) {
  const box = byId('woodland-preview');
  if (!box) return;
  if (staticCard) {
    box.className = 'woodland-preview ok';
    box.replaceChildren(
      el('p', { class: 'woodland-preview-title' }, staticCard.title),
      el('p', { class: 'small-note' }, staticCard.description),
      el('p', { class: 'small-note' }, staticCard.previewNote),
      el('p', { class: 'small-note' }, FOREST_MAKER_DISCLOSURE));
    return;
  }
  if (builtIn) {
    box.className = 'woodland-preview ok';
    box.replaceChildren(
      el('p', { class: 'woodland-preview-title' }, rackText(builtIn.title)),
      el('p', { class: 'small-note' }, rackText(builtIn.badge)),
      el('p', { class: 'small-note' }, 'Built-in 2-rack stand. Saves use frozen Save v2 when Money is Off.'));
    return;
  }
  if (refusal) {
    box.className = 'woodland-preview bad';
    box.replaceChildren(
      el('p', { class: 'woodland-preview-title', 'data-refusal-code': refusal.code }, 'Refused by the engine'),
      el('p', null, refusal.message));
    return;
  }
  if (!preview) {
    box.className = 'woodland-preview';
    box.replaceChildren(el('p', { class: 'small-note' }, 'Requesting server preview…'));
    return;
  }

  if (preview.cells) {
    box.className = 'woodland-preview ok';
    box.replaceChildren(
      el('p', { class: 'woodland-preview-title' },
        fixed(preview.totalAreaHa, 2) + ' ha · ' + preview.laneCount + ' racks · ' +
        preview.livingStems + ' living stems · ' + preview.cellCount + ' ground cells'),
      el('p', { class: 'small-note' },
        'Planted ' + preview.plantedStems + ' · edge seed ' + preview.edgeSeedTrees +
        ' · cap ' + preview.livingTreeCap + (preview.nearSafetyCap ? ' — near the living-tree cap' : '')),
      el('p', { class: 'small-note' }, 'Site: ' + preview.siteLabel + ' · Deer: ' + preview.deerLabel),
      el('p', { class: 'small-note' },
        preview.habitatCaution
          ? 'Habitat protection caution: ' + preview.cautionCellCount + ' painted or patterned bog cells. Trees surviving there never implies planting approval.'
          : 'No bog caution in this moisture grid.'),
      el('p', { class: 'small-note' }, preview.deerNote),
      el('p', { class: 'small-note' }, preview.disclosure));
    drawBuilderMap(preview);
    return;
  }

  box.className = 'woodland-preview ok';
  const laneBits = (preview.lanes || []).map((l, index) =>
    'Rack ' + (index + 1) + ': ' + l.totalStems + ' (' + l.sitkaCount + ' S' +
    (l.oakCount > 0 ? ', ' + l.oakCount + ' O' : '') +
    (l.beechCount > 0 ? ', ' + l.beechCount + ' B' : '') +
    (l.scotsPineCount > 0 ? ', ' + l.scotsPineCount + ' P' : '') +
    (l.birchCount > 0 ? ', ' + l.birchCount + ' Bi' : '') +
    (l.alderCount > 0 ? ', ' + l.alderCount + ' Al' : '') + ')');
  box.replaceChildren(
    el('p', { class: 'woodland-preview-title' },
      fixed(preview.totalAreaHa, 2) + ' ha · ' + preview.laneCount + ' racks · ' +
      preview.totalStems + ' living stems · ' + preview.cellCount + ' ground cells'),
    el('p', { class: 'small-note' }, 'Simulated woodland'),
    preview.siteLabel ? el('p', { class: 'small-note', 'data-preview-site': 'true' },
      'Site: ' + preview.siteLabel + ' · ' + preview.scotsPineStems + ' Scots pine at Year 0' +
      (preview.birchStems > 0 || preview.alderStems > 0
        ? ' · ' + preview.birchStems + ' Downy birch and ' + preview.alderStems + ' Common alder' : '')) : null,
    el('p', { class: 'small-note mono' }, 'ID: ' + preview.experimentId),
    el('p', { class: 'small-note' }, laneBits.join(' · ')),
    el('p', { class: 'small-note' }, FOREST_MAKER_DISCLOSURE));
}

function drawBuilderMap(preview) {
  const map = byId('cwb-preview-map');
  if (!map) return;
  const b = preview.bounds || { minX: 0, minZ: 0, maxX: 1, maxZ: 1 };
  const pad = Math.max(1, Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.04);
  map.setAttribute('viewBox',
    (b.minX - pad) + ' ' + (b.minZ - pad) + ' ' + (b.maxX - b.minX + 2 * pad) + ' ' + (b.maxZ - b.minZ + 2 * pad));
  const ns = 'http://www.w3.org/2000/svg';
  const make = (name, attrs, text) => {
    const node = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs || {})) if (value !== undefined && value !== null) node.setAttribute(key, String(value));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const yOf = (z) => b.maxZ - z;
  const nodes = [];
  nodes.push(make('rect', {
    class: 'cwb-grassland', x: b.minX - pad, y: b.minZ - pad,
    width: b.maxX - b.minX + 2 * pad, height: b.maxZ - b.minZ + 2 * pad,
  }));
  const lanePoints = [];
  (preview.lanes || []).forEach((lane, index) => {
    const points = (lane.polygon || []).map((p) => p.xm + ',' + yOf(p.zm)).join(' ');
    lanePoints.push(points);
    nodes.push(make('polygon', {
      class: 'cwb-lane' + (index % 2 === 1 ? ' cwb-lane-alt' : '') + (lane.areaId === 'MA-A' ? ' active' : ''),
      points,
    }));
  });
  for (const cell of preview.cells || []) {
    nodes.push(make('rect', {
      class: 'cwb-cell cwb-cell-' + cell.moistureClass,
      x: cell.xm,
      y: yOf(cell.zm + cell.sizeM),
      width: cell.sizeM,
      height: cell.sizeM,
      'data-cell-x': cell.cellX,
      'data-cell-z': cell.cellZ,
    }));
  }
  // Lane outlines last, so the 2.5 m cells never hide the clipped lane boundaries.
  for (const points of lanePoints) nodes.push(make('polygon', { class: 'cwb-lane-outline', points }));
  map.replaceChildren(...nodes);
}

function onBuilderMapClick(event) {
  if (!byId('cwb-paint-on').checked) return;
  const target = event.target;
  if (!target || !target.getAttribute) return;
  const cellX = target.getAttribute('data-cell-x');
  const cellZ = target.getAttribute('data-cell-z');
  if (cellX === null || cellZ === null) return;
  const x = Number(cellX);
  const z = Number(cellZ);
  const index = builderState.overrides.findIndex((entry) => entry.cellX === x && entry.cellZ === z);
  if (index >= 0) builderState.overrides.splice(index, 1);
  else builderState.overrides.push({ cellX: x, cellZ: z, moisture: byId('cwb-paint-class').value });
  onWoodlandFieldChanged();
}

export async function requestWoodlandPreview() {
  const opts = state.woodlandOptions;
  if (!opts) return;
  const { choice, presetId } = parseChoiceValue(selectedChoice());
  if (choice === 'ma-1' || choice === 'ma-1-mixed') {
    const builtIn = (opts.builtIns || []).find((b) => b.key === choice) || null;
    renderPreviewBox(null, null, builtIn);
    byId('woodland-create').disabled = false;
    return;
  }
  if (choice === 'preset' && presetId === SCENARIO2.presetId) {
    showScenario2Preview();
    return;
  }

  const seq = ++previewSeq;
  renderPreviewBox(null, null, null);
  let outcome;
  if (choice === 'custom') {
    outcome = await jsonCall('api/multi/woodland/preview', 'POST',
      starterRecipe ? { recipe: starterRecipe } : { builder: readCustomRecipeInput() });
  } else {
    const preset = (opts.presets || []).find((p) => p.presetId === presetId);
    if (!preset) return;
    outcome = await jsonCall('api/multi/woodland/preview', 'POST', { recipe: preset.recipe });
  }
  if (seq !== previewSeq) return;
  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.valid &&
      (outcome.payload.preview || outcome.payload.custom)) {
    renderPreviewBox(outcome.payload.custom || outcome.payload.preview, null, null);
    byId('woodland-create').disabled = false;
  } else {
    const notice = noticeOf(outcome);
    renderPreviewBox(null, notice, null);
    byId('woodland-create').disabled = true;
  }
}

export function onWoodlandFieldChanged() {
  starterRecipe = null;
  builderState.shapeValues = Object.assign({}, builderState.shapeValues, readShapeValues());
  const scenario2 = isScenario2Selected();
  if (scenario2 && !scenario2Applied) {
    saveSwitchesBeforeScenario2();
    applyScenario2Defaults();
  } else if (!scenario2 && scenario2Applied) {
    restoreSwitchesAfterScenario2();
  }
  scenario2Applied = scenario2;
  renderCustomVisibility();
  if (previewTimer) window.clearTimeout(previewTimer);
  previewTimer = 0;
  if (scenario2) {
    showScenario2Preview(); // no debounce: nothing to request, and it must beat any earlier reply
    return;
  }
  previewTimer = window.setTimeout(() => {
    previewTimer = 0;
    requestWoodlandPreview();
  }, 150);
}

function addRadio(rows, value, title, sub, checked, name) {
  const id = name + '-' + value.replace(/[^a-z0-9]+/gi, '-');
  const input = el('input', { type: 'radio', name, id, value });
  if (checked) input.checked = true;
  input.addEventListener('change', onWoodlandFieldChanged);
  rows.push(el('label', { class: 'woodland-choice', for: id },
    input,
    el('span', { class: 'woodland-choice-text' },
      el('strong', null, title),
      el('span', { class: 'small-note' }, sub))));
}

function populateBuilderUi(builder) {
  builderOptions = builder;
  if (!builder) return;

  const templates = byId('cwb-template');
  templates.replaceChildren(...(builder.templates || []).map((option) => el('option', { value: option.value }, option.label)));
  templates.onchange = () => {
    builderState.shapeValues = Object.assign({}, builderState.shapeValues, readShapeValues());
    renderShapeFields();
    onWoodlandFieldChanged();
  };

  const patterns = byId('cwb-pattern');
  patterns.replaceChildren(...(builder.patterns || []).map((option) => el('option', { value: option.value }, option.label)));
  patterns.onchange = () => { renderPatternVisibility(); onWoodlandFieldChanged(); };

  const classes = builder.moistureClasses || [];
  byId('cwb-uniform').replaceChildren(...classes.map((option) => el('option', { value: option.value }, option.label)));
  byId('cwb-paint-class').replaceChildren(...classes.map((option) => el('option', { value: option.value }, option.label)));

  const deerRows = [];
  for (const preset of builder.deerPresets || []) {
    addRadio(deerRows, preset.value, preset.label, preset.description, preset.value === 'Standard', 'cwb-deer');
  }
  byId('cwb-deer').replaceChildren(...deerRows);
  byId('cwb-deer-note').textContent = builder.deerNote || '';

  const mixHost = byId('cwb-mix');
  mixHost.replaceChildren(...(builder.species || []).map((species) => {
    const input = el('input', { type: 'number', min: '0', max: '100', step: '1', id: 'cwb-mix-' + species.value });
    input.addEventListener('input', onWoodlandFieldChanged);
    return el('div', { class: 'field' }, el('label', { for: 'cwb-mix-' + species.value }, species.label + ' (%)'), input);
  }));

  const defaults = builder.defaultRecipe || {};
  byId('cwb-bounds-hint').textContent =
    'Core bounds: ' + builder.minSideM + '–' + builder.maxSideM + ' m sides, racks ' + builder.minLaneCount +
    '–' + builder.maxLaneCount + ', age ' + builder.minStartAgeYears + '–' + builder.maxStartAgeYears +
    ' yr, stocking ' + builder.minStemsPerHa + '–' + builder.maxStemsPerHa + ' trees/ha, living-tree cap ' +
    builder.livingTreeCap + '. ' + (builder.capNote || '');
  byId('cwb-lanes').min = String(builder.minLaneCount);
  byId('cwb-lanes').max = String(builder.maxLaneCount);
  byId('cwb-age').min = String(builder.minStartAgeYears);
  byId('cwb-age').max = String(builder.maxStartAgeYears);
  byId('cwb-stocking').min = String(builder.minStemsPerHa);
  byId('cwb-stocking').max = String(builder.maxStemsPerHa);
  byId('cwb-edge').min = '0';
  byId('cwb-edge').max = String(builder.maxEdgeSeedTrees);
  byId('cwb-corridor').min = '2';
  byId('cwb-hollow').min = '2';
  byId('cwb-paint-note').textContent = builder.paintNote || '';

  setValue('cwb-lanes', defaults.laneCount);
  setValue('cwb-age', defaults.startAgeYears);
  setValue('cwb-stocking', defaults.stockingStemsPerHectare);
  setValue('cwb-edge', defaults.edgeSeedTreeCount);
  setValue('cwb-seed', defaults.seed);
  setValue('cwb-corner-sw', defaults.southWest);
  setValue('cwb-corner-se', defaults.southEast);
  setValue('cwb-corner-ne', defaults.northEast);
  setValue('cwb-corner-nw', defaults.northWest);
  setValue('cwb-corridor', defaults.corridorWidthM || builder.defaultCorridorWidthM);
  setValue('cwb-hollow', defaults.hollowRadiusM || builder.defaultHollowRadiusM);

  if (defaults.template) templates.value = defaults.template;
  if (defaults.moisturePattern) patterns.value = defaults.moisturePattern;
  if (defaults.uniformClass) byId('cwb-uniform').value = defaults.uniformClass;
  for (const species of builder.species || []) {
    const entry = (defaults.speciesMix || []).find((item) => item.speciesId === species.value);
    if (entry) setValue('cwb-mix-' + species.value, entry.percent);
  }

  builderState.overrides = (defaults.paintOverrides || []).map((entry) => ({
    cellX: entry.cellX, cellZ: entry.cellZ, moisture: entry.moisture,
  }));
  builderState.shapeValues = {
    widthM: defaults.widthM, depthM: defaults.depthM, armWidthM: defaults.armWidthM, armDepthM: defaults.armDepthM,
    southWidthM: defaults.southWidthM, northWidthM: defaults.northWidthM, streamSlantM: defaults.streamSlantM,
  };
  renderShapeFields();
  renderPatternVisibility();
  byId('cwb-preview-map').onclick = onBuilderMapClick;
}

function populateOptionsUi(opts) {
  state.woodlandOptions = opts;
  const list = byId('woodland-choices');
  const rows = [];

  for (const preset of (opts.presets || [])) {
    addRadio(rows, 'preset:' + preset.presetId, rackText(presetTitle(preset)),
      preset.totalStems + ' stems · ' + preset.cellCount + ' cells · ' + preset.experimentId,
      preset.presetId === 'fm-064-sitka-edge-broadleaves-v1', 'woodland-choice');
  }
  addRadio(rows, SCENARIO2.choiceValue, SCENARIO2.title, SCENARIO2.description, false, 'woodland-choice');
  for (const b of (opts.builtIns || [])) {
    addRadio(rows, b.key, rackText(b.title), rackText(b.badge), false, 'woodland-choice');
  }
  addRadio(rows, 'custom', 'Custom woodland',
    'Choose an Irish field shape, racks, moisture pattern and paint, deer browsing, and a six-species mix (validated by Core)',
    false, 'woodland-choice');
  list.replaceChildren(...rows);

  const site = byId('woodland-site-moisture');
  if (site) {
    const options = opts.siteMoistureOptions || [];
    site.replaceChildren(...options.map((o) => el('option', { value: o.value }, o.label + (o.habitatCaution ? ' — habitat caution' : ''))));
    const def = options.find((o) => o.isDefault);
    if (def) site.value = def.value;
  }

  populateBuilderUi(opts.builder);

  byId('woodland-jay').checked = false;
  byId('woodland-nearby-oak').checked = false;
  byId('woodland-nearby-edge').value = '3';
  byId('woodland-storm').checked = false;
  byId('woodland-standing-deadwood').checked = false;
  byId('woodland-economy').checked = Boolean(opts.current && opts.current.economyEnabled);
  state.hasUnsavedProgress = Boolean(opts.current && opts.current.hasUnsavedProgress);
  scenario2Saved = null;
  scenario2Applied = false; // the default radio is not Scenario 2, so no Scenario 2 state carries over a re-open
  renderCustomVisibility();
}

export async function openWoodlandDialog() {
  if (!state.view || state.busy || state.batch || state.queueRunning) return;
  setWoodlandStatus('', null);
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  starterRecipe = null;
  openDialog(byId('woodland-dialog'), byId('woodland-cancel'));
  const outcome = await jsonCall('api/multi/woodland/options', 'GET');
  if (outcome.kind !== 'ok' || !outcome.payload) {
    const notice = noticeOf(outcome);
    setWoodlandStatus('Could not load woodland options: ' + notice.message, 'bad');
    return;
  }
  populateOptionsUi(outcome.payload);
  await requestWoodlandPreview();
}

async function submitNewWoodland(confirmDiscardUnsaved) {
  if (!state.view || state.busy) return;
  const { choice } = parseChoiceValue(selectedChoice());
  const body = {
    fence: currentFence(),
    choice,
    presetId: choice === 'preset' ? parseChoiceValue(selectedChoice()).presetId : null,
    recipe: choice === 'custom' && starterRecipe ? starterRecipe : null,
    builder: choice === 'custom' && !starterRecipe ? readCustomRecipeInput() : null,
    economyEnabled: Boolean(byId('woodland-economy').checked),
    confirmDiscardUnsaved: Boolean(confirmDiscardUnsaved),
  };
  if (choice === 'preset' || choice === 'custom') {
    body.jayAcornDispersal = byId('woodland-jay').checked;
    body.nearbyOakWoodland = byId('woodland-nearby-oak').checked;
    if (body.nearbyOakWoodland) body.nearbyOakWoodlandEdge = Number(byId('woodland-nearby-edge').value);
    body.stormModel = byId('woodland-storm').checked ? 1 : 0;
    body.standingDeadwood = byId('woodland-standing-deadwood').checked;
  }
  const siteMoisture = selectedSiteMoisture();
  if (siteMoisture) body.siteMoisture = siteMoisture;

  state.busy = true;
  document.documentElement.classList.add('busy');
  const outcome = await jsonCall('api/multi/woodland/new', 'POST', body);
  state.busy = false;
  document.documentElement.classList.remove('busy');

  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.view) {
    const useLaneReads = outcome.payload.view.areas && outcome.payload.view.areas.length >= 3;
    resetSessionUiState();
    clearAlert();
    starterRecipe = null;
    byId('woodland-dialog').close();
    if (useLaneReads) {
      const frame = await refreshMultiStandFrame(null, false, 'New woodland');
      if (frame.kind !== 'ok') return;
    } else {
      applyPayload(outcome.payload, false);
    }
    // The same badge the header shows: for Forest Maker woodlands main.js builds it from the recipe with rack wording,
    // because the server badge says "lanes" (an API value that stays unchanged).
    announce('Started new woodland: ' + (hooks.experimentBadgeText() || state.view.experiment.experimentId) + '.');
    hooks.refreshReviewPreview();
    if (state.historyOpen) hooks.loadHistoryIndex(null, false);
    if (byId('side').getAttribute('data-pane') === 'details') hooks.refreshStructure();
    return;
  }

  if (outcome.kind === 'budget') {
    byId('woodland-dialog').close();
    showBudgetExceeded('New woodland', outcome.budget);
    return;
  }

  const notice = noticeOf(outcome);
  if (notice.code === 'WoodlandUnsavedProgress') {
    pendingCreate = body;
    byId('woodland-confirm-text').textContent = notice.message || 'Discard unsaved progress and start a new woodland?';
    byId('woodland-confirm-box').hidden = false;
    // Safe default: the discard confirmation opens on Cancel (Esc closes the dialog with nothing discarded).
    byId('woodland-confirm-cancel').focus();
    setWoodlandStatus('Unsaved progress detected — confirm discard to replace the current woodland.', 'warn');
    return;
  }
  if (outcome.kind === 'refused' && outcome.payload && outcome.payload.view) {
    if (isMultiLaneStand()) await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'New woodland');
    else applyPayload(outcome.payload, false);
  }
  setWoodlandStatus('Refused: ' + notice.message, 'bad');
}

export async function onWoodlandCreate() {
  if (!state.view || state.busy) return;
  if (state.hasUnsavedProgress) {
    byId('woodland-confirm-text').textContent = 'Discard unsaved progress and start a new woodland?';
    byId('woodland-confirm-box').hidden = false;
    byId('woodland-confirm-cancel').focus();
    return;
  }
  await submitNewWoodland(false);
}

export async function onWoodlandConfirmDiscard() {
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  await submitNewWoodland(true);
}

// Tutorial (TUT-P1-R18): opens this dialog with a lesson's starter recipe and sends it through the same create path — the
// same fence, the same unsaved-progress discard confirmation and the same refusal display. Since Custom Woodland Builder
// Part 2 the dialog no longer has rectangle fields, so the recipe goes to Core as the legacy Forest Maker rectangle recipe
// on the 'custom' choice (the woodland is identical to the one the lesson was written for). The values are lesson
// constants; Core validates them (D-020: no bounds checks here). If Core's preview refuses the recipe, the dialog stays
// open showing Core's message and nothing is sent.
export async function createStarterWoodland(starter) {
  if (!starter || !state.view || state.busy || state.batch || state.queueRunning) return;
  await openWoodlandDialog();
  const custom = document.querySelector('input[name="woodland-choice"][value="custom"]');
  if (!state.woodlandOptions || !byId('woodland-dialog').open || !custom) return;
  custom.checked = true;
  starterRecipe = {
    widthM: starter.widthM, lengthM: starter.lengthM, laneCount: starter.laneCount, startAgeYears: starter.startAgeYears,
    stemsPerHa: starter.stemsPerHa, seed: starter.seed, speciesMix: starter.speciesMix,
    oakPercent: starter.oakPercent, beechPercent: starter.beechPercent,
  };
  starterSiteMoisture = starter.siteMoisture || null;
  byId('woodland-economy').checked = Boolean(starter.economyEnabled);
  byId('woodland-jay').checked = Boolean(starter.jayAcornDispersal);
  byId('woodland-nearby-oak').checked = false;
  byId('woodland-storm').checked = starter.stormModel === 1;
  byId('woodland-standing-deadwood').checked = Boolean(starter.standingDeadwood);
  renderCustomVisibility();
  const site = byId('woodland-site-moisture');
  if (site && starter.siteMoisture && [...site.options].some((o) => o.value === starter.siteMoisture)) site.value = starter.siteMoisture;
  renderSiteControls();
  await requestWoodlandPreview();
  if (byId('woodland-create').disabled) return;
  await onWoodlandCreate();
}

export function onWoodlandCancelDiscard() {
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  byId('woodland-create').focus();
}
