# Scenario 3 bare-ground woodland engine independent re-review

Reviewed feature `7f48b0f879eb0bbd540e831842029dfddf7789ba` against base `3d7717ef99caf153d17a70c7e1c7824c25d16bf3`. Last code and tests were at `2c0c6b22474f4ea1cb5a032a60d6742ba6d19909`. Clean review HEAD `57872e09f3e9c53662b66c3144356f26eae16124` differed only in REVIEW-round0.md and the ledger. This review covers the repairs since `a9c46595e` and their regression risks. Source paths are relative to `Tools/MultiRackSitkaP1Lab/`.

All three engine repairs passed. One false claim about automatic thinning remains in the handoff. A documentation correction is sufficient.

## Findings

**BLOCKING D1 — The handoff promises a spacing result that protection can prevent.** BUILD-HANDOFF.md:75 says one tree is cut whenever two are too close. In src/Core/Establishment/EstablishmentOperations.cs:24–25,129–136,175–179 the automatic pass always keeps protected trees. A Stand Map relying on that wording could promise a minimum distance that the preview cannot deliver.

Using Scenario3EstablishmentSupport, run `Run(Planted(0, OakId), 7, 7, _ => WeedAll)`. Call `SelectThinning` with `MinimumSpacingMm = 2500`, `ProtectedSpeciesIds = new[] { OakId }` and no named stems. S3-P-000001 and S3-P-000002 stand 2,000 mm apart. All 386 living oaks remain and the preview reports zero cuts. Document that named cuts happen first, then all remaining protected trees stay, even when too close to each other. The spacing pass removes unprotected candidates too close to a tree already kept. Preserve the engine behaviour.

## Owner requirements

| Requirement | Result | Evidence |
|---|---|---|
| Deterministic Year 0 bare ground with unplanted 4 m racks | MET | Rack edge and mouth tests passed. Independent field checks excluded planted centres and confirmed rack membership for clearance. Regrowth can arrive later. B2 passed. |
| Six species in groups or rows with honest site feedback | MET | Exercised both layouts with Sitka spruce, Sessile oak, European beech, Scots pine, Downy birch and Common alder. Soil and exposure tables agree with SiteCompatibility. Moisture uses SpeciesMoistureTable. Separate reasons and tied limits remain, with no biodiversity score. |
| Annual weeds and maintenance, cleaning, pre-commercial thinning and isolated draws | MET | B1 and B3 passed. Cleaning accepted Years 4–5 and thinning Years 8–12 before the Year 15 calibration. Three dedicated keyed draws remain confined to establishment. Existing stand callers are unchanged and all anchors match. D1 affects documentation. |
| Pure engine and unchanged save schema | MET | All 19 feature paths are permitted. Only three salt registrations extend production code outside Establishment. No UI, Phase1, save, Unity, package or reference edits. |

## Independent gates

- SDK `8.0.133`. Release build with `dotnet build MultiRackSitkaP1Lab.sln -c Release -nodeReuse:false` returned `0 Warning(s)` and `0 Error(s)`.
- `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` printed `656/656 passed, 0 failed`.
- The Python body of run_stage_G3 from build/2d-gate.sh read this run's log and printed `9/9 frozen SHA-256 anchors verified`.
- Scratch control with `--scenario3` returned `35/35 passed, 0 failed`. No pre-feature test changed beyond registration and the optional filter. The revised weed test replaces synthetic checks with reachable annual states. Direct coverage of a natural stem artificially carrying weeds was dropped. Natural stems cannot acquire that state through these operations.

## Repair checks

**B1 FIXED** — src/Core/Establishment/EstablishmentYear.cs:70,94–102 and EstablishmentRules.cs:38–39,84–85,125–132. Grass leads at planting. The separate 1,000 and 1,500 mm escape heights let bramble dominate later. The new grass threshold and zero deep-peat bramble target are labelled Calibration. Replacing the annual argument with `now with { BramblePermille = 0 }` gave `32/35 passed, 3 failed` on survival, the direct bramble comparison and the Year 14 pin.

