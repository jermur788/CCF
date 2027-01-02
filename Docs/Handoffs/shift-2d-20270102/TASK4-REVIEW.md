# Task 4 review: Stage 3, two European beech on the Stand Map and in 3D

- **Commit reviewed:** `b60b3ef07774c7a3c40447e909f9eabf658f9295`, base `cb12125c380153b3f73e889c89fed263b40d56bc`
- **Reviewer:** Claude Opus 5.6, medium effort, independent of the builder. No product or test file was changed.
- **How:** Release build, headless Chromium with the real server, menu checkpoint, page controls and bridge endpoints. The only stand-ins were the desktop message receiver and a bridge client acting as the 3D player. Exceptions are named in the table.
- **Sizes:** the full path, walk outcomes, pins, removals, both-on-map, browser fallback and F1 ran at 1280x720 and 1920x1080. The other cases ran at one size, shown in the table.

## Result

The main two-beech flow works and no Stage 3 control opened a look-only walk. One blocking fault remains: after loading an earlier save, Stage 3 can complete with one planted beech, or with none.

## Findings

### F1. BLOCKING (major): loading an earlier save lets Stage 3 complete without two beech

Reproduced through real controls.

**Route A, both sizes: completes with one beech**
1. Start from the Agent Stage 3 Checkpoint. Queue the first beech, then save the woodland in a named slot.
2. Queue the second beech, then Approve and Execute. The card moves to step 7, "Give the young trees a growing period".
3. Load the earlier slot. The woodland now has 0 planted beech and 1 pending order, but the card stays on step 7.
4. Follow the card: Approve, Execute and advance to Year 12. Choose Continue.
5. "Stage 3 complete" and Start Stage 4 appear. Only **1** beech was ever planted.

**Route B, 1280x720: completes with no beech**
1. As above, but advance to Year 12 before loading the Year 8 slot.
2. The card stays on step 8, "What happened to the young trees?", with 0 planted beech. Continue is enabled.
3. Choosing it gives "Stage 3 complete" at Year 8. Stage 4 still waits for Year 12.

**Cause:** the new check in `tutorialAfterRender` (`src/Ui/multi/tutorial/runner.js`, "Reconcile edits, clears and old single-tree drafts") covers `pin-beech`, `plant-beech` and `review-plant-plan` only. Nothing checks the loaded woodland on `advance-regen` or `inspect-young-trees`.

**Is it new?** The weakness is older. The base page files also completed Stage 3 with 0 beech by the same kind of route. It blocks here because this task adds the "at least two beech" requirement and the brief counts a reachable false completion as blocking.

**Suggested repair:** on those two later steps, return to the right planting step when the loaded woodland does not hold two planted beech. Keep these cases working:
- the "Revisit this patch at the next review" route
- progress carried over from the old one-tree course
- beech that were planted and later died, which must still count as planted

Add a browser check for both routes.

### Notes, not blocking

- **N1.** The walk dialog says "Your marks go into the draft Work Plan as you spray them" when the player has been sent to plant. An empty return says "No draft marks came back". Neither mentions planting.
- **N2.** With the pin in Rack 2 and Rack 1 active, the button still reads "Walk This Rack in 3D" but correctly opens Rack 2. Only its tooltip and the loading screen name Rack 2.
- **N3.** A page reload drops the pin, by existing design. The card goes back to "Find a second spot", so this is not a dead end.
- **N4.** Two beech queued on the Stand Map skip the pin and walk cards, even with the desktop attached. The cards never ask for this, and the map fallback needs it. The owner may want to know.
- **N5.** `dotnet build` on the solution with `-c Release` puts the UI in `bin/Debug`. Build `src/Ui/SitkaP1.Ui.csproj` directly for a Release UI. My first runs used that Debug output. The full path, walk outcomes, pins, removals, both-on-map, browser fallback, save and load, F1, golden and builder checks were run on the Release UI.

## Checks, one by one

