// Tutorial lesson registry and chrome strings (SPEC-multi-2d-tutorial-part1-v1 §5.1). Skeleton (T-04).
import { LESSON as LESSON_CONTROLS } from './lessons/controls.js';
import { LESSON as LESSON_01 } from './lessons/01-reading-releasing.js';
import { LESSON as LESSON_02 } from './lessons/02-next-generation.js';
import { LESSON as LESSON_03 } from './lessons/03-timber-habitat.js';
import { LESSON as LESSON_04 } from './lessons/04-whole-woodland.js';

export const LESSONS = Object.freeze([LESSON_CONTROLS, LESSON_01, LESSON_02, LESSON_03, LESSON_04]);
