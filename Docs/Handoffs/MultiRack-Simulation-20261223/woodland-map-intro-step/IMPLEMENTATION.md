# Playtest Round 2, Phase 2 — "Welcome to the Woodland Map" (browser 2.5D)

| | |
|---|---|
| Branch | `feat/multi-2d-woodland-map-intro-step-20261223` (pushed to `origin` only; not merged, no PR, no Windows package) |
| BASE_2D_SHA | `824805ff75c5b3596425d32d7a94bce9d05b01fd` |
| Final code commit (all checks below ran on it) | `479e36310f66dc268ecc7f4b62f8a33cc703bac5` |
| This handoff | one docs-only commit on top; it changes nothing but this file |
| Toolchain | .NET SDK 8.0.133 (`~/ccf-scratch/extend-dotnet133`), Node v22.22.1, Chromium 159 (`/usr/bin/chromium-browser`, headless, ANGLE SwiftShader), raw CDP (no Playwright) |
| Evidence | `~/ccf-scratch/map-intro-20261223/evidence/final-479e3631/` (outside the repo) |

## What changed

A separate pre-step card, not a lesson step. `LESSON.steps`, the step ids, "Step n of 12", the step count, progress, the
migrations and every completion rule are unchanged.

| File | Change |
|---|---|
| `src/Ui/multi/tutorial/curriculum.js` | Card text in `CHROME` (`mapWelcome*`). |
| `src/Ui/multi/tutorial/persistence.js` | `salvageState` keeps the new top-level `mapWelcomePending` only when it is exactly `true`. `freshState()` is unchanged, and progress saved without the flag loads exactly as before. |
| `src/Ui/multi/tutorial/runner.js` | `applyScenarioOnePlan` sets the flag when a Scenario 1 Start, Replay or Restart begins Stage 1 with no step completed. In `tutorialAfterRender`, the card is drawn in `#learn-step` in place of Step 1's card while the flag is set, Stage 1 is on its first step and nothing is completed. The card's button clears the flag. The step machinery keeps running behind the card, so Step 1's baseline is captured as before, and `ready` is held false while the card is due, so nothing completes or is skipped behind it. The floating prompt and spotlight are off while the card shows. A stale "No phantom Continue" drop also clears the flag. |
| `tests/map-welcome-intro/map-welcome.test.mjs` | New node unit test: the 12 step ids, the additive flag, old progress round-trips unchanged, the copy. |
| `tests/map-welcome-intro/drive-map-welcome.mjs` | New headless Chromium driver (both opening routes, both viewports, two in-flight mutants). |

No new served module, route, stylesheet, package or dependency. Zero edits outside the three tutorial modules, the new test
folder and this handoff.

### When the card shows

- **Once per Scenario 1 start.** It is armed again by a Restart or Replay. It shows again after a reload made before the
  button is pressed. It does not show after the button, after a reload or after a later walk.
- **Not under or during the opening.** While the opening walk or its starter create is in progress, any 3D walk dialog is
  open, the loading screen (`#opening-veil`) is up, the painted introduction is open or the New Woodland question is open,
  the card is rendered `hidden`. Step 1's card is not drawn either, so Step 1 never flashes up under the loading screen. A
  `MutationObserver` on the veil, the introduction and the walk dialog asks for one render when they change, because main.js
  lowers the veil on a timer with no render. It is disconnected while nothing is waiting.
- **Starter create fails.** If the starter create needs the player (wait expired or connection lost), or the open woodland is
  not the starter once uncovered, Step 1's own card is drawn, because it carries "Create the starter woodland".
- **Past the start.** A player already past the start is never sent back. Progress without the flag never shows the card.
  A flag found on progress where Stage 1 already has a completed step is dropped.
- **Keyboard.** The section is `aria-labelledby` its heading (`#tutorial-step-prompt`, as on the step cards). The button is
  `button.primary.small#tutorial-map-welcome-start`. It is reached the same way as every tutorial card: F6 into the card,
  then Tab. Inside the workspace, Tab steps trees by design (main.js "Wave 4 strict guard"). Enter and Space both work. The
  button's `data-focus-key` is `tutorial-continue`, so after the press focus lands on Step 1's own "Check my marks" button.

## Final copy

Heading: **Welcome to the Woodland Map**

1. This is an overhead view of your whole woodland: both extraction racks, every tree crown and **the marks you made on your
   3D walk.**
2. Here you can check tree measurements and stand figures, plan thinning across a whole rack quickly, extend a treatment to
   other racks and advance the years to watch the woodland grow.
