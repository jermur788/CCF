INTEGRATION DECISION: APPROVED

# Independent Integration Review — 2.5D Full-Screen Layout Sync

- **Routing decision:** `d2v25dfullsync-review-20261202T140110Z` · **Attempt:** `att-2v25dfullsync-review-01`
- **Review date:** 2026-12-02 UTC
- **Reviewer:** Independent read-only review sub-agent (Gemini 4 Neon, fresh conversation context with no parent history; read-only instructions enforced, no production edits made; independence asserted by routing and fresh session, not filesystem isolation)
- **Candidate SHA reviewed:** `2538a613238393379a74bfe3aaef114e7a8fcc64` (`origin/feat/multi-2d-view25d-fullscreen-sync-20261202-v1`)
- **Merge commit:** `01cd0fc3035137bd913d108fa3ae7e117a0fb074` (1st parent `cdedf5a284269c65cda4f9e6a0b7983dd2671578`, 2nd parent `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`)
- **Review worktree:** `/home/jer/ccf-worktrees/multi-2d-view25d-fullscreen-sync-review-20261202`
- **Review branch (docs-only):** `review/multi-2d-view25d-fullscreen-sync-20261202-v1`
- **External evidence (builder):** `/home/jer/Development/CCF-Multi-2D-View25D-FullscreenSync-Evidence-20261202`
- **External evidence (reviewer reproduction):** `/tmp/ccf-review-view25d-fullscreen-sync-20261202`

## 1. Per-gate verification table (independent reviewer measurements)

All commands were executed inside `/home/jer/ccf-worktrees/multi-2d-view25d-fullscreen-sync-review-20261202/Tools/MultiRackSitkaP1Lab` at `HEAD = 2538a613238393379a74bfe3aaef114e7a8fcc64` with `DOTNET_ROOT="$HOME/.dotnet"` (`dotnet 8.0.134`), Linux `node v26.14.0`, and Playwright Chromium `159.0.8154.6` (SwiftShader WebGL2). `build/build-p0-core-ref.sh` was never run.

