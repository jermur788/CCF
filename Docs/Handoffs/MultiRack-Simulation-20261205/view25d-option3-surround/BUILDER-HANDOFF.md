# Builder handoff — Angled 2.5D: Option 3 countryside surround

**Task:** multi-2d-view25d-option3-surround-v1
**Role:** Primary builder (code and Node tests only)
**Branch:** `feat/multi-2d-view25d-option3-surround-v1` (local, not pushed)
**Base:** `5660315c` (origin/integration/2d-sim) + seed `cfbafe4d` (approved mockup folder, unchanged)
**Code commit:** `77d4b19a` feat(view25d): wire Option 3 sheltered valley farmland surround
**Status:** Node gates pass. **Not checked in a browser.** Needs a visual check by the owner and an independent review.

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

All placement comes from the **footprint**: the bounding rectangle of the displayed areas' polygons and extents.

- **Perimeter hedge:** one continuous line of overlapping shrubs (hawthorn, blackthorn, hazel, holly, in short runs). Its centre line is 2.8 m outside the footprint all the way round, with rounded corners. There is no gate, no gap, no survey line and no corner pegs. The south side faces the default camera, so it is kept lower. Hedgerow trees 6–8.5 m tall stand on the field side (5 m out) of the north, east and west sides. Their crowns are capped so they never reach the stand.
- **Countryside:** a hedged farm lane runs 7.5 m south of the stand; its east end bends north and its west end south, as in the mockup. Beyond that are patchwork fields (pasture, hay, rushy, barley) divided by field hedges, plus field trees, copses on the valley sides, a stream with willows to the south, a farmstead east up the lane and nine cattle east of the wood. The valley rises to the north (about 22 m) and less to the south (about 17 m); the ground is flat within 30 m of the stand.
- **Hierarchy:** every countryside colour is the mockup colour, slightly greyed and nudged towards the mist (the mockup's own rule: 7% towards the mist, 10% desaturated). Surround objects are matte and cast no real-time shadows; the ground map has painted soft shadows. The stand's own tree shadows can still fall on the nearby fields.
- **Mist:** the world fades into the mist colour by distance on the map from the footprint (30% of the fade between 25 and 150 m, complete by 330 m). The ground reaches 380 m. The camera is orthographic, so this is a fade rather than a true horizon, as the mockup README explains.
- **Orientation:** North-up (world zM → scene −Z), East-right (+X). The checks are in U15.

## Coexistence with the stand layers

- **No z-fighting:** the countryside ground is 0.10 m below the stand floor along the footprint edge and 0.40 m below it under the interior. The stand's deepest display relief is 0.075 m (floor or rack relief × 0.5), so they never fight; U16 checks this against the decoded ground payload. The lane ribbon sits on the countryside ground with a polygon offset.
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
