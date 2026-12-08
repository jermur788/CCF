# Independent re-review of Crop-Tree Turntable Option A, repair round 1

- Reviewer — Codex GPT-6.2 Sol, high reasoning effort, in T3 Code, using the provisioned WSL Ubuntu worktrees.
- Repaired candidate — `ad60d2f01ecb5347629148666ba387e5ccd1dab6` on `feat/multi-2d-turntable-flyin-option-a-v1`. Rechecked at the exact detached HEAD with a clean tracked worktree and the reference DLL in place.
- Base — `503556ee737b166789fbb439a58581877d40197c`. Prior reviewed candidate — `9cce1f7498db722d2812d74f2632aed06360f82b`. Prior review commit — `221eaffc71273c2a23b26f27b4950e07182357aa`. That review retains its original NEEDS CHANGES decision.
- Paths in the findings are relative to `Tools/MultiRackSitkaP1Lab`. The two desktop target sizes are 1280×720 and 1920×1080.

## Findings from the prior review

| Finding | Resolution | Source and offline evidence | Browser evidence outstanding |
| --- | --- | --- | --- |
| B1 — left-side panels covered | RESOLVED | The card clears the rail at both target widths and reserves the full active tutorial width there. It stacks the column at 1280×720 with the tutorial active. The boxes and variable definitions are checked below. `src/Ui/multi/multi.css:1545–1560,1598–1606,1664–1685,1751–1767`. | Actual fit, overlap, wrapping, stage framing, scroll height and tutorial-card participation in the layout. |
| B2 — handoff loses live tilt and distinct zoom levels | RESOLVED | Only 2.5D uses reported angles. A finite measured polar angle wins in angled mode and during either direction of the overhead snap. Settled overhead reaches the 0.02 rad turntable floor clamp. With no measurement, the polar fallback is 0.02 rad, and any reported 2.5D azimuth still carries over. Flat 2D always uses 0.02 rad and π/2. The distance function is strictly decreasing over the supported inputs to the helper. `src/Ui/multi/main.js:263–280`, `src/Ui/multi/map/view25d/adapter.js:947–964,995–1002,1630–1656`, `src/Ui/multi/map/view25d/turntable.js:376–403,426–435,986,1160–1167`, `tests/crop-turntable/turntable.test.mjs:892–963`. | Live map state at the instant of handoff, apparent alignment and framing through a real 2.5D snap. |
| B3 — chrome keeps fading in during an early close | RESOLVED | The standalone `@starting-style` group is valid inside the no-preference media query and supplies opacity 0 when the hidden card first renders. The normal target is 1. Close sets the target to 0 with a transition immediately after the module starts flying out. The same property reverses from its interpolated value. If open and close coalesce before the first style update, both the starting and closing opacity are 0. A browser without `@starting-style` shows the chrome at full opacity on open and can still transition it down on close. Reduced motion skips the CSS transitions and the JS flights. `src/Ui/multi/multi.css:1562,1612–1620`, `src/Ui/multi/main.js:333–339,382–385`, `src/Ui/multi/map/view25d/turntable.js:405–411,1131–1144,1160–1167`. | Actual opacity frames, appearance and timing of the first close during opening, the compatibility fallback and reduced-motion presentation. |
| B4 — overflow column outside the keyboard loop | RESOLVED | Focus starts on Close. Source order is Subtle, Medium, Firm, Whole trees, Floor close-up, Close, then the labelled footer. The footer has `tabindex="0"`, `role="region"`, a focus ring and vertical overflow. The selector includes the footer, so only Tab from the footer and Shift+Tab from the first button need the explicit wraps. While the footer contains focus, arrows fall through to native scrolling. Elsewhere arrows still reach the orbit handler. Esc closes before the footer check, and plain +, = and − still reach camera zoom with footer focus when a renderer is active and the card is ready or flying in. Browser-modifier chords still pass through. `src/Ui/multi/multi.html:753–799`, `src/Ui/multi/multi.css:1577–1579`, `src/Ui/multi/main.js:328–346,397–431,2958–2963,3519`, `src/Ui/multi/map/view25d/turntable.js:335–346,1110–1125`. | Real Tab/Shift+Tab order, focus indicator, native arrow scrolling, Esc and zoom delivery, and screen-reader navigation. |

