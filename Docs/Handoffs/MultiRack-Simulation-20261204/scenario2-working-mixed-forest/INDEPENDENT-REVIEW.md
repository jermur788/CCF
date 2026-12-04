# Independent review — Scenario 2 Working Mixed Forest, Part 1

| Field | Value |
|---|---|
| Candidate | `fa495493988004c1b50c5f1ff4e94a03e61534b1`, `feat/multi-2d-scenario2-mixed-forest-core-v1` |
| Last code commit | `c1b6c8d410bfc208a0a258974389135f58e0ba15`. The candidate adds nine handoff and evidence files to this tree. |
| Base | `d3e8ec8602fc0428ffbe481739a09cec23a20377`, `origin/integration/2d-sim` |
| Independent reviewer | OpenAI Codex, GPT-6.2 Sol (high), T3 Code |
| Review worktree | `/media/jer/Files/CCF-Multi-2D-Scenario2-MixedForest-Review-20261204` |
| Review branch | `review/multi-2d-scenario2-mixed-forest-core-v1` |
| SDK | .NET `8.0.133`, MSBuild `17.8.60+293f66545` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

The dedicated review worktree was clean and at the candidate SHA before any builds. The expected worktree-local `.p0ref` was absent. The initial local `sha256sum` returned `No such file or directory`. I passed `-p:P1Root=/media/jer/Files/CCF-2d-base/Tools/MultiRackSitkaP1Lab/` for the three builds to use that lane's existing pinned DLL read-only. Only the P0 reference hint paths use this property. Candidate project sources, linked CCF sources and build outputs resolved to the review worktree. The reference and all three copies in the built test outputs had the expected SHA-256 after testing.

## Fence and full diff

`git diff --name-status d3e8ec8...fa495493` listed 22 paths within the packet fence. `git diff --check d3e8ec8...fa495493` returned exit 0. I reviewed every changed code file, the project reference, the standalone runner, and the change from the original suite at `9412e039`.

