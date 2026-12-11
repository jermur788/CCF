# Universal Demo 1 multirack (14 m racks, N-1 corridors, corridor-locked entrance, dynamic rack cap): builder handoff

```text
IMPLEMENTATION HANDOFF
Task: Universal rectangular multirack: 14.0 m minimum management rack, N-1 extraction corridors, full corridor rendering,
      entrance locked to an engine corridor, engine-driven Racks slider cap (umr14-20261211)
Worker: claudeAgent / claude-opus-5-5 / effort high (primary builder, no subagents)
Branch: feat/multi-2d-universal-multirack-14m-and-entrance-20261211-v1
Base: origin/integration/2d-sim 261074a0ef766c20a7968a56d368b851952671a1
Code commits: pass 1 bdc8486a; pass 2 (owner decisions of 11 December 2026) is the commit that carries this revision of
              the file (see the ledger and the final reply for the full SHAs)
Workspace: own shared clone ~/.ccf-orch/umr14-builder (owner-approved fallback; the T3 Windows worktree points at a WSL
           git dir through a Windows path and git refuses it as dubious ownership). The main checkout was not touched.
Unity: NOT RUN (2D simulator lane). Blender: NOT RUN.
Ready for review: Yes, within the owner's revised scope. Showing all N-1 strips in ONE 2.5D view still needs the post-Wave-1
                  store.js / main.js change (see "Follow-up after Wave 1 combines"); view25d needs no further edit for it.
```

## Pass 2 (owner decisions, 11 December 2026)

| # | Owner decision | What this pass did | Evidence |
|---|---|---|---|
| 1 | Keep `store.js` / `main.js` fenced; view25d must draw every corridor of the visible racks, never one fallback strip | No view25d source change was needed. Code inspection: `surround.js` has exactly one corridor filter after the validity check, *both racks of the corridor are displayed* (`surroundOptionsFromAnchors`). `rackStrips` maps every remaining corridor and `buildRackStrips` loops over every strip into one mesh. The gateway corridor is only looked up (`find`) for the gate and ruts, never used to replace the list. `adapter.js` passes `frame.surroundAnchors` through unchanged, and its surround key contains the displayed-rack footprint, so a wider frame rebuilds the strips. No other view25d module reads `extractionCorridors`, and there is no `scene.js`. **New test G09** (`demo1-builder.test.mjs`): for N = 2..8, every contiguous window of displayed racks gets exactly the corridors between them, plus the gate strip and ruts only when the gateway corridor is shown. The whole woodland gets N-1 strips in one built mesh with the engine outer boundary as footprint. A source scan bans indexing or slicing the corridor list. **Mutation check:** making `surround.js` keep only the first corridor fails G03, G04 and G09. | G4a 47/47 |
| 2 | Adjust the Edge + CDP verification | `evidence/edge-umr14-check.mjs` now checks four things. (a) The API `stage4.extractionCorridors` and the builder plan hold all N-1 corridors. (b) At the default focus and at every rack focus, the 2.5D strips are exactly the corridors between the displayed racks, with none dropped and no single fallback strip. (c) Focusing Rack 2 on the 3-Rack Mixed Showcase shows 3 racks and both strips. (d) Whenever the gateway corridor is in view, the gate, hedge opening, every track vertex and the ruts are on its centre line; when it is not in view, no ruts are drawn. Slider caps, console and network checks are kept. Overhead screenshots are taken per focus for 3+ racks. | **78 PASS / 0 FAIL** (`evidence/P2-G4c-edge-1920x1080.log`) |
| 3 | 14.0 m floor in the save-load recipe validator (Demo 1 only) | `ForestMakerRecipe.RequireValid` calls `Year0RackClearance.RequireDemo1SavedRacksWideEnough` for every recipe carrying the Demo 1 marker `rectangularBoundaryCellOwnership`, with or without the corridor opt-in. That validator runs in `ForestMakerRecipe.Decode` (used by the Save v3 genesis block) and again in `SaveV3Codec.VerifyRecipeGenesis`, so a narrow Demo 1 save is refused while it is decoded, with code `ForestMakerRackCorridorsTooNarrow` and the message *"this Demo 1 woodland has 8 racks across 100 m (12.5 m each), but every Demo 1 management rack must now be at least 14.0 m wide, so it cannot be loaded; create a new woodland with at most 7 racks at 100 m wide"*. The 7.0 m structural floor (`Demo1StructuralMinRackWidthMm`, `RequireDemo1RacksWideEnough`) is removed: a 14 m mean rack is always far wider than a corridor. Recipes without the Demo 1 marker never reach the check: the Scenario 1 starter, presets, legacy 288-tree genesis and custom woodlands. The old "7 m corridor save still loads" test is now **"A Demo 1 save made under the earlier 7.0 m rule is refused with a clear message; a 14.0 m save still loads"**. It builds a well-formed 7 m-era Save v3 file (a real 112 m / 8 save with the 100 m / 8 recipe, its hash and the file checksum rewritten) and checks the decoder refuses it, for both the corridor and the pre-corridor recipe. The real 112 m / 8 save still decodes and restores exactly. DXC-02 now asserts the refusal on validate, canonical decode and generate at width 14N - 1 for N = 3..8, acceptance at 14N, and that a non-Demo 1 CustomSplit 40 m / 8 (5 m racks) still validates and generates. | Demo1Rectangular 31/31; Core.Tests 463/463 |
| 4 | Accept the entrance gate shift for odd rack counts | No shim. See "Entrance gate shift" below. | API + browser gateway checks |
| 5 | Follow-up section | Added at the end of this file. | |

