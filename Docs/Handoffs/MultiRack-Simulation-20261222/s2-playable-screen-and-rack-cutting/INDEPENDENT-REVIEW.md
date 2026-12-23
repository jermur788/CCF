# Wave 2 independent review

## Round 1

Reviewed `c9bb693270093d75d75b10164a673b5999e18ab7` against `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` (confirmed ancestor). Reviewer model was codex/gpt-6.3-astra at medium effort. The work under review stayed unchanged.

## Blocking findings

### B1. Edit plan discards the entire approved rack

Start Scenario 2, add the 10 m position, set R1-3 to Leave as Fallen Deadwood and R1-11 to Keep for Own Use, approve and choose Edit plan. The server went from 33 approved orders to zero approved and zero pending. A long warning listed every missing order. Both choices were lost.

In `src/Ui/multi/commands.js`, Edit plan cancels approval first and then sends individual orders to `pending/add` (lines 1039 and 1138). The first request returns HTTP 409 with `RackReasonReserved`. The engine deliberately rejects this reserved reason in `MultiAreaContinuation.Commands.Fell.cs` line 20. Preserve the plan before any destructive cancellation. If a safe return to draft is unavailable, refuse the edit up front. Keep the engine guard.

### B2. Undo removes a Crop Tree mark without putting the rack order back

Stage the same rack, find R1-3 in the Tree tab, press C, choose Remove Fell Mark & Set as Crop Tree, then press Z. The crop mark disappears. The server still has 32 orders, down from 33, and no crop mark. The page says “Nothing changed”. Executing the incomplete plan now counts as ordinary thinning.

In `main.js` lines 3901–3912, undo removes the crop mark before `restorePendingFell` in `commands.js` tries the same forbidden individual addition. I saw the same 409. Restore the complete prior state or leave the crop mark intact and explain why.

### B3. Loading silently changes timber destinations to Sell & Extract

Stage the 10 m rack with the two choices above. Save while pending and save again after approval. Reopen the page against the same live server and observe both choices still present. Load either slot. All 33 orders are pending with no non-sale choices. The prominent alert says to review and approve. It does not disclose that the destinations changed.

I also saved an approved mixed plan with an extra thinning order, restarted the server, loaded, reapproved and executed. Both non-sale choices became sales and retained timber was 0.000 m³. The rack was recorded. This can sell timber the player meant to keep or leave for habitat.

Returning approvals to draft and clearing choices is existing Policy A in `src/Core/Saves/EconomyFeatureBlockCodec.cs` lines 318–332. The player-facing defect is silent substitution in this new workflow. Respect that policy and explicitly warn before saving and on return to a draft, with a clear opportunity to review destinations before approving. The current load text in `multi/dialogs/saves.js` and the rack note omit this consequence.

### B4. Required browser checks pass with broken prices, highlights or drawing

In a scratch copy of the browser journey, choose 34 m. Immediately before the price assertions, set the visible contractor amount to €1.00 and hide the minimum fee span, keeping the data attributes. Before the Work Plan fee check hide the contractor metric and floor highlights. All 30 assertions through staging still passed, including 16, 17 and 28. I verified the changed visible text and the hidden metric. The unmodified page showed the correct values in my independent checks.

In `tests/s2-playable-screen/drive-s2.mjs` lines 289–299 and 339–344, assert the visible amounts and highlight against the quote. Other false positives found by inspection in that driver follow.

- Line 319 compares two event counts both read after staging. An event added during staging would be in both. Capture the count and living trees before the click and compare afterwards.
- Line 321 accepts missing diagnostics because undefined differs from null. Lines 361, 617 and 628 check a list filled before mesh creation in `extraction-rack-overlay.js` lines 70–73. Return no mesh for the cut strip and the list still reports one cut. Assert successful drawing and the strip bounds after execution, reload and restart.

## Notes

- **N1. Preview persists outside the chooser.** Choose 54 m, switch to Tree and Habitat. The 52–56 m preview remains. In the insufficient-cash journey, choosing the blocked 14 m position and advancing a year left orange rings over the top-down Habitat view at both sizes. They can look like active work. Clear or label this preview when leaving the chooser. It did clear on woodland change.
- **N2. Continue can open an empty starter.** Reach the first rack exercise in Scenario 1 with the opening walk marks, save, start Scenario 2, then choose Continue Scenario 1 directly. The lesson resumed at the same step on a fresh stand with none of the three walk marks. Loading the Scenario 1 slot first and then choosing Continue restored the step and marks. The save was intact. Explain this distinction in the menu.
- **N3. First activation can be missed.** Immediately send Enter to the focused Scenario 2 button as the intro closes. In two automated attempts the menu stayed open for 11 seconds. Waiting one second before Enter worked. I did not establish the cause or reproduce this at ordinary reading speed.

