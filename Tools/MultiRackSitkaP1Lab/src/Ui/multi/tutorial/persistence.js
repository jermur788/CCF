// Tutorial progress storage (SPEC-multi-2d-tutorial-part1-v1 TUT-P1-R06, R07).
// This is the only module that touches browser storage, and it uses exactly one key. Progress is browser-local: it is never
// written into, or read from, any saved game. Every storage error, and any corrupt or unknown value, falls back to a fresh
// in-memory state, so the tutorial keeps working and never throws.
export const STORAGE_KEY = 'ccf.multi.tutorial.v1';

const OPENINGS = Object.freeze([null, 'guided', 'controls', 'none']);

let storageAvailable = true;

export function isStorageAvailable() {
  return storageAvailable;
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

function validState(value) {
  return isPlainObject(value) &&
    value.schemaVersion === 1 &&
    OPENINGS.includes(value.opening) &&
    (value.activeLessonId === undefined || value.activeLessonId === null || typeof value.activeLessonId === 'string') &&
    isPlainObject(value.lessons) &&
    Object.values(value.lessons).every(validLesson) &&
    typeof value.simplifyOverride === 'boolean';
}

export function load() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
    return freshState();
  }
  if (raw === null) return freshState();
  try {
    const parsed = JSON.parse(raw);
    if (!validState(parsed)) return freshState();
    if (parsed.activeLessonId === undefined) parsed.activeLessonId = null;
    return parsed;
  } catch {
    return freshState();
  }
}

export function save(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    storageAvailable = true;
  } catch {
    // Blocked or full storage: the tutorial keeps running in memory for this page.
    storageAvailable = false;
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
    storageAvailable = false;
  }
  return freshState();
}
