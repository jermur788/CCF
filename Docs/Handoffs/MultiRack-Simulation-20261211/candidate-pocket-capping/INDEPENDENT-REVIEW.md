# INDEPENDENT REVIEW: Crop-Tree Candidate Pocket Capping (Wave 1, Lane A — Engine Only)

## 1. Review Metadata & Scope

| Item | Value |
|---|---|
| Reviewer route | Google / Gemini 4 Neon (High) via Antigravity harness in T3 Code |
| Author route (per commit trail) | Claude Opus 5.5 (different model family) |
| Freshness & independence | Fresh review session asserted by the coordinator (not independently proven); no author reasoning beyond the committed repository artifacts and handoff packet was shared. Read-only toward code; isolated detached Linux-filesystem worktree created at the exact candidate SHA. |
| Repository | CCF (`origin`), lab `Tools/MultiRackSitkaP1Lab` |
| Base | `261074a0ef766c20a7968a56d368b851952671a1` (`origin/integration/2d-sim` head) |
| Reviewed feature branch & SHA | `origin/feat/multi-2d-candidate-pocket-capping-v1` @ `a2fc87982bb54b64c5bd6c0c2d3c8a1d9edaa05c` |
| Review branch | `review/multi-2d-candidate-pocket-capping-v1` (branched from `a2fc87982bb54b64c5bd6c0c2d3c8a1d9edaa05c`) |
| Author handoff inspected | `Docs/Handoffs/MultiRack-Simulation-20261211/candidate-pocket-capping/BUILD-HANDOFF.md` and `evidence/` |
| Toolchain verified | .NET SDK `8.0.134`, Ubuntu WSL |

**Changed file scope (`git diff --name-only 261074a0..a2fc8798` — 16 files total):**
- Engine (`src/Core/MultiArea/`):
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/CropCandidateSpacing.cs` (new, +148)
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs` (+40/−17)
  - `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Habitat.cs` (+4/−1, doc comment only)
- Tests (`tests/Core.Tests/`):
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/CropCandidatePocketTests.cs` (new, +451)
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/EngineFoundationTests.cs` (+33/−5)
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (+1)
- Handoff & evidence (`Docs/Handoffs/MultiRack-Simulation-20261211/candidate-pocket-capping/`):
  - `BUILD-HANDOFF.md` and `evidence/01-base-build.txt` through `evidence/09-fence-audit.txt` (10 files)

All 16 files lie strictly inside the allowed write fence. Zero files changed under `src/Ui/**`, `src/Core/Saves/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, or the strategic roadmap.

---

## 2. Commands Run & Exact Results

Every check below was executed directly by this reviewer in the isolated WSL worktree (home-directory prefixes normalised to `~/`).

| # | Command | Exact Result |
|---|---|---|
| 1 | `git -C <repo> config --get core.worktree` | `(unset)` |
| 2 | `git -C <repo> fetch origin` & `git -C <repo> ls-remote origin refs/heads/main refs/heads/integration/2d-sim refs/heads/feat/multi-2d-candidate-pocket-capping-v1 refs/heads/review/multi-2d-candidate-pocket-capping-v1` | `main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`; `integration/2d-sim` = `261074a0ef766c20a7968a56d368b851952671a1`; `feat/multi-2d-candidate-pocket-capping-v1` = `a2fc87982bb54b64c5bd6c0c2d3c8a1d9edaa05c`; review branch absent prior to push |
| 3 | `git -C <repo> worktree add --detach <review-worktree> a2fc87982bb54b64c5bd6c0c2d3c8a1d9edaa05c` | Detached worktree created cleanly at `a2fc8798` |
| 4 | Copy read-only `.p0ref` & `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match; ignored by `.gitignore`) |
| 5 | `git diff --name-only 261074a0 a2fc8798` | 16 files, all within allowed fence; 0 under `src/Core/Saves/**` or forbidden paths |
| 6 | `git diff --check 261074a0 a2fc8798` | Exit 0, clean (no whitespace errors) |
| 7 | Personal-name grep across `git log --format="%H %an %ae %cn %ce %B" 261074a0..a2fc8798` and `git diff 261074a0 a2fc8798` | 0 matches |
| 8 | `ss -ltn \| grep -E ':(33767\|43649\|46593)\b'` | No listeners; all three protected ports free |
| 9 | `dotnet --version` | `8.0.134` |
| 10 | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | Exit 0: `Build succeeded. 0 Warning(s), 0 Error(s)` |
| 11 | `dotnet test tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` (owner packet command) | Exit 1 (`Test Run Aborted.`): VSTest testhost cannot load `Microsoft.Win32.Registry` `5.0.0` from `testhost.deps.json` because `SitkaP1.Core.Tests` is a custom console runner, not a VSTest assembly (pre-existing repository setup; matches handoff) |
| 12 | `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` (custom runner) | Exit 0: `476/476 passed, 0 failed` |
| 13 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (read-only consumer compile check) | Exit 0: `Build succeeded. 0 Warning(s), 0 Error(s)` |
| 14 | Sorted `PASS` test-name diff between base (`evidence/02-base-core-tests.txt`, 463 lines) and live review run (476 lines) | +13 `CPC ...` tests, 1 renamed `EF-R3` test (updating the superseded mark-invariance test to the new 8 m clearing behaviour), 0 other test changes or removals |
| 15 | External read-only probe (`/tmp/ccf_review_probe`, deleted after run) built once against untouched `git archive 261074a0` and once against `a2fc8798` | Reproduced Scenario 1 Year 0 & Year 5 counts, stem-for-stem base-eligible equality, full pocket breakdown, dead/orphan designated ID handling in `MarteloscopeRules.Assess`, and 10-step sequential mark/unmark restoration |
| 16 | `grep -rn 'location-blind' Tools/MultiRackSitkaP1Lab/src/Core/` | 4 matches, all accurately referring only to Habitat candidates (`Marteloscope.cs:7,168,189`, `MultiAreaContinuation.Commands.Habitat.cs:85`) |

