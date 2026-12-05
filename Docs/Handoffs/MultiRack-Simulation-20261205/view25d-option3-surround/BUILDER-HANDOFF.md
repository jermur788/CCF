# Builder handoff — Angled 2.5D: Option 3 countryside surround

**Task:** multi-2d-view25d-option3-surround-v1
**Role:** Primary builder (code and Node tests only)
**Branch:** `feat/multi-2d-view25d-option3-surround-v1` (local, not pushed)
**Base:** `5660315c` (origin/integration/2d-sim) + seed `cfbafe4d` (approved mockup folder, unchanged)
**Code commit:** `a567c53b` feat(view25d): wire Option 3 sheltered valley farmland surround (originally `77d4b19a`; identity-neutralised, same tree)
**Remediation round 2:** see [Remediation round 2](#remediation-round-2) below (fixes the independent review's blocking footprint defect).
**Status:** Node gates pass. **Not checked in a browser.** Needs a visual check by the owner and an independent delta review.

## What changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js` | New. Pure layout (`deriveSurroundLayout`), shared assets (`createSurroundAssets`), layer build (`buildSurroundLayer`), helpers and frozen constants. |
| `.../view25d/adapter.js` | Creates the surround assets on mount; builds the layer after each scene build **only when the footprint or stand edge heights change**; disposes it on stand switch and on destroy; uses the mist colour `#d6d8cb` as the WebGL clear colour and scene background (was `#0b1523`); adds a read-only `surround` summary to diagnostics. |
| `src/Ui/MultiRoutes.cs`, `src/Ui/SitkaP1.Ui.csproj` | One route line and one EmbeddedResource line each. |
| `tests/view25d-slice/test-surround-{layout,isolation,disposal}.mjs` | New U15, U16, U17. |
| `tests/view25d-slice/run-view25d-slice-{linux,edge}.sh` | Run U15–U17 after U14; header comments updated. U01–U14 unchanged. |

`geometry.js`, `paths-road.js`, the relief skin, `multi.css`, `Docs/Mockups/**` and every other fenced path were **not touched**.

## How it looks and where things go

All placement comes from the **footprint**: the union of the displayed rack polygons (the same polygons `geometry.js` draws). An area's square map extent is used only when that area has no usable polygon. (Round 1 used the bounding rectangle of polygons *and* extents; see Remediation round 2.)

- **Perimeter hedge:** one continuous line of overlapping shrubs (hawthorn, blackthorn, hazel, holly, in short runs). Its centre line is exactly 2.8 m outside the polygon union all the way round, with rounded joins at convex corners. There is no gate, no gap, no survey line and no corner pegs. The south side faces the default camera, so it is kept lower. Hedgerow trees 6–8.5 m tall stand on the field side (5 m out) of the north, east and west sides. Their crowns are capped so they never reach the stand.
- **Countryside:** a hedged farm lane runs 7.5 m south of the stand; its east end bends north and its west end south, as in the mockup. Beyond that are patchwork fields (pasture, hay, rushy, barley) divided by field hedges, plus field trees, copses on the valley sides, a stream with willows to the south, a farmstead east up the lane and nine cattle east of the wood. The valley rises to the north (about 22 m) and less to the south (about 17 m); the ground is flat within 30 m of the stand.
- **Hierarchy:** every countryside colour is the mockup colour, slightly greyed and nudged towards the mist (the mockup's own rule: 7% towards the mist, 10% desaturated). Surround objects are matte and cast no real-time shadows; the ground map has painted soft shadows. The stand's own tree shadows can still fall on the nearby fields.
- **Mist:** the world fades into the mist colour by distance on the map from the footprint (30% of the fade between 25 and 150 m, complete by 330 m). The ground reaches 380 m. The camera is orthographic, so this is a fade rather than a true horizon, as the mockup README explains.
- **Orientation:** North-up (world zM → scene −Z), East-right (+X). The checks are in U15.

## Coexistence with the stand layers

- **No z-fighting:** the countryside ground is 0.10 m below the stand floor on and outside the union's outside contour, easing to 0.40 m below it 1.5 m inside the stand. The stand's deepest display relief is 0.075 m (floor or rack relief × 0.5), so they never fight; U16 checks this against the decoded ground payload. The lane ribbon sits on the countryside ground with a polygon offset.
- **Nothing covers the stand in plan:** every surround object, checked by its full plan outline, stays at least 1.0 m outside the footprint. Every walking path, road and gravel patch footprint lies inside the footprint. U16 builds a frame where both corridors are drawn and checks 51,189 surround points: none touches a path, road or patch footprint (with a 0.5 m margin added).
- **Separate from the stand:** the surround is a separate scene group, not part of the stand build. It is not in any pick list, every object's raycast is a no-op, and every object carries `userData.presentationOnly = true`.
- **Separate from the simulation:** it never touches the MapFrame, engine state, stand counts, resources or saves. `surround.js` imports only the vendored Three.js.

## Disposal

- `createSurroundAssets()` holds 20 shared shapes and materials per mount. Its `dispose()` is idempotent and releases each one once.
- `buildSurroundLayer()` owns the ground and lane geometries, the ground material, the 512 × 512 painted `DataTexture` and the instanced meshes. Its `dispose()` is idempotent, releases each of these once and empties the group.
- The adapter disposes the layer when the footprint changes (stand switch) and on `destroy()`, then disposes the assets. An ordinary scene rebuild (year advance, selection) keeps the same layer, so renderer memory counts do not grow with rebuilds.
- U17 checks all of this, including on the real mounted adapter (stand switch, destroy twice, remount).

## Gate results (run on this laptop)

| Gate | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 warnings, 0 errors |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS: 34 modules, acyclic, all reachable from main.js |
| `SKIP_DRIVE=1 run-view25d-slice-linux.sh <evidence dir in /tmp>` | U01–U14 PASS (unchanged counts); U15 PASS (80 assertions); U16 PASS (28); U17 PASS (24); OVERALL PASS 17/0 |
| `git diff --check` | clean |
| Browser driver, `2d-gate.sh`, Core.Tests, Phase1.Save.Tests, Corridors, `selftest.sh`, Unity | **NOT RUN** (excluded by the task packet) |

## Not verified / known limitations

- **Never seen in a browser.** The look, colours, mist and the fact that the GLSL shader injection compiles in WebGL2 have **not** been checked. Node tests do not compile shaders. Frame cost is not measured. The layer has about 160,000 triangles in 18 draw calls; the mockup's Option 3 added about 4 ms per frame on an Intel UHD 630.
- **One-off build time:** about 80 ms for the layout and 160 ms for the layer (mostly painting the ground map), measured in Node on this laptop. This happens on mount and on each stand switch, not on ordinary rebuilds.
- **Background colour:** the 2.5D clear colour and scene background changed from navy `#0b1523` to mist `#d6d8cb`, so the fade has no hard edge. The `.view25d-host` CSS background (navy) was not touched; it only shows before the first frame. The browser driver's pixel-based checks were not run against this change.
- **Hedge and road ends:** the road (on the shared rack edge) and the walking path now end at the continuous hedge, with no gate. This follows the "continuous, no gaps" brief. A field gate at the road mouth would be a later owner decision.
- **Overlap at the boundary:** a fallen log or brash near the stand edge can extend over the 1 m clearance band or into the hedge. Edge-tree crowns overhang the hedge, as in the mockup. At steep camera angles (up to 79°), the north, east and west hedges can hide the outer edge of the stand floor.
- **Ecology:** hedge species, field uses, cattle and willows are visual conventions only and make no ecological claim. Matching a particular Irish site type would need research review.
- **Survey line and pegs** were removed as instructed. The mockup's optional toggle was not carried over.

## Total added bytes

105,123 bytes across 9 files against the seed commit (surround.js 54,849; tests 47,079; adapter +2,108; runners +860; route and csproj +227), plus this handoff.

## Remediation round 2

Fixes blocking finding 1 of `INDEPENDENT-REVIEW.md`. Finding 2 (commit identities) was handled before this round; the round-2 commit uses the neutral build-agent identity for both author and committer.

### Defect

`surroundFootprintOf()` added each area's square `extent` even when a polygon existed. The engine pads that extent to a square: the larger of width and length plus 2 m, anchored 1 m below both minima. On the 16 × 80 m Scots pine / Sitka lanes it reached X = 97 m, although the real east edge is at X = 32 m. The hedge therefore stood about 68 m from the real edge. The same rectangle treated the open ground between X = 32 and 97 m as stand interior for the ground drop.

### Fix (surround.js, presentation only, deterministic)

- **Footprint = union of the rack polygons.** Each displayed area contributes its polygon. Its extent square is used only when the area has no usable polygon (`source: 'polygons' | 'extent fallback' | 'polygons + extent fallback'`). The bounding rectangle is kept only for placing far scenery (lane, farm, cattle, valley relief, mist box).
- **Outside boundary.** The code splits every polygon edge into 0.25 m pieces. A piece with another rack 0.01 m outside it is a shared edge and is dropped. The remaining pieces form the union's outside boundary, each with its outward normal.
- **Distance.** `distanceOutsideFootprint` now returns the exact distance to the polygon union, measured against the polygons themselves. Every clearance uses it: perimeter and field hedges, trees, lane, cattle, the farm, painted verge and the valley-relief start.
- **Hedge line.** The hedge follows the level set exactly 2.8 m outside the union. It is traced by marching squares on a grid of 0.5 m or larger, then moved onto the exact line by bisection. Convex corners therefore become rounded joins with a 2.8 m radius, and gaps narrower than 5.6 m are bridged. Separate stands get separate closed loops, and enclosed courtyards are excluded. Hedgerow standards use the same contour at 5 m. A plant at the sharp inner corner beside a concave stand corner is shrunk until it clears the 1 m band, so its place in the line remains filled.
- **Sides.** Plant sides use the outward direction of the nearest outside edge. A plant on a rounded join is `corner`. The south-facing plants remain the lower ones.
- **Ground drop on the contour.** Ground on and outside the outside contour is 0.10 m below the stand floor. Inside, the drop eases to 0.40 m over 1.5 m. The ground grid includes every polygon vertex coordinate, so straight rack edges are exact grid lines. The base height is read at the nearest point of the union.
- **adapter.js:** passes the displayed areas to `surroundBaseHeightFromAreaBounds`. This moves the point onto the nearest rack polygon and reads that rack's sampler. Without areas, the previous clamp-into-rectangle behaviour is unchanged.

### Non-blocking items, also fixed

- **Lane on the drawn surface.** The lane ribbon, hedges, trees, cattle and farm now sit on the drawn ground triangles. They use barycentric interpolation of the grid's own two triangles per cell, not the smooth height function. The layer's `groundAt` returns the same drawn height. On the reviewer's 80 × 40 m two-rack case, the lowest lane vertex is +0.0200 m above the drawn ground on both flat and slope. This includes 618 far-field vertices west of X = −150 m. A mutation check that restores the old placement reproduces the defect: lowest −0.0374 m.
- **Cache key.** The key now contains the rounded polygon outlines. It probes heights at every outside-boundary vertex and on a 6 × 6 grid over the stand, with each grid point moved onto the stand. A 1 m bump between the old corner and centre probes now changes the key. A mutation check that restores the old five probes fails the new assertion.

### Tests

- New `tests/view25d-slice/surround-test-helpers.mjs` provides **independent** geometry and never imports `surround.js`. It includes the engine-padded lane fixture, polygon-union distance, outside-edge samples, depth, true offset-line samples found by grid crossing and bisection, and drawn-ground interpolation from the index buffer.
- **U15 (80 → 150 assertions):**
  - Section 2 checks that the footprint ignores extents when a polygon exists, that the extent fallback still works, and that shared edges drop out of the outside boundary.
  - All clearance and continuity checks are measured against the real polygons, not the padded extent box. The fixtures are the three original ones, the 16 × 80 m pine lanes, three 20 × 48 m lanes and an irregular stand. The irregular stand has unequal lanes, a concave step and a trapezoid with sloped edges, all with padded engine extents.
  - Continuity samples the true 2.8 m line independently: 952–1,272 points per production fixture, all inside a plant.
  - New section 8 production regression checks that every plant stays within 2.8 ± 0.22 m of the real polygons and that the easternmost plant is at 34.95 m against the real edge at 32 m. Every real outside-edge sample has a plant within 2.8·√2 + 0.5 m (east included). The east hedge runs 2.8 m outside the real east edge. The ground drop on the contour is checked, and ground inside the padded extent beyond the real east edge is countryside (edge drop).
  - A mutation check that restores extent unioning fails 14 section-8 assertions, for example an easternmost plant at 99.95 m and a 35.81 m gap from the real edge.
- **U16 (28 → 40 assertions):**
  - Ground-drop checks use the real-union rule, on the two-rack flat and slope cases plus the 16 × 80 m lanes and an unequal-lane stand on the slope.
  - Paths and road coexistence is repeated on the production 16 × 80 m lanes with padded extents. All road, path and patch footprints are inside the real polygons, and none of 51,281 surround points touches them.
  - New checks cover polygon-aware base heights, the same-footprint non-planar key, and the lane and hedges on drawn triangles.
- **U17:** unchanged, 24 assertions.

### Round 2 gate results

| Gate | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 warnings, 0 errors |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS: 34 modules, acyclic, all reachable from main.js, 1 module script tag |
| `SKIP_DRIVE=1 run-view25d-slice-linux.sh <Files>/CCF/Verification/view25d-option3-surround-20261205/builder-remediation-2` | OVERALL PASS 17/0; U01–U14 counts unchanged; U15 150, U16 40, U17 24 |
| `git diff --check`, `git status` | clean |
| Browser driver, `2d-gate.sh`, Core.Tests, Phase1.Save.Tests, Corridors, `selftest.sh`, Unity | **NOT RUN** (excluded by the task packet) |

### Still not verified

- No browser or overhead capture was taken in this round. The hedge position is proven only by the Node geometry above. An overhead screenshot of the production preset should be part of the delta review.
- The lane ribbon's vertices sit on the drawn ground. Between ribbon vertices (2.5 m apart) a ground grid vertex could still rise a few millimetres above the ribbon; the polygon offset covers this, but it is not measured.
- Layout time is unchanged in Node: about 140 ms to derive and about 200 ms to build, for both round 1 and round 2 on the 16 × 80 m lanes.
