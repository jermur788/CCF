# Crop-Tree Turntable — Option A (Map-Handoff Fly-In) — Build Handoff

- Branch: `feat/multi-2d-turntable-flyin-option-a-v1`
- Base: `503556ee737b166789fbb439a58581877d40197c` (= `origin/integration/2d-sim` at dispatch)
- Scope: `Tools/MultiRackSitkaP1Lab` browser UI only. Presentation only (D-020).
- Status: code-verified in plain Node and the .NET build. **No real browser was used. How it actually looks and moves on screen is unverified.**

## 1. What changed and why

Before this change the Crop-Tree Turntable opened as a fixed full-window layer (`position: fixed; inset: 0; z-index: 70`) that covered the whole page.

Option A opens it **inside the map's space**, and the camera flies in from a viewpoint like the map's:

- The turntable is now a floating card over the map area. It sits below the status bar and to the left of the right-hand panel and its collapse button. The right-hand panel, the selected Crop Tree card and the side competitor list stay visible, in place and unchanged.
- When it opens, the turntable camera starts from a pose taken from the map camera (section 2). It then eases down and around onto the selected Crop Tree's framing (Whole trees or Floor close-up). At the start the WebGL canvas is see-through, so the map and all its distant trees still show. One progress value fades the turntable scene in: floor, crown-footprint circles, stem-contact dots, ghost silhouettes, stumps, badges and the backdrop. As it rises, the map underneath fades out.
- On close (Esc or the Close control) the camera flies back out to the same start pose while the scene fades away. Only then is everything released and the card hidden. The map underneath was never moved, so it comes back exactly as the player left it: same view, zoom and tilt.
- The existing Style E rendering (`buildTurntableModel`, `buildScene`, footprints, bark dots, ghosts, badges and badge separation, the framings) is reused unchanged. Nothing in the 2.5D stand renderer was touched.

No forestry, spacing, competition, share, growth or money maths was added. The new helpers work only with camera angles, display-scene metres, easing and opacity.

## 2. Flight model and map → turntable pose mapping

A pose is `{ azimuthRad, polarRad, distanceM, targetY, fovDeg }`. The camera orbits a target on the Crop Tree's stem line, using the same azimuth/polar convention as OrbitControls (`turntable.js`: `FLIGHT`, `flightStartPose`, `framingPose`, `interpolatePose`, `easeInOutCubic`, `createFlight`).

**Start pose (`flightStartPose(mapView, framing)`):**

| Map state | Polar (tilt) | Azimuth (compass side) | Distance | Target |
|---|---|---|---|---|
| Flat 2D SVG map | `FLIGHT.overheadPolarRad` = 0.02 rad (~1°, straight down) | π/2. Looking straight down from there shows west up and north to the right, which is the 2D map's orientation. | final framing distance × clamp(2.6 / zoom, 1.25, 4) | floor (y = 0) |
| 2.5D, angled | map `polarAngleDeg`, clamped to [0.02 rad, turntable max polar 1.4 rad] | map `azimuthAngleDeg` | as above | floor |
| 2.5D, overhead | 0.02 rad | map `azimuthAngleDeg`, so the screen orientation is kept | as above | floor |
| 2.5D with no camera report | treated as 2D overhead | π/2 | as above | floor |

Where the inputs come from (all existing APIs, nothing invented):

- `mapRenderer.getCameraState()` gives `zoom` and `overhead`. In both renderers zoom 1 = the fit view: SVG steps run 1…4, the 2.5D orthographic zoom 0.45…8.
- `state.overheadView`.
- In 2.5D only, the existing `getActiveView25dDiagnostics().camera` export (`polarAngleDeg`, `azimuthAngleDeg`, `overhead`). It is read from the already-loaded adapter module promise, so the 2D view still loads no WebGL. `adapter.js` was not edited.

**End pose:** `framingPose(cameraFraming(model, viewMode))`, the existing approved framing (azimuth 20°, polar 64° Whole trees / 50° Floor close-up, existing distances and lens).

**Interpolation:** `createFlight` turns elapsed time into eased progress `e = easeInOutCubic(t)`. That single `e` drives:

- the camera: azimuth takes the short way round; polar, target height and field of view are linear; distance is geometric, so the approach feels even;
- the fade: `fade = fadeFrom + (fadeTo − fadeFrom) × e`. Every scene material's opacity is its resting opacity × fade, and the clear colour's alpha equals the fade.

