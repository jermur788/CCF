# INDEPENDENT REVIEW — Woodland Builder SVG Tree-Mix Plan + Settings Investigation (CCF)

- **Reviewer:** Gemini 4 Neon (independent review sub-agent; fresh read-only context asserted, not cryptographically proven)
- **Review branch:** `review/multi-2d-builder-svg-tree-preview-v1`
- **Candidate SHA:** `53fb2e6100b7fd8b7b4507c83573b245efc6b7c4` (`origin/feat/multi-2d-builder-svg-tree-preview-v1`, containing code commit `e35922fe1b61b2cef30c36efb042797b240dc79b` and docs commit `53fb2e6100b7fd8b7b4507c83573b245efc6b7c4`)
- **Base SHA:** `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` (`origin/integration/2d-sim`)
- **Diff reviewed:** `0a051f7c..53fb2e61` (6 files changed, 998 insertions, 7 deletions)

---

## 1. Requirement verdicts

### Requirement 1 — Demo 1 Woodland Builder bird's-eye SVG tree-mix plan: **PASS**

- **Existing SVG symbols reused without new artwork:** `dialogs/woodland.js:909`, `:984-987`, `:1004-1007` render `<use href="#ccf-sitka">`, `#ccf-oak`, and `#ccf-beech` via `store.js SPECIES_SYMBOL`. All three `<symbol>` definitions (`multi.html:103,127,168`) and `<svg id="demo1-plan">` (`multi.html:1523`) reside in `multi.html`, so local fragment `href`s resolve. No raster crowns or `map-key.js` imports are introduced.
- **Proportional species mix (whole-plan and per-rack):** `demo1ApportionMix` (`woodland.js:861-877`) uses exact integer remainders `(w * n) % sum` with deterministic tie-breaking to the first-listed species in `DEMO1_SPECIES_IDS` (`sitka-spruce`, `sessile-oak`, `beech`). Because each rack apportions its cell count from `remaining` (`woodland.js:949-951`), `0 <= share[id] <= remaining[id]` holds unconditionally, 0% species never appear, whole-plan totals match `demo1ApportionMix(form.mix, N)` exactly, and per-rack counts stay self-correcting without cross-rack drift.
- **Deterministic seeded jittered grid and overlap freedom:** `seededRandom` (`woodland.js:848-857`) implements mulberry32 from `form.seed` with no `Math.random`, `Date.now`, or `performance.now` in placement. Interior count is capped at `DEMO1_ICON_BUDGET = 48` (`woodland.js:841`). An independent reviewer sweep across 5,054 combinations (`W, L` in `30..120 m` step 5 m, `2..8` racks, both anchored and unanchored `surroundAnchors: null`) found **0** budget violations, **0** empty racks, **0** icon overlaps (including edge icons), **0** rack-line or rack-number overlaps, **0** out-of-plot interior icons, and **0** `viewBox` clips.
- **Mature outer-edge icons:** Verified against Core (`src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:51` `EdgeBroadleavesPerOuterEdge = 4`; `ForestMakerGenerator.cs:569-601` `L * (2k+1) / 8`, west oak/beech alternating, east beech/oak alternating). Toggling the edge switch adds/removes the 8 edge icons without moving any interior icon. Placing them on the hedge line rather than 1.25 m inside prevents collisions with interior icons and is disclosed in `BUILD-HANDOFF.md` §6.
- **Live updates and stale-reply safety (explicit review judgement):** Mix sliders, mature-edge toggle, seed edits, and Randomise redraw immediately (0 ms) via `scheduleDemo1Preview()` → `renderDemo1Preview()` reading live `demo1.form` onto `drawn = p || t.lastPlan`. Width, length, and rack count redraw automatically as soon as Core's debounced (150 ms) preview returns. **Judgement: this satisfies "updates live".** Under D-020, Core owns the rack polygons and surround anchors (`MultiApi.Demo1Builder.cs:65-107`); redrawing icons to an unvalidated client-derived rectangle before Core's rack bands exist would contradict D-020 and misalign icons with the drawn rack polygons. Stale-reply races are properly handled: every input change (`demo1MarkChanged`, `store.js:1235-1242`) and local validation failure (`demo1MarkInvalid`, `store.js:1244-1251`) increments `demo1.track.seq` and clears `preview`, and `demo1AcceptPreview` (`store.js:1253-1261`) drops any reply whose `seq !== tracker.seq`.
- **Single-module export justification:** Verified against `build/2d-gate/module-graph.mjs:184-188`. Every `.js` module under `src/Ui/multi/` must have an allow-listed route in `src/Ui/MultiRoutes.cs` and an `<EmbeddedResource>` in `src/Ui/SitkaP1.Ui.csproj` — both outside this packet's write fence. Exporting the pure helpers from `dialogs/woodland.js` was the correct fence-compliant approach.
- **Purely visual / styling / overflow:** Zero forestry simulation maths or API calls in placement code; no CSS file edited; styling uses SVG attributes and scoped classes only (`C01` passes). Visual inspection of the builder's verification screenshots in `<FILES>/CCF/Verification/builder-svg-tree-preview-20261211/shots/` (`preset1`, `30x120-8racks`, `120x30-2racks` at 1280×720; `100x40-5racks` and `spruce-forest` theme at 1920×1080) confirms crisp rendering of all three symbols, legible rack numbers, honest key label `"Tree mix (illustrative)"`, and zero layout overflow.

