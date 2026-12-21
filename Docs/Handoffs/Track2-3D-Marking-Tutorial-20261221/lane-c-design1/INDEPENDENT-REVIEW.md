# Independent Review — Track 2 Lane C Design 1 (Field Frame & Crop Tree Field Notes)

## Current Delta Re-Review (Repair Pass 1)

- **Date:** 2026-12-21
- **Reviewer route:** `antigravity/gemini-4-neon/medium` (fresh separate read-only delta review thread, standard speed)
- **Reviewed candidate branch / HEAD:** `origin/feat/unity-track2-lane-c-marking-ui-design1-20261221` @ `dd2eae2153f46851b88ec16ae9a4ec1e6c3ff233` (repaired code tip `8b939a36fc3610469bbc0b19adb29bd6100b7665`)
- **Reviewed delta:** `5f3203723a3322b52c1d9d712f750891f1a5ab82..dd2eae2153f46851b88ec16ae9a4ec1e6c3ff233` (3 commits: `b30b4129`, `8b939a36`, `dd2eae21`)
- **Approved base:** `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`
- **Prior review report commit preserved below:** `dd23b9c29d8f00fb19163cb5b37c6ac7143a3d87`
- **Review branch:** `review/unity-track2-lane-c-marking-ui-design1-20261221`
- **Live coordination checked:** `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` (`Docs/Project/coordination/active-tasks.md`)
- **Fable Design 1 reference bundle:** `MANIFEST.sha256` re-verified `239/239` `OK`
- **Desktop repair evidence inspected & independently re-run:** `Downloads/CCF-LaneC-20261221/repair-01/` (`before.txt`, `lesson.txt`, `verification.txt`, `audit.txt`, `reproduce.sh`, `verify.sh`, `audit.py`, `RunEditorTests.cs`)

INTEGRATION DECISION: NEEDS CHANGES

> **Summary:** Both code/test blockers from the first review (**B-2** pre-existing Management marks hijacking the lesson on aim, and **B-3** missing committed tests) are **cleanly closed and independently verified** with zero regressions introduced in the delta. **NB-4** (`MR-N4` inspection choice) is also documented in `IMPLEMENTATION.md`. However, **B-1 remains OPEN and BLOCKING**: none of the mandatory native Unity `6000.6.0f1` / URP `17.6.0`, Linux Player, rendered screenshot (`1920x1080` and `1280x720`, sun & shadow), `Player.log`, or frame-time gates have been executed. Offline Roslyn/Mono verification cannot substitute for native visual and runtime acceptance.

---

### Delta Verification Matrix (`5f320372..dd2eae21`)

