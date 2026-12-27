// Tutorial checks (SPEC-multi-2d-tutorial-part1-v1 §5.1.4, TUT-P1-R04, R05).
// Read-only checks over a snapshot supplied by the runner. Counts, years and basal area come from the engine; a check only
// compares an engine value with a lesson constant (a count, a year, a species id). The first-thinning basal-area figures
// are guidance. Tutorial checks do not require a removal percentage.
import { basalAreaReduction } from '../store.js';

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function summaryOf(snapshot) {
  const view = snapshot && snapshot.view;
  return view && view.woodlandSummary ? view.woodlandSummary : null;
}

function sourceOf(snapshot) {
  const view = snapshot && snapshot.view;
  return view && view.source ? view.source : null;
}

// Phase 2 planting readouts (species, orders, planted saplings, shelters, spot patches). Missing data fails closed.
function ecologyOf(snapshot) {
  return snapshot && snapshot.ecology ? snapshot.ecology : null;
}

function listOf(ecology, key) {
  return ecology && Array.isArray(ecology[key]) ? ecology[key] : [];
}

// The two broadleaves the Phase 2 nursery offers at this base (3-year-old, 0.6 m saplings).
const BROADLEAF_SPECIES = Object.freeze(['sessile-oak', 'beech']);

// params.speciesId (optional) narrows a planting check to one of the two broadleaves; without it either species counts.
function speciesWanted(params, speciesId) {
  const wanted = params && typeof params.speciesId === 'string' ? params.speciesId : null;
  return BROADLEAF_SPECIES.includes(speciesId) && (wanted === null || wanted === speciesId);
}

function broadleafPlantQueued(snapshot, params) {
  const ecology = ecologyOf(snapshot);
  if (!ecology) return false;
  const orders = listOf(ecology, 'pendingPlanting').concat(listOf(ecology, 'approvedPlanting'));
  return orders.some((order) => order && order.kind === 'Plant' && speciesWanted(params, order.speciesId));
}

function isLivingBroadleaf(juvenile) {
  return Boolean(juvenile) && juvenile.isActive === true && BROADLEAF_SPECIES.includes(juvenile.speciesId) &&
    typeof juvenile.juvenileId === 'string' && juvenile.juvenileId.length > 0;
}

// ---- whole-woodland planting evidence ------------------------------------------------------------------------------------
// On a stand of three or more racks the page only ever holds the focused rack and its neighbours (or one rack), and the
// server filters ecology.planted to those racks. What the player is looking at must never decide whether planting happened,
// so Chapter 2 does not read the saplings from the displayed frame. The runner reads EVERY rack through the existing fenced
// lane read (GET api/multi/stand?lanes=…, one rack per request, all under one fence) and hands the decoded replies to
// buildWholeWoodlandEvidence. That function returns null unless the evidence is complete and internally consistent, and a
// null (or an evidence record whose identity differs from the frame being judged) is never treated as "no saplings".

function isCount(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

// The engine's full rack list for the stand. view.source.areaIds is part of the source token, which the server does not filter
// by lane, so it is whole-stand even when view.areas holds one or two racks. Anything unusable returns null.
export function rackIdsOf(view) {
  const raw = view && view.source ? view.source.areaIds : null;
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' && raw.length > 0 ? raw.split(',') : null;
  if (!list || list.length === 0) return null;
  if (!list.every((id) => typeof id === 'string' && id.length > 0)) return null;
  return new Set(list).size === list.length ? list.slice() : null;
}

function sameList(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => value === b[index]);
}

// The identity a planted list is valid for: it changes only when work is executed or a year is advanced.
function identityOf(sessionId, source) {
  if (typeof sessionId !== 'string' || !source) return null;
  if (!isCount(source.ecologicalYear) || !isCount(source.annualRevision) || !isCount(source.workRevision)) return null;
  return { sessionId, ecologicalYear: source.ecologicalYear, annualRevision: source.annualRevision, workRevision: source.workRevision };
}

// Combines one decoded lane read per rack into the evidence record, or returns null when anything is missing or disagrees:
// a rack not read, a rack read twice, a reply whose woodland state (session, year, annual and work revision) differs from the
// others, no ecology block (species model off), a planted list that is not a list, or a juvenile that does not belong to the
// rack it was read from. The plan-state revision is deliberately NOT compared: queuing, approving or cancelling Work Plan
// orders never changes which saplings stand, so a plan-only edit between two rack reads must not discard the evidence.
export function buildWholeWoodlandEvidence(rackIds, reads) {
  if (!Array.isArray(rackIds) || rackIds.length === 0 || !Array.isArray(reads) || reads.length !== rackIds.length) return null;
  let identity = null;
  const planted = [];
  const seen = new Set();
  for (const read of reads) {
    const payload = read && read.payload;
    const laneId = read && read.laneId;
    if (typeof laneId !== 'string' || !rackIds.includes(laneId) || seen.has(laneId) || !payload) return null;
    seen.add(laneId);
    const fence = payload.fence;
    if (!fence || !fence.source) return null;
    const own = identityOf(fence.sessionId, fence.source);
    if (!own || !isCount(fence.planStateRevision)) return null;
    // The reply's own source token must describe the same rack list the frame names.
    if (!sameList(rackIdsOf({ source: fence.source }), rackIds)) return null;
    if (identity === null) identity = own;
    else if (JSON.stringify(identity) !== JSON.stringify(own)) return null;
    const ecology = payload.ecology;
    if (!ecology || !Array.isArray(ecology.planted)) return null;
    for (const row of ecology.planted) {
      if (!row || typeof row.juvenileId !== 'string' || row.areaId !== laneId || typeof row.speciesId !== 'string' ||
          typeof row.isActive !== 'boolean') return null;
      planted.push({ areaId: row.areaId, juvenileId: row.juvenileId, speciesId: row.speciesId, isActive: row.isActive });
    }
  }
  return Object.freeze({ ...identity, rackIds: rackIds.slice(), planted });
}

// True when an evidence record was read for exactly the woodland state and rack list this frame shows.
export function evidenceMatchesView(evidence, view) {
  if (!evidence || !view || !Array.isArray(evidence.rackIds) || !Array.isArray(evidence.planted)) return false;
  const own = identityOf(view.sessionId, view.source);
  const racks = rackIdsOf(view);
  return Boolean(own) && Boolean(racks) && sameList(evidence.rackIds, racks) && evidence.sessionId === own.sessionId &&
    evidence.ecologicalYear === own.ecologicalYear && evidence.annualRevision === own.annualRevision &&
    evidence.workRevision === own.workRevision;
}

