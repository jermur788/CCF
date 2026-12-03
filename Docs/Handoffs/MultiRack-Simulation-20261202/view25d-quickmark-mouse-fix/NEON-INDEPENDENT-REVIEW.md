# CCF-2D-25D-QUICKMARK-20261202: Independent Review (Gemini 4 Neon)

## INTEGRATION DECISION

**APPROVED** (for integration of candidate `78857058ba44554a651df0ca7e89b62270534654` / code commit `684c896cbd7f3993ce654c27a934df9920984790` into the target integration branch for the browser-lab scope reviewed below).

No `BLOCKER` or `SHOULD` defects were found in static code review, back-to-back real X11 (`Xvfb` + `xdotool`) reproduction, adversarial real-input gestures, or the full `run-mg-linux.sh` suite (168/168 PASS across 1920×1080 and 1280×720 with 1,440-tree perf parity). Five non-blocking `NIT` items are recorded below for awareness.

**Owner acceptance is NOT claimed.** Real X11 XTEST input confirms the X-server → Chromium → Blink path, not a human hand on a physical mouse on the owner's desktop. Owner physical-mouse playtest acceptance remains open.

---

## Review Metadata, Freshness, and Exact Reviewed Target

- **Reviewer:** Gemini 4 Neon (independent read-only reviewer on source; sole write is this review document on the review branch).
- **Session freshness & independence:** Started in a fresh isolated T3 Code conversation (`473b92a4-0fcc-4c9f-9802-92b830b150c6`) with a fresh isolated worktree. Inputs received: owner requirements, exact base/candidate SHAs, allowlist/protected paths, and host environment notes. The author's handoff (`OPUS-IMPLEMENTATION-RESULT.md`) was read **last**, only after completing static code review, base-vs-candidate real X11 reproduction, adversarial real-input tests, and the full 168-gate suite.
- **Claim:** https://github.com/jermur788/CCF/issues/904

| Artifact / Ref | Exact 40-char SHA | Notes |
|---|---|---|
| Base (APPROVED) | `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357` | Verified merge-base with candidate |
| Code + tests commit | `31d8bd5e6cc3f5ae99e29efd294fab17428b31f0` | Source and test implementation |
| Code/test tip (diagnostics follow-up) | `684c896cbd7f3993ce654c27a934df9920984790` | SP-24 diagnostics + DLL sha256 logging |
| Candidate branch HEAD (`feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1`) | `78857058ba44554a651df0ca7e89b62270534654` | Docs-only handoff on top of `684c896c` |
| Protected `origin/main` (unchanged) | `bdeb6a324acaf4129c10fb0846faac8b64974360` | Untouched |
| Protected `origin/integration/2d-sim` (unchanged) | `4aa74016c134e4527628982646f6cdea01eb7f5d` | Untouched |
| `p0ref-seed/SitkaLab.Core.dll` | sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Verified before build |
| Built Base `sitkap1-ui.dll` (Debug) | sha256 `7d99e3babf7b9bbd4fb23946ef48f8d0dfcf7fc8078431398a98a5910fbe1abe` | Built from clean sparse clone at `a9e9ec76` |
| Built Candidate `sitkap1-ui.dll` (Debug) | sha256 `ab951221deb2781e81e335cbf32754842639f0cb80c717b914b39cc410260ec9` | Built from clean sparse clone at `78857058` |

---

## Scope & Contract Audit

Diff `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357..78857058ba44554a651df0ca7e89b62270534654` touches exactly 9 files (8 code/test files through `684c896c`, plus `OPUS-IMPLEMENTATION-RESULT.md` in `78857058`):

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (allowlisted, narrow wiring in `handleQuickMark`)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/bidi-shim.mjs` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-selection.mjs` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/real-input-xdotool.mjs` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-mg-linux.sh` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-real-input-linux.sh` (allowlisted)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` (allowlisted)
- `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-quickmark-mouse-fix/OPUS-IMPLEMENTATION-RESULT.md` (allowlisted)

