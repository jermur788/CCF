# BUILD HANDOFF: Woodland Builder SVG Tree-Mix Plan + Settings Investigation

**Packet:** `multi-2d-builder-svg-tree-preview-v1` (implementation worker, sole writer)
**Branch:** `feat/multi-2d-builder-svg-tree-preview-v1` (pushed; **not merged**; no review branch created)
**Base:** `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` = `origin/integration/2d-sim` at start.
**Code commit:** `e35922fe`. This handoff, the browser harness, its log and the Settings investigation follow in one docs-only commit. The coordinator reply gives the final pushed HEAD.
**Protected:** `origin/main` (`bdeb6a32`) and `origin/integration/2d-sim` are untouched. Nothing was merged or force-pushed.

## 1. What changed

### Requirement 1: tree icons in the Demo 1 Woodland Builder plan

**Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` and `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs`.

**Artwork.**
- The plan (`#demo1-plan`) draws `<use href="#ccf-sitka">`, `#ccf-oak` and `#ccf-beech`. The ids come from the existing `store.js SPECIES_SYMBOL`.
- No new artwork. The raster crowns in `map/map-key.js` are not used.
- The symbols (`<svg id="ccf-symbols">`) and the builder's plan SVG are both in `multi.html`, so the local href resolves. The browser check confirms every `<use>` renders a non-empty box.

**Draw order.** Racks and rack lines, then interior icons, then the hedge and gateway posts, then the edge icons, then the rack numbers and dimensions. Numbers and dimensions stay on top, and the hedge never hides an edge tree.

**Live updates.** `renderDemo1Preview()` runs on every input, through `scheduleDemo1Preview()`, before Core replies. It lays the icons out from `demo1.form`, the form on screen now, over the last plan Core accepted.
- Mix sliders, the mature-edge toggle, the seed and Randomise redraw at once, on the greyed "updating" plan.
- Width, length and rack count redraw as soon as Core's matching preview arrives (150 ms debounce plus the round trip). This is because the rack bands themselves are Core's geometry (D-020). A stale reply is never used: the existing sequence tracker drops it.

**Honest labelling.**
- A new key entry under the plan shows the three icons and "Tree mix (illustrative)". Its tooltip reads: "Icons show the species mix in proportion. They are an illustrative layout, not the actual tree positions."
- The plan's `aria-label` keeps its original text and adds a sentence such as: "Tree icons show the species mix in proportion (25 Sitka spruce, 9 Sessile oak, 8 European beech), plus 8 mature oak and beech along the west and east edges. They are an illustrative layout, not the actual tree positions."

**Styling.** Only SVG attributes (`x`, `y`, `width`, `height`, `href`) and the plan-scoped classes `d1-plan-tree` and `is-edge`. No CSS file was edited, and there is no literal colour or `fill`/`stroke` in JS (C01 still passes).

**Exported pure helpers** in `dialogs/woodland.js`, all unit-tested:

| Helper | What it does |
|---|---|
| `demo1ApportionMix(mix, total)` | Largest-remainder split with integer remainders. Ties go to the species listed first in `DEMO1_SPECIES_IDS` (Sitka, oak, beech). |
| `demo1TreeIconFrame(preview, model)` | The plot, font size, rack-number row, hedge offset and rack bands from Core's preview and its plan model. |
| `demo1TreeIconLayout(frame, form)` | `{ icons: [{ speciesId, href, x, y, cx, cy, size, edge }], counts, edgeCounts }` |
| `demo1TreeIconText(trees, labels)` | The aria sentence. |

`DEMO1_ICON_BUDGET = 48` and `DEMO1_EDGE_ICONS_PER_SIDE = 4` are also exported.

**Why the helpers are not in a new `dialogs/` module.** A new browser module must be registered in `src/Ui/MultiRoutes.cs` and `src/Ui/SitkaP1.Ui.csproj`, and the module-graph gate checks both. Those are C# / project files outside the write fence. `dialogs/woodland.js` is inside the fence, so the helpers are exported from it. The tests load it under plain node with its `api` / `commands` / `dom` / `saves` imports stubbed. The module count is unchanged at 41.

### Requirement 2: Settings investigation

