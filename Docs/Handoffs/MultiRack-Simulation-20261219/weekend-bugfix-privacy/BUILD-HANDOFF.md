# Weekend bug fixes and trust-table privacy scrub for the 2D simulator

Branch `feat/multi-2d-weekend-bugfix-privacy-20261219` starts at `cfbb8279b7fe5c06a49f9843a3f281de670a550f` (`origin/integration/2d-sim`). This is a feature-branch build handoff. Nothing is merged and no pull request is open. No Windows package, Unity asset, save format, growth, competition, mortality, regeneration or reference rebuild is included. The pinned seed `.p0ref/SitkaLab.Core.dll` was copied, not rebuilt. Its SHA-256 is still `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless stated.

## Commits

| Commit | Item |
|---|---|
| `3f3408f6` | A. Trust-table references and test-script host paths |
| `9b9d7577` | B5. All-racks payload under 512 KiB, lossless |
| `925ce1d3` | B1 + B2. Step 2 card and all five competitors on short screens |
| `764f2c0b` | B3. Hover pill after camera moves |
| `61884c2d` | B4. Retry after the 30 s starter wait on a slow boot |
| `f7e6e09f` | B5 driver. Living count reported for table-compacted reads (reporting only) |

## A. Trust-table privacy scrub

**Change.** `src/Core/TrustTables.cs` cited two independent-review documents as account-hosted web links (eight strings in all). Each is now a repository-internal `"<repo-relative path>@<branch>"` reference to the same document:

- `Docs/Handoffs/MultiRack-Simulation-20261116/Multi-2D-SITKA-P1-661-FOUR-RECORD-TRUST-EVIDENCE-INDEPENDENT-REVIEW-RESULT-20261116.md@review/multi-p1-661-four-record-trust-evidence-20261116-v1`
- `Docs/Handoffs/MultiRack-Simulation-20261116/Multi-2D-SITKA-P1-641-661-FOUR-RECORD-MANAGER-VERDICT-20261117.md@docs/multi-p1-641-661-manager-acceptance-and-662-dispatch-20261117-v1`

The `Review661` and `Verdict641` constants in `tests/Core.Tests/Program.cs` were changed the same way. The existing test "original: trust records match pinned P0 blobs…" now also pins both digests below, and asserts that every cited reference is non-empty, contains no `://` and starts with `Docs/Handoffs/`. The Core.Tests count stays at 529.

**Digests.** Measured with the CLI: `verify-derived p1d-30m-sitka-adult-v1 fixtures/derived` and `inspect-original ../MultiRackSitkaLab/fixtures/synthetic oracle-quarter-ha`.

| Digest | Before | After |
|---|---|---|
| `originalTrustTableDigest` | `15dca9f18a4e93dbb3a5df9baaefda08f811476df22622ce396ca24788253b05` | `06dfa0040bf8d7a7862a35bbd3ccc1212ca622c260ebd61fabf930c099f99132` |
| `derivedCatalogDigest` | `143a253a81818b5867acba87041d3a54618b3d4c4f3d9a5f1dd5b3d1d4cfa6f7` | `39be896fea20e6e0caaef887e36340023d686842d7aa70f9cb543489ed69aea8` |

**No frozen baseline depends on them.**
- Neither old digest appeared anywhere in the repository before the change.
- The review reference is not written to saves or used by any baseline.
- All nine frozen and determinism suites, Phase1 Save and the Unity bridge give the same counts, fingerprint and digest as base (see Checks).

**Test-script host paths (same commit).** The following developer defaults and comments used a literal home or workstation path. They now use the user's home directory at run time, `$USER`, or a `<workshop>` placeholder:
- `tests/intro-three-page/run-intro-race.mjs` and `tests/intro-three-page/run-intro-three-page.mjs`
- `tests/view25d-assets/perf-view25d-assets.mjs`
- `tests/custom-woodland-ui/compact-frame.test.mjs`
- four `run-*-edge.sh` scripts
- the docstrings of `pack-assets.py` and `pack-ground.py`

