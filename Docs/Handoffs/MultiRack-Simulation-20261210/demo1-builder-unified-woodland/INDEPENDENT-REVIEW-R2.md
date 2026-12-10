# Independent Re-Review (Round 2) — Demo 1 Woodland Builder and Unified Woodland View

**Feature reviewed (Repair 1 HEAD)** · `aef4fb8cf8bb76258c4630d750daa202a4dc425f` (docs handoff commit on repair code commit `49146d1e403413844208bf8a8e6a2bd8b1beaac7`, on top of Round-1 HEAD `3317682f98b87ad9e850347301e564c99af42ab4`)

**Comparison base** · `17025bd3cf5bebcba1926284553d74c98d58a9aa` (`origin/integration/2d-sim`)

**Protected main** · `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`)

**Review branch** · `review/multi-2d-demo1-builder-unified-woodland-v1` (fast-forward commit on top of Round-1 review `967e2e399855c9df7f494d25dfcd4d0cde53c718`)

**Model & provenance** · Gemini 4 Neon (High), fresh independent T3 Code review thread (no implementation role in Round 1 or Repair 1). Fetched `origin`, verified exact commit SHAs, checked out `aef4fb8cf8bb76258c4630d750daa202a4dc425f` detached in the delegated worktree without editing feature code, built and ran all suites in WSL Ubuntu (`.NET SDK 8.0.134`, Linux `Node v22.22.1`, `Python 3.14.4`), and ran real-browser headless Microsoft Edge (`158.0.4370.61`) via CDP (Windows `Node v26.13.1`, device metrics `1280 × 720` and `1920 × 1080`, loopback `Origin` header) against fresh Release servers on OS-assigned ports. The builder's Repair 1 handoff was treated as unverified claims.

INTEGRATION DECISION: NEEDS CHANGES

## Round-1 Findings Re-Verification

Paths below are relative to the repository root.

