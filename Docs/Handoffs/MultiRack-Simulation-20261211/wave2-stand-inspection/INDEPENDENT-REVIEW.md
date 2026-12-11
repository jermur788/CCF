# INDEPENDENT REVIEW — Multi-2D Wave 2 (Stand Inspection, Candidate Rings, Stage 1 Tutorial, All-Racks 2.5D, Wave 1 Tidy-Ups)

- **Reviewer:** Antigravity / Gemini 4 Neon / effort high (independent cross-family reviewer; fresh context; no subagents)
- **Review branch:** `review/multi-2d-wave2-stand-inspection-and-tutorial-20261211-v1`
- **Base (`origin/integration/2d-sim`):** `f40a51020baaa2e97ea0e99495bbdc86815edec7`
- **Candidate code + tests commit:** `3fa6e5641849ecf09fcc1c4bf962de23cd5a0aff`
- **Candidate HEAD (handoff + evidence):** `f838455a8748e9065d00a4deb06af2837f124186`
- **Verified `origin/main` (untouched):** `bdeb6a324acaf4129c10fb0846faac8b64974360`
- **Environment:** the review worktree, system `/usr/bin/dotnet` SDK `8.0.133`, `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, `/usr/bin/chromium` (ANGLE SwiftShader), `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, git-ignored).

---

## 1. Reproduced Verification Gates

All commands were executed inside `Tools/MultiRackSitkaP1Lab` in the review worktree.

| Gate | Command | Reproduced Result |
|---|---|---|
| Build (Release) | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| Wave 2 unit suite | `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 17 passed, 0 failed |
| Stage 1 polish | `NODE_OPTIONS=--no-warnings node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** — 11 passed, 0 failed |
| Candidate cycling | `NODE_OPTIONS=--no-warnings node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 76 passed, 0 failed |
| Time-safety & shortcuts | `NODE_OPTIONS=--no-warnings node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** — 52 passed, 0 failed |
| Stage 1 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** — 21 assertion groups |
| Chapter 2 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 52 assertions |
| Chapter 3 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-ch3/chapter3.test.mjs` | **PASS** — 19 assertion groups |
| Ch 1–2 fixes | `NODE_OPTIONS=--no-warnings node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** — static contracts 2.1–2.6 |
| Encyclopedia | `NODE_OPTIONS=--no-warnings node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — 29 checks, 0 failed (`NO_TOPIC_YET` removed) |
| Inspect focus | `NODE_OPTIONS=--no-warnings node tests/inspect-focus/inspect-focus.test.mjs` | **PASS** — 8 checks |
| Inspect Stand clarity | `NODE_OPTIONS=--no-warnings node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **PASS** — 44 checks |
| Crop turntable | `NODE_OPTIONS=--no-warnings node tests/crop-turntable/turntable.test.mjs` | **PASS** — 48 checks |
| In-stand inspection | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-instand-inspection.mjs` | **PASS** — 88 assertions |
| Camera controls | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-camera-controls.mjs` | **PASS** — 48 assertions |
| Theme | `NODE_OPTIONS=--no-warnings node tests/theme/theme.test.mjs` | **PASS** — 26 checks |
| Intro contract | `NODE_OPTIONS=--no-warnings node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — 145 checks, 0 failed |
| MG units (base parity) | `NODE_OPTIONS=--no-warnings node tests/view25d-management-graphics/test-mg-units.mjs` | **FAIL** — 4 of 115 failed (GR-U01, asset crowns > H, SP-U14, UC-U10; identical 4 pre-existing failures on base) |
| Intro race (browser) | `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet CHROME=/usr/bin/chromium node tests/intro-three-page/run-intro-race.mjs <tmp>` | **PASS** — 15 checks |
| UI controls (browser) | `node tests/view25d-management-graphics/drive-ui-controls.mjs --url <srv> --viewport 1920x1080 --chrome /usr/bin/chromium` | **FAIL** — 2 passed, 1 failed (UC-03 `timed out waiting for select MA-A-0003`; identical to base `f40a5102`) |

### Not directly re-run
- `tests/wave2-stand-inspection/drive-wave2.mjs`: not re-run because the builder's logged SwiftShader run took ~25 minutes across both viewports (`22:54:50Z` to `23:20:13Z`), exceeding the ~15-minute reviewer budget. All five submitted PNG screenshots (`candidate-rings-1920x1080.png`, `candidate-rings-1280x720.png`, `inspection-after-add-to-fell-plan-1920x1080.png`, `inspection-after-add-to-fell-plan-1280x720.png`, `all-racks-4-1920x1080.png`) and the driver JSON/log outputs (`wave2-driver.json`, `wave2-driver.log`, `w2-*-events.json`) were directly inspected.
- Skipped per instructions: `Core.Tests`, `Demo1Rectangular.Tests`, `Phase1Save.Tests`, `build/2d-gate/selftest.sh`, full `2d-gate.sh`, Unity.

---

## 2. File-Fence & Hygiene Audit

- **Code commit (`git diff --name-only f40a5102 3fa6e564`):** 25 files modified/added, **all within allowed write paths**:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/{adapter.js,geometry.js,turntable.js}`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{encyclopedia/links.js,main.js,multi.css,multi.html,store.js}`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/{checks.js,lessons/01-reading-releasing.js,runner.js}`
  - 14 files under `Tools/MultiRackSitkaP1Lab/tests/**` (including 2 new files under `tests/wave2-stand-inspection/`).
