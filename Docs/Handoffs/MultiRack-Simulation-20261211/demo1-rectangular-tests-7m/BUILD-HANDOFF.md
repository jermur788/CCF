# BUILD HANDOFF — Demo 1 Rectangular tests: 7 m rule and cleared racks

| Field | Value |
|---|---|
| Branch | `feat/multi-2d-demo1-rectangular-tests-7m-v1` |
| Base | `73bea94446678a0c93261b9927346e5c03e20d5f` (= `origin/integration/2d-sim`; `origin/main` = `bdeb6a32…` confirmed) |
| Code commit | `a218b1285648724fb6fd03edc7113502777ddbbd` (one file: `tests/Core/Demo1Rectangular/Demo1RectangularTests.cs`) |
| Worker | Claude Opus 5.5, sole implementation worker, no subagents |
| Engine | unchanged (`src/Core/**` not touched) |
| Result | `tests/Core/Demo1Rectangular`: **14/29 → 29/29 PASS**. Test count unchanged (29), no test removed or skipped |

## 1. Summary

Engine commit `0c818a90` (merged as `73bea944`) made `Demo1RectangularWoodland.CreateRecipe` set
`ClearExtractionRackCorridors` and refuse racks under 7.0 m (`ForestMakerRackCorridorsTooNarrow`). The owner kept the 7 m rule.
This lane updates the out-of-solution suite so that it asserts the real engine outputs:

- The 33 m and 30 m / 8-rack fixtures now **assert the typed refusal by code**. Their coverage moves to the narrowest
  corridor-valid 8-rack widths that hit the same kind of cell centre (57 m / 8 → micro-cell, 58 m / 8 → light-cell), and the
  original 33 m / 30 m layouts stay covered on the legacy no-corridor recipe (what a pre-opt-in save regenerates).
- Threshold checks: 35/42/49/56 m accepted with every rack exactly 7,000 mm, and 34/41/48/55 m refused, for 5/6/7/8 racks.
- "Exact stocking" now asserts exact **living** counts after corridor clearing, plus exact **gross** stocking on the legacy
  recipe, plus a set identity: corridor stand = legacy stand minus the stems inside the closed 4.0 m corridors.
- The full-range test (30–120 m × 2–8 racks × edges) asserts all 124 refused combinations explicitly (no skip) and checks the
  other 1,150 corridor stands.
- Canonical key order follows the engine: `includeMatureEdgeBroadleaves`, `rectangularBoundaryCellOwnership`,
  `clearExtractionRackCorridors`.

All new expected values were taken from the engine with a temporary probe (deleted, never committed) and then asserted.

## 2. Per-test change table

