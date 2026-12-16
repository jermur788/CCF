# Wave 4 review follow-up cleanup (F-01 to F-05 + owner decisions)

**Built and verified by the builder. Awaiting independent review and the single-integrator combine. Not merged.**

| Reference | Value |
| --- | --- |
| Feature | `feat/multi-2d-wave4-review-cleanup-20261215` |
| Tested source, tests and roadmap (code commit) | `0a33c3733af15aaa2c4354020b8af4952975bc69` |
| Base (= `origin/integration/2d-sim` at start) | `90f6c501b82645ec83ba2057acd5c9b37f11e815` |

The final feature HEAD SHA is recorded in the external push readback (`MultiRack-Wave4Cleanup-20261215/builder/neon/publication.log`), so this handoff does not carry a self-referential commit ID.

## What changed for players

1. **`F6` / `Shift+F6` pane focus switching (owner decision).** While the map workspace is active, `Tab` and `Shift+Tab` stay locked to candidate and Crop Tree cycling on the map. Pressing `F6` moves keyboard focus forward across the visible panes (`map → #tutorial-dock → right-hand inspector → map`), and `Shift+F6` moves backward. Hidden or collapsed panes are skipped in both directions. Inside a pane entered via `F6`, normal `Tab` / `Shift+Tab` moves between visible controls (excluding descendants of closed `<details>` blocks) and wraps at the pane ends without stepping trees; returning to the map via `F6` or clicking outside restores the map `Tab` lock. Browser `F6` default is prevented only when the app handles it (never while a modal dialog, Starting Menu, Encyclopedia, History drawer or survey inspection is open). Documented in the `?` keyboard shortcuts guide and Step 1 of the Controls reference lesson.
2. **Direct Execute everywhere and stem form key preserved (owner decisions).** Approve remains the single confirmation before Execute in both the tutorial and Money-on free play; no secondary "Confirm felling" modal exists. Step 6's inline field-tag key stays aligned with the engine's timber classes (`A · straight`, `B · sweep`, and the four `C` defect variants, with no invented Class `D`).
3. **Extend primary action contrast (F-02).** `#extend-accept[data-next-action]` ("Apply Marks & Stage Removals") keeps its solid butter background (`var(--s2-butter)`) and dark spruce ink (`var(--s2-butter-ink)`) when highlighted instead of picking up the dark olive translucent wash. Browser-measured WCAG 2.x contrast is **9.73:1** (`rgb(18, 48, 43)` on `rgb(242, 212, 114)`), passing WCAG AA (`≥ 4.5:1`) at both `1920×1080` and `1280×720`.
4. **Updated tutorial, encyclopedia and alert copy (F-03).** Removed stale "Execute and confirm" / "Confirm Execute" / "Tab to advance" copy across Stages 2–4 (`01-reading-releasing.js`, `02-next-generation.js`, `03-timber-habitat.js`), `controls.js`, `store.js` (`EXPLANATIONS` and `SHORTCUTS`), `api.js` (approved-orders alert), and `encyclopedia/topics.js`. Synced `encyclopedia/links.js` with the 12-step Stage 1 flow so Steps 8–10 (`rack1-framework`, `rack2-thinning`, `thinning-execute`) deep-link cleanly to their encyclopedia topics and deleted step keys are removed.
5. **Deterministic Extend auto-preview coalescing (F-04).** Replaced the drop-prone `autoPreviewQueued` microtask guard in `panels/work-plan.js` with `coalescedTask` and `extendNeedsRead`, reading the current `state.extendTreatment` when the microtask runs so synchronous source replacements never drop the latest preview request and stale responses from a changed woodland trigger a single fresh read instead of an erroneous refusal. Refusals still halt auto-retry until the player chooses Try again or changes source.
6. **Dead Execute-confirmation plumbing removed (F-05).** Removed `state.confirmation`, `confirmationStillShown`, `withdrawConfirmation`, and dead `#execute-dialog` references across `api.js`, `store.js`, `main.js`, and `dialogs/execute-confirm.js`. Retained `confirmationOf(view)` in `dialogs/execute-confirm.js` so `commands.js` keeps its server fence (`sessionId`, `source`, `planStateRevision`, `planId`, `executionKey`), stale-plan refusal, double-click busy guard, and receipt clear/planting records. `src/Ui/wwwroot/**` (legacy single-area page) is untouched and retains its dialog.
7. **Smoke, unit and browser-driver alignment (F-01).** Updated `tests/ui-smoke-multiarea.sh`, all 22 legacy browser drivers named in `REVIEW.md` (via shared helper `tests/shared/direct-execute.mjs`), and six pre-existing stale JS unit suites, and added dedicated unit and Chromium verification under `tests/wave4-cleanup/`.

