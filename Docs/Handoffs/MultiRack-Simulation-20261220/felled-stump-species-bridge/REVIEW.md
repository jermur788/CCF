# Independent review of felled stump species

Reviewed `feat/multi-2d-felled-stump-species-bridge-20261220` at `dc6fb028af5c77e1ab5210aa8945cf20c3bbc45b` against `integration/2d-sim` at `e88d172f4f68ba09c9f154922901e939eb43166e`. The Unity consumer was read at `ec6d41e45fbe5fe825da5e84a6375868dc218ea9`. All three remote tips matched after `git fetch origin`.

## Contract and source

`GET api/unity-bridge/rack-snapshot` appends the string `speciesId` after `fellYear` on each `stumps[]` object. The nine existing fields, their order, the harvest filter and the buffer test are unchanged. `RackStand.PlantRack` passes the snapshot to `RackStumps.Plant`, which reads `item["speciesId"]` with these exact matches.

| Tree | JSON value | Unity model |
|---|---|---|
| Sitka spruce | `sitka-spruce` | `Sitka` |
| Sessile oak | `sessile-oak` | `Oak` |
| European beech | `beech` | `Beech` |

All six clean and mossy prefab paths exist at the Unity revision. Missing or unrecognised values still use Unity's counted Sitka fallback. None of the three named values takes that path.

Both trees and stumps use one committed composite snapshot. `MultiAreaEcologyBuilder.Build` copies non-Sitka entries from the entire Phase 2 adult map without filtering by life state or rack, then adds non-Sitka deadwood records. A felled stem left as deadwood gets its species from the same Phase 2 lookup. Tree IDs are unique across racks, so a buffer changes inclusion only.

Forest Maker records oak and beech by assigned tree ID for both generated and custom stands. Custom European beech is normalised to `beech`. Natural and planted promotions add broadleaf IDs. Execute retains them and the annual step copies the map. The v2 root mapping captures and restores `TreeSpecies` without a living-only filter. The v3 projections for additional species retain oak and beech. I found no supported path that drops a felled oak or beech from the map.

Missing IDs mean Sitka under `MultiAreaPhase2State.SpeciesIdOf`. The ecology builder also returns null if Stage 5 or Phase 2 state is missing. Supported model combinations, session construction and save validation require both when species are enabled. In valid sessions a null ecology therefore corresponds to the species model being off.

## Independent checks

- Reviewed all 3 commits and 7 changed files (253 insertions, 5 deletions). All paths are within the fence. `git diff --check e88d172f...dc6fb028` passed. The protected path diff was empty. No changes to Core, simulation maths, RNG, hashes or save codecs. Manual review and a scan of added lines found no personal names, host usernames or home paths.
- From `Tools/MultiRackSitkaP1Lab`, SDK 8.0.134, `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release --disable-build-servers` passed with 0 warnings and 0 errors. The read-only reference DLL matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after.
- `dotnet run --no-build -c Release --project tests/UnityBridge.Tests` exited 0. All 9 sections passed, with 65 new checks and 809 existing checks, 874 total.

`Harness.Call` invokes the real in-process request handler and parses the response bytes. The new test checks three distinct tree IDs against the pre-felling ecology map and literal species values after Execute, at year 1 and after each reload. A missing key fails the ordered key assertion. A wrong value or swapped species fails the per-ID assertions. Both loads reverse an observed move to year 2 and restore the full year-1 stump array including year-0 fells.

The v3 case uses the ordinary save route. The v2 helper captures the live session and encodes it with `Phase1SaveCodec` into a separate slot. The listing confirms a loadable schema-2 save at year 1, and `multi/load` dispatches it to the v2 restore path.

Buffer and Forest Maker species handling were checked by source inspection. The new runtime fixture uses MA-1-MIXED rack 1 with zero buffer. Unity rendering was not run. For a live check, fell one of each species there, enter the rack walk and confirm three matching stumps and `fallback=0` in `CCF_BRIDGE_STUMPS`.

## Findings

No blocking findings.

**Non-blocking documentation clarification** — `BUILD-HANDOFF.md` lines 38–41 can suggest that MA-1 illustrates a null ecology. To reproduce, follow the MA-1 branch in `src/Ui/Program.cs` lines 120–124 and `MultiSessionHost.BuildBuiltIn` to `MultiAreaModelSelection.Phase2`, then inspect `Phase2Options.Default` and `MultiAreaEcologyBuilder.Build`. MA-1 starts with species enabled and an empty map. It illustrates the missing-ID case. Both cases correctly emit `sitka-spruce`.

INTEGRATION DECISION: APPROVE
