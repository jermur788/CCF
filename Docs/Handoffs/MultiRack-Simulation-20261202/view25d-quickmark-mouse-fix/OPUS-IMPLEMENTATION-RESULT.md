# CCF-2D-25D-QUICKMARK-20261202: real-mouse right/middle quick marks. Implementation result

**Role:** sole implementation writer (Claude Opus 5.5, `claudeAgent/claude-opus-5-5`). I took over on a second machine from the interrupted 2026-12-03 session. This is not a self-review, and it claims no acceptance. Next step: Gemini 4 Neon reviews the exact pushed candidate on a fresh thread and on the review branch `review/multi-2d-view25d-quickmark-mouse-fix-20261202-v1`.
**Status:** implemented and verified on native Linux (WSL2 Ubuntu, Xvfb + xdotool XTEST for real X11 input; Playwright Chrome for Testing 159 with SwiftShader WebGL2). Pushed, **not merged**, owner acceptance **not** claimed. **Unity NOT RUN** (out of scope: browser lab only).

## Amendment 1: click anywhere acts on the selected tree (owner decision, 2026-12-03)

After the first review, the owner played the build on the desktop and asked for a different rule: once a tree is selected, a right or middle click must take effect wherever the pointer is. The click still marks only the selected tree. Commit `3cfb3d7ff9614969931e6f6f479a863d6c16c047` implements this rule. Everything below this section describes the earlier rule at `684c896c` and remains valid history.

**The rule now:**
- In Select Tree mode, with a tree selected, a right click (Crop Tree) or middle click (Pending Fell) anywhere on the 2.5D canvas acts on that selected tree. "Anywhere" means over another tree, bare ground or sky.
- `tryQuickMark(button, travelPx)` no longer reads the pointer position. The request is built from `lastFrame.selection` (`areaId`, `id`).
- **Unchanged:**
  - Nothing happens with no tree selected (`no-selection`).
  - The gate is still Select Tree mode only.
  - Presses that travel more than `QUICK_MARK_TRAVEL_PX` (10 px) stay right-drag pan / middle-drag dolly.
  - `main.js` (not changed in this amendment) still re-checks that the request matches the selection, survey inspection, busy, batch and living state.
  - Engine refusals still show.
- The press-time pick (one raycast per press) is removed as dead code from `createPressTracker` and `onPointerDown`.
- As a consequence, an earlier requirement no longer holds: "unselected trees and bare ground do nothing". A right or middle click over an unselected tree now marks the selected tree, not the tree under the pointer. Review finding F-01 (release-point fallback) is moot.

**Files (`684c896c..3cfb3d7f`):**
- `src/Ui/multi/map/view25d/adapter.js`: the rule above.
- `tests/.../drive-selection.mjs`: SP-06 now asserts that with S selected, a right click over a different tree turns Crop on for S, a right click over bare ground turns it off, and the other tree and the selection stay unchanged.
- `tests/.../real-input-xdotool.mjs`: RI-08 does the same with real X11 right and middle clicks, over another tree and over bare ground.
- `tests/.../test-mg-units.mjs`: QM-U09 and QM-U10 updated; new QM-U12 guards that `tryQuickMark` never reads `hitTestClientPoint`, `treePickAt` or the client coordinates. 86 assertions.

**Results at `3cfb3d7f`** (evidence `/home/jer/Development/CCF-Multi-2D-View25dQuickmarkFix-Evidence-20261203/`; Debug DLL sha256 `ea6359e96e7a6ce290e8cba3cb39c6c52ea08d1e860cc928bb79d79dba9b10eb`):

| Check | Result |
|---|---|
| `BASELINE_DLL=<base> REAL_INPUT=chromium run-mg-linux.sh full-fix-3cfb3d7f` (16:27–16:50Z) | **OVERALL PASS (168 passed, 0 failed)**: U01 86 assertions; both viewports; perf PASS (identical calls / tris / instances to base); real input 13/0 |
| `run-real-input-linux.sh anywhere-ri-1` (fix DLL) | 13/0; RI-08: R1-31 selected, real right / middle clicks over tree MA-A-0030 and over bare ground act on R1-31, MA-A-0030 unchanged |
| The same new drivers against the **base** DLL (discrimination) | selection driver: SP-06, SP-20, SP-21, SP-21w, SP-24 FAIL; real input 9/4 (RI-05, RI-05w, RI-08, RI-09 FAIL) |
| `node build/2d-gate/module-graph.mjs` | PASS (31 modules, acyclic) |

