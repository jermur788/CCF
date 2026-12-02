# IMPLEMENTER RESULT — MULTI-2D Floating Tutorial UX (Lane B)

**Status: implemented and verified by browser automation. NOT merged. Not independently reviewed. Unity not involved (2D lab only).**

| Item | Value |
|---|---|
| Branch | `feat/multi-2d-floating-tutorial-ux-20261202-v1` |
| Base (pinned) | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (`origin/integration/2d-sim`; confirmed it is still the merge base) |
| Implementation commit | `2b2f9b67e598ec366e4d42b1a6f9c7315e950db3` |
| Handoff-docs commit | the commit that adds this file (its full SHA is in the implementer's report back to the coordinator) |
| Evidence (outside repo, mode 700) | `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/` |
| Tooling | .NET SDK 8.0.133 (global.json), node v26.14.0, Chromium 156.0.8078.79 headless over CDP (Edge is not installed) |
| Author | Claude Opus 5.5 (implementer). A non-author review is required. |

## What changed, per file (all under `Tools/MultiRackSitkaP1Lab/`)

| File | Change |
|---|---|
| `src/Ui/multi/multi.html` | `#tutorial-dock` (with `#learn-step` unchanged inside it) moved out of `#side` into the map's `.ov-top-left` overlay, after the tools pill. Added a bar with `#tutorial-dock-title` and the `#tutorial-dock-toggle` minimise button, plus `#next-action-cue` (sr-only). `#add-reference` moved from the bottom `.ref-links` row into the reference card as a clear `secondary fell-self-button` labelled **Fell this tree**, with a one-line note under it. |
| `src/Ui/multi/multi.css` | Replaced the pinned-dock rule with the floating card: 360 px at ≥1600 px wide, 340 px below that, never wider than the map minus the toggle; dark woodland backdrop, gold border, shadow, scrolls internally, stops above the bottom-left legend. Blank-start rules updated: the card is exempt from the "hide everything but the action row" rule; `#side` and the inspector toggle now appear only for Learn, because the card no longer lives in the column. Added the reusable `[data-next-action]` highlight: gold ring, warm fill, glow, a pulse only under `prefers-reduced-motion: no-preference`, and a **Next** tag. The runner's outline spotlight is muted while a highlight shows. Added the crop-gate note style, dashed locked rows and the Fell-this-tree row. |
| `src/Ui/multi/main.js` | `syncTutorialDock()` extended (no new tutorial observer): renders the bar (step counter, or the prompt when minimised), keeps the minimise choice in `sessionStorage` only, and calls `refreshNextAction()`. New `NEXT_ACTION_BY_STEP` map with resolvers (see `HIGHLIGHT-MAPPING.md`). The highlight is also refreshed after a pane switch, after the inspector collapses or expands, and after the Add result is dismissed. The map frame gives competitor rank buttons a "Mark the selected tree as a Crop Tree first" blocked reason while the gate is shut, and a click on a disabled rank button announces the gate sentence. |
| `src/Ui/multi/panels/fell-draft.js` | `CROP_GATE_TEXT` and `competitorCropGateActive()` (a report is shown and its target is not in the area's `cropTreeIds`). While shut: every tick is disabled, `#competitor-crop-gate` sits above the list, `aria-describedby` is on the `ol.comp-rows`, stale draft ticks are dropped (page-only state, nothing sent) so the existing `renderCommandGate()` keeps `#add-button` disabled, the caption reads "Locked until this tree is a Crop Tree.", and `toggleDraft()` refuses ticks (this covers the numbered map buttons too). |
| `src/Ui/multi/panels/inspector.js` | `#add-reference` labelled through `setIconLabel` as **Fell this tree**, with an aria-label saying it adds one pending Fell order. Visibility is unchanged: a living tree that is not a Crop Tree (the engine refuses to fell a Crop Tree). It still calls the existing `onAddReference` → `addSequence([treeId])` → `api/multi/pending/add`, with the existing note/reason and approved-plan guards. No direct fell path exists. |
| `src/Ui/multi/panels/work-plan.js` | `onPaneChange(listener)`; `showPane()` calls it last. Presentation only. |
| `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` | New suite (G1–G4). It imports, without modifying, `tests/tutorial-flow-fix/harness.mjs` and defaults to the Debug DLL. |

Not touched: `tutorial/**`, `map/**` (the 9-method `MapRenderer` contract is unchanged), `api.js`, `commands.js`, `store.js`, Core, `wwwroot`, `build/2d-gate/**`, the fenced test suites, Assets, Packages, ProjectSettings, and the Woodland/Trees tabs. No JS forestry or money arithmetic. No packages added.

## Commands and results

All commands ran from the lab root on implementation commit `2b2f9b67` unless noted. Logs are under the evidence folder.

| Gate | Command | Result |
|---|---|---|
| P0 reference | `bash build/build-p0-core-ref.sh` | built; `.p0ref` is git-ignored |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **0 Warning(s), 0 Error(s)** (`gates/build-static-fence.log`) |
| Debug build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **0 Warning(s), 0 Error(s)** |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS**: 26 modules, acyclic, all reachable, 1 module script tag |
| File fence | `git diff --stat origin/integration/2d-sim...HEAD` plus grep for fenced paths and for paths outside the writable list | **PASS**: 7 files, all in the writable list; fenced paths touched: NONE; outside the list: NONE |
| New suite | `node tests/floating-tutorial-ux/drive-floating-tutorial.mjs <evidence>` | **PASS 82 / 0**. 1920x1080: G1 9/0, G2 17/0, G3 13/0, G4 2/0. 1280x720: G1 9/0, G2 17/0, G3 13/0, G4 2/0 (`floating-tutorial-summary.json`, `floating-tutorial-run.log`, `gates/new-suite.out`) |
| Fullscreen layout (unchanged suite) | `EDGE=/usr/bin/chromium bash tests/screen-polish-ui/run-fullscreen-regression-linux.sh <dir>`. This is the existing Linux runner: it starts the server, seeds `woodland/new`, then runs `node tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs --url <capability>/multi --out <dir>` with `EDGE=/usr/bin/chromium`. | Run 1: **FAIL**. 1280x720 passed all 8 gates + M1; 1920x1080 passed G1–G6, then FATAL "cannot click #approve (not rendered)": the driver found no enabled competitor tick right after its Crop toggle sequence, so nothing was queued. Reruns 1–3 on the same commit: **PASS, 0 failed** each (8 gates × 2 viewports + M1). Base: PASS 1/1. See Limitations L-1. (`gates/fullscreen.out`, `fullscreen-layout/`, `fullscreen-layout-rerun{1,2,3}/`) |
| Tutorial flow fix (unchanged suite) | `UI_DLL=…/Debug/net8.0/sitkap1-ui.dll node tests/tutorial-flow-fix/drive-tutorial-flow.mjs <dir>` | **FAIL 79 / 4**. `single`: all PASS at both viewports. `intro`: FATAL at both viewports (waiting for the Learn tab on the blank start); this is **identical on base** (base 91 / 2, same 2 intro FATALs). `multi`: FATAL "Timeout waiting for competitor ranks" at both viewports. **By design (R3):** `multi` (drive-tutorial-flow.mjs:377–380) adds competitors around trees it never marked as Crop Trees, which R3 now forbids. Passes on base. |
| Screen polish (unchanged suite) | `EDGE=/usr/bin/chromium bash tests/screen-polish-ui/run-screen-polish.sh <dir>` | **FAIL, identical to base**: 2 PASS lines / 6 FAIL lines on both. G1 Blank start PASS at both viewports. The main flow is FATAL at "cannot click guided (not rendered)" and the learn flow (G5) at "#inspector-toggle covered at its centre" on base too. The driver predates the three-page introduction merged into the base. Separately, its G2/G4 `dockOk` requires the dock **not** to overlap the map, which contradicts R1 by design; it never runs, because of the earlier FATAL. |

Base comparison: the six UI files were checked out from `e2fcc768` (`git checkout e2fcc768 -- …`), rebuilt in Debug and run through the same three regression suites (`base-comparison/`), then restored with `git checkout HEAD -- src/Ui/multi`. The run-log headers in `base-comparison/` print `HEAD 2b2f9b67` because the runner reads git HEAD; the built UI was the base UI.

## What the new suite asserts (measured numbers in `floating-tutorial-summary.json`)

- **G1:** at step `crop` with a tree selected, at 1920x1080 the card measured 360x469 at (8,182). It is inside `#map-pane` and entirely left of `#side` (card right edge 368 ≤ side left edge 1600), with 0 px² overlap with `#tree-panel` and `#inspector-body`. `#side` contains zero tutorial nodes. The Tree pane is 1030 px tall, equal to the full available panel height of 1030 px; the old dock could take up to 384 px. Overlay wrapper `pointer-events: none`, card `auto`. `elementFromPoint` at 4 probes outside the card hits the map. A real click on a crown level with the card selects that tree. The inspector toggle is reachable. Minimise: the bar shrinks to 36 px and shows "Step 3 of 13 · Mark your first Crop Tree to favour.", then restores. 1280x720: card 340x454 at (8,178), right edge 348 ≤ 990, Tree pane 670 px = 670 px available (the old dock could take up to 302 px), 3 click-through probes on the map; the same checks pass.
- **G2:** no highlight before a lesson starts. Live highlights with gold `rgb(241, 213, 142)`, a 3 px ring, the "Next" tag, `data-next-action` and `aria-describedby~=next-action-cue`, one element each time: observe → `#stand-chip`; trees → Trees lens; crop with no tree selected → `#inspector-empty`; crop with an unmarked tree → `#crop-button`; mark → `#add-button`; wave1 right after an Add → the result's Dismiss, then `#add-button`; wave1 with an unmarked tree → `#crop-button`; execute1 → Work Plan tab → `#approve` → `#execute`; advance1 → `#advance` (4 years advanced); compare1 → Learn tab → `#learn-then-now`; wave2 → a release control. After "Pause this lesson", zero highlights remain (class, attribute and aria cue).
- **G3:** unmarked tree: 5/5 ticks disabled; Add disabled; the exact sentence sits directly above the list with `aria-describedby`; the 5 map rank buttons are `aria-disabled`; real clicks on a tick and on a rank button leave the draft at 0. **Fell this tree** is enabled and queued exactly 1 pending order for that tree (status `PendingFell`): pending +1, events, workRevision and dead-tree counts unchanged, no plan approved. Per-order removal from the Work Plan works. A second tree, once marked as a Crop Tree, unlocks 5/5 ticks with the same selection and no reload (327 ms at 1920 and 337 ms at 1280, including the server round trip). Fell this tree is hidden for a Crop Tree. One tick enables Add, and Add queues the order.
- **G4:** 0 console errors, exceptions, CSP violations or 404s; the server exits cleanly on SIGINT.

## Screenshots

- `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/floating-tutorial-full-inspector-1920x1080.png`
- `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/crop-tree-button-highlight-1920x1080.png`
- `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/competitor-gate-locked-vs-unlocked-1280x720.png` (two panels: locked | unlocked)

## Known limitations and items for the reviewer

- **L-1 Fullscreen-layout 1920 G7 failed once and then passed 3/3.** In the failed run, the panel-open screenshot shows the Crop Tree marked and its ticks enabled with 0 selected. So at the instant the driver listed enabled ticks, none were enabled or rendered. The likely cause is the driver reading ticks while the competition re-read after its Crop mark/unmark/mark sequence is still in flight. The driver waits only for `!busy`, and the competition read is a separate request. I could not reproduce it, and I cannot exclude that the new lock (disabled while not a Crop Tree) widens that window compared with base, where ticks were always enabled when present.
- **L-2 Behaviour change by design:** any flow that ticks competitors of a tree that is not a Crop Tree now stops. This breaks tutorial-flow-fix `multi`, and probably other older UI drivers that do the same (not run: `crown-ui`, `map-first-lenses-ui`, `phase1-time-history-ui`, `s0c-parity`, `tutorial-part1-ui`, `ui-smoke*.sh`). Those suites were out of scope and not run.
- **L-3** screen-polish `dockOk` (dock must not overlap the map) is incompatible with R1 and needs updating by whoever owns that suite.
- **L-4** The floating card covers the top-left of the map, including the "Rack 1" name pill at the woodland's left edge when the woodland is fitted. It can be minimised to a 36 px bar.
- **L-5** Pre-existing and not changed: in the Tree panel the "Add selected to Fell plan" label runs into the "Clear" link at 290–320 px inspector widths (visible in the screenshots).
- **L-6** Highlights are keyed by step id only, because the lesson id is not in the DOM (see `HIGHLIGHT-MAPPING.md`). `advance2`, `wave3`, `finalReview` and the controls-lesson steps use the same resolvers but were not driven live. The execute-confirmation dialog highlight (`#execute-confirm`) only appears if a render happens while the dialog is open; in the run it stayed on `#execute` (recorded as info, not a gate).
- **L-7** The 820 px narrow layout was not driven by a test. CSS caps the card at `100vw − inspector − 64 px`, and the inspector toggle sits above the overlay (z-index 9 vs 5).
- Not run, per the packet: `selftest.sh`, Unity, Core/Save sweeps, legacy smoke scripts.