| Test | Old expectation | New expectation | Reason / engine source |
|---|---|---|---|
| Small / Medium / Standard / Large: deterministic genesis… | `TotalStems == w×l×2100/10000` (336 / 1,008 / 1,344 / 2,520) | Living count after clearing, edges false/true: **299/298**, **860/858**, **1,035/1,034**, **1,638/1,638**; `recipe.TotalStems()` = gross (336 / 1,008 / 1,344 / 2,520); legacy no-corridor recipe generates exactly gross; `CheckCorridorClearing` (below) | I-3 "stocking is gross" in `builder-physical-racks-core/BUILD-HANDOFF.md`; edges-false values equal I-3 exactly. `ForestMakerGenerator.Generate` drops corridor stems, no replacement |
| Micro-centre boundary (3 tests) | 33 × 40 m / 8, generated | **57 × 40 m / 8** (boundary 1 at 7,125 mm = micro-cell centre); living 199/195, gross 479 | 33 m / 8 refused (racks 4.125 m < 7.0 m, I-1). 57 is the narrowest width ≥ 56 m with an 8-rack boundary on a micro-cell centre (needs odd width) |
| Light-centre boundary (3 tests) | 30 × 30 m / 8, generated | **58 × 30 m / 8** (boundary 5 at 36,250 mm = light-cell centre); living 151/147, gross 365 | 30 m / 8 refused (I-1). 56 and 57 m hit no light-cell centre with 8 racks; 58 is the narrowest that does |
| Ten years without mature edge trees | unchanged | unchanged (passes) | — |
| Typed recipe refusals and the near-cap boundary | `Make(33, lanes 8)` accepted; ownership-off refuses `LaneGridAlignment`; near cap 120×119/8 generates 2,999 | 33/8 and 30/8 **refuse `ForestMakerRackCorridorsTooNarrow`**; at threshold 35/5, 42/6, 49/7, 56/8 accepted, every rack = 7,000 mm, every rack non-empty; 34/5, 41/6, 48/7, 55/8 refused; 2–4 racks accepted at 30 m. Grid-rule refusal kept on legacy 33/8 and on 57/8 (both flags off). Corridor flag without ownership → `ForestMakerRackClearanceInvalid`. Near cap: quota `TotalStems()` **2,999**, living **2,124**; legacy near cap **2,999** generated; `CheckCorridorClearing` | `Year0RackClearance.RequireDemo1RacksWideEnough` (`Demo1MinRackWidthMm = 7_000`); `ForestMakerRecipe.RequireValid` ordering |
| Mature-edge opt-in is refused for custom woodlands, other mixes and presets | base `plain` = Demo 1 recipe with ownership off (now invalid: corridor flag needs ownership) | `plain` built with ownership **and** corridor flag off (non-Demo-1 recipes never carry the flag); existing mature-edge/ownership refusals unchanged; **added**: corridor flag on custom, CustomSplit-without-ownership, PureSitka, SitkaPlusEdgeBroadleaves and preset `PureSitka064` → `ForestMakerRackClearanceInvalid` in both `RequireValid` and `Decode` | Brief item 3; `ForestMakerRecipe.RequireValid` corridor check runs before the custom/preset checks |
| Boundary ownership: every in-range width and rack count… | Each combo generated with `Recipe()`; exact stocking rounded half up | Geometry, ownership, cell-column ownership and **exact gross stocking (rounded half up)** asserted on the legacy no-corridor recipe for **every** combo. If `width ≥ 7 × racks` (independent closed form): corridor stand generated and checked (`CheckCorridorClearing`, IDs unique, stems strictly inside racks, summary = roster); else **`Refuses("ForestMakerRackCorridorsTooNarrow")`**. Counts asserted: 124 refused (62 width/rack pairs × 2), 1,150 generated | I-1 limits: 5 racks < 35 m, 6 < 42, 7 < 49, 8 < 56. Probe confirmed engine refusal ⇔ `width < 7 × racks` with 0 mismatches over the whole range |
| Boundary ownership is deterministic, western, and absent from legacy recipes | 33/8 and 30/8 via `Recipe()` (boundary 1) | 33/8 and 30/8 via legacy recipe, plus assert their `Recipe()` refuses `TooNarrow`; **added** 57/8 (boundary 1) and 58/8 (boundary 5) via corridor `Recipe()`. Boundary index is now a fixture field. Legacy check uses both flags off | Same rule as before; coverage retained on both recipe kinds |
| Mature-edge key is append-only and canonical in both decoders | `…beechPercent,includeMatureEdgeBroadleaves,rectangularBoundaryCellOwnership` built from a recipe that still had the corridor flag (wrong order, hand-built expected put corridor key first) | Six recipes (new, new+edges, owned-no-corridor, owned+edges, legacy, legacy+edges). Order asserted: **mature edge → ownership → corridors**. Corridor flag participates in the hash. **Added** decode refusals: corridor `false` → `ForestMakerRecipeNotCanonical`; corridor `1` → `SchemaInvalid`; corridor before ownership → `NotCanonical`; corridor without ownership → `ForestMakerRackClearanceInvalid` | `ForestMakerRecipe.WriteTo` (corridor key written last, only when true) |
| Save v3 restore ×2, Surround ×3, all `surround and no gateway overlap`, all `ten deterministic years` | unchanged | unchanged (the moved sizes run through them) | — |

`CheckCorridorClearing` (new helper, used by genesis, near cap and the full range): same rack count and identical rack polygons as
the legacy recipe; one corridor per shared boundary (`LayoutFor(recipe).Records.Count == racks − 1`); every rack non-empty; every
stem more than 2,000 mm from every owned interior boundary **and** outside the engine's own `IsInsideUnplantedRack`; the remaining
`(x, y, age)` set equals the legacy set minus stems within the closed corridor; and the corridor stand has fewer stems.

## 3. Gate matrix

Run from `Tools/MultiRackSitkaP1Lab`, `/usr/bin/dotnet` SDK 8.0.133 (`global.json`).