## Verification and limits

- All three Release builds (solution, UI, LauncherHost) had zero warnings and errors. The graph passed with 51 modules. Scenario2 passed 21/21. The pinned DLL hash matched before and after. The diff covered 27 permitted files, passed whitespace checks and showed no personal names, emails or home paths. No existing test assertion was removed or relaxed. The bridge inventory adds the two routes.
- The first combined run was interrupted. The complete rerun of the supplied real Chromium journey passed 69/69 at 1280×720 and 69/69 at 1920×1080. I inspected screenshots at both sizes including the money strip, preview, plan, cleared rack and Habitat views. I saw no horizontal overflow or top-row collision. The journey covered the stale fence, active walk lock, Crop Tree, partial execution, cash refusal, history and executed save round trip.
- Separate server probes passed 28 checks covering staging, repeat refusal and approved cancellation at all nine centres, then a second cut. A separate Habitat Tree check passed. Survey inspection refused staging with HTTP 409. I restarted the server for pending, approved and executed saves. The complete rack survived execution and reload.
- Independent Chromium checks matched all nine sets of preview tree positions, volumes, net amounts and minimum fees with the server. I used Enter for the launch, chooser, positions and stage action. Cancelling an unsaved replacement preserved the choices. Switching to a Builder woodland cleared money and rack overlays. Loading back restored Scenario 2 without a tutorial. I exercised Scenario 1 with the launcher test stand-in for the opening walk.
- I advanced 12 years. All three map comparisons matched every standing tree ID and position in years 1, 5 and 12 (76, 180 and 213 respectively). Fallen counts were 0, 28 and 106. I checked standing and fallen Inspector samples and saw a server record progress from fresh to early decay. I found no new client mortality, decay, pricing or rack eligibility calculations. The page subtracts supplied endpoints to display length and counts to describe missing orders. It draws the supplied strip edges and decorative wheel tracks.
- I did not run Unity, Windows or WebView2, every switching permutation, every keyboard path, literal rapid double-clicks, full decay to disappearance, crash injection, damaged slots, historical save fixtures or the longer suites supplied by the coordinator. I did not independently compare every legacy payload byte or every ledger amount. The fee mutation was exercised in the browser. The event and mesh failure examples are source analysis.

Round 1 verdict: NEEDS CHANGES (superseded by round 2)

## Round 2

Reviewed `a55dc2b0cd2ba6014017d6f3e2d7ca664203c9e8` against round 1 at `c9bb693270093d75d75b10164a673b5999e18ab7`. Reviewer model was codex/gpt-6.3-astra at medium effort. The review focused on the 18 repair files and the paths they affect. All custom probes ran in scratch space.

### Disposition

- **B1 fixed.** Edit plan returned all 34 orders at 10 m and all 62 at 34 m, including the extra thinning order and five non-sale choices. The mixed engine test below also preserved the executor and the quote.
- **B2 original Crop Tree undo fixed. Other ways of returning orders still fail.** At both positions Z restored the rack reason, tree and destination together. Removing a tree, pressing H and then Z twice also worked at 34 m. See R2-1 and R2-2.
- **B3 partly fixed.** The warning before saving, the initial draft warning and the chance to review are present. The warning becomes false after review. See R2-3.
- **B4 partly fixed.** The original failures are detectable. Two further mutations still passed. See R2-4.
- **N1 fixed.** The 52–56 m preview disappeared on leaving the Work Plan. Lens changes and advancing a year with a blocked position also cleared the preview. N2 and N3 were outside this repair.

### Blocking findings

#### R2-1. Confirming a Habitat Tree removal can cut the whole strip without recording a rack

At 10 m remove a pending rack tree, press H on that tree, choose Add to Fell Plan and confirm “Remove designation and add to Fell Plan”. There are 33 pending orders again. Only 32 carry the rack reason. The returned tree says “Owner-selected felling”. The chooser incorrectly says a Crop or Habitat Tree is still kept. Approve and Execute produced one work event and zero extraction racks. The player has paid for the cut and lost the trees.

`multi/commands.js` line 340 sends ordinary felling after removing the Habitat designation. The direct tree button checks for a rack return at line 751. Check the same eligibility after the unmark and preserve the existing failure recovery. The competitor path at line 736 also calls the ordinary sequence directly and needs checking. The chooser should only claim a retained mark when one exists.

#### R2-2. Put back silently turns kept timber into a sale

Stage 10 m, choose Keep for Own Use on R1-3, remove that order and click “Put the removed tree back”. The server now has all 33 orders and zero non-sale choices. The message says the rack is complete again. There is no warning that the destination changed. No save or load was involved. Z preserves the choice.

