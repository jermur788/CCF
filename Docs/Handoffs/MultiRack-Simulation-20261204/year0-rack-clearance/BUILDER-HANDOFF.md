# Builder handoff: Year-0 central rack clearance (Core only)

Status: repair round 1 applied on top of candidate `751a4f47dfbc51c6e66b2f20ed57f836ca2474b8` after the independent review returned NEEDS CHANGES (review branch `915a9d27`, INDEPENDENT-REVIEW.md). The original commit is untouched; the repair is a new commit.

## Objective
Leave a 4.0 m unplanted extraction strip (X = 18.0 to 22.0 m, Z = 0 to 40 m, centred on the shared rack boundary at X = 20 m) in a **newly created** Scenario 1 starter stand. Stems outside the strip keep their exact positions and traits; removed stems are not replaced. Every other recipe, and every existing save, generates byte-identically.

## Commits
- Base: `d3e8ec8602fc0428ffbe481739a09cec23a20377` (`origin/integration/2d-sim`)
- Original candidate: `751a4f47dfbc51c6e66b2f20ed57f836ca2474b8`
- Repair: the commit that adds this version of the file on `feat/multi-2d-year0-rack-clearance-core-v1` (see `git log -1`)

## Review findings addressed
- **F-01 (HIGH) legacy starter saves no longer restore.** `SaveV3Codec.VerifyRecipeGenesis` calls `ForestMakerGenerator.Generate(recipe)` and compares the regenerated genesis to the save header. The candidate made `Generate(recipe)` clear the corridor for the starter *shape*, so an existing 288-tree starter save regenerated 252 and failed with `SaveRecipeGenesisMismatch`. Fixed by a persisted opt-in on the recipe (below): an old save has no flag, so `Generate(recipe)` regenerates the original 288-tree genesis. The loader, `Saves/`, `GenesisRecipeBlockCodec`, `SaveV3Codec` and `MultiAreaContinuation` are not edited or weakened.
- **F-02 (HIGH) seed-independent predicate changed other recipes.** `Year0RackClearance.AppliesTo` now requires `Seed == StarterSeed` (20261130), and the generator no longer decides from shape at all (only `CreateSession` uses the predicate, for new creation). A user-built 40 x 40 / 2-lane / age 25 / 1800 / pure-Sitka stand with seed 1234 stays at 288 trees and cannot carry the flag (`RequireValid` refuses it with `ForestMakerRackClearanceInvalid`).

## Persisted opt-in design
- `ForestMakerRecipe.ClearYear0RackCorridor` is an init-only `bool` (default false), next to `JayWindstorms` and `CustomWoodland`. No positional constructor parameter was added.
- Canonical bytes: `WriteTo` appends `"clearYear0RackCorridor":true` after the (optional) custom block **only when true**. Flag-false recipes keep byte-identical canonical bytes and recipe hashes; generator id and version are unchanged.
- `Decode`: detects the optional trailing key, builds the accepted key list dynamically (legacy keys, plus `customWoodland` if present, plus `clearYear0RackCorridor` if present), enforces canonical order, reads the value as a JSON boolean (`SchemaInvalid` otherwise) and sets the property. An explicit `false` is rejected as `ForestMakerRecipeNotCanonical` because canonical bytes omit it. `StrictJson.cs` is not edited.
- `RequireValid`: if the flag is true it requires `AppliesTo(this)` (no preset, no custom woodland, exact 40/40/2/25/1800/PureSitka/0/0 shape and seed 20261130), else throws `ForestMakerRackClearanceInvalid`. The preset equality check also nulls the flag (`this with { JayWindstorms = null, ClearYear0RackCorridor = false }`).
- `ForestMakerGenerator.Generate(recipe)` decides from `recipe.ClearYear0RackCorridor`, never from the shape. The `internal Generate(recipe, bool clear)` overload is kept for tests.
- `ForestMakerGenerator.CreateSession` sets the flag for a new creation of the exact starter (`AppliesTo(recipe) && !recipe.ClearYear0RackCorridor`) and uses `generated.Recipe` for the session and the `genesisRecipe:` save header. `RestoreFromV3` never calls `CreateSession`; it calls `VerifyRecipeGenesis` then `Generate(recipe)` with the saved recipe, so the flag in the save decides.

