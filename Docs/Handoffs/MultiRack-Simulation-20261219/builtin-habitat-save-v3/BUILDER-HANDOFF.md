# Builder handoff: built-in stands save Habitat Tree marks (Save Version 3)

- Branch: `feat/multi-2d-builtin-habitat-save-v3-20261219`
- Base: `origin/integration/2d-sim` at `3b3e0da4020fbf0ef80d634f4e7ebbe86e9484e2` (confirmed before starting)
- Role: builder (write). Feature branch pushed. No merge, no PR, no review branch.
- Tools used: .NET 8 SDK (8.0.134, from `global.json`), Node 22 on Linux. No Unity, no browser.

## In plain words

Before this change, the built-in stands (MA-1 and MA-1-MIXED) saved in the old Version 2 format. That format has no place for Habitat Tree marks, so the marks were lost on Save → quit → Load.

Built-in stands now save in Version 3, like Forest Maker woodlands. A Forest Maker save carries its recipe so the woodland can be rebuilt. A built-in save carries the built-in stand's name and model settings instead. Loading it puts the save into the open built-in stand with that name, the same way Version 2 loads work now. Habitat marks, Crop marks, Work Plan orders and stand state all come back.

Unchanged:

- Old Version 2 built-in saves still load, and their files are never rewritten.
- Forest Maker saves are byte-for-byte the same as before.
- Built-in stands with Money On still cannot save.
- Stand generation and the 9 frozen anchors did not change.

## What changed and why

| File (under `Tools/MultiRackSitkaP1Lab/`) | Change |
|---|---|
| `src/Core/Saves/BuiltInStandBlockCodec.cs` (new) | `BuiltInStandIdentity` (stand key, model vector, Economy flag); `BuiltInStands` (the two known stands, each mapped to its experiment ID); `BuiltInStandBlockCodec`, a strict, canonical identity block. |
| `src/Core/Saves/SaveV3Format.cs` | New block key `builtInStand`. `SaveV3Decoded` and `MultiDecodedSave` get an optional `BuiltInStand` (null for v2 files and Forest Maker files). |
| `src/Core/Saves/FeatureBlockRegistry.cs` | Registers the new codec. |
| `src/Core/Saves/SaveV3Codec.cs` | `Encode` takes an optional built-in identity and writes the block only when one is given, so Forest Maker output is unchanged. `Decode` reads the block, then checks it against the header (`RequireBuiltInStandMatches`). |
| `src/Core/MultiArea/MultiAreaContinuation.cs` | `CaptureSaveBytes` writes v3 + `builtInStand` for MA-1 / MA-1-MIXED. New `RequireBuiltInV3Loadable` (a check that changes nothing, used by load and the slot list). New `RestoreBuiltInV3`: checks the fence and identity, then reuses the existing verified v3 restore (`RestoreVerifiedV3IntoFreshSession`) in place. The built-in Economy refusal message no longer says "Save v2". |
| `src/Ui/MultiApi.Saves.cs` | Load sends a built-in v3 slot to `RestoreBuiltInV3` on the open stand, like v2 does. The slot list checks built-in v3 slots against the open stand. The two new refusal codes count as "incompatible". Removed a `SchemaVersion = 2` default that no caller used. |
| `src/Ui/MultiApi.View.cs` | Built-in + Money On notice text: removed "frozen Save v2". |
| `src/Ui/multi/api.js`, `commands.js`, `dialogs/woodland.js` | Same: four user-facing lines that said built-in stands use "Save v2" are reworded. No logic changed. Nothing under `map/`, `view25d/` or `assets/` was touched. |
| `tests/Phase1.Save.Tests/BuiltInHabitatSaveV3Tests.cs`, `BuiltInSaveScenario.cs` (new), `Program.cs` | 10 new tests (BIV3-1 … BIV3-10), registered at the end of the runner. |
| `tests/Core.Tests/Phase2A2Tests.cs`, `tests/Phase1.Save.Tests/{ScotsPine,BirchAlder}SaveTests.cs`, `StandingDeadwoodTests.cs` | Five tests that asserted "built-in saves as v2" were updated (listed below). |

## Header and identity design

**Where the identity lives.** The owner chose "the v3 header gets an optional built-in stand ID with its model settings, used instead of a recipe". The `header` object inside a v3 file is the frozen v2 header. The frozen code under `src/Core/Phase1/**` writes and checks it field by field, and that code is off limits. A new header field would also change the v2 format. In Version 3, a recipe is not in the header either: it is the `genesisRecipe` block. So the built-in identity goes in the same place, as a sibling block, `blocks.builtInStand`. This is the v3 way to add optional, versioned data that is left out when absent. A save names either a recipe or a built-in stand, never both.

**Data (block version 1, canonical, keys in this order):**

