# IMPLEMENTATION HANDOFF — Angled 2.5D Stand View Asset v2 (Sitka spruce + Sessile oak + European beech)

```text
IMPLEMENTATION HANDOFF (revision 2: bounded repair after independent review NEEDS CHANGES)
Task: CCF Lane D — Angled 2.5D Stand View Asset v2 (Sitka + Sessile Oak + European Beech)
Worker: Implementation sub-agent (Claude Opus 5.5), implementer child thread
        thread:delegated-task:command%3Amcp%3A3658b363-e2c7-4c76-bebd-3a1c760edecf%3Adelegate-task%3Aatt-ccf-25d-assets-v2-01
        (dispatched by orchestrator thread 98396d09-d163-4d70-8db7-c6cb6810411d)
Role: Primary implementer
Branch: feat/multi-2d-threejs-25d-assets-v2
Implementation base: dc69ea8c4707c6908ac111f672fc58f88451ee06 ("fix(view25d): adopt right-handed zM->-Z mapping and re-derive fallen-log yaw (R-4)")
Context commit: 62e39ec621e38a84030c08b35a171e297056c9ed (latest canonical context commit in this branch's history; an ancestor of the base)
Reviewed candidate: 001315970378b599f8bbb2cc7a8b40be4f1ee509 (revision 1)
HEAD: the repair commit that carries this revision of the file (full SHA reported in the worker's final reply)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: same commit as HEAD
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202
```

## REVIEW RESPONSE (independent review of 00131597, INDEPENDENT-REVIEW.md)

- **F-01 (smooth-shading flag indexing): ACCEPTED and fixed.**
  - The repair brief first rejected this finding as a false positive, arguing the flag array was per triangle. The
    orchestrator then corrected that ruling: `mergeParts` sizes the array `n / 3`, where `n` counts floats, so it holds one
    entry per **vertex** and is filled over vertex ranges.
  - `normalizeEnvelope` read it as `flags[t / 3]`, a triangle index, so array and lookup disagreed.
  - Fix: one consistent per-vertex convention. The array is renamed `vertexSmoothFlags`, sized `n / 3` with the same fill
    ranges, and read as `vertexFlags[t]`, where `t` is the triangle's first vertex. A comment documents the convention.
  - Evidence (`crown-flat-smooth-triangles.txt`): flat-shaded beech triangles fell from **648 / 1,356** (48%, dome and
    cushions) to **216 / 2,336** (v0), **216 / 2,416** (v1) and **216 / 2,756** (v2). The remaining 216 flat triangles are
    exactly the 12 branch cylinders.
  - Sitka (262–298 / 262–298) and oak (1,472–1,720 / 1,472–1,720) stay fully faceted by design.
  - Regression test: `test-species-geometry.mjs` asserts that each beech variant has fewer than 15% flat triangles (3 new
    assertions). No existing assertion was changed.
- **F-02 (broadleaf vertical stretch): fixed by redesigning the crowns. The envelope is unchanged.**
  - Oak and beech are now authored in a "design space" whose half-height is `BROADLEAF_DESIGN_ASPECT = 2.4` crown radii,
    roughly the crown-depth/diameter proportion of a 40-year closed-stand broadleaf. Lobes and cushions are round or flat in
    that space, so the stretch back to the authoritative crown depth no longer turns them into tall pods.
  - `normalizeEnvelope` still maps every crown to exactly radius 1 and y ∈ [−1, 1]. The envelope assertions in
    `test-species-geometry.mjs` pass unchanged: max placed-instance error **2.05e-7 m**.
  - **Oak**: the trunk continues a short way into the crown, then forks into 3–4 kinked primaries reaching out and up.
    Lobed, faceted clusters sit in three tiers:
    - a broad, flattish top ring of 5–6 clusters;
    - a mid ring of 5;
    - a few low lateral clusters on limb tips, which leave limbs visible.
    There is no tall central mass.
  - **Beech**: a continuous inner core carries 5–6 stacked, wide, flattened, softly lumpy disc layers. They are widest in
    the middle to upper-middle and nudged off-centre, with 2–3 rim cushions each and a rounded cap. Shelf undersides are
    softly darker. Fine ascending branches remain. Smooth shading now works (F-01).
  - Both species keep 3 shape variants plus the display-only yaw/tint variation.
  - I iterated visually 3 times: pods → stacked balls → tyre stack → final layered dome.
