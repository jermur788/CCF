# Independent review of 2.5D navigation and Regeneration

| Item | Reviewed value |
|---|---|
| Task | `MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207` |
| Candidate | `feat/multi-2d-playtest-25d-nav-regen-v1` at `40c7e5df76ae2e18be143113a8ce995706d99a8d` |
| Base | `132502461a7335a695f4e9de118347adb20bd85b` |
| Review branch | `review/multi-2d-playtest-25d-nav-regen-v1` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

**Changes required for keyboard camera scope.** Browser acceptance remains open. Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless stated otherwise.

## Requirements

| Requirement | Code and test verdict | Observed evidence |
|---|---|---|
| Strategy camera controls | **FAIL** | U24 exercised real OrbitControls with mock DOM and WebGL: left drag pans, short left click selects, right drag changes azimuth around a fixed target, the context menu event is prevented, idle wheel zooms and wheel defaults are suppressed even during a drag. It checked the compass pan contract and bounds, camera-relative glide at two frame rates, typing/modal guards, and passage of a fresh out-of-scope `w` to the page. Ground proposal remains on the existing mode branch at `src/Ui/multi/map/view25d/adapter.js:1325`. The held-key probe reproduced out-of-scope movement and the arrow focus restriction is broader than specified. See B1 and B2. |
| Regeneration light overlay | **PASS** | U22 inspected supplied polygons and RGBA, 0.031 m drape lift, 0.011 m clearance over moisture on the shared fixture cell, transparent draw order 2 after 1, missing/invalid inputs and diagnostics. `src/Ui/multi/main.js:292` passes the existing Light Guide paint and engine geometry, and `:537` includes lens and overlay in the scene revision. A mounted adapter probe rendered off/light/off with the same cell payload at successive revisions and observed light mesh absent/present/absent and cell counts 0/1/0. See `src/Ui/multi/map/view25d/geometry.js:6157` and `src/Ui/multi/map/view25d/adapter.js:535`. |
| No procedural fallback flash during CORE loading | **PASS** | U23 inspected actual meshes and proxies on the same frame through pending, ready and injected decode failure. Pending Sitka/oak/beech had invisible proxies and no visible trunks, crowns or contact shadows. Ready used the supplied asset batches. Failed CORE restored procedural V2 trees. Birch stayed procedural. U05/U06 preserved the Scots pine policy and exercised independent settle order and one rebuild on CORE failure. See `src/Ui/multi/map/view25d/geometry.js:5252`, `:5629`, `:5698` and `src/Ui/multi/map/view25d/adapter.js:1143`. |
| Middle-click fell removed | **PASS** | U24 and the MG quick-mark assertions covered stationary and dragged middle input with no camera or management intent, prevented autoscroll-related defaults, and swallowed the wheel notch while middle is held. Stationary right click dispatched one Crop request for the selected tree. Right drag orbited without dispatching a mark. The adapter's only quick-mark action is Crop. See `src/Ui/multi/map/view25d/adapter.js:28`, `:800`, `:1226` and `:1292`. |
| Browser acceptance across the four requirements | **NOT TESTED** | No browser was run. Camera feel, native input/default behavior and focus, overlay readability over real textures and moisture, live lens switching, and cold 2D → 2.5D switching and forced CORE failure remain unobserved. |

## Blocking findings

- **B1 · Medium · Held keys keep panning outside the map's input scope.** `src/Ui/multi/map/view25d/adapter.js:833` checks mount, modal and typing, while the keydown guard at `:1244` also checks visibility and pointer/focus. `:1215` clears the hover flag without clearing a held pan, and `:1268` consumes its eventual keyup regardless of current scope. An adapter probe started W with body focus and the pointer over the canvas. After pointer leave, and separately after hiding the mounted host, one 40 ms frame moved the target from `[30,0,-30]` to `[29.2,0,-31.98]` and the keyup was consumed. Recheck scope during held movement and clear held state when scope ends.
- **B2 · Medium · Arrow focus exclusion exceeds the packet.** `src/Ui/multi/map/view25d/adapter.js:123` refuses arrow keydown whenever the pointer is over the canvas and any non-neutral element has focus. A regular button is enough, even though no typing or modal guard applies. U24 A08 explicitly expects this exclusion at `tests/view25d-slice/test-camera-controls.mjs:78`. The packet applies the same pointer-or-focus rule to arrows and WASD, including normal control focus left behind by a click. This deviation needs a code fix or an explicit acceptance decision. The separate held-key probe also observed movement after ArrowUp was acquired and focus then moved to a button, which makes the deviation inconsistent across keydown and continued movement.