---

## 3. Reproduced Scenario 1 Counts & Gameplay Sanity

Measured directly by an independent external probe comparing untouched `git archive` of `261074a0` (base) against `a2fc8798` (candidate) on the Scenario 1 starter stand (40 × 40 m, 2 racks, PureSitka, age 25, 1800/ha, seed `20261130`, `ClearYear0RackCorridor` applied by `CreateSession`):

| Year | Living | DBH Cut (cm) | Base Total (MA-A / MA-B) | Candidate `BaseEligibleIds` vs Base Engine | Final Total (MA-A / MA-B) | Max in 5 m Survivor Disc (Base → After) |
|---:|---:|---:|---|---|---|---:|
| 0 | 252 | 22.5 | **51** (26 / 25) | **IDENTICAL** stem-for-stem | **31** (17 / 14) | 8 → 3 |
| 5 | 250 | 24.98511 | **49** (26 / 23) | **IDENTICAL** stem-for-stem | **33** (19 / 14) | 7 → 4 |

### Pocket-size & contender breakdown (reproduced directly)

| Year | Total Pockets | Singleton Pockets (size 1) | Multi-Stem Pockets (size ≥ 2) | All Pockets Kept (1 / 2 / 3) | Multi-Stem Pockets Kept (1 / 2 / 3) | Max Pocket Size |
|---:|---:|---:|---:|---|---|---:|
| 0 | 24 | 10 | 14 | 18 / 5 / 1 | **8 / 5 / 1** | 6 |
| 5 | 25 | 11 | 14 | 18 / 6 / 1 | **7 / 6 / 1** | 6 |

**Gameplay sanity observations:**
1. **Both racks remain well populated and distributed:** 17 candidates on Rack A and 14 on Rack B at Year 0 (19 and 14 at Year 5) across a 0.16 ha (40 × 40 m) stand — ample choice for a 10–12 m mature Crop Tree spacing target.
2. **Dense clusters cap cleanly to 2–3 contenders:** The two largest Year 0 pockets (6 stems each) cap cleanly to **3** on Rack A (`MA-A-0057`: keeps `MA-A-0057`, `MA-A-0055`, `MA-A-0060`; drops `MA-A-0062` by cap-at-3, `MA-A-0065` by worse vigor, `MA-A-0054` by ratio+vigor) and **2** on Rack B (`MA-B-0085`: keeps `MA-B-0085`, `MA-B-0093`; drops 4 CoDominant neighbours).
3. **Collapse-to-1 rate in smaller pockets:** Counting all 24 Year 0 pockets, 18 keep 1 — of which 10 are isolated singletons and **8 of 14 multi-stem pockets (57%)** collapse to 1 (at Year 5: **7 of 14, 50%**). Every leader of all 14 multi-stem pockets at both Year 0 and Year 5 is `Dominant`, and **16 of 20 dropped stems at Year 0** (13 of 16 at Year 5) pass `DBH ≥ 0.90 × leader DBH` but are dropped solely because `CoDominant` is lower vigor than `Dominant`. This follows the settled design rule (`contender.Vigor <= leader.Vigor`) verbatim and aligns with §2.1 ("or 1 if the leader clearly outclasses nearby neighbours"); see non-blocking finding `F-02`.
4. **Sequential marking & unmarking declutter:** Marking 10 candidates sequentially across Rack A and Rack B reduced active unmarked candidates smoothly (`29 → 26 → 24 → 21 → 17 → 16 → 14 → 12 → 11 → 9`) with zero 8 m zone violations at every step, and unmarking all 10 restored the exact 31 Year 0 candidates.

