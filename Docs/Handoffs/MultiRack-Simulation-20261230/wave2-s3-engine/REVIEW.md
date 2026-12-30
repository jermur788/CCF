# Scenario 3 bare-ground woodland engine independent review after repair 2

Reviewed feature `62a920ee9fb5b9615405b51549611ea67d9df334` against base and packet context `3d7717ef99caf153d17a70c7e1c7824c25d16bf3`. The clean checkout on `review/engine-scenario3-bare-ground-woodland-v1-20261230` at `871472282fb5d4a518bad2e69e7f2ed0a5356c30` added only the two previous reviews and ledger entries to the feature. This is a bounded G2 and G3 review.

Both `git diff --name-only 2c0c6b224 62a920ee9` and `git diff --name-only 7f48b0f87 62a920ee9` returned only BUILD-HANDOFF.md and routing-ledger.jsonl in this handoff directory. Code, comments and tests are identical to round 1. The 19 base-to-feature paths comprise those two files and, under `Tools/MultiRackSitkaP1Lab/`, 12 files in `src/Core/Establishment/`, `src/Core/RngSalts.cs` and four files in `tests/Core.Tests/`. No path outside scope. The base-to-feature whitespace check passed.

## D1 fixed

No blocking findings. BUILD-HANDOFF.md now matches EstablishmentOperations.cs lines 119–136 and 168–191. Named cuts precede spacing. Every remaining protected candidate stays. The engine considers other candidates by descending height, planted origin first for equal heights, then ordinal ID. Only a strictly closer already-kept neighbour causes a spacing cut.

Reproduced with `Run(Planted(0, OakId), 7, 7, _ => WeedAll)` and a Year 8 preview at 2,500 mm. S3-P-000001 and S3-P-000002 stood 2,000 mm apart. Protecting oak gave zero cuts among 386 living trees. Naming the first protected oak gave precisely one NamedByForester cut. Removing protection with no names gave 224 cuts.

## Owner requirements

| Requirement | Result | Carried from REVIEW-round1.md | Independent evidence this round |
|---|---|---|---|
| Deterministic Year 0 bare ground and unplanted 4 m racks | MET | Field checks and B2 verified rack membership and exact fingerprints. | Edge, mouth, replay and fingerprint tests passed. The hectare trial lost 850 of 2,500 places to racks and planted 1,650. A 500 mm first row offset reduced losses to 550. |
| Six species in rows or groups with separate site advice | MET | Both layouts and species tables checked for all six species. | Reran both layout tests and site matrix checks. PlantingLayout uses independent group dimensions and original grid indices across racks. SiteCompatibility lists all tied limits below good, gives separate habitat and other unsuitable-site advice and adds no biodiversity score. |
| Annual weeds, maintenance, cleaning, pre-commercial thinning and isolated draws | MET | B1 and B3 passed, including 9,198 removal checks and window refusals. | Replayed both trials and D1. Work-window tests passed for cleaning in Years 4–5 and thinning in Years 8–12. Checked the three keyed draw families and reran the Year 14 pin. |
| Pure engine and unchanged save schema | MET | Existing stand callers and save code unchanged. | Inspected all changed paths and the three salt registrations. No UI, save, Unity, package or reference changes. The source scan passed. |

## Other repair claims

- Validated request refusals preserve the input state. Null top-level objects raise ordinary exceptions. BareGroundSite follows rack strips past the capped mouths. Cleaning excludes racks and uses inclusive planted clearance before optional spacing. Named thinning in racks is refused. In a seed 7 run from `Planted(1000)` to Year 7, Year 8 clearance removed all 95 standing rack stems and 18 new ones arrived in racks that year.
- EstablishmentYear reduces weeds to 10% with integer truncation before losses and regrows weeds on surviving planted trees that year. Grass and bramble fade separately. NaturalRegrowth scales arrival chance by the worst establishment tier before checking free space. Soil and exposure provenance agrees with the calibration labels.
- Replayed the first trial on a 100 m square from the origin with FieldRequest defaults, birch alone at 100 per thousand, species in table order, 4 by 4 groups, 2 m grid and seed 7. Both Year 5 percentage rows matched. An alder reached 1,050 mm in Year 1 with weeding. The pre-repair annual rules from `a9c46595e` gave 992 neglected planted survivors at Year 5 versus 1,180 now. Year 9 spacing at 2,500 mm with no protection cut 665 of 1,180 unweeded and 915 of 1,508 weeded planted trees.
- Replayed the oak-only trial without arrivals, resetting bramble before each annual step for the control. Year 6 survival percentages in soil-table order were 66, 63, 37, 38, 19, 12 with bramble and 71, 68, 41, 38, 19, 12 without. Both rows match.

## Non-blocking findings

- **NOTE — Stand Map explanations.** Read “nearest kept tree” in the context of the preceding “already kept” rule. Use the returned KeptStemId. In the unweeded Year 9 trial S3-N-02-013-012 yielded to S3-P-001084 at 2,354 mm. S3-N-08-013-012 at 1,637 mm was kept later. Recomputing proximity from the final preview would point at a different, shorter tree. The reason is correct at selection time.
- **NOTE — Respace summary.** EstablishmentOperations.cs lines 162–164 omit the protected bypass. The protected-pair replay demonstrates the exception.
- **NOTE — MinimumSpacingMm summary.** Lines 18–22 describe priority but could explicitly say two protected trees both stay. The adjacent ProtectedSpeciesIds contract and corrected handoff make this clear.
- **NOTE — EstablishmentRules class summary.** Lines 8–11 overstate rounding independence. Inspect PlantingLayout.GridPlaces, BareGroundSite.ToMm and SiteCompatibility.TierPermille for floating-point conversion and rounding. Integer rule units and repeatable local results do not prove cross-platform equivalence.
- **NOTE — Isolation check scope.** Scenario3YearlyTests.cs lines 386–398 search C# source for three literal patterns and skip generated bin and obj directories. This supports the handoff's source-text claim. It cannot prove the absence of every possible indirect call. No existing stand use found.

## Independent gates and limits

From `Tools/MultiRackSitkaP1Lab/` with SDK `8.0.133` and node reuse disabled, the following checks passed.

- `dotnet build MultiRackSitkaP1Lab.sln -c Release -nodeReuse:false` returned `0 Warning(s)` and `0 Error(s)`.
- `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` returned `656/656 passed, 0 failed`, including 35 Scenario 3 passes. The separate `--scenario3` run returned `35/35 passed, 0 failed`.
- The Python body of run_stage_G3 in build/2d-gate.sh read this run's full log and returned `9/9 frozen SHA-256 anchors verified`.

No browser, Unity, selftest, full 2D gate, G6 rerun, complete mutation campaign, cross-platform check, biological validation or integration run. The previously reported G6 hit at src/Core/Saves/SaveV3Slots.cs line 242 has identical base and feature blob `d5a8912918b171ee8cf6a1bd278648c613b3ae6d`. Calibration approval, publication, dashboard synchronization and post-integration verification remain outside this local review.

INTEGRATION DECISION: This feature commit is fit to combine into integration/2d-sim if the owner chooses to proceed.

VERDICT: APPROVED