| Gate | Command | Reviewer measured numbers | Status |
| --- | --- | --- | --- |
| `.p0ref` integrity | `sha256sum .p0ref/* && cat .p0ref/*.sha256 .p0ref/provenance.txt` | `SitkaLab.Core.dll` = `.sha256` = `provenance.txt dllSha256` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; `p0QualifiedTree=f212c8f64fb28b83aa870c7b5b7c72e03051e46a` | **PASS** |
| Build (Debug) | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | `0 Warning(s)`, `0 Error(s)`, `11.99 s` (`TreatWarningsAsErrors=true`, SDK `8.0.134`) | **PASS** |
| Build (Release) | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `0 Warning(s)`, `0 Error(s)`, `7.50 s` | **PASS** |
| Module graph | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` | **PASS** |
| Targeted 2.5D sync driver (overall) | `bash tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh /tmp/ccf-review-view25d-fullscreen-sync-20261202/targeted` | `OVERALL PASS (0 failed)`, 17/17 gates, `88 s`, `Z01` server stopped on SIGINT, `Z02` server stderr empty, exit `0` | **PASS** |
| ↳ G1 Switcher home (1920 / 1280) | *(targeted driver)* | `#view-switch` in `.map-overlay.ov-top-left`, own `.ov-pill` directly after `.ov-actions`: `209x40px @(8,58)` / `183x38px @(8,54)`, bg `rgba(12, 23, 37, 0.8)`, radius `10px`; `.topbar`/`<header>` `false`, full-width top bars `0`, overlaps `0`, widest top-left pill `38.7%` / `61.4%` of pane (6 pills); `#view25d-notice` in `.ov-top-centre` & hidden | **PASS** |
| ↳ G2 Geometry, panel open (1920 / 1280) | *(targeted driver)* | Canvas `1600x1080@(0,0)` / `990x720@(0,0)` == pane: top offset `0.0px`, height `100.0%` of pane, width `100.0%` of pane / `83.3%` / `77.3%` of window (min 75%), max edge gap `0.0px`, `1` canvas | **PASS** |
| ↳ G3 Geometry, panel collapsed (1920 / 1280) | *(targeted driver)* | Canvas `1920x1080@(0,0)` / `1280x720@(0,0)` == pane: top offset `0.0px`, height `100.0%`, width `100.0%` of window (min 95%), max edge gap `0.0px`, `1` canvas | **PASS** |
| ↳ G4 Resize correctness (1920 / 1280) | *(targeted driver)* | Open→collapsed→re-opened: CSS == container == drawing buffer == canvas attr (`1600→1920→1600` / `990→1280→990`, `pixelRatio=1`, cap 2); camera aspect `1.4815/1.7778/1.4815` and `1.3750/1.7778/1.3750` (err `0.000%`, buffer aspect err `0.000%`); `100` edge pixels sampled per state: `0` white, `0` transparent | **PASS** |
| ↳ G5 Switch integrity (1920 / 1280) | *(targeted driver)* | 3 round trips `2D→2.5D→2D`: `0` differences across all 14 snapshot keys (selected `R1-116` / `R1-109`, crop marks, 2 pending Work Plan orders rev 3, local draft `MA-A-0119` / `MA-A-0099`, lens `regeneration`, page marker & `timeOrigin` unchanged — no reload) | **PASS** |
| ↳ G6 No leak (1920 / 1280) | *(targeted driver)* | After each of 3 returns to 2D (forced GC): host children `0`, diagnostics `null`, contexts created `1/2/3`, alive `0`, alive-not-lost `0`, attached `0`. Final 4th teardown: created `4`, alive `0`, host children `0` | **PASS** |
| ↳ G7 Interaction & overlay layering (1920 / 1280) | *(targeted driver)* | `11/11` pills/cards on top of canvas; `85/85` & `66/66` open map points reach canvas; `5` overlay wrappers `pointer-events:none=true`; `z` host `1` < overlay `5` < toggle `9`; orbit drag azimuth `22°→-31.33°` / `22°→-58°` (selection unchanged); collapsed click on `R1-87 @(961,591)` / `R1-115 @(623,403)` selected & opened inspector (`Rack 1 · Tree 87` / `Rack 1 · Tree 115`); Crop Tree toggle & competitor gate locked (`0/5`) → unlocked (`5/5`, tick→draft `true`) → relocked (`0/5`) | **PASS** |
| ↳ G8 Clean console (1920 / 1280) | *(targeted driver)* | Console/page errors `0`, CSP violations `0`, 404/5xx/failed loads `0` | **PASS** |
| ↳ F1 SVG fallback, WebGL disabled (1280) | *(targeted driver)* | `isWebGL2Available()=false`; 2.5D click shows visible notice `"2.5D Stand view unavailable (WebGL2 unavailable) — staying in 2D Map."`; 2D stays pressed, host hidden (`0` children), `538` SVG crowns, click selects `R1-109`; `0` console/CSP/HTTP errors | **PASS** |
| Refusal guard (in-repo evidence dir) | `bash tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh "$PWD/tmp-should-refuse"` | Exit `2`, stderr `STOP: evidence dir is inside the repository` (empty dir cleaned up; see NIT F-02) | **PASS** |
| Full-screen regression net | `EDGE=/tmp/ccf-chromium-review.sh bash tests/screen-polish-ui/run-fullscreen-regression-linux.sh /tmp/ccf-review-view25d-fullscreen-sync-20261202/fullscreen-regression` | `OVERALL PASS (0 failed)`, `49 s`, exit `0`. 1920×1080 G1–G8 PASS (height `100.0%`, width `83.3%`/`100.0%`, nav `138x106`, Approve→Execute 2 felled, Advance Year 1, `0` errors). 1280×720 G1–G8 + M1 Money On PASS (height `100.0%`, width `77.3%`/`100.0%`, `0` raw IDs, `0` errors) | **PASS** |
| External screenshots (1920×1080) | Visual inspection of both builder PNGs + sha256 match against reviewer reproduction | Both are genuine 1920×1080 full-screen 2.5D renders (panel open `534,659 B`, sha256 `68b33a77b401f2fd88b774f720a083b0017d7a5c369bd2b6c025ea8fd82cabfe`; panel collapsed `439,202 B`, sha256 `c3dc87b82cbe7610760512d642950d196c9de904ccbbdfef0ebdf388969cc8d0`). No header bar, edge-to-edge canvas, clean re-centering, no stretching/clipping/white gap; reviewer run reproduced identical hashes | **PASS** |
| Diff scope, merge & invariants | `git rev-list --parents -n 1 01cd0fc3`, `git diff cdedf5a2 2538a613`, `git diff 19a35db0 2538a613`, `git ls-remote origin` | 55 files changed vs `cdedf5a2`; `0` protected-path hits; post-merge commits touch only 4 files (`adapter.js` +14, 2 test files, `BUILDER-RESULT.md`); `multi.html` (+7) & `multi.css` (+18) vs `19a35db0` contain only switcher/host/notice/canvas rules (no BOM, no CR, no trailing LF); `main.js` (+139/−2 vs `19a35db0`) contains only the 2.5D mount/switch/intent/frame path; `renderer-svg.js` (`CROP_RING_SOFT_OPACITY = '0.46'`), `minimap.js`, `panels/`, `tutorial/`, `store.js`, `commands.js`, `dialogs/` byte-identical to `19a35db0`; `MAP_RENDERER_METHODS` still exact 9 methods; no forestry/economy math added in JS; `origin/main` (`bdeb6a32…`) and `origin/integration/2d-sim` (`19a35db0…`) untouched | **PASS** |
| Read-only notice/blank-start probe | Custom read-only CDP probe (WebGL disabled, Money On at 1920×1080 & 1280×720) | Blank start: `data-blank-start=true`, `#view-switch` `display:none` (`0x0`). Notice visible at both viewports: 1920×1080 `(1072,58)..(1552,107)`, `0` overlaps; 1280×720 `(497,58)..(942,107)`, `266 px²` (`30x9px`) corner touch with `#lens-bar` `(8,98)..(527,138)` (see F-01); Money On `actStatusGap=-34px` confirms own-row switcher choice | **PASS (with NIT F-01)** |
| WebGL context-loss runtime trigger | *(not triggered at runtime)* | Code path in `main.js:73-78` and `adapter.js:584-588` inspected unchanged from `cdedf5a2`, but live `WEBGL_lose_context` auto-return was not exercised in browser | **NOT TESTED** |
| Hardware GPU / HiDPI (`dpr > 1`) | *(not available in WSL headless)* | Ran on SwiftShader WebGL2 at `devicePixelRatio=1`; `Math.min(window.devicePixelRatio || 1, 2)` verified by code inspection (`adapter.js:481`) | **NOT TESTED** |
| Floating-tutorial / crop-ring / 2d-gate asset-identity suites | *(out of scope per packet)* | Not executed; `s0a-multi-asset-identity.json` byte-equality was already retired in trunk (`no-BOM`/`no-CR`/`no-trailing-LF` verified directly on `multi.html` & `multi.css`) | **NOT TESTED** |
| G4 mutation run (removing `updateFrustum()`) | *(not mutated by read-only reviewer)* | Builder's archived `mutation-g4/` log inspected (showed G4 FAIL at both viewports with `22.656%` aspect error at 1280×720); reviewer did not mutate production files | **NOT TESTED** |