`multi/commands.js` lines 751 and 792–796 supply only the area and tree. The return request defaults to Sell & Extract. Preserve known choices on return or make the reset clear before the player commits to it. Test non-sale trees on both manual paths and on the multi-tree button.

#### R2-3. Approve asks the player to confirm a different plan

Save a 10 m rack with R1-3 set to Leave as Fallen Deadwood and R1-11 to Keep for Own Use. Save both pending and approved. Restart, load either, choose Approve, then Review choices first. Set the same two choices again. The Work Plan still says every job is now Sell & Extract. Approve asks “Approve with every felling job as Sell & Extract?” again. Choosing Approve as shown actually froze Leave and Keep. Both executions retained 0.329 m³. The player can proceed only by accepting a false statement.

`multi/dialogs/saves.js` lines 85–88 check the session and presence of pending orders. Neither a review nor a destination change clears the flag. `multi/main.js` lines 2952–2974 repeat the same text. Tie the message to the loaded work and current quote, clear it when appropriate, and check the second Approve explicitly. The supplied driver accepts the repeated question automatically.

The question also appeared for an ordinary, all-sale, one-tree thinning draft in a custom Money-on woodland. Create the woodland, add one ordinary order, save, load and select Approve. This adds a confirmation outside Scenario 2. Neither the Scenario 1 starter nor a Money-off custom woodland showed it. After successful approval and Edit plan the question stayed away. Keep the new behaviour within the authorised scope.

#### R2-4. The visible quote and actual strip bounds can still be wrong in a passing test

In a scratch copy of `tests/s2-playable-screen/drive-s2.mjs`, choose 34 m and make these changes. The combined run passed all 40 checks through section 5.

- Before reading the visible amounts, set `display:none` on the elements with `data-rack-cut-net`, `data-rack-cut-income`, `data-rack-cut-cash` and `data-rack-cut-stems`. Playwright confirmed the net amount was invisible. Check 19 passed. Only cost gets a visibility check. Hidden elements can still return their text. Check each amount's visibility. A transparent parent of the contractor metric also escapes the current child-only opacity check.
- Intercept `extraction-rack-overlay.js` in Chromium and change `x0: r.westXM` to `x0: r.westXM + 3` in `rectOf`. This sends a 1 m strip to the mesh builder. Checks 25 and 34 still report all four correct edges. Lines 70–82 copy the server bounds into diagnostics independently of the rectangles used to draw. Check the geometry submitted for drawing or the resulting mesh. The executed strip uses the same helper and reporting pattern.

### Notes

- **N4. Last-order undo is unavailable.** Remove all but one order from a 10 m rack, remove the last and request its return. The route returned 409 RackNotStaged because the reason is gone. The removal message still suggests Z. The player can stage the rack again. Explain this boundary without weakening the engine guard.
- **N5. Invalid destination strings.** Remove one order, then send `return-orders` with its identifiers and a fresh fence. “Burn” was refused. “SellAndExtract, KeepForUse” returned 200 and selected Keep, and “0” returned 200 and selected Sell. The normal buttons do not produce these strings. Consider accepting only the three named values in `MultiApi.ExtractionRack.cs` lines 59–62.

### Checks and limits

- All three Release builds passed with zero warnings and errors. Scenario2 passed 27/27, UnityBridge 823 checks and Phase1.Save 126/126. The bridge build initially collided with the UI build and passed on rerun. The pinned DLL hash matched before and after. All 31 files since the Wave 2 base were permitted. Whitespace checks passed. I found no personal names, emails or home paths in the additions. I found no existing assertion weakened.
- Six focused engine cases passed with the mixed case expanded to require a real scheduled prune and a Scots pine planting alongside clearance, thinning and rack work. I checked save decoding before and after approval and after Edit plan, reapproval, the final cash balance against the quoted change and a reload after execution. The original nine-position test found exactly the removed trees eligible in every strip. Duplicate, dead, outside, retained, surplus, bad destination, mixed valid/invalid batch and stale requests left the root unchanged.
- For each return route three simultaneous requests with one fence yielded one 200 and two 409s. Another replay failed. Walk and survey locks both refused both routes with 409. I compared the live views after refusal. Truncating a primary slot to 101 bytes returned JsonInvalid without changing the live view. A restart and backup recovery restored the complete 33-order draft.
- Unmodified Chromium runs passed 104/104 each at 1280×720 and 1920×1080. Scratch runs detected the €1.00 price and hidden minimum at 19/20, a persistently hidden contractor metric at 38, execution during staging at 31, absent diagnostics at 22, no staged mesh at 33/34 and no cut mesh after execution. Removing diagnostics and injecting execution also caused later driver exceptions after the matching failures. The 10 m mixed journey stopped waiting for chooser options after the Habitat case. A separate run reproduced it through execution.
- Ordinary plan controls passed 20/20 in Chromium across the Scenario 1 starter, Scenario 2 and custom woodlands with Money on and off. I checked Edit plan, Crop swap undo, Habitat marking and undo, and a middle click on the map. The first scratch runs waited for the Scenario 2 preset in other woodlands. I corrected that test condition for the complete run. Quick-mark passed 7/7. Shortcuts passed 53/55 with the same T02 and T04 failures on the supplied base.
- I did not run Unity, Windows, WebView2, a real process crash during a write, every historic save, a forged save or a separate competitor batch on a rack tree. I found no living tree inside a valid staged strip that had been omitted at staging. I did not inject a new tree into a live root. I did not rerun every supplied mutation after reload or all longer suites. The launcher used the test walk stand-in.

