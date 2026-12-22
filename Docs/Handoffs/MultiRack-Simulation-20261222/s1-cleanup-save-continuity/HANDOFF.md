# Scenario 1 test cleanup and save continuity · builder handoff

2026-12-22 · Builder · Pending independent review · Not pushed, not merged

| Item | Value |
| --- | --- |
| Base (`origin/integration/2d-sim`) | `85037cb5ee51a8d8baba12e17c27389ad06a5d62` |
| `origin/main` at start | `bdeb6a324acaf4129c10fb0846faac8b64974360` (unchanged) |
| Feature branch | `feat/multi-2d-s1-test-cleanup-and-save-continuity-20261222` |
| Feature HEAD (all gates run here) | `4dc797fd8bac3f97255d912b4cfd90eb6c0b6178` |
| Review branch | `review/multi-2d-s1-test-cleanup-and-save-continuity-20261222` (this commit adds only this folder) |
| Evidence | Files CCF verification tree, `20261222-S1-TestCleanup-SaveContinuity/` (`BASELINE-STOP.md`, `baseline/`, `resume-1/`, see `resume-1/INDEX.txt`) |
| Toolchain | .NET SDK 8.0.133 (lab `global.json`), Node v26.15.1, Chromium 156 (headless, ANGLE), Playwright 1.65.2 via `PLAYWRIGHT_MODULE` |

## Owner decision

> "Repair only the four copy or structure tests and leave both behaviour failures documented."

Rows 2, 3, 4 and 6 are repaired. Rows 1 and 5 are untouched, still run and still fail (see below).

## Commits

| Commit | Content |
| --- | --- |
| `d16beba7b378c50a6c37e1c49f7bdfa8051c4941` | Repairs rows 2, 3, 4 and 6 in `tests/wave2-stand-inspection` and `tests/wave3-stage1-tutorial` |
| `4dc797fd8bac3f97255d912b4cfd90eb6c0b6178` | New `tests/s1-save-continuity/` (browser driver + test-only launcher host) |

No product code changed. Nothing under `src/`, `Tools/CcfUnifiedLauncher/`, Core, Assets, Packages, ProjectSettings, `Docs/Project` or any save schema changed.

## Historical disclosures: the "original five"

The five disclosed historical failures are **not** Wave 2/3 suite failures. They are one `tutorial-planting/chapter2` failure and four `demo1-builder` failures:

- Wave 2 independent review, `origin/review/multi-2d-s1-50yr-end-to-end-polish-20261222` (`e437f465`), `Docs/Handoffs/MultiRack-Simulation-20261222/wave2-s1-50yr-polish/REVIEW.md:22`: "Five stale failures also occurred on the base. `tutorial-planting/chapter2` expects the removed `observe` step. `demo1-builder` expects older Start text, a previous `SurroundAnchorsFor` call, the removed `trees` step and 18 encyclopedia entries. The reviewer confirmed these failures were unrelated to this change."
- Wave 2 handoff, `origin/integration/2d-sim:Docs/Handoffs/MultiRack-Simulation-20261222/wave2-s1-50yr-polish/README.md:47`: "Two additional historical suites have failures reproduced against the approved base. The full `tutorial-planting/chapter2.test.mjs` looks up the removed observe step. The full `demo1-builder/demo1-builder.test.mjs` expects older menu text, a previous SurroundAnchorsFor call, a removed trees step and a fixed count of 18 encyclopedia entries. Those checks remain unchanged."
- Wave 2 evidence, `20261222-Wave2/<sha>/summary.log:23` (both `d4ba6d7c` and `e570529f`): "Additional historical checks outside these gates failed on Wave 1 and Wave 2. Unmodified full tutorial-planting/chapter2 references a removed observe step. Full demo1-builder expects older start text, a previous SurroundAnchorsFor call, a removed trees step and 18 encyclopedia entries."

