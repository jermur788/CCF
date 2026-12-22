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

NEEDS CHANGES
