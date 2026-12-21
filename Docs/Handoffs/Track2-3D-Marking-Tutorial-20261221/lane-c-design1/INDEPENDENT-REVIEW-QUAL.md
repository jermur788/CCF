# Independent Native Qualification Review — Track 2 Lane C Design 1 (Field Frame & Crop Tree Field Notes)

- **Date:** 2026-12-21
- **Reviewer route:** `antigravity/gemini-4-neon/medium` (fresh cross-family read-only qualification review, standard speed)
- **Reviewed candidate commit:** `b03d3aada38869844a57e7ae06d529b5e2a0b8d0` (inspected read-only in detached qualification checkout `unity-b03d3aad`)
- **Approved base:** `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`
- **Prior delta-reviewed commit:** `dd2eae2153f46851b88ec16ae9a4ec1e6c3ff233` (prior review `d24cd2472f02f264b75b7f5a6025d7f1647ccad5` closed **B-2** and **B-3**; only native qualification gate **B-1** remained open)
- **Review branch:** `review/unity-track2-lane-c-marking-ui-design1-20261221` (parent `d24cd2472f02f264b75b7f5a6025d7f1647ccad5`)
- **Evidence inspected directly:** `design1-b03d3aad/REPORT.md`, `shade720/*.png` (all 21 captures), `shade720/Player.log`, `shade720/bridge.jsonl`, `shade720/final-draft.json`, `shade720/input.jsonl`, `shade720/frames.csv`, `shade720/console.txt`, `shadow720/Player.log`, `contrast.json`, `contrast.py`, `contrast.log`, `summarise.py`, `observations.txt`, `progress.txt`, `evidence.sha256`, `import.status`, `import-vscode.diff`, `import-warnings.txt`, `import-datastore.txt`, `export.status`, `export.diff`, `export-warnings.txt`, `changed-scripts.txt`, `routing-ledger.jsonl`
- **Visual reference inspected read-only:** Concept 3 Field Frame & Map A Original renders (`renders/rack-map/A-720-shade-ready.png`, `renders/crop-lesson/720-shade-{1-guide,2-how,3-marked}.png`)
- **Previously verified offline gates (not repeated here):** Offline Roslyn compile, NUnit `25/25`, unit/mock `91/91`, calculated palette `14/14`, B-2 lesson `6/6`, reference bundle `239/239`.

> **Executive Summary:** Native Linux import (`rc=0`) and StandaloneLinux64 development export (`rc=0`) succeeded under Unity `6000.6.0f1` / URP `17.6.0` with **zero C# errors and zero warnings on all 13 changed scripts**, and the first shaded `1280x720` mock run produced a clean `Player.log` (zero exceptions, zero GPU readback failures) and strong visual conformance to Concept 3 Field Frame + Map A. However, the qualification runner properly **stopped on a confirmed product defect (`Q-B1`)**: Field Notes `RackPage.Correct` duplicates the Fell status wording (`"Rack 1 · Tree 68 is marked Marked to Fell..."`), verified directly in both `shade720/fell.png` (`X`) and `shade720/left-fell.png` (left-click) and traced to `RackStand.cs:264` + `RackWalkHud.cs:222`. Because the run stopped early, **B-1 remains OPEN (`Q-B2`)** with Unity EditMode tests, `1920x1080`, dedicated Sun lighting, `Complete` top-band fit, physical look/movement, observe/intro, empty walk unlock, buffer/protected-Crop refusals, four named Sitka forms, mixed species/stumps, `Esc`->`Return to Management`/window-close exits, real-bridge run, and 20-gesture engine timing all still unverified.

---

## 1. Candidate Provenance & Git Delta Audit

