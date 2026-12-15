# Independent Code Review — CCF Wave 4 Stage 1 Playtest Follow-Up Fixes

| Field | Value |
| --- | --- |
| Reviewed branch | `feat/multi-2d-wave4-stage1-playtest-fixes-20261215` |
| Reviewed HEAD SHA | `306bcb6498e719a3b161dcf80eee6b1ff84d483a` (code `6a83c56d0f3f7c13aa0b95a93b1e9d6382a19832`, handoff `306bcb6498e719a3b161dcf80eee6b1ff84d483a`) |
| Base SHA (`origin/integration/2d-sim`) | `d5156f3bccb1daebf1aafeb669f362434c41122c` |
| Reviewer identity | Google Antigravity, Gemini 4 Neon (Medium) — independent fresh-context review |
| Review worktree | `CCF-Multi-2D-Wave4-Stage1Fixes-Review-20261215` |
| Reviewer evidence directory | External `MultiRack-Wave4-20261215/reviewer/` |

## Guardrails check

- **Protected paths:** PASS — `git diff --name-status d5156f3b..306bcb64` touches 28 files, all under `Tools/MultiRackSitkaP1Lab/` and `Docs/Handoffs/`. Zero `Assets/`, zero 3D baselines, zero `origin/main` changes, zero `.p0ref` tracked files.
- **Reference DLL:** PASS — `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` is untracked, mode `444`, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- **Scope boundary:** PASS — strictly UI, tutorial, camera, display, tests and roadmap (v1.74). Zero forestry/simulation math changes, zero save-format changes, zero new packages or dependencies.
- **Hygiene:** PASS — `git diff --check d5156f3b..306bcb64` clean; no personal names or host usernames in code, comments, commits or docs.

## Reproduced commands and results

All commands were executed from `Tools/MultiRackSitkaP1Lab` in the review worktree with `export NODE_OPTIONS=--no-warnings`. Logs and screenshots are saved under the external `MultiRack-Wave4-20261215/reviewer/` folder.

