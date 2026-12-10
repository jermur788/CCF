# Independent Re-Review (Round 3) — Demo 1 Woodland Builder and Unified Woodland View

**Feature reviewed (Repair 2 HEAD)** · `bb1914664861db33b5d6d6198e2cbf8508d49680` (docs/logs commit on Repair 2 code commit `30cb4c9f58d1409c5047a28c1c6796b17a80f7b5`, on Repair 1 HEAD `aef4fb8cf8bb76258c4630d750daa202a4dc425f`, on Round-1 HEAD `3317682f98b87ad9e850347301e564c99af42ab4`)

**Comparison base** · `17025bd3cf5bebcba1926284553d74c98d58a9aa` (`origin/integration/2d-sim`)

**Protected main** · `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`)

**Review branch** · `review/multi-2d-demo1-builder-unified-woodland-v1` (fast-forward commit on top of Round-2 review `66f7436ef0a476c58498bd8b72b8698843cfab59`)

**Model & provenance** · Gemini 4 Neon (High), fresh independent T3 Code review thread (no implementation role in Round 1, Repair 1, or Repair 2; no subagents spawned). Fetched `origin`, verified exact commit SHAs, checked out `bb1914664861db33b5d6d6198e2cbf8508d49680` detached in the delegated worktree without editing any feature code, performed an independent string sweep across `src/Ui/multi/**`, built and executed all unit, contract, mutation, and regression suites in WSL Ubuntu (`.NET SDK 8.0.134`, Linux `Node v22.22.1`, `Python 3.14.4`), and ran independent headless Microsoft Edge (`158.0.4370.61`) CDP browser verification (Windows `Node v26.13.1`, viewports `1280 × 720` and `1920 × 1080`) against fresh Release servers on OS-assigned ports. All builder Repair 2 claims and logs were treated as unverified input.

INTEGRATION DECISION: APPROVED

## Round-2 Open Findings (N1–N4) and Earlier-Resolved Items Re-Verification

Paths below are relative to the repository root.