| Check | Status | Independent Verification Notes |
|---|---|---|
| Clean checkout, HEAD & remote match | PASS | Detached `dd2eae2153f46851b88ec16ae9a4ec1e6c3ff233` matched `origin/feat/unity-track2-lane-c-marking-ui-design1-20261221`. Review branch local & remote matched `dd23b9c29d8f00fb19163cb5b37c6ac7143a3d87`. |
| Diff hygiene (`git diff --check`) | PASS | 0 whitespace/conflict errors across both `5f320372..dd2eae21` and `ef96a2c7..dd2eae21`. |
| File fence & `.meta` GUIDs | PASS | Delta touches 8 files (`RackHudState.cs`, `RackSession.cs`, `RackStand.cs`, `RackHudTests.cs` + `.meta`, `RackSessionTests.cs` + `.meta`, `IMPLEMENTATION.md`); total branch diff is 20 files strictly within `Assets/ForestPrototype/**` and the designated handoff. All 5 new `.meta` GUIDs are unique and paired (`8dfd10ca50c64d3c82e6e381bfc8285d`, `17ff9120869a45f09005b6e50cc33526` added in delta). No packages, scenes, prefabs, `ForestPlayer.cs`, Tools, saves, or ProjectSettings touched. |
| Privacy, trailers & terminology | PASS | Independently verified via `audit.py` + `git log`: 0 privacy matches across diff, commit metadata, and repair evidence; neutral author/committer (`CCF Builder <builder@ccf.invalid>`) and `Executed-By: codex/gpt-6.3-astra/high` on all 3 delta commits; racks terminology consistent. |
| Offline Roslyn compile (`verify.sh`) | PASS | Independently reproduced at `dd2eae21`: 0 errors; identical sorted warning lists vs `ef96a2c7` (`Assembly-CSharp`: 266 distinct warnings; `Assembly-CSharp-Editor`: 6 distinct warnings, including the two new test files). |
| Committed NUnit tests under Mono (`RunEditorTests.cs`) | PASS (offline only) | Independently reproduced: 25/25 discovered and passed, 0 failed, 0 skipped across `RackHudTests` and `RackSessionTests`. Unity Test Runner EditMode discovery/execution remains pending (**B-1**). |
| Offline unit + loopback checks (`Checks.cs`, `mock.py`) | PASS | Independently reproduced: 91/91 passed on ephemeral loopback port (ports 33767/43649/46593 untouched). |
| B-2 before/after repro (`reproduce.sh`) | PASS | Independently reproduced: all 6 Flow A cases (`CropTree`/`HabitatTree`/`PendingFell` × `retry=False/True`) failed on `5f320372` (`Check`/`Correct` trap) and pass on `dd2eae21` (`Recognise` -> follows next unmarked tree). |
| Palette contrast (`contrast.py`) | PASS (calculated only) | Independently reproduced: 14/14 pairs `>= 4.5:1` (lowest `8.63:1`). Rendered contrast unverified (**B-1**). |
| Native Unity `6000.6.0f1` URP `17.6.0` compile & EditMode | NOT RUN (BLOCKING) | Host remains memory-constrained (`4.8 GiB` available RAM, `8.0 GiB / 8.0 GiB` swap full; base Editor OOM-killed at `3.2 GiB` peak). Editor not launched by reviewer. |
| Linux Player + ephemeral mock + `Player.log` | NOT RUN (BLOCKING) | No Linux Player build, runtime execution, or `Player.log` present in `Downloads/CCF-LaneC-20261221/`. |
| Sun & shadow `1920x1080` & `1280x720` screenshots | NOT RUN (BLOCKING) | 0 rendered screenshots exist for any panel, Help, `E` inspect, `Esc` pause, existing marks, rack map browsing, player cone, Sitka forms (`R1-99`, `R1-93`, `R1-122`, `R2-13`), mixed species, `CCF_BRIDGE_STUMPS`, bark paint, or 720p `Complete` state. |
| Frame-time median/worst vs `ec6d41e4` | NOT RUN (BLOCKING) | No desktop hardware runtime timing over 20 marking gestures exists. |
| Windows live E2E | DEFERRED BY DESIGN | Deferred until native Linux gates pass and staging is authorised. |

---

### Disposition of Prior Findings & Regression Audit

1. **B-1 — Mandatory Native Unity, Linux Player, Rendered Screenshots, `Player.log`, and Frame-Time Gates:** **OPEN (BLOCKING)**
   - **Severity:** BLOCKING
   - **Commit reviewed:** `dd2eae2153f46851b88ec16ae9a4ec1e6c3ff233`
   - **Repro:** Inspect `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/IMPLEMENTATION.md` and `Downloads/CCF-LaneC-20261221/` (`repair-01/before.txt`, directory listing): 0 Unity EditMode XML results, 0 Linux Player binaries, 0 `Player.log` files, 0 sun/shadow `1920x1080` and `1280x720` screenshots, and 0 frame-time measurements vs `ec6d41e4` exist.
   - **Missing mandatory gates (all required before `APPROVE`):**
     - Clean Unity `6000.6.0f1` / URP `17.6.0` compile and EditMode run (`RackHudTests;RackSessionTests`, 25/25 passing in Unity Test Runner result XML).
     - Linux development Player run against ephemeral mock (and real bridge contract 2) with zero exceptions in `Player.log`.
     - Sun and shadow screenshots at both `1920x1080` and `1280x720` covering all panels, Help/Controls, `E` inspect, `Esc` pause, existing marks at entry, rack map browsing, occupied-only player cone, Sitka forms (`R1-99` straight, `R1-93` & `R1-122` Wolf, `R2-13` Forked), bark paint (blue ring, white triangles, orange slashes), mixed species, `CCF_BRIDGE_STUMPS` (no unexpected fallback), 720p `Complete` top-band fit (**NB-1**), rendered contrast `>= 4.5:1`, and no clipping.
     - Native cursor isolation (`Tab` free cursor + pause look + safe recapture without spray), protected/buffer notices, and post-lock cancellation race exit.
     - Median and worst frame times over 20 marking gestures compared against `ec6d41e4` on desktop hardware.

