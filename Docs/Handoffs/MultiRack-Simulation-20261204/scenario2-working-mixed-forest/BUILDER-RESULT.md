# BUILDER RESULT — Scenario 2 Working Mixed Forest, Part 1 (preset & pocket generator)

| Field | Value |
|---|---|
| Builder | Claude Opus 5.5 (T3 `claudeAgent`), sole writer of this worktree |
| Worktree | `/media/jer/Files/CCF-Multi-2D-Scenario2-MixedForest-20261204` |
| Branch | `feat/multi-2d-scenario2-mixed-forest-core-v1` |
| Base | `origin/integration/2d-sim` = `d3e8ec8602fc0428ffbe481739a09cec23a20377` |
| Code HEAD (all gates run on this tree) | `c1b6c8d4` (full SHA in `git log`) |
| Branch HEAD | the docs-only commit right after `c1b6c8d4`, which adds this file, `TASK-PACKET.md` and `evidence/` |
| Verification tier | Core only. UI/browser tier **NOT TESTED — excluded by packet** |
| Status | **READY FOR INDEPENDENT REVIEW.** Not merged, no review branch, nothing pushed to `integration/2d-sim` |

## Commits on top of base

| Commit | Content |
|---|---|
| `c017fe3a` | (ported, previously reviewed) `working-mixed-forest-v1` preset and pocket generator |
| `9412e039` | (ported, previously reviewed) S2-01..S2-08 suite, which lived in `tests/Core.Tests` |
| `c1b6c8d4` | **this task**: suite moved to the standalone `tests/Core/Scenario2`, S2-06 clock flake fixed, Core.Tests back to base |
| docs commit | **this task**: `BUILDER-RESULT.md`, `TASK-PACKET.md`, `evidence/` |

## What changed in this task

1. **Standalone test project** `Tools/MultiRackSitkaP1Lab/tests/Core/Scenario2/`
   - `SitkaP1.Scenario2.Tests.csproj` uses a `ProjectReference` to `src/Core/SitkaP1.Core.csproj`. That is the existing
     `tests/Core/EconomyDispositions` convention, the only standalone runner that needs the full engine. It is **not** in
     `MultiRackSitkaP1Lab.sln`, which still lists 3 projects.
   - `Program.cs` and `TestRunner.cs` are a minimal runner with the same `T.Add/True/Eq/Refuses` surface as Core.Tests. The
     last line is `SCENARIO2-SUMMARY checks=… passed=… failed=…`.
   - `Support.cs` holds the fingerprint helpers, copied **verbatim** from Core.Tests at base (`Model0FingerprintTests.Fingerprint`,
     `Stage5Support.Write`, `Phase2Support.WritePhase2/WriteStage4`, `Root/Phase2Of`). The only edits are the writer's type name
     and one doc cref. **Proof the copy is exact:** S2-01 still matches the 30-year fingerprint pinned with the original helpers,
     `cd20e2b7…3c22`.
   - `Scenario2Tests.cs` is the moved file (git shows a rename). S2-01..S2-05, S2-07 and S2-08 keep their intent and every
     assertion. S2-06 is changed as described below. S2-08's anchor 10/11 cross-check now reads the pinned literals from
     `tests/Core.Tests/ForestMakerTests.cs` with a regex, because a different assembly can't reference that class.
2. **`src/Core/MultiArea/Scenarios/Scenario2AssemblyInfo.cs`** (new, inside the `Scenarios/**` fence) adds
   `[assembly: InternalsVisibleTo("SitkaP1.Scenario2.Tests")]`. This is the same pattern as `Economy/Dispositions/DispositionsAssemblyInfo.cs`,
   so `SitkaP1.Core.csproj` stays untouched. It changes no runtime behaviour.
3. **Port cleanup:** `tests/Core.Tests/Scenario2Tests.cs` is deleted and the `Scenario2Tests.Register();` line is removed from
   `tests/Core.Tests/Program.cs`. `git diff d3e8ec8 HEAD -- Tools/MultiRackSitkaP1Lab/tests/Core.Tests` is **empty**.

No production engine, preset, generator or save code changed in this task. The ported production files (`c017fe3a`) are
unchanged from their reviewed form.

## S2-06 root cause and fix

**Root cause.** `MultiAreaContinuation.CaptureSaveBytes` builds the header with
`Phase1SaveHeader.FormatUtc(DateTime.UtcNow)`. That time has second precision, and the Save v3 checksum covers the header.
Two captures that straddle a second boundary therefore differ in `savedUtc` and in the checksum. Raw full-file equality of
two real captures depends on the clock, so it is **not** an invariant of the save format. On the old base it passed by luck.
On `d3e8ec8` it failed about 1 run in 4.

**Fix (test-only, `tests/Core/Scenario2/**`).** No shared save code changed, and no pre-existing test was touched. The single
raw-bytes assertion is replaced by checks that are at least as strong:

- `PinnedClockSaveBytes(session, savedUtc)` makes the same `CaptureSave` + `SaveV3Codec.Encode` calls that `CaptureSaveBytes`
  makes (default registry), with only `Header.SavedUtc` replaced. Two checks use it:
  - the pinned-clock re-encode of the **saved** session reproduces the original file **byte for byte**. This proves the
    helper is the real capture path.
  - the pinned-clock re-encode of the **restored** session reproduces the original file **byte for byte**. This is the
    original intent, "re-saving the restored woodland gives identical bytes", now with the clock removed.
- A **real** re-save of the restored woodland goes through `CaptureSaveBytes`. It must be Version 3 with the same block keys.
  Every block must have the same `BlockVersion` and identical canonical JSON. Its file must equal a pinned-clock encode at its
  own `savedUtc`, which means it differs only by the time stamp. Restoring that re-save must give the same state fingerprint
  and the same Stage 5 and economy options.
- Restored options are checked with record equality: `Stage5Options`, `EconomyOptions` and `JayWindstormsOptions`, plus the
  original browse 0.25, site, jay and deadwood checks.
- Continuation: saved, restored and re-saved-then-restored sessions all advance two years and end with identical state
  fingerprints.

**Mutation evidence** (`evidence/s2-06-mutants.txt`, run in a throwaway `/tmp` copy):

| Mutant | Expected | Observed |
|---|---|---|
| M1: sleep 1.1 s before the real re-save, old raw assertion re-added as the last statement | only the old assertion fails | `FAIL … MUTANT-M1 old raw full-file equality`. Every new assertion passed across the clock tick |
| M2: restored session advances one year before the pinned re-encode | pinned restored check fails | `FAIL … re-saving the restored woodland gives identical bytes (savedUtc pinned)` |
| M3: pinned encode uses a different label | pinned saved check fails | `FAIL … pinned-clock re-encode of the saved session reproduces the original file byte for byte` |
| restored | 8/8 | 8/8 |

## Verification gates

Toolchain: `export DOTNET_ROOT=/home/jer/.dotnet; export PATH=/home/jer/.dotnet:$PATH`. `dotnet --version` reports
`8.0.133`, so .NET 10 was not used. All commands ran from `Tools/MultiRackSitkaP1Lab` unless stated otherwise.