---

## 4. Code, Contract & Test Audit Summary

- **Algorithmic & boundary accuracy (`CropCandidateSpacing.cs`, `Marteloscope.cs`):**
  - Inclusive radii (`<= 8.0` for designated-zone exclusion, `<= 5.0` for pocket membership), inclusive close-match threshold (`>= 0.90 * leader.DbhCm` and `contender.Vigor <= leader.Vigor`), and max-3 cap (`kept.Count < 3` with leader already in `kept`) are free of off-by-one errors.
  - Designated Crop Trees keep their own base flag (`CropCandidateSpacing.cs:89-93`) and never enter pockets; non-base-eligible designated Crop Trees still exclude undesignated candidates within 8 m (`CropCandidateSpacing.cs:81,94-95`) and never gain `IsCropCandidate = true` (`CropCandidateSpacing.cs:88`, `Marteloscope.cs:289-290`).
  - Distance is horizontal `(XM, ZM)` in `double` precision over one shared woodland frame across all areas (`CropCandidateSpacing.cs:131-136`).
  - `MarteloscopeRules.AssessWithCropSelection` filters `if (tree.IsLiving)` (`Marteloscope.cs:216`), so dead/felled or orphan IDs in `CropTreeIds` cast no exclusion zone (independently verified by external probe).
  - Pure and deterministic: total sort order (`DbhCm` descending, `TreeId` ordinal ascending), zero RNG/clock/I/O/area-order dependence.
  - Habitat candidates, growth, mortality, crown, light, regeneration, saves, and frozen anchors are completely untouched.
- **UI consumer contract audit (read-only):**
  - `MarteloscopeTreeAssessment` and `MarteloscopeStandAssessment` positional shapes are unchanged.
  - `src/Ui/SitkaP1.Ui.csproj` compiles with 0 warnings and 0 errors.
  - Inspected `src/Ui/MultiApi.View.cs:367,381,433`, `src/Ui/MultiApi.Habitat.cs:135-139`, `src/Ui/multi/map/view25d/turntable.js:481-483` (`tree.isCrop` checked before `cropCandidateIds`), and `src/Ui/multi/store.js:980-983` (`rootKey()` includes `planStateRevision`, so `MarkCrop`/`UnmarkCrop` automatically invalidate the UI candidate cache).
- **Test quality & oracle independence:**
  - `CropCandidatePocketTests.Oracle` is an independent naive `while (remaining.Count > 0)` implementation using its own `IndependentCut`, `BaseRule`, and `Dist`, never calling `CropCandidateSpacing.Select`.
  - All §2-required claims (dense 7–8 tree pocket capping to 2–3 contenders, close-match preservation vs weaker-tail dropping, mark/unmark clearing & restoration, Scenario 1 per-rack candidate distribution, and exact frozen anchors) are proven with exact `TreeId` and row-flag assertions.
  - Existing `EF-R3` tests were not weakened: the base-rule and habitat assertions remain intact, and the superseded "marking does not change candidates" assertion was cleanly replaced with the specified 8 m zone clearing, oracle match, and Habitat-mark no-op assertions.

---

## 5. Findings

### Blocking Findings

None.

### Non-Blocking Findings