Verified negative checks:
- **Protected paths untouched:** `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `map/view25d/assets/**`, `Docs/Project/**`, `map/contract.js`.
- **9-method `MapRenderer` contract intact:** `adapter.js:1249-1260` exports the exact 9 contract methods (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`) plus `getDiagnostics`.
- **Zero JS forestry/money math:** Static inspection and `test-mg-units.mjs` guards confirm zero ecological/financial computation in JS; `main.js:1357-1386` routes exclusively to `onCrop()`, `onAddReference()`, and `removePending()` (never Approve or Execute).
- **Thresholds & press bookkeeping:** `adapter.js:17-61` keeps left button on 5 px end-offset (`DRAG_THRESHOLD_PX = 5`), sets right/middle to 10 px max excursion (`QUICK_MARK_TRAVEL_PX = 10`), and clears chords cleanly on `event.buttons === 0` (`kind: 'released'`) before calling `refreshCursorSoon()` (`adapter.js:855-864`).
- **Wheel swallowing:** `adapter.js:837,841,998` swallows `wheel` with `{ passive: false }` **only** while `presses.active && presses.active.button === 1` (middle button held), preventing page scroll when `OrbitControls.onMouseWheel` (`OrbitControls.js:1666`) returns early before `preventDefault()`.
- **Listener cleanup:** All 10 canvas listeners added in `mount()` (`adapter.js:838-843,897-900`) are removed and nulled in `destroy()` (`adapter.js:988-1010,1054-1059`).

---

## Findings

| ID | Severity | Location | Reachable Case & Evidence | Minimal Correction / Disposition |
|---|---|---|---|---|
| **F-01** | **NIT** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:613-620` | `tryQuickMark` falls back to a release-point raycast (`hitTestClientPoint(clientX, clientY)`, `pickedAt: 'release'`) when `pressPick` is not the selected tree. Confirmed under real X11 input (`ADV-03a`, `ADV-03b`): pressing middle-button on bare ground or unselected neighbor `MA-A-0035` and drifting 7 px (≤ 10 px) onto selected tree `MA-A-0031` dispatches `PendingFell` on `MA-A-0031`. Deliberately documented in `adapter.js:597` as edge-click forgiveness; never marks an unselected tree, never fires > 10 px (`ADV-01`), and never fires on stationary bare-ground/unselected clicks (`ADV-04`, `RI-08`). | Optional future tightening if strict press-origin gating is preferred: remove the `else` fallback so only `isSelected(pressPick)` dispatches. Non-blocking. |
| **F-02** | **NIT** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:44-50` | `createPressTracker().up(event)` does not check `event.pointerId === press.pointerId` (unlike `move(event)` on line 40). Benign for desktop Linux mouse (single `pointerId`), but on multi-touch a second finger lifting (`button === 0`) could terminate the first finger's press early. | Optional: guard `if (event.pointerId !== press.pointerId) return { kind: 'none' };` at top of `up(event)`. Non-blocking. |
| **F-03** | **NIT** | `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-quickmark-mouse-fix/OPUS-IMPLEMENTATION-RESULT.md:94` | Table row 3 summarizes the base `RI-05w` failure as `(wheel notch zooms 2 → 1.995)`. Both base and fix show `2 → 1.995` (0.25% drift dolly from the 5 px vertical mouse move in `RI-05d`); the actual cause of `RI-05w` failing on the base DLL is that the canvas `wheel` event was **not** `preventDefault()`ed (`wheelEv.every(e => e.prevented)` was `false`). | Docs wording precision only; the underlying test (`real-input-xdotool.mjs:355`) and fix are correct. Non-blocking. |
| **F-04** | **NIT** | `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs:439` and `OPUS-IMPLEMENTATION-RESULT.md:129` | Comment/handoff refers to `Chromium 148 and Firefox 159` (version labels appear transposed; Chrome for Testing on this host is `159.0.8154.6`). Does not affect test execution or the truthful `Firefox real-input: NOT RUN` disclosure. | Cosmetic text only. Non-blocking. |
| **F-05** | **NIT** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1365-1368` | When a quick mark on the selected tree arrives while `state.busy` or `!livingIn(areaId, treeId)`, `showAlert(..., { tier: 'info', id: 'quick-mark-not-sent' })` displays a non-blocking info banner and moves keyboard focus to `#alert` (`api.js:1171`). Helpful feedback vs silent drop; no state mutation. | Informational observation only. Non-blocking. |

---

## Independent Verification: Commands and Results

All external builds, clones, scripts, and logs were stored outside every repository in `/home/jer/Development/CCF-Multi-2D-View25dQuickmarkFix-NeonReview-20261203/`. Before using `/home/jer/.local/ccf-x11/wrap/Xvfb`, the shim and `env.sh` were inspected (user+mount namespace with overlay for `/usr/bin/xkbcomp` and private tmpfs for `/tmp/.X11-unix`).

### 1. Environment & Build Verification (SDK 8.0.134, `--disable-build-servers --no-incremental`)

| # | Command / Action | Host `uptime` at start | Exit | Observed Result |
|---|---|---|---|---|
| 1 | Verify `p0ref-seed/SitkaLab.Core.dll`, SDKs, Node, Chrome, X11 shims | `15:01:31 up 2:25, load 0.10, 0.59, 2.96` | 0 | `SitkaLab.Core.dll` sha256 `9a99f781…`; SDK `8.0.134`; Node `v26.13.1`; Chrome for Testing `159.0.8154.6`; `xdotool 3.20160805.1`; wrapped `Xvfb` verified. |
| 2 | Sparse `--shared` clone + Debug build of **Base** `a9e9ec76` (`dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers --no-incremental -p:P0CorePath=…`) | `15:11:45 up 2:35, load 2.62, 2.47, 2.85` | 0 | **0 Warning(s), 0 Error(s)** (00:01:34.49). DLL sha256 `7d99e3babf7b9bbd…`. |
| 3 | Sparse `--shared` clone + Debug build of **Candidate** `78857058` (same build flags) | `15:14:50 up 2:39, load 3.86, 3.26, 3.10` | 0 | **0 Warning(s), 0 Error(s)** (00:00:13.78). DLL sha256 `ab951221deb2781e…`. |

### 2. Back-to-Back Real X11 Input Reproduction (`Xvfb :95` + `xdotool`, `TMPDIR=/tmp/neonqm`)

| # | Command | Host `uptime` at start | Exit | Observed Result |
|---|---|---|---|---|
| 4 | `UI_DLL=<base DLL> XSERVER=xvfb XDISPLAY=:95 bash run-real-input-linux.sh <evid>/real-base verify` | `15:15:36 up 2:39, load 2.34, 2.98, 3.01` | **1** | **10 passed, 3 failed** — reproduced all three defects on base (`7d99e3babf7b9bbd`): `FAIL RI-05` (all four 6–9 px drifted clicks `7.21, 7.21, 7.21, 8.6 px` rejected as `drag`, 0 toggles), `FAIL RI-05w` (wheel event during middle press not `preventDefault()`ed), `FAIL RI-09` (cursor stuck on `"grab"` 3,029 ms after reversed-release chord). |
| 5 | `UI_DLL=<cand DLL> XSERVER=xvfb XDISPLAY=:95 bash run-real-input-linux.sh <evid>/real-cand verify` | `15:17:00 up 2:41, load 3.72, 3.43, 3.18` | **0** | **13 passed, 0 failed** on candidate (`ab951221deb2781e`): `RI-05` passed (`7.21, 7.21, 7.21, 8.6 px`, `pickedAt: press`), `RI-05w` passed (wheel prevented, 0.25% drift dolly only), `RI-09` passed (cursor restored to `"pointer"` 4 ms after `pointerup`, `heldButton: null`), `RI-10` 0 `pointercancel`. |

### 3. Independent Adversarial Real X11 Gestures (`Xvfb :96` + `xdotool`, Candidate DLL)

| # | Gesture (`adversarial-real-input.mjs`, `uptime` `15:20:39, load 0.57, 2.48, 2.90`, exit 0) | Observed Result |
|---|---|---|
| ADV-01 | Right drift 11.66 px (`[5,3]->[10,6]`), middle drift 13.0 px (`[2,6]->[5,12]`), right out-and-back 12.0 px (`[6,0]->[12,0]->[6,0]->[0,0]`) on selected tree | **PASS** — all three classified `drag`; right panned, middle dollied (`2 -> 1.988`), 0 toggles, `planRev` unchanged. |
| ADV-02 | Press right on edge of selected crown, drift 7 px off crown onto neighboring tree, release | **PASS** — `outcome=dispatched`, `pickedAt=press`, `travel=7 px`, `crop false -> true` (selected tree only). |
| ADV-03a / 03b | Press middle on bare ground (03a) or unselected neighbor `MA-A-0035` (03b) 7 px from selected crown, drift 7 px onto selected crown, release | **INFO (F-01)** — both dispatched `PendingFell` on selected `MA-A-0031` (`pickedAt=release`, `travel=7 px`). |
| ADV-04 | Stationary right-click and middle-click on bare ground with `MA-A-0031` selected | **PASS** — both `outcome=no-tree`, selection retained, 0 state changes. |
| ADV-05 | Right-click during 25 px left-drag on selected tree, both release orders (`L↓ drag R↓ R↑ L↑` and `L↓ drag R↓ L↑ R↑`) | **PASS** — 0 dispatches, `heldButton=null/null`, cursor over tree returns to `"pointer"`. |

### 4. Full Management-Graphics Suite (`run-mg-linux.sh`) + Module Graph

| # | Command | Host `uptime` at start | Exit | Observed Result |
|---|---|---|---|---|
| 6 | `BASELINE_DLL=<base DLL> VIEWPORTS="1920x1080 1280x720" REAL_INPUT=chromium XSERVER=xvfb XDISPLAY=:97 bash run-mg-linux.sh <evid>/mg-full` | `15:22:48 up 2:47, load 1.92, 2.74, 2.97` (end `15:39:43, load 5.30, 5.58, 4.69`) | **0** | **OVERALL: PASS (168 passed, 0 failed)**: `U01` 85 unit assertions PASS; `1920x1080` MG 47/0 + SP 26/0 (including `MG05-03`, `MGC-05`, `SP-20..SP-24`); `1280x720` MG 46/0 + SP 25/0 (including `MG05-03`, `MGC-05`, `SP-20..SP-24`); `MG-13` perf PASS (1,440 trees); `Z01/Z02` clean SIGINT & empty stderr on all 4 servers; `REAL X11 INPUT chromium` 13/0 PASS (`RI-09` 14 ms). |
| 7 | `node build/2d-gate/module-graph.mjs` (in candidate checkout) | `15:41` | **0** | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag`. |

#### Performance Parity (`MG-13`, 1,440 trees, 1920×1080, SwiftShader)

| Scene | Base `a9e9ec76` median / p90 / p99 ms | Candidate `78857058` median / p90 / p99 ms | Calls / Tris / Geo-Tex / Meshes / Instances / DOM (identical on both) |
|---|---|---|---|
| No selection | 1331.60 / 1448.80 / 1475.10 | 1217.30 / 1414.20 / 1435.10 | 33 / 606,434 / 42-13 / 90 / 15,962 / 19120-2 |
| Crop Tree selected | 1271.50 / 1401.80 / 1440.50 | 1294.00 / 1414.80 / 1439.00 | 43 / 607,386 / 47-13 / 96 / 16,092 / 19227-2 |
| Crop Tree selected, crowns reduced | 1390.40 / 1658.90 / 1833.10 | 1416.50 / 1570.90 / 1621.30 | 52 / 902,682 / 47-13 / 96 / 16,092 / 19227-2 |

#### Evaluation of Earlier Interrupted-Run Failures (`MG05-03`, `MGC-05`, `SP-24`)

- **`MG05-03` and `MGC-05`:** Both passed at 1920×1080 and 1280×720 in my full run. Neither touches pointer/quick-mark code (they test Approve work-plan transitions in unchanged `drive-mg.mjs`). The author's conclusion that they do not reproduce and are unrelated to this change is supported.
- **`SP-24`:** Passed at both 1920×1080 and 1280×720 (`[diag: cursor before chord "pointer", camera unchanged, pick after tree MA-A-0031]`), and the equivalent real X11 `RI-09` passed twice (4 ms and 14 ms after `pointerup`). Inspecting `OrbitControls.js:1453-1662` and `adapter.js:770` confirms the author's reasoning: `enableDamping` is `false`, `OrbitControls` stays in `ROTATE` with zero delta during a stationary chord, so camera drift cannot occur from the chord itself, and leaving the `SP-24` pass condition unchanged while adding read-only diagnostics in `684c896c` was the right call.

---

## Handoff Verification (`OPUS-IMPLEMENTATION-RESULT.md`)

- **SHAs:** All 40-char SHAs match live Git (`a9e9ec76…`, `31d8bd5e…`, `684c896c…`, `bdeb6a32…`, `4aa74016…`).
- **Counts:** 85 unit assertions, 168 total gates (73 at 1920×1080, 71 at 1280×720, 1 unit, 2 perf, 8 server checks, 13 real-input), 13/0 candidate vs 10/3 base real-input, 31 acyclic modules — all independently verified and exact.
- **Truthfulness & placeholders:** No placeholders, no premature acceptance claims, `NOT TESTED` section is honest and complete. Only two minor cosmetic NITs (`F-03` RI-05w description, `F-04` "Firefox 159" label).

---

## NOT TESTED

- **Physical hardware mouse / owner desktop playtest:** XTEST injects real X11 device events into Chromium's X11 source, but does not replace a physical mouse in the owner's hands. Owner acceptance remains open.
- **Firefox real-input (`bidi-shim.mjs` + `BROWSER=firefox`):** Firefox is not installed on this WSL2 host; `bidi-shim.mjs` was reviewed statically only and NOT executed.
- **Full desktop window manager / compositor & Xephyr:** Tested under `Xvfb` (no WM/compositor); Xephyr and native Linux Mint desktop sessions were not run.
- **Wayland-native Chromium (`--ozone-platform=wayland`), Windows, and macOS:** Not run (including Windows/macOS `contextmenu`-on-mouseup ordering).
- **Hardware GPU WebGL2:** SwiftShader software WebGL2 only.
- **Full `build/2d-gate.sh` (G0–G7) and Unity Editor/runtime:** Out of scope for this browser-lab task; NOT RUN.
- **Real X11 read-only Survey Inspection gesture:** Covered by CDP (`SP-12` PASS at both viewports) and static review of `main.js:1358`, not separately driven via xdotool.
