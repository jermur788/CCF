# RE-REVIEW / INTEGRATION DECISION — Angled 2.5D Stand View repair (Three.js First Playable Slice)

This is an independent, narrow re-review with fresh context. The reviewer did not write this code or the first review.
Every result below comes from a run or a file read at the exact reviewed HEAD. Neither report was taken on trust.
There was no merge, no feature-branch commit, no force-push and no source edit. This file is the only file written to the repository.

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 ACCEPTANCE (+ G3 MEASUREMENT INTEGRITY for build/2d-gate/module-graph.mjs)
  - G3: PASS. The module-graph vendor scan now covers side-effect imports. 26/26 reviewer-authored cases behave as expected.
  - G2: FAIL on one NEW finding (R-4, below). All three original blocking findings (RF-1..RF-3) are RESOLVED.
        Trunk gate G0-G7 PASS at HEAD. Every slice behaviour check passes.
        However, the 2.5D view renders the stand as a MIRROR IMAGE of the 2D map and of geography (confirmed in real Edge).
Reviewed branch: feat/multi-2d-threejs-25d-slice-v1
Reviewed HEAD: df546f4ef77fc24d891771fa93527dde34b49d0d (repair delta b2aa4930..df546f4e, 8 files)
Base: 468079ddfcac2b69c1db000d5dcf739bfdf11fae (= origin/integration/2d-sim, unchanged)
Context commit: cbf3a6185754a33f4a75b96f8fe775d0041b72a1
Supersedes: first decision d3c1a826 (REVIEW-INTEGRATION-DECISION.md; recorded, not deleted)
SPEC (SPEC REQUIRED):
- ID / status: SPEC-multi-2d-functional-25d-v1-V1. All four files say VERIFYING (consistent, truthful; none say VERIFIED)
- Conformance: FAIL. FR-8 log orientation is now PASS (R3 adjudication below), and so are FR-1..FR-5, FR-9 and FR-10.
  FR-6/FR-7: the literal FR-7 mapping (xM->X, zM->Z, elevation->Y) is implemented exactly. But in right-handed
  Three.js that mapping mirrors the geographic frame, so the view is a reflection of the stand (R-4). This is a spec
  defect plus an implementation defect. FR-7 must state a non-mirrored handedness.
Reasons:
1. RF-1 RESOLVED. At HEAD multi.css is 100,595 bytes, its last byte is 0x7d ('}'), it has no BOM (starts 2f 2a 20) and
   0 CR bytes (b2aa4930 had 100,596 bytes ending 7d 0a). Trunk gate at HEAD:
   "G2: post-s0-live-serving PASS (multi.css/multi.html BOM/CR/no-trailing-LF ...)"; GATE G0..G7 PASS.
2. RF-2 RESOLVED. module-graph.mjs:211-239 now scans `import 'spec'` in vendor modules as well as from-imports. It also
   rejects non-relative, non-.js, ?, #, \ and : specifiers. Clean tree: "MODULE-GRAPH PASS: 31 modules". Reviewer cases:
   24/24 expected-FAIL cases fail and 2/2 positive controls pass (table B).
3. RF-3 RESOLVED; the implementer is RIGHT. From first principles, the 3D chain yaw = (bearing - 90) deg about +Y on a
   unit log whose narrow end is local +X (CylinderGeometry(0.86, 1.0) + rotateZ(-90deg) sends +Y top -> +X) gives a
   tip direction (E, N) = (sin B, cos B). That is compass bearing B, identical to renderer-svg.js:921-923
   rotate(B - 90) on the east-pointing #ccf-log. The two agree within 1.6e-16 for 0/45/.../315, and the butt/tip
   asymmetry and the non-finite default (east, yaw 0) also match (table C). The first review's suggested formula
   yaw = (90 - B) is WRONG in this frame. Three.js rotateY(a) maps +X to (cos a, 0, -sin a), so (90 - B) sends
   bearing 0 to SOUTH. It is 180 deg wrong at 0/180 and 90 deg wrong at 45/135/225/315; only 90/270 are right.
   The implementer's "90 deg wrong at 45/135/225/315" is true but incomplete. The old FNV ID-hash direction is gone.
4. R4 docs are truthful for every corrected claim. The fixture recipe gives 1,344 trees (2,100 stems/ha x 0.64 ha,
   ForestMakerRecipe.cs:429-437), and the reviewer's own Edge run measured "0.64 ha / 1344-tree (5-rack)
   telemetry: visibleLiving=538" at both viewports. The leak wording, the presentation-fallback list (it matches
   geometry.js values), the getDiagnostics disclosure and the software-WebGL note are all present and accurate.