## 2. Explicit judgement on the four deviations

1. **`#view25d-notice` moved from `#map-pane` top-fixed box into `.map-overlay.ov-top-centre` — ACCEPTED (with NIT F-01).**
   - Moving `#view25d-notice` into `.map-overlay.ov-top-centre` (`multi.html:606`, `multi.css:1333`) keeps it inside `#map-pane` above the z-index 1 canvas (at z-index 5) and prevents the severe collision the old `left: 50%; top: 10px` positioning would have caused against `.ov-actions` and `.ov-status`.
   - Both fallback paths (`showView25dNotice()` in `main.js:29-34,59,75,84`) target `#view25d-notice`; the WebGL2-unavailable notice was verified live at 1920×1080 (`(1072,58)..(1552,107)`, `0` pill overlaps) and 1280×720 (`(497,58)..(942,107)`).
   - At 1280×720 with the inspector open, the wrapped 2-line notice touches the top-right corner of `#lens-bar` (`Habitat` button margin) by `30×9 px` (`266 px²`). This inherits `.ov-top-centre`'s pre-existing `19a35db0` geometry (`multi.css:1121`: `top: 58px; right: 48px; max-width: min(30rem, 45%)`, which already overlapped `#lens-bar` by `30×36 px` on `19a35db0` before `#view-switch` pushed `#lens-bar` down), leaves all controls usable and text legible, and is recorded as a non-blocking `NIT` (F-01).

2. **`#view-switch` placed on its own row under `.ov-actions` rather than beside it — ACCEPTED.**
   - Direct measurement at 1280×720 with Money On showed `.ov-actions` ending at `x=386` and `.ov-status` starting at `x=353` (`actStatusGap = -34 px`). Placing the `183 px` switcher on the same row as `.ov-actions` would have heavily collided with `.ov-status`.
   - On its own row directly beneath `.ov-actions` (`209×40 px @(8,58)` at 1920×1080; `183×38 px @(8,54)` at 1280×720), `#view-switch` has `0 px` overlap with all other pills, uses the matching dark semi-transparent `.ov-pill` aesthetic, reads visually as one cohesive top-left floating cluster, and leaves the 2.5D stand completely unobstructed in both 1920×1080 screenshots.