- **F-03 (visual evidence): fixed.**
  - `frameWorldPoint` now keeps the requested target height. Its own `controls.update()` runs with a one-shot flag that
    makes `clampControlsTarget()` keep Y; X/Z are still clamped. Normal orbit, pan and zoom are unchanged, and the next user
    interaction snaps the target back to the ground. A new `opts.render === false` moves the camera without drawing, for
    cheap candidate scoring.
  - All four screenshots are now framed by **occlusion-aware search** instead of distance heuristics. Each candidate camera
    is scored with real raycast picks at projected points (see VERIFICATION RESULTS).
  - Deadwood shot changes:
    - The mixed stand's lane-local E06 year loop now runs **12 years instead of 6**, so snags have fallen into logs near the
      stand edge (9 logs by Year 12).
    - The crop tree is chosen 2.5–6 m from the log lying closest to an edge.
    - Up to **5** nearest competitors are felled (previously 3) to open the canopy.
    - The year-event notice is dismissed so the canvas has its full height.
  - E06/E07 conditions are unchanged; only their inputs (year count, competitor count) changed.
- **F-04 (handoff accuracy): fixed.** This revision corrects:
  - the worker thread id and the context commit wording;
  - the fallen-log stub count: 1–4, because `max(0, 3 − floor(stage / 2)) + (hash % 2)` with stage 0–4 is never 0;
  - the visible-versus-total living count wording;
  - the beech shading claim.
- **F-05 optional shadow change: applied.**
  - `renderer.shadowMap.autoUpdate = false`, with `needsUpdate = true` in `rebuildSceneIfNeeded`, the only place the stand
    or sun changes.
  - Shadows in the screenshots look unchanged.
  - Mixed-stand SwiftShader synced-frame median: 124–154 ms at 1920×1080, against 174 ms in a dev run before the change.
- **Not addressed (non-blocking):** F-06 (shadow-camera near plane for stands over ~200 m), F-07 (subtle Sitka droop) and
  F-08 (A10 label wording, intentionally untouched).

## WHAT CHANGED (cumulative, revision 1 + repair)

All work is inside the 2.5D view25d presentation layer and its tests. No Core, save, Unity or 2D SVG renderer change.

- **Per-species procedural crowns** (`map/view25d/geometry.js`). Every crown builder fills an exact unit envelope, so instances
  scaled by the engine's crown radius and crown depth keep every authoritative dimension.
  - **Sitka spruce** (`buildSitkaCrownGeometry`, 3 variants): 7–8 stacked whorl skirts with uneven branch spokes, drooping
    rims, hollow undersides and a thin leader. Shading runs from dark blue-green inside to bluish/spruce-green tips. Faceted.
  - **Sessile oak** (`buildOakCrownGeometry`, 3 variants): a broad, irregular, flattish-topped crown of separated lobed
    clusters (a top ring, a mid ring and low lateral clusters), set over a short forked trunk continuation with 3–4 kinked
    primaries and secondary limbs. Warm olive palette. Faceted.
  - **European beech** (`buildBeechCrownGeometry`, 3 variants): a cohesive, smooth-shaded, layered dome of stacked flattened
    disc layers around an inner core, with rim cushions, a rounded cap and fine ascending branches. Fresh luminous green.
  - **Fallbacks**:
    - `buildPineCrownGeometry`: flat-topped clumps high in the crown.
    - `buildBirchCrownGeometry`: narrow, airy ovoid.
    - `buildAlderCrownGeometry`: dark ovoid-conical.
    - An unknown species keeps its ID and uses the default (Sitka) silhouette.