| Check | Status | Direct Verification |
|---|---|---|
| Exact candidate HEAD | PASS | Detached qualification checkout `unity-b03d3aad` verified at `b03d3aada38869844a57e7ae06d529b5e2a0b8d0`. |
| `ef96a2c7..b03d3aad` scope | PASS | `21 files changed, 1625 insertions(+), 308 deletions(-)`, strictly within `Assets/ForestPrototype/**` and `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/`. |
| `dd2eae21..b03d3aad` delta | PASS | `1 file changed, 4 insertions(+)` — `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/routing-ledger.jsonl` only. Zero C#, USS, or asset changes since prior delta review `d24cd247`. |
| Evidence integrity (`evidence.sha256`) | PASS | `9/9` checksummed artifacts (`shade720/{fell,left-fell}.png`, `bridge.jsonl`, `Player.log`, `input.jsonl`, `frames.csv`, `import.log`, `export.log`, `contrast.json`) verified `OK`. |
| Unity import (`editor.sh import`) | PASS (with non-blocking diagnostics) | Exit `0`, 0 C# errors, 272 distinct project warning lines (269 `CS0618`, 1 `CS0108`, 1 `CS0219`, 1 `CS0414`), **0 warnings in any of the 13 changed scripts** (`changed-scripts.txt`). Pre-existing 276 LOD naming messages and one internal Unity Data Store block-free error (`uds_evict_stale_entries`, `size delta was 44` in `import-datastore.txt`) during colour-space refresh did not block import. |
| Unity Linux export (`editor.sh export`) | PASS | Exit `0`, 206 distinct player C# warning lines (all present in `import-warnings.txt`), **0 warnings in changed scripts**. |
| Qualification checkout dirty tree (`export.status`) | INFO (do not commit) | Unity batch import/export modified 5 tracked files in the detached checkout only: `.vscode/settings.json` (solution name `unity-b03d3aad.slnx` and trailing comma), `Assets/Settings/DefaultVolumeProfile.asset`, `Assets/Settings/PC_RPAsset.asset`, `Assets/Settings/UniversalRenderPipelineGlobalSettings.asset`, and `ProjectSettings/GraphicsSettings.asset` (`export.diff`). Must never be committed to the feature branch. |

---

## 2. Full Native Gate Grading Matrix (`B-1`)

