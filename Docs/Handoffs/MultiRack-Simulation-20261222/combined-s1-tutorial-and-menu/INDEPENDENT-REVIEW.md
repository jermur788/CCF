# Independent Review — Combined Scenario 1 Guided Tutorial & Starting Menu

| Field | Value |
| --- | --- |
| Role | Independent Reviewer (Fresh Separate Read-Only Thread — Cross-Family) |
| Reviewer Harness / Model | `antigravity/gemini-4-neon/medium` |
| Feature Branch | `feat/multi-2d-combined-s1-tutorial-and-menu-20261222` |
| Review Branch | `review/multi-2d-combined-s1-tutorial-and-menu-20261222` |
| Exact Reviewed SHA | `d1974d8817e4f38515830f214b9caac57be70fa8` |
| Integration Base SHA | `54c7d64a190d16f518463dbb5be48223ada89237` |
| Read-Only Evidence `head.txt` | Confirmed exact match (`d1974d8817e4f38515830f214b9caac57be70fa8`) |
| Verdict | **APPROVED** (0 blocking findings; 1 optional polish note; native Windows verification remains open as documented) |

## Scope & Integrity Audit

- **Allowed Paths:** All 27 modified/added files in `54c7d64a190d16f518463dbb5be48223ada89237..d1974d8817e4f38515830f214b9caac57be70fa8` fall strictly within `Tools/MultiRackSitkaP1Lab/src/Ui/`, `Tools/MultiRackSitkaP1Lab/tests/`, `Tools/CcfUnifiedLauncher/`, and `Docs/Handoffs/MultiRack-Simulation-20261222/combined-s1-tutorial-and-menu/`.
- **Zero Engine Math / Protected Baseline Drift:** No simulation/ecology math, save schema, serialized Unity assets, scenes, prefabs, packages, or dependencies were modified.
- **Reference Core Hash:** Verified read-only `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` under .NET SDK `8.0.133` from `Tools/MultiRackSitkaP1Lab`.

## Requirements Verification

### 1. Loading Veil → 3-Page CCF Introduction → Starting Menu
- **Verified:** Page 0 displays the loading progress bar (`#intro-progress`) counting real asset/read completion to `Ready`. Pages 1–3 display `1 of 3`, `2 of 3`, and `3 of 3` with `Starting Menu` on page 3.
- **Verified:** Starting Menu presents `Start Scenario 1 (Guided Tutorial)`, `Custom Woodland Builder` (preserving the five-stage completion lock), and `Load / Continue Save`.
- **Verified:** Completing page 3 (including holding `Enter` to trigger key repeat) and replaying the introduction from the Starting Menu both land on the Starting Menu and never auto-launch 3D or register a bridge walk. `Escape` on page 0 is a no-op and walks back cleanly `3 → 2 → 1 → 0`.

### 2. Desktop Single-Instance, Window Lifecycle & Walk Arguments
- **Verified by code inspection & Linux lifecycle tests (221 checks):**
  - `Tools/CcfUnifiedLauncher/Desktop/WindowsLifetime.cs` exits silently on a second instance (`Local\CCFSimulator` mutex) without popping a dialog over an active walk.
  - `Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` unsubscribes `ContentRendered` (`OnFirstFrame`) after initial startup and guards `OpenMapAsync` with `if (starting || closing || view != null || children.Playing) return;`, preventing a restored window from spawning a second server or view.
  - `Tools/CcfUnifiedLauncher/Core/Children.cs` invokes `beforeStart: Hide` before `Process.Start`, awaits player exit, releases the active walk registration (`await registration.ReleaseAsync()`) before clearing `Playing` and invoking `onExit` (`ReturnToMap` → `Show(); Activate(); SetForegroundWindow(...); browser.Focus();`), and suppresses restore when `closing` is true (no close-respawn loops). `WalkResult.Busy` no longer shows a popup dialog.
  - `Tools/CcfUnifiedLauncher/Core/RackWalk.cs` maps `"intro"` and `"observe"` to `--observe-only --ccf-walk-kind=observe` (even if a contradictory `observeOnly: false` is sent) and `"rack"` with `observeOnly: false` to `--ccf-walk-kind=rack`.

### 3. Safe Browser-Only 2.5D Fallback & Return Receipts
- **Verified:** Without `window.chrome.webview`, starting Scenario 1 enters `#observe-rack` (`Rack 1 · Observe only`), hides management panels via CSS, blocks quick-mark/map-intent/keyboard marking shortcuts, and exits cleanly via `Return to Management` or `Escape` with zero bridge registrations.
- **Verified:** A cancelled desktop opening walk falls back to `#observe-rack` without relaunching 3D.
- **Verified:** Live marking returns display `3D Return Receipt` (or `2.5D Draft Return Receipt` when completed on the 2.5D map) with per-category staged mark counts and an explicit notice that the draft Work Plan awaits approval and nothing was automatically approved or felled. `hooks.mapReceipt` guards against overwriting an active 3D receipt for the same draft revision.

