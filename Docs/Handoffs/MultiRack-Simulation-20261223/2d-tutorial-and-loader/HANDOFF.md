# Track B: 2D tutorial wording, Step 5 and the one loading screen

Branch `feat/multi-2d-playtest-tutorial-and-loader-20261223`, based on `60f62032c5a8982cfa504b7cd52793db36bd4a30`.
Built and checked by claudeAgent / claude-opus-5-5 (high, fast). Not pushed; the coordinator pushes.

All work is inside `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`, `Tools/MultiRackSitkaP1Lab/tests/**` (UI/tutorial tests
only) and this folder. No new files under `src/Ui/multi`, no route or csproj change, nothing in `src/Core`, the launcher or
Unity. Unity was never opened.

## What changed, in plain words

1. **"Management" is now "the Woodland Map"** in every player-facing Stage 1 card, prompt, button, walk message and return
   text (Steps 1, 6, the pocket-walk objective, intro page 3, "Back to the Woodland Map" on the walk dialog). Internal names
   (`management` in code, diagnostics, saved keys and API fields) are unchanged.
2. **Each view teaches what it can show.**
   - Step 4 (Habitat Tree) no longer says "look for its thick side branches", which you can't see from above. It now says
     the light green ring marks the suggested tree, and that the map can't show bark, branches or holes but does show where a
     tree stands and how much room its crown has. Close-up checks are left to the 3D walk.
   - Step 3 (Competitor) teaches the map's red → orange → yellow numbered rings and "a crown that touches or overlaps yours".
   - Step 5 explains even spacing (roughly 5 to 7 m), good-sized crowns with room around them, and why the map is the best
     place to judge spacing while the 3D walk is better for stems and branches.
   - Step 6 lists what eye level adds (stem, forks, heavy branches) and how the two views work together.
   - Step 8 (Rack 2) keeps the fork check on R2-13. Since Repair 1 it says truthfully that Inspect R2-13 centres the map
     on the tree, that the panel lists it as a forked stem, and that a fork can't be seen from above (look for it on a 3D
     walk of Rack 2).
3. **No raw tree IDs in the Step 4 and Step 5 prompts.** Steps 2 and 3 say "the highlighted tree". The Step 2/3 example
   button now reads "Show the good first example" instead of "Good first example · R1-99". Step 5 tells the player to choose
   evenly spaced Crop Trees across the untinted first half of Rack 1. Step 5's progress line no longer names trees. A lost
   Habitat Tree or a Crop Tree without a rival now shows "Show my Habitat Tree" / "Show the next one" buttons instead of an ID.
4. **Step 5 no longer moves on by itself.**
   - Four Crop Trees with a rival (R1-99 from Step 2 counts as one) only switch on a new **"I’ve finished the first half"**
     button under the counter. The first half's amber rings stay on, Tab and Shift+Tab still cycle them, and the player can
     keep marking.
   - The step moves on when the player presses the button, or by itself only when no first-half ring is left
     (the half is complete).
   - The button re-checks the woodland when pressed, so a mark undone in the meantime keeps the step open.
   - "First half" has one definition (`rack1HalfOf` / `RACK_MIDPOINT = 20` m in `tutorial/checks.js`). The rings, the Tab
     cycle, the step check and the progress count all use it.
5. **The second half's rings wait for the 3D walk** (desktop app only).
   - On Step 6 the tinted half's label reads "Opens after your 3D walk". No second-half ring and no Tab target appear until
     a walk of Rack 1 ends. Any ending counts: returned, cancelled, stopped responding or observe-only.
   - The card also offers **"Mark it on the Woodland Map instead"**, which opens the half without a walk.
   - In a plain browser (no desktop app), or when the walk is unavailable or blocked by an approved plan, the half opens at
     once, as before. Nobody can get stuck.
   - The "opened" flag is one field (`secondHalfOpen`) in the step's existing stored baseline, tied to the woodland session.
     A reload keeps it. A new woodland or a Load starts closed again. No new save format.
   - In Step 5 the tint label now reads "Saved for your 3D walk" with the desktop app and "Saved for the second half" without it.