| # | Round-1 Finding (Severity) | Status | Observed Evidence on `aef4fb8c` |
|---|---|---|---|
| 1 | **Replay reopened Stage 5 in the advanced woodland** (Major) | **RESOLVED** *(see Minor N3 for Cancel side-effect)* | Verified in Edge with `DEMO1_BUILDER_TESTING_UNLOCK` overridden to `false` in the `store.js` HTTP response. Seeded Scenario 1 up to Stage 5's final step on a Year-2 unsaved starter, clicked the real **Finish Scenario 1** button (`ccf.multi.demo1.builder-unlock.v1` set to `"scenario-1-complete"`), reloaded (`Replay Scenario 1` offered, builder unlocked), clicked **Replay Scenario 1**, and confirmed the unsaved-work discard dialog. Result: new `sessionId`, `ecologicalYear === 0`, 2-rack starter, `activeLessonId === "01-reading-releasing"`, `completedLessons === []`, and unlock `"scenario-1-complete"` preserved. However, cancelling the discard dialog leaves the five stage records already wiped (logged separately as Minor N3). |
| 2 | **Money / live monetary quote in Demo 1** (Major) | **PARTIALLY** *(open Major — see N1)* | Empty Demo 1 Work Plan is now fixed: stages read `Mark / Review / Approve / Execute`, heading reads `Impact on the stand`, metrics show only `Trees marked for Fell` and `Basal area before → after`, batch prune shows only the eligible count (`0 eligible Crop Trees`), History Overview dropped the `Timber and money` card, and Scenario 1 / controls lessons no longer mention quotes; Scenario 2+ wording is preserved via `store.js` config (`SCENARIO_SCOPES['scenario-2'].money = true`) and no engine code was deleted. **However**, live Edge inspection of real Demo 1 flows found multiple reachable money/quote/€ leaks still on screen: approving a plan shows **`quote frozen`** in the Work Plan footer; the Work Plan `?` help popover says **`Mark → Quote → Approve → Execute`**; clicking any year in History shows **`Timber and cash: Not recorded (Money Off)`** and **`Financial records: Financial records are unavailable with Money Off`**; the Encyclopedia shows **`Work Plans (Mark → Quote → Approve → Execute)`**, **`contractor cost`**, and **`€2,500 minimum job fee`**; and the `?` shortcuts dialog lists **`Money reset`**. See N1. |
| 3 | **Create stayed enabled against a stale preview** (Major) | **RESOLVED** | Verified in unit tests (`R3`), non-mutating mutation probe against Round-1 `3317682f` (`R3` fails with `TypeError: store.demo1PreviewTracker is not a function`), and live Edge/CDP: typing `120` into width disables Create in the **same tick** (`disabled: true`, `area: "–"`, `trees: "–"`, `summary: "Updating the preview…"`, `.d1-plan-wrap.is-stale: true`). Using CDP `Fetch.requestPaused` on `*api/multi/woodland/preview*`, held Request 1 (`60×80`, 1,008 trees) in flight while issuing Request 2 (`120×120`, 3,024 trees), released Request 2 first and Request 1 second: the older reply was dropped, Create stayed disabled, and the preview stayed at 3,024 trees (`120 × 120 m`). `submitDemo1` posts the frozen `previewed` request from `demo1SubmittableRequest`. |
| 4 | **Four new CSS values bypassed theme tokens** (Major) | **PARTIALLY** *(open Major — see N2)* | The CSSOM bridge (`applyStandPaletteTokens` / `STAND_PALETTE_TOKENS`) is completely removed from `adapter.js` and `main.js`; live Edge confirmed `document.documentElement.style.length === 0`. `demo1-builder.test.mjs` `C02` has no allowlist; non-mutating mutation probes confirmed `C02` fails if `var(--surround-hedge, var(--panel-3))` is reintroduced in `multi.css` or `style.setProperty('--...', ...)` is reintroduced in `adapter.js`. Plan hedge (`--panel-3` edged with `--map-area-outline`) and Map Key Habitat Tree ring (`--panel-3` inside `--muted` edge) remain legible across all four themes (`mist-ink`, `ink`, `spruce-forest`, charcoal baseline). **However**, replacing the entrance path fill with `var(--muted)` made the entrance path **effectively invisible (`1.00:1` luminance contrast)** against `--map-legend-exterior` in the shipped default theme **`mist-ink`** (`rgb(201, 214, 201)` on `rgb(197, 214, 217)`). See N2. |
| 5 | **Narrow racks (`30 × N / 8`) lost hedge and gateway** (Minor) | **RESOLVED** | Verified on live Release API + `surround.js` across `30×30/8`, `30×60/8`, and `30×120/8`: all receive Core 3.5 m gateway anchors (`surroundNote`: `"The racks are narrower than the usual 4 m gateway, so the gateway is 3.5 m wide."`), `surround.js` uses the 3.5 m gateway (`available: true`, `accessRoad.widthM === 3.5`, 0 overlapping hedgerow trees, 0 overlapping hedge plants), and the browser builder renders hedge, 2 gateway posts, path, and 8 racks cleanly. All four named footprints (`40×40/2`, `60×80/3`, `80×80/5`, `100×120/8`) still receive 4 m gateways with 0 tree/plant overlap. Fallback closed hedge without anchors passes `R5`. Zero edits to `src/Core/**`. |
| 6 | **Engine `"laneCount"` text displayed** (Minor) | **RESOLVED** *(see Minor N4 for empty-input quirk)* | Verified live in Edge: typing `9` or `1` racks shows `"Racks must be between 2 and 8."` with Create disabled; typing `20` width or `150` length shows `"Width/Length must be a whole number of metres between 30 and 120."`; no `"lane"` or `"area"` wording appears in player copy. `demo1RefusalText` maps Core codes and replaces fallback `"laneCount"`/`"lanes"`/`"lane"` wording. |
| 7 | **Hide later-scenario choices in New Woodland dialog during Demo 1 Replay unsaved-work guard** (Repair 1 extra) | **RESOLVED** | Verified live in Edge: while the Replay unsaved-work guard is open in Demo 1, `#woodland-intro`, `#woodland-choices`, and `#woodland-custom-fields` all compute `display: none` (only the starter preview summary and discard confirmation appear). Switching `body[data-scope="scenario-2"]` restores `#woodland-intro` (`block`) and `#woodland-choices` (`grid`). |

