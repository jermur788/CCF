# BUILD HANDOFF: Crop Tree candidate pocket capping (Wave 1, Lane A, engine only)

**Status:** implemented on the feature branch and pushed. Not reviewed, not integrated. An independent reviewer creates the review branch.

| Item | Value |
|---|---|
| Objective | Cap each tight pocket of Crop Tree candidates to its top 1–3 closely matched contenders. Clear the candidate flag from stems inside an already-designated Crop Tree's spacing zone. |
| Repository | CCF (GitHub `origin`), lab `Tools/MultiRackSitkaP1Lab` |
| Base | `261074a0ef766c20a7968a56d368b851952671a1` (`origin/integration/2d-sim` head; unchanged after the start-of-task fetch) |
| Branch | `feat/multi-2d-candidate-pocket-capping-v1` (new) |
| Last code commit | `13970bec89fc80c0337a4f5b489ffc377ddd5a5c` (tests). The Core commit before it is `62d5b05e`. |
| Handoff commit | This file and `evidence/` are committed **on top of** `13970bec` in a separate docs-only commit. The final branch SHA is reported in the return message and by `git ls-remote`. |
| Toolchain | .NET SDK 8.0.134 (`dotnet --version`), Ubuntu WSL, Linux-filesystem worktree |

## 1. Diff scope (`git diff --numstat 261074a0..13970bec`)

| + | − | File |
|---:|---:|---|
| 148 | 0 | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/CropCandidateSpacing.cs` (new) |
| 40 | 17 | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs` |
| 4 | 1 | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Habitat.cs` (doc comment only) |
| 451 | 0 | `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/CropCandidatePocketTests.cs` (new) |
| 33 | 5 | `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/EngineFoundationTests.cs` |
| 1 | 0 | `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (registers the new suite) |

The handoff commit adds only `Docs/Handoffs/MultiRack-Simulation-20261211/candidate-pocket-capping/**`.

Nothing was changed under `src/Ui/**`, `src/Core/Saves/**`, `build/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref`.

## 2. Design as implemented

**Pipeline.** `MarteloscopeRules.Assess` now computes the final `IsCropCandidate` as:

1. base eligibility (unchanged);
2. designated-zone exclusion;
3. pocket capping.

The refined result is written into `MarteloscopeTreeAssessment.IsCropCandidate` itself. That keeps every reader in agreement with no UI change: map halos (`MultiApi.View.cs`), the candidate list (`CropCandidates`, `GetCropTreeCandidates`) and the stepper. No positional parameter of either assessment record was added, removed or reordered.

**New file `CropCandidateSpacing.cs`.** It contains:

- `CropCandidateSpacing.Select(IReadOnlyList<CropCandidateStem>)`: a pure static function;
- `CropCandidateSpacingCalibration`: the constants;
- the internal diagnostics record `CropCandidateSelection`, holding `BaseEligibleIds`, `ZoneExcludedIds`, `Pockets` (leader → kept/dropped) and `CandidateIds`.

`MarteloscopeRules.AssessWithCropSelection(...)` returns the assessment together with those diagnostics. `Assess` delegates to it and returns only the assessment.

**Base eligibility is untouched.** That covers the DBH cut, vigor, quality, overrides and `CropCandidateMinDbhCm`. Spacing only ever clears a flag; it never sets one.

**Designated-zone exclusion.** A base-eligible, undesignated stem within `MarkedCropExclusionRadiusM` of any other designated stem is cleared.

- The radius test is inclusive (`≤`) on horizontal distance `sqrt(dx² + dz²)`, computed in double precision from the float X/Z.
- A designated stem in any area has a zone, so zones work across racks.
- A designated Crop Tree keeps its own base flag. It is never excluded and takes no part in pockets.
- A designated ID that is not living is absent from the assessed rows, so it has no zone.
- Habitat marks have no effect on crop candidates.

**Pocket capping**, over the remaining pool:

1. Order the pool by score: DBH descending, then ordinal TreeId.
2. The first unassigned stem leads a pocket. The pocket contains every unassigned pool stem within `PocketRadiusM` of the leader (inclusive).
3. Keep the leader. Then, in score order, keep the first `MaxContendersPerPocket − 1` members that are closely matched: DBH ≥ `CloseMatchMinDbhRatio` × the leader's DBH (inclusive) **and** vigor the same or better. Dominant counts as better than CoDominant.
4. Every member is now assigned. Members not kept lose the flag.

