# Independent Review — Flat-2D Map Retirement (`Tools/MultiRackSitkaP1Lab`)

## 1. Reviewed Target & Provenance

- **Implementation commit reviewed:** `392a680a041e6fc755f89b330d66bb8b522a029d` (`feat(simulator): make the angled stand the sole woodland view`)
- **Feature branch tip reviewed:** `0cbecf9e712054cecf9687582e48b663792ccbd8` (`feat/multi-2d-retire-flat-2d-v1`, adding `BUILD-HANDOFF.md`)
- **Pinned base:** `a973357b94fc3555c6d4e480234af6e4ca68022d` (`origin/integration/2d-sim` confirmed unchanged at `a973357b94fc3555c6d4e480234af6e4ca68022d`)
- **Protected main:** `origin/main` confirmed unchanged at `bdeb6a324acaf4129c10fb0846faac8b64974360`
- **`.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified unchanged)
- **Diff scope (`a973357b..392a680a`):** 49 files changed, 1,117 insertions(+), 5,957 deletions(-); `392a680a..0cbecf9e`: 1 file (`BUILD-HANDOFF.md`, 123 lines).
- **Review independence & model:** Fresh read-only reviewer session launched on an isolated review worktree (`review/multi-2d-retire-flat-2d-v1`); zero edits made to implementation or test files. Model: Gemini 4 Neon.

## 2. Independent Verification Results

Executed inside `Tools/MultiRackSitkaP1Lab` in WSL Ubuntu with `.NET 8.0.134` (`/home/jer/.dotnet/dotnet`) and native Linux Node `v22.22.1` (`/home/jer/.local/node/bin/node`, `NODE_OPTIONS=--no-warnings`). No servers or browser/CDP harnesses were started.

| Check | Observed Result |
| --- | --- |
| `DOTNET_ROOT=/home/jer/.dotnet /home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 warnings, 0 errors (exit 0). |
| `node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag (exit 0). |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp>` | **PASS** — U01–U26: 26 passed, 0 failed (U07: 9, U12: 9, U23: 15, U24: 48, U25: 84, U26: 205 assertions; exit 0). |
| `node tests/crop-turntable/turntable.test.mjs` | **PASS** — 47 checks passed (exit 0). |
| `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — 142 passed, 0 failed (exit 0). |
| `node tests/theme/theme.test.mjs` | **PASS** — 26 checks passed (exit 0). |
| `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 73 passed, 0 failed (exit 0). |
| `node tests/custom-woodland-ui/compact-frame.test.mjs` | **PASS** — 251 passed, 0 failed, 1 skipped (`CWB-R5-C20`, Cycle 4 captures absent); 1,704 walker cases, 17 named cases, 42 Cycle 5 cases (exit 0). |
| `node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — 29 checks, 0 failed (exit 0). |
| `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 48 assertions passed (exit 0). |
| `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** — Chapter 1–2 static contracts 2.1–2.6 (exit 0). |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** — 44 assertions (exit 0). |
| `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — 34 assertions (exit 0). |
| Syntax check (`node --check` / `bash -n`) on all modified/added `.js`, `.mjs`, `.sh` | **PASS** — parses cleanly (does not catch broken strings inside `evaluate()` template literals; see findings). |
| Dead-reference grep 1 (`renderer-svg\|svgRenderer\|view-mode-(2d\|25d)\|view-switch\|data-view-mode\|activeViewMode\|switchViewMode\|updateViewSwitchButtons\|stand25dDefaultTried\|viewSwitchBusy`) | **PASS** — empty output, exit 1. |
| Dead-reference grep 2 (`2D Map\|flat 2D\|2D (<->\|->\|/\|vs) 2.5D`, excluding `vendor/**`) | **PASS** — empty output, exit 1. |
| `git diff --check a973357b 0cbecf9e` | **PASS** — clean, exit 0. |

**Pre-existing base failures confirmed (not attributed to this change):**
- `tests/view25d-assets/test-asset-geometry.mjs`: 18 passes then fails at line 237 (asset-vs-procedural species expectation).
- `tests/view25d-assets/test-asset-log-orientation.mjs`: 3 passes then `TypeError` at line 35 (null fallen-log model).
- `tests/view25d-management-graphics/test-mg-units.mjs`: 115/119 passed; same 4 pre-existing failures (`GR-U01` ground block provenance, crown height above H, `SP-U14` quick-mark source contract, `UC-U10` T-key source contract).

## 3. Substantive Review (Items A–I)