**Left unchanged on purpose.** The final privacy grep across `src`, `tests` and this note finds only these:
- `src/Ui/multi/intro/fonts/OFL-Figtree.txt` and `OFL-Newsreader.txt`: upstream font licence copyright lines, required by the OFL. Unchanged as briefed.
- `src/Ui/multi/map/view25d/vendor/provenance.json`: the three.js upstream repository link (third-party provenance).
- `src/Ui/multi/map/view25d/assets/ground-provenance.json` line 164, and the generator line that writes it (`pack-ground.py` line 407), hold the original workstation export path of the ground-litter asset.
  - This provenance block is embedded in, and hashed into, the packed asset payloads.
  - Changing it means repacking assets, which is outside this brief.
  - **Owner decision needed** before scrubbing it.

## B1. Step 2 card needs scrolling at 1280×720 (stage1 R1)

**Root cause.** At heights of 780 px or less, the tutorial dock kept its full-size bar, strip and paragraph spacing. The Step 2 ("observe") card was 575 px of content in a 539 px scroll box, so it scrolled by 36 px. The 276 px card width (pinned by playtest-fixes I9) and the dock max-height formula (pinned by `stage1-polish.test.mjs`) were kept.

**Fix.** `src/Ui/multi/multi.css` adds one `@media (max-height: 780px)` block after the existing short-screen tutorial block. It trims only vertical spacing in the dock bar, strip, prompt, notes, actions and the "why" summary, and sets 28–30 px minimum heights for the dock's buttons. Fonts and width are unchanged.

| Driver (1280×720) | Before (`cfbb8279`) | After |
|---|---|---|
| `stage1-playtest-polish/drive-stage1-polish.mjs` R1 | FAIL: scrollH 575 / clientH 539, scrolls by 36 px, card bottom 650 | PASS: 528 / 528, scrolls by 0, card bottom 633 |

## B2. Competitors 4 and 5 covered (stage1 R7, wave2b rank 5 / MA-A-0110)

**Root cause.** In full screen at 820 px or less, the Tree pane's growth box, the competition heading and 34 px competitor rows stacked too tall. Ranks 4 and 5 fell below the add-dock: base rank 5 sat at 642–676 against a dock top of about 631. In the retained state, the "Retained Crop/Habitat" mark links also wrapped to three lines.

**Fix.** `src/Ui/multi/multi.css`, display only:
- Trimmed the panel top, growth box, heading and row gaps.
- Competitor rows are now at least 28 px, and the add button at least 34 px.
- In the later `(max-height: 820px)` block, the mark links are tightened so both stay on one line. They still wrap if the labels grow.

| Driver | Before | After |
|---|---|---|
| stage1 R7 at 1280×720 | FAIL: rows 4 [606–640] and 5 [642–676] not visible | PASS: rank 5 at 571–600, all five visible |
| `wave2b-wolf-tree-tags/drive-wave2b.mjs` 1280×720 | FAIL: MA-A-0110 rank 5 `shown:false`, box 645–671 | PASS 10/10 |
| stage1 + wave2b at 1920×1080 | stage1 1080 PASS; wave2b FAIL overall (the 720 case) | PASS / PASS |

Overall stage1 driver result: base 46 passed, 3 failed; after 49 passed, 0 failed.

## B3. Hover pill lost after a camera move (UC-11c)

**Root cause.** `src/Ui/multi/map/view25d/adapter.js` had two faults:
- **T overhead snap.** `snapOverhead` re-centred the camera (which fires an orbit-controls change) *before* it set up the hover hold and `snapInfo.animating`. That change handler took it for an ordinary camera move, so it ended the hold and hid the pill (`reason=camera`).
- **No re-apply.** Every other camera move hid the pill and never named the tree that was now under the still pointer. Keyboard or button zoom does not go through the orbit controls, so it left a stale pill naming the previous tree. A scene rebuild after a selection or after M (rack isolate) hid the pill (`invalidated`) and never re-applied it.

**Fix.**
- The snap captures its hold and marks itself animating before it re-centres.
- One helper, `followCameraMoveWithHover()`, handles every camera move. During a T snap it keeps the held pill on its crown. Otherwise it hides the pill and calls `reapplyHoverSoon()`, which names the tree under the pointer on the next frame, exactly as a pointer move would.
- `reapplyHoverSoon()` does nothing during a drag, an inspection or a snap, outside Select Tree mode, or when anything covers the canvas at the pointer.
- The ZOOM and SET camera commands now call the helper, and so does the scene rebuild.

