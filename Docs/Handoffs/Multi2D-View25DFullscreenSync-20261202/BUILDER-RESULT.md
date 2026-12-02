# BUILDER RESULT — Full-screen layout sync for the Angled 2.5D Stand View (one-way pull)

- **Role:** sole implementation writer (Claude Opus 5.5, builder)
- **Packet:** `/home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202/BUILDER-PACKET.md`
  (routing `d2v25dfullsync-20261202T132514Z`, attempt `att-2v25dfullsync-01`)
- **Branch:** `feat/multi-2d-view25d-fullscreen-sync-20261202-v1`
- **Worktree:** `/home/jer/ccf-worktrees/multi-2d-view25d-fullscreen-sync-20261202`
- **Date:** 2026-12-02
- **Status:** implementation complete. Every required gate was run and passed (local WSL Chromium, SwiftShader WebGL2).
  This is **not** an integration. Nothing was merged into `integration/2d-sim` or `main`, and no PR or review branch was created.

## SHAs

| Item | SHA |
| --- | --- |
| Base (branch HEAD before work) | `cdedf5a284269c65cda4f9e6a0b7983dd2671578` |
| One-way source (`origin/integration/2d-sim`) | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Merge base | `468079ddfcac2b69c1db000d5dcf739bfdf11fae` |
| **Merge commit** (parents `cdedf5a2` + `19a35db0`) | `01cd0fc3035137bd913d108fa3ae7e117a0fb074` |
| Implementation commit (adapter diagnostics) | `51f6d9b1` |
| Test commit (new driver + runner), **verified tip** | `80d34a0a67361c9e0e5d9efc9e5179f258eb61dd` |
| Final SHA | the commit that adds this document (child of `80d34a0a`). It changes only this file. The 40-character value is in the builder's return message and in `git log -1` on the branch. |

All gates below were run with HEAD at `80d34a0a67361c9e0e5d9efc9e5179f258eb61dd` and a clean `git status`.

## Changed files (whole branch vs base `cdedf5a2`, excluding files the merge brought in unchanged from `19a35db0`)

| File | Reason |
| --- | --- |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | Merge resolution. Takes the incoming full-screen structure (topbar removed). `#view-switch` is re-homed as its own `.ov-pill` in `.map-overlay.ov-top-left`, directly after `.ov-actions`. `#view25d-host` is kept in `#map-pane`. `#view25d-notice` moves into `.map-overlay.ov-top-centre` as an `.ov-pill`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | Merge resolution. The incoming layout is kept verbatim, plus one 18-line block that restates the view-switch and view25d rules for the floating-pill layout: a dark pill switcher, and an edge-to-edge absolute canvas host at z-index 1, under the overlays (5) and the toggle (9). There is still no trailing LF (2d-gate asset-identity rule). |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Auto-merged, no manual edit. Reviewed semantically: it differs from `19a35db0` only by the 141 lines of the 2.5D mount/switch path from `cdedf5a2`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | +14 lines in `getDiagnostics()`, read-only. Adds a `viewport` field (container CSS size, drawing-buffer size, pixel ratio, camera aspect) so the driver can prove resize correctness. No behaviour change. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-fullscreen-sync/drive-view25d-fullscreen-sync.mjs` | New CDP driver: G1–G8 + F1. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh` | New native-Linux runner (scratch fixture, own XDG, woodland seed, refuses an evidence dir inside the repo). |
| `Docs/Handoffs/Multi2D-View25DFullscreenSync-20261202/BUILDER-RESULT.md` | This handoff. |

The diff after the merge (`01cd0fc3..80d34a0a`) touches only `adapter.js` (+14) and the two new test files (+742).

The merge brought in every `19a35db0` file unchanged: `renderer-svg.js` (46% ring, `CROP_RING_SOFT_OPACITY = '0.46'`), `minimap.js`, `panels/**`, `tutorial/**`, `store.js`, `commands.js`, `dialogs/**`, `tests/**`, `specs/**` and the 2d-sim handoff docs. A byte-compare against `19a35db0` confirmed `renderer-svg.js`, `minimap.js`, `fell-draft.js`, `inspector.js`, `tutorial/runner.js` and `store.js` are identical.

## Conflict resolutions