```json
"builtInStand":{"blockVersion":1,"data":{"standId":"ma-1","models":{"adult":1,"mortality":1,"crown":1,"regeneration":1,"species":1},"economyEnabled":false}}
```

- `standId` is the stable stand key (`ma-1` or `ma-1-mixed`), the same key the woodland picker uses. Each key maps to one experiment ID (`mad-sitka-ma1-two-area-v1`, `mad-ma1-mixed-demo-v1`). The header's genesis must name that experiment.
- `models` is the model vector the stand ran with. It must equal the header's. The header's own model vector, genesis (content hash, seeds, areas) and engine lineage are then checked against the running stand with the existing `Phase1SaveCodec.RequireExpected`.
- `economyEnabled` is always `false` (built-in + Money On is refused before any write).
- The block key sorts before every state block, so it decodes first. It restores no state.

**Determinism.** The block is written with the shared `CanonicalWriter`. Decode re-encodes it and requires the exact bytes. Forest Maker saves never get the block, so their bytes match the base commit exactly (pinned in BIV3-3).

**Refusals (all fail closed; a refused load leaves the live woodland exactly as it was):**

| Case | Where | Code |
|---|---|---|
| Unknown stand key | block decoder | `SaveBuiltInStandUnknown` |
| Recipe and built-in stand together | `SaveV3Codec` (decode and encode), and again on load | `SaveInconsistent` ("names both") |
| Stand key's experiment ≠ header experiment | `SaveV3Codec` | `SaveInconsistent` |
| Block model vector ≠ header model vector | `SaveV3Codec` | `SaveInconsistent` |
| Unsupported model vector in the block | block decoder | `SaveModelUnsupported` |
| Block claims Economy, or an `economy` block is present | `SaveV3Codec` | `SaveEconomyRequiresV3` |
| Wrong open stand (other built-in stand, or a Forest Maker woodland) | `RequireBuiltInV3Loadable` | `SaveBuiltInStandMismatch` |
| Open built-in stand has Money On | `RequireBuiltInV3Loadable` | `SaveEconomyRequiresV3` |
| Header model vector / genesis / lineage ≠ running stand | existing `RequireExpected` | `SaveModelMismatch` / `SaveGenesisMismatch` / `SaveLineageMismatch` |
| Stale fence | existing `RequireFence` | `PlayerSourceStale` / `PlayerPlanStateStale` |
| Wrong key order, unknown key, bad block version | block decoder | `SaveNotCanonical` / `UnknownKey` / `SaveBlockVersionUnsupported` |

**Load behaviour.** A built-in v3 load works like a v2 load: it restores in place into the open matching stand and mints a new session ID. Saved approvals come back as an unapproved draft. Every restored order is checked again. Baselines and checkpoints start fresh. Habitat marks are carried over, through the same code the Forest Maker v3 load already uses. Like the v2 path, it does not ask for unsaved-progress confirmation (the page always sends `confirmDiscardUnsaved: true` anyway).

**Slot list.** A built-in v3 slot is `valid` and loadable only when the open stand is the same built-in stand with Money Off. Otherwise it is `incompatible`, with `SaveBuiltInStandMismatch` or `SaveEconomyRequiresV3`. A slot naming a stand this build does not know is `incompatible` (`SaveBuiltInStandUnknown`), not "corrupt".

**One more consequence.** Version 3 writes every block that applies. A browsed built-in stand therefore now also keeps its deer stem-form damage (`stemFormDamage` block), which Version 2 dropped. No other v3-only state can exist on a built-in stand: standing deadwood, old-age death, Scots pine, birch/alder, site moisture and jay/windstorm processes all require a Forest Maker woodland, and Economy is refused.

**Scenario 1.** The Scenario 1 tutorial starter and the Scenario 1 Replica are Forest Maker woodlands, not built-in stands. They already saved as v3 and their bytes are unchanged (BIV3-3 pins the starter). The Replica label-marker code was not touched. It still applies only to Forest Maker loads.

**Test-only stands.** A woodland with no recipe whose experiment is not MA-1 or MA-1-MIXED (only hand-built test fixtures) still writes Version 2. This kept many existing fixture tests unchanged.

## Compatibility matrix

| File → opened by | This build | Older build (base 3b3e0da4) |
|---|---|---|
| Old v2 built-in save | Loads into the matching built-in stand exactly as before; file never rewritten; a new save of that stand is v3 (BIV3-2, SDW-10) | Loads (unchanged) |
| New v3 built-in save | Loads into the matching built-in stand; refused elsewhere (BIV3-1, BIV3-6) | Refused, fail closed: `SaveBlockUnknown` for `builtInStand` (BIV3-9 simulates this with a registry without the codec). The older slot list shows it as "corrupt", because that build does not count `SaveBlockUnknown` as an identity refusal. |
| Forest Maker v3 save | Byte-identical to before; loads as before (BIV3-3) | Loads (unchanged bytes) |
| New v3 built-in save in a build that does not know the stand key | Refused `SaveBuiltInStandUnknown`; slot listed as incompatible | n/a |

