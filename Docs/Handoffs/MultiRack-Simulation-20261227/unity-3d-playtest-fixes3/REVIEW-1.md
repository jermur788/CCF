# Independent review: woodland walk fixes 3

- **Commit reviewed:** `c514736ccda6881fafbb0f9e003881af6a87f84e` (code `c2530bd9974819265e825988174d4bbdb5911520`; the last commit changes documents only). Base `62f1a3816689c9651dbab33d7acc26a160967cbe`.
- **Reviewer:** Claude Opus 5.6, medium effort, standard speed. Read-only; no other agents used.
- **Player:** CCF-S1-20261227-L108-c2530bd, Linux, Vulkan, with the 2D host from `946e48d0f` and disposable woodlands.

## Result

One blocking finding, in the second-half checklist. It needs a small text and condition change plus a test. Everything else asked for works in the player or is a note.

## Blocking

### R1. The second-half card says the Habitat Lens has no suggestions while the lens is showing them

**Where:** `RackFieldVisit.Guide` (SecondHalf item 3) and `RackStand.SecondHalf()` (`HabitatAvailable`).

**What happens:** `HabitatAvailable` counts suggestions in the second half only. The lens draws suggestions for the whole rack. On the real starter the engine suggests R1-75, R1-96 and R1-122, all in the first half, and none in the second. So every player on the real starter first meets the Habitat Lens through this line:

> F · Habitat Lens has no suggestions. Protect a tree if you find one.

Pressing F twice then shows green dotted rings, one of them about 3.5 m past the halfway line and in plain view at the start.

**Why it blocks:** the packet asks this item to introduce the Habitat Lens and tell the player to switch F to it and protect a Habitat Tree. On the only woodland this lesson uses, that instruction is never shown as a task. The line shown instead is untrue. The intended wording appears only after another tree in that half has been protected, when it is already ticked. A player who follows the green ring and protects R1-75 gets no tick and no reason, because it is in the first half (read from the code, not played).

**Steps:**
1. Use the starter at Year 0 with R1-99, R1-110 and R1-72 kept, R1-93 to fell and R1-122 protected.
2. Start the `s1-replicate` walk in Rack 1.
3. Press F twice and face R1-75.
4. The card and the green ring contradict each other. Seen at 1280x720 and 1920x1080.

**Tests:** the suite passes with this present. The full-walk test expects "no suggestions", and the wording for available suggestions is tested only with a hand-made report.

**Suggested fix:** always introduce the lens, and say what is true of this half. For example: "Cycle F to Habitat Lens. It suggests no trees in this half. Protect one if you find heavy branches or holes." Say that only this half counts. Add a test with suggestions in the first half only, checking the lens is introduced and the card does not claim it is empty.

## Notes (not blocking)

- **N1. Year 4 walks in Rack 2 are always sent to Rack 1.** After the follow-up walk, Stage 2 in 2D asks the player to check Rack 2. That walk also arrives with no objective, so by the code path it gets "Stage 2 · Check Rack 1". This follows the packet, and marking in Rack 2 still works, but the advice is out of place then. Unity is not sent the lesson step, so the lasting fix is in 2D. The handoff should mention it.
- **N2. Circular advice.** A Rack 1 walk without an objective says "Start a guided walk from Rack 1 to record this visit" to a player already on a walk from Rack 1. It also does not mention that marking works, which it does.
- **N3. Wrong picture on "Check your marks".** In Act 1 this card shows the second-half diagram, captioned "Dashed: still to mark". That task has not been introduced yet.
- **N4. A free crown looks unfinished.** The rivals item stays unticked, for example "0/1 groups", when a Crop Tree is rightly left alone. Nothing is blocked and the card says so.
- **N5. The wheel changes cans while the tablet is up and the cursor is locked.** This matches the packet, but the can bar is hidden then, so the change is unseen until the tablet is lowered.
- **N6. Stepping back past another Crop Tree changes the group.** Without aiming at the trunk, the nearer tree takes over. This is the requested rule. Aiming at the farther trunk wins.
- **N7. The starter check matches the recipe, as 2D does.** A hand-made woodland with exactly the starter's settings would also get the Stage 2 card. The Replica is excluded.

## What I exercised in the player

Real key and mouse input. Seventeen walks were completed, all with exit 0, the walk returned, the lock released, and no exceptions. All scripted checks passed. R1 was found by looking at the pictures.

| Area | Size | Result |
|---|---|---|
| Stage 2, Year 4: Rack 2 without objective, Rack 1 without, Rack 1 with, one after another | 1080p | Card and correct banner from the first logged frame, through full-screen tablet, Inspector, HUD modes and marking. From Rack 2, the banner follows a crossing both ways and a mark in Rack 1 is refused with a reason |
| Ordinary walks: other seed at Year 4, starter at Year 0 in Rack 2, starter at Year 5 | 720p | No Stage 2 card |
| First walk out of order: E, tablet, Enter on the tablet, pause and an early mark during the intro; habitat and own trees first; early tablet use; undo before and after review | Both | No step skipped. Enter on the raised tablet and pausing do not dismiss the intro |
| Resumed draft | Both | Starts at the tablet step; review appears only after raising and lowering |
| Checklist | Both | Ticks and unticks for one rival, three rivals, protect and undo. Wording fails as R1 |
| Inspector | 720p | Survives sweeps, switches on aim and on spray, closes once at about 12 m |
| Tablet and cursor | 720p | Mouse-look and walking work; locked clicks do nothing; Tab frees the cursor for zoom, pick and pin; Tab or Esc restores looking |
| Rings | Both | A trunk aimed at from 12.3 m beats a nearer Crop Tree at full strength. No rapid swaps on a walk past several. At 720p, 34 captured frames crossing a ring stayed steady |

At 1080p my first ring script walked away from the ring, so the crossing result comes from the corrected 720p run. I also looked through the builder's 1080p crossing frames on flat and sloping ground and saw no lifting or flicker.

No F10, Y or "Show me how" text appeared in the walk screens I viewed or in the walk's own strings. No Habitat Lens text appeared in the Act 1 cards viewed. Nothing was cut off at 720p.

## What I relied on

- Builder records: 903 EditMode and 4 PlayMode tests passing, a build with 0 errors, and 22 walks. Not repeated.
- Tests failing when the feature is broken: the pre-fix run failed both Stage 2 starter cases, the restored tablet step, ring distance and Inspector distance, as it should.
- Stale-draft refresh, fractional wheel input, drag, right-click pin, badge clicks, look-only walks and the Replica: code, tests and builder walks.

## Scope and safety

Only `Assets/` and the permitted handoff folder changed. The commit identity and trailers are correct and `git diff --check` is clean. I found no personal names, host paths, packages, scenes, project settings, protected stands, legacy input or added forestry calculations.

## Limitations

Linux and one graphics setup only. Walks were registered directly on the real host, not by clicking through the 2D page. The full multi-year scenario and Windows were not tested. The Rack 2 lesson step in N1 was read from the 2D source.

INTEGRATION DECISION: NEEDS CHANGES
