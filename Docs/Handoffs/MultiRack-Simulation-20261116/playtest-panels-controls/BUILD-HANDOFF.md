# Lane B • Playtest panels and controls

**Status** — implemented, not independently reviewed, not integrated

Branch `feat/multi-2d-playtest-panels-controls-20261217` starts at `4e9f838d7fa9c87baae062227ccb6517e4b80547`. Last code commit is `a007fbaa83920ba12f448288a40c1ef0c7f7afdd`. The handoff is a separate local commit. The coordinator owns publication and integration.

## Changes and boundaries

All code paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

1. **Extend Treatment** in `panels/work-plan.js` and `multi.css` groups the proposed marks, basal area impact and stand snapshot. It keeps the engine's “this year” qualifier, the ineligible rack explanation, reasons, warnings and safeguard count. Eligible cards omit the duplicate sentence. The source and targets scroll together above the existing footer.
2. **Planted saplings** in `multi.html`, `modes/interactive.js` and `multi.css` show the rack, ID, species, height, age, planting year, assessment and shelter details. The existing buttons and order binding remain. The card distinguishes pending, approved, locked, unsheltered, expired, active and ineligible states. Death and promotion take precedence over protection. Vegetation deaths happen before the year's browse check, so a stale browse flag is not displayed for that year.
3. **Advance Year** in `main.js` and `multi.css` separates the buttons by 8 px. The cue follows arrow → Skip to Review, falling back to Advance Year for a disabled, hidden or blocked option. It observes menu and availability changes, including asynchronous review updates. The existing single-cue CSS suppresses a competing tutorial spotlight. The reviewed lesson IDs are `advance1`, `advance2`, `finalReview`, `advance-history`, `advance-regen`, `advance-and-review` and `long-view`.
4. **Rack** in `multi.html` and `multi.css` adds the requested guidance below the heading. The sentence wraps naturally in the narrow panel.
5. **Tree** in `multi.html`, `multi.css`, `panels/inspector.js` and `main.js` moves the single growth history directly below the diameter, height and crown metrics. Tab cycling remembers the requested scroll offset during asynchronous history and competition reads, including temporary reductions in scrollable height. A new selection or manual scroll cancels restoration. Plant and Spot Clear result scrolling, mode changes, sapling focus, tutorial example selection and cycling order are unchanged.

The engine supplies no ground competition class on the planted record. `Stage5Undergrowth.VegetationLossProbability` uses clamped factors and `Stage5Constants.UndergrowthStrength` of 0.35. As a presentation choice only, the inspector labels the last recorded probability **Low** below 0.10, **Moderate** from 0.10 to below 0.20 and **High** from 0.20 through 0.35. Before the first assessment both rows say “Not assessed yet”. These bands do not change simulation rules.

## Verification on Windows

From the repository root in PowerShell, with .NET 8.0.134 and T3's Node v24.22.1. Linux Node and WSL were unavailable.

```powershell
$env:DOTNET_ROOT = "$env:LOCALAPPDATA\Microsoft\dotnet"
$env:PATH = "$env:DOTNET_ROOT;$env:PATH"
$env:ELECTRON_RUN_AS_NODE = '1'
$node = "$env:LOCALAPPDATA\Programs\t3code\T3 Code (Beta).exe"
$scratch = "$env:TEMP\ccf-panels-87549444"
$base = '4e9f838d7fa9c87baae062227ccb6517e4b80547'
dotnet --version
& $node --version
dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -m:1 -nodeReuse:false
& $node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
git -c core.autocrlf=false diff --check $base HEAD
git -c core.autocrlf=false diff --name-only $base HEAD
Get-FileHash Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll -Algorithm SHA256
netstat -ano -p tcp | Select-String ':(33767|43649|46593)\s'
```

