# Independent review: Continue, Stage 4 card and Inspect Cell

Reviewed commit `d6e0579923c9f5a637900e62183773970bdab47a` (code at `ba5f7262ad50118e61360efbb8b4a9df78fa55de`) against base `8a9a71c54f5106ed133e621b4aa2837afc771690`.

The Stage 4 card and the Inspect Cell button are fixed. Continue is fixed for ordinary numbers of saves: I never got an untouched Year 0 woodland from it. Two cases remain where Continue never opens the saved games list, however often it is pressed. Both come from how a retry works, in `main.js`.

## Blocking

### B-1. If the first woodland read fails once, Continue and Load both stop working

Requirement 1 says a failed check must leave the game usable. I ran every step below at 1920x1080. At 1280x720 I confirmed only that Continue stays waiting and Re-read cannot be reached.

1. Have Stage 3 progress and three loadable saves. Make the first `api/multi/stand` request answer 503. Every later request is normal.
2. Go through the opening pages and press Continue Scenario 1.
3. After ten seconds the menu says "Could not check saved woodlands. Try Continue again or choose Load / Continue Save."
4. Press Continue again. The same message returns after another ten seconds. The woodland is never read again: one `stand` request in total.
5. Choose Load / Continue Save, a save, then Load. Nothing happens and no message appears.

Both things the message suggests are dead ends. The Re-read button that would help is behind the menu and cannot be reached. The ways out I found are reloading the page, or Just Show Me the Controls, which uncovers Re-read.

This is new. On the base, Continue closed the menu and Re-read could be pressed and worked. It then gave a Year 0 woodland, so the base was wrong in a different way.

Cause: `onScenarioOneClick` checks saves only when `resumeChecked` is true, and only a successful woodland read sets that. A retry should read the woodland again when there is none and no read is running.

### B-2. With many saves, pressing Continue early means it never works

The ten-second limit throws away the running check, and each retry starts again from nothing.

1. Have Stage 5 progress and 40 loadable Year 48 saves.
2. Open the game and press Continue as soon as the menu appears.
3. "Could not check" appears at 10 seconds. Pressing again straight away gave the same result at 20 and 31 seconds.

Control: with the same saves and no early press, the game's own check finished after 13 seconds and Continue then opened the list. So the answer was on its way and was discarded.

| Saves | Time for one check on this desktop (i5-8500) |
|---|---|
| 20, Years 12 to 24 | 2.5 to 3.2 s |
| 40, Years 12 to 24 | 4.9 to 5.7 s |
| 10, Year 48 | 3.8 s |
| 30, Year 48 | 10.0 s |
| 40, Year 48 | about 13 s |

A slower laptop would reach the limit with fewer saves. I did not measure one. The original fault also hit players with many saves hardest.

Load / Continue Save does still work, but after one timeout its list stayed empty for 14 seconds with nothing to say it was loading. After three quick retries with 100 saves it was still empty after 40 seconds, because the abandoned checks were still running.

Cause: `continueFailed` sets `savesCheck = null`. Keeping the running check, letting a retry join it, and letting a late answer update the menu without opening anything would fix this.

## Notes

- **N-1. A survey still pauses Stage 4.** Reopen with Stage 4 progress, use Import Local Survey, leave the survey, then Menu > Load a Year 12 save. The card is missing. Continue brings it back. The base does the same. I kept this as a note because it needs that detour and one press recovers it. The new code also loses the spoken "Looking at trees.csv. This survey is read-only…": only "Advance to Year 12 to start Stage 4." was heard, where the base spoke both.
- **N-2. The controls lesson wins over Continue.** Choose Just Show Me the Controls with Stage 4 progress, reopen, press Continue and load a Year 12 save. The controls card shows. Continue once more brings Stage 4. Same on the base.
- **N-3. An out-of-date message.** If the first woodland read arrives after the ten-second limit, "Could not check saved woodlands" stays on the button although the check has since worked. It is still there after opening and closing the list.
- **N-4. The Stage 4 year message is only spoken.** After loading a Year 8 save, nothing on screen says why the card has gone. Same on the base.
- **N-5. Stages 3 and 5 paused by the player** stay paused after Continue then Load. The fix restores Stage 4 only, as asked.
- **N-6. Test gaps.** The new driver has no failed first read and no check that outlasts the limit on both tries, so it misses B-1 and B-2. It also still passes when the line that ignores an old answer is removed.

## What I tested

Own script in Chromium, with real save files made through the game's API and lesson progress put in place by the script.

- **Both sizes:** keyboard only, including Escape and repeated presses; loading Year 12, then 8, then 16; page reload of a running game with an early press; an old answer arriving during a retry; paused progress restored by Continue then Load; a late first read; B-1 (partly at 1280x720); N-1; Inspect Cell.
- **1920x1080 only:** the `?` shortcut, Settings, Encyclopedia and Replay the introduction during a wait; cancel then press again; cancel the list then load from the menu; pausing a lesson on purpose; no saves; Scenario 2; Restart; Stages 1, 2, 3 and 5; two tabs; B-2.
- **Two tabs:** a load in a tab whose woodland was replaced by the other tab is refused with a message, and nothing is lost.
- **Inspect Cell:** background, text colour and ring were right with the button off, hovered and on, and it did not move. I looked at the pictures and both states read clearly.
- **Breaking the fixes:** nine breaks in a scratch copy, using a shortened driver at 1280x720. Eight made it fail as they should. The ninth is in N-6.
- **Files:** all changes are inside the permission. Release builds of the solution and the UI had no warnings or errors.

A few runs at 1280x720 timed out while three browser runs shared the computer. They passed when run with less load.

## Not tested

Windows, the desktop launcher, the 3D walk, a real screen reader, other browsers, and a slower computer. I did not repeat the long suites listed as already passing, and I did not measure contrast ratios myself beyond the builder's driver.

NEEDS CHANGES