- **Per-species trunks**:
  - `buildSpruceTrunkGeometry`: tapered, with root flare and scaly reddish grey-brown plates.
  - `buildOakTrunkGeometry`: gnarled, leaning and furrowed, with a lobed root flare; grey-brown.
  - `buildBeechTrunkGeometry`: smooth silvery-grey, with buttress lobes.
  - `buildBirchTrunkGeometry`: white with dark lenticel bands.
- **Deadwood**:
  - **Standing snags** are weathered, with a jagged broken top, cracks and 1–6 bare dead branches (fewer as decay advances).
  - **Cut stumps** have a furrowed bark ring, a root flare and a pale heartwood top with growth rings, a darker pith and
    radial checks.
  - **Fallen logs** have irregular swelling, a mossy upper surface, cracks, pale end grain and **1–4** broken branch stubs.
    The repair made the stubs slightly larger: radius `max(0.035, 0.3·r)`, length `r·(2.4…5.0)` capped at 1.1 m.
  - The log keeps its narrow tip at +X, so the bearing contract and `test-log-orientation.mjs` are unchanged.
- **Scene and lighting** (`map/view25d/adapter.js`):
  - Hemisphere ambient, plus a warm sun casting soft PCF shadows (2048² map). The shadow camera is refitted, and the map is
    re-rendered, only on scene rebuild.
  - Plus a cool fill light.
  - Instanced soft contact-shadow discs sit under trees, stumps and snags.
  - The forest floor is a procedural tileable grass/moss/litter/twig canvas texture with per-vertex tone variation.
  - The 10 m grid is a subtle translucent line.
- **Crop Tree marker**: a soft, semi-transparent gold **halo** at ground and canopy-top level, plus one slim muted-gold ground
  ring and a muted-gold trunk collar. Selected, Pending, Approved and draft markers are unchanged.
- **Display-only visual variation**: an FNV-1a hash of the tree ID picks one of 3 crown variants, a yaw and a ±8% tint. It
  never changes position, height, crown radius or crown base.
- **Diagnostics** (additive, read-only, outside the 9 `MapRenderer` methods):
  - `getDiagnostics()` exposes `species`, `meshes`, `crownCatalog`, `trunkCatalog`, `shadows` and `deadwood` positions. The
    repair adds `lengthM`, `radiusM` and `yawRad` to each log entry.
  - `frameWorldPoint(x, y, z, {zoom, polarDeg, azimuthDeg, render})` is a test/screenshot camera hook.
  - `benchmarkFrames(n)`.
- **Tests**:
  - `test-species-geometry.mjs`: **31 assertions** (28 from revision 1 plus 3 beech smooth-shading regressions).
  - `drive-view25d-slice.mjs` Phase E (E01–E09): occlusion-aware screenshot framing and SHOTINFO visibility lines. The
    final `DRIVER` summary line is now written before exit (it was sometimes lost on a Windows pipe; exit codes and PASS/FAIL
    lines were never affected).
  - Every pre-existing A–D/Z check is unchanged. Against the base, the only removed driver lines are still one header comment
    and the three legacy `if (saveShots)` gates.

## FILES CHANGED (vs base dc69ea8c)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (modified)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh` (modified in revision 1; untouched by the repair)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-assets/IMPLEMENTATION-HANDOFF.md` (new)

## SERIALIZED UNITY FILES TOUCHED

- None.

## PLAYER-FACING RESULT

- In **2.5D Stand**, a mixed stand reads at a glance:
  - Sitka spruce: dark blue-green tiered spires on reddish trunks.
  - Sessile oak: broad, rough, olive lobed crowns on gnarled trunks with visible forked limbs.
  - European beech: smooth, bright, layered domes on silvery-grey trunks.