Round 2 verdict: NEEDS CHANGES (superseded by round 3)

## Round 3

Reviewed `79b3d8fe8d6dca558adf205907619c301737c1d1` against `a55dc2b0cd2ba6014017d6f3e2d7ca664203c9e8` with codex/gpt-6.3-astra at medium effort. The review covered the 20 repair files, affected controls and older drafts. The only repository edit was this report.

### Round 2 findings

- **R2-1 fixed for new additions.** At 10 m and 34 m, Habitat confirmation and competitor selection returned the tree to the rack with the correct choice. The chooser distinguished retained trees from simple removals. Older drafts still need attention below.
- **R2-2 partly fixed.** Known destinations survived individual and group returns, Crop and Habitat undo, changed choices between removals, and Edit plan. Put back warned when a destination was unknown. Two other manual routes still give no advance warning.
- **R2-3 original failures fixed.** After loading, Review choices first ended the note and question. A destination change also ended them. The second Approve froze the mixed choices without another question. I saw a separate issue when replacing all loaded work.
- **R2-4 partly fixed.** The previous hidden rows and narrow rectangle are now detectable. I found gaps in the visible price and dialog checks below.
- **N4 fixed.** Removing the last order at 10 m, 34 m and 50 m explained how to stage again. Z restored nothing.
- **N5 fixed.** At 10 m and 34 m the return route rejected Burn, 0, the comma-separated pair, wrong case and trailing space without changing the view. Each exact destination worked.

### Blocking findings

#### R3-1. Two manual returns still give no warning of a sale

Stage 10 m, set R1-3 to Keep for Own Use, remove the order, mark the tree with H, save and load. Choose Approve then Review choices first. Select R1-3 in Tree and click Fell this tree. The confirmation explains removal of the Habitat designation and says nothing about the destination. Confirm it. The order is back as Sell & Extract. Remove it again, save the partial rack without the designation, load, review and use Fell this tree again. This time there is no question at all. The Tree panel and button gave no warning in either case. I repeated both at 34 m with R2-4.

The removed tree is outside the plan the player just reviewed. The Put back warning is inside a different panel and is unavailable for a held tree. The later announcement comes after the click. Show the unknown destination at the action, including the Habitat question. See `multi/panels/inspector.js` around line 235 and `multi/commands.js` around line 281.

#### R3-2. A saved round 2 plan can still clear the entire strip without recording it

On the previous build follow R2-1 through Habitat confirmation, then save before approval. Load that draft on this build. At 10 m there are 33 orders for the strip, 32 with the rack reason and one ordinary order. The server offers no returnable or held tree. Approve and Execute cut 33 trees and recorded zero racks. At 34 m the same happened with 61 orders, 60 carrying the reason. I reproduced this with valid v3 slots made by the engine using the earlier RemovePending and ordinary AddPending sequence, then loaded through the real server. I did not edit save JSON.

The partial warning correctly says no rack will be recorded. The adjacent options message still directs the player to approve and execute the rack. Opening a save does not run the new add check. Identify the conflicting ordinary order and give a safe way to correct it before execution. I confirmed in Chromium that removing the ordinary order and then using Put back repairs both drafts. Preserve intentional partial thinning and the existing save policy.

#### R3-3. The driver accepts a changed question after detecting it

In a scratch driver at 10 m, immediately before the Habitat dialog check, change the open dialog's heading to “Sell all timber instead?” without changing the button IDs. Check 75 reported the mismatch. The driver then clicked Remove designation and add to Fell Plan. Checks 77 and 78 confirmed that it actually removed the designation and restored the order. The run is marked failed but the unexpected action still happens.

In `tests/s2-playable-screen/drive-s2.mjs`, `dialogAsks` around line 290 throws only for an absent dialog. A failed check of identity, title, buttons or text must stop the run before either caller clicks.