### A. Weakening or faking — **NEEDS CHANGES (BLOCKING)**

- **BLOCKING (`REV-B1`): Live non-2D assertions silently deleted in `tests/tutorial-planting/chapter2.test.mjs`.**
  - At base `a973357b`, lines 430–468 contained 23 assertion sites covering Stage 1 copy and live tutorial spotlight mechanics. In `392a680a` (lines 426–438), 19+ assertions unrelated to flat-2D retirement were deleted rather than preserved or updated:
    1. `CHAPTER1.steps.filter((s) => s.title !== undefined).map((s) => s.id)` equals `['observe']`.
    2. Chapter 1 `camera` step drag-direction regression check (`left mouse button to pan`, right-drag rotation/orbit, scroll-wheel zoom, and absence of inverted wording — `01-reading-releasing.js:70` changed `rotate` to `orbit`, and the test deleted the whole check instead of updating the regex).
    3. The entire Overlays inline-spotlight & Escape-clear contract (14 assertions): `ch1('crop').spotlight === 'overlays'`, `ch1('wave1').spotlight === 'focal-crop'`, `applySpotlight` adding `.tutorial-spotlight` to `#overlays-toggle`, `paintInlineSpotlight` setting `!important` `outline`/`outline-offset`/`box-shadow` and `INLINE_SPOTLIGHT_ATTR`, `clearSpotlights` removing all three properties + class + attribute, `applySpotlight` starting with `clearSpotlights()`, and `tutorialEscape` calling `clearSpotlights()`. None of these depend on flat-2D SVG; `src/Ui/multi/tutorial/runner.js` still implements them and `tests/playtest-ch1-ch2-fixes/fixes.test.mjs:39` only checks one call line, not the implementation or clear path.
  - **Minimal correction:** Restore the single-title check, the `camera` drag-direction check (matching `right button to orbit`), and the entire `Overlays` spotlight / `paintInlineSpotlight` / `clearSpotlights` / `tutorialEscape` block in `tests/tutorial-planting/chapter2.test.mjs`.