3. **No `ResizeObserver` added to `adapter.js` (+14 diagnostics-only lines) — ACCEPTED.**
   - `BUILDER-PACKET.md` §4 explicitly specified adding a `ResizeObserver` inside the adapter only if `render()` did not call `updateFrustum()`.
   - Code inspection confirms `adapter.js:612` (`render()`) already calls `updateFrustum()` (`adapter.js:104-114`, which recomputes camera frustum and calls `renderer.setSize(w, h, false)`), and `main.js:2084-2108` already attaches a `ResizeObserver` on `#map-pane` that calls `mapRenderer.render(buildMapFrame({ mapOnly: true }))` on the next animation frame.
   - Commit `51f6d9b1` adds only 14 read-only lines inside `getDiagnostics()` (`adapter.js:751-764`) with zero behavioural changes, and Gate G4 passed with `0.000%` aspect error and `0/100` white/transparent edge pixels across open → collapsed → re-opened transitions at both 1920×1080 and 1280×720.

4. **Switcher hidden until a woodland is chosen (and `reframe()` gated on `state.woodlandChosen`) — ACCEPTED.**
   - Verified against `19a35db0`: both the blank-start CSS rule (`multi.css:1234`, `.workspace[data-blank-start] .ov-top-left > :not(.ov-actions):not(.tutorial-dock)`) and the `reframe()` early return (`main.js:2088`, `19a35db0:1951`) are pre-existing `19a35db0` behaviour from Screen Polish R1, not a new gap introduced by this sync.
   - Confirmed live on blank start (`data-blank-start=true`, `#view-switch` `display: none`). Hiding the view switcher until a woodland is chosen is consistent with hiding lenses, tools, legend, and navigation when no woodland is loaded, and ensures an active 2.5D canvas cannot exist while `state.woodlandChosen` is false.

## 3. Findings

No **BLOCKER** or **SHOULD** findings were identified. Three optional **NIT** observations are logged for completeness:

| ID | Severity | Location | Reachable case & evidence | Optional future improvement |
| --- | --- | --- | --- | --- |
| **F-01** | **NIT** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1121,1333` | At 1280×720 with inspector open (pane 990 px) and WebGL2 disabled, the 2-line `#view25d-notice` (`(497,58)..(942,107)`) overlaps the top-right corner of `#lens-bar` (`(8,98)..(527,138)`) by `30×9 px` (`266 px²`). Inherits pre-existing `19a35db0` `.ov-top-centre` width (`45%`); text is legible and `Habitat` remains clickable at centre. Zero overlap at 1920×1080. | Constrain `.view25d-notice.ov-pill` `max-width` under `@media (max-width: 1599px)` (e.g. `min(25rem, 410px)`). |
| **F-02** | **NIT** | `Tools/MultiRackSitkaP1Lab/tests/view25d-fullscreen-sync/run-view25d-fullscreen-sync-linux.sh:26-27` and `drive-view25d-fullscreen-sync.mjs:59-64` | Both scripts run `mkdir -p` / `mkdirSync` before checking whether the resolved path is inside the repository; passing a nonexistent in-repo path exits `2` as required but leaves an empty directory behind. Matches existing sibling runners (`run-fullscreen-regression-linux.sh`, `run-crop-ring.sh`). | Resolve parent path before creating the directory, or `rmdir` on refusal. |
| **F-03** | **NIT** | `Tools/MultiRackSitkaP1Lab/tests/view25d-fullscreen-sync/drive-view25d-fullscreen-sync.mjs:613-625` | Gate `F1` checks `#view25d-notice` visibility (`width > 0 && height > 0`) but does not check overlap with other visible pills while the notice is shown (so F-01 was only caught by the reviewer's separate probe). | Add a pill-overlap check to `F1` if `.ov-top-centre` spacing is tightened later. |

## 4. What could not be verified

- **Hardware GPU / Windows Edge / HiDPI (`devicePixelRatio > 1`):** Executed on WSL headless Chromium 159 with SwiftShader WebGL2 at `dpr=1`.
- **Live WebGL2 context-loss auto-return:** `onContextLost` path (`main.js:73-78`, `adapter.js:584-588`) was inspected unchanged from `cdedf5a2`, not triggered live.
- **Other suites out of scope for this review:** `selftest.sh`, Unity, Core/save sweeps, `ui-smoke-multiarea.sh`, `tests/view25d-assets`, `tests/view25d-slice`, floating-tutorial drivers (including 1280×720 tutorial card scroll height with the extra 44 px top-left switcher row), and `tests/map-ring-polish`.
- **Live mutation test of G4:** Inspected the builder's `mutation-g4/` log rather than mutating production files in the read-only review worktree.

## 5. Read-only & branch hygiene confirmation

- Zero edits were made to any tracked production, test, or specification file.
- The only tracked file added is this decision document on `review/multi-2d-view25d-fullscreen-sync-20261202-v1`.
- Nothing was merged, no pull request was created, the feature branch `feat/multi-2d-view25d-fullscreen-sync-20261202-v1` was not modified, and nothing was pushed to `integration/2d-sim` or `main`.
