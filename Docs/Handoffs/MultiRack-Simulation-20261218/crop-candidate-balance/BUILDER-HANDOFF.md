# Crop Tree candidate balance

Builder on `feat/multi-2d-crop-candidate-balance-20261218`. Base `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.

## Audit before selection changes

I inspected the actual starter (seed 20261130) and Working Mixed Forest preset (seed 20261202) with no orders or marks, at creation and after five annual advances. I compared the assessment, pocket drops and fallback promotions against living neighbours in the shared horizontal frame. The approximate 20 vs 26 cm report has no supplied ID. The following are measured examples of the mechanism.

* Scenario 1, Year 0. MA-A-0118 (17.30 cm, ClassA, Subdominant) was 7.34 m from pocket leader MA-A-0092. The 7 m fallback promoted it. Clean MA-A-0110 (23.60 cm, ClassA, CoDominant) just 3.03 m away had lost to that leader at 4.87 m. MA-A-0124 (22.20 cm, ClassA, CoDominant) at 3.12 m missed the 22.50 cm cut. Both stronger stems already had radial cover. MA-A-0122 (21.20 cm, ClassC, CoDominant) at 3.35 m really had coarse branching.
* Scenario 2, Year 0. MA-A-0019 (24.00 cm, ClassA, Subdominant) was a fallback beside MA-A-0013 (26.60 cm, ClassC, CoDominant) 1.75 m away. The latter meets the 26.60 cm diameter cut but has coarse branching and belongs on the Habitat shortlist. The existing tree diagnostic carries that note through the view API. Separately, MA-A-0176 (28.00 cm, ClassA, CoDominant) and MA-A-0179 (31.20 cm, ClassA, Dominant) were both pocket selections, 2.64 m apart. The separate Scenario 2 display rule hides MA-A-0019 and MA-A-0176.
* Scenario 2, Year 5. MA-A-0198 (21.54 cm, ClassA, Subdominant) was a fallback despite MA-A-0206 (27.54 cm) at 2.48 m and MA-A-0193 (28.04 cm) at 2.85 m, both ClassA CoDominant below the 29.11 cm cut. MA-B-0100 (25.03 cm, ClassA, Subdominant) was a fallback 3.06 m from MA-B-0109 (30.50 cm, ClassA, CoDominant), dropped by MA-B-0121. No mark or Fell exclusion caused these cases.

The baseline Release UI and Debug Core test builds had zero warnings and errors. Core passed 507/507. With the new tests and unchanged Core, four checks failed as intended. Scenario 1 had two local bypass pairs at Year 0, Scenario 2 had zero at Year 0 and three at Year 5. The respective Year 0 counts of empty sliding windows with a safe option were 66 and 166. No window lacked a safe stem.

## Builder result

Final implementation commit `5e4425f74d40e355cd2c9724b8fbe0adb385fe20`. The final handoff-only commit is the direct child of that SHA on this feature branch. Resolve its full ID with `git log -1 --format=%H -- Docs/Handoffs/MultiRack-Simulation-20261218/crop-candidate-balance/routing-ledger.jsonl` on the builder branch. The coordinator receives the exact tip separately because a commit cannot include its own SHA.

The revised selection promotes MA-A-0110 instead of MA-A-0118 in Scenario 1, and MA-A-0193 and MA-B-0109 instead of MA-A-0198 and MA-B-0100 respectively at Scenario 2 Year 5. There are zero local bypasses on either stand at both ages. MA-A-0013 remains excluded. Its `DefectNote` reads `Coarse branching` and its quality is ClassC. Core and both read-only DTO paths already carry the diagnostic. No API edit was needed.

### Selection rules

All thresholds below are **[GAMEPLAY CALIBRATION]**. These rules only affect derived advice and downstream choices such as Quick-Mark preview. They do not change manual marking permissions, growth, competition, mortality, regeneration, RNG streams, save data or frozen anchors.

* Stage A keeps the pooled top 20% DBH cut including ties, ClassA and Dominant or CoDominant. Each 5 m pocket retains its leader and up to two alternatives at least 90% as thick with equal or better vigor. Marked Crop Trees count as cover and retain their own base flag. No new suggestion may lie within 5.5 m of a mark. Both stages exclude Fell orders, Habitat marks and Habitat candidates. The old base pass allowed a Habitat mark even though the old fallback excluded it.
* Both stages compare every available ClassA Dominant or CoDominant neighbour across rack boundaries within 3.2 m, even below the pooled cut. A stem at most 85% of that neighbour's diameter loses. Larger DBH wins, then ordinal ID. A suppressed, defective, protected, queued or spacing-blocked neighbour cannot displace a sound choice.
* Stage B first retains 7 m radial coverage. Where an uncovered weaker stem would win, the stronger neighbour can return even if a pocket dropped it. The residual radial pass keeps 5.5 m from current cover. The established radial safety minimum still permits ClassB minor sweep in a poor patch. The three ClassB choices on the two starting stands are identical to the base. No new rack promotion accepts a defect.
* Stage B then splits every run of at least eight consecutive living, non-Fell stems in a single rack, increasing Z then ordinal ID, including both ends. A candidate or designated Crop Tree breaks a run. Recheck both sides after each promotion. Extra rack choices require ClassA, unsuppressed vigor, the local comparison above, and more than 8 m from marks. This last clearance is specific to extra suggestions. Repeated refilling at 5.5 m drove an exhaustive starter sweep to 25.43% basal area and 7 m gave 24.83%. At 8 m it stays under the unchanged 22.5% test ceiling.
* To favour choices visible in the Working Mixed Forest guide, first prefer a stem without any living neighbour at least 10% thicker within 3 m. This soft preference applies to rack fills on all stands. Then prefer the central three or four positions (within 1.5 indices of the middle), expanding outward if necessary. Break ties by vigor, DBH descending and ordinal ID. The 3 m preference never overrides safety or the 3.2 m exclusion.

### Core measurements

Each cell gives candidate count / longest consecutive empty run, including rack ends. Both years have no interventions.

| Scenario | Rack | Year 0 base | Year 0 revised | Year 5 base | Year 5 revised |
| --- | --- | --- | --- | --- | --- |
| 1 | A | 19 / 17 | 28 / 7 | 20 / 18 | 28 / 7 |
| 1 | B | 15 / 20 | 25 / 7 | 15 / 20 | 25 / 7 |
| 2 | A | 35 / 16 | 52 / 7 | 29 / 15 | 44 / 8 |
| 2 | B | 28 / 19 | 45 / 7 | 27 / 14 | 35 / 7 |
| 2 | C | 33 / 21 | 48 / 7 | 29 / 15 | 36 / 7 |

Zero fillable empty eight-stem windows remain. Neither starting stand has a safety exception. At Year 5, one Scenario 2 rack A window from MA-A-0183 to MA-A-0192 contains seven minor sweeps and one suppressed straight stem (MA-A-0189). None meets the straight, unsuppressed rack minimum.

**Display limitation.** Scenario 2's existing `MultiApi.Habitat.cs` filter checks all living neighbours regardless of quality. Applying its condition to measured Year 0 rows predicts 47 / 10, 45 / 7 and 48 / 7 on racks A, B and C respectively. Seven overlapping rack A windows remain empty on display. Four have no stem that the filter would show. In the other three the sole displayable stem, MA-A-0223 (24.4 cm), loses to nearby MA-A-0227 (29.4 cm). Display filtering is outside the authorised API edit scope. These are computed projections, without browser verification.

### Scope and verification

Changed `CropCandidateSpacing.cs` and the rack input in `Marteloscope.cs`. Added `CropCandidateBalanceTests.cs` and registered it in `Program.cs`. Updated the independent selection oracle, fixed-count expectations and mark assertions in `CropCandidatePocketTests.cs`, `CropCandidateCoverageTests.cs`, `EngineFoundationTests.cs` and `QuickMarkTests.cs`. The 20% cap applies to base eligibility. Extra choices may move when a Fell order changes the rack sequence. Tests still compare the whole set to the oracle and enforce the existing thinning limits.

SDK 8.0.134 used the supplied ignored P0 reference. Its SHA-256 verified as `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Run from `Tools/MultiRackSitkaP1Lab` with temporary directories outside the repository.