2. **B-2 — Pre-Existing Management Marks Hijacking Lesson on Aim (`RackHudState.cs`, `RackStand.cs`, `RackSession.cs`):** **CLOSED (VERIFIED)**
   - `RackLesson` now tracks an explicit `confirmed` boolean. `Page(...)` only enters `RackPage.Check` or `RackPage.Correct` when `confirmed && !string.IsNullOrEmpty(mark)`.
   - `RackStand.UpdateHud` passes `target?.mark` into `lesson.Follow(...)`; `Follow` returns early when `confirmed`, and otherwise only adopts an unmarked stem (`string.IsNullOrEmpty(aimedMark) && id != previous`), clearing `Tree` to `null` when aiming at a pre-existing marked stem.
   - `Confirm(id, mark)` pins feedback (`Tree = id; confirmed = true`) even if aim moved away before the server reply arrived; clearing the tracked tree (`mark == ""`) releases `confirmed` and returns to `RackPage.Mark`; confirming a non-Crop mark on a neighbour while already `confirmed` does not displace the active feedback; `Retry` sets `previous = Tree`, clears `Tree` and `confirmed`, and preserves all unrelated marks.
   - `RackSession` now separates `Refreshed` (emitted on stale-fence `Snapshot(refresh: true)` mark deltas) from `Confirmed` (emitted only on accepted proposal replies). `RackStand.Refresh` updates bark paint and map state via `ApplyMark` and calls `lesson.Refresh(id)` (releasing feedback if the tracked stem changed, without awarding credit or firing gesture toasts).

3. **B-3 — Committed Automated Tests (`RackHudTests.cs`, `RackSessionTests.cs`):** **CLOSED (VERIFIED)**
   - Two NUnit fixtures are committed under `Assets/ForestPrototype/Editor/` (excluded from Player builds by folder; no `.asmdef` changes; `#if UNITY_EDITOR [assembly: InternalsVisibleTo("Assembly-CSharp-Editor")] #endif` scoped strictly to Editor compilation).
   - Audited all 25 test cases for validity: non-vacuous assertions covering all 6 B-2 entry/retry cases, reply-after-aim-moves (`HabitatTree`/`PendingFell`), wrong correction -> clear -> credit -> retry preserving unrelated work, `Refreshed` vs `Confirmed` separation, `IRackHudView` / readonly `RackHudState` / `RackMaps` isolation, clipped buffer exclusion, `sitkaVisualForm` precedence & fail-closed unknown form, `RackGestures` two-frame lock & input guards, post-lock empty registration race unlock, all 5 read-only modes (`intro`, `observe`, `snapshot`, `approved`, `mode`), ineligible targets never reaching transport, timeout idempotent retry + server-authoritative paint + `HabitatTreeRetained` refusal, and stale-fence refresh + revision bump retry.

4. **Regression Audit of New Transport & Observe-Only Guards (`RackSession.cs`):** **PASS (NO REGRESSION)**
   - Default constructor `RackSession()` delegates to `RackSession(Args, null)`, preserving production process arguments and `HttpClientHandler { AllowAutoRedirect = false, UseProxy = false, UseCookies = false }`.
   - `ObserveOnly` initialization (`Array.IndexOf(arguments, "--observe-only") >= 0 || Array.IndexOf(arguments, "--ccf-walk-kind=intro") >= 0`) matches `WalkTheStand.ObserveOnly || WalkTheStand.IntroWalk` for all valid command lines, while `Configure()` continues to reject duplicate or invalid `--ccf-walk-kind` flags fail-closed.

5. **Non-Blocking Notes from First Review:**
   - **NB-4 (`MR-N4`):** **CLOSED** — `IMPLEMENTATION.md` explicitly records that `E` inspection consumes the key and suppresses marking/clearing gestures until closed.
   - **NB-1 (720p `Complete` top-band fit):** Still requires verification during native 720p capture (**B-1**; now explicitly listed in `IMPLEMENTATION.md` native step 3).
   - **NB-2, NB-3, NB-5:** Unchanged, optional polish.