No forestry or simulation math, save-format, package, dependency, `Assets/`, 3D baseline, `src/Core/**`, `src/Ui/wwwroot/**`, or `.p0ref` changes. CSP remains clean (zero inline `style="..."` attributes, zero `<style>` elements, exactly one `<script type="module" src="multi/main.js"></script>` tag).

## Exact file list

All lab paths are relative to `Tools/MultiRackSitkaP1Lab`.

- **UI modules under `src/Ui/multi/` (13 files):**
  - `api.js`: removed dead `state.confirmation` / `withdrawConfirmation` checks; updated unfinished-approved alert copy.
  - `candidate-cycling.js`: added `FOCUS_PANES`, `isPaneSwitchKey`, `nextFocusPane`, `paneTabWrapIndex`; updated `mapWorkspaceOwnsTab` for `paneFocusFromF6`.
  - `dialogs/execute-confirm.js`: removed dead `confirmationStillShown` / `withdrawConfirmation` and unused dialog fields; retained `confirmationOf()`.
  - `encyclopedia/links.js`: synced Stage 1 `TUTORIAL_TOPICS` keys with the 12-step Wave 4 flow (`rack1-framework`, `rack2-thinning`, `thinning-execute`) and removed seven deleted pre-Wave-4 keys.
  - `encyclopedia/topics.js`: updated Work Plan / CCF / harvesting execution copy to direct Execute.
  - `main.js`: wired `F6`/`Shift+F6` pane switching, pane `Tab` wrapping (excluding descendants of closed `<details>`), `focusin` lock restoration, and removed dead `confirmationStillShown`/`withdrawConfirmation` hooks.
  - `multi.css`: added `#extend-accept[data-next-action]` solid butter/spruce contrast rule (F-02).
  - `panels/work-plan.js`: replaced `autoPreviewQueued` with `coalescedTask` and `extendNeedsRead`, plus stale-root re-read handling (F-04).
  - `store.js`: documented `F6 / Shift + F6` and updated `Tab` / `Advance Year` / `work-plan-gate` copy; removed `state.confirmation` and confirmation hooks.
  - `tutorial/lessons/01-reading-releasing.js`: updated Stage 2 `execute` copy.
  - `tutorial/lessons/02-next-generation.js`: updated Stages 3 and 4 `execute` copy.
  - `tutorial/lessons/03-timber-habitat.js`: updated `execute` copy.
  - `tutorial/lessons/controls.js`: documented `F6`/`Shift+F6` and map `Tab` cycling; updated `execute` and `advance-history` copy.
- **New tests and shared helpers (3 files):**
  - `tests/shared/direct-execute.mjs`: shared `NO_EXECUTE_MODAL`, `NO_EXECUTE_MODAL_LABEL`, `RECEIPT_TEXT`, `executedAfter`.
  - `tests/wave4-cleanup/wave4-cleanup.test.mjs`: unit suite covering F-03 copy audit, F6/Tab logic and closed-`<details>` filter, F-04 coalescing, F-05 dead-code absence, CSP/F-02 rules, and Step 6 A/B/C stem form classes.
  - `tests/wave4-cleanup/drive-wave4-cleanup.mjs`: focused headless Chromium driver at `1920×1080` and `1280×720` (F6 forward/reverse + collapsed-inspector skip + `preventDefault` scope, F-04 3 opens + source switch + same-task double replacement, F-02 computed contrast, direct Execute + double-click).