The camera and the fade therefore cannot drift apart. At `t ≥ 1` the flight returns the target pose object and fade exactly. Fly-in lasts 1100 ms; fly-out lasts 850 ms, from wherever the camera is (including mid fly-in, or after the player has orbited) back to the stored start pose.

While a flight runs, OrbitControls are disabled and the camera aims itself with `lookAt`, because the controls' polar clamp would not allow the near-vertical start. The controls take over again when the fly-in lands.

Other behaviour during a flight:

- A view-mode switch during the fly-in re-aims the flight at the new framing over 550 ms.
- An orbit/zoom key during the fly-in lands the flight at once, then applies the step.
- During the fly-out, keys, ghost strength and view switches are refused.

**Honest limitation:** the turntable has its own Three.js scene and its own perspective camera. The map is an orthographic 2.5D camera or a flat SVG. There is no shared camera and no coordinate identity between the two, so the handoff is an approximation of viewpoint, not a pixel-identical transition:

- Only the compass direction, tilt and (roughly) zoom carry over. The orthographic zoom becomes a perspective distance through the fixed rule above.
- The map's centre is **not** carried over: the flight always aims at the Crop Tree.
- The turntable floor is a flat base plane (as before); terrain elevation is not used.
- Distant trees fade out because the map underneath is covered as the turntable backdrop becomes opaque. The turntable itself still draws only trees within the existing 9.5 m display radius.

## 3. Reduced motion

- JS: `prefersReducedMotion(window)` checks `matchMedia('(prefers-reduced-motion: reduce)')`. When `matchMedia` is missing or throws it returns false (motion allowed). With reduced motion, `openTurntable` places the camera straight on the final framing with fade 1 and no flight; there is no in-between frame. View switches are immediate. `close('closed')` releases everything at once and returns `'closed'`.
- CSS: the header/side-column fade-in, the fade-out while closing (`data-closing`) and the card-edge fade all live inside `@media (prefers-reduced-motion: no-preference)`, the repo convention. With reduced motion the card simply appears and disappears.

## 4. Layout change and what stayed in place

- `#turntable-overlay` moved in `multi.html` from the end of `<body>` into `.map-panel`, right after `#map-pane`. It is a sibling of the map pane, not a child, so map-pane listeners never see its clicks. Markup, ids, roles (`role="dialog" aria-modal="true"`), labels, legend and controls are unchanged; only the comment and indentation changed.
- `multi.css`:
  - `position: absolute; z-index: 8`. Insets: `top: var(--s2-panel-top)`, `left/bottom: var(--s2-gap)`, `right: calc(var(--s2-panel-w) + 2 * var(--s2-gap) + 40px)`, which clears the right-hand panel and its collapse button. A collapsed-inspector variant is included.
  - Rounded edge and shadow like the other floating panels.
  - Grid: header across the top, WebGL stage on the left, and the legend + counts + rack caveat + accessible competitor list in a scrolling right column (`clamp(15rem, 27%, 21rem)`).
  - Below 1600 px wide (1280×720) the header is compacted. Below 900 px it stacks: stage, then legend and list.
  - The stage has no backdrop, so the map shows through during the flight. With WebGL2 unavailable, `data-webgl="unavailable"` gives the stage an opaque page background behind the existing honest message.
- Approximate card size at 1280×720: 884 × 648 px (stage ≈ 600 px wide). At 1920×1080: 1432 × 992 px. These are arithmetic from the CSS variables, not measured in a browser.
- While open, the rest of the page stays visible but is made `inert`: no clicks and no Tab stops, the same as the old full-window layer. `setTurntableCovered` walks up from the overlay and inerts each sibling. It skips:
  - the `#announce` live region, so open/close announcements are still heard;
  - native `<dialog>`s;
  - anything already inert from another layer.

  Closing restores exactly the nodes it changed, before focus moves.