| Check | Before | After |
|---|---|---|
| `view25d-management-graphics/drive-ui-controls.mjs` 1280×720 | FAIL 38/1 (UC-11c `visible=false`, `reason=camera`) | PASS 39/0 |
| same, 1920×1080 | FAIL | PASS 39/0 |
| Scratch hover probe (not committed), still pointer: D pan, `=` zoom, selection by label, M isolate, T, move after T, R | zoom, selection and M left a stale or missing pill | all 8 states correct |

## B4. Retry hidden after the 30 s starter wait on a slow boot

**Root cause.** Begin Scenario 1 raises the opening veil (`#opening-veil`), which comes down only after two quiet checks with the page not busy. A held start-up read keeps `state.busy` true. When the tutorial's real 30 s starter wait ran out, it drew "Create the starter woodland" underneath the veil, inside `#map-pane`, which the veil makes inert. The button was shown and enabled but not the top element, so the player could not reach it.

**Fix.**
- `src/Ui/multi/tutorial/runner.js` exports `starterNeedsPlayer()`. It is true when the starter wait has expired or the create lost its connection, and no new wait is running.
- `src/Ui/multi/main.js` `settleOpeningVeil()` lowers the veil as soon as that is true. This also clears the inert flags. Focus moves to the button.
- The Retry click does not raise the veil again, so its pending note stays visible. One click creates exactly one starter once the read arrives.
- Tradeoff: after a recovery the opening walk can begin without the veil. This happens only on the error path.

| `tutorial-playtest-polish/drive-tutorial-polish.mjs --phase slowboot` | Before | After |
|---|---|---|
| 1280×720 | FAIL: button shown/top/enabled = true/**false**/true; recovery click not possible | PASS 1/1: true/true/true, recovery pending note on top, POSTs 0 while held, then exactly 1; cumulative audit 0 errors, CSP 0, 404/5xx 0 |
| 1920×1080 | FAIL (same) | PASS 1/1 |
| normal mode (`main`), both sizes | PASS 5/5 | PASS 5/5 |
| `--phase recovery`, both sizes | PASS 1/1 | PASS 1/1 |

## B5. All-racks lane read over the 512 KiB soft target

**Root cause.** Lane reads for Forest Maker woodlands (recipe woodlands that are not Custom Woodland Builder ones) use a budget scaled by stem count, about 2.5 MiB. The lossless column-table tier was only enabled for Custom Woodland Builder woodlands, so a dense all-racks read went out as about 1.9 MiB of plain JSON.

**Fix.** No data is dropped and the target is not lowered.
- **`src/Ui/MultiApi.Stand.cs`.** Every recipe woodland switches to the column tables once its plain lane reply is over the unscaled custom-lane target (512 KiB). History and the prune log are still trimmed only against the woodland's own budget, so a Forest Maker read never loses anything it carried before.
- **`src/Ui/MultiLaneTableCompaction.cs`.** Two more lossless column forms:
  - Whole-number step runs `{a:[start,step,count,…]}`, for integer columns and dictionary keys. Only plain-integer JSON within ±2^53 qualifies, and `-0` is excluded.
  - Numeric row tables `{"$rows":1,…}`, for arrays of at least 8 numeric rows.
  - Each column or table uses whichever form is shortest.
- **`src/Ui/multi/api.js`.** The page decoder validates and expands both forms. It refuses malformed descriptors without changing the payload.

| `wave2-stand-inspection/measure-all-racks-payload.mjs` | Before | After |
|---|---|---|
| 8 racks, 120 × 100 m, 2,450 stems/ha | FAIL 1961.4 KiB (3 racks 743.7) | PASS 385.9 KiB (3 racks 153.3), living 2940 |
| 8 racks, 100 × 100 m, 2,900 stems/ha | FAIL 1920.5 KiB (3 racks 728.3) | PASS 436.8 KiB (3 racks 171.7), living 2900 |
| 5 racks, 120 × 84 m, 2,900 stems/ha | FAIL 1905.5 KiB (3 racks 1149) | PASS 337.4 KiB (3 racks 207.2), living 2923 |
| Summary | 0 of 3 under 512 KiB | 3 of 3 under 512 KiB |