- **Handoff commit (`git diff --name-only 3fa6e564 f838455a`):** 36 files added, **all under** `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/**`.
- **Forbidden paths:** **0 violations.** None of `src/Core/**`, `src/Ui/MultiApi*.cs`, `dialogs/woodland.js`, `view25d/surround.js`, `src/Ui/multi/intro/**`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `.p0ref/`, frozen baselines, or `2D_Simulator_Strategic_Roadmap.md` were modified. No `scene.js` exists in this tree; no surround or extraction-corridor plumbing was touched.
- **Whitespace / conflict markers (`git diff --check f40a5102 f838455a`):** clean (exit 0).
- **Privacy scan across `git diff f40a5102..f838455a`:** 1 hit — `routing-ledger.jsonl` line 1 (see **F-01** and **Ruling (a)**). All builder-authored handoff docs and evidence logs are properly sanitized (`<worktree>`, `<user>`, `/s/<capability>/`).

---

## 3. Code & Evidence Review Summary

- **Candidate rings & outer dashed ring (Req 1):** `geometry.js` replaces the soft vertex-faded candidate halo with an opaque, solid, unfilled band (`CANDIDATE_RING_BAND = [0.9, 1.0]`, `opacity: 1`, `vertexColors: false`) in brighter amber (`0xffc23d`) and bright green (`0x7be89a`), keeping forest green (`0x3f9b54`) for retained Habitat Trees. The 10 m dashed spacing ring and centre stem (`mg-spacing-ring`, `mg-spacing-stem`) are cleanly removed from `buildStandScene`; `turntable.js` matches the bright solid unfilled rims inside Stand Inspection. Visuals confirmed in `candidate-rings-1920x1080.png` and `candidate-rings-1280x720.png`. One minor swatch mismatch remains in `multi.css` (see **F-03**).
- **Seamless non-modal Stand Inspection (Req 2):** `setSurroundingsInert`, `inertTargetsExcept`, `inspectionKeepsLive`, `inspectionFocusOrder`, `inspectionTabTarget`, and `onCropInspectionKey` are removed from `main.js`. Only `Escape` and `Arrow*` are claimed by `cropInspectionKeyHandled`; all workspace controls, tabs, competitor ticks, `Add to Fell plan`, and shortcuts stay live. `closeCropInspection` passes `{ immediate: true }` and calls `endCropInspectionUi()` synchronously (no glide-back delay, no double-press); `adapter.js:1207-1212` routes zoom commands to `stepCropInspectionCamera` and ends inspection synchronously before executing any other camera command (pan, Fit, overhead, focus). Confirmed in `inspection-after-add-to-fell-plan-1920x1080.png` and `wave2-driver.log` (exit lag 19.9–38.7 ms, `inert: 0`).
- **`I`, Middle-click, and Right-click (Req 3):**
  - `I` maps via `store.js:303` and `main.js:3221`, guarded by `onKeyDown` against modifier chords, `event.repeat`, open dialogs, `isTypingContext` (`input`, `textarea`, `select`, `option`, `contenteditable`), Encyclopedia, Starting Menu, and read-only survey inspection (`state.inspection`).
  - Middle-click records press position on `pointerdown` (`event.button === 1`), ignores drags > 6 px (`QUICK_MARK_TRAVEL_PX`), preserves canvas-only `mousedown`/`auxclick` autoscroll suppression, checks inspection overlay targets first when open then falls back to `hitTestClientPoint`, and hands off to `handleInspectTreeRequest` without double-handling or quick-marking. One minor announcement clobber bug exists on unselected non-Crop trees (see **F-02**).
  - Right-click Crop toggle is untouched: `tryQuickMark` (`adapter.js`) and `handleQuickMark` (`main.js`) are byte-identical to base `f40a5102` (SHA-256 verified), and `QUICK_MARK_ACTIONS` remains `{ 2: 'crop' }`.