### Requirement 2 — Read-only Settings Page Investigation: **PASS** (with 2 minor follow-up notes)

- Confirmed strictly read-only (no code or markup changes).
- Key factual claims verified directly against base `0a051f7c`:
  - Existing **Settings & Controls** page at `multi.html:1227-1245`, entry button at `multi.html:1219`, placeholder note at `multi.html:1243`, top-left `☰ Menu` button at `multi.html:513` wired at `main.js:3269` → `openStartMenu` (`main.js:1438`) → `showStartPage` (`main.js:1432-1436`).
  - Stand Inspection spread default in code is indeed **1.65×** (`map/view25d/turntable.js:411-412`, `PATCH_BLOW_UP.open = 1.65`), pinned by `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:260` and `tests/crop-turntable/turntable.test.mjs:732`.
  - Spread mapping (`blowUpEdgesOf` `turntable.js:507-512`, `blownUpDistanceM` `turntable.js:517-522`) is continuous and strictly increasing for any factor ≥ 1; outer-ring compression figures (4.3 m / 5.2 m at 1.65×; 3.2 m / 6.3 m at 2.2×) are arithmetically accurate.
  - All five existing browser storage keys (`ccf-theme`, `ccf-encyclopedia-depth`, `ccf-encyclopedia-seen`, `ccf.multi.tutorial.v1`, `ccf.multi.demo1.builder-unlock.v1`, `ccf.multi.tutorialDockCollapsed`) and their file:line locations match the codebase.
  - Grep of `src/Ui/multi/` confirms no tutorial or encyclopedia copy mentions `1.65`.
- Two minor technical gaps for the future implementation packet are recorded below (`F-01`, `F-02`); neither blocks acceptance of this investigation.

---

## 2. Findings

| ID | Severity | Location | Summary |
|---|---|---|---|
| `F-01` | minor | `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/SETTINGS-PAGE-INVESTIGATION.md:123` | `adapter.js` change list omits passing the configured spread into `createInspectStandOverlay` |
| `F-02` | minor | `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/SETTINGS-PAGE-INVESTIGATION.md:133,143-144` | `☰ Menu` is marked `inert` during Stand Inspection, coupling decisions D4 and D5 |
| `F-03` | nit | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js:990-998` | Over-cap `aria-label` reads `"proportion (none), plus 8 mature oak and beech…"` when edge is on |
| `F-04` | nit | `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/SETTINGS-PAGE-INVESTIGATION.md:48` | Minor off-by-one line citation (`adapter.js:1484-1489` vs actual `1485-1490`) |

### Finding details

- **`F-01` (minor) — `SETTINGS-PAGE-INVESTIGATION.md:123` understates `adapter.js` wiring needed for HUD spread sync**
  - **Failure scenario:** §5 states `map/view25d/adapter.js` needs only a comment edit at `:1474`, while §4.2 proposes parametrising `hudControlsMarkup()` in `turntable.js:3392` so the HUD Open button displays and emits the player's chosen spread. However, `adapter.js:1634-1635` is the sole caller of `createInspectStandOverlay({ host, bar, onChange })` and currently passes no initial `openBlowUp` / `state`. A future implementer following §5 literally would leave the Open button stuck on the default constant, and `turntable.js:3452` (`Math.abs(Number(value) - Number(state.blowUp)) < 1e-6`) would fail to set `aria-pressed="true"` whenever the player selects a spread other than `1.65`. Note also `adapter.js:1621` carries a second `1.65x` comment alongside `:1474`.
- **`F-02` (minor) — `SETTINGS-PAGE-INVESTIGATION.md:133,143-144` misses `setSurroundingsInert` gating of `☰ Menu` during Stand Inspection**
  - **Failure scenario:** §6 and Decision D5 ask whether changing spread in Settings should live-apply to an already-open Stand Inspection, while D4 recommends keeping Settings only inside the Starting Menu. In current code, `openCropInspection()` calls `setSurroundingsInert(ins, true)` (`src/Ui/multi/main.js:192-209,240`), which sets `inert` on every `.map-overlay` child of `#map-pane` except `#crop-inspect-bar` — including `.ov-top-left` containing `#menu-open` (`multi.html:511-513`). Under recommended D4, the player cannot reach the Starting Menu while Stand Inspection is open, so D5 ("live apply while open") is unreachable unless D4 adds a Settings trigger inside `#crop-inspect-bar` or exempts `#menu-open`.