1. **`multi.html`.** The only conflict hunk was the topbar. I took the incoming `<h1 id="page-title" class="sr-only">` and dropped the whole `<header class="topbar">`. The topbar's other controls already exist in the incoming layout (status pill, details dialog), so nothing else was lost. The switcher block keeps its ids, classes, `role="group"`, `aria-label`, `aria-pressed` and `data-view-mode`; only `ov-pill` was added to its classes.
   - **Placement choice:** the switcher sits in its own row under `.ov-actions` rather than on the same row. At 1280×720 with Money On, the action row and the status pill already nearly meet (the 2d-sim R3.2 note), so a same-row pill would collide. It stays inside the single floating `.ov-top-left` group.
2. **`#view25d-notice`.** It moved from a free-floating `top: 10px` box, which would overlap the top-left and top-right pills, into the existing `.ov-top-centre` overlay column, next to the tutorial prompt and alerts. It is still inside `#map-pane` and still sits above the canvas.
3. **`multi.css`.** I kept all of 19a35db0's full-screen rules. I dropped cdedf5a2's topbar-styled `.view-switch` rules and the absolute notice rule, and re-expressed them for the floating pills. `#map-hover-tag` is now hidden in 2.5D too, because it is an SVG-only hover.
4. **`main.js`.** Auto-merged. The 2.5D path survived: `switchViewMode`, the dynamic `import('./map/view25d/adapter.js')`, the WebGL2-failure and context-loss fallbacks, `svgRenderer.destroy()` and remount. `byId('view-switch')`, `#view-mode-2d` and `#view-mode-25d` all resolve in the new DOM.

## Resize design (packet §5.3)

`render()` in the adapter already calls `updateFrustum()`, which sets the camera left/right from `w/h` and calls `renderer.setSize(w, h, false)`. `main.js` (the incoming layout) already has a `ResizeObserver` on `#map-pane` that calls `mapRenderer.render(...)` on the next animation frame. Collapsing or expanding `#side` resizes `#map-pane`, so the active 2.5D renderer is re-sized with no new code. Following the packet's condition ("if render() does not call updateFrustum()"), I added **no** extra ResizeObserver.

The CSS keeps the canvas box at the pane size at all times (`position: absolute; inset: 0; width/height: 100%`).

A mutation test proves G4 is sensitive to this path. With `updateFrustum()` temporarily removed from `render()`, G4 failed at both viewports: the drawing buffer stayed at 1600×1080 and 990×720 after collapsing. The log is in the evidence folder at `mutation-g4/`; the source was restored and rebuilt before the final runs.

## Gates (measured at `80d34a0a`, final run 2026-12-02 13:51–13:54 UTC; host load average 13.5 from other lanes)

