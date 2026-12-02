# IMPLEMENTATION HANDOFF — Angled 2.5D Stand View Asset v2 (Sitka spruce + Sessile oak + European beech)

```text
IMPLEMENTATION HANDOFF
Task: CCF Lane D — Angled 2.5D Stand View Asset v2 (Sitka + Sessile Oak + European Beech)
Worker: Implementation sub-agent (Claude Opus 5.5, via T3 thread 98396d09-d163-4d70-8db7-c6cb6810411d)
Role: Primary implementer
Branch: feat/multi-2d-threejs-25d-assets-v2
Base: dc69ea8c4707c6908ac111f672fc58f88451ee06 ("fix(view25d): adopt right-handed zM->-Z mapping and re-derive fallen-log yaw (R-4)")
Context commit: dc69ea8c4707c6908ac111f672fc58f88451ee06
HEAD: the commit that adds this file on feat/multi-2d-threejs-25d-assets-v2 (full SHA reported in the worker's final reply)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: same commit as HEAD
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202
```

## WHAT CHANGED

All work is inside the 2.5D view25d presentation layer and its tests. No Core, save, Unity or 2D SVG renderer change.

- **Per-species procedural crowns** (`map/view25d/geometry.js`). Every crown builder fills an exact unit envelope, so instances
  scaled by the engine's crown radius and crown depth keep every authoritative dimension (unit test: max error 2e-7 m).
  - **Sitka spruce** (`buildSitkaCrownGeometry`, 3 variants): 7–8 stacked whorl skirts with uneven branch spokes, drooping rims,
    hollow undersides and a thin leader. Dark blue-green interior shading to bluish/spruce-green tips. Faceted.
  - **Sessile oak** (`buildOakCrownGeometry`, 3 variants): broad, flat-topped crown of 9–10 separated, deeply lobed clusters over
    2–3 sturdy forked primary limbs and secondary limbs (visible through gaps). Warm olive/oak-green palette with dark
    undersides. Faceted.
  - **European beech** (`buildBeechCrownGeometry`, 3 variants): smooth-shaded central dome plus two shelves of flattened cushions
    (layered dome), with fine ascending branches. Fresh luminous beech-green, darker shelf undersides.
  - **Fallbacks**: `buildPineCrownGeometry` (flat-topped clumps high in the crown), `buildBirchCrownGeometry` (narrow, airy
    ovoid) and `buildAlderCrownGeometry` (dark ovoid-conical). An unknown species keeps its ID and uses the default (Sitka)
    silhouette.
- **Per-species trunks**: `buildSpruceTrunkGeometry` (tapered, root flare, scaly reddish grey-brown plates),
  `buildOakTrunkGeometry` (gnarled, leaning, furrowed, lobed root flare, grey-brown), `buildBeechTrunkGeometry` (smooth
  silvery-grey, buttress lobes) and `buildBirchTrunkGeometry` (white with dark lenticel bands).
- **Deadwood**: weathered **standing snags** with a jagged broken top, cracks and 1–6 bare dead branches (fewer as decay
  advances). **Cut stumps** have a furrowed bark ring, a root flare and a pale heartwood top with growth rings, darker pith
  and radial checks. **Fallen logs** have irregular swelling, a mossy upper surface, cracks, pale end grain and 0–4 broken
  branch stubs. The log keeps its narrow tip at +X, so the bearing contract and `test-log-orientation.mjs` are unchanged.
- **Scene and lighting** (`map/view25d/adapter.js`):
  - Hemisphere ambient, plus a warm sun from the west-south-west that casts soft PCF shadows (2048² shadow map whose camera is
    refitted to the visible racks on each rebuild), plus a cool fill light.
  - Instanced soft contact-shadow discs under trees, stumps and snags give an ambient-occlusion feel.
  - The forest floor uses a tileable grass/moss/litter/twig texture drawn on an offscreen canvas at runtime, with per-vertex
    low-frequency moss/damp tone variation. The 10 m grid is now a subtle translucent line.