#### F-01 (Non-blocking — Test-hardening follow-up): Vacuous sub-assertion for non-living designated IDs
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/CropCandidatePocketTests.cs:337-338` (and handoff claim at `Docs/Handoffs/MultiRack-Simulation-20261211/candidate-pocket-capping/BUILD-HANDOFF.md:136`).
- **Concrete failure scenario:** Lines 337–338 call `CropCandidateSpacing.Select(new[] { Stem("S", 0f, 0f, 30f) })` with no dead tree and no designated ID anywhere, asserting `"a designated ID that is not among the living stems has no zone"`. If a future edit to `MarteloscopeRules.Assess` mistakenly included felled (`IsLiving == false`) trees in `cropStems` or resolved `CropTreeIds` against dead trees, this assertion would still pass.
- **Evidence:** Direct inspection of `CropCandidatePocketTests.cs:337-338`. Production behaviour in `Marteloscope.cs:216` (`if (tree.IsLiving)`) was independently verified by this reviewer's external probe passing a felled `AnnualTree` (`D_DEAD`, 2 m from `S1`) and an orphan ID (`GHOST_ORPHAN`) in `CropTreeIds` to `MarteloscopeRules.AssessWithCropSelection` (`S1.IsCropCandidate = True`, `D_DEAD_found = False`, `ZoneExcluded = 0`). Because production behaviour is correct and all §2-required tests are genuinely proven, this is non-blocking.
- **Minimal follow-up:** Replace lines 337–338 with a `MarteloscopeRules.Assess` check that passes a felled `AnnualTree` (with `AnnualDeath` set) within 8 m of a living candidate plus its ID in `CropTreeIds`, asserting the living candidate remains flagged.

#### F-02 (Non-blocking — Gameplay calibration observation): Strict vigor match collapses 57% of Y0 multi-stem pockets to 1
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/CropCandidateSpacing.cs:142-144`.
- **Concrete scenario:** In Scenario 1 Year 0, 8 of 14 multi-stem pockets (57%) — and 7 of 14 (50%) at Year 5 — keep only the Dominant leader because nearby Class A CoDominant stems with 91.6%–97.9% of the leader's DBH fail `contender.Vigor <= leader.Vigor` (16 of 20 dropped stems at Year 0 and 13 of 16 at Year 5 pass the 0.90 DBH ratio and are dropped solely for vigor).
- **Evidence:** Independent Scenario 1 probe output in §3 above. This matches the settled design rule (`contender.Vigor <= leader.Vigor`) verbatim, dense 6-stem pockets still cap cleanly to 3 (Rack A) and 2 (Rack B), and both racks retain 14–19 well-distributed candidates.
- **Minimal follow-up:** No engine change required now; observe during UI playtesting whether a Dominant leader should continue to suppress close-DBH CoDominant neighbours or whether playtesting wants more 2-contender local choices.

#### F-03 (Non-blocking — Out-of-fence UI follow-up): Stale "location-blind" UI comments
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Habitat.cs:6,115`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:622`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:915,1097`.
- **Concrete scenario:** Comments in `src/Ui/**` still describe Crop candidates / the candidate stepper as "location-blind", which is now true only of Habitat candidates.
- **Evidence:** `grep -rn "location-blind" src/Ui/` (also transparently flagged in `BUILD-HANDOFF.md:214`). Correctly untouched here due to the engine-only write fence.
- **Minimal follow-up:** Reword those comments in the next UI-lane pass.

#### F-04 (Non-blocking — Tooling note): `dotnet test` command aborts on custom console runner
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/SitkaP1.Core.Tests.csproj`.
- **Concrete scenario:** Running `dotnet test tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` aborts in VSTest testhost (`Microsoft.Win32.Registry` 5.0.0 missing) because the test suite is a custom console executable invoked via `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll`.
- **Evidence:** Observed directly in Check #11 (exit 1) and Check #12 (exit 0, `476/476 passed, 0 failed`). Pre-existing repository setup, not introduced by this branch, and accurately reported in `BUILD-HANDOFF.md:183-184`.

---

## 6. Not Verified (`NOT TESTED`)

Explicitly skipped per the review packet:
- Browser / Playwright end-to-end tests and live UI rendering of halos/stepper;
- `node` UI tests;
- `build/2d-gate.sh` and `build/2d-gate/selftest.sh`;
- Unity Editor import, compilation, or runtime playtests.

The UI project was verified by read-only Release compilation (`0 Warning(s), 0 Error(s)`) and source inspection only.

---

## 7. Integration Decision

All owner requirements (§2), settled design contracts (§3), determinism guarantees, fence constraints, Release builds, and `476/476` Core tests pass with zero blocking findings.

INTEGRATION DECISION: APPROVED