---

## Prior Review History (2026-12-21 — Superseded Candidate `5f320372`)

- **Date:** 2026-12-21
- **Reviewer route:** `antigravity/gemini-4-neon/medium` (fresh separate read-only review thread, standard speed)
- **Reviewed candidate branch / HEAD:** `origin/feat/unity-track2-lane-c-marking-ui-design1-20261221` @ `5f3203723a3322b52c1d9d712f750891f1a5ab82` (code tip `e73b330c33002fd03130b73269e17ba867caa513`)
- **Approved base compared against:** `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`
- **Review branch:** `review/unity-track2-lane-c-marking-ui-design1-20261221`
- **Pinned authorities inspected:**
  - Specs 01–04 & `OWNER-DECISIONS.md` at `074ee59f70b71f2c74ba09d54309762ad56c6a00`
  - Bridge contract 2 (`MultiApi.UnityBridge*.cs`, `MultiApi.Walk.cs`) at `96d86a90b80d8e94163eae7ab2f99d55005531c7`
  - Launcher (`RackWalk.cs`) at `b9b740f8a1e107434710ffdeba28b8c25e207734`
  - Fable Design 1 reference bundle (`Downloads/CCF-3D-UI-Fable-3Concepts-20261221-by-Fable/`): `MANIFEST.sha256` verified `512b42782652c01c2b12138da2412722b777fdf274393c7b6ed2db22d4ec3ab8` (239/239 entries `OK`)
  - Desktop offline verification evidence (`Downloads/CCF-LaneC-20261221/`) and `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/IMPLEMENTATION.md`

HISTORICAL VERDICT (`5f320372`): NEEDS CHANGES

---

## 1. Summary of Independent Verification

| Check | Status | Notes |
|---|---|---|
| Clean isolated checkout & HEAD match | PASS | `HEAD` matched `origin/feat/unity-track2-lane-c-marking-ui-design1-20261221` (`5f3203723a3322b52c1d9d712f750891f1a5ab82`). |
| Diff hygiene (`git diff --check`) | PASS | 0 whitespace/conflict issues across `ef96a2c7..5f320372`. |
| File fence & `.meta` GUIDs | PASS | Exactly 16 changed files: 15 under `Assets/ForestPrototype/` (`Bridge/` and `UI/`) and 1 designated handoff (`IMPLEMENTATION.md`). 3 new scripts (`RackHudState.cs`, `RackInk.cs`, `RackMaps.cs`) have unique, non-colliding `.meta` GUIDs. No packages, scenes, prefabs, `ForestPlayer.cs`, saves or other branches touched. |
| Privacy & terminology scan | PASS | 0 personal names, account links, secrets or host paths in diff or commit history; neutral git author/committer (`CCF Builder <builder@ccf.invalid>`). Terminology uses racks consistently. |
| Fable reference bundle integrity | PASS | `MANIFEST.sha256` digest matched `512b42782652c01c2b12138da2412722b777fdf274393c7b6ed2db22d4ec3ab8`; `sha256sum -c --quiet` passed 239/239. No design switcher present. |
| Offline Roslyn compile (`verify.sh`) | PASS | Independently reproduced: 0 errors, identical sorted warning lists vs `ef96a2c7` (`Assembly-CSharp`: 266 distinct warnings; `Assembly-CSharp-Editor`: 6 distinct warnings). |
| Offline unit + loopback checks (`Checks.cs`, `mock.py`) | PASS (external only) | Independently reproduced: 91/91 PASS on ephemeral loopback port (not 33767/43649/46593). However, tests are not committed in the repository (see **B-3**) and miss the Flow A pre-existing mark defect (**B-2**). |
| Palette contrast (`contrast.py`) | PASS (calculated only) | Independently reproduced: 14/14 text/background pairs `>= 4.5:1` (lowest `8.63:1`). Calculated only; no rendered measurement. |
| Clean Unity `6000.6.0f1` URP `17.6.0` EditMode | NOT RUN (BLOCKING) | Base Editor startup OOM-killed under constrained host memory (`bounded.txt`: 3.2 GiB peak, full swap). Editor not launched by reviewer. |
| Linux Player + ephemeral mock + `Player.log` | NOT RUN (BLOCKING) | No Linux Player build, runtime execution, GPU readback check, live input test, or `Player.log` inspection exists. |
| Sun & shadow `1920x1080` & `1280x720` screenshots | NOT RUN (BLOCKING) | No rendered captures exist for any panel, mark, rack map browse state, or Sitka form (`R1-99`, `R1-93`, `R1-122`, `R2-13`, mixed species, stumps). |
| Frame-time median/worst vs `ec6d41e4` | NOT RUN (BLOCKING) | No desktop hardware runtime timing over 20 marking gestures exists. |
| Windows live E2E (`CCFSimulator.exe` + Edge + Unity) | DEFERRED BY DESIGN | Explicitly deferred until native Linux gates pass and staging is authorised. |

