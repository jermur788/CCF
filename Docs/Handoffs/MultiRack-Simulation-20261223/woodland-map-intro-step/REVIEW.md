# Independent review: "Welcome to the Woodland Map" (Playtest Round 2, Phase 2)

> **Current decision: APPROVED** for `c0116094d5a2e7f1a159a7cbee803c2f8a83bbc4`. See "Delta re-review" at the end. Everything
> before that section is the first review of `d63b093a`, kept as history.

- **Reviewed commit:** `d63b093a344e28a77c0e049d83112406911ebc14` (docs only on top of code commit `479e36310f66dc268ecc7f4b62f8a33cc703bac5`)
- **Base:** `824805ff75c5b3596425d32d7a94bce9d05b01fd`
- **Evidence:** `~/ccf-scratch/review-map-intro-20261223/evidence/` (outside the repo). My scenario driver is `~/ccf-scratch/review-map-intro-20261223/adv.mjs`.

The card meets the brief in normal play: its content, timing, once-only behaviour, layout and keyboard use. There is one
blocking defect. If Restart Scenario 1 is refused while the welcome is still waiting for its button, the tutorial card goes
empty and stays empty.

## Blocking

### B-1. A refused Restart leaves an empty tutorial card (regression from the base)

**What the player sees.** The tutorial card shrinks to its "STAGE 1" title bar, with no welcome, no Step 1 and no button. It stays
that way through later marks and year steps. Only another Restart or a page reload brings it back. No save or mark is lost.

**Reproduce (real server, no faked replies), 1280x720 and 1920x1080:**

1. Start Scenario 1. When the welcome appears, do not press its button.
2. Mark a tree, so that Menu offers Restart Scenario 1.
3. Change the same woodland from elsewhere, such as a second tab. I sent one accepted `crop/mark` request the page had not seen.
4. Menu, Restart Scenario 1, confirm. The server refuses with 409 and the page shows "Refused: Tutorial woodland".
5. The card is empty. It is still empty after another mark and after advancing a year.

**Base comparison.** With the same steps on `824805ff`, Step 1's card stays on screen throughout.

**Other replies.** Simulated server-error and view-too-large replies to the create do the same. A lost connection does not: it
shows Step 1.

**Cause.** `openingCovers()` in `src/Ui/multi/tutorial/runner.js` counts `ui.pendingReplay` as "still covered". When the create is
refused, `createStarterQuietly` returns without clearing `ui.pendingReplay`, which was harmless on the base. `mapWelcomeOf` then
answers `'waiting'` indefinitely, so the hidden welcome replaces Step 1's card.

**Why it blocks.** The welcome must not hide the player's way forward when the starter fails to create. The handoff says Step 1's
card is drawn when the create fails. That holds for a first Start, but not for a Restart.

**Suggested fix.** A pending replay should not count as cover once its create has ended. In a scratch copy I removed
`ui.pendingReplay ||` from `openingCovers()` and the reproduction then passed at 1280x720, with the welcome staying usable. I ran
only that scenario on the changed copy, so the full driver must be re-run after the real fix. Please add a refused-Restart check to
`drive-map-welcome.mjs`; it has no failed-create case today.

## Notes (not blocking)

- **N-1. A map mark can be credited to the 3D walk.** In the desktop app, return from the opening walk with no marks, then mark a
  tree on the map while the welcome is up. Line 1 changes to "the marks you made on your 3D walk". `welcomeMarks` assumes any mark
  came from the walk if the desktop app is attached. Fixing the wording when the card first appears, or using "the marks you have
  made", would avoid it.
- **N-2. The New Woodland question is not watched.** `openingCovers()` checks `woodland-dialog`, but `watchOpeningCover` does not
  observe it. If the page redraws while that question is open and the player then cancels, the card is empty until the next
  redraw. I only got this by forcing a redraw. Two natural cancel routes were fine. Worth fixing along with B-1.
- **N-3. Five Playwright drivers need updating.** The builder's list is accurate: those five are the only existing browser drivers
  that name `stand-metrics`, all five import Playwright, and I found no Playwright install here. They will stop at their first
  Step 1 wait. `walk-rack/drive-flow-a.mjs` needs the extra click in **two** places, line 158 and line 520 (after its Restart); the
  handoff lists only the first. This does not affect players, but these drivers cannot protect later Scenario 1 work until they
  are updated and run.