- Keys: unchanged. While open, the turntable takes every key, so the map's pan/zoom/lens shortcuts cannot fire through it. Esc closes. Tab and Shift+Tab cycle inside the card. Arrows and + / = / − orbit and zoom. Ctrl, Meta and Alt chords are left to the browser.
- Focus: Close is focused on open. During the fly-out, focus stays on Close (still inside the visible card). After release it returns to the opener, or to the map heading if the opener is gone, so focus is never stranded.
- Announcements: the open text ("… opened. Esc or Close returns to the stand view.") and the context-lost text are unchanged and still accurate.
- The 2D/2.5D switch, map controls and minimap are not touched. They sit under the inert layer while the card is open and work as before once it closes. The map camera is never moved.

## 5. Files changed

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js`: flight helpers; fade over materials and clear alpha (alpha canvas, no `scene.background`; ground and stump materials made `transparent` at opacity 1 so they can fade); pose-based camera; fly-in on open; fly-out on close; test seams (`createRenderer`, `now`, `requestFrame`, `cancelFrame`); new read-only handle fields (`flight`, `closing`, `fade`, `startPose`, `cameraPose()`).
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`: `turntableMapView()`, `setTurntableCovered()`, passes `mapView` and `reducedMotion`, sets `data-closing` / `data-webgl`, focus fallback.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`: overlay moved into `.map-panel`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`: map-space card layout, compact rules, reduced-motion-gated motion.
- `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs`: 10 new checks (30 → 40).
- `Docs/Handoffs/MultiRack-Simulation-20261208/turntable-flyin-option-a/BUILD-HANDOFF.md`: this file.

Not changed: `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `build/2d-gate/module-graph.mjs` (no module entry changed).

## 6. Verification (run in the worktree, from `Tools/MultiRackSitkaP1Lab`)

| # | Command | Result |
|---|---|---|
| 1 | `export DOTNET_ROOT=/home/jer/.dotnet && export PATH=/home/jer/.dotnet:/usr/local/bin:/usr/bin:/bin && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: `Build succeeded. 0 Warning(s) 0 Error(s)` |
| 2 | `/home/jer/.local/node/bin/node build/2d-gate/module-graph.mjs` | **PASS**: `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `/home/jer/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | **PASS**: `crop-turntable: 40 checks PASS` (the 30 existing checks unchanged and passing, plus 10 new) |
| 4 | `git diff --check` | **PASS**: clean |
| 5 | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS**: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| 6 | `git diff --name-only 503556ee…` | **PASS**: only the five allowed source/test paths plus this handoff file |
| extra | `node --check src/Ui/multi/main.js` and `turntable.js` | PASS (syntax only) |

New checks (plain Node, no DOM, no browser, deterministic):

1. Start pose from the flat 2D map: overhead, π/2 azimuth, zoom → distance with clamps; reported angles are ignored outside 2.5D.
2. Start pose from the 2.5D map: tilt and compass direction carried over; overhead keeps the azimuth; low tilt clamped; no report → overhead.
3. Easing and flights: monotone eased progress, one value drives camera and fade, the end pose object and fade are exact, short-way azimuth, zero duration is immediate.
4. `prefersReducedMotion` with missing, false, true and throwing `matchMedia`.
5. Live fly-in: the real `openTurntable`, real Three.js scene and real vendored OrbitControls on the DOM-like stand-in, with an injected fake renderer, clock and frame queue. Checks: start on the map-derived pose with fade 0 and clear alpha 0; alpha canvas; fade only rises; camera only closes in and tilts toward the framing; ≥ 30 in-between frames; lands exactly on Whole trees; orbit works afterwards.
6. Live fly-in from 2D into Floor close-up.
7. Live reverse-out: after orbiting, with Control held, close returns `'flying-out'`. onClose is not called until landing. Keys, ghost and view are refused mid-reverse. Fade only drops and distance only grows. onClose runs once, after release, with the camera on the start pose and fade 0. No frame is left pending, the canvas is detached, renderer dispose and context loss happen once, no document key listener remains, every label is released exactly once, and later closes do nothing.
8. A second close mid-reverse finishes at once with a single onClose and a single release. Context loss mid-reverse reports `'context-lost'` once, without forcing a second context loss. Page unload never waits for a flight.
9. A view switch mid fly-in re-aims the flight. A key press mid fly-in lands it, then orbits; browser chords are still refused.
10. Reduced motion: opens on the final framing; 20 frames show no intermediate pose; the view switch is immediate; close is immediate and onClose runs once.