### B1 box arithmetic

The full-bleed map panel is the containing block. At 1280×720 with a 16 px root, the rail spans x=12–78. The card starts at x=90 with no tutorial and ends at x=896 because the right reserve is 320 + 2×12 + 40 = 384 px. The resulting 806 px outer width gives a 240 px side track and a 564 px stage track after the two 1 px borders. With the tutorial active, the full dock is x=86–386 and the minimised strip is x=86–360. The preferred card start is 90 + 8 + 300 = 398. The 28 rem limit permits x=896 − 448 = 448, so the actual left edge is x=398. The 498 px outer width stays positive and leaves horizontal room between the card and the rail, tutorial, toggle (starts at x=906) and inspector (starts at x=948). Top 60 and bottom 12 give 648 px outer height. The tutorial case uses a single column. A collapsed inspector increases the card's right edge to x=1220 and gives 1130 or 822 px of width, with the toggle starting at x=1234. `src/Ui/multi/multi.css:91,1181–1183,1259,1545–1560,1598–1606,1671–1685,1752–1753,1766,1800`.

At 1920×1080 the rail spans x=16–96, the full dock x=108–508, and the card spans x=112–1448 without the dock or x=524–1448 with it. Both use side tracks. The same formula produces 1336 or 924 px outer width and 992 px outer height. All 24 custom property references in the turntable rules have definitions. The three `--tt-*` properties are local to the card, the `--s2-*` properties are defined at the root and overridden as needed at 1599 px, and the palette and type tokens are also defined at the root. `src/Ui/multi/multi.css:3–16,40–43,1177,1545–1560,1664–1676,1752–1766`.

### B2 zoom and precedence

The adapter reports zoom to three decimal places and measures polar and azimuth to two decimal places. The helper is responsive to the reported values. For a finite positive zoom it clamps to 0.45–8, then interpolates between (0.45, 4), (1, 2.6) and (8, 1.25) in log space. Each segment has growing log progress and an end-to-start scale ratio below 1. The segments share the anchor at 1, so the resulting scale decreases continuously from 4× to 1.25×. The eleven 2D steps are all on the upper segment and produce distinct distances. On a 40 m framing, zoom 2.297397 starts at 77.59 m and zoom 4 at 63.83 m. The former clamp put both at 50 m. Invalid zoom falls back to 1 and positive finite out-of-range values use the closest endpoint. The stand-in verifies start pose and the same stored pose for reverse. `src/Ui/multi/store.js:17`, `src/Ui/multi/map/view25d/adapter.js:23–24,947–964,1630–1656`, `src/Ui/multi/map/view25d/turntable.js:90–92,394–403,426–435,986,1141–1144`.

## Regression notes and residual risks