| # | Gate | Command | Result |
|---|---|---|---|
| 1 | Solution build | `dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers` | **PASS**: 0 warnings, 0 errors |
| 2 | Scenario2 build | `dotnet build tests/Core/Scenario2/SitkaP1.Scenario2.Tests.csproj -c Debug --disable-build-servers` | **PASS**: 0/0 |
| 3 | Phase1.Save build | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Debug --disable-build-servers` | **PASS**: 0/0 |
| 4 | Core.Tests | `cd tests/Core.Tests && dotnet bin/Debug/net8.0/SitkaP1.Core.Tests.dll` | **PASS**: `395/395 passed, 0 failed`. Base count is 395: the same 395 test names, in the same order, from a base `d3e8ec8` build in `/tmp` (see note). Above the gate floor of 314 |
| 5 | Phase1.Save.Tests | `cd tests/Phase1.Save.Tests && dotnet bin/Debug/net8.0/Phase1Save.Tests.dll` | **PASS**: `104/104 passed, 0 failed`. Floor is 52 |
| 6 | Scenario2 determinism and stability | `dotnet tests/Core/Scenario2/bin/Debug/net8.0/SitkaP1.Scenario2.Tests.dll`, 6 separate processes | **PASS**: 6/6 runs give `8/8 passed`. `cmp run1 run2` shows the output is identical. All 6 stdout files have SHA-256 `2a9462ba43d4a6401a36906fbc2af678bb1eb4f013ca967d849bde87509486d8` |
| 7 | Frozen anchors 1–9 | the G3 Python block taken verbatim from `build/2d-gate.sh`, run against `build/2d-gate/frozen-anchors.json` and the gate 4 log | **PASS**: `9/9 frozen SHA-256 anchors verified` (`evidence/frozen-anchors-1-9.json`). `.p0ref/SitkaLab.Core.dll` has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. S2-08 confirms all 4 pre-existing preset recipe and content hashes, and that they agree with anchors 10/11 |
| 8 | Targeted evidence | S2-01..S2-08 output (`evidence/scenario2-run1-stdout.txt`) | **PASS**, see the table below |
| 9 | Fence | `git diff --name-status d3e8ec8...HEAD` | **PASS**: every path is inside the fence (list below) |
| — | Extra regression (not required) | `tests/Core/EconomyDispositions`, the other runner that references Core | PASS: 0/0 build, `22/22 passed` |
| — | UI/browser tier, `build/2d-gate.sh` | not run | **NOT TESTED — excluded by packet** |
| — | Unity | not applicable to this pure-.NET packet | **NOT RUN** |

Note on the gate 4 base count: the base tree came from `git archive d3e8ec8` into `/tmp`, holding only the P1 lab and the two
linked CCF files, with `.p0ref` copied in. It ran `388/395`. The 7 failures are environment artefacts of that partial,
git-less copy: missing `Tools/MultiRackSitkaLab` P0 fixtures and `git rev-parse` failing. The test-name list is identical to
HEAD's. Separately, `tests/Core.Tests` is byte-identical to base.

### Determinism hashes and targeted evidence (pinned in S2-01, unchanged from the reviewed Part 1)

| Item | Value |
|---|---|
| Recipe hash | `a51cf10c690eb92005c3fe3268ea6d79d5d6f2aace19b8201da274494b5e7d12` |
| Content (manifest) hash | `7819503be15e8e62dcd273e717c7fca206f0b2b39d9e7bf919ef38564873fa7d` |
| 30-year state fingerprint | `cd20e2b7b3b0210434f2d651d522f929de275f10713defd68773336a2e133c22` (two independent runs equal) |
| Geometry | 3 racks MA-A..MA-C, each exactly 20 000 × 80 000 mm, sharing edges. 0.48 ha. 240 stems per rack, 720 in total, all age 30 |
| Composition (±3 pp = ±21 stems) | Sitka 356 (339..381), pine 139 (123..165), oak 112 (87..129), beech 113 (87..129) |
| Clustering, k = 6 | same-species links 3579/4320 (0.828), against the best of 8 shuffled controls at 1477/4320. Pine 0.861 vs 0.218, oak 0.790 vs 0.189, beech 0.805 vs 0.187 |
| Site 25/75 | dry 1,200 m² and moist 3,600 m², boundary at 15 m. All 139 pine on the dry strip. Pine share is 0.818 on dry ground and 0.000 on moist ground. The 50/50 map is unchanged |
| Save | Version 3 (`SchemaVersionV3`), existing block keys only, `siteMoisture` block version 1 carrying `DryRidgeQuarterMoistSlope`, no birch/alder block |
| 30-year stability | year 30: 363 living (beech 73, pine 60, oak 42, Sitka 188). No NaN or Inf. Economy, deadwood and jay state active, browse 0.25. Thinning quote 250 000 cents, finite |
| Switches | economy on, standing deadwood `SnagDecayV1`, browse 0.25, jay acorn dispersal on, storm model 0 (unchanged preset) |

## Files changed vs base (`git diff --name-status d3e8ec8...HEAD`)

```
M  src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs        (ported c017fe3a, additive)
M  src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs           (ported c017fe3a, additive)
A  src/Core/MultiArea/Scenarios/Scenario2AssemblyInfo.cs         (this task)
A  src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestClustering.cs
A  src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPockets.cs
A  src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPreset.cs
M  src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs              (ported, owner-approved widening)
M  src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs           (ported, owner-approved widening)
A  tests/Core/Scenario2/{Program.cs, Scenario2Tests.cs, SitkaP1.Scenario2.Tests.csproj, Support.cs, TestRunner.cs}
A  Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-working-mixed-forest/{TASK-PACKET.md, BUILDER-RESULT.md, evidence/*}
```

All paths are relative to `Tools/MultiRackSitkaP1Lab/` except `Docs/`. Nothing under `tests/Core.Tests/**`, `src/Ui/**`,
`map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `.sln`, `global.json`, `build/**`, `.p0ref/**` or
`Docs/Project/**` changed.

## Remaining gates

- **Independent review** (fresh read-only thread, not this builder) of `c1b6c8d4` and its docs commit. Suggested focus:
  the S2-06 replacement is no weaker than the old byte check; the `Support.cs` copy is exact; the `InternalsVisibleTo` file
  is placed inside the fence; `PinnedClockSaveBytes` really is the `CaptureSaveBytes` path.
- The coordinator creates the review branch and integrates into `integration/2d-sim`. The builder did neither.
- UI/browser tier and the full `build/2d-gate.sh` are excluded by this packet. The scenario is deliberately **not** in
  `ForestMakerPresets.All`, so the New Woodland dialog has no entry yet. That is a later UI task.

## Known limitations and decisions needed

- `build/2d-gate.sh` does not build or run `tests/Core/Scenario2`, like the other `tests/Core/*` runners. Adding it to the
  gate would need `build/**`, which is outside this packet. **Decision for the coordinator:** add a gate hook in a later
  packet if wanted.
- `Support.cs` duplicates about 170 lines of Core.Tests fingerprint helpers. That is the price of a standalone project with
  no reference to Core.Tests. A drift in either copy shows up as an S2-01 pin mismatch.
- S2-08 reads `tests/Core.Tests/ForestMakerTests.cs` from disk. The runner finds the P1 root by walking up to
  `MultiRackSitkaP1Lab.sln`, so it must run from inside a checkout. This is the same approach as Core.Tests' `Fx.FindP1Root`.
- The reviewed Part 1's non-blocking findings carry over unchanged. This task was limited to the port and the S2-06 fix.
