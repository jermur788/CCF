# Track B independent review: 2D tutorial wording, Step 5 and the one loading screen

Commit reviewed: `1c657c6dcc40048bf9943236d385fc23a02d2381`. Base: `60f62032c5a8982cfa504b7cd52793db36bd4a30`.
The reviewer did not write this work and changed nothing in it. This file is the only output.

## Result in short

The Step 5 behaviour, the second half's rings and the shared loading screen all work. They held up in every ending, reload and
old save I tried. Nobody got stuck and nobody was sent backwards. All changed files are inside the permitted folders.

One thing blocks. The new Step 8 text tells the player that a button gives a close-up side view of a forked trunk. It does not.
This is an eye-level cue on a map card, which is what requirement 2 asked to remove. It is a wording fix.

## Findings

### F-01 — BLOCKING — Step 8 promises a side view that the map never shows

Where: `tutorial/lessons/01-reading-releasing.js`, step `rack2-thinning`, `note`.

New text: "Choose Inspect R2-13 to look at the proposed Habitat Tree close up: from the side you can see its trunk split into two
leaders, which you can't judge from above."

What happens: the button only slides the map to that tree (`hooks.focusProposal` in `main.js`, a camera FOCUS). It does not
zoom in, tilt the view, select the tree or open a close-up. The player has usually just been told to choose Overhead, so they
are left looking straight down at the crowns.

How to reproduce: play Stage 1 to Step 8 in a browser, open Extend, press Inspect R2-13. I tried three starting views:

| View before pressing the button | What is on screen afterwards |
|---|---|
| Overhead (what Steps 5 and 6 tell the player to use) | Same height, camera elevation 90 degrees, crowns only |
| Tilted by hand | Same height, camera elevation 41 degrees, crowns only |
| Tilted and zoomed right in by hand | The bases of several unmarked trunks; no fork visible and nothing to say which is R2-13 |

The button behaves the same on the base commit, but the base text only said the tree has a fork. The claim that this button shows
it from the side is new. The project's own test now also pins the untrue wording
(`tests/encyclopedia/encyclopedia.test.mjs`, `/Inspect R2-13.*close up.*two leaders.*can't judge from above/`), so the test passes
while the sentence is false.

Suggested fix (text and that one test line only): say that Inspect R2-13 centres the map on the tree, that the panel lists it as
a forked stem, and that the fork itself is something to look at on a 3D walk of Rack 2. For example: "Choose Inspect R2-13 to
centre the map on the proposed Habitat Tree. The panel lists it as a forked stem: its trunk splits into two leaders. You can't
see that from above, so look for it if you walk Rack 2 in 3D." No code change is needed.

### Notes (not reasons for another round)

- **N-01 — NOTE — "Every amber ring in this half stays on" is not quite true.** The simulator stops suggesting trees within
  5.5 m of a Crop Tree, so marking one can remove several rings. I saw four rings become one after a single mark. This is the
  engine's existing spacing rule and the step itself behaves correctly. Three sentences in Step 5 overstate it ("Every amber ring
  in this half stays on", "The rings in this half stay on until you say you've finished", "or every amber ring in this half").
  Please fix these while editing for F-01, for example: "The remaining amber rings stay on. Rings very close to a tree you mark
  disappear, because its crown needs that room."
- **N-02 — NOTE — Step 4 says "You will look at trees up close on your 3D walk" to browser players, who have no 3D walk.**
  "On a 3D walk" would be true for everyone.
- **N-03 — NOTE — after a reload on Step 6 the rings are off.** The desktop card says the second half's amber rings "appear
  there", but does not say to turn on Show Crop Candidates again. The rings do come back when it is switched on.
- **N-04 — NOTE — after "Mark it on the Woodland Map instead" the card still says "Walk Rack 1 in 3D".** The rings open and the
  step can be finished, but the map wording that already exists for the browser path would suit better.
- **N-05 — NOTE — keyboard focus drops to the page after the Step 5 finish button.** The tutorial's Continue button does the
  same. After Continue, Tab returned to the map and F6 to the tutorial card, so a keyboard player is not trapped.
- **N-06 — NOTE — "Old, odd-shaped trees often give wildlife more places to live".** The project's CCF book notes on cavities,
  bark pockets and veteran trees support the general idea. The suggested tree here is not old (the plantation is even-aged), so
  "Trees with forks, heavy branches or damage" would match the encyclopedia and this woodland better.
- **N-07 — NOTE — one more "Management" outside this track.** `src/Ui/MultiApi.UnityBridge.Live.cs:92` sends "Cancel the
  approved plan in Management to change marks." with a view-only walk. It joins the known Unity pause-menu follow-up.
  History's "Management review" is a different use of the word and is fine.

## What I ran

