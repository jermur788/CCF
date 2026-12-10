# BUILD HANDOFF: Demo 1 Woodland Builder, Multi-Size Surround Anchors and Unified Woodland View

**Packet:** `multi-2d-demo1-builder-unified-woodland-v1` (builder, sole writer)
**Branch:** `feat/multi-2d-demo1-builder-unified-woodland-v1` (pushed; **not merged**)
**Base:** `17025bd3cf5bebcba1926284553d74c98d58a9aa`. This equals `origin/integration/2d-sim` at start. Its ancestry includes `ab6669e8` (Shortcuts combine) and `17025bd3` (Sitka Pass 5 combine).
**Code commit:** `d5b561b99e875afb06d110a87c826c555e74241a`. Every SHA in this file refers to that code commit. This handoff is committed on top of it in a separate docs-only commit. The final pushed feature HEAD is that handoff commit, and the coordinator reply gives its SHA.
**Protected:** `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched. `origin/integration/2d-sim` is untouched. Nothing was merged.

## 1. What was built

### A. Demo 1 Woodland Builder

The builder replaces New Woodland in Demo 1 and opens from the Starting Menu card.

- **Presets.** Three rectangular presets come from `api/multi/woodland/options` → `demo1`:
  - **3-Rack Mixed Showcase**: 60 × 80 m (0.48 ha), 3 racks, 60/20/20, mature edge on. This is the default.
  - **5-Rack Sitka Plantation**: 80 × 80 m, 5 racks, 100 % Sitka spruce, mature edge on.
  - **2-Rack Practice Wood**: 40 × 40 m, 2 racks, 100 % Sitka spruce, mature edge off.
- **Controls.** Width and length (30–120 m) and 2–8 equal racks, each with a slider plus a number box. Core's preview supplies the area and the living-tree count. Starting Age is a read-only `Age 25` chip.
- **Species mix.** Three auto-balancing sliders for Sitka spruce, Sessile oak and European beech always total 100 %.
- **Other inputs.** A mature-edge toggle, a seed box and a Randomise button.
- **Live plan.** A bird's-eye SVG plan shows numbered racks, the hedgerow along Core's setback outline with a gap at Core's gateway, the aligned entrance path, dimensions and a summary line.
- **Tree-count limits.** From 2,500 trees a calm note appears (gold plus notice tokens). Above Core's 3,000-tree cap, Create Woodland is disabled with an alert-token message.
- **Unsaved work.** Unsaved progress shows an inline **Save, Then Create / Replace Without Saving / Keep Working** choice, with focus starting on Keep Working.
  - Save, Then Create saves to a new `before-builder-YYYYMMDD-HHMMSS` slot.
- **Pure forestry.** The server refuses Money, site moisture, jays, storms and deadwood for `choice: 'demo1'` (`Demo1BuilderScope`).
- **Unlock.**
  - The permanent post-Scenario-1 unlock is stored in browser storage under key `ccf.multi.demo1.builder-unlock.v1`. The runner writes it once the last Scenario 1 stage is complete.
  - When locked, the menu card shows a lock overlay and the builder shows a lock card.
  - The Scenario 1 button adapts between **Start Guided Tutorial**, **Continue Scenario 1 (Stage n of 5)** and **Replay Scenario 1**. Replay clears only the five stage records; the unlock stays.

**`DEMO1_BUILDER_TESTING_UNLOCK`:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`, **line 7**: `export const DEMO1_BUILDER_TESTING_UNLOCK = true;`. Flip it to `false` to restore the locked-until-Scenario-1 rule. Tests cover both values (U01–U03).

### B. Multi-size rectangular hedgerow / gateway / path alignment

- **API.** `MultiApi.Demo1Builder.cs` projects Core's `RectangularSurroundAnchors` read-only: outer boundary, hedgerow setback outline, gateway (rack, centre, width, depth, direction, normal) and rack-end points. They appear in:
  - every Demo 1 recipe DTO as `recipe.surroundAnchors`, in `api/multi/view`, `woodland/new` and `options.current`;
  - the Demo 1 preview.

  No Core files were edited.
- **Surround.** `surround.js` `surroundOptionsFromAnchors` drives the 2.5D surround from the anchors:
  - The footprint is Core's outer boundary when all racks are displayed; otherwise it is the displayed racks.
  - The perimeter hedge line sits at Core's setback + 0.8 m (2.8 m at the default 2 m).
  - The gateway clear width is Core's width + 1 m, and the gravel path is exactly Core's gateway width.
  - The gateway is centred on Core's gateway rack end.
- **Other woodlands.** Woodlands without anchors (Scenario 1 starter, MA-1, other presets) keep the previous derivation unchanged.
- **Checks.** Contract tests ran on 40×40/2, 60×80/3, 80×80/5 and 100×120/8 with zero tree/gateway overlap, using both synthetic anchors and the real engine output.

### C. Unified Woodland View (Option 1) and Demo 1 scope

- **Lenses.**
  - The `Trees` lens is retired, so `LENS_IDS` is now woodland, regeneration, harvesting, habitat.
  - One Woodland lens holds tree selection, Crop/Habitat marking, rival ticks 1–5 and the G candidate rings.
  - Ground overlays the player switched on stay on across lens switches. A lens default applies only when no overlay is on.