**Lossless check.** I dumped all three replies from the base and fixed builds and decoded each with the page's own `expandCompactLanePayload`. After masking the session id, all three decoded frames were byte-identical to the base plain replies. The overview reply sizes are unchanged.

## Driver edits and reasons

- `tests/wave2-stand-inspection/measure-all-racks-payload.mjs`: **stale, reporting only.**
  - The living-count fallback read fields that do not exist (`livingTreeCount`, `livingCount`). It now reads the overview's `stand.livingCount`.
  - It no longer assumes `view.areas` is an array. A column-table reply may carry it as a table, and the count then threw and printed `null`.
  - The 512 KiB gate is unchanged.
- `tests/custom-woodland-ui/compact-frame.test.mjs`: **added coverage, nothing weakened.**
  - WBP-C1: step runs and row tables decode to the same frame as the plain form.
  - WBP-C2: 13 malformed step-run and row-table descriptors are refused without mutating the payload.
  - The run: 253 passed, 0 failed, 1 skipped. The skip is C20, which needs matrix captures that are not present here.
- No other driver or test assertion was changed. The five failing drivers pass by game fixes alone.

## Checks

All product code is as of `61884c2d`. The only later change, `f7e6e09f`, touches a test driver: the payload driver was rerun after it and gave the same sizes, with the living counts now printed.

Environment: Linux; .NET SDK 8.0.134 (global.json pins 8.0.133 with `latestPatch`, never SDK 10); Node 22.22.1 with `NODE_OPTIONS=--no-warnings`; system Chromium 159 headless with ANGLE GL; each driver had its own fresh server on an ephemeral port.

- **Builds.** `dotnet build MultiRackSitkaP1Lab.sln` gave 0 warnings and 0 errors in Debug and in Release. `node build/2d-gate/module-graph.mjs` gave PASS: 48 modules, acyclic.
- **No inline `style="…"`** was added under `src/Ui/multi`. `git diff --check cfbb8279..HEAD` is clean.
- **Core.Tests 529/529** (base 529/529). The only output differences are the nondeterministic race-round counts in PS-01 and MA-W10.
- **Frozen and determinism suites**, all identical to base:
  - BirchAlder 40/40
  - Corridors 75/75, fingerprint `0fa9079a1b5ec936`
  - CustomWoodlandBuilder 46/46
  - Deadwood 57/57
  - EconomyDispositions 22/22
  - LandscapeFeatures 39/39, digest `57689b8a0f60962b7a282a1f1ccf60e1fd64cd929ac794d607469447966e570b`
  - NaturalProcesses 49/49
  - Scenario2 8/8
  - ScotsPine 27/27
  - Senescence 42/42
  - WoodlandImport 29/29
  - WoodlandImportUploads 38/38
  - WoodlandInspection 20/20
  - Phase1 Save 104/104
  - UnityBridge PASS 809
- **Pre-existing failures, unchanged and not caused by this branch:**
  - `tests/Core/Demo1Rectangular` does not build on base or after (`SurroundTests.cs(90)`: `RectangularSurroundPoint?` has no X/Y).
  - WindowsFile.Tests is 29 passed, 1 failed, 4 skipped on both. The failure is "held-open primary in another process", a Windows file-locking case that cannot hold on Linux.

Browser drivers ran headless, base and after side by side, one driver at a time in each tree:

Base ran from an export of `cfbb8279` (the lab folder only, with the same pinned seed) and its own Release build. All after runs show zero console errors, CSP violations and 404/5xx responses wherever the driver checks for them.