## Files changed (whole branch vs base)
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` (new)
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs` (repair round)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs` (new, rewritten in repair)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (one registration line)
- `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md` (this file)

## Corridor API used (read-only, unmodified)
`CorridorBoundaryPolygon.TryCreate` (40 x 40 m square, metres) then `Year0RackLayoutGenerator.Generate` with orientation 0, width 4.0, spacing 20.0, edge offset 20.0, year 0, giving one rack centred at X = 20 m spanning Z = 0 to 40. Each stem is tested with `Year0RackLayoutResult.IsInsideUnplantedRack(XMm/1000, YMm/1000, 0.0)` (edges inclusive).

## Generator behaviour
- When clearing, stems (edge broadleaves + lattice stems) are filtered with `RemoveAll` immediately before `AssignIds`. No re-selection, jitter or shifting.
- `ForestMakerResult.TotalStems` is `areas.Sum(a => a.Trees.Count)`; for uncleared recipes this equals the nominal `recipe.TotalStems()`. Quota maths still uses the nominal total.
- Tree ids are assigned after filtering, so ids in the cleared starter are renumbered relative to the uncleared control. Positions, ages, DBH, heights and species are identical.

## Save/restore evidence (Core.Tests, direct internal calls, no reflection)
Path: session -> `CaptureSaveBytes` -> `SaveV3Codec.Decode` -> `MultiAreaContinuation.RestoreFromV3`.

| Case | Genesis recipe flag | Trees saved | Restore refusal | Restored trees |
|---|---|---|---|---|
| Old-equivalent starter save (session built from `Generate(Starter())`, no opt-in; mirrors the reviewer's reproduction) | absent / false; recipe hash `04a4936e...19ce04` | 288 | none | **288** |
| New starter save from `CreateSession(Starter())` | `true`, survives decode | 252 | none | **252** |

Before the repair the first row failed with `SaveRecipeGenesisMismatch`.

## Counts and hashes
| Recipe | Path | Trees | Content hash |
|---|---|---|---|
| Legacy starter (flag false) | `Generate` | 288 (stems inside X 18-22 m: present) | `5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5` (recipe hash `04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04`) |
| New starter | `CreateSession` | 252 (126 per rack, 0 stems in X 18-22 m) | `a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2`; flagged recipe hash differs from the legacy one |
| Same stems under the unflagged recipe | `Generate(Starter(), true)` | 252 | `a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85` |
| Starter shape, seed 1234 | `Generate` and `CreateSession` | 288 | `36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5` |
| Primary preset | `Generate` | unchanged | `d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde` |
| Pure Sitka preset | `Generate` | unchanged | `de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945` |

Note on the `CreateSession` content hash: the experiment id of a non-preset recipe is `mad-fm-custom-` plus the first 16 hex characters of the recipe hash, so the flagged recipe (different canonical bytes, therefore a different recipe hash) gets a different experiment id and a different content hash from `a5fd5dc1...`. The stems are the same; `a5fd5dc1...` is the hash of that identical cleared stand under the unflagged recipe id and is asserted in the test.

## Gates (run in the worktree)
1. `~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/MultiRackSitkaP1Lab.sln -c Release --no-incremental`: 0 Warning(s), 0 Error(s).
2. `~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core.Tests -c Release --no-build`: **404/404 passed, 0 failed** (prior 399 plus 5 new; the Year-0 file now holds 9 tests).
3. `~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core/Corridors -c Release`: **75/75 passed, 0 failed** (fingerprint 0fa9079a1b5ec936).
4. UI/browser tests not run (out of fence). `.p0ref` not rebuilt.

## Known out-of-scope UI dependency (not edited)
- `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` asserts `livingCount === 288`; a newly created starter now has 252. Reconcile in the UI lane.
- Any UI recipe preview or text computed from the nominal stem count (288, or 144 per rack) disagrees with the created session (252). That preview/288 dependency needs review in the UI lane outside this fence. I did not inspect the UI code, so I have not verified how the UI builds its starter; if it creates the session through `CreateSession`, no UI change is needed for the clearance itself to apply.

## Deviations
- The brief's expected `CreateSession` content hash (`a5fd5dc1...`) is not what `CreateSession` produces (`a26e7517...`) for the reason in the note above. This follows directly from the approved persisted-flag design (the flag must change the recipe bytes). The test asserts both hashes.
- The brief mentioned `Program.cs` "if needed"; no further change was required there.