`SETTINGS-PAGE-INVESTIGATION.md` (this folder) is read-only and makes no code changes. Its key findings:

- A **Settings & Controls** page already exists in the Starting Menu (`multi.html:1227-1245`). It is reachable in play through ☰ Menu.
- The Stand Inspection spread default in code is **1.65×** (`map/view25d/turntable.js:411`), not 1.6×. Two tests pin it.
- The proposal: a Display group on that page, a 1.2×–2.2× slider, and one versioned localStorage key `ccf.multi.display.v1`.
- Six owner decisions are listed (D1–D6).

## 2. Design choice: counts and positions

- **Engine truth considered first.**
  - Core's Demo 1 preview (`MultiApi.Demo1Builder.cs`, `MultiDemo1PreviewDto`) returns only **woodland-wide** `sitkaTrees`, `oakTrees` and `beechTrees`, plus per-rack `totalStems`.
  - It returns **no tree positions and no per-rack species split.** Its species totals also include the mature-edge trees.
  - The preview is cleared at change time, so those totals cannot follow a slider before Core replies.
  - **So the icons are a representative proportional layout of the form's mix, not engine stem positions.** The caption and aria label say so.
- **Counts.**
  - The interior icon count comes from a grid sized to the plot, at most `DEMO1_ICON_BUDGET` (48). The sweep over 30–120 m × 30–120 m × 2–8 racks used at most 48 and at least 24.
  - `demo1ApportionMix(form.mix, N)` splits the whole plan exactly.
  - Each rack then takes a largest-remainder share of what is **left**, so every rack shows the mix (each species within 1.5 icons of its exact per-rack share) and the plan total is exact.
  - A 0 % species never appears.
- **Positions.**
  - Each half of every rack band (west and east of the rack line, below the rack-number row) gets a grid of cells.
  - Species are shuffled within the rack, and each icon is jittered inside its own cell. Both use a mulberry32 PRNG seeded from the form seed.
  - Icons therefore never overlap one another, never sit on a rack line and never rise into the rack numbers.
  - The same form always gives byte-identical output; there is no `Math.random`.
- **Mature edge.**
  - When the toggle is on, 4 icons sit on the west hedge line and 4 on the east, at Core's north positions `L·(2k+1)/8`.
  - They alternate as in Core's `ForestMakerGenerator.EdgeBroadleaves`: west starts with oak, east with beech.
  - When the toggle is off there are none. The toggle never moves the interior icons.
  - Test T06 pins `EdgeBroadleavesPerOuterEdge = 4` and the alternation to the Core source, so a Core change is noticed.
  - Where an outer rack is so narrow that its number sits beside the hedge (for example 30 m / 8 racks), an edge icon level with it moves just below the number row.
- **No forestry maths.** Nothing grows, dies or yields, and nothing is requested. T06 scans the placement code for forestry terms and requests.

## 3. Gate results (Linux native, from `Tools/MultiRackSitkaP1Lab`, 180 s timeout per command)

Toolchain:
- dotnet 8.0.133 (system `dotnet`; `global.json` pin)
- node v26.15.0
- Chromium 156 (`/usr/bin/chromium`)

The worktree is under the home directory, so `NODE_OPTIONS=--no-warnings` was used for the recorded runs. Without it the same test run exits 0 with 38/38 and prints only two warnings: `MODULE_TYPELESS_PACKAGE_JSON` (a home-level `package.json`) and node 26's `ExperimentalWarning: localStorage is not available`.