- **Crop Tree marker**: a soft, semi-transparent gold **halo** at ground and canopy-top level, plus one slim muted-gold ground
  ring and a muted-gold trunk collar. This replaces the saturated double neon ring. Selected, Pending, Approved and draft
  markers are unchanged.
- **Display-only visual variation**: an FNV-1a hash of the tree ID picks one of 3 crown shape variants, a yaw and a ±8%
  brightness/hue tint. It never changes position, height, crown radius or crown base, and nothing flows back to Core.
- **Diagnostics** (additive, read-only, outside the 9 `MapRenderer` methods): `getDiagnostics()` now also exposes:
  - `species` (per-species builders, palette hexes, standing counts, variants used);
  - `meshes`, `crownCatalog`, `trunkCatalog`, `shadows`, `deadwood` (positions);
  - `frameWorldPoint()` (test/screenshot camera hook) and `benchmarkFrames(n)` (GPU-synchronised frame timing).
  `counts` gains `cropHalos`, `contactShadows`, `deadwoodBranches` and `bySpecies`.
- **Tests**:
  - New `tests/view25d-slice/test-species-geometry.mjs` (28 assertions).
  - `drive-view25d-slice.mjs` gains Phase E (E01–E09).
  - `run-view25d-slice-edge.sh` now runs both Node unit tests (U01, U02) before the Edge drives.
  - The 3 first-slice screenshots moved behind `--save-legacy-screenshots 1`; `--save-screenshots 1` now saves the 4 asset
    screenshots.
  - `--only-mixed 1` runs Phase E alone (development only).
  - Every existing A–D/Z check is unchanged. The only removed driver lines are one header comment and the three legacy
    `if (saveShots)` gates.

