# Independent review: batch discard and Extend journeys

- Commit: `33a4f5f78980b8d99ec0d63d841bf425560e29b5`
- Base: `b8f5c62a5f7fdbec1bf5c9cd783ebad2a6c27423` (same tree as `origin/integration/2d-sim`)
- Headless only. No Unity. Engine and page breaks, and the trial merge, were made in scratch copies outside the branch.

| Check | Result | Evidence |
|---|---|---|
| One fenced, atomic request for every order kind in every rack | VERIFIED | One root assignment under the lock clears Fell, Prune, Clear, Plant/Shelter/Spot Clear and Salvage. My fixture check confirmed every kind was present. Wrong session, old year and old plan revision are refused with the same root object. |
| Approved, empty and mixed approved/pending plans | VERIFIED | An approved plan uses the existing cancel. An empty plan is an unchanged success. Every command that adds or edits orders refuses while a plan is approved, so both cannot be present through the commands; if they ever were, the page would report `done: false`. |
| Cash, trees and year unchanged | VERIFIED | Core test, plus the real Skip run below. |
| Same result as one-by-one removal | VERIFIED | All five removal commands were read against the batch. Each only removes its order, drops its executor/destination choice and adds 1 to the revision. Scenario 2 also remembers extraction rack destinations. My extra probe found equal remembered choices, and equal full saves after save, reload and four yearly advances, for pending and approved plans. |
| Undo, unsaved-progress flag | VERIFIED | Undo entries match the old order and leave out the last tree of a rack. The flag compares the progress marker, which matches the old route. |
| Page function under faults | VERIFIED | Double call, lost reply, unreadable reply, guard refusal, stale plan (409) and a changed session all gave `done: false` for the failed call. No time move followed. |
| Drop-in for the `501258bd2` caller | VERIFIED, with note 1 | Trial merge with the old function removed: 60 orders (51 fell, 9 clear) on three racks, double-clicked. One `plan/discard`, 0.51 s from click to the Skip confirmation, woodland and cash unchanged, then one `year/skip` to year 4. Stale and lost replies stopped the Skip with a clear message. |
| Discard tests can fail | VERIFIED | Of 11 engine breaks, 9 failed the shipped tests: ignored fence, no revision step, single revision step, each of five order kinds left behind, executor choices left behind. On the page, always reporting done and wrong Undo entries both failed the driver. See note 3 for the rest. |
| Five Extend/Compare journeys | VERIFIED | Diff read line by line. I ran `guided` 20/20, `unticked` 26/26 and `changes` 17/17. `fault` 7/7 and `free` 32/32 are from the builder's logs. No Compare assertion was removed or weakened. The Apply check is stronger: it now names R2-13. |
| Claim about `b1d900664` | VERIFIED | It is an ancestor of the base. It removed the forced R2-13 inspection and the move of keyboard focus to Apply. The changed expectations match that product change. |
| Changes to existing tests | VERIFIED | `SaveText` only became `internal`. UnityBridge gained the new route in its guarded-writes list and one survey refusal check. Nothing was loosened. |
| Scope | VERIFIED | 11 files. No lesson wording, layout, styling, save schema, `Phase1`, `Assets`, `Packages`, `ProjectSettings` or `.p0ref` change. All five commits carry `Executed-By`. No names or absolute host paths added. |
| Build and targeted runs | VERIFIED | Build 0 warnings, 0 errors. Discard tests 4/4. Batch-discard driver passed: 60 orders in 244 ms, 21 in 103 ms. |

## Findings

Blocking: none.

Notes for the integrator:

1. **The merge with `501258bd2` is clean in Git but breaks the page.** Both branches export `discardForSkip` in `commands.js` at different places, so Git keeps both and the module has a duplicate export (`node --check` fails). Remove the held branch's loop, as the README says. A clean merge result alone is not proof here.
2. **Two held tests need updating at that combine.** In `tests/advance-dialog-and-pin-ui/skip.mjs`, `discard` expects three `pending/remove` calls and a `plan/cancel`, and `partial` expects one confirmed removal before a refusal. Both failed in my trial for those reasons. `review`, `refusal` and `lost` passed.
3. **Small coverage gaps.** Skipping the remembered extraction rack destinations passes the shipped tests; my probe caught it and the product is correct. Leaving old destination choices in memory also passes, and had no effect on the save or later years. Removing only the page's final session/plan/year re-check passes too, because the earlier reply check already stops those faults.

## Unverified

- Timing on other machines. My figures are single runs on a shared laptop.
- The full Core, save, Node and UnityBridge suites, and `many` and `nomap` journeys, were not rerun. `lenses.mjs:72` was not investigated.
- Windows and Unity behaviour.

APPROVED