| # | Command | Exit | Result |
|---|---|---|---|
| 0 | `build/build-p0-core-ref.sh` (inspected first; builds in a temp dir outside the repo) | 0 | `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, matches |
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 | `0 Warning(s)`, `0 Error(s)` |
| 2 | `node build/2d-gate/module-graph.mjs` | 0 | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `NODE_OPTIONS=--no-warnings node tests/demo1-builder/demo1-builder.test.mjs` | 0 | `demo1-builder: 38 passed, 0 failed` (32 existing + T01–T06) |
| 3b | (extra) `DOTNET=$(which dotnet) node tests/demo1-builder/demo1-api-contract.mjs` (live Release server, OS-assigned port) | 0 | `demo1-api-contract: 47 passed, 0 failed` |
| 4 | `git diff --check` | 0 | clean |
| 4 | `.p0ref` SHA-256 after all gates | — | `9a99f781…34b3`, unchanged |
| 4 | Ports 33767, 43649, 46593 | — | free (`ss -ltn`); never used. My servers used OS-assigned ports (34019, 42113, 44677 and the contract run). |

What the new tests prove:

| Test | Proves |
|---|---|
| T01 | Every icon's href is `#ccf-sitka` / `#ccf-oak` / `#ccf-beech` for its species. Those symbols and `#demo1-plan` are in the same `multi.html`. Rendering is `<use>` through `SPECIES_SYMBOL`, with no raster or map-key use. |
| T02 | Exact apportionment, including known values: 60/20/20 of 10 = 6/2/2; of 48 = 29/10/9 (oak wins the tie); 33/33/34 of 10 = 3/3/4; 50/50/0 of 5 = 3/2/0; 100/0/0. Then 9 mixes (including 60/20/20 and 100/0/0) × 4 sizes, whole-plan and per rack. |
| T03 | The output changes with the mix, rack count, width and length. The edge toggle adds 8 icons and leaves the interior identical. Seed changes positions but not counts. Source wiring is checked: the live form is used and redrawn at change time. |
| T04 | Identical output for identical input; no `Math.random`, `Date.now` or `performance.now`. |
| T05 | A sweep of 7 × 7 sizes × 7 rack counts: within budget, every rack populated, no overlaps (edge icons included), clear of rack lines and rack numbers, inside the plot. |
| T06 | No forestry terms or requests in the placement code. The edge rule is pinned to the Core source. Empty and over-cap plans draw no interior icons. Honest wording. Draw order. |

### Mutants (each applied to `woodland.js`, the test run, then the file restored; SHA-256 checked afterwards)

| Mutant | Change | Result |
|---|---|---|
| M1 | Apportionment never hands out the leftover icons | **killed** (T01, T02 fail; 36/2) |
| M2 | Tie-break reversed (last species wins) | **killed** (T02; 37/1) |
| M3 | Per-rack share ignores the mix | **killed** (T02; 37/1) |
| M4 | Mature-edge toggle ignored (always on) | **killed** (T02, T03, T06; 35/3) |
| M5 | Seed ignored | **killed** (T03; 37/1) |
| M6 | Edge-icon move below narrow rack numbers removed | **killed** (T05; 37/1) |

## 4. Overflow and real-browser check: PASS, 56/56

`plan-icons-browser-check.mjs` (this folder) is the headless Chromium CDP harness. It starts the built Release server itself on an OS-assigned port with a scratch fixture and XDG dir, and closes both at the end. The log is `plan-icons-browser-check.log` (capability path redacted).
- Screenshots are outside the repo: `<FILES>/CCF/Verification/builder-svg-tree-preview-20261211/shots/` (the durable Files drive, per the storage policy).
- Command: `node plan-icons-browser-check.mjs <worktree>/Tools/MultiRackSitkaP1Lab <shots dir> [log]`

These checks ran at both 1280×720 and 1920×1080:

- **Zero overflow.** The dialog, both columns and the plan key all have `scrollHeight ≤ clientHeight` and `scrollWidth ≤ clientWidth`. The card is inside the viewport, there is no page scroll and Create is visible. This holds:
  - on Preset 1;
  - after 100 × 40 / 5;
  - at 30 × 120 / 8 and 120 × 30 / 2 with the edge on;
  - in all four themes.
  - The plan is 417–421 px tall at 720p and 506–511 px at 1080p.