6. **One loading screen.** `#opening-veil` in `multi.html` is now the page's only loading screen. It shows the approved V4e
   title painting (`intro/art/ccf-intro-page-0-title-2560x1440.webp`, unchanged: 799,962 bytes, SHA-256 `fb6d605f…a016118`),
   the title lockup, one status line and a bar. `main.js` decides when it shows; `intro.js` draws it.

## Before / after copy (player-facing)

| Where | Before | After |
|---|---|---|
| Step 1 prompt | Read the stand in Management. | Read the stand on the Woodland Map. |
| Step 1 note (start) | Look for any marks you made in Rack 1. … | The Woodland Map shows your woodland from above. Look for any marks you made in Rack 1. … |
| Step 2 note | … Click the highlighted R1-99. In the Tree tab … | … Click the highlighted tree in Rack 1. In the Tree tab … |
| Step 2/3 example button | Good first example · R1-99 | Show the good first example |
| Step 3 note | Find R1-93 in Competitors for R1-99. Its broad crown presses against your tree. Tick #1 and choose Add 1 to Fell plan. | On the Woodland Map, your Crop Tree’s rivals get numbered rings: red for the strongest, then orange and yellow. Look for a crown that touches or overlaps yours. Here the strongest rival, number 1, is the one to start with. Tick #1 in Competitors and choose Add 1 to Fell plan. |
| Step 4 prompt | Protect R1-122 as a Habitat Tree. | Protect the suggested Habitat Tree for wildlife. |
| Step 4 note | Keep this tree for wildlife. Look for its thick side branches. Click R1-122 on the map or find it with Show Habitat Candidates in Overlays. … | A Habitat Tree is kept for wildlife, not for timber. Open Overlays and turn on Show Habitat Candidates. One tree in Rack 1 gets a light green ring … From above you can’t see bark, branches or holes in the trunk. The Woodland Map is good at something else: it shows where each tree stands and how much room its crown has. You will look at trees up close on a 3D walk. |
| Step 4 why (added) | — | Trees with forks, heavy branches or damage often give wildlife more places to live than a straight timber tree, so keeping a few of them is part of looking after a woodland. |
| Step 5 prompt | Mark the first half of Rack 1 on the map. | Choose Crop Trees across the first half of Rack 1. |
| Step 5 note | Keep 4 Crop Trees about 5 to 7 metres apart in the untinted half around R1-99. That’s 50% of our 8-tree exercise. … Keep R1-122 protected. | Amber rings mark the trees the simulator suggests as Crop Trees. Work in the untinted half of Rack 1 … spread evenly across this half, roughly 5 to 7 metres apart … look for a good-sized crown with space around it … keep your Habitat Tree protected. Mark at least 4. You can mark more if you like. When you’re happy, choose I’ve finished the first half. |
| Step 5 progress problems | named trees by ID | “Your Habitat Tree is no longer protected. Protect it again.” / “N of your Crop Trees still need a rival.” + Show buttons |
| Step 5 button (new) | — (auto-advance at 4) | I’ve finished the first half |
| Step 5 how (end) | — | The other rings in this half stay on until you say you’ve finished. Rings very close to a tree you mark disappear, because its crown needs that room. |
| Step 5 note when the button is on (new) | — | Ready when you are. The remaining amber rings stay on, so you can keep marking. When you’re happy, choose I’ve finished the first half to move on to the second half. |
| Step 5 tint label | Saved for your 3D walk | Saved for your 3D walk (desktop app) / Saved for the second half (browser) |
| Step 6 note | … Return to Management to check the draft. | … At eye level you can see what the map can’t: each tree’s stem, forks and heavy branches. … When you’re done, press Esc and choose to return to the Woodland Map. The amber rings for the second half appear there, so you can check your spacing from above. If you don’t see them, open Overlays and turn on Show Crop Candidates. |
| Step 6 how | … Press Esc and choose Return to Management. You can also finish the same work in 2.5D. | … Keep your Habitat Tree protected. If you can’t walk in 3D right now, choose Mark it on the Woodland Map instead. |
| Step 6 tint label (new) | — | Opens after your 3D walk |
| Step 6 browser note | Look past the marks you made around R1-99. … Keep R1-122 protected. | The second half of Rack 1 is open now, with its own amber rings. … Keep your Habitat Tree protected. Without a 3D walk you can’t check stems and branches up close, so use what the map shows well: crown size, spacing and gaps. |
| Step 8 note | … Its persistent fork splits the trunk into two leaders. R1-122 has thick side branches on one main trunk. | Choose Inspect R2-13 to centre the map on the proposed Habitat Tree. The panel lists it as a forked stem: its trunk splits into two leaders instead of one. You can’t see a fork from above, so look for it if you walk Rack 2 in 3D. |
| Walk message | Press Esc (or F10) → Return to Management when finished. | When you’re finished, press Esc (or F10) and choose to return to the Woodland Map. |
| Walk dialog button | Back to management | Back to the Woodland Map |
| Intro page 3 | Return to Management to see your marks on the map. | Return to the Woodland Map to see your marks from above. |
| Pocket-walk objective (shown on the loading screen and in Unity) | … then return to Management | … then return to the Woodland Map |

