# BUILDER RESULT — Scenario 2 Working Mixed Forest, Part 1 (engine preset & pocket generator)

**Status: IMPLEMENTED AND UNIT-VERIFIED. Official headless gate: FAIL at G2. The cause is a UI smoke failure that also happens at the base commit, in a file outside the write fence. Stop condition §10 applies. Not integrated, not merged.**

| Item | Value |
|---|---|
| Role | Primary builder (sole writer of the worktree/branch) |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Scenario2-MixedForest-20261202` |
| Branch | `feat/multi-2d-scenario2-mixed-forest-core-20261202-v1` |
| Base SHA | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (= `origin/integration/2d-sim` at dispatch) |
| Implementation HEAD (gated) | `78f1fee14799f4f00ec51c2b63fd7f41bd357078` |
| Final branch tip | the commit that adds this file (its 40-char SHA is in the builder's chat answer; a file cannot contain its own commit SHA) |
| SDK | `dotnet --version` printed **8.0.134** (see Deviations) |
| `.p0ref` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, not committed) |

## Commits

1. `5bddeb5574863b19c87034f1f1cbaa8fa8aba090`: feat(2d-sim): Scenario 2 working-mixed-forest-v1 preset and pocket generator
2. `78f1fee14799f4f00ec51c2b63fd7f41bd357078`: test(2d-sim): Scenario 2 working mixed forest suite (S2-01..S2-08)
3. (this file) docs(handoff): Scenario 2 Part 1 builder result

## Changed files (all inside the authorised fence)

New:
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPreset.cs`: preset recipe and constants, jay options, and `CreateSession()` with every feature switch.
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPockets.cs`: deterministic 5 m patch-mosaic pocket generator.
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestClustering.cs`: k-NN same-species clustering measure with shuffled-label controls.
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Scenario2Tests.cs`: S2-01..S2-08.
- `Docs/Handoffs/MultiRack-Simulation-20261202/scenario2-working-mixed-forest/BUILDER-RESULT.md`: this file.

Additive edits:
- `src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs`: `ForestMakerSpeciesMix.WorkingMixedForest = 6` and its wire string `"WorkingMixedForest"`. A refusal (`ForestMakerSpeciesMixInvalid`) stops the mix being used without its preset. Arms added to `FindByPresetId`, `ExperimentIdFor` and `BadgeFor`. **No canonical-key change and no existing preset edited.**
- `src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`:
  - adds `IsWorkingMixedForest`;
  - `ScotsPineGenesis()` now also returns the pine IDs for the new mix;
  - `PresetSiteMoisture` arm returns the 25/75 site;
  - `Stage5For` fixes browse pressure 0.25 for this preset (create and restore);
  - the `PickCohortSpecies` branch delegates to the pocket map;
  - the stocking note appends the pine count for the new mix.
- `src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs`:
  - `SiteMoistureMode.DryRidgeQuarterMoistSlope = 4`, with its static setting and wire string `"DryRidgeQuarterMoistSlope"`;
  - `IsTwoZone` includes the new mode;
  - in `SiteMoistureField`, `At` and `ZoneAreas` branch on the quarter boundary through a new `DryRidgeQuarterBoundaryX(bounds)`;
  - label `"Two-Zone (Dry Ridge 25% & Moist Slope 75%)"`.
- `src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs`: `Site()` zone rectangles use the 25 % boundary for the new mode.
- `tests/Core.Tests/Program.cs`: exactly one line added, `Scenario2Tests.Register();`.

Nothing was written under `src/Ui/**`, `map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `build/2d-gate/**`, `.p0ref/**`, `global.json` or the `.sln`. No existing test assertion was edited.

## Design as built

- **Preset:** `working-mixed-forest-v1`, title "Scenario 2 — Working Mixed Forest", experiment `mad-fm-working-mixed-forest-v1`.
  - Stand: 60 × 80 m, 3 lanes, age 30, 1,500 stems/ha, seed 20261202.
  - Result: 720 stems, 240 per rack. The racks are MA-A..MA-C at x = 0–20 / 20–40 / 40–60 m and share touching edges (normal ForestMaker lane behaviour).
- **Pockets.** The stand is a 12 × 16 mosaic of 5 m patches, 192 patches in all.
  - Patch quotas follow the species shares (round half up): pine 38, oak 29, beech 29; Sitka takes the remaining 96.
  - Each minority species has three pockets, one per third of the rack length. Each pocket starts from a SplitMix64-seeded patch and grows round-robin into the nearest free 4-neighbour. A 0–31 seeded tie-break gives the pockets irregular edges.
  - Pine may grow only on dry patches (x < 15 m). Oak and beech may grow only on moist patches, with oak and beech pockets alternating west and east.
  - A stem takes the species of its patch. This goes through the existing `PickCohortSpecies` hook, so lattice placement is unchanged.
  - The mosaic is cached per recipe instance (`ConditionalWeakTable`). It is pure and depends only on the recipe.
- **Site.** `DryRidgeQuarterMoistSlope` is DryFreeDraining for x < 15 m and FreshMoistMineral from x = 15 m. The boundary line belongs to the moist side, the same rule as the Part 1 midpoint map. The 50/50 map and every other mode are untouched.
- **Feature switches** (`WorkingMixedForestPreset.CreateSession()`):
  - `MultiAreaModelSelection.Phase2WithEconomy`;
  - `DeadwoodModelVersion.SnagDecayV1` (old-age senescence follows automatically);
  - `JayWindstormsOptions(JayAcornDispersal: true, NearbyOakWoodland: false, StormModel: StormFree)`;
  - browse pressure 0.25 through `Stage5For`, so a V3 restore regenerates the same Stage 5 options and `RequireSameOptions` agrees.
- **No new biology.** All species use their existing growth, mortality, regeneration, deadwood and timber rules. Shares, pocket sizes and the 25/75 split are [Calibration] scenario values.

## Generated stand (pinned)

| Measure | Value |
|---|---|
| Recipe hash | `a51cf10c690eb92005c3fe3268ea6d79d5d6f2aace19b8201da274494b5e7d12` |
| Content hash | `7819503be15e8e62dcd273e717c7fca206f0b2b39d9e7bf919ef38564873fa7d` |
| 30-year fingerprint | `cd20e2b7b3b0210434f2d651d522f929de275f10713defd68773336a2e133c22` (identical in two separate test processes) |
| Sitka / pine / oak / beech | 356 / 139 / 112 / 113 (bands 339–381 / 123–165 / 87–129 / 87–129); total 720 |
| Per rack | MA-A: 87 Sitka, 139 pine, 14 beech · MA-B: 136 Sitka, 78 oak, 26 beech · MA-C: 133 Sitka, 34 oak, 73 beech |
| Clustering (k = 6) | 3,579 / 4,320 same-species links (0.828); best of 8 shuffled controls is 1,477 / 4,320 (0.342) |
| Per-species clustering | pine 0.861 vs control max 0.218 · oak 0.790 vs 0.189 · beech 0.805 vs 0.187 |
| Pine placement | 139 / 139 on the dry strip; pine share 0.818 of dry-strip stems vs 0.000 on the moist slope |
| Zones | Dry 1,200 m² (25 %), Fresh 3,600 m² (75 %); sum 4,800 m² |
| Year 30 (economy + deadwood + jay) | 363 living: Sitka 188, beech 73, pine 60, oak 42; no NaN; quote 250,000 cents (one grouped contractor minimum for a single fell) |

## Commands run and verbatim summary lines

```
export DOTNET_ROOT=/home/jer/.dotnet; export PATH=/home/jer/.dotnet:$PATH
cd .../Tools/MultiRackSitkaP1Lab
dotnet --version                                   -> 8.0.134
# Base (19a35db0, before any edit)
dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers   ->     0 Warning(s)     0 Error(s)
dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll         -> 375/375 passed, 0 failed
# HEAD (78f1fee1)
dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers   ->     0 Warning(s)     0 Error(s)
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers  ->     0 Warning(s)     0 Error(s)
dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Debug --disable-build-servers -> 0 Warning(s) 0 Error(s)
dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll         -> 383/383 passed, 0 failed   (run twice, two processes)
```

Test counts: **Core.Tests 375 → 383** (+8 new S2 tests; all 375 existing tests still pass). Phase1.Save.Tests 104/104 inside the gate (attempt 2).

## Official headless gate

```
Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --headless-only \
  --p0ref-dir /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-20261125/Tools/MultiRackSitkaP1Lab/.p0ref \
  /home/jer/.ccf-orch/evidence/scenario2-mixed-forest-core-20261202/gate-78f1fee14799f4f00ec51c2b63fd7f41bd357078
```

The gate was launched with a clean tree (0 dirty), SDK 8 first on PATH, and SIGINT at its default disposition. Load average was about 1.8.

| Stage | Attempt 1 | Attempt 2 (recorded result) |
|---|---|---|
| G0 | PASS | PASS |
| G1 | PASS (P0 pre-seeded verified `9a99f781…`) | PASS |
| G2 | **FAIL**: Phase1.Save.Tests 103/104, `NB1c … expected 1, got 3` (known order-race flake in the frozen slot-scope test, recorded at about 7.5 % on earlier base commits in prior qualification runs; not re-measured this session; no save or slot code touched; passed on re-run) | **FAIL**: Core 383/383 PASS, Save 104/104 PASS, then `tests/ui-smoke-multiarea.sh` `OVERALL: FAIL (300 passed, 2 failed)` |
| G3–G7, B | NOT RUN | NOT RUN |
| Exit | 1 (`VERDICT: FAIL (exit=1)`) | **1** (`VERDICT: FAIL (exit=1)`) |

The expected result was exit 5 (PARTIAL). The actual result is **exit 1, FAIL at G2**.

The two smoke failures in attempt 2:

```
FAIL J01 timed out waiting for the first view (Area A, 171 rows)
FAIL J99 the page witness ran to the end (exit 1) with nothing on stderr
    TypeError: Cannot read properties of null (reading 'querySelectorAll')   at page-witness.mjs:438  byId('area-switch')
```

**The failure already exists at the base commit, and its cause is outside the fence.** I ran `tests/ui-smoke-multiarea.sh` in one disposable `--shared` sparse clone, outside the repo, at both commits. The clone was deleted afterwards. Evidence is in `/home/jer/.ccf-orch/evidence/scenario2-mixed-forest-core-20261202/smoke-ab/`.

| Commit | UI build | Smoke result |
|---|---|---|
| base `19a35db0` | exit 0 | exit 1, `FAIL J01`, `FAIL J99`, `OVERALL: FAIL (300 passed, 2 failed)` |
| HEAD `78f1fee1` | exit 0 | exit 1, identical failures, `OVERALL: FAIL (300 passed, 2 failed)` |

The smoke's page witness still asserts and clicks `#area-switch` at `tests/ui-smoke-multiarea.sh` lines 1634, 1968 and 1988. `src/Ui` no longer contains `area-switch` anywhere, because the full-screen map and rotation work removed it. The base commit was itself merged with "owner G2 waiver". Repairing the smoke needs an edit to `tests/ui-smoke-multiarea.sh`, which is outside this packet's fence. Per §10 I did **not** edit it. The gate has no option to skip that step, so G3–G7 could not be reached.

Evidence paths:
- Attempt 1: `…/gate-78f1fee14799f4f00ec51c2b63fd7f41bd357078-attempt1-NB1c/` and `…-attempt1-NB1c.console.log`
- Attempt 2: `…/gate-78f1fee14799f4f00ec51c2b63fd7f41bd357078/` (`gate-summary.json`, `g2-ui-smoke-multiarea.log`) and `….console.log`
- Base/HEAD smoke A/B: `…/smoke-ab/smoke-19a35db0.log` and `…/smoke-ab/smoke-78f1fee1.log`

## Anchor status

- Every pre-existing preset keeps the recipe and content hashes captured from the base build before any edit. An out-of-repo probe against the base DLL produced the same values; S2-08 asserts them.
  - Anchor 10 `d79fabcc…` and Anchor 11 `de0eb3f6…` are unchanged.
  - `fm-064-scots-pine-sitka-two-zone-v1` stays at `cbcceee6…` and `fm-064-wet-valley-birch-alder-v1` at `e059344a…`.
- All existing Core.Tests anchors (the frozen-anchor tests, MA-1 `c66d566c…`, the Model 0 fingerprints) pass: 375 of 375 existing tests pass unchanged.
- G1/G2 passed the gate's own build and test checks. The gate's frozen-anchor stage (G3+) was **not reached**, so I cannot claim a gate-level anchor result.

## Known limitations

- **UI not wired, on purpose.** The preset is not in `ForestMakerPresets.All`, so the New Woodland dialog is byte-identical. A later UI task should:
  - list the preset;
  - add a title arm in `MultiApi.Woodland.cs`, which currently has `SiteFixed`/`SiteLabel` keyed on `IsTwoZone`/`IsWetValley` only;
  - check that the page draws the zone rectangles for mode `DryRidgeQuarterMoistSlope`.

  Until then, a raw API request naming the preset ID would create it with the request's own jay options and with no fixed-site label in the UI.
- The mix is preset-only. A custom recipe with `speciesMix: "WorkingMixedForest"` is refused with `ForestMakerSpeciesMixInvalid`.
- Pocket quotas are in patches, so stem counts vary with the lattice by a few stems. The pinned seed lands well inside every band; another seed would need its own check.
- The pocket generator's SplitMix64 keys use numeric salts in the new folder rather than a new `RngSalts` family. `RngSalts.cs` is outside the fence, and the keys are generation-time only and independent of every engine stream.
- Year-30 survival by species (pine 139 → 60, oak 112 → 42) comes from the existing engine rules. I did not calibrate or judge it.
- `MultiAreaFence` objects are rebuilt from `ReadView()` each year in tests (the existing pattern).

## Not verified

- Gate stages G3–G7 and the browser tier (blocked by the G2 smoke failure, which also happens at base).
- Any UI, 2.5D, browser or Unity behaviour. Out of scope; nothing was run.
- Behaviour beyond year 30, and seeds other than 20261202.

## Deviations

1. `dotnet --version` printed **8.0.134**, not 8.0.133. `/home/jer/.dotnet` has SDKs 8.0.133 and 8.0.134. `global.json` pins `8.0.133` with `rollForward: latestPatch`, so 8.0.134 is selected. This satisfies the pin, and gate G0 checks exactly that rule (G0 PASS). SDK 10 was never selected.
2. Gate exit 1 (FAIL at G2) instead of the expected 5 (PARTIAL). The cause is in the table above: the failure is identical at base and lies outside the fence.
3. Commits are authored as `Claude Opus 5.5 <noreply@anthropic.com>`, set per commit with `git -c`, matching existing branch history. The worktree's configured identity is the shared orchestrator name.

## Next authorised step (for the coordinator)

- Either authorise a fence widening to repair `tests/ui-smoke-multiarea.sh` (the `#area-switch` references), or record an owner G2 waiver for this known smoke drift as was done for `19a35db0`.
- Then re-run the gate to reach G3–G7.
- Review and integration remain with the coordinator. No review branch was created and nothing was merged.