| Command | Exit | Result | Log |
| --- | --- | --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | 0 | 0 warnings, 0 errors | `build.log` |
| `node build/2d-gate/module-graph.mjs` | 0 | 46 modules, acyclic, all reachable from `main.js`, 1 module script tag | `graph.log` |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | 0 | 24 assertion groups passed | `stages.test.log` |
| `node tests/tutorial-stage1-ladder/ladder.test.mjs` | 0 | 8 passed, 0 failed | `ladder.test.log` |
| `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 0 | 11 passed, 0 failed | `stage1-polish.test.log` |
| `node tests/tutorial-planting/chapter2.test.mjs` | 0 | 52 assertions passed | `chapter2.test.log` |
| `node tests/wave1-controls-colours-workplan/controls.test.mjs` | 0 | 4 passed, 0 failed | `controls.test.log` |
| `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 0 | 21 passed, 0 failed | `wave2-stand-inspection.test.log` |
| `node tests/wave2a-panels/panels.test.mjs` | 0 | 6 passed, 0 failed | `panels.test.log` |
| `node tests/wave2b-wolf-tree-tags/field-tags.test.mjs` | 0 | 7 passed, 0 failed | `field-tags.test.log` |
| `node tests/wave3-stage1-tutorial/wave3.test.mjs` | 0 | 7 passed, 1 skipped (external `CCF_TUTORIAL_SVG` dir not set) | `wave3.test.log` |
| `node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs` | 0 | 3 passed, 0 failed | `playtest-fixes.test.log` |
| `node tests/wave4-stage1-fixes/wave4.test.mjs` | 0 | 10 passed, 0 failed | `wave4.test.log` |
| `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 0 | 60 passed, 0 failed | `time-safety-shortcuts.test.log` |
| `node tests/candidate-cycling/candidate-cycling.test.mjs` | 0 | 81 passed, 0 failed | `candidate-cycling.test.log` |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | 1 | 111 passed, 4 failed (pre-existing base failures GR-U01, asset crowns, SP-U14, UC-U10; UC-U09 now passes) | `test-mg-units.log` |
| `CCF_ANGLE=gl node tests/wave4-stage1-fixes/drive-wave4.mjs "$OUT/verified" 1920x1080 1280x720` | 0 | `1920x1080`: 9/9 passed; `1280x720`: 9/9 passed; zero console/page errors, zero overflow, clean SIGINT shutdown | `verified.log` |

## Acceptance criteria (1–11 + Owner Amendment)

Screenshots were directly inspected visually for items 1, 2, 4, 5, 7 and 10 at both viewports (`1920x1080` and `1280x720`).

| # | Criterion | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1 | Step 1 `+`/`-` cut-corner inline SVG key icons; Stage 1 key icons consistent, none missing | **PASS** | `tutorial/curriculum.js:319-360`, `wave4.test.mjs`, `drive-wave4.mjs` icon audit, visual check of `1920x1080-1-step1-icons.png` (W A S D, arrows, `+`, `−`, mouse, T all crisp 20 px cut-corner icons). |
| 2 | Tutorial highlights Rack tab (not Tree); active rack boundary highlighted on map when Rack tab opens or active rack changes | **PASS** | `main.js:973-994,2042-2055,2583`, `adapter.js:615-657`, visual check of `1920x1080-2a-rack-tab-cue.png` and `1920x1080-2b-rack1-boundary.png` (gold border on active rack). |
| 3 | Crop/Habitat toggles removed from Rack tab; mutually exclusive in Overlays | **PASS** | `multi.html:1025-1028`, `store.js:343-346`, `main.js:3762`, `panels/work-plan.js:454`, visual check of `1920x1080-2b-rack1-boundary.png` and `1920x1080-2d-overlays-exclusive.png`. |
| 4 | Step 6 has no "style one"; inline field-tag key covers rank colours, stem form, crown height, shields | **PASS** | `01-reading-releasing.js:152,159`, `tutorial/runner.js:819-855`, visual check of `1920x1080-3a-step6-tag-key.png`. Showing timber classes A, B and C variants without inventing Class D matches the engine and is acceptable. |
| 5 | Map field tags stay one fixed compact screen size at every zoom and stay anchored to their tree | **PASS** | `adapter.js:552-624` (`FIELD_TAG_MAP_HEIGHT_PX = 20`, no zoom scaling, no collision shift, rank 1 on top via `zIndex`). Verified `44.6×20 px` (`off ≤ 0.015625 px`) across 5 zoom levels (`1.25` to `0.64`) and visually in `3c-tags-zoom-in.png` / `3d-tags-zoom-out.png`. |
| 6 | Stand Inspection visit and "Return to Overhead" removed from Stage 1; clean 12-step numbering; Stand Inspection still works in free play | **PASS** | `01-reading-releasing.js` (12 steps), `stages.test.mjs`, `ladder.test.mjs`, `wave2-stand-inspection.test.mjs`, `drive-wave4.mjs`. |
| 7 + Amendment | Fast-rhythm shortcuts appear once as Option 1 numbered action rows (Tab, C or Right-click, single `1–5` pill, Spacebar), never in Show me how, zero inline styles, fits 400 px & 300 px cards | **PASS** | `01-reading-releasing.js:44-53`, `tutorial/runner.js:805-815`, `multi.css`, visual check of `1920x1080-7a-fast-rhythm.png`, `1920x1080-7b-fast-rhythm-how-open.png`, and `1280x720-7a-fast-rhythm.png`. |
| 8 | `T` (Overhead) preserves exact zoom and centres on selected tree, or woodland when none selected | **PASS** | `adapter.js:1429-1486` (`snapOverhead`, `centreOnScenePoint`), `test-mg-units.mjs` UC-U09, `drive-wave4.mjs` (`1.25 → 1.25`, centred within `0.05 m`). |
| 9 | `Tab`/`Shift+Tab` cycle only map trees while map workspace active; normal Tab works in modals and text inputs | **PASS** | `candidate-cycling.js:365-372`, `main.js:1338-1351,3255-3267`, `wave4.test.mjs`, `drive-wave4.mjs` (tested from `#tutorial-show-how` and `#tree-search`). |
| 10 | Extend: no card button, Extend tab highlighted, card visible with steps, source defaults to Rack 1, graphic Target Cards render automatically on open & source change, "Mean DBH" with no "Quadratic" display text | **PASS** | `panels/work-plan.js:470-684`, `tutorial/runner.js:913`, `main.js:2058-2066`, `multi.html:1039`, visual check of `1920x1080-10a-extend-cue.png`, `1920x1080-10b-extend-target-cards.png`, and `1280x720-10b-extend-target-cards.png`. |
| 11 | Execute on approved plan runs directly (no "Confirm felling" modal); final step "Why does this matter?" explains Recovery Line, Mean DBH gain, crown-space opening | **PASS** | `commands.js:1191-1224`, `multi.html:1145,1438`, `01-reading-releasing.js:242`, `drive-wave4.mjs`, visual check of `1920x1080-11-final-why.png`. |