## Verification gates

The lab commands used Node `v26.14.0`. `$review_dir` below is `/media/jer/Files/CCF/Verification/playtest-25d-nav-regen-20261207/review`. Commands run from the lab root unless marked otherwise.

| Command | Result | Evidence under `$review_dir` |
|---|---|---|
| `git diff --name-only 132502461a7335a695f4e9de118347adb20bd85b..40c7e5df76ae2e18be143113a8ce995706d99a8d` and `git diff --check` over the same range, from repository root | **PASS**, 11 files in the fence. Two implementation files, eight test/runner files and one builder handoff. Clean before writing this review, with only ignored P0/build files. | `fence.log` |
| `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`, from repository root | **PASS**, ignored, `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | `fence.log` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**, 0 warnings, 0 errors | `build.log` |
| `node build/2d-gate/module-graph.mjs` | **PASS**, 39 modules, acyclic, all reachable from main.js, one module script tag | `module-graph.log` |
| `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS**, 23 assertions | `realistic-trees.log` |
| `node tests/view25d-slice/test-scots-pine-assets.mjs` | **PASS**, 32 assertions | `scots-pine-assets.log` |
| `node tests/view25d-slice/test-scots-pine-picking.mjs` | **PASS**, 13 assertions | `scots-pine-picking.log` |
| `node tests/view25d-slice/test-light-overlay.mjs` | **PASS**, 18 assertions | `light-overlay.log` |
| `node tests/view25d-slice/test-tree-readiness-no-flash.mjs` | **PASS**, 15 assertions | `tree-readiness-no-flash.log` |
| `node tests/view25d-slice/test-camera-controls.mjs` | **PASS**, 41 assertions | `camera-controls.log` |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh "$review_dir/unit"` | **FAIL**, 23/24, exit 1. Only U11 `test-workshop-readiness.mjs` failed, on the captured warning described below. | `unit/view25d-slice-linux.log` |
| `NODE_OPTIONS=--disable-warning=MODULE_TYPELESS_PACKAGE_JSON SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh "$review_dir/unit-disable-warning"` | **PASS**, 24/24, exit 0. Diagnostic rerun with one warning filtered. | `unit-disable-warning/view25d-slice-linux.log` |
| `node tests/view25d-management-graphics/test-mg-units.mjs`, candidate and base export | Both exit 1, 116/119, same three failures. All changed assertions passed. | `mg-units.log`, `base-test-mg-units.mjs.log` |
| `node --check tests/view25d-slice/drive-view25d-slice.mjs` | **PASS**, syntax only | `driver-syntax.log` |
| `node --import "$review_dir/probe-camera-scope.mjs" tests/view25d-slice/test-camera-controls.mjs` | Reproduced B1 with a pointer leave and a hidden host. Also observed ongoing ArrowUp after focus changed. | `camera-scope-probe.log` |
| `node --import "$review_dir/probe-light-rebuild.mjs" tests/view25d-slice/test-camera-controls.mjs` | **PASS**, mounted off/light/off probe. | `light-rebuild-probe.log` |

### Workshop readiness discrepancy

U11 captures every `console.error` at `tests/view25d-slice/test-workshop-readiness.mjs:30` and checks the count at `:173`. All 14 preceding assertions passed. The one captured message was Node's `MODULE_TYPELESS_PACKAGE_JSON` warning when importing `geometry.js?case=pending` under `/home/jer/package.json`. The runner launches a fresh Node process for every suite at `tests/view25d-slice/run-view25d-slice-linux.sh:39`. The direct command `node tests/view25d-slice/test-workshop-readiness.mjs` also failed in this review worktree, so suite ordering was unnecessary to reproduce the failure.

The pinned Git base export passed the direct command with 15 assertions outside that package scope. I added a typeless `package.json` containing `{"private":true}` to the disposable export and ran `node --import "$review_dir/probe-captured-warning.mjs" tests/view25d-slice/test-workshop-readiness.mjs` against base and candidate. Both captured the same warning and exited 1. Both passed all 15 assertions with `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/view25d-slice/test-workshop-readiness.mjs`. This is a package-scope warning misclassified as an application console error. It accounts for the builder/coordinator discrepancy without requiring a runner-order effect or a candidate regression. Logs are `workshop-readiness.log`, `workshop-candidate-captured.log`, `base-test-workshop-readiness.mjs.log`, `workshop-base-typeless-package.log`, and the two `workshop-*-disable-warning.log` files.

## Test integrity

- **U05/U06:** Cold V2 expectations were changed from procedural to hidden while retaining non-asset and pine checks. U06 strengthened the cold oracle with visible procedural crown counts and added positive evidence of procedural crowns and exactly one rebuild on CORE failure. The pine-first case preserves the original independent group behavior. [U05](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-readiness.mjs#L121) · [U06](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs#L158)
- **MG-units and A04/A05:** The recorded Chromium/Firefox event replays still test right dispatch, travel boundaries and out-and-back drag. Middle events now must leave the tracker idle without a decision. A04/A05 swap only the input buttons and preserve the original azimuth, selection and pan/height thresholds. Their browser execution remains **NOT TESTED**. [MG-units](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs#L456) · [A04/A05](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs#L1929)
- **U22–U24:** All three are wired at `tests/view25d-slice/run-view25d-slice-linux.sh:70`. U22 checks geometry and materials directly. Its corner oracle checks X and Z membership separately on rectangular fixtures, and its own switch test uses fresh builds and source matching. The mounted review probe adds the actual adapter rebuild path to the evidence. U23 inspects live mesh visibility and IDs, with U06 supplying adapter transition coverage beyond U23's source check. U24 exercises real controls with fake browser infrastructure and meaningful mouse/camera/intent assertions. It checks modal opening mid-glide but misses loss of pointer/visibility scope mid-glide and codifies B2's narrower arrow policy. No weakened legacy oracle found in the changed behavior. The new keyboard coverage misses a required state transition and asserts the disputed focus behavior.

## Notes and deviations

- **Info · Left travel rule accepted.** Furthest travel at `src/Ui/multi/map/view25d/adapter.js:70` preserves an inclusive 5 px click, and a larger out-and-back drag cannot select. The capture wheel listener and bounded surround margin support the interaction and its existing contract. Wheel input during an active pan/orbit has its page default canceled even when OrbitControls skips zoom.
- **Info · Loading presentation.** A loading cue was optional. U06's pine-first case at `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs:188` preserves independent pine readiness. Ready Scots pine can appear as its realistic GLB before CORE settles. I treat the packet's ground-only cold-frame wording as applying to pending asset groups, consistent with the review requirement to preserve the approved pine policy. No generic pine or procedural V2 shows in that pending interval. Independent pine readiness and the rationale for the legacy test updates are accepted. The arrow focus deviation is rejected under the current packet.
- **Info · Base-equal MG failures.** `tests/view25d-management-graphics/test-mg-units.mjs:48` ground-block provenance, `:374` asset crown above H (worst 1.7 m), and `:610` static T-shortcut guard failed identically on base and candidate.
- **Info · Stale integration drivers.** `tests/view25d-management-graphics/drive-selection.mjs:326`, `:370`, `:514` and `tests/view25d-management-graphics/real-input-xdotool.mjs:367` still expect old middle-fell/middle-dolly and right-pan behavior. They sit outside the assigned browser-driver update and were untouched. This is an integration note. Merging this candidate would leave their conflicting assertions in place.
- **Info · Execution limits.** No heavy browser matrices, Edge suites, `selftest.sh`, Core.Tests or Unity. Neither the unit runner nor the probes started a server or used the protected ports.

Stopped before merge. Not merged. Feature branch and `origin/main` untouched. No PR opened.