On a 100 m square with FieldRequest defaults, oak rows, seed 7 and no weeding, Year 6 moist mineral survival was 1,045 of 1,650 versus 1,129 when bramble was reset before each Advance. Deep peat gave 200 in both runs. All six soil percentages matched the handoff. Across six species, six soils, seeds 1, 7, 113 and 20261230 and Years 1–6, neglect never beat Years 1–3 weeding on living count or mean living height in 864 paired observations. No neglected survivor died in its weeded counterpart. This is a sample, not a universal growth guarantee under changing crowding.

**B2 FIXED** — src/Core/Establishment/BareGroundSite.cs:60 and EstablishmentFingerprint.cs:23–37. Exact spacing and half-millimetre offset join the canonical boundary, bearing, site classes, regrowth, year and all stored stem fields. On the 18 by 40 m rectangle from the origin, bearing zero and default offset, 17,999 and 18,000 mm gave distinct bare and Year 1 prints and 140 versus 120 Sitka placements. With regrowth 1000 and seed 113, S3-N-01-002-002 was outside versus inside. Across bearings 0, 17, 89, 137 and 270, spacings 17,994–18,006 and offsets default or 8,999–9,001, 260 requests gave 245 distinct prints. All 15 equivalent inputs produced identical planted Year 1 futures under the same seed and actions. No other lost input found.

The normal threaded test passed with altered number formatting. A scratch build with invariant-only mode disabled also gave identical full prints for each spacing across en-IE, ar-SA, tr-TR and fr-FR.

**B3 FIXED** — src/Core/Establishment/EstablishmentOperations.cs:134–136,175–191. The original seed 7 spruce now makes way for a protected oak. Starting from `Planted(800, Sitka, OakId, BeechId, Pine, Birch, Alder)`, use seeds 1, 7, 113 and 20261230 and weed Years 1–3. At each year separately try clearance plus cleaning (1,500 and 2,500 mm) or clearance plus thinning (2,500 mm, first two living non-rack IDs named, oak and birch protected except seed 1). Check each reason against the original living stems, distances and retained IDs. The 9,198 removals comprised 2,286 rack, 423 near planted, 13 too close to regrowth, 40 named, 3,422 shorter, 3,008 protection and six equal-height decisions. All agreed, including 1,600 natural stems in thinning. Reversing names and protections preserved results. All 84 out-of-window calls refused and all starting prints stayed unchanged.

**Year 14 pin justified** — tests/Core.Tests/Scenario3YearlyTests.cs:15,23–29,353–367. With the managed seed 20261230 run, restoring the 1,500 mm grass threshold and v1 formatter reproduced `1aa0dd6a…7edd4`. The repaired weed rule under v1 gave `3c7ecb74…92dda`. The repaired rule under v2 gave the new pin `b29ee2ef562153e10cc5f61ea1be1f236272363de8ff776f239e2ae54f382dac`.

**NOTE — Trial reproducibility** at BUILD-HANDOFF.md:137–152. The 2 m by 2 m figures describe the planting grid. Specify group dimensions, regrowth and thinning year separately. A 100 m square with FieldRequest defaults, species in table order, GroupSize(4,4) and seed 7 reproduced both Year 5 rows. With birch and alder arrival chance 100 per thousand and Year 9 thinning, the planted cuts also matched the trial log at 665 and 915. With zero arrivals those counts were 649 and 906.

## Limits

No browser, Unity, selftest, full 2D gate, integration run, cross-platform replay or biological validation. Only the bramble mutation was rerun independently from the builder's fault list. The reported G6 hit at src/Core/Saves/SaveV3Slots.cs:242 is unchanged from base (identical blob `d5a8912918b171ee8cf6a1bd278648c613b3ae6d`). G6 was not rerun. Calibration and final integration remain owner decisions.

INTEGRATION DECISION: Hold this commit from integration/2d-sim until the handoff corrects D1, then leave the decision to combine to the owner.

VERDICT: NEEDS CHANGES
