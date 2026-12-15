# Wave 2A Screen-Only Independent Review

Independent read-only product audit of the Wave 2A Rack, Extend, and Results screen-only candidate. Conducted as the owner-authorized Gemini 4 Neon Medium fallback review after the earlier High review run was terminated for OOM without publishing a verdict.

INTEGRATION DECISION: APPROVED

## Checked references and integrity

| Reference | Verified SHA |
| --- | --- |
| Candidate tip (`origin/feat/multi-2d-wave2a-panels-rack-extend-review-20261215`) | `08c35da4bfe4612efc5580dd70c3ac21faecae4f` |
| Feature base (`integration/2d-sim`) | `0768512ecad84572b2e5d1f09b0e2c9224da51dc` |
| Canonical context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Pinned `.p0ref/SitkaLab.Core.dll` (before & after, mode `0444`, git-ignored) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

- `git status --short --branch` started clean on the exact candidate tip `08c35da4bfe4612efc5580dd70c3ac21faecae4f`.
- `git diff --check 0768512ecad84572b2e5d1f09b0e2c9224da51dc..HEAD` produced zero whitespace or formatting errors.
- `git ls-files 'Tools/MultiRackSitkaP1Lab/.p0ref/*'` returned empty; the reference binary was copied read-only (`0444`) and never built.
- Protected ports (`33767`, `43649`, `46593`) were preserved; ephemeral test servers stopped cleanly on SIGINT with empty stderr.

## File fence audit

`git diff --stat 0768512ecad84572b2e5d1f09b0e2c9224da51dc..08c35da4bfe4612efc5580dd70c3ac21faecae4f` contains 11 files (853 insertions, 298 deletions), all strictly inside the allowed Wave 2A screen-only fence:

- UI modules (6):
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js`
- Targeted tests (3):
  - `Tools/MultiRackSitkaP1Lab/tests/candidate-cycling/candidate-cycling.test.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/wave2a-panels/panels.test.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/wave2a-panels/drive-wave2a.mjs`
- Handoff docs (2):
  - `Docs/Handoffs/MultiRack-Simulation-20261215/wave2a-panels/BUILD-HANDOFF.md`
  - `Docs/Handoffs/MultiRack-Simulation-20261215/wave2a-panels/routing-ledger.jsonl`

No changes to Core, C# API, Unity, `view25d/geometry.js`, `view25d/surround.js`, competitor field tags/cues, tutorial modules, module graph script, dependencies, generated sources, or retired palette suites.

## Verification results

### Checks reproduced in this Medium review session

Executed from `Tools/MultiRackSitkaP1Lab` with pinned .NET SDK `8.0.133`, Linux Node `v26.15.0` (`NODE_OPTIONS=--no-warnings`), and Chromium `156.0.8078.79`. Evidence stored in the external verification subdirectory `MultiRack-Simulation-20261215/wave2a-panels/reviewer-gemini4-neon-medium`.

| Gate | Command / target | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS: 46 reachable modules, acyclic, 1 module script tag |
| Wave 1 controls | `node tests/wave1-controls-colours-workplan/controls.test.mjs` | 4 passed, 0 failed |
| Candidate cycling | `node tests/candidate-cycling/candidate-cycling.test.mjs` | 81 passed, 0 failed |
| Time safety & shortcuts | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 60 passed, 0 failed |
| Wave 2A unit tests | `node tests/wave2a-panels/panels.test.mjs` | 6 passed, 0 failed |
| Browser `1280x720` | `CCF_ANGLE=gl node tests/wave2a-panels/drive-wave2a.mjs ... 1280x720` | 12 passed, 0 failed (320 px inspector, `events.json = []`) |
| Browser `1920x1080` | `CCF_ANGLE=gl node tests/wave2a-panels/drive-wave2a.mjs ... 1920x1080` | 12 passed, 0 failed (380 px inspector, `events.json = []`) |

Total unit assertions reproduced: **151 passed, 0 failed** (4 + 81 + 60 + 6).
Total browser driver checks reproduced: **24 passed, 0 failed** (12 at `1280x720` + 12 at `1920x1080`).

### Continuity inspection of prior High review evidence (not re-executed here)

The earlier Gemini 4 Neon High run (`reviewer-gemini4-neon-high`, terminated for OOM prior to verdict) left logs consistent with the checks reproduced above, plus an additional 7-case edge audit (`edge-cases.log`: refusal on untreated source rack, G/Overlays blocking in Extend, top-bar Work Plan leave restoration, live rack mark updates, immediate Year-0 3-point Recovery Line, source-change preview reset, stale preview handling, and approved Work Plan removal guard). Those 7 extra edge-case checks are noted strictly as prior-session continuity evidence and were verified statically in `work-plan.js` and `main.js` rather than re-run under tight host memory.

## Acceptance criteria audit

1. **Dedicated Rack tab (`#pane-rack`, `renderRack`, `store.js`, `main.js`) — PASS**
   - Dedicated `Rack` tab in the five-tab inspector bar; `#rack-selector` stays synchronized with `Q`/`E` wrap cycling, topbar active-rack pill, and 2.5D map rack border focus.
   - Displays mapped service area (`ha`), living stems count, `stems/ha` with no artificial cap, basal area (`m²/ha`), engine `Quadratic mean DBH` (explicitly qualified), marked `Crop` and `Habitat` counts, and `Crown space open now` (`(1 - geometricCoverFraction) * 100`) with `'Not recorded'` fallback when cover is non-finite.
   - Independent per-rack `Crop Candidates` and `Habitat Candidates` switches share `state.candidateFilter` (backed by `state.rackFilters` keyed by `activeRackId`, cleared on `resetSessionUiState()`) with the Overlays menu; `G` preserves single-list cycling.