| Changes | Paths relative to the repository |
|---|---|
| 9 added | `Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-working-mixed-forest/` builder result, task packet and seven evidence files |
| 4 added | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/` friend-assembly declaration and the preset, pockets and clustering files |
| 2 modified | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/` generator and recipe |
| 2 modified | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/` `SiteMoistureSetting.cs` and `ScotsPineReadout.cs` |
| 5 added | `Tools/MultiRackSitkaP1Lab/tests/Core/Scenario2/` project and four C# files |

Both Git trees for `tests/Core.Tests` resolve to `750c120b5d3962ee2860528ae084bbe4f3b7ef11`. Both trees for `tests/Phase1.Save.Tests` resolve to `9743b957f18d3fb44df6092991206531f8d61d7a`. The solution, build tooling, save codec and annual model rules have empty diffs. The shared Forest Maker changes add the preset lookup, validation, wire value, badge and experiment ID, pocket selection, pine genesis, stocking note and browse override. The changes to existing conditions extend pine genesis, pine stocking notes and `SiteMoistureSetting.IsTwoZone` to the new case. Dispatch for the previous presets and the existing moisture modes is preserved.

## Acceptance criteria

Source references in this section are relative to `Tools/MultiRackSitkaP1Lab/`.

| # | Criterion | Result | Independent evidence |
|---|---|---|---|
| 1 | Identity, geometry, perimeter, stock and seed | **PASS** | `WorkingMixedForestPreset.cs:23–51` pins `working-mixed-forest-v1`, seed `20261202`, age 30 and 1,500 stems/ha. `ForestMakerGenerator.cs:417–436` and S2-02 verify a 60 × 80 m stand made of three edge-touching 20 × 80 m racks, 240 stems each. The runtime probe counted 720 living at genesis and read the engine's open-grassland perimeter with no synthetic neighbours. Shared cross-rack competition, light and seed rain use the connected woodland in `AnnualPipeline.cs:56–59` and `Stage5Annual.cs:20–21,74–77`. |
| 2 | Species shares within ±3 percentage points | **PASS** | S2-03 verified generator and live session assignments. Sitka 356/720 (49.44%), Scots pine 139/720 (19.31%), sessile oak 112/720 (15.56%), European beech 113/720 (15.69%). |
| 3 | Species pockets, moisture, matrix and clustering | **PASS** | S2-04/05 measured 3,579/4,320 same-species links (82.85%) versus 1,477/4,320 (34.19%) for the strongest of eight fixed-label shuffles at the same locations. All 139 pine are on dry ground, all oak and beech on moist ground, and Sitka occurs in every rack. Dry is 1,200 m² and moist 3,600 m² with the boundary at 15 m. A four-neighbour traversal of the generated mosaic found one connected component within each of the nine pocket footprints. |
| 4 | Economy, standing deadwood, browse, jay dispersal and storm settings | **PASS** | `WorkingMixedForestPreset.cs:55–73` uses `Phase2WithEconomy`, `SnagDecayV1`, jay acorn dispersal on, nearby oak off and `StormFree` = 0 (`NaturalProcessContracts.cs:209`). `ForestMakerGenerator.cs:272–277` applies 0.25 browse. S2-06/07 verify the persisted settings, live subsystems and an economy quote. The reviewed entry point is `WorkingMixedForestPreset.CreateSession`. |
| 5 | Save v3 with existing block keys, equivalent state/options/continuation, unchanged old presets | **PASS** | S2-06 exercised real V3 capture, decode, restore and re-save. The existing `siteMoisture` block remains version 1. S2-08 reproduced the four pre-existing presets' canonical recipe and generated content hashes, including anchors 10 and 11. A supplemental runtime probe used the ordinary economy work-plan commands to plant downy birch and common alder into Scenario 2. That save used the existing `birchAlder`, `scotsPine` and `siteMoisture` keys, preserved both additional juveniles, and reproduced the normalized save bytes immediately and after two years of continuation. |
| 6 | Frozen anchors 1–9 and pre-existing tests | **PASS** | Core.Tests 395/395, Phase1.Save.Tests 104/104, G3 anchor verifier 9/9. Core.Tests PASS names and order match the recorded candidate evidence. Both pre-existing test directories are byte-identical to base. |
| 7 | Determinism and 30-year stability | **PASS** | S2-01 and S2-07 passed in six processes with byte-identical stdout. Year 30 had 363 living stems from all four genesis species. An additional runtime probe compared two trajectories at each observation from years 0 through 30. The state fingerprints matched each year, observed tree position, DBH, height and crown-radius fields were finite, and both year-30 normalized V3 files were byte-identical. |
| 8 | Allowed paths and unchanged Core.Tests | **PASS** | All 22 changed paths matched the exact fence. Core.Tests Git tree IDs match. `Scenario2AssemblyInfo.cs` is an added in-fence file and is the only friend-assembly change. |

## Specific review points

- **S2-06 preserves the old check's meaningful byte coverage and adds assertions.** `MultiAreaContinuation.cs:893–929` stamps `SavedUtc` at second precision and calls `SaveV3Codec.Encode(inner, root, registry)` on the V3 path. `Scenario2Tests.cs:80–84,345–394` uses that same capture, committed root and default registry. The helper replaces only `SavedUtc`. Pinning the original timestamp forces the saved and restored sessions to reproduce the original file, including the rest of the header, payload, blocks and checksum. The real re-save is independently decoded, compared by block key, version and canonical JSON, and matched to the helper at its own timestamp. The test restores both captures, checks state and options, then compares the two-year continuation with the uninterrupted session.
- **The clock and mutation evidence is credible.** The committed M1–M3 notes give expected outcomes consistent with the production path. I independently forced a 1.1-second gap between the real save and restored re-save. The stamps and raw bytes differed, both timestamp-normalized comparisons passed, and a different label or one extra year broke the relevant equality. This used compiled candidate assemblies without editing the test or product files.
- **Friend assembly.** `src/Core/MultiArea/Scenarios/Scenario2AssemblyInfo.cs:5` is inside the authorised directory and follows the `Economy/Dispositions` precedent. It grants the single named `SitkaP1.Scenario2.Tests` assembly compile-time access to all Core internals, as `InternalsVisibleTo` works assembly-wide. There is no public API or change to other friend entries. The assemblies are unsigned, so the name is conventional test scoping.
- **Fingerprint helper parity.** I compared `Support.cs` with the exact base blobs for `Model0FingerprintTests.cs`, `Stage5Support.cs` and `Phase2Support.cs` using executable-line comparisons with nesting indentation and the moved writer type normalized. The class body, root accessor, `Phase2Of`, Stage 5 `Write` and `WriteCore`, `WritePhase2` and `WriteStage4` matched. The observed S2-01 fingerprint is `cd20e2b7b3b0210434f2d651d522f929de275f10713defd68773336a2e133c22`.

## Findings

**BLOCKING:** None.

**MAJOR:** None within this Core-only packet.

| Severity | Location | Impact | Disposition |
|---|---|---|---|
| MINOR | `tests/Core/Scenario2/Scenario2Tests.cs:62–72,440–443` | S2-08 is stable under the documented in-tree invocation because it locates the checkout from the executable directory. Its two optional pin cross-checks depend on the solution marker, Core.Tests source being present and the pin declarations keeping the current spelling and formatting. Moving the DLL outside the checkout or reformatting the declarations can fail S2-08 without preset drift. | Accept for this checkout-based gate. Preserve the in-tree invocation. Revisit the source-literal lookup if the suite is packaged or the pin source layout changes. |
| MINOR | `src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:517–528` and `src/Ui/MultiApi.Woodland.cs:45–61,145–149,209–211` | The preset ID is resolvable through the existing generic woodland API despite its omission from the picker. Code inspection shows that this route uses submitted economy/deadwood/jay choices and the existing site-label cases. A direct caller can therefore open the stand geometry without the Scenario 2 entry point's switch defaults or 25/75 site label. | Carry forward the earlier review finding to the UI/API packet. This packet expressly scopes verification to the dedicated Core session entry point. |
| MINOR | `src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs:108–110,128–139` | The quarter-split branch derives its boundary directly from `StandBounds` with no explicit finite, positive-extent guard. The locked validated rectangle supplies valid bounds. Reuse with unchecked bounds could give misleading moisture classes or zone areas. | Carry forward the earlier review finding for any future generalization to arbitrary bounds. |

## Commands and results

Commands started in the review worktree. The three .NET runners executed in separate processes. The following build variables kept the verified P0 seed read-only.

```bash
cd Tools/MultiRackSitkaP1Lab
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:$PATH
pinned_p1=/media/jer/Files/CCF-2d-base/Tools/MultiRackSitkaP1Lab/
dotnet --version
sha256sum "${pinned_p1}.p0ref/SitkaLab.Core.dll"
dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers -p:P1Root="$pinned_p1"
dotnet build tests/Core/Scenario2/SitkaP1.Scenario2.Tests.csproj -c Debug --disable-build-servers -p:P1Root="$pinned_p1"
dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Debug --disable-build-servers -p:P1Root="$pinned_p1"
```

| Command / check | Exact result |
|---|---|
| `dotnet --version` | `8.0.133` |
| Three `dotnet build` commands above | Each exited 0 with `0 Warning(s)` and `0 Error(s)` |
| `(cd tests/Core.Tests && dotnet bin/Debug/net8.0/SitkaP1.Core.Tests.dll)` | Exit 0, `395/395 passed, 0 failed` |
| `(cd tests/Phase1.Save.Tests && dotnet bin/Debug/net8.0/Phase1Save.Tests.dll)` | Exit 0 on attempt 1, `104/104 passed, 0 failed`. `NB1c` passed. |
| `dotnet tests/Core/Scenario2/bin/Debug/net8.0/SitkaP1.Scenario2.Tests.dll` | Six invocations, each exit 0 with `8/8 passed, 0 failed` and `SCENARIO2-SUMMARY checks=8 passed=8 failed=0`. All six stdout byte sequences matched one another and the committed single-run log. SHA-256 `2a9462ba43d4a6401a36906fbc2af678bb1eb4f013ca967d849bde87509486d8`. |
| G3 Python verifier extracted from `build/2d-gate.sh` | `9/9 frozen SHA-256 anchors verified`. The verifier consumed the independently captured Core.Tests stdout through an in-memory file descriptor, read the checked-out manifest and source pins, and used the actual external seed path for anchor 8. The verifier report was sent to `/dev/null`. |
| `dotnet fsi --nologo --quiet`, commands supplied on stdin with references to the compiled Scenario 2 and Core DLLs | Three successful probe invocations, all exit 0. They checked every year of the paired trajectories plus forced-cross-clock and changed-label/state detection, ran the six-species round-trip via `AddPlant`/`Approve`/`Execute`, and measured the four-neighbour components of all nine pockets. Initial probe setup attempts failed on reflection of a ValueTuple and F# handling of the codec's span argument. The corrected probe read tuple fields and called the actual decoder via an in-memory wrapper. |
| `git diff --name-status d3e8ec8...fa495493` plus exact allow-list and tree checks | `FENCE PASS: 22 paths, 18 additions and 4 edits`. `git diff --check` exit 0. The comparison with the original Scenario 2 suite returned the expected exit 1 for differences. |
| `git ls-remote origin` for the feature and integration refs | Feature resolved to `fa495493988004c1b50c5f1ff4e94a03e61534b1` and integration to `d3e8ec8602fc0428ffbe481739a09cec23a20377` at review time. |

## Not tested

- **NOT TESTED — excluded by packet.** Full `build/2d-gate.sh`, UI/browser smoke, raw HTTP requests, 2.5D and Unity runtime. The G3 anchor logic was run independently as described above.
- **NOT TESTED.** A separate base build, builder's exact test-source mutations, simulations beyond 30 years and noncanonical seed or geometry. The source/tree comparison, runtime probes on the exact candidate and independent anchor measurements are recorded above.

## Final verdict

**APPROVED WITH FINDINGS** for the Scenario 2 Part 1 Core packet at `fa495493988004c1b50c5f1ff4e94a03e61534b1`. All eight acceptance criteria passed. The three findings are minor. Integration and later player-facing qualification are outside this review.