### 4. Flow A Beats (1–6)
- **Beat 1:** Rack 1 observe-only (3D opening walk in simulated desktop mode or 2.5D fallback in browser mode) → Return to Management.
- **Beat 2:** `stand-metrics` explains Average DBH and Basal Area in plain English alongside live readings; `crop` guides selecting `R1-99` as a Crop Tree; `mark` guides adding unshielded coarse-branching rival `R1-93` to the draft Work Plan.
- **Beat 3:** `habitat` turns on Show Habitat Candidates, centres `R1-122` via `Tab` / `Shift+Tab`, requires spotting before continuing, and gracefully instructs unmarking if `R1-122` is prematurely designated as a Habitat Tree.
- **Beat 4:** `walk-mark` supports both `Walk This Rack in 3D` and 2.5D fallback for 1 new Crop Tree, 1 Habitat Tree (`R1-122`), and 2 competitors (counted against the step baseline so earlier `R1-93` is excluded), producing the live Draft Return Receipt.
- **Beat 5:** `draft-review` requires opening Work Plan to review the draft; `rack2-thinning` opens Extend Treatment for Rack 2 and gates `Apply Marks & Stage Removals` behind clicking `Inspect R2-13` (forked stem); `thinning-execute` approves and executes once for both racks.
- **Beat 6:** `advance1` advances to Year 4; `historyOpen` opens History and shows `Then vs. Now` for `R1-99` (Years 0 vs 4); `growthResponse` completes Stage 1 and unlocks `Start Stage 2` in the same woodland.

## Findings

### Blocking Findings
None.

### Non-Blocking Findings (Optional Polish)

1. **[Low / Optional Polish] Lazy `decoding="async"` on hidden intro paintings causes un-painted frames in fast automated captures**
   - **Locations:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.js` (`loadPainting`), `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (`<img class="art" data-intro-art="1..3" decoding="async">`), `Tools/MultiRackSitkaP1Lab/tests/walk-rack/drive-flow-a.mjs`
   - **Observation:** In `drive-flow-a.mjs`, screenshots `intro-1.png`, `intro-2.png`, and `intro-3.png` are captured immediately after clicking Next. Because pages 1–3 start `hidden` with `decoding="async"`, the 2560×1440 WebP paintings have not yet decoded on the first painted frame, so those screenshots show the pale grey-blue stage background behind light footer text.
   - **Reproduction:** Run `node tests/walk-rack/drive-flow-a.mjs <scratch-dir>` and inspect `1280-browser-intro-1.png` through `1280-browser-intro-3.png`. Then run a Playwright script that awaits `img.decode()` after unhiding each page: `naturalWidth === 2560`, `naturalHeight === 1440`, and the full painted artwork renders with crisp contrast.
   - **Suggested Follow-up (Non-Blocking):** Call `image.decode().catch(() => {})` in `loadPainting` (or await decode before `shot('intro-' + n)` in `drive-flow-a.mjs`) so players see no brief background flash on first page flip and evidence screenshots capture the painted art.

## Independent Tests Run (Own Scratch Output)

All commands were executed from `Tools/MultiRackSitkaP1Lab` using .NET SDK `8.0.133` with scratch output outside the repository and ephemeral ports only (none of ports `33767`, `43649`, `46593`, `34567` were touched):

| Check | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS (0 warnings, 0 errors) |
| `node build/2d-gate/module-graph.mjs` | PASS (48 modules, acyclic, all reachable from `main.js`) |
| `node tests/intro-three-page/check-intro-contract.mjs` | PASS (145 checks, 0 failed) |
| `node --test` (`ladder`, `flow-a`, `field-tags`, `wave4`, `walk`) | PASS (37/37 passed, 0 failed) |
| `dotnet run --project tests/UnityBridge.Tests -c Release` | PASS (813 checks + 1,794 live marking contract 2 checks) |
| `dotnet build ../CcfUnifiedLauncher/Tests -c Release` | PASS (0 warnings, 0 errors) |
| `dotnet Tests/bin/Release/net8.0/Tests.dll` (launcher suite) | PASS (221/221 checks passed) |
| `node tests/walk-rack/drive-flow-a.mjs <scratch>/flow` | PASS (4/4 runs: 1920×1080 & 1280×720, browser-only & simulated desktop bridge, zero console/page/HTTP/WebGL errors, zero horizontal overflow) |
| `node tests/walk-rack/drive-walk.mjs <scratch>/walk 1280` | PASS (empty return, cancel before/during, swaps, removal, approved plan, real 60-second lease expiry & reload during independent lock, zero console/page errors) |
| Independent Playwright interactive edge-case pass (1280×720) | PASS (verified `img.decode()` 2560×1440 on intro pages 1–3, `Escape` no-op on page 0 and back `3→2→1→0`, intro replay returning to Starting Menu without launching walk, `Escape` exiting 2.5D observe-only into `stand-metrics`, premature `R1-122` Habitat mark gating and unmark recovery, zero console/page/HTTP errors) |

## Verification Limits

- **Preview browser tool note:** Two `preview_snapshot` calls against the ephemeral local server failed because the desktop T3 Code window was not on screen (`Preview automation snapshot failed: The browser is not producing screenshot frames. For a desktop tab, show or restore the T3 Code window and try again.`). The preview tab was closed and independent interactive verification proceeded in headless Chromium via Playwright against the live ephemeral-port server.
- **Native Windows / WPF / Unity untested on Linux:** Linux lacks the `Microsoft.NET.Sdk.WindowsDesktop` targeting pack, WebView2, and the native Windows Unity player. Native WPF window hiding/restoration, WebView2 focus handoff, `smoke.ps1`, and live Unity player walks remain unverified until run on Windows, as honestly recorded in `IMPLEMENTATION.md`.

APPROVED
