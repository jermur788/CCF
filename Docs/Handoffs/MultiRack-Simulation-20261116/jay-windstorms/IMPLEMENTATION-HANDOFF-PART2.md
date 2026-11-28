# Jay Acorn Dispersal and 2D Windstorms, Part 2

- **Task** MULTI-2D-JAY-WINDSTORMS-P2-20261128
**State (D-030): repaired on the isolated branch; NOT merged to integration/2d-sim or main.**

- **Repair base** `75f781dc05543c3f61c7000eea8639c49bfcc094`
- **Verified repair HEAD** `4b5a22dd247db845bbe8803bf01ba2e6a8dfb6d5`. The following commit records this handoff.
- **Repair worker** Codex
- **Candidate project-context commit** `62e39ec621e38a84030c08b35a171e297056c9ed`
- **Original integration base** `135b8561b595219b1b54ac547c94ea8d1f371be2`
- **Original implementation candidate** `ed493eb76071cd6cb57f92c7d3d074a8b60b27cb`
- **Branch** [feat/multi-2d-jay-windstorms-part2-v1](https://github.com/jermur788/CCF/tree/feat/multi-2d-jay-windstorms-part2-v1)
- **Original implementation evidence** `/media/jer/Files/CCF/Verification/Multi-2D-JayWindstorms-Part2-20261128/`

## Independent review repair

| Finding | Fix and evidence |
|---|---|
| F-1 | Spec §5.1 now records the annual pipeline slot amendment and its authority. The deviations section explains why the retired S0a table stays historical. |
| F-2 | History current deadwood count and volume and the Scots pine deadwood readout omit extracted logs. JW-P2-02 verifies the count and exact volume removed from current History and retention of the recorded storm victims. |
| F-3 | R4-01 validates existing stock before enumerating additions. A throwing iterator test covers both existing-stock refusals and the unchanged stock order. R4-02 explicitly throws `ArgumentNullException` for null exposure input. Both standalone tests pass. R1-07, R1-08 and R1-09 remain covered by the original implementation and review. |
| F-4 | Six resealed Save v3 tamper cases exercise slot load and restore. They assert the intended refusal and confirm that no session is restored and the slot bytes stay unchanged. |
| F-5 | A mixed Fell (Keep) and windthrow salvage (Sell) plan produces both disposition lines and one 250,000-cent contractor minimum. The Fell contributes retained volume and the salvage contributes all credited sale revenue. |
| F-6–F-8 | The spec and deviations record the opening decay schedule, shared fallen-log bearing and History count convention. |
| F-9 | Added the standalone Windows Edge/CDP runner and drove real /multi interactions at 1920×1080 and 1280×720. |

## Repair verification

The prepared Windows T3 worktree used WSL .NET SDK **8.0.134**, Linux Node **26.13.1**, Windows Node **26.13.1** and Microsoft Edge **158.0.4370.33**. The copied P0 reference triple matched anchor #8 without a rebuild.

| Gate | Result |
|---|---|
| Solution, NaturalProcesses test project, Phase1Save test project and Ui builds | Each 0 warnings, 0 errors |
| NaturalProcesses | 51 passed, 0 failed, including both R4 tests |
| Core.Tests | 332 passed, 0 failed, including all six JW-P2 Core cases |
| Phase1Save | 66 passed, 0 failed, including six tamper cases and the exact v2 golden shown below |
| G3 | 9/9 exact with the existing gate's Python source-pin, runtime and P0 DLL checks |
| Module graph | PASS. 17 reachable modules, acyclic, one module script tag |
| UI smoke | 377 passed, 0 failed. Both lab-tree cleanliness checks passed |
| Windows Edge at 1920×1080 | 27 passed, 0 failed |
| Windows Edge at 1280×720 | 27 passed, 0 failed |
| Path fence | PASS for the repair delta and original integration-base delta. The Phase 1 tree is `fe970e3f78362310821156de0d34bea990387aee` at all three revisions |

The first Save run was 65/66 and the rerun was 66/66. The unchanged repair base also reproduced the existing NB1c failure (59/60). NB1c races two fixture files with different pre-encoded generations. The first Core run could not resolve Git objects through the Windows worktree pointer from WSL. Both Git-backed tests passed after pointing WSL Git at the same worktree's existing Git metadata.

Run the browser gate from `Tools/MultiRackSitkaP1Lab` with `bash tests/jay-windstorms-part2-ui/run-jay-windstorms-edge.sh` after the WSL build. The seed 172, 40×40 m, two-lane woodland produces a windstorm with 12 victims and a good oak mast in Year 1. The grouped view was 267,594 bytes at each size. Both screens showed two workspace columns without horizontal overflow and the three live lens readouts. The captured Habitat map showed the logs pointing southeast. Edge measured a screen bearing of 129.306099° for a known F32 bearing of 129.306107°. A fresh UI process loaded the same Save v3 settings, grouped storm and mast History, deadwood IDs and orientation, exposure, and retained timber at each size. Each of the four browser phases had zero console errors and zero HTTP 4xx/5xx and closed Edge cleanly. All four UI processes exited 0 on SIGINT with empty stderr.

Repair logs and G3 report are in `/tmp/ccf-jay-windstorms-repair.7G3XZRBW/`. Edge logs, measurements and PNG captures are in `C:/Users/hp/AppData/Local/Temp/ccf-jay-windstorms-edge.1fGPk6nd/`. The WSL test launches used an external per-process port filter so ephemeral binds excluded 33767, 43649 and 46593. Preliminary Edge runs exposed a JSON float representation difference, an asynchronous slot-list refresh and a Windows localhost relay startup race. The passing run used the corrected assertions and readiness wait.

The repair is based on the original pinned lineage. `origin/integration/2d-sim` had independently advanced to `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` before the repair. `origin/main` stayed at `bdeb6a324acaf4129c10fb0846faac8b64974360`.

## Implemented

| Row | Result |
|---|---|
| JW-P2-01 | The storm step resolves one woodland-wide event for each destination year after committed management and before adult competition and growth. Victims become uprooted deaths, get one fallen record and add one capped recent opening. Regeneration uses the storm-adjusted roster. The existing good oak mast triggers jay dispersal from positive-potential mature sources, with delivered and exported diversions both debited from ordinary seed rain. Nearby deliveries are accounted for separately. |
| JW-P2-02 | The continuation keeps storm resolution, event history, openings, and extraction IDs. Leave is the default. Both extraction choices require an authoritative approved Work Plan covering the exact stem, and share the existing Money-enabled contractor settlement with any other harvest orders. Sell credits the existing grade revenue at multiplier 1.00, and Keep credits retained volume with zero sale revenue. Execution replay returns the original receipt. |
| JW-P2-03 | The six frozen salt families are registered by reference to the existing Part 1 constants. The live registry tests check the literal names, uniqueness and prefix freedom. |
| JW-P2-04 | New Woodland exposes Jay, Nearby Oak Woodland with a chosen edge, and Windstorms for Forest Maker woodlands. Each preset starts with all features off and Storm Model 0. West is the default for an enabled Nearby source without a supplied edge. |
| JW-P2-05 | Save v3 adds optional `jayWindstorms` v1 state, and older saves default off. The event bearing is the exact `(float)(u * 360.0)`, stored with the existing F32 bit-string format. The map shares the bearing by storm year and rounds only display text. Extracted logs remain in history and are omitted from active deadwood. Saved salvage approvals reload as drafts. |
| JW-P2-06 | Regeneration, Harvesting and Habitat show live readouts. Alerts and History group storm and mast outcomes. Windthrown log icons rotate to the shared blow-towards bearing. The Harvesting inspector offers salvage choices and the teaching note dates Storm Darragh and Storm Eowyn without making a timber-market claim. |

Part 2 uses the locked Part 1 formulas, stream IDs and refusal codes. The specification records the discrete-source debit, the clipped-ground-cell convention and the lossless bearing boundary. The recent-opening input uses the frozen Unity cap and half-life with the existing 2D lattice. The strictly frozen V2 payload carries windthrow deaths and temporary sequential deadwood IDs inside V3, and V3 restores the live IDs. The generation recipe hash still identifies the existing geometry and planting fields. Simulation options are restored onto the recipe through the V3 feature block.

## Original implementation verification

The commands ran from `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-JayWindstorms-Part2-20261128/Tools/MultiRackSitkaP1Lab`. System `/usr/bin/dotnet` selected SDK **8.0.133**. Linux Node was **26.13.1**. The qualified ignored P0 DLL was present before the retry and matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

| Command | Result | Evidence |
|---|---|---|
| `/usr/bin/dotnet build MultiRackSitkaP1Lab.sln` | 0 warnings, 0 errors | `build-solution.log` |
| `/usr/bin/dotnet run --project tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` | 49 passed, 0 failed | `natural-processes-tests.log` |
| `/usr/bin/dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 331 passed, 0 failed | `core-final-tests.log` |
| `/usr/bin/dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 60 passed, 0 failed, including legacy V2 golden bytes and new V3 round-trip | `save-tests.log` |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj` | 0 warnings, 0 errors | `ui-build.log` |
| `node build/2d-gate/module-graph.mjs` | 17 reachable modules, acyclic, 1 module script tag | `module-graph.log` |
| `DOTNET=/usr/bin/dotnet TMPDIR="$p2_tmp" tests/ui-smoke-multiarea.sh "$p2_evidence/ui-smoke"` | 377 passed, 0 failed | `ui-smoke.log` |
| `node tests/jay-windstorms-part2-ui/drive-chromium.mjs "$p2_evidence/browser"` | 42 passed, 0 failed across native Chromium 156 at 1920×1080 and 1280×720. Zero console errors and zero HTTP 5xx, and all four UI servers stopped cleanly. | `browser.log`, `browser/` |
| `python3 "$p2_evidence/verify-frozen-anchors.py" . build/2d-gate/frozen-anchors.json "$p2_evidence/core-final-tests.log" "$p2_evidence/frozen-anchors.json"` | 9/9 exact, zero drift | `frozen-anchors.json`, `anchor-runtime-observations.txt` |

The smoke run used a fresh `p2_tmp="$(mktemp -d /tmp/ccf-jay-windstorms-smoke.XXXXXXXX)"` and a shell function that mapped the harness's lab-relative `git -C` lookup to the assigned worktree. The packet evidence directory is `p2_evidence=/media/jer/Files/CCF/Verification/Multi-2D-JayWindstorms-Part2-20261128`. The anchor script is the unmodified Python body of the existing G3 gate. Part 1 ran on `437207875b2b02e528f817c86da4759645cfcf96`. The subsequent source delta is one JavaScript line with an empty Core and standalone-test comparison. The exact final Core, UI, save and browser gate logs are linked above.

The first UI smoke attempt stopped at J99 because its simulated document lacks `document.addEventListener`. The repair registers the same listener on the stable inspector element. The unmodified smoke harness and both Chromium sizes passed after the repair. The enabled browser fixture's grouped event view was 267,594 B at both sizes. The existing MA-1 steady-thinning fixture's Year-30 read used its established soft-limit fallback at 525,093 B. The smoke also verified the explicit strict-ceiling refusal.

### Frozen anchors

Both models off produced zero extra natural-process RNG draws. These are the observed SHA-256 values compared with `build/2d-gate/frozen-anchors.json`.

```text
1 PASS 7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece
2 PASS a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d
3 PASS 814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287
4 PASS 8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb
5 PASS c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35
6 PASS c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8
7 PASS 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d
8 PASS 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
9 PASS 93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f
```

The Save v2 golden retained its 24,703-byte encoding and SHA-256 `c0ea8a460d9ebee53dc6e2f03bd88c72032d2916fa9614f1fc370532b5b7bee7`. The `src/Core/Phase1/` base-to-candidate diff is empty.

### File fence and working tree

The base-to-candidate diff contains 45 files inside the allowed specification, `src/Core/MultiArea/`, `src/Core/Saves/`, `src/Core/RngSalts.cs`, `src/Ui/`, `tests/Core.Tests/`, `tests/Phase1.Save.Tests/` and `tests/jay-windstorms-part2-ui/` paths. The only additional file at branch tip is this handoff. The protected Part 1 engine and standalone test sources, Phase 1 save sources, Unity paths, Roadmap, project and research docs, and the protected UI paths compare byte-identical with base. The full name list is in `candidate-fence.txt` and `final-fence.txt`.

Verbatim `git diff --stat 135b8561b595219b1b54ac547c94ea8d1f371be2..ed493eb76071cd6cb57f92c7d3d074a8b60b27cb` output.

```text
 .../src/Core/MultiArea/AnnualPipeline.cs           |  47 +--
 .../MultiArea/Economy/EconomyQuoteCalculator.cs    |  24 +-
 .../MultiArea/ForestMaker/ForestMakerRecipe.cs     |   6 +-
 .../Core/MultiArea/JayWindstorms/JaySeedRain.cs    |  77 +++++
 .../JayWindstorms/JayWindstormsReadout.cs          |  25 ++
 .../MultiArea/JayWindstorms/JayWindstormsState.cs  |  48 ++++
 .../Core/MultiArea/JayWindstorms/WindstormStep.cs  | 118 ++++++++
 .../Core/MultiArea/JayWindstorms/WindthrowWork.cs  | 100 +++++++
 .../MultiAreaContinuation.Commands.Plan.cs         |  25 +-
 .../src/Core/MultiArea/MultiAreaContinuation.cs    |  55 +++-
 .../src/Core/MultiArea/MultiAreaContracts.cs       |   5 +-
 .../src/Core/MultiArea/MultiAreaHistoryQuery.cs    |  36 ++-
 .../src/Core/MultiArea/MultiAreaUiReadout.cs       |   3 +-
 .../src/Core/MultiArea/Phase2Annual.cs             |  27 +-
 .../src/Core/MultiArea/Phase2Rules.cs              |   9 +-
 Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs     |  13 +
 .../src/Core/Saves/FeatureBlockRegistry.cs         |   1 +
 .../Core/Saves/JayWindstormsFeatureBlockCodec.cs   | 225 +++++++++++++++
 .../src/Core/Saves/SaveV3Codec.cs                  |  21 +-
 .../src/Core/Saves/SaveV3Format.cs                 |   2 +
 .../src/Core/Saves/ScotsPineFeatureBlockCodec.cs   |   5 +-
 .../src/Ui/MultiApi.JayWindstorms.cs               |   9 +
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs |   5 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs  |   5 +-
 .../src/Ui/MultiApi.Woodland.cs                    |  22 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs    |   5 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js      |  27 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js |  18 +-
 .../src/Ui/multi/dialogs/execute-confirm.js        |  13 +-
 .../src/Ui/multi/dialogs/woodland.js               |  16 ++
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js     |  21 +-
 .../src/Ui/multi/map/renderer-svg.js               |  11 +-
 .../src/Ui/multi/modes/interactive.js              |   8 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html  |  21 +-
 .../src/Ui/multi/panels/inspector.js               |  58 +++-
 .../src/Ui/multi/panels/time-history.js            |  25 +-
 .../src/Ui/multi/panels/work-plan.js               |  38 ++-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js    |   7 +
 .../tests/Core.Tests/JayWindstormsPart2Tests.cs    | 136 +++++++++
 .../tests/Core.Tests/Program.cs                    |   1 +
 .../Phase1.Save.Tests/JayWindstormsSaveTests.cs    |  65 +++++
 .../tests/Phase1.Save.Tests/Program.cs             |   1 +
 .../jay-windstorms-part2-ui/drive-chromium.mjs     | 317 +++++++++++++++++++++
 specs/multi-2d-jay-windstorms-v1/spec.md           |  16 +-
 specs/multi-2d-jay-windstorms-v1/tasks.md          |  14 +-
 45 files changed, 1611 insertions(+), 120 deletions(-)
```

Verbatim `git diff --stat` output after the candidate commits.

```text
```

Verbatim `git status --short` output after the candidate commits.

```text
```

## Deviations from frozen contracts

- The independent review returned **NEEDS CHANGES** because the S0-06 pipeline order had changed without a written amendment. The repair records the authorization in [Jay and Windstorms §5.1](../../../../specs/multi-2d-jay-windstorms-v1/spec.md#51-part-2-persistence-and-model-boundaries). S0 §6.2 makes the Phase 3 slot provisional and frozen-contracts item 5 allows a reviewed spec to add a slot. The Part 2 order is `Windstorm, AdultGrowth, Deadwood, Regeneration, YearRecord, ReservedPhase2BYearEndSummary`. The provisional `ReservedPhase3DisturbanceStep` is removed and `WindstormStep` realizes that slot at index 0, before competition and growth. `WindstormStep` writes victims' fallen deadwood. `DeadwoodStep` skips windthrow deaths to avoid duplicates. With Storm Model 0, the step returns before any read or RNG draw and preserves the frozen anchors and Phase 1 behaviour.
- `s0a-move-table.json` remains a historical S0a extraction fixture with `gateEnforce: false`. A forced run checks both `expectedSteps` and `reservedNoOpSteps` and requires the removed class to exist. Editing `expectedSteps` alone would leave a contradictory check. Updating both would change the original move-proof contract. The Part 2 order is recorded above and in the spec.
- Felling openings enter at execution and are first read at full strength. Windthrow openings decay once in the storm step that creates them and are first read the following year at about 0.794 of their starting strength.
- The fallen-log icon uses one shared blow-towards bearing per storm year. The east-pointing SVG symbol rotates by `bearing - 90` with north at map-up.
- The History natural-death tree list excludes windthrow and reports those victims under the grouped storm. The canopy's cumulative natural-death count includes windthrow.

## NOT TESTED

- Full 2D gate, its self-test, the full Step 2 browser matrix, Unity, and P0 rebuild.
- Enabled full-size or multi-decade woodland in Edge and a separate survey-mode salvage refusal probe.
- Fresh independent review of the repair, post-integration qualification, and dashboard synchronization.