## New and Remaining Findings

### N1 · Major · Remaining quote, money, contractor, and € text reachable in Demo 1

Repair 1 cleaned the empty Work Plan and the History Overview chart, but active Demo 1 workflows still expose quote/money/€ copy on primary player surfaces:

1. **Work Plan approval footer** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:645`
   - Reachable case: mark any tree to Fell in Demo 1, open the Work Plan, and click **Approve**.
   - Observed in Edge: `#plan-commit-status` displays `"Approved · 1 order · quote frozen · approved in Year 0 · Execute keeps the year at 0"`.
2. **Work Plan `?` help popover** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:204` (button at `multi.html:1031`)
   - Reachable case: click `?` beside the Work Plan heading in Demo 1.
   - Observed in Edge: displays `"Every action follows Mark → Quote → Approve → Execute → Advance Time. Pending and approved orders change zero ecology until Execute is explicitly confirmed."`, contradicting the `Mark → Review → Approve → Execute` stepper directly beneath it.
3. **History year breakdown and disclosures** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js:744`, `time-history.js:27, 1167-1172` (and overview footer `time-history.js:689`)
   - Reachable case: open History in Demo 1 after executing work / advancing a year and click **Year 0**.
   - Observed in Edge: the Year 0 summary card displays **`Timber and cash` / `Not recorded (Money Off)`**; expanding Detailed records displays **`Not recorded` · `Financial records` — `Financial records are unavailable with Money Off.`** under "What History does not record". The Overview footer also renders the server's `deadwoodNote`: `"Felled stems left as deadwood are recorded with Money On."`
4. **Encyclopedia** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/topics.js:147, 163-165, 419, 599-624`
   - Reachable case: open Encyclopedia from the top bar or via "More about this" inside the Work Plan `?` popover in Demo 1.
   - Observed in Edge: lists and opens `"Work Plans (Mark → Quote → Approve → Execute)"`, whose body states `"Quote: read the contractor cost and the timber value before you commit."` and `"Commercial contractor felling carries a €2,500 minimum job fee in this game..."`; also lists `harvesting-lens` (`"Trees to fell, timber destinations and quotes"`, `"€2,500 minimum job fee"`, `"cash sale"`) and `thinning` (`"each contractor visit has a cost"`).
5. **`?` Shortcuts dialog** — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1653`
   - Reachable case: press `?` or click `Keys ?` in Demo 1.
   - Observed in Edge: intro paragraph lists `"Money reset"` among destructive actions.

*Minimal correction*: Gate `work-plan.js:645` (`quote frozen`), `store.js:204` (`work-plan-gate`), `time-history.js:744` (`Timber and cash`), and `time-history.js:1167` (`FinancialLedger` disclosure) on `scopeShowsMoney()`, and provide config-driven Demo 1 copy (keeping Scenario 2+ intact) for the Encyclopedia Work Plans topic and `?` shortcuts note.

### N2 · Major · Builder plan entrance path is effectively invisible (`1.00:1` contrast) in the default `mist-ink` theme

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:2336` (`.d1-plan .d1-plan-path { fill: var(--muted); }`) against `multi.css:2328` (`.d1-plan .d1-plan-ground { fill: var(--map-legend-exterior); }`), with `mist-ink` token definitions at `multi.css:31` and `multi.css:65`.
- **Reachable case**: open the Demo 1 Woodland Builder in the shipped default theme (`mist-ink`).
- **Observed evidence (Edge `1280 × 720`, computed styles & visual inspection)**:
  - `mist-ink`: path fill `rgb(201, 214, 201)` (`--muted` `#C9D6C9`) on ground fill `rgb(197, 214, 217)` (`--map-legend-exterior` `#C5D6D9`) → WCAG luminance contrast ratio **`1.00:1`**. Visually, the entrance path disappears into the pale mist ground below the gateway posts.
  - Other themes are legible: `ink` (`rgb(201, 214, 201)` on `rgb(17, 28, 34)` = `11.50:1`), `spruce-forest` (`rgb(179, 200, 186)` on `rgb(20, 38, 58)` = `8.69:1`), charcoal baseline `dark-graphite` (`rgb(182, 198, 216)` on `rgb(20, 38, 58)` = `8.81:1`).
  - Plan hedge (`--panel-3` inside `--map-area-outline` edge) is legible in all four themes (`mist-ink` fill vs ground `6.86:1`; `ink` edge `15.33:1`; `spruce-forest` / charcoal edge `5.07:1`).
  - Map Key Habitat Tree ring (`--panel-3` inside `--muted` edge) is legible in all four themes via its `--muted` edge (`10.32–10.88:1` vs Map Key panel). *(Minor visual note: the inner `--panel-3` ring band has low contrast against the panel at `1.45–1.59:1` and resolves to slate-blue `rgb(32, 53, 79)` in charcoal `dark-graphite` while the label description says "Green ring round the crown".)*