| ID | Finding / Item (Severity) | Status | Observed Evidence on `bb191466` |
|---|---|---|---|
| **N1** | **Money, quote, contractor, and € wording reachable in Demo 1 with Money off** (Major) | **RESOLVED** | Independent regex sweep across every HTML/JS file under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (excluding packed geometry tables) confirmed every remaining economy/currency/quote string is gated behind `scopeShowsMoney()`, `isEconomyEnabled()`, `data-scope-hide="demo1"`, `TOPIC_SCOPES.demo1`, or excluded species/lenses (see non-blocking **NIT-1** for the pre-existing parked Scenario 2 slot in `#learn-menu`). Live Edge sweep across Demo 1 confirmed **0 forbidden hits** on: Woodland main screen, Header, Map Key, empty/pending/approved/executed Work Plan (`Mark / Review / Approve / Execute`, `Impact on the stand`, `#plan-commit-status` reads `"Approved · 1 order · approved in Year 0 · Execute keeps the year at 0"` with no `"quote frozen"`), batch prune (`1 eligible Crop Tree`, queued/approved/executed with no cost/rate/hours), Work Plan `?` popover (`"Mark → Review → Approve → Execute → Advance Time"`), Tree inspector & fell-draft with competitor ticked, Execute confirm dialog, History Overview + Years 0/1/2 with every `<details>` expanded (no `"Timber and cash"`, no `"Financial records"`, no `"Money On"` deadwood note), Woodland Details dialog, Encyclopedia (16 topics, `harvesting-lens` & `habitat-lens` hidden, `work-plans` titled `"Work Plans (Mark → Review → Approve → Execute)"`, all 16 × 3 depths = 48/48 views clean, searching `quote`/`money`/`cost`/`contractor`/`fee`/`harvesting` returns `0` matches), `?` Shortcuts dialog (no `"Money reset"`), open-work skip refusal UI, Saves dialog, Stage 1 & Controls tutorial cards, and Learn menu Quick Start & Scenario 1 sections. Live Edge run with `ACTIVE_SCENARIO_SCOPE = 'scenario-2'` confirmed Scenario 2+ restores all 4 lenses, `Mark / Quote / Approve / Execute`, `Quote and impact`, Work Plan `?` Quote text, Encyclopedia 18 topics with `harvesting-lens`/`habitat-lens`/`€2,500`, `?` Shortcuts `"Money reset"`, and live Money On Cash `€` + economy metrics. `"payload budget"` → `"size limit"` edits (`api.js`, `commands.js`, `fell-draft.js`, `work-plan.js`) are plain-language and preserve `MultiViewPayloadBudgetExceeded`. No engine code was deleted. |
| **N2** | **Builder plan entrance path invisible (`1.00:1`) in default `mist-ink` theme** (Major) | **RESOLVED** | `.d1-plan-path` now uses `var(--ruler-ink)`, `.d1-plan-post` uses `var(--map-grid-label)`, `.d1-sw-path` uses `var(--ruler-ink)` with a `var(--muted)` edge, and the Map Key Habitat Tree description now reads `"Ring round the crown · kept for wildlife"` (`multi.css:2316,2336-2337`, `map-key.js:364`). Live Edge contrast measurements composited over each element's rendered background across all four themes (`mist-ink`, `ink`, `spruce-forest`, charcoal baseline `dark-graphite`) confirm the entrance path is **`9.43:1`** in `mist-ink`, **`13.92:1`** in `ink`, and **`10.58:1`** in `spruce-forest` / `dark-graphite`; every plan and Map Key element clears `≥ 3.0:1` (graphics, minimum `3.12:1`) and `≥ 4.5:1` (text, minimum `5.07:1`) — full table below. Confirmed `document.documentElement.style.length === 0` in Edge, zero literal colours (`C01`), zero new/bridge CSS variables (`C02`), and non-mutating mutation probes confirmed `C02` still fails if `--surround-hedge` is reintroduced in `multi.css` or `style.setProperty('--…')` is reintroduced in `adapter.js`. |
| **N3** | **Replay erased stage records before discard confirmation was answered** (Minor) | **RESOLVED** *(see Nit NIT-2)* | `chooseScenarioOne()` (`tutorial/runner.js:1141-1157`) now records `ui.pendingReplay` without mutating `progress.lessons`, and `completePendingReplay()` (`runner.js:1166-1175`) clears the five stage records and starts Stage 1 only when `scenarioOneReplayReady()` (`curriculum.js:75-78`) sees a **new** Year-0 starter session. Verified live in Edge with **both** `DEMO1_BUILDER_TESTING_UNLOCK = true` and `false`: clicking **Replay Scenario 1** → **Cancel** preserved the Year-2 session (`sessionId` unchanged), all 5 completed stage records, `activeLessonId === "s1-05-fifty-year-woodland"`, and `"scenario-1-complete"` unlock; clicking **Replay Scenario 1** → **Confirm** created a fresh Year-0 2-rack starter (`new sessionId`), switched to Stage 1 (`01-reading-releasing`), cleared the 5 stage records (`completed: []`), and preserved `"scenario-1-complete"`. |
| **N4** | **Clearing a builder number box wrote `"0"` while typing** (Minor) | **RESOLVED** | `demo1ParseEntry('')` returns `NaN` (`store.js:1271-1274`) and typing in a number box updates only its paired slider, never rewriting the box (`dialogs/woodland.js:918-923`); `onDemo1BoxSettled` normalises on `change` (blur/Enter) using `demo1NormaliseEntry` and `demo1.lastGood` (`woodland.js:941-956`). Verified live in Edge across Width, Length, and Racks: clearing leaves `""` (never `"0"`), disables Create, and shows a plain-words `"between … and …"` hint; partial (`"7"`) and out-of-range (`"9"`, `"1"`, `"20"`, `"150"`) values stay as typed while Create is disabled; blur restores last good (`60`/`80`/`3`) from empty and clamps out-of-range (`9→8`, `1→2`, `20→30`, `150→120`). |
| **R1-1** | **Replay to fresh Year-0 Stage 1** (earlier resolved) | **RESOLVED** | Re-verified in Edge for both `DEMO1_BUILDER_TESTING_UNLOCK = true` and `false` (no regression). |
| **R1-3** | **Same-tick Create disable & out-of-order preview race** (earlier resolved) | **RESOLVED** | Re-verified live in Edge: typing `120` disables Create in the same tick (`disabled: true`, `area: "–"`, `trees: "–"`, `summary: "Updating the preview…"`, `.is-stale: true`). CDP `Fetch.requestPaused` race holding Request 1 (`60×80`, 1,008 trees) while Request 2 (`120×120`, 3,024 trees) completed first confirmed the older reply was dropped and Create remained disabled at `3,024` trees. |
| **R1-5** | **Narrow racks `30 × N / 8` anchors + four named footprints with zero overlap** (earlier resolved) | **RESOLVED** | Re-verified on live Release API (`demo1-api-contract.mjs` 47/47 PASS covers `30×30/8`, `30×60/8`, `30×120/8` at 3.5 m gateway and `40×40/2`, `60×80/3`, `80×80/5`, `100×120/8` at 4 m gateway with 0 overlapping hedgerow trees/plants) and live in Edge (`30×60/8` displays `"The racks are narrower than the usual 4 m gateway, so the gateway is 3.5 m wide."`, 2 gateway posts, hedge, path, and 8 rack labels). |
| **R1-6** | **`"racks"` player wording with no `"lane"` or `"area"`** (earlier resolved) | **RESOLVED** | Re-verified in unit tests (`R6`, `stages.test.mjs`) and live Edge (`9`/`1` racks, `20` width, `150` length, empty boxes: all plain-words `"racks"`/`"Width"`/`"Length"` notes with zero `"lane"` or `"area"` wording). |
| **R1-7** | **Later-scenario choice list hidden in Demo 1 Replay guard, shown in Scenario 2+** (earlier resolved) | **RESOLVED** | Re-verified in Edge (both unlock flag values): during Demo 1 Replay discard confirmation, `#woodland-intro` and `#woodland-choices` compute `display: none`; toggling `body[data-scope="scenario-2"]` restores `block` and `grid`. |