#### R3-4. Invisible quote values still pass the required checks

Choose 34 m in a scratch driver. Immediately before reading the amounts set the following styles on the three existing value elements. No text or data attributes need changing.

| Element | Style | Result |
| --- | --- | --- |
| `[data-rack-cut-stems] dd` | `font-size: 0px` | Check 19 passed with 61 trees and 24.981 m³ |
| `[data-rack-cut-income] dd` | `clip-path: inset(100%)` | Check 21 passed with €1,741.82 |
| `[data-rack-cut-net] dd` | `color: transparent` | Check 22 passed with −€758.18 |

Chromium returned those computed styles and the visibility helper returned true for each. The boxes still occupy space and `innerText` still contains the numbers. Verify the painted values, including the text size, colour and clipping. A separate run with only these three changes passed all 32 checks through section 4. The unmodified page showed the expected amounts.

### Notes

- **N6. An old load warning follows new work.** Load a rack reduced to one order, remove that order, then stage a fresh rack without reviewing the old one. At 10 m and 34 m the note and Approve question reappeared. The new orders really were all sales, so the player could proceed truthfully. The explanation about loading now refers to a different plan.
- **N7. The approved partial rack invents other work.** At 10 m remove one order, add nothing else, approve and open the chooser. It says the missing tree has other work. The server omits returnable and held lists during approval. The page treats the difference as trees with other work. The warning about thinning remains correct.
- **N8. Advance Year uses two different rack counts.** Stage 10 m or 34 m and press Advance Year. The heading and destructive button say “both racks” in this three-rack woodland. The body says all racks and lists them. Keep orders preserved the draft. Confirming cancelled the work and cut nothing. These labels are shared with the base.
- **N9. Forced Extend Treatment rollback changes unknown to known.** Remove a Keep order, save and load. In a scratch harness add it as the first Extend step, force a refusal with a duplicate next step and invoke the real `UndoSteps` on the successful step. The pending count returned to 32 or 60 but the unknown destination became a known Sell & Extract. The revision advanced by two. With no load the original Keep survived and the revision advanced by three. The normal preview did not generate duplicates, so this is a fault-injection result only. Preserve the pre-command memory if this rollback runs.

### Checks and limits

- All five Release builds passed with zero warnings and errors, covering the solution, UI, LauncherHost, Scenario2 and UnityBridge. Scenario2 passed 33/33. UnityBridge passed 823 checks including the 232-check Scenario 2 block. The test launcher used its walk stand-in. The unmodified Chromium driver passed 152/152 at 1280×720 and 152/152 at 1920×1080.
- The 34 m journey executed 61 orders and retained 1,109,943 cm³. At 10 m the adapted driver executed 33 and retained 924,065 cm³. Both matched the quote after Crop and Habitat changes, competitor selection, direct return and group return. The 10 m run deliberately changed the Habitat heading and omitted the cut mesh. Its only failures were 75, 95 and 96.
- Two additional Chromium runs passed 14 checks each. They confirmed the sale results in R3-1, Advance Year with a staged plan, restaging, last-order removal and approved saves after server restart. Reapplying Keep and Leave after review retained 329,402 cm³ at 10 m and 285,773 cm³ at 34 m. These counts include checks of server outcomes. The text defects above came from separately reading the visible controls.
- Server probes passed 26 destination and year checks, 11 recovery and restaging checks and six Extend Treatment checks. Truncating a scratch primary to 101 bytes returned JsonInvalid and preserved the live view. A restart and backup recovery restored all 33 orders. Cancelling and restaging at the other and same positions did not resurrect an earlier choice.
- For Extend Treatment I left one rack order, added 35 sample orders in another rack and found five proposed rack trees at 10 m and eight at 34 m. A stale key left the full view unchanged. Accept restored their rack reasons and a deliberately changed Keep choice. Returning the remaining trees, approving and executing recorded the full racks and felled all ordered trees. Retained timber was 414,812 and 317,093 cm³ respectively.
- Add, remove, walk Fell and Clear Mark, and Extend Treatment gave identical sampled results on the feature and comparison servers across custom Money on, Money off and the Scenario 1 replica. Each run passed 12 checks. The available comparison build was at `1f5ede76`. Its server and engine sources match the Wave 2 base. The two source differences were browser scripts. Base `multi.css` lines 1559–1561 hide the woodland name through 1599 px for all woodlands. I found no prior assertion relaxed apart from the justified screen-width distinction and the change to mesh precision.
- A further Chromium run passed 34 checks across the Scenario 1 starter, Scenario 2, custom Money on and off, and the two older slots. I checked ordinary add, Edit plan, Crop swap undo, Habitat marking and undo, middle click, invalid destinations and repair of the old drafts. Only Scenario 2 asked the all-sale question. It stayed away after successful approval and Edit plan.
- Mutation runs used scratch copies with screenshots skipped. The earlier hidden rows, wrong cost, hidden fee and transparent contractor parent failed checks 19–24 and 42. A 1 m rectangle failed 28, 29 and 38. Missing staged and cut meshes failed 37–38 and 95–96. Missing diagnostics failed 26 and execution during staging failed 33 and 35. Each then hit a later exception. My extra incorrect income and cash verdict failed 21 and 23. The additional missed cases are R3-3 and R3-4.
- All 35 files since `597871da7a5b84985a3f5d8b2c2dfcbbfde0b263` were permitted. The diff passed whitespace checks. I found no personal names, emails or home paths in the additions. The pinned DLL hash matched before and after. I found no change to the save format, bridge request shapes or the authority of the server over cutting, pricing and eligibility.
- I did not run Unity, Windows, WebView2, a process crash during a write, every historical slot or the longer unrelated suites. I did not compare every payload byte, exercise every shortcut or force an engine failure through an unmodified Extend preview. The older slots reproduce the previous order sequence using the current unchanged save codec. The comparison server was used for API behaviour only.