## Scrutiny of specific risk areas

- **Execute dialog removal (`commands.js`, `dialogs/execute-confirm.js`, `api.js`, `store.js`, `main.js`):** Safe. `executeApprovedPlan()` guards on `!view || !view.approved || state.batch || state.queueRunning || refusedByLock(...)`, `state.busy`, and `readoutState() === 'unavailable'`. It freezes `confirmationOf(view)` synchronously (`sessionId`, `source`, `planStateRevision`, `planId`, `executionKey`) and dispatches `run('api/multi/plan/execute', ...)`, which sets `state.busy = true` synchronously, preventing double-click double-execution and ensuring stale plans are rejected by the server fence. `execute` is also added to `TIME_CONTROL_IDS` so held Enter/Space cannot repeat it. Remaining `state.confirmation` / `withdrawConfirmation` hooks are null-safe (`byId('execute-dialog')?.open`).
- **Tab guard (`candidate-cycling.js`, `main.js`):** `mapWorkspaceOwnsTab` yields to `dialogOpen`, `encyclopediaOpen`, `startMenuOpen`, `historyOpen`, `inspection`, `typingContext`, `focusInsideDialog`, and modifier keys, while intercepting Tab/Shift+Tab on workspace buttons/panels and returning focus to `#view25d-host`. Matches spec; keyboard-only accessibility trade-off is noted in F-06.
- **Extend auto-preview (`panels/work-plan.js`):** Reuses the existing `api/multi/extend-treatment/preview` endpoint with zero new forestry math (`targetFigures` only renders engine counts, removal %, and pre/post basal area). `state.extendTreatmentRequest` and `state.extendTreatment === et` prevent stale responses from overwriting newer source selections, and refusals stop auto-retry (showing `#extend-preview` "Try again") so no request storm occurs. One minor same-tick microtask edge case is logged in F-04.
- **Field-tag fixed screen size (`adapter.js`):** Cleanly implemented via `compactFieldTag` (`height = 20`) and direct projection placement with `zIndex = 10 - rank` and no collision-offset loop.
- **Timber classes A–C (builder-flagged gap):** Acceptable. The engine only models timber classes A, B and C (with C defect variants); inventing Class D would be inaccurate.
- **Existing test suite edits (10 modified suites):** Audited all diffs across `candidate-cycling.test.mjs`, `stage1-polish.test.mjs`, `time-safety-shortcuts.test.mjs`, `chapter2.test.mjs`, `stages.test.mjs`, `ladder.test.mjs`, `test-mg-units.mjs`, `wave2-stand-inspection.test.mjs`, `panels.test.mjs`, and `wave3.test.mjs`. Every edit legitimately updates step counts, removed controls, or new behaviour without weakening safety or behavioural assertions.

## Findings

### F-01 — [major] Older browser drivers and `tests/ui-smoke-multiarea.sh` break on removed DOM IDs (acceptable follow-up debt for Stage 1 combine, must be updated before next `2d-gate.sh` run)
- **Files:**
  - `Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh:1744,1999,2005,2212,2215,2235,2236` (wired into `build/2d-gate/baseline-counts.json` `uiSmokeMultiarea`)
  - `Tools/MultiRackSitkaP1Lab/tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs` and `tests/wave3-stage1-tutorial/drive-wave3.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/wave2a-panels/drive-wave2a.mjs`
  - Plus 20 older Chromium drivers referencing `#execute-confirm` / `#execute-dialog`:
    `tests/birch-alder-part2-ui/drive-birch-alder-part2.mjs`, `tests/crown-ui/drive-crown-ui.mjs`, `tests/floating-tutorial-ux/drive-floating-tutorial.mjs`, `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`, `tests/inspector-portraits/browser-check.mjs`, `tests/jay-windstorms-part2-ui/drive-chromium.mjs`, `tests/map-first-lenses-ui/drive-map-first-lenses.mjs`, `tests/phase1-save-ui/drive.mjs`, `tests/phase1-time-history-ui/drive-step2.mjs`, `tests/phase2b2a-economy-ui/drive-economy.mjs`, `tests/phase2b2b-ui/drive-phase2b2b.mjs`, `tests/s0c-parity/drive-parity.mjs`, `tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs`, `tests/tutorial-flow-fix/drive-tutorial-flow.mjs`, `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`, `tests/ui-redesign/drive-ui-redesign.mjs`, `tests/view25d-assets/drive-view25d-assets.mjs`, `tests/view25d-management-graphics/drive-mg.mjs`, `tests/view25d-slice/drive-view25d-slice.mjs` (note: `tests/ui-smoke.sh` targets legacy single-area `wwwroot/index.html`, which still has `#execute-dialog` and is unaffected).