**Core.Tests stays all-pass (463/463), which proves the save-load floor touches nothing outside Demo 1:**
DXC-10 (Scenario 1 starter seed 20261130: 252 living trees and its frozen hashes; legacy 288-tree genesis) PASS; DXC-08
(pre-opt-in Demo 1 recipe bytes, hashes and stems for 40/2, 60/3, 80/5, all at least 14 m per rack) PASS; DXC-11 (corridor
and pre-opt-in Demo 1 Save v3 round trips) PASS; every other V3 save, preset, Scenario 2 and custom-woodland suite in
Core.Tests PASS unchanged.

**Scope decision to confirm (save data):** the floor applies to *every* Demo 1 save narrower than 14 m per rack, including
Demo 1 saves made before the corridor opt-in existed (recipes with `rectangularBoundaryCellOwnership` but no
`clearExtractionRackCorridors`, e.g. a 30 m / 8 practice stand). That is how I read "existing Demo 1 saves with racks narrower
than 14 m must now be cleanly refused". If only corridor-era saves should be refused, change the condition in
`ForestMakerRecipe.RequireValid` from `RectangularBoundaryCellOwnership` to `ClearExtractionRackCorridors` (one line) and
restore the pre-corridor narrow fixtures in the two test files.

**Entrance gate shift (accepted, no shim):** the gateway is `corridors[(count - 1) / 2]`. For an odd rack count (even
corridor count) that is the western inner corridor. Examples: 60 m / 3 has its gate on ER-001 at x 20, and 80 m / 5 on ER-002
at x 32 (browser-verified). Only odd-rack widths where the old millimetre tie-break picked the eastern inner corridor (for
example 61 m / 3, 99 m / 7) move. The anchors are derived rather than saved, so save bytes are unchanged, and an existing
save of such a stand opens with its gate one corridor west.

### Files changed in pass 2

