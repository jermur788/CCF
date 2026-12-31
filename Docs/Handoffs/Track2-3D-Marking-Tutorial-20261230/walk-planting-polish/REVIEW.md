# Independent review: planting polish in the Unity 3D walk

- **Commit reviewed:** `ef881acbf29fc4df2b9671cbbc70738a1d126af5`. The built code is `ffc7fb33eec31f31da1a3a5667c0972435657721`; only the handoff was added after it.
- **Base:** `d1eb8e67eeb43c80acd5975ddf3999d6eec7d3ec` (player code `8bf042716`)
- **Reviewed:** 2026-12-30 to 31, on `review/unity-3d-walk-planting-polish-20261230`. The reviewer did not write the code and added only this file.
- **How:** read the full diff, viewed all 6 proof sheets, and ran the supplied Linux player against the Build A server on random private ports with real mouse, wheel and keyboard input. The Unity Editor was not opened, so the test suites were not rerun.

No owner FAIL condition was met and nothing blocking was found. Finding 1 is the one worth a follow-up.

## Evidence names

Own captures are in `~/ccf-scratch/walk-planting-polish-20261230-review/shots/`. At 1280x720, free-walk names start `v2free720-free-`, preview names `v2look720-look-` and guided names `v2guided720-guided-`. At 1920x1080, replace 720 with 1080. `bguided...` is the BEFORE player. Undo frame names end with the time since U was released.

## Sign-off