- **Map Key.**
  - New **Retained Habitat Tree** green-ring entry, always shown.
  - Selected, Competitors, Prune and Crop/Habitat candidate chips join only while they are on the map.
  - The header reads "Symbols on the map now".
- **Tutorial and copy.**
  - Scenario 1 Stage 1's "switch to Trees" step now points at the Tree tab, with no lens switch.
  - The Stage 3 "Trees lens" copy is removed, and lesson lens limits no longer mention trees.
  - The controls lesson, `?` card, encyclopedia and Shift-key copy are aligned. The `trees-lens` topic id is kept as "Reading a Tree", so links still work.
  - More → Trees is now **Tree list**.
- **Lens shortcuts.** Shift+n follows the lens bar as shown: Demo 1 is Shift+1 Woodland and Shift+2 Regeneration. Plain 1–5 still only tick rivals.
- **Demo 1 scope** (`store.js SCENARIO_SCOPES` / `ACTIVE_SCENARIO_SCOPE = 'demo1'`):
  - The lens bar is Woodland and Regeneration, which Scenario 1 stage limits narrow further.
  - Later-scenario controls are tagged `data-scope-hide="demo1"` and hidden by one CSS rule. These are Money, the economy strip, the Inspect-real-woodland links, the custom-builder fieldset (irregular shapes, deer, soil painting, six species), site moisture, the natural-process options and the Scots pine, birch and alder planting options.
  - Lens extension readings return nothing in Demo 1.
  - Engine code is not deleted. Setting the scope to `'scenario-2'` restores the four-lens bar.

### D. Roadmap

`Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` was edited in place (118 → 124 lines, nothing truncated):

- The header now reads v1.53 (Updated 2026-12-10).
- The Demo 1 row is marked built, pending review, and records the 3-Rack Mixed Showcase (60/20/20) and `DEMO1_BUILDER_TESTING_UNLOCK`.
- A new Unified Woodland View (Option 1) row was added.
- New "Done — Combined" rows cover Flat 2D Retirement (`72b9a12d`), Multi-Size Rectangular Anchors + Repair (`ba902295` / `74e90a7b`), Time-Advance Safety & Locked Shortcuts (`ab6669e8`) and Sitka Spruce Pass 5 Wiring (`17025bd3`).
- A v1.53 Change Log row was added.
- The pre-existing Owner line in the header was left exactly as it was.

## 2. Owner colour rule (theme tokens only)

Every new surface (builder card, preset cards, SVG plan, lock overlay, unsaved-work box, Map Key rings) is styled through CSS classes in `multi.css`. There are no style attributes, which the CSP refuses, and no new palette.

**Tokens used:** `--page --panel --panel-2 --panel-3 --edge --line --text --muted --gold --crop --notice-bg --notice-line --notice-text --alert-bg --alert-line --danger-edge --interior --map-legend-exterior --map-area-outline --map-rack-outline --map-rack-outline-opacity --map-rack-outline-active --map-grid-label --map-label-halo --rack-pill-bg --rack-pill-text --s2-butter --s2-cream --s2-panel-r --s2-shadow --font-display --font-body`.

**Mirrored stand-view colours.** The hedge, gravel and ring colours have no CSS token. `adapter.js applyStandPaletteTokens()` mirrors the 2.5D view's own constants once into `--stand-habitat-ring` (`MG_COLOURS.habitatGreen`), `--stand-crop-ring` (`MG_COLOURS.cropGold`), `--surround-hedge` (`SURROUND_PALETTE.hedgeTop`) and `--surround-gravel` (`SURROUND_ENTRANCE.gravelPlainColour`). It does this through the CSSOM, which the CSP allows. Every use has a theme-token fallback.

**Status accents.** The 2,500–3,000 note uses gold plus the notice tokens. The over-cap state uses the alert and danger tokens. The token definitions at the top of `multi.css` are untouched.

**No-literal-colour scan (`demo1-builder.test.mjs` C01/C02): PASS.**

- C01 found 0 hex, rgb(), rgba(), hsl(), hwb(), lab(), lch() or oklch() literals across:
  - the new CSS;
  - the builder dialog markup and the Woodland Builder card markup;
  - the builder JS section;
  - the new Map Key entries.
- Every colour property in the new CSS is `var(--…)`, color-mix of tokens, `none` or `transparent`.
- C02: every token the new CSS reads is defined in the `:root` baseline (themes only override), or is one of the four mirrored stand tokens.

**Four themes (runtime, Edge headless): PASS.** The builder was checked under `mist-ink` (default), `ink`, `dark-graphite` and `spruce-forest`, at 1280×720 and 1920×1080. In each case:

- the dialog background equals the computed `--panel`;
- the plan hedge, floor, label and path paint resolve to non-default colours;
- the title is in Newsreader;
- there is no overflow.

## 3. Verification actually run

Toolchain:

| Tool | Version / path |
|---|---|
| Linux node | `/home/jer/.local/node/bin/node`, **v22.22.1** (`NODE_OPTIONS=--no-warnings`) |
| dotnet | `/home/jer/.dotnet/dotnet`, SDK 8.0.134 (`global.json` pins 8.0.133 with rollForward latestPatch) |
| python3 | 3.14.4 |

