# INDEPENDENT RE-REVIEW (REPAIR 1) — Multi-2D Wave 2 (Stand Inspection, Candidate Rings, Stage 1 Tutorial, All-Racks 2.5D, Wave 1 Tidy-Ups)

- **Reviewer:** Antigravity / Gemini 4 Neon / effort high (independent cross-family reviewer; fresh context; no subagents)
- **Review branch:** `review/multi-2d-wave2-stand-inspection-and-tutorial-20261211-v1` (prior review commit `db8fde8a840fdecdf70bc85a99872b779e1e7372`)
- **Base (`origin/integration/2d-sim`):** `f40a51020baaa2e97ea0e99495bbdc86815edec7`
- **Original Wave 2 code + tests:** `3fa6e5641849ecf09fcc1c4bf962de23cd5a0aff`
- **Original Wave 2 handoff:** `f838455a8748e9065d00a4deb06af2837f124186`
- **Repair 1 code + tests:** `5a8a693f21e14f0df3c3e3dfb25571a7b164e8c8`
- **Candidate HEAD reviewed (Repair 1 handoff + evidence):** `13126e560eb6c53d7d0f5e355b9e3a97f7ecbc8a`
- **Environment:** the candidate checkout (read-only detached checkout), system `/usr/bin/dotnet` SDK `8.0.133`, `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, `/usr/bin/chromium` (ANGLE SwiftShader), `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, git-ignored). Review doc authored only in the review worktree.

---

## 1. Reproduced Verification Gates

All commands were executed inside `Tools/MultiRackSitkaP1Lab` of the candidate checkout at `13126e560eb6c53d7d0f5e355b9e3a97f7ecbc8a`.

| Gate | Command | Reproduced Result |
|---|---|---|
| Build (Release) | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) (SDK `8.0.133`) |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| Wave 2 unit suite | `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed (+R5 swatch check) |
| Stage 1 polish | `NODE_OPTIONS=--no-warnings node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** — 11 passed, 0 failed |
| Candidate cycling | `NODE_OPTIONS=--no-warnings node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 76 passed, 0 failed |
| Time-safety & shortcuts | `NODE_OPTIONS=--no-warnings node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** — 52 passed, 0 failed (W2-K08 tightened) |
| Stage 1 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** — 21 assertion groups |
| Chapter 2 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 52 assertions |
| Encyclopedia | `NODE_OPTIONS=--no-warnings node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — 29 checks, 0 failed |
| Inspect focus | `NODE_OPTIONS=--no-warnings node tests/inspect-focus/inspect-focus.test.mjs` | **PASS** — 8 checks (asserts `.ov-pop [inert]` removed) |
| In-stand inspection | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-instand-inspection.mjs` | **PASS** — 88 assertions |
| Camera controls | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-camera-controls.mjs` | **PASS** — 48 assertions |
| Crop turntable | `NODE_OPTIONS=--no-warnings node tests/crop-turntable/turntable.test.mjs` | **PASS** — 48 checks |
| Intro race (browser) | `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet CHROME=/usr/bin/chromium node tests/intro-three-page/run-intro-race.mjs <tmp>` | **PASS** — 15 checks |
| All-racks payload probe (HTTP, no browser) | `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/measure-all-racks-payload.mjs` | **EXIT 1 (by design)** — 0 of 3 under 512 KiB soft target; all 3 HTTP 200 at **1,954.8 KiB / 1,913.5 KiB / 1,899.5 KiB** (371.0%–381.8% of 512 KiB; 46.4%–47.7% of 4 MiB ceiling; 3-rack comparison 741.3 / 725.4 / 1,145.3 KiB) |

### Browser drivers not re-run under SwiftShader
- `tests/wave2-stand-inspection/drive-wave2.mjs --repair1` (builder's logged run took 15m 24s across both viewports: `01:49:10Z` to `02:04:34Z`) and `tests/view25d-management-graphics/drive-ui-controls.mjs` were **not re-run** under SwiftShader to stay within the ~15-minute reviewer budget. Both were judged from direct code inspection of the diff, the Three.js renderer internals, and all `evidence/repair1/` artifacts (`wave2-driver-repair1.log`/`.json`, `drive-ui-controls-candidate-1920x1080.log`, `drive-ui-controls-BASE-f40a5102-repaired-driver-1920x1080.log`, `uc07-cpu-profile-diagnostic-1920x1080.log`, `all-racks-payload.json`, `w2-*-events.json`, and all 4 screenshots under `evidence/repair1/screenshots/`).
- Skipped per instructions: `Core.Tests`, `Demo1Rectangular.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity.