IDs that remain, and why:
- **Step 3's rival line "R1-93 · #1 · coarse branching ● level"** stays. The player matches it to the same label in the
  Competitors list, and the walk-rack driver pins it.
- **Step 4's optional tip** keeps "R1-122" as a search label ("type its label, R1-122, into the tree search: the Tree tab
  shows the same label"). It is in the optional "Show me how" text, not the prompt or note.
- **"Inspect R2-13"** (Step 8) is the on-screen button label.
- **The pocket-walk objective title** still names R1-99/R1-93/R1-122. It is shown to Unity's HUD and on the loading screen
  during the first walk. Rewording it is a Unity-side copy decision.
- The map's own "Reference R1-… · 0 draft choices" chip is general map UI, not tutorial text. It is unchanged.

## Loading screen audit

| Before (base) | Where | After |
|---|---|---|
| Intro page 0 (`#intro-screen`): title, `#intro-progress`, Continue | start-up | unchanged: the title page *is* the V4e screen. The shared screen sits under it while the page starts. |
| `#opening-veil`: a copy of page 0 cloned in by `intro.js` | Scenario 1 start / opening walk | became **the** loading screen. It is in the HTML at the top of `<body>`, visible from the first paint, and used for start-up, Scenario 1's start, every 3D walk and the 2.5D stand's preparation. |
| `#walk-dialog`: a plain dialog with no art | each rack walk | still the walk's control card (status + Unlock & Cancel). It now sits in the corner over the shared screen. |
| `.view25d-veil` with "Preparing woodland…" | inside the 2.5D map | no text. It stays as a dark input shield; the shared screen covers the wait. |
| nothing before JS ran | first paint | the shared screen's dark stage, "Loading the simulator…" and the bar, straight from the HTML. |

How it behaves:
- **Readable text:** a dark radial stage sits behind the painting. The status line and bar use the title lockup's colours.
  Checked in the screenshots at both sizes.
- **Reduced motion:** the bar's moving band and the painting's 0.4 s fade-in are switched off under
  `prefers-reduced-motion`; a static band shows instead.
- **Screen readers:** the status line is `role="status"` with `aria-live="polite"`. The screen has `aria-busy="true"` while
  it shows.
- **No stuck screen:** `main.js` keeps a set of reasons (`startup`, `scenario`, `walk`, `stand`). The screen comes down
  after two quiet 250 ms ticks once no reason is active. Start-up gives up after 30 s. A walk that is cancelled, fails or
  times out clears its reason through the walk's own end. If JavaScript never starts, a CSS rule hides the first-paint
  screen after 45 s, so a `<noscript>` message and the page remain usable.
- **No blank flash:** the page's CSP only allows `data:` images, so the painting cannot be in the HTML. Until it arrives, the
  dark stage, the status and the bar show; the painting then fades in.
- Only one element on the page carries `data-loading-screen`. The title heading is cloned from page 0 at run time, so
  `multi.html` still has exactly one `class="title0"` (a b11 test requires this).

## Checks (run on `84894b84f5e54e07cab9927551c1d480e09c6a7a`, the last code commit; the commit after it adds only this file)

