// Tutorial runner (SPEC-multi-2d-tutorial-part1-v1 §5.1). Skeleton (T-04): wired into main.js, no behaviour yet.
import { evaluateCheck } from './checks.js';
import { LESSONS } from './curriculum.js';
import { load } from './persistence.js';

let progress = null;

export function initTutorial() {
  progress = load();
}

export function tutorialAfterRender() {
  if (!progress || LESSONS.length === 0) return;
  evaluateCheck(null, null, null);
}

export function tutorialEscape() {
  return false;
}