The independent APPROVED verdict on `review/multi-2d-view25d-quickmark-mouse-fix-20261202-v1` (`e384de51`) covers `78857058`, **not** this amendment, so the amendment needs a fresh review. The owner has not accepted it yet.

**Correction to row 3 of "Commands and results" (review finding F-03).** The base RI-05w failure is that the wheel event during the middle press was not `preventDefault()`ed, so the page could scroll. The 2 → 1.995 zoom change is the press's own ~0.25 % drift dolly. It occurs on base and fix alike and is within the gate's allowance.

## SHAs

| Item | SHA |
|---|---|
| Base (APPROVED) | `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357` |
| Code + tests commit (previous session, same writer route) | `31d8bd5e6cc3f5ae99e29efd294fab17428b31f0` |
| Test-only follow-up (this session); **all final verification below ran on it** | `684c896cbd7f3993ce654c27a934df9920984790` |
| This handoff | the HEAD of `feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1` that contains this file (the commit after `684c896c`, docs only) |
| origin/main (protected, unchanged) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| origin/integration/2d-sim (protected, unchanged) | `4aa74016c134e4527628982646f6cdea01eb7f5d` |

Claim: https://github.com/jermur788/CCF/issues/904. Debug UI DLL sha256: fix `1490b553dca7908d7f64bb473480409a5709653c84175d66eb9ecf5a89256da2` (identical at `31d8bd5e` and `684c896c`, since no `src/` change); base `816f43cc9e0ec80d7c5d0548742faa66de9a3a55d7c4fc199cc8c8ba21eb011d`.

## Root cause (reproduced with X-level input, base vs fix)

On a physical mouse, the right or middle button drifts a few pixels while held. The middle button is the wheel and needs a firm push, so it drifts most. The base gate (`adapter.js`, `DRAG_THRESHOLD_PX = 5`) treated any right/middle press that strayed more than 5 px as a pan or dolly drag. `tryQuickMark` then returned `drag`, and nothing visible happened. The Playwright CDP tests pressed and released at the same coordinate (0 px travel), so they never took that path. Event ordering was **not** the cause.

The real Chromium/Linux sequence for a right-click on the canvas was recorded by the page log in `real-input-xdotool.mjs` (RI-01, run at `684c896c`, times in ms):

```
12091 pointerdown b=2 bs=2 id=1  → 12092 mousedown b=2 → 12092 contextmenu b=2 PREVENTED (fires on mousedown, Linux)
12176 gotpointercapture         → 12207 pointerup b=2 bs=0 → 12208 mouseup → 12213 lostpointercapture → 12213 auxclick b=2
```

No `pointercancel` occurred in any sequence (RI-10). Middle-click is the same, with `mousedown b=1` and `auxclick b=1` PREVENTED (no autoscroll) and no `contextmenu`.

A second, separate defect was the reversed-release chord: left down → right down → left up → right up. The base cleared its press only on a `pointerup` of the press's own button. Chromium sends the chord's final release as `pointerup b=2` while the press is `b=0`, so the press stayed recorded. `treeCursorAllowed()` then stayed false, and the cursor stuck on the stylesheet's `grab`.

The fix (already in `31d8bd5e`, unchanged here) does three things:
- **Press tracker:** `createPressTracker()` in `adapter.js` is DOM-free and covered by unit tests.
- **Thresholds:** right/middle use `QUICK_MARK_TRAVEL_PX = 10` against the furthest excursion. Left keeps its 5 px end-offset rule. Drags of 12 px or more stay drags.
- **Press bookkeeping:**
  - The tree under the pointer *at press time* is the quick-mark target. OrbitControls pans or dollies on every pixel of drift, so the crown can slide away from the release point.
  - The chord's last release (`buttons === 0`) ends the press as `released`, with no action.
  - A wheel notch during a middle press is `preventDefault`ed: no zoom, no page scroll.
  - `main.js` shows a non-blocking "Not sent" note instead of silently dropping a quick mark while busy or on a non-living selected tree.