- **Updated smoke and unit suites (10 files):**
  - `tests/ui-smoke-multiarea.sh`: aligned `M09` (`ccf-snag-stem`), VM sandbox Web globals (`AbortController`, `AbortSignal`, `MutationObserver`, `performance`, `queueMicrotask`, selector combinators, `parentElement`, `document.addEventListener`), direct Execute (F2e, J25, J26, P2), `#rack-selector`, player-facing tree labels/titles, Crop Gate, Wave 2B competitor row layout, and Wave 2A Results panel.
  - `tests/crop-turntable/turntable.test.mjs`: aligned with Wave 2 any-living-tree Stand Inspection and selected-tree white floor ring.
  - `tests/demo1-builder/demo1-builder.test.mjs`: bounded Demo 1 Builder CSS slice before Wave 1–4 CSS and updated `W02`/`R8` for Wave 1 unified Map Key ring colours (preserving `>= 3:1` contrast checks across all four themes).
  - `tests/encyclopedia/encyclopedia.test.mjs`: aligned Stage 1 step order, deep links, and copy checks with the 12-step Wave 4 Stage 1 flow.
  - `tests/inspect-focus/inspect-focus.test.mjs`: allowed `tutorialViewReset` between `mapRenderer.render(frame)` and `renderInspectLightChoices()`.
  - `tests/playtest-ch1-ch2-fixes/fixes.test.mjs`: allowed `#quick-mark` inside `#plan-sheet-body` and matched current `habitat` next-action cue.
  - `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs`: updated copy assertions for direct Execute and removed `Tab`-to-advance wording.
  - `tests/tutorial-ch3/chapter3.test.mjs`: updated Execute step copy assertion for direct Execute.
  - `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs`: updated `T1` `TUTORIAL_TOPICS` assertions for removed `inspect` key and added Stage 1 keys.
  - `tests/wave4-stage1-fixes/wave4.test.mjs`: updated `mapWorkspaceOwnsTab` / F6 expectations.
  - `tests/woodland-builder-parity-unlock/unlock-parity.test.mjs`: updated `F02-06` regex for `(!guidedTutorialActive() || tutorialStepAllowsExtend())`.
- **Updated legacy browser drivers (22 files):**
  - `tests/birch-alder-part2-ui/drive-birch-alder-part2.mjs`
  - `tests/crown-ui/drive-crown-ui.mjs`
  - `tests/floating-tutorial-ux/drive-floating-tutorial.mjs`
  - `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`
  - `tests/inspector-portraits/browser-check.mjs`
  - `tests/jay-windstorms-part2-ui/drive-chromium.mjs`
  - `tests/map-first-lenses-ui/drive-map-first-lenses.mjs`
  - `tests/phase1-save-ui/drive.mjs`
  - `tests/phase1-time-history-ui/drive-step2.mjs`
  - `tests/phase2b2a-economy-ui/drive-economy.mjs`
  - `tests/phase2b2b-ui/drive-phase2b2b.mjs`
  - `tests/s0c-parity/drive-parity.mjs`
  - `tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs`
  - `tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
  - `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
  - `tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs`
  - `tests/ui-redesign/drive-ui-redesign.mjs`
  - `tests/view25d-assets/drive-view25d-assets.mjs`
  - `tests/view25d-management-graphics/drive-mg.mjs`
  - `tests/view25d-slice/drive-view25d-slice.mjs`
  - `tests/wave2a-panels/drive-wave2a.mjs`
  - `tests/wave3-stage1-tutorial/drive-wave3.mjs`
- **Documentation (2 files):**
  - `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` (bumped to v1.75)
  - `Docs/Handoffs/MultiRack-Simulation-20261215/wave4-review-cleanup/BUILD-HANDOFF.md` (this file)

## Reproduction and evidence

Run from `Tools/MultiRackSitkaP1Lab` with SDK `8.0.133`, Node `v26.15.0`, and `Chromium 156.0.8078.79 for Linux Mint` (`versions.log`). `E` is the external evidence directory `MultiRack-Wave4Cleanup-20261215/builder/neon`.

```sh
export NODE_OPTIONS=--no-warnings
export CCF_ANGLE=gl
export DOTNET="$(which dotnet)"

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
for t in $(find tests -name '*.test.mjs' | sort); do node "$t"; done
node tests/view25d-management-graphics/test-mg-units.mjs
bash tests/ui-smoke-multiarea.sh
node tests/wave4-stage1-fixes/drive-wave4.mjs "$E/wave4" 1920x1080 1280x720
node tests/wave4-cleanup/drive-wave4-cleanup.mjs "$E/focused" 1920x1080 1280x720
node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs "$E/drivers/stage1-ladder" 1920x1080 1280x720
node tests/wave3-stage1-tutorial/drive-wave3.mjs "$E/drivers/wave3" 1920x1080 1280x720
node tests/wave2a-panels/drive-wave2a.mjs "$E/drivers/wave2a" 1920x1080 1280x720
BROWSER=/usr/bin/chromium PLAYWRIGHT_MODULE="$PLAYWRIGHT_MODULE" node tests/inspector-portraits/browser-check.mjs 1920x1080 "$E/drivers/inspector-portraits-1920"
BROWSER=/usr/bin/chromium PLAYWRIGHT_MODULE="$PLAYWRIGHT_MODULE" node tests/inspector-portraits/browser-check.mjs 1280x720 "$E/drivers/inspector-portraits-1280"
stat -c '%a' .p0ref/SitkaLab.Core.dll && sha256sum .p0ref/SitkaLab.Core.dll && git ls-files '.p0ref/*'
git diff --check 90f6c501..HEAD
```