// Living planted Sessile oak / European beech IDs across ALL racks, or null when the evidence is missing or is not for this
// frame. Never reads snapshot.ecology.planted, which is only the racks on display. params.speciesId narrows it to one species.
function wholeLivingBroadleafIds(snapshot, params = null) {
  const evidence = snapshot ? snapshot.wholeWoodland : null;
  if (!evidenceMatchesView(evidence, snapshot && snapshot.view)) return null;
  return evidence.planted.filter((juvenile) => isLivingBroadleaf(juvenile) && speciesWanted(params, juvenile.speciesId))
    .map((juvenile) => juvenile.juvenileId);
}

// ---- baseline provenance ---------------------------------------------------------------------------------------------------
// The R1 capture stored plantedIds read from the racks ON DISPLAY (and no annualRevision), so on a stand of three or more racks
// it can omit every sapling on a hidden rack. Every capture since the whole-woodland repair stores annualRevision together with
// plantedIds taken from whole-woodland evidence (or null while that evidence has not arrived). A baseline that does not look
// like that is never trusted: a stored R1 baseline would otherwise let an older sapling on another rack count as new planting.
// The runner restarts the planting steps from a fresh capture instead (see restartFromStep in runner.js).
export function hasWholeWoodlandProvenance(baseline) {
  if (!baseline || typeof baseline !== 'object' || Array.isArray(baseline) || typeof baseline.sessionId !== 'string') return false;
  if (!isCount(baseline.workRevision) || !isCount(baseline.annualRevision) || !isCount(baseline.year)) return false;
  return baseline.plantedIds === null ||
    (Array.isArray(baseline.plantedIds) && baseline.plantedIds.every((id) => typeof id === 'string'));
}

// ---- the engine's own record of executed planting ---------------------------------------------------------------------------
// The pre-work saplings cannot always be read: a Work Plan can be queued, approved and executed while the pre-work read is
// still in flight or has been refused (the work revision moves, so a late read is a different woodland state). A planted row
// carries no work revision and juvenile IDs are one running counter, so a post-work read alone cannot say which saplings are
// new. The engine does say: POST api/multi/history/year (read-only, full fence) returns, per rack, plantingWork rows copied from
// the Phase 2 work log, each Plant row naming the juvenile it created and the work revision that created it. The runner reads
// the years from the baseline year to the current one and hands the answers to buildPlantingWorkLog.
export const PLANTING_LOG_MAX_YEARS = 6;

// Returns the frozen record of every Plant row, or null unless every requested year came back as a well-formed history year.
// payloads[i] is the decoded reply for year fromYear + i. Rows of other kinds (Shelter, SpotClear) are checked to be objects and
// ignored. Nothing is inferred from a missing list.
export function buildPlantingWorkLog(sessionId, fromYear, toYear, workRevision, payloads) {
  if (typeof sessionId !== 'string' || !isCount(fromYear) || !isCount(toYear) || !isCount(workRevision)) return null;
  if (toYear < fromYear || toYear - fromYear >= PLANTING_LOG_MAX_YEARS) return null;
  if (!Array.isArray(payloads) || payloads.length !== toYear - fromYear + 1) return null;
  const plantings = [];
  for (let index = 0; index < payloads.length; index++) {
    const payload = payloads[index];
    if (!payload || typeof payload !== 'object' || payload.workYear !== fromYear + index || !Array.isArray(payload.workByArea)) return null;
    for (const area of payload.workByArea) {
      if (!area || typeof area.areaId !== 'string' || !Array.isArray(area.plantingWork)) return null;
      for (const row of area.plantingWork) {
        if (!row || typeof row !== 'object' || typeof row.kind !== 'string') return null;
        if (row.kind !== 'Plant') continue;
        if (typeof row.juvenileId !== 'string' || row.juvenileId.length === 0 || typeof row.speciesId !== 'string' || !isCount(row.workRevision)) return null;
        plantings.push({ juvenileId: row.juvenileId, speciesId: row.speciesId, areaId: area.areaId, workRevision: row.workRevision });
      }
    }
  }
  return Object.freeze({ sessionId, fromYear, toYear, workRevision, plantings });
}

// True when a work-log record was read for exactly this frame's session, current year and work revision: any later execution
// would have changed the work revision, so a matching record contains every Plant row the engine has recorded so far.
export function plantingLogMatchesView(log, view) {
  const own = view ? identityOf(view.sessionId, view.source) : null;
  return Boolean(log) && Array.isArray(log.plantings) && Boolean(own) && log.sessionId === own.sessionId &&
    log.toYear === own.ecologicalYear && log.workRevision === own.workRevision;
}

// IDs of saplings the engine recorded as planted by work AFTER the step's baseline revision, or null when no usable record.
function executedPlantingIds(snapshot, baseline) {
  const log = snapshot ? snapshot.plantingWork : null;
  if (!plantingLogMatchesView(log, snapshot && snapshot.view) || log.fromYear !== baseline.year) return null;
  return new Set(log.plantings.filter((planting) => planting.workRevision > baseline.workRevision).map((planting) => planting.juvenileId));
}

// The planting guards shared by the check and by the runner's decision to read the work log: whole-stand planting order lists
// present AND empty (a missing list is not an empty one), the same session as the baseline, and a work revision that has moved
// past the baseline's.
function plantingWorkFinished(snapshot, baseline) {
  const ecology = ecologyOf(snapshot);
  const source = sourceOf(snapshot);
  if (!ecology || !source || !baseline || !isNumber(baseline.workRevision) || !isNumber(source.workRevision)) return false;
  if (!(source.workRevision > baseline.workRevision) || baseline.sessionId !== snapshot.view.sessionId) return false;
  if (!Array.isArray(ecology.pendingPlanting) || !Array.isArray(ecology.approvedPlanting)) return false;
  return ecology.pendingPlanting.length === 0 && ecology.approvedPlanting.length === 0;
}

// True when the runner should read the engine's executed-planting record now: a trusted baseline whose pre-work saplings are
// unknown (null), planting work finished since it, and a span of years the log reader can cover.
export function plantingLogWanted(snapshot, baseline) {
  if (!hasWholeWoodlandProvenance(baseline) || baseline.plantedIds !== null || !plantingWorkFinished(snapshot, baseline)) return false;
  const year = snapshot.view.source.ecologicalYear;
  return isCount(year) && year >= baseline.year && year - baseline.year < PLANTING_LOG_MAX_YEARS;
}

