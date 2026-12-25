# Independent review of Scenario 2 and open access

Reviewed `1a55d5ad74f7612b940e5bc624754cd562b68d58` against `7da86c9d760d6acf17bc748ecb466525d6cfd154`. The last code commit was `ff9f01ad9d2d817eab91b06494f136ea87586f6b`. The normal route through all three lessons works. Four findings block integration.

## Blocking findings

### B1. Lesson 3 tells the player to execute a pruning job as a thinning

Start Lesson 3 directly on a new hillside. Continue twice with an empty plan. Find R1-54, retain it as a Crop Tree, add just a Prune order and approve the Work Plan. Step 3 accepts the quote and approval even though the approved Fell list is empty. Follow Step 4 and execute. The receipt shows one lift, zero trees felled and cash down from ?12,000 to ?11,997. All 584 trees remain. Step 4 still tells the player to execute, with no pending work and no Execute button.

In `src/Ui/multi/tutorial/lessons/03-timber-habitat.js` lines 348?372, Step 3 accepts any approved plan while Step 4 requires an actual felling. Use the existing `approvedFellPlanPresent` check with the quote. Tell direct starters how to queue a Fell order when none exists, including how to edit an approved plan. Keep the choice of tree with the player. Cover a prune-only approval and a real Fell approval separately.

### B2. The Tree panel reports a different elevation from the selected tree

On a fresh v2 hillside find R1-54 and expand Tree record. Ground elevation shows 5.1 m. The view reply for MA-A-0054 gives `elevationM = 4.763`, which displays as 4.8 m. R1-46 shows 4.1 m against 3.901 m. Comparing the same display helper with the tree field across all 584 starting stems found 325 differences at one decimal place.

`src/Ui/multi/panels/inspector.js` line 223 selects the nearest terrain node. That node has a real server value but represents a different location. Lesson 2 asks the player to compare elevations at individual trees. Use the tree's finite elevation directly and test with a tree between nodes. The current node lookup tests cannot detect this error.

### B3. Failed site reads cause continuous retries and stale counts

In Edge block only `*api/multi/scenario-two*` after a successful read, leave the Rack panel selected and advance a year. In one 4.2 second observation I counted 44 failed loads. The view had 201, 163 and 184 living trees across the three racks (548 total). The site data still represented 565 trees from the previous year. Removing the block restored 548 without another click.

In `src/Ui/multi/api.js` lines 656?691 a failure clears the request key and calls renderAll. In `main.js` line 2762 that render immediately starts another request and clears the error. The Rack panel continues using the previous payload. Keep request and accepted data tied to the current revision, show an unavailable or loading message for missing current data and bound retries. Verify with a failed read followed by recovery. This was an injected endpoint failure, separate from the earlier reported mouse timeout.

### B4. The action test passes with four essential Lesson 3 checks removed

I ran the Stage 4 unit file twice. The original passed 11/11. A temporary Node module loader replaced only the Lesson 3 references to `planApproved`, `fellExecutedSinceBaseline`, `yearAdvancedSinceBaseline` and `historyOpened` with the starter check in memory. All four substitutions were confirmed. The result was still 11/11, including T3-02. No repository source was altered.

T3-02 supplies every success fact together, then changes only the preset or Money. All negative cases fail at the starter check alone. Keep v2 and Money on and remove one required fact at a time. Include an unapproved quote, prune-only approval and execution, no year change and History closed. Apply the same approach to the crop, competition and pending Fell requirements. The live contract exercises only Lesson 1's action and the committed browser walk stops at pausing Lesson 2.

## Notes

- Load a flat v1 save and open Rack. The accurate flat-ground message is surrounded by ?Hillside & site? and ?Species on the slope?. Neutral headings would avoid that contradiction.
- On a fresh v2 stand, Lesson 2's age-30 comparison is true on average. Mean heights in metres were 16.97 for pine, 16.71 for spruce, 16.61 for oak and 16.48 for beech. Individual trees overlap. ?On average? would help a player comparing two trees.
- The smoke runner checks the document width, button state and selected text. It cannot alone establish that inner panels fit, contours are drawn or all named readings are present. Its HTTP collector counts 404 and 5xx responses, leaving other 4xx responses out. These are limits on the smoke evidence.

