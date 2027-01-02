# Task 4 review: first-time button highlights

- **Commit reviewed:** `facec128c58d8299e79beea2c7eecbfa01f47da4`
- **Base:** `29f7d329f837831611c798597a4053ebc5ed1faa`
- **Reviewer:** independent, read-only. Product and test files were not changed.
- **Method:** read the diff, then played the page in headless Chromium with real clicks. A stand-in for the desktop transport (`window.chrome.webview.postMessage`) was used with the real local bridge. No lesson or woodland state was injected.

## Result

One blocking finding. The walk cue is retired for good on the first click, in browser storage. After a failed launch followed by a reload, or after Restart Scenario 1, the locked "second half of Rack 1" step has no cue at all. The base showed one in both cases. Pruning, the occupied pin and the two-beech test repair are sound.

## Checks

| Item | Result | Evidence |
|---|---|---|
| Release builds (solution, then UI project) | PASS | 0 warnings and 0 errors each |
| `module-graph.mjs` | PASS | 63 modules, acyclic |
| `golden.mjs` | PASS | Reached Year 8 in 19.4 s |
| `stage3-two-beech.mjs` at 1280 | PASS | 3 of 3 runs, 0 page errors |
| `button-cues.mjs` at 1280 | PASS | 43 s |
| New test fails on the base | PASS | Base UI build fails at "walk glow visibly changes" |
| New test fails with a broken cue | PASS | Two altered builds both failed: walk cue never retired, and prune cue removed |
| First walk cue (`walk-mark`), 1280 and 1920 | PASS | One cue only, pulsing, in view |
| Opening walk does not use up the cue | PASS | Opening cancelled, cue still appears at `walk-mark` |
| Escape at the walk step | PASS | Cue hides, step unchanged |
| Returned walk (bridge lock, then unlock), both sizes | PASS | Walk cue gone, second half opens, next cue is Overlays |
| Failed launch, same page | PASS | Notice shown and "Work on the Stand Map" offered |
| Failed launch, then reload, both sizes | **FAIL** | No cue and no map alternative (F1) |
| Brand-new woodland through Restart Scenario 1, both sizes | **FAIL** | No walk cue at `walk-mark` (F1) |
| Stage 2 `follow-up` after the cue is used | PASS | New test covers it. The card names the button |
| Stage 3 `plant-beech` first use, then cancel | PASS | One pulse, then gone. The card says to press Walk This Rack in 3D again |
| Stage 4 closing walk after the cue is used | PASS | New test covers it: no stuck cue |
| Plain browser, no desktop host | PASS | Walk button never cued. The Stand Map route is cued instead |
| Prune cue order, both sizes | PASS | New test at 1280: tab, heading, Prune all. Own scripts at both sizes: heading, Prune all, then Approve |
| Declining the pruning | PASS | Approve stays enabled and prominent, and the card says to choose it. Approve then cues Execute |
| Prune all, then remove one order | PASS | Approve is cued, then the cue returns to Prune all |
| Section opened and closed; plan approved; Edit plan | PASS | One correct cue each time |
| Scrolled prune box | PASS | Three scroll positions at each size. Glow not cut off, sticky button covers no text |
| `body:has([data-tutorial-stage])` leak | PASS | After pausing, the heading has no border or padding. The attribute is set only for Scenario 1 lessons |
| Reduced motion | PASS | Steady outline, no animation |
| Keyboard focus | PASS | 3 px butter outline on the prune heading. Focus was set by script |
| Occupied pinned square (Stage 3) | PASS | Inspect Cell is cued with the tool on or off, matching the hint. Desktop at 1280, plain browser at 1920 |
| Two-beech repair not weakened | PASS | Waits for the selected tree's report and the redraw, and adds stricter on/off checks |
| Edit bounds, frozen wording, Save v3, maths in JS, names and paths | PASS | Only `src/Ui/multi` and `tests` changed. No card text changed. The new flag is in tutorial browser storage, not the save |

## Findings

### F1: BLOCKING. A used walk cue never returns, even in a new woodland or when no walk happened

**Where:** `src/Ui/multi/tutorial/runner.js`, the `walk-rack` click listener in `initTutorial` and the `walk` branch of `guidedControl`; `walkCueUsed` in `persistence.js`.

The click stores `walkCueUsed` before the launch is known to work. Nothing clears it on Restart or Replay. Only resetting all tutorial progress removes it.

**Reproduction A, failed launch:**
1. Start Scenario 1 with the desktop transport and play to "You've finished the first half of Rack 1".
2. Press Walk This Rack in 3D while the walk request fails.
3. Reload and continue.

**Reproduction B, new woodland:**
1. Press the walk button once at that step.
2. Choose Menu, Restart Scenario 1, and play to the same step.

**Seen on this commit, 1280 and 1920:** zero highlighted controls. The map half is locked with "Opens after your 3D walk". The card says "Return to the 3D woodland" but never names the button, and "Work on the Stand Map" is not offered.

**Seen on the base, 1280:** the walk button has a steady highlight in both cases, so this is a regression.

**Why it blocks:** the player has to find an unnamed button to go on. Anyone who has pressed it once, including someone replaying for a playtest, never sees requirement 1 again.

**Suggested repair:**
- Clear the flag when a fresh Scenario 1 woodland starts (Restart, Replay or Start).
- Do not store it for a launch that failed or was cancelled. Hiding the cue for the current page is fine.
- Or keep the base's steady highlight at later walk steps and pulse only the first.
- Add both reproductions to `button-cues.mjs`.

### N1: NOTE. Escape on the prune cue also removes the Approve cue

With the prune cue hidden by Escape, nothing is highlighted until the plan is approved or pruned. Approve is still prominent and the card names it.

### N2: NOTE. The new test does not cover some paths

It does not cover a returned walk, a failed launch, a restart, declining the pruning, or removing prune orders. Except for F1, these passed in my own scripts.

## Not verified

- The real desktop app and a real Unity walk.
- A plan with no eligible Crop Trees: read in the code only, where the prune cue is not offered.
- Scenario 2, Scenario 3 and Woodland Builder were not played. That the new cues do not reach them comes from the code and the paused-lesson check.
- Skipping a lesson, and resuming a paused one.
- The prune section with Money on.
- `button-cues.mjs` and `stage3-two-beech.mjs` at 1920, and the nine node suites: builder's evidence only.
- The original two-beech failure was not reproduced. Its cause was judged from the code and comments.

NEEDS CHANGES
