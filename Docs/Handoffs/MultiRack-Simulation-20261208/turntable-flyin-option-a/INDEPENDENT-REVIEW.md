# Independent review of Crop-Tree Turntable Option A

- Reviewer — Codex GPT-6.2 Sol, high reasoning effort, in T3 Code. The reviewer worked in the provisioned WSL Ubuntu review worktree.
- Reviewed candidate branch — `feat/multi-2d-turntable-flyin-option-a-v1` at `9cce1f7498db722d2812d74f2632aed06360f82b`. The review branch `review/multi-2d-turntable-flyin-option-a-v1` started at that exact commit with a clean worktree.
- Base — `503556ee737b166789fbb439a58581877d40197c`, verified as the live `origin/integration/2d-sim` at review start.
- Scope — exact base-to-candidate diff, the prescribed offline checks, and read-only source probes. Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless shown from the repository root.

## Acceptance

| Criterion | Result | Evidence |
| --- | --- | --- |
| A1 | FAIL | The overlay is an absolute-positioned child of `.map-panel` and a sibling of `#map-pane`. The right inspector, Crop Tree card and its competitor list retain their positions. The card covers visible left-side panels at both target widths. See B1. `src/Ui/multi/multi.html:93,97,563,753,805,957,968`, `src/Ui/multi/multi.css:1182,1540,1653,1726`. |
| A2 | FAIL | Flat 2D starts near vertical at the map's orientation. Camera and scene alpha use the same eased value. A 2.5D handoff during the overhead snap can start from the destination tilt, and the distance clamp discards several distinct zoom levels. See B2. Rendered compositing is NOT TESTED. `src/Ui/multi/main.js:263`, `src/Ui/multi/map/view25d/turntable.js:376,409,452,886,1006`. |
| A3 | FAIL | Esc and the Close button converge on one handler. The real module reverses from the current pose, then disposes and calls back once. An early close leaves the incoming header and footer animation active during the reverse. See B3. `src/Ui/multi/main.js:376,392,420`, `src/Ui/multi/multi.css:1587`, `tests/crop-turntable/turntable.test.mjs:767,808`. |
| A4 | PASS | Source and stand-in verify the immediate final pose and immediate close. Missing or throwing `matchMedia` falls back safely, and all new CSS motion rules are inside `prefers-reduced-motion: no-preference`. Browser presentation is NOT TESTED. `src/Ui/multi/map/view25d/turntable.js:391,1121,1144`, `src/Ui/multi/multi.css:1587`, `tests/crop-turntable/turntable.test.mjs:664,860`. |
| A5 | PASS | The exact diff reuses the turntable display model, scene construction and OrbitControls, and leaves the angled stand renderer and all protected paths untouched. See the diff and ref evidence below. |
| A6 | PASS | The existing frame data and competition report still supply tree positions and sizes, ranks and shares. The new math handles camera pose, interpolation and display opacity. The camera inputs are the existing `mapRenderer.getCameraState()`, `getActiveView25dDiagnostics()`, `state.overheadView` and `activeViewMode`. In 2.5D, `mapRenderer` is the active adapter and its camera-state API reports live zoom. `src/Ui/multi/main.js:115,196,263,323`, `src/Ui/multi/map/view25d/adapter.js:192,947,1630`, `src/Ui/multi/map/view25d/turntable.js:103,409,452`. |
| A7 | PASS | The HTML parser counted zero inline style attributes and one script, the existing module entry. Rack wording and turntable list copy are preserved. The diff adds no inline styling code. `src/Ui/multi/multi.html:12,788`, `src/Ui/multi/main.js:240,342`, `src/Ui/multi/map/view25d/turntable.js:269,1028`. |
| A8 | FAIL | The focused tests and source preserve the ghost controls, view modes, keyboard orbit and zoom with browser modifier chords, badge generation, shares, rack caveat, WebGL2 fallback, context-loss path and idempotent release. The Tab loop excludes the new scrolling competitor and legend column. See B4. Style E pixel parity is NOT TESTED. `src/Ui/multi/main.js:237,340,364,392`, `src/Ui/multi/multi.html:781`, `src/Ui/multi/map/view25d/turntable.js:705,806,1036,1053,1068`. |
| A9 | PASS | Release build reported zero warnings and errors. The module graph passed with 41 modules and one module script. All 40 turntable checks passed. The diff check exited 0 with empty output, the DLL hash matched, and all six candidate files are within the packet's allowlist. |