- **Stage 1 tutorial copy & progression (Req 4):** New `inspect` action step sits cleanly between `competitors` and `mark`, checked by `standInspectionOpened`, using plain English, `\n\n` paragraphs, existing +1 card typography, and rack-only terminology (zero `"lane"` or `"area"` outside `"Basal area"`). Fits at `1280x720` (`height: 420`, `scrollsBy: 0`). See **Ruling (b)** regarding `"the zoomed view"`.
- **All racks in 2.5D (Req 5):** `store.js` `visibleLaneIds` returns every rack unless `singleLaneMode` is true; both `main.js` `buildMapFrame` and `api.js` C-FENCE lane reads use it. `CustomWoodlandStandGenerator.LivingTreeSafetyCap = 3000` is unchanged, and `all-racks-4-1920x1080.png` confirms all 4 racks render together. Payload scaling risk near the 3,000-tree cap is noted in **F-06**.
- **Tidy-ups (Req 6):** Overlays Encyclopedia link added (`01-reading-releasing/overlays -> woodland-lens`) and `NO_TOPIC_YET` removed (`encyclopedia.test.mjs` PASS 29/0). Wave 1 F-01 Map Key `Tab` fix in `main.js:1705-1745` (`wireFootCardFocus` `standAside`) correctly keeps Map Key's full Tab path alive while candidates are shown. `run-intro-race.mjs` updated to `"Woodland Builder"` and PASS 15/15. `drive-ui-controls.mjs` updated for removed stepper, but remains blocked at UC-03 (see **F-05**).

---

## 4. Findings

### F-01 — Major (Policy / Privacy): Unredacted account-name mount path in committed `routing-ledger.jsonl`
- **Location:** `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/routing-ledger.jsonl:1`
- **Detail:** Line 1 (written by the coordinator prior to builder dispatch) records `readiness.gates.workspace.evidence` containing a literal `/media/<account>/Files/...` absolute mount path. This violates the explicit owner rule prohibiting personal or account-name paths in handoff docs. (All builder-authored files and line 3 of the ledger are clean.)
- **Required fix:** Before integration, redact the mount prefix in `routing-ledger.jsonl` line 1 to a neutral token (e.g., `<worktree>/CCF-Multi-2D-Wave2-StandInspection-20261211` or `the builder worktree`), replacing/amending the unmerged handoff commit `f838455a` (or squashing the handoff docs before merge) so the raw path does not enter `integration/2d-sim` history.

