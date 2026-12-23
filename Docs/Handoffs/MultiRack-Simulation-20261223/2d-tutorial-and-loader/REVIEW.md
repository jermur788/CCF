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

Round 1 decision (superseded): NEEDS CHANGES

# Round 2: delta re-review

Commit reviewed: `e6454047a5d1a828a47d904a52050c1f1daa93a7`, checked as merged with this file at
`c76c80dbf7c4fc0aacd2c33f0d3b0e53e51aee54`. Only the difference from `1c657c6dcc40048bf9943236d385fc23a02d2381` was reviewed.
The reviewer did not write this work and changed nothing in it.

## Result in short

F-01 is fixed. The Step 8 text now says what the button really does, on both the browser and the desktop path. The other
corrected sentences (N-01, N-02, N-03 and N-06) are also true and plain. The longer cards can be read in full at both sizes.
There are no new findings, blocking or otherwise.

## Findings

| Item | Round 1 | Now |
|---|---|---|
| F-01, Step 8 text and its test | BLOCKING | **Fixed** |
| N-01, Step 5 rings | Note | Fixed |
| N-02, "a 3D walk" | Note | Fixed |
| N-03, Step 6 rings after a reload | Note | Fixed |
| N-06, which trees help wildlife | Note | Fixed |
| N-04, N-05, N-07 | Note | Left as agreed follow-ups; not looked at again |

**F-01.** I played to Step 8 and pressed Inspect R2-13. The tree started 25 to 30 m from the middle of the map and ended
exactly in the middle, inside the green dashed ring. The view stayed overhead at the same zoom, showing crowns only. The
panel reads "R2-13 · Forked stem". "You can't see a fork from above" matches the screen, and "if you walk Rack 2 in 3D"
promises nothing to a browser player who has no 3D walk.

**N-01.** I marked three trees in Step 5 and compared the rings before and after each one:

| Tree marked | Rings before and after | Other rings that went, with distance | Nearest ring that stayed |
|---|---|---|---|
| R1-85 | 8 to 5 | R1-79 (3.7 m), R1-92 (3.6 m) | 7.6 m |
| R1-69 | 5 to 4 | R1-72 (5.1 m) | 6.8 m |
| R1-90 | 4 to 3 | none | 10.4 m |

The marked tree's own candidate ring also goes, because it is now a Crop Tree. Adding a rival to the Fell plan removed no
further rings. All four runs gave the same result. So only rings very close to a marked tree disappear, as the text says.

**N-03.** On the desktop path, after a cancelled walk and a reload, Step 6 opened with no rings. Following the new sentence
(Overlays, Show Crop Candidates) brought back 14.

**N-06.** The new sentence matches the encyclopedia's Habitat Trees topic and no longer calls these even-aged trees old.

## Do the changed tests catch the false claim?

Yes. I ran both files on a scratch copy, now deleted:

| Step 8 or lesson text | Encyclopedia test | Wave3 test |
|---|---|---|
| Unchanged | pass | pass |
| Whole round 1 lesson file put back | **fails** | **fails** (Step 4 wording) |
| True text plus "From the side you can see the split close up." | **fails** | pass; it does not cover Step 8 |
| "You can see a fork from above" | **fails** | pass; it does not cover Step 8 |

## Do the longer cards fit?

Yes. I measured the cards in all four runs and looked at a selection of the screenshots covering both sizes. Nothing is cut
off sideways, and no card runs past the window.

| Card | 1280x720 | 1920x1080 |
|---|---|---|
| Step 4 with "Why does this matter?" open | Scrolls inside the card; the end is reachable | Fits without scrolling |
| Step 5 with "Show me how" open | Scrolls inside the card; the end is reachable | Scrolls inside the card; the end is reachable |
| Step 5 at 4 marks | The finish button shows without scrolling | The finish button shows without scrolling |
| Step 6, desktop path | Fits without scrolling | Fits without scrolling |
| Step 8 | Fits; also fits with "Show me how" open | Fits; also fits with "Show me how" open |

## What I ran

| Check | Result |
|---|---|
| Files changed | Four: the lesson text, the two test files and this track's HANDOFF.md. All permitted |
| Release build, SDK 8.0.133 (`--no-incremental`) | PASS, 0 warnings, 0 errors |
| `tests/encyclopedia/encyclopedia.test.mjs` | PASS, 30 checks |
| `tests/wave3-stage1-tutorial/wave3.test.mjs` | 7 pass, 0 fail, 1 skipped (also skipped in the builder's log) |
| My play-through to Step 8, browser and desktop path, 1280x720 and 1920x1080 | 4 of 4 completed, no console, page or HTTP errors |

I read the builder's logs for `f70156323` and did not repeat those runs. They show a clean build, the module graph passing,
both drivers at 4 PASS, and 14 of 18 node files passing with the same 4 known failures. The only later commit adds just
the handoff. Three of those failures are unchanged by the repair, and the fourth differs only in quoting the new Step 5 text.

My script, logs and screenshots are in the evidence folder's `review-2/` subfolder.

## Not tested

- Unity and the real desktop app, by rule. The desktop path used a stand-in for the app and the real server, so I did not see
  the fork on R2-13 in 3D.
- The full round 1 play-throughs, the combined check with Tracks A and C, and the two project drivers were not repeated.

INTEGRATION DECISION: APPROVED