## New Findings (Non-Blocking Nits Only)

Zero **blocker**, **major**, or **minor** findings remain open. Two low-impact **nit** observations are recorded for transparency:

- **NIT-1 · Nit · Parked Scenario 2 preview card in `#learn-menu` mentions Money On / contractor fee**
  - **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:245-248` and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js:51,54`.
  - **Observed evidence**: Opening the **Learn** tab → **Lessons** list (`#learn-menu`) in Demo 1 renders the pre-existing future-scenario roadmap section `Scenario 2: Working Mixed Forest` (`Planned—not available yet.`) containing the non-startable card `Timber, Costs & Woodland Habitat` (`Parked — returns with this scenario` / `"Money on: weigh timber income against the contractor’s fee, choose what happens to each felled stem and keep habitat in the woodland. Parked until Scenario 2 opens."`).
  - **Assessment**: Pre-existing Scenario 1–50YR curriculum-ladder design explicitly asserted by `tests/tutorial-s1-50yr/stages.test.mjs:599-606` and `tests/tutorial-ch3/chapter3.test.mjs:44`, clearly labelled as parked for Scenario 2 and non-interactive. Non-blocking; if the product owner later wants future-scenario preview cards hidden in Demo 1, gate `[data-tutorial-scenario="scenario-2"]` and `scenario-3` with `data-scope-hide="demo1"` and update `stages.test.mjs` together.