Round 3 verdict: NEEDS CHANGES (superseded by round 4)

## Round 4 (final targeted review)

G2 acceptance review by codex/gpt-6.3-astra at medium effort. I reviewed the 19 files from `79b3d8fe8d6dca558adf205907619c301737c1d1` to `15e0e9a77789b5a36b5f83f6792432de4903ca82` on `feat/multi-2d-s2-playable-screen-and-rack-cutting-20261222`, including affected callers. The three prior review commits added only this report. No product files changed during review.

### Blocking findings

#### R4-1. A refused Extend Treatment can turn a remembered Keep into a sale

1. Stage 10 m in a fresh Scenario 2 woodland. Leave the first order in place and remove the other 32. Add the first 35 living trees in Rack 2 as ordinary Thinning orders. Save and load. Preview Extend Treatment from Rack 2 to Rack 1 only. Five of the 35 proposed removals belong to the staged extraction rack.
2. On `pending/add` return `MA-A-0163` with `KeepForUse`, then remove it again. Verify its remembered Keep and refresh the preview. Using the current fence and preview key, send `extend-treatment/accept` with two `rackDispositions` for area `MA-A`. Give `MA-A-0163` the value `SellAndExtract` and `MA-A-0173` the value `KeepForUse`. The latter is a proposed ordinary removal outside the extraction rack.
3. HTTP 409 `ExtendTreatmentNotApplied` restores the orders and marks. The plan revision moves from 174 to 242 and the remembered Keep becomes Sell. Return the first tree without an override, as the page does for a known choice. Its quote now credits €27.96 and retains zero of its 414,812 cm³. I also reproduced the change from Keep to Leave. This needs a malformed API request. The normal page sends choices only for unknown trees.

Even specifying only the unrelated proposed removal moved revision 103 to 171, invalidating the preview. In custom two-rack woodlands with Money on and off, eight sample orders and a destination on the last proposed removal, each refusal moved revision 8 to 22. Ordinary Accept without the extra field worked in both.

In `MultiApi.ExtendTreatment.cs` lines 122–158 the early check verifies membership in the proposal. Eligibility for the extraction rack is checked only as each step runs. The inverse command remembers the newly supplied choice. Validate every destination against actual returnable rack trees before the first write, including the woodland check. Test a late invalid entry with a real preview, comparing the fence, known choices and next return as well as orders and marks.

#### R4-2. The driver still clicks through a changed Habitat destination question

At 34 m, after opening the Habitat question for the loaded tree and before check 85, set `#habitat-fell-choice [data-rack-choice-text]` to “Sell all timber instead?”. Check 85 passed, 86 detected the change, then 87 passed because the driver chose Keep, removed the designation and restored the order. The changed text is part of the decision the player is asked to confirm.

In `drive-s2.mjs` lines 391–430, `dialogNow` reads only the first paragraph. The separate check of the destination question at lines 903–910 records a failure and continues. Make the whole question, including the offered choices and initial selection, a hard gate before any click. Verify the unchanged server state on mismatch.

#### R4-3. Two invisible quote values still pass

At 34 m immediately before reading the amounts, wrap the existing contents of `[data-rack-cut-income] dd` in a span with `opacity: 0` and apply `filter: opacity(0)` to `[data-rack-cut-net] dd`. Leave the numbers and data attributes intact. Chromium reported both styles. Checks 21 and 22 passed with €1,741.82 and −€758.18. The isolated run passed all 24 checks through the fee highlight.

