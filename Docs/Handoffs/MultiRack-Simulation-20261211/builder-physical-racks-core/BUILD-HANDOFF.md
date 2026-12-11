# BUILD HANDOFF — MULTI-2D-BUILDER-PHYSICAL-RACKS-AND-ENTRANCE-CORE-V1 (pure engine)

| Field | Value |
|---|---|
| Role | Implementation worker (Claude Opus 5.5), sole writer on this lane |
| Branch | `feat/multi-2d-builder-physical-racks-and-entrance-core-v1` |
| Base | `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` (= `origin/integration/2d-sim` at start; `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, both confirmed) |
| Code commit | `0c818a90` |
| Lab root | `Tools/MultiRackSitkaP1Lab` |
| Status | **Built and gated. Not reviewed, not integrated. Browser, renderer and Unity NOT verified.** |

## 1. Summary

New Demo 1 rectangular woodlands (2–8 racks) now contain physical, tree-free **4.0 m Year-0 extraction corridors**, one on every
shared boundary between two adjacent racks (N racks → N − 1 corridors). This is a gameplay and management representation of
extraction racks, not an ecological claim, and the doc comments say so.

- **Geometry has one owner.** The corridors come from the existing `Year0RackLayoutGenerator` (the same generator the Scenario 1
  starter strip uses), through `Year0RackClearance`. The generator gained one optional, additive request field,
  `CentrelineOffsetsM`, so racks can follow the Demo 1 cell-ownership boundaries to the millimetre instead of a regular spacing.
  `null` (the default) runs the original code path unchanged (Corridors suite fingerprint `0fa9079a1b5ec936` identical to base).
- **Clearance reuses the starter rule.** Stems whose position falls inside a corridor (edges inclusive) are dropped before IDs are
  assigned; nothing is moved, resized, re-selected or replanted, so the living count falls below the nominal stocking. Mature edge
  broadleaves go through the same filter (they stand 1.25 m from the outer edges, so with the minimum rack width below they are never
  inside a corridor; the test proves all 8 are kept).
- **Readout contract.** `MultiAreaUiReadout` (the Stage 4 read-out the page and the 2.5D renderer receive as `stage4`) has a new,
  trailing, `WhenWritingNull` field `extractionCorridors`. It is present only for Demo 1 stands with corridors.
- **Entrance.** `RectangularSurroundAnchors.CreateForRecipe(recipe, …)` puts the gateway centre on a cleared corridor's centre line
  for a corridor stand. The existing `Create(width, length, racks, …)` overload is unchanged (see §5, interpretation I-2).
- **Narrow racks.** A new deterministic refusal, `ForestMakerRackCorridorsTooNarrow`, stops a corridor recipe whose narrowest rack is
  under 7.0 m (see §5, I-1). This is the one place where previously accepted Demo 1 inputs are now refused for **new** recipes.

## 2. Opt-in design (backward compatibility)

Chosen mechanism: a persisted recipe opt-in, `ForestMakerRecipe.ClearExtractionRackCorridors`, modelled exactly on
`ClearYear0RackCorridor`:

| Property | Behaviour |
|---|---|
| Default | `false` on every existing recipe type |
| Canonical bytes | key `"clearExtractionRackCorridors":true` appended **last**, only when true; absent when false |
| Decode | key accepted only with `true`; `false` → `ForestMakerRecipeNotCanonical`; non-boolean → `SchemaInvalid` |
| Validity | only with `rectangularBoundaryCellOwnership` (i.e. a Demo 1 rectangular CustomSplit recipe); otherwise `ForestMakerRackClearanceInvalid` (same code the starter opt-in uses). Presets, custom woodlands and the Scenario 1 starter refuse it. |
| Who sets it | `Demo1RectangularWoodland.CreateRecipe` for every new recipe (so the builder preview and Create both get corridors) |
| Generation | `ForestMakerGenerator.Generate(recipe)` reads the flag; a recipe without it generates byte-for-byte as before |

Why this and not versioning: the recipe flag travels inside the Save v3 genesis recipe, and `SaveV3Codec.VerifyRecipeGenesis`
regenerates from that recipe. A Demo 1 save made on `0a051f7c` has no key, so it regenerates its original full stand and never gains
corridors on load (DXC-11). A save made after this change carries the key and regenerates the cleared stand. The recipe hash of a
new Demo 1 recipe differs from the pre-change one (intended: it is a different stand); every pre-existing recipe hash is unchanged.

Byte identity evidence (pins taken on the clean base build, `evidence/base-demo1-pins.txt`): the three builder starting woodlands
(60×80/3, 80×80/5, 40×40/2) without the opt-in reproduce their base canonical bytes, recipe hash, content hash and stem counts
(1008 / 1344 / 336) exactly (DXC-08). No frozen expectation anywhere was edited.

## 3. Readout field schema

Location: `MultiAreaUiReadout.ExtractionCorridors` → JSON `stage4.extractionCorridors` under the page's camelCase serializer.
Absent (not `null`, not `[]`) for every stand without Demo 1 corridors: pre-change Demo 1 saves, the Scenario 1 starter (its strip
is deliberately **not** exposed, interpretation I-4), presets, custom woodlands and MA-1. Ordered west to east.

| JSON name | Type | Unit / meaning |
|---|---|---|
| `corridorIndex` | int | 0-based, west to east; corridor *k* lies between racks *k* and *k*+1 |
| `corridorId` | string | engine corridor record id from the generator (`CorridorIdSequence` format, e.g. the first is the generator's sequence 1 id) |
| `westAreaId` | string | rack (area) on the western side, e.g. `"MA-A"` |
| `eastAreaId` | string | rack (area) on the eastern side, e.g. `"MA-B"` |
| `centreXM` | number | centre-line X, metres east of the western stand edge (equals the Demo 1 rack boundary / 1000) |
| `westXM` | number | west edge X, metres (`centreXM − widthM/2`) |
| `eastXM` | number | east edge X, metres (`centreXM + widthM/2`) |
| `southZM` | number | south end, metres north of the southern stand edge (0) |
| `northZM` | number | north end, metres (= stand length) |
| `widthM` | number | corridor width, metres (4.0) |

Frame: the engine stand frame used by every tree's `xm` / `zm` (X east, Z north). The renderer can draw the rectangle
`westXM..eastXM × southZM..northZM` with no JS geometry. Example (60×80 m, 3 racks, verified byte-for-byte in DXC-06):
`"extractionCorridors":[{"corridorIndex":0,"corridorId":"<id>","westAreaId":"MA-A","eastAreaId":"MA-B","centreXM":20,"westXM":18,"eastXM":22,"southZM":0,"northZM":80,"widthM":4}, …]`.

It is filled in all three read-out paths (`ReadUiSnapshot`, `ReadUiReadout`, `ReadCompositeUiSnapshot`). Note: the UI's
over-budget compact projection (`ProjectStage4ForBudget` in `src/Ui`) builds its own DTO and will not carry the field until the UI
lane adds it (residual R-2).

## 4. Entrance rule

`RectangularSurroundAnchors.CreateForRecipe(ForestMakerRecipe recipe, double setbackMetres = 2.0, double gatewayWidthMetres = 4.0)`:

- Corridor stand (`ClearExtractionRackCorridors`): corridors are the interior Demo 1 boundaries. Odd corridor count → the central
  corridor (`count / 2`). Even count → the corridor whose centre is nearest the stand centre line X, compared in exact integer
  millimetres (`|2·centreMm − widthMm|`), lower index on a tie. Gateway centre = `(centreMm / 1000, 0)`, which equals the corridor
  record's centre-line X exactly (asserted with `==` on doubles in DXC-04).
- `MainEntrance.CorridorIndex` = chosen corridor; `MainEntrance.RackIndex` = the corridor's western rack (kept so existing consumers
  that index `RackEndAlignmentPoints` by it stay in range); `EntranceOnExtractionCorridor` = true.
- Gateway width must be ≤ the 4.0 m corridor and ≤ the frontage, finite, positive, with distinct edges; the default 4.0 m fits exactly.
  Same refusal codes as before: `RectangularSurroundGatewayWidthOutOfRange`, `RectangularSurroundSetbackOutOfRange`, plus the Forest
  Maker bounds codes. The UI's existing gateway ladder (4.0, 3.5, 3.0, …) therefore lands on 4.0 m for every accepted corridor stand.
- The incoming track meets zero standing trees: the gateway span lies inside the cleared corridor along its whole length (DXC-04 checks
  every generated stem against the span, for every rack count).
- Recipe without the opt-in: identical to `Create(...)` (rack-centre entrance), so pre-change Demo 1 saves keep their gateway.
- Rack ends, outer boundary and hedge outline are unchanged in both modes.

Worked cases (DXC-04): 40 m/2 → corridor 0; 90 m/4 → 1 (central of 3); 120 m/8 → 3 (central of 7); 60 m/3 → 0 (exact tie);
80 m/5 → 1 (exact tie); 61 m/3 → 1 and 99 m/7 → 3 (millimetre flooring leaves the eastern candidate 1 mm nearer).

## 5. Interpretations and assumptions (please confirm)

- **I-1 Minimum rack width 7.0 m (new refusal, owner decision needed).** A probe over every width 30–120 × racks 2–8 × lengths
  30–120 (step 6) × both edge options × 5 seeds (18,880 stands) showed racks narrower than about 6.2 m can lose **every** stem to
  4.0 m corridors (worst observed: 6.142 m, 43 m / 7 racks), and 30–31 m with 8 racks makes corridors overlap. At ≥ 6.75 m the
  smallest rack kept 13 stems; at ≥ 7.0 m, 14. 7.0 m also has an analytic reason: an interior rack keeps a ≥ 3.0 m planted band, wider
  than the generator's ±⅕-column jitter band, so one lattice column always survives. So `CreateRecipe` now refuses
  `ForestMakerRackCorridorsTooNarrow` when any rack is under 7.0 m: **5 racks below 35 m, 6 below 42 m, 7 below 49 m, 8 below 56 m**
  (2–4 racks: never). The three builder starting woodlands are unaffected. A generation-time backstop throws the same code if a rack
  ever ends empty (never observed). Alternatives if the owner prefers: allow empty racks (`AllowEmptyAreas`), or narrow corridors to
  3.5 m (threshold ≈ 5.9 m). Calibration, not a forestry rule.
- **I-2 Entrance via a new recipe-aware factory.** `Create(int, int, int, …)` keeps the rack-centre entrance because (a) it has no
  recipe, so it cannot tell a pre-change Demo 1 save from a corridor stand, and (b) the existing `tests/Core/Demo1Rectangular` surround
  tests assert that placement. The UI currently calls `Create(...)` in `src/Ui/MultiApi.Demo1Builder.cs` (`SurroundAnchorsFor`), which
  I may not edit; the UI lane needs a one-line switch to `RectangularSurroundAnchors.CreateForRecipe(recipe, setback, gatewayWidth)`
  before the drawn gateway moves onto the corridor.
- **I-3 Stocking is gross.** Dropped corridor stems are not replanted elsewhere (same as the starter strip), so a corridor stand has
  fewer living trees than `width × length × 2100/ha` (e.g. seed 20261210, 25/15 mix: 40×40/2 299 of 336; 60×80/3 860 of 1008;
  80×80/5 1035 of 1344; 100×120/8 1638 of 2520). The quota per rack is still the nominal share.
- **I-4 Scenario 1 starter strip not exposed in the readout.** Requirement 2 is scoped to Demo 1; exposing the starter strip would
  change the tutorial stand's existing payload. It is a one-line change in `ExtractionCorridorReadouts.For` if wanted.
- **I-5 LaneCount 1.** Demo 1 (and Forest Maker) still refuses 1 rack (`ForestMakerLaneCountOutOfRange`, unchanged). The corridor
  helpers return no corridors for 1 rack (DXC-03), so the readout would be absent.
- **I-6 Extrapolation.** `ExtrapolationSessionAdapter.FromSession` now treats the Demo 1 corridors like the starter strip when
  flagging stems "in corridor" (via `Year0RackClearance.LayoutFor`). Only corridor stands are affected; at genesis no stem is inside.

## 6. Files changed

Code commit `0c818a90` (all under `Tools/MultiRackSitkaP1Lab`):

| File | Change |
|---|---|
| `src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs` | optional `CentrelineOffsetsM` request field, validation (`CentrelineOffsetsInvalid = 8`, overlap → `SpacingBelowWidth`); default path unchanged |
| `src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` | Demo 1 corridor layout (`BuildDemo1Layout`, `Demo1CorridorCentresMm`, `LayoutFor`, `RequireDemo1RacksWideEnough`, constants); starter path refactored to share one rectangle helper, same request values |
| `src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs` | `ClearExtractionRackCorridors` opt-in: validation, canonical write, strict decode |
| `src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs` | uses the Demo 1 layout when flagged; empty-rack backstop |
| `src/Core/MultiArea/ForestMaker/Demo1RectangularWoodland.cs` | `CreateRecipe` sets the opt-in |
| `src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs` | `CreateForRecipe`, `EntranceCorridorIndex`, `RectangularEntrance.CorridorIndex`, `EntranceOnExtractionCorridor` (in equality) |
| `src/Core/MultiArea/MultiAreaUiReadout.cs` | `MultiAreaExtractionCorridor`, `ExtractionCorridorReadouts`, trailing optional `ExtractionCorridors` |
| `src/Core/MultiArea/MultiAreaContinuation.cs` | fills `ExtractionCorridors` in both read-out builders |
| `src/Core/MultiArea/Extrapolation/ExtrapolationSessionAdapter.cs` | uses `Year0RackClearance.LayoutFor` (starter or Demo 1) |
| `tests/Core.Tests/Demo1ExtractionCorridorTests.cs` | new, 13 tests (DXC-01 … DXC-13) |
| `tests/Core.Tests/Program.cs` | registers the new tests (one line) |

Handoff commit: this file and `evidence/` (sanitized command output; worktree paths replaced by `<worktree>`). Nothing under `src/Ui/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`,
`Docs/Project/**`; `.p0ref` untouched; `tests/Phase1.Save.Tests` untouched.

## 7. Gate matrix

All commands run from `Tools/MultiRackSitkaP1Lab` with `/usr/bin/dotnet` (SDK 8.0.133, `global.json` pin), each under `timeout 180`.
Base figures were taken in this worktree before any edit (Core) or from a clean `git archive` export of `0a051f7c` (other suites).

| # | Command | Base `0a051f7c` | Candidate |
|---|---|---|---|
| 1 | `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors | **0 warnings, 0 errors** |
| 2 | `cd tests/Core.Tests/bin/Release/net8.0 && dotnet SitkaP1.Core.Tests.dll` | 450/450 | **463/463** (450 existing, unedited + 13 new; ~80 s wall, base ~79 s) |
| 3 | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` then `dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll` | 104/104 (prior handoffs) | **104/104**. Mid-build run and final run each first showed 103/104 with only the known `NB1c` generation race failing (`expected 1, got 3`); each passed 104/104 on its first retry (one retry per run, within the brief's limit of 2). |
| 4a | `git diff --check 0a051f7c` | — | clean |
| 4b | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; `.p0ref` is gitignored and was copied from a sibling worktree, not rebuilt) |
| 4c | `git diff --name-only 0a051f7c` | — | only the files in §6 (no forbidden path) |
| 4d | `ss -ltn` for 33767 / 43649 / 46593 | — | all three free (no listener) |

Note on the brief's gate 3 command: `dotnet test …Phase1Save.Tests.csproj` builds the console runner but discovers no tests (it
prints only the restore lines and exits 0), so it proves nothing. The runner was executed directly, as earlier handoffs did.

Extra engine suites (`dotnet run --project tests/Core/<suite> -c Release`), not in the brief's gate list but run by earlier lanes:

| Suite | Base | Candidate |
|---|---|---|
| BirchAlder | 40/40, digest `ca2e61bd…1740f23` | identical |
| Corridors | 75/75, fingerprint `0fa9079a1b5ec936` | identical |
| CustomWoodlandBuilder | 46/46, digest `86db0555…dce8cbf5` | identical |
| Deadwood | 57/57, digest `f8a67cba…3eae409` | identical |
| EconomyDispositions | 22/22 | identical |
| NaturalProcesses | 49/49 | identical |
| Scenario2 | 8/8 | identical |
| ScotsPine | 27/27, digest `96d214ce…36ba1748` | identical |
| Senescence | 42/42, digest `313e0f5a…ba6bb6` | identical |
| WoodlandImport | 29/29 | identical |
| WoodlandInspection | 20/20 | identical |
| **Demo1Rectangular** | **29/29** | **14/29 — 15 FAIL, expected by design, outside my write scope** (see R-1) |

## 8. Mutants

Each mutant edits one source line with a non-constant condition (avoids the CS0162 warnings-as-errors trap), rebuilds Core.Tests,
runs the DLL, and restores the file. A sha256 manifest of every `.cs` under `src/Core` and `tests/Core.Tests` was taken before and
compared after (`evidence/mutants.txt`).

| Mutant | Edit (restored afterwards) | Result | Killing tests |
|---|---|---|---|
| M1 disable Demo 1 clearance | `ForestMakerGenerator`: `recipe.ClearExtractionRackCorridors && recipe.Seed < 0 ? …` | **KILLED** 460/463 | DXC-01, DXC-04, DXC-08 |
| M2 entrance back on the rack centre | `RectangularSurroundAnchors`: `if (entranceOnCorridor && widthM < 0)` | **KILLED** 461/463 | DXC-04, DXC-05 |
| M3 readout omits corridors | `ExtractionCorridorReadouts.For`: `… \|\| recipe.Seed > 0) return null;` | **KILLED** 461/463 | DXC-06, DXC-11 |
| M4 entrance tie to the upper index | `EntranceCorridorIndex`: `distance <= bestDistance` | **KILLED** 462/463 | DXC-04 |
| M5 opt-in not persisted | `ForestMakerRecipe.WriteTo`: `ClearExtractionRackCorridors && WidthM < 0` | **KILLED** 460/463 | DXC-08, DXC-09, DXC-11 |
| M6 corridor 1 m off the boundary | `BuildDemo1Layout`: offset `+ (widthM > 0 ? 1.0 : 0.0)` | **KILLED** 460/463 | DXC-01, DXC-04, DXC-06 |

6/6 killed. The source manifest after the run is byte-identical to the one before (`evidence/mutant-manifest-before.txt` =
`…-after.txt`, 241 files). All final gates in §7 were then re-run on a fresh build of the clean source.

## 9. Residual risks and follow-ups

- **R-1 `tests/Core/Demo1Rectangular` (not in the .sln, outside this lane's write scope) now fails 15/29.** Every failure follows
  from `CreateRecipe` setting the opt-in, which the brief requires: "exact stocking" equalities (stocking is now gross, I-3); 30 m and
  33 m with 8 racks now refused (I-1); the opt-in refused once a test flips `rectangularBoundaryCellOwnership` off; and a hand-built
  expected canonical string that appends the mature-edge key after the new key. A lane authorised to edit that suite should: build
  its "legacy / exact stocking" fixtures with `with { ClearExtractionRackCorridors = false }`, replace the 30 m and 33 m / 8-rack sizes
  with ones ≥ 56 m (or assert the refusal), and insert expected keys in canonical order. Its three surround tests still pass because
  `Create(...)` is unchanged.
- **R-2 UI wiring not done (by scope).** The renderer does not yet draw `extractionCorridors`; `SurroundAnchorsFor` still calls
  `Create(...)` (I-2); the over-budget compact Stage 4 projection drops the field; the Demo 1 builder preview will show the new
  refusal text for narrow sizes as-is. Reading `checkNode` in `src/Ui/multi/api.js` (the `record` case) shows it checks only declared
  fields and ignores extra keys, so the new key should not break the page; this was read, **not** executed.
- **R-3 Later years.** Corridors are guaranteed tree-free at genesis. Natural regeneration, seed rain or planting in later years is not
  prevented from entering a corridor by this change (same as the starter strip today).
- **R-4 `UI generic recipe path`.** If any UI path rebuilds a Demo 1 recipe from the recipe DTO instead of `CreateRecipe`, it would
  lack the opt-in and create a no-corridor stand. I found none in Core; the UI was not audited beyond `MultiApi.Demo1Builder.cs` and the
  `demo1` create branch (which use `CreateRecipe`).

## 10. Not verified

- Browser / Playwright / Node / UI suites, `module-graph.mjs`, `selftest.sh`, `2d-gate.sh`: **skipped as directed**.
- 2.5D renderer drawing of the strips and gateway: **not run** (no UI change in scope).
- Unity: **not opened**; nothing Unity-side was touched.
- Ecology: no ecological behaviour was claimed or changed; corridor width and the 7.0 m minimum are gameplay calibration.
