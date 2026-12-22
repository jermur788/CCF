# Scenario 1 final behaviour fixes · builder handoff (Wave 1)

2026-12-22 · Primary Builder & Tester · Not pushed, not merged · The coordinator records the final SHA

| Item | Value |
| --- | --- |
| Base (`origin/integration/2d-sim`) | `1f5ede769b5aac1eb7f69f2217bfecd1bb01cb40` |
| Feature branch | `feat/multi-2d-s1-final-behaviour-fixes-20261222` |
| Code-final commit (all gates below ran here) | `87fdaf55ab45f5ca5be7b31771e351f9322cc6fd` (this handoff is a later docs-only commit) |
| Toolchain | .NET SDK 8.0.133 (lab `global.json`), Node v22.22.1, Playwright via `PLAYWRIGHT_MODULE`, system Chromium (headless, ANGLE gl), 1280 × 720 for the new driver |
| `.p0ref` | copied read-only, `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, git-ignored, not rebuilt, not committed |

## The two failures and their root causes

### 1. Retain-only marking (`tests/wave2-stand-inspection` S2)

- **Root cause.** `handleQuickMark` (`src/Ui/multi/main.js`) passes `retainOnly` to `onCropRequest` for one tutorial step only. Commit `4b2fdf2f2` moved that step from `rack1-framework` to `walk-mark`. On `rack1-framework`, where the fast marking rhythm is shown, a second C or right click on a retained Crop Tree therefore sent `crop/unmark` and silently removed the mark.
- **Habitat side (checked as asked).** On the base, H and a Habitat right click were plain toggles on every step: repeating either on R1-122 removed its Habitat designation, on both marking steps, although both cards say "Keep R1-122 protected". I changed it to match the Crop rule, because a Habitat Tree is a retained tree and the same accidental repeat undoes the player's protection without warning.

### 2. History progression (`tests/wave3-stage1-tutorial` "Snapshot replaces the History gate…")

- **Root cause.** The Stage 1 `historyOpen` card was an action card whose check `historyOpened` reads `state.historyOpen`: whether the History drawer is open at that instant. That is screen state. It is not part of the woodland, the save game or the saved tutorial progress. Consequences on the base, all reproduced by the new driver:
  - The card completed the instant the drawer opened, so the card never stayed open with History. Its own tip inside the drawer (`historyTip`) was never shown, and the player was moved to `growthResponse` before reading.
  - Whether a restored player passes the card depends on whether a drawer happens to be open in that page, not on anything the player saved.
- **Restore paths examined.** `persistence.js` stores `completedStepIds` / `activeStepId` only (browser storage, mirrored by the launcher's Preferences). `migrateLessonEntry` marks a `skipIfAlreadyPast` step done when a later step is active or completed, or the lesson is completed, and moves an active step back to the earliest unfinished **action** step. With the card now a read card, the second rule no longer applies to it, but the first already covers every case where it could matter: a stored entry with `growthResponse` active has passed the card (it was either completed, or the entry predates the card), and every other entry stops on it. The unit test and the driver check each case.

## What changed for the player

- **Stage 1 · Mark the first half of Rack 1 (`rack1-framework`) and Walk Rack 1 / 2.5D half (`walk-mark`).**
  - A second C or right click on a retained Crop Tree keeps it. Nothing is sent. The page says "R1-… is already retained as a Crop Tree. Use 1–5 to choose its competitors. To remove it, choose Remove Crop designation in the Tree tab." (Screen-reader announcement, as before; the extra sentence is new.)
  - H or a Habitat right click on a Habitat Tree keeps it. The page says "R1-… is already protected as a Habitat Tree. To remove it, choose Remove Habitat Designation in the Tree tab."
  - The Tree panel buttons still remove either mark on purpose. Keeping a tree never adds a Fell order.
  - On every other step and in free play, C and H stay direct toggles, unchanged.
- **Stage 1 · Open History and compare Then vs. Now (`historyOpen`).**
  - The card stays open while History is open. Its tip shows at the top of the drawer, the cue points at Then vs. Now, and the card's Continue stays clickable beside the drawer.
  - Continue completes the card, like every other read card, and moves on to `growthResponse`.
  - The "how" line now ends "…then choose Continue in the tutorial." instead of "…then close History." The rest of the copy is unchanged. `growthResponse` still begins "Close History after comparing Then vs. Now."
  - Stages 2, 3 and 5 keep their own `historyOpened` checks.

## Files changed

| File | Change |
| --- | --- |
| `src/Ui/multi/main.js` | `handleQuickMark`: retain-only Crop on `walk-mark` and `rack1-framework`, retain-only Habitat on both; Crop message adds how to remove |
| `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` | `historyOpen`: `kind: 'read'`, no check, "how" copy |
| `tests/tutorial-s1-50yr/stages.test.mjs` | Stage 1 read-card list gains `historyOpen`; action-card count 25 → 24; "Stage 1 has a `historyOpened` check" now pins `false`, plus the card's kind and its place between `advance1` and `growthResponse` |
| `tests/walk-rack/drive-flow-a.mjs` | after opening History: the tip shows, the card stays, Continue moves on |
| `tests/s1-save-continuity/drive-save-continuity.mjs` | `startHost` and `prepareInstall` exported for reuse; no check changed |
| `tests/s1-final-behaviour/drive-final-behaviour.mjs` | new browser driver (below) |
| `tests/s1-final-behaviour/history-progress.test.mjs` | new unit test: stored progress for the History card |

The two failing tests were not edited.

### Code shape note (retain-only)

The S2 test pins the literal `onCropRequest(tutorialStepOnScreen() === 'rack1-framework')`. The Crop branch is therefore two plain statements (`walk-mark` → `onCropRequest(true)`, otherwise that call), with one comment covering both steps. The Habitat branch uses `['rack1-framework', 'walk-mark'].includes(...)`. I kept `onHabitat()` inline in `handleQuickMark` because `tests/view25d-management-graphics/test-mg-units.mjs` (SP-U14) pins that call there.

## New behaviour coverage

`tests/s1-final-behaviour/drive-final-behaviour.mjs` (real Release UI server started by the launcher's `Children.StartServerAsync` through the existing test-only LauncherHost; real `/multi` page in headless Chromium; tutorial progress through the launcher's `Preferences.Bootstrap` / `Store`; real mouse right clicks and key presses on the 2.5D map; Unity simulated through the bridge routes for the opening pocket walk only). Checks are soft so one run lists every failing check; any failure or abort exits 1.

Flow:
1. Pocket walk, then `rack1-framework`. For a new map-half candidate: C retains; a second C, then a right click, keep it (same plan revision, same marks, no Fell order, not approved) and say so. H, then a Habitat right click (only Habitat Candidates shown), keep R1-122 and say so. The Tree panel buttons remove a fresh Crop Tree and R1-122 (re-designated after). Finish the map half.
2. The same set on `walk-mark`, marked in 2.5D, then finish the walk half (8 Crop Trees, R1-122, 8 rivals).
3. Extend to Rack 2, Approve, Execute (fells exactly the planned rivals, no retained tree), Skip to Year 4.
4. History card: offers Continue; opening History keeps the card and shows the tip; Continue is clickable beside the drawer and the cue is on Then vs. Now; closing History leaves it unfinished; stored progress shows it active and not completed. Save.
5. Before Continue: reload → History card; fresh server + Load → History card at Year 4; an older entry part-finished at `advance1` → History card (never skipped); an older entry at `growthResponse` without the card → stays on `growthResponse`.
6. Back to the real progress; Continue (with History open) → `growthResponse`, stored as completed. Save. Reload → `growthResponse`; fresh server + Load → `growthResponse` (never reopened). An older completed Stage 1 without the card stays complete.
7. `growthResponse` Continue → Stage 1 complete → Start Stage 2 → `review` at Year 4. Zero console, page and HTTP errors.

`tests/s1-final-behaviour/history-progress.test.mjs`: 6 `node:test` cases for `migrateLessonEntry` and the card's shape (also run by the sweep).

### Against the base code

The same driver ran against the base build (`1f5ede76`, a mirror folder holding the new driver, a copy of the base Release UI output and the base fixtures; the launcher host is unchanged code). Result: **26 failed checks, then an abort** at the Stage 2 hop (the base had already left the History card). The failures are exactly:

- `rack1-framework`: all 8 retain-only checks (second C, right click, H, Habitat right click; each "keeps the mark" and "says so").
- `walk-mark`: H and Habitat right click (keeps / says so, 4 checks) and the two Crop "says so" checks. The two Crop "keeps the mark" checks pass on the base, as expected: the base kept Crop Trees on `walk-mark`, with the older message.
- History: 12 checks (offers Continue, stays open with tip, Continue beside the drawer, closing leaves it unfinished, stored progress, reload before, Load before, restored progress, Continue moves on, stored completion, reload after, Load after).

Base checks that pass both ways: C retains, removal by the Tree panel buttons, finishing each half, Execute fells no retained tree, Year 4 opens the History card, Year 4 woodland after Load, both older-entry checks, and the older completed Stage 1.

## Gates

All commands run from `Tools/MultiRackSitkaP1Lab` on the code-final commit, after it was made, with the pinned toolchain. Logs are in the builder's scratch evidence folder `s1s2-20261222/t/gates/runA/` (one log per gate, named by gate number); the base comparison runs are beside it.

| # | Gate | Command | Result |
| --- | --- | --- | --- |
| 1 | UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | 0 warnings, 0 errors |
| 2 | Launcher host build | `dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release --disable-build-servers` | 0 warnings, 0 errors |
| 3 | Module graph | `node build/2d-gate/module-graph.mjs` | PASS, 48 modules |
| 4 | Wave 2 | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **21 passed, 0 failed** (base 20 / 1) |
| 5 | Wave 3 | `node --test tests/wave3-stage1-tutorial/wave3.test.mjs` | 8 tests: **7 pass, 0 fail**, 1 skip (env-gated SVG originals) (base 6 / 1 / 1) |
| 6 | Save continuity | `node tests/s1-save-continuity/drive-save-continuity.mjs <dir>` | **78 passed, 0 failed**, zero console, page and HTTP errors; ends at `advance1` |
| 7 | Plain-Node sweep | the shared sweep script over every `tests/**/*.test.mjs` | 44 files (the 43 of the base plus the new `history-progress.test.mjs`, 6 / 0). Compared failing test by failing test with the base run: **no new failure in any file**. Fixed: `wave2-stand-inspection` S2 and `wave3` "Snapshot replaces the History gate…". The other 10 base failures are unchanged (b11 controls, b11 stands, demo1-builder, playtest-fixes-20261217, mark-wording, stage1-polish, time-safety-shortcuts, chapter2, wave4-cleanup, wave4-stage1-fixes). `stages.test.mjs` passes, as on the base |
| 8 | New behaviour, browser | `node tests/s1-final-behaviour/drive-final-behaviour.mjs <dir>` | **49 passed, 0 failed**, zero console, page and HTTP errors (base: 26 failed, then an abort; see above) |
| 8 | New behaviour, unit | `node --test tests/s1-final-behaviour/history-progress.test.mjs` | 6 pass, 0 fail |
| 8 | Existing driver across the steps | `node tests/walk-rack/drive-flow-a.mjs <dir>` (updated) | **4 PASS, 0 FAIL** (1920 and 1280, browser and bridge), zero console, page, HTTP and WebGL errors. The unmodified driver also passes 4 / 0 on the base |
| 9 | Whitespace | `git diff --check 1f5ede76..HEAD` | clean |
| 9 | Fence | `git diff --name-only 1f5ede76..HEAD` | the 7 files listed above (plus this handoff in the docs commit), all permitted |
| 9 | `.p0ref` | `sha256sum .p0ref/SitkaLab.Core.dll`; `git ls-files .p0ref` | hash unchanged; git-ignored (`.gitignore:8`); 0 tracked files |

Other existing drivers whose names point at these steps, run once on the branch during the work (not repeated in the final gate run, because the History and quick-mark code did not change after them):

- `tests/walk-rack/drive-walk.mjs`: PASS at 1280 and 1920.
- `tests/tutorial-s1-50yr/drive-50yr.mjs <dir> 1280`: PASS on the branch and on the base. It starts at Stage 2, so it does not cross the changed Stage 1 cards.
- `tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs`, `tests/wave4-stage1-fixes/drive-wave4.mjs` and `tests/wave2-stand-inspection/drive-wave2.mjs` fail on the branch **and identically on the base**, at the introduction, before any Scenario 1 step: "Timeout waiting for [data-intro-page="2"] [data-intro-begin]" (the introduction now has three pages). They are stale and unrelated; not changed.

## Limitations and not tested

- The retain-only messages go to the screen-reader announcement region (`#announce`, visually hidden), as the base's `walk-mark` message did. A sighted player sees that the mark stays, with no visible note. I did not add a visible alert, because `showAlert` moves focus to the alert box and would break the fast keyboard rhythm.
- The History card's Continue is not gold-highlighted while History is open. This runner deliberately points its own cue at Then vs. Now for every card with the History spotlight (`PAGE_CUE_OVERRIDES`), as Stage 3's `compare1` read card already does.
- No Windows run: no WebView2, native simulator, real Unity player or Windows package. The WebView2 shell is simulated with private Chromium contexts and Unity through the bridge routes.
- The new driver ran at 1280 × 720 only.
- `walk-mark` retain-only was exercised on the 2.5D map. A 3D walk sends bridge proposals, not quick marks, so it does not reach this code.