- **BLOCKING (`REV-B2`): Broken edits in 2.5D browser test drivers will fail or crash at runtime.**
  - `tests/view25d-management-graphics/mg-cdp.mjs:204`: `Boolean(\${CANVAS})` escapes `$` inside a template literal, sending literal `Boolean(${CANVAS})` to the browser (`SyntaxError`) on every call to `waitWoodlandReady` / `newWoodland`.
  - `tests/view25d-management-graphics/drive-mg.mjs:844`: `diag: \${DIAG}` escapes `$` inside the `evaluate()` template literal in `fallbackRun` (`MG12-06`), causing a browser `SyntaxError` in the WebGL2-disabled check.
  - `tests/view25d-slice/drive-view25d-slice.mjs:299–301`: `startStandardWoodlandViaNewDialog` renamed `crowns` to `standMounted` on line 299, but line 301 still checks `st.crowns > 0` (`undefined > 0` is always `false`), causing every blank-start bootstrap to time out.
  - `tests/view25d-assets/perf-view25d-assets.mjs:132`: Deleted `mountMs`, `assetReadyMs`, and `cycles` declarations, but line 132 still interpolates all three in `console.log(...)` -> throws `ReferenceError: mountMs is not defined`.
  - `tests/view25d-management-graphics/drive-ui-controls.mjs:188–221`: Edited to remove `#view-mode-25d` on line 222, yet left `UC-04` (`#candidate-halos [data-habitat-ring=...]`, line 197) and `UC-08a` (`#candidate-halos .cand-halo-crop` / `.cand-halo-habitat`, lines 208–220) querying deleted flat-2D SVG elements, guaranteeing failure/timeout before `UC-08b`, `UC-05`, `UC-06`, etc. run.
  - **Minimal correction:** Fix the two escaped `\${...}` interpolations, change `st.crowns > 0` to `st.standMounted`, remove the deleted variable interpolations from `perf-view25d-assets.mjs:132`, and retire/update the `#candidate-halos` SVG checks in `drive-ui-controls.mjs:188–221` (retaining `UC-04`'s engine/chip/prune assertions).

- **NON-BLOCKING (`REV-NB1`): `tests/view25d-slice/drive-view25d-slice.mjs` retired all of `A03b` instead of keeping the 2.5D half.**
  - Removing the 2D SVG coordinate comparison in `A03b` was required, but the 2.5D-only screen-space non-mirrored projection check (`ok25DN && ok25DE`, north projecting higher than south and east further right than west via `projectWorldToClient`) is still meaningful for the sole stand view and was dropped alongside the 2D half.

- **NON-BLOCKING (`REV-NB2`): Minor test cleanup notes (otherwise legitimate retirements).**
  - `tests/crown-ui/drive-crown-ui.mjs` (69 -> 37 check sites; -1,125 lines): Every removed block targeted flat-2D SVG layers (`#map`, `#crowns`, `#rank-layer`, `#marks`, `#lane-borders`, `svgRenderer`). Retained checks cover Map Key art/icons, Work Plan status, rack navigation, minimap, and Save v3. Minor nit: line 554 logs `l10.pills` (now `undefined`).
  - `tests/ui-smoke-multiarea.sh` (190 -> 185 check sites; -270 lines): Retired `svgRenderer` contract tests and delayed `api/multi/hit` tests (its `POINT_CLICK` -> `api/multi/hit` path was removed from `main.js`). Adapted selection, rank toggle, ground points, and juvenile pick to `MAP_INTENT_KINDS` via `adapterWitness`. Non-blocking gap: retiring the contract block dropped the only test asserting `assertMapRenderer({})` throws `TypeError` and `elevationOf()` defaults.
  - `tests/theme/theme.test.mjs` (27 -> 26 runtime checks): Legitimately retired the SVG `.spacing-ring` group and SVG rule assertions. Dropping the whole `outsideDefaults` hardcoded-literal scan also removed the non-2D surround/side literals (`#142218`, `rgba(13, 25, 40, .97)`); verified by grep that neither appears outside the defaults block in `multi.css`.
  - `tests/candidate-cycling/candidate-cycling.test.mjs` (73/73 PASS), `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` (50/50 PASS), `tests/map-ring-polish/*` (confirmed 100% flat-2D SVG), `test-log-orientation.mjs`, `test-asset-log-orientation.mjs`, `test-scots-pine-driver-guard.mjs`, `test-instand-inspection.mjs`, `capture-hedgerows.mjs`, `capture-hedgerow-foundation.mjs`, `drive-view25d-assets.mjs`: retirements were appropriately scoped to flat-2D/parity/remount checks (aside from `REV-B2` above).

### B. `tests/custom-woodland-ui/compact-frame.test.mjs` expectation repair — **PASS**

- Verified directly against base blobs at `a973357b`:
  - `src/Ui/multi/api.js:116` already emitted `new Error('Unreadable rack data: ' + detail)` at base `a973357b` and is byte-identical in `392a680a` (`git diff` = 0 lines).
  - `tests/custom-woodland-ui/compact-frame.test.mjs:379` at base expected `/^Unreadable lane data: /`, producing the 241 base failures.
- Updating lines 377–378 to `/^Unreadable rack data: /` is a valid stale-expectation repair. All refusal assertions (`outcome.kind === 'transport'`, `outcome.unreadableLaneData === true`) and no-mutation assertions (`assertUnchanged(before, what)`) are completely intact (251 passed, 0 failed, 1 skipped).

### C. WebGL-unavailable path — **PASS**

- `src/Ui/multi/main.js:32` constructs `mapRenderer = assertMapRenderer(createView25dRenderer())` at module scope without touching WebGL; `startStandView(frame)` (`main.js:52–67`) mounts on the first woodland frame (`main.js:1897`).
- On startup failure (`catch` at `main.js:64–66`) or mid-session context loss (`onContextLost` at `main.js:61`), `showStandViewUnavailable(contextLost)` (`main.js:38–50`):
  - Ends any open Crop Inspection UI (`endCropInspectionUi()`) and records whether focus must be restored (`endCropInspectionUi() || byId('view25d-host').contains(document.activeElement)`).
  - Sets `standViewAvailable = false`, calls `mapRenderer.destroy()` (which silently closes any renderer inspection, disposes GPU/listener resources, hides `#view25d-tools`, empties `#view25d-host`, and resets `mounted = false` and `lastFrame = null` in `adapter.js:2053–2158`).
  - Hides `#crop-inspect-open` (`syncCropInspectButton()`), disables all 6 pan/zoom buttons via `renderMapControls(mapRenderer.getCameraState())` (`adapter.js:1056–1061` gates all 6 flags on `mounted`), disables `#zoom-fit` (`main.js:44`), displays the honest notice in `#view25d-notice` with reload hint, and focuses `#view25d-notice` (`tabindex="-1"`) when needed.
- Post-failure safety verified across all page paths while `standViewAvailable === false`:
  - `renderAll()` (`main.js:1897–1925`) skips `mapRenderer.render(frame)`; `renderMapControls` (`panels/work-plan.js:1114–1122`) keeps all 6 buttons disabled and never re-enables `#zoom-fit`; `renderMinimap`, `renderMapKey`, `renderOverheadButton`, and `tutorialAfterRender` run safely.
  - Selection (`chooseTree`, `chooseJuvenile`, `closeInspection` -> `adapter.js:2014–2029`), rack focus (`commitFocusArea` -> `adapter.js:2031–2051`), and camera commands (`selectAndCentreTree`, zoom/pan click handlers -> `adapter.js:1145–1146`) are guarded no-ops when `!mounted` / `lastFrame === null`.
  - `openCropInspection` (`main.js:212`), `toggleOverheadView` (`main.js:1279`), `tabKeyContext` (`main.js:1161`), plant-option checkboxes (`main.js:3195,3199`), and `reframe` (`main.js:3408`) guard explicitly on `standViewAvailable`.
  - Keyboard pan (`main.js:2879–2886`) checks `!button.disabled`; lens switch (`modes/interactive.js:11–39`) routes through `renderAll()`.
- Offline mount regression (`tests/view25d-slice/test-instand-inspection.mjs:601–656`): verified genuine. Uses `node:module` `registerHooks` to load the real `src/Ui/multi/main.js` (truncating only at `// S0c P4 hook assignments` to export `startStandView`) against the real `src/Ui/multi/map/view25d/adapter.js` with a fake WebGL2 canvas. Exercises both startup failure (`contextLost = false`) and mid-session context loss (`contextLost = true`), asserting notice visibility/wording, `preventDefault()`, focus handoff to `#view25d-notice`, empty `#view25d-host`, `getActiveView25dDiagnostics() === null`, and all 7 camera controls disabled.
- **NON-BLOCKING (`REV-NB3`):** The offline regression does not call `renderAll()`, `toggleOverheadView()`, or `openCropInspection()` *after* `showStandViewUnavailable`; static inspection confirms they are safe.

### D. Preserved behaviour — **PASS (static & unit verified)**

Verified live code paths in `src/Ui/multi/`:
- **Straight-overhead snap (`T`):** `main.js:2909–2912` & `#view25d-overhead` (`multi.html:594`) -> `toggleOverheadView()` (`main.js:1278–1285`) -> `MAP_CAMERA_COMMANDS.OVERHEAD` -> `adapter.js:1094–1131` (`snapOverhead`).
- **Stand Inspector in-stand fly-in:** `main.js:211–286` (`openCropInspection`, `closeCropInspection`, `setCropInspectView`, `onCropInspectionKey`) -> `map/view25d/turntable.js` + `adapter.js:1422–1620`.
- **Right-click Crop-Tree quick mark:** `main.js:59` (`onQuickMark: handleQuickMark`) wired into `adapter.js`.
- **Lenses:** `multi.html:667–673`, `main.js:2852–2860, 3117–3120` -> `modes/interactive.js:11–39` (`setLens`).
- **Rack naming:** `store.js:390` (`rackName`), `store.js:440` (`rackText`), `map/map-key.js:484–500` (`renderMapCaptions`), `map/minimap.js`.
- **Hedgerows:** `adapter.js:250–255, 631–675` (`hedgerowTreesBuild`, `hedgerowBanksBuild`), `surround.js`, `geometry.js` (44 + 34 + 205 unit assertions passing).
- **Pan pad & zoom controls:** `multi.html:682–695`, `main.js:3381–3387, 2879–2886, 2916–2923` + `adapter.js:1030–1044, 1713`.
- **Minimap:** `map/minimap.js:28` (`renderMinimap`), invoked at `main.js:1894, 3407`.

### E. CSS and markup coherence — **PASS (with non-blocking cleanup notes)**

- Confirmed zero rules remain in `src/Ui/multi/multi.css` for removed IDs/classes (`#map`, `#crowns`, `#rank-layer`, `#map-hover-tag`, `#scale-bar`, `.view-switch`, `.lane-view-switch`, `.spacing-ring`, `.ruler-tick`, `.status-pill`, `.callout-leader`).
- Confirmed new/renamed classes and IDs match across `multi.html` and `multi.css`: `.stand-display-btn` (`multi.html:593–594, 706–707` <-> `multi.css:1370–1372, 1381`), `.rack-view-toggle` (`multi.html:635` <-> `multi.css:1930–1933`), `#ccf-symbols` (`multi.html:98` <-> `map-key.js:123`), `#view25d-notice` (`multi.html:504` <-> `multi.css:1379`, centered at `z-index: 4`, focusable via `tabindex="-1"`, unaffected by `data-blank-start`).
- **NON-BLOCKING (`REV-NB4`):** Three harmless leftover references remain:
  1. `main.js:2202–2204` still toggles `.cell-mode`, `.plant-mode`, `.spot-mode` on `#map-pane`, though their CSS cursor rule (`.map-pane.cell-mode #map { cursor: crosshair; }`) was deleted (so ground-pick tools no longer switch cursor via CSS).
  2. `map-key.js:164,166,167,179,186` still emits `.deco` and `.crown-art` classes on non-interactive legend `<svg aria-hidden="true">` icons after those CSS rules were deleted.
  3. `adapter.js:375–384` still looks up deleted `#scale-text`, `#scale-bar`, `#scale-path` (null-guarded, dead lookup).

### F. Registrations — **PASS**

- Exact 1:1 match verified across disk (`src/Ui/multi/**/*.js`), `src/Ui/MultiRoutes.cs`, and `src/Ui/SitkaP1.Ui.csproj`: **41** JS modules in all three, 0 missing, 0 extras, 0 `LogicalName` mismatches.
- `multi/map/map-key.js` is registered in `src/Ui/MultiRoutes.cs:78` and `src/Ui/SitkaP1.Ui.csproj:47` with identical logical name `SitkaP1.Ui.multi.map.map-key.js`.
- `renderer-svg.js` is deleted from disk and removed from both `MultiRoutes.cs` and `SitkaP1.Ui.csproj`.
- `src/Ui/multi/multi.html` contains exactly one `<script type="module" src="multi/main.js">` tag.

### G. Tutorial and copy accuracy — **PASS (with one non-blocking typo)**

- Audited all `src/Ui/multi/tutorial/lessons/*.js`, `src/Ui/multi/store.js` (`SHORTCUTS`), `src/Ui/multi/multi.html`, and `src/Ui/multi/map/map-key.js`.
- No step or shortcut row instructs the player to switch to/from a 2D map, use a removed switcher, or click a removed button; pan pad labels (`multi.html:689–693`) and `#lens-dock` `aria-label` (`multi.html:656`) accurately reflect the sole view.
- Extraction corridors are consistently called `racks` (zero player-facing `lanes` or `areas` for extraction corridors; only legitimate `basal area` / `large areas`).
- Out-of-scope work confirmed absent: no new left-hand shortcut map, no time-advance focus-safety edits, no Scenario 1 tutorial rewrite (`02-next-generation.js`, `03-timber-habitat.js`, `04-whole-woodland.js`, `controls.js`, `panels/time-history.js` untouched).
- **NON-BLOCKING (`REV-NB5`):** Stray comma before colon in `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:91`: `Two other stem marks can appear in any lens,: candidate halos...`.

### H. Fence and provenance — **PASS**

- All 49 files in `a973357b..392a680a` are strictly inside `Tools/MultiRackSitkaP1Lab/src/Ui/(MultiRoutes.cs|SitkaP1.Ui.csproj|multi/**)` and `Tools/MultiRackSitkaP1Lab/tests/**`.
- Zero touches to `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `build/**`, or `.p0ref`.
- `.p0ref/SitkaLab.Core.dll` hash unchanged (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`).
- `origin/integration/2d-sim` and `origin/main` unchanged.
- No owner personal name found in code, copy, commits, or handoff docs.

### I. Handoff honesty (`BUILD-HANDOFF.md`) — **NEEDS CHANGES (NON-BLOCKING / reflects Blocking A)**

- **Reproduced accurately:** File list (49 files) and every reported offline test pass count (`dotnet build`, `module-graph`, `U01–U26`, `turntable`, `intro-contract`, `theme`, `candidate-cycling`, `compact-frame`, `encyclopedia`, `chapter2`, `fixes`, both hedgerow suites, both grep audits, and all three pre-existing failure suites).
- **Discrepancies found (`REV-NB6`, linked to `REV-B1`/`REV-B2`):**
  1. `BUILD-HANDOFF.md:60` reports `chapter2.test.mjs` dropping from 344 to 321 check sites (-23), but omits that 19+ deleted assertions were live non-2D spotlight/camera/title checks (`REV-B1`).
  2. `BUILD-HANDOFF.md:99,122` cites syntax-only parsing of 40 JS files and describes leftover SVG probes as "Older mixed browser witnesses", obscuring the runtime-breaking `\${CANVAS}`/`\${DIAG}`, `st.crowns`, `mountMs`/`cycles`, and `#candidate-halos` defects introduced or left inside edited 2.5D drivers (`REV-B2`).
  3. `BUILD-HANDOFF.md:85` states "native Linux Node v26.13.1"; in this WSL environment, `v26.13.1` is `/home/jer/.local/bin/node -> /mnt/c/Program Files/nodejs/node.exe` (Windows interop), while native Linux Node is `/home/jer/.local/node/bin/node` (`v22.22.1`, as printed by `run-view25d-slice-linux.sh`).

## 4. Findings Summary

| ID | Severity | Location | Issue |
| --- | --- | --- | --- |
| `REV-B1` | **BLOCKING** | `tests/tutorial-planting/chapter2.test.mjs:426–438` (vs base `:430–468`) | Deleted 19+ live non-2D assertions (`Overlays` inline spotlight / `clearSpotlights` / `tutorialEscape`, `camera` drag-direction check, single-title check). |
| `REV-B2` | **BLOCKING** | `tests/view25d-management-graphics/mg-cdp.mjs:204`, `drive-mg.mjs:844`, `drive-ui-controls.mjs:188–221`, `tests/view25d-slice/drive-view25d-slice.mjs:299–301`, `tests/view25d-assets/perf-view25d-assets.mjs:132` | Runtime-breaking broken edits (`\${CANVAS}`, `\${DIAG}`, `st.crowns > 0`, undefined `mountMs`/`assetReadyMs`/`cycles`) and unretired `#candidate-halos` SVG probes left inside edited 2.5D drivers. |
| `REV-NB1` | NON-BLOCKING | `tests/view25d-slice/drive-view25d-slice.mjs` (`A03b`) | Dropped the 2.5D-only screen-space orientation check (`ok25DN && ok25DE`) when retiring the 2D SVG comparison. |
| `REV-NB2` | NON-BLOCKING | `tests/crown-ui/drive-crown-ui.mjs:554`; `tests/ui-smoke-multiarea.sh`; `tests/theme/theme.test.mjs` | Minor nits: `l10.pills` undefined in log string; `assertMapRenderer({})` / `elevationOf()` no longer covered in smoke; `outsideDefaults` dropped two non-2D literals. |
| `REV-NB3` | NON-BLOCKING | `tests/view25d-slice/test-instand-inspection.mjs:601–656` | Offline mount test covers startup failure and context loss but does not exercise `renderAll()` / `toggleOverheadView()` / `openCropInspection()` after failure (verified statically). |
| `REV-NB4` | NON-BLOCKING | `src/Ui/multi/main.js:2202–2204`; `map/map-key.js:164–186`; `map/view25d/adapter.js:375–384` | Dead CSS class toggles (`.cell-mode`/`.plant-mode`/`.spot-mode` have no rule), unstyled `.deco`/`.crown-art` classes in legend SVG, null-guarded dead `#scale-text`/`#scale-bar` DOM lookups. |
| `REV-NB5` | NON-BLOCKING | `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:91` | Stray comma before colon (`in any lens,:`). |
| `REV-NB6` | NON-BLOCKING | `Docs/Handoffs/MultiRack-Simulation-20261210/retire-flat-2d/BUILD-HANDOFF.md:60,85,99,122` | Omitted non-2D test deletions in `chapter2.test.mjs`, obscured broken 2.5D driver edits, misreported Windows Node `v26.13.1` as native Linux Node. |

## 5. Unverified Scope (Not Certified)

Under the no-server and no-CDP constraints of this review:
- Live HTTP asset serving, CSP headers, and `ui-smoke-multiarea.sh` end-to-end execution are **NOT TESTED** and not certified.
- Real browser/WebGL2 GPU rendering, real `webglcontextlost` recovery in Chromium/Edge, pointer picking, right-click quick marks, Stand Inspector fly-in animation, pan/zoom/orbit interaction, hedgerow visual rendering, and performance captures are **NOT TESTED** and not certified.
- `build/2d-gate/selftest.sh`, full `2d-gate`, `Core.Tests`, `Phase1Save.Tests`, and Unity runtime behaviour are **NOT TESTED** and not certified.

---

INTEGRATION DECISION: NEEDS CHANGES
