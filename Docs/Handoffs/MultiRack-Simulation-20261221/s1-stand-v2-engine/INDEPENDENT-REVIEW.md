# Scenario 1 starting stand v2 — independent review

Independent reviewer: Gemini 4 Neon (`effort: medium`, fresh read-only review pass, standard speed, no delegation).

| Reference | Revision |
| --- | --- |
| Review branch | `review/multi-2d-s1-stand-v2-wolf-extend-forms-20261221` |
| Reviewed commit (feature HEAD) | `3faddf8efae56fca9d34975a14a45aba28569f74` |
| Integration base (`origin/integration/2d-sim`) | `bf65fa217b3d4cf18456312130bb9da6b76ef3f5` |
| Protected `main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| P0 tree (`HEAD:Tools/MultiRackSitkaLab`) | `f212c8f64fb28b83aa870c7b5b7c72e03051e46a` |
| P0 reference DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Independent build, test and anchor verification

All commands were executed independently from `Tools/MultiRackSitkaP1Lab` using .NET SDK `8.0.134` (resolved via `global.json`, not SDK 10) and the read-only pre-seeded `.p0ref/SitkaLab.Core.dll` (SHA-256 verified before and after; never rebuilt or modified). Raw logs were written to an external review log directory outside the repository.

| Check | Result |
| --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | PASS — 0 Warning(s), 0 Error(s) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS — 0 Warning(s), 0 Error(s) |
| `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` | PASS — 0 Warning(s), 0 Error(s) |
| `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release` | PASS — 0 Warning(s), 0 Error(s) |
| `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | PASS — 538/538 passed, 0 failed |
| `dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll` | PASS — 126/126 passed, 0 failed |
| `dotnet tests/UnityBridge.Tests/bin/Release/net8.0/UnityBridge.Tests.dll` | PASS — 809 checks + 1,778 live-marking + 65 stump species + 37 save slot guard + 49 Scenario 1 checks |
| `dotnet tests/UnityBridge.Tests/bin/Release/net8.0/UnityBridge.Tests.dll --stand` | PASS — 49/49 Scenario 1 View, Replica, Extend Treatment and live bridge checks |
| Frozen SHA-256 anchors (`build/2d-gate/frozen-anchors.json`, G3 verifier logic from `build/2d-gate.sh`) | PASS — 9/9 verified |
| Save v2 golden encoding (`PASS golden: pinned SHA-256 of the fixed Phase 2 approved sample encoding`) | PASS |
| Legacy 288-tree starter & cleared 252-tree hash `a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2` | PASS — unchanged |
| `git diff --check bf65fa217b3d4cf18456312130bb9da6b76ef3f5..3faddf8efae56fca9d34975a14a45aba28569f74` | PASS — 0 whitespace errors |
| Path fence audit (27 changed files) | PASS — strictly confined to `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi*.cs`, `Tools/MultiRackSitkaP1Lab/tests/**/*.cs`, and `Docs/Handoffs/MultiRack-Simulation-20261221/s1-stand-v2-engine/` |
| Privacy, host paths, usernames, and protected ports (`33767`, `43649`, `46593`) audit on diff and commit log | PASS — 0 hits; no listeners on protected ports |

## Requirements audit

1. **Recipe versioning, canonical bytes and backward compatibility**:
   - `ForestMakerRecipe` appends optional `startingStandVersion` last in canonical JSON only when present (`2`), omits it on legacy and custom recipes, and refuses unsupported values (`-1`, `0`, `1`, `3`, `7`, or missing `clearYear0RackCorridor`) with `StartingStandUnsupported` without mutating live session state.
   - Generator ID (`ccf-2d-forest-maker`), version (`1`), note, Save v3 `genesisRecipe` block version (`1`), old recipe bytes, 288-tree starter, cleared 252-tree starter (`a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2`), Save v2 golden, and all 9 frozen anchors remain unchanged.
   - Only fresh Scenario 1 starter and Scenario 1 Replica opt into v2 via `ScenarioOneStand.ForFreshStart`; other custom seeds and direct legacy generator calls stay unchanged.