Release build passed with **0 warnings and 0 errors**. Module graph passed with 48 reachable modules, no cycle and one module script tag. Whitespace check clean. Six permitted source files plus this document only. The ignored reference SHA-256 stayed `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No protected port was in use.

### Running the browser check

```powershell
Push-Location Tools/MultiRackSitkaP1Lab
dotnet build "$scratch/Host.csproj" -c Release -m:1 -nodeReuse:false
& $node "$scratch/check.mjs" --fast
# To include the guided screenshots with normal WebGL and the same panel checks
& $node "$scratch/check.mjs"
Pop-Location
```

The stock command `dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll fixtures/derived` exited 2 with `PlatformUnverifiable`. The single-area fixture reader is Linux x64 only. The external test host loads the unchanged Release DLL, calls its in-memory MA-1 startup and temporary save directory routines, and serves the real PlayerApi handler and embedded assets on an OS-selected loopback port. It omits the single-area adapter. No fixture guard or repository server code was changed. The driver sets XDG_DATA_HOME and LOCALAPPDATA for the child process, uses a disposable Chrome profile and shuts down both processes.

The initial host omitted the walk status route and produced a 404. The corrected host includes the existing walk status handler. The guided run used normal software WebGL. Full-map free-play attempts timed out on this machine. For the panel checks the CDP script suppresses WebGL draw calls in the browser, keeping the real DOM, layout, selection, engine requests and keyboard handling. The map background in those screenshots is blank. The separate `--fast` run uses that setting throughout and leaves the original guided screenshots in place. The original guided checks and panel checks ran separately. The command without a flag combines both portions. No map graphics, stock Linux launch, save/load, Unity, full gate, Core.Tests, Phase1Save.Tests or selftest qualification is claimed.

### Observations at 1920×1080 and 1280×720

- Seeded Stage 1 progress through the preceding steps in temporary local storage, used the intro and Start Guided Tutorial, then Show me how on the real `advance1` step. Only the arrow had the gold ring. Opening the menu moved it to Skip to Review. Injected the competing spotlight class and disabled, hidden and blocked states to check fallback and recovery. The runner's actual Show me how implementation scrolls the focus target into view. The extra pass substituted each of the seven step IDs on the rendered card and toggled arrow availability. Each moved the cue back to Advance Year while disabled and returned it to the arrow when enabled. Other lessons were not played through.
- Created Scenario 1 Replica through the woodland API, marked Rack 1 trees 11–14 via the crop API, resumed the woodland, opened Rack and checked the exact sentence. Selected tree 11 via the Tree list. Diameter growth appeared once, about 9 px and 7 px below the metrics respectively. Two real Tab events and two Shift+Tab events selected 11 → 12 → 13 → 12 → 11. After each pair of async reads and focus restoration the pane stayed at 240 px. Selecting another tree via the list reset it to zero. With Show Crop Candidates enabled, Tab and Shift+Tab moved among unmarked candidates and retained 470 px at each size.
- Queued a European beech and shelter at (1, 2.5) in Rack 1 via the plant and shelter endpoints, approved and executed the plan, re-read and selected PJ0001 via the planted list. Species fit on one line. The card showed Installed Year 1, Active · Expires Year 9 and both unassessed rows. Injected temporary renderer inputs for later assessments, expiry, no shelter, pending, approved, plan locked, death and promotion, then restored them.
- Queued four pending fells in Rack 1 through the API and opened Extend. Rack 2 showed four Crop, zero Habitat, four to fell and 2% removed. Neither card had horizontal overflow. At 720p the list was scrolled to show the full card. Injected three extra ineligible targets with long notes, warnings and a safeguard count to check list scrolling and footer reachability.
- Inspected the right-hand regions of the screenshots. No uncaught exceptions, console errors, bad HTTP responses or CSP violations in the passing runs. Evidence is external in `$scratch`, with `advance`, `review`, `rack`, `tree`, `cycled`, `beech` and `extend` PNGs suffixed by viewport size.

## Existing checks to revisit

- `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` lines 85–88 pin “Planting year”, “Last browse” and the old expired-state assignment.
- `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` line 608 accepts only Advance Year or Skip to Review for `advance1`.
- At 720p the newly visible growth history leaves fewer competitor rows above the sticky action bar. Older fold checks in `tests/phase1-time-history-ui/drive-step2.mjs` and `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` may need review. Those suites were not run. No tests were edited.

## Follow-up fix

Code commit `0feb2b9202e9c58bbb020b59a5c77b12d6a4eb25` shows the server summary below Proposed Marks only when all three eligible target lists are empty. This restores the earlier-thinning explanation without repeating the figures when there are proposals. Ineligible cards are unchanged.

A detached scratch merge with `89915b14483461dfb07e6963afe0bee3b9a05324` passed the Release UI build (.NET SDK 8.0.134, zero warnings or errors), Linux Node module graph and `git diff --check`. In headless Chromium at 1280×720, the Scenario 1 Replica was thinned in Year 0, advanced five years, saved and reloaded. Rack 2 showed four proposed removals without a summary. After acceptance, a repeat preview showed the cuts and Fell orders explanation once on two lines without overflow. Both screenshots were inspected. No mock data was used.
