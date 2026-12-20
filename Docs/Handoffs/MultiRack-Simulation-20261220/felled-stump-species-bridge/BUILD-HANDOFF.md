# Felled Stump Species in the 3D Bridge: Build Handoff

- Task: felled-stump-species-bridge
- Role: Builder (write role). Claude Opus 5.5 (`claude-opus-5-5`), effort high, worked alone (no subagents)
- Branch: `feat/multi-2d-felled-stump-species-bridge-20261220`, started at
  `e88d172f4f68ba09c9f154922901e939eb43166e` (= `origin/integration/2d-sim`, checked after `git fetch origin`)
- Date: 2026-12-20
- Status: **done, ready for review. Not merged.** Only the feature branch was pushed. Nothing went to
  `integration/2d-sim` or `main`.

## Outcome in one paragraph

The rack-snapshot bridge listed felled trees under `stumps` without a species, so Unity drew every stump as Sitka
spruce. Each `stumps[]` entry now also has a `speciesId` field. It comes from the same authoritative Core species map the
`trees` list already uses (`snapshot.Ecology.SpeciesByTreeId`). The change is additive. The existing stump fields keep
their names, values and order, and `speciesId` is appended last. There is **no change to simulation maths, RNG, hashes,
save codecs or `src/Core/**`**. Unity commit `ec6d41e4` (`Assets/ForestPrototype/Bridge/RackStumps.cs`) already reads this
field, so no Unity change is needed.

## Field contract

`GET api/unity-bridge/rack-snapshot` → `stumps[]`, each entry in this key order:

`treeId`, `areaId`, `rackIndex`, `inBuffer`, `xM`, `yM`, `zM`, `dbhCm`, `fellYear`, **`speciesId`** (new, string)

| Felled tree | Emitted `speciesId` | Unity `ec6d41e4` model |
|---|---|---|
| Sitka spruce | `sitka-spruce` | Sitka |
| Sessile oak | `sessile-oak` | Oak |
| European beech | `beech` | Beech |
| Scots pine (Forest Maker stands only) | `scots-pine` | Sitka, counted in `fallback` |
| Downy birch (Forest Maker stands only) | `downy-birch` | Sitka, counted in `fallback` |
| Common alder (Forest Maker stands only) | `common-alder` | Sitka, counted in `fallback` |
| Not in the species map | `sitka-spruce` | Sitka |

- Core constants checked: `Phase2Species.SitkaId = "sitka-spruce"`, `OakId = "sessile-oak"`, `BeechId = "beech"`
  (`src/Core/MultiArea/Phase2Models.cs`). The pine, birch and alder IDs come from `SpeciesMoistureTable`.
- **No-entry case:** this matches the `trees` projection (`?? Phase2Species.SitkaId`). The reason is that Core leaves
  Sitka spruce out of the map on purpose (`MultiAreaEcologyBuilder.Build`: "missing = sitka-spruce"). The whole map is
  also absent (`Ecology == null`) when the species model is off, and then every tree is Sitka spruce (for example the
  all-Sitka MA-1 stand). So a missing entry really means Sitka spruce, not "unknown".
- Felled trees keep their species entry. Nothing in Core removes entries from `Phase2State.TreeSpecies`, and the tests
  confirm this after Execute, after a year advance and after both reloads.
- The pine, birch and alder rows are read from the code path and are not exercised by a test. Unity has no stump model
  for them, so it falls back to Sitka on purpose. That would be a separate Unity task.

## Files changed (all inside the fence)

```
Docs/Handoffs/MultiRack-Simulation-20261220/felled-stump-species-bridge/BUILD-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261220/felled-stump-species-bridge/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs
Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/Harness.cs
Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/README.md
Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/StumpSpeciesTests.cs
```

| Commit | What |
|---|---|
| `dcc84475b3763544f6c6bd9899ca951b4d6b5445` | `HarvestStumps` takes the composite snapshot and appends `speciesId` (6 lines added, 2 removed) |
| `c6e6fda8c586c44901f34d8fe9f04160f66fb3b5` | Tests, a `Harness.WriteSaveV2` helper, and the README `stumps` contract line |
| (this commit) | This handoff and the routing ledger line |

## Tests

