# Review: Clear undergrowth and lesson stage on the 2D walk bridge

- Commit reviewed: `86e9233db818d11c355ac9b66d61a8613f3e42fe` (two commits)
- Base: `09469402953a904d16668f9511ea302d466b7a1b`
- 3D client read for the contract: `d886c432f` (`RackSession.cs`, `RackPlanting.cs`), and `RackWalk.cs` in the launcher
- Setup: .NET SDK 8.0.133, frozen engine DLL hash matched, headless Chromium with `CCF_ANGLE=gl`. No Unity, no visible windows.

## Sign-off

"Ran" means run by this reviewer. "Log" means read from the supplied logs for this commit.

| # | Requirement | How checked | Evidence | Result |
|---|---|---|---|---|
| 1 | Status reports `draftSpotClear: true` | Ran | Live server, Stage 3 journey, `UnityBridge.Tests` | PASS |
| 2 | `SpotClear` accepted next to Plant and Shelter, one ordered result each, own order ID | Ran | Live six-item mixed request: duplicate Plant and out-of-rack clearing refused, the other four accepted | PASS |
| 3 | `SpotClear` without Plant, and with a tree mark in the same request | Ran | Live server and real page | PASS |
| 4 | Replay, reused ID with another body, stale fence, wrong walk | Ran | Same reply on replay; 409 `RequestIdReused`; 409 for the other two; nothing added | PASS |
| 5 | Wrong rack, look-only walk, approved plan | Ran | `UnityBridge.Tests`: `OutsideWalkRack`, `WalkObserveOnly`, `WorkPlanAlreadyApproved` | PASS |
| 6 | Expired lease | Ran | Real 61 s expiry: late clearing refused 409, earlier draft kept | PASS |
| 7 | Undo | Ran | Client order (shelter, clearing, plant) in `UnityBridge.Tests`; double Remove gives `UnknownWorkOrder`; a later walk gets `PlantingNotFromWalk`; Stand Map Remove button works | PASS |
| 8 | Survives Save v3 reload from a draft and from an approved plan, then executes | Ran + Log | `UnityBridge.Tests`; separate live HTTP run in log; save suite 155/155 in log | PASS |
| 9 | Shows on the Stand Map on return | Ran | Real page list and toast; screenshot of the Stage 4 Work Plan inspected, no clipping | PASS |
| 10 | Wording without Clear undergrowth unchanged | Ran | Empty walk and plant-only walk show the old sentences | PASS |
| 11 | Lesson gated by `walkLesson: true` | Ran | Base server really refuses `lesson` with 400; page sends none when the flag is missing | PASS |
| 12 | Lesson echoed in walk reply, status and `walk.lesson` | Ran | Stage 3 and Stage 4 journeys, live server | PASS |
| 13 | Stage 3 beech, Stage 4 sessile-oak, Stages 1 and 2 no species | Ran + Log | Journeys and unit test ran; live Stages 1 and 2 from log | PASS |
| 14 | No stale lesson after return, cancel, expiry, page reload then return, or a new walk | Ran | Live server and real page. Registering over an opening walk is refused (409 `WalkOpening`) | PASS |
| 15 | No lesson when paused, finished, in the Scenario 1 Replica sandbox or in Scenario 2 | Ran | Paused and finished in the journeys; Replica and Scenario 2 in my own page runs | PASS |
| 16 | `objective` stays null on free walks; desktop message unchanged | Ran | Message has only `type`, `bridgeUrl`, `rackIndex`, `observeOnly`, `walkKind`, all accepted by the launcher | PASS |
| 17 | Callers that omit the new members are unaffected | Ran | Base page scripts on the reviewed server planted and returned normally; a first-contract walk reply has its old members only | PASS |
| 18 | Matches the 3D client | Read | Kind, rack, coordinates, null species, distinct order IDs and result count all meet the client's checks | PASS |
| 19 | Bad input refused | Ran | Missing or extra fields, wrong types, nulls, 65 characters, whitespace, broken Unicode, duplicate members and oversized stage all give 400 | PASS |
| 20 | Stage 4 lesson moves on after a walk that adds oak, shelter and clearing | Ran | Two groups added, executed, lesson reached `cycle-review`, both patches cleared | PASS |
| 21 | Fence: only the 2D lab changed, no engine, lesson card, Scenario 2/3 or builder edits | Ran | `git diff --name-only` and an empty diff for `src/Core` and the lesson files | PASS |
| 22 | Rules stay in the engine; no forestry maths in JavaScript | Read | The server calls the existing `AddSpotClear`; the page only adds labels and lesson context | PASS |
| 23 | No personal names, handles or host paths; correct words; `Executed-By` on both commits | Ran | Search of added lines and commit messages | PASS |

## Do the tests fail when the behaviour is broken?

Ten deliberate breakages in a scratch copy. All ten were caught.

| Breakage | Caught by |
|---|---|
| Clearing added as a shelter | `UnityBridge.Tests` |
| Clearing left off the walk's list | `UnityBridge.Tests` |
| Lesson kept after the walk ends | `UnityBridge.Tests` |
| Lesson missing from walk replies | `UnityBridge.Tests` |
| Lesson missing from status | `UnityBridge.Tests` |
| Page does not send the lesson | Stage 3 journey |
| Return list leaves out planting | Stage 3 journey |
| Toast does not mention Clear undergrowth | Stage 3 journey |
| Page keeps the lesson while paused | Stage 3 journey |
| Wrong Stage 4 species | Stage 4 journey |

## Findings

Blocking: none.

Notes, none of which block:

1. **The 3D client does not read `lesson` yet.** Neither client file at `d886c432f` mentions it. The data is ready, but the walk will not choose beech or oak until the client is changed.
2. **Return list is brief.** With two plants it shows `P2W0003 · Plant` and `P2W0006 · Plant`, with no species or place. The Work Plan lists the same orders below it.
3. **Two names for one job.** The list and toast say "Clear undergrowth". The existing map tool button says "Spot Clear".
4. **Removing a plant before its shelter blocks later additions (rule not changed here).** Reproduce: add Plant and Shelter at one point, Remove the Plant, then add a SpotClear elsewhere. It is refused with `ShelterNoTarget` until the shelter is removed. The 3D client removes the shelter first, and the README says to do so.
5. **Coverage.** No committed test covers the Replica sandbox, Scenario 2 or older page scripts for this feature. I checked all three by hand.
6. **One intermittent failure in the supplied logs.** The first JavaScript run had a 409 `UnityBridgeBusy` in `checkpoint-api.test.mjs`. That test is unchanged. It did not recur in the builder's repeat or in my two runs. I did not find the cause.

## What I ran and what I took from logs

Ran on this commit:

- Release builds of the solution, `src/Ui` and `tests/UnityBridge.Tests`: 0 warnings, 0 errors.
- `UnityBridge.Tests`: PASS, 859 main checks plus groups.
- Stage 3 and Stage 4 browser journeys at 1280: PASS, no page or console errors.
- The JavaScript set, in two parts: 120 of 121 pass. The one failure is "a short review preview cannot finish Stage 3 before four committed years". It fails the same way on the base (5 pass, 1 fail in that file).
- Module graph: PASS, 64 modules.
- My own live-server and real-page checks listed above.

From logs: `Phase1.Save.Tests` 155/155, `golden.mjs`, the seven `skip.mjs` cases, `MultiCycleSkip` 7/7, and the live Stage 1 and 2 walks.

## Not tested

- The real 3D client and the desktop launcher were not run. Their code was read, and a stub received the desktop message.
- Windows, and page widths other than 1280.
- Clear undergrowth from a walk with Money on.

APPROVED