- **N-4. The builder's driver is sensitive to load.** Its 3D route timed out at both sizes when I ran both together with software
  rendering, alongside a build and unit tests. Run without that load, each size passed 48 of 48.

## What I ran

| Check | Result |
|---|---|
| HEAD, changed files, trailers | HEAD is the reviewed commit. All six files are inside the fence. `Executed-By` is on all four commits. No owner name or absolute home/media paths. |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Release build, SDK 8.0.133, `--no-incremental` | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS, 52 modules |
| Tutorial unit tests | Head: 98 tests, 86 pass, 11 fail. Base: 94 tests, 82 pass, 11 fail. **The same 11 tests fail on both**, so the builder's claim is correct. |
| Builder's browser driver | 48 pass, 0 fail at 1280x720 and at 1920x1080 |
| Builder's two mutants | Both caught, exit code 1 |
| Screenshots | Welcome viewed at both sizes: no clipping or overlap. B-1 viewed at 1280x720. |

**My own scenarios** (real page and server, headless Chromium, 1280x720 unless stated; the desktop app is simulated):

| Scenario | Result |
|---|---|
| Return from a later 3D walk after the button | No welcome, Step 1 kept |
| Opening walk cancelled; desktop app refuses the message; walk request fails | Welcome appears and is usable |
| Reload during the opening walk | Hidden until the walk ends, then shown |
| Slow starter (7 s) | Loading screen stays up, then the welcome |
| First Start refused (simulated) | Step 1 offers "Create the starter woodland"; retry leads to the welcome |
| Restart refused, with the welcome pending | **Fails, B-1** (both sizes) |
| Scenario 2 opened while pending, then Scenario 1 again | No welcome on Scenario 2; it returns with Scenario 1 |
| Save and Load while pending; Load after the button | Welcome kept; not shown again after the button |
| Mark a tree, advance a year while the card is up | Card stays, nothing completes behind it (wording: N-1) |
| Minimise, reload, reopen; Pause, then Start | Correct each time |
| Keyboard only (F6, Tab, Enter) | Reaches the button and starts Step 1 only |
| Progress on Step 1 with no valid flag, as an older version would leave it | Straight to Step 1 |

## Not tested

- The real desktop app, Unity, Windows, or a Windows package.
- The five Playwright drivers (Playwright is not installed).
- `Core.Tests`, `Phase1.Save.Tests` and `selftest.sh`, skipped as instructed.
- A progress file written by an actual older build. I used this build's file with the flag made invalid.
- A screen reader.
- My own scenarios at 1920x1080, apart from B-1.

**Superseded first decision (for `d63b093a` only): needs changes.** Replaced by the delta re-review below.

---

# Delta re-review of the repair

- **Reviewed commit:** `c0116094d5a2e7f1a159a7cbee803c2f8a83bbc4` (docs only on top of code commit
  `a7499215bf17e3674df85e566ce0f5fd582a7c65`)
- **Delta base:** `d63b093a344e28a77c0e049d83112406911ebc14`. **Original base:** `824805ff75c5b3596425d32d7a94bce9d05b01fd`.
- **Reviewer:** a second independent reviewer, who wrote none of the work and was not the first reviewer.
- **Evidence:** `~/ccf-scratch/rereview-map-intro-20261223/evidence/`. My scenarios are in `adv3.mjs` in the folder above it.

The blocking defect is fixed. After every refused or failed Restart I tried, the player had a usable card. I found no blocking
problem and two small new notes.

## First-review findings

| Item | Result |
|---|---|
| **B-1** refused or failed Restart | **Fixed.** The first review's steps, with a real 409 from the server, leave the welcome on screen at both sizes. It is still there after another mark and a year. Server error and view too large also show the welcome. A lost connection shows Step 1. |
| **N-1** map mark credited to the 3D walk | **Fixed** for the reported case. See N-5 for a leftover. |
| **N-2** New Woodland question closed | **Fixed.** The welcome returns after a forced redraw and Cancel. Two natural cancel routes also leave a usable card. |
| **N-3** Playwright drivers | **Correct by reading; not run.** All six clicks (five files, two in `drive-flow-a.mjs`) come after a fresh Start or Restart and before the first Step 1 wait, where the welcome is due. The later Scenario 1 opens in those drivers continue or load existing progress, so they need no click. |
| **N-4** driver sensitive to load | **Still true.** See N-6. |