2. **Starting stand v2 genesis and persistence**:
   - `ScenarioOneStand.BuildRack` runs after cleared starter ID assignment (`MA-A-0001..0126`, `MA-B-0001..0126`), leaving permanent ID gaps (`0070, 0087, 0098` in Rack 1; `0045, 0065, 0097` in Rack 2) with zero renumbering.
   - `Draw(label, treeId)` computes unsigned big-endian first 4 bytes of SHA-256 over ASCII `2B|20261130|923|{label}|{treeId}`.
   - Per rack, 3 broad candidates (original DBH `200..225 mm`) ordered by `U(broad)` are paired with one miss within `<= 2.85 m`, `> 6 m` from other misses, `> 3 m` from rack boundary, excluding broad stems, ordered by `U(miss)`. Broad candidates with no eligible miss neighbour (including `MA-A-0117`) are skipped in draw order until 3 pairs exist, throwing `StartingStandInvalid` if fewer than 3 pairs can be placed.
   - Resulting stand has 246 living survivors (123 per rack, `1537.5` stems/ha) with dark planted canopy (`MA-A` mean `0.009865` / max `0.035385`; `MA-B` mean `0.010262` / max `0.048135`).
   - 3 further non-broad surviving forks per rack (`DBH >= 180 mm`) are selected by `U(fork)`. Broad DBH scales by integer `(11 * originalDbhMm + 5) / 10`; heights follow `14400 + 50 * (newDbhMm - 200) + (U(h1) % 1201) + (U(h2) % 1201) - 1200 - damageMm` (damage `0 / 300 / 1500`) clamped to manifest bounds.
   - C2 equilibrium runs over all 246 survivors followed once by `Radius = C2Radius * (970 + (U(r) % 61) + bonus) / 1000` (bonus `0 / 220 / 100`).
   - Persistent `Coarse branching` and `Forked stem` Class C traits are reconstructed from the genesis recipe and tree ID across Save v3 reloads and multi-year growth (verified through year 3 with exact tree-dimension equality).

3. **Marteloscope separation and release-rival rule**:
   - Physical form (`DefectNote`), timber quality (`Quality`), automatic recommendation (`IsHabitatCandidate` / `IsCropCandidate`), and player designation (`IsHabitatTree` / `IsCropTree`) remain distinct. Class C stems are excluded from Crop Candidates and proposed Crop Trees.
   - `ClearReleaseRivals` runs after `CropCandidateSpacing.Select` and removes only automatic `IsHabitatCandidate` for dominant or co-dominant `Coarse branching` or `Forked stem` rivals (never `Trunk cavity`, never explicit `IsHabitatTree`), within `<= 3.5 m`, in the top 3 competition rank against a qualifying focal Crop (marked Crop Tree or unmarked Crop Candidate with `>= 5%` DBH advantage over every living neighbour in the rack's 8 m report), and no more than `1 m` shorter than the focal Crop.
   - Verified: `MA-A-0099` has unshielded #1 level dominant coarse rival `MA-A-0093`; `MA-A-0122` (coarse) and `MA-B-0013` (forked) retain `IsHabitatCandidate`; marking `MA-A-0093` Habitat restores permanent protection and refuses Fell with `HabitatTreeRetained`.

4. **Extend Treatment**:
   - `ProposalGenerator.Generate` selects only genuine structural Habitat Candidates (`IsHabitatCandidate` with `DefectNotes.IsHabitatStructure`) strictly `> 3.5 m` from all Crop Candidates and retained Crops across the stand (`cropAnchors`) and strictly `> max(3.5 m, releaseRadius)` from target Crops, while preserving work orders, Prune protection, 85% spacing, DBH percentile preference, and deterministic ties, with no straight-stem fallback.
   - Preview exposes `habitatReasons` (keyed by tree ID) and `habitatShortfall` alongside `habitatTreeIds`.
   - Verified: marking `MA-A-0099` Crop, `MA-A-0093` Fell, and `MA-A-0122` Habitat yields `Comparable`, 0 warnings, `MA-B-0013` (`Forked stem`), and shortfall `0`; blocking all structural candidates yields empty `habitatTreeIds`, empty `habitatReasons`, and shortfall `1`.

5. **Shared `SitkaVisualForm` resolver**:
   - Single Core resolver `SitkaVisualForm.Resolve` is shared by `MultiApi.View` (both full and compacted/projected DTOs) and `MultiApi.UnityBridge` / `MultiApi.UnityBridge.Live`, emitting optional `sitkaVisualForm` for living Sitka stems only (omitted for non-living and non-Sitka stems).
   - Verified mapping: `Coarse branching` -> `Wolf`; `Forked stem` -> deterministic `Forked` / `ForkedB` from tree ID SHA-256; `"Broken top"` -> `BrokenTop`; explicit `hasFungi: true` -> `Habitat` (`Trunk cavity` alone does not map to `Habitat`); `Straight bole` -> `CropReleased` when `CompetitionIndex == 0` or `< 0.5 * medianCi`, otherwise deterministic `CropInterior` / `CropInteriorB`; `Minor sweep` -> interior variations only. Stable across Crop/Habitat/Fell marks and identical between View and live bridge.

## Findings

No blocking or material defects found.

- **Informational (no change required)**: `SitkaVisualForm.Resolve` supports `"Broken top"` and `hasFungi: true` (both unit-tested in `ScenarioOneStandTests`), while the current stand engine does not yet emit broken-top defects or fungi flags, so both API call sites pass the default `hasFungi: false`. This matches the stated scope and keeps cavity-only stems from being misclassified as fungal habitat.
- **Unverified / out of scope for this pass**: Browser tier, JS module graph, legacy JS treatment harness (which still assumes 252 fresh trees), Unity Editor, and 3D rendering were explicitly excluded from this review pass.

## Verdict

INTEGRATION DECISION: APPROVE