**Determinism.** The selection has no RNG, clock, I/O or mutation. Score order is a total order, so the result does not depend on input or area order, and every tie falls to the ordinal TreeId.

**Final constants.** All are the packet defaults and none was tuned. Each is labelled `[GAMEPLAY CALIBRATION]`. They are decision-support declutter rules, not measured silvicultural or grading rules, and no ecological citation is claimed.

| Constant | Value |
|---|---|
| `PocketRadiusM` | 5.0 |
| `MaxContendersPerPocket` | 3 |
| `CloseMatchMinDbhRatio` | 0.90 |
| `MarkedCropExclusionRadiusM` | 8.0 (declutter radius just inside a 10–12 m mature Crop Tree spacing target) |

**Why no tuning:** the Scenario 1 measurement showed no concrete problem:

- each rack keeps 14–19 candidates;
- the 5 m disc maximum fell from 8 to 3 at Year 0;
- the closest surviving pair is 1.97 m apart, which is legitimate (leader plus matched contender).

**Docs updated.** These comments no longer say crop candidates are "location-blind":

- the `Marteloscope.cs` header;
- the `CropCandidateTopDbhFraction` doc (now marked "base eligibility only");
- the `CropCandidates` summary;
- the `MarteloscopeRules` class and `Assess` summaries;
- the `GetCropTreeCandidates` doc.

Habitat candidates keep their location-blind wording.

## 3. Scenario 1 starter stand: before / after

The stand is 40 × 40 m, 2 racks, pure Sitka, age 25, 1800/ha, seed 20261130, with the `ClearYear0RackCorridor` opt-in applied by `CreateSession`. It has 252 living stems at Year 0.

| Year | Before total (A / B) | After total (A / B) | Max survivors in a 5 m disc, before → after |
|---|---|---|---|
| 0 | **51** (26 / 25) | **31** (17 / 14) | 8 → 3 |
| 5 | **49** (26 / 23) | **33** (19 / 14) | 7 → 4 |

- **"Before" really is the base engine's output.** A throwaway probe, built outside the repository, ran once against an untouched `git archive` of `261074a0` and once against this branch. At both Year 0 and Year 5, the base engine's candidate ID list is **identical** stem for stem to this branch's `BaseEligibleIds` (`evidence/05-scenario1-measurement.txt`).
- **Pockets at Year 0:** 24 pockets. 18 keep 1, 5 keep 2 and 1 keeps 3. The largest pocket had 6 members. There are 0 zone exclusions, because the stand is unmarked. Year 5: 25 pockets, keeping 18 / 6 / 1.
- **The disc measurement is a measurement, not an assertion.** At Year 5 a survivor-centred disc can hold 4. That is allowed: the cap applies per leader-centred pocket, and a survivor disc can overlap two neighbouring pockets.
- **Cross-rack:** after capping, the closest rack-A to rack-B candidate pair is 10.16 m apart, so no candidate-to-candidate pair lies within 8 m across the strip. The nearest stems are 6.6 m apart (A max X 16.72 m, B min X 23.32 m). The real-session cross-rack test therefore marks a living rack-A stem within 8 m of a rack-B candidate. Candidate-to-candidate clearing across racks is proven by a synthetic two-area `Assess` input.
- **Assertion values:** the starter test pins the exact measured per-rack counts at Year 0 and Year 5. The stand is fully deterministic, and existing tests already pin its genesis hash and counts. So the floor *is* the measured value, and a deliberate future stand or calibration change must update these numbers knowingly.

## 4. Tests

**Totals:** base **463/463 passed, 0 failed**. Final **476/476 passed, 0 failed**.

- 13 new `CPC …` tests were added.
- One existing test was renamed and rewritten as specified.
- No other test's name, body or expectation changed (`evidence/08-test-name-diff-base-vs-final.txt`).

New tests in `CropCandidatePocketTests.cs`, mapped to packet §6:

1. **Calibration pin:** the four constants equal the literals above.
2. **Dense pocket (§6.1):** an 8-stem pocket within 3 m keeps exactly `P01,P02,P04` (leader plus top two matched) and drops `P03,P05,P06,P07,P08`. This is checked both through the pure function and end to end through `MarteloscopeRules.Assess`. In the `Assess` case, `ClassA` + vigor overrides make the pocket stems base-eligible, and 42 `ClassB` filler stems set the DBH cut. Assertions are on exact IDs and on both the row flags and the list.
3. **Variants (§6.2):**
   - three matched → top two kept;
   - one matched → 2 survive;
   - none matched → 1 survives;
   - a 39.9 cm CoDominant beside a 40 cm Dominant leader is not matched;
   - a Dominant beside a CoDominant leader is matched;
   - 18.0/20.0 = 0.90 exactly is matched, while 17.99 is not, even with room in the pocket.
4. **Determinism (§6.3):**
   - equal DBH → the lower ordinal ID leads;
   - reversed, rotated and re-sorted input, and a repeat call, all give an identical result, with full diagnostics compared;
   - reversed area order on the starter gives identical rows and diagnostics, both unmarked and marked;
   - the session read equals the pure assessment.
5. **Radius boundaries (§6.4):**
   - a stem at exactly 5 m joins the leader's pocket, while 5.001 m leads its own;
   - exactly 8 m from a designated stem is excluded, while 8.001 m is not;
   - the designated stem keeps its flag and is in no pocket;
   - a non-eligible designated stem gains no flag;
   - a designated ID that is not living has no zone.
6. **Cross-rack zone, synthetic:** a mark in MA-A clears an MA-B candidate 6 m away, and a Habitat mark on the same stem clears nothing.
7. **Mark → clear, unmark → restore (§6.5), on the starter.** The test marks the candidate with the most candidates inside 8 m. Then:
   - the mark keeps its flag;
   - no other candidate lies within 8 m, checked on both `GetCropTreeCandidates()` and the `ReadMarteloscope()` rows;
   - at least one earlier candidate was cleared;
   - list, rows and oracle agree;
   - after `UnmarkCrop`, the set is exactly the pre-mark IDs.
8. **Cross-rack on the starter (§6.5):**
   - it asserts the measured fact that no cross-rack candidate pair lies within 8 m;
   - it marks a living rack-A stem within 8 m of a rack-B candidate, and that candidate is cleared from both the rows and the list;
   - unmarking restores it.
9. **Starter counts (§6.6), Year 0 and Year 5:**
   - exact before/after counts per rack;
   - the base-eligible set equals an in-test base rule;
   - every survivor is base-eligible;
   - no pocket keeps more than 3;
   - at least one pocket was capped;
   - every row equals the oracle.

**Independent oracle:** `CropCandidatePocketTests.Oracle` is a naive O(n²) re-implementation of §5.2–5.3. It repeatedly takes the best remaining stem and removes its whole pocket from the pool, and it never calls the production function.

**Existing EF-R3 tests (§6.7), in `EngineFoundationTests.cs`:**

- *"EF-R3 candidates: crop/habitat filters are exact…"* (name unchanged):
  - the exact base-rule check is kept, now against the engine's `BaseEligibleIds`;
  - the per-row final crop flag is asserted against the oracle;
  - a new check confirms spacing never adds a flag;
  - the habitat assertions, the ordinal checks and the negative cases are unchanged.
- *"EF-R3 candidates: location-blind and independent of marks…"* is **renamed** to *"EF-R3 candidates: independent of reads and area order; a Crop mark clears its 8 m zone, a Habitat mark changes nothing"*. The old "marking does not change the candidate set" assertion is replaced by the specified behaviour:
  - the marked tree keeps its flag;
  - its 8 m zone is clear;
  - the set equals the oracle;
  - a Habitat mark on another candidate changes nothing.

  The "mark shows on the row" and area-order assertions are kept.

## 5. Checks

Evidence paths are relative to this folder. Home-directory prefixes in evidence output were replaced with `~/`.

