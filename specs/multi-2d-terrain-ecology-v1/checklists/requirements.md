# Terrain Ecology V1: Acceptance Checklist

- **Spec ID:** SPEC-multi-2d-terrain-ecology-V1
- **Spec status:** VERIFYING (repair 1 after the first independent review; re-check open)
- **Implementation under test:** `feat/multi-2d-terrain-ecology-engine-20261225`, code commit `b7f542175`
- **Date:** 2026-12-25

Test names: `TE` in `tests/Core.Tests/TerrainEcologyTests.cs`, `SI` in `tests/Core/Terrain/SiteTests.cs`, `S` in `tests/Phase1.Save.Tests/TerrainSaveTests.cs`, `EG` in `tests/Core/ElevationGridRoutes/Program.cs`.

- [x] FR-1 / AC-1 Flat and version 1 woodlands unchanged. Evidence: TE-01, S4, same printed hashes as the base run, and base-engine saves continued 8 years to identical bytes (handoff, section 4)
- [x] AC-2 Level ground through the new path is the identical year, draw for draw. Evidence: TE-02, TE-06, TE-06b
- [x] FR-2 Versioned rules, unknown versions refused. Evidence: S1, S4, S5, TE-13
- [x] FR-3 / AC-3 Drainage and moisture. Evidence: SI-01 to SI-07, TE-03, TE-04, TE-12
- [x] FR-4 Exposure. Evidence: SI-07, TE-05, TE-06
- [x] FR-5 / AC-3 Aspect, with +Z north. Evidence: SI-08, TE-07
- [x] FR-6 / AC-4 Rack access, separate from soil moisture and price. Evidence: SI-09, SI-10, TE-08
- [x] FR-7 / AC-5 Elevation contract. Evidence: TE-09, EG-01, EG-02, and eight mutation runs (handoff, section 5)
- [x] Determinism and save in the middle. Evidence: SI-04, SI-05, TE-11
- [x] Scenario 2's future hillside is supported. Evidence: TE-10
- [x] Calibration values are labelled and no Irish data is claimed. Evidence: spec section 5
- [x] AC-6 No new failures. Evidence: handoff, section 4
- [ ] Owner's decision on D-050 and terrain storm factors, recorded in the decision log. Not made
- [ ] Linux-pinned anchors on Linux. Not possible on this machine
- [ ] Browser page and its drivers. Stage 4
- [ ] A Unity client reading the contract. Not started

**Verdict:** builder's result PASS with the open items above; the independent re-check is NOT DONE.