## New notes (not blocking)

- **N-5. The welcome can mention marks on a woodland that has none.** The first line is now fixed when the card first shows, and
  it is only reset by a Start, a Restart or the button. Creating the starter woodland from the step card does not reset it.
  To reproduce: Start Scenario 1, mark a tree and reload, so the card says "the marks you have made". Without pressing its
  button, open Scenario 2, start Stage 1 from Learn, then press "Create the starter woodland". The new woodland has no marks,
  but the card still says "the marks you have made". From the code, the 3D-walk wording could be left over in the same way; I
  did not run that. Only the sentence is wrong, and the route is unusual. Resetting the wording when the woodland session
  changes would fix it.
- **N-6. The welcome driver can fail on a busy machine with software rendering.** My first runs used SwiftShader while another
  session's browser was using over two cores. The "Restart create 500" check failed at both sizes, showing an empty card. I
  treated that as a possible B-1 until I had measured it:
  - The screenshot taken just after the failed check at 1280x720 shows the welcome on screen.
  - I repeated the failed Restarts seven times with software rendering. The welcome was due in six of them, and it returned each
    time, 4 to 13 s after the loading screen lifted. Each gap matched one stalled animation frame.
  - The same seven Restarts on the graphics card had a usable card about 50 ms or less after the loading screen lifted.

  So the driver gave a false failure; the card was not stuck. Use `CCF_ANGLE=gl` where a graphics card is available.

## What I ran

| Check | Result |
|---|---|
| Merge result | Differs from `c0116094` only by this file |
| Files and trailers | All 11 files changed since the original base are inside the fence. In the delta, `runner.js` is the only file under `src`. `Executed-By` is on all 8 commits. No owner name or absolute home/media path. |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Release build, SDK 8.0.133, `--no-incremental` | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS, 52 modules |
| `map-welcome.test.mjs` | 4 pass, 0 fail |
| **Full welcome driver, graphics card, one size at a time** | **70 pass, 0 fail at 1280x720. 70 pass, 0 fail at 1920x1080.** |
| Full welcome driver, software rendering, busy machine | 1280x720: 69 pass, 1 fail (N-6). 1920x1080: 40 pass, 2 fail, then stopped by my 590 s limit, so incomplete. Its other failure was a browser call that timed out while waiting for the first welcome. |
| Both deliberate breakages | Caught, exit code 1 (1 pass, 1 fail; 15 pass, 2 fail) |
| My scenarios and the first reviewer's, 1280x720 | 66 pass, 2 fail. One failure is N-5. The other is an old expectation that the wording changes after a map mark, which the N-1 fix deliberately stopped. |
| B-1 and "welcome not pending" scenarios, 1920x1080 | 8 pass, 0 fail |

**Orderings tried** (real page and server, headless Chromium; failures other than the 409 are simulated in the page):

| Ordering | Result |
|---|---|
| Refused Restart, then a successful one | Fresh woodland and welcome |
| Failed Restart, then Scenario 2, then Scenario 1 again | No card on Scenario 2; the welcome returns with Scenario 1 |
| Second Restart sent while the first is in flight (called directly, because the loading screen blocks the menu) | Covered while in flight, usable after failure, welcome after success |
| Restart cancelled; Restart failing while the card is minimised | Welcome stays; welcome there on reopening |
| Woodland created but the reply lost | Step 1 at once, also after the new woodland arrives, and it can be finished |
| Reload after a failed Restart; reload during a Restart | Welcome each time |
| Slow Restart that succeeds | Covered until done, then the welcome |
| Failed Restart when the welcome was not pending | Step 1 or the later step stays, with progress unchanged |
| Save and Load, Pause then Start, keyboard only, later 3D walk, cancelled or failed walk, older progress | As in the first review |

By reading, the step list, IDs, numbering and completion rules are untouched by the delta. I found no other wait that is left set
when its work ends.

## Not tested

- The real desktop app, Unity, Windows, or a Windows package. The desktop app was simulated.
- The five Playwright drivers. I only read them and checked their syntax.
- A failed Restart with the tutorial paused, or a failed Restart followed by Load. I traced both in the code but did not run them.
- `Core.Tests`, `Phase1.Save.Tests` and `selftest.sh`, skipped as instructed. I also did not re-run the wider tutorial unit tests.
- A screen reader.

INTEGRATION DECISION: APPROVED