Runs used WSL Ubuntu against this worktree through `/mnt/c/...`.

**`.p0ref` SHA-256:** before `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, after the same value. The fresh worktree had no `.p0ref`, which is git-ignored. It was copied unchanged from the main checkout's `.p0ref/` and its hash matched before any build.

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS: 41 modules** (base 41), acyclic, all reachable, 1 module script tag |
| 3 | `pack-trees.py --workshop <root> --check` | **NOT RUN.** See note 3 below. |
| 3b | Substitute: `geometry.js` SHA-256 vs base | base `3d792edb…4f24` = feature `3d792edb…4f24`. `git diff 17025bd3 -- geometry.js assets/` is empty, so all packed blocks are byte-identical. |
| 4 | `tests/demo1-builder/demo1-builder.test.mjs` (new) | **22 passed, 0 failed.** Groups B01–B06, U01–U04, S01–S04, D01–D02, W01–W04, C01–C02. |
| 4b | `tests/demo1-builder/demo1-api-contract.mjs` (new, live server) | **45 passed, 0 failed.** See note 4b below. |
| 5 | `time-safety-shortcuts.test.mjs` (shortcut, disposition-undo and runtime-guard suites) | **40 passed, 0 failed** (5 cases updated for the new lens bar) |
| 5 | `candidate-cycling.test.mjs` | **73 passed, 0 failed** |
| 5 | `tutorial-s1-50yr/stages.test.mjs` | **PASS, 20 assertion groups** (lens arrays updated) |
| 5 | `intro-three-page/check-intro-contract.mjs` | **142 checks, 0 failed** |
| 5 | `encyclopedia.test.mjs` | **29 checks, 0 failed** (Trees Lens page check updated) |
| 5 | `theme.test.mjs` | **PASS, 26 checks** |
| 5 | `crop-turntable/turntable.test.mjs` | **47 checks PASS** |
| 5 | `test-realistic-trees.mjs` / `test-sitka-pass5.mjs` | **25 / 38 assertions PASS** |
| 5 | `SKIP_DRIVE=1 run-view25d-slice-linux.sh` | **OVERALL: PASS (27 passed, 0 failed)**, U01–U27, including surround layout 150, isolation 41, hedge entrance 26 and hedgerow foundation 205 |
| 5 | also run: `compact-frame`, `chapter3`, `chapter2`, `playtest fixes` | all PASS (chapter2 52 assertions; chapter3 19 groups) |
| 5 | `woodland-picker/scenario2-picker.test.mjs` | **12/13: A5 FAILS. Pre-existing:** the identical A5 failure occurs on the untouched base `17025bd3`. Not in the packet's required list; not changed here. |
| 6 | `git diff --check` / `--cached --check` | **clean** |
| 6 | File-fence audit `git diff --name-only 17025bd3..HEAD` | **29 paths, 0 outside the allowed set.** No Core, wwwroot, Assets, Packages, ProjectSettings, Docs/Project, `.p0ref` or `geometry.js` change. |
| 6 | Stray processes | None of mine. Servers and Edge I started were killed. One pre-existing `sitkap1-ui.dll` (PID 902563, started 15:18 from the main checkout `/home/jer/Development/CCF-HP`) belongs to another session and was left alone. Protected ports 33767, 43649 and 46593 were never used (mine were OS-assigned: 38611, 33119, 39255, 43911). |

Notes on the table:

- **Note 3 (pack-trees not run).** The tree-workshop root (`/media/jer/Videos/ZX20-Backup-20261207/...`) is not mounted in this environment, and no copy exists on C:, D: or in WSL. The script fails with "no location holds the pinned bytes of exports/asset-manifest.json". Row 3b is the substitute check.
- **Note 4b (live contract).** It starts the built Release UI on an OS-assigned 127.0.0.1 port with a scratch fixture and stops it at the end. It checks:
  - the options and presets, and Preview of all 3 presets;
  - real engine anchors for 40×40/2, 60×80/3, 80×80/5 and 100×120/8, which share the rack-polygon frame;
  - the real anchors driving `surround.js` with zero tree/gateway overlap at every size;
  - over-cap 120×120 (3,024 trees) and near-cap 120×100 (2,520 trees);
  - 30 m / 8 racks (Core refuses the 4 m gateway, so the note is shown);
  - a Money refusal, then Create of Preset 1 (3 racks, Money off, anchors in the recipe and the view);
  - that MA-1 carries no anchors.

**Observable-behaviour check (Edge headless via CDP, driven from Windows node v26.13.1 against the WSL server).** Screenshots are outside the repo, in `C:\Users\hp\AppData\Local\Temp\ccf-demo1\shots\`.

- **Builder layout: 60/60 PASS** at 1280×720 and 1920×1080, in default, all four themes and with the unsaved-work choice shown:
  - dialog `scrollHeight == clientHeight` and `scrollWidth == clientWidth`, with both columns not overflowing;
  - the card fits inside the viewport, there is no page scroll, and every control including Create is visible;
  - the plan is 320–513 px tall;
  - Preset 1 is selected with mix 60/20/20, `Age 25`, 3 numbered racks, hedgerow and entrance path, and the summary reads `60 × 80 m · 0.48 ha · 3 racks · 1,008 trees · Age 25`.
- **Visual pass: 8/8 PASS.**
  - The Starting Menu shows the Woodland Builder card unlocked (testing flag true), and the real-world survey link is hidden.
  - Create Preset 1 → the 2.5D woodland with its countryside surround.
  - The lens bar is exactly Woodland and Regeneration.
  - The Map Key chips are sitka, oak, beech, crop, habitat-tree, pending, approved, boundary, under the header "Symbols on the map now · Woodland".
  - The lock overlay was also rendered for a visual check by forcing the attribute; it is not driven through the real lock path.

Explicitly **SKIPPED**, as the packet directed: legacy CDP drivers REV-B3/REV-B4, `selftest.sh`, full `2d-gate.sh`, Core.Tests, Phase1Save.Tests and Unity. Unity was not opened.

## 4. Changed files (code commit `d5b561b9`)

- **API:** `src/Ui/MultiApi.Demo1Builder.cs` (new), `src/Ui/MultiApi.Woodland.cs`
- **Builder and menu:** `src/Ui/multi/dialogs/woodland.js`, `multi.html`, `multi.css`, `main.js`, `store.js`, `tutorial/runner.js`, `tutorial/curriculum.js`
- **Surround:** `src/Ui/multi/map/view25d/surround.js`, `map/view25d/adapter.js`, `map/contract.js`
- **Unified view and scope:** `map/map-key.js`, `modes/interactive.js`, `panels/inspector.js`, `encyclopedia/topics.js`, `tutorial/lessons/01-reading-releasing.js`, `02-next-generation.js`, `03-timber-habitat.js`, `controls.js`
- **Tests:** `tests/demo1-builder/demo1-builder.test.mjs` (new), `tests/demo1-builder/demo1-api-contract.mjs` (new); updated for the retired Trees lens and the new copy: `encyclopedia`, `playtest-ch1-ch2-fixes`, `time-safety-shortcuts`, `tutorial-ch3`, `tutorial-planting`, `tutorial-s1-50yr`
- **Docs:** the roadmap above, and this handoff (separate commit)

All `src` and `tests` paths are under `Tools/MultiRackSitkaP1Lab/`.

## 5. Fence notes, residual risks and unverified items

- **No new JS module files.** Each JS module needs its own `<EmbeddedResource>` in `SitkaP1.Ui.csproj`, which is outside the fence, and the module-graph gate forbids new modules. All new browser code therefore lives in existing modules:
  - pure logic in `store.js` and `tutorial/curriculum.js`;
  - builder UI in `dialogs/woodland.js`.

  `MultiRoutes.cs` needed no change.
- **`pack-trees.py --check` was not run** (workshop drive unavailable). Byte-identity of `geometry.js` and `assets/` against the base was verified instead.
- **Scenario 1 starter keeps the old entrance derivation.** Its recipe is not a Demo 1 rectangular recipe (`RectangularBoundaryCellOwnership` false). Its unplanted corridor straddles the shared boundary at x = 20 m, while Core's anchors would put the gateway on rack 1's centre (x = 10 m). Anchors apply only to Demo 1 woodlands.
- **Narrow racks get no gateway.** When racks are narrower than Core's default 4 m gateway (for example 30 m / 8 racks), Core refuses the anchors. The builder says so in a note and the surround falls back to the derived layout. Create is still allowed.
- **Partial display.** When only some racks of a large woodland are displayed (for example 3 of 8), the surround hedge wraps the displayed racks, as before. The anchors still place the gateway when its rack is displayed.
- **Unlock path.**
  - The permanent unlock is stored when the runner sees Stage 5 complete. Tests cover this with static and pure checks (U03).
  - A full real playthrough of all five Scenario 1 stages to completion was **not** performed.
  - The flag-false lock state in the live page was shown only by forcing attributes, not through the real lock path.
- **Visual coverage.** The 2.5D surround for the Demo 1 woodland was captured once at the default camera. The gateway and hedge positions are verified numerically, not by close-up visual inspection at all four sizes.
- **Shift+number change.** Shift+number now follows the visible lens bar, so in Demo 1 Shift+2 is Regeneration (previously Trees). Scenario 2+ keeps 1–4 in the order Woodland, Regeneration, Harvesting, Habitat.
- **Owner review needed.** Not yet independently reviewed or owner-playtested.

---

## Repair 1 (independent review NEEDS CHANGES on `3317682f`)

**Review:** `INDEPENDENT-REVIEW.md` on `origin/review/multi-2d-demo1-builder-unified-woodland-v1` (`967e2e39`). It was read only; the review branch was not checked out, edited or pushed.
**Repair code commit:** `49146d1e403413844208bf8a8e6a2bd8b1beaac7`. It sits on top of `3317682f`, with no rewrite and no force-push. This section is committed on top of it in a docs-only commit. The final pushed HEAD is that docs commit, and the coordinator reply gives its SHA.
**Base unchanged:** `17025bd3`. `origin/integration/2d-sim` = `17025bd3`, `origin/main` = `bdeb6a32`, both untouched.

### Findings addressed

1. **Replay reopened Stage 5 in the advanced woodland (Major). Fixed.**
   - The new pure helper `tutorial/curriculum.js scenarioOnePlan()` resolves Replay to Stage 1 *before* the five stage records are cleared.
   - `tutorial/runner.js chooseScenarioOne()` uses that plan. It passes the starter with `freshReplay: true`, so `createStarterQuietly` skips the same-recipe early return for Replay only. The flag is never posted; only the listed recipe fields are sent.
   - The existing unsaved-work guard still applies: `state.hasUnsavedProgress` → `createStarterWoodland` → discard confirmation.
   - `checks.js` is unchanged.
   - In Demo 1, that starter dialog now hides the older choice list (`#woodland-choices`, `#woodland-intro`). It showed irregular shapes, moisture painting, deer and six species while the guard was open.