| Native Gate Area | Status | Direct Evidence & Observations |
|---|---|---|
| **Unity `6000.6.0f1` / URP `17.6.0` Import & Linux Player Export** | **PASS** | `progress.txt`, `import-warnings.txt` (272 lines, 0 on changed scripts), `export-warnings.txt` (206 lines, 0 on changed scripts), `export.diff`. |
| **Unity EditMode Tests (`RackHudTests;RackSessionTests`)** | **NOT TESTED (BLOCKING)** | Not executed in Unity Test Runner during this run; no Unity EditMode XML result present. |
| **`Player.log` Exceptions & GPU Readback** | **PASS (shaded 720p only)** | `shade720/Player.log` (348 lines): **0 exceptions**, **0 `RackPaintMarks.Warm` GPU readback errors**, Vulkan 1.1.0 on Intel UHD Graphics 630 (Mesa 26.3.2), `CCF_WALK_THE_STAND_STARTED spruce=246 edge=0`, 5 `CCF_BRIDGE_RENEWED` heartbeats, clean shutdown + PSO cache save. Expected virtual-display diagnostics only (FMOD emulated audio, XWAYLAND0 DPI lookup, minimal ICU segmentation, stripped optional DoF/Panini URP passes). Earlier `shadow720/Player.log` on locked `:0` terminated prior to window mapping and HTTP traffic. |
| **Sun / Shadow `1080p` & `720p` Layout & Visual Match vs Concept 3 Field Frame Map A** | **PARTIAL / FAIL (`Q-B1`, `Q-B2`)** | Shaded `1280x720` (`shade720/*.png`) closely matches Concept 3 Field Frame + Map A Original (`A-720-shade-ready.png`, `720-shade-{1-guide,2-how,3-marked}.png`): warm top/bottom bands, centered reticle + mark badge, forest-green Field Notes with serif title and vector diagrams, right-side north-up rack map (`~188x529 px`), no clipping observed in captured states. **Fails wording check (`Q-B1`)** in `fell.png` / `left-fell.png`. **Untested:** `1920x1080` (Sun & Shadow), dedicated Sun fixture (`720p` & `1080p`), and `Complete` top-band fit (**NB-1**). See also `Q-NB1` (collapsed multi-space separators in UI Toolkit labels). |
| **Rendered Contrast (`>= 4.5:1`)** | **PASS (limited shaded 720p sample)** | Independently verified `contrast.json`: **118/118** sampled text regions across 7 PNGs (`recognise`, `why`, `recapture`, `check`, `protected`, `fell`, `left-fell`) passed `>= 4.5:1` (`0` failures; min `8.631:1` on `why.png`/`explanation` and `check.png`/`result`, max `16.990:1` on `recognise.png`/`rack`). Sampling uses modal local background vs 5th-most-contrasting pixel (`contrast.py`). **Untested:** Sun lighting and `1920x1080` captures. |
| **Objectives, Draft Tally & Hints** | **PARTIAL** | Verified in `recognise.png`, `wrong.png`, `check.png`, `fell.png`, `credit-zero.png`: net progress (`0/1`, `0/1`, `0/2` updating on live `H`/`C`/`X` and clearing on right-click/`U`/`BackSpace`) stays distinct from `DRAFT WORK PLAN` initial counts (`Crop 1 Habitat 1 Fell 1` -> updates accurately). Bottom-left aimed metadata (`Sitka spruce`, `Rack 1 · Tree 68 · Minor sweep · Class B · Subdominant`, `DBH 19.0 cm · Height 14.0 m`) and bottom-right hints (`Left spray ...`, `Tab Free cursor` / `Tab Resume look`, `E Inspect`, `Esc Menu`) update dynamically. **Untested:** `Complete` state top-band fit and `No tree in reach` state. |
| **Field Notes (`Recognise` / `Why` / `Mark` / `Correct` / `Check`), Recovery, Priority & Existing Marks** | **FAIL (`Q-B1`) / PARTIAL** | Verified live: `recognise.png` -> `why.png` -> `guide.png` -> `fold.png` -> `mark-free.png` (gold `Show me how` highlight + `Rack 1 · Tree 68` cue) -> `wrong.png` (Habitat recovery) -> `clear.png` -> `check.png` (`3 of 3`) -> `retry.png` (returns to `1 of 3` leaving Tree 68's blue ring intact). `E` inspection (`inspect.png`) cleanly displaces Field Notes and suppresses `right`/`x` gestures (`0` proposals during inspect). `Esc` (`pause.png`, `controls.png`, `afteresc.png`) hides HUD and restores inspection on close. **FAIL (`Q-B1`):** `PendingFell` displays `"is marked Marked to Fell"`. **Untested:** live walk entry while aiming directly at a pre-existing marked stem (`MA-A-0099`/`0122`/`0093`). |
| **All Bark Paints & Heights** | **PARTIAL** | Visually confirmed all three bark mark types on `MA-A-0068`: blue ring (`check.png`), white triangles (`wrong.png`, `protected.png`), and orange diagonal slashes (`fell.png`, `left-fell.png`), plus clean removal (`clear.png`, `credit-zero.png`, `unmarked.png`). Visually, white triangles sit noticeably lower on the stem than the blue ring and orange slashes, consistent with ~1.5 m vs ~2 m intent, **but physical mark heights were not quantitatively measured**. |
| **Rack Map Scale, Legend, Counts, Cone & Browsing Isolation** | **PASS (2-rack Scenario 1)** | Verified in `recognise.png`, `rack2.png`, `rack1.png`, `check.png`, `fell.png`: north-up single rack, `N` indicator, `5 m` scale bar, existing marks plotted (`MA-A-0099` Crop, `MA-A-0122` Habitat, `MA-A-0093` Fell on Rack 1; `MA-B-0011` Crop on Rack 2), per-rack legend counts update accurately. Clicking `>` to `Rack 2 of 2` (`rack2.png`) removes the player cone, switches footer from `You` to `In Rack 1`, displays Rack 2's mark (`Crop 1, Habitat 0, Fell 0`), leaves top bar `Rack 1` / draft tally unchanged, and keeps physical aim on `Rack 1 · Tree 68` (`H` while browsing Rack 2 still targeted `MA-A-0068`, `bridge.jsonl` line 7). Clicking `<` restores `Rack 1 of 2` and the player cone (`rack1.png`). |
| **Physical `Tab` Unlock, Mouse Look, UI Clicks & Recapture** | **PARTIAL** | XTest synthetic input on virtual KWin/XWayland `:87` verified: `Tab` unlocks cursor (`Tab Resume look`, gold `"Press Tab to look and mark again."`), UI clicks (`Why`, `>`, `Show tree guide`, `Hide`/`Show`, `Show me how`, `C Crop`, `<`, `Try again`, `Controls`) sent **0 unintended tree proposals** (`bridge.jsonl`), and both woodland-click recapture (`recapture.png`) and `Tab` recapture (`rack1.png` -> `c`) re-centred the cursor at `(640, 360)` without spraying. **Untested:** physical keyboard/mouse operator, mouse-look camera rotation while locked vs paused during `Tab`, WASD movement, and post-exit cursor state. |
| **Observe-Only & Intro Modes** | **NOT TESTED (BLOCKING)** | Neither `--observe-only`, `--ccf-walk-kind=intro`, nor server `observeOnly` / `approved` modes were launched in the native Player. |
| **Protected & Buffer Refusals** | **PARTIAL** | `HabitatTreeRetained` refusal verified live (`protected.png`, `bridge.jsonl` line 8): toast `"Habitat Trees are protected. Clear the white triangle first."`, white triangles and draft preserved. **Untested:** `CropTreeRetained` refusal, buffer-tree refusal, standing-dead, unknown-species, and `< 0.8 m` short-stem guards. |
| **Empty / Cancelled Post-Lock Walk Unlock** | **NOT TESTED (BLOCKING)** | Not exercised against the native Player. |
| **Four Named Sitka Forms Stability** | **NOT TESTED (BLOCKING)** | `shade720/Player.log` confirms `CCF_RACK_SITKA_FORMS CropInterior=101 CropInteriorB=131 Forked=3 ForkedB=3 Wolf=8`, but `R1-99` (straight), `R1-93` & `R1-122` (Wolf), and `R2-13` (Forked) were **not** visually inspected or walked through mark/clear. |
| **Mixed Species & Six Stump Variants (`CCF_BRIDGE_STUMPS`)** | **NOT TESTED (BLOCKING)** | `shade720/Player.log` shows `CCF_RACK_BROADLEAF_FORMS` empty (pure Sitka Scenario 1 v2 fixture) and `CCF_BRIDGE_STUMPS` was not run. |
| **`Esc` / `F10` / Window-Close Exit & Draft Preservation** | **PARTIAL** | `F10` exit verified (`bridge.jsonl` line 19: `POST unlock` -> `locked: false`; Player exit `0`; `final-draft.json` retained all 4 initial marks `MA-A-0099`, `MA-A-0122`, `MA-A-0093`, `MA-B-0011`). `Esc` opened Pause and `Controls` and resumed cleanly (`pause.png`, `controls.png`, `afteresc.png`). **Untested:** `Esc` -> `Return to Management` button exit and OS window-close exit. |
| **Performance (Desktop Timing vs Laptop Baselines)** | **NOT QUALIFIED (BLOCKING)** | Independently verified `shade720/frames.csv` (`@recognise` to `F10`): `732` X Present intervals, min `51.198 ms`, median `105.202 ms`, nearest-rank p95 `107.641 ms`, max `150.791 ms`. **Critical limitations:** (1) measures X11 Present delivery on a virtual KWin/XWayland `:87` compositor (~9.5 Hz cadence) including menu pauses, waits, and screenshot captures — **not** Unity engine frame processing time; (2) no dedicated 20-gesture marking benchmark or Sun vs Shadow comparison was run; (3) desktop host (Core i5-8500 / Intel UHD 630) is not comparable to prior laptop baselines (`ec6d41e4`, `ef96a2c7`). |
| **Real Management Bridge Contract 2** | **NOT TESTED (BLOCKING)** | Mock server only (`v2.json` genesis digest `43432de608f893c18e31a5b2d91b4c1a73e03df98db30600105dc2cb6002d192`, 246 stems); no real Management server run. |
| **Windows Combined E2E (`CCFSimulator.exe` + Edge + Unity)** | **DEFERRED BY DESIGN** | Explicitly deferred until all native Linux qualification gates pass and staging is authorised. |

---

## 3. Detailed Findings

### Q-B1 — Field Notes Duplicates the Fell Status Wording (`"is marked Marked to Fell"`)
- **Severity:** BLOCKING (Confirmed Product Defect; runner stopped per owner instruction)
- **Commit reviewed:** `b03d3aada38869844a57e7ae06d529b5e2a0b8d0`
- **Source locations:**
  - `Assets/ForestPrototype/Bridge/RackStand.cs:263-266` (`Label("PendingFell") => "Marked to Fell"`, `Label("ApprovedFell") => "Approved Fell"`)
  - `Assets/ForestPrototype/Bridge/RackWalkHud.cs:222` (`$"{s.LessonTree} is marked {s.LessonMark}. Aim at it and right-click to clear it first."`)
- **Direct evidence:**
  - `shade720/fell.png` (`x 24..318, y 255..300`, `bridge.jsonl` line 15 `PendingFell` via `X`): renders verbatim `"Rack 1 · Tree 68 is marked Marked to Fell. Aim at it and right-click to clear it first."`
  - `shade720/left-fell.png` (`x 24..318, y 255..300`, `bridge.jsonl` line 17 `PendingFell` via left-click with Fell selected): reproduces the exact same duplicated wording.
  - `shade720/bridge.jsonl` lines 16 & 18 confirm `ClearMark` clears the mark after each capture, returning to `unmarked.png`.
- **Exact reproduction:**
  1. Launch the exported Linux development Player in `1280x720` rack mode against the mock (`python3 walk.py reproduce720 1280 rack` on a virtual or live X11 display), wait for `CCF_WALK_THE_STAND_STARTED` and settled `Recognise` HUD while aiming at an unmarked stem (`Rack 1 · Tree 68`).
  2. Press `X` (or select Fell and left-click the trunk).
  3. Observe Field Notes (`2 of 3`, `Mark your Crop Tree`) displaying `"Rack 1 · Tree 68 is marked Marked to Fell. Aim at it and right-click to clear it first."`
- **Required repair:** Format the `RackPage.Correct` sentence without duplicating `"marked"` (e.g., use `"is marked to fell"` for `PendingFell` — or pass a dedicated phrase/status so `Habitat` reads `"is marked Habitat"` and `PendingFell` reads `"is marked to fell"` / `"is marked for felling"`, avoiding `"is marked Marked to Fell"`). Add a unit test in `RackHudTests.cs` asserting the `PendingFell` recovery copy contains no duplicated `"marked"`.

### Q-B2 — Native Qualification Gate (`B-1`) Incomplete Due to Early Stop & Omitted EditMode Run
- **Severity:** BLOCKING
- **Commit reviewed:** `b03d3aada38869844a57e7ae06d529b5e2a0b8d0`
- **Evidence:** `design1-b03d3aad/REPORT.md` ("Outstanding"), `progress.txt`, `shade720/frames.csv`, `shade720/Player.log`.
- **Finding:** Following the stop on `Q-B1`, mandatory native Linux gates remain unexecuted:
  1. Unity `6000.6.0f1` EditMode Test Runner execution of `RackHudTests;RackSessionTests` (`25/25` XML result);
  2. Sun and Shadow captures + contrast sweep at `1920x1080` and Sun fixture at `1280x720`, including `Complete` top-band horizontal fit at `1280x720` (**NB-1**);
  3. Bark paint height verification (~2 m blue ring, ~1.5 m white triangles, ~2 m orange slashes);
  4. Physical/native camera look & WASD movement (locked vs `Tab` paused) and post-exit cursor check;
  5. Repeated-key clear (`C`/`H`/`X`), away-from-tree deselect, and live entry while aiming at pre-existing marked stems;
  6. Observe-only (`--observe-only`) and Intro (`--ccf-walk-kind=intro`) mode runs;
  7. Empty/cancelled post-lock walk unwind & exit;
  8. Buffer-tree, dead-tree, `< 0.8 m` short-stem, and `CropTreeRetained` refusals;
  9. Four named Scenario 1 Sitka forms (`R1-99`, `R1-93`, `R1-122`, `R2-13`) through mark and clear;
  10. Mixed species (`speciesId` broadleaves) and all six stump variants (`CCF_BRIDGE_STUMPS`, zero unexpected fallback);
  11. `Esc` -> `Return to Management` button and window-close exit verification;
  12. Real Management bridge contract-2 run;
  13. Dedicated 20-gesture marking frame-time benchmark (measuring engine frame time rather than virtual-compositor X Present cadence) with a clean baseline comparison on the same hardware class (desktop Core i5-8500 / UHD 630 cannot be compared to prior laptop `ec6d41e4`/`ef96a2c7` runs).
- **Required action:** After repairing `Q-B1`, complete the full native Linux qualification matrix above on the repaired commit and submit for independent re-review before any merge or Windows staging.

### Q-NB1 — UI Toolkit Collapses Consecutive Spaces in Top/Bottom Band Labels
- **Severity:** NON-BLOCKING (Visual Polish)
- **Source locations:** `Assets/ForestPrototype/Bridge/RackWalkHud.cs:128-132,148-153,212`
- **Direct evidence:** Visible in `shade720/recognise.png`, `shade720/check.png`, `shade720/fell.png`:
  - Top bar renders `"Crop Trees 0/1 Habitat Trees 0/1 Competitors 0/2"` and `"DRAFT WORK PLAN Crop 1 Habitat 1 Fell 1"` (multi-space padding collapsed to single spaces).
  - Bottom-right hint bar renders `"Left spray Crop Right clear"` and `"Tab Free cursor E Inspect Esc Menu"` with no visual separators between key/action pairs.
  - Check page renders `"Crop Trees in the draft 2"` instead of spaced alignment.
- **Suggestion:** When touching `RackWalkHud.cs` for `Q-B1`, insert explicit middle-dot separators (`·`) or separate child labels in the top/bottom bands so adjacent counters and key hints scan cleanly at both `720p` and `1080p`.

### Q-NB2 — Qualification Environment Diagnostics & Deferred Scope (Recorded for Transparency)
- **Severity:** INFORMATIONAL (Non-Blocking)
- **Notes:**
  - `import-datastore.txt` records a single Unity internal `uds_evict_stale_entries` block-free error (`size delta was 44`) during initial colour-space refresh; import still exited `0` and exported cleanly.
  - `export.status` confirms Unity batch import/export dirtied 5 tracked settings files in the detached qualification checkout; keep those out of any feature commit.
  - Windows combined E2E (`CCFSimulator.exe` + Edge + Unity) remains **DEFERRED BY DESIGN** until Linux native qualification passes and staging is authorised.

---

INTEGRATION DECISION: NEEDS CHANGES