On this base they are `demo1-builder` U04, S04, W04 and R7 (43 passed, 4 failed) and the `chapter2` crash on the missing step (26 passed, then exit 1). **None of them maps onto rows 1 to 6.** The Wave 1 review, Wave 3 review, combined-menu review and the sequential-combine `INDEX.txt` disclose nothing about `wave2-stand-inspection` or `wave3-stage1-tutorial`. Rows 1 to 6 were never disclosed.

Correction to `BASELINE-STOP.md`: rows 1 to 6 already failed on the Waves 1 to 3 base `3889fdef`. They come from `e1c8f8ccd` (rows 2, 3, 4, 6; 2026-12-21, approved in `review/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221`) and `4b2fdf2f2` (rows 1, 5; approved in the combined menu review). Wave 1 (`7ae5b06a1`, `f2e6fe157`) then changed the copy again. This was checked by running the unchanged tests against source snapshots of `e1c8f8ccd~1`, `e1c8f8ccd` and `3889fdef`.

## The four repairs

Each assertion now checks the current approved copy, selector or structure, and is equal or stronger. Twenty-two source mutants were all killed (below).

| Row | Before | After | Justifying commits |
| --- | --- | --- | --- |
| 2 · W2 T4 controls copy | `stepOf('camera').how` matches "M to switch between one rack and all racks"; the Crop card promises no 10 m ring; `SHORTCUTS` M mentions all racks | No `camera` card; the Extraction Racks topic says exactly "Press M to show the focused rack on its own. Press M again to show all racks."; the key map sends M to `singleRack`; the ring check now covers every Stage 1 card plus the racks topic; the `SHORTCUTS` M check is kept | `e1c8f8ccd` removed the camera card; `6043df2c1` "keep the M shortcut" |
| 3 · W3 "13 cards" | 13 steps; `steps[3]` is crop; old crop note and why; old Habitat note; `camera` note "Press T or click Overhead…" | Exact order of the 11 non-History cards; at most one more card, and only `historyOpen` right after `advance1` (the History card is left to row 5); `steps[1]` crop and `steps[3]` habitat; unique ids; exact current crop note, crop why and Habitat note; crop card has no Overlays or Candidates (opens with overlays off); `rack1-framework` note starts "Open Overlays and turn on Show Crop Candidates."; no `camera` card; T's behaviour checked in the shortcuts guide ("straight down at the selected tree … nothing selected … whole stand") and the key map (`t` → `overhead`) | `e1c8f8ccd`, `7ae5b06a1`, `f2e6fe157` |
| 4 · W3 no inspection hold | `rest[0].note` "Press T or click Overhead"; Rack 2 note "Extend tab … Rack 1 … source sample"; Rack 2 how "Overhead … Q or E" | `rest[0].how` starts "Choose Overhead to see the strip. Click a candidate or press Tab"; Rack 2 note starts "Open Extend Treatment. Check the matching Crop Trees"; how is "Use Rack 1 as the sample. … walk Rack 2 in 3D … mark Rack 2 by hand. Keep the plan in draft."; Show me opens the `extend` pane; `extendTreatment` is true; the Q / E guide says previous / next rack and the key map gives `rack` −1 / +1 | `7ae5b06a1` (note, Overhead how), `e1c8f8ccd` (Rack 2 how) |
| 6 · W3 styled controls | `art.size === 32` and the six Wave 4 icons | `art.size === 29` **and** the exact sorted set of 29 icon names, so a lost or an extra control fails; the other assertions are unchanged | `e1c8f8ccd` removed the only copy naming T, left-click and drag-orbit (32 − 3 = 29) |

Mutation check of the repairs (`resume-1/mutation-repairs.log`): each source change ran on a disposable copy of `src/Ui/multi` and the two suites. **All 22 mutants were killed** by the intended test:

- Row 3: 8 (card order, crop note, crop why, Habitat note, framework overlays, History card moved, T guide, T key map).
- Row 4: 6 (Overhead how, Rack 2 note, Rack 2 how, Extend pane, E key map, Q / E guide).
- Row 6: 2 (an extra T icon, lost W A S D icons).
- Row 2: 4 (M topic, M key map, ring promised, camera card back).

The first two row-6 mutants were invalid (one hit an R4-pinned string, one an icon repeated elsewhere) and were replaced. The `V2` failure in every Wave 2 mirror run is an artifact: the mirror has no `src/Core`, and an unmutated control run shows the same `V2` failure.

## Save continuity test

`tests/s1-save-continuity/drive-save-continuity.mjs` plus `tests/s1-save-continuity/LauncherHost/` (a test-only net8.0 console project referencing `Tools/CcfUnifiedLauncher/Core/Launcher.csproj`; not in the lab solution).

What is real and what is simulated:

- **Real:**
  - The Release UI server, started by the launcher's `Children.StartServerAsync` from a disposable install folder (a copy of the UI output and `fixtures/derived`).
  - The `/multi` page in headless Chromium.
  - Every page message routed through `RackWalk.Parse`, then `Preferences.Store`, or `Children.WalkAsync` for walks.
  - Each view opened with the script from `Preferences.Bootstrap`.
  - The scripted player launched by `Children.WalkAsync`, including registration release on exit.
  - The Unity bridge HTTP routes (`lock`, `rack-snapshot`, `proposals`, `unlock`).
- **Simulated:**
  - WebView2: each view is a fresh private browser context, as `ManagementView` uses private mode.
  - Unity: the driver calls the bridge routes, and a Python script stands in for `CCF.exe`.

Flow, with its checks:

1. **Opening pocket walk** (3 marks), Draft Return Receipt.
2. **Rack 1 map half**: 3 Crop Trees with a rival each.
3. **Save before walk** (`s1-before-walk`): 4 Crop Trees, 4 rivals, R1-122 protected.
4. **Live-marking 3D walk**: replicate stage, 4 Crop Trees + 4 ranked rivals.
5. **3D Draft Return Receipt**: "8 marks staged · Crop Trees: 4 · Habitat Trees: 0 · Pending Fell proposals: 4 … Nothing was automatically approved or felled".
6. **Save** (`s1-draft-receipt`).
7. **Rack 2 by Extend** (after the R2-13 inspection), then **Save** (`s1-draft-both`).
8. **Reload**: the desktop reopens the view on the same server.
   - The menu offers Continue without a load.
   - Continue resumes `thinning-execute`.
   - The authoritative draft is identical.
   - The page's own progress (from the bootstrap) and the launcher's stored progress are identical.
9. **Fresh Session**: the launcher stops the server and starts a fresh one on the same data folder.
   - Save slot bytes are unchanged.
   - **No phantom unsaved resume**: the fresh woodland has no unsaved progress and no marks or orders.
   - Continue says "Load your saved woodland to continue" and opens the saved games, never a walk.
   - The page's bootstrapped progress equals the saved progress (`thinning-execute` active).
   - All three slots are loadable.
10. **Load** `s1-draft-both`:
    - Rack 1 and Rack 2 Crop and Habitat ids and every pending order equal the saved draft.
    - `hasUnsavedProgress` is false.
    - Continue resumes `thinning-execute` with the same progression.
11. **Cancelled lease**: the player is killed after Unity takes the lock.
    - The launcher reports `UnexpectedExit` and cancels exactly that walk.
    - The lock is released.
    - A late request naming the walk gets `WalkChanged`; one with only the lease gets `UnityBridgeLeaseInvalid`.
    - Every save slot's bytes and the authoritative draft are unchanged, and the page re-reads the same draft.
12. **Expired lease**: no heartbeat for the 60 s lease.
    - The walk is `expired` and the lock released.
    - Both late requests are refused, as in step 11.
    - Slots and draft are unchanged.
    - A later clean player exit (`Returned`) does not rewrite the expired walk.
    - The page shows the same draft.