2. **Demo 1 showed a live monetary quote (Major). Fixed, config-driven.**
   - `store.js` now has `SCENARIO_SCOPES.*.money`, `scopeShowsMoney()` and `workPlanCopy()`.
   - In Demo 1:
     - the Work Plan stages read **Mark → Review → Approve → Execute** and the heading reads **Impact on the stand**;
     - the metrics are Fell count and basal area only, with no "Contractor cost / income / cash / Not quoted" rows;
     - **Prune All Eligible Crop Trees** shows only the eligible count, with no contractor cost, rate or landowner time;
     - History drops the "Timber and money / €0" card;
     - the Scenario 1 and controls copy no longer mention quotes ("Review the plan, then approve.").
   - Scenario 2+ keeps today's wording through the same config. No engine code was deleted.
   - Grep sweep: the only other € text is in the tree-card timber rows for Scots pine and native broadleaves, and in the native-species planting note. Demo 1 never shows either (species scoped out).
3. **Create stayed enabled against a stale preview (Major). Fixed.**
   - Pure tracker in `store.js`: `demo1PreviewTracker`, `demo1MarkChanged`, `demo1AcceptPreview`, `demo1SubmittableRequest`.
   - Any input bumps the sequence and drops the preview *at change time*. Create disables, the figures blank, the summary reads "Updating the preview…" and the plan greys.
   - Only the reply matching the latest sequence is accepted.
   - Create posts exactly the request that preview answered, or nothing if the form no longer matches.
   - Test R3 fails against the old behaviour: the helpers did not exist, and it checks the change-time ordering and the absence of `++demo1.seq`.
