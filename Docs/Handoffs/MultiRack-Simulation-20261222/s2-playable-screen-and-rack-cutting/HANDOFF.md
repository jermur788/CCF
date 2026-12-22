# Scenario 2 playable screen and Cut New Extraction Rack · builder handoff (Wave 2)

2026-12-22 · Primary Builder & Tester · Repair round 1 included · Not pushed, not merged, not packaged · Unity not touched

| Item | Value |
| --- | --- |
| Base (Wave 1 approved) | `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` |
| Feature branch | `feat/multi-2d-s2-playable-screen-and-rack-cutting-20261222` |
| Gates | every acceptance gate below was re-run at the repair round 1 head, the commit that last changes this file (the coordinator records its SHA) |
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
  - Removing any of its orders before approval turns the plan into ordinary thinning. The chooser says so, the removal says "Press Z to put it back", and no rack is recorded while it stays out.
  - A removed order can come back, with its felling destination, and the rack counts as complete again:
    - Z (undo) straight after removing it, or after "Remove Fell Mark & Set as Crop Tree" (the Crop mark is taken off again), or after the Habitat equivalent (remove, H, then Z twice).
    - "Put the removed tree back" / "Put the N removed trees back" in the chooser's note. Trees later kept as a Crop or Habitat Tree are named there and are not put back.
    - Adding the same tree again by hand (Add, middle click or Spacebar).
  - "Edit plan" on an approved rack plan (and a competitor tick, which uses the same path) returns the whole plan to draft in one engine step: every rack order, any ordinary orders, prunes, clears and plantings, and every felling destination and executor.
  - "Cancel Approved" still discards the approved orders, as it says ("Its orders were discarded, not returned to pending"). The engine records no rack.
  - Saves do not keep felling destinations (the engine's existing save policy). The Saved games dialog warns before saving a plan that holds Keep for Own Use or Leave as Fallen Deadwood choices. After loading a Money-on woodland with a draft, the Work Plan shows a note and Approve first asks "Approve with every felling job as Sell & Extract?" with "Review choices first".
  - Leaving the chooser (another tab, another lens, a collapsed panel or the next year) clears the preview strip and rings.
  - The engine's reserved order reason ("Extraction rack v1 at X=…") never reaches the screen. The Work Plan, the Inspector and the work receipt read "Extraction rack 34 m from the west edge".

## Routes and seams added

| Where | What |
| --- | --- |
| `POST api/multi/woodland/new` choice `scenario-2` | Builds `WorkingMixedForestPreset.RecipeWithFeatureSwitches` with Money on and `SnagDecayV1`. Refuses `ScenarioTwoFixedSettings` if the request carries Money, site, natural or standing-deadwood options. |
| `POST api/multi/extraction-rack/options` (new, read-only) | Fenced. Refuses `ExtractionRackScenarioOnly` outside Scenario 2. Listed in `BridgeReadOnlyPosts`. Returns the strip width, the 14 m minimum and 16–20 m usual spacing, a plain plan note, and the sections. Each section has its existing rack, if any, and its candidates. A candidate carries: centre and strip edges, allowed, refusal code and plain reason, blocking trees, spacing advice, the trees it removes, and a quote summary of display strings. |
| `POST api/multi/extraction-rack/stage` (new, write) | `MultiCommandAsync` (fence, inspection block, walk-lock guard through `GuardWriterAsync`). Accepts only a centre the options route offers (`ExtractionRackNotOffered`), then calls the engine's own `QueueExtractionRack`. |
| `economy.extractionRacks` (additive) | `{ executed[], staged? }` on the economy snapshot, Scenario 2 only; omitted (`WhenWritingNull`) on every other woodland. |
| `src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestRackCutReads.cs` (new, read-only) | `IsWorkingMixedForest`, `ReadExtractionRackSections()` (offered centres: each management rack's centre line and 4 m either side, `[Calibration]`, kept whole inside the rack), and `ReadStagedExtractionRack()`, which reads the reserved reason back through the engine's own `RackReason` format. No rule, command or saved field changed. |
| `POST api/multi/extraction-rack/return-to-draft` (new, write, repair round 1) | Fenced writer like `stage`. Scenario 2 only. Calls `ReturnApprovedRackPlanToDraft`: the exact inverse of Approve, in one assignment, for an approved plan that holds rack orders. Refuses before anything changes: `WorkPlanNotApproved`, `RackPlanReturnNoRack`, `RackPlanReturnUnavailable` (no frozen quote, or salvage the woodland cannot hold), `WorkPlanStaleSource`, `RackPlanReturnDraftNotEmpty`, `WorkReasonRequired`, `WorkDuplicateTreeId`, `UnknownTreeId`, `WorkTreeNotLive`, `CropTreeRetained`, `HabitatTreeRetained`, `RackOrderNotFromRack`, `EconomyDeadwoodRequiresStage4`, `EconomyModelRequired`, stale fence. |
| `POST api/multi/extraction-rack/return-orders` (new, write, repair round 1) | Fenced writer like `stage`. Body `{ fence, orders: [{ areaId, treeId, disposition?, removeCropMark? }] }`. Calls `ReturnRackOrders`, all or nothing: it puts back only living trees inside the one pending rack's own 4 m strip, up to the rack's own count, never a duplicate, pending-prune, Habitat or (unless `removeCropMark`) Crop tree. Refusal codes: `WorkPlanAlreadyApproved`, `RackOrderReturnEmpty`, `RackNotStaged`, `RackOrderReturnTooMany`, `UnknownTreeId`, `EconomyDispositionUnknown`, `MultiAreaUnknownArea`, `EconomyModelRequired`, `WorkDuplicateTreeId`, `WorkTreeNotLive`, `RackOrderNotFromRack`, `HabitatTreeRetained`, `CropTreeRetained`, `CropNotMarked`, `EconomyDeadwoodRequiresStage4`, stale fence. |
| `src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestRackPlanReturns.cs` (new, repair round 1) | The two engine seams above, inside the session lock after `RequireFence`. `PlanStateRevision` rises by one per change the save validator counts (orders, crop marks removed, non-default destinations; one plus the returned items for return-to-draft), so a save made straight after either one loads. The engine's own reserved-reason guard in `MultiAreaContinuation.Commands.Fell.cs` is unchanged. |
| `economy.extractionRacks.staged.returnableTrees` (additive, repair round 1) | The living strip trees that `return-orders` would accept now; present only for a partial, unapproved rack. |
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
| tests/Core/Scenario2 | 27/27 (base 18; +3 read-seam tests, +6 return-seam tests in `RackPlanReturnTests.cs`) |
| tests/Core/EconomyDispositions | 22/22 |
| tests/Core/Deadwood | 57/57 |
| tests/Core/Corridors | 75/75, fingerprint `0fa9079a1b5ec936` |
| tests/Phase1.Save.Tests | 126/126 |
| tests/UnityBridge.Tests | `PASS 823 checks` (base 813). Scenario 2 API block: 72 checks (launch, options, stage, both return routes, refusals, Save → Load). Inventory: 43 writer guards, 21 read POSTs, 69 registered POSTs |
| `tests/s2-playable-screen/drive-s2.mjs` (new) | 104/0 at 1920×1080 and 104/0 at 1280×720; every mutation below fails at its own check |
| tests/s1-save-continuity | 78/0 |
| tests/s1-final-behaviour | 49/0; `history-progress.test.mjs` 6/0 |
| tests/wave2-stand-inspection | 21/0 |
| tests/wave3-stage1-tutorial | 7 pass, 1 skip |
| tests/walk-rack/drive-flow-a.mjs | 4/0 |
| Sweep | Same 10 failing files as Wave 1, failure by failure. No new failures. `git diff --check` is clean. Only permitted paths changed. |

The browser driver compares the screen with the server's values for each of these:

- menu launch, with no briefing or tutorial and no Scenario 1 progress change
- the mixed three-rack stand
- the Money pill (cash, hours, retained m³), with no crowding and no horizontal scroll
- the three destinations, and Keep for Own Use recorded by the server
- the VISIBLE amounts on the rack choice (stems and volume, cost, income, net cash, cash check) and the visible €2,500 highlight, against the server quote, not only the data attributes; the same for the Work Plan quote's fee note
- the ledger rows in History
- the snag count, the Habitat-lens markers matching the engine's standing snags, the top-down view and the Inspector chip
- rack preview strip and rings matching the server's trees, then stage, Approve and Execute, and the cleared strip. "Drawn" means the overlay built its mesh: the diagnostics list a strip only when its mesh exists, and the driver checks the strip's four edges against the server and the 2.5D counts. Missing diagnostics fail
- staging adds no event and fells no tree: the event count and living-tree count are taken before the click and compared after
- the preview clears on the Tree tab, on another lens and after Advance Year
- Edit plan on a mixed plan (rack orders with Keep and Leave choices plus an ordinary thinning order) gives back every order and choice; Z after "Remove Fell Mark & Set as Crop Tree"; the Habitat equivalent; re-adding by hand; "Put the 2 removed trees back"
- the save warning with its count, then Save → Load: the server's choices are gone, the Work Plan note shows, Approve asks first and "Review choices first" leaves the plan unapproved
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
- Removing any staged order makes the plan ordinary thinning; no rack is recorded unless the order is put back first. "Cancel Approved" discards an approved rack's orders; "Edit plan" keeps them.
- Only one extraction rack can be pending, and the engine's ordinary add route still refuses its reserved reason. Orders come back only through the two return routes, and only to the rack they came from.
- Saves keep the plan's orders but not felling destinations or executors (existing save policy; the save format is unchanged). A loaded draft is all Sell & Extract until the player sets the choices again.
- The stand self-thins hard at first: 76 natural deaths in the untouched Year 0 → 1 step, every one a standing snag.

## Repair round 1 (independent review NEEDS CHANGES)

Each finding was reproduced on `c9bb6932` with a scratch Chromium script, then shown gone on the repair head with the same script.

| Finding | Root cause | Fix |
| --- | --- | --- |
| B1. Edit plan lost every order of an approved rack | The page cancelled approval (which discards orders) and re-added each one through `pending/add`, which refuses the rack's reserved reason (`RackReasonReserved`) | `return-to-draft` route and engine seam: one atomic inverse of Approve that keeps every order, prune, clear, planting, destination and executor. The page uses it whenever the approved plan holds a rack order |
| B2. Undo after "Remove Fell Mark & Set as Crop Tree" left 32 of 33 | The undo re-added through `pending/add`, refused for the same reason | `return-orders` route and engine seam (removes the Crop mark and restores the order and its destination in one step). The page's Z, the Habitat case, re-adding by hand and the new "Put … back" button all use it |
| B3. Loading silently reset Keep / Leave choices | Existing save policy, with no word on screen | Save warning (only when the plan holds such choices), a Work Plan note after a Money-on load with a draft, and an Approve confirmation with "Review choices first". Nothing claims to know the lost choices |
| B4. Browser checks could pass with broken behaviour | Checks read data attributes; the overlay listed a strip before its mesh existed; diagnostics could be missing | Visible-text checks, before/after event and living counts, required diagnostics, and overlays that report a strip or ring only once its mesh is built. Mutation self-test below |
| N1. Preview rings stayed after leaving the chooser | The preview was not tied to the pane, lens or year | The preview is dropped when the Work Plan pane, the lens, the year or the open panel changes |

Mutation self-test (`S2_MUTATE=<name>`, optional `S2_STOP_AFTER=<section>`; neither is set in a normal run). Each one must fail at the check named:

| Mutation | Fails at |
| --- | --- |
| `amount` (cost reads €1.00, data attributes intact) | the chosen position's VISIBLE amounts |
| `fee-hidden` | the visible amounts and the minimum call-out fee highlight |
| `spacing-hidden` | 7a: the visible spacing advice |
| `no-preview-mesh` | the 2.5D preview of the strip and rings |
| `no-diag` (diagnostics without their management report) | the first 2.5D check, the preview strip and rings (missing diagnostics fail) |
| `no-staged-mesh` | staging: the staged strip drawn |
| `plan-fee-hidden` | the Work Plan's visible fee note |
| `event-during-staging` (an outside Approve + Execute lands while the stage reply is held) | staging adds no event and fells no tree (counts before and after), and the staged-rack checks |
| `no-snag-mesh` | the Habitat-lens snag markers, drawn and in the top-down view |
| `no-cut-mesh` | the cleared strip drawn after Execute, after reload and after a server restart |

N2 (not built): the same Continue problem happens on the base build without Scenario 2. After the Scenario 1 opening walk and a save at the first rack exercise, opening a Woodland Builder preset woodland and then choosing Continue Scenario 1 resumes Stage 1 at "Mark the first half of Rack 1" on a fresh starter stand with none of the three walk marks.

## Known limits and untested

- Not run on Windows, WebView2 or Unity. The 3D walk lock was exercised through the bridge lock route only.
- Play beyond Year 1 was not driven in the browser. Longer runs rely on the engine suites.
- Keyboard-only and screen-reader use of the chooser are not separately tested. Position buttons keep focus after a choice and carry accessible names.
- The preview strip is drawn on the ground under the canopy. The tree rings carry most of the preview.
- The existing Approve button wording reads "… — 0 trees felled · N orders" for a pending plan. That is existing wording and was not changed here.
- The Scenario 1 Continue problem (N2) is unchanged; it is older than this work.
- The browser driver exercises the return routes on the 34 m rack, and the API suite on the 10 m rack. The engine suite reads the returnable trees at all nine positions and returns orders on the 10 m rack.
- The load warning text in the Information toast is not checked by the browser driver (the toast starts collapsed). The Work Plan note and the Approve question are checked.
- The Shortcuts card lists the two Demo 1 lenses. In Scenario 2, Shift + 3 and Shift + 4 still pick Harvesting and Habitat.