| # | Gate | Result | Measured |
| --- | --- | --- | --- |
| 1a | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` (SDK 8.0.134 from `~/.dotnet`) | **PASS** | 0 Warning(s), 0 Error(s), 9.88 s |
| 1b | `dotnet build … -c Release` | **PASS** | 0 Warning(s), 0 Error(s), 13.48 s |
| — | `.p0ref` four-value check | **PASS** | dll = `.sha256` record = provenance `dllSha256` = `9a99f78131a3…34b3`; `p0QualifiedTree=f212c8f6…`. Not rebuilt and not copied. |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh <evidence>` | **PASS** | OVERALL PASS, 0 failed, 17/17 gates, 116 s. Z01 server stopped on SIGINT, Z02 stderr empty. |
| 3·G1 1920 / 1280 | Switcher home | PASS / PASS | `#view-switch` is in `.ov-top-left`, its own `.ov-pill` directly after `.ov-actions`. 209×40 px @(8,58) / 183×38 px @(8,54). bg `rgba(12,23,37,0.8)`, radius 10 px. `.topbar`/`<header>` = false, full-width top bars 0, pill overlaps 0. Widest top-left pill 38.7% / 61.4% of the pane. Notice is in `.ov-top-centre` and hidden. |
| 3·G2 | Geometry, panel open | PASS / PASS | Canvas 1600×1080 / 990×720 at (0,0) equals the pane. Top offset 0.0 px, height 100.0% of the pane, width 100.0% of the pane = 83.3% / 77.3% of the window (min 75%). Edge gap 0.0 px, 1 canvas. |
| 3·G3 | Geometry, panel collapsed | PASS / PASS | Canvas 1920×1080 / 1280×720 at (0,0): top 0.0 px, height 100.0%, width 100.0% of the window (min 95%), edge gap 0.0 px. |
| 3·G4 | Resize correctness | PASS / PASS | Open → collapsed → re-opened: CSS = adapter container = drawing buffer = canvas attribute (1600→1920→1600 / 990→1280→990, pixel ratio 1, cap 2). Camera aspect 1.4815 / 1.7778 / 1.4815 and 1.3750 / 1.7778 / 1.3750, error 0.000%. 100 edge pixels sampled per state: 0 white, 0 transparent. |
| 3·G5 | Switch integrity | PASS / PASS | 3 round trips 2D→2.5D→2D, 0 differences across 14 snapshot keys. Kept: selected tree, Crop marks, 2 pending orders (revision 3), local draft id, lens `regeneration`, page marker and `performance.timeOrigin` (no reload). |
| 3·G6 | No leak | PASS / PASS | After each return to 2D (forced GC via CDP): host children 0, diagnostics null, WebGL contexts created 1/2/3, alive 0, alive-not-lost 0, attached 0. After the final (4th) teardown: created 4, alive 0. |
| 3·G7 | Interaction & overlay layering | PASS / PASS | 11/11 pills/cards on top of the canvas. 85/85 and 66/66 open map points reach the canvas. 5 overlay wrappers have `pointer-events: none`; z-index host 1 < overlay 5 < toggle 9. Orbit drag changed azimuth 22°→−31.33° / 22°→−58° with the selection unchanged. With the inspector collapsed, a 2.5D click on R1-87 / R1-115 selected it and re-opened the inspector (header "Rack 1 · Tree 87" / "Rack 1 · Tree 115"). Competitor gate: locked (note shown, 0/5 enabled) → Crop → unlocked (5/5) → tick goes into the draft → un-Crop → locked again. |
| 3·G8 | Clean console | PASS / PASS | Console/page errors 0, CSP 0, 404/5xx/failed loads 0 |
| 3·F1 (1280) | SVG fallback, WebGL disabled | PASS | `isWebGL2Available()` = false. A 2.5D click shows the notice "2.5D Stand view unavailable (WebGL2 unavailable) — staying in 2D Map." 2D stays pressed, the host is hidden with 0 children, 538 SVG crowns are drawn, and a crown click selects R1-109. 0 errors. |
| 3·refusal | Evidence dir inside the repo | **PASS** | Runner exit 2 "STOP: evidence dir is inside the repository". The driver alone also exits 2. |
| 4 | `EDGE=/tmp/ccf-chromium.sh tests/screen-polish-ui/run-fullscreen-regression-linux.sh <evidence>/fullscreen-regression` | **PASS** | OVERALL PASS, 0 failed, 49 s. 1920×1080: G1–G8 PASS (map 1080/1080 = 100%, width 83.3% / 100%, nav 138×106, Approve → Execute → 2 felled, advance to Year 1, 0 console/CSP/404). 1280×720: G1–G8 + M1 PASS (77.3% / 100%). The same suite also passed on the merge commit `01cd0fc3` before any implementation commit (`fullscreen-regression-merge/`). |

**Invocation note for gate 4:** `run-fullscreen-regression-linux.sh` is committed upstream as mode 100644, so a direct `./…` call gives "Permission denied". I ran it as `bash tests/screen-polish-ui/run-fullscreen-regression-linux.sh …`, which is the same script with the same `EDGE` wrapper. The new runner is also 100644 (the repo has `core.fileMode` off, as for its sibling runners); run it with `bash`.

## Screenshots (1920×1080, 2.5D active, external evidence folder)

- `/home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202/view25d-fullscreen-panel-open-1920x1080.png`
  (sha256 `68b33a77b401f2fd88b774f720a083b0017d7a5c369bd2b6c025ea8fd82cabfe`, 534,659 B)
- `/home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202/view25d-fullscreen-panel-collapsed-1920x1080.png`
  (sha256 `c3dc87b82cbe7610760512d642950d196c9de904ccbbdfef0ebdf388969cc8d0`, 439,202 B)

I inspected both. There is no header bar, and the `2D Map | 2.5D Stand` pill sits under New / Saves / History / Learn / ⋯. The canvas fills the pane edge to edge with no white band. When the panel collapses, the stand re-centres at the same scale, with no stretching.

## Commands used (from the worktree, `Tools/MultiRackSitkaP1Lab`)