Setup: `NODE_OPTIONS=--no-warnings`, system dotnet SDK 8.0.133 (global.json), Chromium 148 headless from
`~/.cache/ms-playwright`, `TMPDIR=/tmp`, run from `Tools/MultiRackSitkaP1Lab`. Evidence (not in Git) is in the Files drive
CCF tree under `CCF/Verification/20261223-TrackB-TutorialLoader/`.

| # | Check | Result |
|---|---|---|
| 1 | Clean Release build, `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental -nodeReuse:false` | **PASS**: 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 52 modules, acyclic (base: 52, PASS) |
| 3 | Node unit tests (18 files) compared with base | Same as base, except `b11-playtest-fixes-20261218/controls` now passes 6/0 (base 5/1). wave3 7/0/1 skip, encyclopedia 30 checks / 0 failed, candidate-cycling 1/0, walk 2/0, flow-a.test 11/0, ladder.test 8/0, stages 1/0, tutorial-restart 4/0, chapter3 1/0, wave2-stand-inspection 1/0, camera-rack1-recovery 3/0, ch1-ch2-fixes 1/0, quick-mark-ui 7/0. Failing on base **and** now, with identical failure output: chapter2 (`title` of undefined), playtest-fixes-20261217 (I6), stage1-playtest-polish (old step list), wave4 items 6–7. |
| 4 | New driver `node tests/trackb-tutorial-loader/drive-trackb.mjs <dir>` | **4 PASS, 0 FAIL** (1920×1080 and 1280×720 × browser-only and desktop-stub paths) |
| 4b | Same driver on the base commit, `--step5-only` | **FAILS as required**: `a mark must not finish Step 5 by itself (4 Crop Trees)`, the step became `walk-mark` |
| 5 | `tests/walk-rack/drive-flow-a.mjs` | **4 PASS, 0 FAIL** (base: 4/0) |
| 5 | `tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs` | fails on base and new identically (waits for a two-page intro's `[data-intro-page="2"] [data-intro-begin]`) |
| 5 | `tests/wave3-stage1-tutorial/drive-wave3.mjs` | fails on base and new identically (same stale intro wait) |
| 5 | `tests/intro-three-page/run-intro-three-page.mjs` | 76 pass / 3 fail + stop on base and new, identical line by line (pip and "Next"/"Continue" expectations from the old intro) |

What the new driver proves, at both sizes:
- **One loading screen.**
  - First paint: the page script is held back, and the HTML alone shows `#opening-veil` (`first-paint`, "Loading the
    simulator…", bar, dark stage, full window). Nothing else on the page announces loading, the 2.5D veil has no text, and
    exactly one `[data-loading-screen]` exists.
  - The same element shows for start-up (`startup`), Scenario 1's start (`scenario`: "Opening the woodland in 3D…" or
    "Setting up the woodland…"), the Step 6 3D walk (`walk`: "Opening Rack 1 in 3D…" → "Walking Rack 1 in 3D…") and, after a
    reload, the stand preparing (`stand`).
  - Its painting is a WebP data URL whose bytes match SHA-256 `fb6d605f…a016118`. It is `role=status`,
    `aria-live=polite` and `aria-busy=true`, and is hidden at the end of every run.
- **Wording.** There is no "Management" anywhere on the page, and no "R1-99" or "thick side branches" in the tutorial card,
  dock or prompt, on Steps 1–7 (browser path) and Steps 1, 5, 6 and 7 (desktop path). Step 4 teaches the light green ring and
  says what the map can't show.
- **Step 5.**
  - Tab and Shift+Tab reach exactly the ringed first-half candidates, and only those, before every mark.
  - Each mark goes Tab → Retain → tick a rival → Add 1 to Fell plan.
  - After each mark, every other ring stays. A ring may go only if that tree was felled as the rival or is within the engine's
    5.5 m Crop Tree spacing.
  - The finish button is disabled (dashed) below four Crop Trees, enabled at four, and visible without scrolling. The step
    stays open at 4, 5 and 6 Crop Trees, and the button moves on.
- **Reload mid Step 5** (browser path): same step, same marks, same rings once Show Crop Candidates is on again, button
  still enabled.
- **Second half.**
  - Desktop path: "Opens after your 3D walk" and zero second-half rings before the walk; rings present after the walk.
    The 1920 run returns from a walk with one Crop Tree + rival; the 1280 run cancels before Unity opens. The rings are
    still open after a reload.
  - Browser path: the half opens at once.
  - Both paths finish the second half on the map and reach Step 7 (draft review).
- **Zero** console errors, page errors, HTTP ≥ 400, CSP reports and WebGL errors.

Screenshots (both sizes, under `final-trackb/` in the evidence folder): `*-loading-0-first-paint`,
`*-loading-1-startup-title`, `*-bridge-loading-2-scenario-3d`, `*-bridge-loading-3-walk-entry`, `*-browser-step4-habitat`,
`*-step5-before`, `*-step5-at-4-marks`, `*-step5-after-confirm`, `*-step6-second-half`. I looked at all of them: no
clipping in the tutorial card, and the loading text is readable over the painting and over the dark stage. (The Tree tab's
large "Rack 1 · Tree 110" heading clips its last digit at 1920; that is outside this track and unchanged.)

## Changed test expectations and why

| Test | Change | Why |
|---|---|---|
| `tests/wave3-stage1-tutorial/wave3.test.mjs` | Exact Step 2 and Step 4 note strings updated. Added a check that Steps 4/5 contain neither "thick side branches" nor "R1-99". | Requirement: no IDs and no eye-level cue in these prompts. |
| `tests/encyclopedia/encyclopedia.test.mjs` | Step 2 `/highlighted tree.*Tree tab.*Retain as Crop Tree/`; Step 4 `/Show Habitat Candidates.*light green ring/`; Step 8 (Repair 1) `/Inspect R2-13 to centre the map on the proposed Habitat Tree\..*lists it as a forked stem.*two leaders.*can’t see a fork from above.*walk Rack 2 in 3D/` plus a `doesNotMatch` for `close up`, `from the side` and `side view` | Same wording requirement. The first version pinned an untrue "close up" claim (review F-01); the button only centres the map. |
| `tests/walk-rack/flow-a.test.mjs` | `/Keep R1-122 protected/` → `/Keep your Habitat Tree protected/` | No raw IDs. |
| `tests/playtest-fixes-20261217/playtest-fixes.test.mjs` (I5) | The veil markup regex now matches the visible-from-first-paint veil. | The veil is now the shared loading screen. (This file already failed on base on I6, `onBriefingBegin`, and still fails there the same way.) |
| `tests/tutorial-s1-50yr/stages.test.mjs` | Four releases no longer move to walk-mark. The test now checks: button off at 3, still Step 5 at 4 (also after a re-render), button on, click → walk-mark. | Requirement: no auto-advance at 4. Stronger than before, not looser. |
| `tests/walk-rack/drive-flow-a.mjs` | Browser-path tint label "Saved for the second half". After 4 Crop Trees: still Step 5, first-half rings still shown, then click the finish button. Desktop path at walk-mark: "Opens after your 3D walk" and no rings until the walk (the browser path still expects the rings at once). | Requirements 4 and 5. |

New: `tests/trackb-tutorial-loader/drive-trackb.mjs` (see Checks).

## Assumptions

- "Half complete" means no first-half amber ring is left (crop candidates on, Extend closed, list settled). Only then does
  Step 5 finish without the button.
- Show Crop Candidates and Overhead are view settings for one page load and are not saved; that was already true. After a
  reload the player turns the rings back on, as the Step 5 card says.
- Any end to a Rack 1 walk opens the second half, including a cancel before Unity opens. The aim is that nobody gets stuck;
  a stricter rule ("only after a returned walk") would need the same escape link anyway.
- Ecology wording sticks to what the project already teaches. The sentence on trees with forks, heavy branches or damage offering
  wildlife more places to live follows the project encyclopedia's Habitat Trees topic (Repair 1 replaced "old, odd-shaped",
  since this plantation is even-aged). No numbers were added beyond the existing 5 to 7 m spacing.

