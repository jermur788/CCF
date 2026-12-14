# Multi 2D playtest fixes — independent review handoff

Independent cross-family review of the remotely published feature commit `9165bf6bf922f7e53d66477a5b4e870eb83ca613` on `fix/multi-2d-playtest-camera-rack1-recovery-20261214` against dispatch base `f14993fea328c8273a3661e77ee08e52f12b8c66` (live `origin/integration/2d-sim` tip at setup).

## Integration Decision

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 / G3 (independent cross-family implementation, unit, and Chromium rendered review of six Multi 2D playtest fixes: tutorial camera reset, lens/overlay camera decoupling and Overhead T framing, Rack 1 early Crop Tree restriction, Stand Inspection Crop candidate rings, Step 10 copy and existing Crop Tree handling, and post-inspection C race plus Outcome unconfirmed recovery)
Reviewed branch: fix/multi-2d-playtest-camera-rack1-recovery-20261214
Reviewed HEAD: 9165bf6bf922f7e53d66477a5b4e870eb83ca613
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Requirement 1 verified: tutorial starts and restarts (including Woodland Builder -> Scenario 1 Replay and resuming the same lesson in an open woodland) reset camera position, target, tilt (polarAngleDeg 40), and zoom (1.0) to the default centred 2.5D whole-stand overview via resetStandView()/resetView(), cancel active OrbitControls gestures and single-rack mode, and clear Stand Inspection state.
- Requirement 2 verified: all lens switches (Woodland, Regeneration, Habitat, Harvesting) and overlay toggles (Show Crop Candidates, Show Habitat Candidates, Light Guide and available ground overlays) preserve the exact camera tuple (position, target, azimuthAngleDeg, polarAngleDeg, zoom, overhead) across main.js, store.js, modes/interactive.js, adapter.js, and turntable.js. Deliberate camera controls (drag, wheel, WASD/arrows, N/S/E/W, bare R camera reset, intentional Stand Inspection entry/exit, and Overhead T) retain movement; T from close-in zoom (>2x) cleanly fits the whole stand straight above (zoom 1.0, polarAngleDeg < 1, whole-stand target). Shift+R retains Work Plan toggle.
- Requirement 3 verified: early Stage 1 Crop Tree step (crop) instructs and requires a newly marked Crop Tree in Rack 1 (cropTreeCountIncreased with rack 1, captureThenRack 1, plus main.js guard rejecting Rack 2 marking on step crop), leaving Rack 2 untouched for Extend Treatment in Step D (independently verified 14/14 at 1280x720).
- Requirement 4 verified: inside Stand Inspection (turntable.js and adapter.js), Show Crop Candidates toggles crisp solid gold candidate rings (matching STAND_INSPECTION_RING_LEGEND potentialCrop colour and legend entry) on surrounding eligible stems immediately on/off in place without moving the inspection camera.
- Requirement 5 verified: Step 10 (Try the Fast Rhythm on One Tree, rack1-first-release) drops the leftover "In Overlays, turn on Show Crop Candidates" sentence, focuses directly on Tab within Rack 1 -> Right-click/C -> 1-5 -> Spacebar -> Approve and Execute, routes right-click inside Stand Inspection to the shared Crop mark handler, and handles both unmarked and already-retained Crop Trees without redundant unmark toggling.
- Requirement 6 verified: onCropRequest invalidates stale in-flight rack and competition reads before sending the fenced Crop mark command and refreshes competition afterwards, confirming immediate C after exiting Stand Inspection cleanly; rereadFromControls clears stale competition state, executes an authoritative stand re-read, clears the blocking "Outcome unconfirmed — re-read current state" lock and banner, refreshes the right-hand tree and competitor panel, and restores interactive controls (1-5, Spacebar, Approve, Execute) in place without browser reload.
- All mandatory gates reproduced independently: Release build on pinned .NET SDK 8.0.133 (0 warnings, 0 errors), default-heap module graph (46 reachable modules, acyclic, 1 module script tag), wave2-stand-inspection (21/21), time-safety-shortcuts (52/52), tutorial-s1-50yr (22/22 assertion groups), tutorial-planting (52/52), tutorial-ch3 (19/19 assertion groups), tutorial-stage1-ladder (8/8), stage1-playtest-polish (11/11), view25d-slice SKIP_DRIVE=1 (30/30 suites), playtest-camera-rack1-recovery units (3/3), Chromium 1920x1080 (13/13), Chromium 1280x720 (13/13), and Step D Extend Treatment walkthrough at 1280x720 (14/14), with zero console/page errors, zero page-wide horizontal scroll, and clean server shutdown across all browser profiles.
- Strict 17-file fence, git diff --check, privacy/host-path audit, rack terminology check, protected refs (origin/main untouched), reserved ports (:33767, :43649, :46593), and pinned .p0ref/SitkaLab.Core.dll SHA-256 (9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3) all verified clean.
Required fixes / remaining gates:
- None blocking integration. Stop before merging to integration/2d-sim or main per owner dispatch; integration remains a separate authorised step.
- Note independent origin/integration/2d-sim advancement to 7c3e9c6ba4577b96613763681d05ed12b095df43 (zero overlapping paths with this feature) and non-blocking caveats C1-C4 below.
Integration target: origin/integration/2d-sim (dispatched base f14993fea328c8273a3661e77ee08e52f12b8c66; live tip 7c3e9c6ba4577b96613763681d05ed12b095df43 with zero path overlap; not merged here)
Integrated HEAD: <not integrated>
Post-integration verification:
- Not run (read-only pre-integration review; stop before merge).
```

## Pinned Refs and Integrity Checks

| Ref / Artifact | Verified Value | Status |
| --- | --- | --- |
| Feature base (`origin/integration/2d-sim` at setup) | `f14993fea328c8273a3661e77ee08e52f12b8c66` | Exact match; feature lineage preserved |
| Live `origin/integration/2d-sim` (advanced independently) | `7c3e9c6ba4577b96613763681d05ed12b095df43` | Reported separately; 2 Tree Inspector portrait commits (`75dcc399`, `7c3e9c6b`), 7 changed paths, 0 path overlap with this feature's 17 paths |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` | Exact match; untouched |
| Locked project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` | Verified present |
| Reviewed feature HEAD (`origin/fix/multi-2d-playtest-camera-rack1-recovery-20261214`) | `9165bf6bf922f7e53d66477a5b4e870eb83ca613` | Exact match; single commit over base |
| Review branch (docs-only) | `review/multi-2d-playtest-camera-rack1-recovery-20261214` | Cut at exact feature HEAD `9165bf6b`; docs-only commit |
| Pinned `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Verified before and after runs; copied read-only into external disposable folder, never rebuilt |
| Strict builder file fence | 17 files changed, 0 files outside writable paths, 0 edits to `geometry.js`, `surround.js`, `src/Core/**`, `tests/Core.Tests/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, or `.p0ref` | PASS (`git diff --check` clean) |
| Privacy & terminology audit | 0 personal names, 0 host usernames/paths in diff or commit message; player-facing copy uses racks / extraction racks | PASS |
| Reserved ports (`:33767`, `:43649`, `:46593`) & processes | Untouched; 0 lingering `sitkap1-ui` processes | PASS |

## Independent Verification Results

Reproduced in the isolated T3 review worktree from `Tools/MultiRackSitkaP1Lab` with pinned `.NET SDK 8.0.133` (via `global.json`), native Linux `node v26.15.0` (`NODE_OPTIONS=--no-warnings`), and `Chromium 156.0.8078.79` (`CCF_ANGLE=gl`), using a read-only external disposable copy of `.p0ref/SitkaLab.Core.dll`.

| Gate | Command | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$P0_REFERENCE"` | PASS — 0 warnings, 0 errors |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` (default Node heap, no `--max-old-space-size`) | PASS — 46 reachable modules, acyclic, 1 module `<script>` tag |
| Wave 2 Stand Inspection | `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | PASS — 21 passed, 0 failed |
| Time and shortcuts | `NODE_OPTIONS=--no-warnings node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | PASS — 52 passed, 0 failed |
| Scenario 1 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-s1-50yr/stages.test.mjs` | PASS — 22 assertion groups passed, 0 failed |
| Planting & shared tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-planting/chapter2.test.mjs` | PASS — 52 assertions passed, 0 failed |
| Chapter 3 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-ch3/chapter3.test.mjs` | PASS — 19 assertion groups passed, 0 failed |
| Stage 1 ladder units | `NODE_OPTIONS=--no-warnings node --test tests/tutorial-stage1-ladder/ladder.test.mjs` | PASS — 8 passed, 0 failed |
| Stage 1 copy & controls | `NODE_OPTIONS=--no-warnings node tests/stage1-playtest-polish/stage1-polish.test.mjs` | PASS — 11 passed, 0 failed |
| 2.5D slice (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh "$EVIDENCE/view25d-slice"` | PASS — 30 suites passed, 0 failed |
| Playtest regression units | `NODE_OPTIONS=--no-warnings node --test tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs` | PASS — 3 passed, 0 failed |
| Chromium `1920×1080` | `CCF_ANGLE=gl NODE_OPTIONS=--no-warnings node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs "$EVIDENCE/browser" 1920x1080` | PASS — 13 passed, 0 failed; 0 page/console errors; 0 horizontal overflow; clean SIGINT shutdown |
| Chromium `1280×720` | `CCF_ANGLE=gl NODE_OPTIONS=--no-warnings node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs "$EVIDENCE/browser" 1280x720` | PASS — 13 passed, 0 failed; 0 page/console errors; 0 horizontal overflow; clean SIGINT shutdown |
| Step D Extend Treatment (`1280×720`) | `CCF_ANGLE=gl NODE_OPTIONS=--no-warnings node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs "$EVIDENCE/ladder" 1280x720` | PASS — 14 passed, 0 failed; 0 page/console errors; 0 horizontal overflow; clean SIGINT shutdown |

Explicitly skipped per owner dispatch: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, and Unity.

## Visual Screenshot Inspection

Independently captured and visually inspected native-resolution PNGs at both `1920×1080` and `1280×720` (raw files retained externally, paths reported in thread only):

- `overhead-fit`: straight-down whole-stand framing showing both racks, central extraction rack, hedgerows, and 0 m–40 m markers cleanly centred at `zoom: 1` with zero clipping.
- `scenario-1-restart`: default centred 2.5D angled overview (`polarAngleDeg: 40`, `zoom: 1`) cleanly restored after panning/orbiting/inspecting in Woodland Builder and replaying Scenario 1.
- `crop-rings-on` vs `crop-rings-off`: identical Stand Inspection camera pose; crisp solid gold Crop candidate rings and the matching gold `Crop candidate` ring legend item toggle visibly on and cleanly off.
- `outcome-unconfirmed` vs `outcome-recovered`: blocking `Outcome unconfirmed — re-read current state` banner and **Re-read current state** button are unobstructed at both viewports; Step 10 card omits the removed `"In Overlays, turn on Show Crop Candidates"` sentence; after clicking **Re-read current state** (zero page reload), the lock banner clears, Rack 1 Tree 49 shows `Retained Crop Tree (C)` with `1–5` map badges, and the right-hand competitor panel and controls are restored in place.

## Caveats and Non-Blocking Assessments

- **C1 — Historical spontaneous failure disclosure:** Consistent with the builder's disclosure, the historical spontaneous confirmation loss after exiting Stand Inspection did not recur spontaneously on a clean run. Browser qualification deliberately held an older `/competition` reply in flight during immediate `C` after `Escape` and deliberately dropped one real `/crop/mark` response body to exercise the blocking banner and **Re-read current state** recovery path end-to-end.
- **C2 — Pre-existing supplementary suite failures (non-regression):** Independently reproduced both supplementary suites mentioned in `BUILD-HANDOFF.md` and verified their base-commit origins on `f14993fea328c8273a3661e77ee08e52f12b8c66`:
  - `tests/candidate-cycling/candidate-cycling.test.mjs`: 74 passed, 2 failed (`j6` and `j7`, obsolete cross-rack loading assertions predating this branch because `f14993fe` already imported rack-locked `stepThrough`).
  - `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`: passed assertion group 1 and stopped at pre-existing assertion `Strong: solid and bold` (identical styling on base `f14993fe`).
- **C3 — Independent `origin/integration/2d-sim` advancement:** `origin/integration/2d-sim` moved independently from `f14993fe` to `7c3e9c6b` via two Tree Inspector portrait commits (`75dcc399`, `7c3e9c6b`) touching 7 disjoint files (`multi.css`, `tree-illustrations.js`, `tree-portrait.js`, portrait tests, and portrait handoff docs). Zero file overlap with this feature; exact-head review lineage was maintained.
- **C4 — Candidate overlay persistence across Replay (minor observation):** On `Woodland Builder -> Replay Scenario 1`, the camera resets cleanly to the default centred overview as required, while an active Crop Candidate overlay toggled ON in Woodland Builder stays visible across Replay until toggled off. Non-blocking.

## Review Provenance and Corroboration Disclosure

- **Role:** Independent cross-family reviewer (`antigravity/gemini-4-neon`, requested `high`).
- **Distinct T3 Thread ID:** `thread:delegated-task:command%3Amcp%3A3d03828c-05e0-48c5-9c5e-e821e9ad5c9b%3Adelegate-task%3A0d0c446e-ef52-4171-b41b-d26dbad27420` (distinct from transport `944b60af-1ded-453e-8060-6acefd3d0e77`, coordinator `thread:delegated-task:command%3Amcp%3A83cf2901-dfe6-437c-a173-43c26633e0cb%3Adelegate-task%3Aad66c650-db93-4ff7-878f-3684a9fceb63`, and builder `thread:delegated-task:command%3Amcp%3A3d03828c-05e0-48c5-9c5e-e821e9ad5c9b%3Adelegate-task%3Acf0743e8-2e1c-488b-af7c-9d663c753e41`).
- **Requested / Selected / Resolved / Executed:**
  - **Requested:** `antigravity/gemini-4-neon`, effort `high` (owner packet thread `944b60af-1ded-453e-8060-6acefd3d0e77` position 0).
  - **Selected:** `antigravity/gemini-4-neon`, `thought_level: "high"` (coordinator `delegate_task` call at activity position 20).
  - **Resolved:** `antigravity/gemini-4-neon`, accepted option `thought_level: "high"` (coordinator delegate receipt at activity position 20; T3 reviewer thread `providerInstanceId: "antigravity"`, `model: "gemini-4-neon"`; Antigravity UI setting `Gemini 4 Neon (High)`).
  - **Executed:** model `antigravity/gemini-4-neon` (corroborated by Antigravity runtime metadata and active T3 reviewer thread `recentRuns[0]` `providerInstanceId`/`model`; T3 `executedModel` is omitted while the run is active); **executed effort:** explicitly unreported by T3 `recentRuns` (configured `thought_level: "high"` and harness UI setting `Gemini 4 Neon (High)`, while the runtime system instruction reported `EFFORT LEVEL: 0.50`, so executed `high` effort is not independently corroborated).