- *Minimal correction*: Give `.d1-plan-path` (and `.d1-sw-path` if needed) an existing theme token or outline stroke that maintains >= 3:1 non-text contrast against `--map-legend-exterior` in all four themes (for example `--map-grid-label` `#12302B` in `mist-ink` / light in dark themes, or stroking the path with `--map-grid-label` / `--edge`), and assert per-theme path-vs-ground contrast in tests.

### N3 · Minor · Cancelling Replay's unsaved-work confirmation still erases all five Scenario 1 stage records

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1141-1155`.
- **Reachable case**: complete all five Scenario 1 stages on an unsaved woodland (e.g. Year 2), open the Starting Menu, click **Replay Scenario 1**, then click **Cancel** on the unsaved-work discard dialog.
- **Observed evidence (Edge)**: `chooseScenarioOne()` deletes all five `progress.lessons[id]` entries, persists to `localStorage`, and calls `startLesson('01-reading-releasing')` *before* `createStarterQuietly` / `createStarterWoodland` asks for discard confirmation. Clicking Cancel preserved the Year-2 woodland (`sessionId` unchanged, `ecologicalYear === 2`) and preserved the permanent builder unlock (`"scenario-1-complete"`), but left `completedLessons === []` and `activeLessonId === "01-reading-releasing"` (with Stage 1 already rendered behind the confirmation dialog).
- *Minimal correction*: When `plan.freshStarter && state.hasUnsavedProgress === true`, defer clearing `progress.lessons` and calling `startLesson(lessonId)` until discard is confirmed (or restore the snapshot if the player cancels).

### N4 · Minor · Clearing a builder number box (`Width`, `Length`, or `Racks`) overwrites the empty box with `"0"`

- **Location**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:766-769, 916-920`.
- **Reachable case**: select all text in the `Width`, `Length`, or `Racks` number box in the Demo 1 Woodland Builder and press Backspace to type a new value.
- **Observed evidence (Edge)**: `d1Number(id)` evaluates `Number(byId(id).value)`. Because `Number("") === 0` and `Number.isFinite(0)` is `true`, `setDemo1Pair(pair, 0)` immediately writes `"0"` back into the cleared input box (`demo1-racks` typed `""` → box value became `"0"`).
- *Minimal correction*: Return `NaN` from `d1Number(id)` when `byId(id).value.trim() === ''`, leaving the empty input untouched so `demo1ValidateForm` displays the plain-words range note while the user types.

## Observed Checks

Toolchain: `.NET SDK 8.0.134`, Linux `Node v22.22.1` (`NODE_OPTIONS=--no-warnings`), `Python 3.14.4`, Windows `Node v26.13.1` (CDP client), Microsoft Edge `158.0.4370.61`.