3. Use the map for the big picture and spacing. Take a 3D walk whenever you want to judge trunks and crowns at eye level.

Button: **Start Step 1**

Variants, so the card never claims marks the player did not make:

- **Line 1, no marks in the woodland:** "…every tree crown and **any marks you add.**" This is always the case on the no-3D
  route.
- **Line 1, marks but no desktop app:** "…every tree crown and **the marks you have made.**"
- **Line 3, no desktop app:** "Use the map for the big picture and spacing. **In the desktop app, a 3D walk lets you judge
  trunks and crowns at eye level.**"

"Marks" means the engine's Crop Tree, Habitat Tree and Fell-order lists only. The card makes no ecological claims.

## Checks (all on `479e36310f66dc268ecc7f4b62f8a33cc703bac5`)

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental`, `dotnet --version` = 8.0.133. `.p0ref` copied by the README steps from the read-only `~/Development/CCF-HP/…/.p0ref`; the DLL, its `.sha256` record and `provenance.txt` all show `9a99f781…34b3` | **Build succeeded, 0 warnings, 0 errors** |
| 2 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS**: 52 modules, acyclic, all reachable from main.js, 1 module script tag |
| 3 | Node unit tests: every `tests/**/*.test.mjs` that imports a tutorial module (`~/ccf-scratch/map-intro-20261223/run-unit.sh`) | Final: **23 files, 98 tests, 86 pass, 11 fail**. Base `824805ff`: 22 files, 94 tests, 79 pass, 14 fail. See the note below. |
| 3a | `tests/map-welcome-intro/map-welcome.test.mjs` (new) | **4/4 pass** |
| 4 | `tests/map-welcome-intro/drive-map-welcome.mjs` at 1920×1080 and 1280×720 | **96 pass, 0 fail** (48 per viewport: 3D route 27, no-3D route 21), exit 0 |
| 4a | Same driver, `--mutant=broken` (welcome never drawn), 1280×720 | **FAILS as intended**: "welcome on arrival (no 3D)" times out. 1 pass, 1 fail, exit 1 |
| 4b | Same driver, `--mutant=twice` (button does not clear the stored flag) | **FAILS as intended**: "reload after the button: no welcome, Step 1 card" fails (the welcome is shown a second time), then the run stops. 15 pass, 2 fail, exit 1 |

**Unit-test note.** The pre-existing failures are the same files and tests on both commits:

- `demo1-builder`, `playtest-fixes-20261217`, `stage1-playtest-polish`, `time-safety-shortcuts` and `tutorial-planting`
  each fail as a whole file.
- `s1-starter-wolf-tree-20261218/mark-wording` 2, `wave4-cleanup` 1 (test 6) and `wave4-stage1-fixes` 2 (tests 5, 6).

The one difference is `b11-playtest-fixes-20261218/stands.test.mjs`: 0/4 on the base run, 3/4 on the final run. It is not
caused by this change:

- The base run had no `DOTNET` set, so the harness's default `/usr/bin/dotnet` was missing and its server never started.
- The final run had `DOTNET` set.
- Its remaining failure (test 4) is an older test expecting a bridge snapshot without `speciesId`, which is C# server
  output this change does not touch.

What the driver proves, on each viewport:

- **3D route.** The desktop message receiver is simulated, and the opening walk is played through the bridge API: Crop Tree
  R1-99, rival R1-93, Habitat Tree R1-122.
  - The welcome is not visible during the walk.
  - The timeline sampled every 30 ms never shows it under the loading screen, introduction or walk dialog, and shows no step
    card before it.
  - On arrival it shows the 3D-walk copy and title, its accessible name, and "Stage 1" in the dock bar with no "Step n of 12".
  - Layout: no inner scroll of `#learn-step` or the dock, no clipped text or button, the card is inside the window, nothing
    covers the button, no sideways page scroll.
  - Stored state: the flag is set, Stage 1 has nothing completed and `stand-metrics` active, and the Step 1 baseline is
    captured behind the card.
  - F6 then Tab reaches the button (`tutorial-dock-lessons → tutorial-dock-toggle → tutorial-map-welcome-start`). Enter then
    shows "Step 1 of 12" (`data-step-total` 12), the dock bar reads "Stage 1 · Step 1 of 12", focus moves to
    `#tutorial-continue` and the flag is cleared.
  - After Continue, the walk's marks still complete Steps 2–4 at once and Step 5 (`rack1-framework`) opens.
  - A reload after the button shows no welcome and the same step.
  - Mid-lesson progress with the flag forced back in shows no welcome, and the flag is dropped.
  - Zero console errors, exceptions, CSP violations, 404s or 5xx. The server stops cleanly on SIGINT with empty stderr.
