# Scenario 2 playable screen and Cut New Extraction Rack · builder handoff (Wave 2)

2026-12-22 · Primary Builder & Tester · Repair rounds 1, 2, 3 and 4 included · Not pushed, not merged, not packaged · Unity not touched

| Item | Value |
| --- | --- |
| Base (Wave 1 approved) | `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` |
| Feature branch | `feat/multi-2d-s2-playable-screen-and-rack-cutting-20261222` |
| Gates | every acceptance gate below was run at the repair round 3 head. Round 4 re-ran only the Release solution build, UnityBridge.Tests, `drive-s2.mjs` at both sizes and its mutations, at the round 4 head, the commit that last changes this file (the coordinator records its SHA); the other rows are round 3 results |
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
  - Removing the LAST order of a staged rack leaves no rack in the plan. The message says so, promises no undo ("this cannot be undone"), and says to choose the position again under Cut New Extraction Rack; Z then says "Nothing to undo" and sends nothing.
  - A removed order can come back. It always comes back INTO the rack, with the felling destination it had when it was removed (Keep for Own Use and Leave as Fallen Deadwood are kept), and the rack counts as complete again:
    - Z (undo) straight after removing it, or after "Remove Fell Mark & Set as Crop Tree" (the Crop mark is taken off again), or after the Habitat equivalent (remove, H, then Z twice).
    - "Put the removed tree back" / "Put the N removed trees back" in the chooser's note. The note says beforehand which destination they come back with: "It comes back with the felling choice it had", or, when it is not known (the tree was taken out before a Save that was then loaded), "Its earlier felling choice was not kept by the save, so you choose it before anything is put back".
    - Round 3: whenever a tree whose destination is not known would go back (Fell this tree, a competitor tick with Space or Add, Put back, Extend Treatment's accept), the page first asks "Choose the felling choice for R2-14". The question says the earlier choice was not kept by the save, offers Sell & Extract, Keep for Own Use and Leave as Fallen Deadwood with none chosen, and sends nothing until the player confirms. Cancel (or Esc) sends nothing. For a tree with a Habitat designation, the same choice sits inside the existing "Fell a Habitat Tree?" question, so it is asked once. A destination known this session is used with no question, as before.
    - Any way of adding the same tree again: Fell this tree, the Habitat question "Remove designation and add to Fell Plan" after H, a Crop Tree's competitor tick with Space or Add, a 3D walk's Fell mark, and any other caller of `pending/add`. The message says "Back in the extraction rack it was taken out of: R2-20 (Leave as Deadwood)". Only the 3D walk cannot ask for an unknown destination (see limits).
    - Trees now kept as a Crop or Habitat Tree are named in the note ("R2-21 is now kept as a Habitat Tree") and are not put back until that mark is removed. The note names only trees that really hold such a mark.
  - "Edit plan" on an approved rack plan (and a competitor tick, which uses the same path) returns the whole plan to draft in one engine step: every rack order, any ordinary orders, prunes, clears and plantings, and every felling destination and executor.
  - "Cancel Approved" still discards the approved orders, as it says ("Its orders were discarded, not returned to pending"). The engine records no rack.
  - Saves do not keep felling destinations (the engine's existing save policy). In Scenario 2 only, the Saved games dialog warns before saving a plan that holds Keep for Own Use or Leave as Fallen Deadwood choices. After loading a Scenario 2 draft, the Work Plan shows a note and Approve first asks "Approve with every felling job as Sell & Extract?" with "Review choices first". The note and question show only while the server's plan really has every felling job as Sell & Extract, and end for that Load as soon as the player chooses "Review choices first", sets any felling choice, or approves. Approve re-checks the plan: if it changed while the question was open, nothing is approved and the page says so. Other Money-on woodlands show no warning, note or question.
  - Round 3: the after-Load note counts only the orders that Load brought back. Once none of them is left in the plan, the note ends for good, so newly staged work never brings the old load warning back.
  - Advance Year names the woodland's real rack count: "Advance one ecological year (all 3 racks)" in its spoken label, the question's heading and the "Cancel ALL unexecuted work in all 3 racks and advance one year" button. Two-rack woodlands, Scenario 1 included, keep the shared wording exactly ("(both racks)").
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
| `economy.extractionRacks.staged.returnableTrees` (additive, repair round 1) | The living strip trees that `return-orders` would accept now; present only for a partial, unapproved rack. Repair round 2 adds `knownDisposition` (omitted when not known). |
| `economy.extractionRacks.staged.heldTrees` (additive, repair round 2) | Strip trees out of the rack because they are now a Crop or Habitat Tree: `{ areaId, treeId, mark: "CropTree" \| "HabitatTree" }`; omitted when none. |
| `POST api/multi/pending/add`, `pending/remove` (unchanged shape; Scenario 2 behaviour, repair round 2) | In Scenario 2 they go through `AddFellOrder` / `RemoveFellOrder`. Add: a tree the staged rack would take back returns to the rack through `ReturnRackOrders` with its remembered destination, whatever reason was sent; any other tree is the engine's own `AddPending` (the rack reason is still refused, `RackReasonReserved`). Remove: the engine's own `RemovePending`; for a rack order the destination it had is remembered. Every other woodland calls `AddPending` / `RemovePending` exactly as before. Extend Treatment's accept and undo and the 3D walk's Fell / Clear Mark use the same two methods. |
| `src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestRackOrderChoke.cs` (new, repair round 2) | The one choke point above. The remembered destination lives in the session only: never saved, forgotten once the tree is back, and empty after a Load or restart (the payload then omits `knownDisposition` and the tree comes back as Sell & Extract, as the page says beforehand). |
| `return-orders` `disposition` (repair round 2) | Optional. Omitted: the remembered destination, else Sell & Extract. Given: exactly `SellAndExtract`, `KeepForUse` or `LeaveAsDeadwood`; anything else (including `"SellAndExtract, KeepForUse"`, `"0"` or other casing) is refused `EconomyDispositionUnknown`. |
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
| tests/Core/Scenario2 | 33/33 (base 18; +3 read-seam tests, +6 return-seam tests in `RackPlanReturnTests.cs`, +6 choke-point tests in `RackOrderChokeTests.cs`) |
| tests/Core/EconomyDispositions | 22/22 |
| tests/Core/Deadwood | 57/57 |
| tests/Core/Corridors | 75/75, fingerprint `0fa9079a1b5ec936` |
| tests/Phase1.Save.Tests | 126/126 |
| tests/UnityBridge.Tests | `PASS 823 checks` (base 813). Scenario 2 API block (own harness): 377 checks (launch, options, stage, both return routes, refusals, Save → Load, the round 2 put-back matrix, the round 3 owner's regression and the round 4 atomic Extend accept; 268 at round 3). Scenario 1 block (own harness): 67 checks (49 before round 3's Extend accept refusals). Inventory: 43 writer guards, 21 read POSTs, 69 registered POSTs |
| `tests/s2-playable-screen/drive-s2.mjs` (new) | 198/0 at 1920×1080 and 198/0 at 1280×720 (196 at round 3); every mutation below fails at its own check |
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
- the VISIBLE amounts on the rack choice (stems and volume, cost, income, net cash, cash check, one check each) and the visible €2,500 highlight, against the server quote, not only the data attributes; the same for the Work Plan quote's fee note. "Visible" is one helper for every such check: the element and every ancestor laid out and not transparent, computed visibility visible, a non-zero box, and, once scrolled to, inside the viewport and every clipping scroll area
- the ledger rows in History
- the snag count, the Habitat-lens markers matching the engine's standing snags, the top-down view and the Inspector chip
- rack preview strip and rings matching the server's trees, then stage, Approve and Execute, and the cleared strip. "Drawn" means the overlay built its mesh, and the four edges the diagnostics report are read back from that mesh's own vertices in world metres (to 1 mm), so a strip drawn narrower or shifted fails. Missing diagnostics fail
- staging adds no event and fells no tree: the event count and living-tree count are taken before the click and compared after
- the preview clears on the Tree tab, on another lens and after Advance Year
- Edit plan on a mixed plan (rack orders with Keep and Leave choices plus an ordinary thinning order) gives back every order and choice
- the save warning with its count, then Save → Load: the server's choices are gone, the Work Plan note shows, Put back says beforehand that the choices were not kept and will be asked for, Approve asks the exact question, and "Review choices first" leaves the plan unapproved and ends the note; a second Load brings the note back and setting a choice ends it
- round 3, the owner's regression: after the Load, Fell this tree, Put back and the Habitat question each show the felling choice before anything is sent; Cancel changes nothing; the server holds exactly the confirmed destination; the quote keeps the confirmed trees and Execute retains exactly the Keep volume. A destination known this session still gets no question
- round 3: N6 (no load warning for newly staged work once the loaded order is gone) and N8 (Advance Year names "all 3 racks" in its heading, text, button and spoken label; Scenario 1 keeps "(both racks)")
- every page control that puts a removed rack tree back, each with a non-sale choice and checked against the server: Z after "Remove Fell Mark & Set as Crop Tree" (Keep), the Habitat Z-Z (Leave), H then Fell this tree and the Habitat question (Keep), Fell this tree by hand (Keep), a Crop Tree's competitor tick and Space (Leave), and Put back for two trees (Keep and Sell); the chooser names the held Crop or Habitat Tree; then Execute records the rack with all its trees felled and exactly the Keep for Own Use volume retained, and that Approve asks nothing
- every click that could ask a question asserts that nothing opened, or asserts the dialog's identity, title, first paragraph and visible buttons; a wrong, unexpected or changed one stops the run before anything is clicked, and the driver checks the server is unchanged. Round 4: where a question asks the felling choice (or must not), that part is a hard gate too: its text, legend, the three offered destinations, nothing chosen and the confirm button's state. Other parts of a dialog are not compared
- removing the last order of a rack: the message promises no undo, and Z puts nothing back and causes no refused request
- refusals: too close, retained Crop Tree, non-empty plan, stale fence, walk lock (page and route), cancel, partial removal and not enough cash
- Save → reload → fresh server + Load, with the strip intact
- Scenario 1 afterwards: Money off, no money controls, the History disclosure "FinancialLedger … NOT RECORDED"
- another Money-on woodland (a Woodland Builder preset): no save warning, no after-Load note or message, and Approve asks nothing
- zero console, page, 404 and CSP errors

## Engine rules that limit play (unchanged, reported)

- Staging an extraction rack needs an empty Work Plan. Once it is staged, ordinary orders (a thinning, Extend Treatment's proposals) can be added, so a rack and a thinning can share one plan; a second rack cannot be staged.
- Racks must be at least 14 m apart; 16–20 m is the usual band. After one rack, one position in a neighbouring management rack is usually refused.
- A rack runs the full 80 m block length, north–south, at 4.0 m. Any retained Crop or Habitat Tree in the strip refuses the whole rack.
- Every offered rack costs the €2,500 minimum. Its variable cost is below the floor. Net cash at Year 0 is about −€760 to −€1,830 if every stem is sold. Opening cash is €12,000.
- The upfront cash check refuses a rack the woodland cannot pay for.
- Removing any staged order makes the plan ordinary thinning; no rack is recorded unless the order is put back first. "Cancel Approved" discards an approved rack's orders; "Edit plan" keeps them.
- Only one extraction rack can be pending, and the engine's ordinary add command still refuses its reserved reason. Orders come back only through the engine's return seams, and only to the rack they came from; in Scenario 2 the `pending/add` route sends a returnable tree there itself.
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

## Repair round 2 (independent review of `a55dc2b0` NEEDS CHANGES)

Each finding was reproduced on `a55dc2b0` with a scratch Chromium script or API calls, then shown gone on the repair head. B1 and N1 stay fixed (the driver checks both).

| Finding | Root cause | Fix |
| --- | --- | --- |
| R2-1. H, then "Remove designation and add to Fell Plan" on a removed rack tree cut all 33 trees but recorded no rack | Only the tree button checked for a rack return. The Habitat confirm, competitor ticks and every other caller of `pending/add` added an ordinary order ("Owner-selected felling"), so the rack stayed partial. The chooser also called any missing tree "kept as a Crop or Habitat Tree" | One choke point on the server: in Scenario 2, `pending/add` (and Extend Treatment's accept and the 3D walk's Fell) go through `AddFellOrder`, which returns a tree the staged rack would take back through the engine's own `ReturnRackOrders`. Every other woodland is unchanged. The chooser now names only trees the server reports as held (`heldTrees`) |
| R2-2. "Put the removed tree back" turned Keep for Own Use into Sell & Extract | Put back always sent Sell & Extract | `pending/remove` remembers a rack order's destination for the session (`RemoveFellOrder`). Put back and every add path send no destination, so the remembered one is used. When it is not known (after a Load) the payload omits `knownDisposition` and the note says beforehand that the tree comes back as Sell & Extract |
| R2-3. The after-Load note and Approve question stayed after review, came back after setting the choices, and appeared in other Money-on woodlands | The note followed a flag that nothing ended, and was set for any Money-on load | Scenario 2 only (`isRackCutWoodland`). The note and question show only while the server's plan is all Sell & Extract, and end on "Review choices first", any destination change, or a successful approval. Approve re-checks that the plan did not change while the question was open |
| R2-4. Hidden amounts and a 1 m strip passed the browser driver | Only the cost was checked for visibility, and only the element itself; the overlay copied the server's bounds into the diagnostics instead of reading what it drew | One visibility helper for every shown value (ancestors' display and opacity, visibility, a real box, not clipped once scrolled to); one check per amount; the overlay reports each strip's bounds from its mesh's own vertices (`drapedBoundsM`); every question asserted, none clicked through |
| N5. `"SellAndExtract, KeepForUse"` and `"0"` were accepted as destinations | `Enum.TryParse` accepts lists and numbers | Only the three exact names are accepted; anything else is `EconomyDispositionUnknown` |
| N4. Removing the last rack order promised an undo that the server then refused (409 `RackNotStaged`) | The message did not know it was the last order | The message says no rack is in the plan now, that this cannot be undone, and to choose the position again. Z records nothing for it ("Nothing to undo"). The engine guard is unchanged |

Found while testing (fixed): opening the chooser straight after a quick second change could start its options read while the command was still being sent. The page cancels reads when a command starts, so the chooser said "The extraction rack choices could not be read". It now waits until no command is in flight.

Found while testing (not changed, shared layout): below 1600 px wide the status bar hides the woodland name for every woodland (`multi.css`). The driver now checks the name is visible at 1920×1080 and, at 1280×720, that it is hidden but holds plain words.

### Every route or control that creates, removes or restores a felling order in Scenario 2

| Route or control | What it does | On a staged rack's tree |
| --- | --- | --- |
| `extraction-rack/stage` (Add to Work Plan) | Stages every strip tree as a rack order (empty plan only) | Creates the rack |
| `pending/add`: Fell this tree, the Habitat question after H, competitor ticks with Space or Add, the Tree panel's Add | `AddFellOrder` (round 3: with the optional `disposition` the player confirmed) | Back into the rack with its remembered destination. Unknown (after a Load): the page asks first (round 3) and sends the confirmed one; the Habitat question carries the choice. Any other tree is an ordinary order, and a `disposition` for it is refused (`RackOrderNotFromRack`; `ExtractionRackScenarioOnly` on other woodlands) |
| Fell this tree on a tree the page knows is returnable | `return-orders` (no destination when known; the confirmed one when unknown) | Back into the rack with its remembered or confirmed destination |
| Put back (`return-orders`) | `ReturnRackOrders` | Back with the remembered destination; any unknown one is asked for first. All or nothing |
| Z after a removal, "Remove Fell Mark & Set as Crop Tree" or the Habitat case | `return-orders` with the destination recorded at removal (and `removeCropMark`) | Back with that destination. If the rack is no longer staged (its last order went) Z restores nothing ("Nothing to undo" for the last order) |
| `pending/remove`: Remove from Fell Plan, "Remove Fell Mark & Set as Crop Tree" | `RemoveFellOrder` | Out of the rack; the destination is remembered. The last order: no undo is promised |
| 3D walk: Fell (`PendingFell`) and Clear Mark | `AddFellOrder` / `RemoveFellOrder` | As `pending/add` and `pending/remove`. The walk cannot ask, so an unknown destination comes back as Sell & Extract (bridge contract unchanged; see limits) |
| Extend Treatment accept and its undo | `AddFellOrder` / `RemoveFellOrder` (round 3: optional `rackDispositions`; rollback of an unknown tree uses `RemovePending`) | As `pending/add`: an unknown destination is asked for first and applied inside the same accept. Its rollback leaves an unknown destination unknown (N9) and, round 4, a known one as it was before Accept. Round 4: every destination is checked before the first write, so a refused accept changes nothing. Driven with a real proposal that fells a staged rack tree through the API; not in the browser (see limits) |
| `crop/mark`, `habitat/mark` | Refuse a pending tree | The tree must be removed first; it is then held, named in the note, not put back |
| Edit plan, and a competitor tick on an approved plan | `return-to-draft` | The whole approved plan back in draft with every destination |
| Cancel Approved (`plan/cancel`) | Discards the approved orders | No rack is recorded |
| Approve, Execute | The ordinary gate | Execute records the rack only when all its orders are there |
| Advance Year with consent to cancel work | The engine cancels pending work | The staged rack is gone |
| Load | Orders back in draft, every destination Sell & Extract (save policy) | Remembered destinations are forgotten (`knownDisposition` omitted) |
| Quick Mark (`quick-mark/stage`) | Refused in Scenario 2 (`QuickMarkUnavailable`) | — |
| Middle click | Does nothing in this build (no Fell action in the 2.5D adapter; Stand Inspection hidden) | — |

### Tests added in round 2

- Engine (`RackOrderChokeTests.cs`, Scenario2 33/33): seven return paths × Keep and Leave (re-added by hand, Put back with no destination, Z, Crop Z, Crop off then add, Habitat off then add, Habitat Z-Z), each ending in Approve → Execute with one rack of 33 trees recorded, 33 living trees fewer, the retained volume equal to the Keep stems' volume and the quote, and a reload; several trees put back at once; unknown after Load; held trees; the last order; another woodland's add unchanged.
- API (`ScenarioTwoApiTests.cs`, 232 checks): on two fresh Scenario 2 woodlands (Keep/Leave and swapped), `pending/add` by hand, Put back for one and two trees, Crop off then add, Habitat off then add, Crop undo, and a 3D walk's Clear Mark then Fell, each with its destination, then Approve → Execute with the rack recorded, every tree felled and exactly the Keep volume retained; `knownDisposition` and `heldTrees`; N5 strings refused; unknown after Load; Quick Mark refused; another woodland's `pending/add` and `pending/remove` unchanged.
- Browser (`drive-s2.mjs`, 152/0 at both sizes in round 2; 196/0 after round 3): see the list above.

Code mutations on the API suite (each made in turn, then reverted):

| Mutation | Fails at |
| --- | --- |
| `pending/add` calls `AddPending` directly | "pending/add by hand: back in the extraction rack with KeepForUse" |
| `pending/remove` calls `RemovePending` directly | "before saving: the removed tree's choice is known" |
| the walk's Fell calls `AddPending` | "walk Clear Mark then Fell: back in the extraction rack with LeaveAsDeadwood" |
| the walk's Clear Mark calls `RemovePending` | "walk Clear Mark then Fell: back in the extraction rack with LeaveAsDeadwood" |

Browser mutations (`S2_MUTATE`, run at 1280×720 with `S2_STOP_AFTER` at the section shown): the 2 reviewer mutations, a transparent parent, each of the 5 amounts, the staged and cut strips narrowed and shifted, and all 10 from round 1. All 23 fail at their matching check:

| Mutation | Section | First failing check |
| --- | --- | --- |
| `hide-amounts` (reviewer: stems, income, net, cash display:none) | 4 | 19 visible trees and volume; also income, net and cash |
| `hide-stems` | 4 | 19 visible trees and volume |
| `hide-cost` | 4 | 20 visible contractor cost |
| `hide-income` | 4 | 21 visible timber income |
| `hide-net` | 4 | 22 visible net cash |
| `hide-cash` | 4 | 23 visible cash check |
| `transparent-parent` (contractor metric's parent at opacity 0) | 5 | 42 the Work Plan visibly shows the contractor cost and fee note |
| `narrow-rect` (reviewer: `x0: r.westXM + 3`, a 1 m strip) | 4 | 28 the preview strip as drawn spans the server's edges (35, 36, 0, 80) |
| `staged-narrow` (staged strip 1 m narrower) | 5 | 38 the staged strip is drawn spanning the server's edges |
| `staged-shift` (staged strip 2 m east) | 5 | 38 the same |
| `cut-narrow` (cleared strip 1 m narrower) | 6 | 96 the cleared strip is drawn spanning the server's edges |
| `cut-shift` (cleared strip 2 m east) | 6 | 96 the same |
| `amount` (round 1) | 4 | 20 visible contractor cost (€1.00 …) |
| `fee-hidden` (round 1) | 4 | 24 visible minimum fee highlight |
| `plan-fee-hidden` (round 1) | 5 | 42 the Work Plan fee note |
| `event-during-staging` (round 1) | 5 | 33 staging adds the rack's orders and nothing is felled |
| `no-diag` (round 1) | 4 | 26 the 2.5D preview (the driver then stops on missing diagnostics) |
| `no-preview-mesh` (round 1) | 4 | 26 the 2.5D preview; then 29 drawn |
| `no-staged-mesh` (round 1) | 5 | 37 the 2.5D view marks the staged strip |
| `no-cut-mesh` (round 1) | 6 | 95 the cleared strip drawn from engine state |
| `no-snag-mesh` (round 1) | 8 | 127 the Habitat lens marks the engine's snags |
| `spacing-hidden` (round 1) | 7a | 105 the visible spacing advice |

## Repair round 3 (independent review of `79b3d8fe` NEEDS CHANGES; final bounded repair)

Each item was reproduced on `79b3d8fe` first. The page items used one Playwright script against the current server, with the nine page files this round changes served from `git show 79b3d8fe8:…` by request interception (no copied tree), then the same script on the current page. The helper item ran the old and new helpers on the same value hidden seven ways. The script and its logs are scratch evidence outside the repository.

| Item | Reproduced on `79b3d8fe` | Fix |
| --- | --- | --- |
| R3-1. A Keep for Own Use rack tree taken out before a save came back as Sell & Extract after the Load, with no warning, through Fell this tree, the Habitat question, competitor ticks or Put back | Stage, Keep, remove, Save, Load, Fell this tree: no question, and the server held the tree as Sell & Extract | Save format and Policy A unchanged. One shared page step (`commands.js` `askRackChoice`, `store.js` `unknownRackChoices`) runs before Fell this tree, competitor ticks and Space, Put back and Extend Treatment's accept put such a tree back. It says the earlier choice was not kept by the save, offers the three destinations with none chosen, and sends nothing until the player confirms. Cancel and Esc send nothing. The Habitat question carries the same choice, so it is asked once. Known destinations keep today's behaviour with no question. The server takes the confirmed destination as an optional `disposition` on `pending/add` and `rackDispositions` on `extend-treatment/accept`. Both accept exactly one of the three names, and only for a tree going back into the staged rack (`RackOrderNotFromRack`, `EconomyDispositionUnknown`; `ExtractionRackScenarioOnly` on other woodlands). Round 4 found that Extend accept checked an entry only when it reached that tree, so a request mixing a valid rack entry with an ordinary tree's entry wrote, then refused (see Repair round 4). Held trees report `knownDisposition` too (additive) |
| R3-3. The browser driver clicked through a changed question | Its `dialogAsks` recorded a mismatch as a failed check and then returned, and the caller clicked the dialog's button | `dialogAsks` now compares identity, title, text (exact, or an anchored pattern) and visible buttons. Any difference stops the run before anything is clicked, and checks that the server is unchanged. Round 4 found one gap: the felling choice inside a question was only a soft check, so a changed Habitat timber question was clicked through (see Repair round 4). It is used for every question the driver meets: Approve after a Load, both Habitat questions, the felling choice question, Advance Year's consent question and the 3D-walk dialog. `dialogIs` checks the Saved games dialog, and the Load question inside it is compared word for word before Load is clicked |
| R3-4. The visibility helper accepted hidden text | It passed a value under `clip-path: inset(100%)`, with transparent colour or text-fill, under a collapsing transform, or under another element; it caught `font-size: 0` only because the box collapsed | The helper still checks layout, opacity (now ≤ 0.05 counts as hidden), visibility, the viewport and scroll clipping. It also judges what is painted. For each text run in view it requires a font size of at least 6 px, text and text-fill colours above 0.1 alpha, a text box of at least 2 × 4 px, and that the topmost element at the run's centre is the element or one of its descendants. That hit test runs with pointer-events forced on, through a constructed style sheet, because the page's CSP forbids injected `<style>`. Screen-reader-only text and parts that are not rendered are not judged. The driver logs why a value is not shown. On the unmodified page it found one real case: under the 3D-walk lock the alert is covered by the walk dialog, so that check now asserts the walk dialog exactly |
| N6. The after-Load warning came back for newly staged work | Load a plan with one order, remove it, add another tree: the note showed again | The Load records the orders it restored. The note counts only those still in the plan, and ends for good once none is left (`dialogs/saves.js`) |
| N7. An approved partial rack said a removed tree "has other work" | Approve a partial rack: "One removed tree has other work in the Work Plan now" | While the plan is approved the server lists no returnable or held trees, so nothing is said about why a tree is missing (`panels/extraction-rack.js`) |
| N8. Advance Year said "both racks" on a three-rack woodland | Scenario 2's question heading was "Advance one ecological year (both racks)", its button said "both racks", and its spoken label said "(all racks)" | `advanceYearLabel`, `advanceCancelLabel` and `rackScopeWords` in `commands.js` give "all 3 racks" for the heading, the button, the text and the spoken label; one rack says "the rack". Two-rack woodlands use the shared labels exactly as before |
| N9. Extend Treatment's rollback made an unknown destination known | Shown by the API mutation `n9-rollback-remembers` (below): the rollback check fails when the old `RemoveFellOrder` undo is put back | The rollback undoes the Fell of a tree whose destination was unknown before Accept with the engine's `RemovePending`, which remembers nothing; known ones still use `RemoveFellOrder` |

### Mutation proof (round 3)

API code mutations (each made on the committed tree, run, then that one file restored with `git checkout`):

| Mutation | Fails at |
| --- | --- |
| `n9-rollback-remembers` (rollback uses `RemoveFellOrder` for every Fell) | "Extend rollback: an unknown destination stays unknown" |
| `add-ignores-confirmed-destination` (`pending/add` drops the `disposition`) | "Habitat: designation removed and back in the rack as Keep for Own Use; the rack is whole" |
| `held-known-missing` (held trees report no `knownDisposition`) | "before saving: the removed and the held tree both carry their known Keep for Own Use" |

Browser mutations (`S2_MUTATE`, 1280×720, `S2_STOP_AFTER` as shown). Round 3 rewrote the visibility helper, so all 23 earlier mutations were run again. All 36 fail at their matching check. The helper's reason is logged beside each value mutation.

| Mutation | Stop | First failing check |
| --- | --- | --- |
| `font-size-0` (cost value) | 4 | 20 visible contractor cost (font size 0px) |
| `clip-path` (`inset(100%)`) | 4 | 20 the same (covered or clipped) |
| `transparent-colour` | 4 | 20 the same (transparent text) |
| `text-fill-transparent` (`-webkit-text-fill-color`) | 4 | 20 the same (transparent text) |
| `opacity-0` on the value | 4 | 20 the same |
| `opacity-0-parent` | 4 | 20 the same |
| `display-none` | 4 | 20 the same |
| `collapse-transform` (`scale(0.01)`) | 4 | 20 the same (collapsed text box) |
| `covered` (an element laid over the value, pointer-events off) | 4 | 20 the same (covered or clipped) |
| `habitat-heading-changed` | 6 | 85 the Habitat question is not exactly as expected; 86 confirms nothing was clicked and the server is unchanged; the run stops |
| `rack-choice-hidden` (the question's warning text transparent) | 6 | 72 the felling choice question is not shown as expected; the run stops |
| `rack-choice-bypassed` (the page never treats a destination as unknown) | 6 | 72 no felling choice question opens; the run stops |
| `n6-note-returns` (round 3 rule undone) | 8 | 144 N6 |
| `n8-all-racks` (count dropped from the wording) | 8 | 134 N8 |
| `hide-amounts`, `hide-stems` | 4 | 19 visible trees and volume |
| `hide-cost`, `amount` | 4 | 20 visible contractor cost |
| `hide-income` / `hide-net` / `hide-cash` | 4 | 21 / 22 / 23 |
| `narrow-rect` | 4 | 28 the preview strip as drawn spans the server's edges |
| `fee-hidden` | 4 | 24 the minimum fee highlight |
| `no-diag`, `no-preview-mesh` | 4 | 26 the 2.5D preview |
| `transparent-parent`, `plan-fee-hidden` | 5 | 42 the Work Plan contractor cost and fee note |
| `event-during-staging` | 5 | 33 staging adds the rack's orders and fells nothing |
| `no-staged-mesh` | 5 | 37 the staged strip is marked |
| `staged-narrow`, `staged-shift` | 5 | 38 the staged strip is drawn spanning the server's edges |
| `no-cut-mesh` | 6 | 119 the cleared strip drawn from engine state |
| `cut-narrow`, `cut-shift` | 6 | 120 the cleared strip is drawn spanning the server's edges |
| `spacing-hidden` | 8 | 129 the visible spacing advice |
| `no-snag-mesh` | 8 | 164 the Habitat lens marks the engine's snags |

In the first attempt, two of the new mutations did not hide anything, so the driver correctly passed. The cover was placed on the page body while the value scrolled inside its panel. The bypass evaluated `[] && …`, which still ran the real filter. Both were corrected in the driver and then failed as above.

### Known risk accepted by the owner (2026-12-22)

- R3-2: a draft saved by the unreleased internal build `a55dc2b0` can still cut a rack without recording it. The current build can no longer produce such a draft. The owner accepts this risk explicitly; it was not changed in round 3.
- The owner decided that Scenario 1's History panel stays optional before Continue. Wave 1 is not reopened.

### Tests added in round 3

- API (`ScenarioTwoApiTests.cs`, Scenario 2 block 232 → 268 checks), the owner's regression. On a fresh Scenario 2 woodland with the 10 m rack: Keep on three trees. Remove one, and remove one more and mark it H. Before the save both carry a known Keep. Save → Load: both unknown. A loose destination ("0") and a destination for a tree outside the rack are refused with nothing changed. `return-orders` and `pending/add` with the confirmed Keep put each back (the Habitat one after its designation is removed), and the rack is whole. The quote keeps exactly those trees. Approve → Execute records the rack with every tree felled and the retained volume equal to the Keep volume. Also: Extend rollback keeps a known Keep known and an unknown destination unknown (N9); another woodland refuses a `disposition` (`ExtractionRackScenarioOnly`).
- API (`ScenarioOneApiTests.cs`, its harness 49 → 67 checks for both fresh starts): Extend accept with a loose, incomplete or unrelated `rackDispositions` entry is refused and changes nothing. (These single-entry cases did change nothing; round 4 covers the mixed request that did not.)
- Browser (`drive-s2.mjs`): the owner's regression. Three rack trees are taken out before saving: a Keep tree, a Leave tree, and a Keep tree then marked H. Before saving, the server knows each destination. After the Load it knows none, and Put back's note says the choices were not kept. Fell this tree on the Keep tree shows the question, checked exactly and VISIBLY, with three destinations, none chosen and confirm disabled. Cancel sends nothing and the server is unchanged. Asking again and choosing Keep makes the server hold Keep. Put back on the Leave tree asks and the server holds Leave. Fell this tree on the H tree shows the Habitat question carrying the choice, and the server then holds Keep with the designation removed. The quote keeps both confirmed trees, and Execute retains exactly the Keep volume. A known destination still gets no extra question (the Habitat question shows no choice; Fell this tree asks nothing). N6 (Load, remove the loaded order, add another tree: no note), N8 (the 3-rack heading, text, button and spoken label; Keep orders changes nothing; Scenario 1's label unchanged).

## Repair round 4 (final review of `15e0e9a7` NEEDS CHANGES; four owner-authorised fixes)

| Item | Shown on `15e0e9a7` | Fix |
| --- | --- | --- |
| R4-1. A refused Extend accept could still change state | The new API test on the old code: a real preview that fells a rack tree with a remembered Keep, and a request naming Sell & Extract for it plus an entry for an ordinary proposed tree outside the rack. Refused as `ExtendTreatmentNotApplied`, but the view and fence changed (revision 103 → 171) and the tree's remembered destination became Sell & Extract | `MultiApi.ExtendTreatment.cs` checks every entry before the first write: its parts, an exact name, no second, different destination for the same tree (`RackDispositionConflict`), a tree this proposal fells, Scenario 2 (`ExtractionRackScenarioOnly`), and a tree the staged rack would take back (`RackOrderNotFromRack`). A refusal there changes nothing, the fence included, so the preview stays valid. If a later step is still refused, the rollback puts back what each rack tree remembered before Accept, known or unknown, never the attempted destination (two small session helpers in `WorkingMixedForestRackOrderChoke.cs`); the revision may move in that case. Ordinary accepts and accepts with valid destinations behave as before |
| R4-2. The browser driver clicked through a changed Habitat Tree timber question | The Habitat variant's choice was a soft check after `dialogAsks` | `choiceAsks` in `drive-s2.mjs` is a hard gate before any click: the destination text, the legend, exactly the three offered destinations, nothing chosen and the confirm button disabled; or, for a known destination, no choice and the confirm button ready. A mismatch stops the run and checks the server is unchanged. Used at every place the driver meets the rack timber choice: Fell this tree (twice), Put back, the Habitat variant and the Habitat question with a known destination |
| R4-3. Invisible income and net cash passed | Opacity was judged only on the value and its ancestors, so a transparent child span or `filter: opacity(0)` passed | Each text run's opacity is the product of `opacity` and every `filter: opacity()` along its own path to the root; 0.05 or less is not painted. The element walk counts `filter: opacity()` too. All earlier checks stay |
| Handoff wording | It said a rack and a thinning cannot share a plan, and that Extend Treatment's proposals cannot include staged rack trees | Both corrected above; the stop-on-changed-question and refusals-change-nothing claims are qualified to match the code |

### Tests added in round 4

- API (`ScenarioTwoApiTests.cs`, Scenario 2 block 268 → 377 checks; the count includes each route call's status check). On a fresh Scenario 2 woodland: stage the 10 m rack, keep one of its orders and remove the rest, add a 35-tree thinning in the next management rack (so the rack and the thinning share the plan), preview Extend Treatment from that sample so its proposal fells a removed rack tree before an ordinary removal, give the rack tree a remembered Keep and preview again. The reviewer's request is refused (`RackOrderNotFromRack`) with the whole view and fence identical, Keep still remembered, and the tree later returning as Keep in the quote. A conflicting duplicate is refused with nothing changed. A valid accept with Leave as Fallen Deadwood works. On a custom woodland a destination is refused (`ExtractionRackScenarioOnly`) with nothing changed, and an ordinary accept still works. The rollback after an attempted Sell & Extract puts back a known Keep, and leaves an unknown destination unknown.
- Proof on the old code: with only the test added on `15e0e9a7`, the run stops at "Extend accept: a destination for an ordinary proposed removal is refused before anything is written (ExtendTreatmentNotApplied)".
- Browser (`drive-s2.mjs`, 196 → 198 checks): the gate replaces two soft checks and adds the Put back, Fell-again and known-destination gates.

### Mutation proof (round 4)

Browser mutations (`S2_MUTATE`, 1280×720), at the round 4 head:

| Mutation | Stop | First failing check |
| --- | --- | --- |
| `income-child-opacity-0` (the reviewer's case: the timber income's contents wrapped in a span with opacity 0) | 4 | 21 visible timber income (transparent along its path) |
| `net-filter-opacity-0` (the reviewer's case: `filter: opacity(0)` on the net cash value) | 4 | 22 visible net cash |
| `habitat-choice-changed` (the Habitat question's timber wording replaced after it opens) | 6 | 88 the felling choice is not exactly as expected; 89 confirms nothing was clicked and the server is unchanged; the run stops |
| `habitat-choice-preselected` (Sell & Extract already ticked) | 6 | 88 the same; 89 the server is unchanged; the run stops |
| `covered`, `clip-path`, `transparent-colour`, `opacity-0-parent` (round 3, re-run) | 4 | 20 visible contractor cost |
| `rack-choice-hidden` (round 3, re-run) | 6 | 72 the felling choice question is not shown as expected; the run stops |
| `habitat-heading-changed` (round 3, re-run) | 6 | 87 the Habitat question is not exactly as expected; the run stops |
| `rack-choice-bypassed` (round 3, re-run) | 6 | 72 no felling choice question opens; the run stops (73 records that the page had already sent the order) |

The other round 3 mutations were not re-run in round 4.

## Known limits and untested

- Not run on Windows, WebView2 or Unity. The 3D walk lock was exercised through the bridge lock route only.
- Play beyond Year 1 was not driven in the browser. Longer runs rely on the engine suites.
- Keyboard-only and screen-reader use of the chooser are not separately tested. Position buttons keep focus after a choice and carry accessible names.
- The preview strip is drawn on the ground under the canopy. The tree rings carry most of the preview.
- The existing Approve button wording reads "… — 0 trees felled · N orders" for a pending plan. That is existing wording and was not changed here.
- The Scenario 1 Continue problem (N2) is unchanged; it is older than this work. In one driver run, choosing Scenario 1 (Continue) with a Woodland Builder preset woodland open opened the New woodland dialog; the driver's other-woodland check therefore runs last, after the Scenario 1 check.
- The browser driver exercises the return routes on the 34 m rack, and the API suite on the 10 m rack. The engine suite reads the returnable trees at all nine positions and returns orders on the 10 m rack.
- Extend Treatment and the 3D walk use the same choke point. The walk's Fell and Clear Mark are tested through the bridge API. Extend Treatment's proposals can include staged rack trees: round 4's API test stages a rack, adds a thinning and previews a proposal that fells a rack tree, then accepts and refuses through the route. The browser driver does not drive Extend Treatment.
- Announcements are checked as the page's screen-reader text (`#announce` is a polite live region, not shown on screen); the shown notes, dialogs and values are checked for visibility.
- The remembered destination of a removed rack order lasts only for the session. After a Load or a restart it is unknown. The page then asks for it before the tree goes back (round 3), except in the 3D walk. The walk cannot ask without a bridge contract change, so a walk Fell on such a tree brings it back as Sell & Extract. A server restart without a Load is the same case.
- The felling choice question for Extend Treatment's accept is wired, and the server side is tested with a rack tree (round 4), but the page's question for it was not driven in the browser. `commands.js` still holds an older `onExtendAccept` that nothing imports; the live button uses `panels/work-plan.js`, which asks.
- When several trees with unknown destinations go back at once (Put back, a competitor batch), the question offers one choice per tree. The browser driver exercises it with one tree at a time.
- The load warning text in the Information toast is not checked by the browser driver (the toast starts collapsed). The Work Plan note and the Approve question are checked.
- The Shortcuts card lists the two Demo 1 lenses. In Scenario 2, Shift + 3 and Shift + 4 still pick Harvesting and Habitat.
