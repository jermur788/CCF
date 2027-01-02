# Task 4 review: browse shelter and clear undergrowth while planting

Reviewer claudeAgent/claude-opus-5-6/medium, fresh and independent.
Reviewed: base `520ca97ae`, code `07195e128b61c5dee88789d6ab1bdfeb1ec8029e`, tip `7bee94ad5be8edd71e85dd3b12eaec2d3e7bd649`. Player `CCF-S1-20270102-L04-07195e1`.
Evidence root R is `~/ccf-scratch/shift-3d-polish-20270102/review-task4`. My own runs used the real Stand Map server and real X11 keys and mouse. Fault cases put a small proxy between that player and that server.

**The owner's "Clear undergrowth" deliverable is NOT live in this build.** The current server cannot accept it from the walk. By the coordinator's decision it is wired, hidden and never sent.

## Requirements and fail conditions

| Requirement | Result | Evidence in R |
|---|---|---|
| T toggles "Add browse shelter", default off, state on the chip, kept while changing tools | VERIFIED real path, both sizes | a1, a3, d1.jpg |
| Clear undergrowth usable by the player | **NOT LIVE**, by decision | status line in logs/plant-720.log |
| Clear undergrowth absent from the chip and Controls card, Y does nothing | VERIFIED real path, both sizes | a1, c1, d1, f1.jpg |
| SpotClear never sent to the real server | VERIFIED: 0 in 44 recorded planting requests, with Y pressed in the runs | WIRE lines in logs/*.log |
| Beech and oak, shelter on and off, at the waymark and elsewhere | VERIFIED real path, both sizes: beech at the waymark, oak elsewhere, read back from the server. Beech elsewhere and oak at the waymark NOT VERIFIED on foot | logs/plant-*.log |
| Payload is Plant then Shelter, same coordinates, no species on Shelter | VERIFIED on the wire | logs/plant-*.log |
| One click is one undo. U and lift remove shelter, then plant | VERIFIED real path, both sizes, including lifting an older group while newer ones stay | logs/plant-*.log, a2, d1.jpg |
| Orders from elsewhere untouched by lift, U or a click on them | VERIFIED real path, both sizes: Plant, Shelter and SpotClear queued on the Stand Map stayed | logs/ctl-*.log, c1.jpg |
| Orders removed on the Stand Map meanwhile | VERIFIED: the server refuses such edits during a walk (409). Forced case is Note 1 | logs/plant-*.log |
| Lost reply, then replay | VERIFIED at 720p: no duplicate, undo removes both | logs/fault-720.log |
| Stale plan on plant and on lift | VERIFIED at 720p: refreshed and retried, correct result | logs/fault-720.log |
| Shelter refused, plant accepted | VERIFIED, both sizes (the proxy moved the shelter point so the real server refused it). Says "Planting added. No browse shelter was added." Plant kept and undoable | b1.jpg |
| Plant refused, no extra left behind | VERIFIED real path. Connection lost during that cleanup is Note 2 | logs/fault-720.log |
| Connection lost between shelter and plant removal | VERIFIED at 720p: the plant stays unsheltered, the walk ends with "A change could not be confirmed. Check the draft on the Stand Map." | b2.jpg |
| A shelter left with no tree | Not produced in any case. Shelter always goes first, and the server refuses a shelter with no sapling | all logs |
| Sheltered sapling drawn at once, and when re-entering or queued on the Stand Map | VERIFIED real path, both sizes | a1, c1, e1, f1, g1.jpg |
| Stage 3 tick and return prompt with shelter on and off, tick withdrawn by U | VERIFIED real path, both sizes | a1, a2, d1, e1.jpg |
| Real Work Plan page shows the orders | VERIFIED, both sizes: Plant and Shelter pairs at matching places | e1, g1.jpg, logs/r1-*.log |
| Approved plan read-only, Execute, return to living sheltered sapling | VERIFIED real path, both sizes. P, T, Y, clicks and U changed nothing while approved | logs/r1-*.log, e1, g1.jpg |
| Keys clash with no walk key | VERIFIED: T and Y unused elsewhere in the walk code. No effect with the spade stowed, a can out or an approved plan. T with the tablet up sent nothing | source search, a1, a3.jpg |
| FAIL IF a flag is ignored by the bridge | Not triggered for shelter. Clearing could only be tested against the builder's test double | logs |
| FAIL IF toggles unreadable or overlapping at 1280x720 | Not triggered with one toggle (real) or two (proxy claims the flag), normal and minimal HUD | a3, b3, d1.jpg |
| FAIL IF Stage 3 beech planting broken | Not triggered | logs/r1-*.log |
| Walk opens when no waymark approach is clear | VERIFIED real path at 720p: 2,276 drafts filled the rack and it opened at the rack centre (10, 20) | logs/full4-720.log |
| Full EditMode 1,309, PlayMode 30, affected 1,071, compile | Raw XML inspected, all passed on the code commit. Warnings identical to base. Not repeated in full | S/logs/t4release* |
| Only permitted paths changed | VERIFIED: nothing outside `Assets/**` and the handoff folder | git diff |
| Wording | VERIFIED in my pictures: no "CCF-S1", no "walking the rack" | sheets |
| Player.log exceptions | VERIFIED: 0 thrown in 29 logs. Two lost-connection runs contain the word once each, in the expected `CCF_BRIDGE_DELIVERY_STOP HttpRequestException` line | shots/*/Player.log |

## Break-the-fix checks (overlays visible only to the test process)

- A, shelter dropped from the request: 5 EditMode and 2 PlayMode tests fail.
- B, server flag ignored for clearing, and cleanup removed: 2 EditMode and 2 PlayMode tests fail.
- C, plant removed before its shelter, and start fallback removed: 5 EditMode and 3 PlayMode tests fail.
- D, shelter not drawn, refusal text wrong, trunk, sapling and sightline checks disabled: 6 EditMode and 3 PlayMode tests fail. Each start check has its own failing case.
- E, chip narrowed to its old 500 px: the HUD layout test fails.
- Unchanged code: 137 of 137 EditMode and 24 of 24 PlayMode pass in the same classes.

## Findings (no blocking findings)

1. Note. If a shelter this walk added has already gone, U and lift stop there every time. The sapling stays and the message says "That planting is no longer in the draft." while it still is. I had to force this through the walk's own lock, because the server refuses Stand Map edits during a walk. Suggested: treat an unknown extra as already removed and carry on to the plant. Reproduce: `bash go plant 720 rv vanished`.
2. Note. Click an unsheltered planned sapling with shelter on, and lose the connection before the cleanup: the shelter stays on that sapling. The walk ends and asks the player to check the draft, which is true but does not name the shelter. Reproduce: `bash go plant 720 rv lostcleanup`.
3. Note. A spot-clear queued on the Stand Map now draws a second dashed ring in the walk, even with the current server. It is truthful, but the handoff does not say it is already visible.
4. Note, not from this change. Right-clicking an earlier order does nothing and gives no message.

## Not tested

Clear undergrowth against a server that supports it (none exists). Lost reply, stale plan, lost connection and the blocked rack at 1920x1080. Windows.

APPROVED
