# INDEPENDENT RE-REVIEW (REPAIR 2 — F-08) — Multi-2D Wave 2 (Stand Inspection, Candidate Rings, Stage 1 Tutorial, All-Racks 2.5D, Wave 1 Tidy-Ups)

- **Reviewer:** Antigravity / Gemini 4 Neon / effort high (independent cross-family reviewer; fresh context; no subagents)
- **Review branch:** `review/multi-2d-wave2-stand-inspection-and-tutorial-20261211-v1` (prior review commits `db8fde8a840fdecdf70bc85a99872b779e1e7372`, `c9ac2598eacb18ff6bd6f7af5106b6fa93cd4200`)
- **Base (`origin/integration/2d-sim`):** `f40a51020baaa2e97ea0e99495bbdc86815edec7`
- **Repair 1 HEAD:** `13126e560eb6c53d7d0f5e355b9e3a97f7ecbc8a`
- **Repair 2 code + tests:** `76248220a8800226fabdc6251d7d4a6deef25d7f`
- **Candidate HEAD reviewed (Repair 2 handoff + evidence):** `849796725c5b62478d1ca7dcc2a34b84c41f6e29`
- **Environment:** the candidate checkout (read-only detached checkout), system `/usr/bin/dotnet` SDK `8.0.133`, `node v26.15.0` with `NODE_OPTIONS=--no-warnings`, `python3 -I -B` (`3.12.3`), `/usr/bin/chromium` (ANGLE SwiftShader), `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, git-ignored). Review doc authored only in the review worktree.

---

## 1. Reproduced Verification Gates

All commands were executed inside `Tools/MultiRackSitkaP1Lab` of the candidate checkout at `849796725c5b62478d1ca7dcc2a34b84c41f6e29`.

| Gate | Command | Reproduced Result |
|---|---|---|
| Build (Release) | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) (SDK `8.0.133`) |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `wave2-stand-inspection` | `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed |
| `stage1-polish` | `NODE_OPTIONS=--no-warnings node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** — 11 passed, 0 failed |
| `candidate-cycling` | `NODE_OPTIONS=--no-warnings node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 76 passed, 0 failed |
| `time-safety-shortcuts` | `NODE_OPTIONS=--no-warnings node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** — 52 passed, 0 failed |
| `tutorial-s1-50yr` | `NODE_OPTIONS=--no-warnings node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** — 21 assertion groups |
| `chapter2` | `NODE_OPTIONS=--no-warnings node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 52 assertions |
| `encyclopedia` | `NODE_OPTIONS=--no-warnings node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — 29 checks, 0 failed |
| `inspect-focus` | `NODE_OPTIONS=--no-warnings node tests/inspect-focus/inspect-focus.test.mjs` | **PASS** — 8 checks |
| `test-instand-inspection` | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-instand-inspection.mjs` | **PASS** — 88 assertions |
| `test-camera-controls` | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-camera-controls.mjs` | **PASS** — 48 assertions |
| `crop-turntable` | `NODE_OPTIONS=--no-warnings node tests/crop-turntable/turntable.test.mjs` | **PASS** — 48 checks |
| `view25d-slice` unit runner | `NODE_OPTIONS=--no-warnings SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp>` | **PASS** — 30 passed, 0 failed (U01–U30) |
| U21 `competitor-badges` | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-competitor-badges.mjs` | **PASS** — 25 assertions |
| U30 `scene-material-reuse` | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-scene-material-reuse.mjs` | **PASS** — 17 assertions |
| `run-intro-race` (browser) | `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet CHROME=/usr/bin/chromium node tests/intro-three-page/run-intro-race.mjs <tmp>` | **PASS** — 15 checks; server stopped cleanly on SIGINT |
| `drive-ui-controls` (browser, 1920×1080, SwiftShader, `IDLE_MS=30000`) | `NODE_OPTIONS=--no-warnings node tests/view25d-management-graphics/drive-ui-controls.mjs --url <release-server>/multi --viewport 1920x1080 --out <tmp> --chrome /usr/bin/chromium` | **UC-01..UC-09: 12/12 PASS**; **UC-07 busy = `5,570 ms`** (bound `30,000 ms`). Whole run: 12 passed, 1 failed at UC-10 (`timed out waiting for batch quote shown`, accepted `W`→`R` driver debt). Server exited `0` on SIGINT with empty stderr. |