| Check | Result | Observed |
|---|---|---|
| Release build (`SitkaP1.Ui.csproj -c Release`) | **PASS** | 0 Warning(s), 0 Error(s) |
| Module graph (`build/2d-gate/module-graph.mjs`) | **PASS** | 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `pack-trees.py --check` | **NOT TESTED** | Workshop drive unmounted in this environment |
| Packed asset byte-equality substitute (`geometry.js` + `assets/`) | **PASS (substitute)** | Empty `git diff 17025bd3..aef4fb8c` for `geometry.js` and `assets/`; `geometry.js` SHA-256 `3d792edbaa0cb262fd7ccdb5d194416323fde00c9c08897e29e5e0b3029b4f24`; sorted `assets/` manifest SHA-256 `07f5b9d849d56e200c97f644f5a9aa8cc08f130cd3d277c0eed917313d8a7940` |
| `tests/demo1-builder/demo1-builder.test.mjs` | **PASS** | 28 passed, 0 failed |
| `tests/demo1-builder/demo1-api-contract.mjs` (live Release server) | **PASS** | 47 passed, 0 failed (OS-assigned port `35701`, server stopped cleanly) |
| Mutation probe: Repair 1 `demo1-builder.test.mjs` on Round-1 `3317682f` | **PASS** | Failed as expected: 19 passed, 9 failed (`R3`, `C02`, `R2`, `R5`, `R6` all failed against `3317682f`) |
| Mutation probes: reintroduce `--surround-hedge` in `multi.css` / `style.setProperty('--…')` in `adapter.js` | **PASS** | `C02` failed in both non-mutating temp probes (26/28 and 27/28) |
| Shortcuts, disposition-undo, runtime-guard (`time-safety-shortcuts.test.mjs`) | **PASS** | 40 passed, 0 failed |
| Candidate cycling (`candidate-cycling.test.mjs`) | **PASS** | 73 passed, 0 failed |
| Scenario 1 stages (`tutorial-s1-50yr/stages.test.mjs`) | **PASS** | 20 assertion groups |
| Intro contract (`intro-three-page/check-intro-contract.mjs`) | **PASS** | 142 checks, 0 failed |
| Encyclopedia (`encyclopedia.test.mjs`) | **PASS** | 29 checks, 0 failed |
| Theme (`theme.test.mjs`) | **PASS** | 26 checks |
| Turntable (`crop-turntable/turntable.test.mjs`) | **PASS** | 47 checks |
| Realistic trees (`test-realistic-trees.mjs`) | **PASS** | 25 assertions |
| Sitka Pass 5 (`test-sitka-pass5.mjs`) | **PASS** | 38 assertions |
| 2.5D slice runner (`SKIP_DRIVE=1 run-view25d-slice-linux.sh`) | **PASS** | OVERALL: PASS (27 passed, 0 failed; U01–U27) |
| Woodland picker (`scenario2-picker.test.mjs`) | **FAIL (pre-existing)** | 12/13 (A5 refusal format mismatch, previously confirmed identical on untouched base `17025bd3`) |
| Extra regression runs (`compact-frame`, `chapter2`, `chapter3`, `playtest-fixes`) | **PASS** | `compact-frame` 251 passed / 1 skipped; `chapter2` 52 assertions; `chapter3` 19 groups; `playtest-fixes` PASS |
| Narrow racks + 4 named footprints live API & `surround.js` overlap check | **PASS** | `30×30/8`, `30×60/8`, `30×120/8` (3.5 m gw) and `40×40/2`, `60×80/3`, `80×80/5`, `100×120/8` (4 m gw): all 7 have `avail=true`, `overlapTrees=0`, `overlapPlants=0` |
| Edge layout (`1280 × 720` & `1920 × 1080`, all 4 themes) | **PASS** | 8/8 clean: zero page scroll, zero dialog/column overflow, Create button inside dialog |
| Edge CSSOM bridge check | **PASS** | `document.documentElement.style.length === 0` (no inline root variables) |
| Edge theme legibility (plan hedge, path, Map Key Habitat ring) | **FAIL** | Entrance path in default `mist-ink` is `1.00:1` contrast (`rgb(201, 214, 201)` on `rgb(197, 214, 217)` — invisible). Hedge and Map Key ring legible across all 4 themes (N2) |
| Edge stale-preview same-tick disable & out-of-order HTTP race | **PASS** | Same-tick disable verified; CDP `Fetch` race confirmed older `60×80` reply cannot beat newer `120×120` over-cap reply |
| Edge out-of-range validation & empty-input check | **PARTIAL** | `9`/`1` racks, `20` width, `150` length show plain-words notes with no `"lane"` wording (PASS); clearing box `""` overwrites box with `"0"` (Minor N4) |
| Edge lens bar, Map Key & overlay persistence | **PASS** | Lenses `["woodland", "regeneration"]` only; Retained Habitat Tree ring present; Undergrowth overlay survived Woodland ↔ Regeneration switches |
| Edge Demo 1 money/quote scope sweep | **FAIL** | Empty Work Plan & History Overview clean, but approved Work Plan (`quote frozen`), Work Plan `?` (`Mark → Quote → …`), History Year 0 (`Timber and cash: Not recorded (Money Off)` / `Financial records`), Encyclopedia (`Work Plans (Mark → Quote → …)` / `€2,500`), and `?` shortcuts (`Money reset`) still leak money/quote copy (Major N1) |
| Edge unsaved-work 3 choices & `1280 × 720` layout | **PASS** | Initial focus on `demo1-keep`, zero overflow (`686 × 686`), Keep Working kept session, Save Then Create saved `before-builder-20261210-222906` + created new session, Replace Without Saving replaced session |
| Edge unlock flag `true` / `false`, adaptive menu, Finish Scenario 1, Replay & Finding 7 | **PASS (with Minor N3)** | Flag `true` unlocked fresh profile; flag `false` locked fresh profile, showed `Continue Scenario 1 (Stage 3 of 5)`, real Finish Scenario 1 wrote `"scenario-1-complete"`, persisted across reload, Replay confirm created fresh Year-0 starter on Stage 1 keeping unlock, and Finding 7 hid `#woodland-intro`/`#woodland-choices` in Demo 1 while keeping them visible in `scenario-2`. Cancelling Replay's guard prematurely cleared stage records (N3). |
| Edge real CDP keyboard shortcuts (`Shift+1`, `Shift+2`, `R`, `?`, `Esc`) | **PASS** | `Shift+2` → Regeneration, `Shift+1` → Woodland, `R` toggled Work Plan ↔ Tree, `?` opened Shortcuts, `Esc` closed Shortcuts |
| `git diff --check` | **PASS** | Exit 0 (no whitespace errors) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 before & after | **PASS** | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged before and after all runs |
| Review-owned servers / browsers & protected ports | **PASS** | All scratch WSL servers and temporary Edge profiles stopped/cleaned (`NO_STRAY_WSL_SERVERS`, 0 review Edge processes); ports `:33767`, `:43649`, `:46593` never touched |

