# Independent review of the core speedup

Reviewed `f1b8914e290ec7c63104364d8f9d2a15a751a841` against `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`. The last commit changes only the handoff. All paths are in scope.

## Blocking findings

Both damaged-save probes used a 40 × 40 m pure Sitka stand with two racks, age 45, 900 stems/ha, economy and WindthrowV1. Change the indicated field on MA-A-0001 at year zero, capture a checksummed v3 save, decode and restore it. Both engines accepted these saves.

1. **Blocking — a large crown disappears from light and ground calculations.** With seed 54 and CrownRadiusM = 1e10f, the first rack's first 2.5 m light cell reads 0 on base and 0.5563907 on candidate. The composite readout hashes differ. A 100 m control matches. In CanopyLightGrid.cs lines 113–120 the upper bound overflows an int and the empty-box check discards the tree before the oversized-stamp fallback. Check bounds in double before conversion or send unsafe trees to the ordered overflow list.
2. **Blocking — calm years bypass an earlier failure.** With seed 42 and XM = 1e10f, advance once. Base throws InvalidOperationException (“Sequence contains no elements”) with zero draws. Candidate advances with one draw. With DbhCm also zero, base still throws the same exception while candidate throws P1Refusal InvalidTreeInput. WindstormStep.TryPrevalidate accepts finite coordinates whose grid cell or neighbouring indices overflow. Fall back to the full context path before any later validation or roll for unsafe cells.
3. **Blocking — the opening-decay test passes without decay.** In an isolated source copy replace only the calm branch's DecayOpenings(state.RecentOpenings) with state.RecentOpenings. All five perf-core tests passed on the unchanged build and on this mutation. They also passed a second scratch build that retained the old LastResolvedStormYear on calm years and changed the InvalidTreeInput message to “wrong detail ” plus the tree ID. Check refusal text and order as well as code. PerfCoreEngineTests.cs lines 214–216 check only the resolved year after a later storm. Assert a nonempty opening map after year 1, each remaining cell and its exact decayed bits after years 2 and 3, and the resolved year after each advance.

## Independent checks

Release Core built cleanly. All 160 additional stand-year comparisons matched across ten years each. Seed 54 gave victims in years 2 and 5 on 2/5/10 racks, pure and mixed, plus five-rack birch/alder. Also ran storms off, Scots pine, hillside and a custom L-shaped woodland with terrain. Compared draw keys, selected annual, tree, UI, assessment and quote fields, normalized save bytes and serialized 5 m canopy reports. Ordinary edge and outside positions matched. Duplicate IDs failed save validation on both builds. Negative height, zero diameter and multiple invalid trees gave matching first refusals with zero draws.

Three alternating Release pairs used separate processes, seed 311, storms on and DOTNET_TC_QuickJit=0. Each loaded Core SHA-256 matched its source DLL (base ddaf85f3b1d0, local rebuild 17e8cf24b3ba, prefixes). Median milliseconds, base → candidate. Growth and advance span ten years. Stage 4 and Assess are separate year-zero measurements.

| Racks and mix | Advance | Adult growth | Stage 4 | Assess | Cold UI |
|---|---:|---:|---:|---:|---:|
| 2 mixed | 44.27 → 30.82 | 4.31 → 4.36 | 1.90 → 1.89 | 2.37 → 2.30 | 21.05 → 17.74 |
| 5 mixed | 390.99 → 197.24 | 29.64 → 17.91 | 8.23 → 2.92 | 12.55 → 7.47 | 134.12 → 64.09 |
| 5 Sitka | 375.65 → 171.62 | 28.54 → 13.50 | 7.95 → 2.90 | 11.93 → 7.21 | 133.12 → 63.75 |
| 10 mixed | 1475.09 → 703.90 | 119.50 → 119.75 | 18.87 → 4.08 | 29.72 → 14.65 | 328.18 → 118.81 |
| 10 Sitka | 1457.40 → 595.57 | 118.08 → 30.50 | 18.88 → 4.06 | 28.79 → 13.74 | 332.07 → 116.87 |

No noticeable slowdown reproduced. These runs do not establish the cause of the builder's timings.

Reviewed cache keys, restore clearing and the storm input path. Genesis already evaluates rack geometry. I did not reproduce a malformed polygon through a real load. I did not rerun the full suites, nine frozen anchors, v2 loads, a 5 m annual simulation, Windows, Unity or browser checks.

INTEGRATION DECISION: NEEDS CHANGES