13. **Approve and Execute**: exactly the saved draft orders are felled, and the tutorial advances to `advance1`.

Result on the feature HEAD: **72 passed, 0 failed, zero console, page and HTTP errors** (`resume-1/gates/13-save-continuity.log`, screenshots beside it).

Mutation check (`resume-1/mutants/SUMMARY.txt`): `CCF_CONTINUITY_MUTANT` breaks one preserved/unchanged condition per run. **All 8 were killed at the named check:**

| Mutant | Broken condition | Failing check |
| --- | --- | --- |
| `reload-state` | a server-side Habitat mark before the reopen | "reload keeps the authoritative draft" |
| `phantom-unsaved` | a server-side mark on the fresh server before the view opens | "fresh session: no phantom unsaved resume" |
| `progress-file` | the stored launcher progress trimmed to 4 steps before the restart | "fresh session keeps the tutorial progression" |
| `wrong-slot` | the Receipt slot (no Rack 2 marks) loaded instead | "load restores the Rack 1 and Rack 2 draft marks" |
| `cancel-slot-bytes` | one byte appended to a slot file during the crashed walk | "cancelled lease keeps every save slot" |
| `cancel-state` | one accepted 3D mark before the crash | "cancelled lease keeps the authoritative state" |
| `expired-state` | one accepted 3D mark before expiry | "expired lease keeps the authoritative state" |
| `expired-slot-bytes` | one byte appended to a slot file before expiry | "expired lease keeps every save slot" |

## Defects

No product defect was reproduced, so nothing in `src/Ui` or `Tools/CcfUnifiedLauncher` changed. Reload, fresh-session Load and Continue, the cancelled lease and the expired lease all behaved correctly on the first complete run. The driver failures during development were all in the driver:

- The draft-review Continue waits for the Work Plan.
- Extend waits for the R2-13 inspection.
- The stale-request refusal code depends on whether the request names the walk.
- The Work Plan pane must be open to approve.

Observation only (outside the fence, not changed): the Approve button label still says "0 trees felled" while orders are pending, because that text is Core's fixed `MultiAreaContracts.MultiApprove` contract label. The page adds only "· N orders", which the driver checks against the saved draft.

## Gates on the feature HEAD `4dc797fd8bac3f97255d912b4cfd90eb6c0b6178`

Logs are in `resume-1/gates/` (script `resume-1/scripts/gates.sh`). The worktree was clean before and after.

| Gate | Command | Result |
| --- | --- | --- |
| UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Launcher host build | `dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS, 48 modules |
| Wave 2 | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 20 passed, 1 failed (row 1 S2 only; baseline 19/2) |
| Wave 3 | `node --test tests/wave3-stage1-tutorial/wave3.test.mjs` | 8 tests: 6 pass, 1 fail (row 5 only), 1 skip (SVG originals, env-gated); baseline 3/4/1 |
| Wave 2a / 2b | `panels.test.mjs`, `field-tags.test.mjs` | 6/6, 8/8 |
| Plain-Node sweep | the same 43 files as the baseline, `node <file>` each | 0 regressions file by file (table below) |
| Launcher lifecycle | built from the lab with 8.0.133; apphost `Tests/bin/Release/net8.0/Tests` run from the launcher folder with the two `test.sh` arguments | 235 checks passed, build 0/0 |
| Phase1.Save.Tests | build, then `dotnet run --no-build -c Release --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 126/126, build 0/0 |
| Save continuity | `TMPDIR=/tmp PLAYWRIGHT_MODULE=… node tests/s1-save-continuity/drive-save-continuity.mjs <dir>` | 72 passed, 0 failed, zero console/page/HTTP errors |
| Whitespace | `git diff --check 85037cb5..HEAD` | clean |
| Fence | `git diff --name-only 85037cb5..HEAD` | 5 files, all under `Tools/MultiRackSitkaP1Lab/tests/**` |
| Pinned P0 DLL | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, git-ignored, not rebuilt, not committed |