| Driver | Sizes | Base `cfbb8279` | After |
|---|---|---|---|
| `stage1-playtest-polish/drive-stage1-polish.mjs` | 1920×1080 + 1280×720 | FAIL 95/3 (R1 ×2, R7 at 720) | **PASS 98/0** |
| `wave2b-wolf-tree-tags/drive-wave2b.mjs` | both | FAIL (1080 10/10, 720 MA-A-0110 covered) | **PASS 10/10 + 10/10** |
| `view25d-management-graphics/drive-ui-controls.mjs` | 1920×1080 | FAIL 38/1 (UC-11c) | **PASS 39/0** |
| same | 1280×720 | FAIL 38/1 (UC-11c) | **PASS 39/0** |
| `tutorial-playtest-polish/drive-tutorial-polish.mjs --phase slowboot` | 1920×1080 | FAIL 0/1 | **PASS 1/1** |
| same | 1280×720 | FAIL 0/1 | **PASS 1/1** |
| same, normal mode / `--phase recovery` | both | PASS 5/5 / 1/1 | PASS 5/5 / 1/1 |
| `wave2-stand-inspection/measure-all-racks-payload.mjs` | API | FAIL 0 of 3 | **PASS 3 of 3** |
| `tutorial-flow-fix/drive-tutorial-flow.mjs` (intro, single, multi) | both | PASS 74/0 | PASS 74/0 |
| `tutorial-part1-ui/drive-tutorial-part1.mjs` | 1920×1080 / 1280×720 | PASS 25/0, 25/0 | PASS 25/0, 25/0 |
| `tutorial-stage1-ladder/drive-stage1-ladder.mjs` | both | PASS (74 assertions, 16 groups each) | PASS (same) |
| `wave2a-panels/drive-wave2a.mjs` | both | PASS 24 | PASS 24 |
| `wave2-stand-inspection/drive-wave2.mjs` | both | PASS 32/0 | PASS 32/0 |
| `view25d-management-graphics/drive-mg.mjs` | 1920×1080 / 1280×720 | PASS 44/0, 44/0 | PASS 44/0, 44/0 |
| `view25d-management-graphics/drive-selection.mjs` | 1920×1080 / 1280×720 | PASS 26/0, 26/0 | PASS 26/0, 26/0 |
| `inspector-portraits/browser-check.mjs` | 1920×1080 / 1280×720 | PASS 11/0, 11/0 | PASS 11/0, 11/0 |
| `b11-playtest-fixes-20261218/drive.mjs`, `stands.test.mjs`, `controls.test.mjs` | 1280×720 | PASS 7, 4, 6 | PASS 7, 4, 6 |
| `christmas-polish/capture.mjs` | both | PASS 6 | PASS 6 |
| `woodland-builder-audit-20261218/api.mjs` / `browser.mjs` | API / 1920×1080 + 1280×720 | PASS 26 / 86 + 86 | PASS 26 / 86 + 86 |
| `custom-woodland-ui/drive-custom.mjs` (see note) | 1920×1080 / 1280×720 | PASS 36/0, 36/0 | PASS 36/0, 36/0 |
| `crown-ui/drive-crown-ui.mjs` (main + load) | 1920×1080 | PASS 67/0 | PASS 67/0 |
| `startup-perf/veil.mjs` | default | PASS 8 | PASS 8 |
| 38 standalone `tests/*/*.test.mjs` | none | 36 pass; 2 fail only because the base export is not a git checkout (see note) | **38 pass** |

Notes:
- **custom-woodland.** `custom-woodland-ui/drive-custom.mjs` hard-codes `--use-angle=swiftshader`. Under software GL, with two copies running at once, it passed its first 30-odd checks and then ran past my 25-minute wrapper limit on both trees. I stopped those runs and reran it alone through a scratch `EDGE` launcher that swaps only that switch for `--use-angle=gl` (the shared harness default), as earlier builds did. The driver itself was not edited.
- **Base standalone failures.** `playtest-fixes-20261217` I1/I2 read `Tools/CcfUnifiedLauncher`, which is outside the exported lab folder. `s1-starter-wolf-tree-20261218/mark-wording` calls `git show`. Neither failure comes from the code; both pass in the real worktree.
- **Compact-frame.** `compact-frame.test.mjs` gives 253 passed, 0 failed, 1 skipped after (the C20 matrix captures are absent).

## Not verified

- Windows (WebView2 desktop host, Windows file locking) and any Windows package. Unity was not opened and no Unity asset changed.
- Real-GPU or real-mouse runs: every browser check was headless Chromium with ANGLE GL and CDP input.
- The opening walk after a slow-boot recovery (B4 tradeoff above) was not checked in the desktop host.
- The ground-litter provenance path and the upstream licence and provenance links listed under A remain in the tree.