- **NIT-2 · Nit · `ui.pendingReplay` stays armed after Replay Cancel until the next session change**
  - **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1149, 1166-1175` (and `dialogs/woodland.js` `onWoodlandCancelDiscard`).
  - **Observed evidence (source)**: Cancelling the Replay unsaved-work guard does not clear `ui.pendingReplay`. Normal Cancel (staying in the Year-2 woodland), Cancel followed by Replay → Confirm, or Cancel followed by creating/loading any non-starter or non-Year-0 woodland behaves cleanly (`completePendingReplay` clears `ui.pendingReplay` on any new session). Only in the narrow sequence *Replay → Cancel → Load a saved Year-0 Scenario 1 starter slot without reloading the page* would `scenarioOneReplayReady()` see a new Year-0 starter session and apply the previously cancelled Replay reset.
  - **Assessment**: Narrow edge case; easily avoided later by clearing `ui.pendingReplay` via a hook on `onWoodlandCancelDiscard` (or inside `chooseScenarioOne` / `createStarterWoodland` cancel path). Non-blocking.

## Independently Measured Edge Contrast Table (N2)

Measured directly in headless Edge (`1280 × 720`, computed styles composited with element opacity over actual rendered background colour; Map Key rings measured against the rendered chip/panel background `rgb(16,35,31)` / `rgb(15,33,29)` / `rgb(10,24,17)` / `rgb(12,23,37)`):

| Element (threshold) | `mist-ink` (default) | `ink` | `spruce-forest` | `dark-graphite` (charcoal) |
|---|---|---|---|---|
| Plan entrance path (graphic, ≥ 3.0:1) | **9.43:1** | **13.92:1** | **10.58:1** | **10.58:1** |
| Plan gateway posts (graphic, ≥ 3.0:1) | **9.43:1** | **13.92:1** | **5.07:1** | **5.07:1** |
| Plan hedgerow band/edge (graphic, ≥ 3.0:1) | **6.86:1** | **15.33:1** | **5.07:1** | **5.07:1** |
| Plan boundary on floor (graphic, ≥ 3.0:1) | **12.49:1** | **14.34:1** | **5.17:1** | **5.17:1** |
| Plan rack centre line (graphic, ≥ 3.0:1) | **4.88:1** | **5.28:1** | **3.12:1** | **3.12:1** |
| Plan entrance rack line (graphic, ≥ 3.0:1) | **12.49:1** | **14.34:1** | **8.69:1** | **8.69:1** |
| Plan rack numbers on pill halo (text, ≥ 4.5:1) | **9.67:1** | **12.80:1** | **14.76:1** | **14.76:1** |
| Plan dimension labels on halo (text, ≥ 4.5:1) | **10.13:1** | **13.92:1** | **5.07:1** | **5.07:1** |
| Map Key Habitat Tree ring (graphic, ≥ 3.0:1) | **10.93:1** | **11.11:1** | **10.32:1** | **10.39:1** |
| Map Key Crop candidate ring (graphic, ≥ 3.0:1) | **11.50:1** | **11.70:1** | **12.75:1** | **12.65:1** |
| Map Key Habitat candidate ring (graphic, ≥ 3.0:1) | **10.93:1** | **11.11:1** | **10.32:1** | **10.39:1** |

All 44 theme × element measurements pass (lowest graphic `3.12:1`, lowest text `5.07:1`).

## Observed Checks

Toolchain: `.NET SDK 8.0.134`, Linux `Node v22.22.1` (`NODE_OPTIONS=--no-warnings`), `Python 3.14.4`, Windows `Node v26.13.1` (CDP client), Microsoft Edge `158.0.4370.61`.

| Check | Result | Exact Observed Output |
|---|---|---|
| Release build (`dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`) | **PASS** | `0 Warning(s)`, `0 Error(s)` |
| Module graph (`node build/2d-gate/module-graph.mjs`) | **PASS** | `41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `pack-trees.py --check` | **NOT TESTED** | Workshop drive unmounted (`/media` empty); `src/Ui/multi/map/view25d/assets/pack-trees.py --check` requires `--workshop` |
| Packed-asset byte-equality substitute (`geometry.js` + `assets/`) | **PASS (substitute)** | Empty `git diff 17025bd3..bb191466` for `geometry.js` and `assets/`; `geometry.js` SHA-256 `3d792edbaa0cb262fd7ccdb5d194416323fde00c9c08897e29e5e0b3029b4f24`; sorted `assets/` manifest SHA-256 `07f5b9d849d56e200c97f644f5a9aa8cc08f130cd3d277c0eed917313d8a7940` |
| `tests/demo1-builder/demo1-builder.test.mjs` | **PASS** | `32 passed, 0 failed` |
| `tests/demo1-builder/demo1-api-contract.mjs` (live Release server) | **PASS** | `47 passed, 0 failed` (OS-assigned port, server stopped cleanly) |
| Mutation probe: Repair 2 tests (`R7`–`R10`) on Repair 1 `aef4fb8c` | **PASS** | All 4 failed as expected on `aef4fb8c`: `R7` (Work Plan `?` still said `Quote`), `R8` (`mist-ink` path `1.00:1`, gateway posts `1.33:1`), `R9` (`scenarioOneReplayReady is not a function`), `R10` (`demo1ParseEntry is not a function`) |
| Mutation probes: `C02` colour scan (`--surround-hedge` in `multi.css` / `style.setProperty` in `adapter.js`) | **PASS** | Both non-mutating temp probes failed `C02` as expected |
| Shortcuts, disposition-undo, runtime-guard (`time-safety-shortcuts.test.mjs`) | **PASS** | `40 passed, 0 failed` |
| Candidate cycling (`candidate-cycling.test.mjs`) | **PASS** | `73 passed, 0 failed` |
| Scenario 1 stages (`tutorial-s1-50yr/stages.test.mjs`) | **PASS** | `20 assertion groups` |
| Intro contract (`intro-three-page/check-intro-contract.mjs`) | **PASS** | `142 checks, 0 failed` |
| Encyclopedia (`encyclopedia.test.mjs`) | **PASS** | `29 checks, 0 failed` |
| Theme (`theme.test.mjs`) | **PASS** | `26 checks` |
| Turntable (`crop-turntable/turntable.test.mjs`) | **PASS** | `47 checks PASS` |
| Realistic trees (`view25d-slice/test-realistic-trees.mjs`) | **PASS** | `25 assertions` |
| Sitka Pass 5 (`view25d-slice/test-sitka-pass5.mjs`) | **PASS** | `38 assertions` |
| 2.5D slice runner (`SKIP_DRIVE=1 run-view25d-slice-linux.sh`) | **PASS** | `OVERALL: PASS (27 passed, 0 failed)` (`U01`–`U27`) |
| `tutorial-planting/chapter2.test.mjs` | **PASS** | `52 assertions PASS` |
| `tutorial-ch3/chapter3.test.mjs` | **PASS** | `19 assertion groups` |
| `playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** | `PASS` (static contracts 2.1–2.6) |
| `custom-woodland-ui/compact-frame.test.mjs` | **PASS** | `251 passed, 0 failed, 1 skipped` (missing external Cycle 4 capture dir, pre-existing skip) |
| `woodland-picker/scenario2-picker.test.mjs` | **FAIL (pre-existing)** | `12/13` (`A5` refusal format mismatch); independently verified identical `12/13` (`A5`) failure on untouched base `17025bd3` |
| Edge/CDP Part 1 (`1280 × 720` & `1920 × 1080`, 4 themes, N1/N2/N4, race, shortcuts, unsaved work) | **PASS** | `85 passed, 0 failed` (8/8 layout clean, 44/44 contrast >= threshold, `style.length === 0`, N4 boxes, `30×60/8` narrow racks, same-tick disable + CDP `Fetch` race, lens bar + Map Key + Undergrowth persistence, `Shift+2`/`Shift+1`/`R`/`?`/`Esc`, unsaved-work 3 choices, full Demo 1 N1 sweep incl. 16×3 Encyclopedia + History Yr 0–2) |
| Edge/CDP Parts 2 & 3 (Batch Prune execute, refusals, N3 Cancel/Confirm × both unlock flags, Finding 7, Scenario 2+ Money On) | **PASS** | `28 passed, 0 failed` (total live Edge/CDP: **`113 passed, 0 failed`**) |
| `git diff --check 17025bd3..bb191466` | **PASS** | Exit `0` (no whitespace errors) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 before & after | **PASS** | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged before and after all runs |
| Review-owned servers / browsers & protected ports | **PASS** | Zero stray review WSL servers (`NO_STRAY_CCF_R3`) or Edge processes; ports `:33767`, `:43649`, `:46593` never touched (used OS-assigned ports `42053`, `38845`, etc.) |

Explicitly **SKIPPED** per task brief: legacy CDP drivers REV-B3/REV-B4, `selftest.sh`, full `2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`, and Unity. **NOT TESTED**: `pack-trees.py --check` against unmounted workshop (legitimately substituted by byte-equality), full unseeded 5-stage Scenario 1 playthrough, close-up 2.5D entrance screenshots per size, native WebGL tree picking, and dashboard synchronization.

## Fence Audit

- `git diff --name-status 17025bd3cf5bebcba1926284553d74c98d58a9aa..bb1914664861db33b5d6d6198e2cbf8508d49680`: **40 changed paths** (37 across code commits `d5b561b9` + `49146d1e` + `30cb4c9f`, plus the builder handoff and Repair 2 Edge harness/logs):
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs` (A), `MultiApi.Woodland.cs` (M) — 2 paths
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (none in `geometry.js` or `assets/`) — 25 paths
  - `Tools/MultiRackSitkaP1Lab/tests/**` — 8 paths
  - `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` (M) — 1 path
  - `Docs/Handoffs/MultiRack-Simulation-20261210/demo1-builder-unified-woodland/{BUILD-HANDOFF.md, edge-repair2-check.mjs, edge-repair2-check-1280x720.log, edge-repair2-check-1920x1080.log}` (A) — 4 paths (explicitly allowed)
- **0 paths outside the allowed fence.** Zero changes in `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, or frozen baselines.
- Earlier review files (`INDEPENDENT-REVIEW.md`, `INDEPENDENT-REVIEW-R2.md`) left untouched; only `INDEPENDENT-REVIEW-R3.md` added on the review branch.
- Confirmed remotes before and after review: `origin/integration/2d-sim` = `17025bd3cf5bebcba1926284553d74c98d58a9aa`, `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, `origin/feat/multi-2d-demo1-builder-unified-woodland-v1` = `bb1914664861db33b5d6d6198e2cbf8508d49680`.