---

## 2. File-Fence & Hygiene Audit

- **Repair 1 delta (`git diff --name-only f838455a 13126e56`):** **39 files** (8 code/test files in `5a8a693f` + 31 handoff/evidence files in `13126e56`), all strictly inside allowed paths:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{main.js,multi.css}`
  - `Tools/MultiRackSitkaP1Lab/tests/{inspect-focus/inspect-focus.test.mjs,time-safety-shortcuts/time-safety-shortcuts.test.mjs,view25d-management-graphics/drive-ui-controls.mjs,wave2-stand-inspection/{drive-wave2.mjs,measure-all-racks-payload.mjs,wave2-stand-inspection.test.mjs}}`
  - `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/**`
- **Full Wave 2 delta (`git diff --name-only f40a5102 13126e56`):** **92 files** (26 code/test files under `Tools/MultiRackSitkaP1Lab/`, 66 handoff/evidence files under `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/`), **all within allowed write paths**.
- **Forbidden paths:** **0 violations.** None of `src/Core/**`, `MultiApi*.cs`, `woodland.js`, `surround.js`, `map-key.js`, `src/Ui/multi/intro/**`, `.p0ref/`, `Assets/`, `Packages/`, `ProjectSettings/`, or `Docs/Project/` were touched. `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` is unchanged.
- **Whitespace / conflict markers (`git diff --check f40a5102 13126e56`):** **clean** (exit 0).
- **Privacy grep on handoff folder at `13126e56`:** scanning `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/` for home-directory or mount-path prefixes returned **0 matches** (exit 1); account-name grep across the same folder also returned **0 matches**.

---

## 3. Prior Findings Status & New Findings

### Prior findings (`F-01`–`F-07`)

| ID | Prior Severity | Status | Verification & Location |
|---|---|---|---|
| **F-01** | Major (Privacy) | **RESOLVED** (forward fix; see **R-1**) | `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/routing-ledger.jsonl:1,4`. Line 1 workspace path redacted to `<lane-worktree>`; line 4 records `"event":"redaction"` (`dec-repair-wave2-stand-inspection-20261211-03`). Zero home-directory, mount-path, or account-name matches remain in the handoff tree at `13126e56`. Historical commit `f838455a` still carries the unredacted text (see R-1). |
| **F-02** | Minor (Behaviour / A11y) | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:375-382, 2574, 2605-2606`; `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs:1479-1490`. Middle-clicking an unselected non-Crop tree clears `pendingInspect` and passes `{ extraAnnouncement: () => standInspectionRefusal() || '' }` into `chooseTree`, emitting one combined announcement (`Selected tree R1-1 ... The Stand Inspection looks at a Crop Tree. Mark R1-1 as a Crop Tree first...`). `W2-K08` now asserts the final announcement (and single occurrence) and passes; `drive-wave2.mjs` R2 confirmed at `1280x720` and `1920x1080`. |
| **F-03** | Minor (Visual) | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1969-1972`; `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs:114-125`. Overlays swatches are now solid, unfilled `#ffc23d` (Crop) and `#7be89a` (Habitat), matching `MG_COLOURS.candidateAmber` and `candidateHabitatGreen`. Confirmed by static test R5, browser check R1, and visual inspection of `overlays-swatches-1280x720.png` and `overlays-swatches-1920x1080-crop.png`. Out-of-fence `map-key.js:368-373` remains properly logged (O-11). |
| **F-04** | Minor (Product) | **OPEN (Non-blocking, previously ruled acceptable)** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:1608-1686`. Opening Stand Inspection keeps the camera position/zoom per `d0738385` and `test-instand-inspection.mjs:238`; owner product ruling pending (O-2). |
| **F-05** | Minor (Test Debt) | **RESOLVED for Wave 2 scope** (see **R-2**) | `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs:102, 113-131, 179, 242-279, 1103`. Now dismisses intro + Starting Menu, opens/closes Overlays around UC-08, uses `Shift+Digit` for lenses in UC-05, and executes **UC-01..UC-09 (12/12 PASS)** including all Wave 1/2 checks (`UC-01`, `UC-08b/c`, `UC-09`). Stops at UC-10 due to pre-existing base `W`→`R` key-map drift (see R-2). |
| **F-06** | Minor (Scalability) | **OPEN — Minor** (see **R-3**) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:727-732`; `tests/wave2-stand-inspection/measure-all-racks-payload.mjs`. Independently reproduced: 1.86–1.91 MiB near the 3,000-tree cap (HTTP 200, compaction ON, ~47% of 4 MiB hard ceiling). Non-blocking for Wave 2 (see R-3). |
| **F-07** | Nit (CSS / Layout) | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1399-1406, 1945`; `tests/inspect-focus/inspect-focus.test.mjs:101-104`. Dead `.ov-pop [inert]` rule and stale comment removed (verified by `inspect-focus`). `body:has(#crop-inspect-bar:not([hidden])) .ov-top-centre { top: 104px; }` clears the inspection bar (`58..98 px` vs pill `104..132 px`, 6 px gap), confirmed by R3 and visual inspection of `inspection-bar-clear-of-reference-pill-1280x720.png` and `-1920x1080-crop.png`. |

### New finding

#### F-08 — Major (Blocking Performance / Renderer Defect Masked by Timeout Inflation; R-4 / O-10)
- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:605-628` (`rebuildSceneIfNeeded`: `currentBuild.dispose()` before `buildStandScene()`, plus `renderer.shadowMap.needsUpdate = true`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:5572-5587, 6399-6406, 6468-6469, 6539-6541, 6582-6583, 8044-8050, 8481-8489` (per-build / per-rack dynamic materials allocated and disposed on every scene rebuild)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/competitor-badges.js:141-149, 178-188` (per-build `ShaderMaterial` created and disposed on every rebuild)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/three.module.min.js` (`releaseProgram`: `0 === --e.usedTimes` calls `e.destroy()` -> `gl.deleteProgram(_)`; `WebGLProgram` `R(t)` runs `getProgramInfoLog` + `getShaderInfoLog` whenever `checkShaderErrors` is true on a cache miss)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs:143-149` (`IDLE_MS` raised from `30000` to `120000`)
- **Root cause verified in code:**
  1. Every scene invalidation (tree selection via `setSelection`, competitor tick, Crop/Habitat/Fell command, or candidate list arrival) triggers `rebuildSceneIfNeeded` (`adapter.js:605`).
  2. Line `619` runs `currentBuild.dispose()` **before** `buildStandScene()` (`adapter.js:623`). `currentBuild.dispose()` (`geometry.js:8481-8489`) calls `.dispose()` on every entry in `dynamicMaterials` (`groundMat` per rack, `skinMat` `groundSkinMaterial` with `onBeforeCompile` `'ccf-ground-moss'` per rack, `borderMat` per rack, `gridMat` per rack, `lineMat` `LineBasicMaterial`/`LineDashedMaterial`) and on `competitorBadges` (`ShaderMaterial`, `competitor-badges.js:141`).
  3. Unlike tree crowns, trunks, halos, scatter, rack strip, and MG billboards (`materials.badge`), **none** of those materials is kept alive in `createSharedPrimitives()` (`geometry.js:1733`). When `currentBuild.dispose()` disposes them, Three.js's `onMaterialDispose` calls `releaseProgram()`, dropping `usedTimes` to `0` and calling `gl.deleteProgram()` (and `releaseShaderCache` for `ShaderMaterial`), evicting those compiled GPU programs on **every rebuild**.
  4. Immediately afterwards, `buildStandScene()` creates brand-new instances of the same materials, `adapter.js:627` sets `renderer.shadowMap.needsUpdate = true`, and `drawNow()` calls `renderer.render(scene, camera)`.
  5. `renderer.render()` first queues the 2048×2048 PCF shadow map pass across all visible racks, then misses the program cache on the newly created dynamic materials (`ccf-ground-moss`, `LineBasicMaterial`, `LineDashedMaterial`, `competitor-badges`), recompiles and relinks them, and — because `renderer.debug.checkShaderErrors` defaults to `true` — calls synchronous `gl.getProgramInfoLog()` and `gl.getShaderInfoLog()`. Those synchronous GPU-process barriers block the JS main thread until SwiftShader finishes **both** recompiling the evicted shaders **and** flushing prior queued WebGL work (including the 2048×2048 shadow map and scene rasterization of all racks).
  6. On UC-07 (`onHabitatFellConfirmed`, `commands.js:304-361`), one confirmation sends two sequential commands (`habitat/unmark`, then `pending/add`) with `Show Crop Candidates` active, triggering multiple back-to-back rebuilds (`publishPayload` + `readCandidates`). In `uc07-cpu-profile-diagnostic-1920x1080.log`, `buildStandScene` itself took only **15 ms** (72 ms inclusive), whereas `getProgramInfoLog` (`87,527 ms`) and `getShaderInfoLog` (`45,056 ms`) consumed **99.5% of total CPU time (132.6 s of 134.3 s)**, leaving the page `busy` for **66.3 s**.
  7. While the dispose-before-rebuild pattern predates Wave 2 (`f40a5102`), **Wave 2's all-racks change (Req 5) directly pushed UC-07 across the 30 s gate** (3 racks drawn vs 2 on base), and Repair 1 masked the regression by quadrupling `IDLE_MS` to `120000` (`drive-ui-controls.mjs:148`) instead of eliminating the redundant program eviction — even though `geometry.js` and `competitor-badges.js` are inside Wave 2's own write fence.
- **Required fix:**
  1. Share the reusable ground/border/grid/line materials per mount in `createSharedPrimitives()` (or a small per-mount cache keyed by `(map, mossMap, isFocused)` on `primitives`, disposed once in `primitives.dispose()`, never in `currentBuild.dispose()`), matching how `materials.badge`, `scatterMaterial`, `rackMaterial`, and tree materials are already managed.
  2. Allow `createCompetitorBadgeLayer` (`competitor-badges.js:117`) to reuse a shared per-mount `ShaderMaterial` from `primitives` (updating `uniforms.uMap.value` per build and clearing it on layer dispose, while disposing the `ShaderMaterial` only in `primitives.dispose()`; keeping standalone fallback ownership when no shared material is passed so existing unit tests remain green).
  3. Revert `IDLE_MS` in `drive-ui-controls.mjs:148` back to `30000` and verify UC-07 (and `UC-01..UC-09`) passes cleanly under the 30 s bound with zero shader recompilation on rebuild.

---

## 4. Explicit Rulings on Coordinator Questions (`R-1`–`R-4`)

- **R-1 (F-01 — forward redaction of `routing-ledger.jsonl` line 1):** **Resolved (non-blocking; Minor history note O-12).** Forward redaction to `<lane-worktree>` with the explicit `"event":"redaction"` ledger entry (`dec-repair-wave2-stand-inspection-20261211-03`) leaves **zero** home-directory, mount-path, or account-name matches in the Wave 2 handoff tree at `13126e56`, while respecting the ban on force-push / history rewrites. Although `git merge --no-ff` will carry `f838455a` in `integration/2d-sim`'s git history, it will not put the path into the integrated tree, and `integration/2d-sim` at `f40a5102` already contains 2,633 home/mount path matches across earlier `Docs/Handoffs/` files (plus `AGENTS.md`). This is not a credential/secret leak and is sufficient for merge (if the owner prefers spotless Wave 2 history as well, they may choose a squash merge instead of `--no-ff`).
- **R-2 (F-05 — `drive-ui-controls.mjs` passes UC-01..UC-09 12/12, stops at UC-10):** **Minor (pre-existing base test debt; F-05 Resolved for Wave 2 scope).** Repair 1 got every Wave 1/2-modified check (`UC-01` stepper removed, `UC-08b/c` exclusive switches & non-pickable rings, `UC-09` Tab/Shift+Tab stepping) plus `UC-02..UC-07b` actually executing and passing (`12/12`). Stopping at UC-10 (`drive-ui-controls.mjs:408`, pressing `W` instead of `R` for Work Plan) is pre-existing 2026-12-10 key-map drift that predates base `f40a5102` (`store.js:281,295`; `test-camera-controls.mjs` B22), and base also fails to progress past UC-09. Acceptable base debt for Wave 2; queue a test-maintenance pass to update UC-10+ (`W`→`R` at lines 408 and 464).
- **R-3 (F-06 — all-racks payload 1.86–1.91 MiB near the 3,000-tree cap):** **Minor (open non-blocking scalability risk).** Independently reproduced via `measure-all-racks-payload.mjs`: 1,899.5–1,954.8 KiB (1.86–1.91 MiB) for 2,900–2,940 living trees across 5–8 racks — ~3.7–3.8× the 512 KiB soft target, HTTP 200 with lossless compaction active, and ~47% of the 4 MiB hard ceiling (zero HTTP 503s). Even pre-Wave-2 3-rack reads of the same woodlands were already over 512 KiB (725.4–1,145.3 KiB), and `MultiViewBudget` (`src/Ui/MultiApi*.cs`) is outside Wave 2's write fence. Acceptable for Wave 2; log a follow-up server/budget check for late-year (Year 50) many-rack stands where deadwood/stump records accumulate alongside living stems.
- **R-4 (new, O-10 — ~65 s busy after Habitat Tree Fell confirm under SwiftShader):** **Major (Blocking — F-08).**
  - **Code path & cause:** A real, pre-existing renderer defect in `adapter.js:619` + `geometry.js:5572,6399,6468,6539,6582,8046` + `competitor-badges.js:141`. Per-rack/per-build materials (`skinMat` with `onBeforeCompile` `'ccf-ground-moss'`, `groundMat`, `borderMat`, `gridMat`, `lineMat`, and `competitorBadges`'s `ShaderMaterial`) are recreated on every `buildStandScene()` and disposed in `currentBuild.dispose()` before the new build runs, dropping Three.js `WebGLProgram.usedTimes` to `0` (`gl.deleteProgram()`). Every subsequent `drawNow()` misses the program cache, recompiles/relinks those shaders, and executes synchronous `gl.getProgramInfoLog()`/`gl.getShaderInfoLog()` stalls right after `renderer.shadowMap.needsUpdate = true`.
  - **Real player impact vs SwiftShader artifact:** The **65 s magnitude** is a SwiftShader amplification (~100–500× slower software GLSL compile + command-buffer flush), **but the underlying bug is real and player-visible on real GPUs** as avoidable interactive hitches (tens to low hundreds of ms per click/mark/command, especially on integrated/Windows D3D11 GPUs and 4–8 rack woodlands now rendered in full by Wave 2, multiplied up to 4× during Habitat Tree Fell confirm with candidates active).
  - **Did raising `IDLE_MS` to 120 s mask a real defect?** **Yes.** Base passed UC-07 under the 30 s bound; Wave 2's all-racks change amplified the per-rebuild synchronous stall past 30 s (to 66.3 s busy / 132.6 s profiled in `getProgramInfoLog` + `getShaderInfoLog`), and quadrupling the driver timeout to 120 s masked that defect instead of fixing it in the in-fence view25d modules (`geometry.js`, `competitor-badges.js`). Because the fix is small, surgical, inside Wave 2's write fence, and removes both the test regression and a per-click GPU pipeline stall across all racks, this should not be unattended-merged into `integration/2d-sim` tonight without either landing the shared-material fix or an explicit owner waiver.

---

## 5. Verdict

Repair 1 cleanly resolved every actionable finding from the first review (**F-01** in tree, **F-02**, **F-03**, **F-05** for Wave 2 scope, and **F-07**), kept strict file-fence and hygiene compliance, and passes all 12 reproduced verification suites plus `measure-all-racks-payload.mjs` characterisation. However, **F-08 (R-4 / O-10)** is a verified Major WebGL shader-eviction defect amplified by Wave 2's all-racks view from a passing base step (<30 s) to a 66.3 s main-thread stall and masked by raising `IDLE_MS` to 120 s. Fix the per-rebuild material disposal/recreation in `geometry.js` and `competitor-badges.js` (and restore `IDLE_MS = 30000`) — or have the owner explicitly waive O-10 — before merging into `integration/2d-sim`.

INTEGRATION DECISION: NEEDS CHANGES