## Changed files (base..`684c896c`; all inside the allowlist, no protected path)

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | `createPressTracker()`, `QUICK_MARK_TRAVEL_PX = 10`, press-time pick, chord release, wheel swallow during middle press, `quickMark.pickedAt` and `cursor.heldButton` diagnostics (`31d8bd5e`). |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Narrow wiring in `handleQuickMark`: info-tier "Not sent" while busy or on a non-living selected tree (`31d8bd5e`). |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/real-input-xdotool.mjs` | New X11 real-input driver (RI-00..RI-11), `31d8bd5e`. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-real-input-linux.sh` | New runner (private Xvfb/Xephyr display, scratch fixture), `31d8bd5e`. **`684c896c`:** the SERVER line also prints the sha256 of the UI DLL under test, because it previously printed only the repository HEAD, even for a base `UI_DLL`. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/bidi-shim.mjs` | New Firefox WebDriver BiDi setup shim (`31d8bd5e`). Not exercised on this host (no Firefox). |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-selection.mjs` | SP-20..SP-24 (`31d8bd5e`). **`684c896c`:** SP-24 diagnostics only (see below). |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` | Press-tracker unit replays; 85 assertions in total (`31d8bd5e`). |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-mg-linux.sh` | Optional `REAL_INPUT` stage (`31d8bd5e`). |

`git diff --name-only a9e9ec76 684c896c` shows exactly these 8 files, and none of them matches `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Core/`, `src/Ui/wwwroot/` or `map/view25d/assets/`. `map/contract.js` (the 9-method `MAP_RENDERER_METHODS`) is untouched. No forestry or money arithmetic was added to JS.

## The three interrupted-run failures (MG05-03, MGC-05, SP-24 at 1920×1080)

None of the three reproduced on this host. I can't inspect the previous host's evidence, so I can't name the cause of those failures. Here is what I can show:

| Gate | Fix `31d8bd5e` full run | Base `a9e9ec76` full run (base drivers + base DLL, run straight after) | Fix `684c896c` full run |
|---|---|---|---|
| MG05-03 1920 / 1280 | PASS / PASS | PASS / PASS | PASS / PASS |
| MGC-05 1920 / 1280 | PASS / PASS | PASS / PASS | PASS / PASS |
| SP-24 1920 / 1280 | PASS / PASS | (gate does not exist at base) | PASS / PASS |

All 137 gates that the base and fix suites share have identical outcomes (all PASS). MG05-03 and MGC-05 are Approve gates in the unchanged `drive-mg.mjs`, and they pass on both sides. I found nothing that ties them to this change.

**SP-24 judgement.** The previous hypothesis was that the right-button pan during the chord nudges the camera, so the tree slides out from under the pointer. Neither the code nor the measurements support it:
- In the CDP SP-24 gesture all four events are at one coordinate (0 px travel). OrbitControls receives only the left `pointerdown`, so it is in rotate mode with zero delta. The right press and the left release arrive as chorded `pointermove`s at the same point. `controls.enableDamping = false` (`adapter.js`), so no camera motion can carry over.
- **Load test.** SP-24 at 1920×1080 passed 5/5 with six CPU burners on 6 cores (1-minute load average 11.3–12.7, roughly double the ~6 recorded on the previous host). Evidence: `rep-fix-load6/rep.log`.
- **Diagnostics added in `684c896c`.** The pass condition is unchanged. SP-24 now also records the cursor before the chord, the camera before and after, and a fresh `hitTestClientPoint` pick at the click point. On the fix, both viewports report `cursor before chord "pointer", camera unchanged, pick after tree MA-A-0031`. On the **base DLL** with the same driver, the camera is also unchanged and the tree is still picked, but the cursor is `grab`. That is the stale-press defect itself, not a test artefact.
- **No change to the assertion or its timing.** The gate already discriminates correctly: the base DLL fails it and the fix passes it. Re-hovering would only hide a regression, so I left the assertion and its timing alone. If SP-24 fails again, its message now says whether the camera moved.

