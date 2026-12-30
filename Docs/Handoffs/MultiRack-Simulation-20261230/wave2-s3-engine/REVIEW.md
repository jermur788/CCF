# Scenario 3 bare-ground woodland engine review

Independent G2 acceptance and G3 measurement review on `review/engine-scenario3-bare-ground-woodland-v1-20261230`. The checkout was clean. Reviewed HEAD `a9c46595e74e1b479bfc3dc001e9d0b7375695be` has merge base and task context `3d7717ef99caf153d17a70c7e1c7824c25d16bf3`. Only the handoff and ledger changed after `b1efd1015`. Source paths below are relative to `Tools/MultiRackSitkaP1Lab/`.

| Owner requirement | Result | Evidence |
|---|---|---|
| Deterministic bare ground and unplanted 4 m racks from Year 0 | MET | The generator produces active unplanted racks. An independent projection check found no planted centres in actual strips across ten bearings. B2 concerns the state comparison used to verify this. |
| Six species, row and group layouts, separate soil, moisture and exposure feedback | MET | Both layouts exercised. SiteCompatibility returns separate establishment and growth tiers, reasons, tied limiting factors and peatland caution. No biodiversity score. |
| Annual grass and bramble pressure, maintenance, cleaning, pre-commercial thinning and isolated draws | NOT MET | B1 makes bramble ineffective. B3 gives incorrect thinning explanations. Cleaning and thinning windows, stable replay and the separate RNG families passed inspection and tests. |
| Pure engine and unchanged save schema | MET | The only production diff outside Establishment registers three salts in RngSalts.cs. No existing stand calls the module. No UI, save, Phase1, Unity, package or reference changes. |

## Independent checks

- SDK `8.0.133`, `dotnet build MultiRackSitkaP1Lab.sln -c Release -nodeReuse:false` produced 0 warnings and 0 errors.
- `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` printed `652/652 passed, 0 failed`. The Python check from run_stage_G3 in build/2d-gate.sh read this run's log and printed `9/9 frozen SHA-256 anchors verified`.
- **NOTE** The standalone G6 script reported `F1=1 F2_unlisted=0 RNG=0`. Its sole hit was Guid.NewGuid at src/Core/Saves/SaveV3Slots.cs:242. Compare the blob at both revisions with git rev-parse. Both are `d5a8912918b171ee8cf6a1bd278648c613b3ae6d`. This remains a separate existing gate failure.
- Scratch public API probes printed `10 orientations placed=3238 refusals=12 OK`. A concave field spanning negative coordinates used bearings 0, 7, 23, 37, 89, 90, 137, 182, 251 and 359 degrees, 7.3 m first rack offset, 1.3 m row offset and 3 by 5 groups. Reversing the ring, species orders and seed sources, then clearing caller lists, preserved the Year 0 and managed Year 14 fingerprints. Counts balanced with partial orders. Combined clearance, weeding, cleaning in Years 4 and 5 and thinning in Years 8 and 12 replayed with the minimum integer seed.
- Refusals covered duplicate, missing, null and already removed IDs, invalid spacing including integer extremes, unknown species, missing orders or boundary and an oversized grid. A refused thinning left the starting fingerprint unchanged. A tree selected for both thinning and weeding was removed once and excluded from the weeded count.
- Scratch mutation control passed 31/31 with `--scenario3`. Removing standing.Add(seedling) in NaturalRegrowth.cs failed the Year 14 pin (30/31). The two mutations below survived. No production or test edits were made on the review branch.
- Checked calibration labels and tables against the handoff, the weed trial at Docs/Research/UnderstoreyRecruitment/Model2Trial.md lines 23–25 and first thinning guidance in the growth composite lines 174–175. The six-species transfer and provisional tiers are identified as calibration. No independent biological validation.

## Blocking findings

### B1 — Bramble cannot change survival or growth

**BLOCKING** · src/Core/Establishment/EstablishmentRules.cs:30–32,110–132 and EstablishmentYear.cs:66–70,96,147–148. The larger pressure wins. Grass starts ahead, recovers faster and has an equal or higher target on every soil. Weeding reduces both by the same fraction.

For each soil, start grass at half its target and bramble at zero. Enumerate masks 0 through 16383 for Years 1–14. For each set bit, integer-divide both covers by ten before comparing. Then add the integer part of 60% and 30% of the respective remaining gaps. Across 98,304 schedules the largest pre-loss bramble minus grass was zero. This covers every living planted stem's possible treatment history. Natural stems ignore both.

Replace the annual call at line 70 with `WeedEffectPermille(now with { BramblePermille = 0 })`. All 31 tests still pass. Scenario3YearlyTests.cs:77 constructs a bramble-dominant stem unreachable through planting and annual work. Make bramble consequential under a reachable calibrated condition and test a change in survival or growth through Advance.

### B2 — Equal fingerprints can predict different rack membership

**BLOCKING** · src/Core/Establishment/EstablishmentFingerprint.cs:26–29, BareGroundSite.cs:119–129 and BUILD-HANDOFF.md:44. The fingerprint rounds rack endpoints to millimetres while the strip test uses their original precision. The claimed whole-state comparison loses information.

Use FieldRequest() from Scenario3EstablishmentSupport with boundary (0,0), (18000,0), (18000,40000), (0,40000) in mm, bearing zero and default offset. Compare RackSpacingMm 17999 and 18000. Both bare prints are `c0ccfebb560151801c8446633b90944e83ba1ba915da01add9767b1858964983`. The actual centrelines are 8999.5 and 9000 mm. IsInRack(11000,1000) returns false and true. Planting Rows(Sitka) places 140 and 120 respectively.

Repeat with FieldRequest(1000) for both, leaving birch and alder enabled. The two starting prints again match. Advance with no jobs and seed 113. Year 1 alder S3-N-01-002-002 at (11000,13347) has InRack false versus true, changing eligibility for clearance. Preserve exact layout inputs or lossless geometry in the fingerprint and test this pair before updating any pins.

### B3 — Thinning reports a taller cut tree as shorter

**BLOCKING** · src/Core/Establishment/EstablishmentOperations.cs:123,164–166 and tests/Core.Tests/Scenario3YearlyTests.cs:214–217. The protected-species override works, but the preview always attributes automatic thinning to a shorter cut tree.

Using Scenario3EstablishmentSupport, call `Run(Planted(0, Sitka, OakId), 7, 7, _ => WeedAll)`. Preview Year 8 with MinimumSpacingMm 2500 and only OakId protected. The first removal, S3-P-000001, is a 3870 mm spruce. Its kept neighbour S3-P-000021 is a 2456 mm oak 2000 mm away. The reason is ShorterThanNearbyKeptTree. In 189 of 195 removals the cut tree was at least as tall as the kept one. Replacing the reason at line 123 with RegrowthInRack still passed 31/31. Report protection or a neutral spacing reason where height does not explain the cut. Assert the reason for protected neighbours and equal-height ties.

## Limits and decision

No browser, Unity, selftest, full 2D gate, post-integration run, cross-platform replay or exhaustive RNG output analysis. The review checked key construction and existing callers. Grid coordinates and action dimensions are integers, so NaN does not enter those requests. Owner calibration and G4 integration remain outstanding.

INTEGRATION DECISION: This commit is unfit to combine into integration/2d-sim until B1–B3 are repaired and independently rechecked, with the owner retaining the integration decision.

VERDICT: NEEDS CHANGES
