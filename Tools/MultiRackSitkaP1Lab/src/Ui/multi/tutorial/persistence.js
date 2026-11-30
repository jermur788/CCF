// Tutorial progress storage (SPEC-multi-2d-tutorial-part1-v1 TUT-P1-R06). Skeleton (T-04): in-memory only.
export const STORAGE_KEY = 'ccf.multi.tutorial.v1';

export function load() {
  return { schemaVersion: 1, opening: null, lessons: {}, simplifyOverride: false };
}