- **Non-blocking — narrow widths and the tutorial.** With the inspector open and the full dock showing, the card starts using tutorial space below 1230 px to keep 448 px of width while possible. At 1024 px it spans x=192–640, overlapping 194 px of the full dock. At 900 px it spans x=90–516 and still clears the tools rail. The rail and inspector reserves leave a nominal width of viewport width minus 474 px once the card reaches x=90. Extremely narrow viewports can exhaust that space and clip controls despite stacking. The 28 rem term is a bound on the tutorial offset. The card reserves the expanded width even for a minimised dock, and a browser without `:has()` gets the rail offset and the 900 px stacking breakpoint without the tutorial-specific adjustments. The History drawer uses pre-existing higher stacking levels and puts an active tutorial dock in a fixed position, so the normal dock arithmetic does not cover that combination. The History backdrop prevents pointer access to the underlying opener and the source does not establish a native keyboard exclusion for that combination. These are residual layout and interaction risks outside the two desktop boxes above. `src/Ui/multi/multi.css:658–659,1406–1441,1545–1560,1598–1606,1800`, `src/Ui/multi/panels/time-history.js:439–452`, `src/Ui/multi/multi.html:1362–1363`.
- **Non-blocking — focus fallback depends on an available map.** The same inert walk records the nodes it changed and restores them before trying the opener. The repair checks `document.activeElement` after that attempt, so a hidden ancestor or an independently inert inspector can now route to the map heading. The heading can receive programmatic focus with `tabindex="-1"` when the map is available. If another layer hides or inerts the heading as well, the fallback is best effort. The inert walk also retains its existing shared-ownership assumption for nodes it marked. `src/Ui/multi/main.js:286–303,352–367`, `src/Ui/multi/multi.html:90–97,959`.
- **Non-blocking — pixel parity and blending remain open.** The stage boxes and aspect can change, especially with the tutorial dock. The canvas still uses the same eased value for the pose, the material opacity multipliers and the clear alpha. The transparent render pass and layered source-over compositing still leave exact Style E pixels at fade 1 and the visible blend curve open. `src/Ui/multi/multi.css:1551–1552,1598–1606`, `src/Ui/multi/map/view25d/turntable.js:85–86,881–908,1022–1027,1038–1048`.
- The repair adds no listeners or disposal branches. The existing `pagehide` path, tracked frame cancellation, context-loss listener removal, OrbitControls cleanup and callback after disposal are still present. The exact candidate diff is limited to the six files reproduced below, with the reference DLL hash matching the pin. `src/Ui/multi/main.js:434–440,3299,3519`, `src/Ui/multi/map/view25d/turntable.js:811–835,999–1007,1051–1075,1131–1153`.

## Test integrity

The first 30 check bodies match the base Git blob byte for byte. Of the 40 checks on `9cce1f74`, only checks 31, 32 and 36 changed bodies. The old hardcoded scale expectations at zoom 2 and 3 described the superseded function. Checks 31 and 32 now assert that `flightStartPose` uses the helper, with independent comparisons against zoom 1 and the old minimum. Check 36 applies the expected scale to real opening camera distance in the floor close-up stand-in, then checks the final framing. The new zoom check independently calculates the expected values at zoom 2 and 4, covers both ranges and pins the anchors. All three amended checks reject the specific regressions below. `tests/crop-turntable/turntable.test.mjs:594–627,759–770,913–952`.

The B1/B3/B4 guards explicitly describe themselves as text checks. They detect changes to selected declarations, attributes and source tokens. The final mutation below illustrates the limit of B4's guard. The separate extracted-handler probe ran the actual handler with a document stand-in and the real camera key mapping. It exercised the two forced wraps, preservation of default Tab from Close and default arrows from the footer, Esc and zoom from the footer, arrow orbit elsewhere, and modifier chords. Native Tab movement and scrolling were not simulated. `tests/crop-turntable/turntable.test.mjs:965–989`, `src/Ui/multi/main.js:397–431`.

The following mutations ran in memory against loaded module or source strings. The unmodified in-memory control passed all 44 checks.