5. R5 CONFIRMED pre-existing. 2464e2d1 is an ancestor of base 468079dd. That commit changed the time-history.js
   provenance label 'DERIVED' -> 'Calculated comparison' (base time-history.js:13). drive-step2.mjs:648-649 at both base
   and HEAD still requires body.includes('DERIVED'), and this branch touches neither file. The implementer's
   --browser log at df546f4e shows exactly one FAIL, "MA-1 Structure shows M_i=0.00 ... DERIVED, exact disclaimer"
   (step2 28/1; Stage B overall 66/1; save-edge 63/0). Not caused by this branch.
6. NEW R-4 (blocking): the 2.5D view is a mirror image. The mapping X=east, Y=up, Z=north is a left-handed geographic
   triple inside right-handed Three.js. Projecting world +X/+Z through the adapter's camera (polar 40, azimuth 22;
   adapter.js:10-11, 189-191) gives cross(E_screen, N_screen) < 0 at every azimuth tested (22, 0, 180 deg). The
   real-Edge probe on one live session found:
   - 2D map: northmost tree MA-A-171 above southmost MA-A-001 (y 607 vs 922); east tree to the right.
   - 2.5D default view: MA-A-171 BELOW MA-A-001 (y 688 vs 529) while east stays right. That is a reflection.
   - The "N ↑" orientation mark (multi.html:672) stays visible in 2.5D (multi.css:1146 hides only #map/#rank-layer).
     So the screen claims north-up while north is drawn down-screen.
   - The camera stands on the north side (+Z) looking south. The driver's "south-facing front" tree picker
     (drive-view25d-slice.mjs:418-420) actually sorts by DESCENDING zm, i.e. it picks the NORTHMOST trees.
   A player who reads the 2.5D stand next to the 2D map, the minimap or the N mark sees neighbours on the wrong side.
   Fallen-log bearings also read mirrored on screen even though they are correct in world space.
Required fixes / remaining gates:
- RF-4 (blocking G2; FR-6/FR-7): make the 2.5D view non-mirrored. Recommended single change: map geographic north to
  Three.js -Z in one place (Z = -zM for ground, items, logs, markers and bounds), and invert it in hit-test -> world,
  in PAN (north = -Z) and in target clamping. In that frame the log yaw must become (90 - B) deg. Re-derive it and
  change test-log-orientation.mjs to compare projected/world directions rather than formula equality. Then either
  frame the default camera so north is up-screen (agreeing with the N mark), or hide/rotate the N mark in 2.5D.
  Add a driver check that at the default and at least one orbited azimuth, cross(E_screen, N_screen) > 0, the
  northmost tree projects above the southmost in the default view, and Pan north moves the view toward north on
  screen. Amend spec FR-7 to state the handedness explicitly.
- Remaining gates after RF-4: trunk build/2d-gate.sh --browser (Stage B is red on the pre-existing DERIVED drift, see
  reason 5; the coordinator must resolve or formally waive it), build/2d-gate/selftest.sh (gate code changed; not
  run), re-run of the view25d driver, and a delta re-review of RF-4.
Integration target: integration/2d-sim — NOT MERGED
Integrated HEAD: n/a
Post-integration verification: NOT RUN
```

## A. Reproduced commands and results (reviewed HEAD df546f4e, detached in the review worktree)

Environment: `PATH=/home/jer/.dotnet:$PATH` (SDK 8.0.134), WSL node v26, Windows node + headless Edge over CDP with
SwiftShader (software WebGL2). TMPDIR and all evidence lived outside the repo. `git status --porcelain` was empty after every step.

| # | Check | Command (abridged) | Result |
|---|---|---|---|
| 1 | HEAD / base / scope | `git fetch`; `git rev-parse`; `git ls-remote`; `git diff --name-status b2aa4930 df546f4e`; protected-path filter `468079dd..df546f4e` | PASS. feat = df546f4e; integration/2d-sim = 468079dd; origin/main = bdeb6a32 (unchanged). Repair delta = exactly the 8 listed files (handoff, module-graph.mjs, geometry.js, multi.css, new test-log-orientation.mjs, 3 spec files). 0 hits under Assets/, Packages/, ProjectSettings/, src/Core/, src/Ui/wwwroot/, roadmap; no mode changes |
| 2 | R1 bytes | `stat`, `head -c3 \| od`, `tail -c8 \| od`, CR count | PASS. 100,595 B; first bytes `2f 2a 20` (no BOM); last byte `7d`; 0 CR. b2aa4930: 100,596 B ending `7d 0a`; base: 99,192 B ending `20 7d`. multi.html: no trailing LF, 0 CR |
| 3 | Trunk gate (default tier) | `bash build/2d-gate.sh --p0ref-dir <pinned seed> <ev>` | G0 PASS; G1 PASS (pre-seeded 9a99f781...); **G2 PASS** (incl. `post-s0-live-serving PASS`, module-graph PASS 31); G3 PASS (9/9 anchors); G4 PASS; G5 PASS (5/5); G6 PASS; G7 PASS (484 paths). Then `ERROR [B]: browser tier is required for this packet; re-run with --browser` → GATE B FAIL, `VERDICT: FAIL (exit=1)`. The default tier cannot return PASS for this packet by design; G0-G7 are the substantive result |
| 4 | R2 clean tree | `node build/2d-gate/module-graph.mjs` | PASS: 31 modules, acyclic, all reachable, 1 module script tag |
| 5 | R2 negatives | `probes/mg-negatives.mjs` (scratch copies outside the repo; real gate via `--modules/--routes/--csproj/--html`) | **26/26 as expected** (table B) |
| 6 | R3 adjudication | `probes/yaw-probe.mjs` (SVG chain from the real renderer-svg.js text + multi.html symbol; 3D from real buildStandScene instance matrices) | PASS; flat max error 1.57e-16 (table C) |
| 7 | R5 classification | `git merge-base --is-ancestor 2464e2d1 468079dd`; `git grep`; `git show 2464e2d1` | CONFIRMED pre-existing (reason 5) |
| 8 | UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj --disable-build-servers` | PASS: **0 Warning(s), 0 Error(s)** |
| 9 | Log test | `node tests/view25d-slice/test-log-orientation.mjs` | PASS: **8 finite + 5 non-finite = 13/13** |
| 10 | Smoke | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | PASS: **377 passed, 0 failed** |
| 11 | Slice Edge | `bash tests/view25d-slice/run-view25d-slice-edge.sh <ev>` (1920x1080 + 1280x720; flat + `CCF_TEST_SYNTHETIC_SLOPE=slopeX=0.15,slopeZ=0.05,base=10`) | PASS: **48 passed, 0 failed** (22 + 22 driver checks + 4 server Z checks) |
| 12 | Handedness (math) | `probes/handedness-probe.mjs` (vendored three, adapter camera parameters) | cross(E,N) = -0.00128 at az 22/0/180 → **MIRRORED** |
| 13 | Handedness (real Edge) | `probes/mirror-edge-probe.mjs` against a live server from `fixtures/derived` | **mirroredRelativeTo2D = true** (reason 6); screenshot `mirror-probe-25d.png` |

### Reproduced numbers

| Quantity | Implementer claim | Reviewer measurement |
|---|---|---|
| multi.css size / last byte | 100,595 / no LF | 100,595 B / `0x7d`, no BOM, 0 CR |
| Trunk gate G2 post-s0-live-serving | PASS | PASS (G0-G7 PASS) |
| module-graph modules | 31 | 31 |
| Negative cases | 8/8 | 24/24 FAIL as expected + 2/2 positive controls PASS (reviewer-authored) |
| Log orientation vs SVG (8 bearings) | match | max error 1.57e-16 (independent derivation) |
| 0.64 ha stand total / rendered | 1,344 / 538 | 1344 / 538 (D01, both viewports); recipe 2,100/ha x 0.64 ha = 1,344 |
| ui-smoke-multiarea | 377/0 | 377/0 |
| view25d Edge suite | 48/0 | 48/0 |
| Lazy load (fresh 2D) | 0 requests | A01 `reqs=[]` both viewports; 5 self-origin requests on switch (A03) |
| Disposal across switches | [15,15,15] | A16 [15,15,15] both viewports |
| Fallback | clean | C01 notice shown, selection MA-A-001 preserved, both viewports |
| Console / CSP / 404 / WebGL errors | 0 | Z01 `bad=[], csp=0, console=[]`; A14 `webglErrors=0` |
| Toggle preserves selection/draft | yes | A15 `selected=MA-A-0127, crops=["MA-A-0127"]` after 2.5D → 2D |
| Ground pick | exact | B01 err 0.000 m flat; B03 xzErr 0.000 m, yErr 0.000 m sloped |
| D01 render / pick median (1920 / 1280) | 0.2 / 1.2 ms; 0.2 / 0.7 ms | 0.4 / 0.4 ms; 0.2 / 0.3 ms (SwiftShader, timing varies) |

## B. Module-graph cases (reviewer-authored; real gate on scratch copies)

| Case | Expect | Got | Gate message (abridged) |
|---|---|---|---|
| CONTROL clean copy | PASS | PASS | 31 modules |
| N01 vendor `import '../../../store.js'` | FAIL | FAIL | escapes vendor/ (store.js) |
| N02 vendor `import 'https://example.invalid/x.js'` | FAIL | FAIL | forbidden vendor specifier |
| N03 vendor `import 'three'` | FAIL | FAIL | forbidden vendor specifier |
| N04 vendor `import '/multi/store.js'` | FAIL | FAIL | forbidden vendor specifier |
| N05 vendor `import 'data:text/javascript,export default 1'` | FAIL | FAIL | forbidden vendor specifier |
| N06 / N06b vendor import of missing target (side-effect / named) | FAIL | FAIL | target does not exist |
| N07 vendor file with no route (unimported) | FAIL | FAIL | missing allow-listed route |
| N07b vendor file with no route, imported | FAIL | FAIL | missing allow-listed route |
| N08 remove existing route three.core.min.js | FAIL | FAIL | missing allow-listed route |
| N09 / N10 / N11 `?x` / `#x` / backslash | FAIL | FAIL | forbidden vendor specifier |
| N12 `./%2e%2e/%2e%2e/store.js` | FAIL | FAIL | target does not exist (see O-2) |
| N13 minified `import"../../../api.js"` | FAIL | FAIL | escapes vendor/ |
| N14 vendor `export * from '../geometry.js'` | FAIL | FAIL | escapes vendor/ |
| N15 vendor dynamic `import()` | FAIL | FAIL | dynamic import() forbidden in vendor |
| N16 dynamic `import()` in panels/inspector.js | FAIL | FAIL | dynamic import() is forbidden |
| N17 main.js `import('./api.js')` | FAIL | FAIL | not in ALLOWED_LAZY_IMPORTS |
| N18 cycle commands.js ↔ panels/inspector.js | FAIL | FAIL | cycle detected |
| N19 routed+embedded orphan module | FAIL | FAIL | not reachable from main.js |
| N20 second `<script>` / N21 inline script | FAIL | FAIL | exactly 1 script / element mismatch |
| P01 import text only in a `//` comment | PASS | PASS | — |
| P02 import text inside a string literal | PASS | PASS | — |

## C. R3 yaw adjudication — derivation and numbers

**2D chain (renderer-svg.js:914-929, multi.html:374-380).** `#ccf-log` (viewBox -16 -6 32 12) has a rounded end at
local +x (arc to x=14) and a sawn end-grain ellipse at x=-13, so the long axis is +x and the tip is +x. `<use>` centres
the symbol on (u, v). When `Number.isFinite(windBearing)`, `rotate(B - 90, u, v)` applies the SVG matrix
[cos a, -sin a; sin a, cos a] with a = B - 90 in a y-down plane, so +x → (cos a, sin a) in (u, v). With u = east and
v = south (`worldXZFromMap`: zM = minZ + side - v), the tip direction is (E, N) = (cos(B-90), -sin(B-90)) = (sin B, cos B),
i.e. compass bearing B. With no finite bearing there is no transform, so the log points east.

**3D chain (geometry.js:35-37, 195-196, 643, 755-761).** `CylinderGeometry(0.86, 1.0, 1)` has its narrow top at +Y.
`rotateZ(-90deg)` maps (x, y) → (y, -x), so +Y → +X: the narrow tip is +X and the wide butt is -X. The instance quaternion
is slopeQuat · R_y(yaw), and R_y(a)·(1, 0, 0) = (cos a, 0, -sin a). Positions are `pos.set(xM, y, zM)`, so X = east and
Z = north. With yaw = B - 90 the tip is (E, N) = (cos(B-90), -sin(B-90)) = (sin B, cos B). This is the same as 2D.
A non-finite bearing gives yaw 0 → +X = east, matching 2D.

| Bearing | SVG tip (E,N) | 3D tip (E,N) | 3D compass | First review (90-B) compass | abs error 3D vs SVG |
|---|---|---|---|---|---|
| 0 | (0, 1) | (0.000000, 1.000000) | 0.000 | 180 | 8.1e-17 |
| 45 | (0.707107, 0.707107) | (0.707107, 0.707107) | 45.000 | 135 | 1.1e-16 |
| 90 | (1, 0) | (1.000000, 0.000000) | 90.000 | 90 | 0 |
| 135 | (0.707107, -0.707107) | (0.707107, -0.707107) | 135.000 | 45 | 0 |
| 180 | (0, -1) | (0.000000, -1.000000) | 180.000 | 0 | 0 |
| 225 | (-0.707107, -0.707107) | (-0.707107, -0.707107) | 225.000 | 315 | 1.1e-16 |
| 270 | (-1, 0) | (-1.000000, 0.000000) | 270.000 | 270 | 0 |
| 315 | (-0.707107, 0.707107) | (-0.707107, 0.707107) | 315.000 | 225 | 1.6e-16 |
| null / undefined / NaN / ±Infinity | (1, 0) | (1, 0) | 90.000 | n/a | 0 |

Asymmetry: the unit log measures radius 0.860 at +X (narrow tip) and 1.000 at -X (wide butt). This matches the SVG's
rounded tip at +x and sawn butt at -x, so in both views the tip points toward the bearing. `geometry.js` has no
`charCodeAt`/hash code left (`idHashAngleRad` removed in the repair diff).
The yaw is correct in world space. Because of R-4, however, the whole scene, logs included, is shown mirrored on screen.

## D. Non-blocking observations

- O-1 On a sloped rack the slope quaternion tilts the log, so its azimuth deviates slightly from the SVG.
  With a 0.12/0.05 planar slope the deviation is ≤ 0.17 deg (abs error 3e-3). This is expected and negligible.
- O-2 module-graph does not reject `%` in vendor specifiers. `./%2e%2e/...` fails today only because no such file
  exists. Consider adding `%` to the forbidden set.
- O-3 Gate hazard (pre-existing, not this branch). If `build/2d-gate.sh` runs without `--p0ref-dir`, its G1 runs
  `build-p0-core-ref.sh` in place. During this review that overwrote the review worktree's gitignored, pinned `.p0ref/`
  with an unpinned DLL (sha bcbdbf05...) and stopped at G1 with exit 3. The reviewer restored all three files from the
  pinned seed; the sha256 values match the originals (9a99f781..., c0670d30..., 556317ad...). The real gate run used
  `--p0ref-dir`.
- O-4 Handoff gaps. Its VERIFICATION RUN/RESULTS sections do not record the trunk gate run, the Stage B DERIVED
  failure (R5) or test-log-orientation.mjs. Its HEAD field still says implementation commit 78c6228b. Its
  "Exact 1:1 coordinate mapping" wording needs revising with RF-4.
- O-5 The first review's evidence row 14 (old code: bearing 0 → E-W axis) was a correct diagnosis of the old code.
  Only its proposed replacement formula was wrong.
- O-6 All Edge runs used SwiftShader. Timings are software-renderer numbers.

## NOT TESTED

- Trunk gate `--browser` tier at df546f4e by this reviewer. Stage B is classified from source plus the implementer's
  gate log at df546f4e, as the brief permits.
- `build/2d-gate/selftest.sh` (module-graph.mjs changed).
- Windthrow logs in a live storm session (orientation verified by derivation and scene matrices, not by a live event).
- Real-GPU Edge, touch input, keyboard/Shift-drag pan, save/load while in 2.5D. Unity: not applicable (no Unity paths touched).

## Evidence (outside the repository)

Root: `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/rereview/`
- `01-scope.log`, `02-detach-css.log`, `03-trunk-gate.log` + `gate-default2/` (the real gate run), `gate-default/` (the
  aborted run without `--p0ref-dir`, O-3), `03a-p0ref-restore.log`
- `04-yaw-probe.log`, `05-module-graph.log`, `06-r5-stageb-drift.log`, `07-slice.log` + `ui-smoke.log` + `edge/`
  (`view25d-slice-edge.log`, telemetry JSON, 3 PNGs), `08-handedness-probe.log`, `09-mirror-edge-probe.log` +
  `mirror-probe-25d.png`
- `probes/` (`yaw-probe.mjs`, `mg-negatives.mjs`, `handedness-probe.mjs`, `mirror-edge-probe.mjs`) and `scripts/` (shell drivers)

## Provenance

- Requested: independent re-review sub-agent, dispatched by T3 coordinator thread `5031c575-3b02-4356-acae-62af131f5a8b`
  (model/effort not specified in the brief)
- Selected / Resolved / Executed: Claude Opus 5.5 (`claude-opus-5-5`) via Claude Code in T3 Code; effort = session setting (not overridden)
- Reviewer thread id: not exposed to this session (child of coordinator `5031c575-3b02-4356-acae-62af131f5a8b`)
- Review date: 2026-12-01
