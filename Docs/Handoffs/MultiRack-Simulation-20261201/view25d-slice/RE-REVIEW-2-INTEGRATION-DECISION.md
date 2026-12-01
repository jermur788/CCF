# RE-REVIEW 2 / INTEGRATION DECISION — R-4 handedness repair (Angled 2.5D Stand View)

This is a final, narrow, independent re-review with fresh context. The reviewer did not write this code or either earlier
review. Every result below comes from the reviewer's own run or file read at the exact reviewed HEAD. The builder's tests
and the earlier reviews were not taken on trust. There was no merge, no feature-branch commit, no force-push and no
source edit. This file is the only file written to the repository.

```text
INTEGRATION DECISION
Status: APPROVED (G2 acceptance of the R-4 repair; not integrated)
Gate: G2 ACCEPTANCE
  - G2: PASS. The mirror is gone (independent real-Edge and math evidence, reasons 2-5). No regression in the slice
        behaviours (reason 6). The trunk gate default tier G0-G7 PASS and ui-smoke-multiarea 377/0 at HEAD.
  - G3: no gate or measurement-integrity issue found. The R-4 delta touches no gate code. The new A03b driver check is
        honest (it fails on the old mapping by construction: the old build put north down-screen) but covers only
        the default camera; the reviewer covered orbit poses separately (reason 4).
Reviewed branch: feat/multi-2d-threejs-25d-slice-v1
Reviewed HEAD: dc69ea8c4707c6908ac111f672fc58f88451ee06 (R-4 delta df546f4e..dc69ea8c, 7 files)
Base: 468079ddfcac2b69c1db000d5dcf739bfdf11fae (unchanged; no rebase; origin/integration/2d-sim 91ea2a66 NOT merged in)
Context commit: cbf3a6185754a33f4a75b96f8fe775d0041b72a1
Supersedes: 871b3440 (RE-REVIEW-INTEGRATION-DECISION.md) and d3c1a826 (REVIEW-INTEGRATION-DECISION.md); both kept
SPEC (SPEC REQUIRED):
- ID / status: SPEC-multi-2d-functional-25d-v1-V1. spec.md, plan.md, tasks.md and checklists/requirements.md all say
  VERIFYING (none says VERIFIED). Consistent and truthful.
- Conformance: PASS for FR-1..FR-10 as far as this delta affects them.
  FR-6 PASS (orthographic, polar 40 deg, orbit/pan/zoom/rack focus; default framing is now north-up, east-right).
  FR-7 PASS (amended wording xM->+X, zM->-Z, elevation->+Y is implemented in every scene write and inverse).
  FR-8 PASS (log yaw = 90 - B; tip/butt and 8 bearings + non-finite east default match renderer-svg.js).
  FR-1..FR-5, FR-9, FR-10: re-run, still PASS (reason 6). Earlier-verified items not re-run are listed under NOT TESTED.
Reasons:
1. Scope PASS. git diff --name-only df546f4e..dc69ea8c is exactly the 7 allowed files: view25d/adapter.js,
   view25d/geometry.js, tests/view25d-slice/drive-view25d-slice.mjs, tests/view25d-slice/test-log-orientation.mjs,
   specs/multi-2d-functional-25d-v1/{checklists/requirements.md, plan.md, spec.md}. git diff --summary is empty
   (no mode changes, no adds or deletes). 0 CR bytes in adapter.js and geometry.js. Base..HEAD touches no renderer-svg.js,
   Assets/, Packages/, ProjectSettings/, src/Core/, wwwroot or package file. The only build file in base..HEAD is
   SitkaP1.Ui.csproj, the feature's embedded-resource list, which is not part of this delta.
2. Mapping read in full. geometry.js:72-78 has sceneZFromWorldZ(zM) = -zM and worldZFromSceneZ(sZ) = -sZ (0 kept as +0).
   Every scene position now uses -zM: ground triangles with winding recomputed on scene Z (crossY on sz), borders, grid
   lines, trunks, crowns, snags, stumps, all rings and collars, logs, saplings and draft rings. Area bounds swap min/max
   correctly (aMinZ = -eMaxZ). The fallback is [-40, 0]. The sloped normal is (-bx, 1, +bz) for Y = c + bx*X - bz*Z.
   The adapter inverts it in exactly three places: the ground hit (adapter.js:293), sampleTargetGroundY (:121-133)
   and projectWorldToClient (:654). Pan is dz = +south*step, so "north" (south = -1) moves the target toward -Z, which
   is north. The camera target is the scene-bounds centre and the default spherical pose (polar 40, azimuth 22) is
   unchanged, so the camera now stands on the south side looking north.
3. Mirror GONE, whole stand, real Edge. One live session per viewport on a reviewer-built stand, deliberately not the
   builder's fixture: 0.24 ha, 3 racks (2 shown), 70/30 Sitka/oak, seed 77001, 192 living trees. Fitted on all 192
   tree IDs, the 2D-screen -> 2.5D-screen affine map has det = +0.3846 (1920x1080) and +0.3850 (1280x720).
   Positive det means the same handedness, i.e. no reflection. The rotation is 22.0 deg and the rms is 0.73 / 0.42 px.
   The world -> 2D map det is -154.9 / -50.7 and world -> 2.5D det is -59.6 / -19.5; both signs are north-up/east-right
   in y-down screen space. Before the repair (871b3440) the same comparison was mirrored. Orderings for the same IDs
   are in table A; they match the 2D map at both viewports.
4. Handedness at every orbit pose (math, vendored three, adapter limits polar 0.08..0.44*PI rad, azimuth sweep at 15 deg
   steps, 120 poses): min cross(E_screen, N_screen) = +0.0312, so the view is never mirrored. Control: the old zM->+Z
   mapping gives cross = -0.12767 at the default pose. At the default pose north points 19.4 deg clockwise of straight
   up on screen.
5. "N up" cue now truthful at the default camera. p.north is visible in 2.5D, static, text "N", transform none, at
   (1475,399) / (903,307). With north 19-22 deg off vertical and east to the right, it now agrees with the drawing; at
   871b3440 north was drawn down-screen under it. Real clicks on hit-tested rendered crowns of the N/S/E/W extreme trees
   select exactly those IDs in the inspector: 4/4 at 1920x1080 and 3/3 at 1280x720 (the south crown was fully occluded
   on the refocused camera, so that click was skipped, not failed). Clicked crown points: N above S, E right of W.
6. Round-trip, pan and regression. Ground pick -> (xM, zM) -> projectWorldToClient: flat max 2.27e-13 px over 52 grid
   points and 1.27e-13 px over 60. Slope (CCF_TEST_SYNTHETIC_SLOPE=slopeX=0.15,slopeZ=0.05,base=10): 2.54e-13 px over
   49 and 1.61e-13 px over 43. Screen-up was north for 240/240 and 294/294 vertically adjacent pick pairs, and
   screen-right was east for 86/86 and 118/118. Picked elevation gradient dEl/dxM = 0.1500 and dEl/dzM = 0.0500, which
   is exactly the Core formula (GroundElevation.cs:47), so the slope sign survives the -Z flip. u/v of every ground
   pick equals the 2D frame (u = xM - minX, v = minZ + side - zM). Pan, by real clicks on the compass buttons:
   North moves the target +21.73 m north (content moves 97.8 px down-screen), South is the exact opposite, East moves
   +21.73 m east (content 127.7 px left) and West is opposite; at 1280x720 the same with 15.62 m. The full slice driver
   gave 50 passed, 0 failed (table B). An unsent Fell draft and the selection survive 2D -> 2.5D -> 2D (reviewer
   probe H09, both viewports). There were zero console, CSP, 404, 5xx or exception events in the reviewer probe and Z01.
7. Fallen-log yaw independently re-derived. Three.js rotateY(psi) maps +X to (cos psi, 0, -sin psi). The unitLog
   narrow end is local +X (measured radius 0.860 vs 1.000 at -X). With psi = 90 - B the tip lands at scene
   (X, Z) = (sin B, -cos B), i.e. world (E, N) = (sin B, cos B), which is compass bearing B. renderer-svg.js:923 applies
   rotate(B - 90) to the east-pointing #ccf-log (rounded tip +u, cut-face ellipse at -u; multi.html:374-380). That maps
   (1, 0) to (sin B, -cos B) in (u east, v south), i.e. (E, N) = (sin B, cos B). They are identical. The reviewer's
   instance-matrix check over 8 bearings + 5 non-finite values (null, undefined, NaN, Infinity, 'x') has max error
   2.22e-16 (table C). The builder's test-log-orientation.mjs also PASSes, including a sloped-normal check.
8. Spec truthfulness PASS. FR-7 (spec.md:70, plan.md:30, checklist) and FR-8 (spec.md:74) now state xM->+X, zM->-Z,
   elevation->+Y and yaw = (90 - B) with tip (sin B, -cos B), which matches the code and the measurements above. The
   only remaining "zM -> +Z" text is FR-7's own warning that that mapping reflects. Checklist evidence numbers
   (377/0 smoke, [15,15,15], err 0.000 m, 8+5 bearings, A03b) all match the reviewer's runs.
9. Refs PASS. At fetch and again before pushing: origin/feat = dc69ea8c, origin/main = bdeb6a32 (untouched),
   merge-base(feat, 468079dd) = 468079dd, origin/integration/2d-sim 91ea2a66 is not an ancestor of dc69ea8c.
Required fixes: none blocking for G2.
Remaining gates before any merge (owned by the integrator/coordinator; not run in this pass):
- build/2d-gate.sh --browser (Stage B). Known red at base on the pre-existing DERIVED -> "Calculated comparison" label
  drift (871b3440 reason 5); resolve or formally waive it.
- build/2d-gate/selftest.sh. Gate code (module-graph.mjs) changed at df546f4e; still not run by any reviewer.
Integration target: integration/2d-sim — NOT MERGED
Integrated HEAD: n/a
Post-integration verification: NOT RUN
```