~~~text
Byte comparison: all 30 base check bodies identical. Prior 40 differ only at checks 31, 32 and 36.
unmodified in-memory control: 44 checks passed
overhead flag overrides measured tilt: assertion failed after 40 checks (mid-snap towards overhead: the measured 25 degrees: 0.02 vs 0.4363323129985824)
restore old distance clamp in distance helper: assertion failed after 31 checks (zoom 3 is not swallowed by the minimum)
bypass distance helper from flightStartPose: assertion failed after 30 checks (zoomed-in map starts closer: 68.77242428185096 vs 107.75147349941564)
restore live floor close-up scale of 1.3 at zoom 2: assertion failed after 35 checks (distance from the 2D zoom: 58.91863250925139 vs 92.31271888022997)
B1 text guard loses left offset: assertion failed after 43 checks (The input did not match the regular expression /left: var\(--tt-rail-left\)/. Input:)
B3 text guard loses starting-style: assertion failed after 43 checks (the fade-in start sits inside the no-preference gate)
B4 text guard loses footer Tab stop: assertion failed after 43 checks (The input did not match the regular expression /<footer id="turntable-foot" class="turntable-foot" tabindex="0" role="region" aria-label="[^"]+"/. Input:)
B4 guard blind spot: footer removed only from focusables selector: 44 checks passed
~~~

## Reproduced checks

`dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` with the requested `DOTNET_ROOT` and `PATH`, exit 0.

~~~text
MSBuild version 17.8.64+8859a167a for .NET
  Determining projects to restore...
  Restored /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Rereview-20261208/Tools/MultiRackSitkaP1Lab/src/Core/SitkaP1.Core.csproj (in 433 ms).
  Restored /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Rereview-20261208/Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj (in 441 ms).
  SitkaP1.Core -> /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Rereview-20261208/Tools/MultiRackSitkaP1Lab/src/Core/bin/Release/net8.0/SitkaP1.Core.dll
  SitkaP1.Ui -> /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Turntable-FlyInOA-Rereview-20261208/Tools/MultiRackSitkaP1Lab/src/Ui/bin/Release/net8.0/sitkap1-ui.dll

Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:22.72
~~~

`/home/jer/.local/node/bin/node build/2d-gate/module-graph.mjs`, exit 0.

~~~text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, map/view25d/turntable.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
~~~

`/home/jer/.local/node/bin/node tests/crop-turntable/turntable.test.mjs`, exit 0.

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
PASS repair B2: a measured in-progress 2.5D tilt is honoured during the overhead snap, not replaced by straight down
PASS repair B2: different map zooms give clearly different start distances, monotone and bounded over both ranges
PASS repair B2: the flat 2D map still starts straight overhead at every zoom step, whatever flags come with it
PASS repair B1/B3/B4 source guards: card clears the left rail, no chrome keyframe, scroll column is a labelled Tab stop
crop-turntable: 44 checks PASS
~~~

`git diff --check 503556ee737b166789fbb439a58581877d40197c ad60d2f01ecb5347629148666ba387e5ccd1dab6` exited 0 with empty output.

`sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`, exit 0.

~~~text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
~~~

`git diff --name-only 503556ee737b166789fbb439a58581877d40197c ad60d2f01ecb5347629148666ba387e5ccd1dab6`, exit 0.

~~~text
Docs/Handoffs/MultiRack-Simulation-20261208/turntable-flyin-option-a/BUILD-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
~~~

## NOT TESTED

- Browser-rendered layout, coverage, header wrapping, fit, stage framing and scroll dimensions at 1280×720, 1920×1080 and narrower sizes, including open, minimised and inactive tutorial states, collapsed inspector, `:has()` compatibility and History drawer interaction.
- Real WebGL output and Style E pixel parity at fade 1, map-to-turntable alignment during a live 2.5D snap, badge placement, alpha compositing and perceived smoothness, early chrome reversal and appearance without `@starting-style`, and reduced-motion presentation.
- Native mouse, touch and keyboard behavior, including pane click isolation, Escape and Close, Tab/Shift+Tab, the focus ring, footer arrow scrolling, camera keys and modifier shortcuts, background inertness and focus return.
- Screen-reader announcements, dialog reading order and accessible competitor navigation.
- Real WebGL2-unavailable and context-loss behavior, GPU and native listener cleanup, and a browser `pagehide` or back/forward-cache transition.
- Full `2d-gate.sh`, screenshot matrices, Core.Tests, Phase1.Save.Tests, `selftest.sh` and Unity.

INTEGRATION DECISION: APPROVE