## Verification results

### Core gates, unit suites and primary browser suites

| Check | Result | Evidence log (`builder/neon/`) |
| --- | --- | --- |
| Release build (`SitkaP1.Ui.csproj -c Release --disable-build-servers`) | **PASS** — 0 warnings, 0 errors | `build-release.log` |
| Debug build (`SitkaP1.Ui.csproj -c Debug --disable-build-servers`, for Linux legacy runners) | **PASS** — 0 warnings, 0 errors | `build-debug.log` |
| Module graph (`node build/2d-gate/module-graph.mjs`) | **PASS** — 46 modules, acyclic, all reachable from `main.js`, 1 module script tag | `module-graph.log` |
| All 28 JS unit suites (`tests/**/*.test.mjs`) | **PASS** — 28/28 passed, 0 failed (including `wave4-cleanup.test.mjs` and all 6 previously failing base suites) | `units/summary.txt`, `units/*.log` |
| Management graphics units (`tests/view25d-management-graphics/test-mg-units.mjs`) | **PRE-EXISTING BASE FAIL** — 111 passed, 4 failed (`GR-U01`, asset crowns, `SP-U14`, `UC-U10` — identical to Wave 4 base) | `units/test-mg-units.log` |
| Multi-area smoke (`tests/ui-smoke-multiarea.sh`) | **PASS** — 385 passed, 0 failed (`≥ 363` baseline floor) | `smoke.log` |
| Wave 4 Stage 1 driver (`tests/wave4-stage1-fixes/drive-wave4.mjs`) | **PASS** — `1920×1080`: 9/9; `1280×720`: 9/9; zero console/page errors, zero overflow | `wave4.log`, `wave4/*.png` |
| Wave 4 cleanup focused driver (`tests/wave4-cleanup/drive-wave4-cleanup.mjs`) | **PASS** — `1920×1080`: 6/6; `1280×720`: 6/6; `#extend-accept[data-next-action]` contrast **9.73:1**; 10/10 handled F6/Shift+F6 prevented, dialog F6 not prevented; 3 opens + source switch + same-task double replacement; direct Execute single-execution on double-click; zero unexpected console/page errors (1 intentional HTTP 409 verified on empty-Rack-2 Extend switch), zero overflow | `focused.log`, `focused/*.png` |
| Guardrails & hygiene (`.p0ref`, forbidden paths, `git diff --check`) | **PASS** — `.p0ref/SitkaLab.Core.dll` untracked, mode `444`, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; zero forbidden paths; `git diff --check` clean | `guardrails.log` |

### Per-driver table (22 updated legacy browser drivers + smoke)

All 22 legacy browser drivers were updated for F-01 (`tests/shared/direct-execute.mjs`, removed `#execute-dialog` / `#execute-confirm` / `#rack-crop` / `#tutorial-extend`, and Wave 4 Stage 1 steps) and empirically run on Linux Chromium. Drivers that fail before reaching Execute due to pre-existing pre-Wave-4 architectural changes (Demo 1 scope gating of Money/New Woodland MA-1/Trees lens/later species, removed 2D `#map` SVG, Starting Menu blank start, or Windows-Edge `--disable-gpu` headless WebGL2 launch flags) are recorded honestly rather than marked PASS.