Explicitly **not run** (per the task packet): `build/2d-gate.sh`, screenshot matrices, Core.Tests, Phase1.Save.Tests, `selftest.sh`, Unity. No servers or ports were used.

## 7. NOT verified

- **The rendered look and motion in a real browser are unverified.** No browser, WebGL context or screenshot was used. Unverified items:
  - the card's actual size and fit at 1280×720 and 1920×1080, and header wrapping;
  - the visual cross-fade with the map (premultiplied-alpha compositing of the see-through canvas);
  - the ground/stump materials now being `transparent` at opacity 1, which should look the same at rest but is unconfirmed;
  - CSS fade timing against the 850 ms fly-out;
  - that `inert` blocks the side panel as intended and is fully restored;
  - focus return;
  - screen-reader output.
- `main.js` wiring is checked only by syntax and by the module-graph gate; no DOM-level test exercises `openTurntableView`, `setTurntableCovered` or `turntableMapView`.
- Other UI suites outside `tests/crop-turntable` were not run. Any suite that assumed the overlay was a child of `<body>` or full-window may need updating.

## 8. Known limitations

- The viewpoint handoff is approximate (section 2). The map centre and the orthographic/perspective difference are not matched.
- The side panel is visible but inert while the card is open. It cannot be scrolled or clicked until the turntable closes. This matches the previous full-window behaviour.
- The legend/list column scrolls with the mouse; it is not a Tab stop. This is unchanged from the earlier footer, which also scrolled.
- While the turntable is open the 2.5D map (when active) keeps its own renderer under the card, as it did before.

## 9. Fences confirmed

