# Independent review: Playtest Round 2, Phase 1 (Unity 3D)

**Current decision: APPROVED for `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893`.** See "Delta re-review" at the end. The first review below is kept as history; its NEEDS CHANGES decision on `074474b7` is superseded.

## First review (history, superseded)

- Reviewed commit: `074474b7c7f738280fb0544ea02dc03c9827feb3` (handoff on top of final code commit `5f40a7d211a81b69bd4026b9ff11483859f9e916`).
- Base: `c92d4619cc5d70769de49220ea6c6c08a1960049`.
- Reviewer: Claude Opus 5.6. The reviewer did not write this work and changed nothing in it. This file is the only addition.

The tutorial walks work well at both sizes. One blocking finding remains: on walks without a lesson, the guide panel can no longer be hidden at all.

## Blocking

### B-1. On a walk without a lesson, `[M]` does nothing and the panel cannot be hidden (regression)

**Requirement:** `[M]` is the panel's single toggle and folds it to a slim `[M] Show guide` pill.

**Who meets it:** the Woodland Map sends no tutorial stage for any woodland other than Scenario 1's starter (`scenarioWalkStage` returns null), so ordinary Builder woodland walks are affected. From reading the code, look-only walks (for example, an approved Work Plan) are affected too, because `Teaching` is also false there.

**Reproduce** (1280x720):

1. Start a marking walk with no `--ccf-tutorial-stage` and no objective. The "FREE MARKING / Mark as you choose" panel is open.
2. Press `M`. Nothing happens. The panel has no `[M] Hide guide` button.
3. Press `R` until the HUD is Hidden. The top bar, bottom bar and minimap go, but the panel stays.

The base code (build L10, `ce2c568`), on the same kind of walk, shows a "Hide" button. Tab, then a click on it, folds the panel.

**Cause:**

- `RackKeys.TogglePanel` returns early when `teaching` is false.
- `RackWalkHud.Guide` hides the fold button with `Visible(fold, s.Teaching)` and only folds when `s.Collapsed && s.Teaching`.
- `MTogglesThePanelAndEscNeverStopsAtIt` asserts this behaviour ("no lesson, nothing to fold"), so the suite passes with it.
- The Controls page still lists `M` as "Fold the guide panel to a slim pill" on these walks.

**Suggested repair:** let `M` and the button work whenever the panel is shown, and change that assertion.

**Evidence:** `~/ccf-scratch/review-playtest-r2-20261223/play/runs/u1/` (base, before and after Hide) and `runs/u2/` (this build, after `M` and after `R`).

## Notes (not blocking)

- **N-1. The message for a tablet click outside the outline is never visible while it matters.** The handoff says such a click "shows a short notice". `RackStand.TabletPicked` does call `Notify`, but `RackWalkHud` only shows notices while the tablet is lowered, and the pick only happens while it is raised. Clicks in the first half and in Rack 2 correctly did not count, but showed no message (`runs/a1280w2/d3-pick-first-half.png`, `e1-pick-rack2.png`). The panel still says what to click, so nobody is stuck. Worth fixing with B-1.
- **N-2. A player who marks everything first gets wording for the wrong moment.** With 4/4 done, the raised tablet's title is "Find the half still to mark" and the text says "then plan where to walk". The drawing's caption says "Dashed: still to mark" (`runs/b2/h1`, `h4`). The action asked for is right.
- **N-3. The same player is never asked for a second-half Habitat Tree.** The tablet request comes first, and raising the tablet then cancels the `HalfHabitat` step. The walk goes straight to the return with "Habitat Tree in this half" unticked (`runs/s2/1-picked.png`). The Woodland Map does not require that tree, and the handoff's test states this order, but on base the request came before the tablet.

## Agreement with the current Woodland Map (`55a61357de7bd63add51874b00c3d2accccf1790`)

**Outcome: the half rule and both returns still agree.**

