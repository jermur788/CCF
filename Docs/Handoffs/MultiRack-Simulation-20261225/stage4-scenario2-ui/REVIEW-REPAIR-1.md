# Stage 4 independent review of Repair 1

I reviewed `b5ca3a2e13635a710417acd56c0359464773110e` (code `dca174f49a8889fc66063b7de9f2bc23d21e0fba`) against `1a55d5ad74f7612b940e5bc624754cd562b68d58`. The four original blockers are fixed. One new issue in the cell elevation repair breaks the display-only requirement.

## Blocking finding R1 — Inspect Cell calculates a height missing from the reply

On a new Scenario 2 hillside, inspect the Rack 1 cell centred at X 6.25 m, Z 78.75 m (near the northwest corner). The cell reply has no numeric elevation. Edge shows **10.3 m**. The engine returns 10.350171631627004 m, which displays as **10.4 m**. I reproduced this through the page's Inspect Cell function and read the rendered value.

Under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`, `modes/interactive.js:208-214` calls `store.js:197-222` to calculate a new cell height from four rounded terrain nodes. The existing map samples those nodes to draw a surface. The new panel publishes the result as a numeric site reading. That crosses the stated boundary against JavaScript terrain calculations. No simulation or save change was observed. The numerical difference alone is tiny.

I compared the actual v2 view grid against the built Core assembly in a temporary .NET program. To repeat, call `TerrainHillside.Generate(60, 80, 20261202, 2.5)`, then `GetElevationM(x, z)` at every centre starting at 1.25 m in each axis, stepping by 2.5 m. Compare with `terrainElevationAtM(view.terrain, x, z)` using the panel's `toFixed(1)`. The helper agreed with the stage-base map sampler at 768/768 displayed centres. Maximum absolute error against Core was 0.00040511 m. **765/768** agreed at one decimal.

| X, Z in metres | Panel calculation | Core at one decimal |
| --- | --- | --- |
| 6.25, 78.75 | 10.3 | 10.4 |
| 53.75, 46.25 | 2.5 | 2.4 |
| 58.75, 46.25 | 2.3 | 2.2 |

Only the first discrepancy was also confirmed in the live panel. Two point probes for the other rack returned no selected cell.

Use the finite server cell height where supplied. Otherwise use the existing unavailable state and keep the other site readings. If a number is required for every cell, that needs a server field outside this change's permitted paths. Update T4-01 and T4-04 so a missing height on terrain cannot silently become an interpolated reading.

## Original findings

- **B1 fixed.** Completed 2/2 direct Lesson 3 starts at 1920×1080. After two Continues, marking R1-54 and approving only a Prune left Step 3 active with editing guidance. Executing gave one lift and €12,000 → €11,997, still on Step 3. Advanced early to Year 1, queued a Fell, approved, edited, reapproved and cancelled. Step 4 remained reachable with a replacement Fell, approval and execution. Opening History early did not complete Step 5. Closing it, advancing to Year 2 and reopening it did. On the second start I executed a Fell during Step 1. Step 3 required another approval. A second visit, year advance and History completed the lesson. No dead end found.
- **B2 fixed for trees.** R1-54 and R1-46 showed 4.8 and 3.9 m respectively, matching 4.763 and 3.901 m. The Tree panel reads the tree field directly. The separate cell issue is R1 above.
- **B3 fixed.** Blocked only the scenario-two GET after a successful read. Year 2 had 547 living stems. Year 3 had 530, no accepted site data and an unavailable message in the Rack section. One failure over 4.5 seconds, no retry loop. Held the real Year 4 response (515), advanced to Year 5 (501), then released it. Both counts stayed at 501. Two more blocked advances recovered on reopening Rack after unblocking (485 and 470). Advance can switch to the growth panel, so the retry button was initially out of view. In a separate fresh run I blocked Year 1 and reopened Rack while still blocked. After those two failures, unblocking and clicking Try again restored 565.
- **B4 fixed.** Original Stage 4 units passed 14/14. A temporary Node load hook substituted the starter predicate for one action check per run. T3-02 failed in 9/9 runs at the corresponding negative case. These covered the first Crop Tree, competition, second Crop Tree, pending Fell, quote, approved Fell, executed Fell, year advance and History. No tracked code was edited.

## Timing notes

- **3a — smoke timing.** All 14/14 contour clicks at 1920×1080 alternated the button state, including the runner's 180 ms reads. In six traced clicks the attribute mutation was observed 5.5–16.1 ms after the page received the click. The unchanged handler sets group visibility and button state together before drawing. The runner's pause starts after input dispatch and does not establish that the page has handled the click. Wait for the expected state before sending the next click. I did not reproduce the original missed sample or verify contour pixels.
- **3b — script sequencing.** Seven fresh Lesson 2 Step 3 trials. Four rapid Crop-then-Fell runs and one settled run in each order advanced (6/6). One rapid Fell-then-Crop run stayed on Step 3. After requesting R1-2, the selected tree was still R1-3, already pending Fell. After the Crop click there was still only one Crop Tree and one pending Fell. The step correctly waited. The same order worked once I waited for idle and verified the selected ID. All six states with two Crop Trees and a pending Fell advanced. The runner checks only that an inspector is visible, which the previous tree already satisfies. Wait for the intended selection and verify each accepted mark. The original timeout had no captured state, so its exact missed input cannot be established.

## Other checks and limits

- All 31 changed paths from `7da86c9d760d6acf17bc748ecb466525d6cfd154` were permitted. Diff whitespace passed. One module script and no inline style attributes in multi.html. No new required cut, clearfell option or terminology regression found in the repair.
- One Release UI build with SDK 8.0.134, one worker and shared compilation disabled passed with zero warnings and errors. Both reference DLLs matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after.
- Two sequential isolated Edge and server runs using a temporary adaptation of the CDP runner. Fresh menu checks passed 6/6. Both runs flagged their deliberately blocked requests (three and two respectively), with no other collected errors. Both stopped. The first run also used 1280×720. The unlocked Builder reached a ready preview, Scenario 1 entered its two-rack starter and moved from look-around to overhead-view. No horizontal page overflow in sampled views.
- Checked Tree and Inspect Cell on v2, flat Scenario 1 and legacy v1 created through the API without a preset ID. Flat panels showed no hillside readings. The v1 Rack panel said Site, Flat ground and Species mix, with four counts totalling 720. Cell probes used the page function directly. I did not repeat historical save loading, all Scenario 1 lessons, the full suites, Unity, or the complete original browser smoke.

INTEGRATION DECISION: NEEDS CHANGES
