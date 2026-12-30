# Wave 1 independent review

All five requirements passed. I found two non-blocking issues.

Screenshots are in `~/ccf-scratch/overnight-hybrid-20261230/wave1-review/shots/`. The bridge screenshots show my HTTP check output followed by the two lines from the supplied focused test log. The other screenshots show the running game.

| Check | 1280×720 | 1920×1080 |
|---|---|---|
| 1. Advance four years and compare first | VERIFIED (with screenshot) `advance-1280.png`, `item1-stage2-opens-1280.png` | VERIFIED (with screenshot) `advance-1920.png`, `item1-stage2-opens-1920.png` |
| 1. Walk second, return to Rack 1, then Extend | VERIFIED (with screenshot) `item1-second-the-walk-1280.png`, `item1-third-rack1-review-1280.png`, `source-1280.png` | VERIFIED (with screenshot) `item1-second-the-walk-1920.png`, `item1-third-rack1-review-1920.png`, `source-1920.png` |
| 1. Resume a base-build Stage 2 save | VERIFIED (with screenshot) `old-position-1280.png`, `loaded-1280.png`, `next-1280.png` | VERIFIED (with screenshot) `old-position-1920.png`, `loaded-1920.png`, `next-1920.png` |
| 2. Crop Tree click and Tab keep both comparisons visible | VERIFIED (with screenshot) `item2-thennow-click-1280.png`, `item2-thennow-tab-1280.png` | VERIFIED (with screenshot) `item2-thennow-click-1920.png`, `item2-thennow-tab-1920.png` |
| 3. Tree selection keeps Extend usable | VERIFIED (with screenshot) `item3-extend-click-1280.png` | VERIFIED (with screenshot) `item3-extend-click-1920.png` |
| 3. Manual and extended Fell orders remain distinct | VERIFIED (with screenshot) `item3-work-plan-1280.png`, `item3-approved-1280.png` | VERIFIED (with screenshot) `item3-work-plan-1920.png`, `item3-approved-1920.png` |
| 4. F1 heading and label clearance | VERIFIED (with screenshot) `choices-table-1280.png` | VERIFIED (with screenshot) `choices-table-1920.png` |
| 4. F2 first draft and approved rows visible | VERIFIED (with screenshot) `choices-draft-1280.png`, `choices-approved-1280.png` | VERIFIED (with screenshot) `choices-draft-1920.png`, `choices-approved-1920.png` |
| 5a. Complete engine light grid | VERIFIED (with screenshot) `bridge-1280.png` | VERIFIED (with screenshot) `bridge-1920.png` |
| 5b. Draft planting and shelter return and reload | VERIFIED (with screenshot) `resumed-plant-1280.png`, `bridge-1280.png` | VERIFIED (with screenshot) `resumed-plant-1920.png`, `bridge-1920.png` |
| 5c. Focused bridge checks | VERIFIED (with screenshot) `bridge-1280.png` | VERIFIED (with screenshot) `bridge-1920.png` |

## Findings

- **Minor — cancellation leaves planting out of the notice.** In `LAB/src/Ui/multi/walk.js:84-87,305-315`, start a marking walk, submit only a Plant and Shelter, reload during the walk and cancel. The notice invites a retry without saying both orders stayed in the draft. The Work Plan badge shows two and both orders are visible and removable. Nothing was lost or executed. Include the retained planting count as the normal return does. See `interrupted-1280.png`, `cancel-1280.png` and `cancel-plan-1280.png`.
- **Note — the one-line claim is too broad.** In `LAB/src/Ui/multi/multi.css:1919-1929`, approve a Money-on plan with Keep, Deadwood and Sell. Keep and Deadwood wrap cleanly at word boundaries at both sizes. Disposition stays on one line and the text clears the borders, resolving F1. The driver at `LAB/tests/wave1-2d-bridge-20261230/drive.mjs:348-349,380-391` samples only the first default pair. Its one-line assertion fails with Keep first. Check all three choices for padding and clipping and reserve the single-line requirement for headings.

## Evidence

I adapted the driver and used real Chromium clicks and keys with private servers and saves. I saved on the base build and loaded into fresh reviewed servers with the same browser progress. At 720p the old first walk became Then vs. Now followed by the walk. At 1080p a completed walk led from comparison straight to the Rack 1 check. Both loads opened Tree, so I reopened Results. Switching tabs, selecting a non-Crop Tree and returning to Results worked. R1-99 showed 26.2 to 28.1 cm and 2.04 to 2.10 m, matching the saved and current readings.

I selected trees in both racks during Extend, switched tabs, added manual marks before and after applying, then removed one. All six remaining IDs matched the pending orders through approval, Edit plan and reload. Four were manual, one came from 3D and one from Extend. The nine-order Money-on quote matched the server before approval, after approval and after editing. At 720p the first approved row ended at 533.5 px inside the 536.1 px scroll boundary.

I checked all 256 centres and lights against the Stand Map response and the 2.5 m grid. `LAB/tests/UnityBridge.Tests/DraftPlantingTests.cs:61-85,145-170,208-265` compares with engine canopy data, checks actual pending orders and tests replay and refusals. Removing light, changing its value or dropping the shelter would fail those checks. My HTTP requests confirmed identical marks-only replies after excluding the session ID, retry without duplication, refusal of changed bodies under the same request ID, stale fences, look-only walks, six malformed bodies and approved plans. A beech and shelter survived a save and load unchanged. The bridge left the year and approval state alone.

All 26 changed files were within scope. All five commits carry Executed-By lines. I found no added personal names, home paths, engine edits or new simulation maths. The checkout was clean at start and finish. All review processes stopped.

## Limits

I simulated the 3D client over HTTP. I did not run Unity, the desktop launcher, Windows, a timed lease expiry or a full machine crash. I inspected the focused tests and supplied logs without rerunning the full suites or injecting faults. The cancellation check ran at 720p only.

Base `3d7717ef99caf153d17a70c7e1c7824c25d16bf3`  
Reviewed commit `51d53d1483daf823bd4fb8438ba9926492dfd4fa`

APPROVED