## Not tested / not verified

- Unity: not opened, by rule. The real 3D walk was simulated through the bridge API with a stubbed `window.chrome.webview`.
- An observe-only walk and a walk that stops responding were not driven end to end. They end through the same `finish()`
  path as the tested cancel and return, which calls `hooks.walkFinished`.
- Old saves already past Step 5, undo after confirming, switching woodland and Free Play: covered by code reading and by
  the unit suites (`tutorial-restart`, `stages`, `ladder`), not by a dedicated browser run. An old save sitting at walk-mark
  on the desktop starts with the second half closed until a walk or "Mark it on the Woodland Map instead".
- Screen readers were not run; only the ARIA attributes were checked.
- Reduced motion was checked in CSS, not with an emulated preference in the driver.

## Follow-ups

1. **Unity's pause menu still says "Return to Management"** (Unity is outside this track). The 2D text says "press Esc and
   choose to return to the Woodland Map", which stays true either way. Rename the Unity button.
2. The pocket-walk and walk objective titles (`POCKET_OBJECTIVE`, the replicate objective) still carry tree IDs and are shown
   in Unity's HUD; reword them with the Unity copy.
3. The tutorial's guide highlight does not point at Overlays when Step 5 opens with the rings off (same on base). Worth a
   small fix so a reloaded player is pointed back to Show Crop Candidates.