```bash
export PATH="$HOME/.dotnet:$PATH"; export DOTNET_ROOT="$HOME/.dotnet"; export PATH="$HOME/.local/share/vite-plus/bin:$PATH"
git merge --no-ff --no-commit 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901   # then hand resolution + commit 01cd0fc3
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
bash tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh /home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202
printf '#!/bin/sh\nexec "%s" --no-sandbox "$@"\n' "$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome" > /tmp/ccf-chromium.sh && chmod +x /tmp/ccf-chromium.sh
EDGE=/tmp/ccf-chromium.sh bash tests/screen-polish-ui/run-fullscreen-regression-linux.sh /home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202/fullscreen-regression
```

The exact helper scripts (merge resolution, build, final gates, mutation, scope check) are archived in `<evidence>/scripts/`.

## External evidence folder contents

`/home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202/`:
- both PNGs;
- `view25d-fullscreen-sync.log` + `.console.log` and `view25d-fullscreen-sync-summary.json`;
- `fullscreen-regression/` (run.log, summary JSON, 4 PNGs) + `fullscreen-regression.console.log`;
- `fullscreen-regression-merge/` (the same suite run on the merge commit);
- `build/` (Debug/Release/module-graph logs: the `final-*` files are from the final run, the `premerge-commit-*` files are the build of the resolved merge tree before the commit);
- `final-gates.log`;
- `mutation-g4/`;
- `scripts/`.

Capability URLs are redacted in every log (checked: 0 occurrences of `/s/<64-hex>/`).

## Not verified

- No real GPU. WebGL2 ran on SwiftShader (headless Chromium 159 under WSL), with no hardware GPU, Edge or Windows browser. `devicePixelRatio` was 1 throughout; the pixel-ratio cap of 2 is asserted in the code path, but no HiDPI display was exercised.
- WebGL context-loss auto-return to 2D was not re-triggered in this task. The code path is unchanged from `cdedf5a2`, and only the notice moved (it is still `#view25d-notice` and still set by the same `showView25dNotice`).
- Not run, by instruction: `selftest.sh`, `build/2d-gate.sh`, Unity, Core/save sweeps, `ui-smoke-multiarea.sh`, legacy 2D UI smoke suites, the `tests/view25d-assets` and `tests/view25d-slice` suites, and the floating-tutorial, tutorial-flow and crop-ring drivers brought in from 2d-sim.
- I did not run the 2d-gate asset-identity check (`s0a-multi-asset-identity.json`). The no-BOM / no-CR / no-trailing-LF rules were checked by hand on `multi.html` / `multi.css`, but any pinned hash of those files in that JSON will differ, by design, since both files changed in this merge.
- I did not check Money On together with 2.5D, or the tutorial dock while 2.5D is active.

## Residual risk

- At 1280×720 the `.ov-top-left` column is now one row taller (the switcher pill is about 38 px). A long running tutorial card in the same column has about 46 px less vertical room before its own scroll starts (`max-height: calc(100% - 96px)` is unchanged). The floating-tutorial drivers were not re-run here.
- In 2.5D, the 2D-only overlays (lens bar, tool pill, overlay select, legend) stay visible, as they were on `cdedf5a2`. Their effect on the 3D scene is whatever the adapter already supported; this task did not change that.
- The 2.5D resize relies on main.js's `#map-pane` ResizeObserver (`reframe`), which returns early when `!state.woodlandChosen`. Today you cannot reach 2.5D on a blank start, because CSS hides the switcher until a woodland is chosen. If that changes, a resize before choosing a woodland would not re-size the 2.5D buffer until the next render.
- `s0a-multi-asset-identity.json` may need its pins refreshed for `multi.html` / `multi.css` when an integrator runs the full 2d-gate (see Not verified).

## Hard-limit confirmations

- No commit, merge or push to `integration/2d-sim` or `main`. No PR was created and no review branch was created.
- Zero edits to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Tools/MultiRackSitkaLab/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, `map/view25d/assets/**`, `map/view25d/geometry.js`, the three.js vendor files, `map/contract.js` (the 9-method `MAP_RENDERER_METHODS` contract is unchanged) or the frozen baselines. `git diff --name-only cdedf5a2 80d34a0a` over those paths is empty.
- There is no forestry or money math in JavaScript, no new package, no force-push and no history rewrite. `build-p0-core-ref.sh` was never run.