| # | Check | Exact command (in `Tools/MultiRackSitkaP1Lab`) | Result | Evidence |
|---|---|---|---|---|
| 1a | Base build at `261074a0` | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | PASS: 0 Warning(s), 0 Error(s) | `evidence/01-base-build.txt` |
| 1b | Base Core tests | `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | PASS: 463/463 passed, 0 failed | `evidence/02-base-core-tests.txt` |
| 2 | Final build | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | PASS: **0 Warning(s), 0 Error(s)** | `evidence/03-final-build.txt` |
| 3 | UI consumer compile check (read-only; no UI edits; UI not run) | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS: 0 Warning(s), 0 Error(s) | `evidence/04-ui-compile-check.txt` |
| 4a | Packet test command | `dotnet test tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **Did not execute the suite.** Test Run Aborted: testhost could not find `Microsoft.Win32.Registry` 5.0.0. The suite is a custom console runner, not a VSTest assembly. Output recorded verbatim. | `evidence/06-final-dotnet-test.txt` |
| 4b | Established runner | `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | PASS: **476/476 passed, 0 failed**, exit 0 | `evidence/07-final-core-tests.txt` |
| 5 | Scenario 1 measurement (base vs branch probe) | throwaway probe outside the repo (see §3) | Base list == branch base-eligible list at Y0 and Y5 | `evidence/05-scenario1-measurement.txt` |
| 6 | Test-name diff | diff of sorted test names, 02 vs 07 | +13 CPC, 1 renamed EF-R3, no other change | `evidence/08-test-name-diff-base-vs-final.txt` |
| 7 | Fence audit | `git diff --name-only 261074a0..HEAD`, `git diff --check 261074a0..HEAD`, `sha256sum .p0ref/SitkaLab.Core.dll`, `git status --porcelain`, `ss -ltn` | See `evidence/09-fence-audit.txt`, run after the handoff commit | `evidence/09-fence-audit.txt` |

## 6. Not tested (explicitly skipped by the packet)

- The UI itself.
- Any browser or Playwright run.
- `node` tests.
- `build/2d-gate.sh` and `build/2d-gate/selftest.sh`.
- Unity.

The UI was only compiled.

## 7. Residual risks and assumptions

**Verified facts**

- **All areas share one coordinate frame.** `AnnualTree.XM/ZM` are built from the experiment-frame millimetre positions (`MultiAreaExperiment.cs` `new AnnualTree(tree.TreeId, …AxisBits(tree.XMm)…, …AxisBits(tree.YMm)…)`). Area polygons tile in that same frame (for example, the test `TwoSquares` uses A at 0–20 m and B at 20–40 m). The corridor readout documents "the same frame as every tree's XM / ZM". On the starter, rack X ranges are disjoint (A 0.75–16.72 m, B 23.32–39.24 m).
- **No frozen anchor or baseline mentions candidates.** No growth, save or RNG path reads `IsCropCandidate`. It is consumed only by the UI DTOs and the candidate lists. Every pre-existing anchor, fingerprint, save and growth test passes unchanged.
- **Save compatibility is unaffected.** Candidates are recomputed on every read and never saved, and `src/Core/Saves/**` is untouched.

**Gameplay calibration**

- The four constants in §2 are gameplay calibration.
- Pocket membership is greedy and leader-centred. A survivor-centred 5 m disc can therefore hold more than 3 survivors where pockets abut (measured maximum: 4 at Year 5).

**Assumptions and notes for the reviewer**

- **Stale UI wording.** The UI comments in `src/Ui/MultiApi.Habitat.cs` (lines 6 and 115), `src/Ui/multi/multi.html:622` and `src/Ui/multi/main.js` (lines 915 and 1097) still describe the candidate list or stepper as "location-blind". They were out of fence for this lane and are comment-only, but a UI-lane follow-up should reword them.
- **Behavioural change.** Marking a Crop Tree now changes the candidate list and halos: stems within 8 m of the mark drop out, and they return on unmark. This supersedes the old EF-R3 "marks never change candidates" behaviour, as the packet intends. Any UI copy that says otherwise is out of date.
- **Exact count pins.** The starter count pins (Y0 26/25 → 17/14; Y5 26/23 → 19/14) will need a deliberate update if the starter stand, growth or the R1 vigor/quality rules change.
- **Rounding at the radius boundary.** Distances use `Math.Sqrt` in double precision from float coordinates. Boundary tests use float-exact offsets (5.0, 8.0). On real stands, a pair whose true separation differs from the radius only in the last ulp could fall either side, and the oracle uses the same arithmetic, so it agrees.