## Independent verification

- Fetched origin, checked out the exact review SHA on a clean review branch and inspected the 31 changed files. All are within scope. The roadmap retains earlier history and identifies Stage 4 as awaiting review. Diff whitespace check passed. The HTML has one module script and no inline style attributes.
- One Release UI build with SDK 8.0.134, one build worker and shared compilation disabled passed with 0 warnings and 0 errors. Both copies of the reference DLL matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. Unit runs are recorded in B4.
- One temporary Edge profile, one isolated server, no query parameter. Used a temporary adaptation of the raw CDP runner with mouse, keyboard, screen captures and API comparisons. Its two opening menu assertions passed 2/2. The remaining checks were interactive. Both processes stopped. No CDP mouse timeout recurred. No collected browser errors before deliberate network blocking.
- At 1920?1080 completed 3/3 lessons in sequence (4, 4 and 5 steps). Tab reached Scenario 2 and Enter launched v2. Marked R1-1, paused and resumed Lesson 2, reloaded at Step 3 with the mark intact, retained R1-46 and queued R1-48 by competitor key and Space. Inspected Extend and the quote, approved, executed, advanced to Year 1 and opened History. One Fell changed 584 to 583 living stems. Year 1 had 564. Income ?35.23 less ?2,500 matched the ?9,535.23 cash balance in History.
- Started Lessons 2 and 3 individually through Learn. Created a custom forest in the unlocked Builder. Cancelled a hillside replacement with an unsaved Crop Tree and verified the mark survived. Confirmed replacement on the next attempt. Saved the hillside at Lesson 2 Step 2, opened another custom forest, saw the starter warning and loaded the hillside slot back to Step 2.
- Also used 1280?720. Tab reached Scenario 2 at both sizes. Switched contours off and on at both sizes, including overhead at 720p. No horizontal page scroll or unreachable control encountered. Inspect Cell showed dry ground at 18% slope and +64% exposure west, fresh and moist at 7% and ?5% east. The species summaries matched all four API rows. All 115 pines were in Rack 1, all 87 oaks and 84 of 91 beeches in Racks 2?3. The starting 20 m rack had 80 m good going. The 40 m rack had 72.5 m good and 7.5 m slow. Of nine positions only 6 and 54 m were unmarked by a cross. The 54 m choice showed good going, 6.8% along and 5.8% across. Access and cost displays use reply values.
- Created v1 via the legacy API request without a preset ID, saved it through the screen, switched to Scenario 1 and loaded the v1 slot. It returned as Scenario 2 with 720 stems and flat ground. Seeded the old earned key in the temporary profile and verified ?Unlocked for good?. Played Scenario 1 through its first step, switched woodlands and continued at Step 2. Seeded completed Scenario 1 stage records for Replay. It returned to Year 0 with two racks, reset Stage 1 and retained the earned key and Scenario 2 step.
- Reviewed all five edited older test files. The changes follow open access, the three live cards and v2 picker expectations. I found no unrelated relaxation. The new unlock, classification, text, lookup and HTML assertions check their respective values. Entry-point source patterns alone do not prove launch. The live checks exercise server contracts, and the fake runner checks storage and starter handling. Neither exercises the failed refresh in B3.

## Limits

I did not replay all 50 years, use a historical player file, apply an Extend proposal, test every timber destination, run Unity or repeat the coordinator's full suites. The v1 slot was created by this build. The earned key and completed replay records were fixtures. I did not independently verify every historical roadmap entry or run a screen reader. The coordinator's earlier timeout did not recur here, so its cause remains undetermined.

INTEGRATION DECISION: NEEDS CHANGES