// Planting work is carried out: a trusted baseline, the work revision moved past the one this chapter's planting step
// captured, no planting order is still pending or approved, and a living broadleaf sapling exists ANYWHERE in the woodland
// (whole-woodland evidence for exactly this frame) that is genuinely new:
//   - baseline.plantedIds is an array (the pre-work saplings of the WHOLE woodland): the sapling's ID was not in it; or
//   - baseline.plantedIds is null (the pre-work read never arrived): the engine's work log records that sapling as planted by
//     work after the baseline revision. A later ID is never reclassified as pre-work, and a revision, a queued plan or a stale
//     view is never enough by itself.
// A removed order, or work that plants nothing (Spot Clear alone), leaves no new sapling and does not pass. Any missing,
// stale or incomplete input makes the answer false, never "nothing was there". Engine IDs only; no forestry arithmetic.
function plantingCompletedSinceBaseline(snapshot, params, baseline) {
  if (!plantingWorkFinished(snapshot, baseline) || !hasWholeWoodlandProvenance(baseline)) return false;
  const now = wholeLivingBroadleafIds(snapshot, params);
  if (now === null) return false;
  if (Array.isArray(baseline.plantedIds)) {
    const known = new Set(baseline.plantedIds);
    return now.some((id) => !known.has(id));
  }
  const executed = executedPlantingIds(snapshot, baseline);
  return executed !== null && now.some((id) => executed.has(id));
}

// A baseline captured before the whole-woodland read arrived holds plantedIds: null. It can be completed later only from
// evidence read for the very same woodland state (session, year, both revisions), i.e. before any work was executed after the
// baseline was taken. Returns the IDs to store, or null when nothing can be completed (already complete, no evidence yet, or
// the woodland has moved on, in which case the baseline stays incomplete and the check relies on the engine's work log).
export function completedPlantedBaseline(baseline, snapshot) {
  if (!hasWholeWoodlandProvenance(baseline) || Array.isArray(baseline.plantedIds)) return null;
  const ids = wholeLivingBroadleafIds(snapshot);
  if (ids === null) return null;
  const evidence = snapshot.wholeWoodland;
  if (evidence.sessionId !== baseline.sessionId || evidence.workRevision !== baseline.workRevision ||
      evidence.annualRevision !== baseline.annualRevision || evidence.ecologicalYear !== baseline.year) return null;
  return ids;
}

// Check ids that read whole-woodland evidence, so the runner knows when to fetch it (like LATCHED_CHECK_IDS below).
export const WHOLE_WOODLAND_CHECK_IDS = Object.freeze(['plantingCompletedSinceBaseline']);

// The starter woodland: for a preset-based lesson (Scenario 2 hillside), matches the server's presetId and Money flag;
// for the Scenario 1 starter, compares the server's recipe echo with the lesson's starter constants and Money flag.
function woodlandIsStarter(snapshot, params) {
  const starter = params && params.starter;
  const recipe = snapshot && snapshot.recipe;
  if (!starter || !recipe) return false;
  if (typeof starter.presetId === 'string') {
    return recipe.presetId === starter.presetId &&
      (typeof starter.economyEnabled !== 'boolean' || snapshot.economyEnabled === starter.economyEnabled);
  }
  // The Woodland Builder's Scenario 1 Replica shares the starter's recipe but is free play (runner.js snapshotOf).
  if (snapshot.scenarioOneReplica === true) return false;
  const fields = ['widthM', 'lengthM', 'laneCount', 'startAgeYears', 'stemsPerHa', 'seed', 'speciesMix', 'oakPercent', 'beechPercent'];
  return recipe.presetId === null &&
    fields.every((field) => recipe[field] === starter[field]) &&
    snapshot.economyEnabled === starter.economyEnabled;
}

function cropTreeCountIncreased(snapshot, params, baseline) {
  const view = snapshot?.view;
  if (params?.rack) {
    const areaId = rackIdsOf(view)?.[params.rack - 1];
    return Boolean(areaId && newlyMarkedCrop(view, baseline, areaId));
  }
  const summary = summaryOf(snapshot);
  return Boolean(summary) && isNumber(summary.cropTreeCount) && baseline !== null && typeof baseline === 'object' &&
    isNumber(baseline.cropTreeCount) && summary.cropTreeCount > baseline.cropTreeCount;
}

// Find a mark added since this step's baseline in the same woodland, optionally within one rack.
export function newlyMarkedCrop(view, baseline, areaId) {
  if (!view || !Array.isArray(baseline?.cropTreeIds) || view.sessionId !== baseline.sessionId) return null;
  for (const area of view.areas || []) {
    if (areaId && area.areaId !== areaId) continue;
    const before = baseline.cropTreeIds.find((entry) => entry?.areaId === area.areaId)?.ids;
    if (!Array.isArray(before)) continue;
    const treeId = area.cropTreeIds?.find((id) => !before.includes(id));
    if (treeId) return { areaId: area.areaId, treeId };
  }
  return null;
}

function cropTreeCountAtLeast(snapshot, params) {
  const summary = summaryOf(snapshot);
  return Boolean(summary) && isNumber(summary.cropTreeCount) && Boolean(params) && isNumber(params.min) &&
    summary.cropTreeCount >= params.min;
}

// The engine competition report on screen belongs to a tree the engine lists as a Crop Tree.
function competitionShownForCropTree(snapshot) {
  const competition = snapshot && snapshot.competition;
  const view = snapshot && snapshot.view;
  if (!competition || !competition.report || !view || !Array.isArray(view.areas)) return false;
  const area = view.areas.find((a) => a.areaId === competition.areaId);
  return Boolean(area) && Array.isArray(area.cropTreeIds) && area.cropTreeIds.includes(competition.report.targetTreeId);
}

function pendingFellPresent(snapshot) {
  const view = snapshot && snapshot.view;
  return Boolean(view) && Array.isArray(view.pending) && view.pending.length > 0;
}

// U-09: the engine has produced a contractor quote for the plan. With Money Off there is no quote to read, so the check
// fails closed (R04) like any other missing engine data.
function quoteShown(snapshot) {
  if (!snapshot || snapshot.economyEnabled !== true) return false;
  const economy = snapshot.economy;
  return Boolean(economy) && (Boolean(economy.activeQuote) || economy.approvedQuoteFrozen === true);
}

function planApproved(snapshot) {
  const view = snapshot && snapshot.view;
  return Boolean(view) && view.approved !== null && view.approved !== undefined;
}

// The engine holds an approved Work Plan with at least one Fell order in it.
function approvedFellPlanPresent(snapshot) {
  const view = snapshot && snapshot.view;
  return planApproved(snapshot) && Array.isArray(view.approved.orders) && view.approved.orders.length > 0;
}