## A. Screen-space orientation values (same tree IDs, same session, real Edge 2D SVG vs 2.5D)

Reviewer probe stand (0.24 ha, 3 racks, 2 shown, seed 77001). 2.5D values are `projectWorldToClient` at each tree's
ground point. "Crown" is the hit-tested upper-crown point that the reviewer then clicked for real.

| Viewport | Role | Tree | xM, zM | 2D clientX, clientY | 2.5D ground clientX, clientY | 2.5D crown click |
|---|---|---|---|---|---|---|
| 1920x1080 | north | MA-B-0096 | 17.757, 39.818 | 727.34, **454.26** | 811.13, **563.13** | (811.1, 499.3) → MA-B-0096 |
| 1920x1080 | south | MA-A-0001 | 9.122, 0.485 | 619.69, **943.12** | 610.59, **787.68** | (630.1, 724.1) → MA-A-0001 |
| 1920x1080 | east | MA-B-0038 | 39.871, 27.598 | **1002.18**, 605.86 | **951.57**, 695.66 | (951.6, 584.4) → MA-B-0038 |
| 1920x1080 | west | MA-B-0066 | 0.535, 33.445 | **512.88**, 533.13 | **649.26**, 559.47 | (657.8, 573.9) → MA-B-0066 |
| 1280x720 | north | MA-B-0096 | 17.757, 39.818 | 449.18, **333.03** | 502.95, **395.40** | (503.0, 358.8) → MA-B-0096 |
| 1280x720 | south | MA-A-0001 | 9.122, 0.485 | 387.62, **612.61** | 388.27, **523.94** | occluded on refocused camera; skipped |
| 1280x720 | east | MA-B-0038 | 39.871, 27.598 | **606.36**, 419.73 | **583.27**, 471.26 | (545.5, 479.3) → MA-B-0038 |
| 1280x720 | west | MA-B-0066 | 0.535, 33.445 | **326.53**, 378.14 | **410.38**, 393.30 | (372.6, 410.7) → MA-B-0066 |

