# Re-review: Scenario 1 guided walk cards, repair 1

**Verdict: APPROVED.** B1 and B2 are both closed. No blocking findings. Two Low notes are recorded below.

- Candidate `cca0554eee699f67b1ed61631039c7e1a173ba77`. Before repair `c4afa4c2cbfaa6a06d54f12cb8b8a39c2dc9b00f`. Base `5e1b44383a7a8941772a822bbc9ed22fa5148486`.
- Player source `4db2a34b1656a483f272c19083ed274d58076147`. The only later change is HANDOFF.md.
- Prior review: `b2c50ab445dc95b6ade43b2b168e5fa8f6700a8d`.

## Prior findings

### B1, inspection notes unreachable: closed

`Assets/ForestPrototype/Bridge/RackHudState.cs:119-126`, `:263-268`, `Assets/ForestPrototype/Bridge/RackWalkHud.cs:448-450`, `:496-499`

- **Base:** the M row followed the text, so the starter note opened.
- **Before repair:** four steps were blocked by name, whether or not there was a note.
- **Candidate:** the row, the key and the open text all follow one check: is there text to show.
- **In the player, both sizes:** E then M at R1-99 opens "Why it is a strong Crop Tree" with its three points. The plain card has no M row and no gap.
- **Wrong-rack note:** it uses the same path. It is covered by the new EditMode cases on FirstInspect, FirstCrop and Review. I did not play it.

### B2, introduction overlapping the HUD: closed

`Assets/ForestPrototype/Bridge/RackWalkHud.cs:341-348`, `:357`, `:384-385`

- **Before repair:** R drew the tree readout over the card, and C left the can partly covered.
- **Candidate, both sizes:** the card is clear in all three HUD modes, and with C and scroll. It also clears the minimap, the inspector and the raised tablet.
- **Player's choices:** after Enter, the third HUD mode and the white can chosen during the introduction were both still active, and the readout and reticle returned.

## Notes, not blocking

- **N1 (Low): a click during the introduction still paints, with no can or reticle shown.** `RackWalkHud.cs:342`, `:385`. On the introduction, press C and left-click. The tree behind the card (R1-68) becomes a Crop Tree, and Enter then opens "Give R1-68 room" instead of the R1-99 card. The input code is unchanged from the base, where the can and reticle were visible. In the default HUD the highlighted can, "Left-click to spray", the blue band and the notice still show what happened, and U is offered for undo. In the other HUD modes there is less to see. Ignoring paint clicks until Enter would be a separate behaviour decision.
- **N2 (Low): expanding the tablet now closes an open explanation.** `RackWalkHud.cs:450`. On OwnCrop, press M, raise the tablet, expand it and collapse it. The explanation is closed, and M opens it again. On the base it would have stayed open (read in code, not played). Raising the tablet without expanding it keeps the explanation open.

## The repair as new code

- **M:** it did nothing where there was no text: on the plain introduction, the introduction with a tree inspected, the first card, the closed starter card, that card with the tablet up, a free walk and planting mode. With the tablet up on OwnCrop, the row and text stay.
- **Short objectives:** O closes the explanation, as on the base, and M reopens it.
- **Text changing while open:** closing the inspector removes the note and its row. Marking the starter moves to the next card with its explanation closed, and M then opens that card's own line. The new bridge tests cover both.
- **Pause and resume:** the introduction returns still waiting for Enter. The first card returns with the same HUD mode and can.
- **Later walk:** with R1-99 already marked, the walk opens on "Give R1-99 room" at the top right, with no introduction.
- **Planting:** P does nothing during the introduction. In a free walk the planting tool and its strip are normal.
- **Wording:** all four approved cards are exact, and no other card's wording changed.

## Tests

No check was weakened. The assertions that required the starter note to be hidden now require it to open. The display-only tests supply text before pressing M, which matches the new rule. New tests cover plain cards, disappearing notes, and all three HUD modes with a target, a can and a notice at both sizes. They do not check that the can returns after Enter. The player runs did.

## Check results

| Check | Result |
| --- | --- |
| Compile, Unity 6000.6.0f1 | 0 errors; log repeats 549 warnings, as in the handoff |
| Warnings, three assemblies | 272 on base, 272 on candidate, identical lists |
| EditMode, the handoff's 12 classes | 518 passed, 0 failed, 0 skipped; all 509 earlier cases present, 9 new |
| PlayMode, full set | 20 passed, 0 failed, 0 skipped; same cases as before |
| Package | `CCF-S1-20270101-L01-4db2a34`; all 187 files match the manifest; whole-package digest matches the handoff before and after my runs |
| Player.log | 11 completed runs, 0 exceptions |
| OwnCrop scroll, both sizes | up gives blue, white, orange, blue; down returns to orange |
| File limits | no change to Packages, ProjectSettings, scenes, prefabs, `.meta` files or Tools |
| Privacy | no personal names, account handles or absolute host paths in the diff |

Player runs used private nested displays. Seven ran at 1280 × 720 and four at 1920 × 1080. A few 1080p captures repeated an earlier frame byte for byte, so later captures from the same run were used for those states.

Automatic competitor display was off in the Editor, as in the handoff. Unity's known incidental material change matched the recorded diff and was restored by exact path. Compile and tests ran in the existing warm Unity worktree, which was returned clean to its own branch.

## Not tested

- The wrong-rack note and the Review card in the player; both are covered by EditMode only.
- The later walk, planting and the click in N1 at 1920 × 1080.
- The base and pre-repair players. I compared their code and relied on the prior review's captures.
- One continuous playthrough, other aspect ratios, a physical mouse, Windows, the launcher, save and load, performance, and EditMode classes outside the 12 listed.