// A real execution since the step began: the work revision moved past the captured one, and the engine recorded a work
// event after it that felled at least one tree.
function fellExecutedSinceBaseline(snapshot, params, baseline) {
  const source = sourceOf(snapshot);
  const view = snapshot && snapshot.view;
  if (!source || !view || !Array.isArray(view.events) || !baseline || !isNumber(baseline.workRevision)) return false;
  if (!(source.workRevision > baseline.workRevision)) return false;
  return view.events.some((event) => isNumber(event.workRevision) && event.workRevision > baseline.workRevision &&
    Array.isArray(event.areas) && event.areas.some((area) => Array.isArray(area.fells) && area.fells.length > 0));
}

// The trees the player has chosen to fell, as engine identities: every pending Fell order, every order in the approved
// plan, and every tree the engine recorded as felled by a work event after the baseline. Keys are "areaId/treeId" so the
// same tree is counted once however many of those lists it appears in. Display labels (R1-12) are never read here.
// MultiAreaWorkOrder carries no Crop Tree reference, so this cannot (and does not) say which Crop Tree a removal frees.
function chosenFellIds(snapshot, baseline) {
  const view = snapshot && snapshot.view;
  if (!view || !Array.isArray(view.pending) || !Array.isArray(view.events) || !baseline || !isNumber(baseline.workRevision)) return null;
  const ids = new Set();
  const addOrder = (order) => {
    if (order && typeof order.areaId === 'string' && typeof order.treeId === 'string') ids.add(order.areaId + '/' + order.treeId);
  };
  view.pending.forEach(addOrder);
  if (view.approved && Array.isArray(view.approved.orders)) view.approved.orders.forEach(addOrder);
  for (const event of view.events) {
    if (!isNumber(event.workRevision) || !(event.workRevision > baseline.workRevision) || !Array.isArray(event.areas)) continue;
    for (const area of event.areas) if (Array.isArray(area.fells)) area.fells.forEach(addOrder);
  }
  return ids;
}

// "Mark & release": at least params.minCrop Crop Trees in the engine's woodland summary, and at least params.minFells
// trees chosen to fell (pending, approved, or felled since the step began). Order-independent: Crop marks may come before
// or after the releases, and the releases may be executed in one Work Plan or several.
function cropTreesMarkedAndReleased(snapshot, params, baseline) {
  const summary = summaryOf(snapshot);
  const fells = chosenFellIds(snapshot, baseline);
  return Boolean(summary) && isNumber(summary.cropTreeCount) && Boolean(params) && isNumber(params.minCrop) &&
    isNumber(params.minFells) && fells !== null && summary.cropTreeCount >= params.minCrop && fells.size >= params.minFells;
}

// view.pending contains Fell orders only. The other kinds of work have separate engine lists.
function rackMarks(view, rack) {
  const areaId = rackIdsOf(view)?.[rack - 1];
  const area = view?.areas?.find(a => a.areaId === areaId);
  if (!areaId || !Array.isArray(area?.cropTreeIds) || !Array.isArray(area.habitatTreeIds) || !Array.isArray(view.pending)) return null;
  return { areaId, crop: [...area.cropTreeIds], habitat: [...area.habitatTreeIds],
    rivals: view.pending.filter(order => order.areaId === areaId).map(order => order.treeId) };
}

// Scenario 1 "Check my marks" (Stage 1, first step): which Rack 1 marks to show. walkReturn is the last finished walk's
// record for this tab (walk.js): when it belongs to this woodland session and Rack 1, the check covers the marks that walk
// brought back and that are still on those trees now (an undo or a later change drops one). Otherwise (no 3D walk, the
// desktop app missing, another woodland) it covers every draft mark in Rack 1 now. Engine facts only; null without a view.
// Returns { source: 'walk' | 'rack', marks: [{ areaId, treeId, mark }], arrived, undone }.
export function marksToCheck(view, walkReturn) {
  const now = rackMarks(view, 1);
  if (!now) return null;
  const markOf = (treeId) => now.crop.includes(treeId) ? 'CropTree' : now.habitat.includes(treeId) ? 'HabitatTree' :
    now.rivals.includes(treeId) ? 'PendingFell' : null;
  const fromWalk = walkReturn && walkReturn.sessionId === view.sessionId && walkReturn.rackIndex === 0 &&
    Array.isArray(walkReturn.changes) ? walkReturn.changes.filter((change) => change && typeof change.treeId === 'string' && change.after) : null;
  if (fromWalk) {
    const kept = fromWalk.filter((change) => markOf(change.treeId) === change.after);
    return { source: 'walk', marks: kept.map((change) => ({ areaId: now.areaId, treeId: change.treeId, mark: change.after })),
      arrived: fromWalk.length, undone: fromWalk.length - kept.length };
  }
  const marks = [];
  for (const [key, mark] of [['crop', 'CropTree'], ['rivals', 'PendingFell'], ['habitat', 'HabitatTree']]) {
    for (const treeId of new Set(now[key])) marks.push({ areaId: now.areaId, treeId, mark });
  }
  return { source: 'rack', marks, arrived: marks.length, undone: 0 };
}

// Scenario 1 walk-step wrap-up: what the player has marked so far in the first half of Rack 1 (rack1HalfOf), counted from
// engine IDs only. Null without a view or without tree positions, so nothing misleading is shown.
// Returns { crop, rivals, habitat } where habitat is true while the starter Habitat Tree is still protected.
export function firstHalfRecap(view) {
  const marks = rackMarks(view, 1);
  const rack = view?.areas?.find(area => area.areaId === marks?.areaId);
  if (!marks || !Array.isArray(rack?.trees)) return null;
  const inFirst = new Set(rack.trees.filter(tree => tree.isLiving && rack1HalfOf(tree.zm) === 'first').map(tree => tree.treeId));
  return { crop: new Set(marks.crop.filter(id => inFirst.has(id))).size,
    rivals: new Set(marks.rivals.filter(id => inFirst.has(id))).size,
    habitat: rack1Habitat({ view }) };
}

// Keep the receipt and step counter on the same Rack 1 baseline, even after an undo.
export function newRackMarks(view, baseline, rack) {
  const before = baseline?.rackMarks;
  const now = rackMarks(view, rack);
  if (!now || before?.areaId !== now.areaId || baseline.sessionId !== view.sessionId) return null;
  const additions = [];
  for (const [key, after] of [['crop', 'CropTree'], ['habitat', 'HabitatTree'], ['rivals', 'PendingFell']]) {
    if (!Array.isArray(before[key])) return null;
    for (const treeId of new Set(now[key])) {
      if (!before[key].includes(treeId)) additions.push({ treeId, after });
    }
  }
  return additions;
}