| Gate | Command | Result | Evidence |
|---|---|---|---|
| Base (before editing) | `timeout 180 dotnet run --project tests/Core/Demo1Rectangular -c Release` | **14/29**, 15 FAIL, exit 1 (same 15 as the engine lane's `cand-Demo1Rectangular.txt`) | `evidence/base-Demo1Rectangular.txt` |
| First candidate run | same | 28/29 (closed-corridor finding, §5 I-2) | `evidence/run1-before-closed-corridor-fix.txt` |
| **Final** | same | **29/29 PASS, exit 0**, ~19 s | `evidence/final-Demo1Rectangular.txt` |
| Mutants | see §4 | 5 of 6 killed; M5 survives, its boundary is killed by M6 | `evidence/mutants.txt`, manifests |
| Diff hygiene | `git diff --check 73bea944` | clean | — |
| Write scope | `git diff --name-only 73bea944` | only `tests/Core/Demo1Rectangular/Demo1RectangularTests.cs` + this handoff folder | — |
| `.p0ref` | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` unchanged; gitignored, not committed | — |
| Ports | `ss -ltn` for 33767 / 43649 / 46593 | free | — |

## 4. Mutants

Each mutant edits one test expectation, runs the suite, and restores the file from a copy. A sha256 manifest of
`tests/Core/Demo1Rectangular/*.cs` + `.csproj` before and after is identical.

| Mutant | Edit | Result |
|---|---|---|
| M1 | Small cleared count `299` → old `336` | **KILLED** 28/29 ("Expected 336, got 299") |
| M2 | 8-rack threshold `56` → `55` | **KILLED** 28/29 (engine refuses 55 m / 8) |
| M3 | Hand-built order: corridor key before mature-edge key (the old order) | **KILLED** 28/29 |
| M4 | Near-cap living count `2_124` → old `2_999` | **KILLED** 28/29 |
| M5 | Per-stem corridor bound loosened to `>= 1999 mm` | SURVIVED — no engine stem lies exactly on a corridor edge after clearing, so the per-stem bound cannot tell; this boundary is held by the set identity (M6) |
| M6 | Set identity uses a half-open corridor (`>=`) | **KILLED** 28/29 (52 m / 6, stem at x = 19,333 mm) |

## 5. Interpretations

- **I-1 Replacement sizes.** "Smallest valid size that preserves intent" read as: smallest 8-rack width ≥ 56 m whose floor
  boundary lands on the same kind of cell centre (micro: 57 m, boundary 1; light: 58 m, boundary 5). Lengths kept (40 m, 30 m).
  The test names are unchanged so the 29 names still match the base list; the size comment explains the move.
- **I-2 Corridors are closed.** `Year0RackLayoutResult.IsInsideUnplantedRack` documents a point at exactly half-width as inside
  (ε = 1e-9 m). My first run assumed a half-open strip and failed at 52 m / 6 (a stem at exactly 2.0 m from boundary 17,333 mm is
  dropped). I aligned the test to the documented engine rule (strict `> 2,000 mm` remains). This is a stricter, not weaker, check.
- **I-3 Gross stocking formula.** Genesis now uses round-half-up (`(w·l·2100 + 5000)/10000`), as the range test already did,
  because 57 × 40 m is not an exact multiple (478.8 → 479). For the four original sizes both formulas give the same value.
- **I-4 Refusal threshold oracle.** The full-range test uses `width ≥ 7 × racks` as an independent oracle for the engine's
  `RequireDemo1RacksWideEnough`. This holds because at `width = 7 × racks` every boundary is a multiple of 7,000 mm, never on a
  cell centre, so no 1 mm ownership shift narrows a rack below 7,000 mm; the threshold test asserts exactly 7,000 mm per rack.
- **I-5 Legacy recipe helper.** `LegacyRecipe` constructs the pre-opt-in Demo 1 recipe directly (same fields as `CreateRecipe`,
  no corridor flag). It is what a Demo 1 save made before `0c818a90` decodes to.

## 6. Residual risks

- **R-1** Hard-coded living counts are seed-specific (20261210, 25/15). Any intentional change to the lattice, jitter, species
  pick or corridor geometry will need these numbers updated; the set identity will then explain the change.
- **R-2** The full-range test now generates each combination twice (legacy + corridor); runtime ~19 s total (base ~21 s
  wall including build), well inside the 180 s gate.
- **R-3** Surround tests still use `RectangularSurroundAnchors.Create(...)` (rack-centre entrance), unchanged by brief.
  `CreateForRecipe` (corridor entrance) is covered by Core.Tests in the engine lane, not here.

## 7. Not verified

- Core.Tests, Phase1Save.Tests, browser/Playwright/Node/UI, `module-graph.mjs`, `selftest.sh`, `2d-gate.sh`: **NOT RUN** (skipped
  by brief).
- Unity: **NOT RUN** (not applicable).
- No independent review yet; I authored this change.