No migration exists or was added. No existing file is converted. There is no v4.

## Tests

### Added (`tests/Phase1.Save.Tests/BuiltInHabitatSaveV3Tests.cs`)

- **BIV3-1** MA-1 and MA-1-MIXED, after one year: 3 Habitat marks across both racks, 1 Crop mark and 1 queued Fell. Then Save → a fresh slot store over the same folder and a fresh Year-0 session ("restart") → Load. Checks:
  - the saved file is v3, with the exact `builtInStand` block and no recipe;
  - the slot inspects as valid;
  - marks, Crop mark, Fell order and year are identical after the load;
  - a fixed-clock re-save is byte-identical, and the real re-save carries the same blocks;
  - one more year on both sessions gives identical bytes.
- **BIV3-2** Old v2 built-in save. The MA-1-MIXED v2 bytes are rebuilt from the same state and must match a SHA-256 pinned on the base commit. The file then loads through a fresh slot store and decodes back to the exact bytes. The slot file is never rewritten, and a new save of that stand is v3.
- **BIV3-3** Forest Maker. Two v3 encodings (the Scenario 1 starter with Habitat marks, and the 0.64 ha Sitka preset with work) must match SHA-256 values pinned on the base commit. No `builtInStand` block is written, and a Forest Maker save is refused by the built-in load.
- **BIV3-4 … BIV3-8** Refusals, each leaving the live woodland unchanged (same root object, session ID, plan revision and marks): unknown stand (by decode and by slot load); recipe + stand (file, hand-built decoded save, encoder); wrong stand (MA-1 save into MA-1-MIXED, into a Forest Maker woodland, or naming the other stand than its header); stale fence; block/header model mismatch; unsupported vector; MA-1 on another model selection; Money On (save refused, load refused, block claiming Economy refused).
- **BIV3-9** An older build without the codec refuses a new built-in save and still reads Forest Maker saves.
- **BIV3-10** Block strictness (key order, unknown key, version 2), plus a control.

**How the base pins were made.** A temporary detached worktree at `3b3e0da4` ran the same `BuiltInSaveScenario` steps with the base code. A probe mode printed the hashes: old v2 `f1fe9074…`, starter `e7d95d94…`, preset `6d426130…`. The worktree was then removed. The branch reproduces all three exactly. The old v2 file itself (511 KB) was not committed; its deterministic bytes are pinned instead.

**Mutation proofs.** Each new check was removed in turn and the save suite was run. The source was then restored and its SHA-256 compared to the original (identical every time). Every run went to 122/123, with only the intended test failing:

| Removed check | Failing test and how |
|---|---|
| M1 unknown stand (block decoder) | BIV3-4: got `SaveInconsistent` instead of `SaveBuiltInStandUnknown` |
| M2 recipe + stand (codec) | BIV3-5: refused by the wrong rule |
| M3 stand key ≠ header experiment (codec) | BIV3-6: got `SaveGenesisMismatch` |
| M4 block models ≠ header (codec) | BIV3-7: call succeeded |
| M5 Economy in a built-in save (codec) | BIV3-8: call succeeded |
| M6 not a built-in save (load) | BIV3-3: got `SaveInconsistent` |
| M7 recipe + stand (load) | BIV3-5: call succeeded |
| M8 wrong built-in stand (load) | BIV3-6: got `SaveGenesisMismatch` |
| M9 Money On stand (load) | BIV3-8: refused by the wrong rule |
| M10 running-build model/genesis/lineage (load) | BIV3-7: got `SaveOptionsMismatch` |

**Real-route check of the slot list (in-process, no browser, no port).** A throwaway copy of the existing `tests/UnityBridge.Tests` harness drove the real `PlayerApi` routes, from outside the repository, and was then deleted. The script and its output are in `evidence/`. 40 checks passed:

- MA-1-MIXED: mark Habitat, then Save gives `schemaVersion 3`. The slot is `valid` / `canLoad`. Unmark, then Load brings the mark back.
- Switch to MA-1: the slot is `incompatible` (`SaveBuiltInStandMismatch`), and a load is refused with the stand unchanged.
- Switch to the Scenario 1 Replica: `incompatible` (`SaveBuiltInStandMismatch`).
- MA-1-MIXED with Money On: `incompatible` (`SaveEconomyRequiresV3`), with the top-level refusal shown. Save is refused (409).
- MA-1-MIXED with Money Off again: `valid`, and Load brings the mark back.