// How many of those new Rack 1 marks stand in the second half: whether a 3D walk really did the half it was asked to do.
export function secondHalfMarksSince(view, baseline) {
  const marks = newRackMarks(view, baseline, 1);
  const trees = view?.areas?.find(area => area.areaId === rackIdsOf(view)?.[0])?.trees;
  if (!marks || !Array.isArray(trees)) return 0;
  const second = new Set(trees.filter(tree => rack1HalfOf(tree.zm) === 'second').map(tree => tree.treeId));
  return marks.filter(mark => second.has(mark.treeId)).length;
}

function rackMarkFigures(view, baseline, params) {
  const marks = newRackMarks(view, baseline, params?.rack);
  if (!marks) return null;
  const count = kind => marks.filter(mark => mark.after === kind).length;
  // Contract 2 reports net PendingFell marks. Use the same unit here, even across a partial return.
  return { crop: count('CropTree'), habitat: count('HabitatTree'), rivals: count('PendingFell') };
}

function rackMarksSinceBaseline(snapshot, params, baseline) {
  const counts = rackMarkFigures(snapshot?.view, baseline, params);
  return Boolean(counts && counts.crop >= params.crop && counts.habitat >= params.habitat && counts.rivals >= params.rivals);
}

function executedFellsInRack(view, rackId, baseline) {
  if (!rackId || !baseline || baseline.sessionId !== view?.sessionId || !isNumber(baseline.workRevision) ||
      !Array.isArray(view.events)) return null;
  const ids = new Set();
  for (const event of view.events) {
    if (!(event.workRevision > baseline.workRevision && event.workRevision <= view.source?.workRevision)) continue;
    const rack = event.areas?.find((area) => area.areaId === rackId);
    for (const fell of rack?.fells || []) ids.add(fell.treeId);
  }
  return ids;
}

function queuedFellsInRack(view, rackId) {
  return [...view.pending, ...(view.approved?.orders || [])]
    .filter((order) => order.areaId === rackId).map((order) => order.treeId);
}

// The trees in a rack that Extend Treatment can copy this year: an order in the draft or approved plan, or a tree the plan
// felled this year. The same facts the engine reads for its sample (ExtrapolationSessionAdapter), so a card can say in advance
// that Extend has nothing to work from, without asking for a preview that would be refused.
function fellingThisYear(view, rackId) {
  const area = view?.areas?.find(a => a.areaId === rackId);
  if (!area || !Array.isArray(view.pending)) return [];
  return [...queuedFellsInRack(view, rackId), ...(area.trees || []).filter(tree => tree.death?.cause === 'fell' &&
    tree.death.mechanism === 'manual-work-plan' && tree.death.ecologicalYear === view.source?.ecologicalYear).map(tree => tree.treeId)];
}

export function rackHasFellingThisYear(view, rack) {
  return fellingThisYear(view, rackIdsOf(view)?.[rack - 1]).length > 0;
}

// What Extend Treatment had to work from when it offered nothing for Rack 2: Rack 1's felling and marks, and Rack 2's marks.
export function extendBasis(view) {
  const [rack1, rack2] = rackIdsOf(view) || [];
  const marks = (id) => {
    const area = view.areas.find(a => a.areaId === id);
    return area ? [...area.cropTreeIds, ...area.habitatTreeIds].sort() : [];
  };
  return { sample: JSON.stringify([view.sessionId, view.source.ecologicalYear, fellingThisYear(view, rack1).sort(), marks(rack1)]),
    rack2Marks: marks(rack2) };
}

// Still nothing to offer: Rack 1 is as it was, and Rack 2 has only gained marks. A mark taken back may give Extend something.
export function sameExtendBasis(then, now) {
  return then.sample === now.sample && then.rack2Marks.every(id => now.rack2Marks.includes(id));
}

// Whether a rack has a tree to fell in the plan, or one felled since the baseline.
export function rackThinningUnderWay(view, rack, baseline) {
  const rackId = rackIdsOf(view)?.[rack - 1];
  if (!rackId || !Array.isArray(view.pending)) return false;
  return queuedFellsInRack(view, rackId).length > 0 || Boolean(executedFellsInRack(view, rackId, baseline)?.size);
}

// Execution receipts omit the focal Crop Tree. Retain confirmed pairs through approval and execution.
// A ranked rival may crowd several Crop Trees, so keep each distinct pair, including the player's batch choice.
export function updateRack1ReleaseLinks(view, baseline, batch, rivalsOf) {
  const rackId = rackIdsOf(view)?.[0];
  const executed = executedFellsInRack(view, rackId, baseline);
  if (!executed || !Array.isArray(view.pending)) return false;
  const queued = new Set(queuedFellsInRack(view, rackId));
  const previous = Array.isArray(baseline.rack1ReleaseLinks) ? baseline.rack1ReleaseLinks : [];
  const next = previous.filter(link => Array.isArray(link) && (queued.has(link[0]) || executed.has(link[0])));
  function pair(rival, crop) {
    if (queued.has(rival) && !next.some(([id, ref]) => id === rival && ref === crop)) next.push([rival, crop]);
  }
  if (batch?.kind === 'competitors' && batch.areaId === rackId && typeof batch.ref === 'string') {
    for (const id of batch.confirmed) pair(id, batch.ref);
  }
  for (const [crop, rivals] of Object.entries(rivalsOf || {})) {
    if (Array.isArray(rivals)) for (const rival of rivals) pair(rival?.treeId, crop);
  }
  if (next.length === previous.length && next.every(([rival, crop], index) =>
    rival === previous[index][0] && crop === previous[index][1])) return false;
  baseline.rack1ReleaseLinks = next;
  return true;
}

function rack1ReleaseFigures(snapshot, baseline) {
  const view = snapshot?.view;
  const rackId = rackIdsOf(view)?.[0];
  const executed = executedFellsInRack(view, rackId, baseline);
  const crops = view?.areas?.find((area) => area.areaId === rackId)?.cropTreeIds;
  if (!executed || !Array.isArray(crops) || !Array.isArray(view.pending)) return null;
  const queued = new Set(queuedFellsInRack(view, rackId));
  const marked = new Set();
  const markedNew = new Set();
  const released = new Set();
  const links = Array.isArray(baseline.rack1ReleaseLinks) ? baseline.rack1ReleaseLinks : [];
  // Rivals already paired when the current step began (runner.js checkInputOf): a step that asks for fresh work counts only
  // Crop Trees with a rival queued since then.
  const atStart = new Set(Array.isArray(baseline.rack1RivalsAtStart) ? baseline.rack1RivalsAtStart : []);
  for (const link of links) {
    if (!Array.isArray(link)) continue;
    const [rival, crop] = link;
    if (!crops.includes(crop)) continue;
    if (queued.has(rival) || executed.has(rival)) {
      marked.add(crop);
      if (!atStart.has(rival)) markedNew.add(crop);
    }
    if (executed.has(rival)) released.add(crop);
  }
  return { marked: marked.size, markedNew: markedNew.size, released: released.size };
}