- **No-3D route.**
  - The copy claims no marks and names the desktop app, and there is no step card.
  - Same layout checks and timeline invariants as the 3D route.
  - A reload before the button shows the welcome again, with the flag kept, nothing completed and no step card.
  - Space starts Step 1 of 12, and Step 1 is not completed by the press.
  - A reload after the button shows Step 1's card and no welcome.
  - After Step 1 is completed, Restart Scenario 1 (Menu → Restart → confirm) arms a fresh Stage 1 with the flag. The welcome
    appears with no Step 1 card before it, is shown once, then Step 1 follows.
  - Zero problems, and a clean server stop.

The driver runs isolated: own sitkap1-ui per route on an OS-chosen port (asserted not 33767, 43649, 46593 or 34567), its own
`XDG_DATA_HOME` and fixture copy, and a fresh Chromium profile, all under `TMPDIR=~/ccf-scratch/map-intro-20261223/tmp`.
Every process it started was stopped.

Screenshots, all looked at:

- `~/ccf-scratch/map-intro-20261223/evidence/final-479e3631/browser/`, for each of `1920x1080` and `1280x720`:
  - `{size}-bridge-0-during-walk.png`
  - `{size}-bridge-1-welcome.png`
  - `{size}-bridge-2-step1.png`
  - `{size}-browser-1-welcome.png`
  - `{size}-browser-2-step1.png`
  - `{size}-browser-3-restart-welcome.png`

## Existing tests and drivers that expect Step 1 on arrival

None were edited. These Playwright drivers appear to wait for Step 1 (`stand-metrics`) straight after Start Scenario 1. They
will need one click on `#tutorial-map-welcome-start` before that wait. They could not be run here because Playwright is not
installed and no new dependency is allowed, so a blind edit could not be verified:

- `tests/trackb-tutorial-loader/drive-trackb.mjs` (line 236)
- `tests/s1-final-behaviour/drive-final-behaviour.mjs` (line 347)
- `tests/s1-save-continuity/drive-save-continuity.mjs` (line 367)
- `tests/walk-rack/drive-flow-a.mjs` (line 158)
- `tests/walk-rack/drive-walk.mjs` (line 92)

These raw-CDP drivers already wait for retired Stage 1 step ids (`camera`, `observe`, `trees`), so they no longer match the
current lesson whatever this change does. They were not touched:

- `floating-tutorial-ux/drive-floating-tutorial.mjs`
- `stage1-playtest-polish/drive-stage1-polish.mjs`
- `tutorial-flow-fix/drive-tutorial-flow.mjs`
- `wave2-stand-inspection/drive-wave2.mjs`
- `wave4-stage1-fixes/drive-wave4.mjs`
- `b11-playtest-fixes-20261218/drive.mjs`

No node unit test needed a change. `tests/ui-smoke-multiarea.sh` (2d-gate G2) was not run. It uses a DOM stand-in with the
tutorial opening set to "none", so the new code returns at its first flag check.

## How to see it

Build and launch per `Tools/MultiRackSitkaP1Lab/README.md`, open the printed `/multi` address, pass the introduction and
choose **Start Scenario 1 (Guided Tutorial)**:

- In a browser (no desktop app), the welcome appears as soon as the loading screen lifts.
- In the desktop app, it appears when you return from the opening 3D walk.
- To see it again, use Menu → **↺ Restart Scenario 1** once a step is done.

To re-run the checks, from the lab after the Release build:

```
CHROMIUM=/usr/bin/chromium-browser DOTNET=<dotnet 8.0.133> CCF_ANGLE=swiftshader TMPDIR=<scratch> \
  node tests/map-welcome-intro/drive-map-welcome.mjs <evidence-dir> [--mutant=broken|--mutant=twice]
node --test tests/map-welcome-intro/map-welcome.test.mjs
```

## Not verified

- **Unity.** No Unity run, and no real desktop app (CcfUnifiedLauncher / WebView2) run. The 3D route used a simulated
  `window.chrome.webview` and the bridge API, as the earlier Track B driver does.
- **Windows.** No Windows browser or package.
- **Skipped as instructed.** `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh` and 2d-gate.
- **Not run.** The five Playwright drivers listed above.
- **Walk return.** A walk return after the button (as opposed to a reload) was not driven end-to-end. The flag it depends on
  is already cleared, which the reload checks cover.
- **Screen reader.** No screen-reader listening test was done. Accessible naming was checked from the DOM only.