---

## 2. Blocking Findings (Must Be Resolved Before Approval)

### B-1 — Mandatory Native Unity, Linux Player, Rendered Screenshot, `Player.log`, and Frame-Time Gates Missing
- **Severity:** BLOCKING
- **Commit reviewed:** `5f3203723a3322b52c1d9d712f750891f1a5ab82`
- **Files / Evidence:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/IMPLEMENTATION.md:27-46`, `Downloads/CCF-LaneC-20261221/bounded.txt`
- **Finding:** Mandatory verification gates did not execute:
  1. Clean Unity `6000.6.0f1` / URP `17.6.0` import and EditMode test run;
  2. Linux development Player run against an ephemeral mock (and real bridge contract 2);
  3. Sun and shadow screenshots at both `1920x1080` and `1280x720` verifying Field Frame bands, centered reticle, all three Field Notes pages (`Recognise`, `Why`, `Mark` + `Show me how` highlight/cue, `Correct`, `Check`), collapse/expand, `E` inspection, `Esc` pause, Controls/help, authentic bark marks (blue ring ~2 m, white triangles ~1.5 m, orange slashes ~2 m), rack map browsing (occupied-only cone, 5 m scale, legend, counts, arrows), stable Sitka forms (`R1-99` straight, `R1-93` & `R1-122` Wolf, `R2-13` Forked), mixed species (`speciesId`), all six stump variants (`CCF_BRIDGE_STUMPS`), zero unexpected fallback, no clipping, and rendered contrast `>= 4.5:1`;
  4. Physical/native input verification (`Tab` free cursor + pause look + safe recapture without spray, `C`/`H`/`X`/left-click/right-click/`U`/`Backspace`, `E` and `Esc` priority, `F10` and `Return to Management` unlock + exit);
  5. Clean `Player.log` check (no exceptions or GPU readback failures from `RackPaintMarks.Warm`);
  6. Median and worst frame times over 20 marking gestures compared against `ec6d41e4` on identical desktop hardware.
- **Reproducible steps:** Inspect `IMPLEMENTATION.md` lines 31–46 and `Downloads/CCF-LaneC-20261221/` directory listing; no Unity `Library`, Player binary, screenshots, `Player.log`, or frame-time log are present.
- **Required repair:** Execute all native Unity/Player/rendered/log/performance gates on a host with sufficient RAM headroom and attach the required captures, `Player.log`, and frame-time comparison. Visual and runtime acceptance cannot be inferred from offline Roslyn/Mono checks.

### B-2 — `RackLesson.Follow` Locks Onto Pre-Existing Marked Trees (Breaks Flow A Entry State)
- **Severity:** BLOCKING
- **Commit reviewed:** `5f3203723a3322b52c1d9d712f750891f1a5ab82`
- **Files / Lines:**
  - `Assets/ForestPrototype/Bridge/RackStand.cs:342-343`
  - `Assets/ForestPrototype/Bridge/RackHudState.cs:66-103`
- **Finding:** Under accepted Flow A (`OWNER-DECISIONS.md` Decision 1; Spec 01 §4.1), Stage 1 teaches Crop Tree and Habitat Tree marking on the 2D map *before* Step 8 (`walk-mark`), so Rack 1 already contains confirmed Crop Tree and Habitat Tree marks when the player enters the 3D walk.
  In `RackStand.UpdateHud`:
  ```csharp
  bool reachable = target != null && Blocked(target) == null;
  if (session.Teaching && inspection == null)
      lesson.Follow(reachable ? target.id : null, lesson.Tree == null ? null : byId[lesson.Tree].mark);
  ```
  `Blocked(target)` only rejects buffer, standing-dead, and `< 0.8 m` stems; it does **not** exclude already-marked trees. When `lesson.Tree` is `null` at walk entry (or after clicking `Retry`), aiming at a pre-existing marked tree causes `RackLesson.Follow` to set `Tree = id`. On the same frame, `lesson.Page(session.Teaching, false, example?.mark)` evaluates `example.mark`:
  - Aiming at a pre-existing `CropTree` immediately jumps Field Notes to Step 3 (`RackPage.Check`, *"Check your mark"*) without the player having marked any tree in 3D (`Progress.Crop == 0/1`).
  - Aiming at a pre-existing `HabitatTree` or `PendingFell` immediately jumps Field Notes to Step 2 (`RackPage.Correct`, *"<Tree> is marked Habitat. Aim at it and right-click to clear it first."*) — instructing the player to clear a pre-existing 2D mark they never touched.
  - Because `byId[lesson.Tree].mark` is now non-empty, `if (Tree == null || string.IsNullOrEmpty(mark))` in `RackLesson.Follow` is `false`, so looking away to an unmarked tree never releases `lesson.Tree`; the lesson remains stuck on the pre-existing marked tree until the player explicitly clicks `Try again` / `Choose another tree`.
- **Reproducible steps:**
  1. Instantiate `RackLesson` (`Tree == null`).
  2. Simulate aiming at an existing marked stem `"B"` (`mark == "HabitatTree"`) or `"C"` (`mark == "CropTree"`): call `lesson.Follow("B", null)` (mirroring `RackStand.cs:343` when `lesson.Tree == null`), then `lesson.Page(true, false, "HabitatTree")` (or `"CropTree"`).
  3. Observe `RackPage.Correct` (or `RackPage.Check`) immediately, followed by `lesson.Follow("A", "HabitatTree")` leaving `lesson.Tree == "B"` instead of following unmarked `"A"`.
- **Required repair:** Do not let `Follow` adopt an already-marked stem (pass whether the aimed target is unmarked, or pass the aimed target's mark into `Follow` and ignore non-empty marks on newly aimed trees; only `Confirm` should bind a newly confirmed mark from this walk to `lesson.Tree`). Add regression tests covering pre-existing `CropTree`, `HabitatTree`, and `PendingFell` stems at walk entry and after `Retry`.

### B-3 — Targeted Automated Tests Are Not Committed in the Repository
- **Severity:** BLOCKING
- **Commit reviewed:** `5f3203723a3322b52c1d9d712f750891f1a5ab82`
- **Files / Evidence:** `git diff --name-only ef96a2c7..5f320372` (0 test files added or modified); `Downloads/CCF-LaneC-20261221/Checks.cs`, `mock.py`, `contrast.py`
- **Finding:** All 91 unit/loopback assertions and 14 palette contrast checks exist only in external desktop files (`Downloads/CCF-LaneC-20261221/`). None are committed under the repository (e.g., EditMode tests under `Assets/ForestPrototype/Editor/`). As a result, clean checkouts on other machines and Unity EditMode test runs have zero automated coverage for `RackHudState`, `RackLesson`, `RackGestures`, `RackMaps`, `RackSitkaForms.Pick`, or `RackSession`.
- **Reproducible steps:** Run `git diff --name-only ef96a2c73bba1230242a4f276edf7cad7eee3cf7..5f3203723a3322b52c1d9d712f750891f1a5ab82` and confirm no `*Test*.cs` or EditMode test file exists in the diff.
- **Required repair:** Commit targeted EditMode unit/contract tests inside the allowed `Assets/ForestPrototype/**` fence (preserving `.meta` files) covering the headless HUD/lesson/gesture/map/form logic and contract-2 session state machine, including regression tests for **B-2**.

---

## 3. Non-Blocking Observations & Optional Polish

### NB-1 — 720p Compact Top-Band Horizontal Fit Risk When `Complete == true`
- **Severity:** NON-BLOCKING (verify in native 720p capture)
- **Files / Lines:** `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:13,93-95`, `Assets/ForestPrototype/Bridge/RackWalkHud.cs:128-132`
- **Observation:** In `.compact` (`1280x720`, 1600×900 panel units), `.field-top` is `55` units tall with `17px` bold objective text (`Crop Trees 1/1       Habitat Trees 1/1       Competitors 2/2     Esc   Return to Management`, 91 chars) alongside `Rack 1` (`23px`) and `DRAFT WORK PLAN     Crop 1    Habitat 1    Fell 2` (`16px`, 49 chars). At ~1405–1450 panel units combined inside 1552 available units, this is tight and risks wrapping or colliding in the `complete` state. Verify explicitly in the 720p rendered screenshot (with `Complete == true`) and tighten spacing or shorten labels if needed.

### NB-2 — Spray Selector Button Labels vs Fable Reference Polish
- **Severity:** OPTIONAL POLISH
- **Files / Lines:** `Assets/ForestPrototype/Bridge/RackWalkHud.cs:143-147`
- **Observation:** Fable's `renders/crop-lesson/1080-shade-3-marked.png` updates the active mark slot label to `Remove Crop` when aiming at a Crop Tree and displays `In hand` on the selected colour. The implementation keeps static labels (`C   Crop\nBlue ring`) and indicates selection via `.in-hand` border styling plus `Left spray Crop` in `.field-controls`. Functional and readable, but a minor visual delta from Fable.

### NB-3 — `rivalOf` Omitted on 3D `PendingFell` Proposals
- **Severity:** OPTIONAL POLISH
- **Files / Lines:** `Assets/ForestPrototype/Bridge/RackSession.cs:366`
- **Observation:** `SendGesture` sends `{ treeId, mark }` without optional `rivalOf`. Contract 2 (`MultiApi.UnityBridge.Live.cs:163-173`) accepts this and records `"Proposed in the 3D view."` while still counting `PendingFell` in `progress`. If desired later, passing `rivalOf` from `rivalsOf` would populate `"Competitor of Rack 1 · Tree N (marked in 3D)"` in Management's Work Plan.

### NB-4 — Record `MR-N4` Decision Explicitly in Lane C Handoff
- **Severity:** OPTIONAL POLISH (documentation)
- **Files / Lines:** `Assets/ForestPrototype/Bridge/RackStand.cs:339`, `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/lane-c-design1/IMPLEMENTATION.md`
- **Observation:** `RackStand.UpdateHud` disables marking gestures while `E` inspection is open (`RackGestures.CanSpray(..., inspecting: inspection != null, ...)`), cleanly resolving `OWNER-DECISIONS.md` note `MR-N4` in code. `IMPLEMENTATION.md` should explicitly record this choice to close the `MR-N4` documentation item.

### NB-5 — Explicit `"sitkaVisualForm": null` Fails Closed
- **Severity:** OPTIONAL POLISH
- **Files / Lines:** `Assets/ForestPrototype/Bridge/RackStand.cs:204`
- **Observation:** `item.ContainsKey("sitkaVisualForm") ? Text(item, "sitkaVisualForm") : null` matches the pinned C# bridge (which uses `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]` so null is omitted). If a future mock or bridge emits explicit `"sitkaVisualForm": null`, `Text(...)` will throw `FormatException`. Keeping fail-closed is safe against the pinned bridge, and worth keeping in mind for test fixtures.

---

## 4. Verified Architecture & Contract Conformance (No Rework Needed)

The following requirements were inspected in code and verified against the pinned specs, bridge, launcher, and Fable references:

- **Headless HUD & View Separation (`RackHudState.cs`, `RackWalkHud.cs`, `RackInk.cs`):** Readonly `RackHudState` / `RackCounts` structs, `IRackHudView` emitting `RackCommand` events only, zero HTTP or forestry simulation logic in the view, `enableRichText = false` on all labels, no design switcher.
- **Mode & Launch Guards (`RackSession.cs`, `StandaloneSessionMenu.Welcome.cs`, `StandaloneSessionMenu.Bridge.cs`):** Exact `--ccf-bridge-url` (strict loopback + 64-hex capability regex), `--ccf-bridge-rack`, `--ccf-walk-kind=rack|intro`, and `--observe-only` validation; `intro`, missing kind, `--observe-only`, server `observeOnly` / `mode != "mark"`, and `workPlanApproved` all disable marking, Field Notes, and `POST proposals`. Intro welcome copy updated to match Spec 01 Flow A.
- **Walk Lifecycle & Cancellation (`RackSession.cs`, `StandaloneSessionMenu.Bridge.cs`):** Immediate `GET walk` (`opening`) -> `POST lock` -> immediate `GET walk` (`walking`) with `walkId` and `rackIndex` verification before `GET rack-snapshot`; cancelled/empty/replaced registrations unwind via `unlock`, show a notice, free the cursor, and exit. `Esc` -> `Return to Management`, `F10`, and window close all unlock, free cursor, and exit while preserving confirmed drafts.
- **Live Confirmed-Only Marking (`RackSession.cs`, `RackStand.cs`):** One proposal in flight at a time, latest queued intent per tree wins, stable idempotent `requestId` on timeout retry, `PlayerPlanStateStale` refreshes same-session snapshot before retry, `WalkChanged` / `UnityBridgeLeaseInvalid` halt cleanly, `HabitatTreeRetained` and other refusals preserve bark paint and show notice, no speculative bark/draft mutation, never approves or executes Work Plans, blocks buffer/dead/unknown/`< 0.8 m` stems.
- **Sitka Forms & Bark Paint (`RackSitkaForms.cs`, `RackPaintMarks.cs`, `RackStand.cs`):** `sitkaVisualForm` takes precedence over legacy hash/designation fallback (which is used only when the field is absent); unknown supplied form names fail closed (`FormatException`); confirmed marks only update bark paint without rebuilding the tree; `RackPaintMarks.Warm` pre-warms shared bark meshes during load; existing authentic marks (blue ring ~2 m, white triangles ~1.5 m, orange slashes ~2 m), broadleaf models, and stump `speciesId` path are preserved.
- **Cursor & Input Isolation (`StandaloneSessionMenu.Bridge.cs`, `RackStand.cs`, `RackHudState.cs`):** `Tab` toggles `freePointer` (disabling `ForestPlayer` to pause look and release cursor), HUD clicks never raycast or spray, deliberate woodland recapture click is guarded by `SuspendInput()` (`lockedLastFrame = false`), `E` inspection takes the left slot over Field Notes, and `Esc` hides the HUD and opens the pause menu.
- **Design 1 Field Frame & Single North-Up Rack Map (`RackWalkHud.cs`, `RackMaps.cs`, `WalkOverlays.uss`, `RackInk.cs`):** Matches Fable Concept 3 + Map A proportions (`246x713` at 1080p, `188x529` at 720p), north-up single rack, crowns + player cone rendered under paint marks, existing marks shown, dynamic 5 m scale bar, legend + per-rack counts, separate `<` / `>` arrow box changing display only, cone shown only on the occupied rack, `IRackMapSummaryProvider` supporting optional `rackSummaries[]` and conservative complete-rectangle 25 m fallback excluding clipped neighbours (both Scenario 1 racks supported).

---

## 5. Recommended One-Pass Bounded Repair Sequence

1. Fix **B-2** (`RackStand.cs` / `RackHudState.cs` so `RackLesson.Follow` ignores pre-existing marked trees and only tracks unmarked stems until a live confirmation occurs in this walk).
2. Fix **B-3** (commit targeted EditMode tests under `Assets/ForestPrototype/Editor/` covering `RackHudState`, `RackLesson` including Flow A pre-existing marks, `RackGestures`, `RackMaps`, `RackSitkaForms.Pick`, and `RackSession` contract-2 flows).
3. Optionally address **NB-4** (`MR-N4` note in `IMPLEMENTATION.md`) and verify **NB-1** (720p `complete` top band) during native capture.
4. Execute **B-1** on a machine with RAM headroom: clean Unity `6000.6.0f1` URP `17.6.0` EditMode compile/tests, Linux Player against ephemeral mock, sun & shadow `1080p` & `720p` screenshots across all required states/panels/marks/browsing/forms, `Player.log` check, and 20-gesture frame-time comparison vs `ec6d41e4`.
5. Submit for fresh independent re-review before any merge or Windows packaging.