// The starter spans 40 m along each rack. Scenario 1 marks Rack 1 in two halves split at 20 m: the first half (20 m to 40 m,
// left untinted, holding the first example Crop Tree and the Habitat Tree) on the Woodland Map, then the second half (0 to
// 20 m) after the 3D walk. rack1HalfOf is the ONE rule for which half a tree is in: the progress counts below,
// the candidate rings, the Tab cycle and the tint (main.js guidedCandidates and the map frame) all call it.
export const RACK_MIDPOINT = 20;
export function rack1HalfOf(zm) {
  if (!isNumber(zm)) return null;
  return zm >= RACK_MIDPOINT ? 'first' : 'second';
}
function rack1Habitat({ view }) {
  const rack = view?.areas?.find(area => area.areaId === rackIdsOf(view)?.[0]);
  return Boolean(rack?.habitatTreeIds?.length);
}

// What the player has marked so far in one half of Rack 1 (params.half). Counts for the card only: there is no target, and
// no check reads them. The player's own finish button ends the half (runner.js onConfirmStep), whatever these figures say.
// noRival lists the Crop Trees with no rival chosen to fell. The card names them and enforces nothing.
function halfFigures(snapshot, baseline, params) {
  const view = snapshot.view;
  const marks = rackMarks(view, 1);
  const rack = view?.areas?.find(area => area.areaId === marks?.areaId);
  const executed = executedFellsInRack(view, marks?.areaId, baseline);
  if (!marks || !executed || !Array.isArray(rack?.trees)) return null;
  const chosen = new Set([...queuedFellsInRack(view, marks.areaId), ...executed]);
  const links = Array.isArray(baseline.rack1ReleaseLinks) ? baseline.rack1ReleaseLinks.filter(Array.isArray) : [];
  const released = new Set(links.filter(([rival]) => chosen.has(rival)).map(([, crop]) => crop));
  const crops = rack.trees.filter(tree => tree.isLiving && marks.crop.includes(tree.treeId) &&
    rack1HalfOf(tree.zm) === params.half).map(tree => tree.treeId);
  const noRival = crops.filter(id => !released.has(id));
  return { crops: crops.length, withRival: crops.length - noRival.length, noRival, habitat: rack1Habitat(snapshot) };
}

function rack1CropsReleased(snapshot, params, baseline) {
  const figures = rack1ReleaseFigures(snapshot, baseline);
  return Boolean(figures && figures.released >= params?.min);
}

function rack2ThinningExecuted(snapshot, params, baseline) {
  const view = snapshot?.view;
  const executed = executedFellsInRack(view, rackIdsOf(view)?.[1], baseline);
  return Boolean(executed?.size);
}

// Playtest controls pass (2026-12-14): Stage 1 now builds the whole first thinning in the DRAFT Work Plan (one tree, then
// the rest of Rack 1, then Rack 2) and approves and executes it once. These two checks read the plan, not the execution:
// Rack 1 Crop Trees whose rivals are queued (or, for a player who executed early, already removed), and Rack 2 Fell orders
// queued by hand or by Extend Treatment (or already executed).
// params.newSinceStepStart: only rivals queued since the step began count (the fast-rhythm step must not pass on the
// rivals the player already queued for the first Crop Tree in "Propose your first release").
function rack1CropsQueued(snapshot, params, baseline) {
  const figures = rack1ReleaseFigures(snapshot, baseline);
  if (!figures) return false;
  return (params?.newSinceStepStart ? figures.markedNew : figures.marked) >= params?.min;
}

// Rack params.rack has at least one Habitat Tree (any tree: the lesson's example is only a suggestion).
function rackHasHabitat(snapshot, params) {
  return rackMarks(snapshot?.view, params?.rack)?.habitat.length > 0;
}

function rack2FellsQueued(snapshot, params, baseline) {
  const view = snapshot?.view;
  const rackId = rackIdsOf(view)?.[1];
  const executed = executedFellsInRack(view, rackId, baseline);
  if (!executed || !Array.isArray(view.pending)) return false;
  return queuedFellsInRack(view, rackId).length > 0 || executed.size > 0;
}

function plannedBasalAreaReduction(snapshot) {
  const projection = snapshot?.planProjection;
  return projection?.fellSet !== 'None'
    ? basalAreaReduction(projection?.before?.basalAreaM2PerHa, projection?.after?.basalAreaM2PerHa)
    : null;
}

// A reduction percentage at the precision the page shows (one decimal), so the guardrail caution and the figure beside it
// never disagree: 20.04 reads as 20.0 % and is not over a 20 % guardrail. Null when there is no finite figure to round.
export function reductionPercent(value) {
  return isNumber(value) ? Number(value.toFixed(1)) : null;
}

// The basal-area reduction the stand would show after the current draft or approved plan, measured from the step's own
// baseline: the whole-woodland projection's "after" figure against the baseline's "before" figure. Before any work has been
// executed that is the plan's own reduction; after a partial thinning it includes what already came down, which is what the
// player still needs to reach. Falls back to what has already been executed while no projection has been read (the Work Plan
// has not been opened yet). Null when the baseline carries no basal area, so nothing is claimed.
export function thinningTotalReduction(snapshot, baseline) {
  const before = baseline && isNumber(baseline.basalAreaM2PerHa) ? baseline.basalAreaM2PerHa : null;
  if (before === null) return null;
  const after = snapshot?.planProjection?.after?.basalAreaM2PerHa;
  if (isNumber(after)) return basalAreaReduction(before, after);
  return basalAreaReduction(before, summaryOf(snapshot)?.basalAreaM2PerHa);
}

function historyOpened(snapshot) {
  return snapshot?.historyOpen === true;
}

// Stand Inspection can open on any living tree. Completion sticks in the runner even after the player closes it.
function standInspectionOpened(snapshot) {
  return snapshot?.standInspection?.open === true && snapshot.standInspection.living === true;
}