4. Stale tests that fail on base and still fail the same way (not touched): `tutorial-planting/chapter2` (`title` of undefined),
   `playtest-fixes-20261217` (I6), `stage1-playtest-polish` (old step list), `wave4-stage1-fixes` items 6 and 7, and the
   `tutorial-stage1-ladder`, `wave3-stage1-tutorial` and `intro-three-page` browser drivers, which still expect the old
   two-page intro and pip layout.
5. The tutorial dock's filled style for primary buttons beats the global disabled style. I fixed this only for the new
   Step 5 button; other disabled primary buttons in the dock (for example a read step's Continue) may still look enabled.
   Not checked.
6. While a 3D walk is running, the shared loading screen stays up behind the walk card ("Walking Rack 1 in 3D…") until the
   walk ends. That keeps the 2D page out of the way while Unity has the player. If the owner prefers the map visible behind
   the walk card, it is a small change to the `walk` case of `loadingReasonActive` in `main.js`.

## Repair 1 (review of `1c657c6d`: NEEDS CHANGES, F-01)

Text only, in `src/Ui/multi/tutorial/lessons/01-reading-releasing.js`, plus the two tests that pin the changed sentences.
No behaviour, route, CSS or other file changed. `runner.js` holds no copy of these sentences (it only shows
`step.confirmReadyNote`). The copy table above now shows the repaired text.

Code commits: `c344505b` (the fixes) and `f7015632` (a shorter Step 5 ready note: the first wording wrapped one line longer
and pushed the card's Fast rhythm row below its edge at 1280×720).

| Finding | Where | Before | After |
|---|---|---|---|
| F-01 | Step 8 note | Choose Inspect R2-13 to look at the proposed Habitat Tree close up: from the side you can see its trunk split into two leaders, which you can’t judge from above. | Choose Inspect R2-13 to centre the map on the proposed Habitat Tree. The panel lists it as a forked stem: its trunk splits into two leaders instead of one. You can’t see a fork from above, so look for it if you walk Rack 2 in 3D. |
| N-01 | Step 5 note | Mark at least 4. You can mark more, or every amber ring in this half. When you’re happy, … | Mark at least 4. You can mark more if you like. When you’re happy, … |
| N-01 | Step 5 how | The rings in this half stay on until you say you’ve finished. | The other rings in this half stay on until you say you’ve finished. Rings very close to a tree you mark disappear, because its crown needs that room. |
| N-01 | Step 5 ready note | Ready when you are. Every amber ring in this half stays on, so you can keep marking. … | Ready when you are. The remaining amber rings stay on, so you can keep marking. … |
| N-02 | Step 4 note | You will look at trees up close on your 3D walk. | You will look at trees up close on a 3D walk. |
| N-03 | Step 6 note (desktop) | The amber rings for the second half appear there, so you can check your spacing from above. | … from above. If you don’t see them, open Overlays and turn on Show Crop Candidates. |
| N-06 | Step 4 why | Old, odd-shaped trees often give wildlife more places to live than a straight timber tree, … | Trees with forks, heavy branches or damage often give wildlife more places to live than a straight timber tree, … |

Why F-01's new text is true: `hooks.focusProposal` in `main.js` only sends a camera FOCUS to the tree. It does not zoom,
tilt, select or open a close-up. The Extend panel line reads "R2-13 · Forked stem" (pinned by `drive-flow-a.mjs`). The
sentence about the fork is conditional ("if you walk Rack 2 in 3D"), so it stays true in a plain browser with no 3D walk.
N-06 follows the encyclopedia's Habitat Trees topic ("often ones with forks, heavy branches or scars").

Tests changed:
- `tests/encyclopedia/encyclopedia.test.mjs`: Step 8 now pins
  `/Inspect R2-13 to centre the map on the proposed Habitat Tree\..*lists it as a forked stem.*two leaders.*can’t see a fork from above.*walk Rack 2 in 3D/`
  and adds `doesNotMatch(/close[ -]up|from the side|side view/i)`. On a scratch copy with the old sentence put back it fails
  (`did not match the regular expression`). With the true text plus "It also shows the tree close up from the side" it fails
  on the `doesNotMatch`.
- `tests/wave3-stage1-tutorial/wave3.test.mjs`: the exact Step 4 note string ends "on a 3D walk.".

### Repair 1 checks (on `f701563237e81f27b876fe4fa601e7d94b534583`, the last code commit; the commit after it adds only this section)

Same setup as above. Evidence: `CCF/Verification/20261223-TrackB-TutorialLoader/repair-1/` on the Files drive
(the run on `c344505b` is kept in its `first-code-commit-c344505b/` subfolder).

| # | Check | Result |
|---|---|---|
| 1 | Clean Release build | **PASS**: 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 52 modules, acyclic |
| 3 | The same 18 node test files | 14 pass, with the same counts as before the repair. The same 4 fail: chapter2, playtest-fixes-20261217, wave4 give output identical to `1c657c6d` (paths and timings aside). stage1-polish fails the same checks (P01–P05, P09), but its old P05 failure (`/Overhead/` not in the Step 5 note) now quotes the new Step 5 note text. |
| 4 | `tests/trackb-tutorial-loader/drive-trackb.mjs`, both sizes and both paths | **4 PASS, 0 FAIL**, zero console, page, HTTP, CSP and WebGL errors |
| 5 | `tests/walk-rack/drive-flow-a.mjs` | **4 PASS, 0 FAIL** |
| 6 | Screenshots at 1280×720 | Step 8 (`flow-a/1280-*-06-extend`), Step 5 (`trackb/1280-*-step5-*`), Step 4 (`trackb/1280-browser-step4-habitat`) and the desktop Step 6 card (`trackb/1280-bridge-step6-second-half`): looked at, no clipping. Step 5 fits as it did before the repair. |
| 7 | Encyclopedia test against the old sentence | **FAILS as required** (see above) |

On `c344505b` the first Track B driver run stopped at its last run (1280 desktop) on a Chromium
`Page.captureScreenshot: Unable to capture screenshot` protocol error, with the flow-a driver running alongside it on a busy
machine. Run again on its own it gave 4 PASS. On the final commit both drivers were run one after the other: 4 PASS each.

Not verified in Repair 1: the Step 4 "Why does this matter?" and Step 5 "Show me how" panels were not opened in a
screenshot. Their changed sentences were checked as text only. Unity was not opened.

### Follow-ups left for later (from the review, not done here by instruction)

- **N-04**: after "Mark it on the Woodland Map instead", the Step 6 card still says "Walk Rack 1 in 3D". The browser path's
  map wording would suit better.
- **N-05**: keyboard focus drops to the page after the Step 5 finish button (the tutorial's Continue does the same). Tab and
  F6 recover, so nobody is trapped.
- **N-07**: `src/Ui/MultiApi.UnityBridge.Live.cs:92` still says "Cancel the approved plan in Management to change marks."
  for a view-only walk. It joins the Unity pause-menu follow-up (Follow-up 1).