2. **Dedicated Extend tab outside Work Plan (`#pane-extend`, `renderExtendTreatment`, `onExtendAccept`, `extend-treatment-overlay.js`) — PASS**
   - Dedicated `Extend` tab outside `#pane-plan` with no order list, cost quote, or Execute control.
   - Supports two-rack and multi-rack woodlands (`allAreas()` source selector and scrollable target cards for all non-source racks; selection logic unit-tested across 3–8 racks).
   - Displays engine classification verdict, summary, reasons, warnings, and basal-area safeguard omissions alongside live species mix (`liveAdultsBySpecies`), stocking (`stems/ha`), `Quadratic mean DBH`, and soil moisture (`NeutralLegacy` honestly rendered as `Unclassified`; missing values as `Not recorded`). No invented crowding metrics, scores, pre-cut reconstructions, or zones.
   - Eligible target checkboxes dynamically update selected rack IDs, keyed server preview, map overlay proposals, and footer subtotals (`Crop`, `Habitat`, `Removals`).
   - Opening Extend hides ordinary candidate overlays, disables Overlays candidate switches, and blocks `G` without mutating `state.rackFilters`; `Dismiss`, `Accept`, or switching tabs restores ordinary overlays and preferences.
   - 2.5D proposal overlay reuses shared `unitDashedRing` (gold `#ffc23d` for Crop, green `#6fbf73` for Habitat) and `unitX` (orange `#ff8238` crosses for Removals).
   - Actions are `Preview`, honestly named `Apply Marks & Stage Removals`, and `Dismiss`. Acceptance posts matching `fence`, `sourceRackId`, `targetRackIds`, and `previewKey` to `api/multi/extend-treatment/accept`, preserves manual marks, adds only selected reversible Crop/Habitat marks and pending Fell orders, and neither auto-approves nor executes work.

3. **Results Recovery Line (`#pane-history`, `recoveryTrace`, `recoveryLine`, `recoveryCard`) — PASS**
   - Renders one card per rack using exact engine before-cut, post-cut, intermediate annual (`event.ecologicalYear < yearAfter < now`), and current basal area (`m²/ha`) readings (verified raw SVG values `51.069662912408155`, `50.40661995379159`, `52.736030887392204`, `55.10871625358565` in Scenario 1 Replica after two annual advances).
   - Honest no-cut state (`No thinning cut recorded yet.` / excerpt notice when truncated).
   - Consistent `Quadratic mean DBH gain` (`current - cut.before.quadraticMeanDbhCm`, `+0.96 cm` in replica run), `Stems removed` count, and `Crown space open now` tile.
   - Executed-work events table and natural-death tree serial lists removed; zero felled serial codes appear in the Results DOM.

4. **Layout, responsiveness, and visual fidelity — PASS**
   - Verified in rendered captures at `1280x720` (320 px inspector: `rack-2`, `extend-5`, `results`) and `1920x1080` (380 px inspector: `rack-5`, `extend-2`, `results`).
   - Five tabs (`Tree`, `Rack`, `Extend`, `Work Plan`, `More`) fit on one row with zero horizontal or vertical page overflow and zero console/page/load errors.
   - Consistent with Wave 1 Mist & Ink visual direction (Rack 2, Extend 1, Results 1) and bundled Newsreader/Figtree typography.

## Scope not verified in this review

Per review instructions, Core.Tests, Phase1Save.Tests, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, Unity, full guided tutorial playback, other browser engines, and the two retired palette suites were intentionally skipped.

## Routing and independence record

| Role | Thread ID | Requested model / effort | Selected model / effort | Resolved model / effort | Executed model / effort |
| --- | --- | --- | --- | --- | --- |
| Coordinator | `3183b500-73dd-413d-99cd-bdf9df600745` | `gpt-6.2-sol` / `medium` (per handoff) | `gpt-6.2-sol` / `medium` (per handoff) | `gpt-6.2-sol` / `medium` (per handoff) | `UNKNOWN` (not directly observed by reviewer) |
| Builder | `thread:delegated-task:command%3Amcp%3A0eeb5653-8bf0-42e7-91b1-fd58242105f1%3Adelegate-task%3Awave2a-screen-only-builder-2026-12-15T110750.977524-0000` | `gpt-6.3-astra` / `high` (per handoff) | `gpt-6.3-astra` / `high` (per handoff) | `gpt-6.3-astra` / `high` (per handoff) | `UNKNOWN` (not directly observed by reviewer) |
| Independent reviewer (this fallback run) | `bdf50396-bee9-44d8-a1d4-458b94b85565` | `gemini-4-neon` / `medium` (fallback after High OOM) | `gemini-4-neon` / `medium` | `gemini-4-neon` / `medium` | `UNKNOWN` (turn in progress; active runtime `gemini-4-neon` / `medium`) |

All three thread IDs are distinct. This reviewer made zero feature source edits and committed only this review document.