4. **Four new CSS values bypassed the theme tokens (Major). Fixed.**
   - The CSSOM bridge is removed: `applyStandPaletteTokens` and `STAND_PALETTE_TOKENS` are gone, along with the `MG_COLOURS` and `SURROUND_ENTRANCE` imports and the call in `main.js`.
   - The plan hedge is `--panel-3` on a `--map-area-outline` edge, and the entrance path is `--muted`.
   - The Map Key Habitat Tree ring is `--panel-3` on a `--muted` edge; the Crop candidate ring stays `--crop`.
   - The colour test no longer has an allowlist. Every `var()` must be defined in the `multi.css` `:root` baseline. C02 fails if `--stand-*`, `--surround-*` or any `style.setProperty('--…')` bridge reappears, and R4 self-tests that guard.
5. **30 m width / 8 racks lost the hedge (Minor). Fixed inside the fence.**
   - `MultiApi.Demo1Builder.cs` offers Core the gateway widths 4.0, 3.5, 3.0, 2.5 and 2.0 m. It retries only on `RectangularSurroundGatewayWidthOutOfRange`, and Core validates every value.
   - 30 × 60 / 8 now gets Core anchors with a narrower gateway, and a note explains it. The 2.5D surround uses that gateway, with no legacy fallback.
   - If Core refused every width, the plan would still draw the hedge round the plot, without a gateway.
6. **Engine "laneCount" text shown (Minor). Fixed.**
   - `demo1ValidateForm` checks typed values against Core's option bounds before any request ("Racks must be between 2 and 8.").
   - `demo1RefusalText` maps Core refusal codes to player copy and turns any remaining "lane" wording into "racks".

### Files changed in Repair 1 (all under `Tools/MultiRackSitkaP1Lab/`)

- `src/Ui/MultiApi.Demo1Builder.cs`
- `src/Ui/multi/`: `store.js`, `dialogs/woodland.js`, `panels/work-plan.js`, `panels/time-history.js`, `tutorial/runner.js`, `tutorial/curriculum.js`, `tutorial/lessons/01-reading-releasing.js`, `tutorial/lessons/controls.js`, `map/map-key.js`, `map/view25d/adapter.js`, `main.js`, `multi.css`, `multi.html`
- `tests/demo1-builder/demo1-builder.test.mjs`, `tests/demo1-builder/demo1-api-contract.mjs`

### Verification after Repair 1 (observed)

Toolchain:

| Tool | Version / path |
|---|---|
| Linux node | `/home/jer/.local/node/bin/node`, v22.22.1 (`NODE_OPTIONS=--no-warnings`) |
| dotnet | `/home/jer/.dotnet/dotnet`, 8.0.134 |
| Edge re-check | headless Edge over CDP, driven by Windows node v26.13.1 |

My servers used OS-assigned ports (for example 40005 and 44049). Ports 33767, 43649 and 46593 were never touched.

