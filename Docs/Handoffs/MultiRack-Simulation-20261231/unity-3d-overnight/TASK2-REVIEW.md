# Task 2 · Independent review

Reviewed commit `1452753195d00c51448b6bbd055bc2fb4ec959ba` (player code `4924b46e2332a15368a7e5fb1316c16b60b26475`), against base `24ddddc5f1c3f775c533b84115b637d0476b2710`. The reviewer did not write this work.

I played the L04-4924b46 Linux player on a private virtual display at 1280×720 and 1920×1080, with the matching Stand Map server. Pictures are in `~/ccf-scratch/overnight-3d-20261231-evidence/task2-review/shots/`. Names below are files in that folder. Frame sheets show every distinct frame I could capture, at about 8–13 frames a second. The label above each frame is the latest log line and can run one or two frames ahead of the picture.

## Requirements

| Requirement | Result | Evidence |
| --- | --- | --- |
| 1. Spade, pouch and gloved arms in the `P` tool, matte field-worn materials | VERIFIED | `a720-equip-0.jpg`, `m1.jpg`, `m8.jpg` (1080). Matches the approved player-view sheets. |
| 1. Beech and oak only, no birch whip in Scenario 1 | VERIFIED | The rig holds only oak and beech stock and hand plants. Scrolling offers two species. Scenario 1 walks: `m11.jpg`, `m13.jpg`, `m17.jpg`. |
| 2. Clip: Idle | VERIFIED | `a720-idle-0.jpg`, `a720-equip-0.jpg` |
| 2. Clip: Walk, and idle → walk → idle | VERIFIED | `a720-walk-0.jpg`, `i1080-walk-0.jpg` |
| 2. Clip: Full planting | VERIFIED | `a720-full-0.jpg`, `a720-full-1.jpg`, `b1080-full-0.jpg`, `c720-hillfull2-0.jpg` |
| 2. Clip: Short planting, with the Settings toggle | VERIFIED | `m2.jpg` (toggle), `a720-short-0.jpg`, `i1080-short-0.jpg`. The setting was still On in a new player process. |
| 2. Clip: right-click Lift Out | VERIFIED | `a720-lift-0.jpg`, `i1080-lift-0.jpg` |
| 2. No near-plane clipping | VERIFIED | No cut geometry in any frame sheet. The automated clearance test also caught a deliberate 20 cm shift towards the eye. |
| 2. Clean switching between spade, spray can and tablet | VERIFIED | `a720-cswitch-0.jpg`, `a720-liftb-0.jpg`, `d720-slow2-0.jpg`. Only one tool was ever visible. |
| 3. Planned saplings unmistakable inside gold rings | VERIFIED | `m16.jpg` and `m7.jpg` against the old player in `m17.jpg` (top row). Native-pixel crops at 5 and 10 m: `m9.jpg`. |
| No Player.log exceptions | VERIFIED | 0 in all 16 logs from the new player, including one return visit. |
| Only permitted files changed | VERIFIED | The full file list is inside `Assets/` and this handoff folder. No scene, package, save or tutorial file changed. |
| Imported art matches the pack | VERIFIED | The FBX and three textures have the pack's SHA-256 values. None of the pack's comparison or report images were imported. |

## Trying to break it

| Case | Result |
| --- | --- |
| Rapid left and right clicks, species scroll during a stroke | One order per stroke. The species did not change. |
| Tablet, paint key, Esc, lost focus, walking or turning away during a stroke | The stroke stops, the accepted sapling appears, and the server draft matches. |
| `U` during a stroke; `U` followed at once by right-click | The planting was removed once. No stray Lift and no orphan sapling. |
| Leaving during a stroke, then returning | The order was kept and redrawn. |
| Right-click on an own planting | Lifted once, with the Lift action. |
| Right-click or `U` on an older visit's planting | Nothing happened and the server order stayed (`b1080-reentry-revisit2.jpg`). |
| Right-click with no planting under the aim | Nothing happened. |
| Refused plantings (same spot, too close to a trunk) | A plain message, no stroke, no sapling, no order. |
| Replies held for 2.5 s; first reply lost | An identical retry, one order, and no late stroke after walking off. |
| Steep slope, dense bracken | Sapling and ring sit on the ground. The stroke looks correct. |
| Level view and looking up | The kit drops out of view cleanly. |
| Right-click with a spray can | Still clears the mark (server confirmed Crop Tree, then no mark). |
| Sapling directly behind a trunk | The trunk hides it. Nothing showed through terrain (`m10.jpg`). |

**Spade and hands.** I saw no unsupported spade, detached hand or wrong blade depth. The change of grip happens below the picture.

**View movement.** Strokes ease in and out over about half a second. An interrupted stroke cuts straight back to the player's own view in one frame (note 1).

**Saplings.** I checked both species at about 2, 5 and 10 m, in open and dense cover, at both sizes. They read as small orange-leaved trees. Established saplings are green and have no gold ring.

**Scenario 1.** The spade cannot be equipped in its guided walks. I pressed `P` in the first thinning, second half, follow-up and closing walks, and nothing changed. Tutorial text is unchanged in the diff. A free marking walk in the same woodland does allow the spade, with oak and beech only.

## Can the new tests fail?

I broke nine things on purpose, ran the affected tests, then restored everything. `git diff` is empty.

| Deliberate fault | Caught? |
| --- | --- |
| Accepted sapling never revealed after a stroke | Yes, 4 cases |
| Lift allowed on another visit's planting | Yes |
| Longer retry wait removed | Yes |
| Planned sapling back to its old height | Yes, both species |
| Short planting setting ignored | Yes |
| Kit moved 20 cm towards the eye | Yes, by the Lift case |
| Short clip swapped for Full | Yes |
| Clicks accepted in the middle of a stroke | **No** |
| Pending Lift kept after the session refuses it | **No** |

The two misses are note 2. Both behaviours worked in the live player.

## Findings

No blocking findings.

Notes, all optional:

1. **Interrupted strokes cut rather than ease.** Start a stroke, then walk or turn after about 1.5 s. The view jumps back from the crouch in one frame (`a720-fullcutwalk-0.jpg`, `a720-fullcutlook-0.jpg`). It is brief and returns control at once. A short blend would be softer.
2. **Two planting rules have no automated test.** These are ignoring clicks during a stroke and dropping a refused Lift. Add tests when this file is next touched.
3. **The plant slides at the start of Lift.** The tall orange sapling is replaced by the small green hand plant, which appears near the blade and slides to the ring over about half a second (`a720-liftb-0.jpg`, 0.64–0.98 s).
4. **Taking out or stowing the spade changes the zoom in one step.** The kit uses the approved 62° view, which is narrower than the normal walk view.
5. **The planted whip is green and about 0.5 m, while the planned sapling is orange and 1.18 m.** The swap is visible at the end of a stroke. The handoff describes this as a readability choice, so it is for the owner to judge.

## Not tested

- The full EditMode and PlayMode suites and the clean compile. I relied on the builder's recorded results (1,187 of 1,187, 18 of 18, same 272 warnings) and ran only the affected test classes.
- A complete Scenario 1 tutorial from start to finish. I opened four of its guided walks.
- A server outage longer than both attempts, other screen shapes, Windows, and the laptop.
- Real-time smoothness. This PC ran at roughly 8–13 frames a second in these scenes, so I could not judge comfort at higher frame rates.

APPROVED