Skipped per instructions: `Core.Tests`, `Demo1Rectangular.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity.

### Directly observed UC-07 timing

- **Observed directly by this reviewer:** **Yes** — executed `drive-ui-controls.mjs` at `1920x1080` under `/usr/bin/chromium` (ANGLE SwiftShader) against a fresh Release server built from `849796725c5b62478d1ca7dcc2a34b84c41f6e29` with the default `IDLE_MS = 30000`.
- **UC-07 Habitat Fell confirm busy time:** **`5,570 ms`** (vs builder's `5,642 ms` in `evidence/repair2/logs/drive-ui-controls-candidate-1920x1080.log`, and vs `66,279 ms` in Repair 1 `13126e56` — an **~11.9× reduction**, well inside the 30 s bound).
- All 12 checks from UC-01 through UC-09 (`UC-01`, `UC-02`, `UC-03`, `UC-04`, `UC-08b`, `UC-08c`, `UC-05`, `UC-06`, `UC-07`, `UC-07b`, `UC-07b-T4`, `UC-09`) passed cleanly.

---

## 2. File-Fence & Hygiene Audit

- **Repair 2 delta (`git diff --name-only 13126e56 84979672`):** **33 files** (6 code/test files in `76248220` + 27 handoff/evidence files in `84979672`), all strictly inside allowed paths:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/{competitor-badges.js,geometry.js}`
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/{run-view25d-slice-linux.sh,test-competitor-badges.mjs,test-scene-material-reuse.mjs}`
  - `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/**`
- **Full Wave 2 delta (`git diff --name-only f40a5102 84979672`):** **121 files**, all within allowed write paths.
- **Forbidden / untouched paths:** **0 violations.** None of `src/Core/**`, `MultiApi*.cs`, `woodland.js`, `surround.js`, `map-key.js`, `src/Ui/multi/intro/**`, `.p0ref/`, `Assets/`, `Packages/`, `ProjectSettings/`, or `Docs/Project/` were modified.
- **Whitespace / conflict markers (`git diff --check f40a5102 84979672`):** **clean** (exit 0).
- **Privacy grep:** scanning added lines in `git diff 13126e56 84979672` and all text files in `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/` for home-directory paths, mount-path prefixes, and account names returned **0 matches**.
- **`.p0ref` integrity:** `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged; candidate checkout working tree clean (`git status --short` empty).
- **Ports:** `33767`, `43649`, and `46593` verified free on completion (`ss -tlnp`). No servers or browsers left running.

---

## 3. F-08 Rigorous Audit & Findings

### Prior blocker: F-08 — **RESOLVED**

Verified across all six audit dimensions:

1. **Shared-material lifecycle & remount hygiene (`geometry.js:1920-1998, 6229-6235, 8072-8093, 8378-8383, 8527-8537`; `competitor-badges.js:119-205`; `adapter.js:1939, 2319-2404`):**
   - `createSharedPrimitives()` owns `sceneMaterials` (`Map`) via `sceneMaterial(key, create)` and lazy `competitorBadgeMaterial` via `createCompetitorBadgeMaterial()`.
   - `primitives.dispose()` is guarded by `if (disposed) return;` and disposes every cached entry in `sceneMaterials` and `competitorBadgeMaterial` exactly once, clearing the map and nulling the badge material reference.
   - `buildStandScene()` delegates ground, relief-skin, rack-border, grid, and MG-line materials to `primitives.sceneMaterial(...)` without pushing them to `dynamicMaterials`, so `currentBuild.dispose()` never disposes shared materials. Per-build geometries and instanced meshes are still disposed on every rebuild. Bare test stubs without `sceneMaterial` preserve per-build ownership in `dynamicMaterials` (including empty-point `addLines` calls, which are no longer disposed inline).
   - On unmount (`adapter.js:2319-2404`), `destroy()` runs `finishCropInspection('destroyed', true)`, `currentBuild.dispose()`, `primitives.dispose()`, and `renderer.dispose()`, and the next `mount()` allocates a fresh `createSharedPrimitives()`. No leak across remounts.
2. **Cache keys & no focused/neighbour bleed (`geometry.js:5603-5618, 6440-6449, 6511-6512, 6582-6586, 6627, 8087-8093`):**
   - `groundMat` key: `ground:${focused|neighbour}:${textureKey(groundMap)}` — captures focus state and texture UUID (or `'none'`).
   - `skinMat` key: `ground-relief:${focused|neighbour}:${textureKey(groundMap)}:${textureKey(groundAssets.mossTexture)}` — captures focus state plus both texture UUIDs. Focused (`0xffffff`) and neighbour (`0xa9b0a6`) are distinct `MeshLambertMaterial` instances sharing the `'ccf-ground-moss'` GPU program, so diffuse colour cannot bleed between racks.
   - `borderMat` key: `rack-border:focused` / `rack-border:neighbour` — distinct `LineBasicMaterial` instances (`0xe6eef4`/0.7 vs `0xa9bccb`/0.38).
   - `gridMat` key: `rack-grid` — constant colour and opacity (`0xd8e6c4`, `0.14`).
   - `lineMat` key: `line:${name}:${hex}:${opacity}:${dashed|solid}` — includes all four material-shaping parameters across all 6 MG line call sites.
3. **Inspect Stand fader compatibility (`turntable.js:1530-1615`; `adapter.js:204-208, 616-631, 653-658, 1385-1418, 1714-1728, 1738-1742, 2274-2275, 2321`):**
   - `createMaterialFader` excludes non-mark objects via `keep: (obj) => !isInspectionMarkObject(obj)`, leaving `groundMat`, `skinMat`, `borderMat`, `gridMat`, and `competitorBadgeMaterial` untouched.
   - MG `lineMat` materials (`mg-*`) are faded during Stand Inspection, and `detachInspectionScene()` restores every recorded material property (`transparent`, `opacity`, `depthWrite`, `alphaTest`) before every rebuild (`adapter.js:616`), hedgerow rebuild (`:653`), inspection option change (`:2274`), inspection close (`:1742`), and teardown (`:2321`); `prepareInspection`'s `warm()` restores `setAmount(1)` in `finally` (`:1725`). Because MG line materials are already `transparent: true, depthWrite: false, alphaTest: 0`, fading never sets `needsUpdate = true`.
4. **Badge `uMap` handling (`competitor-badges.js:160-161, 199-203`; `geometry.js:8378-8383`):**
   - Each mount maintains at most one active `currentBuild` (and one `createCompetitorBadgeLayer`), with `currentBuild.dispose()` always preceding `buildStandScene()` in `adapter.js:617-623`.
   - Layer disposal checks `if (material.uniforms.uMap.value === texture) material.uniforms.uMap.value = null;` before disposing the layer's atlas texture, so an out-of-order dispose in multi-build unit tests cannot clobber a newer layer's atlas either. Standalone callers without `options.material` retain full material ownership.
5. **Bounded texture `uuid` keys:**
   - Per mount, `groundMap` can take at most 4 distinct values (`'none'`, lazy procedural canvas texture, decoded V2 `assets.groundTexture`, `groundAssets.litterTexture`) and `mossTexture` is 1 constant texture. Combined with fixed border (2), grid (1), and MG line (6) keys, `sceneMaterials` is strictly bounded (at most ~19 entries + 1 `competitorBadgeMaterial`) and never grows across rebuilds.
6. **Stall removal, U30 strength, and visual parity:**
   - `drive-ui-controls.mjs:100` restores `IDLE_MS` to `30000`. Direct SwiftShader execution confirmed UC-07 busy dropped from `66,279 ms` to **`5,570 ms`** with UC-01..UC-09 passing 12/12.
   - U30 (`tests/view25d-slice/test-scene-material-reuse.mjs`, 17 assertions) tests the real dispose-then-rebuild adapter sequence across ground, border, grid, MG line, and badge materials, geometry disposal, border/floor visual invariants, non-growing cache size, idempotent mount teardown, and bare-stub ownership. Code inspection (matching `evidence/repair2/logs/u30-on-old-code.log`) confirms it deterministically fails on `13126e56` because build-1 disposal releases every F-08 material (`disposeCount === 1`). Note for completeness: in Node without texture decoding, `ground-relief` (`skinMat`) is not instantiated by U30; it uses the identical `sceneMaterial()` helper (`geometry.js:6511`) and was exercised live in our SwiftShader `drive-ui-controls` run.
   - Visual inspection of `evidence/repair2/screenshots/candidate-rings-1280x720.png` and `inspection-after-add-to-fell-plan-1280x720.png` confirms solid unfilled amber candidate rings, no outer dashed ring, solid focused/neighbour rack borders, forest floor/relief, grid, and crisp competitor badges 1–5.

### New findings

| ID | Severity | Location | Finding |
|---|---|---|---|
| **F-09** | **Nit** (non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:1959-1966` | `createSharedPrimitives().sceneMaterial(key, create)` does not check `if (disposed)` before caching a newly created material (unlike sibling getters `groundTexture` at `:1938` and `competitorBadgeMaterial` at `:1969`). Unreachable in runtime because `adapter.js:2390-2391` immediately sets `primitives = null` after `primitives.dispose()`, so there is no runtime leak; purely a defensive API consistency nit. |

### Owner-ruled / deferred items (not reopened)

- **F-04** (opening does not zoom): accepted by owner ruling.
- **F-06** (all-racks payload size): deferred by owner ruling.
- **`map-key.js`, `MultiApi.Habitat.cs`, UC-10 `W`→`R` driver debt**: deferred out of scope by owner ruling.

---

## 4. Verdict

Repair 2 (`76248220` / `84979672`) cleanly and completely resolves **F-08** within the allowed write fence, restores `IDLE_MS` to `30000`, reduces directly observed UC-07 SwiftShader busy time from `66,279 ms` to **`5,570 ms`** with UC-01..UC-09 passing 12/12, adds effective regression coverage (`U30`, plus updated `U21`), preserves all visual contracts, and passes every reproduced build, module-graph, unit, and browser gate with zero blocking findings.

INTEGRATION DECISION: APPROVE
