# Independent re-review of the core speedup

Reviewed `f48b91ca81ea2e513b9a9c6cf7f38b04dd0576ff` (code `4cbc602f352293a6ab05577dc5f595569a600271`) against `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`. The first review returned NEEDS CHANGES on `f1b8914e290ec7c63104364d8f9d2a15a751a841`. All changes are in scope. The review merge differs from the repair only in this report and the ledger.

## Timing

One Release pair on Linux, seed 311, storms on, separate processes with `DOTNET_TC_QuickJit=0`. Loaded Core SHA-256 prefixes matched the source DLLs, base `ddaf85f3b1d0` and repaired `ceb60c6b6195`. Milliseconds from base to repair. The first map read used a separate fresh stand.

| Racks and mix | Ten years | First map read |
|---|---:|---:|
| 5 mixed | 394.3 → 199.5 | 133.2 → 67.2 |
| 5 Sitka | 380.9 → 177.5 | 130.3 → 66.6 |
| 10 mixed | 1481.4 → 704.1 | 326.0 → 124.9 |
| 10 Sitka | 1446.9 → 587.7 | 323.1 → 124.0 |

## Earlier blockers

For the first two checks I edited MA-A-0001 at year zero in a 40 × 40 m pure Sitka stand with two racks, age 45, 900 stems/ha, economy and WindthrowV1. I captured, decoded and restored checksummed v3 saves on each build.

1. **Fixed.** Seed 54 with `CrownRadiusM = 1e10f` now gives light 0 with three contributors in the first 2.5 m cell on both builds. The grid clips before converting to integers.
2. **Fixed.** Seed 42 with `XM = 1e10f`, alone or with `DbhCm = 0`, throws `InvalidOperationException` (“Sequence contains no elements”) on advance with zero draws on both builds. The unsafe coordinate forces full preparation before the roll.
3. **Fixed.** Seed 311, two mixed racks, age 50 and 900 stems/ha gave matching resolved years and opening bits after v3 reloads in years 1–4. All 32 openings persisted through years 2 and 3. Release Core.Tests built cleanly and `--perf-core` passed 9/9. Five separate scratch mutations each failed the tests. I removed calm-year decay, kept the previous resolved year, changed the InvalidTreeInput detail, excluded neighbours exactly 8 m away and reversed storm contexts.

## Other checks

No new findings. All 44 base and repair comparisons matched across the two-rack stand, five mixed racks, a custom L-shaped four-rack woodland with terrain and ten synthetic mixed racks (v2, storms off). Forty saves loaded. Four duplicate-ID cases failed save validation identically. I compared ground, 5 m canopy reports, Marteloscope assessments, one advance, draw keys, exceptions and normalized save bytes.

I traced the early roll through context creation and adapter validation. The guard checks all tree IDs, bounds living inputs and checks terrain and the same polygon and cell rules used for light. Nine direct lattice checks covered both grid sizes, unsupported spacing, shared or missing cells, duplicate racks, missing custom geometry markers, reversed vertices and empty input. Across 8,000 shuffled targets, competition bits, neighbour counts and cross-border counts matched full scans with duplicate IDs, dead trees, extreme coordinates and distances around 8 m. I also reviewed release-rival ordering and fallback scans.

I did not rerun the full suites, frozen anchors, full damaged-value matrix or repeated timings. I tested invalid polygons directly, outside save loading. I did not run Windows, browser or Unity checks.

INTEGRATION DECISION: APPROVED
