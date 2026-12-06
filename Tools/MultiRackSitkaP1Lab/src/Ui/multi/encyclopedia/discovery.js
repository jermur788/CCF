// In-Game Encyclopedia lookups and progressive discovery (UI Redesign Slice 4). Plain functions over the data modules: no
// DOM, no storage and no engine data, so tests/encyclopedia/encyclopedia.test.mjs can run them directly in Node.
import { TOPICS } from './topics.js';
import { EXPLANATION_TOPICS, GUIDED_UNLOCKS, SPECIES_TOPICS, TUTORIAL_TOPICS } from './links.js';

export function topicById(topicId) {
  return TOPICS.find((topic) => topic.id === topicId) || null;
}

export function allTopicIds() {
  return TOPICS.map((topic) => topic.id);
}

function own(table, key) {
  return typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : null;
}

export function topicForTutorialStep(lessonId, stepId) {
  return own(TUTORIAL_TOPICS, lessonId + '/' + stepId);
}

export function topicForExplanation(explanationKey) {
  return own(EXPLANATION_TOPICS, explanationKey);
}

export function topicForSpecies(speciesId) {
  return own(SPECIES_TOPICS, speciesId);
}

export function isGuidedLesson(lessonId) {
  return own(GUIDED_UNLOCKS, lessonId) !== null;
}

function addChapter(ids, chapter, reached) {
  for (const id of chapter.atStart) ids.add(id);
  for (const [stepId, topicIds] of Object.entries(chapter.atStep)) {
    if (reached === null || reached.has(stepId)) for (const id of topicIds) ids.add(id);
  }
}

// The topics a guided chapter has opened so far, in TOPICS order, or null when every topic is open: no lesson is running, or
// the running lesson is not a guided Scenario 1 chapter (the controls lesson). `tutorial` is a read-only copy of the
// tutorial's progress: { lessonId, activeStepId, completedStepIds, completed }.
export function guidedTopicIds(tutorial) {
  if (!tutorial || !isGuidedLesson(tutorial.lessonId)) return null;
  const chapter = GUIDED_UNLOCKS[tutorial.lessonId];
  const ids = new Set();
  for (const earlier of chapter.after) addChapter(ids, GUIDED_UNLOCKS[earlier], null);
  let reached = null;
  if (!tutorial.completed) {
    reached = new Set(Array.isArray(tutorial.completedStepIds) ? tutorial.completedStepIds : []);
    if (typeof tutorial.activeStepId === 'string') reached.add(tutorial.activeStepId);
  }
  addChapter(ids, chapter, reached);
  return allTopicIds().filter((id) => ids.has(id));
}

export function visibleTopicIds(guidedIds, showAll = false) {
  return guidedIds === null || showAll ? allTopicIds() : guidedIds;
}

export function relatedTopicIds(topic, visibleIds) {
  return topic.related.filter((id) => visibleIds.includes(id));
}

// The chapter that first opens a topic ("Chapter 1", "Chapter 2"), or null for a topic no guided chapter opens.
export function introducedBy(topicId) {
  for (const chapter of Object.values(GUIDED_UNLOCKS)) {
    if (chapter.atStart.includes(topicId) || Object.values(chapter.atStep).some((ids) => ids.includes(topicId))) return chapter.label;
  }
  return null;
}

// Case-insensitive live filter on title and keywords. Every word typed must appear somewhere in them.
export function searchTopics(topicIds, query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return topicIds.slice();
  return topicIds.filter((id) => {
    const topic = topicById(id);
    if (!topic) return false;
    const haystack = (topic.title + ' ' + topic.keywords.join(' ')).toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
