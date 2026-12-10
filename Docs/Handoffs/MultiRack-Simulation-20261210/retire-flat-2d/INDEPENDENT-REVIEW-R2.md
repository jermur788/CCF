# Independent Re-Review (Round 2) — Flat-2D Map Retirement (`Tools/MultiRackSitkaP1Lab`)

## 1. Reviewed Target, Freshness & Provenance

- **Reviewed revision (repair tip):** `e2b30043c3741cac57ff1a8375e5d39bff243f93` (`fix(simulator): restore tutorial coverage and repair stand test drivers`) on `feat/multi-2d-retire-flat-2d-v1` (confirmed equal to `origin/feat/multi-2d-retire-flat-2d-v1`)
- **Repair diff range:** `0cbecf9e712054cecf9687582e48b663792ccbd8..e2b30043c3741cac57ff1a8375e5d39bff243f93` (10 files changed: 9 test files + `BUILD-HANDOFF.md`, 240 insertions, 166 deletions; zero runtime files under `src/Ui/multi/` changed by the repair)
- **Prior implementation & handoff commits:** `392a680a041e6fc755f89b330d66bb8b522a029d` (implementation), `0cbecf9e712054cecf9687582e48b663792ccbd8` (original handoff)
- **Prior review commit (history preserved):** `e916c7e141eacff2cd764996b500cb1aee47f09f` on `review/multi-2d-retire-flat-2d-v1` (`INDEPENDENT-REVIEW.md`, `INTEGRATION DECISION: NEEDS CHANGES`). That earlier verdict stands as historical record for `0cbecf9e`.
- **Pinned base:** `a973357b94fc3555c6d4e480234af6e4ca68022d` (`origin/integration/2d-sim` confirmed unchanged at `a973357b94fc3555c6d4e480234af6e4ca68022d`)
- **Protected main:** `origin/main` confirmed unchanged at `bdeb6a324acaf4129c10fb0846faac8b64974360`
- **`.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified unchanged)
- **File fence (`a973357b..e2b30043` and `0cbecf9e..e2b30043`):** Confirmed zero edits to `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `build/**`, or `.p0ref`. Repair commit `e2b30043` touched only 9 files under `Tools/MultiRackSitkaP1Lab/tests/**` plus `Docs/Handoffs/MultiRack-Simulation-20261210/retire-flat-2d/BUILD-HANDOFF.md`.
- **Review independence & model:** Fresh reviewer thread launched on an isolated review worktree (`review/multi-2d-retire-flat-2d-v1-r2` at `e2b30043`); did not author any implementation or repair code; made zero edits to implementation or test files; spawned no subagents. Model: Gemini 4 Neon.

## 2. Independent Verification Results (Observed at `e2b30043`)

Executed inside `Tools/MultiRackSitkaP1Lab` in WSL Ubuntu with `.NET 8.0.134` (`/home/jer/.dotnet/dotnet`, `DOTNET_ROOT=/home/jer/.dotnet`) and native Linux Node `v22.22.1` (`/home/jer/.local/node/bin/node`, ELF 64-bit x86-64, `NODE_OPTIONS=--no-warnings`). The default PATH `node` (`/home/jer/.local/bin/node`) was confirmed to be a symlink to Windows `node.exe` (`v26.13.1`) and was not used. No servers, CDP sessions, or browsers were started.

