# Narrow re-review: Stage 2 candidate switches

- Commit reviewed: `f0b8ca059039cfa524544a381718bacf19e6ab1e`
- Previously reviewed: `071b8643c2a44260c961aa665761657b69659430`
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Scope: the single change in `startLesson` (`tutorial/runner.js`), the two remaining B1 routes, and resuming later Stage 2 steps.
- Result: **both routes are fixed, later steps resume correctly, and there are no blocking findings.**

## Results

I played these in real Chromium at 1280x720 with player controls, on a Release build of this commit. "Tab check" means pressing Tab until it came back to the first tree, and checking every stop against the woodland's marked Crop Trees.

| Case | Switches afterwards | Tab check |
|---|---|---|
| **Route 1.** Early look at Stage 2, finish Stage 1 with Show Crop Candidates on in Rack 1, switch to Rack 2, Start Stage 2 | Both off on both racks | Rack 1: 4 of 4 marked. Rack 2: 4 of 4 marked. No other trees. |
| **Route 2.** Pause on `review`, turn Show Crop Candidates on in Rack 1, switch to Rack 2, resume from the Learn list | Both off on both racks | Rack 1: 4 of 4. Rack 2: 4 of 4. No other trees. |
| **Route 2, varied.** Habitat on in Rack 2, Crop on in Rack 1, resume on Rack 1 | Both off on both racks | Rack 2: 4 of 4. Rack 1 not repeated. |
| **Starting Menu.** Crop on in Rack 1 while on `review`, switch to Rack 2, then Continue Scenario 1 | Both off on both racks | Rack 1: 4 of 4. Rack 2 not checked. |
| **Normal entry** from the completion card, Crop left on in Rack 1, Rack 2 active | Both off on both racks | Rack 1: 4 of 4. Rack 2 not checked. |
| **Normal entry**, Rack 1 active | Both off on Rack 1, the only rack with stored switches | Not checked |

For contrast, while Route 2 was paused with the switch on, the first six Tab stops were all unmarked trees.

**Resuming later Stage 2 steps.** Each stayed on its step. The active rack's switches reset, as they did before this change, and the other rack kept the player's choice.

| Step | Other rack's switch before | After resume |
|---|---|---|
| `wave2` | Rack 1 Habitat on | Still on |
| `wave2`, second time | Rack 1 Crop on | Still on |
| `execute` | Rack 1 Habitat on | Still on |
| `advance2`, after an early visit | Rack 1 Habitat on | Still on |
| `advance2`, normal play | Rack 2 Crop on | Still on |

**Other lessons and finished stages.** The clear needs both the Stage 2 lesson ID and an unfinished Stage 2 that is new or on its first card. In the browser:

- Resuming Stage 1's first card and starting Stage 3 both left the other rack's switch on, as before.
- Reopening the finished Stage 2 showed its completion card, kept it finished and left the other rack's switch on.
- Opening the finished Stage 1 and returning to Stage 2 came back to `wave2`.

## Question: are the second-thinning cards skipped on the base build too?

**Yes, by code reading. It is an existing problem, not a blocker.**

On this commit I saw it happen. After the early visit, Stage 2's starting point was still Year 0, before the first thinning. Pressing Continue on `review` then went straight to `advance2`, and `competitors`, `wave2` and `execute` were recorded as done. In normal play the starting point was Year 4, after the first thinning, and the lesson stopped at `wave2` as it should.

The base build works the same way:

- Its `startLesson` also records the starting point on the first visit only, and keeps it on later visits.
- The functions that record the starting point and count executed fells are identical in both commits.
- Its `wave2` and `execute` steps count from the stage's first card, as they do here. That card is `compare1` on the base and `review` here.

Stage 1's thinning therefore counts as Stage 2's on both builds. The base shows one extra reading card first. `competitors` needs a selected Crop Tree on both builds, so the skip happens once one is selected. The player can still thin by hand, and nobody gets stuck. It deserves its own small task.

## What I ran

- SDK 8.0.133. Release build: 0 warnings, 0 errors.
- Three browser sessions, one at a time, each with a fresh server and profile. No page or console errors in any of them.
- Two script waits timed out, and neither was a fault in the page. One helper turned off a switch I had already left on. The other waited for `competitors`, which finishes at once when a Crop Tree is selected. I covered `wave2` in a new session.
- My servers and browsers are stopped. The worktree is at the reviewed commit with no tracked changes.

## Not tested

- The base build in the browser; the answer above comes from its code.
- Resuming on the `competitors` step. It does not meet the new condition, so it follows the same path as the other later steps.
- Route 1 with Rack 2 marked by hand instead of with Extend Treatment.
- Page reload. Stored switches do not survive one.
- Checks already passed on this commit: module graph, saved-progress cases, Node files, scope and whitespace.
- Core.Tests, Phase1Save.Tests, the self-test and gate scripts, and Unity, as instructed.
- The parked items (nine outdated test files, N3, N4, N5 and N6) were not re-examined.

## INTEGRATION DECISION

Both remaining B1 routes are closed and no new problem was found.

APPROVED
