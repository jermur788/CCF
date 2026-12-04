// Tutorial checks (SPEC-multi-2d-tutorial-part1-v1 §5.1.4, TUT-P1-R04, R05).
// Pure, read-only functions over a snapshot of engine-derived state that the runner builds after each render. They never
// call the network, never write anything and never read the DOM or UI-only state (lens, pane, draft ticks, hover).
// They only compare engine values with lesson constants or with engine values captured earlier, and test presence.
// No arithmetic on forestry or stand quantities happens here: counts and averages come from the C# woodland summary.
// (The only counting is the size of a set of engine tree IDs — how many distinct trees are in the plan or were felled.)
// Anything unknown, malformed or missing fails closed (false). No check names a tree or a cut as "correct".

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

function broadleafPlantQueued(snapshot) {
  const ecology = ecologyOf(snapshot);
  if (!ecology) return false;
  const orders = listOf(ecology, 'pendingPlanting').concat(listOf(ecology, 'approvedPlanting'));
  return orders.some((order) => order && order.kind === 'Plant' && BROADLEAF_SPECIES.includes(order.speciesId));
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
// a rack not read, a rack read twice, a reply whose fence differs from the others, no ecology block (species model off), a
// planted list that is not a list, or a juvenile that does not belong to the rack it was read from.
export function buildWholeWoodlandEvidence(rackIds, reads) {
  if (!Array.isArray(rackIds) || rackIds.length === 0 || !Array.isArray(reads) || reads.length !== rackIds.length) return null;
  let identity = null;
  let planStateRevision = null;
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
    if (identity === null) { identity = own; planStateRevision = fence.planStateRevision; }
    else if (JSON.stringify(identity) !== JSON.stringify(own) || planStateRevision !== fence.planStateRevision) return null;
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
// frame. Never reads snapshot.ecology.planted, which is only the racks on display.
function wholeLivingBroadleafIds(snapshot) {
  const evidence = snapshot ? snapshot.wholeWoodland : null;
  if (!evidenceMatchesView(evidence, snapshot && snapshot.view)) return null;
  return evidence.planted.filter(isLivingBroadleaf).map((juvenile) => juvenile.juvenileId);
}

// Planting work is carried out: the work revision moved past the one this chapter's planting step captured, no planting
// order is still pending or approved, and a living broadleaf sapling exists ANYWHERE in the woodland whose ID was not there
// when the step began. The Phase 2 work log is not part of the UI view, so the new sapling identity is the engine's evidence
// of execution (IDs only, no counting or forestry arithmetic). A removed order, or work that plants nothing (Spot Clear
// alone), leaves no new sapling and does not pass. Both the baseline IDs and the IDs now come from whole-woodland evidence;
// if either is missing or incomplete the answer is false, never "nothing was there".
function plantingCompletedSinceBaseline(snapshot, params, baseline) {
  const ecology = ecologyOf(snapshot);
  const source = sourceOf(snapshot);
  if (!ecology || !source || !baseline || !isNumber(baseline.workRevision) || !isNumber(source.workRevision)) return false;
  if (!(source.workRevision > baseline.workRevision)) return false;
  if (baseline.sessionId !== snapshot.view.sessionId || !Array.isArray(baseline.plantedIds)) return false;
  // The order lists are whole-stand (the server does not filter them by rack), but a missing list is not an empty one.
  if (!Array.isArray(ecology.pendingPlanting) || !Array.isArray(ecology.approvedPlanting)) return false;
  if (ecology.pendingPlanting.length > 0 || ecology.approvedPlanting.length > 0) return false;
  const now = wholeLivingBroadleafIds(snapshot);
  if (now === null) return false;
  const known = new Set(baseline.plantedIds);
  return now.some((id) => !known.has(id));
}

// A baseline captured before the whole-woodland read arrived holds plantedIds: null. It can be completed later only from
// evidence read for the very same woodland state (session, year, both revisions), i.e. before any work was executed after the
// baseline was taken. Returns the IDs to store, or null when nothing can be completed (already complete, no evidence yet, or
// the woodland has moved on, in which case the baseline stays incomplete and the check keeps failing closed).
export function completedPlantedBaseline(baseline, snapshot) {
  if (!baseline || typeof baseline !== 'object' || Array.isArray(baseline.plantedIds)) return null;
  const ids = wholeLivingBroadleafIds(snapshot);
  if (ids === null) return null;
  const evidence = snapshot.wholeWoodland;
  if (evidence.sessionId !== baseline.sessionId || evidence.workRevision !== baseline.workRevision ||
      evidence.annualRevision !== baseline.annualRevision || evidence.ecologicalYear !== baseline.year) return null;
  return ids;
}

// Check ids that read whole-woodland evidence, so the runner knows when to fetch it (like LATCHED_CHECK_IDS below).
export const WHOLE_WOODLAND_CHECK_IDS = Object.freeze(['plantingCompletedSinceBaseline']);

// The starter woodland: the server's recipe echo equals the lesson's starter constants, and Money matches.
function woodlandIsStarter(snapshot, params) {
  const starter = params && params.starter;
  const recipe = snapshot && snapshot.recipe;
  if (!starter || !recipe) return false;
  const fields = ['widthM', 'lengthM', 'laneCount', 'startAgeYears', 'stemsPerHa', 'seed', 'speciesMix', 'oakPercent', 'beechPercent'];
  return recipe.presetId === null &&
    fields.every((field) => recipe[field] === starter[field]) &&
    snapshot.economyEnabled === starter.economyEnabled;
}

function cropTreeCountIncreased(snapshot, params, baseline) {
  const summary = summaryOf(snapshot);
  return Boolean(summary) && isNumber(summary.cropTreeCount) && baseline !== null && typeof baseline === 'object' &&
    isNumber(baseline.cropTreeCount) && summary.cropTreeCount > baseline.cropTreeCount;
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

// Every chosen Fell has been carried out: no pending Fell order and no approved, unexecuted plan.
function workPlanEmpty(snapshot) {
  const view = snapshot && snapshot.view;
  return Boolean(view) && Array.isArray(view.pending) && view.pending.length === 0 &&
    (view.approved === null || view.approved === undefined);
}

// The engine's own review year, captured when the step began (DR-07: no year arithmetic in the browser).
function yearReachedReviewTarget(snapshot, params, baseline) {
  const source = sourceOf(snapshot);
  return Boolean(source) && Boolean(baseline) && isNumber(baseline.reviewTargetYear) &&
    source.ecologicalYear >= baseline.reviewTargetYear;
}

function yearAdvancedSinceBaseline(snapshot, params, baseline) {
  const source = sourceOf(snapshot);
  return Boolean(source) && Boolean(baseline) && isNumber(baseline.year) && source.ecologicalYear > baseline.year;
}

export const CHECKS = Object.freeze({
  woodlandIsStarter,
  cropTreeCountIncreased,
  cropTreeCountAtLeast,
  competitionShownForCropTree,
  pendingFellPresent,
  quoteShown,
  planApproved,
  fellExecutedSinceBaseline,
  cropTreesMarkedAndReleased,
  workPlanEmpty,
  yearReachedReviewTarget,
  yearAdvancedSinceBaseline,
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
    if (kind === 'cropRelease') {
      const fells = chosenFellIds(snapshot, baseline);
      if (fells === null || !isNumber(summary.cropTreeCount) || !params) return null;
      return { crops: summary.cropTreeCount, cropTarget: params.minCrop, fells: fells.size, fellTarget: params.minFells };
    }
    if (kind === 'planExecution') {
      if (!Array.isArray(view.pending)) return null;
      const approved = view.approved && Array.isArray(view.approved.orders) ? view.approved.orders.length : 0;
      return { waiting: view.pending.length + approved, executed: fellExecutedSinceBaseline(snapshot, null, baseline) };
    }
    if (kind === 'plantExecution') {
      const ecology = ecologyOf(snapshot);
      if (!ecology || !Array.isArray(ecology.pendingPlanting) || !Array.isArray(ecology.approvedPlanting)) return null;
      const waiting = ecology.pendingPlanting.length + ecology.approvedPlanting.length;
      return { waiting, executed: plantingCompletedSinceBaseline(snapshot, null, baseline) };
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
  return typeof spec.id === 'string' ? [spec.id] : [];
}

// spec is {id, params} or {all: [spec, …]}. Unknown ids, malformed specs or missing data return false, never throw.
export function evaluateCheck(spec, snapshot, baseline) {
  try {
    if (!spec || typeof spec !== 'object') return false;
    if (Array.isArray(spec.all)) {
      return spec.all.length > 0 && spec.all.every((part) => evaluateCheck(part, snapshot, baseline));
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
export function captureBaseline(snapshot) {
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
    cropTreeIds: view && Array.isArray(view.areas) ? view.areas.map((a) => ({ areaId: a.areaId, ids: a.cropTreeIds.slice() })) : [],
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
