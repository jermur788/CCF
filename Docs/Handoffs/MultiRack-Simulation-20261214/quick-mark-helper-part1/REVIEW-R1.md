# Independent Re-Review (Repair 1) — Large-Stand Quick-Marking Helper, Part 1

## Review Provenance

- **Reviewed branch**: `feat/multi-2d-quick-mark-helper-core-20261214`
- **Reviewed HEAD SHA**: `4438d025177790ebf36674aea89640661c93cb69` (repair code commit `17864d243a6be0446f21f8dcd57175be568f7a3d`; previously reviewed `98f9971875ce4ebcb601a53911a53b719283a4f0`)
- **Base SHA (merge-base with `origin/integration/2d-sim`)**: `11d7467fe5ff89c5af345b418d0a4a2e293ddc67` (`origin/integration/2d-sim` tip observed at `c80a53d6489f87c8d0fe5df0b01611f8a0a71b81`, untouched)
- **Protected `origin/main` SHA**: `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified unchanged)
- **Review branch**: `review/multi-2d-quick-mark-helper-core-20261214` (prior review commit `fad37a6615c57fc2f3bd4f61d1e42bf4cf4e47ef`; `REVIEW.md` untouched)
- **Reviewer thread / conversation ID**: conversation ID `08d0b21e-f0eb-496f-8ea4-55000ee5d350` (T3 delegated thread ID: `not observable` inside reviewer runtime; dispatch sender thread `thread:delegated-task:command%3Amcp%3A0c73d1b4-31cf-4705-b63f-b2415cc1a857%3Adelegate-task%3A5b1d7804-ae8d-4935-a284-641a0f6eece4`)
- **Reviewer model / effort**:
  - Requested: Gemini 4 Neon, high
  - Selected: Gemini 4 Neon, high (observable via harness settings)
  - Resolved: not observable
  - Executed: Gemini 4 Neon, high

## Per-Finding Resolution Table

| Finding | Prior Severity | Status | Verification Summary |
|---|---|---|---|
| **F-01** | Major | **RESOLVED** | `CropCandidateSpacing.WithinMarkedFloor` (`Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/CropCandidateSpacing.cs:233-234`) was extracted and reused in `QuickMark.Propose` (`Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/QuickMark.cs:39-55`) without duplicating forestry math. Candidates are filtered in deterministic `DbhRank` order against woodland-wide existing Crop and Habitat marks plus earlier picks (`> 5.5 m`), rejecting directional Strong competitors in both directions (`rivals` and `neighbours.Any(n => selected.ContainsKey(n.TreeId))`). Zero pairs `<= 5.5 m`, zero Strong self-conflicts, and disjoint Crop/Fell sets across all measured presets (see empirical table below). |
| **F-02** | Major | **RESOLVED** | `QuickMarkTests.cs:21-26` normalises only `save.Header.SavedUtc` before `Phase1SaveCodec.Encode` without changing production save code, while keeping full committed-root reference identity, save-byte equality and annual-history checks. Passed 3/3 consecutive `--quick-mark` runs (`26/26` each). |
| **F-03** | Minor | **RESOLVED** | All four regression gaps are now directly tested and fail on plausible regressions: (1) manual Habitat mark on a ClassA Crop candidate (`QuickMarkTests.cs:95-103`), asserting it stays in `CropCandidates` yet is neither proposed nor overwritten and enforces the 5.5 m floor; (2) partial-cap prefix-stop and already-over-40% branches (`QuickMarkTests.cs:143-178`), asserting exact ranked prefix, next-stem breach, and over-budget warning; (3) pending Prune exclusion and `PreviewKey` sensitivity on an identical fence (`QuickMarkTests.cs:107-120`); (4) shared Strong rival single-order deduplication and max-contribution ordering (`QuickMarkTests.cs:122-141`) plus explicit post-stage `plan/approve` and `plan/execute` verification (`tests/quick-mark/quick-mark-api.mjs:100-110`). |
| **F-04** | Minor | **RESOLVED** | `QuickMarkProposal.PreviewKey` (`QuickMark.cs:13-16`) hashes `Fence`, `Scope`, and ordered `Racks` (including `RackIndex`, `AreaId`, Crop/Fell IDs, percentages, counts, and cap notes) with SHA-256 (64 lowercase hex chars). `MultiAreaContinuation.StageQuickMark` (`QuickMark.cs:117-126`) recomputes under the session lock and refuses missing, altered, wrong-scope, wrong-rack, or changed-proposal keys with `409 QuickMarkPreviewStale` (including for empty proposals, verified live). Server remains stateless; no client tree list is accepted. |
| **F-05** | Nit | **RESOLVED** | `QuickMark.cs:100` uses `(capped == 1 ? "removal" : "removals")`, directly exercised and asserted (`"1 removal in"`) by `QuickMarkTests.cs:173, 177`. |

## Empirical Re-Measurement (F-01 & Coverage Fallback Judgment)

Measured read-only against the Release-built `sitkap1-ui.dll` on an ephemeral port (server stopped by own PID):

| Stand / Preset | Racks | Proposed Crops (was) | Proposed Fells (Fells/Crop) | Pairs `<= 5.5 m` (was) | Min Crop Separation (was) | Skipped Rivals (was) | Avg Removal % | Non-Felled Living `> 7.0 m` from Crop | Max Dist to Crop | Remaining Candidates After Stage |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `sitka-plantation-5` | 5 | 81 (148) | 53 (0.65) | 0 (125) | 5.918 m (1.35 m) | 0 (12) | 5.61% | 11 / 981 (1.1%) | 8.02 m | 8 |
| `mixed-showcase-3` | 3 | 65 (92) | 25 (0.38) | 0 (42) | 5.521 m (1.44 m) | 0 (2) | 3.22% | 5 / 831 (0.6%) | 8.58 m | 4 |
| `practice-wood-2` | 2 | 25 (40) | 22 (0.88) | 0 (26) | 5.683 m (1.91 m) | 0 (2) | 8.40% | 5 / 277 (1.8%) | 8.39 m | 2 |
| `scenario-1-replica` (free-play replica) | 2 | 21 (34) | 17 (0.81) | 0 (21) | 5.985 m (1.97 m) | 0 (—) | 6.68% | 8 / 235 (3.4%) | 8.22 m | 5 |

- **Guided Scenario 1 tutorial** (`choice: "custom"`, non-rectangular): refused on both `/preview` and `/stage` with `409 QuickMarkUnavailable` (`"Quick-Mark is available in Woodland Builder free-play woodlands only."`). Free-play `scenario-1-replica` remains permitted per contract (`MultiApi.QuickMark.cs:20`) and satisfies the 5.5 m spacing floor (`0` pairs `<= 5.5 m`, min `5.985 m`).
- **Crop/Fell overlap and Strong self-conflicts**: `0` across all four presets; `0` Strong pairs exist at distance `> 5.5 m` across all four Year-0 presets.
- **Rack vs. stand scope**: `0` differences across all racks of all four presets.
- **Coverage fallback judgment**: Single-pass filtering over the initial `MarteloscopeRules.Assess` coverage list (without recomputing coverage fallback after each pick) is **acceptable** for Part 1. Empirically, 96.6%–99.4% of non-felled living stems remain within `7.0 m` of a proposed Crop Tree, leaving only 2–8 newly promoted fallback candidates visible on the map after staging for optional manual review (or a second pass) while avoiding automatic promotion of weaker ClassB/Subdominant stems and avoiding repeated O(N × K) full-stand spacing passes.

## Engine & Unchanged Packet Rules Audit

- **`src/Core/MultiArea/CropCandidateSpacing.cs`**: Pure extract-method refactor (`WithinMarkedFloor` + private `double` overload of `DistanceM`). IEEE-754 arithmetic and boundary predicates (`<= MarkedCropExclusionRadiusM`) at lines 139 and 187 are bit-identical to the prior code. Verified by `CPC calibration:` and `CCV neighbours:` tests (3/3) and frozen annual digests (`multi MA-E01`, 10/10).
- **`src/Core/MultiArea/Extrapolation/ProposalGenerator.cs`**: Untouched in Repair 1; all 12/12 `extrapolation:` tests pass.
- **Unchanged packet rules**: Pending-only staging with zero auto-approve/execute, preservation of manual Crop/Habitat marks and Pending orders, 40% per-rack basal-area cap including same-year cuts and pending orders, Scenario 1 guided tutorial refusal, and read-only preview all remain intact.

## Gate Results

Environment: .NET SDK `8.0.133` (pinned by `Tools/MultiRackSitkaP1Lab/global.json`), Linux Node `v26.15.0` with `NODE_OPTIONS=--no-warnings`. Pinned `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` copied read-only (gitignored, uncommitted) and hash-verified.

| Gate | Exact Command | Result |
|---|---|---|
| 1a. Solution Release build | `cd Tools/MultiRackSitkaP1Lab && dotnet build MultiRackSitkaP1Lab.sln -c Release` | **PASS** — 0 warnings, 0 errors |
| 1b. UI Release build | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 warnings, 0 errors |
| 2. Quick-Mark Core suite ×3 + frozen digests | `cd Tools/MultiRackSitkaP1Lab && for run in 1 2 3; do dotnet run --project tests/Core.Tests -c Release --no-build -- --quick-mark \|\| exit 1; done` | **PASS** — Run 1: `26/26` (0 failed); Run 2: `26/26` (0 failed); Run 3: `26/26` (0 failed). Includes 10 Quick-Mark tests, 3 `CPC`/`CCV` spacing tests, 12 `extrapolation:` tests, and `multi MA-E01` (10/10 frozen annual digests). |
| 3. Quick-Mark API harness | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/quick-mark/quick-mark-api.mjs` | **PASS** — `12/12 passed` on ephemeral port `45805` (server stopped by own PID; reserved ports `:33767`, `:43649`, `:46593` untouched) |
| 4a. Diff fence | `git diff --name-only 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..4438d025177790ebf36674aea89640661c93cb69` | **PASS** — 11 files, all strictly within allowed paths (`src/Core/MultiArea/**`, `src/Ui/MultiApi.QuickMark.cs`, `src/Ui/MultiRoutes.cs`, `tests/Core.Tests/**`, `tests/quick-mark/**`, `Docs/Handoffs/MultiRack-Simulation-20261214/quick-mark-helper-part1/**`) |
| 4b. Whitespace / conflict check | `git diff --check 11d7467fe5ff89c5af345b418d0a4a2e293ddc67..4438d025177790ebf36674aea89640661c93cb69` | **PASS** — 0 issues |
| 4c. Pinned DLL SHA-256 | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| 4d. Privacy / host-path grep | Added-line grep over `11d7467f..4438d025` for host paths, drive roots, usernames | **PASS** — 0 matches |

**Skipped per review packet**: browser/Chromium, `Phase1Save.Tests`, `view25d-slice`, `selftest.sh`, full `2d-gate.sh`, Unity.

## New Findings

None.

---

```
INTEGRATION DECISION: APPROVED
Blockers: 0  Majors: 0  Minors: 0  Nits: 0
```