- `checks.js`: compared with the builder's copy, `halfFigures` only moved its 20 m comparison into `rack1HalfOf`. The boundary, counts, pairing, Habitat Tree and completion rule are unchanged, and still match `RackHalf`.
- `walk.js`: changes are the loading screen, wording, and a `walkFinished` hook. The walk request, objective and message are unchanged.
- Step 5 now waits for "I've finished the first half". My driver pressed it, and the walk step then opened normally.
- Walk 1 played by hand in the Player, then returned: the Woodland Map moved to `stand-metrics`.
- Walk 2 finished in the Player on returning walks, twice: the Woodland Map moved to `draft-review` both times.
- A partly finished half returned early: the Woodland Map stayed on `walk-mark`.

**Limit:** building the current 2D server needs `.p0ref`, which was off limits. I served the current page files (HTML, CSS, JavaScript) to the browser over the builder's older compiled server. The newer engine code, including its shorter Habitat Candidate list, was not run with this Player.

## What I ran

Player: the existing L13 Linux build of `5f40a7d2`, on a private virtual display with isolated configuration, one Player at a time.

| Check | 1280x720 | 1920x1080 |
|---|---|---|
| All four tablet holds, both sizes, against the panel | clear | clear, with the longest text |
| Longest guide text (three wrong-half trees and three stray fells named) | all readable; the drawing shrinks | fits |
| Wrong-colour feedback (Fell, then Habitat, on the Crop Tree) | fits | not run |
| Folded panel, then a new step | reopens | not run |
| Folded panel, then a mark change inside the same step | stays folded | not run |
| Esc while folded; while inspecting (closes the inspection, then pauses) | correct | not run |
| Esc with the tablet raised and the panel open | pauses at once | not run |
| `M` with the tablet up | folds and reopens | not run |
| Everything marked before the tablet; undo and redo before and after the tablet job | guide follows; return offered only at the end | finish-first path only |
| Tablet raised and lowered without a pick | still asks | not run |
| Later walk after the step has passed | not run | free marking; `M` works |

- No exceptions in any completed walk. Two launches stopped at the bridge notice because my own driver had left a walk lock behind after sending an invalid request. Those two are not evidence about the build.
- Read the full diff and every changed base test. Apart from the no-lesson assertion in B-1, the changes follow the requested behaviour.
- Fence: only `Assets/ForestPrototype/**` and the handoff folder differ from base. No scene, prefab, package, setting, tool or bridge-contract change.
- No owner name or absolute home or media path in the added lines. Every commit has an `Executed-By` trailer.
- `SprayHandAnchor` and `TabletHandAnchor` are intact, with no placeholder hand.
- Checked the recorded results: 201/201 on `5f40a7d2`, and the mutation summary for runs A to E.
- Looked at the builder's 1280x720 screenshots (all but the last two), the first six at 1920x1080, and the 1920x1080 floor-ring shot. The Crop halo is a single soft band. Competitor arcs fade from red to pale. Crop Trees, Crop Candidates, Habitat Trees and Competitors are easy to tell apart by shape as well as colour.

## Not tested

- EditMode, the mutation runs and the build were not repeated.
- Look-only walks were read in code, not played.
- Windows, real-desktop frame rate, and the laptop hand.
- The current 2D engine code (see the limit above).

Decision of the first review, on `074474b7`: NEEDS CHANGES. **Superseded by the delta re-review below.**

## Delta re-review

- Reviewed commit: `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893` (handoff on top of final code commit `1bf839103dd7150190379d7e9fffb7963e4c54ae`).
- Delta base: `074474b7c7f738280fb0544ea02dc03c9827feb3`. Original base: `c92d4619cc5d70769de49220ea6c6c08a1960049`.
- Reviewer: Claude Opus 5.6, a different session from the first reviewer and the builders. Nothing in the work was changed.
- Checkout tested: merge commit `38e1579102ecc3e71c7176bf2dcf8654a147c49c`. It differs from the reviewed commit only by this file, and its `Assets/`, `Packages/` and `ProjectSettings/` are identical to `1bf83910`.