### Updated (each asserted only that built-in stands save as v2)

1. Core `P2A-2: MA-1 and MA-1-MIXED still capture byte-identical Save v2 (zero v2 rewrite)` → renamed `P2A-2: MA-1 and MA-1-MIXED capture Save v3 with a builtInStand block (no recipe); their old v2 encoding is unchanged`. It now asserts v3 + identity, and that the old v2 encoding of the same capture still decodes as v2.
2. Core `P2A-2: SaveV3Slots stores v2 and v3 atomically, …`: the v2 slot bytes are now built with the old v2 encoder (`Phase1SaveCodec.Encode(CaptureSave(...))`), so the v2 slot path is still covered.
3. Save `SP2-S3 v2 compatibility …` (Scots pine): same; the old v2 file is built explicitly.
4. Save `BA2-S3 v2 compatibility …` (birch/alder): same.
5. Save `SDW-10 Version 2 …`: the old v2 file is built explicitly. The last step used to assert "re-saving writes v2 again". It now asserts that a new save of the loaded stand is v3, with no deadwood block, and that the v2 slot is never rewritten.

Retired: none. No pinned simulation anchor, v2 golden or v2 fixture check had to change. The v2 golden (`golden: pinned SHA-256 of the fixed Phase 2 approved sample encoding`) passes unchanged.

## Commands and results (final HEAD; see the return message for the SHA)

Run from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings`:

| Check | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 48 modules |
| `dotnet run --no-build -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 529/529 |
| `dotnet run -c Release --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 123/123 (113 before + 10 new) |
| `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11 passed, 0 failed |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | PASS, 24 assertion groups |
| Privacy scan from the brief (Windows user folders, home and media mount paths, user names) over `Tools/MultiRackSitkaP1Lab` and this handoff folder | 0 hits |
| `git diff --check origin/integration/2d-sim...HEAD` | clean |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

**The 9 frozen anchors** (`build/2d-gate/frozen-anchors.json`), all exact on this branch. Source pins match the manifest; stdout values come from this Core run:

1. Single-area Model 0 (`PinnedSingleAreaHash`)
2. Multi-area 0/0/0/0 (`PinnedMultiAreaHash`)
3. Multi-area 0/0/1/0 Crown C2 (`PinnedStage3CrownModel1Hash`)
4. Stage 4 1/1/1/0 (`PinnedStage4FullRunHash`)
5. Stage 5 1/1/1/1 (`PinnedStage5FullRunHash`)
6. Stage 5 5.0 m purity (`PinnedFiveMetrePurityHash`)
7. Phase 2 Q6, 1/1/1/1/1 vs 1/1/1/1/0 (stdout `776a68df…` both)
8. P0 Core binary `.p0ref/SitkaLab.Core.dll` (DLL and all three source pins)
9. MA-1-MIXED 30-year fingerprint (stdout)

**Fence audit.** `git diff --name-only 3b3e0da4...HEAD` lists only:

- `src/Core/Saves/**`, and `src/Core/MultiArea/MultiAreaContinuation.cs` (save/load methods only);
- `src/Ui/MultiApi.Saves.cs` and `src/Ui/MultiApi.View.cs` (the built-in save notice constant only);
- `src/Ui/multi/api.js`, `commands.js`, `dialogs/woodland.js` (Version 2 wording only);
- `tests/Core.Tests/**`, `tests/Phase1.Save.Tests/**`;
- this handoff folder.

Nothing under `src/Core/Phase1/**`, `wwwroot`, `map/`, `view25d/`, `assets/`, `fixtures/`, `build/`, `Assets/`, `Packages/`, `ProjectSettings/` or `Docs/Project/` changed. No growth, spacing, thinning, competition, mortality, regeneration or economy code was touched.

## Not verified

- No browser run. Not checked in a browser: the Saved games dialog showing a built-in v3 slot (it gets the existing "v3" tag) and the reworded notices. The browser driver `tests/phase2b2a-economy-ui/drive-economy.mjs` looks for "Save v3" in the server notice and "Forest Maker woodland for Save v3" in `saves.js`. Both strings are still present, but that driver was not run.
- No server-on-a-port tests were run. Older server-based drivers (`tests/phase1-save-ui`, `tests/ui-smoke-multiarea.sh`, etc.) were not run. None of them assert `schemaVersion 2` for built-in saves (searched).
- An older build opening a new built-in save is simulated (a registry without the codec), not run on the real base binary. That older build would list the slot as "corrupt", not "incompatible".
- No Unity, no Windows package.
- Left as is (outside this fence's purpose): one code comment in `src/Ui/MultiApi.Woodland.cs` still says built-in stands are "(Save v2)" when explaining why they take no moisture class. The behaviour it describes is unchanged.
