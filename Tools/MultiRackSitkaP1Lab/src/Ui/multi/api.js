// S0c provenance: api.js [L2] — section(s) 3, 5 from multi.js
import { el, label, plural } from './dom.js';
import { clearGroundPin, drawLateData, badgeAfterReply, rackText, approvedSalvage, pendingSalvage, READINGS_UNAVAILABLE, reviewStopText, naturalProcesses, ALERT_TIERS, COMMAND_IDS, INSPECTION_LOCKED_IDS, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaView, blockedReason, byId, currentReport, draftOf, groundCell, hooks, isEconomyEnabled, isMultiLaneStand, isPhase2, isScenarioTwoWoodland, juvenileById, livingIn, pendingClears, pendingPlantings, pendingPrunes, readoutState, state, treeIn, visibleLaneIds, rootKey, whenIdle } from './store.js';
  // ---- talking to the local session process ---------------------------------------------------------------------------

  export function currentFence() {
    return fenceOfView(state.view);
  }

  // The fence a view carries. For a command reply's view this is the engine's own answer: current for the woodland that
  // answered at that moment, whether or not the page managed to read the racks afterwards. null without a usable view.
  export function fenceOfView(view) {
    if (!view || !view.source) return null;
    return { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision };
  }

  // The fence carried by either a full reply (payload.view) or an opt-in delta reply (payload.fence).
  export function fenceOfReply(payload) {
    if (!payload) return null;
    if (payload.replyMode === 'delta' && payload.fence && payload.fence.source) return payload.fence;
    return fenceOfView(payload.view);
  }

  // Routine mark and work-plan routes that accept explicit opt-in replyMode: 'delta'.
  const DELTA_COMMAND_PATHS = new Set([
    'api/multi/crop/mark',
    'api/multi/crop/unmark',
    'api/multi/habitat/mark',
    'api/multi/habitat/unmark',
    'api/multi/pending/add',
    'api/multi/pending/remove',
    'api/multi/prune/add',
    'api/multi/prune/remove',
    'api/multi/economy/executor',
    'api/multi/economy/disposition',
  ]);

  // Commands reserve busy synchronously. Reads already on the wire can finish in parallel, but the edit waits
  // for their response headers (the server has checked the fence by then). Never replay or rebase a command.
  const activeReads = new Map();
  async function fencedFetch(path, init) {
    const key = rootKey();
    while (state.busy) await whenIdle();
    if (key !== rootKey() || state.lock) throw new Error('Reading superseded');
    const controller = new AbortController();
    const cancelled = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('Reading timed out')), { once: true });
    });
    const read = Promise.race([fetch(path, { ...init, signal: controller.signal }), cancelled]);
    activeReads.set(read, controller);
    try { return await read; }
    finally { activeReads.delete(read); }
  }

  async function finishOlderReads() {
    // Limit only the time an edit can be held up. A failed or stalled read must never cancel the edit.
    const timeout = setTimeout(() => {
      for (const controller of activeReads.values()) controller.abort();
    }, 4000);
    try { await Promise.allSettled(activeReads.keys()); }
    finally { clearTimeout(timeout); }
  }

  // CCF-2D-UI-REDESIGN: a read-only POST (projection / timeline) that carries the caller's fence but never returns a view.
  // It never locks the page: a refusal only means the reading is stale or unavailable.
  export async function readOnlyPost(path, body) {
    let response;
    try {
      response = await fencedFetch(path, { method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (failure) {
      return { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (response.status === 200 && payload) return { kind: 'ok', payload };
    if (response.status === 409 && payload && payload.refusal) return { kind: 'refused', refusal: payload.refusal };
    if (payload && payload.error) return { kind: 'guard', refusal: payload.error };
    return { kind: 'transport', detail: 'HTTP ' + response.status };
  }

  export async function call(path, body, executionOnly = false) {
    if (body !== undefined && state.lock) return { kind: 'locked' };
    // Survey inspection is read-only: no simulation command is even sent while a survey that cannot advance is shown.
    if (body !== undefined && state.inspection && !state.inspection.entry.canAdvanceTime) {
      announce('Not sent: survey inspection mode is read-only. Choose Return to normal woodland first.');
      return { kind: 'locked' };
    }
    const init = { method: body === undefined ? 'GET' : 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error' };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      if (executionOnly) init.headers['X-Multi-Reply-Mode'] = 'execution';
      init.body = JSON.stringify(body);
    }
    let response;
    try {
      const reading = path === 'api/multi/competition' || path === 'api/multi/cell';
      if (body !== undefined && !reading && activeReads.size) await finishOlderReads();
      response = await (reading ? fencedFetch(path, init) : fetch(path, init));
    } catch (failure) {
      return { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (payload?.refusal?.code === 'UnityBridgeLocked') hooks.checkWalk?.();
    if (response.status === 200 && path === 'api/multi/plan/execute' && (payload?.view || payload?.replyMode === 'execution')) {
      if (!payload.execution || payload.execution.executionKey !== body.executionKey ||
          !Number.isInteger(payload.execution.workRevision)) return { kind: 'transport', detail: 'Invalid execution receipt' };
      if (executionOnly && payload.replyMode === 'execution') return { kind: 'ok', payload };
    }
    if (response.status === 200 && payload && (payload.view || (payload.replyMode === 'delta' && payload.fence))) return { kind: 'ok', payload };
    if (response.status === 409 && payload && payload.view && payload.refusal) return { kind: 'refused', payload };
    if (response.status === 503 && payload && payload.code === 'MultiViewPayloadBudgetExceeded') {
      return { kind: 'budget', status: 503, budget: payload };
    }
    if (payload && payload.error) {
      const unconfirmed = payload.error.code === 'OutcomeUnconfirmed';
      return { kind: unconfirmed ? 'unconfirmed' : 'guard', status: response.status, error: payload.error };
    }
    return { kind: 'transport', detail: 'HTTP ' + response.status };
  }

  // Scots pine & site moisture (Part 2): strictly read-only per-tree Core detail for the inspector (moisture class,
  // separate modifiers, GROWFOR growth status, pruning and timber grade). Never mutates state; a stale fence is a refusal.
  export async function fetchScotsPineTree(areaId, treeId) {
    const fence = currentFence();
    if (!fence) return { kind: 'transport', detail: 'no view' };
    let response;
    try {
      response = await fencedFetch('api/multi/scots-pine/tree', {
        method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence, areaId, treeId }),
      });
    } catch (failure) {
      return { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (response.status === 200 && payload && payload.tree) return { kind: 'ok', tree: payload.tree };
    if (response.status === 409 && payload && payload.refusal) return { kind: 'refused', refusal: payload.refusal };
    return { kind: 'transport', detail: 'HTTP ' + response.status };
  }

  // Downy birch & Common alder (Part 2): the same strictly read-only per-tree Core detail (site, growth window, pruning and the
  // bulk timber grade with its quality-stem and heart-rot flags). Never mutates state; a stale fence is a refusal.
  export async function fetchBirchAlderTree(areaId, treeId) {
    const fence = currentFence();
    if (!fence) return { kind: 'transport', detail: 'no view' };
    let response;
    try {
      response = await fencedFetch('api/multi/birch-alder/tree', {
        method: 'POST', cache: 'no-store', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence, areaId, treeId }),
      });
    } catch (failure) {
      return { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (response.status === 200 && payload && payload.tree) return { kind: 'ok', tree: payload.tree };
    if (response.status === 409 && payload && payload.refusal) return { kind: 'refused', refusal: payload.refusal };
    return { kind: 'transport', detail: 'HTTP ' + response.status };
  }

  // Recipe woodland lane reads may arrive as lossless column tables (server MultiLaneTableCompaction). This only reshapes
  // them back into the original objects: run lists are repeated, whole-number step runs are counted out, string indexes are
  // looked up, a null entry is an absent property, and numeric row tables are turned back into their arrays of rows. No
  // forestry or geometry value is calculated here.
  //
  // The whole frame is checked before anything is published. An unknown table version, a bad run descriptor or any
  // other malformed table throws, and the caller reports an ordinary read failure while keeping the last good frame.
  function unreadableLaneData(detail) {
    const error = new Error('Unreadable rack data: ' + detail);
    error.unreadableLaneData = true;
    throw error;
  }

  const isIndex = (value, length) => Number.isInteger(value) && value >= 0 && value < length;

  // Independent ceilings on the advertised row counts, checked before anything is allocated. Real lane reads are far
  // smaller (about 3,000 trees and 2,304 moisture cells for a whole 120 m stand), so these only stop a corrupt count
  // from expanding into millions of rows.
  const MAX_TABLE_ROWS = 100000;
  const MAX_FRAME_ROWS = 1000000;

  // Checks one encoded column (plain list, {r: equal-value runs} or {a: whole-number step runs}) against the advertised
  // row count and returns it as a plain list. Every run is checked before any value is produced.
  function columnValues(column, rows, name) {
    if (Array.isArray(column)) {
      if (column.length !== rows) unreadableLaneData('column ' + name + ' does not have one value per row');
      return column;
    }
    const isObject = column && typeof column === 'object';
    const runs = isObject ? column.r : undefined;
    const steps = isObject ? column.a : undefined;
    if (Array.isArray(runs)) {
      if (runs.length % 2 !== 0) unreadableLaneData('invalid run descriptor in column ' + name);
      let total = 0;
      for (let i = 1; i < runs.length; i += 2) {
        const count = runs[i];
        if (!Number.isInteger(count) || count < 1 || count > rows - total) unreadableLaneData('invalid run length in column ' + name);
        total += count;
      }
      if (total !== rows) unreadableLaneData('column ' + name + ' does not have one value per row');
      const values = [];
      for (let i = 0; i < runs.length; i += 2) {
        for (let k = 0; k < runs[i + 1]; k++) values.push(runs[i]);
      }
      return values;
    }
    if (Array.isArray(steps)) {
      if (steps.length % 3 !== 0) unreadableLaneData('invalid step descriptor in column ' + name);
      let total = 0;
      for (let i = 0; i < steps.length; i += 3) {
        const start = steps[i];
        const step = steps[i + 1];
        const count = steps[i + 2];
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(step)) unreadableLaneData('invalid step run in column ' + name);
        if (!Number.isInteger(count) || count < 1 || count > rows - total) unreadableLaneData('invalid run length in column ' + name);
        if (!Number.isSafeInteger(start + step * (count - 1))) unreadableLaneData('step run out of range in column ' + name);
        total += count;
      }
      if (total !== rows) unreadableLaneData('column ' + name + ' does not have one value per row');
      const values = [];
      for (let i = 0; i < steps.length; i += 3) {
        for (let k = 0; k < steps[i + 2]; k++) values.push(steps[i] + steps[i + 1] * k);
      }
      return values;
    }
    return unreadableLaneData('invalid run descriptor in column ' + name);
  }

  // Checks one column table in full and returns its plain column arrays, with string indexes already looked up.
  // budget.rows counts the rows decoded so far in this frame.
  function tableColumns(node, strings, budget) {
    if (node.$t !== 1) unreadableLaneData('unsupported table version ' + JSON.stringify(node.$t));
    const names = node.$cols;
    const rows = node.$n;
    if (!Array.isArray(names) || !names.every((name) => typeof name === 'string')) unreadableLaneData('invalid table columns');
    if (!Number.isInteger(rows) || rows < 0 || rows > MAX_TABLE_ROWS) unreadableLaneData('invalid table row count');
    budget.rows += rows;
    if (budget.rows > MAX_FRAME_ROWS) unreadableLaneData('too many table rows in the frame');
    if (!Array.isArray(node.$data) || node.$data.length !== names.length) unreadableLaneData('table data does not match its columns');
    // Every column must describe exactly the advertised row count before any run is expanded.
    const columns = node.$data.map((column, c) => columnValues(column, rows, names[c]));
    const stringList = node.$s === undefined ? [] : node.$s;
    if (!Array.isArray(stringList) || !stringList.every((c) => isIndex(c, names.length))) {
      unreadableLaneData('invalid table string columns');
    }
    if (node.$keys !== undefined) {
      const keys = node.$keys !== null && typeof node.$keys === 'object' ? columnValues(node.$keys, rows, 'keys') : null;
      if (!keys || !keys.every((k) => isIndex(k, strings.length))) unreadableLaneData('invalid table dictionary keys');
      node = { ...node, $keys: keys };
    }
    const stringColumns = new Set(stringList);
    const values = columns.map((column, c) => {
      if (!stringColumns.has(c)) return column;
      return column.map((v) => {
        if (v === null) return null;
        if (!isIndex(v, strings.length)) unreadableLaneData('string index out of range in column ' + names[c]);
        return strings[v];
      });
    });
    return { values, keys: node.$keys };
  }

  // A numeric row table ({$rows: 1, $n, $len, $data}) back to its array of number rows: row i has $len[i] values, taken from
  // the first $len[i] columns; every later column must be null for that row.
  const MAX_ROW_WIDTH = 4096;
  function numericRows(node, budget) {
    if (node.$rows !== 1) unreadableLaneData('unsupported row table version ' + JSON.stringify(node.$rows));
    const rows = node.$n;
    if (!Number.isInteger(rows) || rows < 0 || rows > MAX_TABLE_ROWS) unreadableLaneData('invalid row table count');
    budget.rows += rows;
    if (budget.rows > MAX_FRAME_ROWS) unreadableLaneData('too many table rows in the frame');
    if (!Array.isArray(node.$data) || node.$data.length > MAX_ROW_WIDTH) unreadableLaneData('invalid row table columns');
    const lengths = columnValues(node.$len, rows, 'row lengths');
    if (!lengths.every((n) => Number.isInteger(n) && n >= 0 && n <= node.$data.length)) unreadableLaneData('invalid row length');
    const columns = node.$data.map((column, c) => columnValues(column, rows, 'row element ' + c));
    const out = new Array(rows);
    for (let i = 0; i < rows; i++) {
      const row = new Array(lengths[i]);
      for (let c = 0; c < columns.length; c++) {
        const v = columns[c][i];
        if (c < lengths[i]) {
          if (!isNumber(v)) unreadableLaneData('row element ' + c + ' is not a number');
          row[c] = v;
        } else if (v !== null) {
          unreadableLaneData('row element ' + c + ' is beyond its row length');
        }
      }
      out[i] = row;
    }
    return out;
  }

  // Returns a decoded copy; the input is only read, so a failure part-way leaves nothing half-decoded.
  function expandColumnTables(node, strings, budget) {
    if (Array.isArray(node)) return node.map((item) => expandColumnTables(item, strings, budget));
    if (!node || typeof node !== 'object') return node;
    if (Object.prototype.hasOwnProperty.call(node, '$rows')) return numericRows(node, budget);
    if (Object.prototype.hasOwnProperty.call(node, '$t')) {
      const { values: columns, keys } = tableColumns(node, strings, budget);
      const items = new Array(node.$n);
      for (let i = 0; i < node.$n; i++) {
        const entries = [];
        for (let c = 0; c < node.$cols.length; c++) {
          const value = columns[c][i];
          if (value !== null && value !== undefined) entries.push([node.$cols[c], expandColumnTables(value, strings, budget)]);
        }
        items[i] = Object.fromEntries(entries);
      }
      if (Array.isArray(keys)) return Object.fromEntries(keys.map((key, i) => [strings[key], items[i]]));
      return items;
    }
    return Object.fromEntries(Object.keys(node).map((key) => [key, expandColumnTables(node[key], strings, budget)]));
  }

  const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

  // ---- the declared lane-frame schema ---------------------------------------------------------------------------------
  // One declaration of every part of a decoded frame that the map, minimap, lane strip, panels and store iterate or
  // dereference. It is checked in full before any of the frame is published, so a frame the page cannot draw is an
  // ordinary read failure and the last good frame stays on screen. The rules come from what the page reads, not from
  // the server's full contract: members the page never touches are not listed.
  //
  // A field is required (req) when the page reads it without a fallback, and optional (opt) when the page copes with it
  // being absent. An optional field may be absent or null; if it is there, it must have the declared shape.
  // Node kinds: 'string', 'number' (finite), 'boolean', 'any', 'list' (array of item), 'dict' (keyed record of value),
  // 'record' (named fields; an optional 'check' adds a rule that spans fields).
  const TEXT = Object.freeze({ kind: 'string' });
  const NUMBER = Object.freeze({ kind: 'number' });
  const BOOLEAN = Object.freeze({ kind: 'boolean' });
  const list = (item) => Object.freeze({ kind: 'list', item });
  const dict = (value) => Object.freeze({ kind: 'dict', value });
  const record = (fields, check) => Object.freeze({ kind: 'record', fields: Object.freeze(fields), check: check || null });
  const req = (node) => Object.freeze({ required: true, node });
  const opt = (node) => Object.freeze({ required: false, node });

  // view.areas[]: the lane boundary, extent, trees and moisture cells the map, minimap and lane strip draw.
  const VIEW_AREA = record({
    areaId: req(TEXT),
    label: opt(TEXT),
    polygon: req(list(record({ xm: req(NUMBER), zm: req(NUMBER) }))),
    extent: req(record({ minXM: req(NUMBER), minZM: req(NUMBER), sideM: req(NUMBER) })),
    trees: req(list(record({ treeId: req(TEXT) }))),
    stand: req(record({})),
    cropTreeIds: opt(list(TEXT)),
    // buildCustomMoistureNodes reads the class and every coordinate of each 2.5 m cell.
    moistureCells: opt(list(record({
      moistureClass: req(TEXT), cellX: req(NUMBER), cellZ: req(NUMBER), xm: req(NUMBER), zm: req(NUMBER), sizeM: req(NUMBER),
    }))),
  });

  // A real stand before or after a year or an executed plan (Core AnnualStand); the receipt and history tables read these two.
  const STAND_COUNTS = record({ livingCount: req(NUMBER), basalAreaM2PerHa: req(NUMBER) });

  // A Fell order (pending or approved): the inspector, consent dialog and plan lists match on its lane and tree.
  const FELL_ORDER = record({ areaId: req(TEXT), treeId: req(TEXT) });

  // view.events[]: one executed plan (Core MultiAreaWorkEvent). renderReceipt, the history table and the inspector's
  // recorded-reason lookup read its key, year, revision and every lane's before/after counts and Fells.
  const WORK_EVENT = record({
    executionKey: req(TEXT),
    planId: opt(TEXT),
    ecologicalYear: req(NUMBER),
    workRevision: req(NUMBER),
    areas: req(list(record({
      areaId: req(TEXT),
      before: req(STAND_COUNTS),
      after: req(STAND_COUNTS),
      fells: req(list(record({ treeId: req(TEXT) }))),
    }))),
  });

  // view.annualHistory[]: renderHistory reads every lane's before/after counts and its natural deaths.
  const YEAR_RECORD = record({
    areas: req(list(record({
      areaId: req(TEXT),
      before: req(STAND_COUNTS),
      after: req(STAND_COUNTS),
      naturalDeaths: req(list(record({}))),
    }))),
  });

  const VIEW = record({
    source: req(record({ ecologicalYear: req(NUMBER), annualRevision: req(NUMBER), workRevision: req(NUMBER) })),
    areas: req(list(VIEW_AREA)),
    pending: req(list(FELL_ORDER)),
    events: req(list(WORK_EVENT)),
    approved: opt(record({ orders: req(list(FELL_ORDER)) })),
    annualHistory: opt(list(YEAR_RECORD)),
  });

  // scenes: one crown list per lane (store.sceneOf returns it; the renderer maps and sorts it).
  const SCENES = dict(list(record({ treeId: req(TEXT) })));

  // stage4.areas[].canopy.fallenDeadwood[]: every field buildDeadwoodNodes and the inspector read.
  const DEADWOOD = record({
    deadwoodId: req(TEXT),
    treeId: req(TEXT),
    u: req(NUMBER),
    v: req(NUMBER),
    cause: req(TEXT),
    deathYear: req(NUMBER),
    life: opt(record({ posture: req(TEXT), stage: req(TEXT), remainingVolumeM3: req(NUMBER) })),
  });

  const GROUND_CELL = record({
    column: req(NUMBER),
    row: req(NUMBER),
    centreU: req(NUMBER),
    centreV: req(NUMBER),
    polygon: req(list(record({ u: req(NUMBER), v: req(NUMBER) }))),
  });

  // A compact ground row is ten cell values followed by (u, v) vertex pairs; expandCompactLanePayload turns it into a
  // GROUND_CELL, so a shorter or odd row is refused here rather than expanded into a cell with missing coordinates.
  const isGroundRow = (row) => row.length >= 10 && (row.length - 10) % 2 === 0;

  // A present Stage 4 lane needs its canopy (the inspector and store.deadwoodOfTree read canopy.fallenDeadwood without a
  // fallback) and its ground cells, either expanded or as the compact numeric rows the page expands itself.
  const STAGE4_AREA = record({
    areaId: req(TEXT),
    canopy: req(record({ fallenDeadwood: req(list(DEADWOOD)) })),
    trees: req(list(record({ treeId: req(TEXT) }))),
    ground: opt(list(GROUND_CELL)),
    groundCompact: opt(list(list(NUMBER))),
    summary: opt(record({})),
  }, (area) => {
    if (area.ground == null && area.groundCompact == null) return 'has neither ground nor groundCompact cells';
    if (area.groundCompact != null && !area.groundCompact.every(isGroundRow)) return 'has a compact ground row of the wrong length';
    return null;
  });

  const STAGE4 = record({
    areas: req(list(STAGE4_AREA)),
    models: req(record({})),
    pendingPrunes: req(list(record({}))),
    approvedPrunes: req(list(record({}))),
    // Executed pruning lifts (Core MultiAreaPruneRecord): renderReceipt matches the execution key and prints the crown change.
    pruneLog: req(list(record({
      executionKey: req(TEXT),
      areaId: req(TEXT),
      treeId: req(TEXT),
      crownRadiusBeforeM: req(NUMBER),
      crownRadiusAfterM: req(NUMBER),
      targetCrownBaseHeightM: req(NUMBER),
      liftsAfter: req(NUMBER),
    }))),
    // Year -> storm bearing in degrees (Core IReadOnlyDictionary<int, float>); the renderer indexes it by deathYear.
    // The lens switcher and the inspector read options.jayAcornDispersal without a fallback.
    jayWindstorms: opt(record({
      fallenStemBearings: req(dict(NUMBER)),
      options: req(record({})),
      pendingSalvage: opt(list(record({}))),
      approvedSalvage: opt(list(record({}))),
    })),
    // The inspector looks up causeLabels[cause] for the selected dead stem without a fallback.
    deadwoodLifecycle: opt(record({
      activeStages: req(list(TEXT)),
      areas: req(list(record({ areaId: req(TEXT), summary: req(record({})) }))),
      postureLabels: req(record({})),
      stageLabels: req(record({})),
      causeLabels: req(record({})),
    })),
  });

  const MOISTURE_ZONES = list(record({
    moistureClass: req(TEXT), label: req(TEXT), minXM: req(NUMBER), maxXM: req(NUMBER), minZM: req(NUMBER), maxZM: req(NUMBER),
  }));
  const MOISTURE_SITE = record({ mode: req(TEXT), wholeStandLabel: req(TEXT), zones: req(MOISTURE_ZONES) });
  // The Scots pine site also carries the per-species moisture modifiers the soil-moisture card filters and maps.
  const PINE_SITE = record({
    mode: req(TEXT),
    wholeStandLabel: req(TEXT),
    zones: req(MOISTURE_ZONES),
    modifiers: req(list(record({ speciesId: req(TEXT), moistureClass: req(TEXT) }))),
  });
  const RECRUITS = list(record({ areaId: req(TEXT) }));
  // Annual accounts: the cards read the last one and search them by year.
  const ACCOUNTS = list(record({}));

  // ecology.scotsPine: the legend, inspector cards, planting note and history card read these without a fallback.
  const SCOTS_PINE_SECTION = record({
    site: req(PINE_SITE),
    recruits: req(RECRUITS),
    accounts: req(ACCOUNTS),
    livingPineAdults: req(NUMBER),
    activePlantedPine: req(NUMBER),
    pineDeadwood: req(NUMBER),
    nextYearIsGoodSeedYear: req(BOOLEAN),
    plant: req(record({ note: req(TEXT) })),
    timber: req(record({
      sawlogEurPerTonne: req(NUMBER), smallRoundwoodEurPerTonne: req(NUMBER), pulpChipEurPerTonne: req(NUMBER),
      greenDensityTPerM3: req(NUMBER), rule: req(TEXT),
    })),
  });

  // ecology.birchAlder.species[]: one record per native broadleaf. The legend finds 'downy-birch' and 'common-alder' by
  // speciesId; the inspector cards and planting note map, filter and print every member listed here.
  const NATIVE_SPECIES = record({
    speciesId: req(TEXT),
    displayName: req(TEXT),
    livingAdults: req(NUMBER),
    activePlanted: req(NUMBER),
    activeRecruits: req(NUMBER),
    deadwood: req(NUMBER),
    isGoodSeedYearNow: req(BOOLEAN),
    nextYearIsGoodSeedYear: req(BOOLEAN),
    qualityStemMinimumDbhCm: req(NUMBER),
    saplingMaterialEurPerTree: req(NUMBER),
    bulkPriceEurPerTonne: req(NUMBER),
    greenDensityTPerM3: req(NUMBER),
  });
  const BIRCH_ALDER_SECTION = record({
    site: req(MOISTURE_SITE),
    recruits: req(RECRUITS),
    accounts: req(ACCOUNTS),
    species: req(list(NATIVE_SPECIES)),
  });

  // renderReceipt reads planted, shelters and patches together once any one of them has an entry.
  function phase2ObjectsTogether(ecology) {
    const lists = [ecology.planted, ecology.shelters, ecology.patches];
    if (lists.some((items) => items != null && items.length > 0) && lists.some((items) => items == null)) {
      return 'has planted, shelters or patches without the other two lists';
    }
    return null;
  }

  const ECOLOGY = record({
    areas: req(list(record({ areaId: req(TEXT) }))),
    cellsCompact: req(list(list(NUMBER))),
    models: opt(record({})),
    approvedClear: opt(list(record({}))),
    approvedPlanting: opt(list(record({}))),
    pendingClear: opt(list(record({}))),
    pendingPlanting: opt(list(record({}))),
    planted: opt(list(record({}))),
    shelters: opt(list(record({}))),
    patches: opt(list(record({}))),
    pruneStatusByTreeId: opt(dict(record({}))),
    speciesByTreeId: opt(dict(TEXT)),
    scotsPine: opt(SCOTS_PINE_SECTION),
    birchAlder: opt(BIRCH_ALDER_SECTION),
  }, phase2ObjectsTogether);

  // Every loaded lane must have its crown list when scenes are sent: an absent entry would silently draw an empty lane.
  function scenesCoverLoadedLanes(frame) {
    if (frame.scenes == null) return null;
    const missing = frame.view.areas.find((area) => !Array.isArray(frame.scenes[area.areaId]));
    return missing ? 'scenes has no crown list for lane ' + missing.areaId : null;
  }

  export const LANE_FRAME_SCHEMA = record({
    view: req(VIEW),
    scenes: opt(SCENES),
    stage4: opt(STAGE4),
    ecology: opt(ECOLOGY),
  }, scenesCoverLoadedLanes);

  const DELTA_FENCE = record({
    sessionId: req(TEXT),
    planStateRevision: req(NUMBER),
    source: req(record({ ecologicalYear: req(NUMBER), annualRevision: req(NUMBER), workRevision: req(NUMBER) })),
  });

  const DELTA_COMPETITION_REPORT = record({
    targetTreeId: req(TEXT),
    topFive: req(list(record({ treeId: req(TEXT) }))),
    neighbours: req(list(record({ treeId: req(TEXT) }))),
    cutoffM: req(NUMBER),
    currentTotal: req(NUMBER),
    hypotheticalTotal: opt(NUMBER), // null when the target itself is planned for Fell
    remainingCount: req(NUMBER),
    remainingSharePercent: req(NUMBER),
  });

  export const COMPETITION_DELTA_SCHEMA = record({
    replyMode: req(TEXT),
    fence: req(DELTA_FENCE),
    areaId: req(TEXT),
    competition: req(DELTA_COMPETITION_REPORT),
  }, (d) => (d.replyMode !== 'delta' ? 'has unexpected replyMode ' + JSON.stringify(d.replyMode) : null));

  export const COMMAND_DELTA_SCHEMA = record({
    replyMode: req(TEXT),
    fence: req(DELTA_FENCE),
    previousPlanStateRevision: req(NUMBER),
    woodlandSummary: req(record({})),
    areaMarks: opt(list(record({ areaId: req(TEXT), cropTreeIds: req(list(TEXT)), habitatTreeIds: req(list(TEXT)) }))),
    pending: opt(list(FELL_ORDER)),
    approved: opt(record({ orders: req(list(FELL_ORDER)) })),
    pendingChanged: req(BOOLEAN),
    pendingPrunes: opt(list(record({}))),
    prunesChanged: req(BOOLEAN),
    treePrunes: opt(list(record({
      areaId: req(TEXT),
      treeId: req(TEXT),
      pruneEligible: req(BOOLEAN),
      pruneRefusalCode: opt(TEXT),
      pruneRefusalReason: opt(TEXT),
      nextPruneEligibleYear: opt(NUMBER),
      prunePlanState: opt(TEXT),
      ecologyPruneStatus: opt(record({})),
    }))),
    cropCandidateIds: opt(list(TEXT)),
    habitatCandidateIds: opt(list(TEXT)),
    candidatesChanged: req(BOOLEAN),
    economyEnabled: req(BOOLEAN),
    hasUnsavedProgress: req(BOOLEAN),
    competitionAreaId: opt(TEXT),
    competition: opt(DELTA_COMPETITION_REPORT),
  }, (d) => {
    if (d.replyMode !== 'delta') return 'has unexpected replyMode ' + JSON.stringify(d.replyMode);
    if (d.pendingChanged && !Array.isArray(d.pending)) return 'pendingChanged is true without pending list';
    if (d.prunesChanged && !Array.isArray(d.pendingPrunes)) return 'prunesChanged is true without pendingPrunes list';
    if (d.candidatesChanged && (!Array.isArray(d.cropCandidateIds) || !Array.isArray(d.habitatCandidateIds))) {
      return 'candidatesChanged is true without candidate ID lists';
    }
    return null;
  });

  export function requireCompetitionDelta(payload) {
    checkNode(payload, COMPETITION_DELTA_SCHEMA, 'competitionDelta');
  }

  export function requireCommandDelta(payload) {
    checkNode(payload, COMMAND_DELTA_SCHEMA, 'commandDelta');
  }

  // Walks one value against one schema node and throws an ordinary read failure at the first mismatch. The path names
  // the member ("[]" for any list item) so the failure explains itself without building a path for every element.
  function checkNode(value, node, path) {
    switch (node.kind) {
      case 'any':
        return;
      case 'string':
        if (typeof value !== 'string') unreadableLaneData(path + ' is not text');
        return;
      case 'number':
        if (!isNumber(value)) unreadableLaneData(path + ' is not a finite number');
        return;
      case 'boolean':
        if (typeof value !== 'boolean') unreadableLaneData(path + ' is not true or false');
        return;
      case 'list': {
        if (!Array.isArray(value)) unreadableLaneData(path + ' is not a list');
        const itemPath = path + '[]';
        for (const item of value) checkNode(item, node.item, itemPath);
        return;
      }
      case 'dict': {
        if (!isRecord(value)) unreadableLaneData(path + ' is not a keyed record');
        const valuePath = path + '{}';
        for (const key of Object.keys(value)) checkNode(value[key], node.value, valuePath);
        return;
      }
      case 'record': {
        if (!isRecord(value)) unreadableLaneData(path + ' is not a record');
        for (const name of Object.keys(node.fields)) {
          const field = node.fields[name];
          const member = value[name];
          if (member === undefined || member === null) {
            if (field.required) unreadableLaneData(path + '.' + name + ' is missing');
            continue;
          }
          checkNode(member, field.node, path + '.' + name);
        }
        const problem = node.check ? node.check(value) : null;
        if (problem) unreadableLaneData(path + ' ' + problem);
        return;
      }
      default:
        throw new Error('unknown schema node kind ' + node.kind);
    }
  }

  // Checks a whole decoded frame (an object with view and optional scenes, stage4 and ecology) against the schema.
  export function requireLaneFrame(frame) {
    checkNode(frame, LANE_FRAME_SCHEMA, 'frame');
  }

  export function expandCompactLanePayload(payload) {
    if (!payload) return payload;
    if (payload.tablesCompacted === true) {
      const strings = payload.$strings;
      if (!Array.isArray(strings) || !strings.every((s) => typeof s === 'string')) unreadableLaneData('missing string table');
      const decoded = {};
      const budget = { rows: 0 };
      for (const member of ['view', 'scenes', 'stage4', 'ecology']) {
        if (payload[member]) decoded[member] = expandColumnTables(payload[member], strings, budget);
      }
      // Only a fully decoded and checked frame replaces the compact members.
      requireLaneFrame({ ...payload, ...decoded });
      Object.assign(payload, decoded);
      delete payload.$strings;
      payload.tablesCompacted = false;
    } else {
      // A plain frame (never compacted) is checked against the same schema.
      requireLaneFrame(payload);
    }
    if (payload.stage4 && Array.isArray(payload.stage4.areas)) {
      for (const area of payload.stage4.areas) {
        if (!area.ground && Array.isArray(area.groundCompact)) {
          const viewArea = payload.view && Array.isArray(payload.view.areas)
            ? payload.view.areas.find((a) => a.areaId === area.areaId)
            : null;
          const ext = viewArea ? viewArea.extent : null;
          area.ground = area.groundCompact.map((row) => {
            const polygon = [];
            for (let i = 10; i + 1 < row.length; i += 2) {
              const u = row[i], v = row[i + 1];
              polygon.push({
                xm: ext ? ext.minXM + u : u,
                zm: ext ? ext.minZM + ext.sideM - v : v,
                u,
                v,
              });
            }
            return {
              column: row[0],
              row: row[1],
              centreXM: row[2],
              centreZM: row[3],
              centreU: row[4],
              centreV: row[5],
              clippedAreaM2: row[6],
              lightIndex: row[7],
              geometricCoveredFraction: row[8],
              crossBorderTrees: row[9],
              polygon,
            };
          });
        }
      }
    }
    if (payload.ecology && payload.ecology.pruneStatusByTreeId && Array.isArray(payload.pruneReasonTable)) {
      const table = payload.pruneReasonTable;
      for (const status of Object.values(payload.ecology.pruneStatusByTreeId)) {
        if (status && typeof status.refusalReasonIndex === 'number' && !status.refusalReason) {
          status.refusalReason = table[status.refusalReasonIndex] || null;
        }
      }
    }
    return payload;
  }

  function sameFence(a, b) {
    if (!a || !b || !a.source || !b.source) return false;
    return a.sessionId === b.sessionId &&
      a.planStateRevision === b.planStateRevision &&
      a.source.ecologicalYear === b.source.ecologicalYear &&
      a.source.annualRevision === b.source.annualRevision &&
      a.source.workRevision === b.source.workRevision;
  }

  export function matchesCurrentFence(fence) {
    const cur = currentFence();
    if (!cur || !fence || !fence.source) return false;
    return cur.sessionId === fence.sessionId &&
      cur.planStateRevision === fence.planStateRevision &&
      JSON.stringify(cur.source) === JSON.stringify(fence.source);
  }

  // Merges an opt-in trimmed command delta into the live client state ONLY when the session, source token and prior
  // plan-state revision match the exact state on screen (and standOverview, when loaded). Returns false without mutating
  // anything on any schema error or fence mismatch so the caller fetches the full stand instead.
  export function applyCommandDelta(delta, options) {
    try {
      requireCommandDelta(delta);
    } catch {
      return false;
    }
    if (!state.view || !state.view.source) return false;
    if (state.view.sessionId !== delta.fence.sessionId) return false;
    if (state.view.planStateRevision !== delta.previousPlanStateRevision) return false;
    const expectedSourceJson = JSON.stringify(delta.fence.source);
    if (JSON.stringify(state.view.source) !== expectedSourceJson) return false;
    if (state.standOverview) {
      const ovFence = state.standOverview.fence;
      if (!ovFence || ovFence.sessionId !== delta.fence.sessionId ||
          ovFence.planStateRevision !== delta.previousPlanStateRevision ||
          JSON.stringify(ovFence.source) !== expectedSourceJson) {
        return false;
      }
    }
    if (delta.prunesChanged && !state.stage4) return false;
    // Racks asked for before this command have not arrived. Their reading is from the older plan, so the caller reads the
    // racks again instead (which also retires that older reading).
    if (state.laneReadOwed) return false;

    state.view.planStateRevision = delta.fence.planStateRevision;
    state.view.source = delta.fence.source;
    state.view.woodlandSummary = delta.woodlandSummary;
    if (state.stage4) {
      state.stage4.planStateRevision = delta.fence.planStateRevision;
      state.stage4.source = delta.fence.source;
    }
    if (state.ecology) {
      state.ecology.planStateRevision = delta.fence.planStateRevision;
      state.ecology.source = delta.fence.source;
    }
    state.economyEnabled = delta.economyEnabled;
    state.economy = delta.economyEnabled ? (delta.economy || null) : null;
    state.hasUnsavedProgress = delta.hasUnsavedProgress;
    if (delta.reviewPreview) state.reviewPreview = delta.reviewPreview;

    if (Array.isArray(delta.areaMarks)) {
      for (const am of delta.areaMarks) {
        const cropIds = am.cropTreeIds.slice();
        const habIds = am.habitatTreeIds.slice();
        const area = areaView(am.areaId);
        if (area) {
          area.cropTreeIds = cropIds;
          area.habitatTreeIds = habIds;
          const habSet = new Set(habIds);
          const cropSet = new Set(cropIds);
          const livingIds = new Set();
          for (const tr of area.trees) {
            if (tr.isLiving) {
              livingIds.add(tr.treeId);
              if (habSet.has(tr.treeId)) tr.isHabitatTree = true;
              else delete tr.isHabitatTree;
            }
          }
          const scene = state.scenes && state.scenes[am.areaId];
          if (Array.isArray(scene)) {
            for (const item of scene) {
              item.isCrop = livingIds.has(item.treeId) && cropSet.has(item.treeId);
            }
          }
        }
        if (state.standOverview && Array.isArray(state.standOverview.areas)) {
          const ovArea = state.standOverview.areas.find((a) => a.areaId === am.areaId);
          if (ovArea) {
            ovArea.cropTreeIds = cropIds.slice();
            ovArea.habitatTreeIds = habIds.slice();
          }
        }
      }
    }

    if (delta.pendingChanged) {
      state.view.pending = delta.pending.slice();
      state.view.approved = delta.approved || null;
      const pendingByArea = new Map();
      for (const order of state.view.pending) {
        let set = pendingByArea.get(order.areaId);
        if (!set) { set = new Set(); pendingByArea.set(order.areaId, set); }
        set.add(order.treeId);
      }
      const approvedByArea = new Map();
      if (state.view.approved && Array.isArray(state.view.approved.orders)) {
        for (const order of state.view.approved.orders) {
          let set = approvedByArea.get(order.areaId);
          if (!set) { set = new Set(); approvedByArea.set(order.areaId, set); }
          set.add(order.treeId);
        }
      }
      for (const [areaId, scene] of Object.entries(state.scenes || {})) {
        if (!Array.isArray(scene)) continue;
        const pSet = pendingByArea.get(areaId);
        const aSet = approvedByArea.get(areaId);
        for (const item of scene) {
          if (item.status === 'Living' || item.status === 'PendingFell' || item.status === 'ApprovedFell') {
            item.status = aSet && aSet.has(item.treeId) ? 'ApprovedFell'
              : (pSet && pSet.has(item.treeId) ? 'PendingFell' : 'Living');
          }
        }
      }
    }

    if (delta.prunesChanged && state.stage4) {
      state.stage4.pendingPrunes = delta.pendingPrunes.slice();
    }

    if (Array.isArray(delta.treePrunes)) {
      for (const tp of delta.treePrunes) {
        if (state.stage4 && Array.isArray(state.stage4.areas)) {
          const s4Area = state.stage4.areas.find((a) => a.areaId === tp.areaId);
          const s4Tree = s4Area && Array.isArray(s4Area.trees)
            ? s4Area.trees.find((t) => t.treeId === tp.treeId) : null;
          if (s4Tree) {
            s4Tree.pruneEligible = tp.pruneEligible;
            s4Tree.nextPruneEligibleYear = tp.nextPruneEligibleYear ?? null;
            s4Tree.prunePlanState = tp.prunePlanState ?? null;
            if ('pruneRefusalCode' in s4Tree || !state.ecology) {
              s4Tree.pruneRefusalCode = tp.pruneRefusalCode ?? null;
              s4Tree.pruneRefusalReason = tp.pruneRefusalReason ?? null;
            }
          }
        }
        if (state.ecology && state.ecology.pruneStatusByTreeId && tp.ecologyPruneStatus) {
          if (Object.prototype.hasOwnProperty.call(state.ecology.pruneStatusByTreeId, tp.treeId) || areaView(tp.areaId)) {
            state.ecology.pruneStatusByTreeId[tp.treeId] = tp.ecologyPruneStatus;
          }
        }
      }
    }

    if (delta.candidatesChanged) {
      const cropCands = new Set(delta.cropCandidateIds);
      const habCands = new Set(delta.habitatCandidateIds);
      for (const area of state.view.areas) {
        for (const tr of area.trees) {
          if (tr.isLiving) {
            if (cropCands.has(tr.treeId)) tr.isCropCandidate = true;
            else delete tr.isCropCandidate;
            if (habCands.has(tr.treeId)) tr.isHabitatCandidate = true;
            else delete tr.isHabitatCandidate;
          }
        }
      }
    }

    if (state.standOverview) {
      state.standOverview.fence = delta.fence;
      state.standOverview.woodlandSummary = delta.woodlandSummary;
      state.standOverview.economyEnabled = delta.economyEnabled;
      state.standOverview.economy = delta.economyEnabled ? (delta.economy || null) : null;
      state.standOverview.hasUnsavedProgress = delta.hasUnsavedProgress;
      if (delta.reviewPreview) state.standOverview.reviewPreview = delta.reviewPreview;
      if (delta.pendingChanged) {
        state.standOverview.pending = delta.pending.slice();
        state.standOverview.approved = delta.approved || null;
      }
    }

    const opts = options || {};
    state.overlap = null;
    const target = state.competitionTarget;
    if (target && !livingIn(target.areaId, target.treeId)) {
      hooks.clearCompetition();
    } else if (target && delta.competitionAreaId === target.areaId && delta.competition &&
               delta.competition.targetTreeId === target.treeId) {
      state.competition = { areaId: delta.competitionAreaId, report: delta.competition };
      state.competitionTag = hooks.competitionTag();
    }
    const refresh = state.competitionTarget !== null && state.competitionTag !== hooks.competitionTag();
    if (refresh && !state.batch) state.competition = null;
    hooks.reconcileDrafts();
    if (!opts.skipRender) hooks.renderAll();
    if (refresh && !state.lock && !state.batch && !state.queueRunning && !opts.skipCompetitionRefresh) {
      hooks.refreshCompetition({ alreadyCleared: true });
    }
    return true;
  }

  // Scenario 2 (Stage 4): read-only GET api/multi/scenario-two (version, systems, species site readouts, creation racks and
  // 2.5 m ground arrays). Accepted data, in-flight request and failure are each tied to rootKey() so stale revisions never
  // show, a failed read never retries in a loop, and late replies for an older revision are ignored. Passing force = true
  // (e.g. clicking Try again or reopening the Rack tab) clears a prior failure for this revision and attempts one fresh read.
  export async function ensureScenarioTwo(force = false) {
    if (!state.view || state.inspection || !isScenarioTwoWoodland()) {
      state.scenarioTwo = null;
      state.scenarioTwoDataKey = null;
      state.scenarioTwoPendingKey = null;
      state.scenarioTwoFailedKey = null;
      state.scenarioTwoError = null;
      state.scenarioTwoRequest += 1;
      return null;
    }
    const key = rootKey();
    if (!key) return null;
    if (state.scenarioTwoDataKey === key && state.scenarioTwo) return state.scenarioTwo;
    if (state.scenarioTwoPendingKey === key) return null;
    if (!force && state.scenarioTwoFailedKey === key) return null;
    if (state.lock) return null; // a busy page is fine: fencedFetch waits for the command to end
    const req = ++state.scenarioTwoRequest;
    state.scenarioTwoPendingKey = key;
    state.scenarioTwoFailedKey = null;
    state.scenarioTwoError = null;
    let response;
    try {
      response = await fencedFetch('api/multi/scenario-two', { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
    } catch (failure) {
      if (req !== state.scenarioTwoRequest || key !== rootKey()) return null;
      state.scenarioTwoPendingKey = null;
      state.scenarioTwoFailedKey = key;
      state.scenarioTwoError = 'Scenario 2 site readings are unavailable right now.';
      drawLateData('scenarioTwo');
      return null;
    }
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (req !== state.scenarioTwoRequest || key !== rootKey()) return null;
    state.scenarioTwoPendingKey = null;
    if (response.status === 200 && payload && sameFence(payload.fence, currentFence())) {
      state.scenarioTwo = payload;
      state.scenarioTwoDataKey = key;
      state.scenarioTwoFailedKey = null;
      state.scenarioTwoError = null;
      drawLateData('scenarioTwo');
      return payload;
    }
    state.scenarioTwoFailedKey = key;
    state.scenarioTwoError = (payload && payload.refusal && payload.refusal.message)
      ? payload.refusal.message
      : 'Scenario 2 site readings are unavailable right now.';
    drawLateData('scenarioTwo');
    return null;
  }

  // C-FENCE read of GET api/multi/stand overview (populates mini-map stems & whole-stand summaries only if fence matches).
  export async function syncStandOverview() {
    if (!state.view) return null;
    try {
      const response = await fetch('api/multi/stand', { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
      if (response.status !== 200) return null;
      const overview = await response.json();
      if (!overview || !overview.fence || !state.view) return null;
      if (JSON.stringify(overview.fence) !== JSON.stringify(currentFence())) return null;
      // The mini-map reads overview labels directly. Keep the response intact and give the in-page overview display names.
    state.standOverview = {
      ...overview,
      areas: overview.areas.map((area) => ({ ...area, label: area.displayLabel || area.label })),
    };
      if (typeof overview.hasUnsavedProgress === 'boolean') state.hasUnsavedProgress = overview.hasUnsavedProgress;
      if (overview.experimentBadge) state.experimentBadge = overview.experimentBadge;
      hooks.renderAll();
      return overview;
    } catch {
      return null;
    }
  }

  // C-FENCE split frame composer: pairs GET api/multi/stand (overview) + GET api/multi/stand?lanes=... (lane-filtered
  // detail for active lane + immediate neighbours, or 1 lane when singleLaneMode is on). Verifies byte-identical fence
  // equality (JSON.stringify(f1) === JSON.stringify(f2)); on any mismatch discards BOTH responses and re-reads.
  export async function fetchMultiStandCFence(activeAreaId, singleLaneMode) {
    for (let attempt = 0; attempt < 3; attempt++) {
      let ovRes;
      try {
        ovRes = await fetch('api/multi/stand', { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
      } catch (err) {
        return { kind: 'transport', detail: String((err && err.message) || err) };
      }
      let overview = null;
      try { overview = await ovRes.json(); } catch { overview = null; }
      if (ovRes.status === 503 && overview && overview.code === 'MultiViewPayloadBudgetExceeded') {
        return { kind: 'budget', status: 503, budget: overview };
      }
      if (ovRes.status !== 200 || !overview || !overview.fence || !Array.isArray(overview.areas)) {
        return { kind: 'transport', detail: 'HTTP ' + ovRes.status };
      }
      if (overview.areas.length <= 2) {
        return { kind: 'two-area', overview };
      }

      const lanesList = visibleLaneIds(overview.areas, activeAreaId, Boolean(singleLaneMode), window.innerWidth);
      const f = overview.fence;
      const qs = 'lanes=' + encodeURIComponent(lanesList.join(',')) +
        '&sessionId=' + encodeURIComponent(f.sessionId) +
        '&planStateRevision=' + encodeURIComponent(String(f.planStateRevision)) +
        '&ecologicalYear=' + encodeURIComponent(String(f.source.ecologicalYear)) +
        '&annualRevision=' + encodeURIComponent(String(f.source.annualRevision)) +
        '&workRevision=' + encodeURIComponent(String(f.source.workRevision));

      let lnRes;
      try {
        lnRes = await fetch('api/multi/stand?' + qs, {
          method: 'GET',
          cache: 'no-store',
          credentials: 'omit',
          redirect: 'error',
        });
      } catch (err) {
        return { kind: 'transport', detail: String((err && err.message) || err) };
      }
      let lanesPayload = null;
      try { lanesPayload = await lnRes.json(); } catch { lanesPayload = null; }
      if (lnRes.status === 503 && lanesPayload && lanesPayload.code === 'MultiViewPayloadBudgetExceeded') {
        return { kind: 'budget', status: 503, budget: lanesPayload };
      }
      if (lnRes.status === 200 && lanesPayload && lanesPayload.fence && lanesPayload.view &&
          JSON.stringify(overview.fence) === JSON.stringify(lanesPayload.fence)) {
        // Malformed or unsupported lane data is an ordinary read failure: nothing has been published yet.
        try {
          expandCompactLanePayload(lanesPayload);
        } catch (err) {
          return { kind: 'transport', detail: String((err && err.message) || err), unreadableLaneData: true };
        }
        return { kind: 'ok', overview, lanesPayload, requestedLanes: lanesList };
      }
      // Fence moved concurrently between overview and lane read: discard both and retry cleanly.
    }
    return { kind: 'transport', detail: 'C-FENCE fence mismatch persisted across retries' };
  }

  // Composes a >=3-area frame strictly from byte-identical C-FENCE overview + lane-filtered responses.
  export function applyComposedStandFrame(overview, lanesPayload, keepOverlap, preferredAreaId, beforePublish) {
    if (!overview || !overview.fence || !lanesPayload || !lanesPayload.fence || !lanesPayload.view) return false;
    if (JSON.stringify(overview.fence) !== JSON.stringify(lanesPayload.fence)) return false;
    // Check the whole frame against the schema before touching any state; a malformed frame keeps the last good one intact.
    try {
      expandCompactLanePayload(lanesPayload);
    } catch {
      return false;
    }
    if (!Array.isArray(overview.areas)) return false;
    beforePublish?.();
    // The mini-map reads overview labels directly. Keep the response intact and give the in-page overview display names.
    state.standOverview = {
      ...overview,
      areas: overview.areas.map((area) => ({ ...area, label: area.displayLabel || area.label })),
    };
    if (preferredAreaId && lanesPayload.view.areas && lanesPayload.view.areas.some((a) => a.areaId === preferredAreaId)) {
      state.areaId = preferredAreaId;
    }
    const composed = {
      view: lanesPayload.view,
      scenes: lanesPayload.scenes,
      stage4: lanesPayload.stage4,
      ecology: lanesPayload.ecology,
      labels: overview.labels || state.labels,
      historyTruncated: lanesPayload.historyTruncated,
      totalRecordedYears: lanesPayload.totalRecordedYears,
      reviewPreview: overview.reviewPreview,
      projectionCompacted: lanesPayload.projectionCompacted,
      stage4Compacted: lanesPayload.stage4Compacted,
      payloadBudgetExceeded: false,
      economyEnabled: lanesPayload.economyEnabled,
      economy: lanesPayload.economy,
      hasUnsavedProgress: lanesPayload.hasUnsavedProgress,
      experimentBadge: overview.experimentBadge || state.experimentBadge,
      recipe: 'recipe' in lanesPayload ? lanesPayload.recipe : overview.recipe,
    };
    // The composed frame reuses the lane members checked above, so it is published without a second check.
    publishPayload(composed, keepOverlap);
    return true;
  }

  // Fetches and applies a C-FENCE lane-filtered frame for >=3-area stands with monotonic request superseding.
  // options.beforePublish runs only after the frame has passed every check, just before it replaces the last good one.
  export async function refreshMultiStandFrame(activeAreaId, singleLaneMode, what, options) {
    const opts = options || {};
    const req = ++state.laneRequest;
    state.laneReadOwed = true;
    const outcome = await fetchMultiStandCFence(activeAreaId, singleLaneMode);
    if (req !== state.laneRequest) return { kind: 'superseded' };
    if (outcome.kind === 'ok') {
      const applied = applyComposedStandFrame(outcome.overview, outcome.lanesPayload, Boolean(opts.keepOverlap), activeAreaId, opts.beforePublish);
      return applied ? outcome : { kind: 'transport', detail: 'C-FENCE frame fence mismatch' };
    }
    if (outcome.kind === 'budget' && !opts.silentBudget) {
      showBudgetExceeded(what || 'Read racks', outcome.budget);
    }
    return outcome;
  }

  export function showBudgetExceeded(what, budgetPayload) {
    const bytes = budgetPayload && typeof budgetPayload.bytes === 'number' ? budgetPayload.bytes : 0;
    const budget = budgetPayload && typeof budgetPayload.budget === 'number' ? budgetPayload.budget : 0;
    showAlert([
      el('p', { class: 'alert-title' }, 'Reply too large: ' + what),
      el('p', { 'data-refusal-code': 'MultiViewPayloadBudgetExceeded' },
        'The reply was too large to show (HTTP 503): its size of ' + bytes + ' B is over the active ' + budget + ' B limit. The last good view is kept.'),
      rereadButton(),
    ]);
  }

  // The ordinary read-failure alert (also shown by Re-read): the last good view stays on screen.
  export function showReadFailure() {
    if (state.lock) showLockAlert('The re-read got no answer from the local session process. Try again.');
    else showAlert([el('p', { class: 'alert-title' }, 'The local session process did not answer the read.'), rereadButton()]);
  }

  // Checks a whole frame from a direct (non lane-filtered) response against the schema and publishes it only when it
  // passes. A malformed frame publishes nothing, shows the ordinary read-failure alert and returns false.
  export function applyPayload(payload, keepOverlap, beforePublish) {
    try {
      expandCompactLanePayload(payload);
    } catch {
      showReadFailure();
      return false;
    }
    beforePublish?.();
    publishPayload(payload, keepOverlap);
    return true;
  }

  // Publishes a frame that has already passed the schema check.
  function publishPayload(payload, keepOverlap) {
    const yearTag = (view) => (view ? view.sessionId + ':' + view.source.annualRevision : null);
    const prevYearTag = yearTag(state.view);
    const prevTreeTag = state.view ? (state.view.sessionId + ':' + state.view.source.annualRevision + ':' + state.view.source.workRevision) : null;
    const prevSessionId = state.view ? state.view.sessionId : null;
    state.laneReadOwed = false;
    if (prevSessionId !== payload.view.sessionId) clearGroundPin();
    state.view = payload.view;
    state.scenes = payload.scenes || {};
    state.stage4 = payload.stage4 || null;
    state.ecology = payload.ecology || null;
    if (typeof payload.economyEnabled === 'boolean') state.economyEnabled = payload.economyEnabled;
    state.economy = state.economyEnabled ? (payload.economy || null) : null;
    if (typeof payload.hasUnsavedProgress === 'boolean') state.hasUnsavedProgress = payload.hasUnsavedProgress;
    if ('recipe' in payload) state.recipe = payload.recipe || null;
    // A command reply carries only Core's unprefixed badge, so it never downgrades the host badge of the same session
    // (store.js badgeAfterReply; Repair 1, REV-01: a reloaded or loaded Scenario 1 Replica stays the replica).
    state.experimentBadge = badgeAfterReply(state.experimentBadge, prevSessionId, payload);
    if (state.standOverview && (!state.view || !Array.isArray(state.standOverview.areas) || state.standOverview.areas.length < 3 ||
        JSON.stringify(state.standOverview.fence) !== JSON.stringify(currentFence()))) {
      state.standOverview = null;
    }
    if (payload.labels) state.labels = payload.labels;
    if (typeof payload.historyTruncated === 'boolean') state.historyTruncated = payload.historyTruncated;
    if (typeof payload.payloadBudgetExceeded === 'boolean') state.payloadBudgetExceeded = payload.payloadBudgetExceeded;
    if (typeof payload.totalRecordedYears === 'number') state.totalRecordedYears = payload.totalRecordedYears;
    if (payload.reviewPreview) state.reviewPreview = payload.reviewPreview;
    const nextTreeTag = state.view ? (state.view.sessionId + ':' + state.view.source.annualRevision + ':' + state.view.source.workRevision) : null;
    if (prevTreeTag && nextTreeTag !== prevTreeTag) {
      state.structureRequest++;
      state.structureLoading = false;
      state.structure = null;
      state.structureRootTag = null;
      // Inspect Cell: a reading still on its way belongs to the woodland before this one. Its late reply is ignored whatever it
      // says, and the panel asks for a cell again. A reading already shown stays through work in the same year only.
      state.cellPick += 1;
      state.cellLoading = false;
      if (yearTag(payload.view) !== prevYearTag) state.cellDetail = null;
    }
    if (state.cellDetail && !state.cellDetail.missing &&
        !groundCell(state.cellDetail.areaId, state.cellDetail.column, state.cellDetail.row)) {
      state.cellDetail = null;
    }
    if (state.selectedJuvenile && !juvenileById(state.selectedJuvenile.juvenileId)) {
      state.selectedJuvenile = null;
    }
    if (!areaView(state.areaId)) state.areaId = state.view.areas.length > 0 ? state.view.areas[0].areaId : null;
    for (const areaId of Object.keys(state.selected)) {
      if (areaView(areaId) && !treeIn(areaId, state.selected[areaId])) delete state.selected[areaId];
    }
    if (!keepOverlap) state.overlap = null;
    const target = state.competitionTarget;
    if (target && !livingIn(target.areaId, target.treeId)) hooks.clearCompetition();
    const refresh = state.competitionTarget !== null && state.competitionTag !== hooks.competitionTag();
    if (refresh && !state.batch) state.competition = null;
    hooks.reconcileDrafts();
    hooks.renderAll();
    // A running order queue sends its next edit straight away, which would make this read's fence stale before the server
    // sees it. The queue asks for one read itself when it ends (commands.js refreshCompetitionAfterQueue).
    if (refresh && !state.lock && !state.batch && !state.queueRunning) hooks.refreshCompetition({ alreadyCleared: true });
    if (prevTreeTag && nextTreeTag !== prevTreeTag && !state.lock && !state.batch && !state.queueRunning &&
        byId('side').getAttribute('data-pane') === 'details') {
      hooks.refreshStructure();
    }
  }

  // options.onUnconfirmed(kind): called after the page has locked commands because the command's outcome is unknown (no
  // confirmed reply, or a 503 payload-budget reply that may follow a committed command); options.unconfirmedNote is added
  // to that lock's text.
  // options.onRefreshFailed(payload, kind): for a caller that must still act when the command COMMITTED but the frame read
  // after it failed (kind: the refresh outcome kind, or 'read' for a malformed direct frame). With it, run() shows no
  // "Rack refresh failed" alert and calls it instead of onCommitted; without it, behaviour is unchanged.
  export async function run(path, body, what, onCommitted, focusAfter, options) {
    if (!state.view || refusedByLock(what) || state.busy) return;
    const onRefreshFailed = options && options.onRefreshFailed;
    const unconfirmedNote = options && options.unconfirmedNote ? ' ' + options.unconfirmedNote : '';
    state.busy = true;
    document.documentElement.classList.add('busy');
    let outcome;
    let postAction = null;
    let refreshFailure = null;
    let deltaApplied = false;
    let deltaUpdatedReview = false;
    try {
      let sendBody = body;
      if (DELTA_COMMAND_PATHS.has(path) && body && typeof body === 'object' && !('replyMode' in body)) {
        sendBody = { ...body, replyMode: 'delta' };
        if (state.competitionTarget) {
          sendBody.competitionTarget = { areaId: state.competitionTarget.areaId, treeId: state.competitionTarget.treeId };
        }
      }
      // We need only the receipt when the checked frame comes from separate rack reads.
      const executionOnly = path === 'api/multi/plan/execute' && isMultiLaneStand();
      outcome = await call(path, sendBody, executionOnly);
      if (outcome.kind === 'ok') {
        clearAlert();
        state.lastWasReplay = Boolean(outcome.payload.execution && outcome.payload.execution.replayed);
        if (outcome.payload.replyMode === 'delta') {
          if (applyCommandDelta(outcome.payload, { skipRender: true })) {
            deltaApplied = true;
            deltaUpdatedReview = Boolean(outcome.payload.reviewPreview);
          } else {
            // Revision/session mismatch or unreadable delta: fall back to a full stand read.
            if (isMultiLaneStand()) {
              const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, what);
              if (frame.kind !== 'ok') {
                if (onRefreshFailed) refreshFailure = frame.kind;
                else {
                  if (frame.kind !== 'budget' && frame.kind !== 'superseded') {
                    showAlert([el('p', { class: 'alert-title' }, 'Rack refresh failed after ' + what + '.'), rereadButton()]);
                  }
                  return;
                }
              }
            } else {
              const reread = await call('api/multi/view');
              if (reread.kind !== 'ok' || !applyPayload(reread.payload, false)) {
                if (onRefreshFailed) refreshFailure = 'read';
                else {
                  if (reread.kind === 'budget') showBudgetExceeded(what, reread.budget);
                  else showReadFailure();
                  return;
                }
              }
            }
          }
          postAction = refreshFailure ? 'refreshFailed' : 'ok';
        } else {
          // Let Execute attach its receipt to the checked frame before the open plan draws.
          const beforePublish = options?.beforePublish && (() => options.beforePublish(outcome.payload));
          const useLaneReads = executionOnly || isMultiLaneStand() || (outcome.payload.view && outcome.payload.view.areas && outcome.payload.view.areas.length >= 3);
          if (useLaneReads) {
            const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, what, { beforePublish });
            if (frame.kind !== 'ok') {
              if (onRefreshFailed) {
                refreshFailure = frame.kind;
              } else {
                if (frame.kind !== 'budget' && frame.kind !== 'superseded') {
                  showAlert([el('p', { class: 'alert-title' }, 'Rack refresh failed after ' + what + '.'), rereadButton()]);
                }
                return;
              }
            }
          } else if (!applyPayload(outcome.payload, false, beforePublish)) {
            // The command was answered but its view could not be read: the read-failure alert is already shown.
            if (onRefreshFailed) refreshFailure = 'read';
            else return;
          }
          postAction = refreshFailure ? 'refreshFailed' : 'ok';
        }
      } else if (outcome.kind === 'refused') {
        const useLaneReads = isMultiLaneStand() || (outcome.payload.view && outcome.payload.view.areas && outcome.payload.view.areas.length >= 3);
        if (useLaneReads) {
          const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, what);
          if (frame.kind !== 'ok') {
            // The refusal itself changed nothing, but the re-read failed: show the read failure, not a stale refusal.
            if (frame.kind !== 'budget' && frame.kind !== 'superseded') showReadFailure();
            return;
          }
        } else if (!applyPayload(outcome.payload, false)) {
          return;
        }
        postAction = 'refused';
      }
    } finally {
      state.busy = false;
      document.documentElement.classList.remove('busy');
    }
    // Drawn after busy ends: this is the action's only full render, so nothing on it may be left as it looks mid-command.
    if (deltaApplied) hooks.renderAll();
    if (postAction === 'refreshFailed') {
      // Committed, but the page could not read the result: the caller decides what to do and what to tell the player.
      onRefreshFailed(outcome.payload, refreshFailure);
    } else if (postAction === 'ok') {
      if (onCommitted) onCommitted(outcome.payload);
      if (focusAfter) keepFocusOr(focusAfter);
      if (!deltaUpdatedReview) hooks.refreshReviewPreview();
      if (state.historyOpen) hooks.loadHistoryIndex(null, false);
      // A chained action needs both a confirmed command and a readable replacement frame.
      return outcome.payload;
    } else if (postAction === 'refused') {
      if (state.lock) showLockAlert('Refused: ' + what + '. Nothing changed.');
      else showRefusal(what, outcome.payload.refusal);
      hooks.refreshReviewPreview();
    } else if (outcome.kind === 'budget') {
      // The host runs a command before it applies the response size limit, so this 503 can replace the reply of a command
      // that DID commit. It is an unknown outcome (never the read-only "last good view is kept" case): lock until a re-read.
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state', mutationBudgetDetail(what) + unconfirmedNote);
      if (options && options.onUnconfirmed) options.onUnconfirmed('budget');
    } else if (outcome.kind === 'guard') {
      showGuardRefusal(what, outcome.status, outcome.error);
    } else if (outcome.kind === 'locked') {
      showLockAlert('Not sent: ' + what + '.');
    } else {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        what + ': no confirmed result was received. Do not assume that it happened, or that it did not.' + unconfirmedNote);
      if (options && options.onUnconfirmed) options.onUnconfirmed(outcome.kind);
    }
  }

  // The lock text after a command whose reply was replaced by HTTP 503 MultiViewPayloadBudgetExceeded: the engine may have
  // applied the command before the host found the reply too large, so nothing about its outcome is claimed.
  export function mutationBudgetDetail(what) {
    return what + ': the engine\'s reply was larger than the active size limit (HTTP 503), and the ' +
      'command may already have been applied before the reply was refused. Do not assume that it happened, or that it did not.';
  }

  // ---- priority-ranked grouped non-blocking alerts, announcements and the re-read lock --------------------------------

  let alertRenderSig = '';
  let manualAlertSeq = 0;
  let announceTimer = 0;

  function plainTextOfParts(parts) {
    return (parts || [])
      .map((part) => (typeof part === 'string' ? part : (part && part.textContent ? part.textContent : '')))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  export function buildAlertItems() {
    const items = [];
    const view = state.view;
    const dismissed = state.dismissedAlerts || {};
    const manual = state.manualAlert && !(state.manualAlert.id === 'lock' && !state.lock) ? state.manualAlert : null;

    // 1. Blocking (persistent explanation + corrective action).
    // Direct user-action refusals / lock overrides rank first and deduplicate passive built-in notices with the same id.
    if (manual && manual.tier === 'blocking') {
      items.push(manual);
    }
    if (state.lock && !(manual && manual.id === 'lock')) {
      items.push({
        id: 'lock',
        tier: 'blocking',
        title: state.lock.title,
        text: state.lock.detail + ' Every command stays unavailable until a re-read of the current state succeeds.',
        action: { label: 'Re-read current state', kind: 'reread' },
        dismissible: false,
      });
    }
    if (view && readoutState() === 'unavailable' && !(manual && manual.id === 'readout-unavailable')) {
      items.push({
        id: 'readout-unavailable',
        tier: 'blocking',
        title: READINGS_UNAVAILABLE,
        text: 'Approve and Execute are withdrawn until a fresh re-read succeeds.',
        action: { label: 'Re-read current state', kind: 'reread' },
        dismissible: false,
      });
    }

    // 2. Attention Required (warning + direct Work Plan link)
    if (manual && manual.tier === 'attention') {
      items.push(manual);
    }
    if (view) {
      if (isEconomyEnabled() && state.economy && state.economy.activeQuote && !state.economy.activeQuote.isEligible) {
        items.push({
          id: 'economy-ineligible',
          tier: 'attention',
          title: 'Work Plan blocked: cash or landowner hours',
          text: state.economy.activeQuote.upfrontCashVerdict || 'Review Work Plan costs or switch tasks before approving.',
          action: { label: 'Open Work Plan', kind: 'plan' },
          dismissible: false,
        });
      }
      const nApproved = (view.approved ? view.approved.orders.length : 0) +
        approvedPrunes().length + approvedClears().length + approvedPlantings().length + approvedSalvage().length;
      const nPending = view.pending.length +
        pendingPrunes().length + pendingClears().length + pendingPlantings().length + pendingSalvage().length;
      if (nApproved > 0) {
        items.push({
          id: 'unfinished-approved',
          tier: 'attention',
          title: plural(nApproved, 'approved order', 'approved orders') + ' awaiting Execute',
          text: 'Nothing executed yet — open Work Plan to execute or cancel approval.',
          action: { label: 'Open Work Plan', kind: 'plan' },
          dismissible: false,
        });
      } else if (nPending > 0) {
        items.push({
          id: 'unfinished-pending',
          tier: 'attention',
          title: plural(nPending, 'pending order', 'pending orders') + ' in Work Plan',
          text: 'Not approved yet (zero ecology changed) — review and approve in Work Plan.',
          action: { label: 'Open Work Plan', kind: 'plan' },
          dismissible: false,
        });
      }
    }

    // 3. Significant Event (grouped notice with direct map navigation; never one popup per stem)
    if (manual && manual.tier === 'event') {
      items.push(manual);
    }
    if (view) {
      const natural = naturalProcesses();
      const end = view.source.ecologicalYear;
      const start = state.lastSkip?.destinationYear === end ? state.lastSkip.startYear : end - 1;
      const storm = natural?.latestStorm;
      const mast = natural?.latestOakMast;
      for (const event of [
        storm && { id: 'windstorm-' + storm.year, year: storm.year, title: 'Windstorm · Year ' + storm.year,
          text: plural(storm.fallenStems, 'fallen stem', 'fallen stems') + ' · wind blew towards ' + (Math.round(storm.directionDegrees) % 360) + '°.' },
        mast && { id: 'oak-mast-' + mast.year, year: mast.year, title: 'Oak mast · Year ' + mast.year,
          text: mast.onMapDelivered + ' local and ' + mast.nearbyDelivered + ' nearby acorns delivered by jays.' },
      ]) {
        if (event && event.year > start && !dismissed[event.id]) {
          items.push({ ...event, tier: 'event', action: { label: 'View History', kind: 'history' }, dismissible: true });
        }
      }
    }
    if (view && Array.isArray(view.annualHistory) && view.annualHistory.length > 0) {
      const latest = view.annualHistory[view.annualHistory.length - 1];
      if (latest && latest.yearAfter === view.source.ecologicalYear) {
        const affected = (latest.areas || []).map((a) => ({ ...a,
          naturalDeaths: (a.naturalDeaths || []).filter((death) => death.cause !== 'windthrow') }))
          .filter((a) => a.naturalDeaths.length > 0);
        const totalDeaths = affected.reduce((sum, a) => sum + a.naturalDeaths.length, 0);
        const evId = 'event-deaths-y' + latest.yearAfter + '-r' + view.source.annualRevision;
        if (totalDeaths > 0 && !dismissed[evId]) {
          items.push({
            id: evId,
            tier: 'event',
            title: 'Year ' + latest.yearBefore + ' → ' + latest.yearAfter + ': ' + plural(totalDeaths, 'natural death', 'natural deaths') + ' across ' + plural(affected.length, 'rack', 'racks'),
            text: 'Grouped annual mortality notice (' + affected.map((a) => areaName(a.areaId) + ': ' + a.naturalDeaths.length).join(', ') + ').',
            action: { label: 'Focus ' + areaName(affected[0].areaId), kind: 'focus-area', areaId: affected[0].areaId },
            dismissible: true,
          });
        }
      }
    }

    // 4. Information (quiet non-blocking notices)
    if (manual && manual.tier === 'info') {
      items.push(manual);
    }
    if (view && state.lastSkip && state.lastSkip.destinationYear === view.source.ecologicalYear) {
      const skipId = 'info-skip-y' + state.lastSkip.destinationYear + '-r' + view.source.annualRevision;
      if (!dismissed[skipId]) {
        items.push({
          id: skipId,
          tier: 'info',
          title: 'Skipped Year ' + state.lastSkip.startYear + ' → ' + state.lastSkip.destinationYear,
          // A multi-cycle skip carries its own plain-English summary (panels/time-history.js).
          text: state.lastSkip.summaryText ||
            ((state.lastSkip.isObservationPeriod ? 'Quiet observation period. ' : 'Review interval. ') + reviewStopText(state.lastSkip.stopReason)),
          action: { label: 'View History', kind: 'history' },
          dismissible: true,
        });
      }
    }

    // Clean extension slot for upcoming Part 2 features (inspection-only blocking, grouped windstorms, mast years).
    for (const ext of (state.extensionAlerts || [])) {
      if (!ext || !ext.id || dismissed[ext.id]) continue;
      if (ext.tier in ALERT_TIERS) items.push(ext);
    }

    items.sort((a, b) => (ALERT_TIERS[a.tier]?.rank || 99) - (ALERT_TIERS[b.tier]?.rank || 99));
    return items;
  }

  function renderAlertAction(action, itemId) {
    if (!action) return null;
    return el('button', {
      type: 'button',
      class: 'small secondary alert-action-btn',
      'data-alert-action': action.kind,
      'data-area-id': action.areaId || null,
      'data-focus-key': 'alert-act:' + itemId + ':' + action.kind,
    }, action.label);
  }

  function renderAlertRow(item, isPrimary) {
    const meta = ALERT_TIERS[item.tier] || ALERT_TIERS.info;
    // Insert real caller-supplied nodes directly (never cloneNode) so direct listeners and focusTarget survive intact.
    const body = item.parts && item.parts.length > 0
      ? el('div', { class: 'alert-custom-parts' }, ...item.parts)
      : el('span', { class: 'alert-msg' },
        el('strong', { class: 'alert-title' }, item.title),
        item.text ? ' — ' + item.text : '');
    const controls = el('div', { class: 'alert-controls' },
      renderAlertAction(item.action, item.id),
      item.dismissible ? el('button', {
        type: 'button',
        class: 'link-button small-link alert-dismiss',
        'data-alert-action': 'dismiss',
        'data-alert-id': item.id,
        'data-focus-key': 'alert-dismiss:' + item.id,
        'aria-label': 'Dismiss ' + meta.label + ' notice',
      }, '× Dismiss') : null);
    return el('div', {
      class: 'alert-item alert-tier-' + item.tier + (isPrimary ? ' alert-primary' : ''),
      role: item.tier === 'blocking' ? 'alert' : null,
      'data-alert-tier': item.tier,
      'data-alert-id': item.id,
    },
    el('span', { class: 'alert-tier-pill alert-pill-' + item.tier },
      el('span', { 'aria-hidden': 'true' }, meta.icon), ' ', meta.badge),
    body,
    controls);
  }

  function alertSignature(items) {
    return items.map((it) => [
      it.id,
      it.tier,
      it.title || '',
      it.text || '',
      it.seq || 0,
      it.dismissible ? 1 : 0,
      it.action ? (it.action.kind + ':' + (it.action.areaId || '')) : '',
    ].join('|')).join(';') + '#exp=' + (state.alertsExpanded ? 1 : 0);
  }

  export function renderAlertStrip(options) {
    const box = byId('alert');
    if (!box) return;
    const opts = options || {};
    const items = buildAlertItems();
    const sig = alertSignature(items);
    const alreadyShown = box.classList.contains('shown');
    if (!opts.force && sig === alertRenderSig && ((items.length === 0 && !alreadyShown) || (items.length > 0 && alreadyShown))) {
      return;
    }

    const focused = document.activeElement;
    const wasInside = Boolean(focused && focused !== document.body &&
      (focused === box || (box.contains && box.contains(focused))));
    const savedKey = wasInside && focused.getAttribute ? focused.getAttribute('data-focus-key') : null;
    const savedNode = wasInside && !savedKey && focused !== box ? focused : null;

    alertRenderSig = sig;
    if (items.length === 0) {
      box.replaceChildren();
      box.classList.remove('shown');
      box.removeAttribute('data-top-tier');
      state.alertsExpanded = false;
      if (wasInside || opts.restoreFocus) {
        const fallback = byId('reread');
        if (fallback && !fallback.disabled) fallback.focus();
      }
      return;
    }
    const top = items[0];
    box.classList.add('shown');
    box.setAttribute('data-top-tier', top.tier);

    // Group counts by priority tier so players see everything at a glance without modal chains.
    const counts = { blocking: 0, attention: 0, event: 0, info: 0 };
    for (const it of items) {
      if (it.tier in counts) counts[it.tier] += 1;
    }
    const summaryChips = [];
    for (const tierKey of ['blocking', 'attention', 'event', 'info']) {
      if (counts[tierKey] > 0) {
        const meta = ALERT_TIERS[tierKey];
        summaryChips.push(el('span', { class: 'alert-group-chip alert-pill-' + tierKey, 'data-alert-group': tierKey },
          el('span', { 'aria-hidden': 'true' }, meta.icon), ' ' + meta.label + ' (' + counts[tierKey] + ')'));
      }
    }

    const headerBar = el('div', { class: 'alert-bar-top' },
      renderAlertRow(top, true),
      el('div', { class: 'alert-bar-meta' },
        items.length > 1 ? el('span', { class: 'alert-group-summary', 'aria-label': 'Grouped alert counts' }, ...summaryChips) : null,
        items.length > 1 ? el('button', {
          type: 'button',
          id: 'alerts-expand',
          class: 'link-button small-link',
          'data-alert-action': 'toggle-expand',
          'data-focus-key': 'alert-expand',
          'aria-expanded': String(Boolean(state.alertsExpanded)),
        }, state.alertsExpanded ? 'Hide alerts ▴' : 'All alerts (' + items.length + ') ▾') : null,
        el('button', {
          type: 'button',
          class: 'link-button small-link alert-history-link',
          'data-alert-action': 'history',
          'data-focus-key': 'alert-history',
        }, '◷ History')));

    const children = [headerBar];
    if (state.alertsExpanded && items.length > 1) {
      children.push(el('div', { class: 'alert-expanded-list', role: 'list', 'aria-label': 'All active alerts in priority order' },
        ...items.slice(1).map((item) => renderAlertRow(item, false))));
    }
    box.replaceChildren(...children);

    if (wasInside || opts.restoreFocus) {
      if (savedKey) {
        const nextBtn = box.querySelector('[data-focus-key="' + CSS.escape(savedKey) + '"]');
        if (nextBtn && !nextBtn.disabled) { nextBtn.focus(); return; }
      }
      if (savedNode && savedNode.isConnected && !savedNode.disabled) {
        savedNode.focus();
        return;
      }
      const firstControl = box.querySelector('button');
      if (firstControl && !firstControl.disabled) firstControl.focus();
      else box.focus();
    }
  }

  export function dismissAlert(alertId) {
    if (!alertId) return;
    if (state.manualAlert && state.manualAlert.id === alertId) {
      state.manualAlert = null;
    } else {
      state.dismissedAlerts[alertId] = true;
    }
    renderAlertStrip({ force: true, restoreFocus: true });
  }

  export function clearAlert() {
    state.manualAlert = null;
    renderAlertStrip({ force: true });
  }

  export function showAlert(parts, focusTarget, options) {
    const opts = options || {};
    const tier = opts.tier && opts.tier in ALERT_TIERS ? opts.tier : 'blocking';
    const cleanParts = (parts || []).filter((part) => part !== null && part !== undefined);
    const dismissible = opts.dismissible !== undefined ? Boolean(opts.dismissible) : (state.lock === null);
    manualAlertSeq += 1;
    state.manualAlert = {
      id: opts.id || ('manual-' + manualAlertSeq),
      seq: manualAlertSeq,
      tier,
      parts: cleanParts,
      dismissible,
    };
    renderAlertStrip({ force: true });
    if (tier === 'blocking' && !opts.silentAnnounce) {
      const spoken = plainTextOfParts(cleanParts);
      if (spoken) announce(spoken);
    }
    const box = byId('alert');
    if (box) (focusTarget || box).focus();
  }

  export function announce(message) {
    const region = byId('announce');
    if (!region) return;
    if (announceTimer) {
      clearTimeout(announceTimer);
      announceTimer = 0;
    }
    region.textContent = '';
    announceTimer = window.setTimeout(() => {
      announceTimer = 0;
      region.textContent = message;
    }, 50);
  }
  export function rereadButton() {
    const button = el('button', { type: 'button', class: 'small secondary', 'data-focus-key': 'alert-reread' }, 'Re-read current state');
    button.addEventListener('click', () => hooks.reread(true));
    return button;
  }

  export function recoveryFor(code) {
    switch (code) {
      case 'PlayerSourceStale':
      case 'PlayerPlanStateStale':
      case 'PlayerSessionMismatch':
        return 'The page now shows the current view. Review it, then try again.';
      case 'WorkReasonRequired':
        return 'Choose or write a reason for this tree, then add it again.';
      case 'WorkPlanAlreadyApproved':
        return 'Cancel the approved plan before editing the Work Plan.';
      case 'WorkPendingConsentRequired':
        return 'Open Advance Year to carry out the Work Plan, discard the orders or return to the plan.';
      case 'WorkPlanOpen':
        return 'Open Pending or Approved work exists in the Work Plan. Execute, cancel, or remove open orders first — Skip to Review never silently cancels open work.';
      case 'InvalidTargetYear':
        return 'Skip to Review advances between 1 and 5 ecological years per press. Re-read the preview target and try again.';
      case 'StandCannotAdvance':
        return 'Every rack has no living stems and no juvenile regeneration remaining.';
      case 'HistoryYearInvalid':
      case 'HistoryYearNotRecorded':
        return 'Select a recorded ecological year from the History index.';
      case 'WorkWouldLeaveNoLivingStems':
        return label('MultiLastLivingRefused') + '. Cancel the approved plan and approve a smaller one.';
      case 'MultiAreaWrongArea':
        return 'That target belongs to another rack. Focus its rack and try again.';
      case 'CropTreeRetained':
        return label('MultiCropFellRefused') + '.';
      case 'HabitatTreeRetained':
        return 'This is a retained Habitat Tree. Use Fell this tree on its card to confirm removing the designation first.';
      case 'HabitatTreePruneExcluded':
        return 'A retained Habitat Tree is not pruned for timber. Remove its Habitat designation first if you really mean to prune it.';
      case 'HabitatAlreadyPlannedForFell':
      case 'HabitatAlreadyPlannedForPrune':
        return 'Remove this tree from the Work Plan (or cancel the approved plan) before designating it as a Habitat Tree.';
      case 'BatchPruneNothingEligible':
        return 'No retained Crop Tree is eligible for a scheduled pruning lift now (see the reasons listed in the Work Plan).';
      case 'ContinuationNoLivingStems':
        return 'Every rack has no living tree, so there is no year to advance.';
      case 'Phase2CoordinatesInvalid':
        return 'Choose a finite map point inside the rack and try again.';
      case 'Phase2PointOutsideArea':
        return 'Pick a point strictly inside the focused rack boundary and try again.';
      case 'Phase2PointWithoutGroundCell':
        return 'That edge sliver has no modelled 2.5 m ground cell. Choose a point further inside the rack.';
      case 'Phase2DuplicateOrder':
        return 'An order of this kind is already queued at that exact point. Remove the existing order or pick a different point.';
      case 'Phase2SpeciesUnknown':
        return 'Choose Sessile Oak (sessile-oak) or European Beech (beech) and try again.';
      case 'PlantSpacingTooClose':
        return 'Click a ground square further from other saplings and planned plantings.';
      case 'PlantTooCloseToAdult':
        return 'Click a ground square further from living adult trees.';
      case 'ShelterNoTarget':
        return 'A shelter requires a living planted sapling (PJ) or a queued Plant order at that point.';
      case 'ShelterAlreadyPresent':
        return 'An active or queued shelter already protects that point.';
      case 'ClearCellNotInArea':
        return 'Choose a 2.5 m ground cell inside the focused rack.';
      case 'ClearDuplicateCell':
        return 'That ground cell is already queued for ClearUndergrowth.';
      case 'UnknownWorkOrder':
        return 'That pending order is no longer in the Work Plan. Review the current Work Plan.';
      case 'EconomyInsufficientCash':
        return 'Upfront cash must cover all external contractor and material costs before approval or execution. Expected timber revenue cannot pre-pay work and no borrowing is allowed.';
      case 'EconomyInsufficientLandownerAllowance':
        return 'Remaining annual landowner hours cannot cover the assigned tasks. Switch some tasks to Contractor or advance to next year to reset the ' +
          (state.economy && state.economy.annualLandownerAllowanceDisplay ? state.economy.annualLandownerAllowanceDisplay + ' ' : '') +
          'annual landowner allowance.';
      case 'EconomyFellContractorOnly':
        return 'Commercial production felling is contractor-only and cannot be assigned to Landowner.';
      case 'EconomyLandownerTaskIneligible':
        return 'That task is outside the low-risk landowner DIY boundary and must be performed by a Contractor.';
      case 'EconomyModelRequired':
        return 'Turn Money On to use economy views, quotes, or labour assignments.';
      case 'EconomyResetConfirmationRequired':
        return 'Confirm discarding unsaved progress before starting a fresh Year-0 session.';
      case 'SaveEconomyRequiresV3':
        return 'Built-in stands (MA-1 / MA-1-MIXED) cannot be saved while Money is On. Start a Forest Maker woodland to save with Money On (Save v3), or switch Money Off to save this stand.';
      case 'EconomyDispositionUnknown':
        return 'Choose Sell & Extract, Keep for Own Use, or Leave as Deadwood and try again.';
      case 'EconomyDeadwoodRequiresStage4':
        return 'Leave as Deadwood requires Stage 4 fallen-deadwood tracking, which is unavailable on this legacy stand.';
      case 'EconomyQuoteDrift':
      case 'EconomyApprovedQuoteMissing':
        return 'Cancel the approved plan, review the updated quote, and approve again.';
      case 'WoodlandUnsavedProgress':
        return 'Save the current woodland first or confirm discarding unsaved progress.';
      case 'MultiViewPayloadBudgetExceeded':
        return 'The view payload exceeded its byte limit; the previous valid view was kept.';
      default:
        return 'Review the current view, then choose again.';
    }
  }

  export function showRefusal(what, refusal) {
    showAlert([
      el('p', { class: 'alert-title' }, 'Refused: ' + what),
      // The refusal code is kept only as a data attribute for support: players (and the screen-reader announcement) get plain text.
      el('p', { 'data-refusal-code': refusal.code }, rackText(refusal.message)),
      el('p', null, label('MultiNothingChanged') + '. Current ecological year ' + state.view.source.ecologicalYear + '.'),
      el('p', null, recoveryFor(refusal.code)),
    ]);
  }

  export function showGuardRefusal(what, status, error) {
    showAlert([
      el('p', { class: 'alert-title' }, 'Refused by the local page server: ' + what),
      el('p', { 'data-refusal-code': error.code }, rackText(error.message) + ' (HTTP ' + status + ')'),
      el('p', null, 'The request did not reach the engine.'),
      rereadButton(),
    ]);
  }

  export function lockCommands(title, detail) {
    state.lock = { title, detail };
    state.lockCount += 1;
    hooks.renderAll();
    showLockAlert(null);
  }

  export function showLockAlert(extra) {
    const lock = state.lock;
    if (!lock) return;
    showAlert([
      el('p', { class: 'alert-title' }, lock.title),
      el('p', null, lock.detail),
      extra ? el('p', null, extra) : null,
      el('p', null, 'Every command stays unavailable until a re-read of the current state succeeds.'),
      rereadButton(),
    ], null, { tier: 'blocking', id: 'lock', dismissible: false });
  }

  export function refusedByLock(what) {
    if (!state.lock) return false;
    showLockAlert('Not sent: ' + what + '.');
    return true;
  }

  export function addAvailability() {
    const areaId = state.areaId;
    if (state.lock) return { ok: false, why: 'Re-read the current state before adding.' };
    if (state.view && state.view.approved) return { ok: false, why: 'The plan is approved, so editing is locked. Cancel the approved plan to change it.' };
    if (!currentReport()) return { ok: false, why: 'Waiting for the current competition reading.' };
    const eligible = draftOf(areaId).filter((id) => !blockedReason(areaId, id));
    if (eligible.length === 0) return { ok: false, why: 'Tick one or more competitors to add.' };
    return { ok: true, why: null, count: eligible.length };
  }

  export function renderCommandGate() {
    hooks.renderWalk?.();
    const blocked = state.lock !== null || state.batch !== null || state.queueRunning;
    const planLocked = Boolean(state.view && state.view.approved);
    for (const id of COMMAND_IDS) {
      const node = byId(id);
      if (node) node.disabled = blocked;
    }
    // The Work Plan shows Execute alongside Approve while the orders are still a draft.
    if (!planLocked) byId('execute').disabled = true;
    if (readoutState() === 'unavailable') for (const id of ['approve', 'execute']) byId(id).disabled = true;
    const econBlocked = isEconomyEnabled() && (!state.economy || (state.economy.activeQuote && !state.economy.activeQuote.isEligible));
    if (econBlocked) {
      if (!planLocked) byId('approve').disabled = true;
      else {
        byId('execute').disabled = true;
      }
    }
    const econToggle = byId('economy-toggle');
    if (econToggle) econToggle.disabled = state.batch !== null || state.queueRunning || state.lock !== null;
    for (const button of document.querySelectorAll('[data-remove]')) button.disabled = blocked;
    for (const button of document.querySelectorAll('[data-prune-remove]')) button.disabled = blocked;
    for (const button of document.querySelectorAll('[data-clear-remove]')) button.disabled = blocked;
    for (const button of document.querySelectorAll('[data-planting-remove], [data-plan-shelter]')) button.disabled = blocked;
    for (const button of document.querySelectorAll('[data-executor-value]')) button.disabled = blocked || planLocked;
    for (const button of document.querySelectorAll('[data-disposition-value]')) button.disabled = blocked || planLocked;
    if (!blocked) {
      hooks.renderPruneGate();
      byId('cell-clear-add').disabled = planLocked || !isPhase2();
      byId('cell-clear-remove').disabled = planLocked;
      byId('plant-queue').disabled = planLocked || !isPhase2() || !state.plantDraft || state.plantDraft.areaId !== state.areaId;
      byId('spot-queue').disabled = planLocked || !isPhase2() || !state.spotDraft || state.spotDraft.areaId !== state.areaId;
      byId('pj-shelter-add').disabled = planLocked || !isPhase2();
      byId('pj-shelter-remove').disabled = planLocked;
    }
    byId('add-button').disabled = state.batch !== null || state.queueRunning || !addAvailability().ok;
    byId('draft-clear').disabled = state.batch !== null || state.queueRunning || draftOf(state.areaId).length === 0;
    byId('reread').disabled = state.batch !== null || state.queueRunning;
    for (const button of document.querySelectorAll('[data-area]')) {
      if (button.classList.contains('area-tab')) button.disabled = state.batch !== null || state.queueRunning;
    }
    // Last, so nothing above can re-enable them: a Year-0 survey under inspection cannot advance time or execute work.
    if (state.inspection && !state.inspection.entry.canAdvanceTime) {
      for (const id of INSPECTION_LOCKED_IDS) {
        const node = byId(id);
        if (!node) continue;
        if (!node.hasAttribute('data-inspection-locked')) {
          node.setAttribute('data-inspection-locked', node.getAttribute('title') || '');
        }
        node.disabled = true;
        node.setAttribute('title', 'Not available in survey inspection mode — the survey cannot advance time');
      }
    } else {
      for (const id of INSPECTION_LOCKED_IDS) {
        const node = byId(id);
        if (!node || !node.hasAttribute('data-inspection-locked')) continue;
        const before = node.getAttribute('data-inspection-locked');
        if (before) node.setAttribute('title', before);
        else node.removeAttribute('title');
        node.removeAttribute('data-inspection-locked');
      }
    }
  }

  function keepFocusOr(id) {
    const active = document.activeElement;
    const usable = active && active !== document.body && active.isConnected && !active.closest('[hidden]') && !active.disabled;
    if (!usable) byId(id).focus();
  }