### F-02 — Minor (Behaviour / Accessibility): Middle-clicking an unselected non-Crop tree clobbers the refusal announcement
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:362-395`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:2594-2596`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js:1228-1240`
- **Detail:** When the player middle-clicks an *unselected* non-Crop tree, `handleInspectTreeRequest` sets `pendingInspect` and calls `chooseTree(...)`. Inside `chooseTree`:
  1. Line 2594 calls `renderAll()` → `syncCropInspectionToSelection()`, which sees `!isCrop`, clears `pendingInspect`, and calls `announce(standInspectionRefusal())` (`"The Stand Inspection looks at a Crop Tree. Mark ... as a Crop Tree first..."`).
  2. Line 2596 immediately calls `announce('Selected tree ...')`.
  Because `api.js` `announce()` cancels the pending 50 ms `announceTimer` and replaces `#announce.textContent`, the refusal message is cancelled before it is ever rendered or spoken. (`time-safety-shortcuts.test.mjs` `W2-K08` did not catch this because it checks `announced().some(...)` rather than the last announcement.)
- **Recommended fix:** Announce `standInspectionRefusal()` *after* `chooseTree(...)` returns in `handleInspectTreeRequest` when the target is not a Crop Tree (or skip `chooseTree`'s announcement when superseded), and tighten `W2-K08` to assert the final announcement.

### F-03 — Minor (Visual Consistency): Overlays candidate switch swatches still use old colours and dashed Habitat style
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1967-1969`
- **Detail:** While `geometry.js` and `turntable.js` now draw bright, solid, unfilled rings (`#ffc23d` Crop, `#7be89a` Habitat), the Overlays toggle swatches in `multi.css` (inside the builder's write fence) still draw old `#f0a63a` for Crop candidates and **dashed** `#3f9b54` (`border-style: dashed`) for Habitat candidates.
- **Note (out of fence):** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/map-key.js:368-373` also still describes candidate rings as `"Soft gold halo"` / `"Dashed green halo"` with `stroke-dasharray: '0.45 0.3'`; that file was outside the Wave 2 write fence and should be queued as a follow-up.

### F-04 — Minor (Product Alignment, Ruling (b)): Opening Stand Inspection does not zoom the camera
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:1608-1686`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:154`
- **Detail:** Opening Stand Inspection keeps the camera at its current position and zoom (preserving commit `d0738385` and `test-instand-inspection.mjs:238`), so from the default Stage 1 view the Crop Tree and rivals remain small until the player presses `+` or scrolls (visible in `evidence/screenshots/inspection-after-add-to-fell-plan-1920x1080.png`). See **Ruling (b)** below.

### F-05 — Minor (Test Debt): `drive-ui-controls.mjs` still fails at UC-03, leaving rewritten UC-08 and UC-09 unexecuted
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs:104-113, 143-151, 211-235, 332-360`
- **Detail:** Reproduced **FAIL 2/1** at UC-03 (`timed out waiting for select MA-A-0003`), matching base `f40a5102` (where the updated driver also fails 2/1 and the original failed 1/2 at UC-01 and UC-03). Root cause: the driver only calls `seedTutorialOpeningNone(cdp)` and never dismisses `#intro-screen` (`intro-opening.mjs`) or `#start-menu` (`start-menu.mjs`). Because it halts at UC-03, the rewritten UC-08 (exclusive toggles) and UC-09 (`Tab` stepping) have not been executed — and UC-08 also clicks `#cand-crop-toggle` without first opening `#overlays-panel`. Equivalent live behaviour is covered by `drive-wave2.mjs` (W1), `stage1-polish`, `candidate-cycling.test.mjs`, and `wave2-stand-inspection.test.mjs` (K1), so this is acceptable base parity for Wave 2, but should be repaired in a test-maintenance pass.

### F-06 — Minor (Scalability Risk): All-racks payload budget untested near the 3,000-tree cap
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:733-738` (consumers: `main.js` `buildMapFrame`, `api.js:613` `fetchMultiStandCFence`)
- **Detail:** Custom woodlands with 3+ racks now request all racks in one C-FENCE lane read under the unscaled 512 KiB soft target (`MultiViewBudget.ForCustomLaneFiltered`, with lossless column tables and a 4 MiB HTTP 503 hard ceiling). Only a 4-rack (~260-tree) custom woodland was browser-tested; dense many-rack custom woodlands approaching `LivingTreeSafetyCap = 3000` were not verified for JSON payload size, compaction headroom, or frame rate. Also noted: legacy `tests/crown-ui/drive-crown-ui.mjs` still assumes the old 3-rack window (builder O-5).

### F-07 — Nit (Cosmetic / Cleanup): Dead CSS and 1280×720 top-pill overlap
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1399, 1944-1945`; `evidence/screenshots/inspection-after-add-to-fell-plan-1280x720.png`
- **Detail:** `.ov-pop [inert]` and its comment in `multi.css` are now dead code. At `1280x720`, the centred `#crop-inspect-bar` partially overlaps the `Reference R1-11 · 0 draft choices` pill behind it (noted in builder O-6).

---

## 5. Explicit Rulings on Coordinator Questions

- **Ruling (a) — `routing-ledger.jsonl` line 1 account-name path:** **Major (blocking privacy/policy finding, F-01).** Although written by the coordinator prior to builder dispatch (and properly flagged as O-8 by the builder without altering prior lines), the committed handoff file violates the owner's explicit ban on account-name paths in handoff docs. **Proposed fix:** Redact line 1's workspace path to `<worktree>/CCF-Multi-2D-Wave2-StandInspection-20261211` (or `the builder worktree`) by replacing/amending the unmerged handoff commit `f838455a` before integration (and update the coordinator's ledger template so future entries never record raw mount paths).
- **Ruling (b) — Opening Stand Inspection does not auto-zoom:** **Acceptable for Wave 2 (Minor product-alignment note, F-04; not a blocker by itself).** Commit `d0738385` deliberately changed Stand Inspection to a fade-only state that never moves the camera on open/close, and `tests/view25d-slice/test-instand-inspection.mjs:238` explicitly locks that contract. Keeping that established contract while wiring `+`/`-`/wheel zoom into the inspection camera and writing honest tutorial copy (`"Press + to zoom in on it"`) was the safe, non-destructive call. If the owner now wants `I` / Middle-click to auto-zoom onto the Crop Tree (reversing `d0738385`), that should be explicitly confirmed and implemented as a targeted renderer + test follow-up.
- **Ruling (c) — Two `"location-blind"` comments remaining in `src/Ui/MultiApi.Habitat.cs:6` and `:115`:** **Acceptable (no finding; compliant with fence).** `src/Ui/MultiApi*.cs` was explicitly forbidden in the builder's write fence, and zero stale `"location-blind"` comments remain anywhere under `src/Ui/multi/` (Core's remaining comments in `Marteloscope.cs` and `MultiAreaContinuation.Commands.Habitat.cs` accurately refer only to Habitat candidates). Queue the two `MultiApi.Habitat.cs` comments for the next server-side pass.

---

## 6. Verdict

The Wave 2 functional implementation (`3fa6e564`) is clean, well-scoped, strictly within the file fence, and verified across builds, module graph, 16 passing Node suites, `run-intro-race.mjs` (15/15), and browser evidence. However, candidate HEAD (`f838455a`) cannot be integrated as-is while **F-01** (the unredacted account-name mount path in `routing-ledger.jsonl:1`) remains committed on the branch; resolving **F-01** (and ideally bundling the quick fixes for **F-02** and **F-03** in the single bounded repair round) will clear the candidate for integration.

INTEGRATION DECISION: NEEDS CHANGES