| Item or FAIL condition | 1920x1080 | 1280x720 |
|---|---|---|
| 1. Preview is see-through and keeps leaf shapes, for oak and beech, over open ground and against vegetation | VERIFIED (20-oak-clear, 21-beech-clear, 22-beech-cover, 23-oak-cover) | VERIFIED (same names) |
| 1 FAIL: leaves still read as solid pale-blue squares | VERIFIED, not met (20-oak-clear, 07-beech-shaded; see finding 3) | VERIFIED, not met (same names) |
| 1 FAIL: cannot be told apart at a glance from planned or planted | VERIFIED, not met (21-beech-clear, 23-oak-cover; all three states in view) | VERIFIED, not met (same names) |
| 1. Private material only, released on leaving, no shared asset changed | VERIFIED (code; does not depend on size, no image) | VERIFIED (code; no image) |
| 2. "Very shaded here." | VERIFIED (07-beech-shaded, 20-oak-clear) | VERIFIED (same names) |
| 2 FAIL: that chip wraps onto two lines | VERIFIED, not met (07-beech-shaded, the longer species name) | VERIFIED, not met (07-beech-shaded) |
| 2. "Too close to a living tree." | VERIFIED (09-living) | VERIFIED (09-living) |
| 2. "Planned planting added to the Work Plan." | VERIFIED (02-double-400) | VERIFIED (02-double-400) |
| 2 FAIL: old wording remains in the game | VERIFIED, not met (search of all of `Assets`; no image) | VERIFIED, not met (same search) |
| 2 FAIL: pause card omits plantings | VERIFIED, not met (11-pause) | VERIFIED, not met (11-pause) |
| 3. Double-click sends one request and keeps the confirmation, at 0.2, 0.4 and 0.5 s | VERIFIED (02-double-200, 02-double-400, 02-double-500) | VERIFIED (same names) |
| 3 FAIL: double-click shows "That spot is already in the Work Plan." | VERIFIED, not met (same names; see finding 1 for a slipped hand) | VERIFIED, not met (same names) |
| 3. A quick click on another spot still plants | VERIFIED (08-pair; both accepted, 0.43 s apart) | VERIFIED (08-pair; both accepted, 0.42 s apart) |
| 3. Same spot can be replanted straight after Undo | VERIFIED (relay record; no image) | VERIFIED (relay record; no image) |
| 3. A retry after a real refusal is sent | VERIFIED (relay record: both living-tree clicks answered; 09-living) | VERIFIED (same) |
| 4. Quick Undo clears the added message | VERIFIED (04-undo frames: message gone while the sapling is still shown, then the removal message) | VERIFIED (same) |
| 4 FAIL: the added message stays after a quick Undo | VERIFIED, not met (04-undo frames) | VERIFIED, not met (04-undo frames) |
| Guided Scenario 1 unchanged, compared with BEFORE | VERIFIED (30-guided, 31-after-p, 32-pause against bguided1080) | VERIFIED (same names against bguided720) |
| Nothing else changed; only permitted files | VERIFIED (7 scripts under `Assets/ForestPrototype` and the handoff; no image) | VERIFIED (same) |
| No exceptions | VERIFIED (0 in this review's Player.log files) | VERIFIED (0) |
| Frame time | UNCONFIRMED by the reviewer (builder's table only: worst -1.0%) | UNCONFIRMED by the reviewer (builder's table only: +1.4%) |
| EditMode 1111 and PlayMode 14 | UNCONFIRMED by a rerun (saved results read: all passed, none skipped) | Same; does not depend on size |

## Code checks

- **The click guard cannot lose a request for good.** It starts only after an accepted planting, lasts 550 ms from the reply, and covers less than 5 cm on each axis. A refusal never starts it and a confirmed Undo clears it. No sapling is allowed that close to another, so it cannot swallow a planting the server would accept.
- **Withdrawing the message cannot hide a refused Undo.** Only the added message has the new condition. A refusal is posted separately as an error, which is always shown. This was read, not provoked live.
- **The preview material is a private copy** of SprayMist. Only that copy's colour and texture change, and `RackPlanting.Dispose` destroys it.
- **The proof is genuine.** The player's folder digest matches. All 28 raw frames match the native captures byte for byte. AFTER records name `ffc7fb33e` and BEFORE records name `8bf042716`.
- **The earlier native crash was caused by the capture script.** Its log shows the script failing with an X11 BadWindow error and the display stopping. The player log then shows a lost display connection, followed by the crash. This review's 10 player runs all exited normally.

## Findings

None are blocking.

1. **Medium: a double-click with a small hand slip can still replace the confirmation, at longer reach.** Aiming about 26 degrees down, a slip of 4 pixels down, or 3 across and 3 down, moved the aim 6 to 7 cm. The second click was sent and the message became "Too close to another sapling." There was still only one order. Slips of 2 pixels down or 4 across were fine there, and every slip up to 6 across and 4 down was fine at close range. This is not the owner's FAIL line, which names a different message, and the previous version has no guard at all. But it is the same annoyance. A fixed ground distance shrinks to very little mouse movement at a shallow angle, so a slightly larger distance, still below the server's sapling spacing, would fix it. Reproduce: P, aim near the limit of reach, click, move 4 pixels, click within 0.4 s (`v2slip720-slip-51-slip-26-0-4`; tested at 1280x720 only). File: `Assets/ForestPrototype/Bridge/RackSession.cs`, `Plant`.
2. **Low: the opposite stale message remains.** After Undo, planting again straight away leaves "Planting removed from the Work Plan." on screen for up to about 3 seconds while the new sapling is already there. The added message waits its turn. Reproduce: plant, U, plant within a second or so (`free720-free-02-double-400`). This was outside the owner's request. File: `RackPlanting.cs`, `Confirm`.
3. **Note for the owner's eye: beech is denser than oak.** Seen from above, overlapping beech leaves build up to a strong cyan and little shows through the middle of the crown. The leaf shapes and gaps stay clear, and from the side it is plainly see-through. Compare `07-beech-shaded` with `21-beech-clear`. File: `RackPlanting.cs`, `GhostMaterial`.
4. **Note: handoff count.** It says 17 clean logs plus one crashed start. The folder holds 17 in total: 16 normal runs and the crashed one. None contains an exception.

## Do the new tests catch breakage?

Yes, by reading, supported by the saved run on the old code, where 9 tests failed (8 EditMode, 1 PlayMode).

- Remove the click guard: the double-click test sees two requests and fails.
- Remove the message condition: the PlayMode test still sees the added message and fails. Its second half fails if only the pending-Undo part is removed.
- Put back the old opacity or drop the leaf texture: the preview material test fails.
- Put back the longer chip text: the fit test fails.

Gaps: no test covers a slightly moved second click, the guard being cleared by Undo, or its expiry. The first gap is why finding 1 was not noticed. No fault was injected, because that needs the Unity Editor.

## Not checked by the reviewer

The Unity suites, frame times, save/load, a refused Undo in the live player, a full guided playthrough, Windows and other screen sizes. All players, servers and displays started for this review are closed.

INTEGRATION DECISION: APPROVED