## Findings and required fixes

1. **Blocking B1 — the left panels are obscured.** The desktop overlay starts at the same left inset as `.ov-left` and paints over it at z-index 8 versus 5. The tools rail starts at y=62 or 76 inside the overlay, and the tutorial dock is also under the overlay whenever active. At rest the card has an opaque stage and chrome. Preserve visibility of the tools rail and of the active tutorial dock while keeping the right inspector and selected tree context in place. `src/Ui/multi/multi.html:563,578,753`, `src/Ui/multi/multi.css:1187,1296,1540,1653,1726,1740`.
2. **Blocking B2 — the handoff can discard the current angle and zoom.** The adapter sets `overhead` at the start of its own snap, while diagnostics still report the in-progress polar angle. The turntable treats that flag as the current camera orientation and overrides the measured polar angle. A real-module probe with a measured 25° angle and the flag set returned a 1.15° start. Also, `2.6 / zoom` reaches the 1.25 lower bound at zoom 2.08. Two supported 2D zoom steps of approximately 2.297 and 4 both produced a 50 m start on a 40 m framing. Use the measured 2.5D angle during the snap, and keep the zoom-to-distance mapping responsive across the renderer's supported range. The existing camera APIs suffice. `src/Ui/multi/main.js:263,1387`, `src/Ui/multi/store.js:17`, `src/Ui/multi/map/view25d/adapter.js:23,995,1630`, `src/Ui/multi/map/view25d/turntable.js:376,409`.
3. **Blocking B3 — an early reverse leaves the chrome fading in.** Clicking Close or pressing Esc during the first 450 ms sets `data-closing` without removing the header and footer keyframe animation. That animation keeps supplying an increasing opacity over the normal close rule even as the camera and scene fade reverse. Make the chrome reverse from its current opacity on the first close, including while its opening animation is active. `src/Ui/multi/main.js:374`, `src/Ui/multi/multi.css:1587`, `src/Ui/multi/map/view25d/turntable.js:976,1112`.
4. **Blocking B4 — the scrolling competitor column is outside the keyboard loop.** The new narrow column can overflow when share rows, undrawn-competitor explanations and the rack caveat are present. It has no explicit focus stop, and the loop forces Tab from Close back to the first button even in browsers that add a native Tab stop for a scroll container. When the renderer handles an arrow key, the page also prevents its default scrolling behavior. Include the overflow column in the modal's focus order and ensure keyboard users can scroll its contents while retaining camera shortcuts elsewhere. `src/Ui/multi/multi.html:774,781,793`, `src/Ui/multi/multi.css:1564`, `src/Ui/multi/main.js:397`.
5. **Non-blocking — focus fallback depends on the opener's own hidden flag.** The normal close path restores the inert nodes before focusing the button. If its pane is hidden or the inspector is independently made inert, the button can have `hidden === false` and still reject focus. The map-heading fallback only runs for a missing or directly hidden opener. The normal case and the conditional fallback were inspected in source. Browser focus return is NOT TESTED. `src/Ui/multi/main.js:351`, `src/Ui/multi/multi.html:94,805,957`.
6. **Non-blocking — visual parity at fade 1 remains open.** Materials use their prior base opacities at fade 1, and the renderer clears to the same background colour and alpha 1. The ground and stumps now enter the transparent pass at render order 0 with depth tests and writes. The explicit footprint, silhouette, dot and badge order survives. Opacity 1 alone cannot establish equal pixels with a changed render pass and a narrower viewport. The extra clear alpha and per-material source-over blends also make the visible fade nonlinear even though both come from the same scalar. `src/Ui/multi/map/view25d/turntable.js:84,579,660,724,786,865,881,1022`.

## Layout, interaction and lifecycle evidence