| Check | Result |
|---|---|
| Release build | **0 Warning(s), 0 Error(s)** |
| `module-graph.mjs` | **PASS, 41 modules**, acyclic, 1 module script tag |
| `demo1-builder.test.mjs` | **28 passed, 0 failed** (22 before; R1–R6 added, and C01/C02/W02/U03/S04/D02 updated) |
| `demo1-api-contract.mjs` (live Release server) | **47 passed, 0 failed** (45 before; adds 30 m / 8 Core gateway plus surround, and the 9-racks refusal code) |
| Shortcuts / disposition-undo / runtime-guard | **40/40** |
| Candidate cycling | **73** |
| Scenario 1 stages | **20 groups** |
| Intro contract | **142/142** |
| Encyclopedia | **29** |
| Theme | **26** |
| Turntable | **47** |
| Realistic trees / Sitka Pass 5 | **25 / 38** |
| Slice runner (`SKIP_DRIVE=1`) | **OVERALL PASS 27/27** |
| Woodland picker | 12/13, A5 only, **pre-existing** (identical on base `17025bd3`) |
| `geometry.js` + `assets/` | byte-identical to base (SHA-256 `3d792edb…4f24` both, empty diff) |
| `pack-trees.py --check` | **NOT RUN** (workshop drive still unavailable) |
| `git diff --check` / `--cached --check` | clean |
| `.p0ref` SHA-256 | `9a99f781…34b3` before and after |
| Fence audit `17025bd3..HEAD` | 32 paths, **0 outside the allowed set** |
| Stray processes | none of mine (Edge profiles closed, servers stopped) |

**Edge re-check of findings 1–4 and 6 (`repair-check`, 24/24 PASS, 1280×720):**

- **F4.** No colour variables are injected on `<html>`. In mist-ink, ink, dark-graphite and spruce-forest, the computed hedge stroke equals `--panel-3`, its edge equals `--map-area-outline` and the path fill equals `--muted`.
- **F3.** In the same tick as typing 120 × 120, Create is disabled, the figures are cleared and the plan is greyed. After Core replies (3,024 trees) Create stays disabled with the alert note. Changing straight back also disables at once, and Create re-enables only when the matching 60 × 80 reply (1,008 trees) arrives.
- **F6.** Typing 9 racks shows "Racks must be between 2 and 8." with Create disabled.
- **F2.** With a created Preset 1 woodland, Money off and the Work Plan open:
  - the stages read Mark/Review/Approve/Execute and the heading "Impact on the stand";
  - the metrics are Fell count and basal area only;
  - the batch prune reads "0 eligible Crop Trees";
  - the whole visible page text has no €, quote, contractor, rate, cash or income, with History open as well.
- **F1.** The setup was a Scenario 1 starter advanced to Year 2 (unsaved), with seeded completion of all five stages using their real step ids and Stage 5 active.
  - The Starting Menu showed **Replay Scenario 1**, and the unlock was stored.
  - The existing unsaved-work guard asked first. After confirming, there was a new session at **Year 0** on the 40 × 40 / 2-rack starter, the active lesson was **`01-reading-releasing`**, and the unlock survived.

The layout check ran again on the repaired build: **52/52 PASS** (1280×720 and 1920×1080; default, all four themes and the unsaved choice; zero scrolling).

### Still unfixed or untested