## Commands and results

Host: Windows 11 + WSL2 Ubuntu (kernel 6.18.58.1-microsoft-standard-WSL2), 6 cores. Before each run: no other CCF lanes, and the host is quiet apart from my own runs (`host-start.txt` in each run directory records `uptime` and the top processes).

```bash
# Worktree (sparse) on the branch at 31d8bd5e; base clone (--shared, sparse) detached at a9e9ec76
git -C /home/jer/Development/CCF-HP worktree add --no-checkout -b feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1 \
  /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-View25dQuickmarkFix-20261203 origin/feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1
git sparse-checkout set --no-cone /Tools/MultiRackSitkaP1Lab/ /Tools/MultiRackSitkaLab/ /Assets/ForestPrototype/ /Docs/Handoffs/MultiRack-Simulation-20261202/
# Build (both trees), pinned SDK 8.0.134 via global.json latestPatch (never SDK 10):
PATH=/home/jer/.dotnet:$PATH DOTNET_ROOT=/home/jer/.dotnet dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug \
  --disable-build-servers --no-incremental -p:P0CorePath=<pinned p0ref seed>/SitkaLab.Core.dll   # seed sha256 9a99f781…; 0 warnings, 0 errors
```

| # | Command (evidence dir `/home/jer/Development/CCF-Multi-2D-View25dQuickmarkFix-Evidence-20261203`, outside the repo) | Result |
|---|---|---|
| 1 | Build fix `31d8bd5e` and base `a9e9ec76` (above) | both rc=0, 0 warnings / 0 errors (`build.log`) |
| 2 | `run-real-input-linux.sh ri-fix-3 verify` (fix DLL, Chromium 159, Xvfb :95) | **13 passed, 0 failed** |
| 3 | `UI_DLL=<base DLL> run-real-input-linux.sh ri-base-1 verify` | **10 passed, 3 failed**: RI-05 (6–9 px drift: travel 7.21/7.21/7.21/8.6 px, nothing toggled), RI-05w (wheel notch zooms 2 → 1.995), RI-09 (cursor still `grab` 3,035 ms after the chord). These are the owner's symptoms. |
| 4 | `BASELINE_DLL=<base DLL> REAL_INPUT=chromium run-mg-linux.sh full-fix-1` at `31d8bd5e` (13:32–13:49Z) | **OVERALL PASS (168 passed, 0 failed)** |
| 5 | base clone's own `run-mg-linux.sh full-base-1` at `a9e9ec76` (13:49–13:57Z) | **OVERALL PASS (137 passed, 0 failed)** |
| 6 | `drive-selection.mjs` ×5 at 1920×1080 with six CPU burners (fix DLL) | SP-24 **5/5 PASS**, every run 26/0 |
| 7 | `drive-selection.mjs` (the `684c896c` driver) once at 1920×1080: fix DLL, then base DLL | fix **26/0**; base **22/4** (SP-20, SP-21, SP-21w, SP-24 fail; SP-22/SP-23 pass) |
| 8 | `BASELINE_DLL=<base DLL> REAL_INPUT=chromium run-mg-linux.sh full-fix-684c896c` at `684c896c` (14:30–14:47Z) | **OVERALL PASS (168 passed, 0 failed)**: U01 85 assertions; 73 gates at 1920×1080 and 71 at 1280×720; perf baseline and candidate PASS; Z01/Z02 clean; real input 13/0 |
| 9 | `UI_DLL=<base DLL> run-real-input-linux.sh ri-base-684c896c verify` (the `684c896c` harness) | 10 passed / 3 failed (same 3); log line `UI_DLL sha256 816f43cc9e0ec80d (build under test)` |
| 10 | `node build/2d-gate/module-graph.mjs` at `684c896c` | MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from `main.js` |

The 168 gates break down as 137 shared gates, 12 SP-20..SP-24 gates (6 per viewport), 6 perf/server gates and 13 real-input gates.

### Performance (MG-13, 1,440 trees, 1920×1080, SwiftShader, run 8)