Clean Release build with SDK 8.0.133, headless Chromium, free ports.

| Check | Result |
|---|---|
| Clean Release build | PASS, 0 warnings, 0 errors |
| Module graph | PASS, 52 modules, acyclic |
| `tests/trackb-tutorial-loader/drive-trackb.mjs`, both sizes and both paths | 4 PASS, 0 FAIL, no console, page, HTTP or CSP errors |
| 18 node test files | 14 pass; the same 4 files fail that the builder's base log shows failing |
| Builder's logs for the ladder, wave3 and intro drivers | Read; base and new stop at the same old-intro expectations |
| Loading painting | 799,962 bytes, SHA-256 `fb6d605f2a3394b0733d525a878efce0760df082e48837d168b8c0be7a016118`, unchanged |

### My own play-throughs

**Marks, undo and keyboard (browser path)**
- Undo before finishing: the counter drops to 3 of 4, the button switches off and "Show the next one" selects the right tree.
- Removing the Habitat Tree: the button switches off and "Show my Habitat Tree" selects it. Restoring it switches the button on.
- The finish button works with Enter. Undo after finishing stays on Step 6 and can be repaired; the half can still be completed.
- Marking until no ring is left moves on by itself, with 6 Crop Trees.
- The builder's driver, which I ran, compares Tab and Shift+Tab with the visible rings at every mark: always an exact match.

**Saves made by the base commit, loaded here**
- Mid Step 5, start of Step 6, half way through Step 6, and Step 7: each opens on the step it was saved on. The first two were
  played on successfully. Base also restarts the Step 6 count after a Load, so that is not new.
- With the desktop stub, the Step 6 save opens with the second half closed, and "Mark it on the Woodland Map instead" opens it.

**Restart, other woodlands, reload**
- Restart Scenario 1, pausing the lesson, and Scenario 2 and back all behave. Paused play shows every ring in the rack.
- Reload in Step 5, in Step 6 and during a walk all recover.

**3D walk endings (desktop stub through the bridge)**

| Ending | Second-half rings before | After | Loading screen |
|---|---|---|---|
| Returned, or cancelled (driver) | none | open | clears |
| Walk of Rack 2, then back to Rack 1 | none | still closed, correct | clears |
| Unity stops responding (full 60 s wait) | none | open | clears |
| Desktop app refuses the request | none | open, with a message | clears |
| Server error when starting the walk | none | open, with a message | clears |
| Server without live marking (map fallback) | none | open, with a message | clears |
| Connection lost, cancel fails, go back | none | still closed; the map link is offered | clears |

**Loading screen**
- First paint is a dark stage with the status line and bar, with no white flash. With the painting delayed 4 s the title and bar
  still show. Reduced motion stops the bar animation and the fade.
- It clears with no WebGL, after a failed first read, and after a failed woodland creation. If every first read fails and the
  player presses Start, it clears after about 30 s with a clear message, the same as base.
- If the page script never loads, the 45 s rule removes it (checked by moving the animation clock forward).
- It did not appear during an ordinary Advance Year. Text is readable at both sizes. The status line is a polite live region.

**Edited tests.** The Step 5 changes in `stages.test.mjs` and `drive-flow-a.mjs` are stricter than before. The others follow the
new wording. None drops a behaviour check; the encyclopedia line in F-01 is the only one that pins something untrue.

## Combined check with Track A and Track C

Scratch merge of this commit with `5daa38428803a0ca7cc5da00b96fe56f453e29b5` and
`ddf840086c943a78d0d1dd61d514e295428432b3`. The merge was clean and the build gave 0 warnings and 0 errors.

- Track B driver at 1920: 2 PASS. `walk-rack/drive-flow-a.mjs`: 4 PASS. The 18 node files give the same results as this branch.
- I played both paths from Step 1 through Extend Treatment into Rack 2, with no errors.
- Step 4 stays true. The simulator suggests R1-75, R1-96 and R1-122, and the lesson shows only R1-122, so "One tree in Rack 1
  gets a light green ring" is what the player sees.
- Step 8 still proposes R2-13 as a forked stem, and applying it marks R1-122 and R2-13.
- The page title is still "Woodland Rack Map", which Track C looks for.
- **No problem exists only in the combination.** F-01 appears there too and belongs to Track B. Tracks A and C need no change.

## Not tested

- Unity and the real desktop app, by rule. Walks used a stand-in for the desktop app and the real server.
- A real screen reader; I checked only the attributes.
- The Woodland Builder (Free Play), which is locked until Scenario 1 is finished. I tested paused play and Scenario 2 instead.
- Stages 2 to 5 were read as text, not played. They contain no "Management" as a view name and no "thick side branches".
- Track A's core tests and Track C's launcher tests were not repeated.

INTEGRATION DECISION: NEEDS CHANGES