| Gate / Suite | Observed Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -o <tmp>` | **PASS** — 0 warnings, 0 errors (exit 0). |
| `node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag (exit 0). |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp>` | **PASS** — U01–U26: **26 passed, 0 failed** (U01: 31, U02: 8 finite + 5 non-finite + slope normal, U03: 32, U04: 13, U05: 17, U06: 27, U07: 9, U08: 35, U09: 35, U10: 27, U11: 15, U12: 9, U13: 27, U14: 136, U15: 150, U16: 41, U17: 24, U18: 23, U19: 19, U20: 26, U21: 22, U22: 18, U23: 15, U24: 48, U25: 84, U26: 205; exit 0). |
| `node tests/crop-turntable/turntable.test.mjs` | **PASS** — 47 checks PASS (exit 0). |
| `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — 142 passed, 0 failed (exit 0). |
| `node tests/theme/theme.test.mjs` | **PASS** — 26 checks (`ok -` lines) passed (exit 0). |
| `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 73 passed, 0 failed (exit 0). |
| `node tests/custom-woodland-ui/compact-frame.test.mjs` | **PASS** — 251 passed, 0 failed, 1 skipped (Cycle 4 captures absent); 1,704 walker cases, 17 named cases, 42 Cycle 5 residual cases (exit 0). |
| `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — **52 tutorial-planting assertions PASS** (up from 48 at `0cbecf9e`; exit 0). |
| `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** — Chapter 1–2 playtest static contracts (2.1–2.6) (exit 0). |
| `node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — 29 checks, 0 failed (exit 0). |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** — 44 assertions (exit 0). |
| `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — 34 assertions (exit 0). |
| Syntax check (`node --check` on 40 edited `.js`/`.mjs`; `bash -n` on 2 edited `.sh`) | **PASS** — 40 JS/MJS and 2 SH parsed cleanly (exit 0). |
| Escaped-interpolation sweep (`git grep -n '\\\${' -- tests`) | **PASS** — empty (exit 1). |
| Dead-reference grep 1 (`renderer-svg\.js\|svgRenderer\|view-mode-(2d\|25d)\|view-switch\|data-view-mode\|activeViewMode\|switchViewMode\|updateViewSwitchButtons\|stand25dDefaultTried\|viewSwitchBusy\|state\.(zoom\|centre\|legendHidden)\|\bZOOMS\b`) | **PASS** — empty across `src/Ui/multi` and `tests` (exit 1). |
| Dead-reference grep 2 (`2D Map\|flat 2D\|2D (<->\|->\|/\|vs) 2.5D`, excluding `vendor/**`) | **PASS** — empty across `src/Ui/multi` and `tests` (exit 1). |
| Retired SVG ID/attribute sweep across all 32 edited test files | **FAIL** — `#map`, `#map-world`, `#rank-layer`, `#map-hover-tag`, `#candidate-halos`, `.cand-halo-*`, `#crowns`, `#lane-borders`, `#lane-labels`, `#ruler`, `#spacing-ring`, `#area-outline` are absent from all 32 edited test files, **but `[data-lane-border]` remains on 5 lines of edited `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` (`:502,509,512,523,533`)** (see `REV-B4`). Untouched legacy drivers outside the edited set still contain SVG probes, as noted in `BUILD-HANDOFF.md`. |
| `waitFor` async-expression audit across all 32 edited test files | **FAIL** — `drive-tutorial-part1.mjs:112` and `drive-map-first-lenses.mjs:114` wrap expressions in synchronous `Boolean(expr)` without `await`, while passing `(async () => ...)()` expressions (see `REV-B3`, `REV-B4`). |
| `git diff --check a973357b e2b30043` | **PASS** — clean (exit 0). |
| `.p0ref/SitkaLab.Core.dll` SHA-256 & protected refs | **PASS** — hash `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; `origin/integration/2d-sim` = `a973357b...`; `origin/main` = `bdeb6a32...`. |

**Pre-existing failures confirmed unchanged (not attributed to this branch):**
- `tests/view25d-assets/test-asset-geometry.mjs`: 18 passes then fails at line 237 (asset-vs-procedural species expectation).
- `tests/view25d-assets/test-asset-log-orientation.mjs`: 3 passes then `TypeError` at line 35 (null fallen-log model).
- `tests/view25d-management-graphics/test-mg-units.mjs`: 115/119 passed; exact same 4 pre-existing failures (`GR-U01`, crown height above H, `SP-U14`, `UC-U10`).

## 3. Adjudication of Prior Blocking Findings (`REV-B1`, `REV-B2 a–e`)

### `REV-B1` — **FIXED (real coverage restored)**
- **Evidence:** Compared `a973357b:Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` against `e2b30043:Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` and verified each assertion against live `src/Ui/multi/tutorial/runner.js` (`:862–900, 1243–1254`) and `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` (`:66–110`).
  - `chapter2.test.mjs:430–433`: Restores the `observe.how` check (`Make sure the Woodland lens is active...`), the zoom/pan note check (`Use + or the scroll wheel to zoom in, and the pan pad to look around`), and the single-title assertion `assert.deepEqual(CHAPTER1.steps.filter((s) => s.title !== undefined).map((s) => s.id), ['observe'])`.
  - `chapter2.test.mjs:435–438`: Restores the Chapter 1 `camera` step assertions against live `ch1('camera').note` (`left mouse button to pan`, `right button to orbit`, `scroll wheel to zoom`, and absence of inverted `left mouse button to turn` / `right button to slide`).
  - `chapter2.test.mjs:441–467`: Restores the complete Overlays spotlight & Escape-clear contract verbatim against live `CHAPTER1` and live `runner.js` source: `ch1('crop').spotlight === 'overlays'`, `ch1('wave1').spotlight === 'focal-crop'`, `applySpotlight` adding `.tutorial-spotlight` to `#overlays-toggle` and calling `paintInlineSpotlight(btn)`, `paintInlineSpotlight` setting `!important` `outline` / `outline-offset` / `box-shadow` and `INLINE_SPOTLIGHT_ATTR`, `clearSpotlights` removing all three properties + `.tutorial-spotlight` + `INLINE_SPOTLIGHT_ATTR`, `applySpotlight` starting with `clearSpotlights()`, and `tutorialEscape` calling `clearSpotlights()`.
  - `chapter2.test.mjs:469–470`: Checks live `observe.how` includes `Use the W, N, S and E pad to look around both racks.`.
  - Source assertion count restored `323 -> 346` (exact match to base `346`), spotlight-function references restored `0 -> 8` assertion-code lines (`10` total lines including comment/message, matching base), and runtime output rose from 48 to 52 PASS.

### `REV-B2a` (`tests/view25d-management-graphics/mg-cdp.mjs:222`) — **FIXED**
- **Evidence:** `waitWoodlandReady` now interpolates `${CANVAS}` directly without escaping: `` await waitFor(cdp, `Boolean(${CANVAS}) && !document.documentElement.classList.contains('busy')`, what + ': stand drawn', 60000); ``. `mg-cdp.mjs:88–93` awaits the expression via `(async () => Boolean(await (...)))()`.

### `REV-B2b` (`tests/view25d-management-graphics/drive-mg.mjs:844`) — **FIXED**
- **Evidence:** `fallbackRun()` (`MG12-06`) now interpolates `${DIAG}` directly without escaping: `diag: ${DIAG}`. `evaluate()` uses `awaitPromise: true` and line 846 verifies `fb.diag === null` alongside the WebGL2 notice text, empty `#view25d-host`, and hidden `#view25d-tools`.

### `REV-B2c` (`tests/view25d-slice/drive-view25d-slice.mjs:299–301`) — **FIXED**
- **Evidence:** Line 301 now tests `!st.open && !st.blank && st.standMounted && !st.busy`, matching `standMounted: Boolean(document.querySelector('#view25d-host canvas'))` on line 299. Also removed the dangling `mem` reference at line 1697 (`telemetry.workshop.diagnostics`).

### `REV-B2d` (`tests/view25d-assets/perf-view25d-assets.mjs:85–95, 135–137`) — **FIXED (with non-blocking note `REV-NB7`)**
- **Evidence:** Restores declarations and real elapsed-time measurements for `mountMs` (line 88) and `assetReadyMs` (lines 91–94), records both in `result.fixtures[name]` (line 135) and the summary `console.log` (line 137), and removes the retired `cycles` interpolation. Zero `ReferenceError`s remain. (See `REV-NB7` below for a non-blocking fixture-2 `Page.navigate` race.)

### `REV-B2e` (`tests/view25d-management-graphics/drive-ui-controls.mjs:148, 198, 207–221`) — **FIXED**
- **Evidence:**
  - Line 148 adds `await wait25DReady(cdp, 'UI controls stand')` immediately after `newWoodland(...)`, ensuring the stand and diagnostics are mounted before `UC-04` executes.
  - Line 198 (`UC-04`) checks `d.management.habitat.some((m) => m.areaId === ${J(H.areaId)} && m.treeId === ${J(H.treeId)})` (confirmed matching `geometry.js:6691`), retaining all engine-state, chip, button-label, prune-ineligibility (`HabitatTreePruneExcluded`), and zero-console-error assertions.
  - Lines 207–221 (`UC-08`) retire the deleted `#candidate-halos` SVG DOM assertions (`UC-08a`), wait on live `d.management.candidates.crop.length > 0 && d.management.candidates.habitat.length > 0`, preserve `aria-pressed === 'true'` checks on `#cand-crop-toggle` and `#cand-habitat-toggle` inside `UC-08b` alongside exact engine-candidate ID and material checks, and retain `UC-08c` pick-through verification.

### Additional Repair Changes Inspected
- `tests/crown-ui/drive-crown-ui.mjs:583`: Restores `const clone = (x) => JSON.parse(JSON.stringify(x))` at module top-level (executed before `main()` invokes `mergeLanes`/`tenRackFixture`/`oneRackFixture`).
- `tests/view25d-management-graphics/mg-cdp.mjs:148–163`: Adds self-contained `standTreePoint(diagnostics, areaId, tree, doc)` helper (no closed-over module variables; matches `tree.xm`, `tree.zm`, `tree.elevationM`, `tree.heightM`, `tree.treeId`, `projectWorldToClient`, `hitTestClientPoint` in `adapter.js` and `store.js`).
- `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`: Retargets `G3` (`d.counts.groundAreas`, `d.management.ruler.{areaId,edgeXM,majorLabelsM}`, `d.overlay.items` kind `'ruler'`), `G6` (`.view25d-hover` pill text/visibility/children/lines, verified against `adapter.js:877–912, 1667–1671`), `G7` (`standTreePoint`), `G8` (`d.deadwood.stumps` `{areaId, id}` + `d.overlay.items` `fell-`/`prune-`, verified against `geometry.js:6431, 6705–6719`), and single-rack focus (`standTreePoint` + `d.management.ruler.majorLabelsM`). `drive-fullscreen-layout.mjs:113` already awaits async `waitFor` expressions properly.
- `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`: Retargets `clickCrown`, `group2` ruler/spacing-ring/5-rack checks, and `auditFiveRacks` to `standTreePoint` and `d.management.{ruler,spacingRing}` / `d.overlay.items` / `d.counts.groundAreas` — **but introduces blocking defect `REV-B3` below.**

## 4. New Findings (Discovered at `e2b30043`)

| ID | Severity | Location | Issue & Minimal Correction |
| --- | --- | --- | --- |
| `REV-B3` | **BLOCKING** | `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:109–114, 410, 582, 614–615, 669, 1216` | **Introduced by repair `e2b30043`: four new async `waitFor` polls always return `true` immediately without waiting.** `drive-tutorial-part1.mjs:112` evaluates `'Boolean(' + expression + ')'` without `await`, unlike `drive-crown-ui.mjs:103–105` (which documents the exact bug: *"an async condition is a Promise, and Boolean(Promise) is always true"*). In `e2b30043`, four new `waitFor` calls pass `(async () => ...)()` (`clickCrown` line 410, `rackRuler` line 582, `group2` line 669, `auditFiveRacks` line 1216). Verified in Node v22.22.1: `eval("Boolean((async () => false)())") === true`. Because `Boolean(...)` yields primitive `true`, CDP's `awaitPromise: true` resolves immediately on poll 0 before the inner promise settles. In `group2` (`:614–615`), `e2b30043` also removed `await sleep(300)` after clicking Rack 2 on the minimap in reliance on `rackRuler`'s `waitFor`, so `rackRuler(cdp, rack2)` races immediately into reading Rack 1's ruler. **Minimal correction:** Change `drive-tutorial-part1.mjs:112` to `'(async () => Boolean(await (' + expression + ')))()'`. |
| `REV-B4` | **BLOCKING** | `tests/map-first-lenses-ui/drive-map-first-lenses.mjs:114, 321, 502, 509, 512, 523, 533` | **Missed by repair sweep in an edited driver: retired flat-2D SVG selector `[data-lane-border]` guarantees timeout, plus synchronous `waitFor` on edited async zoom check.** `drive-map-first-lenses.mjs` was edited by this branch (`392a680a`), yet: (1) lines 502, 509, 512, 523, and 533 still query `document.querySelectorAll('[data-lane-border]')` — an attribute emitted solely by retired `renderer-svg.js:731` and absent from all files in `src/Ui/multi/`, guaranteeing a 25 s timeout at line 502; (2) line 114 uses synchronous `'Boolean(' + expression + ')'`, so line 321 (`await waitFor(cdp, \`(async () => ${STAND_CAMERA}.zoom > 1)()\`, 'Stand zoomed in')`, edited in `392a680a`) evaluates `Boolean(Promise) === true` immediately without waiting for zoom. This also directly falsifies `BUILD-HANDOFF.md:122, 154`. **Minimal correction:** Update line 114 to `'(async () => Boolean(await (' + expression + ')))()'`, and replace the `[data-lane-border]` DOM queries at lines 502–533 with active stand diagnostics (`d.counts.groundAreas` / `d.ground` area IDs). |
| `REV-NB7` | NON-BLOCKING | `tests/view25d-assets/perf-view25d-assets.mjs:85–88` | Removing `sleep(300)` after `Page.navigate` means on fixture 2 (`mixed-recipe-20261202`), the previous fixture's `#view25d-host canvas.view25d-canvas` is still in the DOM when `Page.navigate` returns, allowing `waitFor` to match the outgoing document's canvas before navigation commits and skew `mountMs` or race `evaluate`. |
| `REV-NB8` | NON-BLOCKING | `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:680` | `escapeLayers` queries `.tutorial-spotlight, .tutorial-halo`; `.tutorial-halo` was a flat-2D SVG class (now unused in `src/Ui/multi`), though `.tutorial-spotlight` remains live. |

*(Non-blocking notes `REV-NB1`–`REV-NB5` from prior review `e916c7e1` remain untouched, consistent with keeping the repair confined to tests and handoff documentation.)*

## 5. Audit of `BUILD-HANDOFF.md` Repair Section

- **Confirmed accurate:**
  - `chapter2.test.mjs` call-site counts verified exactly: **346** at base `a973357b` (`312` `assert.*` + `34` `ok()`), **323** at `0cbecf9e` (`293` + `30`), and **346** at `e2b30043` (`312` + `34`). Spotlight-function references restored from 0 to 8 assertion-code lines (10 lines including comment/message, identical to base).
  - Updated table counts verified for `drive-fullscreen-layout.mjs` (11→11), `drive-tutorial-part1.mjs` (103→102), and `drive-ui-controls.mjs` (41→40).
  - Every offline build, module-graph, slice, Node suite, syntax, dead-reference grep, `git diff --check`, and `.p0ref` hash result in the Repair Verification table reproduced verbatim under native Linux Node `v22.22.1` and `.NET 8.0.134`.
  - Repair scope claim ("All code changes in this repair are in the test drivers and assertions") is true: zero runtime files changed in `0cbecf9e..e2b30043`.
- **Contradicted / inaccurate:**
  1. `BUILD-HANDOFF.md:122` (*"The review repair below updates the retired selectors in drivers changed by this branch"*) and `BUILD-HANDOFF.md:154` (*"the removed-SVG selector grep in edited files ... returned empty"*) are **false** because edited driver `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` retains 5 `[data-lane-border]` queries (`REV-B4`).
  2. `BUILD-HANDOFF.md:85` (original verification section) still says *"native Linux Node v26.13.1"*, whereas `v26.13.1` in this WSL environment is Windows `node.exe`; line 141 correctly reports native Linux Node `v22.22.1`.

## 6. Unverified Scope (Not Certified)

Under the no-server, no-CDP, no-browser constraints of this focused re-review:
- Live HTTP asset serving, CSP headers, and end-to-end execution of `tests/ui-smoke-multiarea.sh` are **NOT TESTED** and not certified.
- Live Chromium/Edge CDP execution of all browser drivers (`drive-view25d-slice.mjs`, `drive-view25d-assets.mjs`, `perf-view25d-assets.mjs`, `drive-mg.mjs`, `drive-selection.mjs`, `drive-ui-controls.mjs`, `drive-crown-ui.mjs`, `drive-fullscreen-layout.mjs`, `drive-tutorial-part1.mjs`, `drive-map-first-lenses.mjs`, `capture-hedgerows.mjs`, `capture-hedgerow-foundation.mjs`, `real-input-xdotool.mjs`, `perf-mg.mjs`), real WebGL2 GPU rendering, real `webglcontextlost` recovery, pointer picking, right-click quick marks, Stand Inspector fly-in animation, and performance timings are **NOT TESTED** and not certified.
- `build/2d-gate/selftest.sh`, full `2d-gate`, `Core.Tests`, `Phase1Save.Tests`, and Unity runtime behaviour are **NOT TESTED** and not certified.

---

INTEGRATION DECISION: NEEDS CHANGES
