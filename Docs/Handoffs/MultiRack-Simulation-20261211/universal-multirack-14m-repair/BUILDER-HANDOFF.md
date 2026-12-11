# Universal Demo 1 multirack (14 m racks, N-1 corridors, corridor-locked entrance, dynamic rack cap): builder handoff

```text
IMPLEMENTATION HANDOFF
Task: Universal rectangular multirack: 14.0 m minimum management rack, N-1 extraction corridors, full corridor rendering,
      entrance locked to an engine corridor, engine-driven Racks slider cap (umr14-20261211)
Worker: claudeAgent / claude-opus-5-5 / effort high (primary builder, no subagents)
Branch: feat/multi-2d-universal-multirack-14m-and-entrance-20261211-v1
Base: origin/integration/2d-sim 261074a0ef766c20a7968a56d368b851952671a1
Code commit: bdc8486a (see the ledger and the final reply for the full SHAs)
Workspace: own shared clone ~/.ccf-orch/umr14-builder (owner-approved fallback; the T3 Windows worktree points at a WSL
           git dir through a Windows path and git refuses it as dubious ownership). The main checkout was not touched.
Unity: NOT RUN (2D simulator lane). Blender: NOT RUN.
Ready for review: Conditional (one requirement is blocked by files outside the fence; see "Blocked" below)
```

## Verdict in one paragraph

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

1. **Save compatibility (save-data trade-off).** The packet says to replace the 7.0 m floor. Raising the floor inside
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

## Verification (all run by this worker on this host)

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

## Blocked: needs a change outside the fence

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
- Pre-opt-in Demo 1 recipe bytes, hashes and stems are unchanged (DXC-08 PASS). Demo 1 corridor saves from the 7 m era
  still load (design note 1).
- No baseline, `.p0ref`, Assets, Packages, ProjectSettings, Docs/Project, multi.html, multi.css, turntable.js,
  crop-tree scoring or pocket files touched. No new packages.

## Residual risks

- The 2.5D window limitation above (requirement 2 is only partially met).
- The entrance index change moves the gate on rare odd-rack widths where the old millimetre tie-break picked the eastern
  inner corridor. This is presentation only, but an existing save of such a stand shows its gate one corridor west.
- The strip end lift is checked only in screenshots at 1920x1080 under SwiftShader (no GPU, no 1280x720 browser run).
  The lift is 2 cm, and an end may sit up to about 11 cm above field ground where the floor is higher than the field.
- Plan corridor strips are subtle on the dark plan floor (classes reused; multi.css is fenced).
- The whole builder → 2.5D path was browser-checked at one viewport (1920x1080). 1280x720 was **NOT TESTED**.

## Not tested

- Unity: NOT RUN (not applicable). Phase1Save.Tests, 2d-gate selftest/full gate: skipped per packet.
- 1280x720 browser run: NOT TESTED (time; the driver supports `1280x720`).
- 8-rack stand in the browser: not driven through the builder (the API contract covers 112x120/8 corridors and zero
  trees in corridors).

## Unrelated work preserved

The main checkout `~/Development/CCF-HP` (with the owner's dirty work) was only read (to copy `.p0ref`). All edits were
made in the private clone on the feature branch. Nothing was merged. No push to main or integration/2d-sim.