- The fullscreen map panel is the positioned containing block, and all referenced variables are defined. At 1280×720 the card is approximately 884×648 px outer size with a 240 px legend column. Its right edge is x=896, the inspector starts at x=948, and the toggle starts at x=906. At 1920×1080 it is approximately 1432×992 px with a 336 px legend column. The card ends at x=1448, the inspector starts at x=1504, and the toggle starts at x=1462. These are box calculations using the full-bleed layout and standard 16 px root size. The stage and header have space at both sizes. Rendered wrapping, coverage and fit are NOT TESTED. `src/Ui/multi/multi.css:91,1179,1182,1259,1540,1638,1653`.
- The overlay and `#map-pane` have the same direct parent. A click inside the overlay therefore cannot bubble through `#map-pane`. On open the ancestor walk inerts `#map-pane`, `#map-heading`, `#map-subtitle`, the inspector toggle and side, and eligible siblings at body level. The walk skips `#announce`, native dialogs, scripts and nodes that were already inert. Close clears only the recorded nodes, restoring the original flags when no other owner changed one of those same nodes while open. The live announcer remains outside the inert subtree in this markup. `src/Ui/multi/multi.html:90,93,96,97,753,801,805`, `src/Ui/multi/main.js:286,344,351`.
- The JS flight samples one eased progress for camera pose, each material's opacity and the clear alpha. The old map remains under a see-through alpha canvas at fade 0. Its more distant trees are covered as the turntable becomes opaque. The turntable scene starts already centred on the selected tree and approximates the map's orientation and scale using its own perspective camera. `src/Ui/multi/map/view25d/turntable.js:369,452,865,886,1006`.
- Mid-flight close reverses from the current pose, and a second close completes immediately. Context loss during the flight disposes the renderer without requesting loss again. The page-level `pagehide` handler requests an immediate `page-unload` close during either flight. The tracker marks itself disposed before releasing resources in reverse order. The frame loop checks that flag before drawing, cancels the queued frame, removes listeners and removes the canvas. The close callback runs after disposal. The page-lifetime wiring stays installed once across openings. `src/Ui/multi/main.js:418,3283`, `src/Ui/multi/map/view25d/turntable.js:506,806,875,984,1035,1113`.
- The OrbitControls Control-key fix still removes the document capture `keyup` on the original root before OrbitControls disconnects and before the canvas detaches. The original leak reproduction and turntable cleanup tests passed, including repeated cycles and Control held on a reverse close. `src/Ui/multi/map/view25d/turntable.js:799`, `src/Ui/multi/map/view25d/vendor/OrbitControls.js:482,1832`, `tests/crop-turntable/turntable.test.mjs:798`.

## Test strength

The original 30 check bodies are byte-for-byte identical to the base. The 10 additions comprise four pure checks and six that call the real `openTurntable`, building the real Three.js scene and real vendored OrbitControls on a DOM-like stand-in. The renderer, context, clock and frame queue are injected. The live assertions measure the actual module camera pose, intermediate frames, clear alpha, callback count, disposal, queued frames and keyup cleanup. CSS, real GPU output and the page-level `main.js` wiring are outside this harness. `tests/crop-turntable/turntable.test.mjs:565,674,717,767,808,860`.

Three isolated in-memory mutations confirmed that the flight, reverse and reduced-motion assertions reject regressions. The candidate files were read only.

~~~text
force instant fly-in failed after 34 checks: a smooth flight with many in-between frames (0)
force immediate close failed after 36 checks: Expected values to be strictly equal: + actual - expected + 'closed' - 'flying-out'
ignore reduced motion failed after 39 checks: no flight 'in' !== null
~~~

## Reproduced checks

`dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` using the pinned WSL .NET path, exit 0.

~~~text
MSBuild version 17.8.64+8859a167a for .NET
  Determining projects to restore...
  Restored /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Review-20261208/Tools/MultiRackSitkaP1Lab/src/Core/SitkaP1.Core.csproj (in 271 ms).
  Restored /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Review-20261208/Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj (in 277 ms).
  SitkaP1.Core -> /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Review-20261208/Tools/MultiRackSitkaP1Lab/src/Core/bin/Release/net8.0/SitkaP1.Core.dll
  SitkaP1.Ui -> /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Review-20261208/Tools/MultiRackSitkaP1Lab/src/Ui/bin/Release/net8.0/sitkap1-ui.dll

Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:20.88
~~~

`node build/2d-gate/module-graph.mjs`, exit 0.

~~~text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, map/view25d/turntable.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
~~~

`node tests/crop-turntable/turntable.test.mjs`, exit 0.

