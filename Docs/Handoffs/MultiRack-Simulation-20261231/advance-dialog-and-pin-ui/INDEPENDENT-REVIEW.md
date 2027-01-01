# Independent review · Task 3 · Work Plan choices and Stand Map pin

Reviewed `501258bd2db19f7426a1d8b1e1a12c391be5920f` against base `1a52ffbe87f453e874cfee1b78fc167bbabaac1f`. Reviewer: Claude Opus 5.6, medium. The work still waits for the owner's look.

**No blocking findings.**

## What I ran

Headless Chromium, ANGLE GL, at 1920×1080 and 1280×720. No Unity and no visible browser.

| Check | Result |
|---|---|
| Release UI build | 0 warnings, 0 errors |
| Module graph, new Node test and its two neighbours | Pass |
| `skip.mjs` (review, discard, refusal, lost, partial), `pin.mjs`, `layout.mjs`, `choices.mjs` | All pass, no console or page errors |
| Scenario 2, three racks, Money on, Year 60: 21 orders (3 fell, 3 prune, 6 clear, 9 plant, shelter and spot clear) | Discard, discard of the approved plan, and carry out each reached the separate skip confirmation with the server's Work Plan empty. Execute was sent once. The skip then moved Year 60 to 64 |
| Single-rack focus with orders in other racks (10 orders) | The dialog counted all 10 and discarded all 10 |
| Storm woodland with Money on, 3 salvage and 2 fell orders | Discard left cash at €12,000. Carry out settled once, to €9,877.74, and cancelled nothing later |
| Removal reply lost on the last order | The page reported 4 confirmed removals, locked commands and asked for a re-read. No skip or Execute was sent |
| Skip reply lost after carry out | The page said the plan was carried out and the year must be checked. It locked until a re-read, which then showed the true year |
| Five scripted clicks on carry out, other buttons clicked during a slowed Execute, Enter and Space repeats, three clicks on confirm, held Enter on discard | One approve, one Execute, one skip. Held Enter never confirmed the skip |
| Unsent draft choices | Counted in the dialog. Still there after carrying out and cancelling the skip |
| Pin point for all 2,744 squares in Scenario 2, a four-rack Woodland Builder stand on rolling hills and the five-rack wet valley (240 clipped squares) | Always inside the rack, by a separate inside test |
| Real walk registration, 18 pins across those woodlands | HTTP 200 and the same pin echoed |
| Marker foot on sloped ground, both views | Clicking at the foot picked the pinned square. One edge square resolved to its neighbour because the click was one pixel high. Six further angled pins on Scenario 2 all matched |
| Pin after changing rack, focus and year | Kept. It clears on load, new woodland and survey (`pin.mjs`) |

The new return values are safe. No older caller uses the results of `setSalvage`, `removeClear`, `removePlanting`, `removePrune` or `onCancelApproved`.

**Can the tests fail?** I broke scratch copies of the built page in six ways: dialog not offered, discard checks removed, failed discard ignored, marker drawn at the wrong place, Clear pin doing nothing, and marker catching clicks. The matching driver failed each time. Swapping the centre coordinates did not fail `pin.mjs`, because the fallback then finds the same centre. The Node test covers the centre directly.

**Fence and references.** All files are inside the fence, with an Executed-By trailer on each commit. The Inspect Cell icon, cursor and tools box are unchanged. The marker matches `RackMapInk.Waypoint` on the named 3D branch: 19 px stem, 11, 8 and 3.5 px discs, and the same two colours. The named waypoint study exists and recommends Option 2. That 3D branch is not combined, so the owner has the final say on the shape.

## Notes, not blocking

1. **Discarding a large plan before a skip is slow.** Orders are removed one at a time. On three racks, 60 fell orders took about 16 s, with only the busy cursor as feedback. The 21 mixed orders took about 26 s with other jobs running. The result was correct. A progress line, or later a single server command, would help. To reproduce: mark 60 trees across Scenario 2, choose Skip to Review, then Discard.
2. Esc on the Advance Year dialog closes it without opening the Work Plan, as on the base. Esc on a Skip dialog opens the Work Plan.
3. In single-rack focus, a pin in another rack is not drawn, but Clear pin still shows.
4. At 1280×720 in Scenario 2 the Contours button is partly under the compass. It is in the same place with no pin, so this work did not cause it.

## For the owner's eye

* The buttons say "then advance" on Skip dialogs, where a second confirmation follows. The note above them explains this.
* After carrying out, the cycle skip confirmation says the plan was carried out, then in small print that nothing is carried out for you. Both are true of their own step, but they read oddly together.
* The marker is small and bright. I could find it easily among crowns in both views.
* Clear pin appears twice while the pinned square is open: in the card and by the map key.

## Not tested

Unity reading the pin (nothing reads it yet), the native desktop window, Windows, a real screen reader, and a plan refused for lack of cash. I did not rerun the full UnityBridge suites, or the five older Extend Treatment journeys recorded as failing on the base too.

APPROVED
