# Independent re-review of 2.5D keyboard camera scope

| Item | Reviewed value |
|---|---|
| Task | `MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207` |
| R1 | `40c7e5df76ae2e18be143113a8ce995706d99a8d`. The **NEEDS CHANGES** verdict remains recorded in [the R1 review](INDEPENDENT-REVIEW.md). |
| R2 | `feat/multi-2d-playtest-25d-nav-regen-v1` at `ed49af1ac7e831c422f93d35d6db591598bfb617` |
| Base | `132502461a7335a695f4e9de118347adb20bd85b` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Camera requirement | **PASS** for the bounded repair and specified probe sequence. Browser acceptance remains **NOT TESTED**. |

## B1 and B2

- **B1 resolved at the tested frame boundary.** Keydown and every glide frame call `cameraKeyAllowed(keyScopeContext(...))`. The shared predicate checks connection, layout, host visibility, canvas focus or pointer presence, modal state and typing. B30 proves pointer leave clears held keys immediately on an unfocused canvas and releases keyup to the page. B31 and B32 prove hidden host and empty canvas client rects stop the next frame and release the subsequent keyup. B33 verifies continued movement after pointer leave with canvas focus. See `src/Ui/multi/map/view25d/adapter.js` at lines 114, 819, 847, 1229 and 1260.
- **B2 resolved.** The `neutralFocus` arrow exception is gone. A08 retains the shared exclusions and adds a composition check. A08b exercises the predicate for ArrowUp and W over the canvas with a focused button and checks arrow refusal outside scope, while typing, with a modal and when hidden. B35 exercises ArrowDown capture with a button already focused and event passage after pointer leave. B34 and the R1 probe measure continued ArrowUp movement when focus moves to a button after keydown. See `tests/view25d-slice/test-camera-controls.mjs`.

The original R1 probe emitted the following JSON on R2.

```jsonl
{"scenario":"pointer-leave","consumed":true,"moved":false,"swallowedKeyUp":false,"before":[30,0,-30],"after":[30,0,-30]}
{"scenario":"host-hidden","consumed":true,"moved":false,"swallowedKeyUp":false,"before":[30,0,-30],"after":[30,0,-30]}
{"scenario":"arrow-focused-control","consumed":true,"moved":true,"swallowedKeyUp":true,"before":[30,0,-30],"after":[29.2,0,-31.98]}
```

## Test integrity

A disposable export ran the R2 camera test against only the R1 adapter. The unmodified suite exited 1 at A08b. A second run recorded failures for the selected assertions and continued with their predicates and fixtures intact. It exited 1 with these results.

| Assertions | R1 replay | What the assertions distinguish |
|---|---|---|
| A08b | FAIL | The positive arrow predicate rejects the R1 policy independently of the source-text check for `neutralFocus`. |
| B30–B32 | FAIL | Real adapter event handlers and the queued frame expose held keys, target motion or keyup capture after scope loss. |
| B33 and B34 | PASS | Positive preservation checks. Both measure target displacement and keyup capture in scenarios that already worked on R1. |
| B35 | FAIL | The mounted adapter rejects ArrowDown when the button already has focus in R1. The test observes event ownership. Movement is measured separately by B17, B34 and the probe. |

## R2 gates

Commands ran from `Tools/MultiRackSitkaP1Lab` on Node v26.14.0 and .NET SDK 10.0.114. Logs are under `/media/jer/Files/CCF/Verification/playtest-25d-nav-regen-20261207/review-r2/`.

| Command or check | Result | Log |
|---|---|---|
| `git diff --name-only 40c7e5df..ed49af1a` and `git diff --check 40c7e5df..ed49af1a` from repository root | **PASS**, clean diff check. Only `view25d/adapter.js`, `tests/view25d-slice/test-camera-controls.mjs` and `REPAIR-RESULT.md` changed. | `fence.log` |
| `.p0ref` checksum and ignore rule | **PASS**, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, ignored | `fence.log` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**, 0 warnings, 0 errors | `build.log` |
| `node build/2d-gate/module-graph.mjs` | **PASS**, 39 modules, acyclic, all reachable, one module script tag | `module-graph.log` |
| `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS**, 23 assertions | `realistic-trees.log` |
| `node tests/view25d-slice/test-scots-pine-assets.mjs` | **PASS**, 32 assertions | `scots-pine-assets.log` |
| `node tests/view25d-slice/test-scots-pine-picking.mjs` | **PASS**, 13 assertions | `scots-pine-picking.log` |
| `node tests/view25d-slice/test-light-overlay.mjs` | **PASS**, 18 assertions | `light-overlay.log` |
| `node tests/view25d-slice/test-tree-readiness-no-flash.mjs` | **PASS**, 15 assertions | `tree-readiness-no-flash.log` |
| `node tests/view25d-slice/test-camera-controls.mjs` | **PASS**, 48 assertions | `camera-controls.log` |
| `node --import /media/jer/Files/CCF/Verification/playtest-25d-nav-regen-20261207/review/probe-camera-scope.mjs tests/view25d-slice/test-camera-controls.mjs` | **PASS**, all three packet outcomes | `camera-scope-probe.log` |

The Scots pine picking, light overlay and tree readiness suites emitted the known Node `MODULE_TYPELESS_PACKAGE_JSON` warning and exited 0.

## Regression verdict and residual risks

- **PASS in the scoped gates.** Light overlay geometry, drape and ordering passed U22. Pending CORE visibility, ready assets and procedural recovery after decode failure passed U23. U24 verified stationary and dragged middle input leave camera and management intent unchanged, middle wheel does not zoom, and stationary right click still sends Crop. The repair diff is confined to keyboard scope, its tests and the repair handoff.
- **Keyup timing.** An additional harness probe delivered keyup before the next animation frame. A hidden host still consumed that keyup, with zero target movement. Pointer leave on an unfocused canvas released keyup immediately. The packet probe delivers keyup after the frame. See `keyup-before-frame.log`.
- **Browser acceptance remains NOT TESTED.** Native focus and input feel, Regeneration light readability over scene textures and moisture, live lens switching, and cold 2D → 2.5D switching remain open.
- **Integration note.** The stale `drive-selection.mjs` and `real-input-xdotool.mjs` expectations for old middle/right input remain outside this repair.

Stopped before merge. Not merged; feature branch and origin/main untouched. No PR opened.
