# Retire the flat stand map

- Branch [feat/multi-2d-retire-flat-2d-v1](https://github.com/jermur788/CCF/tree/feat/multi-2d-retire-flat-2d-v1)
- Pinned base `a973357b94fc3555c6d4e480234af6e4ca68022d`
- Verified implementation HEAD `392a680a041e6fc755f89b330d66bb8b522a029d`
- The original handoff was committed at `0cbecf9e712054cecf9687582e48b663792ccbd8`. From the repository root, `git log -1 --format=%H -- Docs/Handoffs/MultiRack-Simulation-20261210/retire-flat-2d/BUILD-HANDOFF.md` resolves its SHA. The final T3 report records that full SHA.
- Implementation by GPT-6.2 Sol (Codex).

The page mounts the angled stand with the first woodland frame. The existing camera owns pan, zoom and overhead snap. Tree selection, Crop Tree quick marks, lenses, minimap and in-stand inspection use the same stand. If WebGL2 cannot initialise or is lost, the page displays the requirement and a reload hint inside the viewport. The offline mount regression exercises both failures through the actual page and adapter code with a WebGL stand-in. It verifies cleanup, the notice, disabled camera controls, and focus handoff on context loss.

The interrupted implementation left one untracked file, `src/Ui/multi/map/map-key.js` (539 lines, 31,062 bytes). I continued from that file, keeping its legend, overlay swatches, icon loader and captions. I connected it to the shared symbol sheet and the page's full render. The page now requests one legend crown sprite per species. The two variants previously used only for flat map crowns and the remaining artwork files stay in the repository.

origin/integration/2d-sim a973357b and origin/main bdeb6a32 were not modified.

## Files

Paths below are relative to `Tools/MultiRackSitkaP1Lab` except for this handoff. The table lists every changed or removed test file.

### Removed runtime file

- `src/Ui/multi/map/renderer-svg.js`

### Added and updated runtime files

- `src/Ui/MultiRoutes.cs`
- `src/Ui/SitkaP1.Ui.csproj`
- `src/Ui/multi/candidate-cycling.js`
- `src/Ui/multi/main.js`
- `src/Ui/multi/map/contract.js`
- `src/Ui/multi/map/map-key.js`
- `src/Ui/multi/map/view25d/adapter.js`
- `src/Ui/multi/map/view25d/competitor-badges.js`
- `src/Ui/multi/map/view25d/geometry.js`
- `src/Ui/multi/map/view25d/turntable.js`
- `src/Ui/multi/multi.css`
- `src/Ui/multi/multi.html`
- `src/Ui/multi/store.js`
- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js`

### Tests

Counts are source-level assertion and check call sites before and after the change unless a runtime count is given in the verification section. Loops may execute one source site many times. Shell runners and telemetry helpers can have no check sites of their own. The 119 management-graphics runtime checks come from its Node unit suite, separate from the CDP drivers.

| File | Change | Before | After |
| --- | --- | ---: | ---: |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | Updated | 249 | 246 |
| `tests/crown-ui/drive-crown-ui.mjs` | Updated | 69 | 37 |
| `tests/crown-ui/run-crown-ui-edge.sh` | Updated | 0 | 0 |
| `tests/custom-woodland-ui/compact-frame.test.mjs` | Updated | 95 | 95 |
| `tests/encyclopedia/encyclopedia.test.mjs` | Updated | 124 | 124 |
| `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` | Updated | 11 | 11 |
| `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` | Updated | 24 | 24 |
| `tests/map-ring-polish/drive-crop-ring.mjs` | Retired | 6 | 0 |
| `tests/map-ring-polish/run-crop-ring.sh` | Retired | 0 | 0 |
| `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | Updated | 56 | 50 |
| `tests/shared/intro-opening.mjs` | Updated | 0 | 0 |
| `tests/shared/start-menu.mjs` | Updated | 0 | 0 |
| `tests/theme/theme.test.mjs` | Updated | 120 | 111 |
| `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` | Updated | 103 | 102 |
| `tests/tutorial-planting/chapter2.test.mjs` | Updated | 346 | 346 |
| `tests/ui-smoke-multiarea.sh` | Updated | 190 | 185 |
| `tests/view25d-assets/drive-view25d-assets.mjs` | Updated | 18 | 16 |
| `tests/view25d-assets/perf-view25d-assets.mjs` | Updated | 0 | 0 |
| `tests/view25d-assets/test-asset-log-orientation.mjs` | Updated | 12 | 11 |
| `tests/view25d-hedgerows/capture-hedgerows.mjs` | Updated | 0 | 0 |
| `tests/view25d-management-graphics/drive-mg.mjs` | Updated | 48 | 46 |
| `tests/view25d-management-graphics/drive-selection.mjs` | Updated | 27 | 27 |
| `tests/view25d-management-graphics/drive-ui-controls.mjs` | Updated | 41 | 40 |
| `tests/view25d-management-graphics/mg-cdp.mjs` | Updated | 0 | 0 |
| `tests/view25d-management-graphics/perf-mg.mjs` | Updated | 0 | 0 |
| `tests/view25d-management-graphics/real-input-xdotool.mjs` | Updated | 13 | 13 |
| `tests/view25d-management-graphics/test-mg-units.mjs` | Updated | 109 | 109 |
| `tests/view25d-slice/capture-hedgerow-foundation.mjs` | Updated | 0 | 0 |
| `tests/view25d-slice/drive-view25d-slice.mjs` | Updated | 65 | 61 |
| `tests/view25d-slice/test-instand-inspection.mjs` | Updated | 85 | 90 |
| `tests/view25d-slice/test-intro-opening-helper.mjs` | Updated | 10 | 10 |
| `tests/view25d-slice/test-log-orientation.mjs` | Updated | 22 | 19 |
| `tests/view25d-slice/test-scots-pine-driver-guard.mjs` | Updated | 20 | 18 |
| `tests/view25d-slice/test-tree-readiness-no-flash.mjs` | Updated | 16 | 16 |

The map-ring suite was flat-only. The main stand driver dropped the fresh-flat-load and cross-renderer orientation, state and disposal comparisons. The asset and management drivers dropped their flat load and switch-round-trip checks. The two hedgerow capture drivers dropped only the remount telemetry. Pine still checks readiness and resource counts through four-azimuth camera orbits. Both log-orientation suites retain the scene-coordinate direction checks. Smoke retains page intent and server workflows and drops its retired renderer, SVG DOM and delayed SVG hit-test assertions. Shared art, rack and minimap checks remain in the crown driver after retirement of the SVG sprite and rank/status layout checks.

## Verification

Run in WSL Ubuntu with native Linux Node v26.13.1 and .NET 8.0.134 at `/home/jer/.dotnet/dotnet`.

| Command or suite | Observed result |
| --- | --- |
| `DOTNET_ROOT=/home/jer/.dotnet /home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Passed. 0 warnings, 0 errors. |
| `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | Passed. 41 modules, all reachable, acyclic, one module script. Baseline 41. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | U01–U26 passed. 26 passed, 0 failed. U02 includes 8 finite bearings, 5 non-finite defaults and the slope normal. U07 has 9 assertions, U12 has 9, U23 has 15, U24 has 48 and U25 has 84. |
| `tests/crop-turntable/turntable.test.mjs` | 47 passed. |
| `tests/intro-three-page/check-intro-contract.mjs` | 142 passed, 0 failed. |
| `tests/theme/theme.test.mjs` | 26 passed. Base 27. The retired group covered the SVG spacing-ring CSS. |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | 73 passed, 0 failed. |
| `tests/custom-woodland-ui/compact-frame.test.mjs` | 251 passed, 0 failed, 1 skipped. 1,704 corruption cases, 17 named cases, 42 Cycle 5 residual cases. The base produced 10 passed, 241 failed, 1 skipped due to the stale expected “lane data” diagnostic. The test now checks the current “rack data” copy and still asserts the refusal and state preservation. |
| Tutorials and encyclopedia | The original run reported 48 tutorial-planting checks, 29 encyclopedia checks, and Chapter 1–2 static contracts 2.1–2.6 passed. The review repair below raises the tutorial-planting tally to 52. |
| Hedgerow Node suites | Deblob 44 passed, hawthorn/oak/beech 34 passed. |
| JavaScript and shell syntax | 40 changed JavaScript files, 2 retained shell runners and the embedded multi-area page witness parsed. |
| `git diff --check` | Clean. |
| `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. |

The symbol loading and notice changes affect display and input. The compact-frame diagnostic expectation is a test-only adjustment. No Unity, ecology or save-data changes were made.

### Grep audit

From `Tools/MultiRackSitkaP1Lab`:

```sh
git grep -nE 'renderer-svg\.js|view-mode-(2d|25d)|view-switch|data-view-mode|activeViewMode|switchViewMode|updateViewSwitchButtons|stand25dDefaultTried|viewSwitchBusy|state\.(zoom|centre|legendHidden)|\bZOOMS\b' -- src/Ui/multi tests
git grep -nEi '2D Map|flat 2D|2D[[:space:]]*(<->|->|/|vs[.]?)[[:space:]]*2\.5D' -- src/Ui/multi tests ':!**/vendor/**'
```

Both produced empty output and exit 1. The wording audit excludes vendored GLSL, where `sampler2D map` matches the search text.

### Known failures and skips

- `test-asset-geometry.mjs` stops after 18 passes at the existing asset-versus-procedural species expectation.
- `test-asset-log-orientation.mjs` stops after three passes when a species has a null fallen-log model. The same failure occurs on the base.
- `test-mg-units.mjs` records 115 of 119 passing. The same four failures reproduce at the base. They concern the ground block and provenance (`GR-U01`), crown height above H, the quick-mark source contract (`SP-U14`) and the T-key source contract (`UC-U10`).
- The compact-frame capture matrix was skipped because its existing Cycle 4 captures are absent.
- The packet forbade starting servers. The HTTP and DOM witnesses of `ui-smoke-multiarea.sh`, full browser/CDP drivers, performance captures and actual GPU rendering remain unverified. The review repair below updates the retired selectors in drivers changed by this branch. Older drivers outside that set still contain SVG geometry probes.
- The full gate, `build/2d-gate/selftest.sh`, Core.Tests, Phase1Save.Tests, Unity and full management-graphics CDP suites were skipped as directed. The production dashboard was outside the packet's write fence.

## Blocking review repair

The repair starts from `0cbecf9e712054cecf9687582e48b663792ccbd8`. All code changes in this repair are in the test drivers and assertions.

- **REV-B1** restores the Chapter 1 observation copy and single-title checks, the left-drag pan / right-drag orbit / wheel zoom checks, and the complete Overlays spotlight contract in `chapter2.test.mjs`. Observation now checks the current zoom and pan copy, including the W, N, S and E pad instruction for both racks. The spotlight assertions cover the crop and wave1 targets, the class and inline paint on Overlays, and shared cleanup before repaint and on Escape.
- **REV-B2a** uses real `CANVAS` interpolation in `mg-cdp.mjs` so woodland readiness sends a valid expression to CDP.
- **REV-B2b** uses real `DIAG` interpolation in the MG12-06 disabled-WebGL2 probe.
- **REV-B2c** checks `st.standMounted` when polling for the New Woodland dialog to close and the first stand to be drawn.
- **REV-B2d** measures elapsed time from fixture navigation to the first observed canvas and to asset readiness. The asset performance driver reports both values in its log and JSON. Remount-cycle telemetry was retired with the renderer switch.
- **REV-B2e** retargets UC-04 to the Habitat ring for the selected rack and tree in the stand diagnostics and keeps the engine, chip and pruning checks. UC-08a's SVG colors and pointer-event checks were retired. Its pressed-state check now runs with UC-08b's stand colors and candidate IDs. UC-08c continues to check picking through a halo.
- The sweep also restored the crown driver's clone helper for the one-rack fixture and removed the slice driver's leftover reference to retired remount memory telemetry. The fullscreen and Chapter 1 browser drivers now use the stand's projected pick points, hover tag, ruler, spacing ring or stump diagnostics where they used retired SVG probes.

Chapter 2 has **346 call sites at the base, 323 at the reviewed head, and 346 after repair**. Acorn counted 312 `assert.*` and 34 `ok` calls at base and after repair, and 293 and 30 at the reviewed head. The older 344/321 table counts each omitted two call sites. References to the three spotlight functions occur on eight lines at base and after repair, and on zero at the reviewed head. The suite's printed tally rises from 48 to 52 passing checks. The fullscreen count was also corrected to 11 calls on both revisions. In Chapter 1, both rack ruler checks now call the same assertion, and on UC-08 the pressed-state assertion moved into an existing check.

### Repair verification

WSL login shell with native Linux Node v22.22.1 and .NET 8.0.134 at `/home/jer/.dotnet/dotnet`. Release build artifacts were directed to an external temporary directory.

| Gate | Observed result |
| --- | --- |
| Release build | Pass, 0 warnings and 0 errors. |
| Module graph | Pass, 41 modules, all reachable and acyclic, one module script. |
| Slice runner with `SKIP_DRIVE=1` | U01–U26 passed. |
| Turntable, intro, theme, candidate cycling | 47, 142, 26 and 73 passed, respectively. |
| Compact frame | 251 passed, 0 failed, 1 skipped for absent Cycle 4 captures. |
| Tutorial planting, encyclopedia, Chapter 1–2 static contracts | 52 passed, 29 passed and contracts 2.1–2.6 passed, respectively. |
| Hedgerow deblob and hawthorn/oak/beech | 44 and 34 passed, respectively. |
| Syntax | 40 changed JavaScript files, 2 retained shell runners and both embedded JavaScript blocks in the multi-area runner parsed. |
| Paste integrity | Parsed 606 reconstructed browser expressions with Acorn, using actual source constants and representative fixture values. Checked cooked template segments across 18 driver and helper files, including the adjacent source guard. All 1,035 templates had zero surviving literal interpolation placeholders. A fake CDP target also evaluated the actual `waitWoodlandReady` payload. |
| Driver sweep | Compared identifier references with the base for all 30 edited JavaScript test files. No further identifiers lost their declarations. The project-wide escaped-interpolation grep, the removed-SVG selector grep in edited files and both dead-reference greps above all returned empty. |
| Whitespace and protected reference | `git diff --check` passed. `.p0ref/SitkaLab.Core.dll` retained SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

The two known asset failures reproduced. The same four management-graphics unit assertions failed, with 115 of 119 passing. Live CDP behavior, WebGL drawing and performance timings remain unverified. The full gate and other skips recorded above still apply.