- **`F-03` (nit) — `woodland.js:990-998` over-cap `aria-label` wording with Mature Edge on**
  - **Failure scenario:** When Core returns an over-cap preview (`racks: []`) and `matureEdge` is enabled, `trees.icons` contains only the 8 edge icons (`counts` are all `0`), so `demo1TreeIconText` outputs `"Tree icons show the species mix in proportion (none), plus 8 mature oak and beech along the west and east edges. They are an illustrative layout, not the actual tree positions."` Safe and non-misleading, though omitting the interior proportion clause when `parts.length === 0` would read more naturally for screen-reader users.
- **`F-04` (nit) — `SETTINGS-PAGE-INVESTIGATION.md:48` off-by-one line citation**
  - **Failure scenario:** Table §2.3 cites `map/view25d/adapter.js:1484-1489` for applying `blow-up`; line `1484` belongs to the `top-wire` branch and the `blow-up` branch is lines `1485-1490` (cited accurately elsewhere at `:92` and `:133`). Also noted as a visual observation (not a defect): on extreme wide-short layouts such as `120×30 / 2`, the uniform top clearance band `frame.labelClearY` (`13.8 m` of `30 m`) leaves the upper ~46% of the interior blank; this cleanly prevents any label overlap without touching `store.js` font sizing.

---

## 3. Gate matrix (rerun independently on candidate `53fb2e61`)

All commands were executed from `Tools/MultiRackSitkaP1Lab` inside the review worktree (180 s timeout per gate).

| Gate | Command | Result | Observed output / notes |
|---|---|---|---|
| P0 core reference | `build/build-p0-core-ref.sh && sha256sum .p0ref/SitkaLab.Core.dll` | **PASS** | Inspected script first; built in temp dir outside repo. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` exact match. |
| Release UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** | `Build succeeded. 0 Warning(s), 0 Error(s)` (23.19 s). |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag`. |
| Demo 1 builder unit tests | `NODE_OPTIONS=--no-warnings node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** | `demo1-builder: 38 passed, 0 failed` (includes new `T01`–`T06`). |
| Independent mutation check | 4 temporary mutants on `woodland.js` (swapped edge alternation, 2.5× jitter slack, wrong edge `y` formula, altered edge-group draw order) run against `demo1-builder.test.mjs`, then byte-identical restore verified by SHA-256 (`6f7402bd…`) | **PASS** | **4/4 killed** (`T06`, `T02/T03/T05`, `T06`, `T06`); `woodland.js` restored cleanly and verified via `git status`. |
| Independent geometry sweep | Read-only Node sweep of `demo1TreeIconLayout` across 5,054 `(W, L, n, anchored)` layouts (`30..120` step 5, `2..8` racks, anchored + unanchored) | **PASS** | 0 budget, empty-rack, overlap, rack-line, rack-label, out-of-plot, or `viewBox`-clip failures. |
| Diff hygiene | `git diff --check 0a051f7c..HEAD` | **PASS** | Exit 0, clean. |
| Protected ports | `ss -ltn \| grep -E ':(33767\|43649\|46593)\b'` | **PASS** | All three ports free; never bound during review. |
| Full `2d-gate.sh`, `selftest.sh`, `Core.Tests`, `Phase1Save.Tests`, Unity | — | **NOT TESTED** | Explicitly skipped per review packet instructions. |
| Live headless Chromium rerun (`plan-icons-browser-check.mjs`) | — | **NOT TESTED** | Not rerun by reviewer; builder harness script (`plan-icons-browser-check.mjs`), recorded 56/56 log (`plan-icons-browser-check.log`), and rendered PNG screenshots were inspected directly. |

---

## 4. Write-fence and privacy check

- **Changed files (`git diff --name-only 0a051f7c..HEAD`):**
  1. `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/BUILD-HANDOFF.md`
  2. `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/SETTINGS-PAGE-INVESTIGATION.md`
  3. `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/plan-icons-browser-check.log`
  4. `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/plan-icons-browser-check.mjs`
  5. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js`
  6. `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs`
- **Fence verdict:** **PASS** — 0 files outside the allowed write fence. No edits to `map/view25d/**`, `main.js`, `store.js`, `multi.html`, any CSS, `src/Core/**`, `wwwroot/**`, C#, `.p0ref`, or `Docs/Project/**`.
- **Personal name / `/home/<user>` path scan:** **PASS** — regex scan of `git diff 0a051f7c..HEAD` and commit metadata (`git log --format="%an %ae %cn %ce %B" 0a051f7c..HEAD`) found zero owner personal names and zero local home-directory paths.

---

## 5. Decision

All functional, visual, architectural (D-020), write-fence, privacy, and verification gates pass. Findings `F-01`–`F-04` are non-blocking minor/nit notes (primarily helpful clarifications for the follow-up Settings implementation packet).

INTEGRATION DECISION: APPROVED