| # | Driver / script | Status | Viewports | Log (`builder/neon/`) | Notes |
| --- | --- | --- | --- | --- | --- |
| 0 | `tests/ui-smoke-multiarea.sh` | **PASS** | N/A (HTTP + DOM stand-in) | `smoke.log` | 385 passed, 0 failed (`M09` + `J01..J99` + `F2` + `R2` + `R3` + `P2` + `S2`). |
| 1 | `tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs` | **PASS** | `1920×1080`, `1280×720` | `drivers/stage1-ladder.log` | 62 assertions (1920) & 65 assertions (1280), 15 groups passed, 0 failed. |
| 2 | `tests/wave3-stage1-tutorial/drive-wave3.mjs` | **PASS** | `1920×1080`, `1280×720` | `drivers/wave3.log` | 194 assertions (1920) & 197 assertions (1280), 40 groups passed, 0 failed. |
| 3 | `tests/wave2a-panels/drive-wave2a.mjs` | **PASS** | `1920×1080`, `1280×720` | `drivers/wave2a.log` | 12/12 checks passed at both viewports (2-rack & 5-rack, exclusive Overlays, Extend, Results). |
| 4 | `tests/inspector-portraits/browser-check.mjs` | **PASS** | `1920×1080`, `1280×720` | `drivers/inspector-portraits-1920.log`, `drivers/inspector-portraits-1280.log` | 11/11 passed at both viewports, including direct Execute (`Habitat → executed Felled → Habitat`). |
| 5 | `tests/ui-redesign/drive-ui-redesign.mjs` | **FAIL (pre-Wave-4 drift; R5-c PASS)** | `1920×1080` (`plan` phase) | `drivers/ui-redesign.log`, `drivers/ui-redesign-plan/probe.log` | Direct Execute verified under Money-on (`R5-c` PASS: `no dialog true/true; events 0 → 1; year 0 → 0` on double-click). Pre-existing failures: `R1-a` expects old 400 px panel width (now 380 px since Wave 2A), later phase waits on `#pending-orders-summary` / unexpected 409s from pre-Wave-4 UI drift. |
| 6 | `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080`, `1280×720` | `drivers/floating-tutorial.log` | Pre-Wave-3/4 Stage 1 flow drift (`Timeout waiting for step observe` at 1920×1080; Stage 1 now starts at `camera` and has 12 steps). |
| 7 | `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080`, `1280×720` | `drivers/tutorial-flow-fix.log` | Pre-Wave-3 starter tree count (`livingCount: 252`) and removed 2D SVG crown click (`no unobstructed eligible crown`). |
| 8 | `tests/jay-windstorms-part2-ui/drive-chromium.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080`, `1280×720` | `drivers/jay-windstorms.log` | Timed out waiting for initial woodland (Starting Menu blank start + Demo 1 scope hides Jay/Windstorms). |
| 9 | `tests/view25d-slice/drive-view25d-slice.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080`, `1280×720` | `drivers/view25d-slice.log` | Timed out waiting for old New Woodland dialog MA-1 choice (hidden under Demo 1 scope). |
| 10 | `tests/view25d-assets/drive-view25d-assets.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080` | `drivers/view25d-assets.log` | Same old New Woodland MA-1 dialog + pre-existing `U03`/`U04` unit drift. |
| 11 | `tests/view25d-management-graphics/drive-mg.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080` | `drivers/view25d-mg.log` | Passed `MG12-02`, `MG08-00`, `MG04-01`, `MG12-06`; timed out waiting for Crop Tree marked at line 240 (pre-existing base drift). |
| 12 | `tests/birch-alder-part2-ui/drive-birch-alder-part2.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/birch-alder-part2.log` | Windows-Edge CDP driver (`run-birch-alder-part2-edge.sh` requires WSL `wslpath`/Edge); Linux Chromium probe timed out on pre-Starting-Menu `/multi` render + Demo 1 scope hides Birch/Alder. |
| 13 | `tests/crown-ui/drive-crown-ui.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/crown-ui.log` | Windows-Edge CDP driver; Linux probe timed out waiting for removed 2D `#map` initial load. |
| 14 | `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/fullscreen-layout.log` | Windows-Edge CDP driver; Linux probe timed out waiting for new 5-rack woodland (Demo 1 locked Woodland Builder / `--disable-gpu`). |
| 15 | `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` | **NOT TESTED (Edge/WebGL2)** | `1920×1080` probe | `drivers/map-first-lenses.log` | Windows-Edge CDP driver spawns `--disable-gpu`; `start-menu.mjs` timed out waiting for WebGL2 `#view25d-host canvas`. |
| 16 | `tests/phase1-save-ui/drive.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/phase1-save.log` | Windows-Edge CDP driver; Linux probe timed out waiting for removed 2D `#map` render. |
| 17 | `tests/phase1-time-history-ui/drive-step2.mjs` | **NOT TESTED (Edge/WebGL2)** | `1920×1080` probe | `drivers/phase1-time-history.log` | Windows-Edge CDP driver spawns `--disable-gpu`; `start-menu.mjs` timed out waiting for WebGL2 canvas. |
| 18 | `tests/phase2b2a-economy-ui/drive-economy.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/phase2b2a-economy.log` | Windows-Edge CDP driver; Linux probe timed out on pre-Starting-Menu `/multi` render + Demo 1 scope hides Money. |
| 19 | `tests/phase2b2b-ui/drive-phase2b2b.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/phase2b2b.log` | Windows-Edge CDP driver; Linux probe timed out on pre-Starting-Menu `/multi` render + Demo 1 scope hides Money. |
| 20 | `tests/s0c-parity/drive-parity.mjs` | **NOT TESTED (Edge/WebGL2)** | `1920×1080` probe | `drivers/s0c-parity.log` | Windows-Edge CDP driver spawns `--disable-gpu`; `start-menu.mjs` timed out waiting for WebGL2 canvas. |
| 21 | `tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs` | **NOT TESTED (Edge/pre-Wave-4 drift)** | `1920×1080` probe | `drivers/scots-pine-part2.log` | Windows-Edge CDP driver; Linux probe timed out on pre-Starting-Menu `/multi` render + Demo 1 scope hides Scots Pine. |
| 22 | `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` | **FAIL (pre-Wave-4 drift)** | `1920×1080` probe | `drivers/tutorial-part1.log` | Passed 6/9 (`R06`, `R08` Controls/Reset/Reload); failed clicking removed `[data-lens-btn="trees"]` (Trees lens merged into Unified Woodland View in Demo 1). |

