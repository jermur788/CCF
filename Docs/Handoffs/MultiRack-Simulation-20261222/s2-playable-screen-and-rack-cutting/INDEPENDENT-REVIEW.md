# Wave 2 independent review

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

NEEDS CHANGES