| File | Change |
|---|---|
| `src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs` | `RequireValid`: Demo 1 marker -> `RequireDemo1SavedRacksWideEnough`; corridor opt-in -> layout build only. |
| `src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` | New `RequireDemo1SavedRacksWideEnough` (save-oriented message); 7.0 m structural floor removed; doc comments. |
| `tests/Core/Demo1Rectangular/Demo1RectangularTests.cs` | 7 m-era save test flipped to a refusal test (with forged well-formed Save v3 and a 14 m control save); ownership sweeps no longer generate narrow pre-corridor stands (they assert refusal instead). |
| `tests/Core.Tests/Demo1ExtractionCorridorTests.cs` | DXC-02 rewritten as above. |
| `tests/demo1-builder/demo1-builder.test.mjs` | New G09. |
| `Docs/Handoffs/.../evidence/edge-umr14-check.mjs` | Adjusted 2.5D assertions (owner decision 2). |
| `Docs/Handoffs/.../evidence/P2-*.log`, this file, `routing-ledger.jsonl` | Pass 2 evidence and receipts. |

### Pass 2 verification (all run by this worker on this host)

| # | Check | Result |
|---|---|---|
| 1 | Release build, `MultiRackSitkaP1Lab.sln -c Release --no-incremental -p:UseSharedCompilation=false` (SDK 8.0.134) | **PASS** 0 warnings, 0 errors (`P2-G1`) |
| 2 | `SitkaP1.Demo1Rectangular.Tests` (Debug, built directly: it is not in the .sln, then `--no-build`) | **PASS 31/31** incl. the universal N = 2..8 matrix (`P2-G2`) |
| 3 | `SitkaP1.Core.Tests` (Debug, `--no-build`) | **PASS 463/463** (`P2-G2b`); starter 252 / legacy 288 unchanged (DXC-10) |
| 4 | `build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic (`P2-G3`) |
| 5a | `tests/demo1-builder/demo1-builder.test.mjs` | **PASS 47/47** (`P2-G4a`; 46 + G09) |
| 5b | `tests/demo1-builder/demo1-api-contract.mjs` (live Release server) | **PASS 72/72** (`P2-G4b`) |
| 5c | Headless Edge + CDP, 1920x1080, Woodland Builder -> 2.5D (`edge-umr14-check.mjs`) | **PASS 78/78, 0 FAIL** (`P2-G4c`): caps 40->2, 60->4, 80->5, 120->8; corridors 1/2/3/4 in API and plan; every focus frame draws all its corridors; 3-rack Rack 2 focus = 3 racks + 2 strips; zero console errors, zero 404/5xx |
| 5d | Surround regression (`tests/view25d-slice/test-surround-{disposal,layout,isolation}.mjs`, `test-hedge-entrance.mjs`) | **PASS** 28 / 150 / 41 / 26 (`P2-G4d-*`) |
| 6 | `git diff --name-only origin/integration/2d-sim...HEAD` | inside the fence (listed in the final reply); no store.js / main.js / multi.html / multi.css / turntable.js / Assets / Packages / ProjectSettings / Docs/Project / .p0ref |

Pass 2 screenshots (external archive `~/.ccf-orch/umr14-builder-evidence/shots/`, not committed): `umr14-25d-focus-<rack>-*`
for the 3-, 4- and 5-rack stands, plus refreshed `umr14-plan-*` and `umr14-25d-{fit,overhead,gate,northend}-*`.

## Pass 1 verdict (kept for the record; the save-compatibility note and the 2.5D FAILs are superseded by pass 2)

Engine, API, builder and 2.5D renderer now handle every valid 2-8 rack Demo 1 rectangle under the new 14.0 m rule. The
engine refuses width / racks < 14 m for new woodlands. It generates N-1 tree-free 4.0 m corridors, puts the gateway on
`corridors[(count - 1) / 2]`, and publishes the rack cap per width. The builder caps its Racks slider from that table, steps
the count down with a quiet note, and draws every corridor in the bird's-eye plan. The API transmits all N-1 corridors in
`stage4.extractionCorridors` (it already did at base). The 2.5D surround draws one strip per corridor between the racks it is
given, and strip ends no longer sink under the floor.

**One requirement is not met, and the fix is outside the fence:** the live 2.5D view never shows all N-1 strips at once for
3+ racks. `store.js visibleLaneIds` (called by `main.js buildMapFrame`) limits the 2.5D frame to the focused rack plus its
neighbours (2-3 racks). At the default focus (Rack 1) a 5-rack stand therefore shows only Racks 1-2 and one strip.
Focusing each rack in turn shows every corridor drawn correctly (browser-verified). Displaying all N-1 strips at once needs a
change to `main.js` / `store.js` (or `adapter.js`), and all three are outside the allowed write set. Per the packet I stopped
there and did not edit them. Details and a proposed fix are below.

## What changed

| File | Change |
|---|---|
| `src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` | `Demo1MinManagementRackWidthM = 14.0`; `MaxValidRacks(width) = Clamp(width / 14, 2, 8)` (integer); `RequireDemo1ManagementRacksWideEnough(width, racks)` refuses `width < 14 * racks` with `ForestMakerRackCorridorsTooNarrow` and names the cap. The old 7 m constant is renamed `Demo1StructuralMinRackWidthMm` and stays as the structural floor in `RequireValid` (see design note 1). |
| `src/Core/MultiArea/ForestMaker/Demo1RectangularWoodland.cs` | `CreateRecipe` checks the bounds first (so their codes win, e.g. 9 racks still gives `ForestMakerLaneCountOutOfRange`), then the 14 m rule, then `RequireValid`. New `Unvalidated(...)` gives the same fields without validation, used only for the over-cap preview. |
| `src/Core/MultiArea/ForestMaker/RectangularSurroundAnchors.cs` | `EntranceCorridorIndex(corridors)` = `(count - 1) / 2`: the centre corridor for an even rack count, the western inner corridor for an odd count. It is a pure index rule with no millimetre tie-breaking. The parameter that is no longer needed (`widthMm`) was removed. |
| `src/Ui/MultiApi.Demo1Builder.cs` | `options.demo1` adds `minManagementRackWidthM` (14) and `rackLimits` (Core's cap for each whole-metre width from 30 to 120 m, 91 entries). The preview adds `maxRackCount`. The over-cap path uses `Demo1RectangularWoodland.Unvalidated`. |
| `src/Ui/multi/dialogs/woodland.js` | Racks slider/box `max` = Core's cap for the width (`demo1RackCapFor` / `demo1RackCapState`, read from `rackLimits`, no forestry maths). When a width change leaves the rack count over the cap, the count steps down and a quiet `d1-hint` line says why ("Racks reduced from 8 to 4: at 60 m wide, each management rack needs at least 14 m."). The note clears on the next change, and a number being typed into the Racks box is never rewritten. The Racks box settles to the cap on `change`. Refusal copy now says 14 m (taken from options). The bird's-eye plan draws every Core corridor (`demo1PlanCorridors`, read from `surroundAnchors.extractionCorridors`) as a strip with a dashed centre line. The gateway corridor is highlighted in line with the entrance path and gateway posts. Rack-centre lines are drawn only when Core sent no corridors. Tree icons stay off the strips. |
| `src/Ui/multi/map/view25d/surround.js` | Rack strip ends may ease up to meet higher field ground but never sink below the floor lift, plus `endLiftM` 0.02 m at the very ends. Before this, the last ~1.2 m dipped under the stand floor: in the run 1 screenshot the floor showed between the strip end and the boundary. After the fix the strip runs to the edge and its ruts continue into the track ruts. |
| `tests/Core/Demo1Rectangular/Demo1RectangularTests.cs` | Fixtures moved to the 14 m rule: Large 100x120/8 -> 112x120/8 (120x120 exceeds the 3,000-stem cap). Micro/light-centre boundary sizes 57/58 m -> 113/114 m. Exact living-stem pins re-taken from the engine. Threshold table (3 racks: 42 m ... 8 racks: 112 m) and explicit refusals (100 m/8, 60 m/5, 33 m/8, 30 m/8). Rack-cap examples. Full-range ownership sweep counts (282 refused pairs). **New:** universal matrix over N = 2..8 x every width 30-120 m, and a save-compatibility test for 7 m-era corridor recipes. |
| `tests/Core.Tests/Demo1ExtractionCorridorTests.cs` | DXC-01/02/04 moved to the 14 m rule and the new entrance index (for example 61 m/3 -> corridor 0 and 99 m/7 -> corridor 2, where the old rule picked the eastern one). This file sits in `tests/Core.Tests/`, outside the literal `tests/Core/Demo1Rectangular/**` path, and is kept under "targeted ... tests for the N=2..8 matrix". It is a Demo 1 corridor N=2..8 suite in the solution, and leaving it unchanged would have left the solution's test project asserting the 7 m rule. **Reviewer: please confirm this reading of the fence.** |
| `tests/demo1-builder/demo1-api-contract.mjs` | Live server contract: rack-limit table, 14 m refusals (30/8, 100/8, 60/5, 69 vs 70 m for 5 racks), gateway on `(count - 1) / 2`. Creates 40x40/2, 60x80/3, 60x80/4, 80x80/5 and 112x120/8 and checks that `stage4.extractionCorridors` has N-1 entries equal to the anchors and that no living tree stands in any corridor. |
| `tests/demo1-builder/demo1-builder.test.mjs` | B01/T03 follow the new code. G05 now covers 14 m. The corridor fixture uses `(count - 1) / 2`. **New:** G07 rack cap / step-down / note, and G08 plan corridors, entrance alignment and icons off the strips. |

`MultiApi.View.cs` was **not** changed. At base it already passed `stage4.ExtractionCorridors` through both the full and
the compacted stage4 projections. No stripping exists for 3+ rack stands: the live contract and the browser run both show
1/2/3/4/7 corridors for 2/3/4/5/8 racks.

## Design notes (trade-offs)

1. **[Superseded in pass 2: the owner chose to refuse narrow Demo 1 saves; the 14.0 m floor is now in `RequireValid` and
   the 7.0 m structural floor is gone.]** Pass 1 text: **Save compatibility (save-data trade-off).** The packet says to replace the 7.0 m floor. Raising the floor inside
   `ForestMakerRecipe.RequireValid` would make every saved Demo 1 corridor woodland with racks between 7 and 14 m
   (for example 100 m / 8, possible since the 7 m rule integrated) refuse to load. That breaks "existing V3 saves must
   remain byte/behaviour unchanged". So the 14 m rule is enforced engine-side at creation
   (`Demo1RectangularWoodland.CreateRecipe`, the only path the builder preview and Create use), and the 7.0 m check stays
   as the structural floor applied on decode. Test `A corridor recipe saved under the earlier 7.0 m rule still validates,
   saves and restores` proves the round trip, and DXC-02 checks it in Core.Tests. **If the owner wants old 7-14 m saves
   refused, it is a one-line change, but it is a save-compatibility decision.**
2. **Entrance rule.** It is now exactly `corridors[(count - 1) / 2]`. For the presets (60/3, 80/5) the answer is the same
   as before. Only stands where millimetre flooring made the eastern inner corridor 1 mm nearer the centre change
   (for example 61 m/3, 99 m/7). The anchors are derived, not saved, so save bytes are unchanged. An existing save of such a
   stand would show its gate on the western inner corridor after this change.
3. **No forestry maths in JS.** The rack cap is a Core table (`rackLimits`). Corridor positions come from Core's
   corridor read-out. The page only looks values up and draws them, and G07/G08 assert this by source inspection.
4. **Plan styling.** Colours come only from existing classes: the strips use `d1-plan-path` with a `fill-opacity`
   attribute, and the centre lines use `d1-plan-rackline`. `multi.css` and `multi.html` are untouched. The strip fill is
   subtle on the dark plan floor, so the corridors read mainly through the dashed centre lines and the icon-free bands
   (screenshot `umr14-plan-80x80-5`).

## Pass 1 verification (superseded by "Pass 2 verification" above; kept for the record)

Toolchain: `~/.dotnet/dotnet` 8.0.134 (global.json 8.0.133 + latestPatch) with `-p:UseSharedCompilation=false`. Linux node
v22.22.1 at `~/.local/node/bin/node`. Windows node v26 + headless Microsoft Edge (`--headless=new`, SwiftShader WebGL)
over CDP for the browser check. `.p0ref` copied read-only from the main checkout (sha256 `9a99f781…34b3` matches the pin)
and never rebuilt.

| # | Check | Command | Result |
|---|---|---|---|
| 1 | Release build | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental -p:UseSharedCompilation=false` | **PASS** 0 warnings, 0 errors (`evidence/G1-build-release.log`). `src/Ui/SitkaP1.Ui.csproj -c Release` also 0/0. |
| 2 | Demo1Rectangular | Debug build, then `dotnet run --project tests/Core/Demo1Rectangular/... -c Debug --no-build` | **PASS 31/31** (`evidence/G2-demo1rect.log`). Includes the universal matrix: 355 generated pairs (corridors = N-1, zero living stems in any corridor, entrance centreline = `corridors[(count-1)/2]` within 1e-6 m, no stem in the gateway span) and 282 refused pairs (width/N < 14). |
| 2b | Core.Tests (extra, full suite) | `dotnet run --project tests/Core.Tests/... -c Debug --no-build` | **PASS 463/463** (`evidence/G2b-core-tests.log`), including DXC-01…13, DXC-10 Scenario 1 starter 252 living / legacy 288 and frozen content hash |
| 3 | Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic (`evidence/G3-module-graph.log`) |
| 4a | Builder unit tests | `node tests/demo1-builder/demo1-builder.test.mjs` | **PASS 46/46** (`evidence/G4a-demo1-builder.log`) |
| 4b | Live API contract | `node tests/demo1-builder/demo1-api-contract.mjs` (built Release server) | **PASS 72/72** (`evidence/G4b-demo1-api-contract.log`). `stage4.extractionCorridors.length` = 1/2/3/4/7 for 2/3/4/5/8 racks; caps 30→2, 40→2, 60→4, 80→5, 112→8, 120→8 |
| 4c | Headless Edge, Woodland Builder → 2.5D, 1920x1080 | `evidence/edge-umr14-check.mjs` against a WSL server | **51 PASS / 8 FAIL** (`evidence/G4c-edge-1920x1080-run2-final.log`). Details below. |
| 4d | Surround regression (extra) | `node tests/view25d-slice/test-surround-{disposal,layout,isolation}.mjs`, `test-hedge-entrance.mjs` | **PASS** 28 / 150 / 41 / 26 |
| 5 | File fence | `git diff --name-only origin/integration/2d-sim...HEAD` | **PASS with one flagged path**: every path is inside the allowed set, apart from the `tests/Core.Tests/Demo1ExtractionCorridorTests.cs` reading noted above. No Assets/Packages/ProjectSettings/Docs/Project, no `.p0ref`, no baselines, no multi.html/multi.css/turntable.js/geometry.js/adapter.js/main.js/store.js. |

### 4c browser check in detail (1920x1080)

- **Racks slider cap: PASS.** The max is 2 / 4 / 5 / 8 at widths 40 / 60 / 80 / 120. Going from 120 m / 8 racks to 60 m
  steps to 4 with the note, previews, and Create stays enabled. The note clears on the next change.
- **Bird's-eye plan: PASS for all four stands.** 1 / 2 / 3 / 4 strips. The entrance corridor line, the entrance path
  centre and the gateway-post midpoint coincide (x 20 / 20 / 30 / 32).
- **API: PASS for all four.** `stage4.extractionCorridors.length` = 1 / 2 / 3 / 4, equal to `recipe.surroundAnchors.extractionCorridors`.
- **Entrance lock: PASS for all four** on gateway x, gate x, hedge-opening x and every access-track vertex x, which all
  equal the chosen corridor's centreline: ER-001 x 20, ER-001 x 20, ER-002 x 30, ER-002 x 32. **No blocking trees: PASS
  for all four.** Hedge plants in the opening = 0. Living trees in the gateway span = 0, and in any corridor = 0 of
  299 / 856 / 755 / 1034.
- **2.5D renders N-1 strips in one view: FAIL for 3, 4 and 5 racks** (1 strip at the default Rack 1 focus); PASS for 2
  racks. These 8 FAIL lines are all this one cause: two strip-count assertions per 3/4/5-rack stand, plus the entrance
  line for 4 and 5 racks, which fails only on its "track ruts run onto the gateway strip" part because the gateway
  corridor's eastern rack is not in the frame at Rack 1 focus.
- **Focus sweep: PASS for every stand.** Focusing each rack through the minimap draws exactly the corridors between the
  displayed racks, and the union covers every corridor (2/2, 3/3, 4/4). Whenever the gateway corridor is displayed, its
  ruts run onto it.
- **Console and network: PASS.** Zero console errors or exceptions, zero HTTP 404 / 5xx.
- Run 1 (`G4c-…run1-before-end-lift.log`, before the end-lift fix and before the focus sweep was added) showed the same 8
  failures. Its gate close-up screenshot was what showed the strip dipping under the floor.
- Screenshots are in the external archive `~/.ccf-orch/umr14-builder-evidence/shots/` (not committed, about 2 MB each):
  `umr14-plan-*`, `umr14-25d-{fit,overhead,gate,northend}-*`, and the focus-probe captures.

## Pass 1 "Blocked" note (resolved by the owner's pass 2 decision: store.js / main.js stay fenced until Wave 1 combines)

**Requirement 2 ("all N-1 strips rendered on the 2.5D forest floor") cannot be met in one view without editing a
forbidden file.** `main.js buildMapFrame` builds `frame.visibleAreas` from `store.js visibleLaneIds(...)`, which returns
the focused rack plus its neighbours (`maxAdjacentLanes` = 3 at ≥1024 px; at Rack 1 that is only Racks 1-2).
`adapter.js` hands those areas to `deriveSurroundLayout`. `surround.js` deliberately draws a strip only when both of its
racks are displayed, and the footprint and hedge follow the displayed racks, because drawing strips over racks whose
trees are not rendered would show bare corridors in empty ground.

Proposed follow-up (owner or Manager to authorise the file set): for a Demo 1 rectangular woodland (`frame.surroundAnchors`
present), let the 2.5D frame show every rack. The likely shape is a `visibleLaneIds` / `buildMapFrame` branch that returns
all area ids when the recipe is Demo 1 rectangular. The renderer then needs no change: with every rack displayed, the
surround already uses the engine outer boundary and draws all N-1 strips (proved by the 2-rack case and by the 3-rack
case focused on Rack 2). Performance at 8 racks / ~2,000 trees in one 2.5D view is **not measured**.

Separately, out of scope and only observed: `geometry.js rackCorridorOf` still derives its own Rack 1 / Rack 2 earth
strip on the MA-A/MA-B boundary. With corridors this lies on ER-001; it drew on the 2-rack stand and was skipped on the
others ("Rack 1 and Rack 2 do not both show the Sitka floor"). It is harmless because it coincides with a Core corridor, but
it is a second, view-derived strip that a future geometry.js lane may want to retire in favour of the Core read-out.

## Must-not-change anchors

- Scenario 1 starter (seed 20261130): 252 living trees and its frozen content hash `a26e7517…52d2`. The legacy 288-tree
  genesis is unchanged (Core.Tests DXC-10 PASS).
- Pre-opt-in Demo 1 recipe bytes, hashes and stems are unchanged for racks of at least 14 m (DXC-08 PASS).
- Pass 2: Demo 1 saves narrower than 14.0 m per rack (7 m-era corridor saves and pre-corridor saves) are now refused on
  load with `ForestMakerRackCorridorsTooNarrow` and a plain message (owner decision 3). Non-Demo 1 saves are unaffected
  (Core.Tests 463/463).
- No baseline, `.p0ref`, Assets, Packages, ProjectSettings, Docs/Project, multi.html, multi.css, turntable.js,
  crop-tree scoring or pocket files touched. No new packages.

## Residual risks

- One 2.5D view shows only the focused rack and its neighbours until the post-Wave-1 follow-up below lands. Every corridor
  in that window is drawn (browser-verified at every focus).
- Save data (pass 2): a player's narrow Demo 1 save (under 14 m per rack, from either the 7 m era or before corridors) can
  no longer be loaded. This is intended (owner decision 3). The scope question for pre-corridor saves is under "Pass 2" above.
- The entrance index change moves the gate on rare odd-rack widths where the old millimetre tie-break picked the eastern
  inner corridor (accepted by the owner, no shim). This is presentation only, but an existing save of such a stand shows its
  gate one corridor west.
- The strip end lift is checked only in screenshots at 1920x1080 under SwiftShader (no GPU, no 1280x720 browser run).
  The lift is 2 cm, and an end may sit up to about 11 cm above field ground where the floor is higher than the field.
- Plan corridor strips are subtle on the dark plan floor (classes reused; multi.css is fenced).
- The whole builder → 2.5D path was browser-checked at one viewport (1920x1080). 1280x720 was **NOT TESTED**.

## Not tested

- Unity: NOT RUN (not applicable). Phase1Save.Tests, 2d-gate selftest/full gate: skipped per packet.
- 1280x720 browser run: NOT TESTED (time; the driver supports `1280x720`).
- 8-rack stand in the browser: not driven through the builder (the API contract covers 112x120/8 corridors and zero
  trees in corridors; G09 covers N = 2..8 in the renderer offline).
- Pass 2: loading a narrow Demo 1 save through the live UI / API (`api/multi/**` load) was NOT TESTED in the browser. The
  refusal is proven at the Core decoder (`SaveV3Codec.Decode` on a well-formed forged 7 m-era file), which every load
  path goes through. The wording the load dialog shows for this refusal code was not checked.
- Pass 2: the 2.5D view of a whole Demo 1 woodland with every rack displayed is proven offline (G09) and partly in the
  browser (2-rack stand; 3-rack stand at Rack 2 focus). For 4+ racks it cannot be shown live until the follow-up below.

## Follow-up after Wave 1 combines

Once Wave 1's changes to the shared UI orchestration files are combined, a small lane with `store.js` and `main.js` in its
write set should:

1. **Widen the 2.5D frame for Demo 1 woodlands.** In `store.js visibleLaneIds` (and/or `main.js buildMapFrame`, which
   builds `frame.visibleAreas` from it), return every area id when the woodland is a Demo 1 rectangular woodland
   (`frame.surroundAnchors` / `recipe.surroundAnchors` carries `extractionCorridors`). Keep today's focus-and-neighbours
   window for every other woodland.
2. **No view25d edit should be needed.** With every rack displayed, `surround.js` already switches the footprint to the
   engine outer boundary and draws all N-1 strips in one mesh, with the gate, track and ruts on the gateway corridor
   (G09 proves this for N = 2..8, and the browser proves it for the 3-rack stand at Rack 2 focus). Re-run
   `evidence/edge-umr14-check.mjs`: the default-focus frame should then list all N-1 strips. Its assertions already accept
   that, because they compare the strips with the corridors inside the displayed footprint.
3. **Measure 8-rack performance** before enabling it: 112 x 120 m / 8 racks (about 2,000 living trees) in one 2.5D view,
   with frame time, draw calls / triangles and first-render time at 1920x1080 and 1280x720 on this host's UHD 630 and
   under SwiftShader. If it is too slow, cap the widened window (for example 5 racks) and keep the focus window above that.
4. Optionally retire `geometry.js rackCorridorOf`, the separate view-derived Rack 1 / Rack 2 floor strip, in favour of the
   Core corridor read-out (it coincides with ER-001 today; see the pass 1 note above).

## Unrelated work preserved

The main checkout `~/Development/CCF-HP` (with the owner's dirty work) was only read (to copy `.p0ref`). All edits were
made in the private clone on the feature branch. Nothing was merged. No push to main or integration/2d-sim.