// Pruning orders are separate from Fell orders. Count them in the plan, never in the release tally.
function pruningOrders(snapshot) {
  return (snapshot.stage4?.pendingPrunes?.length || 0) + (snapshot.stage4?.approvedPrunes?.length || 0);
}

export function workPlanEmpty(snapshot) {
  const { view, stage4, ecology } = snapshot;
  const natural = stage4?.jayWindstorms;
  const orders = [stage4?.pendingPrunes, stage4?.approvedPrunes, ecology?.pendingPlanting, ecology?.approvedPlanting,
    ecology?.pendingClear, ecology?.approvedClear, natural?.pendingSalvage, natural?.approvedSalvage];
  return Array.isArray(view?.pending) && view.pending.length === 0 && !view.approved &&
    orders.every(list => list == null || (Array.isArray(list) && list.length === 0));
}

function rackOneCrops({ view }, params) {
  const rack = view?.areas?.find(area => area.areaId === rackIdsOf(view)?.[0]);
  return rack?.cropTreeIds?.length >= params.min;
}

export function wasThinned(view, rack) {
  const id = rackIdsOf(view)?.[rack - 1];
  return Boolean(view?.areas?.find(area => area.areaId === id)?.trees?.some(tree =>
    tree.death?.cause === 'fell' && tree.death.mechanism === 'manual-work-plan') ||
    view?.events?.some(event => event.areas?.some(area => area.areaId === id && area.fells?.length)));
}

function firstThinningDone(snapshot) {
  return workPlanEmpty(snapshot) && wasThinned(snapshot.view, 1) && wasThinned(snapshot.view, 2);
}

function cycleExecuted(snapshot, params, baseline) {
  const { view } = snapshot;
  return workPlanEmpty(snapshot) && baseline?.sessionId === view.sessionId &&
    (view.source.workRevision > baseline.workRevision || view.events?.some(event =>
      event.ecologicalYear === baseline.year && event.workRevision <= view.source.workRevision));
}

export function shelteredPlant(snapshot) {
  const { ecology } = snapshot;
  const shelters = listOf(ecology, 'shelters');
  return listOf(ecology, 'planted').find(tree => speciesWanted(null, tree.speciesId) && tree.juvenileId &&
    shelters.some(item => item.juvenileId === tree.juvenileId));
}

function shelteredPlantQueued(snapshot) {
  if (shelteredPlant(snapshot)) return true;
  const { ecology } = snapshot;
  const orders = [...listOf(ecology, 'pendingPlanting'), ...listOf(ecology, 'approvedPlanting')];
  const plants = [...orders.filter(order => order.kind === 'Plant'), ...listOf(ecology, 'planted')];
  return plants.some(tree => speciesWanted(null, tree.speciesId) && Number.isFinite(tree.xm) && Number.isFinite(tree.zm) &&
    orders.some(order => order.kind === 'Shelter' && order.areaId === tree.areaId && order.xm === tree.xm && order.zm === tree.zm));
}

function shelteredPlantExecuted(snapshot) {
  return Boolean(shelteredPlant(snapshot)) && workPlanEmpty(snapshot);
}

function independentReview(snapshot, params, baseline) {
  return isCount(baseline?.year) && yearAtLeast(snapshot, { year: baseline.year + 4 });
}

// The engine's own review year, captured when the step began (DR-07: no year arithmetic in the browser).
function yearReachedReviewTarget(snapshot, params, baseline) {
  const source = sourceOf(snapshot);
  return Boolean(source) && Boolean(baseline) && isNumber(baseline.reviewTargetYear) &&
    source.ecologicalYear >= baseline.reviewTargetYear;
}

// A review preview can point at an earlier thinning. Only committed years count.
// Without a Stage 3 baseline (direct lesson choice), use the Scenario 1 calendar.
export function stageFourYear(baseline) {
  return isCount(baseline?.year) ? Math.max(12, baseline.year + 4) : 12;
}

function stageThreeReviewComplete(snapshot, params, baseline) {
  return isCount(baseline?.year) && yearAtLeast(snapshot, { year: stageFourYear(baseline) });
}

function yearAdvancedSinceBaseline(snapshot, params, baseline) {
  const source = sourceOf(snapshot);
  return Boolean(source) && Boolean(baseline) && isNumber(baseline.year) && source.ecologicalYear > baseline.year;
}

// A stage milestone: the engine's ecological year has reached a year named in the lesson (Year 4, 8, 16, 24, 50). A new
// woodland starts at ecological Year 0 (MultiAreaRoot), so on the starter woodland this is the scenario's own calendar. It
// compares an engine value with a lesson constant: no year arithmetic in the browser (DR-07).
function yearAtLeast(snapshot, params) {
  const source = sourceOf(snapshot);
  return Boolean(source) && isNumber(source.ecologicalYear) && Boolean(params) && isNumber(params.year) &&
    source.ecologicalYear >= params.year;
}

// The engine's whole-woodland Habitat Tree count (WoodlandStandSummary.HabitatTreeCount) has reached params.min.
function habitatTreeCountAtLeast(snapshot, params) {
  const summary = summaryOf(snapshot);
  return Boolean(summary) && isNumber(summary.habitatTreeCount) && Boolean(params) && isNumber(params.min) &&
    summary.habitatTreeCount >= params.min;
}

export const CHECKS = Object.freeze({
  woodlandIsStarter, rackOneCrops, firstThinningDone, cycleExecuted, shelteredPlantQueued, shelteredPlantExecuted, independentReview,
  cropTreeCountIncreased,
  cropTreeCountAtLeast,
  competitionShownForCropTree,
  pendingFellPresent,
  quoteShown,
  planApproved,
  approvedFellPlanPresent,
  fellExecutedSinceBaseline,
  historyOpened,
  standInspectionOpened,
  rackMarksSinceBaseline,
  rack1Habitat,
  rackHasHabitat,
  rack1CropsReleased,
  rack1CropsQueued,
  rack2ThinningExecuted,
  rack2FellsQueued,
  cropTreesMarkedAndReleased,
  workPlanEmpty,
  yearReachedReviewTarget,
  stageThreeReviewComplete,
  yearAdvancedSinceBaseline,
  yearAtLeast,
  habitatTreeCountAtLeast,
  broadleafPlantQueued,
  plantingCompletedSinceBaseline,
});