New file `tests/UnityBridge.Tests/StumpSpeciesTests.cs`, run first from `Program.cs` against its own fresh `Harness`
(the real UI bootstrap on the MA-1-MIXED stand). Every step uses the real HTTP route handlers:

1. Pick one unmarked living Sitka spruce, Sessile oak and European beech in rack 1 (Area B holds the mixed species; Area
   A is all Sitka). Use `multi/pending/add` for each, then `multi/plan/approve` and `multi/plan/execute`.
2. `rack-snapshot?rack=1&bufferM=0`. There are exactly three stumps, keys in the order above, and `speciesId` is exactly
   `sitka-spruce` / `sessile-oak` / `beech`. Every stump agrees with `ecology.speciesByTreeId` (missing = `sitka-spruce`).
   `areaId`, `rackIndex`, `inBuffer`, `yM` and `fellYear` are unchanged, and `xM`, `zM`, `dbhCm` equal the standing
   tree's values.
3. Advance to year 1, so the stumps were felled in an earlier year, and check again.
4. **Save v3:** `multi/save` returns `schemaVersion` 3. Advance to year 2, `multi/load`, then check the year is 1 again,
   the species checks pass, and the stumps array is deep-equal to the year-1 snapshot.
5. **Save v2:** v2 can carry species. `Phase1Phase2State.TreeSpecies` is part of the v2 state, and this harness has
   decay off, so Core's v2 restore accepts it. The Save route always writes v3 for built-in stands, so
   `Harness.WriteSaveV2` captures the live session with Core's own `CaptureSave` + `Phase1SaveCodec.Encode` and writes it
   to a slot. `multi/saves` lists it as `schemaVersion` 2, `canLoad` true, year 1. Then advance to year 2,
   `multi/load`, and the same checks pass with a deep-equal stumps array.

**Fail-before evidence** (the new tests against unfixed code, each time with the fix put back afterwards):

- Base `MultiApi.UnityBridge.cs` from `e88d172f`: `Unhandled exception. System.Exception: stump keys in order after
  Execute`, exit 134. The field is missing entirely.
- Mutant that always emits `speciesId = "sitka-spruce"`: `Unhandled exception. System.Exception: stump species match Core
  after Execute`, exit 134.

## Build and test results (from `Tools/MultiRackSitkaP1Lab`, .NET SDK 8.0.134 per `global.json`)

| Gate | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | Build succeeded, 0 Warning(s), 0 Error(s) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | Build succeeded, 0 Warning(s), 0 Error(s) |
| `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release --no-incremental` | Build succeeded, 0 Warning(s), 0 Error(s) |
| Baseline `dotnet run --no-build -c Release --project tests/UnityBridge.Tests` on base `src` | 8 PASS sections, `PASS 809 checks`, exit 0, no failures before the change |
| Final, same command on head | New section `PASS ... across Save v3 and v2 (65 checks)` + the same 8 PASS sections, `PASS 809 checks`, exit 0 (874 checks, 0 failed, 0 skipped) |

`src/Core/**` was not edited, so the Core.Tests, frozen-anchor and Phase1.Save.Tests gates do not apply. The test
project is not in the solution; it is built and run by its own csproj, as its README describes.

Hygiene: `git diff --check e88d172f...HEAD` is clean. Every changed path is inside the fence. A privacy scan of the
diff found no personal names, host usernames or home-directory paths. The `.p0ref/SitkaLab.Core.dll` SHA-256 was the
same before and after (`9a99f781…4b3`), and it was not rebuilt. The harness uses in-process route handlers and port 0
on loopback, so no server process was left running.

## Not verified

- **Unity was not run.** The Unity side is checked only by reading `ec6d41e4:Assets/ForestPrototype/Bridge/RackStumps.cs`.
  It reads `item["speciesId"]` and maps `sessile-oak`/`beech`/`sitka-spruce`. A live 3D rack walk that shows
  species-matched stumps, and `CCF_BRIDGE_STUMPS ... fallback=0` on the mixed stand, still needs a Unity session.
- Pine, birch and alder stumps on Forest Maker stands (emitted IDs read from code, not tested; Unity falls back to Sitka).
- Browser suites, view25d tests, `2d-gate.sh`, `selftest.sh` were skipped, as the task packet said.