Explicitly **SKIPPED** per task brief: legacy CDP drivers REV-B3/REV-B4, `selftest.sh`, full `2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`, and Unity. **NOT TESTED**: full unseeded 5-stage Scenario 1 playthrough, full four-lens Scenario 2+ browser flow with Money On, close-up 2.5D entrance screenshot per size, and dashboard synchronization.

## Fence Audit

- `git diff --name-status 17025bd3cf5bebcba1926284553d74c98d58a9aa..aef4fb8cf8bb76258c4630d750daa202a4dc425f`: **32 changed paths** (31 across code commits `d5b561b9` + `49146d1e`, plus `BUILD-HANDOFF.md`):
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs` (A), `MultiApi.Woodland.cs` (M)
  - 20 files under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (none in `geometry.js` or `assets/`)
  - 8 files under `Tools/MultiRackSitkaP1Lab/tests/**`
  - `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` (M)
  - `Docs/Handoffs/MultiRack-Simulation-20261210/demo1-builder-unified-woodland/BUILD-HANDOFF.md` (A)
- **0 paths outside the allowed fence.** Zero changes in `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, or frozen baselines.
- Confirmed remotes before and after review: `origin/integration/2d-sim` = `17025bd3cf5bebcba1926284553d74c98d58a9aa`, `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, `origin/feat/multi-2d-demo1-builder-unified-woodland-v1` = `aef4fb8cf8bb76258c4630d750daa202a4dc425f`.