North is above south in both views, and east is right of west in both views, at both viewports.

The builder's driver A03b uses its own fixture (0.16 ha 2-rack Sitka, seed 20261201). The reviewer reproduced it:

| Viewport | 2.5D N (MA-B-0128, z 39.526) y | 2.5D S (MA-A-0001, z 0.405) y | 2.5D E (MA-A-0099, x 39.49) x | 2.5D W (MA-B-0081, x 0.416) x | 2D N / S y | 2D E / W x |
|---|---|---|---|---|---|---|
| 1920x1080 | 616.64 | 830.16 | 908.72 | 646.52 | 457.49 / 944.11 | 997.44 / 511.39 |
| 1280x720 | 426.03 | 548.26 | 558.77 | 408.81 | 334.88 / 613.18 | 603.65 / 325.68 |

## B. Reproduced commands and counts (HEAD dc69ea8c, detached in the review worktree)

Environment: `PATH=/home/jer/.dotnet:$PATH` (SDK 8.0.134), WSL node v26, Windows node with headless Edge over CDP using
SwiftShader (software WebGL2 only). TMPDIR and all evidence were outside the repo. `git status --porcelain` was empty
after every step, and the `.p0ref` sha256 stayed `9a99f781…` throughout.

| # | Check | Result |
|---|---|---|
| 1 | Delta scope / summary / protected paths | PASS (reason 1) |
| 2 | `dotnet build src/Ui/SitkaP1.Ui.csproj --disable-build-servers` | PASS: **0 Warning(s), 0 Error(s)** |
| 3 | `node build/2d-gate/module-graph.mjs` | PASS: **31 modules**, acyclic, all reachable, 1 module script tag |
| 4 | `node tests/view25d-slice/test-log-orientation.mjs` | PASS: 8 finite + 5 non-finite + sloped normal (`normal=(-0.1482, 0.9877, 0.0494)`, log·normal 0) |
| 4b | Reviewer `indep-yaw.mjs` (real buildStandScene instance matrices vs SVG chain) | PASS, max error **2.22e-16** (table C) |
| 5 | Reviewer `probe-handedness.mjs` (real Edge, 1920x1080 + 1280x720, flat + slope servers) | **27 passed, 0 failed** (14 + 13; one occluded click skipped) |
| 5b | Reviewer `orbit-sweep.mjs` (120 orbit poses) | never mirrored; min cross +0.0312 |
| 6 | `bash tests/view25d-slice/run-view25d-slice-edge.sh <ev>/view25d` | PASS: **50 passed, 0 failed** (23 + 23 driver checks incl. A03b, + 4 server Z checks), 70 s |
| 7 | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | PASS: **377 passed, 0 failed** |
| 8 | `bash build/2d-gate.sh --p0ref-dir <pinned seed> <ev>` (default tier) | G0-G7 **PASS** (Core.Tests 375/375, Save 104/104, smoke 377/0, ui-smoke 250 + 4 known T0 #885, cli 23/0, G5 5/5, G6, G7 484 paths); then `GATE B FAIL` because "browser tier is required for this packet", by policy, as at 871b3440 |

Slice driver detail (both viewports): A01 lazy-load `reqs=[]`, 5 self-origin requests on switch. A03 polar 40, calls 8.
A04 orbit without selection. A05 pan, never underground. A06 zoom bounded [0.45, 8]. A07 rack focus MA-B
target [20,0,-30] -> MA-A [20,0,-10] (scene Z now negative = north). A08/A09 3D click MA-A-0001 -> inspector
"Sitka spruce, DBH 26.2 cm, Height 18.2 m". A10 Crop double gold (solidRings 4, collars 2). A11 Pending dashed (2).
A12 Approved solid (dashed 0, solid 6). A13 Execute -> stump (stumps 1, living 255). A14 Advance 1 year (year 1,
living 248, webglErrors 0). A15 back to 2D, identical state (selected MA-A-0001, crops [MA-A-0001]). A16 geometries
[15,15,15]. B01 flat err 0.000 m, roundTrip 0.000 px. B03 slope xzErr/yErr 0.000 m, roundTrip 0.000 px. C01 WebGL2
fallback notice + selection kept. D01 0.64 ha / 1344 trees, 538 visible. Z01 `bad=[], csp=0, console=[]`.

## C. Fallen-log yaw, independent derivation (real instance matrices, log at world (120, 220), length 5.2 m)

| Bearing B | yaw (deg) | scene tip dir (X, Z) | expected (sin B, −cos B) | world tip (E, N) | SVG tip (E, N) | tip world pos | butt world pos |
|---|---|---|---|---|---|---|---|
| 0 | 90 | (0.0000, −1.0000) | (0, −1) | (0, 1) | (0, 1) | (120.00, 222.60) | (120.00, 217.40) |
| 45 | 45 | (0.7071, −0.7071) | same | (0.7071, 0.7071) | same | (121.84, 221.84) | (118.16, 218.16) |
| 90 | 0 | (1.0000, 0.0000) | same | (1, 0) | same | (122.60, 220.00) | (117.40, 220.00) |
| 135 | −45 | (0.7071, 0.7071) | same | (0.7071, −0.7071) | same | (121.84, 218.16) | (118.16, 221.84) |
| 180 | −90 | (0.0000, 1.0000) | same | (0, −1) | same | (120.00, 217.40) | (120.00, 222.60) |
| 225 | −135 | (−0.7071, 0.7071) | same | (−0.7071, −0.7071) | same | (118.16, 218.16) | (121.84, 221.84) |
| 270 | −180 | (−1.0000, 0.0000) | same | (−1, 0) | same | (117.40, 220.00) | (122.60, 220.00) |
| 315 | −225 | (−0.7071, −0.7071) | same | (−0.7071, 0.7071) | same | (118.16, 221.84) | (121.84, 218.16) |
| null / undefined / NaN / Infinity / 'x' | 0 | (1, 0) | east default | (1, 0) | (1, 0) (no rotate) | (122.60, 220.00) | (117.40, 220.00) |

Max error across all 13 is 2.22e-16. The tip is the narrow (+X local) end and the butt is opposite, in every case.

## NOT TESTED in this pass

- `build/2d-gate.sh --browser` (Stage B) and `build/2d-gate/selftest.sh` (remaining gates above).
- Original-review items untouched by this delta and not re-run: module-graph negative cases (26/26 at 871b3440),
  multi.css byte rules beyond what G2 post-s0-live-serving re-checked, and the Phase 1 browser suites.
- Hardware WebGL: only SwiftShader software WebGL2 was used. Performance numbers are indicative only.
- A real-Edge check at an orbited camera (orbit-pose handedness is shown mathematically with the vendored three and
  the adapter's polar limits, reason 4; the driver's A04 orbit was exercised but not orientation-asserted).
- No Unity, Blender or rendered-player review applies; this is the standalone lab UI.

## Non-blocking observations

1. The "N ↑" mark is static. It is truthful at the default and after Fit (Fit resets the azimuth to 22 deg). After a
   free orbit, north is within 45 deg of up in only 29/120 poses, and beyond about ±90 deg azimuth north is drawn
   down-screen under the mark. The view is never mirrored, only rotated. Suggested follow-up: rotate the mark by the
   camera azimuth in 2.5D, or hide it when off-north.
2. The new A03b driver check asserts only the default camera, on ground-point projections. The earlier review also
   asked for at least one orbited azimuth. Covered here by the reviewer's sweep; a one-line driver addition would make it durable.
3. `Docs/Handoffs/.../view25d-slice/IMPLEMENTATION-HANDOFF.md:23` (not in this delta) still says "`xM -> X`,
   `zM -> Z`". It is a historical handoff for b2aa4930, but an R-4 addendum would stop it misleading readers.
4. `getCameraState().centre` returns `{u: target.x, v: target.z}`. These are scene coordinates, not map u/v (this was
   already true before; with -Z it now carries -zM). Nothing consumes it (renderMapControls ignores centre, and the
   adapter emits no camera-change intent), so it has no effect today.
5. In the reviewer's screenshot after a cross-rack selection, the stand-map subtitle read "Rack 1 focused" while the
   header read "RACK 2 · FOCUSED". It is outside this delta and was not investigated.

## Evidence and provenance

- Evidence (outside the repo): `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/r4-rereview/`.
  It holds `build.log`, `module-graph.{log,json}`, `log-orientation.log`, `indep-yaw.log`, `orbit-sweep.log`,
  `view25d/` (driver log, telemetry JSON, 3 PNG), `probe/` (probe log, `probe-1920x1080.json`, `probe-1280x720.json`,
  `probe-25d-1920x1080.png`), `smoke/`, `gate/`, `gate.out` and `scripts/` (all reviewer scripts). Capability tokens
  are redacted; a grep for 64-hex capability paths found none.
- Provenance: Requested model/effort: not stated in the review brief. Selected/Resolved/Executed: Claude Opus 5.5
  (`claude-opus-5-5`) via Claude Code inside T3 Code; reasoning effort is the session default, which the agent cannot
  observe. Dispatched by T3 thread `5031c575-3b02-4356-acae-62af131f5a8b`; this child's own thread id is not visible to the agent.
