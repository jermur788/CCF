# Scenario 2 playable screen and Cut New Extraction Rack · builder handoff (Wave 2)

2026-12-22 · Primary Builder & Tester · Not pushed, not merged, not packaged · Unity not touched

| Item | Value |
| --- | --- |
| Base (Wave 1 approved) | `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` |
| Feature branch | `feat/multi-2d-s2-playable-screen-and-rack-cutting-20261222` |
| Gates | every acceptance gate below was re-run at the commit that adds this file (the coordinator records its SHA) |
| Toolchain | .NET SDK 8.0.133 (lab `global.json`), Node v22.22.1, Playwright via `PLAYWRIGHT_MODULE`, system Chromium headless |
| `.p0ref` | copied read-only; `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; git-ignored, not rebuilt, not committed |

## What the player can do

- **Starting Menu.** A second large button, "Start Scenario 2 — Working Mixed Forest", sits under Scenario 1, above Woodland Builder and Load / Continue Save.
  - It opens the engine preset `working-mixed-forest-v1` with its own settings: Money on, standing deadwood and gradual decay, jays, no storms, the preset's fixed site.
  - No briefing, no tutorial card, no Builder unlock.
  - If the open woodland has unsaved progress, the existing discard question asks first ("Start Scenario 2? Your unsaved progress (Year N) will be lost.").
  - Scenario 1 progress is not touched. A running Scenario 1 stage is paused, as a Woodland Builder stand pauses it, when a Scenario 2 woodland is created, loaded or reloaded.
- **Money.** The dark status pill reads: Working Mixed Forest · Year · Cash · Time (landowner hours left this year) · Retained (timber kept for own use, m³).
  - Every value is the server's display string.
  - The average-diameter / basal-area chip steps aside for Scenario 2. The per-rack basal area stays on the Rack tab. This keeps the pill clear of Walk This Rack and the panel buttons at 1920×1080 and 1280×720.
  - The existing Work Plan gate is unchanged: Mark → Quote → Approve → Execute, contractor-only felling, no Clearfell.
  - The existing quote highlights the €2,500 minimum contractor fee whenever it applies.
  - The upfront cash check is unchanged.
  - Each Fell row offers Sell & Extract, Keep for Own Use and Leave as Fallen Deadwood. The buttons read Sell / Keep / Deadwood; the full name is in the tooltip and accessible name. "Fallen" is added in Scenario 2 only.
  - The financial ledger appears in the History drawer's year detail ("Financial Ledger — Year N").
- **Standing snags.** These come from the engine's natural deaths only. The page computes no decay or mortality.
  - 2.5D view: snags are drawn as before (grey snag models).
  - Habitat lens (Scenario 2): every engine-reported standing snag gets a bone-white dashed ring. The ring shows in the angled and the top-down (Overhead) view and goes away with the lens.
  - Tree Inspector (Scenario 2): a standing snag's chip and summary read "Standing snag · Dead (natural) Yn". The deadwood facts (posture, decay stage, volume) are as before.
  - Habitat lens card: when the engine reports none, it says "No standing snags yet. A snag appears only when a tree dies naturally as the years pass; none is ever invented."
- **Cut New Extraction Rack** (Work Plan tab, Scenario 2 only).
  - "Choose a position" lists the three 20 m management racks (Rack 1 0–20 m, Rack 2 20–40 m, Rack 3 40–60 m). Each has three server-offered positions.
  - The intro explains the difference: racks 1–3 are the 20 m management sections you plan by; an extraction rack is a 4 m strip cleared so the contractor's machines can reach the timber.
  - Choosing a position previews the 4 m strip (orange) and rings each tree it removes on the 2.5D view. It also shows the following, all from the server:
    - stems and volume
    - contractor cost, with the €2,500 call-out fee flagged
    - timber income and net cash
    - the cash check
    - the spacing advice
    - for a refused position, a plain refusal sentence naming any blocking Crop or Habitat Tree by label
  - "Add to Work Plan (N trees)" stages ordinary Pending Fell orders. Nothing is cut. The chooser then says the rack is pending.
  - After Approve and Execute, the engine records the rack. The 2.5D view draws the cleared strip: compacted earth with two wheel ruts. The strip survives Save → Load, a page reload and a server restart.
  - Removing any of its orders before approval turns the plan into ordinary thinning. The chooser says so, and no rack is recorded. Cancelling an approved plan clears it. The engine records no rack.
  - The engine's reserved order reason ("Extraction rack v1 at X=…") never reaches the screen. The Work Plan, the Inspector and the work receipt read "Extraction rack 34 m from the west edge".

## Routes and seams added

| Where | What |
| --- | --- |
| `POST api/multi/woodland/new` choice `scenario-2` | Builds `WorkingMixedForestPreset.RecipeWithFeatureSwitches` with Money on and `SnagDecayV1`. Refuses `ScenarioTwoFixedSettings` if the request carries Money, site, natural or standing-deadwood options. |
| `POST api/multi/extraction-rack/options` (new, read-only) | Fenced. Refuses `ExtractionRackScenarioOnly` outside Scenario 2. Listed in `BridgeReadOnlyPosts`. Returns the strip width, the 14 m minimum and 16–20 m usual spacing, a plain plan note, and the sections. Each section has its existing rack, if any, and its candidates. A candidate carries: centre and strip edges, allowed, refusal code and plain reason, blocking trees, spacing advice, the trees it removes, and a quote summary of display strings. |
| `POST api/multi/extraction-rack/stage` (new, write) | `MultiCommandAsync` (fence, inspection block, walk-lock guard through `GuardWriterAsync`). Accepts only a centre the options route offers (`ExtractionRackNotOffered`), then calls the engine's own `QueueExtractionRack`. |
| `economy.extractionRacks` (additive) | `{ executed[], staged? }` on the economy snapshot, Scenario 2 only; omitted (`WhenWritingNull`) on every other woodland. |
| `src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestRackCutReads.cs` (new, read-only) | `IsWorkingMixedForest`, `ReadExtractionRackSections()` (offered centres: each management rack's centre line and 4 m either side, `[Calibration]`, kept whole inside the rack), and `ReadStagedExtractionRack()`, which reads the reserved reason back through the engine's own `RackReason` format. No rule, command or saved field changed. |
| Page | `panels/extraction-rack.js`, `map/view25d/overlays/extraction-rack-overlay.js`, `map/view25d/overlays/snag-marker-overlay.js` (both registered in `overlays/registry.js`). Overlays get `addDrapedRects` and `snagAnchors` in their context (`geometry.js`). |

## Design choices

- **The engine decides everything.** The page shows only the server's own values: strip edges, trees, prices, refusals, spacing and recorded racks. It never computes geometry or validity. The stage route accepts only offered centres.
- **Scope.** The app's scope stays global (`isDemo1Scope()` and `scenarioScope()` are unchanged), as the pinned Woodland Builder parity checks require.
  - A private `woodlandScope()` in `store.js` gives only the open Scenario 2 woodland its four lenses, lens readings and species list.
  - Money on screen follows the woodland's Money switch, as for a custom woodland.
  - Scenario 1, the Builder and every other woodland read exactly as before.
- **Offered positions.** Three per management rack: the centre line and ±4 m (one strip width), so a player can step round a retained tree. This is a presentation choice. The engine still assesses every position.
- **One rack at a time.** This follows the engine's empty-plan rule. The plan note says so plainly.
- **Snag markers only on the Habitat lens.** The Woodland lens stays uncluttered. The lens is the habitat-reading view.

## Commands and counts (run from `Tools/MultiRackSitkaP1Lab` with the job's environment file)

| Gate | Result |
| --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release --disable-build-servers --no-incremental` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` (same flags) | 0 warnings, 0 errors |
| `dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj` (same flags) | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 51 modules |
| Core.Tests | 538/538 (base 538) |
| tests/Core/Scenario2 | 21/21 (base 18; +3 read-seam tests) |
| tests/Core/EconomyDispositions | 22/22 |
| tests/Core/Deadwood | 57/57 |
| tests/Core/Corridors | 75/75, fingerprint `0fa9079a1b5ec936` |
| tests/Phase1.Save.Tests | 126/126 |
| tests/UnityBridge.Tests | `PASS 817 checks` (base 813). New Scenario 2 API block: 35 checks. Inventory: 41 writer guards, 21 read POSTs, 67 registered POSTs |
| `tests/s2-playable-screen/drive-s2.mjs` (new) | 69/0 at 1920×1080 and 69/0 at 1280×720 |
| tests/s1-save-continuity | 78/0 |
| tests/s1-final-behaviour | 49/0; `history-progress.test.mjs` 6/0 |
| tests/wave2-stand-inspection | 21/0 |
| tests/wave3-stage1-tutorial | 7 pass, 1 skip |
| tests/walk-rack/drive-flow-a.mjs | 4/0 |
| Sweep | Same 10 failing files as Wave 1. No new failures. `git diff --check` is clean. Only permitted paths changed. |

The browser driver compares the screen with the server's values for each of these:

- menu launch, with no briefing or tutorial and no Scenario 1 progress change
- the mixed three-rack stand
- the Money pill (cash, hours, retained m³), with no crowding and no horizontal scroll
- the three destinations, and Keep for Own Use recorded by the server
- the €2,500 highlight on the rack choice and on the Work Plan quote
- the ledger rows in History
- the snag count, the Habitat-lens markers matching the engine's standing snags, the top-down view and the Inspector chip
- rack preview strip and rings matching the server's trees, then stage, Approve and Execute, and the cleared strip
- refusals: too close, retained Crop Tree, non-empty plan, stale fence, walk lock (page and route), cancel, partial removal and not enough cash
- Save → reload → fresh server + Load, with the strip intact
- Scenario 1 afterwards: Money off, no money controls, the History disclosure "FinancialLedger … NOT RECORDED"
- zero console, page, 404 and CSP errors

## Engine rules that limit play (unchanged, reported)

- An extraction rack needs an empty Work Plan, so a rack and a thinning cannot share one plan.
- Racks must be at least 14 m apart; 16–20 m is the usual band. After one rack, one position in a neighbouring management rack is usually refused.
- A rack runs the full 80 m block length, north–south, at 4.0 m. Any retained Crop or Habitat Tree in the strip refuses the whole rack.
- Every offered rack costs the €2,500 minimum. Its variable cost is below the floor. Net cash at Year 0 is about −€760 to −€1,830 if every stem is sold. Opening cash is €12,000.
- The upfront cash check refuses a rack the woodland cannot pay for.
- Removing any staged order makes the plan ordinary thinning; no rack is recorded. Cancelling an approved rack clears its orders.
- The stand self-thins hard at first: 76 natural deaths in the untouched Year 0 → 1 step, every one a standing snag.

## Known limits and untested

- Not run on Windows, WebView2 or Unity. The 3D walk lock was exercised through the bridge lock route only.
- Play beyond Year 1 was not driven in the browser. Longer runs rely on the engine suites.
- Keyboard-only and screen-reader use of the chooser are not separately tested. Position buttons keep focus after a choice and carry accessible names.
- The preview strip is drawn on the ground under the canopy. The tree rings carry most of the preview.
- The existing Approve button wording reads "… — 0 trees felled · N orders" for a pending plan. That is existing wording and was not changed here.
- The Shortcuts card lists the two Demo 1 lenses. In Scenario 2, Shift + 3 and Shift + 4 still pick Harvesting and Habitat.