- `pack-trees.py --check` is still not run, because the workshop drive is unavailable. Packed-asset byte equality was verified instead.
- The F1 check seeds Scenario 1 completion in browser storage. An unseeded five-stage playthrough was not performed.
- The 2.5D close-up of the narrower gateway (30 m / 8) was checked numerically (surround layout uses Core's gateway), not by screenshot.
- The full four-lens Scenario 2+ browser flow (where money returns) was not exercised; it is covered by config unit tests only.

---

## Repair 2 (independent re-review NEEDS CHANGES on `aef4fb8c`)

**Re-review:** `INDEPENDENT-REVIEW-R2.md` on `origin/review/multi-2d-demo1-builder-unified-woodland-v1` (`66f7436e`). It was read only; the review branch was not checked out, edited or pushed.
**Repair 2 code commit:** `30cb4c9f58d1409c5047a28c1c6796b17a80f7b5`, on top of `aef4fb8c`, with no rewrite and no force-push. This section, the Edge harness and its two logs are committed on top of it in one docs commit. The final pushed HEAD is that docs commit, and the coordinator reply gives its SHA.
**Base unchanged:** `17025bd3`. `origin/integration/2d-sim` = `17025bd3`, `origin/main` = `bdeb6a32`.

### Findings addressed

**N1 (Major): money, quote and € wording in Demo 1. Fixed by a systematic sweep, gated on the existing scope config.**

- **Sweep terms**, case-insensitive: `quote`, `quoted`, `€`, `EUR`, `euro`/`euros` (word only, so "European beech" is not a hit), `cost`/`costs`, `cash`, `money`, `price`/`prices`, `fee`/`fees`, `contractor`, `budget`, `income`, `revenue`, `per hour`, `/h`.
- **Sources swept:** every player-facing string in `src/Ui/multi/**`: `multi.html`, every JS module (status and error messages, help and popover text), the tutorial lessons, the curriculum chrome and the encyclopedia topics. Economy-only paths that Demo 1 cannot reach with Money off (economy panels, quotes, settlement, executor and disposition pickers, the Money toggle dialog) were confirmed gated by `isEconomyEnabled()` or `scopeShowsMoney()`, and their elements are also tagged `data-scope-hide="demo1"`. The Scots pine and native-broadleaf € rows cannot be reached, because those species are scoped out of Demo 1.

Gated or reworded for Demo 1. Scenario 2+ wording is unchanged, and no content is deleted.

| Surface | Change |
|---|---|
| Work Plan approved line (`work-plan.js`) | " · quote frozen" only when the scope shows money |
| Work Plan `?` explanation (`store.js` `work-plan-gate`) | Stage names come from `workPlanCopy()`: Demo 1 "Mark → Review → Approve → Execute → Advance Time"; Scenario 2+ text is unchanged |
| History year facts (`time-history.js`) | "Timber and cash / Not recorded (Money Off)" is omitted in Demo 1 |
| History "What History does not record" | The `FinancialLedger` disclosure row is filtered out in Demo 1 |
| History overview footer | The server's deadwood note ("…recorded with Money On.") is omitted in Demo 1 |
| Details legacy readout note | Demo 1: "Light, seed, regeneration and site readings are unavailable in this woodland." |
| `?` shortcuts card (`multi.html`) | ", Money reset" is wrapped in `<span data-scope-hide="demo1">` (the Q03 regex was updated) |
| Encyclopedia (`topics.js` `TOPIC_SCOPES.demo1`, `discovery.js` `setTopicScope`, `panel.js`) | Harvesting and Habitat lens pages are hidden. Work Plans becomes "(Mark → Review → Approve → Execute)": the Quote step reads Review, the felling-choices and €2,500 cost paragraphs are dropped, and the "quote" technical line is reworded. CCF ("each contractor visit has a cost") and Planting ("Each has a cost") are reworded. Related links to hidden pages are filtered, and the topic list reads the scoped titles. Average DBH "foresters usually quote" becomes "use" for every scope. |
| Scenario 1 and curriculum copy | Stage 1 intro, "Money is still off", Stage 3 "real costs" → "real drawbacks", and the Scenario 1 menu note |
| Payload-size alerts (`api.js`, `commands.js`, `fell-draft.js`, `work-plan.js`) | "payload budget" becomes "size limit" in every scope (a non-money term made plain) |

**N2 (Major): the plan entrance path was invisible in mist-ink. Fixed with existing tokens only.**

- Path `--muted` → `--ruler-ink`, and gateway posts `--map-area-outline` → `--map-grid-label`.
- The path swatch gets a `--muted` edge so it shows on the dialog panel.
- The Habitat Tree key reads "Ring round the crown", because `--panel-3` is slate-blue in charcoal.

Live Edge contrast. Computed colours were composited over each element's real background, at 1280×720; 1920×1080 gives identical values.

| Element (kind, threshold) | mist-ink (default) | ink | dark-graphite (charcoal) | spruce-forest |
|---|---|---|---|---|
| plan entrance path (graphic, ≥ 3:1) | 9.43:1 | 13.92:1 | 10.58:1 | 10.58:1 |
| plan gateway posts (graphic, ≥ 3:1) | 9.43:1 | 13.92:1 | 5.07:1 | 5.07:1 |
| plan hedgerow (band or edge) (graphic, ≥ 3:1) | 6.86:1 | 15.33:1 | 5.07:1 | 5.07:1 |
| plan boundary on floor (graphic, ≥ 3:1) | 12.49:1 | 14.34:1 | 5.17:1 | 5.17:1 |
| plan rack centre line (graphic, ≥ 3:1) | 4.88:1 | 5.28:1 | 3.12:1 | 3.12:1 |
| plan entrance rack line (graphic, ≥ 3:1) | 12.49:1 | 14.34:1 | 8.69:1 | 8.69:1 |
| plan rack numbers (on pill halo) (text, ≥ 4.5:1) | 9.67:1 | 12.80:1 | 14.76:1 | 14.76:1 |
| plan dimension labels (on halo) (text, ≥ 4.5:1) | 10.13:1 | 13.92:1 | 5.07:1 | 5.07:1 |
| Map Key Habitat Tree ring (band or edge) (graphic, ≥ 3:1) | 13.95:1 | 13.95:1 | 12.06:1 | 11.89:1 |
| Map Key Crop candidate ring (graphic, ≥ 3:1) | 14.68:1 | 14.68:1 | 14.68:1 | 14.68:1 |
| Map Key Habitat candidate ring (graphic, ≥ 3:1) | 13.95:1 | 13.95:1 | 12.06:1 | 11.89:1 |

The old `--muted` path measured 1.00:1 in mist-ink. Unit test R8 computes the same table from the `multi.css` theme tokens and confirms it would catch that value.

**N3 (Minor): Replay erased the stage records before the guard was answered. Fixed.**

- `chooseScenarioOne()` now only records a pending Replay (`ui.pendingReplay`) and starts the fresh-starter path.
- `completePendingReplay()` runs on every tutorial render. It clears the five records and starts Stage 1 only once the view shows a **new** session that is the starter at **Year 0**, using the pure `curriculum.js scenarioOneReplayReady()`.
- Cancelling the guard keeps the woodland, all five stage records, the active stage and the unlock.

**N4 (Minor): clearing a builder number box wrote "0". Fixed.**

- The pure `store.js demo1ParseEntry('')` returns NaN. Typing in a box moves only its slider and never rewrites the box, so an empty or partial entry stays exactly as typed while Create waits with the "between … and …" hint.
- On `change` (blur or Enter), `demo1NormaliseEntry` puts the value back into Core's bounds, or restores the last good value from the last accepted preview when the box is left empty.

### Files changed in Repair 2 (all under `Tools/MultiRackSitkaP1Lab/`)

- `src/Ui/multi/`: `api.js`, `commands.js`, `dialogs/woodland.js`, `encyclopedia/discovery.js`, `encyclopedia/panel.js`, `encyclopedia/topics.js`, `map/map-key.js`, `multi.css`, `multi.html`, `panels/fell-draft.js`, `panels/time-history.js`, `panels/work-plan.js`, `store.js`, `tutorial/curriculum.js`, `tutorial/lessons/01-reading-releasing.js`, `tutorial/lessons/02-next-generation.js`, `tutorial/runner.js`
- `tests/demo1-builder/demo1-builder.test.mjs` (R7–R10 added; U03 and R1 updated) and `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` (Q03 regex follows the scoped markup)
- This folder: `edge-repair2-check.mjs` (the committed Edge/CDP browser harness), `edge-repair2-check-1280x720.log` and `edge-repair2-check-1920x1080.log`

### Verification after Repair 2 (observed)

Linux node v22.22.1 (`/home/jer/.local/node/bin`), .NET 8.0.134, and a Windows node v26.13.1 Edge/CDP client. Servers used OS-assigned ports only (for example 36141); 33767, 43649 and 46593 were never touched.

| Check | Result |
|---|---|
| Release build | **0 Warning(s), 0 Error(s)** |
| `module-graph.mjs` | **PASS, 41 modules**, acyclic, 1 module script tag |
| `demo1-builder.test.mjs` | **32 passed, 0 failed** (28 before; R7 money sweep, R8 contrast, R9 Replay Cancel, R10 empty box) |
| `demo1-api-contract.mjs` (live Release server) | **47 passed, 0 failed** |
| Shortcuts / disposition-undo / runtime-guard | **40/40** |
| Candidate cycling | **73** |
| Stages | **20 groups** |
| Intro contract | **142** |
| Encyclopedia | **29** |
| Theme | **26** |
| Turntable | **47** |
| Realistic trees / Sitka Pass 5 | **25 / 38** |
| Slice runner (`SKIP_DRIVE=1`) | **27/27** |
| `chapter2` / `chapter3` / `playtest-fixes` | **52 assertions / 19 groups / PASS** |
| `compact-frame` | **251 passed, 1 skipped** |
| Woodland picker | **12/13**, A5 only; the identical failure occurs on base `17025bd3` |
| `geometry.js` + `assets/` | **byte-identical** to base (SHA-256 `3d792edb…4f24`, empty diff) |
| `pack-trees.py --check` | **NOT RUN** (workshop drive unavailable) |
| `git diff --check` / `--cached --check` | clean |
| `.p0ref` SHA-256 | `9a99f781…34b3` before and after |
| Fence audit `17025bd3..HEAD` | **0 paths outside the allowed set** |
| Stray processes | none (my servers stopped, Edge profiles closed) |

**Edge re-check (`edge-repair2-check.mjs`): 87/87 at 1280×720 and 87/87 at 1920×1080** (logs in this folder). Per viewport:

- **N4:**
  - a cleared box stays empty while typing, with Create disabled and the hint shown;
  - a partial "7" is left as typed;
  - on change an empty box returns to 60, and 12 racks settles to 8.
- **N1:** the live DOM sweep finds none of the terms across:
  - the woodland view;
  - the Work Plan with a pending Fell;
  - the approved Work Plan ("Approved · 1 order · approved in Year 0 · …");
  - the Work Plan `?` explanation;
  - Encyclopedia: the Work Plans topic, the all-topics list (no Harvesting or Habitat lens pages), and CCF, Planting, Crown Thinning and Average DBH at the practical and technical depths;
  - the `?` card (no "Money reset");
  - after Execute;
  - the History overview;
  - History Year 0 with every detail opened (no "Timber and cash", no "Financial records");
  - the full Map Key.
- **N2:** the 44 contrast rows above, all at or above threshold.
- **N3:** a Year-2 unsaved starter with all five stages seeded complete.
  - Replay shows the guard. Cancel keeps the session (Year 2), all five records, the active Stage 5 and the unlock.
  - Replay again → Confirm gives a fresh Year-0 starter, and only then is Stage 1 active with the records reset.

**Layout check:** **52/52 PASS** on the repaired build (1280×720 and 1920×1080; default, all four themes and the unsaved choice; zero scrolling).

### Still unfixed or untested

- `pack-trees.py --check` is still not run (workshop drive unavailable); packed-asset byte equality was verified instead.
- The Edge N3 check seeds Scenario 1 completion in browser storage. An unseeded five-stage playthrough was not performed.
- The browser money sweep covers the surfaces listed above. Other screens reachable only in rare error states (for example the HTTP 503 size-limit alert) were reviewed in source only.
- The full four-lens Scenario 2+ flow with Money On is covered by config unit tests (original wording asserted), not by a browser run.