## FILES CHANGED

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (modified)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md` (new)

No new `.js` module was added under `view25d/`. `build/2d-gate/module-graph.mjs` has a hard-coded layer table outside this
lane's fence, so all builders live in `geometry.js`. As a result, `MultiRoutes.cs` and `SitkaP1.Ui.csproj` are **not** touched.

## SERIALIZED UNITY FILES TOUCHED

- None.

## PLAYER-FACING RESULT

- In **2.5D Stand**, a mixed stand now reads at a glance:
  - Sitka spruce: dark blue-green tiered, drooping spires on reddish trunks.
  - Sessile oak: broad, rough, olive clustered crowns on gnarled dark trunks with forked limbs.
  - European beech: smooth, bright, layered domes on silvery-grey trunks.
- No two neighbouring crowns are identical. Soft sun shadows and contact shadows ground the trees on a mossy, littered forest
  floor.
- Felled trees leave realistic pale-topped stumps. Dead trees stand as bare-branched snags and later lie as weathered logs.
- Crop Trees carry a soft gold halo instead of a neon ring.
- All interaction is unchanged: orbit, pan, zoom, rack focus, 3D picking, work-plan markers, 2D↔2.5D toggle and WebGL2
  fallback.

## SIMULATION / SAVE IMPACT

- **Zero.** No `src/Core/**`, save schema, API route or store change. No forestry, ecology or economy math in JS: every
  dimension and species ID comes from the MapFrame. The test stands are created through the existing
  `api/multi/woodland/new` route:
  - Forest Maker `CustomSplit` recipe: 60×48 m, 3 lanes, age 40, 650 stems/ha, oak 20%, beech 20%, standing deadwood on;
  - presets `fm-064-scots-pine-sitka-two-zone-v1` and `fm-064-wet-valley-birch-alder-v1`.

## ASSETS ADDED OR MODIFIED

- None as files. All geometry and the forest-floor texture are generated procedurally at runtime. No binaries, no new
  packages, no CDN, no npm build step, no Git LFS. The vendored Three.js 0.180.0 is unchanged.

## MUST-NOT-CHANGE HASHES / ANCHORS

The fence check `git diff --name-only dc69ea8c..HEAD` lists only the 6 files above. Untouched:

- `origin/main` and `origin/integration/2d-sim`;
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`;
- `src/Ui/multi/tutorial/**`, `src/Ui/multi/panels/**`, `src/Ui/multi/map/renderer-svg.js`;
- `Docs/Handoffs/MultiRack-Simulation-20261201/**`, the frozen baselines, and the vendored files under `view25d/vendor/`.

`.p0ref/` is git-ignored build input and is not part of the diff. It holds the pinned seed copy, sha256 `9a99f781…`.

## INTENTIONALLY CHANGED HASHES / ANCHORS

- None.

## VERIFICATION RUN

All commands were run in WSL2 from `Tools/MultiRackSitkaP1Lab` (dotnet `~/.dotnet` SDK 8.0.134, Linux node v26.14.0,
Windows node + Edge for CDP). The orchestration script was `/tmp/ccf-d091/full-run.sh`, outside the repo:

1. `export PATH="$HOME/.dotnet:$PATH" && dotnet build src/Ui/SitkaP1.Ui.csproj`
2. `node build/2d-gate/module-graph.mjs <evidence>/module-graph.json`
3. `bash tests/view25d-slice/run-view25d-slice-edge.sh /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202`
   - runs U01 `test-species-geometry.mjs` and U02 `test-log-orientation.mjs` on Linux node;
   - then runs `drive-view25d-slice.mjs` at 1920×1080 (with screenshots) and 1280×720 against a flat server and a
     `CCF_TEST_SYNTHETIC_SLOPE` server.
4. `git diff --name-only dc69ea8c..HEAD` (fence check)
5. Manual inspection of all four PNGs. The stand mix, stocking, close-up framing, beech layering and oak lobing were
   iterated until the species were clearly distinct.

## VERIFICATION RESULTS

- `dotnet build`: **PASS — 0 Warning(s), 0 Error(s)**.
- `module-graph.mjs`: **PASS — 31 modules, acyclic, all reachable from main.js, 1 module script tag** (vendor scan clean).
- `run-view25d-slice-edge.sh`: **OVERALL PASS (70 passed, 0 failed)**.
  - **Existing 50 checks, all preserved and passing**: A01–A16 + A03b, B01–B03, C01, D01 and Z01, × 2 viewports = 46, plus
    server Z01/Z02 × flat/slope = 4.
  - **New 20 checks**:
    - U01 `test-species-geometry.mjs` (28 internal assertions);
    - U02 `test-log-orientation.mjs`;
    - E01–E09 × 2 viewports.
  - E01: the real mixed stand (0.288 ha, 3 racks, 187 living; engine Sitka 75 / oak 30 / beech 20) renders all three species.
  - E02: distinct crown builders, trunk builders, foliage, bark and baked crown colours, with all 3 variants used per species.
  - E03: separate instanced per-species meshes and materials (`crown-sitka` / `crown-oak` / `crown-beech`), shadows on, and
    the procedural floor texture present.
  - E04: real CDP clicks on an oak crown and a beech crown open the inspector on "Sessile oak" and "European beech".
  - E05: picking max 0.5 ms (1920) / 2.5 ms (1280), well under the 50 ms limit.
  - E06: across 6 year advances, geometries and textures stay constant whenever the scene's object kinds are unchanged
    (textures 2 throughout).
  - E07: a Crop Tree halo plus 3 felled competitors as cut stumps, with 10 snags, 1 log and 60 deadwood branches.
  - E08: Scots pine 410, Downy birch 230 and Common alder 188 render via their fallback builders with zero WebGL errors.
  - E09: `gl.getError()` = 0, with zero console, CSP and external-request errors.
  - Z01 at both viewports: zero 404/5xx, external, CSP or console errors across the entire run.
- **Toggle leak (A16)**: `memory.geometries` was `[20, 20, 20]` across three 2D↔2.5D switches, at both viewports.
- **Large stand (D01, 0.64 ha, 1,344 trees, 538 visible)**:
  - draw calls 11, triangles 255,760 (first slice: 28,808);
  - render-submit median 0.2 ms;
  - pick median 0.4 ms (max 4 ms at 1920, 0.9 ms at 1280);
  - GPU-synchronised frame time on **software SwiftShader**: median 241.5 ms at 1920×1080 and 167.7 ms at 1280×720. The
    first-frame maxima of 5.1 s / 4.1 s include shader compilation.
- **Fence check**: PASS. Only the 6 writable-path files listed above changed.

### Evidence files (`/home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/`)

| File | Bytes |
|---|---|
| `mixed-sitka-oak-beech-overview-1920x1080.png` | 474,787 |
| `sitka-spruce-closeup-1920x1080.png` | 939,818 |
| `oak-and-beech-closeup-1920x1080.png` | 785,110 |
| `stumps-deadwood-and-crop-ring-1920x1080.png` | 714,548 |
| `view25d-slice-edge.log` | 16,833 |
| `run-view25d-slice-edge.stdout.txt` | 12,735 |
| `telemetry-1920x1080.json` | 13,400 |
| `telemetry-1280x720.json` | 12,307 |
| `dotnet-build.txt` | 135 |
| `module-graph.txt` / `module-graph.json` | 869 / 4,681 |

The `orchestration/` subfolder already in that directory was created by the dispatching orchestrator, not by this worker.

## SPEC CONFORMANCE (SPEC REQUIRED only)

- Not applicable: this was an owner-approved visual asset packet with no new spec. Packet requirements A–G are covered
  above. Hardware-GPU performance (G) is **not verified** (see limitations).

## REMAINING VERIFICATION GATES

- Independent review (G2) of the branch and the four screenshots.
- Integration into `integration/2d-sim` (G4). Not done here: no merge, rebase or PR.
- A hardware-GPU frame-rate profile for the 30+ FPS target.
- Intentionally not run, per the packet: `build/2d-gate/selftest.sh`, Unity, Core/Save suites and `ui-smoke-multiarea.sh`.

## KNOWN LIMITATIONS

- **Performance is verified only on software WebGL (SwiftShader)**: about 4–6 FPS GPU-synchronised on the 538-visible-tree
  stand at 1920×1080, with real shadows. Triangle count rose about 9× (to ~256k), with 11 draw calls. This is expected to be
  comfortably above 30 FPS on any hardware GPU, but **that was not measured**.
- In the final deadwood screenshot, the stand's single fallen log (stubs included) lies outside the frame. The frame shows
  the bare-branch snag, three cut stumps with pale heartwood tops, and the soft crop ring and collar. Logs with stubs render
  (E07 counts them, and they were visible in development runs), but the evidence PNG does not show one.
- At typical 40° angles a dense canopy hides most of the forest floor, so trunks and ground detail read best in gaps and at
  stand edges.
- Crown shape variation is display-only (3 variants per main species, plus yaw and tint, keyed by tree ID). Silhouettes are
  stylised, not botanical models.
- Unknown species IDs render with the default Sitka silhouette.
- The 1280×720 drive also runs Phase E but saves no screenshots.
- This worktree was missing the git-ignored `.p0ref/`, so its build failed. I first ran `build/build-p0-core-ref.sh`, which
  produced an unpinned DLL (sha `bcbdbf05…`). I then replaced it with the pinned seed copy (sha `9a99f781…`) from
  `/home/jer/Development/CCF-Multi-2D-Phase2A2-Evidence-20261127/p0ref-seed`. That folder is untracked, git-ignored build
  input, so the repository diff is unaffected.

## UNRELATED WORK PRESERVED

- `/home/jer/Development/CCF-HP` (main) was not touched. All work was confined to
  `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-D091-20261202`.

## DECISIONS NEEDED

- None for this lane. Optional owner choice: whether the legacy first-slice screenshots should remain behind
  `--save-legacy-screenshots`.

## WORKER ASSESSMENT

- Ready for review: **Yes** (hardware-GPU FPS is still unverified).

## RECOMMENDED NEXT STEP

- An independent reviewer inspects `feat/multi-2d-threejs-25d-assets-v2` and the four PNGs, ideally with one hardware-GPU
  frame-time sample in a real browser. The branch then goes to the single integrator for `integration/2d-sim`.
