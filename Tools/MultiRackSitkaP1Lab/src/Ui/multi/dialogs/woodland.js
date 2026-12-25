// Phase 2A-2 / Full Custom Woodland Builder Part 2: New Woodland modal (spec §7.1–§7.2; D-020).
// Every option, bound, lane polygon, 2.5 m cell, preview count, area, stem list and refusal message comes verbatim from
// the Core server. This module chooses no forestry values and derives no geometry: it reads inputs, posts them for
// validation, and draws the server's polygons and cells.
import { announce, applyPayload, clearAlert, currentFence, refreshMultiStandFrame, showBudgetExceeded } from '../api.js';
import { openDialog } from '../commands.js';
import { el, fixed } from '../dom.js';
import { DEMO1_SPECIES_IDS, SCENARIO_TWO_PRESET_ID, SPECIES_SYMBOL, balanceMix, byId, demo1NormaliseEntry, demo1ParseEntry, demo1AcceptPreview, demo1MarkChanged, demo1MarkInvalid, demo1PreviewTracker, demo1RefusalText, demo1SubmittableRequest, demo1ValidateForm, demo1CreateState, demo1FormFromPreset, demo1NeedsUnsavedChoice, demo1PlanModel, demo1Request, demo1Summary, hooks, isMultiLaneStand, isScenarioTwoPresetId, rackText, resetSessionUiState, state } from '../store.js';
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
  presetId: SCENARIO_TWO_PRESET_ID,
  choiceValue: 'preset:' + SCENARIO_TWO_PRESET_ID,
  title: 'Scenario 2 — Working Mixed Forest',
  description:
    'A 60×80 m (0.48 ha) 3-rack hillside mixed stand falling east from an upper ridge: 50% Sitka spruce, 20% Scots pine, ' +
    '15% Sessile oak, and 15% European beech, with two 4 m extraction racks already cleared.',
  siteNote: 'Site fixed by this preset: hillside with drier upper ridge and moister lower slope (made-up woodland, not a surveyed Irish site).',
  previewNote: 'The engine generates the hillside stand deterministically from the preset. Made-up woodland, not a surveyed Irish site.',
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
    if (!byId('cwb-shape-' + field)) continue;
    values[field] = numberValue('cwb-shape-' + field);
  }
  return values;
}

function renderShapeFields() {
  const host = byId('cwb-shape-fields');
  if (!host) return;
  const option = selectedTemplateOption();
  const previous = builderState.shapeValues;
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
}

