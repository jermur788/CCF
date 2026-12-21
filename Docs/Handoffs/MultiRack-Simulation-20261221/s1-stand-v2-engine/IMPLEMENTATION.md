# Scenario 1 starting stand v2 — implementation handoff

The sole builder was Codex GPT-6.3 Astra, high effort, standard speed. This is a local implementation for independent review. The coordinator handles publication, the ledger and cleanup. No merge or integration is authorised in this pass.

| Reference | Revision |
| --- | --- |
| Feature branch | `feat/multi-2d-s1-stand-v2-wolf-extend-forms-20261221` |
| Integration base and context | `bf65fa217b3d4cf18456312130bb9da6b76ef3f5` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Implementation and tests | `c89d0b82e49b93f51578e7b2f909a062affb8084` |
| Handoff | This file in the following documentation commit |

## Player result

Fresh Scenario 1 and Scenario 1 Replica both produce 246 living Sitkas, 123 per rack over 0.16 ha, or 1,537.5 stems/ha. The planted ground cells outside the central rack have mean light indices of 0.009865 and 0.010262, with maxima of 0.035385 and 0.048135. These are simulated values and the starting dimensions are gameplay calibration.

Rack 1 tree 99 is a Crop Candidate. Its strongest competitor, tree 93, is a dominant, coarse-branched Class C tree at 16.229 m against 16.895 m. Its level crown makes it a release example. It has no automatic Habitat shield. Marking it Habitat protects it from Fell. Rack 1 tree 122 retains a coarse-branching recommendation from the existing grading rules. Rack 2 tree 13 retains an explicit fork.

Mark Rack 1 tree 99 Crop, queue tree 93 for Fell and mark tree 122 Habitat. Extend Treatment returns Comparable, zero warnings, Rack 2 tree 13 and zero Habitat shortfall. In the preview each target keeps `habitatTreeIds` and adds `habitatReasons` keyed by tree ID and `habitatShortfall`. Blocking every structural choice gives an empty list and a shortfall of one.

## Changes and decisions

- Forest Maker writes `startingStandVersion` last and only for the new stand. The exact starter recipe posted to the woodland API and the Replica use the same fresh-start helper. Ordinary generator calls and old saves keep their existing recipe. Other builder inputs do not opt in. Unsupported versions are refused. The generator stays `ccf-2d-forest-maker` v1 with the same note, and the Save v3 genesis block stays v1.
- The generator assigns cleared IDs before pairing broad stems with eligible misses. It skips unpairable broad draws, including MA-A-0117, and proceeds in draw order until three pairs exist in each rack. Missing ordinals are 70, 87 and 98 in Rack 1 and 45, 65 and 97 in Rack 2. C2 equilibrium uses all survivors before the one-time radius adjustment. The v2 content hash is `43432de608f893c18e31a5b2d91b4c1a73e03df98db30600105dc2cb6002d192`.
- Regeneration rebuilds a read-only map of six coarse and six forked IDs from the original recipe. Session views and direct marteloscope reads share those fixed traits. Save restore uses the actual saved radii. Crop spacing runs before the release check. A marked Crop qualifies directly. An unmarked Crop Candidate must beat every living neighbour in the rack's 8 m report by at least 5%. The rank, distance, height, vigour, form and designation checks affect only the recommendation. Cavities keep their protection.
- Extrapolation checks structural recommendations, the 3.5 m clearance from Crop Candidates and retained Crops across the stand, the target release radius, existing orders and marks, and 85% spacing. It preserves percentile ordering and deterministic ties. The legacy starter test now expects a shortfall where a straight fallback was previously proposed. The Prune protection test uses v2 so it still blocks a real proposal.
- The full and compact view and the live bridge share the Core resolver for the optional living Sitka field `sitkaVisualForm`. ID hash selects variants. Straight stems use the existing open-grown competition threshold or zero competition for CropReleased. Minor sweep and cavities use interior variants. Broken top and explicit fungi have resolver tests, but the current stand has no source of those traits. Neither a cavity nor a Habitat mark implies fungi.
- Changes are confined to Core MultiArea, MultiApi C# files, C# tests and this handoff. The checkout began clean. No assets, Unity data, project settings, packages, launcher, web files or project documents changed.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` with the SDK selected by `global.json` (8.0.134) and the existing read-only P0 reference.

```sh
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release
dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release
dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll
dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll
dotnet tests/UnityBridge.Tests/bin/Release/net8.0/UnityBridge.Tests.dll
dotnet tests/UnityBridge.Tests/bin/Release/net8.0/UnityBridge.Tests.dll --stand
```

All four builds passed with zero warnings and errors. Core passed 538/538 and Save passed 126/126, including growth through year 3 with repeated restore, refusal of unsupported versions, historical starter regeneration and the frozen v2 encoding. The bridge reported 809 checks plus 1,778 live-marking, 65 stump species, 37 slot guard and 49 Scenario 1 checks. The targeted invocation repeats those 49 checks.

The nine frozen anchors passed using the anchor verifier in `build/2d-gate.sh` against `build/2d-gate/frozen-anchors.json`, the Core log, source pins and DLL. The 288-tree starter and cleared 252-tree hash `a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2` remain unchanged. The P0 SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The diff, path fence, privacy and protected port checks passed. Raw logs remain in the coordinator's external builder logs.

Independent review remains pending. Browser, module graph, Unity and rendering checks are outside this pass. The existing JavaScript treatment harness still assumes 252 fresh trees. The C# route checks cover the new contract. No visual assets or client wiring were changed.
