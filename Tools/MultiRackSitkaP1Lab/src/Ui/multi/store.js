// S0c provenance: store.js [L0] — section(s) 0, 2 from multi.js

  // ---- Demo 1 Woodland Builder open access switch (Stage 4: immediate playtest access) -------------------------------------
  // true: the Woodland Builder is open straight away on a fresh profile, with no Scenario 1 completion and no URL parameter.
  // Players who previously earned the unlock in browser storage keep their earned record untouched (readBuilderUnlocked).
  // false: restores the earned-only gate (locked until Scenario 1 is finished once in this browser).
  export const DEMO1_BUILDER_TESTING_UNLOCK = true;

  export const SVG_NS = 'http://www.w3.org/2000/svg';
  export const SPOT_PREVIEW_RADIUS_M = Math.sqrt(1 / Math.PI); // visual radius (~0.564 m) for ~1 m2 Spot Clear circle preview
  const STATUS_LABEL = { Living: 'StatusLiving', PendingFell: 'StatusPendingFell', ApprovedFell: 'StatusApprovedFell',
    Felled: 'StatusFelled', NaturalDead: 'StatusNaturalDead' };
  const SPECIES_NAME = { 'sitka-spruce': 'Sitka spruce', 'sessile-oak': 'Sessile oak', beech: 'European beech', 'scots-pine': 'Scots pine',
    'downy-birch': 'Downy birch', 'common-alder': 'Common alder' };
  export const SPECIES_SHORT = { 'sitka-spruce': 'S', 'sessile-oak': 'O', beech: 'B', 'scots-pine': 'P', 'downy-birch': 'Bi', 'common-alder': 'Al' };
  export const SPECIES_SYMBOL = { 'sitka-spruce': 'ccf-sitka', 'sessile-oak': 'ccf-oak', beech: 'ccf-beech', 'scots-pine': 'ccf-pine',
    'downy-birch': 'ccf-birch', 'common-alder': 'ccf-alder' };
  export const SAPLING_SYMBOL = { 'sitka-spruce': 'ccf-sapling-sitka', 'sessile-oak': 'ccf-sapling-oak', beech: 'ccf-sapling-beech',
    'scots-pine': 'ccf-sapling-pine', 'downy-birch': 'ccf-sapling-birch', 'common-alder': 'ccf-sapling-alder' };
  // Scots pine Part 2 lens slots that render live Core readouts when the woodland carries Scots pine / site-moisture data.
  export const SCOTS_PINE_SLOT_IDS = Object.freeze(['scots-pine-profile', 'soil-moisture-overlay', 'scots-pine-timber-grader', 'sensitive-wet-ground']);
  // Downy birch & Common alder Part 2 lens slots (existing slots only — no fourth column).
  export const BIRCH_ALDER_SLOT_IDS = Object.freeze(['birch-alder-profiles', 'birch-alder-planting']);
  export const PANES = ['tree', 'rack', 'extend', 'navigator', 'plan', 'trees', 'history', 'details', 'learn'];
  // Unified Woodland View (Option 1): the old Trees lens is folded into Woodland, so the More menu's tree table is the
  // "Tree list" (it never was a lens) and only the right-hand Tree tab keeps the singular name.
  export const PANE_NAMES = { tree: 'Tree', rack: 'Rack', extend: 'Extend', navigator: 'Navigator', plan: 'Work Plan', trees: 'Tree list', history: 'Results', details: 'Details', learn: 'Learn' };
  // Every lens the game knows, in lens-bar order. Which of them a player sees is decided by the scenario scope below
  // (Demo 1: Woodland and Regeneration; Scenario 2+: all four) and, during a guided stage, by that stage's lens limit.
  export const LENS_IDS = ['woodland', 'regeneration', 'harvesting', 'habitat'];
  export const LENSES = Object.freeze({
    // One primary Woodland view: canopy and racks by default; stem detail (reticle, competitors 1-5, Tree tab) follows the
    // selected tree, and the Crop / Habitat candidate rings come from Overlays or G, in this same lens.
    woodland: Object.freeze({
      id: 'woodland',
      key: '1',
      icon: '◈',
      label: 'Woodland',
      shortDesc: 'Canopy, racks and every tree: click a tree for its size, stem form, rivals and Crop / Habitat marking',
      defaultOverlay: 'off',
      tools: ['tree', 'cell'],
      // Always-shown chips; Selected tree, Competitors, Prune and the candidate rings join while they are on the map
      // (main.js buildLegendFrame adds them).
      legendKeys: ['sitka', 'oak', 'beech', 'pine', 'birch', 'alder', 'moisture-zones', 'crop', 'habitat-tree', 'pending', 'approved', 'boundary'],
      extensionSlots: [
        { id: 'scots-pine-profile', feature: 'Scots Pine & Soil Moisture', label: 'Scots pine crown, growth & pruning eligibility' },
        { id: 'birch-alder-profiles', feature: 'Downy Birch & Common Alder', label: 'Downy birch & common alder crown/stem traits' },
        { id: 'real-woodland-measurements', feature: 'Real-World Woodland Inspection', label: 'Year-0 measured survey stem provenance' },
      ],
    }),
    regeneration: Object.freeze({
      id: 'regeneration',
      key: '2',
      icon: '❖',
      label: 'Regeneration',
      shortDesc: 'Light, soil moisture, seedlings, planting, shelters & undergrowth',
      defaultOverlay: 'off',
      tools: ['tree', 'cell', 'plant', 'spot'],
      legendKeys: ['seedlings', 'pine-recruit', 'native-recruit', 'moisture-zones', 'plant', 'shelter-active', 'shelter-expired', 'spot-clear', 'clear-undergrowth', 'browse'],
      extensionSlots: [
        { id: 'soil-moisture-overlay', feature: 'Woodland Soil Moisture', label: 'Ground moisture and species suitability' },
        { id: 'jay-acorn-dispersal', feature: 'Jay Acorn Dispersal & 2D Windstorms', label: 'Mast-year oak acorn landings & nearby oak edge' },
        { id: 'birch-alder-planting', feature: 'Downy Birch & Common Alder', label: 'Additional native nursery planting species' },
      ],
    }),
    harvesting: Object.freeze({
      id: 'harvesting',
      key: '3',
      icon: '◧',
      label: 'Harvesting',
      shortDesc: 'Proposed felling, timber grades, 3-way destinations, quotes & salvage',
      defaultOverlay: 'off',
      tools: ['tree', 'cell'],
      legendKeys: ['fell', 'pending', 'approved', 'felled', 'crop', 'reference'],
      extensionSlots: [
        { id: 'scots-pine-timber-grader', feature: 'Scots Pine & Soil Moisture', label: 'Scots pine Sawlog / SRW / Pulp timber grades' },
        { id: 'windstorm-salvage', feature: 'Jay Acorn Dispersal & 2D Windstorms', label: 'Fallen storm-stem salvage & windblow market note' },
      ],
    }),
    habitat: Object.freeze({
      id: 'habitat',
      key: '4',
      icon: '◐',
      label: 'Habitat',
      shortDesc: 'Deadwood, diversity, microhabitats, sensitive ground & resilience',
      defaultOverlay: 'undergrowth',
      tools: ['tree', 'cell'],
      legendKeys: ['standing-dead', 'fallen-log', 'undergrowth', 'sitka', 'oak', 'beech', 'pine', 'birch', 'alder', 'moisture-zones', 'clear-undergrowth'],
      extensionSlots: [
        { id: 'standing-deadwood', feature: 'Standing Deadwood & Gradual Decay', label: 'Standing and fallen deadwood, decay stages and return to the forest floor' },
        { id: 'real-woodland-microhabitats', feature: 'Real-World Woodland Inspection', label: 'TreMs microhabitats & survey provenance' },
        { id: 'windstorm-deadwood-resilience', feature: 'Jay Acorn Dispersal & 2D Windstorms', label: 'Wind-aligned fallen deadwood & resilience' },
        { id: 'sensitive-wet-ground', feature: 'Scots Pine & Soil Moisture', label: 'Sensitive / wet-ground suitability markers' },
      ],
    }),
  });
  // ---- Scenario scope (Demo 1 pure-forestry scoping) ---------------------------------------------------------------------
  // Demo 1 (Scenario 1, Free Play and the Demo 1 Woodland Builder) is pure forestry with three species. Later-scenario
  // systems stay in the engine and in the code; the scope only decides what the screen offers. Changing
  // ACTIVE_SCENARIO_SCOPE to 'scenario-2' brings back the four-lens bar (Woodland · Regeneration · Harvesting · Habitat),
  // the lens extension readings and the hidden controls, with no other change.
  export const SCENARIO_SCOPES = Object.freeze({
    demo1: Object.freeze({
      id: 'demo1',
      lenses: Object.freeze(['woodland', 'regeneration']),
      extensionSlots: false,
      // Pure forestry: no money, quotes, rates or currency anywhere on screen (Repair 1, finding 2).
      money: false,
      species: Object.freeze(['sitka-spruce', 'sessile-oak', 'beech']),
      // On-screen systems Demo 1 hides (multi.html tags each with data-scope-hide="demo1"; JS skips the rest).
      hidden: Object.freeze(['money', 'budget', 'quotes', 'felling-destinations', 'windstorms', 'irregular-field-shapes',
        'deer-browsing-presets', 'soil-moisture-painting', 'standing-deadwood', 'jay-acorn-dispersal', 'scots-pine',
        'downy-birch', 'common-alder', 'real-world-survey-plots', 'harvesting-lens', 'habitat-lens']),
    }),
    'scenario-2': Object.freeze({
      id: 'scenario-2',
      lenses: Object.freeze(['woodland', 'regeneration', 'harvesting', 'habitat']),
      extensionSlots: true,
      money: true,
      species: null,
      hidden: Object.freeze([]),
    }),
  });
  export const ACTIVE_SCENARIO_SCOPE = 'demo1';
  // Scenario 2 — Working Mixed Forest. Entry points launch the hillside version (working-mixed-forest-v2); existing
  // version 1 woodlands and saves (working-mixed-forest-v1) remain recognised as Scenario 2 through this one test.
  // The app's scope stays global (ACTIVE_SCENARIO_SCOPE); only the open Scenario 2 woodland's own systems read the
  // 'scenario-2' scope (woodlandScope below): its lenses, lens readings and species list; money follows its Money switch.
  // Every other woodland, Scenario 1 included, is unchanged.
  export const SCENARIO_TWO_PRESET_ID = 'working-mixed-forest-v2';
  export const SCENARIO_TWO_PRESET_IDS = Object.freeze(['working-mixed-forest-v2', 'working-mixed-forest-v1']);
  export function isScenarioTwoPresetId(presetId) {
    return typeof presetId === 'string' && SCENARIO_TWO_PRESET_IDS.includes(presetId);
  }
  // A Work Plan order's reason as the player reads it. The engine tags the orders of a cut extraction rack with its own
  // reserved reason ("Extraction rack v1 at X=34 m (61 stems)"); the screen names the rack in plain words instead. Every
  // other reason is shown exactly as it was written.
  const ENGINE_RACK_REASON = /^Extraction rack v1 at X=(-?[0-9.]+(?:E[-+]?[0-9]+)?) m \((\d+) stems\)$/;
  export function orderReasonText(reason) {
    const m = typeof reason === 'string' ? ENGINE_RACK_REASON.exec(reason) : null;
    return m ? 'Extraction rack ' + (Math.round(Number(m[1]) * 10) / 10) + ' m from the west edge' : reason;
  }
  // True for an order the Scenario 2 rack assessment staged. Such an order can only go back into the plan through the server's
  // rack return routes (the ordinary pending/add refuses its reason), so Edit plan and Z use those routes for it.
  export function isRackOrderReason(reason) {
    return typeof reason === 'string' && ENGINE_RACK_REASON.test(reason);
  }
  // Where a Fell order came from, read only from the reason stored with it. The engine saves reasons, so this survives a
  // reload. The first four are written by the server alone. An order with no reason is never guessed at.
  const ORDER_ORIGINS = [
    ['extend', /^Extend Treatment from .+: /],
    ['quick', /^Quick-Mark release /],
    ['walk', /^Proposed in the 3D view\.$|\(marked in 3D\)$/],
    ['rack', ENGINE_RACK_REASON],
  ];
  export const ORDER_ORIGIN_TEXT = Object.freeze({ manual: 'Added by you', walk: 'Marked in 3D', quick: 'From Quick-Mark',
    rack: 'Extraction rack', extend: 'From Extend', unknown: 'Source not recorded' });
  export function orderOrigin(reason) {
    if (typeof reason !== 'string' || !reason.trim()) return 'unknown';
    return ORDER_ORIGINS.find(([, pattern]) => pattern.test(reason))?.[0] ?? 'manual';
  }
  // One rack's orders in groups, the player's own first, when the whole plan holds Extend marks. Otherwise null.
  export function groupByOrigin(orders, plan = orders) {
    if (!plan.some(order => orderOrigin(order.reason) === 'extend')) return null;
    return Object.keys(ORDER_ORIGIN_TEXT).map(origin => ({ origin, text: ORDER_ORIGIN_TEXT[origin],
      orders: orders.filter(order => orderOrigin(order.reason) === origin) })).filter(group => group.orders.length);
  }
  // Repair round 3 (R3-1): the staged extraction rack's trees whose earlier felling destination the server does not know (the
  // save keeps no destinations, so after a Load every tree taken out before saving is unknown). items: [{ areaId, treeId }];
  // returns those listed by the server as returnable or held with no knownDisposition. Such a tree is never put back until
  // the player has chosen or confirmed its destination (commands.js askRackChoice).
  export function unknownRackChoices(items) {
    const racks = state.economy && state.economy.extractionRacks;
    const staged = racks ? racks.staged : null;
    if (!staged || !Array.isArray(items)) return [];
    const listed = [].concat(Array.isArray(staged.returnableTrees) ? staged.returnableTrees : [], Array.isArray(staged.heldTrees) ? staged.heldTrees : []);
    return items.filter((i) => listed.some((t) => t.areaId === i.areaId && t.treeId === i.treeId && !t.knownDisposition));
  }
  export function isScenarioTwoWoodland(recipe) {
    if (recipe !== undefined) return Boolean(recipe && isScenarioTwoPresetId(recipe.presetId));
    return Boolean(state.view && state.recipe && isScenarioTwoPresetId(state.recipe.presetId));
  }
  const SCENARIO_TWO_MOISTURE_LABELS = Object.freeze({
    D: 'Dry free-draining',
    F: 'Fresh and moist',
    W: 'Seasonally wet',
  });
  // Read-only lookup into the server's GET api/multi/scenario-two ground arrays (row-major from the south-west corner).
  // No terrain or forestry calculation is done here: only a cell index lookup into precomputed server values.
  export function scenarioTwoGroundCellAt(ground, xM, zM) {
    if (!ground || !Number.isFinite(xM) || !Number.isFinite(zM)) return null;
    const cell = Number(ground.cellSizeM);
    const cols = Number(ground.cols);
    const rows = Number(ground.rows);
    if (!(cell > 0) || !Number.isInteger(cols) || !Number.isInteger(rows) || cols <= 0 || rows <= 0) return null;
    if (xM < 0 || zM < 0 || xM > cols * cell || zM > rows * cell) return null;
    const col = Math.min(cols - 1, Math.max(0, Math.floor(xM / cell)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(zM / cell)));
    const idx = row * cols + col;
    const code = typeof ground.moisture === 'string' && idx < ground.moisture.length ? ground.moisture[idx] : null;
    const slopePercent = Array.isArray(ground.slopePercent) && Number.isFinite(ground.slopePercent[idx]) ? ground.slopePercent[idx] : null;
    const exposurePercent = Array.isArray(ground.exposurePercent) && Number.isFinite(ground.exposurePercent[idx]) ? ground.exposurePercent[idx] : null;
    const rawAspect = Array.isArray(ground.aspectDegrees) ? ground.aspectDegrees[idx] : undefined;
    const aspectDegrees = rawAspect === null ? null : Number.isFinite(rawAspect) ? rawAspect : undefined;
    return Object.freeze({
      col, row, index: idx,
      moistureCode: code,
      moistureLabel: code && SCENARIO_TWO_MOISTURE_LABELS[code] ? SCENARIO_TWO_MOISTURE_LABELS[code] : null,
      slopePercent,
      exposurePercent,
      aspectDegrees,
    });
  }
  // Accepted Scenario 2 API payload ONLY when it matches the current woodland revision (rootKey()).
  // Never returns stale site counts or ground arrays from an older revision or another woodland.
  export function currentScenarioTwo() {
    const key = rootKey();
    return key && state.scenarioTwo && state.scenarioTwoDataKey === key ? state.scenarioTwo : null;
  }
  export function scenarioScope(scopeId) {
    return SCENARIO_SCOPES[scopeId || ACTIVE_SCENARIO_SCOPE] || SCENARIO_SCOPES.demo1;
  }
  // The scope of the open woodland's own systems: a named scope when one is given, else Scenario 2's scope for its woodland,
  // else the app's scope.
  function woodlandScope(scopeId) {
    if (scopeId) return scenarioScope(scopeId);
    return isScenarioTwoWoodland() ? SCENARIO_SCOPES['scenario-2'] : scenarioScope(scopeId);
  }
  export function isDemo1Scope(scopeId) {
    return scenarioScope(scopeId).id === 'demo1';
  }
  // The lenses on the lens bar, in order: the scope's lenses, narrowed by a guided stage's lens limit when one is set.
  export function visibleLensIds(lensLimit, scopeId) {
    const scoped = woodlandScope(scopeId).lenses.filter((id) => LENS_IDS.includes(id));
    return Array.isArray(lensLimit) ? scoped.filter((id) => lensLimit.includes(id)) : scoped.slice();
  }
  // A lens's extension readings ("More readings for this lens") belong to later-scenario systems; Demo 1 shows none.
  export function scopedExtensionSlots(lens, scopeId) {
    return lens && woodlandScope(scopeId).extensionSlots ? (lens.extensionSlots || []) : [];
  }
  // Whether the screen may show money at all (quotes, costs, rates, currency). Money is opt-in in the full builder. Demo 1 presets keep their scope.
  export function scopeShowsMoney(scopeId) {
    if (!scopeId && (state.recipe?.speciesMix === 'CustomWoodland' || isScenarioTwoWoodland())) return isEconomyEnabled();
    return scenarioScope(scopeId).money !== false;
  }
  // Work Plan wording: Demo 1 has no quote stage, so its second stage reads Review; Scenario 2+ keeps Mark -> Quote ->
  // Approve -> Execute. Wording only: the forestry actions and the engine's work-plan gate are the same in both.
  export function workPlanCopy(scopeId) {
    return scopeShowsMoney(scopeId)
      ? Object.freeze({ stages: Object.freeze(['Mark', 'Quote', 'Approve', 'Execute']), impactHeading: 'Quote and impact' })
      : Object.freeze({ stages: Object.freeze(['Mark', 'Review', 'Approve', 'Execute']), impactHeading: 'Impact on the stand' });
  }
  // Species a player may plant or choose in this scope (null = every species the engine offers).
  export function scopeAllowsSpecies(speciesId, scopeId) {
    const allowed = woodlandScope(scopeId).species;
    return !allowed || allowed.includes(speciesId);
  }

  export const ALERT_TIERS = Object.freeze({
    blocking: Object.freeze({ rank: 1, icon: '⛔', label: 'Blocking', badge: 'BLOCKING' }),
    attention: Object.freeze({ rank: 2, icon: '▲', label: 'Attention Required', badge: 'ATTENTION' }),
    event: Object.freeze({ rank: 3, icon: '◆', label: 'Significant Event', badge: 'EVENT' }),
    info: Object.freeze({ rank: 4, icon: 'ⓘ', label: 'Information', badge: 'INFO' }),
    historical: Object.freeze({ rank: 5, icon: '◷', label: 'Historical', badge: 'HISTORY' }),
  });
  export const FOREST_MAKER_MIX_NAMES = Object.freeze({
    PureSitka: 'Pure Sitka',
    SitkaPlusEdgeBroadleaves: 'Sitka with edge broadleaves',
    CustomSplit: 'Custom species mix',
    ScotsPineSitkaTwoZone: 'Scots pine and Sitka',
    WetValleyBirchAlder: 'Downy birch, common alder and Sitka',
  });
  export const READINGS_UNAVAILABLE = 'Some readings did not arrive — choose Re-read.';
  export const SIMULATED_LIGHT_NOTE = 'This estimate compares shade and openings in the simulator. It is not a field measurement.';
  const REVIEW_STOP_TEXT = Object.freeze({
    ReachedReviewYear: 'The review year was reached.',
    WorkPlanOpen: 'The Work Plan is still open.',
    InvalidTargetYear: 'The selected review year is out of range.',
    StandCannotAdvance: 'The stand has no living trees or regeneration left to grow.',
    CancelledBetweenYears: 'The advance was cancelled between years.',
    AnnualStepRefused: 'The next year could not be completed.',
  });

  export function reviewStopText(code) {
    return Object.hasOwn(REVIEW_STOP_TEXT, code) ? REVIEW_STOP_TEXT[code] : 'The advance stopped.';
  }

  export const EXPLANATIONS = Object.freeze({
    'lenses-tools': Object.freeze({
      title: 'Lenses vs active tools',
      body: 'Lenses change map emphasis, default overlay, and available tools only. Switching lenses turns off the active tool. It never changes the forest or approves or executes work.',
      tag: 'SAFE PRESENTATION',
    }),
    'hegyi-ci': Object.freeze({
      title: 'Crowding score',
      body: 'This score uses the size and distance of living neighbours within 8 m. A higher score means more crowding around the selected tree.',
      tag: 'Simulator reading',
    }),
    'crop-tree': Object.freeze({
      title: 'Retained Crop Tree (C)',
      body: 'A living tree designated for long-term retention (double gold ring + C badge). Retained Crop Trees cannot be queued for felling unless unmarked first.',
      tag: 'CCF MARKING',
    }),
    'work-plan-gate': Object.freeze({
      title: 'Work Plan commitment gate',
      // Repair 2: the stage names follow the scope (Demo 1 Mark → Review → Approve → Execute; Scenario 2+ keeps Quote).
      body: 'Every action follows ' + workPlanCopy(ACTIVE_SCENARIO_SCOPE).stages.join(' → ') + ' → Advance Time. Pending and approved orders change zero ecology until you choose Execute on the approved plan.',
      tag: 'SAFETY GATE',
    }),
    'harvest-floor': Object.freeze({
      title: '€2,500 minimum contractor harvest floor',
      body: 'Commercial contractor felling applies a €2,500 minimum job fee. Small cuts on small woods can net a loss when variable tonnage falls below the floor.',
      tag: 'Game setting',
    }),
    'felling-choices': Object.freeze({
      title: '3-way felling destinations',
      body: 'Each pending Fell stem can be set to Sell & Extract (roadside timber sale), Keep for Own Use (engine-graded retained timber, non-cash), or Leave as Deadwood (fallen habitat log).',
      tag: 'WORK PLAN',
    }),
    'modelled-light': Object.freeze({
      title: 'Simulated light',
      body: SIMULATED_LIGHT_NOTE,
      tag: 'Simulated estimate',
    }),
    'navigator-scope': Object.freeze({
      title: 'Visible racks vs whole-woodland scope',
      body: 'The map shows every rack of the woodland together (or only the focused rack while single-rack focus is on). Rack and Work Plan counts cover the whole woodland; Marked Crop Tree rows list trees in the racks currently shown.',
      tag: 'COUNT SCOPE',
    }),
  });
  // Shortcut guide (the ? card). Keep these rows in step with shortcutAction below, main.js onKeyDown and the stand camera.
  // Locked left-hand key map (owner ruling, 2026-12-10): 1-5 only tick rivals, Shift+number switches lens, H is Habitat Tree
  // (the History drawer has no key), F or G cycles the candidate rings, and no shortcut key approves, executes, advances or skips
  // time. (Enter / Space still press a button the player has deliberately focused with Tab, as on any web page.)
  // Unified Woodland View: Shift + 1 ... N follows the lens bar as the player sees it (the scope's lenses), so the row is
  // written from the scope rather than a fixed five-lens list.
  export function lensShortcutText(scopeId) {
    const ids = visibleLensIds(null, scopeId);
    const keys = ids.length > 1 ? 'Shift + 1 – ' + ids.length : 'Shift + 1';
    return [keys, 'Switch lens by its place in the lens bar: ' +
      ids.map((id, i) => 'Shift + ' + (i + 1) + ' ' + LENSES[id].label).join(', ') + '. Each lens button shows its number.'];
  }
  // Playtest build 2026-12-17 (owner): Stand Inspection is hidden for this build. Its code stays; this one switch hides the
  // Inspect in the stand button, ignores I and the middle click (main.js) and leaves it out of the controls card below.
  export const STAND_INSPECTION_ENABLED = false;

  // Playtest fixes 2026-12-17: the browser's own page zoom (Ctrl+wheel, Ctrl and + - = 0) is blocked so the panels keep their
  // layout. Only the Ctrl/Cmd chords count; a plain wheel or a plain + / - (map zoom) is left alone.
  const PAGE_ZOOM_KEYS = Object.freeze(['+', '=', '-', '_', '0']);
  export function isPageZoomKey(event) {
    return Boolean(event && (event.ctrlKey || event.metaKey) && !event.altKey && PAGE_ZOOM_KEYS.includes(event.key));
  }
  export function isPageZoomWheel(event) {
    return Boolean(event && event.ctrlKey);
  }
  // Quit (playtest repair rounds 2 and 3, F1 and G1). What one Quit click does once its unsaved-work check has settled.
  // 'drop': a newer Quit took over, the check was cancelled (closing the Starting Menu cancels it), or the menu is shut now;
  // both Quit buttons are in the menu, so leaving it abandons the Quit. 'ask': anything uncertain while the menu is still
  // open (no answer, a timeout, a changed woodland, a busy page, or unsaved work on either side). 'quit': only when the
  // server answered for this woodland that nothing is unsaved and the page agrees. Pure.
  export function quitDecision({ superseded, woodlandChanged, busy, menuOpen, serverUnsaved, pageUnsaved }) {
    if (superseded || !menuOpen) return 'drop';
    if (woodlandChanged || busy || serverUnsaved !== false || pageUnsaved === true) return 'ask';
    return 'quit';
  }
  const STAND_INSPECTION_ROWS = Object.freeze(['Middle-click', 'I']);
  function withoutStandInspection(rows) {
    if (STAND_INSPECTION_ENABLED) return rows;
    return rows.filter(([keys]) => !STAND_INSPECTION_ROWS.includes(keys)).map(([keys, text]) => [keys, text
      .replace(', and the same in Stand Inspection', '')
      .replace(' → Stand Inspection', '')]);
  }
  export const SHORTCUTS = Object.freeze(withoutStandInspection([
    ['Left-drag', 'Pan across the woodland floor.'],
    ['Right-click', 'Right-clicking anywhere on the map toggles a mark on the currently selected tree, following what you are choosing: Habitat Tree while Show Habitat Candidates is on (or, with no candidate switch on, in the Habitat lens); otherwise Crop Tree. It never marks the tree under the pointer, so it pairs cleanly with Tab / Shift + Tab: click the map, Tab to a tree, right-click to keep it. C and H always toggle Crop Tree and Habitat Tree directly.'],
    ['Shift+F10', 'In Inspect Cell, open the selected square’s planting and pin actions in Scenario 1.'],
    ['Right-drag', 'Rotate (orbit) the 2.5D Stand Map. A right press that moves more than 6 px is a rotation and never changes a mark.'],
    ['Middle-click', 'Middle-click a tree on the map to open the Stand Inspection on it (a close look at a living tree and its neighbours), or open ground to inspect the selected tree. Middle-click again to close it, like I. Every panel and button keeps working inside it.'],
    ['Mouse wheel', 'Zoom the 2.5D Stand Map in or out.'],
    ['+ / -', 'Zoom the 2.5D Stand Map in (+, also = and the number-pad +) or out (-, also the number-pad -), the same as the + and − zoom buttons.'],
    ['W A S D / Arrows', 'Pan. When the page handles the key and the matching on-screen pad button is enabled, one press steps that pad button once along the fixed map directions (up, left, down, right = west, south, east, north). While the Stand Map has the keys (click the view or keep the pointer over it, with no dialog open and not typing in a box), they instead glide the camera forward, left, back and right.'],
    ['N', 'Pan north (the N pad button; the N S E W pad also pans the 2.5D Stand Map).'],
    ['1 – 5', 'Tick or untick competitor 1–5 of the selected Crop Tree (a number past the last listed competitor does nothing). The number keys never switch lens.'],
    lensShortcutText(ACTIVE_SCENARIO_SCOPE),
    ['Spacebar', 'Add the ticked competitors to the Fell Plan (a Crop Tree must be selected with at least one competitor ticked). Keyboard focus stays on the map, so Tab / Shift + Tab keep cycling.'],
    ['C', 'Toggle Crop Tree on the selected tree. During Try the Fast Rhythm on One Tree, this keeps an existing Crop Tree mark.'],
    ['H', 'Toggle Habitat Tree on the selected tree.'],
    ['Z', 'Undo your last mark: a Crop Tree or Habitat Tree change, a competitor tick, or trees you added to the Fell Plan that are still pending. Approved or executed work and time are never undone.'],
    ['R', 'Reset the camera to the angled whole-stand view.'],
    ['Shift + R', 'Open or close the Work Plan.'],
    ['Q / E', 'Focus the previous / next rack ([ and ] do the same).'],
    ['F', 'Cycle candidate overlays: off → Crop candidates → Habitat candidates → off.'],
    ['G', 'Cycle the candidate rings: off → Crop candidates → Habitat candidates → off.'],
    ['X', 'Toggle crown see-through in the 2.5D Stand Map (display only).'],
    ['I', 'Open the Stand Inspection on the selected living tree to look at its crown and neighbours (+ / - zoom it, arrows walk round it). It keeps your viewing angle. Shift + T switches between hover and ranked tags. Add to Fell plan, the competitor ticks and every other button keep working inside it. I again, Esc or Close returns at once to exactly the view you left.'],
    ['M', 'Toggle single-rack focus vs all racks of the woodland'],
    ['O', 'Overhead looks straight down at the same spot or the tree you’re inspecting. R restores the angled view.'],
    ['Tab / Shift + Tab', 'Step forward or back in the current rack. Tab visits visible unmarked Crop Candidates first, then Habitat Candidates. When none are shown, it visits your marked Crop Trees. F6 moves between panels.'],
    ['F6 / Shift + F6', 'Move keyboard focus between the map, the tutorial card (when one is shown) and the right-hand panel (when it is open): F6 goes forward, Shift + F6 goes back, and hidden panes are skipped. Inside the card or the panel, Tab and Shift + Tab move between its buttons and stay inside it; F6 back to the map (or a click on it) returns Tab to stepping through trees.'],
    ['History', 'Click History (top right) to open or close the Woodland History drawer. It has no keyboard shortcut.'],
    ['Advance Year', 'Time moves only from the Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles buttons (top right); none of them has a keyboard shortcut, and Skip to Review and both Skip cycles buttons ask you to confirm. If one of those buttons has keyboard focus, Enter or Space presses it once (holding the key never repeats it), and focus then returns to the map.'],
    ['?', 'Open this keyboard shortcuts guide. Press Esc or choose Close to dismiss it.'],
    ['Esc', 'Dismiss topmost layer (Dialog → Open menu → Pinned explanation → Stand Inspection → Tutorial highlight → Full legend → History → Tool → Selection). A confirmation dialog opens on Cancel, and Esc cancels it: nothing advances and nothing is discarded.'],
  ]));

  // ---- Locked left-hand key map (pure; main.js onKeyDown is its only caller) ----------------------------------------------
  // Turns one keydown into a page action, or null. It reads only key, code and the modifier flags, so it is unit-tested in
  // plain node. main.js checks every context guard first (typing in a field, an open dialog, the Starting Menu, the
  // Encyclopedia, survey inspection) and only then asks this map, so every key here is inert in those contexts.
  // Shift + 1-5 is matched on event.code: on a US layout Shift+1 gives event.key '!' (then @ # $ %), never '1'. The bare
  // number keys match on code or key, so the number row and the number pad both tick. Ctrl / Meta / Alt chords are never
  // taken (browser zoom, history and tab keys stay the browser's). No action here approves, executes, advances or skips.
  const DIGIT_CODES = Object.freeze(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']);
  // Keyboard pan: key -> the on-screen pad button it presses (the pad is arranged west, south, east, north). W stays a pan
  // key; E is "next rack", not pan-east (it duplicated S / ArrowDown); N stays pan-north.
  export const PAN_KEY_BUTTONS = Object.freeze({
    w: 'pan-west', ArrowUp: 'pan-west',
    a: 'pan-south', ArrowLeft: 'pan-south',
    s: 'pan-east', ArrowDown: 'pan-east',
    d: 'pan-north', ArrowRight: 'pan-north',
    n: 'pan-north',
  });
  // + / - zoom the stand view (main.js presses the zoom pad's own buttons). '=' is the unshifted + key on a US layout; the
  // number pad is matched on code, whatever the keyboard layout sends as its key.
  const ZOOM_IN = Object.freeze({ action: 'zoom', step: 1 });
  const ZOOM_OUT = Object.freeze({ action: 'zoom', step: -1 });
  const LETTER_ACTIONS = Object.freeze({
    c: Object.freeze({ action: 'crop' }),
    h: Object.freeze({ action: 'habitat' }),
    z: Object.freeze({ action: 'undo' }),
    r: Object.freeze({ action: 'resetCamera' }),
    q: Object.freeze({ action: 'rack', delta: -1 }),
    e: Object.freeze({ action: 'rack', delta: 1 }),
    f: Object.freeze({ action: 'rings' }),
    g: Object.freeze({ action: 'rings' }),
    x: Object.freeze({ action: 'seeThrough' }),
    m: Object.freeze({ action: 'singleRack' }),
    o: Object.freeze({ action: 'overhead' }),
    t: Object.freeze({ action: 'overhead' }),
    // Wave 2: I opens the Stand Inspection on the selected Crop Tree (main.js openOrFocusStandInspection).
    i: Object.freeze({ action: 'inspect' }),
    '[': Object.freeze({ action: 'rack', delta: -1 }),
    ']': Object.freeze({ action: 'rack', delta: 1 }),
  });
  // lensIds: the lenses on the lens bar right now, in order (main.js passes visibleLensIds(state.lensLimit)); Shift + n picks
  // the n-th. A number past the last lens gives lensId null, which main.js ignores.
  export function shortcutAction(event, lensIds) {
    if (!event || event.ctrlKey || event.metaKey || event.altKey) return null;
    const key = typeof event.key === 'string' ? event.key : '';
    const code = typeof event.code === 'string' ? event.code : '';
    const digit = DIGIT_CODES.indexOf(code) + 1;
    const lenses = Array.isArray(lensIds) ? lensIds : visibleLensIds(null);
    if (event.shiftKey && digit > 0) return Object.freeze({ action: 'lens', lensId: lenses[digit - 1] || null });
    if (!event.shiftKey && (digit > 0 || /^[1-5]$/.test(key))) return Object.freeze({ action: 'tick', rank: digit > 0 ? digit : Number(key) });
    if (key === ' ' || key === 'Spacebar') return Object.freeze({ action: 'queue' });
    if (key === '+' || key === '=' || code === 'NumpadAdd') return ZOOM_IN;
    if (key === '-' || code === 'NumpadSubtract') return ZOOM_OUT;
    const name = key.length === 1 ? key.toLowerCase() : key;
    if (event.shiftKey && name === 'r') return Object.freeze({ action: 'workplan' });
    if (Object.hasOwn(PAN_KEY_BUTTONS, name)) return Object.freeze({ action: 'pan', buttonId: PAN_KEY_BUTTONS[name], arrow: name.startsWith('Arrow') });
    return Object.hasOwn(LETTER_ACTIONS, name) ? LETTER_ACTIONS[name] : null;
  }

  // F or G: the candidate rings cycle off -> Crop candidates -> Habitat candidates -> off, so only one kind of ring is on at a time.
  // With both switches on, either key moves on from Crop, matching the first list used by Tab.
  export function nextCandidateRings(filter) {
    const f = filter || {};
    if (f.crop) return Object.freeze({ crop: false, habitat: true });
    if (f.habitat) return Object.freeze({ crop: false, habitat: false });
    return Object.freeze({ crop: true, habitat: false });
  }

  // ---- Stage 1 playtest polish (2026-12-11): candidate switches and Tab (pure; main.js is the only caller) ------------------
  // G still cycles through single lists.
  // Wave 4: the Overlays candidate switches are mutually exclusive. Turning one on turns the other off; turning one off
  // leaves the other off.
  export function toggledCandidateFilter(filter, kind) {
    const on = !filter?.[kind];
    return Object.freeze({ crop: false, habitat: false, [kind]: on });
  }
  // Whether a Tab / Shift+Tab press should step through the shown candidates instead of moving focus. Only while a candidate
  // switch is on, the stand is drawn and nothing blocks the page's keys (a dialog, the Stand Inspection, the encyclopedia,
  // the Starting Menu, survey inspection, the History drawer, typing in a field, or a Ctrl / Meta / Alt chord), and only when
  // focus is on the page itself, on the Overlays button or inside the open Overlays card. Focus on the map is left to the
  // existing map rule (candidate-cycling.js shouldHandleTab, which also needs a press on the map), and focus anywhere else
  // keeps normal Tab navigation, so keyboard users are never trapped outside the Overlays card.
  //   context: { candidatesShown, standReady, blocked, focus: 'page' | 'overlays-button' | 'overlays-card' | 'map' | 'other' }
  export function candidateTabTakesFocus(context) {
    const c = context || {};
    if (!c.candidatesShown || !c.standReady || c.blocked) return false;
    return c.focus === 'page' || c.focus === 'overlays-button' || c.focus === 'overlays-card';
  }

  // ---- Playtest controls pass (2026-12-14): context-aware right-click (pure; main.js handleQuickMark is the only caller) ----
  // Which mark a stationary right-click toggles on the selected tree. The candidate switch the player turned on is the most
  // direct statement of what they are choosing, so it decides first; with neither switch on, the Habitat lens means Habitat
  // Tree; otherwise Crop Tree. C and H stay direct toggles and never come through here.
  //   context: { cropCandidatesShown, habitatCandidatesShown, lens }   Returns 'crop' | 'habitat'.
  export function rightClickMarkKind(context) {
    const c = context || {};
    if (c.habitatCandidatesShown) return 'habitat';
    if (c.cropCandidatesShown) return 'crop';
    return c.lens === 'habitat' ? 'habitat' : 'crop';
  }

  // ---- Z: undo the last mark ------------------------------------------------------------------------------------------------
  // Records the player's own marks (Crop Tree and Habitat Tree changes, competitor ticks, trees added to the Fell Plan) after
  // they succeed. An entry belongs to one session and one ecological year: a new or loaded woodland, Advance Year or a skip
  // makes every older entry stale, so undo never reaches back across time.
  export const MARK_UNDO_LIMIT = 20;
  function markUndoStamp() {
    const v = state.view;
    return v && v.source ? String(v.sessionId) + '|' + String(v.source.ecologicalYear) + '|' + String(v.source.annualRevision) : null;
  }
  //   entry: { kind: 'crop' | 'habitat', areaId, treeId, on }   (on: the mark after the change)
  //          { kind: 'tick', areaId, ref, treeId, on }           (ref: the Crop Tree whose rival was ticked)
  //          { kind: 'fell', areaId, treeIds }                   (trees the engine added as pending Fell orders)
  //          { kind: 'crop-over-fell', areaId, treeId, treeIds: [treeId], reason, cropped }
  //                                  ("Remove Fell Mark & Set as Crop Tree": the pending Fell order with this reason was removed;
  //                                   cropped says whether the Crop mark then succeeded; disposition / dispositionLabel /
  //                                   executor: the order's non-default felling disposition and executor, else null)
  export function recordMarkUndo(entry) {
    const stamp = markUndoStamp();
    if (!stamp || !entry) return;
    const kept = (state.markUndo || []).filter((e) => e.stamp === stamp);
    state.markUndo = kept.concat(Object.freeze({ ...entry, stamp })).slice(-MARK_UNDO_LIMIT);
  }
  // Takes the newest entry of this session and year off the list (stale ones are dropped), or null.
  export function popMarkUndo() {
    const stamp = markUndoStamp();
    const kept = (state.markUndo || []).filter((e) => e.stamp === stamp);
    const entry = kept.length > 0 ? kept.pop() : null;
    state.markUndo = kept;
    return entry;
  }
  // What undoing one entry would do, from plain facts main.js reads off the page. Pure.
  //   facts: { approved: the Work Plan is approved, crop: the tree is a Crop Tree now, habitat: it is a Habitat Tree now,
  //            draftHas: the rival is ticked in its Crop Tree's draft now, draftOpen: that Crop Tree is still the rack's
  //            selected reference (its draft can be edited), pendingIds: which of entry.treeIds are still pending Fell orders }
  // Returns { step, ... } or { skip: reason }. A skipped entry is not undone; main.js tries the next older one.
  // Only drafts, designations and PENDING Fell orders are ever reached: an approved plan, approved or executed work and the
  // ecological year are never touched.
  export function markUndoStep(entry, facts) {
    const f = facts || {};
    if (!entry) return { skip: 'none' };
    if (entry.kind === 'tick') {
      if (!f.draftOpen) return { skip: 'draft-gone' };
      if (entry.on && !f.draftHas) return { skip: 'already-unticked' };
      if (!entry.on && f.draftHas) return { skip: 'already-ticked' };
      if (f.approved) return { skip: 'approved' };
      return { step: entry.on ? 'untick' : 'retick', treeId: entry.treeId };
    }
    if (entry.kind === 'crop' || entry.kind === 'habitat') {
      const now = entry.kind === 'crop' ? f.crop : f.habitat;
      if (typeof now !== 'boolean') return { skip: 'tree-not-shown' };
      if (now !== Boolean(entry.on)) return { skip: 'changed-since' };
      return { step: entry.kind, on: !entry.on, treeId: entry.treeId };
    }
    if (entry.kind === 'fell') {
      if (f.approved) return { skip: 'approved' };
      const pending = (Array.isArray(f.pendingIds) ? f.pendingIds : []).filter((id) => (entry.treeIds || []).includes(id));
      if (pending.length === 0) return { skip: 'not-pending' };
      return { step: 'remove-pending', treeIds: pending };
    }
    // One logical mark: undo takes the Crop mark off (when it was set), then puts the pending Fell order back. Skipped whole
    // once the plan is approved, so it never half-undoes and never adds to approved work.
    if (entry.kind === 'crop-over-fell') {
      if (f.approved) return { skip: 'approved' };
      if (typeof f.crop !== 'boolean') return { skip: 'tree-not-shown' };
      if (f.crop !== Boolean(entry.cropped)) return { skip: 'changed-since' };
      if ((Array.isArray(f.pendingIds) ? f.pendingIds : []).includes(entry.treeId)) return { skip: 'already-pending' };
      return { step: 'restore-fell', uncrop: Boolean(entry.cropped), treeId: entry.treeId, reason: entry.reason };
    }
    // Scenario 2: one order taken out of the staged extraction rack (commands.js removePending). Undo puts it back into the
    // rack while the plan is still a draft and the tree has not been kept as a Crop or Habitat Tree since (those marks are
    // undone first, newest first).
    if (entry.kind === 'rack-order-out') {
      if (f.approved) return { skip: 'approved' };
      if (f.rackStaged === false) return { skip: 'rack-gone' };
      if (typeof f.crop !== 'boolean') return { skip: 'tree-not-shown' };
      if (f.crop || f.habitat) return { skip: 'changed-since' };
      if ((Array.isArray(f.pendingIds) ? f.pendingIds : []).includes(entry.treeId)) return { skip: 'already-pending' };
      return { step: 'restore-fell', uncrop: false, treeId: entry.treeId, reason: entry.reason };
    }
    return { skip: 'unknown' };
  }
  export const COMMAND_IDS = ['crop-button', 'add-reference', 'insp-remove', 'approve', 'cancel-approved', 'execute',
    'advance', 'skip-review', 'skip-confirm', 'consent-advance', 'consent-execute', 'prune-add', 'prune-remove',
    'cell-clear-add', 'cell-clear-remove', 'plant-queue', 'spot-queue', 'pj-shelter-add', 'pj-shelter-remove',
    'habitat-button', 'habitat-fell-confirm', 'edit-approved'];
  // Woodland Inspection Part 2: controls that stay visibly disabled while a Year-0 survey that cannot advance time is
  // inspected (the server refuses the same actions with WoodlandInspectionReadOnly; this is only the visible half).
  export const INSPECTION_LOCKED_IDS = ['advance', 'skip-review', 'approve', 'execute', 'cancel-approved',
    'consent-advance', 'consent-execute', 'economy-toggle', 'save-do', 'insp-lock-advance', 'insp-lock-skip', 'insp-lock-approve', 'insp-lock-execute'];
  const LIGHT_STOPS = [[0x7f, 0x3b, 0x4a], [0xda, 0x79, 0x6d], [0xff, 0xd9, 0xbd]];
  const LIGHT_EASE = 0.65;
  const LIGHT_ALPHA_MAX = 0.9;
  export const PLANTING_LIGHT = {
    'sessile-oak': 'Choose Moderate or Bright for sessile oak.',
    beech: 'European beech can grow in Low light and grows faster in Moderate light.',
  };
  export const PLANTING_LIGHT_GUIDE = PLANTING_LIGHT['sessile-oak'] + ' ' + PLANTING_LIGHT.beech + ' ' +
    'Very shaded is poor for both. If every square is Very shaded, you can still try a sheltered beech where there’s room. It may die.';
  const LIGHT_WORDS = [[0.1, 'Very shaded'], [0.35, 'Low'], [0.65, 'Moderate'], [Infinity, 'Bright']];
  export const SLATE = [0x1b, 0x24, 0x30];
  export const STATEMENTS = ['MultiSyntheticStatement', 'MultiNotComparable', 'MultiSiteUnknown', 'MultiEdgeExcluded',
    'MultiNoTransfer', 'MultiSessionOnly'];
  export const CHIPS = [['MultiChipSynthetic', 'MultiSyntheticStatement'], ['MultiChipNotComparable', 'MultiNotComparable'],
    ['MultiChipSiteUnknown', 'MultiSiteUnknown'], ['MultiChipEdgeExcluded', 'MultiEdgeExcluded'],
    ['MultiChipNoTransfer', 'MultiNoTransfer']];
  export const DEFAULT_REASON = 'Owner-selected felling';

  // Readers requested by a render during a command wait for publication of the final frame, including a whole queue.
  let idle = null;
  let releaseIdle;
  export function whenIdle() { return idle; }

  // One page-only walk target in woodland metres. Never part of a save or a desktop message.
  export function setGroundPin({ x, z, rackId, label }) {
    state.groundPin = Object.freeze({ x, z, rackId, ...(label === undefined ? {} : { label }) });
  }
  export function clearGroundPin() { state.groundPin = null; }
  export function readGroundPin() { return state.groundPin; }

  export const state = {
    view: null,
    groundPin: null,
    inspection: null, // server payload of the inspected real-woodland survey (+ selectedTreeId), or null in normal play
    scenes: {},
    labels: null,
    stage4: null,
    ecology: null,
    // The engine calls a rack an area. Keep one focus value for loads, rack navigation and tree picks.
    activeRackId: null,
    get areaId() { return this.activeRackId; },
    set areaId(id) { this.activeRackId = id; },
    selected: {},
    selectedJuvenile: null, // { areaId, juvenileId } when inspecting a planted sapling in Select Tree mode
    drafts: {},
    draftNotice: null,
    overlap: null,
    competition: null,
    competitionTarget: null,
    competitionTag: null,
    competitionRequest: 0,
    get busy() { return idle !== null; },
    set busy(value) {
      if (value && !idle) idle = new Promise(resolve => { releaseIdle = resolve; });
      if (!value && idle) {
        idle = null;
        releaseIdle();
        releaseIdle = null;
      }
    },
    queueRunning: false,
    mapPick: 0,
    cellPick: 0,
    batchResultOpen: false,
    // Repair 1 (F-01): set when an edit returned an approved plan to draft with its orders ({ count }); cleared on Approve.
    planReturnedToDraft: null,
    // Money on: { sessionId } after a Load put a draft plan with Fell orders back on screen. Saves do not keep felling choices,
    // so the Work Plan says so and Approve asks once before approving them all as Sell & Extract (dialogs/saves.js).
    choicesResetByLoad: null,
    // Repair 2 (R1-03): what a running order sequence is doing, for the map status line (null = the planting queue's words).
    queueLabel: null,
    batch: null,
    batchResult: null,
    lock: null,
    lockCount: 0,
    consentWork: false,
    consentSkip: null,
    opener: null,
    lastExecution: null,
    lastWasReplay: false,
    mapMode: 'tree', // 'tree' | 'cell' | 'plant' | 'spot'
    overlay: 'off', // 'off' | 'light' | 'undergrowth' | 'seedlings'
    moistureHidden: false, // Slice 3 Overlays menu: the player hid the Soil Moisture overlay (presentation only)
    cellDetail: null, // server cell detail from POST api/multi/cell, or { areaId, missing: true }
    cellLoading: false,
    plantDraft: null, // provisional local preview { areaId, u, v, xM, zM } (snap OFF, zero engine order)
    plantResult: null, // sequential Plant -> Shelter -> SpotClear queue result + partial disclosure
    spotDraft: null, // provisional local preview { areaId, u, v, xM, zM } (snap OFF, zero engine order)
    spotResult: null,
    saves: [], // GET api/multi/saves rows: slot, label, year, savedUtc, models, status, canLoad, backup state, recoverable
    loadSlot: null, // slot awaiting the player's explicit "replace the current forest" confirmation
    recoverSlot: null, // slot awaiting the player's explicit "restore its backup" confirmation
    // Phase 1 Step 2: bounded view metadata, review preview/skip, on-demand History drawer, and on-demand Structure panel.
    historyTruncated: false,
    payloadBudgetExceeded: false,
    totalRecordedYears: 0,
    reviewPreview: null,
    previewRequest: 0,
    lastSkip: null,
    historyOpen: false,
    // Wave 2: the Stand Inspection (an inspection camera state, display only; main.js keeps it in step). The tutorial reads `open`
    // (checks.js standInspectionOpened); `opens` counts the inspections opened since the page loaded. Never saved.
    standInspection: { open: false, areaId: null, treeId: null, opens: 0 },
    historyLoading: false,
    historyDetailLoading: false,
    historyItems: [],
    historyNextCursor: null,
    historyTotalRecorded: 0,
    historySelectedYear: null,
    historyDetail: null,
    historyError: null,
    historyRequest: 0,
    historyDetailRequest: 0,
    structure: null,
    structureLoading: false,
    structureError: null,
    structureRequest: 0,
    structureRootTag: null,
    // Phase 2B-2a Economy UI state (economyEnabled is explicit server truth; economy is null when Off; zero JS math).
    economyEnabled: false,
    economy: null,
    economyToggleTarget: null,
    historyEconomyDetail: null,
    historyEconomyError: null,
    // CCF-2D-UI-REDESIGN (presentation only; every number comes from the server): the Work Plan basal-area projection and the
    // History chart timeline, each tagged with the session/fence key it was read for so a stale answer is never shown.
    planProjection: null,
    planProjectionKey: null,
    planProjectionRequest: 0,
    planProjectionError: null,
    planProjectionFailedKey: null, // key whose read failed; retried on Re-read or when the plan is reopened (F-005)
    historyMode: 'overview', // 'overview' | 'year'
    historyTimeline: null,
    historyTimelineKey: null,
    historyTimelineRequest: 0,
    historyTimelineLoading: false,
    historyTimelineError: null,
    historyTimelineFailedKey: null, // key whose read failed; retried on Re-read or when History is reopened (F-005)
    // Phase 2A-2 Forest Maker & Multi-Lane UI state (presentation only; all forestry data from Core).
    singleLaneMode: false,
    standOverview: null,
    laneRequest: 0,
    laneReadOwed: false, // a rack read was asked for and no whole frame has been published since (api.js applyCommandDelta)
    woodlandOptions: null,
    hasUnsavedProgress: false,
    recipe: null,
    // Presentation only (playtest fixes lane 2): true while the open woodland is the Scenario 1 tutorial starter (Plant
    // offers Sessile oak and European beech only).
    scenarioOneWoodland: false,
    experimentBadge: null,
    // Map-First Menu & Lenses UI state (strictly presentation/navigation only; zero forestry math).
    lens: 'woodland',
    legendExpanded: false,
    inspectorCollapsed: false, // CCF-2D-FULLSCREEN R5: UI-only « / » state of the slim right-hand inspector
    alertsExpanded: false,
    dismissedAlerts: {},
    manualAlert: null,
    extensionAlerts: [],
    navigatorCursor: { crops: -1, work: -1 },
    // Scots pine & site moisture (Part 2): the inspector's per-tree Core detail (POST api/multi/scots-pine/tree), keyed by
    // the exact root it was read from; presentation cache only (every number comes from Core).
    scotsPineTree: null,
    scotsPineTreeRequest: 0,
    // Downy birch & Common alder (Part 2): the same per-tree Core detail cache (POST api/multi/birch-alder/tree).
    birchAlderTree: null,
    birchAlderTreeRequest: 0,
    // Tutorial (TUT-P1): presentation flags the runner sets and the map renderer reads (the renderer never imports it).
    tutorialRingWhileSelecting: false,
    tutorialHalo: null, // { areaId, treeId } of the focal Crop Tree while its spotlight shows, or null

    // UI & map controls: candidate filters (map halos per rack; Tab steps through them), the engine candidate
    // lists keyed by the root they were read from, the inspector's growth-history cache, the batch-prune quote cache and the 2.5D overhead snap.
    // All presentation state: every list, figure and eligibility comes from the engine.
    // The switches follow the player. Only the active rack supplies rings and Tab targets.
    candidateFilter: { crop: false, habitat: false },
    candidates: null, // { key, crop: [{ areaId, treeId }], habitat: [...] } | { key, refusal } | { pending: key }
    candidateRequest: 0,
    treeHistory: null, // { key, history } | { key, refusal } | { pending: key }
    treeHistoryRequest: 0,
    batchPruneQuote: null, // { key, quote, display } | { key, refusal } | { pending: key }
    batchPruneQuoteRequest: 0,
    quickMark: null, // The open preview request and its result, or the brief staging confirmation.
    // Extend Treatment (extrapolation Part 2): presentation state only. The proposal is the engine's read-only preview
    // (POST api/multi/extend-treatment/preview) for the root it was read from (key); it is shown, highlighted on the 2.5D
    // map and either accepted (one engine command) or dismissed. Nothing here is saved.
    // { open, sourceRackId, pending: key | null, key, preview | null, refusal | null, done: string | null }
    extendTreatment: null,
    extendKept: null, // { sessionId, year, sourceRackId, included }: Extend's choices while another tab is open
    extendTreatmentRequest: 0,
    // Work Plan "Compare with proposed": null while hidden (the default), else { key, proposal | null, message | null, sourceRackId }.
    planCompare: null,
    // The session the Woodland Builder's Scenario 1 Replica card created (its stand is the Scenario 1 starter recipe, so the
    // page names it by session instead of by recipe). A Load or a new woodland is a new session, so this then stops matching.
    scenarioOneReplicaSessionId: null,
    habitatFellPending: null, // { areaId, treeId } while the Habitat Tree Fell confirmation is open
    habitatFellOutcome: null, // { treeId, fellQueued, fellSent?, restored, sessionChanged, fellCode, markCode, refreshFailed, frameCurrent? } after the last Habitat Tree Fell confirmation
    overheadView: false,
    // Screen polish R1 (blank start): false until the player starts a tutorial woodland, creates a new woodland or loads a
    // save. While false the page draws no woodland at all: the server's start-up session is read only for its command
    // fence and labels, never drawn.
    woodlandChosen: false,
    // UI Redesign Slice 2 (presentation only): the lenses a running Scenario 1 chapter shows (null = all five), set by the
    // tutorial runner; and a count of successful New woodland / Load commits, which closes the Starting Menu behind them.
    lensLimit: null,
    sessionResets: 0,
    replacedSessionId: null,
    tutorialViewReset: false,
    // Time-advance safety: the Skip to Review / Skip N cycles request waiting in the skip confirmation dialog, or null.
    skipPending: null, // { kind: 'review' | 'cycles', cycles, startYear, targetYear, years, sessionId }
    // Z (undo the last mark): the player's recent marks this year, newest last (recordMarkUndo / popMarkUndo below).
    markUndo: [],
    // Scenario 2 read-only metadata, species site readouts, creation racks and 2.5 m ground arrays (GET api/multi/scenario-two).
    // Data, in-flight request and failure are each tied to rootKey() so stale revisions never display and failures never loop.
    scenarioTwo: null,
    scenarioTwoDataKey: null,
    scenarioTwoPendingKey: null,
    scenarioTwoFailedKey: null,
    scenarioTwoRequest: 0,
    scenarioTwoError: null,
  };

  // The Core Scots pine / site-moisture section of the ecology DTO (Forest Maker woodlands only), or null.
  export function scotsPineEcology() {
    return state.ecology && state.ecology.scotsPine ? state.ecology.scotsPine : null;
  }
  export function scotsPineTreeKey(areaId, treeId) {
    const v = state.view;
    return v ? [v.sessionId, v.source.annualRevision, v.source.workRevision, v.planStateRevision, areaId, treeId].join('|') : null;
  }

  // The Core Downy birch / Common alder section of the ecology DTO (Forest Maker woodlands only), or null.
  export function birchAlderEcology() {
    return state.ecology && state.ecology.birchAlder ? state.ecology.birchAlder : null;
  }
  export function birchAlderTreeKey(areaId, treeId) {
    const v = state.view;
    return v ? [v.sessionId, v.source.annualRevision, v.source.workRevision, v.planStateRevision, areaId, treeId].join('|') : null;
  }
  export function isNativeBroadleafSpecies(speciesId) {
    return speciesId === 'downy-birch' || speciesId === 'common-alder';
  }

  export function isEconomyEnabled() {
    return state.economyEnabled === true;
  }

  // Whole-woodland area list: for >=3-area stands rendered via C-FENCE lane-filtered reads,
  // state.standOverview holds all lanes while state.view.areas holds only the 1-3 loaded detail lanes.
  export function allAreas() {
    if (state.standOverview && Array.isArray(state.standOverview.areas) && state.standOverview.areas.length > 0) {
      return state.standOverview.areas;
    }
    return state.view && Array.isArray(state.view.areas) ? state.view.areas : [];
  }

  export function overviewArea(areaId) {
    return areaId ? allAreas().find((area) => area.areaId === areaId) || null : null;
  }

  export function isMultiLaneStand() {
    if (allAreas().length >= 3) return true;
    return Boolean(state.view && state.view.source && Array.isArray(state.view.source.areaIds) && state.view.source.areaIds.length >= 3);
  }

  // ---- racks: the single player-facing name for an engine area/lane (CCF-2D-CROWNUI-20261130) --------------------------
  // The engine keeps its own area ids and labels ("Area A", "Lane 3"); the page names every one of them "Rack N", numbered
  // 1..N in the engine's own area order, and uses that one name on the map, dock, tree table, inspector and Work Plan.
  export function rackIndex(areaId) {
    return allAreas().findIndex((area) => area.areaId === areaId);
  }
  export function rackName(areaId) {
    const index = rackIndex(areaId);
    return index >= 0 ? 'Rack ' + (index + 1) : String(areaId);
  }
  export function rackCount() { return allAreas().length; }

  // CCF-2D-FULLSCREEN R6: the ONE display helper for tree names on screen. Engine IDs (e.g. "MA-C-0215") stay in payloads and
  // data-* attributes; the player sees "R3-215" (map, lists, hover tag) or "Rack 3 · Tree 215" (inspector header). The rack
  // number is the page's own rack order (the same one rackName uses); the tree number is the trailing digit group of the ID
  // with leading zeros dropped. A promoted planted sapling ("PL-…") keeps a "P" so it never shares a number with an original
  // tree. Pure string formatting: nothing is computed from the woodland.
  function treeParts(treeId) {
    const id = String(treeId ?? '');
    const areas = allAreas();
    let index = -1, best = 0;
    for (let i = 0; i < areas.length; i++) {
      const prefix = areas[i].areaId + '-';
      if (id.startsWith(prefix) && prefix.length > best) { index = i; best = prefix.length; }
    }
    if (index < 0) {
      const holder = areaOfTree(id);
      index = holder ? rackIndex(holder.areaId) : -1;
    }
    const digits = /(\d+)\D*$/.exec(id);
    const number = digits ? String(Number(digits[1])) : '?';
    return { rack: index >= 0 ? String(index + 1) : '?', tree: (id.startsWith('PL-') ? 'P' : '') + number };
  }
  export function treeLabel(treeId) {
    const p = treeParts(treeId);
    return 'R' + p.rack + '-' + p.tree;
  }
  export function treeTitle(treeId) {
    const p = treeParts(treeId);
    return 'Rack ' + p.rack + ' · Tree ' + p.tree;
  }
  // The exact engine ID for a short label typed by the player ("R3-215" or "r3-215"), or null.
  export function treeIdFromLabel(text) {
    const m = /^\s*R(\d+)-(P?)(\d+)\s*$/i.exec(String(text ?? ''));
    if (!m || !state.view) return null;
    const area = allAreas()[Number(m[1]) - 1];
    if (!area) return null;
    const wanted = (m[2] ? 'P' : '') + String(Number(m[3]));
    const live = state.view.areas.find((a) => a.areaId === area.areaId);
    const hit = live ? live.trees.find((t) => treeParts(t.treeId).tree === wanted) : null;
    return hit ? hit.treeId : null;
  }

  // Server prose (Core labels, woodland titles, refusal messages) still says "area"/"lane"; this presentation-only mapping
  // shows it in rack wording. Exact engine area labels map to their rack names first; "basal area" is a forestry measure,
  // not a place, so it is kept.
  export function rackText(text) {
    if (typeof text !== 'string' || text === '') return text;
    let out = text;
    const areas = allAreas();
    const byLabel = areas.map((area, index) => [area.label, 'Rack ' + (index + 1)])
      .filter(([lbl]) => typeof lbl === 'string' && lbl !== '')
      .sort((a, b) => b[0].length - a[0].length);
    for (const [lbl, name] of byLabel) out = out.split(lbl).join(name);
    // Engine labels of woodlands that are not loaded (e.g. a New Woodland preview): "Area B" -> "Rack 2", "Lane 3" -> "Rack 3".
    out = out.replace(/\bArea ([A-H])\b/g, (m, letter) => 'Rack ' + (letter.charCodeAt(0) - 64))
      .replace(/\bLane (\d+)\b/g, 'Rack $1');
    const kept = [];
    out = out.replace(/\bbasal area\b/gi, (m) => { kept.push(m); return '\u0000'; });
    out = out.replace(/\b(two|2)-area\b/gi, (m, n) => n + '-rack')
      .replace(/\bmulti-(area|lane)\b/gi, 'multi-rack')
      .replace(/\b(Area|Lane)s\b/g, 'Racks').replace(/\b(area|lane)s\b/g, 'racks')
      .replace(/\b(AREA|LANE)S\b/g, 'RACKS').replace(/\b(AREA|LANE)\b/g, 'RACK')
      .replace(/\b(Area|Lane)\b/g, 'Rack').replace(/\b(area|lane)\b/g, 'rack');
    let next = 0;
    return out.replace(/\u0000/g, () => kept[next++]);
  }

  export function maxAdjacentLanes(viewportWidth) {
    const w = typeof viewportWidth === 'number' && viewportWidth > 0
      ? viewportWidth
      : (typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1920);
    // CCF-2D-FULLSCREEN R3: racks now run left to right and stack vertically, so three racks (focused rack + both neighbours)
    // fit on every desktop width; only narrow windows drop to two. Wave 2: the stand view no longer uses this limit
    // (visibleLaneIds shows every rack); main.js still reads it to notice a resize across the 1024 px line.
    return w >= 1024 ? 3 : 2;
  }

  // The racks the stand view draws (and the page reads in detail): every rack of the woodland, in woodland order, or only the
  // focused rack while single-rack focus is on. Wave 2 (2026-12-11, owner): the angled 2.5D view shows all racks together,
  // no longer the focused rack plus its neighbours. The living-tree cap is unchanged: Core refuses any woodland above it
  // (CustomWoodlandStandGenerator.LivingTreeSafetyCap), so all racks together never draw more trees than that. The viewport
  // width is no longer used; the parameter stays so every caller keeps its signature.
  export function visibleLaneIds(areas, activeAreaId, singleLaneMode, viewportWidth) {
    if (!areas || areas.length === 0) return [];
    const active = areas.some((a) => a.areaId === activeAreaId) ? activeAreaId : areas[0].areaId;
    if (areas.length === 1 || singleLaneMode) return [active];
    return areas.map((a) => a.areaId);
  }

  export function currentLens() {
    return LENSES[state.lens] || LENSES.woodland;
  }

  // Drops every local selection, draft, preview, in-flight request token and cached panel state when the server
  // replaces the active session (Save/Load restore or launch-time Money On/Off fresh Year-0 session).
  export function resetSessionUiState() {
    clearGroundPin();
    state.planReturnedToDraft = null;
    state.choicesResetByLoad = null;
    // A successful New woodland or Load replaces the woodland, and the server ends any survey inspection in that same
    // commit, so the page drops its inspection screen too.
    state.inspection = null;
    // Screen polish R1: a successful New woodland (including a tutorial starter woodland) or Load is the player's
    // explicit choice, so the woodland is drawn from now on.
    state.woodlandChosen = true;
    state.sessionResets += 1;
    state.replacedSessionId = state.view?.sessionId;
    // The next view will initialise focus from its first rack, even if it reuses the old rack IDs.
    state.candidateFilter = { crop: false, habitat: false };

    state.activeRackId = null;
    state.selected = {};
    state.selectedJuvenile = null;
    state.drafts = {};
    state.draftNotice = null;
    state.overlap = null;
    state.competition = null;
    state.competitionTarget = null;
    state.competitionTag = null;
    state.competitionRequest += 1;
    state.cellDetail = null;
    state.cellLoading = false;
    state.candidates = null;
    state.treeHistory = null;
    state.batchPruneQuote = null;
    state.quickMark = null;
    state.extendTreatment = null;
    state.extendKept = null;
    state.extendTreatmentRequest += 1;
    state.planCompare = null;
    state.habitatFellPending = null;
    state.habitatFellOutcome = null;
    state.batch = null;
    state.batchResult = null;
    state.batchResultOpen = false;
    state.plantDraft = null;
    state.plantResult = null;
    state.spotDraft = null;
    state.spotResult = null;
    state.consentWork = false;
    state.consentSkip = null;
    state.lastExecution = null;
    state.lastWasReplay = false;
    state.lock = null;
    state.lockCount = 0;
    state.mapPick += 1;
    state.cellPick += 1;
    state.mapMode = 'tree';
    state.overlay = 'off';
    state.moistureHidden = false;
    state.loadSlot = null;
    state.historyTruncated = false;
    state.totalRecordedYears = 0;
    state.reviewPreview = null;
    state.previewRequest += 1;
    state.lastSkip = null;
    state.historyItems = [];
    state.historyNextCursor = null;
    state.historyTotalRecorded = 0;
    state.historySelectedYear = null;
    state.historyDetail = null;
    state.historyError = null;
    state.historyEconomyDetail = null;
    state.historyEconomyError = null;
    state.planProjection = null;
    state.planProjectionKey = null;
    state.planProjectionRequest += 1;
    state.planProjectionError = null;
    state.planProjectionFailedKey = null;
    state.historyMode = 'overview';
    state.historyTimeline = null;
    state.historyTimelineKey = null;
    state.historyTimelineRequest += 1;
    state.historyTimelineLoading = false;
    state.historyTimelineError = null;
    state.historyTimelineFailedKey = null;
    state.historyLoading = false;
    state.historyDetailLoading = false;
    state.historyRequest += 1;
    state.historyDetailRequest += 1;
    state.structure = null;
    state.structureLoading = false;
    state.structureError = null;
    state.structureRootTag = null;
    state.structureRequest += 1;
    state.economyEnabled = false;
    state.economy = null;
    state.economyToggleTarget = null;
    state.singleLaneMode = false;
    state.standOverview = null;
    state.laneRequest += 1;
    state.hasUnsavedProgress = false;
    state.recipe = null;
    state.scenarioOneWoodland = false;
    state.experimentBadge = null;
    state.lens = 'woodland';
    state.legendExpanded = false;
    state.alertsExpanded = false;
    state.dismissedAlerts = {};
    state.manualAlert = null;
    state.extensionAlerts = [];
    state.navigatorCursor = { crops: -1, work: -1 };
    state.scotsPineTree = null;
    state.scotsPineTreeRequest += 1;
    state.birchAlderTree = null;
    state.birchAlderTreeRequest += 1;
    state.skipPending = null;
    state.markUndo = [];
    state.scenarioTwo = null;
    state.scenarioTwoDataKey = null;
    state.scenarioTwoPendingKey = null;
    state.scenarioTwoFailedKey = null;
    state.scenarioTwoRequest += 1;
    state.scenarioTwoError = null;
  }

  export const byId = (id) => document.getElementById(id);

  // ---- lookups in the latest atomic composite payload -----------------------------------------------------------------

  export function areaView(areaId) {
    return state.view && areaId ? state.view.areas.find((area) => area.areaId === areaId) || null : null;
  }
  export function currentArea() { return areaView(state.areaId); }
  export function treeIn(areaId, treeId) {
    const area = areaView(areaId);
    return area && treeId ? area.trees.find((tree) => tree.treeId === treeId) || null : null;
  }
  export function livingIn(areaId, treeId) {
    const tree = treeIn(areaId, treeId);
    return Boolean(tree && tree.isLiving);
  }
  export function areaOfTree(treeId) {
    return state.view ? (state.view.areas.find((area) => area.trees.some((tree) => tree.treeId === treeId)) || null) : null;
  }
  export function sceneOf(areaId) { return (state.scenes && state.scenes[areaId]) || []; }
  export function itemOf(areaId, treeId) { return sceneOf(areaId).find((item) => item.treeId === treeId) || null; }
  // Player-facing name of an engine area: always its rack name ("Rack N").
  export function areaName(areaId) { return rackName(areaId); }
  export function areaShort(areaId) { return rackName(areaId); }
  export function selectedId() { return state.areaId ? state.selected[state.areaId] || null : null; }
  export function ordersIn(orders, areaId) { return orders.filter((order) => order.areaId === areaId); }

  export function speciesOf(treeId) {
    if (state.ecology && state.ecology.speciesByTreeId && state.ecology.speciesByTreeId[treeId]) {
      return state.ecology.speciesByTreeId[treeId];
    }
    return 'sitka-spruce';
  }
  export function speciesLabel(speciesId) { return SPECIES_NAME[speciesId] || speciesId; }

  export function s4Area(areaId) {
    const readout = state.stage4;
    return readout && areaId ? readout.areas.find((area) => area.areaId === areaId) || null : null;
  }
  export function s4Tree(areaId, treeId) {
    const area = s4Area(areaId);
    return area && treeId ? area.trees.find((tree) => tree.treeId === treeId) || null : null;
  }
  export function ecoArea(areaId) {
    const eco = state.ecology;
    return eco && areaId ? eco.areas.find((area) => area.areaId === areaId) || null : null;
  }
  // Engine-authoritative species-aware prune status (prefers ecology.pruneStatusByTreeId, falls back to stage4).
  export function pruneStatusOf(areaId, treeId) {
    if (state.ecology && state.ecology.pruneStatusByTreeId && state.ecology.pruneStatusByTreeId[treeId]) {
      return state.ecology.pruneStatusByTreeId[treeId];
    }
    const s4 = s4Tree(areaId, treeId);
    if (!s4) return null;
    return {
      speciesId: speciesOf(treeId),
      eligible: s4.pruneEligible,
      lifts: s4.pruningLifts,
      maxLifts: s4.maxPruningLifts,
      minIntervalYears: 5,
      nextTargetM: s4.nextPruneTargetM,
      nextEligibleYear: s4.nextPruneEligibleYear,
      refusalCode: s4.pruneRefusalCode,
      refusalReason: s4.pruneRefusalReason,
      planState: s4.prunePlanState,
    };
  }
  // Standing deadwood & gradual decay: the Core read-out, or null when this woodland does not record it (Disabled). The page
  // never turns an absent read-out into a zero: it says the deadwood is not recorded.
  export const DEADWOOD_NOT_RECORDED = 'Not recorded in this woodland';
  export function deadwoodLifecycle() { return state.stage4?.deadwoodLifecycle || null; }
  // The deadwood record (with its Core lifecycle when recorded) of one dead tree, or null.
  export function deadwoodOfTree(areaId, treeId) {
    const area = s4Area(areaId);
    return area && treeId ? area.canopy.fallenDeadwood.find((d) => d.treeId === treeId) || null : null;
  }
  // True while a recorded stem is still deadwood in the woodland (standing or fallen, not yet decayed into the forest floor).
  export function deadwoodIsActive(life) { return Boolean(life) && life.stage !== 'CompleteBreakdown'; }
  export function deadwoodStageIndex(life) {
    const dl = deadwoodLifecycle();
    return dl && life ? dl.activeStages.indexOf(life.stage) : -1;
  }
  export function naturalProcesses() { return state.stage4?.jayWindstorms || null; }
  export function pendingSalvage() { return naturalProcesses()?.pendingSalvage || []; }
  export function approvedSalvage() { return naturalProcesses()?.approvedSalvage || []; }
  export function salvageLabel(choice) {
    return { SellAndExtract: 'Sell and extract', KeepForUse: 'Keep for use' }[choice] || 'Leave as fallen deadwood';
  }

  export function pendingPrunes() { return state.stage4 ? state.stage4.pendingPrunes : []; }
  export function approvedPrunes() { return state.stage4 ? state.stage4.approvedPrunes : []; }
  export function pendingClears() { return state.ecology ? (state.ecology.pendingClear || []) : []; }
  export function approvedClears() { return state.ecology ? (state.ecology.approvedClear || []) : []; }
  export function pendingPlantings() { return state.ecology ? (state.ecology.pendingPlanting || []) : []; }
  export function approvedPlantings() { return state.ecology ? (state.ecology.approvedPlanting || []) : []; }
  export function worldFromMap(area, u, v) {
    return { xM: area.extent.minXM + u, zM: area.extent.minZM + area.extent.sideM - v };
  }
  export function plantedIn(areaId) {
    return state.ecology ? (state.ecology.planted || []).filter((j) => j.areaId === areaId) : [];
  }
  export function juvenileById(juvenileId) {
    return state.ecology && juvenileId ? (state.ecology.planted || []).find((j) => j.juvenileId === juvenileId) || null : null;
  }
  export function currentJuvenile() {
    const sel = state.selectedJuvenile;
    if (!sel || sel.areaId !== state.areaId) return null;
    const j = juvenileById(sel.juvenileId);
    return j && j.areaId === state.areaId ? j : null;
  }
  export function shelterForJuvenile(j) {
    if (!state.ecology || !j) return null;
    const list = (state.ecology.shelters || []).filter((s) => s.juvenileId === j.juvenileId);
    return list.find((s) => s.isEffective) || list[list.length - 1] || null;
  }
  export function shelterStatus(shelter) {
    if (!shelter) return 'None';
    return (shelter.isEffective ? 'Protected until Year ' : 'Expired in Year ') + shelter.expiryYear;
  }
  export function matchingShelterOrder(orders, j) {
    if (!j) return null;
    return orders.find((o) => o.kind === 'Shelter' && o.areaId === j.areaId &&
      Math.abs(o.xm - j.xm) < 1e-4 && Math.abs(o.zm - j.zm) < 1e-4) || null;
  }
  export function isStage4() { return Boolean(state.stage4 && state.stage4.models.adultModelVersion === 1); }
  export function isPhase2() { return Boolean(state.ecology && state.ecology.models && state.ecology.models.species === 1); }
  export function readoutState() { return !state.stage4 ? 'unavailable' : isPhase2() ? 'phase2' : isStage4() ? 'stage4' : 'legacy'; }

  export function compactCellsFor(areaId) {
    if (!state.ecology || !state.view) return new Map();
    const areaIdx = state.view.areas.findIndex((a) => a.areaId === areaId);
    if (areaIdx < 0) return new Map();
    const map = new Map();
    for (const row of state.ecology.cellsCompact) {
      if (row[0] === areaIdx) map.set(row[1] + ':' + row[2], row);
    }
    return map;
  }

  export function lightPaint(index) {
    if (!(index > 0)) return null;
    const t = Math.pow(Math.min(1, index), LIGHT_EASE);
    const segment = t <= 0.5 ? 0 : 1;
    const f = segment === 0 ? t / 0.5 : (t - 0.5) / 0.5;
    const rgb = LIGHT_STOPS[segment].map((low, i) => Math.round(low + (LIGHT_STOPS[segment + 1][i] - low) * f));
    return { colour: '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join(''), opacity: opacityText(LIGHT_ALPHA_MAX * t) };
  }
  export function opacityText(opacity) {
    const decimals = Math.max(4, 2 - Math.floor(Math.log10(opacity)));
    return decimals <= 100 ? opacity.toFixed(decimals) : opacity.toExponential(3);
  }
  export function lightWord(index) {
    const word = LIGHT_WORDS.find(([below]) => index < below)[1];
    return index > 0 ? word : word + ' · no modelled light';
  }
  export function cellName({ areaId, column, row }) {
    return areaName(areaId) + ' · cell (' + column + ', ' + row + ')';
  }
  // Same grid lookup as Phase2Annual.Locator. Spacing checks stay with the engine.
  export function plantingSquareFree(ecology, { areaId, column, row }) {
    const size = ecology.gridCellM;
    const here = tree => tree.areaId === areaId && Math.floor(tree.xm / size) === column && Math.floor(tree.zm / size) === row;
    return ![...(ecology.pendingPlanting || []), ...(ecology.approvedPlanting || [])].some(o => o.kind === 'Plant' && here(o)) &&
      !(ecology.planted || []).some(tree => tree.isActive && here(tree));
  }
  export function groundCell(areaId, column, row) {
    const area = s4Area(areaId);
    return area ? area.ground.find((cell) => cell.column === column && cell.row === row) || null : null;
  }
  export function pct(fraction) { return hooks.fixed(fraction * 100, 0) + '%'; }
  export function pct1(fraction) { return hooks.fixed(fraction * 100, 1) + '%'; }
  export function baseStatusText(item) {
    const template = hooks.label(STATUS_LABEL[item.status]);
    return template ? hooks.fill(template, { y: item.deathYear }) : String(item.status);
  }
  // Habitat Tree mark of one tree (the engine's session-only Habitat set of its area).
  export function isHabitatTree(areaId, treeId) {
    const area = areaView(areaId);
    return Boolean(area && Array.isArray(area.habitatTreeIds) && area.habitatTreeIds.includes(treeId));
  }
  // True while the open woodland is a Scenario 1 Replica (free play on the Scenario 1 starter stand). Presentation only.
  // Two signals, either is enough: the session the builder card just created (pinned by dialogs/woodland.js), or the
  // server's own woodland badge, which keeps the "Scenario 1 Replica" prefix for that session across a page reload and is
  // put back when a replica save is loaded (MultiApi.Saves.cs). So a reload or Save -> Load never turns the replica into
  // the guided "Tutorial woodland".
  export const SCENARIO_ONE_REPLICA_BADGE_PREFIX = 'Scenario 1 Replica · ';
  export function badgeIsScenarioOneReplica(badge) {
    return typeof badge === 'string' && badge.startsWith(SCENARIO_ONE_REPLICA_BADGE_PREFIX);
  }
  // The woodland badge to keep after a reply (api.js publishPayload). The top-level experimentBadge is the host's own name
  // for the live session and keeps the "Scenario 1 Replica · " prefix; only the view / stand / create / load replies send it.
  // ecology.experimentBadge is Core's raw text WITHOUT that prefix and rides on every command reply, so it may only fill the
  // badge for a woodland the page has no badge for yet. Letting it overwrite a known badge of the same session turned a
  // reloaded or loaded Scenario 1 Replica into the "Tutorial woodland" on its first command (Repair 1, REV-01). A badge
  // belongs to one session: it is never carried over to a different woodland. Pure: no state is read or written.
  export function badgeAfterReply(currentBadge, prevSessionId, payload) {
    const hostBadge = payload && payload.experimentBadge ? payload.experimentBadge : null;
    const coreBadge = payload && payload.ecology && payload.ecology.experimentBadge ? payload.ecology.experimentBadge : null;
    if (hostBadge) return hostBadge;
    const sessionChanged = Boolean(payload && payload.view) && payload.view.sessionId !== prevSessionId;
    if (sessionChanged) return coreBadge;
    return currentBadge || coreBadge;
  }
  export function isScenarioOneReplica() {
    const v = state.view;
    if (!v) return false;
    if (state.scenarioOneReplicaSessionId && v.sessionId === state.scenarioOneReplicaSessionId) return true;
    return badgeIsScenarioOneReplica(state.experimentBadge);
  }
  // Key of the committed root a read-only engine reading belongs to (session, revisions and plan revision).
  export function rootKey() {
    const v = state.view;
    return v ? [v.sessionId, v.source.annualRevision, v.source.workRevision, v.planStateRevision].join('|') : null;
  }
  export function statusText(item) { return item.isCrop ? hooks.label('CropRetained') : baseStatusText(item); }

  export function referenceIn(areaId) {
    const id = state.selected[areaId];
    return id && livingIn(areaId, id) ? id : null;
  }
  export function draftOf(areaId) {
    const draft = state.drafts[areaId];
    const reference = referenceIn(areaId);
    return draft && reference && draft.ref === reference ? draft.ids : [];
  }
  export function draftTotal() {
    return allAreas().reduce((sum, area) => sum + draftOf(area.areaId).length, 0);
  }
  export function basalAreaReduction(before, after) {
    if (!Number.isFinite(before) || before <= 0 || !Number.isFinite(after) || after < 0) return null;
    const reduction = (before - after) / before * 100;
    return Number.isFinite(reduction) ? reduction : null;
  }

  export function currentReport() {
    const comp = state.competition;
    if (!comp || state.lock || comp.areaId !== state.areaId) return null;
    return comp.report && comp.report.targetTreeId === referenceIn(state.areaId) ? comp.report : null;
  }

  export function blockedReason(areaId, treeId) {
    const item = itemOf(areaId, treeId);
    if (!item) return 'Not in this rack';
    if (item.isCrop) return 'Retained Crop — not offered for Fell';
    // The engine refuses to fell a retained Habitat Tree; only the inspector's Fell this tree offers it, behind a warning.
    if (isHabitatTree(areaId, treeId)) return 'Retained Habitat Tree — open it to fell';
    switch (item.status) {
      case 'PendingFell': return 'Already pending Fell';
      case 'ApprovedFell': return 'In the approved plan';
      case 'Felled': return 'Felled';
      case 'NaturalDead': return 'Dead';
      default: break;
    }
    const ps = pruneStatusOf(areaId, treeId);
    if (ps && ps.planState) return 'In the Prune plan';
    if (treeId === referenceIn(areaId)) return 'Reference tree';
    return null;
  }

  const SHORT_BLOCKED = {
    'Retained Habitat Tree — open it to fell': 'Retained Habitat',
    'Retained Crop — not offered for Fell': 'Retained Crop', 'Already pending Fell': 'Pending Fell',
    'In the approved plan': 'Approved plan', 'In the Prune plan': 'Prune plan', 'Reference tree': 'Reference', 'Not in this rack': 'Other rack'
  };
  export function shortBlockedReason(why) { return SHORT_BLOCKED[why] || why; }


  // S0c P4 hooks registry
  export const hooks = Object.seal({
    checkWalk: null,
    walkUnavailable: null,
    plantingWalkEnded: null,
    renderWalk: null,
    mapReceipt: null,
    walkView: null, restoreWalkView: null,
    lessonSaved: null, lessonLoaded: null, checkpointLoaded: null, resetWalk: null,
    treeReading: null,
    keepsThenNow: null, showThenNow: null,
    allowLessonTime: null, lessonTimeOptions: null, allowFollowUpCrop: null, followUpExtensionHint: null,

    askRackChoice: null, // commands.js askRackChoice, for panels/work-plan.js (Extend Treatment accept)
    afterInspectionExit: null, // UI Redesign Slice 3: main.js returns to the Starting Menu after a survey opened from it
    clearCompetition: null,
    competitionTag: null,
    expandInspector: null, // CCF-2D-FULLSCREEN R5: main.js opens a collapsed inspector when a pane is shown
    experimentBadgeText: null,
    fill: null,
    fixed: null,
    // Time-advance safety: main.js moves keyboard focus to the stand map after a click on Advance Year / Skip and after every
    // completed time step, so a following Spacebar or Enter can never press a time button again.
    focusTutorialExample: null,
    focusProposal: null, // main.js: show a tree Extend Treatment suggests on the map; resolves true once it is there
    focusMapAfterTimeStep: null,
    label: null,
    loadHistoryIndex: null,
    onBuilderUnlockChanged: null, // Demo 1: tutorial/runner.js tells main.js the Woodland Builder unlock was just stored
    cancelPendingReplay: null, // Cancel the starter request without pausing or clearing a lesson.
    exitGuidedTutorial: null, // tutorial/runner.js: pauses a running Scenario 1 stage (a Woodland Builder stand replaces it)
    openStartMenu: null, // UI Redesign Slice 2: tutorial/runner.js opens the Starting Menu (main.js) from Learn's "Open the Starting Menu"
    reconcileDrafts: null,
    refreshCompetition: null,
    cancelChooseTreeCoalesce: null,
    renderTreeDetailsOnly: null,
    renderLateData: null, // main.js: draws only what shows one kind of late reply (LATE_DATA there); use drawLateData below
    flushDirtyPane: null,
    flushTutorialPanels: null,
    refreshReviewPreview: null,
    refreshStructure: null,
    renderAll: null,
    renderPruneGate: null,
    renderSkipSummary: null,
    reread: null,
    syncTutorialDock: null, // INTRO-LAUNCH-FIX-20261204: tutorial/runner.js shows its start-up waiting card before the first read
    toggleDraft: null,
    walkActive: null, // walk.js: true while a 3D walk is starting, opening or open (main.js keeps the loading screen up)
    tutorialControl: null, // successful map or panel action, shared by pointer and keyboard
    walkFinished: null, // tutorial/runner.js: walk.js reports every finished walk (the walk step opens Rack 1's second half)
    showLoadingScreen: null, // main.js: walk.js raises the page's one loading screen for a 3D walk
    rack1HalfCandidatesLeft: null, // main.js: unmarked candidates left in the tutorial's guided half of Rack 1, or null
    workTotals: null,
  });

  // Draws a read-only reply that arrived after its action was drawn. Only the parts that show it are redrawn, so an action
  // keeps its single renderAll however slow the reply is.
  export function drawLateData(kind) {
    if (hooks.renderLateData) hooks.renderLateData(kind);
    else hooks.renderAll?.();
  }

  // ---- Colour theme (mist-ink default, ink, dark-graphite, spruce-forest). Lives in store.js because the module-graph gate
  // forbids a new module and an inline bootstrap script. Every browser access is guarded: plain-node test harnesses import
  // this file with a partial or missing DOM, and localStorage can throw in private mode. multi.html also carries
  // data-theme="mist-ink" on <html>, so the default is already right at first paint, before this module runs.
  export const THEME_STORAGE_KEY = 'ccf-theme';
  export const DEFAULT_THEME = 'mist-ink';
  export const THEMES = Object.freeze(['mist-ink', 'ink', 'dark-graphite', 'spruce-forest']);
  export function readStoredTheme() {
    try {
      const id = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
      return THEMES.includes(id) ? id : DEFAULT_THEME;
    } catch { return DEFAULT_THEME; }
  }
  export function applyTheme(id) {
    const theme = THEMES.includes(id) ? id : DEFAULT_THEME;
    if (typeof document !== 'undefined' && document.documentElement?.dataset) document.documentElement.dataset.theme = theme;
    return theme;
  }
  export function saveTheme(id) {
    const theme = applyTheme(id);
    try { globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme); } catch { /* storage blocked: theme still applied for this session */ }
    return theme;
  }
  export function initThemeControl() {
    const theme = applyTheme(readStoredTheme());
    const select = typeof document !== 'undefined' ? document.getElementById?.('theme-select') : null;
    if (select && typeof select.addEventListener === 'function') {
      select.value = theme;
      select.addEventListener('change', () => { select.value = saveTheme(select.value); });
    }
    return theme;
  }
  initThemeControl();

  // ---- Display settings: stand view brightness and Stand Inspection contrast (Settings & Controls) ------------------------
  // Two saved sliders, kept next to the theme for the same reasons (one key each, every storage access guarded, plain-node
  // test harnesses import this file without a DOM). Presentation only: neither changes the woodland or any engine reading.
  // A stored value that is not a number in range (edited by hand, an older build, private mode) falls back to the default.
  //   Brightness: a CSS brightness() factor on the stand view canvas only (multi.css .view25d-canvas), so the tutorial card,
  //   the panels and their text are never washed out. 1 = as drawn.
  //   Stand Inspection contrast: how strongly the see-through background trees fade while a Crop Tree is inspected (map/view25d/
  //   turntable.js ghostOpacityOffsetOf turns the percentage into opacity points; 50 % is the look before this setting, the
  //   default 60 % is 10 points lower: middle 0.15, outline 0.78).
  export const BRIGHTNESS_STORAGE_KEY = 'ccf-view-brightness';
  export const BRIGHTNESS = Object.freeze({ min: 0.75, max: 1.45, step: 0.05, defaultValue: 1 });
  // The brightness percentages multi.css has a rule for (:root[data-view-brightness="NN"]; 100 = as drawn, no rule needed).
  // Keep this list and those rules together. applyBrightness only ever writes one of these values (the nearest), so a
  // change to BRIGHTNESS above can never produce an attribute with no matching rule (Repair 1, F-06).
  export const BRIGHTNESS_CSS_PERCENTS = Object.freeze([75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145]);
  export function brightnessCssPercent(value) {
    const wanted = Math.round(Number(value) * 100);
    if (!Number.isFinite(wanted)) return 100;
    return BRIGHTNESS_CSS_PERCENTS.reduce((best, p) => (Math.abs(p - wanted) < Math.abs(best - wanted) ? p : best), 100);
  }
  export const INSPECT_CONTRAST_STORAGE_KEY = 'ccf-inspect-contrast';
  export const INSPECT_CONTRAST = Object.freeze({ min: 0, max: 100, step: 5, defaultValue: 60 });

  // A finite number inside the setting's range, rounded to its step; anything else gives the default.
  export function validSetting(range, value) {
    const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof number !== 'number' || !Number.isFinite(number) || number < range.min || number > range.max) return range.defaultValue;
    const steps = Math.round((number - range.min) / range.step);
    return Number(Math.min(range.max, range.min + steps * range.step).toFixed(2));
  }
  export function readStoredSetting(key, range) {
    try { return validSetting(range, globalThis.localStorage?.getItem(key) ?? null); } catch { return range.defaultValue; }
  }
  export function saveSetting(key, range, value) {
    const valid = validSetting(range, value);
    try { globalThis.localStorage?.setItem(key, String(valid)); } catch { /* storage blocked: the value still applies for this session */ }
    return valid;
  }
  export function brightnessText(value) { return Math.round(value * 100) + '%'; }
  export function inspectContrastText(value) { return Math.round(value) + '%'; }
  // The live values for this page (main.js reads inspectContrast when a Stand Inspection opens).
  export const displaySettings = {
    brightness: readStoredSetting(BRIGHTNESS_STORAGE_KEY, BRIGHTNESS),
    inspectContrast: readStoredSetting(INSPECT_CONTRAST_STORAGE_KEY, INSPECT_CONTRAST),
  };
  // Brightness is applied the way the colour theme is: one data attribute on <html> (data-view-brightness="110" for 1.10),
  // which multi.css turns into a brightness() filter on the stand view canvas. No inline style and no CSSOM write, so the
  // page CSP (style-src 'self') stays clean.
  export function applyBrightness(value) {
    const valid = validSetting(BRIGHTNESS, value);
    displaySettings.brightness = valid;
    if (typeof document !== 'undefined' && document.documentElement?.dataset) document.documentElement.dataset.viewBrightness = String(brightnessCssPercent(valid));
    return valid;
  }
  applyBrightness(displaySettings.brightness);

  // ---- 3D walk preference: auto-switch the spray canister to Fell after a Crop Tree mark (Settings & Controls) ---------------
  // One saved switch, default ON. The page sends it with every 3D walk it registers (walk.js, bridge member
  // preferences.autoSwitchToFellAfterCropMark), so the 3D view can read it; nothing in the 2D page changes with it. Stored as
  // 'on' or 'off'; anything else (a hand edit, an older build) or blocked storage gives the default.
  export const AUTO_FELL_STORAGE_KEY = 'ccf-auto-fell-after-crop';
  export const AUTO_FELL_DEFAULT = true;
  function settingsStorage(storage) {
    try { return storage === undefined ? globalThis.localStorage || null : storage; } catch { return null; }
  }
  export function readAutoSwitchToFell(storage) {
    try {
      const value = settingsStorage(storage)?.getItem(AUTO_FELL_STORAGE_KEY) ?? null;
      return value === 'on' ? true : value === 'off' ? false : AUTO_FELL_DEFAULT;
    } catch { return AUTO_FELL_DEFAULT; }
  }
  export function saveAutoSwitchToFell(value, storage) {
    const on = value === true;
    try { settingsStorage(storage)?.setItem(AUTO_FELL_STORAGE_KEY, on ? 'on' : 'off'); } catch { /* storage blocked: applies this session only */ }
    return on;
  }

  // ---- Demo 1 Woodland Builder: unlock and pure form helpers (packet multi-2d-demo1-builder-unified-woodland-v1) ---------
  // Everything below is presentation: the page posts the chosen values and Core answers with the area, tree count, racks and
  // RectangularSurroundAnchors. No forestry, geometry or bounds are computed here (D-020); the helpers only move the
  // player's inputs and Core's answers between the form, the request and the plan drawing. Plain node can test them.

  // Permanent unlock: written once when Scenario 1 is finished, then read on every visit. Browser storage only (never a save).
  export const DEMO1_UNLOCK_STORAGE_KEY = 'ccf.multi.demo1.builder-unlock.v1';
  const DEMO1_UNLOCK_VALUE = 'scenario-1-complete';
  export function readBuilderUnlocked(storage) {
    try { return Boolean(storage) && storage.getItem(DEMO1_UNLOCK_STORAGE_KEY) === DEMO1_UNLOCK_VALUE; } catch { return false; }
  }
  // Returns true when the unlock is stored (blocked storage: false, and the builder simply stays as it was).
  export function recordBuilderUnlock(storage) {
    try { if (storage) storage.setItem(DEMO1_UNLOCK_STORAGE_KEY, DEMO1_UNLOCK_VALUE); } catch { return false; }
    return readBuilderUnlocked(storage);
  }
  // testingUnlock defaults to DEMO1_BUILDER_TESTING_UNLOCK (top of this file); tests pass true and false explicitly.
  export function builderUnlockState(storage, testingUnlock = DEMO1_BUILDER_TESTING_UNLOCK) {
    const earned = readBuilderUnlocked(storage);
    return Object.freeze({ unlocked: testingUnlock === true || earned, earned, testing: testingUnlock === true && !earned });
  }
  // Session-only tester unlock via URL query parameter (?unlock=builder or ?unlock=1). Pure read of window.location.search:
  // never writes to browser storage, so removing the query parameter immediately restores the normal locked first-launch state.
  export function hasSessionBuilderUnlockParam(search) {
    if (typeof search !== 'string' || !search) return false;
    const raw = search.startsWith('?') ? search : '?' + search;
    let params;
    try { params = new URLSearchParams(raw); } catch { return false; }
    for (const val of params.getAll('unlock')) {
      const norm = String(val).trim().toLowerCase();
      if (norm === 'builder' || norm === '1') return true;
    }
    return false;
  }

  export const DEMO1_SPECIES_IDS = Object.freeze(['sitka-spruce', 'sessile-oak', 'beech']);
  // Three sliders that always total 100: the moved slider takes its new value and the other two share what is left in their
  // current proportion (evenly when both are at 0). Whole percentages only.
  export function balanceMix(mix, changedId, value) {
    const ids = DEMO1_SPECIES_IDS;
    if (!ids.includes(changedId)) return Object.freeze({ ...mix });
    const v = Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
    const [a, b] = ids.filter((id) => id !== changedId);
    const rest = 100 - v;
    const ca = Math.max(0, Number(mix && mix[a]) || 0), cb = Math.max(0, Number(mix && mix[b]) || 0);
    const na = ca + cb > 0 ? Math.round((rest * ca) / (ca + cb)) : Math.ceil(rest / 2);
    return Object.freeze({ [changedId]: v, [a]: na, [b]: rest - na });
  }
  export function mixFromPreset(values) {
    const oak = Number(values && values.oakPercent) || 0, beech = Number(values && values.beechPercent) || 0;
    return Object.freeze({ 'sitka-spruce': 100 - oak - beech, 'sessile-oak': oak, beech });
  }
  // The POST body for preview and create. Sitka's share is what is left after oak and beech (Core's own convention).
  export function demo1Request(form) {
    const f = form || {};
    return Object.freeze({
      widthM: Math.round(Number(f.widthM)), lengthM: Math.round(Number(f.lengthM)), rackCount: Math.round(Number(f.rackCount)),
      oakPercent: Math.round(Number(f.mix && f.mix['sessile-oak']) || 0), beechPercent: Math.round(Number(f.mix && f.mix.beech) || 0),
      matureEdge: f.matureEdge === true, seed: Math.round(Number(f.seed)),
      // Ground shape: only a non-default choice is sent, so a Flat request is exactly as before.
      ...(typeof f.terrain === 'string' && f.terrain ? { terrain: f.terrain } : {}),
    });
  }
  export function demo1FormFromPreset(preset) {
    const v = preset && preset.values ? preset.values : {};
    return { presetId: preset ? preset.presetId : null, widthM: v.widthM, lengthM: v.lengthM, rackCount: v.rackCount,
      mix: mixFromPreset(v), matureEdge: v.matureEdge === true, seed: v.seed };
  }
  const gb = (n) => Number(n).toLocaleString('en-GB');
  // Create Woodland state from Core's preview flags (never from a count worked out here).
  export function demo1CreateState(preview, opts = {}) {
    if (opts.busy) return Object.freeze({ disabled: true, tone: 'busy', message: 'Reading the woodland from the simulator…' });
    if (opts.refusal) return Object.freeze({ disabled: true, tone: 'refused', message: String(opts.refusal.message || opts.refusal) });
    if (!preview) return Object.freeze({ disabled: true, tone: 'waiting', message: '' });
    if (preview.overCap) return Object.freeze({ disabled: true, tone: 'over',
      message: 'This layout would hold about ' + gb(preview.livingTrees) + ' trees, above the ' + gb(preview.livingTreeCap) +
        '-tree limit. Make the woodland a little smaller to create it.' });
    if (preview.nearCap) return Object.freeze({ disabled: false, tone: 'near',
      message: gb(preview.livingTrees) + ' trees is a large woodland. It will still work, but the map may feel slower. The limit is ' +
        gb(preview.livingTreeCap) + ' trees.' });
    return Object.freeze({ disabled: false, tone: 'ok', message: '' });
  }
  export function demo1Summary(preview) {
    if (!preview) return '';
    return preview.widthM + ' × ' + preview.lengthM + ' m · ' + Number(preview.areaHa).toFixed(2) + ' ha · ' + preview.rackCount +
      ' racks · ' + gb(preview.livingTrees) + ' trees · Age ' + preview.startAgeYears;
  }
  // Unsaved-work guard: a calm inline choice instead of replacing the player's woodland straight away.
  export function demo1NeedsUnsavedChoice(current) {
    return Boolean(current && current.hasUnsavedProgress);
  }
  export const DEMO1_UNSAVED_CHOICES = Object.freeze([
    Object.freeze({ id: 'save-then-create', label: 'Save, Then Create' }),
    Object.freeze({ id: 'replace', label: 'Replace Without Saving' }),
    Object.freeze({ id: 'keep', label: 'Keep Working' }),
  ]);

  // Bird's-eye plan of Core's preview, as plain drawing data (main page renders it as SVG). Core coordinates are flat local
  // metres, X east and Y north from the south-west corner; the plan puts north at the top (svg y = length - Y), so the
  // south gateway and its entrance path sit at the bottom. Racks come from Core's rack polygons; the hedgerow follows Core's
  // setback outline with a gap exactly at Core's gateway; the entrance path continues the gateway's rack line outward.
  export function demo1PlanModel(preview) {
    if (!preview || !(preview.widthM > 0) || !(preview.lengthM > 0)) return null;
    const W = preview.widthM, L = preview.lengthM, big = Math.max(W, L);
    const y = (northM) => L - northM;
    const r2 = (n) => Math.round(n * 100) / 100;
    const pt = (p) => r2(p.x) + ',' + r2(y(p.y));
    const a = preview.surroundAnchors || null;
    const padX = big * 0.16, padTop = big * 0.12, padBottom = big * 0.26;
    const racks = (preview.racks || []).map((rack) => {
      const poly = (rack.polygon || []).map((p) => ({ x: p.xm, y: p.zm }));
      const xs = poly.map((p) => p.x);
      const ends = a ? a.rackEnds.find((e) => e.rackIndex === rack.rackIndex) : null;
      const cx = ends ? ends.south.x : (Math.min(...xs) + Math.max(...xs)) / 2;
      return { index: rack.rackIndex, number: rack.rackIndex + 1, points: poly.map(pt).join(' '),
        labelX: r2(cx), labelY: r2(big * 0.07), centreLine: { x1: r2(cx), y1: r2(y(0)), x2: r2(cx), y2: r2(y(L)) },
        entrance: Boolean(a && a.gateway.rackIndex === rack.rackIndex) };
    });
    let hedge = null, gateway = null, path = null, setback = null;
    if (a) {
      const s = a.setbackM, g = a.gateway, half = g.widthM / 2;
      setback = a.hedgerowSetbackOutline.map(pt).join(' ');
      const o = a.hedgerowSetbackOutline; // counter-clockwise from the south-west corner
      hedge = [{ x: g.centre.x + half, y: o[0].y }, o[1], o[2], o[3], o[0], { x: g.centre.x - half, y: o[0].y }].map(pt).join(' ');
      gateway = { rackIndex: g.rackIndex, number: g.rackIndex + 1, x1: r2(g.centre.x - half), x2: r2(g.centre.x + half), y: r2(y(-s)), widthM: g.widthM };
      path = { x: r2(g.centre.x - half), y: r2(y(0)), width: r2(g.widthM), height: r2(padBottom * 0.72) };
    } else {
      // No Core anchors (Core refused every gateway width for this layout): the hedge is still drawn right round the plot, a
      // small presentation gap outside the boundary, just without a gateway or entrance path. The note says why.
      const s = big * 0.025;
      hedge = [{ x: -s, y: -s }, { x: W + s, y: -s }, { x: W + s, y: L + s }, { x: -s, y: L + s }, { x: -s, y: -s }].map(pt).join(' ');
    }
    return Object.freeze({
      viewBox: [-padX, -padTop, W + 2 * padX, L + padTop + padBottom].map(r2).join(' '),
      fontSize: r2(big / 20),
      outer: { x: 0, y: 0, width: W, height: L },
      setback, hedge, gateway, path, racks,
      dims: { width: { x: r2(W / 2), y: r2(-padTop * 0.35), text: W + ' m' }, length: { x: r2(W + padX * 0.55), y: r2(L / 2), text: L + ' m' } },
      anchored: Boolean(a),
    });
  }

  // ---- Demo 1 preview freshness (Repair 1, finding 3) -----------------------------------------------------------------------
  // Create Woodland must only ever act on the preview Core gave for the values on screen right now. Any input change bumps the
  // sequence and drops the current preview AT ONCE (Create disabled, summary cleared); only the reply to the latest sequence is
  // accepted; and Create posts exactly the request that preview answered, or nothing if the form has moved on since.
  export function demo1PreviewTracker() {
    return { seq: 0, pending: false, preview: null, previewedRequest: null, refusal: null, lastPlan: null };
  }
  export function demo1MarkChanged(tracker) {
    tracker.seq += 1;
    tracker.pending = true;
    tracker.preview = null;
    tracker.previewedRequest = null;
    tracker.refusal = null;
    return tracker.seq;
  }
  // A value the page can already see is out of bounds (from Core's options): no request; the player's copy is shown instead.
  export function demo1MarkInvalid(tracker, refusal) {
    tracker.seq += 1;
    tracker.pending = false;
    tracker.preview = null;
    tracker.previewedRequest = null;
    tracker.refusal = refusal;
    return tracker.seq;
  }
  // Returns false (and changes nothing) for a reply to an older sequence.
  export function demo1AcceptPreview(tracker, seq, request, preview, refusal) {
    if (seq !== tracker.seq) return false;
    tracker.pending = false;
    tracker.preview = preview || null;
    tracker.previewedRequest = preview ? Object.freeze({ ...request }) : null;
    tracker.refusal = preview ? null : (refusal || { message: 'The preview could not be read. Try again.' });
    if (preview) tracker.lastPlan = preview;
    return true;
  }
  // The exact request Create may post, or null (still updating, refused, over the cap, or the form no longer matches).
  export function demo1SubmittableRequest(tracker, form) {
    if (!tracker || tracker.pending || !tracker.preview || tracker.preview.overCap || !tracker.previewedRequest) return null;
    return JSON.stringify(demo1Request(form)) === JSON.stringify(tracker.previewedRequest) ? tracker.previewedRequest : null;
  }

  // ---- Demo 1 number boxes (Repair 2, N4) ---------------------------------------------------------------------------------
  // While typing, an empty or partial entry is left exactly as typed (Create waits, the range hint shows). On change (blur or
  // Enter) the box settles: empty or unreadable returns to the last good value, otherwise it is rounded into Core's bounds.
  export function demo1ParseEntry(raw) {
    const text = String(raw === undefined || raw === null ? '' : raw).trim();
    return text === '' ? NaN : Number(text);
  }
  export function demo1NormaliseEntry(raw, min, max, fallback) {
    const value = demo1ParseEntry(raw);
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, Math.round(value)));
  }

  // ---- Demo 1 player copy for out-of-range values and Core refusals (Repair 1, finding 6) ----------------------------------
  // Bounds come from Core's options (api/multi/woodland/options demo1); the page only compares the typed value with them.
  export function demo1ValidateForm(form, options) {
    const o = options || {};
    const f = form || {};
    const whole = (v) => Number.isInteger(Number(v)) && String(v).trim() !== '';
    const inRange = (v, lo, hi) => whole(v) && Number(v) >= lo && Number(v) <= hi;
    if (!inRange(f.widthM, o.minSideM, o.maxSideM)) return { code: 'Demo1Width', message: 'Width must be a whole number of metres between ' + o.minSideM + ' and ' + o.maxSideM + '.' };
    if (!inRange(f.lengthM, o.minSideM, o.maxSideM)) return { code: 'Demo1Length', message: 'Length must be a whole number of metres between ' + o.minSideM + ' and ' + o.maxSideM + '.' };
    if (!inRange(f.rackCount, o.minRackCount, o.maxRackCount)) return { code: 'Demo1Racks', message: 'Racks must be between ' + o.minRackCount + ' and ' + o.maxRackCount + '.' };
    if (!inRange(f.seed, o.minSeed, o.maxSeed)) return { code: 'Demo1Seed', message: 'The seed must be a whole number from ' + o.minSeed + ' to ' + Number(o.maxSeed).toLocaleString('en-GB') + '.' };
    return null;
  }
  const DEMO1_REFUSAL_COPY = Object.freeze({
    ForestMakerWidthOutOfRange: (o) => 'Width must be between ' + o.minSideM + ' and ' + o.maxSideM + ' m.',
    ForestMakerLengthOutOfRange: (o) => 'Length must be between ' + o.minSideM + ' and ' + o.maxSideM + ' m.',
    ForestMakerLaneCountOutOfRange: (o) => 'Racks must be between ' + o.minRackCount + ' and ' + o.maxRackCount + '.',
    ForestMakerSeedOutOfRange: (o) => 'The seed must be a whole number from ' + o.minSeed + ' to ' + Number(o.maxSeed).toLocaleString('en-GB') + '.',
    ForestMakerSpeciesMixInvalid: () => 'The three species must add up to 100%.',
    ForestMakerLaneGridAlignment: () => 'That width cannot be split into that many equal racks. Try another width or number of racks.',
    ForestMakerLaneEmpty: () => 'One of the racks would hold no trees. Try fewer racks or a wider woodland.',
    Demo1BuilderIncomplete: () => 'Fill in the width, length, number of racks and seed.',
  });
  // Player copy for a Core refusal: a known code gets plain words; anything else keeps Core's message with "lane" wording
  // turned into "rack" (the player-facing name for the extraction corridors).
  export function demo1RefusalText(notice, options) {
    const n = notice || {};
    if (n.code && Object.hasOwn(DEMO1_REFUSAL_COPY, n.code)) return DEMO1_REFUSAL_COPY[n.code](options || {});
    return String(n.message || 'The simulator could not build that woodland.')
      .replace(/laneCount/g, 'racks').replace(/\blanes\b/gi, 'racks').replace(/\blane\b/gi, 'rack');
  }
