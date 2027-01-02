# Task 1 independent review: opening exit lock, version label, marking choice
Reviewed: base `26bec13c1375da70b0eaf20ea41bde88dbc1b4e2`, code `ab2f807e1f0cfcef1f9069990d1550ceac2a2a01`, tip `85df31d2a27d43a3c28d3ccbb8a9ccaa8815615c`.
Evidence root R = `~/ccf-scratch/shift-3d-polish-20270102/review-task1`. Shots are in `R/shots/<run>/<walk>/`, results in `R/logs/`.
Every live run used the delivered L01-ab2f807 player, the Stage 3 Stand Map server and real X11 keys and mouse.

| Requirement or fail condition | Result | Evidence |
|---|---|---|
| Button disabled, one plain line beside it | VERIFIED real path, both sizes | `main-{720,1080}/opening/04-pause-locked.png` |
| Clicking or keyboard use of the locked button does nothing | VERIFIED real path, both sizes. Arrow keys plus Enter reached Resume, never Return | same runs, 05 to 07 |
| F10 blocked: intro card, tablet up, pause card, Controls page, one mark, after undo | VERIFIED real path, both sizes | `main720b.log`, `main1080.log` |
| F10 three times straight after each of the first four sprays | VERIFIED real path, both sizes. Stayed, no mark lost | same logs |
| Undo of a required mark locks again | VERIFIED real path, both sizes | 12, 13 |
| Marks done: unlocked, highlighted, clean return | VERIFIED real path, both sizes, exit 0 | 14 |
| Back with all marks is not locked | VERIFIED real path, both sizes | `again/02-pause.png` |
| Back with one mark is not locked | VERIFIED real path, 720 | `extra-partial_close-readonly-720` |
| Window close while locked | VERIFIED real path, 720, server alive and server dead (2.8 s) | `partial_close-readonly.log`, `dead.log` |
| Read-only (approved) plan can leave | VERIFIED real path, 720 | `readonly.log` |
| Free, look-only, Year 4 and Year 8 walks can leave by the button | VERIFIED real path, 720 | `free_walk-observe.log`, `followup-year8.log` |
| Second-half walk can leave by the button | VERIFIED real path, both sizes | `second/08-pause.png` |
| Lost connection never traps | VERIFIED real path, 720. See note 1 | `lost.log`, `dead.log` |
| No rival available releases the lock | NOT VERIFIED live: all 123 trees in Rack 1 get five rivals. Automated tests pass | `R/probe.py`, full EditMode XML |
| No text sends a locked player back | VERIFIED real path for the cards, tablet and three HUD modes seen. Controls row read in code | 01 to 13 |
| v0.1 on loading and pause screens, no long code | VERIFIED real path, both sizes | 00, 04, 14 |
| v0.1 on the older startup, session and confirm cards | NOT VERIFIED live. All use the one Application.version label in code | source |
| CCF_BUILD_ID line kept in Player.log | VERIFIED real path | every Player.log |
| Exact choice wording, long dash included | VERIFIED real path, both sizes | `second/03-choice.png` |
| Choice readable, objectives still shown, trees clear | VERIFIED real path, both sizes, in full card, short list and all HUD modes | 03 to 05 |
| Marking and undo still work after the choice | VERIFIED real path, both sizes. Tree 57 felled, undone, felled again | 07, logs |
| Fails if the walk can be left before the marks are made | Not triggered. See note 2 | above |
| Fails if the long code shows, old wording remains or a normal walk cannot be left | Not triggered | above |
| The lock test fails without the lock | VERIFIED. I removed only the guard, in a private overlay: the PlayMode test failed on "Closing". The builder's EditMode red run also fails for the right reason | `logs/rev1-broken`, `logs/t1-red` |
| Suites on the code commit | Raw XML inspected: EditMode 1,280/1,280, PlayMode 27/27, no skips. Warnings match the baseline. Not repeated in full | `logs/t1-verified` |

Main scenario: 25 of 25 checks at each size.

## Findings
No blocking findings.
1. Note (Low). If the Stand Map dies while the player stands idle in the locked walk, the button stays locked until the next lock renewal. The walk then ended by itself, 64 s after the server died in my run. Spraying a tree reveals the loss at once (ended in 11 s), a hung server took 14 s, and closing the window works throughout. Reproduce: kill the server with the pause card open.
2. Note (Low). By code, protecting all five ranked rivals of the only Crop Tree as Habitat Trees opens the exit early, although another group could still be marked. This is the required "never need an unavailable rival" rule. Not tried live.
3. Note (Low). F10 no longer cancels any walk during loading; it waits until the walk is ready. Window close still takes its own path. The handoff does not mention this change.
4. Note (Low). F10 while locked gives no on-screen reason. The reason appears on the pause card.

## Player-facing text read in my own screenshots
"Finish the opening marks first.", "Return to Stand Map", "v0.1", "Press Esc, then choose Return to Stand Map." (only once marks are done), "Your second half", "Press Esc to lower the tablet.", "Draft only · No trees cut", and:
"Keep marking competitors to fell here in 3D, or press Esc to return to the Stand Map to finish marking from above—it's faster."
No "CCF-S1" and no "walking the rack" appeared in the screenshots I read.

## Player.log exceptions
0 in every normal walk at both sizes. The three logs where I killed or froze the server each hold one handled line naming a timeout type (CCF_BRIDGE_STOP or CCF_BRIDGE_DELIVERY_STOP), with no crash.

## Scope
Only `Assets/**` and this handoff folder changed. Commit identity and Executed-By lines are correct. No host paths or names in the diff.

## Not tested
Cancelling or replacing the walk from the Stand Map (the server refused a second registration during a walk; automated test only), Windows, the launcher, the browser page, and the 1080 size for the other walk types. My second-half setup made its groups through the server, then finished the Habitat Tree in the player.

APPROVED
