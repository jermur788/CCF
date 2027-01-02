// Tutorial progress storage (SPEC-multi-2d-tutorial-part1-v1 TUT-P1-R06, R07).
// This is the only module that touches browser storage, and it uses exactly one key. Progress is browser-local: it is never
// written into, or read from, any saved game. Every storage error falls back to a fresh in-memory state, so the tutorial
// keeps working and never throws.
//
// S1-50YR: lessons and step ids change between builds, so load() keeps what it can instead of
// discarding everything for one bad field. It knows nothing about lessons: a step id or lesson id the current build does not
// have is simply kept, and the runner ignores it (an unknown activeStepId makes the runner open the first unfinished step; a
// lesson that is no longer startable is treated as no running lesson). Only a value that is not tutorial progress at all —
// not JSON, not an object, or another schemaVersion — falls back to a fresh state. The stored key is not rewritten by
// load(); the next ordinary save() writes the repaired shape.
export const STORAGE_KEY = 'ccf.multi.tutorial.v1';

const OPENINGS = Object.freeze([null, 'guided', 'controls', 'none']);

// A readable key can still be unwritable when the browser quota is full.
let storageReadable = true;
let storageWritable = true;

export function isStorageAvailable() {
  return storageReadable && storageWritable;
}

export function freshState() {
  return { schemaVersion: 1, opening: null, activeLessonId: null, lessons: {}, simplifyOverride: false };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function validLesson(entry) {
  return isPlainObject(entry) &&
    isStringArray(entry.completedStepIds) &&
    typeof entry.completed === 'boolean' &&
    (entry.activeStepId === null || typeof entry.activeStepId === 'string') &&
    isPlainObject(entry.baselines) &&
    (entry.thenSnapshot === null || isPlainObject(entry.thenSnapshot));
}

// One stored lesson entry, repaired field by field: the completed step ids that are strings (append-only, duplicates
// dropped), the completed flag, an active step id (any string; the runner decides whether it still exists), the step
// baselines and the Then picture. Returns null only when nothing usable is left (not an object).
function salvageLesson(entry) {
  if (!isPlainObject(entry)) return null;
  const completedStepIds = Array.isArray(entry.completedStepIds)
    ? [...new Set(entry.completedStepIds.filter((id) => typeof id === 'string'))] : [];
  return {
    completedStepIds,
    completed: entry.completed === true,
    activeStepId: typeof entry.activeStepId === 'string' ? entry.activeStepId : null,
    baselines: isPlainObject(entry.baselines) ? entry.baselines : {},
    thenSnapshot: isPlainObject(entry.thenSnapshot) ? entry.thenSnapshot : null,
    ...(typeof entry.checkpointSessionId === 'string' ? { checkpointSessionId: entry.checkpointSessionId } : {}),
    ...(entry.course === 4 ? { course: 4 } : {}),
    ...(isPlainObject(entry.readings) ? { readings: entry.readings } : {}),
    ...(isPlainObject(entry.readingSource) ? { readingSource: entry.readingSource } : {}),
    ...(isPlainObject(entry.savedReadings) ? { savedReadings: entry.savedReadings } : {}),
  };
}

// The stored state, repaired: every field the current schema knows is kept when usable and defaulted when not. Unknown extra
// fields are dropped. Returns null when the value is not schemaVersion 1 tutorial progress at all.
// mapWelcomePending (Playtest Round 2, Phase 2) is additive: it is stored only while the "Welcome to the Woodland Map" card
// is still waiting for its button, and is kept only when it is exactly true. Progress saved without it loads unchanged.
export function salvageState(value) {
  if (!isPlainObject(value) || value.schemaVersion !== 1) return null;
  const lessons = {};
  if (isPlainObject(value.lessons)) {
    for (const [lessonId, entry] of Object.entries(value.lessons)) {
      const kept = salvageLesson(entry);
      if (kept) lessons[lessonId] = kept;
    }
  }
  return {
    schemaVersion: 1,
    opening: OPENINGS.includes(value.opening) ? value.opening : null,
    activeLessonId: typeof value.activeLessonId === 'string' ? value.activeLessonId : null,
    lessons,
    simplifyOverride: value.simplifyOverride === true,
    ...(value.walkCueUsed === true ? { walkCueUsed: true } : {}),
    ...(value.mapWelcomePending === true ? { mapWelcomePending: true } : {}),
  };
}

export function load() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    storageReadable = true;
  } catch {
    storageReadable = false;
    return freshState();
  }
  if (raw === null) return freshState();
  try {
    return salvageState(JSON.parse(raw)) || freshState();
  } catch {
    return freshState();
  }
}

export function save(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    storageWritable = true;
  } catch {
    // Blocked or full storage: the tutorial keeps running in memory for this page.
    storageWritable = false;
  }
}

export function lessonEntry(progress, lessonId) {
  if (!validLesson(progress.lessons[lessonId])) {
    progress.lessons[lessonId] = { completedStepIds: [], completed: false, activeStepId: null, baselines: {}, thenSnapshot: null };
  }
  return progress.lessons[lessonId];
}

// Append-only: once recorded, a step stays complete even if the woodland later changes back. Only reset() removes it.
export function markStepComplete(progress, lessonId, stepId) {
  const entry = lessonEntry(progress, lessonId);
  if (!entry.completedStepIds.includes(stepId)) entry.completedStepIds.push(stepId);
}

export function reset() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    storageWritable = false;
  }
  return freshState();
}