// Live progress figures for the step card, read from the same engine data as the checks (counts of engine IDs only; the
// Crop Tree count is the C# woodland summary's). Returns null when the data is missing, so nothing misleading is shown.
export function progressFigures(kind, snapshot, baseline, params) {
  try {
    const summary = summaryOf(snapshot);
    const view = snapshot && snapshot.view;
    if (!summary || !view) return null;
    if (kind === 'rackHalf') return halfFigures(snapshot, baseline, params);
    if (kind === 'rackMarks') return rackMarkFigures(view, baseline, params);
    if (kind === 'rack1Draft') {
      const figures = rack1ReleaseFigures(snapshot, baseline);
      if (!figures) return null;
      return { marked: figures.marked, target: params.min };
    }
    if (kind === 'rack1Release') {
      const figures = rack1ReleaseFigures(snapshot, baseline);
      if (!figures) return null;
      return { marked: figures.marked, released: figures.released, target: params.min,
        actual: basalAreaReduction(baseline.basalAreaM2PerHa, summary.basalAreaM2PerHa) };
    }
    if (kind === 'cropRelease') {
      const fells = chosenFellIds(snapshot, baseline);
      if (fells === null || !isNumber(summary.cropTreeCount) || !params) return null;
      return { crops: summary.cropTreeCount, cropTarget: params.minCrop, fells: fells.size, fellTarget: params.minFells };
    }
    if (kind === 'planExecution') {
      if (!Array.isArray(view.pending)) return null;
      const approved = view.approved && Array.isArray(view.approved.orders) ? view.approved.orders.length : 0;
      const rackId = params?.rack ? rackIdsOf(view)?.[params.rack - 1] : null;
      const waiting = view.pending.length + approved + pruningOrders(snapshot);
      const executedInWoodland = fellExecutedSinceBaseline(snapshot, null, baseline);
      const executed = rackId ? Boolean(executedFellsInRack(view, rackId, baseline)?.size) : executedInWoodland;
      const actual = basalAreaReduction(baseline?.basalAreaM2PerHa, summary.basalAreaM2PerHa);
      const planned = plannedBasalAreaReduction(snapshot);
      // After a partial thinning, show how much the current plan would remove in total since the step began.
      const total = executedInWoodland && planned !== null
        ? basalAreaReduction(baseline?.basalAreaM2PerHa, snapshot.planProjection.after.basalAreaM2PerHa)
        : null;
      // guardrail: the lesson's upper safety limit for one thinning (about 20 %), shown as a caution only, never a target.
      return { waiting, executed, actual, planned, total, guardrail: isNumber(params?.guardrail) ? params.guardrail : null };
    }
    if (kind === 'plantExecution') {
      const ecology = ecologyOf(snapshot);
      if (!ecology || !Array.isArray(ecology.pendingPlanting) || !Array.isArray(ecology.approvedPlanting)) return null;
      const waiting = ecology.pendingPlanting.length + ecology.approvedPlanting.length;
      return { waiting, executed: plantingCompletedSinceBaseline(snapshot, params || null, baseline) };
    }
    return null;
  } catch {
    return null;
  }
}

// Checks that stay satisfied once seen during a step (a quote disappears when its plan is executed). The runner records
// what it has seen in the step baseline; the check itself stays pure.
export const LATCHED_CHECK_IDS = Object.freeze(['quoteShown']);

export function checkIdsOf(spec) {
  if (!spec || typeof spec !== 'object') return [];
  if (Array.isArray(spec.all)) return spec.all.flatMap(checkIdsOf);
  if (Array.isArray(spec.any)) return spec.any.flatMap(checkIdsOf);
  return typeof spec.id === 'string' ? [spec.id] : [];
}

// spec is {id, params}, {all: [spec, …]} or {any: [spec, …]}. Unknown ids, malformed specs or missing data return false,
// never throw. `any` lets a step accept either of two engine facts (an oak queued, or an oak already planted since the step's
// baseline), so work done a little early never strands the player on that step.
export function evaluateCheck(spec, snapshot, baseline) {
  try {
    if (!spec || typeof spec !== 'object') return false;
    if (Array.isArray(spec.all)) {
      return spec.all.length > 0 && spec.all.every((part) => evaluateCheck(part, snapshot, baseline));
    }
    if (Array.isArray(spec.any)) {
      return spec.any.length > 0 && spec.any.some((part) => evaluateCheck(part, snapshot, baseline));
    }
    if (typeof spec.id !== 'string' || !Object.hasOwn(CHECKS, spec.id)) return false;
    const base = baseline && typeof baseline === 'object' ? baseline : null;
    if (LATCHED_CHECK_IDS.includes(spec.id) && base && base.seen && base.seen[spec.id] === true) return true;
    return CHECKS[spec.id](snapshot, spec.params || null, base) === true;
  } catch {
    return false;
  }
}

// True when every check id in the spec is known; the Learn pane says "cannot be checked right now" otherwise.
export function isCheckable(spec) {
  const ids = checkIdsOf(spec);
  return ids.length > 0 && ids.every((id) => Object.hasOwn(CHECKS, id));
}

// Copies engine values verbatim when a step becomes active. No arithmetic.
export function captureBaseline(snapshot, stepId) {
  const view = snapshot && snapshot.view;
  const summary = summaryOf(snapshot);
  const preview = snapshot && snapshot.reviewPreview;
  const year = view && view.source ? view.source.ecologicalYear : null;
  // Planting evidence for Chapter 2: the living planted oak/beech IDs across the WHOLE woodland when the step began, from the
  // whole-woodland read (never the displayed racks). null means "not read yet": the runner completes it from evidence for this
  // same woodland state (completedPlantedBaseline) and the check fails closed until then. Engine IDs only.
  const plantedIds = wholeLivingBroadleafIds(snapshot);
  return {
    sessionId: view ? view.sessionId : null,
    workRevision: view && view.source ? view.source.workRevision : null,
    annualRevision: view && view.source ? view.source.annualRevision : null,
    year,
    cropTreeCount: summary ? summary.cropTreeCount : null,
    basalAreaM2PerHa: isNumber(summary?.basalAreaM2PerHa) ? summary.basalAreaM2PerHa : null,
    cropTreeIds: view && Array.isArray(view.areas) ? view.areas.map((a) => ({ areaId: a.areaId, ids: a.cropTreeIds.slice() })) : [],
    ...(stepId === 'walk-mark' ? { rackMarks: rackMarks(view, 1) } : {}),
    plantedIds,
    reviewTargetYear: reviewTargetOf(preview, year),
    seen: {},
  };
}

// The engine review target, only when the preview was read for the current year (a stale preview is ignored).
export function reviewTargetOf(preview, year) {
  return preview && isNumber(preview.suggestedTargetYear) && preview.currentYear === year && preview.suggestedTargetYear > year
    ? preview.suggestedTargetYear : null;
}