- `.p0ref` untouched (sha256 above). `origin/main` untouched; nothing merged, no force-push, no history rewrite.
- Not edited: `adapter.js`, `geometry.js`, `surround.js`, `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `module-graph.mjs`.
- One `<script type="module">` entry point. No inline `style=""` attributes added. No new packages.
- No new on-screen copy, so the "rack" wording rule has nothing new to apply to. The existing rack-completeness caveat is unchanged.

## Repair round 1 (independent review: NEEDS CHANGES)

Input: `INDEPENDENT-REVIEW.md` on `review/multi-2d-turntable-flyin-option-a-v1` at `221eaffc`, reviewing `9cce1f74`. This round fixes all four blocking findings, B1 to B4, and one non-blocking item. The repair commits are `343cb7c6` (UI: B1, B3, B4 and the focus fallback) and `0d9bceac` (start pose and tests: B2). Base is still `503556ee`. Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

### B1: the card covered the left-side panels. FIXED in CSS, NOT browser-verified.

- **What changed** (`src/Ui/multi/multi.css`, `.turntable-overlay`):
  - The card's left edge is now `--tt-rail-left = 2 × --s2-gap + --s2-rail-w`, just right of the tools rail. The rail is `.ov-left`, which starts at `--s2-gap` and is `--s2-rail-w` wide.
  - The right reserve is now a variable, `--tt-right`; the collapsed-inspector rule overrides it.
  - When the tutorial card is showing, open or minimised (`body:has(#tutorial-dock[data-tutorial-active="true"])`), the card starts right of the tutorial card too.
  - If starting right of the tutorial card would leave less than `--tt-min-w` (28rem), the card starts further left, as far as still leaves 28rem. It never starts left of the rail. The rule is `left: max(rail-left, min(rail-left + card-gap + card-w, 100% − right − 28rem))`.
  - Stacked layout (stage on top, legend and list underneath in a `fit-content(32%)` row that scrolls) now applies in two cases: below 900 px, and below 1800 px whenever the tutorial card is showing. This replaces the old `max-height: 34%`.
  - In the stacked layout the visible group labels ("Ghost strength", "View") are hidden to save width. They were already `aria-hidden`; each group keeps its `aria-label`.
- **What I chose for narrow windows, and why:** the card always keeps the rail clear. It gives up the tutorial card's space only when keeping both would make the card narrower than 28rem. At the 1280 sizes this happens below about 1230 px wide, and from about 922 px down the card starts right at the rail. I chose this because the review asked to prefer the rail, and because a card narrower than 28rem cannot fit its header controls. The rest of the page is inert while the card is open, so an overlapped tutorial card loses nothing interactive.
- **Evidence:** box calculations from the CSS variables at a standard 16 px root size (not rendered):

| Viewport | Tutorial card | Rail (x) | Tutorial card (x) | Turntable card (x) | Width | Layout |
|---|---|---|---|---|---|---|
| 1280×720 | hidden | 12–78 | n/a | 90–896 | 806 | stage 566 + legend column 240 |
| 1280×720 | showing | 12–78 | 86–386 | 398–896 | 498 | stacked |
| 1920×1080 | hidden | 16–96 | n/a | 112–1448 | 1336 | stage 1000 + legend column 336 |
| 1920×1080 | showing | 16–96 | 108–508 | 524–1448 | 924 | stage ≈ 674 + legend column ≈ 250 |
| 900 wide | showing | 12–78 | 86–386 (partly covered) | 90–516 | 426 | stacked |

  - The card is 648 px tall at 1280×720 and 992 px tall at 1920×1080.
  - The right edge is unchanged, so the inspector (x = 948 / 1504) and its toggle (x = 906 / 1462) stay clear.
  - A source-text guard in the tests checks the `--tt-rail-left` rule and the tutorial-card rule.
- **NOT TESTED:** rendered layout, header wrapping, fit and overlap at 1280×720, 1920×1080 and narrower widths. Also untested: `:has()` behaviour in the target browser, and the history-drawer case, where the tutorial card is moved to a fixed position.

### B2: the handoff discarded the measured angle and distinct zoom levels. FIXED and unit-tested.

- **(a) Measured angle wins** (`src/Ui/multi/map/view25d/turntable.js`, `flightStartPose`):
  - In 2.5D, a numeric `polarAngleDeg` is now always used. It is clamped to the overhead floor and the turntable's lowest angle.
  - The `overhead` flag no longer overrides it. The adapter sets that flag at the start of its own tilt animation.
  - Straight overhead is used only when no angle is reported, or on the flat 2D map.
  - `main.js` still passes the flag, but it no longer affects the start pose.
- **(b) Zoom stays responsive:**
  - The new pure helper `startDistanceScaleFor(zoom)` pins the start-distance scale at three map zooms: 0.45 → 4×, 1 → 2.6×, 8 → 1.25×. These are the existing `maxStartDistanceScale`, `startDistanceScale` and `minStartDistanceScale`.
  - Between those points it interpolates on a log scale, so each zoom doubling changes the distance evenly.
  - Zooms outside 0.45–8 use the nearest end, so the result stays bounded. A missing or bad zoom counts as 1.
  - Inside the range the scale strictly decreases as zoom grows.
  - This is presentation geometry only, with no new inputs.
- **Evidence:** 3 new checks (below) and two throwaway mutations, run against temporary copies that were then deleted:
  - Mutation "overhead flag wins": `exit 1 after 40 checks; AssertionError … mid-snap towards overhead: the measured 25 degrees: 0.02 vs 0.4363…`
  - Mutation "old 2.6 / zoom clamp": `exit 1 after 30 checks; AssertionError … zoomed-in map starts closer: 68.77… vs 107.75…`
  - The review's case: on a 40 m framing, 2D zoom ≈ 2.297 now starts ≈ 77.6 m out and zoom 4 ≈ 63.8 m. Both previously started at 50 m.
- **Test changes, stated plainly:** three assertions in the Option A checks added last round pinned the old clamp values: zoom 2 → 1.3× (twice) and zoom 3 → floor. They now use `startDistanceScaleFor` and add a "nearer than zoom 1" / "not swallowed by the floor" assertion. The new B2 check pins the zoom 2 and zoom 4 values independently (2.6 × (1.25/2.6)^(1/3) and ^(2/3)). The original 30 checks are byte-for-byte unchanged.
- **NOT TESTED:** how the start actually looks against a live map, and a real 2.5D snap in a browser.

### B3: an early reverse left the chrome fading in. FIXED in CSS, NOT browser-verified.

- **What changed** (`multi.css`, inside `@media (prefers-reduced-motion: no-preference)`):
  - The `turntable-chrome-in` keyframe animation is removed.
  - The header and column now fade in with an `opacity .45s ease-out` transition from `@starting-style { opacity: 0 }`.
  - The `[data-closing="true"]` rule sets `opacity: 0` with `transition: opacity .6s ease-in`.
- **Why this works:** a CSS transition interrupted by a new target starts from the value it has already reached. A close during the fade-in therefore reverses from the current opacity, with no jump and no fade-in continuing under the close rule. Nothing else animates these properties, so no JS cancel step is needed.
- **Reduced motion:** there is no transition or `@starting-style` outside the no-preference gate, so the chrome appears and disappears at once. The module already opens and closes immediately with reduced motion.
- **Browser support:** browsers without `@starting-style` show the chrome at once on open. The close fade still works.
- **Evidence:** a source-text guard checks that the keyframe name is gone and that `@starting-style` sits inside the no-preference block.
- **NOT TESTED:** the actual fade appearance and timing, and the reversal mid-fade in a real browser.

### B4: the scrolling column was outside the keyboard loop. FIXED in markup and `main.js`, NOT browser-verified.

- **Markup** (`multi.html`): the column is now `<footer id="turntable-foot" … tabindex="0" role="region" aria-label="How to read it and competitors (scrolls with the arrow keys)">`. It has a visible `:focus-visible` ring inset by 3 px, because the card clips overflow. The legend's "Keys" line gains one sentence saying Tab reaches the column and the arrows scroll it there.
- **Tab loop** (`main.js`):
  - The new `turntableFocusables()` lists the visible, enabled buttons, then `#turntable-foot`, in page order.
  - Tab from Close now reaches the column, Tab from the column wraps to the first button, and Shift+Tab from the first button goes to the column.
  - Each opening resets the column's `scrollTop` to 0.
- **Arrow keys** (`main.js`, `onTurntableKey`):
  - While focus is in the column, the four arrow keys return before the camera step without `preventDefault`, so the browser scrolls the column.
  - Esc still closes, and + / − still zoom.
  - With focus elsewhere in the card, the arrows move the camera as before.
- **Evidence:** a source-text guard checks the attributes, `turntableFocusables` and the scroll-key hand-off.
- **NOT TESTED:** real keyboard focus order, scrolling with the keyboard, the focus ring, and how a screen reader announces the region inside the dialog.

### Non-blocking item fixed: focus fallback

`hideTurntableOverlay` now tries the opener, then checks `document.activeElement`. If the opener refused focus (for example, it is visible but its pane is hidden or made inert by another layer), focus goes to `#map-heading` (`tabindex="-1"`). Focus is never left on the hidden view. **NOT TESTED** in a browser.

### Not attempted

The pixel-parity and blend item (review finding 6: visual parity at fade 1, and the nonlinear source-over fade) is unchanged and remains an **open residual risk**. It cannot be verified without a browser.

### Section 8 correction

The limitation "the legend/list column … is not a Tab stop" no longer applies after B4.

### Checks (run in the worktree after the repair commits)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (pinned WSL .NET) | **PASS**: `Build succeeded. 0 Warning(s) 0 Error(s)` |
| 2 | `/home/jer/.local/node/bin/node build/2d-gate/module-graph.mjs` | **PASS**: `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `/home/jer/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | **PASS**: `crop-turntable: 44 checks PASS` (original 30 unchanged + 10 Option A + 4 repair) |
| 4 | `git diff --check 503556ee… HEAD` | **PASS**: exit 0, no output |
| 5 | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS**: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| 6 | `git diff --name-only 503556ee… HEAD` | **PASS**: the same six allowed paths as before |

New checks:

1. A measured in-progress 2.5D tilt is honoured during the overhead snap, tested pure and live through the real `openTurntable`. A settled overhead camera still starts straight down, and no angle means the overhead fallback.
2. Different zooms give clearly different start distances: the anchors, ≈ 2.297 against 4 differing by more than 15%, every 2D step more than 2% nearer than the previous one, and 61 log-spaced 2.5D zooms strictly decreasing and within bounds.
3. The flat 2D map starts straight overhead at every 2D zoom step, with any flags.
4. Source-text guards for B1, B3 and B4. They do not prove browser behaviour.

Not run, per the packet: `2d-gate.sh`, screenshot matrices, Core.Tests, Phase1.Save.Tests, `selftest.sh`, Unity. No browser, server or port was used.

### Still NOT TESTED after this round

- Browser layout at all sizes.
- The chrome fade and its reversal.
- Real keyboard focus order and scrolling.
- Screen-reader output.
- Focus return.
- WebGL look and blend parity.
- Other UI suites outside `tests/crop-turntable`.
