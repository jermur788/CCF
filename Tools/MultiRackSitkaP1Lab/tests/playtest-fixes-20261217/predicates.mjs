// Pass rules the Chromium driver (drive-playtest-fixes.mjs) applies to what it reads from the page. They live here, as pure
// functions, so playtest-fixes.test.mjs can prove each rule rejects the regression it guards against (repair round 2, F3/F4).

// B2 / F3: Extend after Execute with one more Rack 1 removal pending (mixed). `executed` is the Extend read with only the
// executed removals; `mixed` the read after `added` new pending removals. The preview must count the executed removals AND
// each new pending one, say it read both kinds, and still propose Rack 2 removals. A preview that ignores the new pending
// removal (same count, or an "already felled" window only) fails.
export function extendMixedOk(executed, mixed, added) {
  if (!executed || !mixed || !executed.source || !mixed.source || !Number.isInteger(added) || added < 1) return false;
  return mixed.state === 'ready' && executed.state === 'ready' && mixed.year === executed.year &&
    executed.pending === 0 && mixed.pending === executed.pending + added &&
    mixed.source.removed === executed.source.removed + added &&
    /marked to fell/.test(mixed.source.window || '') && /already felled/.test(mixed.source.window || '') &&
    mixed.removals > 0;
}

// B4 / F4: Start → Begin over an unsaved Year-4 Scenario 1 woodland must stop at Scenario 1's own discard question
// ('discard'). Opening the walk at once ('walk', a silent discard) or the generic New Woodland question ('generic') fails.
export function beginOverUnsavedAsked(next) {
  return next === 'discard';
}
// Cancel on that question keeps the woodland: same session, same year, still unsaved, and no further opening walk.
export function cancelKeptWoodland(before, after) {
  return Boolean(before && after) && after.sessionId === before.sessionId && after.year === before.year &&
    after.unsaved === true && after.walks === before.walks && after.walkOpen === false;
}
// Accepting it gives the opening walk on a new, untouched Year-0 starter.
export function freshStarterWalk(before, walked) {
  return Boolean(before && walked) && walked.sessionId !== before.sessionId && walked.year === 0 && walked.plan === 0;
}

// F1: after Quit checks whose replies were held back, a later edit, and the old replies' release, nothing may have closed
// the app and the page must still know the woodland is unsaved (as the server does).
export function quitStayedSafe(after) {
  return Boolean(after) && after.quitPosts === 0 && after.page === true && after.server === true;
}