- **Failure scenario:** Any of these scripts will fail waiting for `#execute-dialog` / `#execute-confirm`, `#rack-crop`, `#tutorial-extend`, or the removed Stage 1 steps. Because `drive-wave4.mjs` covers the Wave 4 Stage 1 flow end-to-end and updating ~23 legacy drivers was outside this lane's scope, this is acceptable follow-up debt for combining onto `integration/2d-sim`, **provided** `tests/ui-smoke-multiarea.sh` is updated in the follow-up before running the full `2d-gate.sh` gate.

### F-02 — [minor] Low text contrast on `#extend-accept` when carrying the `data-next-action` highlight
- **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:2065`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1180-1184`
- **Failure scenario:** When the Extend tab is open on Step 9 (`rack2-thinning`) and the target cards are ready, `#extend-accept` ("Apply Marks & Stage Removals") receives `data-next-action="action"`. As seen in `1920x1080-10b-extend-target-cards.png` and `1280x720-10b-extend-target-cards.png`, its dark text sits over a dark olive-green background, making the button label noticeably low-contrast compared to `#approve[data-next-action]` or `#execute[data-next-action]`.

### F-03 — [minor] Stale "Execute and confirm" and Tab-to-Advance copy in later lessons and `controls.js`
- **Files:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:333` (Stage 2 `execute`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js:111,214` (Stages 3–4)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js:134`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js:55,65`
- **Failure scenario:** Because Execute confirmation removal and the strict Tab guard apply globally, players reading Stage 2–4 or the Controls lesson are still told to "click Execute and confirm. The confirmation opens on Back, and Esc cancels it" (`controls.js:55`) or to "deliberately Tab to one of those buttons" (`controls.js:65`). Outside Stage 1 scope, so minor follow-up copy tidy.

### F-04 — [minor] Same-tick microtask drop edge case in Extend auto-preview
- **File:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:647-656`
- **Failure scenario:** If `state.extendTreatment` is replaced synchronously (e.g. rapid programmatic source change right after opening Extend) while `autoPreviewQueued` is `true`, the guard `!autoPreviewQueued` skips queueing a microtask for the new `et`, and the already-queued microtask bails out on `state.extendTreatment === et`, leaving the new source without an auto-preview until the next render. Unlikely in manual browser clicks (separate macrotasks), but easy to harden in a follow-up by checking `state.extendTreatment` inside the microtask without binding stale `et`.

### F-05 — [nit] Residual unused `execute-dialog` / `state.confirmation` plumbing
- **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js:792-794`, `src/Ui/multi/main.js:8,4082,4101`, `src/Ui/multi/store.js:820,1149,1174`, `src/Ui/multi/dialogs/execute-confirm.js:38-88`
- **Failure scenario:** None (null-guarded with `byId('execute-dialog')?.open`, and `confirmationOf()` is still used by `executeApprovedPlan()`). Harmless dead code left for a later tidy.

### F-06 — [nit] Documented accessibility and Money-on UX trade-offs
- **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/candidate-cycling.js:365-372`, `src/Ui/multi/commands.js:1191-1224`
- **Failure scenario:** (1) Keyboard-only users cannot Tab to tutorial card or side-panel buttons while the map workspace is active (as required by Item 9; a future F6/pane-escape key may be worth adding). (2) Global removal of `#execute-dialog` removes the Money-on frozen pre-execution financial settlement summary (`#execute-economy-summary`); cost/income/net remain visible in the Work Plan panel prior to Approve/Execute.

INTEGRATION DECISION: APPROVED