- Felled trees leave pale-topped stumps. Dead trees stand as bare-branched snags and later lie as logs with broken stubs.
  Crop Trees carry a soft gold halo.
- All interaction is unchanged: orbit, pan, zoom, rack focus, 3D picking, work-plan markers, 2D↔2.5D toggle and WebGL2
  fallback.

## SIMULATION / SAVE IMPACT

- **Zero.** No `src/Core/**`, save schema, API route or store change. No forestry, ecology or economy math in JS.
- Test stands are created through the existing `api/multi/woodland/new` route:
  - Forest Maker `CustomSplit` recipe: 60×48 m, 3 lanes, age 40, 650 stems/ha, oak 20%, beech 20%, standing deadwood on;
  - presets `fm-064-scots-pine-sitka-two-zone-v1` and `fm-064-wet-valley-birch-alder-v1`.

## ASSETS ADDED OR MODIFIED

- None as files. All geometry and the floor texture are generated procedurally at runtime. No binaries, packages, CDN, npm
  build step or Git LFS. The vendored Three.js 0.180.0 is unchanged.

## MUST-NOT-CHANGE HASHES / ANCHORS

The fence check `git diff --name-only dc69ea8c..HEAD` lists only the 6 files above. Untouched:

- `origin/main` and `origin/integration/2d-sim`;
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`;
- `src/Ui/multi/tutorial/**`, `src/Ui/multi/panels/**`, `src/Ui/multi/map/renderer-svg.js`, `map/contract.js`;
- `view25d/vendor/**`, `Docs/Handoffs/MultiRack-Simulation-20261201/**`.

`.p0ref/` is git-ignored build input. It holds the pinned seed copy (sha256 `9a99f781…`) and is not part of the diff.

## INTENTIONALLY CHANGED HASHES / ANCHORS

- None.

## VERIFICATION RUN (repair)

All commands were run in WSL2 from `Tools/MultiRackSitkaP1Lab` (dotnet `~/.dotnet` SDK 8.0.134, Linux node v26.14.0,
Windows node + Edge for CDP):

1. `export PATH="$HOME/.dotnet:$PATH" && dotnet build src/Ui/SitkaP1.Ui.csproj`
2. `node build/2d-gate/module-graph.mjs <evidence>/module-graph.json`
3. `bash tests/view25d-slice/run-view25d-slice-edge.sh /home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202`
   - U01/U02 on Linux node;
   - then the driver at 1920×1080 (with screenshots) and 1280×720, against a flat and a `CCF_TEST_SYNTHETIC_SLOPE` server.
4. `git diff --name-only dc69ea8c..HEAD` (fence check)
5. Manual full-size inspection of all four PNGs, plus 2–3× crops of the deadwood shot to confirm the log stubs and stump
   heartwood.

During development I used a single-server Phase E loop (`--only-mixed 1`; script in `/tmp`, outside the repo; dev images
under `repair-dev/` in the evidence folder). The full suite was then run three times, with the evidence copied into
`repair-run1/` and `repair-run2/`:

- Run 1: 70 PASS / 0 FAIL.
- Run 2: 70 PASS / 0 FAIL. Both runs lost a `DRIVER` summary line to the pipe flush.
- Run 3 (final, in the folder root): 70 PASS / 0 FAIL, both `DRIVER` lines present, after the flush fix.

## VERIFICATION RESULTS (final run)

- `dotnet build`: **PASS — 0 Warning(s), 0 Error(s)**.
- `module-graph.mjs`: **PASS — 31 modules, acyclic, all reachable from main.js, 1 module script tag**.
- `run-view25d-slice-edge.sh`: **OVERALL PASS (70 passed, 0 failed)**. The total is unchanged from revision 1: no check was
  added, removed, skipped or weakened.
  - 50 pre-existing checks: A01–A16 + A03b, B01–B03, C01, D01, Z01 × 2 viewports, plus server Z01/Z02 × flat/slope.
  - 20 lane checks: U01 (now 31 internal assertions), U02, E01–E09 × 2 viewports.
  - `DRIVER [1920x1080]: PASS (0 failed)` and `DRIVER [1280x720]: PASS (0 failed)`.
- **E01**: the woodland has 0.288 ha, 3 racks and **187 living trees in total**. The 2.5D view shows the **2 racks that carry
  tree records** (`areasWithTrees = 2`). On those, the engine and the view both count **125** standing trees: Sitka 75, oak
  30, beech 20.
- **E04**: real CDP clicks on an oak crown and a beech crown open the inspector on "Sessile oak" and "European beech".
- **E05**: mixed-stand picking median 0.1 ms, max 0.7 ms (1920) / 1.1 ms (1280).
  - Mixed stand: 19 draw calls and 145,146 triangles. Revision 1 had 105,430; the broadleaf crowns now carry more geometry.
  - SwiftShader synced-frame median: 154.3 ms (1920) / 111.4 ms (1280).
- **E06**: over **12** year advances, geometries and textures stay constant whenever the scene's object kinds are unchanged
  (10/10 same-content pairs; textures 2 throughout).
- **E07**:
  - Crop Tree MA-A-0046 with both halos, plus **5** felled competitors as cut stumps.
  - 21 snags, 9 fallen logs and 143 deadwood branches; nearest deadwood 3.2 m.
- **E08**: Scots pine 410, Downy birch 230 and Common alder 188 render via their fallback builders with zero WebGL errors.
- **E09 / Z01** at both viewports: `gl.getError()` = 0, with zero 404/5xx, external, CSP or console errors.
- **A16**: `memory.geometries` was `[20, 20, 20]` across 2D↔2.5D switches, at both viewports.
- **Large stand (D01, 0.64 ha, 1,344 trees, 538 visible, all Sitka)**:
  - 11 draw calls and 255,760 triangles (unchanged; this stand has no broadleaves);
  - render-submit median 0.1–0.2 ms;
  - pick median 0.3 ms (max 1.2 ms);
  - software SwiftShader synced-frame median 184.6 ms (1920) / 134 ms (1280). The first-frame maxima of 4.3 s / 3.1 s
    include shader compilation.
- **Screenshot framing evidence** (SHOTINFO lines in `view25d-slice-edge.log`, also in `telemetry-1920x1080.json`):
  - **Sitka close-up**: target MA-A-0005, azimuth 292°, polar 42°, zoom 6. Of the 40 central-grid raycast hits, 30 are
    Sitka and 1 is oak. Across the whole frame: 27 Sitka, 2 oak, 0 beech.
  - **Oak/beech close-up**: oak MA-B-0021 + beech MA-B-0026, azimuth 22°, polar 42°, zoom 4.6. Central hits: 15 oak,
    19 beech, 5 Sitka.
  - **Deadwood shot**: log DW0023, snag MA-A-0048, 5 stumps; azimuth 262°, polar **40°** (inside the 35–45° band), zoom
    3.93. Raycast visibility:
    - log: 5/5 points;
    - stumps: 5/5;
    - ground ring: 6/6 points;
    - canopy-top halo: in frame, ndcY 0.731 (revision 1: 1.192, clipped);
    - snag: 2/3 points.
- **Fence check**: PASS. Only the 6 permitted paths changed.

### Evidence files (`/home/jer/Development/CCF-Multi-2D-View25D-Assets-Evidence-20261202/`, final run)

| File | Bytes | What it shows (inspected at full size) |
|---|---|---|
| `mixed-sitka-oak-beech-overview-1920x1080.png` | 432,546 | Whole two-rack mixed stand; Sitka spires, olive lobed oaks and bright layered beech all readable |
| `sitka-spruce-closeup-1920x1080.png` | 752,443 | A Sitka group seen from the west edge, filling the frame; one oak behind |
| `oak-and-beech-closeup-1920x1080.png` | 902,968 | Two beech domes beside lobed oaks on forked limbs; shapes clearly different |
| `stumps-deadwood-and-crop-ring-1920x1080.png` | 948,729 | Fallen log with stubs, bare-branch snag, 5 pale-topped stumps, gold ground ring, collar and unclipped canopy halo |
| `view25d-slice-edge.log` | 18,541 | |
| `run-view25d-slice-edge.stdout.txt` | 14,125 | |
| `telemetry-1920x1080.json` | 23,691 | |
| `telemetry-1280x720.json` | 21,447 | |
| `dotnet-build.txt` | 32 | |
| `module-graph.txt` / `module-graph.json` | 111 / 4,681 | |
| `crown-flat-smooth-triangles.txt` | 255 | F-01 flat/smooth triangle counts per crown variant |

Also in the folder:

- `repair-run1/` and `repair-run2/`: logs and telemetry from the two earlier full runs.
- `repair-dev/`: development iterations; not evidence for any claim.
- `reviewer-rerun/`, `independent-rerun/` and `orchestration/`: created by other roles.

## SPEC CONFORMANCE (SPEC REQUIRED only)

- Not applicable: this is an owner-approved visual asset packet with no new spec. Hardware-GPU performance is **not
  verified** (see limitations).

## REMAINING VERIFICATION GATES

- Independent re-review (G2) of the repair and the four screenshots.
- Integration into `integration/2d-sim` (G4). Not done here: no merge, rebase or PR.
- A hardware-GPU frame-rate profile for the 30+ FPS target.
- Intentionally not run, per the packet: `build/2d-gate/selftest.sh`, Unity, Core/Save suites and `ui-smoke-multiarea.sh`.

## KNOWN LIMITATIONS

- **Performance is verified only on software WebGL (SwiftShader).** The hardware-GPU 30+ FPS target was not measured.
- **Fallen log at 1:1:** the logs are realistically 25–42 cm thick and 9–12 m long.
  - To keep the 21 m crop tree's canopy-top halo and its ground ring in one 1920×1080 frame, the deadwood shot is at zoom
    ~3.9.
  - At that zoom the log is about 10 px wide. It reads as a log lying on the ground; its three branch stubs and end grain are
    small but visible at full size and clear in a 2–3× crop.
- **Dense canopy:** at 35–45° a dense, closed canopy hides interior ground. This is why the deadwood shot uses a log near
  the stand edge after 12 simulated years and a 5-tree crown thinning.
  - The framing search may use steeper 28–16° polars when no 35–45° view works. Steeper polars are penalised and were not
    needed: the final shot is at 40°.
- **Beech silhouettes:** the beech crown fills the authoritative tall, narrow envelope (crown depth ≈ 2.5–3.5 × radius in this
  stand), so beech reads as a tall layered dome rather than a wide open-grown dome. Making it wider would break envelope
  fidelity.
- Silhouettes are stylised, not botanical models. Variation is display-only. Unknown species use the Sitka silhouette.
- **Framing hook side effect:** after `frameWorldPoint` aims above the ground, the next user orbit/pan snaps the target back
  to the ground (a one-time view shift). This affects only the test/screenshot hook; normal UI never calls it.
- The 1280×720 drive also runs Phase E but saves no screenshots.

## UNRELATED WORK PRESERVED

- `/home/jer/Development/CCF-HP` (main) and the review worktree were not modified. All edits were confined to
  `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Assets-D091-20261202`.

## DECISIONS NEEDED

- None for this lane.

## WORKER ASSESSMENT

- Ready for re-review: **Yes** (hardware-GPU FPS still unverified).

## RECOMMENDED NEXT STEP

- A fresh independent reviewer re-checks F-01..F-04 against this commit and the four PNGs, ideally with one hardware-GPU
  frame-time sample. The branch then goes to the single integrator for `integration/2d-sim`.
