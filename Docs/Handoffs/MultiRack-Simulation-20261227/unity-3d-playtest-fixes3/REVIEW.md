# Second independent review: woodland walk fixes 3

- **Commit reviewed:** `68c70188de0806fc2fb8c661fc5c9f222901ad94` (code `f845a52cde00a60378ba6a264326e0fdaf77d00f`; the last commit changes documents only). Previously reviewed: `c514736ccda6881fafbb0f9e003881af6a87f84e`.
- **Reviewer:** Claude Opus 5.6, medium effort, standard speed. Read-only; no other agents used.
- **Player:** CCF-S1-20261228-L109-f845a52, Linux, Vulkan, with the real 2D host and disposable woodlands.
- **Scope:** the blocking finding R1, notes N1 to N3, and what these commits could have broken. Not a full audit.

## Result

R1 is fixed and N1 to N3 are dealt with in the 3D walk. I found no new blocking problem.

| Item | Status | What I saw |
|---|---|---|
| **R1** Card said the Habitat Lens was empty while it showed rings | **Fixed** | On the real starter, facing R1-75, the card says the same thing with the lens Off, on Crop and on Habitat: press F for Habitat Lens, protect a tree in this half, green rings are only in the first half, look for heavy side branches here. The green ring around R1-75 agrees with it |
| **N1** Rack 2 at Year 4 always sent to Rack 1 | **Fixed as far as 3D can** | The card says Stage 2 starts in Rack 1 and, if that is done, to look around Rack 2. The handoff records the lasting fix needed in 2D |
| **N2** Circular advice in Rack 1 | **Fixed** | The card now says trees can be marked in Rack 1 and marks stay in the draft. Marking there worked |
| **N3** Wrong picture on "Check your marks" | **Fixed** | No second-half picture, also with "Why does this matter?" open |

N4 to N7 were left on purpose and are listed in the handoff.

## New findings

None blocking. One small note:

- **N8 (note). A ticked habitat item keeps its instructions.** Protect R1-62 in the second half. The item turns green and ticks, but still tells the player to press F and look for branches. It is harmless.

## Would the new tests catch R1 coming back?

Yes. The new test reads the rings from the drawn mesh and compares them with the card, for suggestions in the second half only, the first half only, and nowhere. If the card and the lens disagreed in any of these cases it would fail. The four pre-fix cases, including the returning walk, failed at `35d74e101` and pass now. The card and the lens also share one eligibility check, so a pending mark affects both. The tests check the words "already checked", the Rack 1 marking text and the missing picture too.

## What I exercised

Ten walks with real key and mouse input: six at 1280x720 and four at 1920x1080. All returned, unlocked and closed cleanly with no exceptions. All scripted checks passed, and I looked at the pictures for the wording and ticks.

| Route | Size | Result |
|---|---|---|
| Act 3, three lens states facing R1-75 | Both | Card and rings agree |
| Protect and undo R1-75 (first half) | Both | No tick, as the card explains; its ring returns after undo |
| Protect and undo R1-62 (second half) | Both | Tick appears, then clears |
| Protect every suggested tree | Both | Rings go and the card changes to "no suggestions in this rack" |
| Act 3 with the tablet up | Both | Card complete and readable |
| Act 3 with "Why" open, then a crossing into Rack 2 with Habitat Lens on | 720p | Fits. In Rack 2 the card changes to "Look around", so it does not contradict the rings there |
| Act 1 resumed: check marks, tablet, Woodland Map | Both | Correct order, no picture |
| Year 4 without an objective, from Rack 2 and from Rack 1 | Both | Correct card and banner at the start, on both tablet sizes, after marking and after crossing |

Nothing was cut off at either size.

## What I relied on

Builder records for the code commit: 906 EditMode and 4 PlayMode tests passing, a build with 0 errors, and 9 walks with 0 exceptions. Not repeated. The build identity matches the code commit. The changes since the last review touch only the walk code, its tests and the handoff folder. `git diff --check` is clean, and I found no personal names or host paths in the added text.

## Limitations

- Linux and one graphics setup only.
- Walks were registered directly on the real host, not by clicking through the 2D page.
- The real starter has no second-half habitat suggestions, so "Look for green rings in this half" was checked through the tests, not in the player.
- Not replayed: Year 4 with the objective set, the Inspector, ring crossings and the rest of the first review's routes.

INTEGRATION DECISION: APPROVED