```bash
export DOTNET=$(command -v dotnet)
(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj
dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll
dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj
```

Frozen and determinism checks in Core include the pinned P0 source/blob checks, model0 F-01/F-02, crown C2-01, S4 V-01/V-02 and R-02, S5-01 F-01, S5-07A G-01 purity, S5-10 D-01, P2-01 F-01, P2-10 D-01 through D-04, Forest Maker P2A-02 and P2A-03/04 anchors 10–11, Year 0 rack legacy and zero-drift tests, BFD-07 and DXC-08/10. P1-SL save integration and Quick-Mark state, RNG and history checks also run in the full Core suite.

From the repository root, expect a clean whitespace check, only the eight C# files above and the two handoff files, and no privacy matches (grep exit 1). The privacy expression is shell-escaped here to keep this document itself free of the scanned strings.

```bash
git diff --check 4a8786bad1482feb60e3abf364122dad0ccfc4a5..HEAD
git diff --name-only 4a8786ba..HEAD
git diff 4a8786ba..HEAD | grep -iE '/h[o]me/|j[e]r|m[u]rph|pr[o]ton'
```

No Unity or serialized asset edits. Browser suites, tree packing, packaging self-test and Unity were intentionally skipped. Independent review, publication by the coordinator and integration remain pending. No push, pull request or merge by the builder.

The implementation passed both builds with zero warnings and errors, Core 516/516 including nine new balance cases, and Phase 1 Save 104/104. The guarded starter sweep removed 19.24% with two competitors per Crop Tree and 11.28% with one. The exhaustive two-competitor sweep removed 21.79% (26 Crop Trees, 52 Fells). The independent review should use the exact handoff tip and its post-commit rerun reported alongside this file.