Plain-Node sweep, file by file (exit code and pass/fail lines; base → now):

- **Unchanged and passing (exit 0, same counts), 31 files:**
  - candidate-cycling 81, crop-turntable 48, compact-frame 253, encyclopedia 30, inspect-focus 8, inspector-portraits 25, branches 3, inspect-stand-clarity 46, playtest-camera-rack1-recovery 3, playtest-ch1-ch2-fixes 1, tutorial-restart 4, approve-label 8, view25d-preload 19.
  - quick-mark-ui 7, cdp-builder-drivers-bounded 2, cdp-evaluate-timeout 5, theme 27, chapter3 20, stages 25, ladder 8, flow-a 11, walk 2, wave1 controls 4, wave2a 6, wave2b 8.
  - wave4-followup extend 1, focus 1, plant 1, reads 4; unlock-parity 21, scenario2-picker 13.
- **Unchanged and still failing (exit 1, same failing tests), 10 files:**
  - b11 controls 5/1, b11 stands 3/1, demo1-builder 43/4, playtest-fixes-20261217 0/4, mark-wording 0/2.
  - stage1-polish 5/6, time-safety-shortcuts 53/2, chapter2 26/0 then crash, wave4-cleanup 8/1, wave4-stage1-fixes 8/2.
- **Improved, 2 files:**
  - wave2-stand-inspection 19/2 → 20/1 (T4 now passes).
  - wave3 3/4 → 6/1 ("cards", "no inspection hold" and "styled controls" now pass).
- **Newly failing: none.**

## Documented behaviour failures (left failing by owner decision)

Full-suite totals on the feature HEAD: `wave2-stand-inspection` **20 passed, 1 failed**; `wave3-stage1-tutorial` **8 tests, 6 passed, 1 failed, 1 skipped**. Both tests are unchanged and still run.

1. **Row 1 · W2 S2 "right-click still uses the selected tree and shares the Crop / Habitat handlers with C and H".**
   - One failing assertion: `assert.match(quickMark, /onCropRequest\(tutorialStepOnScreen\(\) === 'rack1-framework'\)/)`.
   - The code now reads `onCropRequest(tutorialStepOnScreen() === 'walk-mark')` (`src/Ui/multi/main.js:3211`, from `4b2fdf2f2`).
   - So the tutorial step on which a right click is retain-only (never un-marks) moved from Finish Rack 1 to the walk card.
   - That is a gameplay behaviour choice, not copy.
2. **Row 5 · W3 "Snapshot replaces the History gate and old completed stages stay complete".**
   - One failing assertion: `assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')))`.
   - Step `historyOpen` ("Open History and compare Then vs. Now") gates on `historyOpened` again, reintroduced by `4b2fdf2f2`.
   - The other assertions pass: `growthResponse` is last, its note, and `migrateLessonEntry` keeping completed stages.
   - That is a tutorial progression gate, not copy.

The repaired row-3 test does not pin the History card. It accepts only `historyOpen` right after `advance1`, so either resolution of row 5 needs no row-3 change.

## Not tested

- No Windows run: no WebView2, no native `CCFSimulator.exe`, no real Unity player and no Windows packaging.
- The WebView2 shell is simulated with private Chromium contexts. A real `ManagementView` was not exercised.
- Unity is simulated through the bridge HTTP contract.
- The continuity driver ran at 1280 × 720 only, on one Linux machine.
- The env-gated "all 25 supplied Cut corners originals match" test stays skipped; it needs `CCF_TUTORIAL_SVG`.
- No other browser drivers (`drive-flow-a`, `drive-wave2`, etc.) were run.

## Provenance

Executed-By: claudeAgent/claude-opus-5-5/high (builder: repairs, continuity test, gates and this handoff). Every commit carries this trailer. No push, merge or review request was made by the builder. The feature and review worktrees are kept.