function readCustomRecipeInput() {
  const option = selectedTemplateOption();
  const shape = readShapeValues();
  const values = {
    template: option ? option.value : null,
    clearRacks: true,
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
  // Ground shape: sent only when the player picked a non-default shape, so a Flat woodland's request is exactly as before.
  const terrain = selectedTerrainValue();
  if (terrain) values.terrain = terrain;
  return values;
}

// The chosen terrain preset value, or null for the default (Flat ground) or when Core offers no terrain choice.
function selectedTerrainValue() {
  const select = byId('cwb-terrain');
  const presets = (builderOptions && builderOptions.terrain && builderOptions.terrain.presets) || [];
  if (!select || presets.length === 0) return null;
  const chosen = presets.find((p) => p.value === select.value);
  return chosen && !chosen.isDefault ? chosen.value : null;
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
  if (choice === 'ma-1' || choice === 'ma-1-mixed') return 'Built-in stands keep NeutralLegacy (they have no moisture class).';
  if (choice === 'preset') {
    if (isScenarioTwoPresetId(presetId)) return SCENARIO2.siteNote;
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
      el('p', { class: 'small-note' }, 'Built-in 2-rack stand. Saves work when Money is Off.'));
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
      el('p', { class: 'small-note' }, preview.extractionCorridors?.length
        ? 'Cleared extraction racks are shown on the plan. Tree counts exclude these strips.'
        : 'No cleared extraction racks. Use a whole-metre rectangle with square corners and a deeper field or fewer racks to include them.'),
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
  for (const rack of preview.extractionCorridors || []) {
    nodes.push(make('polygon', {
      class: 'cwb-rack',
      points: [[rack.westXM, rack.southZM], [rack.eastXM, rack.southZM], [rack.eastXM, rack.northZM],
        [rack.westXM, rack.northZM]].map(([x, z]) => x + ',' + yOf(z)).join(' '),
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
  if (choice === 'preset' && isScenarioTwoPresetId(presetId)) {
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
  previewSeq++;
  byId('woodland-create').disabled = true;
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

  // Ground shape (Core's presets and plain-English names; Flat ground is the default). Display only: the note says so.
  const terrainPresets = (builder.terrain && builder.terrain.presets) || [];
  const terrainSelect = byId('cwb-terrain');
  if (terrainSelect) {
    terrainSelect.replaceChildren(...terrainPresets.map((option) => el('option', { value: option.value }, option.label)));
    const def = terrainPresets.find((option) => option.isDefault) || terrainPresets[0];
    if (def) terrainSelect.value = def.value;
    terrainSelect.onchange = onWoodlandFieldChanged;
    byId('cwb-terrain-note').textContent = (builder.terrain && builder.terrain.note) || '';
    byId('cwb-terrain-fields').hidden = terrainPresets.length === 0;
  }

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

function populateOptionsUi(opts, customOnly) {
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
  if (customOnly) list.querySelector('[value="custom"]').checked = true;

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

export async function openWoodlandDialog(customOnly = false) {
  if (!state.view || state.busy || state.batch || state.queueRunning) return;
  setWoodlandStatus('', null);
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  starterRecipe = null;
  window.clearTimeout(previewTimer);
  const opening = ++previewSeq;
  byId('woodland-create').disabled = true;
  byId('woodland-title').textContent = customOnly ? 'Custom Woodland Builder' : 'New woodland';
  for (const node of [byId('woodland-custom-fields'), byId('woodland-economy').closest('label')]) {
    node.dataset.scopeHide = customOnly ? '' : 'demo1';
  }
  byId('woodland-custom-fields').hidden = true;
  openDialog(byId('woodland-dialog'), byId('woodland-cancel'));
  const outcome = await jsonCall('api/multi/woodland/options', 'GET');
  if (opening !== previewSeq || !byId('woodland-dialog').open) return;
  if (outcome.kind !== 'ok' || !outcome.payload) {
    const notice = noticeOf(outcome);
    setWoodlandStatus('Could not load woodland options: ' + notice.message, 'bad');
    return;
  }
  populateOptionsUi(outcome.payload, customOnly);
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
    if (body.builder) hooks.exitGuidedTutorial?.();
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
  if (!state.woodlandOptions || !byId('woodland-dialog').open) return;
  if (typeof starter.presetId === 'string' && isScenarioTwoPresetId(starter.presetId)) {
    const radio = document.querySelector('input[name="woodland-choice"][value="' + SCENARIO2.choiceValue + '"]');
    if (!radio) return;
    radio.checked = true;
    onWoodlandFieldChanged();
    if (byId('woodland-create').disabled) return;
    await onWoodlandCreate();
    return;
  }
  const custom = document.querySelector('input[name="woodland-choice"][value="custom"]');
  if (!custom) return;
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
  hooks.cancelPendingReplay?.();
  byId('woodland-confirm-box').hidden = true;
  pendingCreate = null;
  byId('woodland-create').focus();
}

// ---- Demo 1 Woodland Builder (packet multi-2d-demo1-builder-unified-woodland-v1) -------------------------------------------
// The New Woodland path for Demo 1: three ready-made rectangles, then width, length, equal racks, a three-species mix that
// always totals 100 %, the mature-edge choice and a seed. Every number shown (area, living trees, racks, hedgerow outline,
// gateway, rack ends) is Core's answer from POST api/multi/woodland/preview { demo1 }; Create posts choice 'demo1' with the
// same values. Starting Age is fixed at Core's Demo 1 age and only displayed. No forestry or geometry is computed here.
// track: store.js demo1PreviewTracker (sequence, current preview, the exact request it answered, refusal, last drawn plan).
// lastGood: the values of the last preview Core accepted (where an emptied number box returns on change).
const demo1 = { options: null, form: null, track: demo1PreviewTracker(), timer: 0, wired: false, lastGood: null };

// Core refuses a new Demo 1 woodland whose management racks would be narrower than 14 m on average
// (Year0RackClearance.Demo1MinManagementRackWidthM, sent as options.minManagementRackWidthM): each rack must keep trees
// beside its cleared extraction racks. Core owns that rule; this only says it in plain words, with the width and rack count
// the player chose when they are known. Every other refusal keeps store.js demo1RefusalText.
export const DEMO1_MIN_RACK_WIDTH_TEXT = '14 m';
function demo1MinRackText(options) {
  const m = options && Number(options.minManagementRackWidthM);
  return m > 0 ? m + ' m' : DEMO1_MIN_RACK_WIDTH_TEXT;
}
export function demo1PlayerRefusalText(notice, options, request) {
  if (!notice || notice.code !== 'ForestMakerRackCorridorsTooNarrow') return demo1RefusalText(notice, options);
  const r = request || {};
  const chosen = Number.isFinite(r.rackCount) && Number.isFinite(r.widthM) ? r.rackCount + ' racks across ' + r.widthM + ' m would be too narrow. ' : '';
  return chosen + 'Each management rack must be at least ' + demo1MinRackText(options) + ' wide so trees can grow beside the cleared extraction racks. '
    + 'Try a wider woodland or fewer racks.';
}

// Core's rack cap for a whole-metre width: options.rackLimits is Year0RackClearance.MaxValidRacks for every width Core
// offers. Null when the width is not a whole number in Core's table (the slider then keeps Core's overall maximum).
export function demo1RackCapFor(options, widthM) {
  if (!options || !Array.isArray(options.rackLimits) || !Number.isInteger(widthM)) return null;
  const hit = options.rackLimits.find((r) => r && r.widthM === widthM);
  return hit && Number.isInteger(hit.maxRackCount) ? hit.maxRackCount : null;
}

// What the Racks control should do for the width on screen: its maximum (Core's cap, or Core's overall maximum when the
// width is unknown), and the rack count to step down to when the chosen count is above that cap (null when it fits).
export function demo1RackCapState(options, form) {
  const overall = options && Number.isInteger(options.maxRackCount) ? options.maxRackCount : null;
  const cap = demo1RackCapFor(options, form && form.widthM);
  const max = cap === null ? overall : cap;
  const racks = form && form.rackCount;
  const stepTo = cap !== null && Number.isInteger(racks) && racks > cap ? cap : null;
  return { max, cap, stepTo };
}

// The quiet line under the Racks row after a narrower width stepped the rack count down.
export function demo1RackStepNote(options, from, to, widthM) {
  return 'Racks reduced from ' + from + ' to ' + to + ': at ' + widthM + ' m wide, each management rack needs at least '
    + demo1MinRackText(options) + '.';
}

// '' and partial text read as NaN (never 0), so a cleared box is never rewritten while the player types (Repair 2, N4).
function d1Number(id) {
  return demo1ParseEntry(byId(id).value);
}

function setDemo1Pair(baseId, value) {
  const box = byId(baseId);
  const range = byId(baseId + '-range');
  if (box && String(box.value) !== String(value)) box.value = String(value);
  if (range && String(range.value) !== String(value)) range.value = String(value);
}

// ---- Scenario 1 Replica card ------------------------------------------------------------------------------------------------
// Core's free-play copy of the guided Scenario 1 starter stand (options.demo1.scenarioOneReplica). Its stand is fixed (the
// tutorial's own recipe), so while it is chosen the size, rack, mix, edge and seed controls are read-only; the preview is
// POST api/multi/woodland/preview { scenarioOneReplica: true } and Create posts choice 'scenario-1-replica'. No tutorial runs.
export const SCENARIO_ONE_REPLICA_ID = 'scenario-1-replica';
const DEMO1_FIXED_CONTROL_IDS = ['demo1-width', 'demo1-width-range', 'demo1-length', 'demo1-length-range', 'demo1-racks',
  'demo1-racks-range', 'demo1-edge', 'demo1-seed', 'demo1-randomise', 'demo1-terrain'];
function demo1Replica() {
  return demo1.options && demo1.options.scenarioOneReplica ? demo1.options.scenarioOneReplica : null;
}
function demo1IsReplica() {
  return Boolean(demo1.form && demo1.form.replica);
}
function demo1ReplicaNoteNode() {
  let note = byId('demo1-replica-note');
  if (!note) {
    note = el('p', { id: 'demo1-replica-note', class: 'd1-hint', role: 'status', 'aria-live': 'polite' });
    note.hidden = true;
    byId('demo1-presets').after(note);
  }
  return note;
}
// While the replica is chosen, its fixed values are shown but cannot be edited; any other preset makes them editable again.
function renderDemo1ReplicaLock() {
  const fixed = demo1IsReplica();
  for (const id of DEMO1_FIXED_CONTROL_IDS) { const node = byId(id); if (node) node.disabled = fixed; }
  for (const node of document.querySelectorAll('#demo1-mix [data-d1-mix]')) node.disabled = fixed;
  const note = demo1ReplicaNoteNode();
  note.hidden = !fixed;
  note.textContent = fixed
    ? 'Scenario 1 Replica uses the exact Scenario 1 starter stand: 40 × 40 m, 2 racks, Age 25, pure Sitka spruce and the same seed, with a central cleared extraction rack. You play it freely: no tutorial runs.'
    : '';
}

function renderDemo1Presets() {
  const host = byId('demo1-presets');
  const presets = demo1.options ? demo1.options.presets : [];
  const replica = demo1Replica();
  const replicaCard = replica ? el('button', { type: 'button', class: 'd1-preset d1-preset-replica', role: 'radio', 'data-d1-preset': replica.presetId,
    'aria-checked': String(demo1IsReplica()) },
  el('span', { class: 'd1-preset-title' }, replica.title),
  el('span', { class: 'd1-preset-meta' }, replica.values.widthM + ' × ' + replica.values.lengthM + ' m · ' + replica.values.rackCount + ' racks · Age ' + demo1.options.startAgeYears),
  el('span', { class: 'd1-preset-desc' }, replica.description)) : null;
  host.replaceChildren(...presets.map((preset) => {
    const v = preset.values;
    const meta = v.widthM + ' × ' + v.lengthM + ' m · ' + v.rackCount + ' racks · Age ' + demo1.options.startAgeYears;
    const card = el('button', { type: 'button', class: 'd1-preset', role: 'radio', 'data-d1-preset': preset.presetId,
      'aria-checked': String(demo1.form && demo1.form.presetId === preset.presetId) },
    el('span', { class: 'd1-preset-title' }, preset.title),
    el('span', { class: 'd1-preset-meta' }, meta),
    el('span', { class: 'd1-preset-desc' }, preset.description));
    return card;
  }), ...(replicaCard ? [replicaCard] : []));
  renderDemo1ReplicaLock();
}

function renderDemo1Mix() {
  const host = byId('demo1-mix');
  const species = demo1.options ? demo1.options.species : [];
  if (host.children.length !== species.length) {
    host.replaceChildren(...species.map((s) => el('div', { class: 'd1-row' },
      el('label', { for: 'demo1-mix-' + s.speciesId + '-range' }, s.label),
      el('input', { id: 'demo1-mix-' + s.speciesId + '-range', type: 'range', min: '0', max: '100', step: '1', 'data-d1-mix': s.speciesId }),
      el('span', { class: 'd1-num' }, el('input', { id: 'demo1-mix-' + s.speciesId, type: 'number', min: '0', max: '100', step: '1',
        'data-d1-mix': s.speciesId, 'aria-label': s.label + ' share in per cent' }), ' %'))));
  }
  for (const s of species) setDemo1Pair('demo1-mix-' + s.speciesId, demo1.form.mix[s.speciesId]);
  const total = DEMO1_SPECIES_IDS.reduce((t, id) => t + (Number(demo1.form.mix[id]) || 0), 0);
  byId('demo1-mix-total').textContent = 'Total ' + total + '%' + (total === 100 ? ' ✓' : '');
}

// The note line under the Racks row (created once; multi.html is not changed for it).
function demo1RackNoteNode() {
  let note = byId('demo1-racks-note');
  if (!note) {
    const row = byId('demo1-racks') && byId('demo1-racks').closest('.d1-row');
    if (!row) return null;
    note = el('p', { id: 'demo1-racks-note', class: 'd1-hint', role: 'status', 'aria-live': 'polite' });
    note.hidden = true;
    row.after(note);
  }
  return note;
}

// Caps the Racks slider and box at Core's limit for the width on screen. When the width changed (allowStep) and the chosen
// rack count is now above that limit, steps the count down and says so quietly; any other change only clears the note, so
// a number the player is typing in the Racks box is never rewritten (Core still refuses it if it is too many). Returns true
// when the count changed.
function applyDemo1RackCap(allowStep) {
  if (!demo1.options || !demo1.form) return false;
  const { max, stepTo } = demo1RackCapState(demo1.options, demo1.form);
  if (Number.isInteger(max)) for (const node of [byId('demo1-racks'), byId('demo1-racks-range')]) node.max = String(max);
  const note = demo1RackNoteNode();
  if (!allowStep || stepTo === null) {
    if (note) note.hidden = true;
    return false;
  }
  const from = demo1.form.rackCount;
  demo1.form.rackCount = stepTo;
  setDemo1Pair('demo1-racks', stepTo);
  if (note) {
    note.textContent = demo1RackStepNote(demo1.options, from, stepTo, demo1.form.widthM);
    note.hidden = false;
  }
  return true;
}

function renderDemo1Controls() {
  const o = demo1.options;
  for (const [id, min, max] of [['demo1-width', o.minSideM, o.maxSideM], ['demo1-length', o.minSideM, o.maxSideM],
    ['demo1-racks', o.minRackCount, o.maxRackCount]]) {
    for (const node of [byId(id), byId(id + '-range')]) { node.min = String(min); node.max = String(max); }
  }
  applyDemo1RackCap(true);
  setDemo1Pair('demo1-width', demo1.form.widthM);
  setDemo1Pair('demo1-length', demo1.form.lengthM);
  setDemo1Pair('demo1-racks', demo1.form.rackCount);
  byId('demo1-age').textContent = 'Age ' + o.startAgeYears;
  byId('demo1-edge').checked = demo1.form.matureEdge === true;
  byId('demo1-seed').min = String(o.minSeed);
  byId('demo1-seed').max = String(o.maxSeed);
  byId('demo1-seed').value = String(demo1.form.seed);
  renderDemo1Terrain();
  renderDemo1Mix();
  renderDemo1Presets();
}

// Ground shape (Core's presets, Flat ground first and default; the engine's note says it changes only how the ground looks).
// form.terrain holds a non-default preset value, or null for Flat ground.
function renderDemo1Terrain() {
  const t = demo1.options && demo1.options.terrain;
  const presets = (t && t.presets) || [];
  const row = byId('demo1-terrain-row');
  if (!row) return;
  row.hidden = presets.length === 0;
  const select = byId('demo1-terrain');
  if (select.options.length !== presets.length) {
    select.replaceChildren(...presets.map((option) => el('option', { value: option.value }, option.label)));
  }
  const def = presets.find((option) => option.isDefault) || presets[0];
  const chosen = presets.find((option) => option.value === demo1.form.terrain);
  select.value = chosen ? chosen.value : (def ? def.value : '');
  byId('demo1-terrain-note').textContent = (t && t.note) || '';
}

function svgNode(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- Demo 1 plan tree icons (packet multi-2d-builder-svg-tree-preview-v1) -------------------------------------------------
// A small picture of the species mix drawn inside Core's rack bands. It is a representative proportional layout, NOT the
// simulator's stem positions: Core's preview returns only woodland-wide species totals (no positions, no per-rack split), and
// those totals are stale while a change waits for Core. So icon counts follow the form's mix on screen right now, and
// positions come from the form seed. Nothing here grows, kills or measures a tree; it only decides where to draw icons.

// Interior icons across the whole plan. Kept small so the SVG stays light and each icon stays legible at every size.
export const DEMO1_ICON_BUDGET = 48;
// Mirrors Core's mature-edge rule (ForestMakerGenerator.EdgeBroadleaves; EdgeBroadleavesPerOuterEdge in
// ForestMakerRecipe.cs): 4 broadleaves on the west edge and 4 on the east edge, alternating oak and beech. The picture only;
// the unit test pins the 4 to the Core source so a change there is noticed.
export const DEMO1_EDGE_ICONS_PER_SIDE = 4;

// Small seeded random-number generator (mulberry32). The same seed always gives the same sequence.
function seededRandom(seed) {
  let a = Math.trunc(Number(seed) || 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Splits `total` icons between the species in proportion to `mix` (largest remainder, whole icons only). Ties in the
// remainder go to the species listed first in DEMO1_SPECIES_IDS, so the answer never depends on sort stability.
export function demo1ApportionMix(mix, total) {
  const weights = DEMO1_SPECIES_IDS.map((id) => Math.max(0, Math.round(Number(mix && mix[id]) || 0)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const n = Math.max(0, Math.round(Number(total) || 0));
  const counts = weights.map((w) => (sum > 0 ? Math.floor((w * n) / sum) : 0));
  if (sum > 0) {
    // Integer remainders (w * n) % sum compare exactly; no floating-point near-ties.
    const order = weights.map((w, i) => ({ i, remainder: (w * n) % sum })).sort((a, b) => b.remainder - a.remainder || a.i - b.i);
    let left = n - counts.reduce((a, b) => a + b, 0);
    for (const { i } of order) {
      if (left === 0) break;
      counts[i] += 1;
      left -= 1;
    }
  }
  return Object.fromEntries(DEMO1_SPECIES_IDS.map((id, i) => [id, counts[i]]));
}

// What the icon layout needs from Core's preview and its plan model: plot size, font size, where the rack numbers end, how
// far outside the boundary the hedge line runs (Core's setback, or the plan's own small gap when Core gave no anchors), and
// each rack band's west edge, east edge and centre line (plan coordinates, north at the top).
// Rack bands stop at Core's cleared extraction corridors (surroundAnchors.extractionCorridors), so no icon sits on a strip.
export function demo1TreeIconFrame(preview, model) {
  if (!preview || !model) return null;
  const corridors = demo1PlanCorridors(preview);
  const racks = [];
  (preview.racks || []).forEach((rack, i) => {
    const xs = (rack.polygon || []).map((p) => Number(p.xm)).filter(Number.isFinite);
    const drawn = model.racks[i];
    if (!xs.length || !drawn) return;
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (const c of corridors) {
      if (c.westXM < x0 && x0 < c.eastXM) x0 = c.eastXM;
      if (c.westXM < x1 && x1 < c.eastXM) x1 = c.westXM;
    }
    racks.push({ x0, x1, cx: drawn.centreLine.x1 });
  });
  const labelY = model.racks.length ? model.racks[0].labelY : 0;
  const anchors = preview.surroundAnchors;
  const hedgeOffset = anchors && anchors.setbackM > 0 ? anchors.setbackM : Math.max(model.outer.width, model.outer.height) * 0.025;
  return { widthM: model.outer.width, lengthM: model.outer.height, fontSize: model.fontSize, labelClearY: labelY + model.fontSize * 0.9,
    hedgeOffset, racks };
}

// Places the icons: a grid in each half of every rack band (never on the rack line, never above the rack numbers), species
// counts per rack from the mix, species shuffled and positions jittered inside their own grid cell by the seed, so icons
// never overlap one another. With the mature edge on, oak and beech icons are added along the west and east hedge lines.
// Returns { icons: [{ speciesId, href, x, y, cx, cy, size, edge }], counts, edgeCounts } (x / y: top-left for <use>).
export function demo1TreeIconLayout(frame, form) {
  const counts = demo1ApportionMix({}, 0);
  const edgeCounts = demo1ApportionMix({}, 0);
  const icons = [];
  if (!frame || !(frame.widthM > 0) || !(frame.lengthM > 0) || !(frame.fontSize > 0) || !form) return { icons, counts, edgeCounts };
  const W = frame.widthM, L = frame.lengthM, fs = frame.fontSize;
  const r2 = (n) => Math.round(n * 100) / 100;
  const random = seededRandom(form.seed);
  const add = (speciesId, cx, cy, size, edge) => icons.push({ speciesId, href: '#' + SPECIES_SYMBOL[speciesId],
    x: r2(cx - size / 2), y: r2(cy - size / 2), cx: r2(cx), cy: r2(cy), size: r2(size), edge });

  // Interior. The strip just inside the west and east boundary is kept clear of the edge trees (sitting on the hedge line)
  // whether or not they are shown, so toggling the mature edge only adds icons and never moves the others.
  const edgeSize = fs;
  const edgeX = Number(frame.hedgeOffset) > 0 ? Number(frame.hedgeOffset) : 0;
  const sideMargin = Math.max(0, edgeSize / 2 - edgeX) + fs * 0.1;
  const top = frame.labelClearY, bottom = L - fs * 0.3;
  const usable = bottom - top;
  const halves = [];
  frame.racks.forEach((rack, rackIndex) => {
    for (const [a, b] of [[rack.x0, rack.cx], [rack.cx, rack.x1]]) {
      const from = Math.max(a, sideMargin), to = Math.min(b, W - sideMargin);
      // A half squeezed to a sliver by the edge strip is skipped rather than shrinking every icon on the plan.
      if (to - from >= (b - a) / 2) halves.push({ rackIndex, from, to });
    }
  });
  if (usable > 0 && halves.length) {
    const cell = Math.sqrt((W * usable) / DEMO1_ICON_BUDGET);
    for (const h of halves) h.cols = Math.max(1, Math.floor((h.to - h.from) / cell));
    const totalCols = halves.reduce((t, h) => t + h.cols, 0);
    const rows = Math.max(1, Math.min(Math.round(usable / cell), Math.floor(DEMO1_ICON_BUDGET / totalCols)));
    const rowStep = usable / rows;
    const smallestColStep = Math.min(...halves.map((h) => (h.to - h.from) / h.cols));
    const size = Math.min(smallestColStep, rowStep, fs * 1.2) * 0.8;

    const remaining = demo1ApportionMix(form.mix, totalCols * rows);
    for (const id of DEMO1_SPECIES_IDS) counts[id] = remaining[id];
    frame.racks.forEach((rack, rackIndex) => {
      const cells = [];
      for (const h of halves.filter((x) => x.rackIndex === rackIndex)) {
        const colStep = (h.to - h.from) / h.cols;
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < h.cols; col += 1) {
            cells.push({ cx: h.from + (col + 0.5) * colStep, cy: top + (row + 0.5) * rowStep, slackX: (colStep - size) / 2, slackY: (rowStep - size) / 2 });
          }
        }
      }
      // This rack's share of what is left, so every rack shows the mix and the whole plan matches it exactly.
      const share = demo1ApportionMix(remaining, cells.length);
      const species = DEMO1_SPECIES_IDS.flatMap((id) => Array(share[id]).fill(id));
      for (const id of DEMO1_SPECIES_IDS) remaining[id] -= share[id];
      for (let i = species.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [species[i], species[j]] = [species[j], species[i]];
      }
      cells.forEach((c, i) => {
        const dx = (random() * 2 - 1) * c.slackX * 0.8, dy = (random() * 2 - 1) * c.slackY * 0.8;
        add(species[i], c.cx + dx, c.cy + dy, size, false);
      });
    });
  }

  if (form.matureEdge === true) {
    // Very narrow outer racks put their number right beside the hedge line: an edge tree level with it moves down below
    // the number row instead of covering it. Elsewhere the edge trees keep Core's spacing.
    const labelHalfWidth = fs * 0.6;
    const first = frame.racks[0], last = frame.racks[frame.racks.length - 1];
    const westClash = Boolean(first) && first.cx - labelHalfWidth < -edgeX + edgeSize / 2;
    const eastClash = Boolean(last) && last.cx + labelHalfWidth > W + edgeX - edgeSize / 2;
    const belowLabels = (y, clash) => (clash ? Math.max(y, frame.labelClearY + edgeSize / 2) : y);
    for (let k = 0; k < DEMO1_EDGE_ICONS_PER_SIDE; k += 1) {
      const y = L - (L * (2 * k + 1)) / (2 * DEMO1_EDGE_ICONS_PER_SIDE);
      const west = k % 2 === 0 ? 'sessile-oak' : 'beech';
      const east = k % 2 === 0 ? 'beech' : 'sessile-oak';
      add(west, -edgeX, belowLabels(y, westClash), edgeSize, true);
      add(east, W + edgeX, belowLabels(y, eastClash), edgeSize, true);
      edgeCounts[west] += 1;
      edgeCounts[east] += 1;
    }
  }
  return { icons, counts, edgeCounts };
}

function demo1TreeIconNode(icon) {
  return svgNode('use', { href: icon.href, x: icon.x, y: icon.y, width: icon.size, height: icon.size,
    class: 'd1-plan-tree' + (icon.edge ? ' is-edge' : ''), 'data-d1-tree': icon.speciesId });
}

// Plain-words description for screen readers: what the icons are, and that they are not real stem positions.
export function demo1TreeIconText(trees, labels) {
  if (!trees || !trees.icons.length) return '';
  const name = (id) => (labels && labels[id]) || id;
  const parts = DEMO1_SPECIES_IDS.filter((id) => trees.counts[id] > 0).map((id) => trees.counts[id] + ' ' + name(id));
  const edge = DEMO1_SPECIES_IDS.reduce((t, id) => t + trees.edgeCounts[id], 0);
  return 'Tree icons show the species mix in proportion (' + (parts.join(', ') || 'none') + ')' +
    (edge ? ', plus ' + edge + ' mature oak and beech along the west and east edges' : '') +
    '. They are an illustrative layout, not the actual tree positions.';
}

// One extra entry in the plan key under the SVG (added once): the three species icons and a short honest caption.
function ensureDemo1TreeKey() {
  const key = document.querySelector('#demo1-builder .d1-key');
  if (!key || key.querySelector('[data-d1="tree-key"]')) return;
  const icons = DEMO1_SPECIES_IDS.map((id) => {
    const svg = svgNode('svg', { width: 13, height: 13, viewBox: '-100 -100 200 200', 'aria-hidden': 'true', focusable: 'false' });
    svg.append(svgNode('use', { href: '#' + SPECIES_SYMBOL[id], x: -100, y: -100, width: 200, height: 200 }));
    return svg;
  });
  key.append(el('span', { class: 'd1-key-item', 'data-d1': 'tree-key',
    title: 'Icons show the species mix in proportion. They are an illustrative layout, not the actual tree positions.' },
  ...icons, 'Tree mix (illustrative)'));
}

// Core's extraction corridors for the plan, read straight from the preview (surroundAnchors.extractionCorridors, the same
// ExtractionCorridorReadouts values the 2.5D view and stage4.extractionCorridors use), with each strip as a plan rectangle
// (north at the top: svg y = length - northZM). entrance marks the corridor Core's gateway opens onto. No rack or corridor
// position is computed here; [] when Core sent no corridors.
export function demo1PlanCorridors(preview) {
  const a = preview && preview.surroundAnchors;
  // A Demo 1 preview carries its corridors in the anchors; the Scenario 1 Replica preview carries the starter's one strip
  // at the top level (same read-out shape, no anchors).
  const list = a && Array.isArray(a.extractionCorridors) ? a.extractionCorridors
    : preview && Array.isArray(preview.extractionCorridors) ? preview.extractionCorridors : [];
  const L = preview && Number(preview.lengthM);
  if (!(L > 0)) return [];
  const finite = (c) => ['centreXM', 'westXM', 'eastXM', 'southZM', 'northZM'].every((k) => Number.isFinite(c[k]));
  const r2 = (n) => Math.round(n * 100) / 100;
  const gate = a && a.gateway && Number.isInteger(a.gateway.corridorIndex) ? a.gateway.corridorIndex : null;
  return list.filter((c) => c && Number.isInteger(c.corridorIndex) && finite(c) && c.eastXM > c.westXM && c.northZM > c.southZM)
    .map((c) => Object.freeze({
      corridorIndex: c.corridorIndex, corridorId: c.corridorId, westXM: c.westXM, eastXM: c.eastXM, centreXM: c.centreXM,
      x: r2(c.westXM), y: r2(L - c.northZM), width: r2(c.eastXM - c.westXM), height: r2(c.northZM - c.southZM),
      line: { x1: r2(c.centreXM), y1: r2(L - c.southZM), x2: r2(c.centreXM), y2: r2(L - c.northZM) },
      entrance: gate === c.corridorIndex,
    }));
}

// Draws demo1PlanModel (store.js): Core's racks, its cleared extraction corridors (demo1PlanCorridors), the hedgerow setback
// with the gateway gap, and the entrance path, plus the tree icons from demo1TreeIconLayout. Colours come only from CSS
// classes in multi.css (theme tokens) and the existing species symbols in multi.html; here only geometry and sizes. Draw
// order keeps rack numbers and dimensions on top. With corridors the dashed lines are the corridor centre lines (the gateway
// corridor highlighted, in line with the entrance path); without them each rack keeps its centre line as before.
function renderDemo1Plan(model, trees, preview) {
  const plan = byId('demo1-plan');
  plan.replaceChildren();
  if (!model) return;
  plan.setAttribute('viewBox', model.viewBox);
  plan.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const fs = model.fontSize;
  const [vx, vy, vw, vh] = model.viewBox.split(' ').map(Number);
  plan.append(svgNode('rect', { class: 'd1-plan-ground', x: vx, y: vy, width: vw, height: vh }));
  if (model.path) plan.append(svgNode('rect', { class: 'd1-plan-path', x: model.path.x, y: model.path.y, width: model.path.width, height: model.path.height, 'data-d1': 'entrance-path' }));
  plan.append(svgNode('rect', { class: 'd1-plan-floor', x: 0, y: 0, width: model.outer.width, height: model.outer.height, 'stroke-width': fs * 0.08, 'data-d1': 'boundary' }));
  const corridors = demo1PlanCorridors(preview);
  const dash = (fs * 0.5) + ' ' + (fs * 0.35);
  model.racks.forEach((rack, i) => {
    plan.append(svgNode('polygon', { class: 'd1-plan-rack' + (i % 2 ? ' is-alt' : ''), points: rack.points, 'stroke-width': fs * 0.05, 'data-d1-rack': rack.number }));
    if (!corridors.length) plan.append(svgNode('line', { ...rack.centreLine, class: 'd1-plan-rackline' + (rack.entrance ? ' is-entrance' : ''), 'stroke-width': fs * (rack.entrance ? 0.14 : 0.08), 'stroke-dasharray': dash }));
  });
  for (const c of corridors) {
    plan.append(svgNode('rect', { class: 'd1-plan-path d1-plan-corridor', x: c.x, y: c.y, width: c.width, height: c.height, 'fill-opacity': c.entrance ? 0.5 : 0.32,
      'data-d1-corridor': c.corridorId, 'data-d1-entrance': c.entrance ? 'true' : null }));
    plan.append(svgNode('line', { ...c.line, class: 'd1-plan-rackline' + (c.entrance ? ' is-entrance' : ''), 'stroke-width': fs * (c.entrance ? 0.14 : 0.08), 'stroke-dasharray': dash, 'data-d1-corridor-line': c.corridorId }));
  }
  const icons = trees ? trees.icons : [];
  const interior = svgNode('g', { class: 'd1-plan-trees', 'data-d1': 'tree-icons' });
  interior.append(...icons.filter((icon) => !icon.edge).map(demo1TreeIconNode));
  plan.append(interior);
  if (model.hedge) {
    plan.append(svgNode('polyline', { class: 'd1-plan-hedge-edge', points: model.hedge, 'stroke-width': fs * 0.95 }));
    plan.append(svgNode('polyline', { class: 'd1-plan-hedge', points: model.hedge, 'stroke-width': fs * 0.75, 'data-d1': 'hedgerow' }));
  }
  if (model.gateway) {
    for (const x of [model.gateway.x1, model.gateway.x2]) plan.append(svgNode('circle', { class: 'd1-plan-post', cx: x, cy: model.gateway.y, r: fs * 0.28, 'data-d1': 'gateway-post' }));
  }
  // Edge trees after the hedge so the hedge band never hides them; rack numbers after every icon so they stay readable.
  const edge = svgNode('g', { class: 'd1-plan-trees is-edge', 'data-d1': 'edge-tree-icons' });
  edge.append(...icons.filter((icon) => icon.edge).map(demo1TreeIconNode));
  plan.append(edge);
  for (const rack of model.racks) {
    plan.append(svgNode('text', { class: 'd1-plan-label', x: rack.labelX, y: rack.labelY + fs * 0.4, 'font-size': fs, 'stroke-width': fs * 0.3, 'text-anchor': 'middle', 'data-d1-rack-label': rack.number }, String(rack.number)));
  }
  plan.append(svgNode('text', { class: 'd1-plan-dim', x: model.dims.width.x, y: model.dims.width.y, 'font-size': fs * 0.9, 'stroke-width': fs * 0.25, 'text-anchor': 'middle' }, model.dims.width.text));
  plan.append(svgNode('text', { class: 'd1-plan-dim', x: model.dims.length.x, y: model.dims.length.y, 'font-size': fs * 0.9, 'stroke-width': fs * 0.25, 'text-anchor': 'middle',
    transform: 'rotate(90 ' + model.dims.length.x + ' ' + model.dims.length.y + ')' }, model.dims.length.text));
}

function renderDemo1Preview() {
  const t = demo1.track;
  const p = t.preview;
  // While a change waits for Core (or after a refusal) nothing from the old preview is shown as current: the figures go
  // blank, Create is disabled and the last plan is greyed until the matching reply arrives.
  byId('demo1-area').textContent = p ? Number(p.areaHa).toFixed(2) + ' ha' : '–';
  byId('demo1-trees').textContent = p ? Number(p.livingTrees).toLocaleString('en-GB') : '–';
  byId('demo1-summary').textContent = p ? demo1Summary(p) : (t.pending ? 'Updating the preview…' : '');
  const refusal = t.refusal ? { message: demo1PlayerRefusalText(t.refusal, demo1.options, demo1.form) } : null;
  const create = demo1CreateState(p, { busy: t.pending, refusal });
  const note = byId('demo1-note');
  const surround = p && p.surroundNote ? ' ' + p.surroundNote : '';
  note.textContent = (create.message || '') + surround;
  note.setAttribute('data-tone', create.tone);
  byId('demo1-create').disabled = create.disabled || state.busy || !demo1SubmittableRequest(t, demo1.form);
  const drawn = p || t.lastPlan;
  const plan = byId('demo1-plan');
  plan.closest('.d1-plan-wrap').classList.toggle('is-stale', !p);
  // Racks come from Core's latest accepted preview; the tree icons always follow the form on screen now (mix, edge, seed).
  const model = drawn ? demo1PlanModel(drawn) : null;
  const trees = model ? demo1TreeIconLayout(demo1TreeIconFrame(drawn, model), demo1.form) : null;
  renderDemo1Plan(model, trees, drawn);
  if (!plan.hasAttribute('data-base-label')) plan.setAttribute('data-base-label', plan.getAttribute('aria-label') || '');
  const labels = Object.fromEntries(((demo1.options && demo1.options.species) || []).map((s) => [s.speciesId, s.label]));
  plan.setAttribute('aria-label', [plan.getAttribute('data-base-label'), demo1TreeIconText(trees, labels)].filter(Boolean).join('. '));
  ensureDemo1TreeKey();
}

async function requestDemo1Preview(seq) {
  if (!demo1.form || seq !== demo1.track.seq) return;
  const request = demo1Request(demo1.form);
  const outcome = await jsonCall('api/multi/woodland/preview', 'POST', demo1IsReplica() ? { scenarioOneReplica: true } : { demo1: request });
  const ok = outcome.kind === 'ok' && outcome.payload && outcome.payload.valid && outcome.payload.demo1;
  // An older reply (the player changed something since) is dropped here and can never re-enable Create.
  if (!demo1AcceptPreview(demo1.track, seq, request, ok ? outcome.payload.demo1 : null, ok ? null : noticeOf(outcome))) return;
  if (ok) demo1.lastGood = request;
  renderDemo1Preview();
}

// Every change: the current preview is invalid at once (new sequence, Create disabled), then one request after a short pause.
function scheduleDemo1Preview() {
  if (demo1.timer) window.clearTimeout(demo1.timer);
  demo1.timer = 0;
  byId('demo1-unsaved').hidden = true;
  const invalid = demo1ValidateForm(demo1.form, demo1.options);
  if (invalid) {
    demo1MarkInvalid(demo1.track, invalid);
    renderDemo1Preview();
    return;
  }
  const seq = demo1MarkChanged(demo1.track);
  renderDemo1Preview();
  demo1.timer = window.setTimeout(() => { demo1.timer = 0; requestDemo1Preview(seq); }, 150);
}

// A manual change makes the form a custom rectangle (no preset card stays selected). A typed value is kept as typed (so an
// out-of-range number gets the plain-words note) and the slider follows when it can.
function onDemo1Input(event) {
  const t = event.target;
  if (!t || !demo1.form) return;
  const pair = t.getAttribute('data-d1-pair') || (['demo1-width', 'demo1-length', 'demo1-racks'].includes(t.id) ? t.id : null);
  const mixId = t.getAttribute('data-d1-mix');
  if (pair) {
    const value = d1Number(t.id);
    // Typing in a box moves only its slider (the box keeps exactly what was typed); dragging a slider writes its box.
    if (t.type === 'range') setDemo1Pair(pair, value);
    else if (Number.isFinite(value)) { const range = byId(pair + '-range'); if (range) range.value = String(value); }
    demo1.form[{ 'demo1-width': 'widthM', 'demo1-length': 'lengthM', 'demo1-racks': 'rackCount' }[pair]] = Number.isFinite(value) ? value : t.value;
    // A new width moves Core's rack cap; a too-high rack count steps down with a quiet note. Any other change clears the note.
    applyDemo1RackCap(pair === 'demo1-width');
  } else if (mixId) {
    demo1.form.mix = balanceMix(demo1.form.mix, mixId, t.value);
    renderDemo1Mix();
  } else if (t.id === 'demo1-edge') {
    demo1.form.matureEdge = t.checked;
  } else if (t.id === 'demo1-seed') {
    const seed = d1Number('demo1-seed');
    demo1.form.seed = Number.isFinite(seed) ? seed : t.value;
  } else if (t.id === 'demo1-terrain') {
    const presets = (demo1.options && demo1.options.terrain && demo1.options.terrain.presets) || [];
    const chosen = presets.find((option) => option.value === t.value);
    demo1.form.terrain = chosen && !chosen.isDefault ? chosen.value : null;
    // The ground shape is not part of a preset: the chosen preset card stays chosen.
    scheduleDemo1Preview();
    return;
  } else {
    return;
  }
  demo1.form.presetId = null;
  renderDemo1Presets();
  scheduleDemo1Preview();
}

// change (blur / Enter) on a number box: settle it into Core's bounds, or back to the last good value when left empty.
function onDemo1BoxSettled(event) {
  const t = event.target;
  const o = demo1.options;
  if (!t || !o || !demo1.form || t.type !== 'number') return;
  const spec = { 'demo1-width': ['widthM', o.minSideM, o.maxSideM], 'demo1-length': ['lengthM', o.minSideM, o.maxSideM],
    'demo1-racks': ['rackCount', o.minRackCount, demo1RackCapState(o, demo1.form).max ?? o.maxRackCount],
    'demo1-seed': ['seed', o.minSeed, o.maxSeed] }[t.id];
  if (!spec) return;
  const [field, min, max] = spec;
  const lastGood = demo1.lastGood && Number.isFinite(demo1.lastGood[field]) ? demo1.lastGood[field] : min;
  const value = demo1NormaliseEntry(t.value, min, max, lastGood);
  if (String(value) === t.value && demo1.form[field] === value) return;
  if (t.id === 'demo1-seed') t.value = String(value);
  else setDemo1Pair(t.id, value);
  demo1.form[field] = value;
  if (t.id === 'demo1-width') applyDemo1RackCap(true);
  scheduleDemo1Preview();
}

function onDemo1PresetClick(event) {
  const card = event.target.closest('[data-d1-preset]');
  if (!card || !demo1.options) return;
  const id = card.getAttribute('data-d1-preset');
  const replica = demo1Replica();
  if (replica && id === replica.presetId) {
    // The Scenario 1 Replica is always the flat Scenario 1 stand.
    demo1.form = { ...demo1FormFromPreset(replica), replica: true, terrain: null };
    renderDemo1Controls();
    scheduleDemo1Preview();
    return;
  }
  const preset = demo1.options.presets.find((p) => p.presetId === id);
  if (!preset) return;
  // A preset sets the woodland's size, racks and mix; the ground shape the player chose stays (the replica resets it).
  const terrain = demo1.form && !demo1IsReplica() ? demo1.form.terrain || null : null;
  demo1.form = { ...demo1FormFromPreset(preset), terrain };
  renderDemo1Controls();
  scheduleDemo1Preview();
}

function onDemo1Randomise() {
  if (!demo1.options || !demo1.form || demo1IsReplica()) return;
  // A fresh repeatable seed for the form only (the simulation itself never uses Math.random).
  const span = demo1.options.maxSeed - demo1.options.minSeed + 1;
  demo1.form.seed = demo1.options.minSeed + Math.floor(Math.random() * span);
  demo1.form.presetId = null;
  byId('demo1-seed').value = String(demo1.form.seed);
  renderDemo1Presets();
  scheduleDemo1Preview();
}

function demo1SaveSlot() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  return 'before-builder-' + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + '-' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds());
}

async function submitDemo1(confirmDiscardUnsaved) {
  // Exactly the parameters Core previewed (and only while that preview is current and within the cap); otherwise nothing.
  const previewed = demo1SubmittableRequest(demo1.track, demo1.form);
  if (!state.view || state.busy || !previewed) { renderDemo1Preview(); return; }
  const replica = demo1IsReplica();
  const body = replica
    ? { fence: currentFence(), choice: SCENARIO_ONE_REPLICA_ID, economyEnabled: false, confirmDiscardUnsaved: Boolean(confirmDiscardUnsaved) }
    : { fence: currentFence(), choice: 'demo1', demo1: previewed, economyEnabled: false, confirmDiscardUnsaved: Boolean(confirmDiscardUnsaved) };
  state.busy = true;
  document.documentElement.classList.add('busy');
  byId('demo1-create').disabled = true;
  const outcome = await jsonCall('api/multi/woodland/new', 'POST', body);
  state.busy = false;
  document.documentElement.classList.remove('busy');
  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.view) {
    const useLaneReads = outcome.payload.view.areas && outcome.payload.view.areas.length >= 3;
    // A Woodland Builder stand is free play: a Scenario 1 stage that was running is paused here, before the new woodland is
    // drawn, so its step card never runs on this stand (its progress is kept for the Starting Menu's Scenario 1 button).
    if (typeof hooks.exitGuidedTutorial === 'function') hooks.exitGuidedTutorial();
    resetSessionUiState();
    // The replica has the Scenario 1 starter's recipe; the page names it by this session (store.js isScenarioOneReplica).
    state.scenarioOneReplicaSessionId = replica ? outcome.payload.view.sessionId : null;
    clearAlert();
    byId('demo1-builder').close();
    if (useLaneReads) {
      const frame = await refreshMultiStandFrame(null, false, 'New woodland');
      if (frame.kind !== 'ok') return;
    } else {
      applyPayload(outcome.payload, false);
    }
    announce('Your woodland is ready: ' + (hooks.experimentBadgeText() || state.view.experiment.experimentId) + '.');
    hooks.refreshReviewPreview();
    if (state.historyOpen) hooks.loadHistoryIndex(null, false);
    return;
  }
  if (outcome.kind === 'budget') {
    byId('demo1-builder').close();
    showBudgetExceeded('New woodland', outcome.budget);
    return;
  }
  const notice = noticeOf(outcome);
  if (notice.code === 'WoodlandUnsavedProgress') {
    showDemo1Unsaved();
    return;
  }
  demo1.track.refusal = notice;
  renderDemo1Preview();
}

function showDemo1Unsaved() {
  byId('demo1-unsaved').hidden = false;
  // Calm default: focus starts on Keep Working, so a stray Enter never discards anything.
  byId('demo1-keep').focus();
}

async function onDemo1Create() {
  if (!demo1SubmittableRequest(demo1.track, demo1.form) || state.busy) return;
  if (demo1NeedsUnsavedChoice({ hasUnsavedProgress: state.hasUnsavedProgress })) { showDemo1Unsaved(); return; }
  await submitDemo1(false);
}

async function onDemo1SaveThenCreate() {
  if (state.busy) return;
  byId('demo1-unsaved').hidden = true;
  const slot = demo1SaveSlot();
  state.busy = true;
  const saved = await jsonCall('api/multi/save', 'POST', { fence: currentFence(), slot, replaceExisting: false });
  state.busy = false;
  if (!(saved.kind === 'ok' && saved.payload && saved.payload.saved)) {
    demo1.track.refusal = { message: 'Your woodland was not saved, so nothing was replaced: ' + noticeOf(saved).message };
    renderDemo1Preview();
    return;
  }
  state.hasUnsavedProgress = false;
  announce('Saved slot ' + saved.payload.saved.slot + '. Creating the new woodland.');
  await submitDemo1(true);
}

function wireDemo1Builder() {
  if (demo1.wired) return;
  demo1.wired = true;
  const dialog = byId('demo1-builder');
  dialog.addEventListener('input', onDemo1Input);
  dialog.addEventListener('change', (event) => {
    if (event.target && event.target.id === 'demo1-edge') onDemo1Input(event);
    else onDemo1BoxSettled(event);
  });
  byId('demo1-presets').addEventListener('click', onDemo1PresetClick);
  byId('demo1-randomise').addEventListener('click', onDemo1Randomise);
  byId('demo1-create').addEventListener('click', onDemo1Create);
  byId('demo1-custom').addEventListener('click', () => {
    if (byId('demo1-body').hidden || state.busy) return;
    dialog.close();
    openWoodlandDialog(true);
  });
  byId('demo1-cancel').addEventListener('click', () => dialog.close());
  byId('demo1-locked-back').addEventListener('click', () => dialog.close());
  byId('demo1-replace').addEventListener('click', () => { byId('demo1-unsaved').hidden = true; submitDemo1(true); });
  byId('demo1-save-then-create').addEventListener('click', onDemo1SaveThenCreate);
  byId('demo1-keep').addEventListener('click', () => { byId('demo1-unsaved').hidden = true; dialog.close(); });
  dialog.addEventListener('close', () => { byId('demo1-unsaved').hidden = true; });
}

// unlock: store.js builderUnlockState(). Locked shows the lock card only; nothing is requested.
export async function openDemo1Builder(unlock) {
  if (!state.view || state.busy || state.batch || state.queueRunning) return;
  wireDemo1Builder();
  const locked = !(unlock && unlock.unlocked);
  byId('demo1-locked').hidden = !locked;
  byId('demo1-body').hidden = locked;
  byId('demo1-unlock-chip').hidden = locked;
  byId('demo1-unlock-chip').textContent = unlock && unlock.earned ? 'Unlocked for good' : 'Open to play';
  byId('demo1-unsaved').hidden = true;
  // Both states open on a safe control: Back (locked) or Cancel (never Create or Replace).
  if (locked) {
    openDialog(byId('demo1-builder'), byId('demo1-locked-back'));
    return;
  }
  openDialog(byId('demo1-builder'), byId('demo1-cancel'));
  const outcome = await jsonCall('api/multi/woodland/options', 'GET');
  if (outcome.kind !== 'ok' || !outcome.payload || !outcome.payload.demo1) {
    demo1.track.refusal = { message: 'Could not load the builder: ' + noticeOf(outcome).message };
    renderDemo1Preview();
    return;
  }
  demo1.options = outcome.payload.demo1;
  if (!demo1.form) {
    const preset = demo1.options.presets.find((p) => p.presetId === demo1.options.defaultPresetId) || demo1.options.presets[0];
    demo1.form = demo1FormFromPreset(preset);
  }
  demo1.track.refusal = null;
  renderDemo1Controls();
  scheduleDemo1Preview();
}
