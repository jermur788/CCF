# Second review: the Continue repair

Reviewed commit `b17cf8064b9c9fc5fb6446eb7230c87cfb684879` (code at `46bd262e48efa9be8146a1a74eb27b75362b7741`). Repair compared with `d6e0579923c9f5a637900e62183773970bdab47a`.

- **B-2 is fixed.**
- **B-1 is fixed for one failure, two failures and a refused connection. It is not fixed for a woodland read that never answers**, which the repair requirement also names.
- I found no other fault caused by the repair.

## Blocking

### B-1, "no answer" part. Continue and Load never read the woodland again

The requirement says a Continue retry reads the woodland again and reaches the list, and that this covers no answer.

1. Have Stage 3 progress and three loadable saves. Let the first `api/multi/stand` request go out and never answer it. Every later request would be normal.
2. Go through the opening pages. The loading screen gives way after 30 seconds.
3. Press Continue Scenario 1. After ten seconds the button says "Still reading the woodland. Try again or reload the page."
4. Press it three more times, 65 seconds apart. The message returns each time. There is still only one `stand` request and the list never opens.
5. Load / Continue Save behaves the same way.

I moved the browser clock forward to pass the time. Both buttons were tried at 1920x1080. The builder's own test expects this result: it checks that only one read was made.

The message is also wrong about what helps:

- "Try again" cannot work, because nothing is sent.
- "Reload the page" works in a browser. In the desktop app, reading `ManagementView.cs` shows that reloads are cancelled and browser shortcut keys are off. The player would have to quit and reopen. I did not run the desktop app.

**How likely it is:** I only produced this by holding the request back. I did not see the real server do it. The base is worse here: Continue closes the menu, and the Menu button is not visible. I marked it blocking because the requirement names this case, not because I expect players to meet it often.

**Cause:** `waitForMenuRead` in `main.js` starts a new read only when `state.busy` is false, and the unanswered read keeps it true. The saves check already has a rule that replaces it after a minute. The woodland read has none. The read itself lives in `commands.js` and `api.js`, which are outside the current permission, so a repair may need that widened.

## Notes

- **R-1. A check that takes over a minute can still be restarted.** The message says "Press Continue to keep waiting", but a press after 60 seconds cancels the running check and starts again. By code reading only. At the speed measured here it would take roughly 200 Year 48 saves, or fewer on a slow computer.
- **R-2. An older list reply can hide a new save.** If the player saves while the list is still loading, the older reply can replace the newer list, so the new save is missing until the window is reopened. The save is safe and its message stays. The list code was not changed by this work.
- **R-3. A survey left open, then a failed first read after a page reload.** Neither the menu nor the survey was showing after the opening pages, only the alert. The base does the same.

## What I tested

I used my own script in Chromium with real save files made through the game's API. Lesson progress was put in place by the script.

| Check | 1920x1080 | 1280x720 |
|---|---|---|
| B-1 by keyboard on Continue and Load: first read fails once, twice or is refused, then a real Load | Pass | Pass |
| Switching between Continue and Load while waiting; Settings cancels a waiting Load | Pass | Pass |
| Slow saves check: presses join it, and a late answer opens nothing | Pass | Pass |
| Load from the in-game menu, saving, a failed list read, a damaged save, restoring a backup | Pass | Pass |
| Page reload during play with a failed first read, then Continue or Load | Pass | Pass |
| Survey introduction spoken; Load works after leaving the survey | Pass | Pass |
| Saves check that never answers: replaced after a minute, never more than one open | Not completed | Pass |
| 3D-walk lock on the saves request still triggers the walk check, and a retry works | Pass | Retry only |

**Real run with 40 Year 48 saves, 1920x1080, nothing held back.** I pressed Continue at 0.7 seconds and again when the limit message appeared at 11.1 seconds. The list window opened at 12.9 seconds, said "Checking saved woodlands…", and showed all 40 rows at 24.7 seconds. There were two saves requests in total. Loading the last save gave Year 48 and the Stage 5 card.

**Quick confirmations.** The builder's card tests passed 9 of 9 at each size. They cover the Stage 4 card, restoring paused progress, the pause on an earlier year, and Inspect Cell. The builder's timing tests passed 11 of 11 at 1920x1080.

**Breaking the fixes.** I used a scratch copy of the builder's driver at 1280x720, limited to the repair tests. It passed 16 of 16 unbroken. All nine breaks made it fail:

- B-1: no new read on retry; no recovery before Load.
- B-2: check thrown away at the limit; check replaced on every press; unanswered check never replaced; late answer opens the list; superseded answer accepted.
- List loading message removed; survey announcement order restored.

The "never answers" woodland test cannot catch the blocker above, because it expects a single read.

**Build and files.** Release builds of the solution and the UI had no warnings or errors. All changed files are inside the permission.

Some runs used two browsers at once. The final result for every check in the table was a pass. Earlier failures came from my script checking too early or moving the clock too soon, and passed once corrected.

## Not tested

Windows, the desktop app, a real 3D walk, a real screen reader, other browsers and a slower computer. I did not repeat the long suites listed as already passing.

NEEDS CHANGES