**Outcome: all four findings are fixed, and no blocking finding remains.**

| Finding | Result | What was seen in Player L14 at 1280x720 |
|---|---|---|
| B-1 (was blocking) | Fixed | The first review's steps no longer fail. On a free-marking walk, `M` folds the panel to the pill and reopens it, and `R` to Hidden removes the panel or pill. On a look-only walk, `M` and the button both do the same. |
| N-1 | Fixed | The outside-click message shows in the panel and, when folded, in the pill. It is clear of the tablet in both. This was a player who had marked first, the case the builder had not captured. |
| N-2 | Fixed | "Check the half you finished"; the caption reads "Dashed: the half you finished". |
| N-3 | Fixed | The Habitat Tree request comes before the tablet check. Pressing T skips it and it does not come back. The walk returned without that tree, and the Woodland Map moved on to `draft-review`. |

### EditMode on the final code

The recorded 205/205 run names `14a01eec`, the parent of the final code commit, so the full suite was run again on the merged checkout.

- **205 total, 205 passed, 0 failed, 0 skipped.**
- 0 C# errors, and no warnings from any file changed in the repair. The compiler warnings missing from the builder's base list are in five untouched Editor setup scripts.
- Unity rewrote no tracked file.
- Two earlier attempts stopped before importing because the isolated configuration had no Unity licence. They ran no tests and are not evidence about the build.

### Combinations tried

- Free marking: fold, `R` through every HUD state, tablet raised and lowered while Hidden, `M` while Hidden (no effect), then back. The folded state was kept. The panel also folds with the tablet raised. Esc pauses at once when folded.
- Look-only: Esc with the tablet raised pauses at once.
- Lesson walk with the HUD Hidden: the panel stays, and `M` folds and reopens it, as on base.
- `M` while a notice shows: on foot the notice stays in its own box; with the tablet raised it moves to the pill.
- Marked first, then undo and redo at three points: at the Habitat request, during the final check, and after the pick. The guide went back to the missing competitor each time, then forward to the right step. The Habitat request returned only before the tablet had been raised.
- Four Player runs, no exceptions. Every Player closed after Return.

### Tests

- The builder's run on the unfixed code fails six tests, covering B-1, N-1, N-2 and N-3 with the expected messages.
- Reading the tests against the fixes: they would fail if folding, hiding, the finisher wording or the request order were undone.

### Fence

- Only `Assets/ForestPrototype/**` and the handoff folder differ from the original base.
- No owner name or absolute home or media path in the lines the repair added. All seven commits have an `Executed-By` trailer.

### Notes (not blocking)

- **D-1. The folded pill's notice has no automated test.** The N-1 test checks `RackWalkHud.Feedback` only. If the pill stopped carrying the notice, the suite would still pass. It works in the Player.
- **D-2. On a look-only walk, `R` to Hidden still leaves the top bar with "Read only".** The guide panel does go. The rule (`frame || !s.Marking`) is the same on the original base and the repair did not touch it. Decide separately whether Hidden should remove this bar too.

### Not tested

- 1920x1080 in this re-review; the builder's screenshots cover it.
- The opening walk (Walk 1), and accepting the second-half Habitat Tree, were not replayed.
- The normal Walk 2 outside-click message was not re-shot; my keys arrived before that walk had loaded. The builder's screenshot of it, with the panel folded, was inspected.
- On the free-marking walk only `M` was used, not the button. The button was used on the look-only walk.
- The mutation runs and the build were not repeated.
- Windows, real-desktop frame rate, and the laptop hand.
- The current 2D engine: the page files were current, but the compiled 2D server was the older one, as in the first review.

Evidence: `~/ccf-scratch/rereview-playtest-r2-20261223/` (`logs/rr3.xml`, `play/runs/`, `evidence/`).

INTEGRATION DECISION: APPROVED