| Item | How verified | Result |
|---|---|---|
| 1. Cards name both species, oak needs more light, two beech next, oak later | Read on screen, both sizes | VERIFIED (with screenshot) |
| 2. Inspect dappled shade, queue the first beech on the Stand Map | Real controls, both sizes | VERIFIED (with screenshot) |
| 3. Second spot, "Pin spot for 3D walk", Walk This Rack in 3D | Real controls, both sizes | VERIFIED (with screenshot) |
| 4. Launch passes the chosen pin, allows planting, advances on return, both executed | Captured registration, desktop message and server walk; 2 living beech after Execute | VERIFIED (real path) |
| 5. `stage3-two-beech.mjs` | Rerun at 1280: pass, 0 errors. 1920: builder's log and screenshots inspected | VERIFIED (real path) at 1280 |
| Both beech alive at Year 12, Stage 3 ends, Stage 4 opens | Real controls, both sizes | VERIFIED (with screenshot) |
| Walk returned with no beech, oak only, or a refused planting | Real bridge, both sizes; card asks for the second beech again | VERIFIED (real path) |
| Beech added then removed in the same walk | Real bridge, both sizes; not counted | VERIFIED (real path) |
| Walk cancelled, then retried | Real controls, both sizes | VERIFIED (real path) |
| Walk timed out (real 60-second lease), then retried | Real server, 1280 | VERIFIED (with screenshot) |
| Pin cleared by either button, moved, set in the other rack | Real controls, both sizes | VERIFIED (real path) |
| Another rack active at launch | Pin's rack and pin sent, both sizes | VERIFIED (real path) |
| Plan approved before the walk | Nothing launches; card and notice point to Edit plan; both sizes | VERIFIED (with screenshot) |
| Queued beech removed at each later step | Returns to the correct card, both sizes | VERIFIED (real path) |
| First beech executed before the second is planted | Real controls, both sizes | VERIFIED (real path) |
| Both beech planted on the map | Real controls, both sizes | VERIFIED (real path) |
| Ordinary browser, no desktop | Map fallback completes, both sizes | VERIFIED (with screenshot) |
| Server without planting removal support | Status reply altered in the test, 1920; no walk opens and the map is offered | Handling checked with an altered reply. This server always sends the flag |
| Page reload | At seven of the eight Stage 3 steps and Stage 4 step 1, 1920; during an open walk, both sizes. `inspect-gap` was not reloaded | VERIFIED (real path) for those steps |
| No room, "Revisit this patch at the next review" | Real refusal, then Year 12 and Stage 4, 1280 | VERIFIED (with screenshot) |
| Saved progress from before this change | Base page files played the old course to all six old steps, plus approved, oak and revisit cases; the new page then resumed, 1280 | VERIFIED (real path) |
| Save and load, loading a save at or ahead of the current step | Real slots, 1280 | VERIFIED (real path) |
| **Save and load, loading an earlier save from step 7 or 8** | Real slots | **FAIL, F1** |
| Any other Stage 3 look-only walk | Walked from all eight steps and after completion, 1920; every launch allowed marking and planting | VERIFIED (real path) |
| Stage 1, 2 and 4 lesson content identical to base | Exported lesson objects compared; Stage 1, 2, 4 and the walk objectives are identical, only Stage 3 differs | PASS |
| Stage 1-2 golden path | `golden.mjs` rerun: pass | VERIFIED (real path) |
| Screenshots at both sizes | Builder's full set is present at both sizes; a sample of it and of mine was opened | PASS |
| Changed test expectations | Diff read; the five changed unit suites rerun and pass | Honest. None was weakened to hide a fault |
| `stage3-two-beech.mjs` fakes only the desktop receiver | Source read; it also acts as the 3D player through real endpoints, as its design needs | PASS |
| That test fails when the feature is broken | Six breaks in a scratch copy: pin dropped, look-only message, observe walk, returned beech ignored, no re-read on return, oak counted | All six failed as they should |
| Approved walk-planting merge | Diff read; flags and snapshot fields match what the page and player use; bridge log passes | PASS |
| Files outside the allowed folders | Only the handoff note from the approved merge | PASS |
| Reported failures on base and this commit | B11, encyclopedia and s1-continue logs compared; same error in each pair | Same failures, not caused here |
| Other reported passes | Build, graph, bridge and Save 155/155 logs inspected; not rerun, apart from my own clean builds | Logs agree |

## 3D side: contract evidence, not a Unity run

Read at `5e1b44383a7a8941772a822bbc9ed22fa5148486`. Unity player behaviour: **NOT TESTED (Unity out of scope)**.

- **Launcher:** `RackWalk.cs` accepts the captured message. It passes the bridge address, rack and `--ccf-walk-kind=rack`, with no `--observe-only` and no tutorial stage.
- **Walk type:** with no objective at Year 8, `ResolveVisit` gives `Free`. The special starter follow-up applies only at Year 4. `FreeWalk` is therefore true.
- **Permission:** the walk is `mark` and `rack` with no approved plan, so none of the `Restrict` calls applies.
- **Planting:** the server sends `draftPlanting` and `draftPlantingRemoval`, which sets `plantingSupported`. `CanPlant` then follows once the walk is ready.
- **Pin:** `RackGroundPin.Read` accepts the three captured fields when the point is inside the rack. `RackStand` passes it to the walk display unless that display is hidden.

## Evidence

Screenshots are in the shift evidence folder under `task4/review/`, with my drivers in `drivers/`. F1 is shown by `p-loadback-new-*` and `q-loadback-complete-new-*`.

NEEDS CHANGES