- **Preset 1 (60/20/20, edge on).** Hrefs are exactly `#ccf-beech #ccf-oak #ccf-sitka`, and every `<use>` renders. Counts are 25 / 9 / 8 of 42, plus 4 oak and 4 beech on the edge. No icon box overlaps a rack-number box, and the aria label says "illustrative".
- **Live redraw.**
  - Oak slider to 50: redrawn **immediately while the plan is greyed** (before Core's reply), with oak leading at 16 / 21 / 5.
  - Edge off: 0 edge icons, interior identical.
  - Seed 777: new layout, same counts.
  - 5 racks, width 100 and length 40: icons re-laid in Core's new racks after the matching reply.
- **Visual review of the screenshots.** At 60 × 80 / 3 and 120 × 30 / 2 the icons read clearly, edge trees sit on the hedge, and numbers, path and gateway are clear. The key icons are visible.

## 5. Manual test steps (in the app)

1. Build: `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`. Run the UI as usual and open the printed `…/multi` URL.
2. Starting Menu → **Woodland Builder**. Preset **3-Rack Mixed Showcase** is selected.
   - **Expect:** inside the 3 racks, a scatter of Sitka (star-shaped), oak and beech crowns, mostly Sitka (about 60 %). There are 4 crowns on the west hedge and 4 on the east hedge (oak/beech alternating). Rack numbers 1–3 are clear above the icons. The key reads "… Entrance path · [three icons] Tree mix (illustrative)".
3. Drag **Sessile oak** to 50.
   - **Expect:** the icons change at once, with more oak, while the plan greys for a moment. Then the plan returns to full colour.
4. Untick **Mature oak & beech along the outer edges**.
   - **Expect:** the 8 hedge crowns disappear and nothing else moves. Tick it again: they return.
5. Change **Woodland seed**, or press **Randomise**.
   - **Expect:** the same counts, a new arrangement. Set the seed back: the identical arrangement returns.
6. Set **Racks** to 5, then **Width** to 100 and **Length** to 40.
   - **Expect:** after a moment, icons fill the 5 new racks of the new rectangle, with numbers still clear.
7. Choose **5-Rack Sitka Plantation**.
   - **Expect:** only Sitka icons inside, with oak and beech on the edges.
   - Choose **2-Rack Practice Wood**: Sitka only, no edge crowns.
8. Repeat in a 1280×720 window. The builder must not scroll.

## 6. Residual risks

- **Not engine positions.** The icons are an illustrative mix picture. If an owner wants real stems, Core would need to return per-rack species counts or positions. That is a C# / API change outside this fence.
- **Rack geometry lags the form.** Width, length and rack count update when Core's matching reply arrives, not before. Mix, edge and seed are instant. Refused or invalid layouts keep the last accepted racks, greyed.
- **Mirrored edge rule.** The edge positions mirror Core's rule in JS. T06 pins the count and the alternation to the Core source, but a change to the *positions* rule (`L·(2k+1)/8`) would not be caught.
- **Edge-tree placement.** The edge icons are drawn on the hedge line (2 m outside the boundary). Core plants them 1.25 m *inside*. They are shifted so they never collide with interior icons; at plan scale the difference is about one icon width.
- **Pre-existing, not changed:** at extreme narrow layouts (30 m / 8 racks) the rack numbers already overlap one another, because the plan's font size comes from `store.js demo1PlanModel`, which is outside the fence. Interior icons there are small but legible.
- **Over-cap plans** (above 3,000 trees) carry no racks from Core, so they show no interior icons, only edge crowns when the edge is on. This matches the existing plan, which also draws no racks there.

## 7. NOT TESTED / skipped

- Full `2d-gate.sh`, `selftest.sh`, Core.Tests, Phase1Save.Tests and Unity were **skipped** as the packet directed. Unity was not opened.
- Other Node suites (`time-safety-shortcuts`, `theme`, `view25d-slice`, …) were not run. The change touches only the Demo 1 builder section of `dialogs/woodland.js`.
- Screen-reader output was not checked with a real screen reader; only the `aria-label` text is asserted.
- Firefox was not run. Chromium only.
- No independent review yet.

## 8. Files changed

- **Code commit `e35922fe`:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js`
  - `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs`
- **Docs commit** (`Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/`):
  - `BUILD-HANDOFF.md`
  - `SETTINGS-PAGE-INVESTIGATION.md`
  - `plan-icons-browser-check.mjs`
  - `plan-icons-browser-check.log`
- **Fence audit:** `git diff --name-only 0a051f7c..HEAD` lists only the paths above, with 0 outside the allowed set. No `view25d/**`, `main.js`, `store.js`, `multi.html`, `multi.css`, Core, wwwroot, C#, Assets, Packages, ProjectSettings, `Docs/Project` or `.p0ref` change.