~~~text
PASS model is built for a living Crop Tree with a matching engine report, and is frozen
PASS competitor ranks follow exactly the engine order (not id or distance order)
PASS an engine entry without a drawable tree is skipped without renumbering the others
PASS shares pass through verbatim; an absent share stays absent (never filled or computed)
PASS an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent
PASS competitor tree records copy the frame values unchanged
PASS neighbours are the living trees within the 9.5 m display radius by xM / zM
PASS the Crop Tree and competitors are never double-counted as neighbours
PASS a tree missing heightM or radiusM produces no 3D record (missing is never zero)
PASS felled trees become stumps with no crown footprint fields; other dead trees are not drawn
PASS no model when the tree is not a Crop Tree, has no matching report, or lacks a recorded size
PASS items from another rack in the frame: neighbours across the rack line count once; the selected rack wins
PASS complete context: three racks all loaded -> contextComplete, 3 of 3, no caveat, neighbours from every rack
PASS single-rack input: only the selected rack loaded -> incomplete, 1 of 3, caveat names the loaded rack
PASS a rack listed in the overview with no items counts as not loaded
PASS the model does not mutate its inputs
PASS ghost opacities are exactly 0.10 / 0.16 / 0.22 and the default is subtle
PASS the two view modes are the named modes, Whole trees by default
PASS camera framing is deterministic; close-up aims lower with a narrower lens; never below the floor
PASS the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op
PASS a resource added after dispose is released at once; a failing release does not stop the others
PASS a failed open (WebGL2 unavailable) releases the canvas it had created and rethrows
PASS a failure while creating the renderer also releases what was created before it
PASS a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown
PASS stand-in reproduces the vendored leak: dispose + detach while Control is held leaves a document keyup listener
PASS turntable controls: no document key listener survives close, Control held or not, over three cycles and after release
PASS keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing
PASS keyboard: Ctrl / Meta / Alt chords are left to the browser (null); plain and Shift keys still map
PASS keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor
PASS open refuses a missing host or model before creating anything
PASS fly-in start pose: the flat 2D map starts straight overhead with the 2D orientation; zoom sets the starting distance
PASS fly-in start pose: the 2.5D map gives its tilt and compass direction; overhead keeps the direction and looks down
PASS easing and flights: monotone eased progress, exact end pose and fade, short-way azimuth, zero duration is immediate
PASS reduced motion is read safely: missing or throwing matchMedia means motion allowed
PASS live fly-in: starts on the map-derived pose with the scene faded out, eases in, lands on the chosen framing
PASS live fly-in from the flat 2D map starts straight overhead; a floor close-up open lands on that framing
PASS live reverse-out: Close flies back to the start pose, fading out, and only then releases everything and tells the page once
PASS live reverse-out: a second close mid-flight finishes at once, safely; context loss mid-flight reports itself once
PASS live fly-in: a view switch re-aims the flight; a key press lands it first, then orbits
PASS reduced motion: opens straight on the final framing with no in-between frame, and closes at once
crop-turntable: 40 checks PASS
~~~

`git diff --check 503556ee737b166789fbb439a58581877d40197c 9cce1f7498db722d2812d74f2632aed06360f82b` exited 0 with no output.

`sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`, exit 0.

~~~text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
~~~

## Protected paths and refs

The exact diff contains these six files. The protected-path diff, including `adapter.js`, `geometry.js`, `surround.js`, `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` and `.p0ref`, exited 0 with no output. The ignored `.p0ref` DLL independently matches the supplied SHA-256 pin.

~~~text
Docs/Handoffs/MultiRack-Simulation-20261208/turntable-flyin-option-a/BUILD-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
~~~

The live remote refs at review start were `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360`, `integration/2d-sim` at the stated base, and the feature branch at the reviewed candidate. The review publication targets only `review/multi-2d-turntable-flyin-option-a-v1`. The parsed candidate HTML has zero inline style attributes and exactly one module script at `src/Ui/multi/multi.html:12`.

## NOT TESTED

- Actual browser layout, overlap, wrapping, scroll and fit at 1280×720 and 1920×1080, and narrower viewport rendering.
- Real WebGL look and Style E visual parity, alpha-canvas compositing, map-to-turntable alignment, opacity and perceived smoothness on entry or reversal, badge placement, and reduced-motion presentation.
- Native mouse, touch and keyboard behavior, including pane click isolation, Escape and Close, legend and competitor scrolling, browser modifier shortcuts, background inertness, focus trap and focus return.
- Real WebGL2-unavailable and context-loss behavior, GPU and native listener cleanup, and a browser `pagehide` or back/forward-cache transition.
- Screen-reader announcements, dialog reading order and accessible competitor list navigation.
- Full `2d-gate.sh`, screenshot matrices, Core.Tests, Phase1.Save.Tests, selftest.sh and Unity were outside the prescribed checks.

INTEGRATION DECISION: NEEDS CHANGES
