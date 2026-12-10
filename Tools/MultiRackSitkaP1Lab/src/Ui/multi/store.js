// S0c provenance: store.js [L0] — section(s) 0, 2 from multi.js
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
  export const PANES = ['tree', 'navigator', 'plan', 'trees', 'history', 'details', 'learn'];
  export const PANE_NAMES = { tree: 'Tree', navigator: 'Navigator', plan: 'Work Plan', trees: 'Trees', history: 'Results', details: 'Details', learn: 'Learn' };
  export const LENS_IDS = ['woodland', 'trees', 'regeneration', 'harvesting', 'habitat'];
  export const LENSES = Object.freeze({
    woodland: Object.freeze({
      id: 'woodland',
      key: '1',
      icon: '◈',
      label: 'Woodland',
      shortDesc: 'Overview · canopy, living stems & rack orientation',
      defaultOverlay: 'off',
      tools: ['tree', 'cell'],
      legendKeys: ['sitka', 'oak', 'beech', 'pine', 'birch', 'alder', 'moisture-zones', 'crop', 'pending', 'approved', 'boundary'],
      extensionSlots: [],
    }),
    trees: Object.freeze({
      id: 'trees',
      key: '2',
      icon: '◎',
      label: 'Trees',
      shortDesc: 'Dimensions, competition, crop-tree marking, pruning & timber quality',
      defaultOverlay: 'off',
      tools: ['tree', 'cell'],
      legendKeys: ['sitka', 'oak', 'beech', 'pine', 'birch', 'alder', 'selected', 'crop', 'reference', 'prune', 'pending', 'approved'],
      extensionSlots: [
        { id: 'scots-pine-profile', feature: 'Scots Pine & Soil Moisture', label: 'Scots pine crown, growth & pruning eligibility' },
        { id: 'birch-alder-profiles', feature: 'Downy Birch & Common Alder', label: 'Downy birch & common alder crown/stem traits' },
        { id: 'real-woodland-measurements', feature: 'Real-World Woodland Inspection', label: 'Year-0 measured survey stem provenance' },
      ],
    }),
    regeneration: Object.freeze({
      id: 'regeneration',
      key: '3',
      icon: '❖',
      label: 'Regeneration',
      shortDesc: 'Light, soil moisture, seedlings, planting, shelters & undergrowth',
      defaultOverlay: 'light',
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
      key: '4',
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
      key: '5',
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
      body: 'Lenses change map emphasis, default overlay, and available tools only. Switching a lens never changes the forest, never approves or executes work, and always returns to safe Select Tree inspection.',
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
      body: 'Every action follows Mark → Quote → Approve → Execute → Advance Time. Pending and approved orders change zero ecology until Execute is explicitly confirmed.',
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
      body: 'The map shows the focused rack and its neighbouring racks in detail for fast display. Rack and Work Plan counts cover the whole woodland; Marked Crop Tree rows list trees in the racks currently shown.',
      tag: 'COUNT SCOPE',
    }),
  });
  // Shortcut guide (the ? card). Keep these rows in step with shortcutAction below, main.js onKeyDown and the stand camera.
  // Locked left-hand key map (owner ruling, 2026-12-10): 1-5 only tick rivals, Shift+1-5 switch lens, H is Habitat Tree (the
  // History drawer has no key), G cycles the candidate rings, and no shortcut key approves, executes, advances or skips time.
  // (Enter / Space still press a button the player has deliberately focused with Tab, as on any web page.)
  export const SHORTCUTS = Object.freeze([
    ['Left-drag', 'Pan across the woodland floor.'],
    ['Right-click', 'Right-clicking anywhere on the map toggles Crop Tree on the currently selected tree (it marks an unmarked tree and unmarks a Crop Tree). It never marks the tree under the pointer, so it pairs cleanly with Tab / Shift + Tab: click the map, Tab to a tree, right-click to keep it.'],
    ['Right-drag', 'Rotate (orbit) the 2.5D stand view. A right press that moves more than 6 px is a rotation and never changes a mark.'],
    ['Mouse wheel', 'Zoom the 2.5D stand view in or out.'],
    ['W A S D / Arrows', 'Pan. When the page handles the key and the matching on-screen pad button is enabled, one press steps that pad button once along the fixed map directions (up, left, down, right = west, south, east, north). While the stand view has the keys (click the view or keep the pointer over it, with no dialog open and not typing in a box), they instead glide the camera forward, left, back and right.'],
    ['N', 'Pan north (the N pad button; the N S E W pad also pans the 2.5D stand view).'],
    ['1 – 5', 'Tick or untick competitor 1–5 of the selected Crop Tree (a number past the last listed competitor does nothing). The number keys never switch lens.'],
    ['Shift + 1 – 5', 'Switch lens: Woodland, Trees, Regeneration, Harvesting, Habitat.'],
    ['Spacebar', 'Add the ticked competitors to the Fell Plan (a Crop Tree must be selected with at least one competitor ticked). Keyboard focus stays on the map, so Tab / Shift + Tab keep cycling.'],
    ['C', 'Toggle Crop Tree on the selected tree (the same as a right-click on the map).'],
    ['H', 'Toggle Habitat Tree on the selected tree.'],
    ['Z', 'Undo your last mark: a Crop Tree or Habitat Tree change, a competitor tick, or trees you added to the Fell Plan that are still pending. Approved or executed work and time are never undone.'],
    ['R', 'Open or close the Work Plan.'],
    ['Q / E', 'Focus the previous / next rack ([ and ] do the same).'],
    ['G', 'Cycle the candidate rings: off → Crop candidates → Habitat candidates → off.'],
    ['X', 'Toggle crown see-through in the 2.5D stand view (display only).'],
    ['M', 'Toggle single-rack focus vs focused rack with its neighbours'],
    ['T', 'Snap the 2.5D Stand view between the angled view and straight overhead'],
    ['Tab / Shift + Tab', 'After clicking the map: next / previous Crop candidate when Show Crop Candidates is on; otherwise Habitat candidate when Show Habitat Candidates is on; otherwise marked Crop Tree. Wraps at both ends. Anywhere else Tab moves between controls as usual.'],
    ['History', 'Click History (top right) to open or close the Woodland History drawer. It has no keyboard shortcut.'],
    ['Advance Year', 'Time moves only from the Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles buttons (top right); none of them has a keyboard shortcut, and Skip to Review and both Skip cycles buttons ask you to confirm. If you deliberately Tab to one of those buttons, Enter or Space presses it, and focus then returns to the map.'],
    ['?', 'Open this keyboard shortcuts guide. Press Esc or choose Close to dismiss it.'],
    ['Esc', 'Dismiss topmost layer (Dialog → Pinned explanation → Tutorial highlight → Full legend → History → Tool → Selection). A confirmation dialog opens on Cancel, and Esc cancels it: nothing advances and nothing is discarded.'],
  ]);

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
  const LETTER_ACTIONS = Object.freeze({
    c: Object.freeze({ action: 'crop' }),
    h: Object.freeze({ action: 'habitat' }),
    z: Object.freeze({ action: 'undo' }),
    r: Object.freeze({ action: 'workplan' }),
    q: Object.freeze({ action: 'rack', delta: -1 }),
    e: Object.freeze({ action: 'rack', delta: 1 }),
    g: Object.freeze({ action: 'rings' }),
    x: Object.freeze({ action: 'seeThrough' }),
    m: Object.freeze({ action: 'singleRack' }),
    t: Object.freeze({ action: 'overhead' }),
    '[': Object.freeze({ action: 'rack', delta: -1 }),
    ']': Object.freeze({ action: 'rack', delta: 1 }),
  });
  export function shortcutAction(event) {
    if (!event || event.ctrlKey || event.metaKey || event.altKey) return null;
    const key = typeof event.key === 'string' ? event.key : '';
    const code = typeof event.code === 'string' ? event.code : '';
    const digit = DIGIT_CODES.indexOf(code) + 1;
    if (event.shiftKey && digit > 0) return Object.freeze({ action: 'lens', lensId: LENS_IDS[digit - 1] });
    if (!event.shiftKey && (digit > 0 || /^[1-5]$/.test(key))) return Object.freeze({ action: 'tick', rank: digit > 0 ? digit : Number(key) });
    if (key === ' ' || key === 'Spacebar') return Object.freeze({ action: 'queue' });
    const name = key.length === 1 ? key.toLowerCase() : key;
    if (Object.hasOwn(PAN_KEY_BUTTONS, name)) return Object.freeze({ action: 'pan', buttonId: PAN_KEY_BUTTONS[name], arrow: name.startsWith('Arrow') });
    return Object.hasOwn(LETTER_ACTIONS, name) ? LETTER_ACTIONS[name] : null;
  }

  // G: the candidate rings cycle off -> Crop candidates -> Habitat candidates -> off, so only one kind of ring is on at a time.
  // Both on at once (possible from the Overlays menu) counts as the Crop state, matching Tab, which follows Crop first.
  export function nextCandidateRings(filter) {
    const f = filter || {};
    if (f.crop) return Object.freeze({ crop: false, habitat: true });
    if (f.habitat) return Object.freeze({ crop: false, habitat: false });
    return Object.freeze({ crop: true, habitat: false });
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
    return { skip: 'unknown' };
  }
  export const COMMAND_IDS = ['crop-button', 'add-reference', 'insp-remove', 'approve', 'cancel-approved', 'execute',
    'execute-confirm', 'advance', 'skip-review', 'skip-confirm', 'consent-advance', 'prune-add', 'prune-remove',
    'cell-clear-add', 'cell-clear-remove', 'plant-queue', 'spot-queue', 'pj-shelter-add', 'pj-shelter-remove',
    'habitat-button', 'habitat-fell-confirm'];
  // Woodland Inspection Part 2: controls that stay visibly disabled while a Year-0 survey that cannot advance time is
  // inspected (the server refuses the same actions with WoodlandInspectionReadOnly; this is only the visible half).
  export const INSPECTION_LOCKED_IDS = ['advance', 'skip-review', 'approve', 'execute', 'execute-confirm', 'cancel-approved',
    'consent-advance', 'economy-toggle', 'save-do', 'insp-lock-advance', 'insp-lock-skip', 'insp-lock-approve', 'insp-lock-execute'];
  const LIGHT_STOPS = [[0x7f, 0x3b, 0x4a], [0xda, 0x79, 0x6d], [0xff, 0xd9, 0xbd]];
  const LIGHT_EASE = 0.65;
  const LIGHT_ALPHA_MAX = 0.9;
  const LIGHT_WORDS = [[0.1, 'Very shaded'], [0.35, 'Low'], [0.65, 'Moderate'], [Infinity, 'Bright']];
  export const SLATE = [0x1b, 0x24, 0x30];
  export const STATEMENTS = ['MultiSyntheticStatement', 'MultiNotComparable', 'MultiSiteUnknown', 'MultiEdgeExcluded',
    'MultiNoTransfer', 'MultiSessionOnly'];
  export const CHIPS = [['MultiChipSynthetic', 'MultiSyntheticStatement'], ['MultiChipNotComparable', 'MultiNotComparable'],
    ['MultiChipSiteUnknown', 'MultiSiteUnknown'], ['MultiChipEdgeExcluded', 'MultiEdgeExcluded'],
    ['MultiChipNoTransfer', 'MultiNoTransfer']];
  export const DEFAULT_REASON = 'Owner-selected felling';

  export const state = {
    view: null,
    inspection: null, // server payload of the inspected real-woodland survey (+ selectedTreeId), or null in normal play
    scenes: {},
    labels: null,
    stage4: null,
    ecology: null,
    areaId: null,
    selected: {},
    selectedJuvenile: null, // { areaId, juvenileId } when inspecting a planted sapling in Select Tree mode
    drafts: {},
    draftNotice: null,
    overlap: null,
    competition: null,
    competitionTarget: null,
    competitionTag: null,
    competitionRequest: 0,
    busy: false,
    queueRunning: false,
    mapPick: 0,
    cellPick: 0,
    batchResultOpen: false,
    batch: null,
    batchResult: null,
    lock: null,
    lockCount: 0,
    confirmation: null,
    consentWork: false,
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
    planProjectionFailedKey: null, // key whose read failed; retried only when the plan is reopened (F-005)
    historyMode: 'overview', // 'overview' | 'year'
    historyTimeline: null,
    historyTimelineKey: null,
    historyTimelineRequest: 0,
    historyTimelineLoading: false,
    historyTimelineError: null,
    historyTimelineFailedKey: null, // key whose read failed; retried only when History is reopened (F-005)
    // Phase 2A-2 Forest Maker & Multi-Lane UI state (presentation only; all forestry data from Core).
    singleLaneMode: false,
    standOverview: null,
    laneRequest: 0,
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
    // UI & map controls: candidate filters (map halos + Prev/Next stepper), the engine candidate lists keyed by the root
    // they were read from, the inspector's growth-history cache, the batch-prune quote cache and the 2.5D overhead snap.
    // All presentation state: every list, figure and eligibility comes from the engine.
    candidateFilter: { crop: false, habitat: false },
    candidates: null, // { key, crop: [{ areaId, treeId }], habitat: [...] } | { key, refusal } | { pending: key }
    candidateRequest: 0,
    candidateCursor: -1,
    treeHistory: null, // { key, history } | { key, refusal } | { pending: key }
    treeHistoryRequest: 0,
    batchPruneQuote: null, // { key, quote, display } | { key, refusal } | { pending: key }
    batchPruneQuoteRequest: 0,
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
    // Time-advance safety: the Skip to Review / Skip N cycles request waiting in the skip confirmation dialog, or null.
    skipPending: null, // { kind: 'review' | 'cycles', cycles, startYear, targetYear, years, sessionId }
    // Z (undo the last mark): the player's recent marks this year, newest last (recordMarkUndo / popMarkUndo below).
    markUndo: [],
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
    // fit on every desktop width; only narrow windows drop to two.
    return w >= 1024 ? 3 : 2;
  }

  export function visibleLaneIds(areas, activeAreaId, singleLaneMode, viewportWidth) {
    if (!areas || areas.length === 0) return [];
    const active = areas.some((a) => a.areaId === activeAreaId) ? activeAreaId : areas[0].areaId;
    if (areas.length === 1 || singleLaneMode) return [active];
    // Two racks: both are always shown side by side (the focused rack plus its only neighbour).
    if (areas.length === 2) return areas.map((a) => a.areaId);
    const idx = areas.findIndex((a) => a.areaId === active);
    const maxLanes = maxAdjacentLanes(viewportWidth);
    if (maxLanes <= 2) {
      if (idx < areas.length - 1) return [areas[idx].areaId, areas[idx + 1].areaId];
      return [areas[idx - 1].areaId, areas[idx].areaId];
    }
    const lo = Math.max(0, idx - 1);
    const hi = Math.min(areas.length - 1, idx + 1);
    return areas.slice(lo, hi + 1).map((a) => a.areaId);
  }

  export function currentLens() {
    return LENSES[state.lens] || LENSES.woodland;
  }

  // Drops every local selection, draft, preview, in-flight request token and cached panel state when the server
  // replaces the active session (Save/Load restore or launch-time Money On/Off fresh Year-0 session).
  export function resetSessionUiState() {
    // A successful New woodland or Load replaces the woodland, and the server ends any survey inspection in that same
    // commit, so the page drops its inspection screen too.
    state.inspection = null;
    // Screen polish R1: a successful New woodland (including a tutorial starter woodland) or Load is the player's
    // explicit choice, so the woodland is drawn from now on.
    state.woodlandChosen = true;
    state.sessionResets += 1;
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
    state.candidateCursor = -1;
    state.treeHistory = null;
    state.batchPruneQuote = null;
    state.habitatFellPending = null;
    state.habitatFellOutcome = null;
    state.batch = null;
    state.batchResult = null;
    state.batchResultOpen = false;
    state.plantDraft = null;
    state.plantResult = null;
    state.spotDraft = null;
    state.spotResult = null;
    state.confirmation = null;
    state.consentWork = false;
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
    'Retained Crop — not offered for Fell': 'Retained Crop', 'Already pending Fell': 'Pending Fell',
    'In the approved plan': 'Approved plan', 'In the Prune plan': 'Prune plan', 'Reference tree': 'Reference', 'Not in this rack': 'Other rack'
  };
  export function shortBlockedReason(why) { return SHORT_BLOCKED[why] || why; }


  // S0c P4 hooks registry
  export const hooks = Object.seal({
    afterInspectionExit: null, // UI Redesign Slice 3: main.js returns to the Starting Menu after a survey opened from it
    clearCompetition: null,
    competitionTag: null,
    confirmationStillShown: null,
    expandInspector: null, // CCF-2D-FULLSCREEN R5: main.js opens a collapsed inspector when a pane is shown
    experimentBadgeText: null,
    fill: null,
    fixed: null,
    // Time-advance safety: main.js moves keyboard focus to the stand map after a click on Advance Year / Skip and after every
    // completed time step, so a following Spacebar or Enter can never press a time button again.
    focusMapAfterTimeStep: null,
    label: null,
    loadHistoryIndex: null,
    openStartMenu: null, // UI Redesign Slice 2: tutorial/runner.js opens the Starting Menu (main.js) from Learn's "Open the Starting Menu"
    reconcileDrafts: null,
    refreshCompetition: null,
    refreshReviewPreview: null,
    refreshStructure: null,
    renderAll: null,
    renderPruneGate: null,
    renderSkipSummary: null,
    reread: null,
    syncTutorialDock: null, // INTRO-LAUNCH-FIX-20261204: tutorial/runner.js shows its start-up waiting card before the first read
    toggleDraft: null,
    withdrawConfirmation: null,
    workTotals: null,
  });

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