## Module and baseline count changes

- **Module graph (`build/2d-gate/module-graph.mjs`):** **Unchanged at 46 modules**, acyclic, all reachable from `main.js`, 1 module `<script>` tag. `dialogs/execute-confirm.js` was retained as the home of `confirmationOf(view)` (the server fence + receipt clear/planting snapshot used by `commands.js`), keeping `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, and `module-graph.mjs` unchanged.
- **Baseline counts (`build/2d-gate/baseline-counts.json`):** **Unchanged.** `tests/ui-smoke-multiarea.sh` now passes with **385 passed, 0 failed**, clearing the existing `uiSmokeMultiarea` gate (`minPassed: 363`, `maxFailed: 0`) with 22 assertions of headroom.

## Residual risks and open owner decisions

1. **Legacy pre-Wave-4 browser drivers (18 of 22).** Updating the 22 drivers removed all stale `#execute-dialog` / `#execute-confirm` / `#rack-crop` / `#tutorial-extend` references, and 4/4 active Wave 2A–4 / portrait drivers plus `ui-smoke-multiarea.sh` pass cleanly at both viewports (with Money-on Direct Execute also verified in `drive-ui-redesign.mjs` `R5-c`). The remaining 18 older drivers still fail or cannot boot WebGL2 on Linux due to earlier milestones (Demo 1 scope gating, removed 2D `#map`, Unified Woodland View removing the Trees lens, or Windows-Edge `--disable-gpu` runners). **Owner decision needed:** retire those superseded pre-Demo-1 / Windows-Edge drivers or schedule a dedicated Linux-Chromium port lane for the ones still wanted.
2. **Pre-existing `test-mg-units.mjs` failures (4 of 115).** `GR-U01`, asset crowns, `SP-U14`, and `UC-U10` fail identically on untouched base `90f6c501` and are outside this cleanup lane's scope.
3. **`F6` focus cycle scope.** `F6` / `Shift+F6` cycles across the three primary workspace regions (`map`, `#tutorial-dock`, `#side` inspector). Top-bar utility controls (e.g. `Advance Year`, `History`, `Encyclopedia`) and bottom lens/overlay pills remain reachable by mouse or their existing shortcuts (`Shift+1/2`, `G`, `?`, etc.); if keyboard-only top-bar/lens cycling is desired later, those regions can be added to `FOCUS_PANES` as a follow-up.

## Builder provenance

| Role | Provider / model | Basis |
| --- | --- | --- |
| Builder (sole writer, no subagents) | Google Antigravity, Gemini 4 Neon (High) | Active runtime self-report; completed, fixed, and verified the Wave 4 review follow-up cleanup lane in the existing feature worktree (preserving and finishing prior interrupted work) |