In `drive-s2.mjs` lines 106–193 the opacity walk starts at the queried element, missing a descendant holding the text. A fully transparent filter also leaves layout and hit testing intact. Check opacity and filters along each text run's path, or verify the rendered numbers directly. Retain the existing tests for font size, colour, clipping and covers.

### Item decisions

- **R3-1 passes for the 2D return controls.** At 34 m, Fell this tree, Put back and the Habitat question restored the selected destinations after Save and Load. The known cases kept their choices without another destination question. At 10 m I cancelled Habitat after picking Keep and compared the full view. A held Crop Tree could not be felled until unmarked. It then asked with no selection and sent Keep in the return command. Selecting a competitor and pressing Space asked and sent Leave in `pending/add`.
- **Extend Treatment succeeds on the normal path.** The 10 m setup above produced five unknown destinations on the actual Extend tab. Nothing was preselected. A partial selection kept confirm disabled. Escape sent no Accept and left the full view unchanged. One Accept carried all five Keep and Leave choices. The server applied all five. Put back then asked for the remaining 27 and Cancel left the view unchanged.
- **R3-3 partly fixed.** A changed confirm button stopped the run with the server unchanged. The builder's changed heading also stopped. R4-2 blocks acceptance.
- **R3-4 partly fixed.** Zero font size on stems, full clipping on income and transparent net cash failed checks 19, 21 and 22. R4-3 blocks acceptance. I inspected the Chromium screenshot and saw both labels with blank values.
- **N6, N7 and N8 fixed.** The load note ended when the last loaded order left. An approved partial rack suppresses the unsupported explanation about other work, confirmed by source and the before/after reproduction logs. Advance Year names all three racks and preserves Scenario 1's two-rack wording.
- **N9 fixed for unknown choices, incomplete for known choices.** I saw unknown choices remain unknown on a real refusal. R4-1 shows why remembering the attempted choice on rollback is unsafe.
- **API and saves.** Both optional fields carry exact names. Numeric text, trailing space, wrong case and combined names were refused with identical views on both routes. Some invalid `pending/add` values fail request validation with 400 before the 409 domain check. No save codec, version or bridge shape changed. The new API's refusal guarantees fail in R4-1.

### Notes and accepted decisions

- **3D walk, nonblocking for this 2D gate.** The handoff accurately discloses a material risk. A walk Fell after Load can silently restore Sell & Extract. The bridge calls `AddFellOrder` without a destination. Execution still requires approval. Address this before relying on equivalent walk behaviour. I did not run Unity.
- **Duplicate entries.** A valid Extend Accept listing Keep then Leave for the same tree succeeded with Leave. The page generates one entry per tree. Consider rejecting conflicting duplicates when validating the batch.
- **Handoff corrections.** The empty-plan rule applies at staging. The statement under “Engine rules that limit play” that thinning cannot share the plan contradicts the mixed-plan tests. The claim that Extend proposals cannot be steered onto rack trees is also disproved by the reproducible sample above. The handoff's blanket claims about stopping on changed questions and unchanged refusals need qualification until repaired.
- **Owner decisions respected.** The handoff explicitly describes R3-2. A draft from unreleased `a55dc2b0` may cut without recording the rack. This accepted risk did not affect the verdict. Scenario 1 History remains optional before Continue. Wave 1 at `597871da` stays accepted.

### Evidence and limits

- I built the Release UI with .NET 8.0.133 and no incremental compilation, then built UnityBridge.Tests. Both had zero warnings and errors. The module graph passed with 51 modules. UnityBridge.Tests reported 823 checks passed and its Scenario 2 block reported 268. The first unmodified 1280×720 driver process exited 143 after 191 passing checks. A fresh unmodified run passed 196/196 at 1280×720. All review servers and browsers were stopped.
- My completed 10 m API run passed 17 of 20 checks. The three failures were the two changed views and the subsequent sale in R4-1. After reloading the clean slot I tested the Crop mark, mixed Extend choices and group return. Execute recorded one extraction rack, felled 98 of 98 ordered trees, retained the quoted 6,682,227 cm³ and moved cash from €12,000.00 to €11,368.06, exactly the quoted −€631.94. The custom and duplicate probe passed 3 of 5 checks, with both custom refusal comparisons failing. Duplicate handling was observed separately. Initial probe runs assumed 409 for all invalid inputs and omitted discard consent on a reload. I corrected both in the completed run.
- My 1280×720 Extend browser probe passed 11/11. The held-tree run passed its first 10 checks. Changing the button then produced the expected mismatch and abort, with the unchanged-state check passing (11 passed, 2 failed including abort). The combined price and Habitat mutations gave 81 passes and 6 failures through check 87. An additional cover and opacity run gave 22 passes and 2 failures. Both isolated invisible-price runs passed 24/24 despite the blank values. All mutations ran in the page from scratch drivers. Evidence is under `t/w2/review4/` in external scratch storage, especially `third`, `extra.log`, `web`, `held.log`, `mut`, `verify` and `invisible.png`.
- I checked the builder's exact HEAD, acceptance script, logs, reproductions, 36 caught browser mutations and three API mutation failures. The three clean builds, graph 51, Core 538/538, Scenario2 33/33, EconomyDispositions 22/22, Deadwood 57/57, rack suite 75/75, Phase1.Save 126/126, bridge 823 and Scenario 2 block 268, both browser sizes 196/0, continuity 78/0 and final behaviour 49/0 match the recorded results. The 44-file sweep summaries and failure lines matched the base, including ten failing files.
- I did not independently repeat the whole builder matrix, 1920×1080, Unity, Windows, WebView2, old internal drafts, crash recovery or extended play. The launcher used the test walk stand-in. The pinned DLL hash matched. This is a local review commit only. No integration or publication was performed.