| Scene | Base `a9e9ec76` median / p90 ms | Fix `684c896c` median / p90 ms | Calls / tris / instances (both) |
|---|---|---|---|
| no selection | 1229.1 / 1407.5 | 1267.7 / 1397.8 | 33 / 606,434 / 15,962 |
| Crop Tree selected | 1284.8 / 1417.2 | 1330.2 / 1472.5 | 43 / 607,386 / 16,092 |
| Crop Tree selected, crowns reduced | 1411.7 / 1631.7 | 1352.9 / 1539.0 | 52 / 902,682 / 16,092 |

The draw work is identical. Frame times are CPU SwiftShader, and the differences are within the run-to-run spread (run 4 had the base slower on two scenes). `perf-mg.mjs` has no timing threshold; it gates on at least 1,300 trees drawn.

## Real-input reproduction procedure (this host, no sudo)

`run-real-input-linux.sh` needs `xdotool` plus `Xvfb` (or `Xephyr` with a host `DISPLAY`). Neither was installed, and installing system packages needs sudo, so I used an out-of-repo, user-only setup. This host change is outside the repository and is reversible by deleting `~/.local/ccf-x11`:

1. Download the packages without installing them: `apt-get download xvfb xdotool libxdo3 x11-utils xserver-common libxfont2 libxkbfile1 x11-xkb-utils libxcvt0 libfontenc1 libxxf86dga1`. Extract each with `dpkg -x <deb> ~/.local/ccf-x11/root`, then put `root/usr/bin` on `PATH` and `root/usr/lib/x86_64-linux-gnu` on `LD_LIBRARY_PATH`.
2. WSLg mounts `/tmp/.X11-unix` read-only, and Xvfb runs its compiled-in `/usr/bin/xkbcomp`. A small `Xvfb` shim earlier on `PATH` handles both: it runs the extracted server under `unshare --user --map-root-user --mount`, with an overlay of the extracted `usr/bin` on `/usr/bin` and a private tmpfs on `/tmp/.X11-unix`. Clients outside connect through the Linux abstract socket `@/tmp/.X11-unix/X<N>` (the network namespace is shared). The desktop pointer and the WSLg display are never touched.
3. `TMPDIR` must be short. Chrome aborts with `Socket path too long` for its singleton socket under a long evidence path, so I used `/tmp/ccfqm`.
4. Run it: `CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome NODE=<node 26.13.1> DOTNET=~/.dotnet/dotnet XSERVER=xvfb XDISPLAY=:95 bash Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/run-real-input-linux.sh <evidence dir> verify`. Add `UI_DLL=<base Debug DLL>` for the before run. The driver calibrated `screen = client + (0, 56)` (no window manager).
5. Trap: Xvfb resets and re-centres the pointer whenever its last client disconnects, so one-shot `xdotool mousemove` + `getmouselocation` calls appear to do nothing. During the harness, Chrome stays connected and this does not happen.

## NOT TESTED / limits

- **No physical mouse.** XTEST events enter the X server like device events and reach Chromium's X11 event source. That is far closer to a physical mouse than CDP, but it is not a human hand on a desk. The owner's playtest acceptance is still open.
- **Xvfb without a window manager or compositor**, not a full Linux desktop session. I didn't use Xephyr on this host.
- **Firefox real-input: NOT RUN** (no Firefox on this host). The previous session reported Firefox 159 at 13/0, but I haven't reproduced it.
- **Windows and macOS: NOT RUN.** `contextmenu` fires on mouseup there, and that ordering was never exercised. Wayland-native Chromium (ozone/wayland) was not exercised either; only X11 was.
- **GPU rendering: NOT RUN.** SwiftShader only.
- **`build/2d-gate.sh` (G0–G7): NOT RUN** in this session. The packet's definition of done names the view25d management-graphics suite, and that is what I ran.
- **The previous host's MG05-03/MGC-05/SP-24 failures:** not reproduced and not explained. Its evidence (`/media/jer/Files/CCF/Verification/View25dQuickmarkFix-20261203/`) was not accessible to me.
- **Unity: NOT RUN** (not applicable).

## Blockers

None. Nothing has been merged into `main` or `integration/2d-sim`.