Round 4 verdict was NEEDS CHANGES (superseded by round 5)

## Round 5 (focused re-review of the final micro-repair)

Independent review by codex/gpt-6.3-astra at medium effort. I reviewed only the six files in `15e0e9a77789b5a36b5f83f6792432de4903ca82..48863c8da3311415d4a8c56d868d73dae3f61ccb` and their evidence. The review branch adds only this report.

### Decisions

- **R4-1 passes.** Accept validates the entire destination list against the proposal and the staged extraction rack's returnable trees before applying any step. My 10 m Save → Load setup produced 35 proposed removals, five from the extraction rack. I gave `MA-A-0163` a remembered Keep and submitted Sell for it plus Keep for ordinary removal `MA-A-0173`. HTTP 409 `RackOrderNotFromRack` left the entire view identical, including orders, marks, remembered Keep and revision 106. Substituting Leave, sending conflicting duplicates and appending a null entry also left the view identical. The original preview still accepted all 35 removals with four explicit Leave choices and no override for the fifth. Its Keep retained 414,812 cm³ and credited €0.00. Custom woodlands with Money on and off refused the extra destination at revision 8 and accepted ordinary requests.
- **Rollback passes.** The regression checks the remembered Keep directly after the mixed refusal. The supplied old-code logs show the test failing, revision 103 advancing to 171 and Keep becoming Sell. The harness separately runs the real undo code after an attempted Sell for both known and unknown choices. It restores the prior entry or removes it. I found no request that triggers a later refusal after validation. The inverse commands can advance the revision in that injected case, as the handoff explains.
- **Handoff passes.** The empty-plan requirement applies when staging. A planned extraction rack and a thinning can then share a plan, and Extend Treatment can propose removing staged rack trees. My mixed plan confirmed both. The handoff distinguishes API coverage from browser coverage and describes the question checks and rollback limits.
- **R4-2 passes.** I replaced the open Habitat Tree timber question with “Sell all timber instead?” before check 87. Check 88 rejected it. Check 89 confirmed unchanged state and the driver aborted. My separate click listener recorded zero clicks and the full server view matched byte for byte.
- **R4-3 passes.** At 34 m I wrapped the income in a child span with zero opacity and applied `filter: opacity(0)` to net cash. Chromium still reported text containing €1,741.82 and −€758.18. Checks 21 and 22 both failed as intended.

### Evidence, notes and limits

- No blocking findings or regression identified in this delta. The Release solution, UI, LauncherHost and UnityBridge.Tests builds ran sequentially with .NET 8.0.133 and zero warnings or errors each. UnityBridge.Tests reported 823 checks passed and its separate Scenario 2 block reported 377. My HTTP probe passed 18/18. The two parallel unmodified Chromium runs passed 198/198 each at 1280×720 and 1920×1080.
- My combined 1280×720 page mutation run caught 3/3 reproductions. It recorded 86 passes and four expected failures including the deliberate abort. Logs and scratch probes are under `t/w2/review5/`. All review browsers and servers stopped.
- I checked the supplied build, bridge, old-code, browser and 11 mutation logs against the reported results. The first 1920×1080 run timed out after 188 passes during the unchanged section 11. The builder's repeat, four coordinator runs and both of my runs passed. The cause remains unknown. I found no evidence linking that timeout to this delta.
- I did not repeat the wider suites, all 11 mutations, the old-code build, Unity, Windows, WebView2 or packaging. The owner accepts the unreleased `a55dc2b0` draft risk and keeps Scenario 1 History optional before Continue. Wave 1 remains closed. A 3D walk Fell after Load can still silently restore Sell & Extract and remains with the bridge work. This review is local and does not establish integration.

APPROVED
